import asyncio
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import async_session_maker, get_db
from app.ml.registry import get_pipeline
from app.models.job import Job, JobStatus, ModelType
from app.models.user import User
from app.realtime.connection_manager import manager
from app.schemas.job import JobCreate, JobListResponse, JobRead

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


async def _run_job(job_id: uuid.UUID) -> None:
    """Executes model inference for a job and broadcasts each status transition.

    Runs with its own DB session because it executes after the request's
    session has already been closed (fired via BackgroundTasks).
    """
    async with async_session_maker() as db:
        job = await db.get(Job, job_id)
        if job is None:
            return

        job.status = JobStatus.RUNNING
        await db.commit()
        await manager.broadcast_to_user(job.user_id, {"type": "job_update", "job": JobRead.from_job(job).model_dump(mode="json")})

        try:
            pipeline = get_pipeline(job.model_type)
            loop = asyncio.get_running_loop()
            result = await loop.run_in_executor(None, pipeline, job.input_ref)
            job.status = JobStatus.DONE
            job.result = result
        except Exception as exc:  # noqa: BLE001 - surface any inference failure on the job
            job.status = JobStatus.FAILED
            job.error = str(exc)

        job.completed_at = datetime.now(timezone.utc)
        await db.commit()
        await manager.broadcast_to_user(job.user_id, {"type": "job_update", "job": JobRead.from_job(job).model_dump(mode="json")})


@router.post("", response_model=JobRead, status_code=status.HTTP_201_CREATED)
async def create_job(
    background_tasks: BackgroundTasks,
    model_type: ModelType = Form(...),
    text: str | None = Form(default=None),
    image: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> JobRead:
    if model_type == ModelType.SENTIMENT:
        if not text:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="text is required for sentiment jobs")
        input_ref = text
    elif model_type == ModelType.IMAGE_CLASSIFICATION:
        if image is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="image is required for image-classification jobs")
        dest = UPLOAD_DIR / f"{uuid.uuid4()}_{image.filename}"
        dest.write_bytes(await image.read())
        input_ref = str(dest)
    else:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Unsupported model_type")

    job = Job(user_id=current_user.id, model_type=model_type, input_ref=input_ref, status=JobStatus.PENDING)
    db.add(job)
    await db.commit()
    await db.refresh(job)

    background_tasks.add_task(_run_job, job.id)
    return JobRead.from_job(job)


@router.get("", response_model=JobListResponse)
async def list_jobs(
    status_filter: JobStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> JobListResponse:
    query = select(Job).where(Job.user_id == current_user.id)
    count_query = select(func.count()).select_from(Job).where(Job.user_id == current_user.id)
    if status_filter is not None:
        query = query.where(Job.status == status_filter)
        count_query = count_query.where(Job.status == status_filter)

    total = await db.scalar(count_query)
    result = await db.scalars(query.order_by(Job.created_at.desc()).limit(limit).offset(offset))
    items = result.all()
    return JobListResponse(items=[JobRead.from_job(item) for item in items], total=total or 0, limit=limit, offset=offset)


@router.get("/{job_id}", response_model=JobRead)
async def get_job(job_id: uuid.UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> JobRead:
    job = await db.get(Job, job_id)
    if job is None or job.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return JobRead.from_job(job)

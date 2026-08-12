import uuid
from datetime import datetime
from pathlib import Path
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel

from app.models.job import JobStatus, ModelType

if TYPE_CHECKING:
    from app.models.job import Job


class JobCreate(BaseModel):
    model_type: ModelType
    text: str | None = None


class JobRead(BaseModel):
    id: uuid.UUID
    model_type: ModelType
    status: JobStatus
    result: dict[str, Any] | None
    error: str | None
    created_at: datetime
    completed_at: datetime | None
    image_url: str | None = None

    model_config = {"from_attributes": True}

    @classmethod
    def from_job(cls, job: "Job") -> "JobRead":
        data = cls.model_validate(job)
        if job.model_type == ModelType.IMAGE_CLASSIFICATION:
            data.image_url = f"/uploads/{Path(job.input_ref).name}"
        return data


class JobListResponse(BaseModel):
    items: list[JobRead]
    total: int
    limit: int
    offset: int

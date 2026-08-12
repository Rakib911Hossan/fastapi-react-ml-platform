from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import auth, jobs, ws
from app.core.config import settings

app = FastAPI(title="ML Inference Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(ws.router)
app.mount("/uploads", StaticFiles(directory=jobs.UPLOAD_DIR), name="uploads")


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}

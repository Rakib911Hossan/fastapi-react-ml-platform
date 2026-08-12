import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

import app.api.routes.jobs as jobs_module
import app.api.routes.ws as ws_module
from app.db.base import Base
from app.db.session import get_db
from app.main import app

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture
async def db_session(monkeypatch):
    engine = create_async_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
    session_maker = sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db():
        async with session_maker() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    # `_run_job` and the websocket route open their own sessions outside of
    # FastAPI's request-scoped DI, so they need the test session maker too.
    monkeypatch.setattr(jobs_module, "async_session_maker", session_maker)
    monkeypatch.setattr(ws_module, "async_session_maker", session_maker)
    yield session_maker
    app.dependency_overrides.clear()
    await engine.dispose()


@pytest.fixture
async def client(db_session):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

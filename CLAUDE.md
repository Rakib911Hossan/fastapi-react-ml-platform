# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

ML inference platform: users register/log in, submit text or an image for ML inference, and watch the resulting `Job` transition `pending` → `running` → `done`/`failed` in real time over a WebSocket (no polling). FastAPI backend, React+TS frontend. See [README.md](README.md) for the architecture summary.

## Commands

### Backend (`backend/`)

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"          # installs runtime + dev deps (pytest, httpx, aiosqlite)
cp .env.example .env             # then point DATABASE_URL at a running Postgres
alembic upgrade head             # apply migrations
uvicorn app.main:app --reload    # run the API on :8000
pytest -v                        # full suite (in-memory SQLite, no Postgres needed)
pytest tests/test_jobs.py::test_create_and_list_sentiment_job  # single test
alembic revision --autogenerate -m "message"   # new migration after model changes
```

### Frontend (`frontend/`)

```bash
npm install
npm run dev        # Vite dev server on :5173, proxies /api, /uploads, /ws to BACKEND_URL (default localhost:8000)
npm test           # vitest run (all tests)
npx vitest run src/hooks/useAuth.test.tsx   # single test file
npx tsc -b         # typecheck
npm run build      # production build
npm run lint
```

### Full stack

```bash
cp backend/.env.example backend/.env
docker compose up --build   # postgres + backend (runs alembic upgrade head on start) + frontend
```

Note: this environment has Node 18, which is below Vite/eslint's stated engine requirement (^20) — `npm install` succeeds with `EBADENGINE` warnings and everything above runs fine regardless.

### Docker-specific gotchas already hit and fixed

- **Proxy target**: [frontend/vite.config.ts](frontend/vite.config.ts) reads `process.env.BACKEND_URL`, defaulting to `http://localhost:8000`. That default is correct for `npm run dev` on the host, but inside the `frontend` container `localhost` means the container itself — [docker-compose.yml](docker-compose.yml) overrides it to `http://backend:8000` (Docker's internal service DNS name). If the frontend container ever starts throwing `ECONNREFUSED` on every API call, check this env var first.
- **Postgres host port**: mapped to `55432` (not `5432`) in `docker-compose.yml` — the dev machine this was built on already runs native Postgres clusters on `5432`/`5433`. Internal container-to-container traffic (`backend` → `db`) is unaffected and still uses `db:5432`.
- **CPU-only PyTorch**: `backend/Dockerfile` explicitly installs `torch` from `https://download.pytorch.org/whl/cpu` before the rest of the deps — plain `pip install torch` pulls several GB of CUDA libraries (`nvidia-*` wheels) that are dead weight without a GPU.
- **Dockerfile layer order**: `COPY . .` must happen *before* `pip install .`, not after — `pyproject.toml` declares `packages = ["app"]`, so setuptools needs the `app/` directory present at install time.

## Architecture

### Job execution has no task queue by design

There is deliberately no Celery/RQ worker. `POST /api/jobs` ([backend/app/api/routes/jobs.py](backend/app/api/routes/jobs.py)) creates a `Job` row and returns immediately, then hands off to a FastAPI `BackgroundTasks` call to `_run_job`, which:
1. opens its own DB session (the request's session is already closed by the time this runs),
2. flips status to `running` and broadcasts,
3. runs the Hugging Face pipeline via `loop.run_in_executor` (keeps the CPU-bound inference off the event loop),
4. writes `result`/`error`, flips status to `done`/`failed`, and broadcasts again.

Because `_run_job` and the WebSocket route ([backend/app/api/routes/ws.py](backend/app/api/routes/ws.py)) both need a DB session outside of a request's dependency-injection scope, they import `async_session_maker` directly from `app/db/session.py` rather than depending on `get_db`. **Tests must monkeypatch `async_session_maker` on both `app.api.routes.jobs` and `app.api.routes.ws`** (see [backend/tests/conftest.py](backend/tests/conftest.py)) — patching only the `get_db` FastAPI dependency override is not enough, since these two call sites bypass DI entirely.

### Real-time updates

`app/realtime/connection_manager.py` keeps an in-memory `dict[user_id, set[WebSocket]]` — this only works with a single backend process; scaling to multiple replicas would need a shared pub/sub layer (e.g. Redis) behind it. Job status transitions call `manager.broadcast_to_user`, pushing JSON to every connection open for that user. The frontend's `useJobSocket` hook ([frontend/src/hooks/useJobSocket.ts](frontend/src/hooks/useJobSocket.ts)) opens the socket and **patches the TanStack Query cache directly** — both the single-job (`["job", id]`) and list (`["jobs"]`, via `setQueriesData`) caches — rather than invalidating and refetching, since the socket message already carries the full updated job. There's no separate client-side state store for jobs.

Browsers can't set custom headers on a WebSocket upgrade request, so `/ws/jobs` authenticates via a `?token=` query param (`get_user_from_token` in [backend/app/api/deps.py](backend/app/api/deps.py)) instead of the `Authorization` header used everywhere else.

### ML model registry

`app/ml/registry.py` is a lazy-loading, cached pipeline registry keyed by `ModelType`. Pipeline modules under `app/ml/pipelines/` self-register via the `@register(ModelType.X)` decorator on a loader function; `registry.py` imports them at the bottom of the file specifically to trigger those decorators. Models load on first use (not at process startup) and are cached for the process lifetime via `lru_cache`. To add a new model type: add the enum value to `ModelType` in [backend/app/models/job.py](backend/app/models/job.py), add a pipeline module following the existing two, and handle its input in `create_job` in `jobs.py`.

### Auth

Short-lived JWT access token (returned in the response body, kept **in memory only** on the frontend — never `localStorage` — see `frontend/src/api/client.ts`) + longer-lived refresh token (httpOnly cookie, scoped to `/api/auth`). `apiFetch` in `frontend/src/api/client.ts` retries a request exactly once after a 401 by calling `/api/auth/refresh`, de-duplicating concurrent refreshes via a shared `refreshPromise`.

Because the access token is memory-only, a hard page reload loses it. `AuthProvider` ([frontend/src/hooks/useAuth.tsx](frontend/src/hooks/useAuth.tsx)) works around this: on mount it calls `restoreSession()` ([frontend/src/api/auth.ts](frontend/src/api/auth.ts)), which silently exchanges the refresh cookie for a new access token via `/api/auth/refresh` and then calls the `GET /api/auth/me` endpoint to repopulate the user. `ProtectedRoute` renders nothing (`isLoading`) until this settles, to avoid a login-page flash for an already-authenticated user.

### Uploaded images

Image-classification jobs are stored under `backend/uploads/` (bind-mounted, gitignored) and served back to the frontend as static files at `/uploads/<filename>` (mounted in `app/main.py` via `StaticFiles`). `JobRead.from_job()` in `app/schemas/job.py` — **not** `JobRead.model_validate()` — is what populates the `image_url` field from the job's stored file path; every route and the WebSocket broadcast in `jobs.py` must go through `from_job()` or `image_url` silently comes back `null`.

### Cross-dialect model types

`app/models/*.py` deliberately uses SQLAlchemy's generic `Uuid`/`JSON` types rather than `postgresql.UUID`/`JSONB`, so the same models work against both Postgres (production) and in-memory SQLite (tests via `aiosqlite`). The Alembic migration ([backend/alembic/versions/0001_initial.py](backend/alembic/versions/0001_initial.py)), by contrast, uses `postgresql`-dialect types directly since migrations only ever run against Postgres.

Both `Enum` columns on `Job` pass `values_callable=lambda enum_cls: [m.value for m in enum_cls]`. Without it, SQLAlchemy binds the Python enum **member name** (`"SENTIMENT"`) instead of `.value` (`"sentiment"`), which doesn't match the lowercase values the Postgres enum type and `ModelType`/`JobStatus` actually use — every insert fails with `invalid input value for enum`. If a new `Enum`-typed column gets added anywhere, it needs this too.

Relatedly, the migration's `postgresql.ENUM(...)` objects pass `create_type=False`: `ENUM` defaults to `create_type=True`, so calling `.create(op.get_bind())` explicitly *and* using that same object as a column type in `create_table()` issues `CREATE TYPE` twice and fails with `DuplicateObjectError` on a fresh database.

### Known dependency pin

`bcrypt` is pinned to `==4.0.1` in `pyproject.toml` — newer bcrypt releases dropped the `__about__` attribute passlib's version probe relies on and reject long dummy passwords during passlib's internal self-test, breaking `passlib[bcrypt]`. Don't unpin without re-verifying `hash_password`/`verify_password` still work.

# ML Inference Platform

A fullstack app where users register, submit text or images for ML inference (sentiment analysis / image classification), and watch jobs go from `pending` → `running` → `done` in real time over a WebSocket.

- **Backend**: FastAPI, SQLAlchemy 2.0 (async), PostgreSQL, Alembic, JWT auth, Hugging Face `transformers` pipelines.
- **Frontend**: React + TypeScript + Vite, React Router, TanStack Query, native WebSocket.

## Running with Docker Compose

```bash
cp backend/.env.example backend/.env
docker compose up --build
```

- Backend: http://localhost:8000 (docs at `/docs`)
- Frontend: http://localhost:5173

The backend container runs `alembic upgrade head` on startup.

## Running locally without Docker

### Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env   # point DATABASE_URL at a local Postgres instance
alembic upgrade head
uvicorn app.main:app --reload
```

Run tests (uses an in-memory SQLite DB, no Postgres needed):

```bash
pytest -v
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Run tests / typecheck / build:

```bash
npm test
npx tsc -b
npm run build
```

## Architecture

- `POST /api/jobs` creates a `Job` row and returns immediately; a `BackgroundTasks` handler runs the Hugging Face pipeline in a threadpool and updates the job's status (`pending` → `running` → `done`/`failed`).
- Each status transition is pushed to the submitting user over `/ws/jobs` (authenticated via a `token` query param, since browsers can't set custom headers on the WebSocket handshake) — the frontend's `useJobSocket` hook patches the TanStack Query cache directly (no refetch) so the UI updates live.
- Two example model pipelines are registered out of the box: `sentiment` (text) and `image-classification` (image upload, thumbnail served back from `/uploads/`). New ones can be added via `app/ml/registry.py`'s `@register` decorator.
- Auth uses short-lived JWT access tokens (kept in memory on the frontend, never `localStorage`) plus a longer-lived refresh token in an httpOnly cookie; `apiFetch` in `src/api/client.ts` transparently retries a request once after refreshing on a 401. On page load, `restoreSession()` silently exchanges the refresh cookie for a session via `/api/auth/refresh` + `/api/auth/me`, so a reload doesn't force a re-login.
- The stats strip on the dashboard (status breakdown bar, success-rate meter, avg-time sparkline) follows the project's data-viz conventions: status colors are reused from the job badges everywhere, meters pair a solid fill with a lighter same-hue track rather than generic gray, and stacked-bar segments keep a 2px gap instead of a border.

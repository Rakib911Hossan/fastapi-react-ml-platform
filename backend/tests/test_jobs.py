from unittest.mock import AsyncMock, patch

from app.models.job import JobStatus


async def _register_and_login(client, email="jobuser@example.com", password="supersecret"):
    await client.post("/api/auth/register", json={"email": email, "password": password})
    login_resp = await client.post("/api/auth/login", json={"email": email, "password": password})
    return login_resp.json()["access_token"]


async def test_create_job_requires_auth(client):
    resp = await client.post("/api/jobs", data={"model_type": "sentiment", "text": "great!"})
    assert resp.status_code == 401


async def test_create_and_list_sentiment_job(client):
    token = await _register_and_login(client)
    headers = {"Authorization": f"Bearer {token}"}

    fake_pipeline = lambda text: {"label": "POSITIVE", "score": 0.99}  # noqa: E731

    with patch("app.api.routes.jobs.get_pipeline", return_value=fake_pipeline), \
         patch("app.api.routes.jobs.manager.broadcast_to_user", new=AsyncMock()):
        create_resp = await client.post(
            "/api/jobs", data={"model_type": "sentiment", "text": "great!"}, headers=headers
        )
        assert create_resp.status_code == 201
        job = create_resp.json()
        assert job["status"] == JobStatus.PENDING.value

    list_resp = await client.get("/api/jobs", headers=headers)
    assert list_resp.status_code == 200
    body = list_resp.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == job["id"]

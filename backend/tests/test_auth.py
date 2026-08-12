async def test_register_login_refresh_flow(client):
    register_resp = await client.post(
        "/api/auth/register", json={"email": "user@example.com", "password": "supersecret"}
    )
    assert register_resp.status_code == 201
    assert register_resp.json()["email"] == "user@example.com"

    duplicate_resp = await client.post(
        "/api/auth/register", json={"email": "user@example.com", "password": "supersecret"}
    )
    assert duplicate_resp.status_code == 409

    login_resp = await client.post(
        "/api/auth/login", json={"email": "user@example.com", "password": "supersecret"}
    )
    assert login_resp.status_code == 200
    tokens = login_resp.json()
    assert "access_token" in tokens and "refresh_token" in tokens

    bad_login_resp = await client.post(
        "/api/auth/login", json={"email": "user@example.com", "password": "wrong"}
    )
    assert bad_login_resp.status_code == 401

    refresh_resp = await client.post(
        "/api/auth/refresh", cookies={"refresh_token": tokens["refresh_token"]}
    )
    assert refresh_resp.status_code == 200
    assert "access_token" in refresh_resp.json()

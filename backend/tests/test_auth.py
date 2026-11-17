def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_register_and_login(client):
    r = client.post("/auth/register", json={"email": "A@test.com", "username": "amy", "password": "secret123"})
    assert r.status_code == 201
    assert "hashed_password" not in r.json()
    assert r.json()["email"] == "a@test.com"

    r = client.post("/auth/login", json={"email": "a@test.com", "password": "secret123"})
    assert r.status_code == 200
    assert r.json()["token_type"] == "bearer"


def test_register_duplicate_email(client):
    body = {"email": "a@test.com", "username": "amy", "password": "secret123"}
    client.post("/auth/register", json=body)
    assert client.post("/auth/register", json=body).status_code == 400


def test_login_wrong_password(client):
    client.post("/auth/register", json={"email": "a@test.com", "username": "amy", "password": "secret123"})
    r = client.post("/auth/login", json={"email": "a@test.com", "password": "nope-nope"})
    assert r.status_code == 401


def test_me_requires_token(client):
    assert client.get("/users/me").status_code == 401
    assert client.get("/users/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_me_and_update(client, auth_headers):
    assert client.get("/users/me", headers=auth_headers).json()["username"] == "sara"
    r = client.put("/users/me", headers=auth_headers, json={"diet_preferences": {"vegetarian": True}})
    assert r.json()["diet_preferences"] == {"vegetarian": True}

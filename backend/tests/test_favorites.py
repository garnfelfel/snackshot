RECIPE = {"recipe_id": "52772", "recipe_title": "Teriyaki Chicken", "recipe_image": "https://example.com/a.jpg"}


def _register_and_login(client, email, username):
    client.post("/auth/register", json={"email": email, "username": username, "password": "secret123"})
    token = client.post("/auth/login", json={"email": email, "password": "secret123"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_favorites_require_token(client):
    assert client.get("/favorites").status_code == 401
    assert client.post("/favorites", json=RECIPE).status_code == 401
    assert client.delete("/favorites/52772").status_code == 401


def test_add_and_list_favorite(client, auth_headers):
    r = client.post("/favorites", json=RECIPE, headers=auth_headers)
    assert r.status_code == 201
    assert r.json()["recipe_id"] == "52772"
    assert r.json()["recipe_title"] == "Teriyaki Chicken"

    listed = client.get("/favorites", headers=auth_headers).json()
    assert [f["recipe_id"] for f in listed] == ["52772"]


def test_add_same_recipe_twice_is_conflict(client, auth_headers):
    client.post("/favorites", json=RECIPE, headers=auth_headers)
    assert client.post("/favorites", json=RECIPE, headers=auth_headers).status_code == 409


def test_delete_favorite(client, auth_headers):
    client.post("/favorites", json=RECIPE, headers=auth_headers)
    assert client.delete("/favorites/52772", headers=auth_headers).status_code == 204
    assert client.get("/favorites", headers=auth_headers).json() == []


def test_delete_missing_favorite_is_404(client, auth_headers):
    assert client.delete("/favorites/999", headers=auth_headers).status_code == 404


def test_favorites_are_private_per_user(client, auth_headers):
    other_headers = _register_and_login(client, "other@test.com", "other")
    client.post("/favorites", json=RECIPE, headers=auth_headers)

    # The other user does not see it, and cannot delete it.
    assert client.get("/favorites", headers=other_headers).json() == []
    assert client.delete("/favorites/52772", headers=other_headers).status_code == 404
    assert len(client.get("/favorites", headers=auth_headers).json()) == 1

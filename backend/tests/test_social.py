"""Community: posting recipes, following people, the feed, and sharing recipes."""
import pytest


def _login(client, email, username):
    client.post("/auth/register", json={"email": email, "username": username, "password": "secret123"})
    token = client.post("/auth/login", json={"email": email, "password": "secret123"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _user_id(client, headers):
    return client.get("/users/me", headers=headers).json()["id"]


RECIPE = {
    "title": "Tomato Omelette",
    "description": "Quick and light.",
    "steps": "Beat the eggs. Cook with tomato.",
    "ingredients": [{"name": "egg", "measure": "2"}, {"name": "tomato", "measure": "1"}],
}


@pytest.fixture
def people(client):
    """Three logged-in users: Sara (the default auth_headers user is not used here), Ali and Bo."""
    return {
        "ali": _login(client, "ali@test.com", "ali"),
        "bo": _login(client, "bo@test.com", "bo"),
    }


def test_community_requires_login(client):
    assert client.post("/user-recipes", json=RECIPE).status_code == 401
    assert client.get("/feed").status_code == 401


def test_post_and_read_a_recipe(client, people):
    created = client.post("/user-recipes", json=RECIPE, headers=people["ali"])
    assert created.status_code == 201
    body = created.json()
    assert body["title"] == "Tomato Omelette"
    assert body["author"]["username"] == "ali"
    assert body["ingredients"][0] == {"name": "egg", "measure": "2"}

    # Any logged-in user can read a posted recipe.
    assert client.get(f"/user-recipes/{body['id']}", headers=people["bo"]).status_code == 200


def test_post_rejects_empty_ingredients(client, people):
    bad = {**RECIPE, "ingredients": []}
    assert client.post("/user-recipes", json=bad, headers=people["ali"]).status_code == 422


def test_only_the_author_can_delete(client, people):
    recipe_id = client.post("/user-recipes", json=RECIPE, headers=people["ali"]).json()["id"]
    assert client.delete(f"/user-recipes/{recipe_id}", headers=people["bo"]).status_code == 403
    assert client.delete(f"/user-recipes/{recipe_id}", headers=people["ali"]).status_code == 204
    assert client.get(f"/user-recipes/{recipe_id}", headers=people["ali"]).status_code == 404


def test_follow_shows_recipes_in_feed(client, people):
    client.post("/user-recipes", json=RECIPE, headers=people["ali"])
    ali_id = _user_id(client, people["ali"])

    assert client.get("/feed", headers=people["bo"]).json() == []
    assert client.post(f"/people/{ali_id}/follow", headers=people["bo"]).status_code == 204
    feed = client.get("/feed", headers=people["bo"]).json()
    assert [r["title"] for r in feed] == ["Tomato Omelette"]

    assert client.delete(f"/people/{ali_id}/follow", headers=people["bo"]).status_code == 204
    assert client.get("/feed", headers=people["bo"]).json() == []


def test_follow_twice_and_self_follow(client, people):
    ali_id = _user_id(client, people["ali"])
    bo_id = _user_id(client, people["bo"])
    assert client.post(f"/people/{ali_id}/follow", headers=people["bo"]).status_code == 204
    assert client.post(f"/people/{ali_id}/follow", headers=people["bo"]).status_code == 204
    assert client.get(f"/people/{ali_id}", headers=people["bo"]).json()["follower_count"] == 1
    assert client.post(f"/people/{bo_id}/follow", headers=people["bo"]).status_code == 400


def test_search_people_and_profile_counts(client, people):
    client.post("/user-recipes", json=RECIPE, headers=people["ali"])
    results = client.get("/people/search", params={"q": "AL"}, headers=people["bo"]).json()
    assert [p["username"] for p in results] == ["ali"]
    assert results[0]["recipe_count"] == 1 and results[0]["is_following"] is False

    # Searching never returns yourself.
    assert client.get("/people/search", params={"q": "bo"}, headers=people["bo"]).json() == []


def test_person_recipes_list(client, people):
    client.post("/user-recipes", json=RECIPE, headers=people["ali"])
    ali_id = _user_id(client, people["ali"])
    assert len(client.get(f"/people/{ali_id}/recipes", headers=people["bo"]).json()) == 1
    assert client.get("/people/999/recipes", headers=people["bo"]).status_code == 404


def test_share_a_user_recipe_and_read_inbox(client, people):
    recipe_id = client.post("/user-recipes", json=RECIPE, headers=people["ali"]).json()["id"]
    share = client.post(
        "/shares",
        json={"recipient_username": "bo", "source": "user", "ref": str(recipe_id), "title": "Tomato Omelette"},
        headers=people["ali"],
    )
    assert share.status_code == 201
    assert share.json()["sender"]["username"] == "ali"

    inbox = client.get("/shares/inbox", headers=people["bo"]).json()
    assert [s["title"] for s in inbox] == ["Tomato Omelette"]
    assert client.get("/shares/unseen-count", headers=people["bo"]).json() == {"count": 1}

    assert client.put(f"/shares/{inbox[0]['id']}/seen", headers=people["bo"]).status_code == 204
    assert client.get("/shares/unseen-count", headers=people["bo"]).json() == {"count": 0}


def test_share_a_mealdb_recipe(client, people):
    response = client.post(
        "/shares",
        json={"recipient_username": "bo", "source": "mealdb", "ref": "52772", "title": "Teriyaki Chicken"},
        headers=people["ali"],
    )
    assert response.status_code == 201
    assert client.get("/shares/inbox", headers=people["bo"]).json()[0]["source"] == "mealdb"


def test_share_errors(client, people):
    base = {"source": "mealdb", "ref": "1", "title": "Soup"}
    assert client.post("/shares", json={**base, "recipient_username": "nobody"}, headers=people["ali"]).status_code == 404
    assert client.post("/shares", json={**base, "recipient_username": "ali"}, headers=people["ali"]).status_code == 400
    missing = {"recipient_username": "bo", "source": "user", "ref": "999", "title": "Ghost"}
    assert client.post("/shares", json=missing, headers=people["ali"]).status_code == 404


def test_only_the_recipient_can_mark_a_share_seen(client, people):
    client.post(
        "/shares", json={"recipient_username": "bo", "source": "mealdb", "ref": "1", "title": "Soup"}, headers=people["ali"]
    )
    share_id = client.get("/shares/inbox", headers=people["bo"]).json()[0]["id"]
    assert client.put(f"/shares/{share_id}/seen", headers=people["ali"]).status_code == 404

"""Recipe tests. TheMealDB is replaced by fake data so tests work offline."""
import pytest

from app.services import recipe_service

FILTER = {
    "egg": {"meals": [{"idMeal": "1"}, {"idMeal": "2"}]},
    "tomato": {"meals": [{"idMeal": "1"}]},
}
LOOKUP = {
    "1": {"idMeal": "1", "strMeal": "Shakshuka", "strMealThumb": "img1", "strCategory": "Breakfast",
          "strArea": "Tunisian", "strInstructions": "Cook it.", "strSource": None, "strYoutube": "",
          "strIngredient1": "Eggs", "strMeasure1": "4", "strIngredient2": "Tomatoes", "strMeasure2": "3",
          "strIngredient3": "Onion", "strMeasure3": "1"},
    "2": {"idMeal": "2", "strMeal": "Omelette", "strMealThumb": "img2",
          "strIngredient1": "Egg", "strMeasure1": "2", "strIngredient2": "Milk", "strMeasure2": "50ml",
          "strIngredient3": "Cheese", "strMeasure3": "30g"},
}


@pytest.fixture(autouse=True)
def fake_mealdb(monkeypatch):
    recipe_service._cache.clear()

    async def fake_get_json(client, path, params):
        if path == "filter.php":
            return FILTER.get(params["i"], {"meals": None})
        meal = LOOKUP.get(params["i"])
        return {"meals": [meal] if meal else None}

    monkeypatch.setattr(recipe_service, "_get_json", fake_get_json)


def test_normalize():
    assert recipe_service.normalize(" Tomatoes ") == "tomato"
    assert recipe_service.normalize("eggs") == "egg"
    assert recipe_service.normalize("berries") == "berry"
    assert recipe_service.normalize("glass") == "glass"


def test_recipes_need_login(client):
    assert client.get("/recipes?ingredients=egg").status_code == 401


def test_recipes_ranked_by_match(client, auth_headers):
    r = client.get("/recipes?ingredients=eggs,tomato", headers=auth_headers)
    assert r.status_code == 200
    recipes = r.json()
    assert [x["title"] for x in recipes] == ["Shakshuka", "Omelette"]
    assert recipes[0]["used_ingredients"] == ["Eggs", "Tomatoes"]
    assert recipes[0]["missing_ingredients"] == ["Onion"]


def _set_diet(client, headers, diet):
    r = client.put("/users/me", headers=headers, json={"diet_preferences": diet})
    assert r.status_code == 200


def test_diet_filter_removes_meat_for_vegetarian(client, auth_headers, monkeypatch):
    monkeypatch.setitem(FILTER, "egg", {"meals": [{"idMeal": "1"}, {"idMeal": "3"}]})
    monkeypatch.setitem(LOOKUP, "3", {"idMeal": "3", "strMeal": "Chicken Omelette", "strMealThumb": "img3",
                                      "strIngredient1": "Egg", "strMeasure1": "2",
                                      "strIngredient2": "Chicken Breast", "strMeasure2": "100g"})
    _set_diet(client, auth_headers, {"vegetarian": True})
    titles = [x["title"] for x in client.get("/recipes?ingredients=egg", headers=auth_headers).json()]
    assert "Chicken Omelette" not in titles
    assert "Shakshuka" in titles


def test_diet_filter_removes_allergens(client, auth_headers):
    _set_diet(client, auth_headers, {"allergies": ["tomato"]})
    titles = [x["title"] for x in client.get("/recipes?ingredients=eggs,tomato", headers=auth_headers).json()]
    assert titles == ["Omelette"]  # Shakshuka contains tomatoes


def test_no_diet_keeps_everything(client, auth_headers):
    assert len(client.get("/recipes?ingredients=eggs,tomato", headers=auth_headers).json()) == 2


def test_recipe_detail(client, auth_headers):
    r = client.get("/recipes/1", headers=auth_headers)
    assert r.json()["ingredients"][0] == {"name": "Eggs", "measure": "4"}
    assert client.get("/recipes/999", headers=auth_headers).status_code == 404


def test_recipe_service_down(client, auth_headers, monkeypatch):
    async def broken(*args):
        raise recipe_service.RecipeServiceError("The recipe service is unavailable, try again later")

    monkeypatch.setattr(recipe_service, "_get_json", broken)
    assert client.get("/recipes?ingredients=egg", headers=auth_headers).status_code == 503


# ---------- "Show other recipes": leave out recipes the user already saw ----------

def test_exclude_removes_recipes_already_shown(client, auth_headers):
    first = client.get("/recipes", params={"ingredients": "egg"}, headers=auth_headers).json()
    assert [r["id"] for r in first] == ["1", "2"]

    second = client.get("/recipes", params={"ingredients": "egg", "exclude": "1"}, headers=auth_headers).json()
    assert [r["id"] for r in second] == ["2"]


def test_exclude_everything_returns_empty_list(client, auth_headers):
    response = client.get("/recipes", params={"ingredients": "egg", "exclude": "1,2"}, headers=auth_headers)
    assert response.status_code == 200
    assert response.json() == []


def test_exclude_ignores_blank_entries(client, auth_headers):
    response = client.get("/recipes", params={"ingredients": "egg", "exclude": " , 1 ,"}, headers=auth_headers)
    assert [r["id"] for r in response.json()] == ["2"]

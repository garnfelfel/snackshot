"""Recipe suggestions from TheMealDB (https://www.themealdb.com/api.php).

TheMealDB can only filter by ONE ingredient at a time, so we call it once per
ingredient, merge the results, and rank recipes by how many of the user's
ingredients they use.
"""
import asyncio
import time

import httpx

BASE_URL = "https://www.themealdb.com/api/json/v1/1"
CACHE_SECONDS = 10 * 60
TOP_N = 10


class RecipeServiceError(Exception):
    """Raised when TheMealDB can't be reached."""


# Simple in-memory cache: url -> (time saved, json data)
_cache: dict[str, tuple[float, dict]] = {}


def normalize(name: str) -> str:
    """'  Tomatoes ' -> 'tomato'. Good enough for matching, not perfect English."""
    name = name.strip().lower()
    if name.endswith("ies") and len(name) > 4:
        return name[:-3] + "y"  # berries -> berry
    if name.endswith("oes"):
        return name[:-2]  # tomatoes -> tomato
    if name.endswith("s") and not name.endswith("ss") and len(name) > 3:
        return name[:-1]  # eggs -> egg
    return name


async def _get_json(client: httpx.AsyncClient, path: str, params: dict) -> dict:
    url = f"{BASE_URL}/{path}?" + "&".join(f"{k}={v}" for k, v in params.items())
    cached = _cache.get(url)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return cached[1]
    try:
        response = await client.get(f"{BASE_URL}/{path}", params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise RecipeServiceError("The recipe service is unavailable, try again later") from error
    _cache[url] = (time.time(), data)
    return data


def _ingredients_of(meal: dict) -> list[tuple[str, str]]:
    """TheMealDB stores ingredients in strIngredient1..20 and strMeasure1..20."""
    result = []
    for i in range(1, 21):
        name = (meal.get(f"strIngredient{i}") or "").strip()
        if name:
            result.append((name, (meal.get(f"strMeasure{i}") or "").strip()))
    return result


async def find_recipes(ingredients: list[str]) -> list[dict]:
    wanted = sorted({normalize(i) for i in ingredients if i.strip()})
    if not wanted:
        return []

    async with httpx.AsyncClient() as client:
        # 1. One call per ingredient, run in parallel.
        results = await asyncio.gather(*(_get_json(client, "filter.php", {"i": i}) for i in wanted))

        # 2. Count how many of our ingredients each recipe appeared for.
        matches: dict[str, int] = {}
        for data in results:
            for meal in data.get("meals") or []:
                matches[meal["idMeal"]] = matches.get(meal["idMeal"], 0) + 1

        # 3. Fetch the details of the best candidates.
        best_ids = sorted(matches, key=lambda meal_id: -matches[meal_id])[:TOP_N]
        details = await asyncio.gather(*(_get_json(client, "lookup.php", {"i": i}) for i in best_ids))

    recipes = []
    for data in details:
        meals = data.get("meals") or []
        if not meals:
            continue
        meal = meals[0]
        used, missing = [], []
        for name, _measure in _ingredients_of(meal):
            # "chicken" in our list matches "Chicken Breast" in the recipe.
            if any(w in normalize(name) for w in wanted):
                used.append(name)
            else:
                missing.append(name)
        recipes.append({
            "id": meal["idMeal"],
            "title": meal["strMeal"],
            "image": meal.get("strMealThumb"),
            "used_ingredients": used,
            "missing_ingredients": missing,
        })

    # 4. Most used ingredients first, then fewest missing.
    recipes.sort(key=lambda r: (-len(r["used_ingredients"]), len(r["missing_ingredients"])))
    return recipes


async def get_recipe(recipe_id: str) -> dict | None:
    async with httpx.AsyncClient() as client:
        data = await _get_json(client, "lookup.php", {"i": recipe_id})
    meals = data.get("meals") or []
    if not meals:
        return None
    meal = meals[0]
    return {
        "id": meal["idMeal"],
        "title": meal["strMeal"],
        "image": meal.get("strMealThumb"),
        "category": meal.get("strCategory"),
        "area": meal.get("strArea"),
        "ingredients": [{"name": n, "measure": m} for n, m in _ingredients_of(meal)],
        "instructions": meal.get("strInstructions") or "",
        "source_url": meal.get("strSource") or meal.get("strYoutube") or None,
    }

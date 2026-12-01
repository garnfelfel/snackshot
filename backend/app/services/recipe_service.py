"""Recipe suggestions from TheMealDB (https://www.themealdb.com/api.php).

TheMealDB can only filter by ONE ingredient at a time, so we call it once per
ingredient, merge the results, and rank recipes by how many of the user's
ingredients they use.
"""
import asyncio
import re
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


# Words that mean "not vegetarian". Matched as whole words, so "ham" does not match "hamburger".
MEAT_WORDS = [
    "chicken", "beef", "pork", "lamb", "mutton", "veal", "turkey", "duck", "bacon", "ham",
    "sausage", "salami", "pepperoni", "meat", "fish", "salmon", "tuna", "cod", "anchovy",
    "anchovies", "prawn", "shrimp", "crab", "lobster", "mussel", "squid", "gelatin",
]


def _mentions(name: str, words: list[str]) -> bool:
    """True if any word appears in the ingredient name as a whole word (plurals allowed)."""
    lowered = name.lower()
    # Lookarounds instead of \b, so words ending in punctuation like "(toasted)" also match.
    return any(re.search(rf"(?<!\w){re.escape(w)}(?:es|s)?(?!\w)", lowered) for w in words)


# Land animals only (fish is handled separately, so pescatarians can keep it).
FISH_WORDS = [
    "fish", "salmon", "tuna", "cod", "anchovy", "anchovies", "prawn", "shrimp", "crab",
    "lobster", "mussel", "squid", "sardine", "trout", "haddock", "mackerel",
]
LAND_MEAT_WORDS = [
    "chicken", "beef", "pork", "lamb", "mutton", "veal", "turkey", "duck", "bacon", "ham",
    "sausage", "salami", "pepperoni", "meat", "gelatin", "prosciutto", "lard",
]
GLUTEN_WORDS = [
    "flour", "bread", "pasta", "wheat", "barley", "rye", "couscous", "noodle", "spaghetti",
    "breadcrumb", "soy sauce", "seitan",
]
# Alcohol and pork, for halal.
HALAL_BLOCKED_WORDS = [
    "pork", "bacon", "ham", "sausage", "pepperoni", "salami", "prosciutto", "lard",
    "wine", "beer", "rum", "whisky", "whiskey", "vodka", "brandy", "sherry", "liqueur",
]
# Plant ingredients that often carry "milk" or "butter" in their name: "coconut milk", "peanut butter".
PLANT_MILK_BASES = ["coconut", "almond", "oat", "soy", "soya", "rice", "cashew", "hazelnut", "peanut", "cocoa"]

DIET_OPTIONS = ["vegetarian", "vegan", "pescatarian", "gluten_free", "dairy_free", "halal"]


def _is_dairy(name: str) -> bool:
    if _mentions(name, ["cheese", "cream", "yogurt", "yoghurt", "whey"]):
        return True
    # "milk" and "butter" also appear in plant products: "coconut milk", "peanut butter".
    if _mentions(name, ["milk", "butter"]):
        return not _mentions(name, PLANT_MILK_BASES)
    return False


def _is_animal_product(name: str) -> bool:
    return _is_dairy(name) or _mentions(name, ["egg", "honey"])


def passes_diet(ingredient_names: list[str], diet: dict) -> bool:
    """Return False if the recipe breaks the user's diet or allergies.

    diet looks like {"vegetarian": true, "vegan": false, ..., "allergies": ["peanut"]}.
    Any combination of the DIET_OPTIONS flags can be on at the same time.
    """
    allergies = [a.strip() for a in diet.get("allergies") or [] if a and a.strip()]
    vegan = bool(diet.get("vegan"))
    vegetarian = bool(diet.get("vegetarian")) or vegan
    pescatarian = bool(diet.get("pescatarian")) and not vegetarian
    dairy_free = bool(diet.get("dairy_free")) or vegan
    gluten_free = bool(diet.get("gluten_free"))
    halal = bool(diet.get("halal"))

    for name in ingredient_names:
        if allergies and _mentions(name, allergies):
            return False
        if vegetarian and _mentions(name, FISH_WORDS + LAND_MEAT_WORDS):
            return False
        if pescatarian and _mentions(name, LAND_MEAT_WORDS):
            return False
        if vegan and _is_animal_product(name):
            return False
        if dairy_free and _is_dairy(name):
            return False
        if gluten_free and _mentions(name, GLUTEN_WORDS):
            return False
        if halal and _mentions(name, HALAL_BLOCKED_WORDS):
            return False
    return True


async def find_recipes(
    ingredients: list[str], diet: dict | None = None, exclude: set[str] | None = None
) -> list[dict]:
    """Recipes that use the ingredients. Recipe ids in `exclude` are never returned (used for "show other recipes")."""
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
        excluded = exclude or set()
        ranked = sorted(matches, key=lambda meal_id: -matches[meal_id])
        best_ids = [meal_id for meal_id in ranked if meal_id not in excluded][:TOP_N]
        details = await asyncio.gather(*(_get_json(client, "lookup.php", {"i": i}) for i in best_ids))

    recipes = []
    for data in details:
        meals = data.get("meals") or []
        if not meals:
            continue
        meal = meals[0]
        all_names = [name for name, _measure in _ingredients_of(meal)]
        if diet and not passes_diet(all_names, diet):
            continue
        used, missing = [], []
        for name in all_names:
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

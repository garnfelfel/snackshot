"""Tests unitaires du filtre alimentaire (sans API, sans base de données)."""
import pytest

from app.services import recipe_service
from app.services.recipe_service import _mentions, passes_diet


# ---------- _mentions : correspondance de mots entiers ----------

@pytest.mark.parametrize(
    "name, words, expected",
    [
        ("Tomatoes", ["tomato"], True),         # pluriel en -es
        ("Eggs", ["egg"], True),                # pluriel en -s
        ("Chicken Breast", ["chicken"], True),  # mot dans une expression
        ("Hamburger", ["ham"], False),          # pas un mot entier
        ("Eggplant", ["egg"], False),           # "aubergine" ne doit pas matcher "egg"
        ("Coconut milk", ["cod"], False),       # "cod" n'est pas dans "coconut"
        ("CHICKEN", ["chicken"], True),         # insensible à la casse
        ("Peanut butter", ["peanut"], True),
        ("Salt", ["egg", "tomato"], False),
        ("", ["egg"], False),
    ],
)
def test_mentions_whole_words(name, words, expected):
    assert _mentions(name, words) is expected


def test_mentions_escapes_special_characters():
    # Un allergène avec un caractère regex ne doit pas casser la recherche.
    assert _mentions("Sesame (toasted)", ["sesame (toasted)"]) is True
    assert _mentions("Sesame", ["s.*"]) is False


# ---------- passes_diet : règles du profil ----------

def test_empty_diet_accepts_everything():
    assert passes_diet(["Chicken", "Peanuts"], {}) is True


def test_vegetarian_rejects_meat_and_fish():
    assert passes_diet(["Beef", "Onion"], {"vegetarian": True}) is False
    assert passes_diet(["Salmon fillet"], {"vegetarian": True}) is False
    assert passes_diet(["Prawns"], {"vegetarian": True}) is False


def test_vegetarian_accepts_plant_based_recipe():
    assert passes_diet(["Tomatoes", "Egg", "Cheese"], {"vegetarian": True}) is True


def test_vegetarian_false_does_not_filter_meat():
    assert passes_diet(["Chicken"], {"vegetarian": False}) is True


def test_allergy_rejects_recipe_with_allergen():
    assert passes_diet(["Eggs", "Tomatoes"], {"allergies": ["tomato"]}) is False


def test_allergy_matches_case_insensitively_via_lowercase_input():
    # Le profil est normalisé en minuscules par le frontend ; on vérifie le cas "Peanut" en ingrédient.
    assert passes_diet(["Peanut butter"], {"allergies": ["peanut"]}) is False


def test_allergy_ignores_blank_entries():
    assert passes_diet(["Eggs"], {"allergies": ["", "   "]}) is True


def test_allergies_can_be_none():
    assert passes_diet(["Eggs"], {"allergies": None}) is True


def test_allergy_and_vegetarian_together():
    diet = {"vegetarian": True, "allergies": ["egg"]}
    assert passes_diet(["Tomatoes", "Cheese"], diet) is True
    assert passes_diet(["Tomatoes", "Eggs"], diet) is False
    assert passes_diet(["Chicken", "Tomatoes"], diet) is False


# ---------- normalize : utilisé pour la recherche d'ingrédients ----------

@pytest.mark.parametrize(
    "raw, expected",
    [
        ("  Tomatoes  ", "tomato"),
        ("Eggs", "egg"),
        ("Berries", "berry"),
        ("Glass", "glass"),   # se termine par "ss", ne doit pas perdre le s
        ("Ox", "ox"),         # trop court pour être modifié
    ],
)
def test_normalize_cases(raw, expected):
    assert recipe_service.normalize(raw) == expected

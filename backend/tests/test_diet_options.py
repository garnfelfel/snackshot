"""Diet options beyond vegetarian: vegan, pescatarian, gluten-free, dairy-free, halal."""
import pytest

from app.services.recipe_service import passes_diet


@pytest.mark.parametrize(
    "ingredient, diet, allowed",
    [
        ("Chicken breast", {"vegetarian": True}, False),
        ("Salmon", {"vegetarian": True}, False),
        ("Salmon", {"pescatarian": True}, True),
        ("Chicken", {"pescatarian": True}, False),
        ("Peanut butter", {"vegan": True}, True),
        ("Coconut milk", {"vegan": True, "dairy_free": True}, True),
        ("Milk", {"vegan": True}, False),
        ("Eggplant", {"vegan": True}, True),
        ("Egg fried rice", {"vegan": True}, False),
        ("Honey", {"vegan": True}, False),
        ("Spaghetti", {"gluten_free": True}, False),
        ("Rice", {"gluten_free": True}, True),
        ("Cheddar cheese", {"dairy_free": True}, False),
        ("Bacon", {"halal": True}, False),
        ("Red wine", {"halal": True}, False),
        ("Lemon", {"halal": True, "vegan": True, "gluten_free": True, "dairy_free": True}, True),
    ],
)
def test_diet_option(ingredient, diet, allowed):
    assert passes_diet([ingredient], diet) is allowed


def test_vegan_implies_vegetarian():
    assert passes_diet(["Beef"], {"vegan": True}) is False

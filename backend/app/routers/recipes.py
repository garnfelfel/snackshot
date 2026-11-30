from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.deps import get_current_user
from app.models import User
from app.services import recipe_service
from app.schemas import RecipeDetail, RecipeSummary

# Every route here needs a logged-in user.
router = APIRouter(prefix="/recipes", tags=["recipes"], dependencies=[Depends(get_current_user)])


@router.get("", response_model=list[RecipeSummary])
async def search_recipes(
    ingredients: str = Query(..., description="Comma separated, e.g. egg,tomato,cheese"),
    user: User = Depends(get_current_user),
):
    try:
        # Recipes that break the user's diet or allergies are left out.
        return await recipe_service.find_recipes(ingredients.split(","), user.diet_preferences or {})
    except recipe_service.RecipeServiceError as error:
        raise HTTPException(status_code=503, detail=str(error))


@router.get("/{recipe_id}", response_model=RecipeDetail)
async def recipe_detail(recipe_id: str):
    try:
        recipe = await recipe_service.get_recipe(recipe_id)
    except recipe_service.RecipeServiceError as error:
        raise HTTPException(status_code=503, detail=str(error))
    if recipe is None:
        raise HTTPException(status_code=404, detail="Recipe not found")
    return recipe

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Favorite, User
from app.schemas import FavoriteCreate, FavoriteRead

# Every route here needs a logged-in user. Users only ever see their own favorites.
router = APIRouter(prefix="/favorites", tags=["favorites"])


@router.get("", response_model=list[FavoriteRead])
def list_favorites(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(Favorite).where(Favorite.user_id == user.id).order_by(Favorite.created_at.desc())
    return db.scalars(query).all()


@router.post("", response_model=FavoriteRead, status_code=status.HTTP_201_CREATED)
def add_favorite(data: FavoriteCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.scalar(select(Favorite).where(Favorite.user_id == user.id, Favorite.recipe_id == data.recipe_id))
    if existing:
        raise HTTPException(status_code=409, detail="Recipe is already in your favorites")
    favorite = Favorite(user_id=user.id, **data.model_dump())
    db.add(favorite)
    db.commit()
    db.refresh(favorite)
    return favorite


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_favorite(recipe_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    favorite = db.scalar(select(Favorite).where(Favorite.user_id == user.id, Favorite.recipe_id == recipe_id))
    if favorite is None:
        raise HTTPException(status_code=404, detail="Favorite not found")
    db.delete(favorite)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

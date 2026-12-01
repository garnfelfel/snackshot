"""Community: recipes posted by users, following people, and sharing recipes with them."""
import uuid
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Follow, RecipeShare, User, UserRecipe
from app.routers import scans as scans_router
from app.schemas.social import (
    AuthorRead,
    PersonRead,
    ShareCreate,
    ShareRead,
    UserRecipeCreate,
    UserRecipeRead,
)

# Every route here needs a logged-in user. Recipes posted here are public; shares are private.
router = APIRouter(tags=["community"])

MAX_RECIPE_IMAGE_BYTES = 8 * 1024 * 1024
RECIPE_IMAGE_SIDE = 1024


def _recipe_dir() -> Path:
    return scans_router.UPLOAD_DIR / "recipes"


def _person(user: User, me: User, db: Session) -> PersonRead:
    """Public numbers for a user, and whether the logged-in user follows them."""
    recipe_count = db.scalar(select(func.count(UserRecipe.id)).where(UserRecipe.author_id == user.id)) or 0
    follower_count = db.scalar(select(func.count(Follow.id)).where(Follow.followed_id == user.id)) or 0
    following_count = db.scalar(select(func.count(Follow.id)).where(Follow.follower_id == user.id)) or 0
    is_following = db.scalar(
        select(Follow.id).where(Follow.follower_id == me.id, Follow.followed_id == user.id)
    ) is not None
    return PersonRead(
        id=user.id,
        username=user.username,
        avatar_path=user.avatar_path,
        recipe_count=recipe_count,
        follower_count=follower_count,
        following_count=following_count,
        is_following=is_following,
        is_me=user.id == me.id,
    )


def _get_recipe_or_404(recipe_id: int, db: Session) -> UserRecipe:
    recipe = db.get(UserRecipe, recipe_id)
    if recipe is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found")
    return recipe


def _share_out(share: RecipeShare, db: Session) -> ShareRead:
    sender = db.get(User, share.sender_id)
    return ShareRead(
        id=share.id,
        sender=AuthorRead(id=sender.id, username=sender.username, avatar_path=sender.avatar_path),
        source=share.source,
        ref=share.ref,
        title=share.title,
        image=share.image,
        created_at=share.created_at,
        seen=share.seen,
    )


# ---------- Recipes posted by users ----------

@router.post("/user-recipes", response_model=UserRecipeRead, status_code=status.HTTP_201_CREATED)
def create_user_recipe(data: UserRecipeCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    recipe = UserRecipe(
        author_id=user.id,
        title=data.title.strip(),
        description=data.description.strip(),
        steps=data.steps.strip(),
        ingredients=[item.model_dump() for item in data.ingredients],
    )
    db.add(recipe)
    db.commit()
    db.refresh(recipe)
    return recipe


@router.get("/user-recipes/{recipe_id}", response_model=UserRecipeRead)
def get_user_recipe(recipe_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_recipe_or_404(recipe_id, db)


@router.delete("/user-recipes/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_recipe(recipe_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    recipe = _get_recipe_or_404(recipe_id, db)
    if recipe.author_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only delete your own recipes")
    if recipe.image_path:
        (scans_router.UPLOAD_DIR / recipe.image_path.removeprefix("/uploads/")).unlink(missing_ok=True)
    db.delete(recipe)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/user-recipes/{recipe_id}/image", response_model=UserRecipeRead)
def upload_recipe_image(
    recipe_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    recipe = _get_recipe_or_404(recipe_id, db)
    if recipe.author_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only change your own recipes")

    data = file.file.read(MAX_RECIPE_IMAGE_BYTES + 1)
    if len(data) > MAX_RECIPE_IMAGE_BYTES:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail="The photo is larger than 8 MB")
    try:
        with Image.open(BytesIO(data)) as img:
            if img.format not in ("JPEG", "PNG"):
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a JPG or PNG photo")
            picture = ImageOps.exif_transpose(img).convert("RGB")
            picture.thumbnail((RECIPE_IMAGE_SIDE, RECIPE_IMAGE_SIDE))
            buffer = BytesIO()
            picture.save(buffer, format="JPEG", quality=85)
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a JPG or PNG photo")

    _recipe_dir().mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.jpg"
    (_recipe_dir() / filename).write_bytes(buffer.getvalue())
    if recipe.image_path:
        (scans_router.UPLOAD_DIR / recipe.image_path.removeprefix("/uploads/")).unlink(missing_ok=True)
    recipe.image_path = f"/uploads/recipes/{filename}"
    db.commit()
    db.refresh(recipe)
    return recipe


@router.get("/feed", response_model=list[UserRecipeRead])
def feed(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Newest recipes from the people the user follows."""
    query = (
        select(UserRecipe)
        .join(Follow, Follow.followed_id == UserRecipe.author_id)
        .where(Follow.follower_id == user.id)
        .order_by(desc(UserRecipe.created_at))
        .limit(50)
    )
    return db.scalars(query).all()


# ---------- People ----------

@router.get("/people/search", response_model=list[PersonRead])
def search_people(
    q: str = Query(min_length=1, max_length=50),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        select(User)
        .where(func.lower(User.username).contains(q.strip().lower()), User.id != user.id)
        .order_by(User.username)
        .limit(10)
    )
    return [_person(found, user, db) for found in db.scalars(query).all()]


@router.get("/people/{user_id}", response_model=PersonRead)
def get_person(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    found = db.get(User, user_id)
    if found is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return _person(found, user, db)


@router.get("/people/{user_id}/recipes", response_model=list[UserRecipeRead])
def person_recipes(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if db.get(User, user_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    query = select(UserRecipe).where(UserRecipe.author_id == user_id).order_by(desc(UserRecipe.created_at))
    return db.scalars(query).all()


@router.post("/people/{user_id}/follow", status_code=status.HTTP_204_NO_CONTENT)
def follow_person(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user_id == user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot follow yourself")
    if db.get(User, user_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    already = db.scalar(select(Follow.id).where(Follow.follower_id == user.id, Follow.followed_id == user_id))
    if already is None:
        db.add(Follow(follower_id=user.id, followed_id=user_id))
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/people/{user_id}/follow", status_code=status.HTTP_204_NO_CONTENT)
def unfollow_person(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    follow = db.scalar(select(Follow).where(Follow.follower_id == user.id, Follow.followed_id == user_id))
    if follow is not None:
        db.delete(follow)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Sharing recipes with a user ----------

@router.post("/shares", response_model=ShareRead, status_code=status.HTTP_201_CREATED)
def share_recipe(data: ShareCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    recipient = db.scalar(select(User).where(func.lower(User.username) == data.recipient_username.strip().lower()))
    if recipient is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No user with that username")
    if recipient.id == user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot share a recipe with yourself")
    if data.source == "user":
        if not data.ref.isdigit() or db.get(UserRecipe, int(data.ref)) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found")

    share = RecipeShare(
        sender_id=user.id,
        recipient_id=recipient.id,
        source=data.source,
        ref=data.ref,
        title=data.title.strip(),
        image=data.image,
    )
    db.add(share)
    db.commit()
    db.refresh(share)
    return _share_out(share, db)


@router.get("/shares/inbox", response_model=list[ShareRead])
def inbox(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(RecipeShare).where(RecipeShare.recipient_id == user.id).order_by(desc(RecipeShare.created_at)).limit(100)
    return [_share_out(share, db) for share in db.scalars(query).all()]


@router.get("/shares/unseen-count")
def unseen_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.scalar(
        select(func.count(RecipeShare.id)).where(RecipeShare.recipient_id == user.id, RecipeShare.seen.is_(False))
    )
    return {"count": count or 0}


@router.put("/shares/{share_id}/seen", status_code=status.HTTP_204_NO_CONTENT)
def mark_share_seen(share_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    share = db.scalar(select(RecipeShare).where(RecipeShare.id == share_id, RecipeShare.recipient_id == user.id))
    if share is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared recipe not found")
    share.seen = True
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

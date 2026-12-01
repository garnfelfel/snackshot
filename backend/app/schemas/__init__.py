"""Pydantic schemas: the shape of the JSON the API receives and sends."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Users and auth ----------
class UserCreate(BaseModel):
    email: EmailStr
    username: str = Field(min_length=2, max_length=50)
    password: str = Field(min_length=6, max_length=72)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, min_length=2, max_length=50)
    diet_preferences: dict | None = None


class UserRead(BaseModel):
    """What we send back about a user. hashed_password is never included."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    username: str
    diet_preferences: dict
    avatar_path: str | None = None
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ---------- Scans ----------
class Box(BaseModel):
    x: float
    y: float
    width: float
    height: float


class ScanItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    confidence: float
    box_x: float
    box_y: float
    box_width: float
    box_height: float


class ScanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    image_path: str
    created_at: datetime
    items: list[ScanItemRead]


# ---------- Favorites ----------
class FavoriteCreate(BaseModel):
    recipe_id: str
    recipe_title: str
    recipe_image: str | None = None


class FavoriteRead(FavoriteCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


# ---------- Recipes ----------
class RecipeSummary(BaseModel):
    id: str
    title: str
    image: str | None
    used_ingredients: list[str]
    missing_ingredients: list[str]


class RecipeIngredient(BaseModel):
    name: str
    measure: str


class RecipeDetail(BaseModel):
    id: str
    title: str
    image: str | None
    category: str | None
    area: str | None
    ingredients: list[RecipeIngredient]
    instructions: str
    source_url: str | None


# ---------- Scans ----------
class ScanItemRead(BaseModel):
    """One food found in a scan, with its box on the photo (pixels)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    label: str
    confidence: float
    box_x: int
    box_y: int
    box_width: int
    box_height: int
    # True when this food breaks the user's current diet or allergies (computed on each read).
    excluded: bool = False


class ScanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    image_path: str
    created_at: datetime
    items: list[ScanItemRead]

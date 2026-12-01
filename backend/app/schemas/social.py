"""Shapes of the community JSON: user recipes, people, follows and shared recipes."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class IngredientIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    measure: str = Field(default="", max_length=40)


class UserRecipeCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)
    steps: str = Field(min_length=5, max_length=5000)
    ingredients: list[IngredientIn] = Field(min_length=1, max_length=50)


class AuthorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    avatar_path: str | None = None


class UserRecipeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    steps: str
    ingredients: list[IngredientIn]
    image_path: str | None = None
    created_at: datetime
    author: AuthorRead


class PersonRead(BaseModel):
    id: int
    username: str
    avatar_path: str | None = None
    recipe_count: int
    follower_count: int
    following_count: int
    is_following: bool
    is_me: bool


class ShareCreate(BaseModel):
    recipient_username: str = Field(min_length=2, max_length=50)
    source: Literal["mealdb", "user"]
    ref: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=1, max_length=120)
    image: str | None = Field(default=None, max_length=255)


class ShareRead(BaseModel):
    id: int
    sender: AuthorRead
    source: str
    ref: str
    title: str
    image: str | None = None
    created_at: datetime
    seen: bool

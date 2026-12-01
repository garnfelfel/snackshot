"""Community tables: recipes posted by users, follows between users, and recipes shared with a user."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class UserRecipe(Base):
    """A recipe written and posted by a user. Visible to everyone."""

    __tablename__ = "user_recipes"

    id: Mapped[int] = mapped_column(primary_key=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    steps: Mapped[str] = mapped_column(Text)
    # Example: [{"name": "egg", "measure": "2"}]
    ingredients: Mapped[list] = mapped_column(JSON, default=list)
    image_path: Mapped[str | None] = mapped_column(String(255), nullable=True, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)

    author: Mapped["User"] = relationship()


class Follow(Base):
    """One user follows another. A pair can only exist once."""

    __tablename__ = "follows"
    __table_args__ = (UniqueConstraint("follower_id", "followed_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    follower_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    followed_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class RecipeShare(Base):
    """A recipe one user sent to another. Title and image are copied so the inbox needs no lookup."""

    __tablename__ = "recipe_shares"

    id: Mapped[int] = mapped_column(primary_key=True)
    sender_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    recipient_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    # "mealdb" for TheMealDB recipes (ref = meal id), "user" for community recipes (ref = user_recipes.id)
    source: Mapped[str] = mapped_column(String(10))
    ref: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(120))
    image: Mapped[str | None] = mapped_column(String(255), nullable=True, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    seen: Mapped[bool] = mapped_column(Boolean, default=False)

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Favorite, Scan, User
from app.schemas import UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserRead)
def read_me(user: User = Depends(get_current_user)):
    return user


@router.put("/me", response_model=UserRead)
def update_me(data: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if data.username is not None:
        user.username = data.username
    if data.diet_preferences is not None:
        user.diet_preferences = data.diet_preferences
    db.commit()
    db.refresh(user)
    return user


@router.get("/me/stats")
def read_my_stats(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Numbers for the profile page: how much the user has used the app."""
    scans = db.scalars(select(Scan).where(Scan.user_id == user.id)).all()
    return {
        "scan_count": len(scans),
        "items_spotted": sum(len(scan.items) for scan in scans),
        "favorite_count": db.scalar(select(func.count(Favorite.id)).where(Favorite.user_id == user.id)) or 0,
        "last_scan_at": max((scan.created_at for scan in scans), default=None),
    }

import uuid
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Favorite, Scan, User
from app.routers import scans as scans_router
from app.schemas import UserRead, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])

AVATAR_SIZE = 256  # profile photos are cropped to a square of this size
MAX_AVATAR_BYTES = 5 * 1024 * 1024  # 5 MB


def _avatar_dir() -> Path:
    # Profile photos live next to the scan photos, in uploads/avatars/.
    return scans_router.UPLOAD_DIR / "avatars"


def _delete_avatar_file(avatar_path: str | None) -> None:
    if avatar_path:
        (scans_router.UPLOAD_DIR / avatar_path.removeprefix("/uploads/")).unlink(missing_ok=True)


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


@router.post("/me/avatar", response_model=UserRead)
def upload_avatar(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Set the profile photo. The photo is cropped to a square and saved as JPEG."""
    data = file.file.read(MAX_AVATAR_BYTES + 1)
    if len(data) > MAX_AVATAR_BYTES:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail="The photo is larger than 5 MB")
    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            if img.format not in ("JPEG", "PNG"):
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a JPG or PNG photo")
            square = ImageOps.fit(ImageOps.exif_transpose(img).convert("RGB"), (AVATAR_SIZE, AVATAR_SIZE))
            buffer = BytesIO()
            square.save(buffer, format="JPEG", quality=88)
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a JPG or PNG photo")

    _avatar_dir().mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.jpg"
    (_avatar_dir() / filename).write_bytes(buffer.getvalue())

    # Replace the old photo, so the folder does not fill up with unused files.
    _delete_avatar_file(user.avatar_path)
    user.avatar_path = f"/uploads/avatars/{filename}"
    db.commit()
    db.refresh(user)
    return user


@router.delete("/me/avatar", response_model=UserRead)
def remove_avatar(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _delete_avatar_file(user.avatar_path)
    user.avatar_path = None
    db.commit()
    db.refresh(user)
    return user

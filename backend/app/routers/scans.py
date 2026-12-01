"""Fridge photo scans: upload a photo, detect the food in it, read past scans."""
import uuid
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Scan, ScanItem, User
from app.schemas import ScanRead
from app.services.detection_service import get_detection_service
from app.services.recipe_service import passes_diet

# Every route here needs a logged-in user. Users only ever see their own scans.
router = APIRouter(prefix="/scans", tags=["scans"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png"}
UPLOAD_DIR = Path(settings.UPLOAD_DIR)


def _image_extension(data: bytes) -> str | None:
    """Return ".jpg" or ".png" if the bytes are a real JPEG or PNG image, otherwise None."""
    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
            return ALLOWED_FORMATS.get(img.format)
    except (UnidentifiedImageError, OSError):
        return None


@router.post("", response_model=ScanRead, status_code=status.HTTP_201_CREATED)
def create_scan(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Read one byte past the limit, so an oversized upload is detected without loading it all.
    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail="The photo is larger than 10 MB")

    extension = _image_extension(data)
    if extension is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a JPG or PNG photo")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{extension}"
    path = UPLOAD_DIR / filename
    path.write_bytes(data)

    try:
        detection = get_detection_service().detect_items(str(path))
    except Exception as exc:
        # Do not keep a photo that has no scan record.
        path.unlink(missing_ok=True)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Food detection failed, please try again") from exc

    # Leave out foods that break the user's diet or allergies (e.g. meat for vegetarians).
    diet = user.diet_preferences or {}
    allowed_items = [item for item in detection.items if passes_diet([item.label], diet)]

    scan = Scan(user_id=user.id, image_path=f"/uploads/{filename}")
    scan.items = [
        ScanItem(
            label=item.label,
            confidence=item.confidence,
            box_x=item.box_x,
            box_y=item.box_y,
            box_width=item.box_width,
            box_height=item.box_height,
        )
        for item in allowed_items
    ]
    db.add(scan)
    db.commit()
    db.refresh(scan)
    return scan


@router.get("", response_model=list[ScanRead])
def list_scans(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(Scan).where(Scan.user_id == user.id).order_by(Scan.created_at.desc())
    return db.scalars(query).all()


@router.get("/{scan_id}", response_model=ScanRead)
def get_scan(scan_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    # Another user's scan is reported as "not found", so ids cannot be guessed.
    scan = db.scalar(select(Scan).where(Scan.id == scan_id, Scan.user_id == user.id))
    if scan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return scan

"""Profile stats: counts of the user's scans, detected items and favorites."""
from io import BytesIO

from PIL import Image

from app.routers import scans as scans_router
from app.services.detection_service import DetectedItem, DetectionResult


class FakeDetection:
    def detect_items(self, image_path):
        return DetectionResult(items=[
            DetectedItem(label="apple", confidence=0.9, box_x=1, box_y=1, box_width=5, box_height=5),
            DetectedItem(label="carrot", confidence=0.8, box_x=2, box_y=2, box_width=5, box_height=5),
        ])


def _png() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (8, 8), color=(1, 2, 3)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_stats_require_token(client):
    assert client.get("/users/me/stats").status_code == 401


def test_new_user_has_zero_stats(client, auth_headers):
    body = client.get("/users/me/stats", headers=auth_headers).json()
    assert body == {"scan_count": 0, "items_spotted": 0, "favorite_count": 0, "last_scan_at": None}


def test_stats_count_scans_items_and_favorites(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    monkeypatch.setattr(scans_router, "get_detection_service", lambda: FakeDetection())
    client.post("/scans", files={"file": ("a.png", _png(), "image/png")}, headers=auth_headers)
    client.post("/scans", files={"file": ("b.png", _png(), "image/png")}, headers=auth_headers)
    client.post("/favorites", json={"recipe_id": "1", "recipe_title": "Soup", "recipe_image": None}, headers=auth_headers)

    body = client.get("/users/me/stats", headers=auth_headers).json()
    assert body["scan_count"] == 2
    assert body["items_spotted"] == 4
    assert body["favorite_count"] == 1
    assert body["last_scan_at"] is not None

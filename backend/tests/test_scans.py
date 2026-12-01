"""Scans API: upload a photo, read own scans, other users' scans are hidden."""
from io import BytesIO

import pytest
from PIL import Image

from app.routers import scans as scans_router
from app.services.detection_service import DetectedItem, DetectionResult


class FakeDetection:
    """Stands in for the Claude vision call, so tests never hit the real API."""

    def __init__(self, items=None, error=None):
        self.items = items if items is not None else [
            DetectedItem(label="apple", confidence=0.91, box_x=120, box_y=80, box_width=60, box_height=55),
            DetectedItem(label="carrot", confidence=0.80, box_x=10, box_y=20, box_width=30, box_height=40),
        ]
        self.error = error

    def detect_items(self, image_path):
        if self.error:
            raise self.error
        return DetectionResult(items=self.items)


def _png_bytes() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (64, 48), color=(200, 30, 30)).save(buffer, format="PNG")
    return buffer.getvalue()


def _register_and_login(client, email, username):
    client.post("/auth/register", json={"email": email, "username": username, "password": "secret123"})
    token = client.post("/auth/login", json={"email": email, "password": "secret123"}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def upload_dir(tmp_path, monkeypatch):
    """Save photos in a temporary folder instead of the real uploads folder."""
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    return tmp_path


@pytest.fixture
def fake_detection(monkeypatch):
    fake = FakeDetection()
    monkeypatch.setattr(scans_router, "get_detection_service", lambda: fake)
    return fake


def test_scans_require_token(client):
    assert client.get("/scans").status_code == 401
    assert client.get("/scans/1").status_code == 401
    assert client.post("/scans", files={"file": ("a.png", _png_bytes(), "image/png")}).status_code == 401


def test_upload_rejects_non_image(client, auth_headers, upload_dir, fake_detection):
    response = client.post(
        "/scans", files={"file": ("notes.txt", b"not a photo", "text/plain")}, headers=auth_headers
    )
    assert response.status_code == 400
    assert list(upload_dir.iterdir()) == []


def test_upload_rejects_too_large_file(client, auth_headers, upload_dir, fake_detection):
    too_big = b"\0" * (10 * 1024 * 1024 + 1)
    response = client.post("/scans", files={"file": ("big.png", too_big, "image/png")}, headers=auth_headers)
    assert response.status_code == 413


def test_upload_saves_photo_and_items(client, auth_headers, upload_dir, fake_detection):
    response = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    assert response.status_code == 201
    body = response.json()
    assert body["image_path"].startswith("/uploads/") and body["image_path"].endswith(".png")
    assert [item["label"] for item in body["items"]] == ["apple", "carrot"]
    assert body["items"][0]["box_x"] == 120
    assert (upload_dir / body["image_path"].removeprefix("/uploads/")).exists()


def test_detection_failure_returns_502_and_keeps_no_photo(client, auth_headers, upload_dir, monkeypatch):
    monkeypatch.setattr(scans_router, "get_detection_service", lambda: FakeDetection(error=RuntimeError("API down")))
    response = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    assert response.status_code == 502
    assert list(upload_dir.iterdir()) == []


def test_vegetarian_user_does_not_get_meat_items(client, auth_headers, upload_dir, monkeypatch):
    monkeypatch.setattr(
        scans_router,
        "get_detection_service",
        lambda: FakeDetection(items=[
            DetectedItem(label="apple", confidence=0.9, box_x=1, box_y=1, box_width=10, box_height=10),
            DetectedItem(label="chicken", confidence=0.8, box_x=2, box_y=2, box_width=10, box_height=10),
        ]),
    )
    client.put("/users/me", json={"diet_preferences": {"vegetarian": True}}, headers=auth_headers)

    response = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    assert response.status_code == 201
    items = {item["label"]: item["excluded"] for item in response.json()["items"]}
    assert items == {"apple": False, "chicken": True}


def test_allergy_marks_matching_items_excluded(client, auth_headers, upload_dir, fake_detection):
    client.put("/users/me", json={"diet_preferences": {"allergies": ["carrot"]}}, headers=auth_headers)

    response = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    assert response.status_code == 201
    items = {item["label"]: item["excluded"] for item in response.json()["items"]}
    assert items == {"apple": False, "carrot": True}


def test_diet_change_applies_to_past_scans(client, auth_headers, upload_dir, fake_detection):
    created = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    scan_id = created.json()["id"]
    assert not any(item["excluded"] for item in created.json()["items"])

    client.put("/users/me", json={"diet_preferences": {"allergies": ["apple"]}}, headers=auth_headers)

    fetched = client.get(f"/scans/{scan_id}", headers=auth_headers).json()
    items = {item["label"]: item["excluded"] for item in fetched["items"]}
    assert items == {"apple": True, "carrot": False}


def test_list_and_get_own_scans(client, auth_headers, upload_dir, fake_detection):
    created = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    scan_id = created.json()["id"]

    listed = client.get("/scans", headers=auth_headers)
    assert listed.status_code == 200
    assert [scan["id"] for scan in listed.json()] == [scan_id]

    fetched = client.get(f"/scans/{scan_id}", headers=auth_headers)
    assert fetched.status_code == 200
    assert len(fetched.json()["items"]) == 2


def test_other_users_scan_is_not_found(client, auth_headers, upload_dir, fake_detection):
    created = client.post("/scans", files={"file": ("fridge.png", _png_bytes(), "image/png")}, headers=auth_headers)
    scan_id = created.json()["id"]

    other_headers = _register_and_login(client, "other@test.com", "other")
    assert client.get(f"/scans/{scan_id}", headers=other_headers).status_code == 404
    assert client.get("/scans", headers=other_headers).json() == []


def test_missing_scan_is_not_found(client, auth_headers, upload_dir):
    assert client.get("/scans/999", headers=auth_headers).status_code == 404

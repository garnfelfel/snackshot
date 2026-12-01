"""Profile photo: upload, replace, remove, and the rules for what is accepted."""
from io import BytesIO

from PIL import Image

from app.routers import scans as scans_router


def _image_bytes(fmt: str = "PNG", size=(300, 120)) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, color=(200, 80, 40)).save(buffer, format=fmt)
    return buffer.getvalue()


def test_avatar_requires_token(client):
    assert client.post("/users/me/avatar", files={"file": ("a.png", _image_bytes(), "image/png")}).status_code == 401


def test_upload_avatar_crops_to_square_and_saves(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    response = client.post("/users/me/avatar", files={"file": ("me.png", _image_bytes(), "image/png")}, headers=auth_headers)
    assert response.status_code == 200
    path = response.json()["avatar_path"]
    assert path.startswith("/uploads/avatars/") and path.endswith(".jpg")

    saved = tmp_path / "avatars" / path.split("/")[-1]
    with Image.open(saved) as img:
        assert img.size == (256, 256)


def test_avatar_is_shown_on_me(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    client.post("/users/me/avatar", files={"file": ("me.jpg", _image_bytes("JPEG"), "image/jpeg")}, headers=auth_headers)
    assert client.get("/users/me", headers=auth_headers).json()["avatar_path"].startswith("/uploads/avatars/")


def test_replacing_avatar_deletes_the_old_file(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    first = client.post("/users/me/avatar", files={"file": ("1.png", _image_bytes(), "image/png")}, headers=auth_headers)
    client.post("/users/me/avatar", files={"file": ("2.png", _image_bytes(), "image/png")}, headers=auth_headers)
    old_name = first.json()["avatar_path"].split("/")[-1]
    assert not (tmp_path / "avatars" / old_name).exists()
    assert len(list((tmp_path / "avatars").iterdir())) == 1


def test_remove_avatar(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    client.post("/users/me/avatar", files={"file": ("me.png", _image_bytes(), "image/png")}, headers=auth_headers)
    response = client.delete("/users/me/avatar", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["avatar_path"] is None
    assert list((tmp_path / "avatars").iterdir()) == []


def test_avatar_rejects_non_image(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    response = client.post("/users/me/avatar", files={"file": ("x.txt", b"not a photo", "text/plain")}, headers=auth_headers)
    assert response.status_code == 400
    assert client.get("/users/me", headers=auth_headers).json()["avatar_path"] is None


def test_avatar_rejects_gif(client, auth_headers, tmp_path, monkeypatch):
    monkeypatch.setattr(scans_router, "UPLOAD_DIR", tmp_path)
    response = client.post("/users/me/avatar", files={"file": ("a.gif", _image_bytes("GIF"), "image/gif")}, headers=auth_headers)
    assert response.status_code == 400

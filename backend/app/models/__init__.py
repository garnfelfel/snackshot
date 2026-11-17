"""Database tables. Importing this module registers every table on Base."""
from app.models.user import User
from app.models.scan import Scan, ScanItem
from app.models.favorite import Favorite

__all__ = ["User", "Scan", "ScanItem", "Favorite"]

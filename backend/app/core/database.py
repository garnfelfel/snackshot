"""Database connection: one engine, a session factory, and the get_db dependency."""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _database_url() -> str:
    """Hosting providers give "postgres://..." URLs; SQLAlchemy needs the psycopg driver named."""
    url = settings.DATABASE_URL
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


database_url = _database_url()
# check_same_thread=False is needed for SQLite because FastAPI uses several threads.
connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
engine = create_engine(database_url, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    """Every model inherits from this class."""


def get_db():
    """Give a route a database session, and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def add_missing_columns() -> None:
    """Add columns that were introduced after a database was first created.

    create_all() only creates new tables, so an existing SQLite database needs the new
    columns added by hand. Each entry is (table, column, SQL type).
    """
    from sqlalchemy import inspect, text

    new_columns = [("users", "avatar_path", "VARCHAR(255)")]
    inspector = inspect(engine)
    with engine.begin() as connection:
        for table, column, sql_type in new_columns:
            if table not in inspector.get_table_names():
                continue
            existing = {col["name"] for col in inspector.get_columns(table)}
            if column not in existing:
                connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}"))

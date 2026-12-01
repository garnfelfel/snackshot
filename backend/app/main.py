"""Snackshot API entry point. Run with: uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app import models  # noqa: F401  (registers the tables on Base)
from app.core.config import settings
from app.core.database import Base, add_missing_columns, engine
from app.routers import auth, favorites, recipes, scans, social, users

# StaticFiles needs the folder to exist when the app starts.
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create the tables if they don't exist yet.
    Base.metadata.create_all(bind=engine)
    add_missing_columns()
    yield


app = FastAPI(title="Snackshot API", lifespan=lifespan)

# Let the React app (another port) call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(recipes.router)
app.include_router(favorites.router)
app.include_router(scans.router)
app.include_router(social.router)

# Serve the uploaded fridge photos, e.g. /uploads/<name>.jpg
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}

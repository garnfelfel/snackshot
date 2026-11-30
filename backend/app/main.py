"""Snackshot API entry point. Run with: uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (registers the tables on Base)
from app.core.config import settings
from app.core.database import Base, engine
from app.routers import auth, favorites, recipes, users


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create the tables if they don't exist yet.
    Base.metadata.create_all(bind=engine)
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


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}

"""API router."""

from fastapi import APIRouter

from app.api.v1 import auth, cases, images, support, visits

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(cases.router)
api_router.include_router(visits.router)
api_router.include_router(images.router)
api_router.include_router(support.router)

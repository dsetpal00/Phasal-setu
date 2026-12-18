
"""Authentication and profile routes."""

from datetime import datetime, timezone

from fastapi import APIRouter, Response, status

from app.api.deps import CurrentUser, DbSession, TokenPayload
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    ProfileUpdate,
    RegisterRequest,
    UserResponse,
)
from app.services import auth_service
from app.services.presenters import user_schema

router = APIRouter(tags=["Authentication"])


def _auth_response(user, token: str, expires_in: int) -> AuthResponse:
    return AuthResponse(
        access_token=token,
        expires_in=expires_in,
        user=user_schema(user),
    )


@router.post(
    "/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: DbSession) -> AuthResponse:
    """Create an account and return an access token."""
    user = auth_service.register_user(
        db=db,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        district=payload.district,
        password=payload.password,
    )

    token, expires_in = auth_service.issue_token(user)
    return _auth_response(user, token, expires_in)


@router.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: DbSession) -> AuthResponse:
    """Exchange a full name and password for an access token."""
    user = auth_service.authenticate(
        db=db,
        full_name=payload.full_name,
        password=payload.password,
    )

    token, expires_in = auth_service.issue_token(user)
    return _auth_response(user, token, expires_in)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    payload: TokenPayload,
    user: CurrentUser,
    db: DbSession,
) -> Response:
    """Revoke the current access token."""
    expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
    auth_service.revoke_token(db, user, payload["jti"], expires_at)

    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/auth/me", response_model=UserResponse)
def me(user: CurrentUser) -> UserResponse:
    """Return the authenticated user."""
    return user_schema(user)


@router.patch("/users/me", response_model=UserResponse)
def update_me(
    payload: ProfileUpdate,
    user: CurrentUser,
    db: DbSession,
) -> UserResponse:
    """Update the current user's profile."""
    updated = auth_service.update_profile(
        db=db,
        user=user,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        district=payload.district,
    )

    return user_schema(updated)

"""Request dependencies."""

from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.security import decode_access_token
from app.db.models import RevokedToken, User
from app.db.session import get_db

security = HTTPBearer(auto_error=False)
DbSession = Annotated[Session, Depends(get_db)]


def get_token_payload(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> dict:
    """Decode the bearer token without logging it."""
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AppError("Authentication is required.", status_code=401, code="unauthorized")
    return decode_access_token(credentials.credentials, get_settings().secret_key)


def get_current_user(payload: Annotated[dict, Depends(get_token_payload)], db: DbSession) -> User:
    """Return the active user for a token that has not been revoked."""
    user_id = payload.get("sub")
    jti = payload.get("jti")
    if not user_id or not jti:
        raise AppError("Access token is invalid or expired.", status_code=401, code="unauthorized")
    revoked = db.scalar(select(RevokedToken).where(RevokedToken.jti == jti))
    if revoked is not None:
        raise AppError("This access token has been revoked.", status_code=401, code="token_revoked")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise AppError("Authentication is required.", status_code=401, code="unauthorized")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
TokenPayload = Annotated[dict, Depends(get_token_payload)]

"""Authentication and profile operations."""

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.ids import utcnow
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import RevokedToken, User


def register_user(db: Session, email: str, username: str, password: str, full_name: str | None) -> User:
    """Create a user after checking that the email and username are free."""
    settings = get_settings()
    existing = db.scalar(select(User).where(or_(User.email == email, User.username == username)))
    if existing is not None:
        if existing.email == email:
            raise AppError("An account with that email already exists.", status_code=409, code="conflict")
        raise AppError("That username is already taken.", status_code=409, code="conflict")
    user = User(
        email=email,
        username=username,
        full_name=full_name,
        hashed_password=hash_password(password, settings.bcrypt_rounds),
        is_active=True,
    )
    db.add(user)
    db.flush()
    return user


def authenticate(db: Session, identifier: str, password: str) -> User:
    """Authenticate by email or username."""
    user = db.scalar(select(User).where(User.email == identifier.lower()))
    if user is None:
        user = db.scalar(select(User).where(User.username == identifier))
    if user is None or not verify_password(password, user.hashed_password):
        raise AppError("Email, username, or password is incorrect.", status_code=401, code="unauthorized")
    if not user.is_active:
        raise AppError("This account is inactive.", status_code=403, code="inactive")
    return user


def issue_token(user: User) -> tuple[str, int]:
    """Issue an access token for a user."""
    settings = get_settings()
    token, _jti, _expires = create_access_token(
        user.id,
        settings.secret_key,
        settings.access_token_expire_minutes,
    )
    return token, settings.access_token_expire_minutes * 60


def revoke_token(db: Session, user: User, jti: str, expires_at) -> None:
    """Invalidate one access token. Repeating logout is safe."""
    existing = db.scalar(select(RevokedToken).where(RevokedToken.jti == jti))
    if existing is not None:
        return
    db.add(RevokedToken(jti=jti, user_id=user.id, expires_at=expires_at, revoked_at=utcnow()))
    db.flush()


def update_profile(db: Session, user: User, full_name: str | None) -> User:
    """Update the name shown on the current user's profile."""
    user.full_name = full_name
    user.updated_at = utcnow()
    db.flush()
    return user

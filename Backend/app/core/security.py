"""Password hashing and JSON Web Token helpers."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import bcrypt
import jwt

from app.core.exceptions import AppError

ALGORITHM = "HS256"


def hash_password(password: str, rounds: int) -> str:
    """Hash a password with bcrypt. The plaintext is never stored."""
    salt = bcrypt.gensalt(rounds=rounds)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Return True when the password matches the stored bcrypt hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: str, secret: str, expire_minutes: int) -> tuple[str, str, datetime]:
    """Create a signed access token and return the token, its id, and its expiry."""
    jti = str(uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
    payload = {"sub": user_id, "jti": jti, "exp": expires_at}
    token = jwt.encode(payload, secret, algorithm=ALGORITHM)
    return token, jti, expires_at


def decode_access_token(token: str, secret: str) -> dict:
    """Decode a token or raise an authentication error. The token value is not logged."""
    try:
        return jwt.decode(token, secret, algorithms=[ALGORITHM])
    except jwt.PyJWTError as exc:
        raise AppError(
            "Access token is invalid or expired.",
            status_code=401,
            code="unauthorized",
        ) from exc

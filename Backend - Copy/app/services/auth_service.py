
"""Authentication and profile operations."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import AppError
from app.core.ids import utcnow
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import RevokedToken, User


def register_user(
    db: Session,
    full_name: str,
    mobile_number: str,
    district: str,
    password: str,
) -> User:
    """Create a farmer account after checking mobile number uniqueness."""
    settings = get_settings()

    existing = db.scalar(
        select(User).where(User.mobile_number == mobile_number)
    )

    if existing is not None:
        raise AppError(
            "An account with this mobile number already exists.",
            status_code=409,
            code="conflict",
        )

    user = User(
        full_name=full_name.strip(),
        mobile_number=mobile_number,
        district=district.strip(),
        hashed_password=hash_password(password, settings.bcrypt_rounds),
        is_active=True,
    )

    db.add(user)
    db.flush()
    return user


def authenticate(db: Session, full_name: str, password: str) -> User:
    """Authenticate a farmer using full name and password."""
    matching_users = db.scalars(
        select(User).where(
            func.lower(User.full_name) == full_name.strip().lower()
        )
    ).all()

    matched_user = None

    for user in matching_users:
        if verify_password(password, user.hashed_password):
            if matched_user is not None:
                raise AppError(
                    "More than one account matches these details. "
                    "Please contact support.",
                    status_code=409,
                    code="ambiguous_account",
                )
            matched_user = user

    if matched_user is None:
        raise AppError(
            "Full name or password is incorrect.",
            status_code=401,
            code="unauthorized",
        )

    if not matched_user.is_active:
        raise AppError(
            "This account is inactive.",
            status_code=403,
            code="inactive",
        )

    return matched_user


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
    existing = db.scalar(
        select(RevokedToken).where(RevokedToken.jti == jti)
    )

    if existing is not None:
        return

    db.add(
        RevokedToken(
            jti=jti,
            user_id=user.id,
            expires_at=expires_at,
            revoked_at=utcnow(),
        )
    )
    db.flush()


def update_profile(
    db: Session,
    user: User,
    full_name: str | None = None,
    mobile_number: str | None = None,
    district: str | None = None,
) -> User:
    """Update the current farmer's profile."""
    if mobile_number is not None:
        mobile_number = (
            mobile_number.strip()
            .replace(" ", "")
            .replace("-", "")
        )

        if mobile_number.startswith("+91"):
            mobile_number = mobile_number[3:]

        if not mobile_number.isdigit() or len(mobile_number) != 10:
            raise AppError(
                "Enter a valid 10-digit mobile number.",
                status_code=422,
                code="validation_error",
            )

        existing = db.scalar(
            select(User).where(
                User.mobile_number == mobile_number,
                User.id != user.id,
            )
        )

        if existing is not None:
            raise AppError(
                "This mobile number is already registered.",
                status_code=409,
                code="conflict",
            )

        user.mobile_number = mobile_number

    if full_name is not None:
        user.full_name = full_name.strip()

    if district is not None:
        user.district = district.strip()

    user.updated_at = utcnow()
    db.flush()
    return user

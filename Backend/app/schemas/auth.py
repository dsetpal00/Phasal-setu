
"""Authentication and profile schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    mobile_number: str = Field(min_length=10, max_length=15)
    district: str = Field(min_length=2, max_length=100)
    password: str

    @field_validator("full_name", "district")
    @classmethod
    def clean_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field is required")
        return value

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        value = value.strip().replace(" ", "").replace("-", "")
        if value.startswith("+91"):
            value = value[3:]
        if not value.isdigit() or len(value) != 10:
            raise ValueError("Enter a valid 10-digit mobile number")
        return value

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        if len(value) < 8:
            raise ValueError("Password must be at least 8 characters")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return value


class LoginRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=1, max_length=72)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Full name is required")
        return value

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 bytes")
        return value


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str | None = None
    username: str | None = None
    full_name: str | None
    mobile_number: str | None = None
    district: str | None = None
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class ProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    mobile_number: str | None = Field(default=None, min_length=10, max_length=15)
    district: str | None = Field(default=None, min_length=2, max_length=100)

    @field_validator("full_name", "district")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value

    @field_validator("mobile_number")
    @classmethod
    def validate_optional_mobile(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip().replace(" ", "").replace("-", "")
        if value.startswith("+91"):
            value = value[3:]
        if not value.isdigit() or len(value) != 10:
            raise ValueError("Enter a valid 10-digit mobile number")
        return value

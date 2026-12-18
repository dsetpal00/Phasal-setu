"""Application settings loaded from the environment."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime configuration. Secrets and machine-specific paths come from the environment."""

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Wheat Disease Monitoring API"
    env: str = "development"
    secret_key: str = "change-me"
    access_token_expire_minutes: int = 720
    database_url: str = "sqlite:///./wheat.db"
    cors_origins: str = "http://localhost:3000,http://localhost:5173"
    storage_dir: str = "storage"
    max_upload_bytes: int = 8 * 1024 * 1024
    max_images_per_visit: int = 20
    min_image_edge: int = 32
    max_image_edge: int = 8000
    bcrypt_rounds: int = 12
    model_path: str = ""
    model_labels_path: str = ""
    model_name: str = "wheat-disease-cnn"
    model_version: str = "unconfigured"
    model_architecture: str = "MobileNetV2"
    model_input_size: int = 224
    model_preprocess: str = "mobilenet_v2"
    aggregation_method: str = "mean_probability"
    temporal_model_path: str = ""
    fallback_confidence_threshold: float = 0.75
    kindwise_fallback_enabled: bool = True
    kindwise_api_key: str = ""
    kindwise_api_url: str = "https://crop.kindwise.com/api/v1/identification"
    kindwise_timeout_seconds: float = 20.0
    advisory_path: str = "data/advisories.json"

    @field_validator("bcrypt_rounds")
    @classmethod
    def check_rounds(cls, value: int) -> int:
        if value < 4 or value > 15:
            raise ValueError("BCRYPT_ROUNDS must be between 4 and 15")
        return value

    @field_validator("aggregation_method")
    @classmethod
    def check_aggregation(cls, value: str) -> str:
        allowed = {"mean_probability", "majority_vote"}
        if value not in allowed:
            raise ValueError("AGGREGATION_METHOD must be mean_probability or majority_vote")
        return value

    @field_validator("model_preprocess")
    @classmethod
    def check_preprocess(cls, value: str) -> str:
        allowed = {"rescale_01", "mobilenet_v2", "efficientnet", "raw_255"}
        if value not in allowed:
            raise ValueError("MODEL_PREPROCESS must be rescale_01, mobilenet_v2, or efficientnet")
        return value

    @field_validator("model_input_size")
    @classmethod
    def check_input_size(cls, value: int) -> int:
        if value < 32 or value > 512:
            raise ValueError("MODEL_INPUT_SIZE must be between 32 and 512")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    def _resolve(self, value: str) -> Path:
        path = Path(value)
        if not path.is_absolute():
            path = PROJECT_ROOT / path
        return path

    @property
    def storage_path(self) -> Path:
        return self._resolve(self.storage_dir)

    @property
    def advisory_file(self) -> Path:
        return self._resolve(self.advisory_path)

    @property
    def resolved_model_path(self) -> Path | None:
        if not self.model_path.strip():
            return None
        return self._resolve(self.model_path.strip())

    @property
    def resolved_labels_path(self) -> Path | None:
        if not self.model_labels_path.strip():
            return None
        return self._resolve(self.model_labels_path.strip())


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings object."""
    return Settings()

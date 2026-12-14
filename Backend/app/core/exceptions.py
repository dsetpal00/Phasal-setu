"""Application errors raised by services and translated by the API layer."""


class AppError(Exception):
    """Expected application failure with a stable client-facing code."""

    def __init__(self, message: str, status_code: int = 400, code: str = "error") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


class ModelUnavailableError(AppError):
    """Raised when inference is requested and no trained model can be used."""

    def __init__(self, message: str = "The trained disease model is not available.") -> None:
        super().__init__(message, status_code=503, code="model_unavailable")


def not_found(name: str) -> AppError:
    """Build a 404 that does not reveal whether another user owns the resource."""
    return AppError(f"{name} was not found.", status_code=404, code="not_found")

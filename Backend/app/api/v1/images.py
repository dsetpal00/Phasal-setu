"""Image upload, preview, and visit analysis routes."""

from fastapi import APIRouter, File, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.exceptions import not_found
from app.schemas.monitoring import AnalysisResponse, ImageResponse, PredictionResponse, UploadResponse, VisitResponse
from app.services.access import get_owned_image, get_owned_visit
from app.services.analysis_service import analyze_visit
from app.services.image_service import save_images
from app.services.paths import storage_file
from app.services.presenters import image_schema, prediction_schema, visit_schema, assessment_schema, comparison_schema

router = APIRouter(tags=["Images and analysis"])


@router.post("/visits/{visit_id}/images", response_model=UploadResponse)
async def upload_images(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
    files: list[UploadFile] = File(...),
) -> JSONResponse:
    """Store one or more JPEG or PNG photographs on an open visit."""
    settings = get_settings()
    payloads: list[tuple[str | None, bytes]] = []
    for upload in files:
        payloads.append((upload.filename, await upload.read(settings.max_upload_bytes + 1)))
    accepted, rejected = save_images(db, user, visit_id, payloads)
    body = UploadResponse(
        accepted=[image_schema(image, include_prediction=False) for image in accepted],
        rejected=[{"filename": item.filename, "reason": item.reason} for item in rejected],
    )
    status_code = 201 if accepted else 422
    return JSONResponse(status_code=status_code, content=body.model_dump(mode="json"))


@router.get("/visits/{visit_id}/images", response_model=list[ImageResponse])
def list_images(visit_id: str, user: CurrentUser, db: DbSession) -> list[ImageResponse]:
    """List images stored for a visit."""
    visit = get_owned_visit(db, user, visit_id)
    images = sorted(visit.images, key=lambda image: (image.created_at, image.id))
    return [image_schema(image) for image in images]


@router.get("/images/{image_id}", response_model=ImageResponse)
def get_image(image_id: str, user: CurrentUser, db: DbSession) -> ImageResponse:
    """Return metadata for one owned image."""
    return image_schema(get_owned_image(db, user, image_id))


@router.get("/images/{image_id}/file")
def get_image_file(image_id: str, user: CurrentUser, db: DbSession) -> FileResponse:
    """Stream an owned image. The path cannot leave the storage directory."""
    image = get_owned_image(db, user, image_id)
    path = storage_file(image.relative_path)
    if not path.is_file():
        raise not_found("Image file")
    return FileResponse(path, media_type=image.content_type, filename=image.original_filename)


@router.get("/images/{image_id}/prediction", response_model=PredictionResponse)
def get_prediction(image_id: str, user: CurrentUser, db: DbSession) -> PredictionResponse:
    """Return the image-level prediction. This is not the visit assessment."""
    image = get_owned_image(db, user, image_id)
    if image.prediction is None:
        raise not_found("Image prediction")
    return prediction_schema(image.prediction)


@router.post("/visits/{visit_id}/analyze", response_model=AnalysisResponse)
def analyze(visit_id: str, request: Request, user: CurrentUser, db: DbSession) -> AnalysisResponse:
    """Classify each image, aggregate the visit, and compare it with the previous visit."""
    result = analyze_visit(db, user, visit_id, request.app.state.inference)
    visit = result["visit"]
    return AnalysisResponse(
        visit=visit_schema(visit, include_images=True),
        assessment=assessment_schema(result["assessment"]),
        comparison=None if result["comparison"] is None else comparison_schema(result["comparison"]),
        predictions=[prediction_schema(item) for item in result["predictions"]],
    )

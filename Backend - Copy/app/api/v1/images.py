
"""Image upload, preview, and visit analysis routes."""

from fastapi import APIRouter, File, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.exceptions import not_found, AppError
from app.schemas.monitoring import (
    AnalysisResponse,
    ImageResponse,
    PredictionResponse,
    UploadResponse,
)
from app.services.access import (
    get_owned_image,
    get_owned_inspection,
    get_owned_visit,
)
from app.services.analysis_service import analyze_visit
from app.services.image_service import save_images
from app.services.paths import storage_file
from app.services.presenters import (
    image_schema,
    prediction_schema,
    visit_schema,
    assessment_schema,
    comparison_schema,
)

router = APIRouter(tags=["Images and analysis"])


@router.post(
    "/inspections/{inspection_id}/images",
    response_model=UploadResponse,
)
async def upload_inspection_images(
    inspection_id: str,
    user: CurrentUser,
    db: DbSession,
    files: list[UploadFile] = File(...),
) -> JSONResponse:
    """Upload JPEG or PNG photographs to a specific inspection."""
    settings = get_settings()

    inspection = get_owned_inspection(db, user, inspection_id)

    payloads: list[tuple[str | None, bytes]] = []
    for upload in files:
        payloads.append(
            (
                upload.filename,
                await upload.read(settings.max_upload_bytes + 1),
            )
        )

    accepted, rejected = save_images(
        db=db,
        user=user,
        visit_id=inspection.visit_id,
        inspection_id=inspection.id,
        uploads=payloads,
    )

    body = UploadResponse(
        accepted=[
            image_schema(image, include_prediction=False)
            for image in accepted
        ],
        rejected=[
            {
                "filename": item.filename,
                "reason": item.reason,
            }
            for item in rejected
        ],
    )

    status_code = 201 if accepted else 422

    return JSONResponse(
        status_code=status_code,
        content=body.model_dump(mode="json"),
    )


@router.get(
    "/inspections/{inspection_id}/images",
    response_model=list[ImageResponse],
)
def list_inspection_images(
    inspection_id: str,
    user: CurrentUser,
    db: DbSession,
) -> list[ImageResponse]:
    """List images belonging to one inspection."""
    inspection = get_owned_inspection(db, user, inspection_id)

    images = sorted(
        inspection.images,
        key=lambda image: (image.created_at, image.id),
    )

    return [image_schema(image) for image in images]


@router.get(
    "/visits/{visit_id}/images",
    response_model=list[ImageResponse],
)
def list_images(
    visit_id: str,
    user: CurrentUser,
    db: DbSession,
) -> list[ImageResponse]:
    """List all images belonging to a visit."""
    visit = get_owned_visit(db, user, visit_id)

    images = sorted(
        visit.images,
        key=lambda image: (image.created_at, image.id),
    )

    return [image_schema(image) for image in images]


@router.get("/images/{image_id}", response_model=ImageResponse)
def get_image(
    image_id: str,
    user: CurrentUser,
    db: DbSession,
) -> ImageResponse:
    """Return metadata for one owned image."""
    return image_schema(get_owned_image(db, user, image_id))


@router.get("/images/{image_id}/file")
def get_image_file(
    image_id: str,
    user: CurrentUser,
    db: DbSession,
) -> FileResponse:
    """Stream an owned image safely."""
    image = get_owned_image(db, user, image_id)

    path = storage_file(image.relative_path)

    if not path.is_file():
        raise not_found("Image file")

    return FileResponse(
        path,
        media_type=image.content_type,
        filename=image.original_filename,
    )


@router.get(
    "/images/{image_id}/prediction",
    response_model=PredictionResponse,
)
def get_prediction(
    image_id: str,
    user: CurrentUser,
    db: DbSession,
) -> PredictionResponse:
    """Return the image-level prediction."""
    image = get_owned_image(db, user, image_id)

    if image.prediction is None:
        raise not_found("Image prediction")

    return prediction_schema(image.prediction)


@router.post(
    "/visits/{visit_id}/analyze",
    response_model=AnalysisResponse,
)
def analyze(
    visit_id: str,
    request: Request,
    user: CurrentUser,
    db: DbSession,
) -> AnalysisResponse:
    """Classify visit images and generate its assessment."""
    result = analyze_visit(
        db,
        user,
        visit_id,
        request.app.state.inference,
    )

    visit = result["visit"]

    return AnalysisResponse(
        visit=visit_schema(visit, include_images=True),
        assessment=assessment_schema(result["assessment"]),
        comparison=(
            None
            if result["comparison"] is None
            else comparison_schema(result["comparison"])
        ),
        predictions=[
            prediction_schema(item)
            for item in result["predictions"]
        ],
    )

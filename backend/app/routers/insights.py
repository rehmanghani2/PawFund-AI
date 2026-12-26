from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_shelter
from app.db.shelter_models import ShelterRecord
from app.schemas.adoption_insights import AdoptionSpeedInput, AdoptionSpeedInsight
from app.services.adoption_insights import predict_adoption_speed


router = APIRouter(prefix="/api/v1/insights", tags=["AI insights"])


@router.post(
    "/adoption-speed",
    response_model=AdoptionSpeedInsight,
    summary="Estimate a PetFinder AdoptionSpeed category",
)
def adoption_speed_insight(
    payload: AdoptionSpeedInput,
    _shelter: ShelterRecord = Depends(get_current_shelter),
) -> AdoptionSpeedInsight:
    """Return an explainably scoped historical adoption-category estimate."""
    try:
        return AdoptionSpeedInsight.model_validate(predict_adoption_speed(payload))
    except FileNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(error),
        ) from error

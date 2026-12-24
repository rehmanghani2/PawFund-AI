import hmac
import os

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.shelter_models import ShelterRecord
from app.schemas.admin_shelter import (
    AdminShelterReviewRequest,
    AdminShelterResponse,
)


router = APIRouter(prefix="/api/v1/admin/shelters", tags=["admin - shelters"])


def require_admin(
    supplied_key: str | None = Header(default=None, alias="X-Admin-API-Key"),
) -> None:
    configured_key = os.getenv("ADMIN_API_KEY")
    if not configured_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Admin access is not configured",
        )
    if supplied_key is None or not hmac.compare_digest(supplied_key, configured_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin credentials",
            headers={"WWW-Authenticate": "ApiKey"},
        )


@router.get(
    "/pending",
    response_model=list[AdminShelterResponse],
    dependencies=[Depends(require_admin)],
)
def list_pending_shelters(
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[AdminShelterResponse]:
    records = db.scalars(
        select(ShelterRecord)
        .where(ShelterRecord.application_status == "pending")
        .order_by(ShelterRecord.created_at.asc())
        .limit(limit)
    ).all()
    return [AdminShelterResponse.model_validate(record) for record in records]


@router.patch(
    "/{shelter_id}/review",
    response_model=AdminShelterResponse,
    dependencies=[Depends(require_admin)],
)
def review_shelter_application(
    shelter_id: str,
    payload: AdminShelterReviewRequest,
    db: Session = Depends(get_db),
) -> AdminShelterResponse:
    record = db.get(ShelterRecord, shelter_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shelter application not found",
        )
    if record.application_status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending shelter applications can be reviewed",
        )

    record.application_status = payload.application_status.value
    db.commit()
    db.refresh(record)
    return AdminShelterResponse.model_validate(record)

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.shelter_models import ShelterRecord
from app.schemas.shelter import (
    ShelterApplicationStatus,
    ShelterRegistrationCreate,
    ShelterRegistrationResponse,
)


router = APIRouter(prefix="/api/v1/shelters", tags=["shelters"])


@router.post(
    "/register",
    response_model=ShelterRegistrationResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_shelter(
    payload: ShelterRegistrationCreate,
    db: Session = Depends(get_db),
) -> ShelterRegistrationResponse:
    """Submit a shelter application for later administrative review."""
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(
        select(ShelterRecord).where(ShelterRecord.email == normalized_email)
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A shelter application with this email already exists",
        )

    record = ShelterRecord(
        name=payload.name.strip(),
        email=normalized_email,
        location=payload.location.strip(),
        description=payload.description,
        application_status=ShelterApplicationStatus.PENDING.value,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A shelter application with this email already exists",
        )

    db.refresh(record)
    return ShelterRegistrationResponse.model_validate(record)

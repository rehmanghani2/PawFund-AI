from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.database import get_db
from app.db.shelter_models import ShelterRecord
from app.schemas.shelter import (
    ShelterApplicationStatus,
    ShelterRegistrationCreate,
    ShelterRegistrationResponse,
)
from app.schemas.shelter_auth import (
    ShelterLoginRequest,
    ShelterProfileResponse,
    ShelterTokenResponse,
)


router = APIRouter(prefix="/api/v1/shelters", tags=["shelters"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_current_shelter(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> ShelterRecord:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(credentials.credentials)
        shelter_id = payload.get("sub")
        if payload.get("type") != "access" or not shelter_id:
            raise InvalidTokenError("Invalid access token")
    except InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    shelter = db.get(ShelterRecord, shelter_id)
    if shelter is None or shelter.application_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Shelter account is unavailable",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return shelter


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
        password_hash=hash_password(payload.password),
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


@router.post("/login", response_model=ShelterTokenResponse)
def login_shelter(
    payload: ShelterLoginRequest,
    db: Session = Depends(get_db),
) -> ShelterTokenResponse:
    normalized_email = payload.email.strip().lower()
    shelter = db.scalar(
        select(ShelterRecord).where(ShelterRecord.email == normalized_email)
    )
    if (
        shelter is None
        or shelter.password_hash is None
        or not verify_password(payload.password, shelter.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if shelter.application_status != ShelterApplicationStatus.APPROVED.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your shelter application has not been approved",
        )

    token, expires_in = create_access_token(shelter.id)
    return ShelterTokenResponse(access_token=token, expires_in=expires_in)


@router.get("/me", response_model=ShelterProfileResponse)
def get_shelter_profile(
    shelter: ShelterRecord = Depends(get_current_shelter),
) -> ShelterProfileResponse:
    return ShelterProfileResponse(
        id=shelter.id,
        name=shelter.name,
        email=shelter.email,
        location=shelter.location,
        application_status=shelter.application_status,
    )

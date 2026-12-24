from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.database import get_db
from app.db.shelter_models import ShelterRecord


bearer_scheme = HTTPBearer(auto_error=False)


def get_current_shelter(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> ShelterRecord:
    """Resolve an approved shelter from its bearer access token."""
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

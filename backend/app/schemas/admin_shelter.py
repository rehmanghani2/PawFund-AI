from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict


class AdminShelterDecision(str, Enum):
    APPROVED = "approved"
    REJECTED = "rejected"


class AdminShelterReviewRequest(BaseModel):
    application_status: AdminShelterDecision


class AdminShelterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: str
    location: str
    description: str | None
    application_status: str
    created_at: datetime

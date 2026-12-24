from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class ShelterApplicationStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class ShelterRegistrationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: str = Field(
        min_length=5,
        max_length=254,
        pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$",
    )
    password: str = Field(min_length=10, max_length=128)
    location: str = Field(min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=2000)


class ShelterRegistrationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    location: str
    application_status: ShelterApplicationStatus
    created_at: datetime

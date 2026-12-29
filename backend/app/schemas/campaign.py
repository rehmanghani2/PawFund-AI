from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class CampaignStatus(str, Enum):
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"


class Campaign(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    animal_name: str
    species: str
    shelter_name: str
    location: str
    story: str
    goal_amount: float = Field(gt=0)
    raised_amount: float = Field(ge=0)
    currency: str = "MYR"
    status: CampaignStatus
    is_demo: bool = True
    animal_id: str | None = None
    animal_photo_url: str | None = None
    animal_description: str | None = None
    animal_adoption_status: str | None = None

from pydantic import BaseModel, Field

from app.schemas.campaign import CampaignStatus


class CampaignCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    animal_name: str = Field(min_length=1, max_length=120)
    species: str = Field(min_length=2, max_length=80)
    story: str = Field(min_length=30, max_length=5000)
    goal_amount: float = Field(gt=0)
    currency: str = Field(default="MYR", pattern=r"^[A-Z]{3}$")
    animal_id: str | None = None


class CampaignUpdate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    animal_name: str = Field(min_length=1, max_length=120)
    species: str = Field(min_length=2, max_length=80)
    story: str = Field(min_length=30, max_length=5000)
    goal_amount: float = Field(gt=0)
    currency: str = Field(pattern=r"^[A-Z]{3}$")
    status: CampaignStatus
    animal_id: str | None = None

from pydantic import BaseModel, Field

from app.schemas.campaign import Campaign


class CampaignDiscoveryInsight(BaseModel):
    campaign: Campaign
    predicted_adoption_speed: int = Field(ge=0, le=4)
    predicted_category: str
    long_stay_probability: float = Field(ge=0, le=1)
    model_version: str
    discovery_reason: str
    limitations: list[str]

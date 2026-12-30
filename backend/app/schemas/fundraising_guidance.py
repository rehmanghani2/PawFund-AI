from typing import Literal

from pydantic import BaseModel


class FundraisingRecommendation(BaseModel):
    priority: Literal["high", "medium", "low"]
    title: str
    evidence: str
    action: str


class CampaignFundraisingGuidance(BaseModel):
    campaign_id: str
    title: str
    currency: str
    status: str
    goal_amount: float
    raised_amount: float
    remaining_amount: float
    progress_percent: float
    successful_donation_count: int
    failed_payment_count: int
    recommendations: list[FundraisingRecommendation]


class FundraisingGuidanceResponse(BaseModel):
    campaign_count: int
    active_campaign_count: int
    campaigns: list[CampaignFundraisingGuidance]
    limitations: list[str]

from fastapi import APIRouter, HTTPException, Query

from app.data.campaigns import DEMO_CAMPAIGNS
from app.schemas.campaign import Campaign, CampaignStatus


router = APIRouter(prefix="/api/v1/campaigns", tags=["campaigns"])


@router.get("", response_model=list[Campaign])
def list_campaigns(
    status: CampaignStatus | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
) -> list[Campaign]:
    """List illustrative campaigns, optionally filtered by status."""
    campaigns = DEMO_CAMPAIGNS

    if status is not None:
        campaigns = [campaign for campaign in campaigns if campaign.status == status]

    return campaigns[offset : offset + limit]


@router.get("/{campaign_id}", response_model=Campaign)
def get_campaign(campaign_id: str) -> Campaign:
    """Return one illustrative campaign by its identifier."""
    for campaign in DEMO_CAMPAIGNS:
        if campaign.id == campaign_id:
            return campaign

    raise HTTPException(status_code=404, detail="Campaign not found")

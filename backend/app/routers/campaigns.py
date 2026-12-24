from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import CampaignRecord
from app.schemas.campaign import Campaign, CampaignStatus


router = APIRouter(prefix="/api/v1/campaigns", tags=["campaigns"])


@router.get("", response_model=list[Campaign])
def list_campaigns(
    status: CampaignStatus | None = None,
    limit: int = Query(default=20, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[Campaign]:
    """List persisted campaigns, optionally filtered by status."""
    statement = select(CampaignRecord).order_by(CampaignRecord.id)

    if status is not None:
        statement = statement.where(CampaignRecord.status == status.value)

    records = db.scalars(statement.offset(offset).limit(limit)).all()
    return [Campaign.model_validate(record) for record in records]


@router.get("/{campaign_id}", response_model=Campaign)
def get_campaign(
    campaign_id: str,
    db: Session = Depends(get_db),
) -> Campaign:
    """Return one persisted campaign by its identifier."""
    record = db.get(CampaignRecord, campaign_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Campaign not found")

    return Campaign.model_validate(record)

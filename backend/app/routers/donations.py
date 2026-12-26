from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_shelter
from app.db.database import get_db
from app.db.models import CampaignRecord, DonationRecord
from app.db.shelter_models import ShelterRecord
from app.schemas.donation import (
    Donation,
    DonationCreate,
    PublicDonation,
    SimulatedPaymentOutcome,
)


router = APIRouter(prefix="/api/v1", tags=["donations"])


def _public_donation(record: DonationRecord) -> PublicDonation:
    donor_name = (
        "Anonymous"
        if record.is_anonymous or not record.donor_name
        else record.donor_name
    )
    return PublicDonation(
        amount=record.amount,
        currency=record.currency,
        donor_name=donor_name,
        created_at=record.created_at,
    )


@router.post(
    "/donations",
    response_model=Donation,
    status_code=status.HTTP_201_CREATED,
)
def create_donation(
    payload: DonationCreate,
    db: Session = Depends(get_db),
) -> Donation:
    """Record a simulated donation; only successful payments affect totals."""
    if payload.idempotency_key:
        existing = db.scalar(
            select(DonationRecord).where(
                DonationRecord.idempotency_key == payload.idempotency_key
            )
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This donation request has already been processed",
            )

    campaign = db.get(CampaignRecord, payload.campaign_id)
    if campaign is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if campaign.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Donations are only accepted for active campaigns",
        )

    record = DonationRecord(
        id=str(uuid4()),
        campaign_id=campaign.id,
        amount=payload.amount,
        currency=campaign.currency,
        donor_name=payload.donor_name.strip() if payload.donor_name else None,
        is_anonymous=payload.is_anonymous,
        payment_status=payload.simulated_outcome.value,
        payment_reference=f"SIM-{uuid4().hex[:16].upper()}",
        idempotency_key=payload.idempotency_key,
    )
    db.add(record)

    if payload.simulated_outcome == SimulatedPaymentOutcome.SUCCESS:
        campaign.raised_amount = float(campaign.raised_amount) + float(payload.amount)

    db.commit()
    db.refresh(record)
    return Donation.model_validate(record)


@router.get(
    "/campaigns/{campaign_id}/donations",
    response_model=list[PublicDonation],
)
def list_campaign_donations(
    campaign_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[PublicDonation]:
    """Show successful donations without exposing private donor details."""
    if db.get(CampaignRecord, campaign_id) is None:
        raise HTTPException(status_code=404, detail="Campaign not found")

    records = db.scalars(
        select(DonationRecord)
        .where(
            DonationRecord.campaign_id == campaign_id,
            DonationRecord.payment_status == SimulatedPaymentOutcome.SUCCESS.value,
        )
        .order_by(DonationRecord.created_at.desc())
        .limit(limit)
    ).all()
    return [_public_donation(record) for record in records]


@router.get("/donations/mine", response_model=list[Donation])
def list_shelter_donations(
    limit: int = Query(default=50, ge=1, le=100),
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> list[Donation]:
    """List donations for campaigns owned by the authenticated shelter."""
    records = db.scalars(
        select(DonationRecord)
        .join(CampaignRecord, DonationRecord.campaign_id == CampaignRecord.id)
        .where(CampaignRecord.shelter_id == shelter.id)
        .order_by(DonationRecord.created_at.desc())
        .limit(limit)
    ).all()
    return [Donation.model_validate(record) for record in records]

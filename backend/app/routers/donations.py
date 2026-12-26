import csv
from datetime import date
from io import StringIO
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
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


def _period_key(created_at, period: str) -> str:
    day = created_at.date() if hasattr(created_at, "date") else created_at
    if period == "daily":
        return day.isoformat()
    if period == "weekly":
        year, week, _ = day.isocalendar()
        return f"{year}-W{week:02d}"
    return f"{day.year}-{day.month:02d}"


def _shelter_donation_records(db: Session, shelter_id: str):
    return db.scalars(
        select(DonationRecord)
        .join(CampaignRecord, DonationRecord.campaign_id == CampaignRecord.id)
        .where(CampaignRecord.shelter_id == shelter_id)
        .order_by(DonationRecord.created_at.asc())
    ).all()


@router.get("/analytics/mine")
def shelter_donation_analytics(
    period: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
):
    """Return shelter-scoped donation analytics with separate currency totals."""
    records = _shelter_donation_records(db, shelter.id)
    campaigns = db.scalars(
        select(CampaignRecord)
        .where(CampaignRecord.shelter_id == shelter.id)
        .order_by(CampaignRecord.title.asc())
    ).all()

    totals_by_currency: dict[str, dict] = {}
    trend: dict[tuple[str, str], dict] = {}
    campaign_totals: dict[str, dict] = {}
    status_counts = {"success": 0, "failed": 0}

    for record in records:
        currency = record.currency
        currency_totals = totals_by_currency.setdefault(
            currency,
            {"currency": currency, "successful_amount": 0.0,
             "successful_count": 0, "failed_count": 0},
        )
        status = record.payment_status
        status_counts[status] = status_counts.get(status, 0) + 1
        if status == SimulatedPaymentOutcome.SUCCESS.value:
            currency_totals["successful_amount"] += float(record.amount)
            currency_totals["successful_count"] += 1
        else:
            currency_totals["failed_count"] += 1

        key = _period_key(record.created_at, period)
        bucket = trend.setdefault(
            (key, currency),
            {"period": key, "currency": currency, "successful_amount": 0.0,
             "successful_count": 0, "failed_count": 0},
        )
        if status == SimulatedPaymentOutcome.SUCCESS.value:
            bucket["successful_amount"] += float(record.amount)
            bucket["successful_count"] += 1
        else:
            bucket["failed_count"] += 1

        campaign_bucket = campaign_totals.setdefault(
            record.campaign_id,
            {"successful_amount": 0.0, "successful_count": 0,
             "failed_count": 0, "currency": currency},
        )
        if status == SimulatedPaymentOutcome.SUCCESS.value:
            campaign_bucket["successful_amount"] += float(record.amount)
            campaign_bucket["successful_count"] += 1
        else:
            campaign_bucket["failed_count"] += 1

    campaign_performance = []
    for campaign in campaigns:
        performance = campaign_totals.get(
            campaign.id,
            {"successful_amount": 0.0, "successful_count": 0,
             "failed_count": 0, "currency": campaign.currency},
        )
        campaign_performance.append({
            "campaign_id": campaign.id,
            "title": campaign.title,
            "currency": campaign.currency,
            "goal_amount": campaign.goal_amount,
            **performance,
        })

    return {
        "period": period,
        "total_payment_attempts": len(records),
        "payment_status": status_counts,
        "currency_totals": list(totals_by_currency.values()),
        "trend": sorted(trend.values(), key=lambda item: (item["period"], item["currency"])),
        "campaign_performance": campaign_performance,
    }


@router.get("/analytics/mine/export.csv")
def export_shelter_donation_report(
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
):
    """Export the authenticated shelter's donation ledger as CSV."""
    records = _shelter_donation_records(db, shelter.id)
    campaign_ids = {record.campaign_id for record in records}
    campaigns = {
        campaign.id: campaign.title
        for campaign in db.scalars(
            select(CampaignRecord).where(CampaignRecord.id.in_(campaign_ids))
        ).all()
    } if campaign_ids else {}

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "donation_id", "campaign_id", "campaign_title", "date",
        "donor", "anonymous", "amount", "currency", "payment_status",
        "payment_reference",
    ])
    for record in records:
        writer.writerow([
            record.id,
            record.campaign_id,
            campaigns.get(record.campaign_id, ""),
            record.created_at.isoformat() if record.created_at else "",
            "Anonymous" if record.is_anonymous else (record.donor_name or "Guest"),
            record.is_anonymous,
            str(record.amount),
            record.currency,
            record.payment_status,
            record.payment_reference,
        ])

    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="pawfund-donations.csv"'},
    )

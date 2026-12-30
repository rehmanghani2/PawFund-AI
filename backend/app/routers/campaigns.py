from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_shelter
from app.db.database import get_db
from app.db.models import CampaignRecord
from app.db.shelter_models import AnimalRecord, ShelterRecord
from app.schemas.adoption_insights import AdoptionSpeedInput
from app.schemas.campaign import Campaign, CampaignStatus
from app.schemas.campaign_discovery import CampaignDiscoveryInsight
from app.schemas.campaign_management import CampaignCreate, CampaignUpdate
from app.services.adoption_insights import predict_adoption_speed


router = APIRouter(prefix="/api/v1/campaigns", tags=["campaigns"])


def _campaign_response(record: CampaignRecord, db: Session) -> Campaign:
    """Include the linked public animal profile when it belongs to this campaign's shelter."""
    response = Campaign.model_validate(record)
    if record.animal_id is None:
        return response

    animal = db.get(AnimalRecord, record.animal_id)
    if animal is None or animal.shelter_id != record.shelter_id:
        return response

    return response.model_copy(update={
        "animal_photo_url": animal.photo_url,
        "animal_description": animal.description,
        "animal_adoption_status": animal.adoption_status,
    })


def _animal_model_input(animal: AnimalRecord) -> AdoptionSpeedInput:
    return AdoptionSpeedInput(
        type=animal.type, age=animal.age, breed1=animal.breed1, breed2=animal.breed2,
        gender=animal.gender, color1=animal.color1, color2=animal.color2,
        color3=animal.color3, maturity_size=animal.maturity_size,
        fur_length=animal.fur_length, vaccinated=animal.vaccinated,
        dewormed=animal.dewormed, sterilized=animal.sterilized,
        health=animal.health, quantity=animal.quantity, fee=animal.fee,
        state=animal.state, video_amt=animal.video_amt, photo_amt=animal.photo_amt,
    )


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
    return [_campaign_response(record, db) for record in records]


@router.get("/ai-discovery", response_model=list[CampaignDiscoveryInsight])
def discover_campaigns_with_ai(
    limit: int = Query(default=12, ge=1, le=30),
    db: Session = Depends(get_db),
) -> list[CampaignDiscoveryInsight]:
    """Rank active campaigns using historical adoption-model signals.

    This is a discovery aid, not a measure of medical urgency, rescue priority,
    donation likelihood, or a prediction of how much money a campaign will raise.
    """
    records = db.scalars(
        select(CampaignRecord)
        .where(CampaignRecord.status == CampaignStatus.ACTIVE.value)
        .order_by(CampaignRecord.id)
        .limit(100)
    ).all()

    ranked: list[tuple[float, float, CampaignDiscoveryInsight]] = []
    for record in records:
        if not record.animal_id:
            continue
        animal = db.get(AnimalRecord, record.animal_id)
        if animal is None or animal.shelter_id != record.shelter_id:
            continue
        if animal.adoption_status not in {"available", "pending"}:
            continue

        try:
            insight = predict_adoption_speed(_animal_model_input(animal))
        except FileNotFoundError as error:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)
            ) from error

        probabilities = insight["class_probabilities"]
        long_stay_probability = float(probabilities.get("4", 0.0))
        remaining_fraction = max(
            0.0,
            min(1.0, (record.goal_amount - record.raised_amount) / record.goal_amount),
        )
        reason = (
            "The historical model assigns a higher probability to the longest "
            "AdoptionSpeed category. Consider reviewing this campaign's profile "
            "and sharing its verified care needs."
            if long_stay_probability >= 0.35
            else
            "The model provides a historical adoption-category estimate. "
            "Review the animal's profile and current campaign funding gap."
        )
        campaign = _campaign_response(record, db)
        ranked.append((
            long_stay_probability,
            remaining_fraction,
            CampaignDiscoveryInsight(
                campaign=campaign,
                predicted_adoption_speed=int(insight["predicted_adoption_speed"]),
                predicted_category=str(insight["predicted_category"]),
                long_stay_probability=long_stay_probability,
                model_version=str(insight["model_version"]),
                discovery_reason=reason,
                limitations=list(insight["limitations"]),
            ),
        ))

    ranked.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [item[2] for item in ranked[:limit]]


@router.get("/mine", response_model=list[Campaign])
def list_my_campaigns(
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> list[Campaign]:
    """List campaigns owned by the authenticated shelter."""
    records = db.scalars(
        select(CampaignRecord)
        .where(CampaignRecord.shelter_id == shelter.id)
        .order_by(CampaignRecord.id)
    ).all()
    return [_campaign_response(record, db) for record in records]


@router.post("", response_model=Campaign, status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CampaignCreate,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> Campaign:
    """Create a campaign using the authenticated shelter's identity."""
    if payload.animal_id is not None:
        animal = db.scalar(select(AnimalRecord).where(AnimalRecord.id == payload.animal_id, AnimalRecord.shelter_id == shelter.id))
        if animal is None:
            raise HTTPException(status_code=404, detail="Animal profile not found")

    record = CampaignRecord(
        id=str(uuid4()),
        title=payload.title.strip(),
        animal_name=payload.animal_name.strip(),
        species=payload.species.strip(),
        shelter_name=shelter.name,
        location=shelter.location,
        story=payload.story.strip(),
        goal_amount=payload.goal_amount,
        raised_amount=0,
        currency=payload.currency,
        status=CampaignStatus.PAUSED.value,
        is_demo=False,
        shelter_id=shelter.id,
        animal_id=payload.animal_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return _campaign_response(record, db)


@router.get("/{campaign_id}", response_model=Campaign)
def get_campaign(campaign_id: str, db: Session = Depends(get_db)) -> Campaign:
    """Return one persisted campaign by its identifier."""
    record = db.get(CampaignRecord, campaign_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return _campaign_response(record, db)


@router.put("/{campaign_id}", response_model=Campaign)
def update_campaign(
    campaign_id: str,
    payload: CampaignUpdate,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> Campaign:
    """Update a campaign only when it belongs to the current shelter."""
    record = db.get(CampaignRecord, campaign_id)
    if record is None or record.shelter_id != shelter.id:
        raise HTTPException(status_code=404, detail="Campaign not found")

    if payload.animal_id is not None:
        animal = db.scalar(select(AnimalRecord).where(AnimalRecord.id == payload.animal_id, AnimalRecord.shelter_id == shelter.id))
        if animal is None:
            raise HTTPException(status_code=404, detail="Animal profile not found")

    values = payload.model_dump()
    values["status"] = payload.status.value
    for field, value in values.items():
        setattr(record, field, value)

    db.commit()
    db.refresh(record)
    return _campaign_response(record, db)


@router.delete("/{campaign_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_campaign(
    campaign_id: str,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a campaign only when it belongs to the current shelter."""
    record = db.get(CampaignRecord, campaign_id)
    if record is None or record.shelter_id != shelter.id:
        raise HTTPException(status_code=404, detail="Campaign not found")
    db.delete(record)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

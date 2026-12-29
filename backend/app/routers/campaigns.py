from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_shelter
from app.db.database import get_db
from app.db.models import CampaignRecord
from app.db.shelter_models import AnimalRecord, ShelterRecord
from app.schemas.campaign import Campaign, CampaignStatus
from app.schemas.campaign_management import CampaignCreate, CampaignUpdate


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

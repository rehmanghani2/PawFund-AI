from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_shelter
from app.db.database import get_db
from app.db.shelter_models import AnimalRecord, ShelterRecord
from app.schemas.adoption_insights import AdoptionSpeedInput, AdoptionSpeedInsight
from app.schemas.animal import AnimalCreate, AnimalResponse, AnimalUpdate
from app.services.adoption_insights import predict_adoption_speed


router = APIRouter(prefix="/api/v1/animals", tags=["animals"])


def _owned_animal(animal_id: str, shelter: ShelterRecord, db: Session) -> AnimalRecord:
    animal = db.scalar(
        select(AnimalRecord).where(
            AnimalRecord.id == animal_id,
            AnimalRecord.shelter_id == shelter.id,
        )
    )
    if animal is None:
        raise HTTPException(status_code=404, detail="Animal profile not found")
    return animal


@router.get("", response_model=list[AnimalResponse])
def list_animals(
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> list[AnimalRecord]:
    return db.scalars(
        select(AnimalRecord)
        .where(AnimalRecord.shelter_id == shelter.id)
        .order_by(AnimalRecord.created_at.desc())
    ).all()


@router.post("", response_model=AnimalResponse, status_code=status.HTTP_201_CREATED)
def create_animal(
    payload: AnimalCreate,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> AnimalRecord:
    animal = AnimalRecord(id=str(uuid4()), shelter_id=shelter.id, **payload.model_dump())
    db.add(animal)
    db.commit()
    db.refresh(animal)
    return animal


@router.put("/{animal_id}", response_model=AnimalResponse)
def update_animal(
    animal_id: str,
    payload: AnimalUpdate,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> AnimalRecord:
    animal = _owned_animal(animal_id, shelter, db)
    for field, value in payload.model_dump().items():
        setattr(animal, field, value)
    db.commit()
    db.refresh(animal)
    return animal


@router.delete("/{animal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_animal(
    animal_id: str,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> Response:
    animal = _owned_animal(animal_id, shelter, db)
    db.delete(animal)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{animal_id}/adoption-speed", response_model=AdoptionSpeedInsight)
def animal_adoption_speed(
    animal_id: str,
    shelter: ShelterRecord = Depends(get_current_shelter),
    db: Session = Depends(get_db),
) -> AdoptionSpeedInsight:
    animal = _owned_animal(animal_id, shelter, db)
    payload = AdoptionSpeedInput(
        type=animal.type, age=animal.age, breed1=animal.breed1, breed2=animal.breed2,
        gender=animal.gender, color1=animal.color1, color2=animal.color2,
        color3=animal.color3, maturity_size=animal.maturity_size,
        fur_length=animal.fur_length, vaccinated=animal.vaccinated,
        dewormed=animal.dewormed, sterilized=animal.sterilized,
        health=animal.health, quantity=animal.quantity, fee=animal.fee,
        state=animal.state, video_amt=animal.video_amt, photo_amt=animal.photo_amt,
    )
    try:
        return AdoptionSpeedInsight.model_validate(predict_adoption_speed(payload))
    except FileNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)
        ) from error

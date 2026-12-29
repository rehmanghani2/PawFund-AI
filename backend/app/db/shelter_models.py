from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class ShelterRecord(Base):
    __tablename__ = "shelters"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid4())
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(
        String(254), nullable=False, unique=True, index=True
    )
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    application_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )


class AnimalRecord(Base):
    __tablename__ = "animals"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid4())
    )
    shelter_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("shelters.id"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    species: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    photo_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    adoption_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="available", index=True
    )
    type: Mapped[int] = mapped_column(Integer, nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    breed1: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    breed2: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    gender: Mapped[int] = mapped_column(Integer, nullable=False)
    color1: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    color2: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    color3: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    maturity_size: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    fur_length: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    vaccinated: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    dewormed: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    sterilized: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    health: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    fee: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    state: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    video_amt: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    photo_amt: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

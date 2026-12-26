from datetime import datetime
from decimal import Decimal
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class SimulatedPaymentOutcome(str, Enum):
    SUCCESS = "success"
    FAILED = "failed"


class DonationCreate(BaseModel):
    campaign_id: str = Field(min_length=1, max_length=64)
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    donor_name: str | None = Field(default=None, max_length=120)
    is_anonymous: bool = False
    idempotency_key: str | None = Field(default=None, min_length=8, max_length=100)
    simulated_outcome: SimulatedPaymentOutcome = SimulatedPaymentOutcome.SUCCESS


class Donation(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    campaign_id: str
    amount: Decimal
    currency: str
    donor_name: str | None
    is_anonymous: bool
    payment_status: SimulatedPaymentOutcome
    payment_reference: str
    created_at: datetime


class PublicDonation(BaseModel):
    amount: Decimal
    currency: str
    donor_name: str
    created_at: datetime

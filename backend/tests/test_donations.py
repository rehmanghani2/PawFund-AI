from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db.database import SessionLocal
from app.db.models import CampaignRecord
from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def _active_campaign_id() -> str:
    with SessionLocal() as db:
        campaign = db.scalar(
            select(CampaignRecord).where(CampaignRecord.status == "active")
        )
        assert campaign is not None
        return campaign.id


def test_successful_simulated_donation_updates_campaign_total(client):
    campaign_id = _active_campaign_id()
    with SessionLocal() as db:
        before = float(db.get(CampaignRecord, campaign_id).raised_amount)

    response = client.post(
        "/api/v1/donations",
        json={
            "campaign_id": campaign_id,
            "amount": "12.50",
            "donor_name": "Test Donor",
            "idempotency_key": f"donation-{uuid4()}",
            "simulated_outcome": "success",
        },
    )

    assert response.status_code == 201
    donation = response.json()
    assert donation["payment_status"] == "success"
    assert donation["currency"] == "MYR"
    with SessionLocal() as db:
        after = float(db.get(CampaignRecord, campaign_id).raised_amount)
    assert after == pytest.approx(before + 12.50)


def test_failed_simulated_donation_does_not_update_campaign_total(client):
    campaign_id = _active_campaign_id()
    with SessionLocal() as db:
        before = float(db.get(CampaignRecord, campaign_id).raised_amount)

    response = client.post(
        "/api/v1/donations",
        json={
            "campaign_id": campaign_id,
            "amount": "8.00",
            "idempotency_key": f"donation-{uuid4()}",
            "simulated_outcome": "failed",
        },
    )

    assert response.status_code == 201
    assert response.json()["payment_status"] == "failed"
    with SessionLocal() as db:
        after = float(db.get(CampaignRecord, campaign_id).raised_amount)
    assert after == pytest.approx(before)


def test_duplicate_idempotency_key_is_rejected(client):
    payload = {
        "campaign_id": _active_campaign_id(),
        "amount": "5.00",
        "idempotency_key": f"donation-{uuid4()}",
    }
    first = client.post("/api/v1/donations", json=payload)
    second = client.post("/api/v1/donations", json=payload)

    assert first.status_code == 201
    assert second.status_code == 409


def test_donations_reject_inactive_campaign(client):
    with SessionLocal() as db:
        campaign = db.scalar(
            select(CampaignRecord).where(CampaignRecord.status != "active")
        )
        assert campaign is not None
        campaign_id = campaign.id

    response = client.post(
        "/api/v1/donations",
        json={"campaign_id": campaign_id, "amount": "5.00"},
    )
    assert response.status_code == 409


def test_public_donation_list_hides_anonymous_donor(client):
    campaign_id = _active_campaign_id()
    client.post(
        "/api/v1/donations",
        json={
            "campaign_id": campaign_id,
            "amount": "3.00",
            "donor_name": "Private Person",
            "is_anonymous": True,
            "idempotency_key": f"donation-{uuid4()}",
        },
    )

    response = client.get(f"/api/v1/campaigns/{campaign_id}/donations")

    assert response.status_code == 200
    anonymous_donation = next(
        item for item in response.json() if item["amount"] == "3.00"
    )
    assert anonymous_donation["donor_name"] == "Anonymous"
    assert "payment_reference" not in anonymous_donation


def test_donation_amount_must_be_positive(client):
    response = client.post(
        "/api/v1/donations",
        json={"campaign_id": _active_campaign_id(), "amount": "0"},
    )
    assert response.status_code == 422

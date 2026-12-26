from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.db.database import SessionLocal
from app.db.models import CampaignRecord
from app.db.shelter_models import ShelterRecord
from app.main import app


def _approved_shelter(email: str) -> ShelterRecord:
    with SessionLocal() as db:
        shelter = ShelterRecord(
            name="Analytics Test Shelter",
            email=email,
            location="Kuala Lumpur",
            application_status="approved",
            password_hash=hash_password("AnalyticsPass!2026"),
        )
        db.add(shelter)
        db.commit()
        db.refresh(shelter)
        campaign = CampaignRecord(
            id=f"analytics-{uuid4()}",
            title="Analytics rescue campaign",
            animal_name="Milo",
            species="Dog",
            shelter_name=shelter.name,
            location=shelter.location,
            story="A test campaign story long enough for validation.",
            goal_amount=500.0,
            raised_amount=0.0,
            currency="MYR",
            status="active",
            is_demo=False,
            shelter_id=shelter.id,
        )
        db.add(campaign)
        db.commit()
        return shelter


def test_shelter_analytics_and_csv_are_scoped_and_currency_aware():
    email = f"analytics-{uuid4().hex}@example.org"
    with TestClient(app) as client:
        shelter_id = _approved_shelter(email)
        login = client.post(
            "/api/v1/shelters/login",
            json={"email": email, "password": "AnalyticsPass!2026"},
        )
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
        with SessionLocal() as db:
            campaign = db.query(CampaignRecord).filter_by(shelter_id=shelter_id).one()
            campaign_id = campaign.id
        success = client.post(
            "/api/v1/donations",
            json={"campaign_id": campaign_id, "amount": "25.00", "idempotency_key": f"analytics-{uuid4()}"},
        )
        failed = client.post(
            "/api/v1/donations",
            json={"campaign_id": campaign_id, "amount": "10.00", "simulated_outcome": "failed", "idempotency_key": f"analytics-{uuid4()}"},
        )
        assert success.status_code == 201
        assert failed.status_code == 201

        analytics = client.get("/api/v1/analytics/mine?period=daily", headers=headers)
        assert analytics.status_code == 200
        payload = analytics.json()
        assert payload["total_payment_attempts"] == 2
        assert payload["payment_status"] == {"success": 1, "failed": 1}
        assert payload["currency_totals"][0]["successful_amount"] == 25.0
        assert payload["trend"][0]["successful_count"] == 1
        assert payload["campaign_performance"][0]["failed_count"] == 1

        report = client.get("/api/v1/analytics/mine/export.csv", headers=headers)
        assert report.status_code == 200
        assert "text/csv" in report.headers["content-type"]
        assert "Analytics rescue campaign" in report.text
        assert "payment_status" in report.text


def test_analytics_requires_shelter_authentication():
    with TestClient(app) as client:
        response = client.get("/api/v1/analytics/mine")
    assert response.status_code == 401

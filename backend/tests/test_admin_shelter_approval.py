from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.db.database import SessionLocal
from app.db.shelter_models import ShelterRecord
from app.main import app


ADMIN_KEY = "test-admin-key-with-enough-entropy"


def _create_pending_shelter() -> ShelterRecord:
    # Ensure the FastAPI lifespan creates the test database tables first.
    with TestClient(app):
        with SessionLocal() as db:
            shelter = ShelterRecord(
                name="Approval Test Rescue",
                email=f"approval-{uuid4().hex}@example.org",
                location="Abbottabad, Pakistan",
                application_status="pending",
            )
            db.add(shelter)
            db.commit()
            db.refresh(shelter)
            return shelter


@pytest.fixture
def admin_key(monkeypatch):
    monkeypatch.setenv("ADMIN_API_KEY", ADMIN_KEY)
    return {"X-Admin-API-Key": ADMIN_KEY}


def test_admin_endpoints_reject_missing_and_invalid_credentials(monkeypatch):
    monkeypatch.setenv("ADMIN_API_KEY", ADMIN_KEY)
    with TestClient(app) as client:
        missing = client.get("/api/v1/admin/shelters/pending")
        invalid = client.get(
            "/api/v1/admin/shelters/pending",
            headers={"X-Admin-API-Key": "wrong-key"},
        )

    assert missing.status_code == 401
    assert invalid.status_code == 401


def test_admin_access_fails_closed_when_key_is_not_configured(monkeypatch):
    monkeypatch.delenv("ADMIN_API_KEY", raising=False)
    with TestClient(app) as client:
        response = client.get("/api/v1/admin/shelters/pending")

    assert response.status_code == 503


def test_admin_can_list_and_approve_pending_shelter(admin_key):
    shelter = _create_pending_shelter()

    with TestClient(app) as client:
        pending = client.get(
            "/api/v1/admin/shelters/pending",
            headers=admin_key,
        )
        approval = client.patch(
            f"/api/v1/admin/shelters/{shelter.id}/review",
            headers=admin_key,
            json={"application_status": "approved"},
        )

    assert pending.status_code == 200
    assert any(item["id"] == shelter.id for item in pending.json())
    assert approval.status_code == 200
    assert approval.json()["application_status"] == "approved"
    assert "password_hash" not in approval.json()


def test_admin_can_reject_pending_shelter(admin_key):
    shelter = _create_pending_shelter()

    with TestClient(app) as client:
        response = client.patch(
            f"/api/v1/admin/shelters/{shelter.id}/review",
            headers=admin_key,
            json={"application_status": "rejected"},
        )

    assert response.status_code == 200
    assert response.json()["application_status"] == "rejected"


def test_review_rejects_non_pending_or_missing_shelters(admin_key):
    shelter = _create_pending_shelter()

    with SessionLocal() as db:
        record = db.get(ShelterRecord, shelter.id)
        record.application_status = "approved"
        db.commit()

    with TestClient(app) as client:
        already_reviewed = client.patch(
            f"/api/v1/admin/shelters/{shelter.id}/review",
            headers=admin_key,
            json={"application_status": "rejected"},
        )
        missing = client.patch(
            f"/api/v1/admin/shelters/{uuid4()}/review",
            headers=admin_key,
            json={"application_status": "approved"},
        )

    assert already_reviewed.status_code == 409
    assert missing.status_code == 404


def test_admin_review_rejects_invalid_decision(admin_key):
    shelter = _create_pending_shelter()
    with TestClient(app) as client:
        response = client.patch(
            f"/api/v1/admin/shelters/{shelter.id}/review",
            headers=admin_key,
            json={"application_status": "pending"},
        )

    assert response.status_code == 422

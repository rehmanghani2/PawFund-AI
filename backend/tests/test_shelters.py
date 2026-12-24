from uuid import uuid4

from fastapi.testclient import TestClient

from app.db.database import SessionLocal
from app.db.shelter_models import ShelterRecord
from app.main import app


def test_shelter_can_submit_registration():
    email = f"shelter-{uuid4().hex}@example.org"

    with TestClient(app) as client:
        response = client.post(
            "/api/v1/shelters/register",
            json={
                "name": "Hope Animal Rescue",
                "email": email,
                "password": "StrongPassphrase!2026",
                "location": "Kuala Lumpur, Malaysia",
                "description": "A local animal rescue organization.",
            },
        )

        assert response.status_code == 201
        body = response.json()
        assert body["name"] == "Hope Animal Rescue"
        assert body["application_status"] == "pending"
        assert "email" not in body
        assert "password_hash" not in body
        assert body["id"]

        with SessionLocal() as db:
            saved = db.get(ShelterRecord, body["id"])
            assert saved is not None
            assert saved.password_hash != "StrongPassphrase!2026"
            assert saved.password_hash


def test_shelter_registration_rejects_duplicate_email():
    email = f"duplicate-{uuid4().hex}@example.org"
    payload = {
        "name": "Community Animal Rescue",
        "email": email,
        "password": "StrongPassphrase!2026",
        "location": "Penang, Malaysia",
    }

    with TestClient(app) as client:
        first = client.post("/api/v1/shelters/register", json=payload)
        second = client.post("/api/v1/shelters/register", json=payload)

    assert first.status_code == 201
    assert second.status_code == 409


def test_shelter_registration_validates_email_and_password():
    with TestClient(app) as client:
        invalid_email = client.post(
            "/api/v1/shelters/register",
            json={
                "name": "Invalid Rescue",
                "email": "not-an-email",
                "password": "StrongPassphrase!2026",
                "location": "Penang, Malaysia",
            },
        )
        short_password = client.post(
            "/api/v1/shelters/register",
            json={
                "name": "Invalid Rescue",
                "email": f"short-{uuid4().hex}@example.org",
                "password": "short",
                "location": "Penang, Malaysia",
            },
        )

    assert invalid_email.status_code == 422
    assert short_password.status_code == 422

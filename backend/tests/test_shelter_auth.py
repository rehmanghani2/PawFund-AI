from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.db.database import SessionLocal
from app.db.shelter_models import ShelterRecord
from app.main import app


def _create_shelter(email: str, status: str, password: str) -> ShelterRecord:
    with SessionLocal() as db:
        shelter = ShelterRecord(
            name="Test Animal Rescue",
            email=email,
            location="Kuala Lumpur, Malaysia",
            application_status=status,
            password_hash=hash_password(password),
        )
        db.add(shelter)
        db.commit()
        db.refresh(shelter)
        return shelter


def test_pending_shelter_cannot_login():
    email = f"pending-{uuid4().hex}@example.org"
    password = "SafePassphrase!2026"

    with TestClient(app) as client:
        _create_shelter(email, "pending", password)
        response = client.post(
            "/api/v1/shelters/login",
            json={"email": email, "password": password},
        )

    assert response.status_code == 403


def test_approved_shelter_can_login_and_read_profile():
    email = f"approved-{uuid4().hex}@example.org"
    password = "SafePassphrase!2026"

    with TestClient(app) as client:
        shelter = _create_shelter(email, "approved", password)
        login = client.post(
            "/api/v1/shelters/login",
            json={"email": email, "password": password},
        )

        assert login.status_code == 200
        token_data = login.json()
        assert token_data["token_type"] == "bearer"
        assert token_data["expires_in"] > 0

        profile = client.get(
            "/api/v1/shelters/me",
            headers={"Authorization": f"Bearer {token_data['access_token']}"},
        )

    assert profile.status_code == 200
    assert profile.json()["id"] == shelter.id
    assert profile.json()["email"] == email
    assert "password_hash" not in profile.json()


def test_shelter_login_rejects_incorrect_password():
    email = f"wrong-password-{uuid4().hex}@example.org"

    with TestClient(app) as client:
        _create_shelter(email, "approved", "CorrectPassphrase!2026")
        response = client.post(
            "/api/v1/shelters/login",
            json={"email": email, "password": "incorrect"},
        )

    assert response.status_code == 401


def test_shelter_profile_requires_valid_bearer_token():
    with TestClient(app) as client:
        response = client.get(
            "/api/v1/shelters/me",
            headers={"Authorization": "Bearer invalid-token"},
        )

    assert response.status_code == 401

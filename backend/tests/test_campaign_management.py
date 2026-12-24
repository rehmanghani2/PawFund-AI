from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def approved_shelter_token(client: TestClient, monkeypatch, label: str) -> str:
    monkeypatch.setenv("ADMIN_API_KEY", "test-admin-key")
    email = f"{label}-{uuid4().hex}@example.org"
    registration = client.post(
        "/api/v1/shelters/register",
        json={
            "name": f"{label.title()} Animal Rescue",
            "email": email,
            "password": "StrongPassphrase!2026",
            "location": "Kuala Lumpur, Malaysia",
            "description": "A test shelter account.",
        },
    )
    assert registration.status_code == 201
    shelter_id = registration.json()["id"]

    review = client.patch(
        f"/api/v1/admin/shelters/{shelter_id}/review",
        headers={"X-Admin-API-Key": "test-admin-key"},
        json={"application_status": "approved"},
    )
    assert review.status_code == 200

    login = client.post(
        "/api/v1/shelters/login",
        json={"email": email, "password": "StrongPassphrase!2026"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_shelter_can_create_list_update_and_delete_own_campaign(monkeypatch):
    with TestClient(app) as client:
        token = approved_shelter_token(client, monkeypatch, "owner")
        headers = {"Authorization": f"Bearer {token}"}
        payload = {
            "title": "Help rescued kittens recover",
            "animal_name": "Three rescued kittens",
            "species": "Cat",
            "story": (
                "This campaign supports food, safe shelter, and recovery "
                "supplies for three rescued kittens."
            ),
            "goal_amount": 1200,
            "currency": "MYR",
        }

        unauthorized = client.post("/api/v1/campaigns", json=payload)
        assert unauthorized.status_code == 401

        created = client.post("/api/v1/campaigns", json=payload, headers=headers)
        assert created.status_code == 201
        campaign = created.json()
        campaign_id = campaign["id"]
        assert campaign["shelter_name"] == "Owner Animal Rescue"
        assert campaign["location"] == "Kuala Lumpur, Malaysia"
        assert campaign["raised_amount"] == 0
        assert campaign["status"] == "paused"
        assert campaign["is_demo"] is False

        mine = client.get("/api/v1/campaigns/mine", headers=headers)
        assert mine.status_code == 200
        assert [item["id"] for item in mine.json()] == [campaign_id]

        updated = client.put(
            f"/api/v1/campaigns/{campaign_id}",
            json={
                **payload,
                "title": "Help rescued kittens thrive",
                "goal_amount": 1500,
                "status": "active",
            },
            headers=headers,
        )
        assert updated.status_code == 200
        assert updated.json()["title"] == "Help rescued kittens thrive"
        assert updated.json()["goal_amount"] == 1500
        assert updated.json()["status"] == "active"

        deleted = client.delete(
            f"/api/v1/campaigns/{campaign_id}",
            headers=headers,
        )
        assert deleted.status_code == 204
        assert client.get("/api/v1/campaigns/mine", headers=headers).json() == []


def test_shelter_cannot_manage_another_shelters_campaign(monkeypatch):
    with TestClient(app) as client:
        owner_token = approved_shelter_token(client, monkeypatch, "first")
        other_token = approved_shelter_token(client, monkeypatch, "second")
        owner_headers = {"Authorization": f"Bearer {owner_token}"}
        other_headers = {"Authorization": f"Bearer {other_token}"}

        created = client.post(
            "/api/v1/campaigns",
            headers=owner_headers,
            json={
                "title": "Support a rescued dog",
                "animal_name": "Buddy",
                "species": "Dog",
                "story": (
                    "This campaign provides food, shelter, and basic "
                    "recovery supplies for a rescued dog."
                ),
                "goal_amount": 900,
                "currency": "MYR",
            },
        )
        assert created.status_code == 201
        campaign_id = created.json()["id"]

        other_list = client.get("/api/v1/campaigns/mine", headers=other_headers)
        assert other_list.status_code == 200
        assert other_list.json() == []

        other_update = client.put(
            f"/api/v1/campaigns/{campaign_id}",
            headers=other_headers,
            json={
                "title": "Change someone else's campaign",
                "animal_name": "Buddy",
                "species": "Dog",
                "story": (
                    "This campaign provides food, shelter, and basic "
                    "recovery supplies for a rescued dog."
                ),
                "goal_amount": 900,
                "currency": "MYR",
                "status": "active",
            },
        )
        assert other_update.status_code == 404

        other_delete = client.delete(
            f"/api/v1/campaigns/{campaign_id}",
            headers=other_headers,
        )
        assert other_delete.status_code == 404

        owner_delete = client.delete(
            f"/api/v1/campaigns/{campaign_id}",
            headers=owner_headers,
        )
        assert owner_delete.status_code == 204

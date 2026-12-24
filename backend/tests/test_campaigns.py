import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_list_campaigns_returns_demo_records(client):
    response = client.get("/api/v1/campaigns")

    assert response.status_code == 200
    campaigns = response.json()
    assert len(campaigns) == 3
    assert campaigns[0]["id"] == "demo-campaign-001"
    assert campaigns[0]["is_demo"] is True


def test_list_campaigns_filters_by_status(client):
    response = client.get("/api/v1/campaigns", params={"status": "active"})

    assert response.status_code == 200
    campaigns = response.json()
    assert len(campaigns) == 2
    assert all(campaign["status"] == "active" for campaign in campaigns)


def test_list_campaigns_supports_pagination(client):
    response = client.get(
        "/api/v1/campaigns",
        params={"limit": 1, "offset": 1},
    )

    assert response.status_code == 200
    campaigns = response.json()
    assert len(campaigns) == 1
    assert campaigns[0]["id"] == "demo-campaign-002"


def test_list_campaigns_rejects_invalid_status(client):
    response = client.get("/api/v1/campaigns", params={"status": "unknown"})

    assert response.status_code == 422


def test_get_campaign_returns_matching_record(client):
    response = client.get("/api/v1/campaigns/demo-campaign-001")

    assert response.status_code == 200
    assert response.json()["animal_name"] == "Milo"


def test_get_campaign_returns_404_for_unknown_id(client):
    response = client.get("/api/v1/campaigns/not-a-real-campaign")

    assert response.status_code == 404
    assert response.json()["detail"] == "Campaign not found"

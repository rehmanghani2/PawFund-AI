from fastapi.testclient import TestClient

from app.main import app


VALID_INPUT = {
    "type": 1,
    "age": 12,
    "breed1": 0,
    "breed2": 0,
    "gender": 1,
    "color1": 1,
    "color2": 0,
    "color3": 0,
    "maturity_size": 2,
    "fur_length": 1,
    "vaccinated": 2,
    "dewormed": 2,
    "sterilized": 2,
    "health": 1,
    "quantity": 1,
    "fee": 0,
    "state": 41326,
    "video_amt": 0,
    "photo_amt": 2,
}


def test_adoption_insight_requires_shelter_authentication():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/insights/adoption-speed",
            json=VALID_INPUT,
        )
    assert response.status_code == 401


def test_adoption_insight_validates_source_dataset_ranges():
    invalid = {**VALID_INPUT, "type": 4}
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/insights/adoption-speed",
            json=invalid,
        )
    assert response.status_code == 422

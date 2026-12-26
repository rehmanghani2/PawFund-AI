import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.schemas.adoption_insights import AdoptionSpeedInput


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


def test_adoption_insight_schema_rejects_invalid_dataset_codes():
    invalid = {**VALID_INPUT, "type": 4}
    with pytest.raises(ValidationError):
        AdoptionSpeedInput.model_validate(invalid)

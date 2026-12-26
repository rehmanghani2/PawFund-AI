from pydantic import BaseModel, Field


class AdoptionSpeedInput(BaseModel):
    """PetFinder Adoption Prediction fields used by the baseline model.

    Categorical values are numeric codes from the source dataset. Zero is
    accepted for unknown/not supplied categorical fields where applicable.
    """

    type: int = Field(ge=1, le=2)
    age: int = Field(ge=0, le=300)
    breed1: int = Field(ge=0, le=5000)
    breed2: int = Field(ge=0, le=5000)
    gender: int = Field(ge=1, le=3)
    color1: int = Field(ge=0, le=7)
    color2: int = Field(ge=0, le=7)
    color3: int = Field(ge=0, le=7)
    maturity_size: int = Field(ge=0, le=5)
    fur_length: int = Field(ge=0, le=4)
    vaccinated: int = Field(ge=0, le=3)
    dewormed: int = Field(ge=0, le=3)
    sterilized: int = Field(ge=0, le=3)
    health: int = Field(ge=0, le=4)
    quantity: int = Field(ge=1, le=100)
    fee: int = Field(ge=0, le=100000)
    state: int = Field(ge=0, le=100000)
    video_amt: int = Field(ge=0, le=100)
    photo_amt: float = Field(ge=0, le=1000)


class AdoptionSpeedInsight(BaseModel):
    predicted_adoption_speed: int = Field(ge=0, le=4)
    predicted_category: str
    class_probabilities: dict[str, float]
    model_version: str
    interpretation: str
    limitations: list[str]

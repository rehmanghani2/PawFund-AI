from pydantic import BaseModel, ConfigDict, Field


class AnimalFields(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    species: str = Field(min_length=2, max_length=40)
    description: str = Field(default="", max_length=5000)
    photo_url: str | None = Field(default=None, max_length=1000)
    adoption_status: str = Field(default="available", pattern=r"^(available|pending|adopted|unavailable)$")
    type: int = Field(ge=1, le=2)
    age: int = Field(ge=0, le=300)
    breed1: int = Field(default=0, ge=0, le=5000)
    breed2: int = Field(default=0, ge=0, le=5000)
    gender: int = Field(ge=1, le=3)
    color1: int = Field(default=0, ge=0, le=7)
    color2: int = Field(default=0, ge=0, le=7)
    color3: int = Field(default=0, ge=0, le=7)
    maturity_size: int = Field(default=0, ge=0, le=5)
    fur_length: int = Field(default=0, ge=0, le=4)
    vaccinated: int = Field(default=3, ge=0, le=3)
    dewormed: int = Field(default=3, ge=0, le=3)
    sterilized: int = Field(default=3, ge=0, le=3)
    health: int = Field(default=1, ge=0, le=4)
    quantity: int = Field(default=1, ge=1, le=100)
    fee: int = Field(default=0, ge=0, le=100000)
    state: int = Field(default=0, ge=0, le=100000)
    video_amt: int = Field(default=0, ge=0, le=100)
    photo_amt: float = Field(default=0, ge=0, le=1000)


class AnimalCreate(AnimalFields):
    pass


class AnimalUpdate(AnimalFields):
    pass


class AnimalResponse(AnimalFields):
    model_config = ConfigDict(from_attributes=True)
    id: str
    shelter_id: str

from pydantic import BaseModel, Field


class ShelterLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class ShelterTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class ShelterProfileResponse(BaseModel):
    id: str
    name: str
    email: str
    location: str
    application_status: str

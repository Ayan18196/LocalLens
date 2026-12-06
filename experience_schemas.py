from pydantic import BaseModel, Field


# Validates experience data
class ExperienceCreate(BaseModel):
    title: str = Field(min_length=3, max_length=150)
    description: str = Field(min_length=10)
    category: str = Field(min_length=1, max_length=50)
    location: str = Field(min_length=1, max_length=200)
    meeting_point: str = Field(min_length=1, max_length=200)
    price: float = Field(ge=0)
    duration_minutes: int = Field(gt=0)
    language: str = Field(min_length=1, max_length=50)
    image_url: str | None = None
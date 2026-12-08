from pydantic import BaseModel, Field, ConfigDict


# Validates review data
class ReviewCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    booking_id: int = Field(gt=0)
    rating: int = Field(ge=1, le=5)
    comment: str | None = Field(
        default=None,
        max_length=2000
    )
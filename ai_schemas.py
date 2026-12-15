from datetime import date
from decimal import Decimal
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, WithJsonSchema, model_validator
MAX_CATALOG_SLOTS = 200
class TripPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    interests: list[Annotated[str, StringConstraints(min_length=1, max_length=80)]] = Field(max_length=20)
    location: str = Field(min_length=1, max_length=200)
    budget: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    startDate: date
    endDate: date
    availableHoursPerDay: Decimal = Field(gt=0, le=24, decimal_places=2)
    @model_validator(mode="after")
    def check_dates(self):
        if self.endDate < self.startDate:
            raise ValueError("End date must be on or after start date.")
        return self
class Recommendation(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    experienceId: int = Field(strict=True, gt=0)
    reason: str = Field(min_length=1, max_length=240)
class Recommendations(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Keep the item limit in local validation because Gemini rejects it on this nested list.
    recommendations: Annotated[list[Recommendation], WithJsonSchema({
        "type": "array", "items": Recommendation.model_json_schema(),
    })] = Field(max_length=MAX_CATALOG_SLOTS)
class ItinerarySlots(BaseModel):
    model_config = ConfigDict(extra="forbid")
    slotIds: list[Annotated[int, Field(strict=True, gt=0)]] = Field(max_length=MAX_CATALOG_SLOTS)

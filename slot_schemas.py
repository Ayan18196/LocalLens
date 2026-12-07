from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


# Validates time slot data
class SlotCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start_time: datetime
    end_time: datetime
    capacity: int = Field(gt=0)
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from database import get_db
from models import Booking, TimeSlot, User
from booking_helpers import get_booking_user, check_slot, booking_data

router = APIRouter(
    prefix="/api/v1",
    tags=["Bookings"]
)


class BookingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slotId: int = Field(strict=True, gt=0)


# Create a new booking
@router.post("/bookings", status_code=201)
def create_booking(
    data: BookingRequest,
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    if user.role != "customer":
        raise HTTPException(
            status_code=403,
            detail="Only customers can create bookings"
        )

    slot = db.query(TimeSlot).filter(
        TimeSlot.id == data.slotId
    ).with_for_update().first()

    check_slot(db, slot)

    existing = db.query(Booking).filter(
        Booking.customer_id == user.id,
        Booking.slot_id == slot.id,
        Booking.status == "confirmed"
    ).first()

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="You already booked this time slot"
        )

    booking = Booking(
        customer_id=user.id,
        slot_id=slot.id,
        status="confirmed"
    )

    slot.remaining_places -= 1

    db.add(booking)
    db.commit()
    db.refresh(booking)

    return {
        "success": True,
        "message": "Booking created.",
        "data": booking_data(booking)
    }
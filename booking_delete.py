from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Path
from sqlalchemy.orm import Session

from database import get_db
from models import TimeSlot, User
from booking_helpers import (
    get_booking_user,
    find_booking,
    check_access
)

router = APIRouter(
    prefix="/api/v1",
    tags=["Bookings"]
)


# Cancel a booking
@router.delete("/bookings/{id}")
def delete_booking(
    id: int = Path(gt=0),
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    booking = find_booking(db, id, lock=True)

    check_access(booking, user)

    if booking.status == "cancelled":
        return {
            "success": True,
            "message": "Booking is already cancelled.",
            "data": None
        }

    slot = db.query(TimeSlot).filter(
        TimeSlot.id == booking.slot_id
    ).with_for_update().first()

    if slot is None:
        raise HTTPException(
            status_code=404,
            detail="Time slot not found"
        )

    if slot.start_time.replace(tzinfo=slot.start_time.tzinfo or timezone.utc) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Cannot cancel a booking that has started"
        )

    booking.status = "cancelled"
    slot.remaining_places += 1

    db.commit()

    return {
        "success": True,
        "message": "Booking cancelled.",
        "data": None
    }
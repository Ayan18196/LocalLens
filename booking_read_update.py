from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from database import get_db
from models import Booking, TimeSlot, User
from booking_helpers import (
    get_booking_user,
    find_booking,
    check_access,
    check_slot,
    booking_data
)

router = APIRouter(
    prefix="/api/v1",
    tags=["Bookings"]
)


class BookingUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slotId: int = Field(strict=True, gt=0)


# Get all bookings
@router.get("/bookings")
def list_bookings(
    page: int = Query(1, gt=0),
    perPage: int = Query(10, gt=0, le=50),
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    query = db.query(Booking)

    if user.role != "admin":
        query = query.filter(
            Booking.customer_id == user.id
        )

    total = query.count()

    bookings = query.order_by(Booking.id).offset(
        (page - 1) * perPage
    ).limit(perPage).all()

    return {
        "success": True,
        "message": "Bookings retrieved.",
        "data": [booking_data(b) for b in bookings],
        "meta": {
            "total": total,
            "page": page,
            "perPage": perPage
        }
    }


# Get a booking by ID
@router.get("/bookings/{id}")
def get_booking(
    id: int = Path(gt=0),
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    booking = find_booking(db, id)

    check_access(booking, user)

    return {
        "success": True,
        "message": "Booking retrieved.",
        "data": booking_data(booking)
    }


# Change the time slot of a booking
@router.put("/bookings/{id}")
def update_booking(
    changes: BookingUpdate,
    id: int = Path(gt=0),
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    booking = find_booking(db, id, lock=True)

    check_access(booking, user)

    if booking.status != "confirmed":
        raise HTTPException(
            status_code=400,
            detail="Only confirmed bookings can be updated"
        )

    slots = db.query(TimeSlot).filter(
        TimeSlot.id.in_([booking.slot_id, changes.slotId])
    ).order_by(TimeSlot.id).with_for_update().all()

    old_slot = None
    new_slot = None

    for slot in slots:
        if slot.id == booking.slot_id:
            old_slot = slot

        if slot.id == changes.slotId:
            new_slot = slot

    if old_slot is None:
        raise HTTPException(
            status_code=404,
            detail="Original time slot not found"
        )

    if old_slot.start_time.replace(tzinfo=old_slot.start_time.tzinfo or timezone.utc) <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Cannot update a booking that has started"
        )

    if booking.slot_id == changes.slotId:
        return {
            "success": True,
            "message": "Booking unchanged.",
            "data": booking_data(booking)
        }

    check_slot(db, new_slot)

    existing = db.query(Booking).filter(
        Booking.customer_id == booking.customer_id,
        Booking.slot_id == changes.slotId,
        Booking.status == "confirmed"
    ).first()

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="Customer already booked this time slot"
        )

    old_slot.remaining_places += 1
    new_slot.remaining_places -= 1

    booking.slot_id = new_slot.id

    db.commit()
    db.refresh(booking)

    return {
        "success": True,
        "message": "Booking updated.",
        "data": booking_data(booking)
    }
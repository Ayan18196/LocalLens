from datetime import datetime, timezone

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import User, Booking, TimeSlot, Experience


# Find the current database user
def get_booking_user(
    user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        user_id = int(user["id"])
    except (ValueError, TypeError, KeyError):
        raise HTTPException(
            status_code=403,
            detail="A registered account is required"
        )

    current_user = db.query(User).filter(
        User.id == user_id
    ).first()

    if current_user is None:
        raise HTTPException(
            status_code=403,
            detail="User not found"
        )

    return current_user


# Find a booking by ID
def find_booking(db, booking_id, lock=False):
    query = db.query(Booking).filter(
        Booking.id == booking_id
    )

    if lock:
        query = query.with_for_update()

    booking = query.first()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found"
        )

    return booking


# Check booking ownership
def check_access(booking, user):
    if user.role != "admin" and booking.customer_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You can access only your own bookings"
        )


# Check if a slot can be booked
def check_slot(db, slot):
    if slot is None:
        raise HTTPException(
            status_code=404,
            detail="Time slot not found"
        )

    experience = db.query(Experience).filter(
        Experience.id == slot.experience_id,
        Experience.approval_status == "approved"
    ).first()

    if experience is None:
        raise HTTPException(
            status_code=404,
            detail="Experience not available"
        )

    if slot.start_time <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="This time slot has already started"
        )

    if slot.remaining_places <= 0:
        raise HTTPException(
            status_code=409,
            detail="No available places"
        )


# Convert booking to API response
def booking_data(booking):
    return {
        "id": booking.id,
        "slotId": booking.slot_id,
        "ownerId": booking.customer_id,
        "status": booking.status,
        "created_at": booking.created_at
    }
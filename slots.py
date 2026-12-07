from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import TimeSlot, Experience, User, Booking
from slot_schemas import SlotCreate
from experiences import get_host

router = APIRouter(
    prefix="/api/v1",
    tags=["Time Slots"]
)


# Checks slot dates
def validate_dates(data):
    if data.start_time.utcoffset() is None or data.end_time.utcoffset() is None:
        raise HTTPException(
            status_code=400,
            detail="Timezone is required"
        )

    if data.end_time <= data.start_time:
        raise HTTPException(
            status_code=400,
            detail="End time must be after start time"
        )

    if data.start_time <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="Start time must be in the future"
        )


# Get available slots for an experience
@router.get("/experiences/{id}/slots")
def get_slots(
    id: int,
    db: Session = Depends(get_db)
):
    experience = db.query(Experience).filter(
        Experience.id == id,
        Experience.approval_status == "approved"
    ).first()

    if experience is None:
        raise HTTPException(
            status_code=404,
            detail="Experience not found"
        )

    slots = db.query(TimeSlot).filter(
        TimeSlot.experience_id == id,
        TimeSlot.start_time > datetime.now(timezone.utc),
        TimeSlot.remaining_places > 0
    ).order_by(TimeSlot.start_time).all()

    return {
        "success": True,
        "message": "Time slots retrieved successfully",
        "data": slots,
        "meta": {
            "total": len(slots),
            "page": 1,
            "perPage": len(slots)
        }
    }


# Create a new time slot
@router.post("/experiences/{id}/slots", status_code=201)
def create_slot(
    id: int,
    data: SlotCreate,
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    experience = db.query(Experience).filter(
        Experience.id == id
    ).first()

    if experience is None:
        raise HTTPException(
            status_code=404,
            detail="Experience not found"
        )

    if experience.host_id != host.id:
        raise HTTPException(
            status_code=403,
            detail="You can manage only your own experiences"
        )

    validate_dates(data)

    slot = TimeSlot(
        experience_id=id,
        start_time=data.start_time,
        end_time=data.end_time,
        capacity=data.capacity,
        remaining_places=data.capacity
    )

    db.add(slot)
    db.commit()
    db.refresh(slot)

    return {
        "success": True,
        "message": "Time slot created successfully",
        "data": slot
    }


# Update a time slot
@router.put("/slots/{id}")
def update_slot(
    id: int,
    data: SlotCreate,
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    slot = db.query(TimeSlot).filter(
        TimeSlot.id == id
    ).with_for_update().first()

    if slot is None:
        raise HTTPException(
            status_code=404,
            detail="Time slot not found"
        )

    experience = db.query(Experience).filter(
        Experience.id == slot.experience_id
    ).first()

    if experience.host_id != host.id:
        raise HTTPException(
            status_code=403,
            detail="You can update only your own slots"
        )

    validate_dates(data)

    booked_places = slot.capacity - slot.remaining_places

    if data.capacity < booked_places:
        raise HTTPException(
            status_code=400,
            detail="Capacity cannot be less than booked places"
        )

    if booked_places > 0:
        if data.start_time != slot.start_time or data.end_time != slot.end_time:
            raise HTTPException(
                status_code=409,
                detail="Cannot change dates of a booked slot"
            )

    slot.start_time = data.start_time
    slot.end_time = data.end_time
    slot.capacity = data.capacity
    slot.remaining_places = data.capacity - booked_places

    db.commit()
    db.refresh(slot)

    return {
        "success": True,
        "message": "Time slot updated successfully",
        "data": slot
    }


# Delete a time slot
@router.delete("/slots/{id}")
def delete_slot(
    id: int,
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    slot = db.query(TimeSlot).filter(
        TimeSlot.id == id
    ).with_for_update().first()

    if slot is None:
        raise HTTPException(
            status_code=404,
            detail="Time slot not found"
        )

    experience = db.query(Experience).filter(
        Experience.id == slot.experience_id
    ).first()

    if experience.host_id != host.id:
        raise HTTPException(
            status_code=403,
            detail="You can delete only your own slots"
        )

    booking = db.query(Booking).filter(
        Booking.slot_id == id
    ).first()

    if booking is not None:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete a slot with booking records"
        )

    try:
        db.delete(slot)
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Time slot has related records"
        )

    return {
        "success": True,
        "message": "Time slot deleted successfully",
        "data": None
    }
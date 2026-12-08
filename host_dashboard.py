from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models import Experience, TimeSlot, Booking, User
from experiences import get_host

router = APIRouter(
    prefix="/api/v1/host",
    tags=["Host Dashboard"]
)


# Get host's experiences
@router.get("/experiences")
def get_host_experiences(
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    experiences = db.query(Experience).filter(
        Experience.host_id == host.id
    ).all()

    return {
        "success": True,
        "message": "Host experiences retrieved",
        "data": experiences
    }


# Get host's upcoming bookings
@router.get("/bookings")
def get_host_bookings(
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    bookings = db.query(Booking, TimeSlot, Experience).join(
        TimeSlot, Booking.slot_id == TimeSlot.id
    ).join(
        Experience, TimeSlot.experience_id == Experience.id
    ).filter(
        Experience.host_id == host.id,
        Booking.status == "confirmed",
        TimeSlot.start_time > datetime.now(timezone.utc)
    ).order_by(TimeSlot.start_time).all()

    data = []

    for booking, slot, experience in bookings:
        data.append({
            "id": booking.id,
            "customer_id": booking.customer_id,
            "experience_id": experience.id,
            "experience_title": experience.title,
            "slot_id": slot.id,
            "start_time": slot.start_time,
            "end_time": slot.end_time,
            "status": booking.status
        })

    return {
        "success": True,
        "message": "Host bookings retrieved",
        "data": data
    }


# Get all time slots belonging to the host
@router.get("/slots")
def get_host_slots(
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    slots = db.query(TimeSlot).join(
        Experience,
        TimeSlot.experience_id == Experience.id
    ).filter(
        Experience.host_id == host.id
    ).order_by(TimeSlot.start_time).all()

    return {
        "success": True,
        "message": "Host time slots retrieved",
        "data": slots
    }
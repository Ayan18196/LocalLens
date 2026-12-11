from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import Review, Booking, TimeSlot, Experience, User
from booking_helpers import get_booking_user
from review_schemas import ReviewCreate

router = APIRouter(
    prefix="/api/v1",
    tags=["Reviews"]
)


# Create a review after an experience
@router.post("/reviews", status_code=201)
def create_review(
    data: ReviewCreate,
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    if user.role != "customer":
        raise HTTPException(
            status_code=403,
            detail="Only customers can write reviews"
        )

    booking = db.query(Booking).filter(
        Booking.id == data.booking_id
    ).with_for_update().first()

    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Booking not found"
        )

    if booking.customer_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You can review only your own bookings"
        )

    if booking.status != "confirmed":
        raise HTTPException(
            status_code=400,
            detail="Only confirmed bookings can be reviewed"
        )

    slot = db.query(TimeSlot).filter(
        TimeSlot.id == booking.slot_id
    ).first()

    if slot is None:
        raise HTTPException(
            status_code=404,
            detail="Time slot not found"
        )

    if slot.end_time.replace(tzinfo=slot.end_time.tzinfo or timezone.utc) > datetime.now(timezone.utc):
        raise HTTPException(
            status_code=400,
            detail="The experience has not ended yet"
        )

    existing = db.query(Review).filter(
        Review.booking_id == booking.id
    ).first()

    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="You already reviewed this booking"
        )

    review = Review(
        booking_id=booking.id,
        rating=data.rating,
        comment=data.comment
    )

    db.add(review)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A review already exists for this booking"
        )

    db.refresh(review)

    return {
        "success": True,
        "message": "Review created successfully",
        "data": review
    }


# Get reviews for an experience
@router.get("/experiences/{id}/reviews")
def get_reviews(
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

    reviews = db.query(Review, User).join(
        Booking, Review.booking_id == Booking.id
    ).join(
        TimeSlot, Booking.slot_id == TimeSlot.id
    ).join(
        User, Booking.customer_id == User.id
    ).filter(
        TimeSlot.experience_id == id
    ).order_by(Review.created_at.desc()).all()

    data = []
    total_rating = 0

    for review, user in reviews:
        total_rating += review.rating

        data.append({
            "id": review.id,
            "customer_name": user.name,
            "rating": review.rating,
            "comment": review.comment,
            "created_at": review.created_at
        })

    average_rating = None

    if len(reviews) > 0:
        average_rating = round(
            total_rating / len(reviews), 2
        )

    return {
        "success": True,
        "message": "Reviews retrieved successfully",
        "data": data,
        "meta": {
            "total": len(reviews),
            "average_rating": average_rating
        }
    }


# Delete a review
@router.delete("/reviews/{id}")
def delete_review(
    id: int,
    user: User = Depends(get_booking_user),
    db: Session = Depends(get_db)
):
    review = db.query(Review).filter(
        Review.id == id
    ).first()

    if review is None:
        raise HTTPException(
            status_code=404,
            detail="Review not found"
        )

    booking = db.query(Booking).filter(
        Booking.id == review.booking_id
    ).first()

    if user.role != "admin" and booking.customer_id != user.id:
        raise HTTPException(
            status_code=403,
            detail="You can delete only your own reviews"
        )

    db.delete(review)
    db.commit()

    return {
        "success": True,
        "message": "Review deleted successfully",
        "data": None
    }
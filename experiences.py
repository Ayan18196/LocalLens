from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, cast, Date
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import Experience, User, TimeSlot
from experience_schemas import ExperienceCreate
from auth import get_current_user

router = APIRouter(
    prefix="/api/v1/experiences",
    tags=["Experiences"]
)


# Checks if the current user is an approved host
def get_host(
    user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        user_id = int(user["id"])
    except (ValueError, TypeError, KeyError):
        raise HTTPException(
            status_code=403,
            detail="A registered host account is required"
        )

    host = db.query(User).filter(
        User.id == user_id
    ).first()

    if host is None:
        raise HTTPException(
            status_code=403,
            detail="Host account not found"
        )

    if host.role != "host" or host.approval_status != "approved":
        raise HTTPException(
            status_code=403,
            detail="Only approved hosts can manage experiences"
        )

    return host


# Get all approved experiences with filters
@router.get("")
def get_experiences(
    search: str | None = None,
    category: str | None = None,
    location: str | None = None,
    language: str | None = None,
    min_price: float | None = Query(default=None, ge=0),
    max_price: float | None = Query(default=None, ge=0),
    available_date: date | None = None,
    page: int = Query(default=1, ge=1),
    per_page: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db)
):
    query = db.query(Experience).filter(
        Experience.approval_status == "approved"
    )

    if search:
        query = query.filter(
            or_(
                Experience.title.ilike(f"%{search}%"),
                Experience.description.ilike(f"%{search}%")
            )
        )

    if category:
        query = query.filter(
            Experience.category.ilike(category)
        )

    if location:
        query = query.filter(
            Experience.location.ilike(f"%{location}%")
        )

    if language:
        query = query.filter(
            Experience.language.ilike(language)
        )

    if min_price is not None:
        query = query.filter(
            Experience.price >= min_price
        )

    if max_price is not None:
        query = query.filter(
            Experience.price <= max_price
        )

    if min_price is not None and max_price is not None:
        if min_price > max_price:
            raise HTTPException(
                status_code=400,
                detail="Minimum price cannot exceed maximum price"
            )

    if available_date:
        query = query.filter(
            Experience.id.in_(
                db.query(TimeSlot.experience_id).filter(
                    cast(TimeSlot.start_time, Date) == available_date,
                    TimeSlot.remaining_places > 0
                )
            )
        )

    total = query.count()

    experiences = query.order_by(Experience.id).offset(
        (page - 1) * per_page
    ).limit(per_page).all()

    return {
        "success": True,
        "message": "Experiences retrieved successfully",
        "data": experiences,
        "meta": {
            "total": total,
            "page": page,
            "perPage": per_page
        }
    }


# Get an experience by ID
@router.get("/{id}")
def get_experience(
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

    return {
        "success": True,
        "message": "Experience retrieved successfully",
        "data": experience
    }


# Create a new experience
@router.post("", status_code=201)
def create_experience(
    data: ExperienceCreate,
    host: User = Depends(get_host),
    db: Session = Depends(get_db)
):
    experience = Experience(
        **data.model_dump(),
        host_id=host.id,
        approval_status="pending"
    )

    db.add(experience)
    db.commit()
    db.refresh(experience)

    return {
        "success": True,
        "message": "Experience created successfully",
        "data": experience
    }


# Update an existing experience
@router.put("/{id}")
def update_experience(
    id: int,
    data: ExperienceCreate,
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
            detail="You can update only your own experiences"
        )

    for field, value in data.model_dump().items():
        setattr(experience, field, value)

    experience.approval_status = "pending"

    db.commit()
    db.refresh(experience)

    return {
        "success": True,
        "message": "Experience updated successfully",
        "data": experience
    }


# Delete an experience
@router.delete("/{id}")
def delete_experience(
    id: int,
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
            detail="You can delete only your own experiences"
        )

    try:
        db.delete(experience)
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Experience has related records and cannot be deleted"
        )

    return {
        "success": True,
        "message": "Experience deleted successfully",
        "data": None
    }
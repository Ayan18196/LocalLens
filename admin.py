from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session
from auth import get_authenticated_user
from database import get_db
from models import Experience, User
class ApprovalDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    approvalStatus: Literal["approved", "rejected"]
def require_admin(user: User = Depends(get_authenticated_user)):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can manage approvals.")
router = APIRouter(
    prefix="/api/v1/admin",
    tags=["Admin"],
    dependencies=[Depends(require_admin)],
)
def host_for_review(host: User):
    return {
        "id": host.id,
        "name": host.name,
        "email": host.email,
        "approvalStatus": host.approval_status,
    }
def experience_for_review(experience: Experience):
    return {
        "id": experience.id,
        "hostId": experience.host_id,
        "title": experience.title,
        "description": experience.description,
        "category": experience.category,
        "location": experience.location,
        "meetingPoint": experience.meeting_point,
        "price": experience.price,
        "durationMinutes": experience.duration_minutes,
        "language": experience.language,
        "imageUrl": experience.image_url,
        "approvalStatus": experience.approval_status,
    }
@router.get("/hosts")
def list_pending_hosts(db: Session = Depends(get_db)):
    hosts = db.query(User).filter(
        User.role == "host",
        User.approval_status == "pending",
    ).order_by(User.id).all()
    return {"success": True, "data": [host_for_review(host) for host in hosts]}
@router.put("/hosts/{id}/approval")
def update_host_approval(
    decision: ApprovalDecision,
    id: int = Path(gt=0),
    db: Session = Depends(get_db),
):
    host = db.query(User).filter(
        User.id == id,
        User.role == "host",
    ).with_for_update().first()
    if host is None:
        raise HTTPException(status_code=404, detail="Host not found.")
    host.approval_status = decision.approvalStatus
    data = host_for_review(host)
    db.commit()
    return {"success": True, "data": data}
@router.get("/experiences")
def list_pending_experiences(db: Session = Depends(get_db)):
    experiences = db.query(Experience).filter(
        Experience.approval_status == "pending",
    ).order_by(Experience.id).all()
    return {
        "success": True,
        "data": [experience_for_review(experience) for experience in experiences],
    }
@router.put("/experiences/{id}/approval")
def update_experience_approval(
    decision: ApprovalDecision,
    id: int = Path(gt=0),
    db: Session = Depends(get_db),
):
    experience = db.query(Experience).filter(
        Experience.id == id,
    ).with_for_update().first()
    if experience is None:
        raise HTTPException(status_code=404, detail="Experience not found.")
    experience.approval_status = decision.approvalStatus
    data = experience_for_review(experience)
    db.commit()
    return {"success": True, "data": data}

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session
from auth import AccountName, account_data, get_authenticated_user
from database import get_db
from models import User
router = APIRouter(prefix="/api/v1/users", tags=["Users"])
class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: AccountName
def get_profile_user(user: User = Depends(get_authenticated_user)) -> User:
    if user.role not in {"customer", "host", "admin"}:
        raise HTTPException(status_code=403, detail="This account cannot manage a profile.")
    return user
@router.get("/me")
def get_profile(user: User = Depends(get_profile_user)):
    return {"success": True, "data": account_data(user)}
@router.put("/me")
def update_profile(
    profile: ProfileUpdate,
    user: User = Depends(get_profile_user),
    db: Session = Depends(get_db),
):
    user.name = profile.name
    data = account_data(user)
    db.commit()
    return {"success": True, "message": "Profile updated.", "data": data}

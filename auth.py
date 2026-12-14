import gzip
from datetime import datetime, timedelta, timezone
from os import getenv
from pathlib import Path
from secrets import token_hex
from typing import Annotated, Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pwdlib.exceptions import PwdlibError
from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    SecretStr,
    StringConstraints,
    field_validator,
)
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from database import get_db
from models import User

JWT_ALGORITHM = "HS256"
JWT_ISSUER = "locallens"
JWT_AUDIENCE = "locallens-api"
ACCESS_TOKEN_DURATION = timedelta(minutes=30)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])
password_hash = PasswordHash.recommended()
DUMMY_PASSWORD_HASH = password_hash.hash(token_hex(32))

password_list = Path(__file__).with_name("data") / "django-common-passwords.txt.gz"
with gzip.open(password_list, "rt", encoding="utf-8") as password_file:
    COMMON_PASSWORDS = frozenset(line.strip() for line in password_file)


AccountName = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^\x00]+$"
    ),
]
class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: SecretStr = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, email: str) -> str:
        normalized_email = email.lower()
        if len(normalized_email) > 255:
            raise ValueError("Email must be at most 255 characters.")
        return normalized_email


class RegistrationRequest(LoginRequest):
    name: AccountName
    password: SecretStr = Field(min_length=15, max_length=128)
    role: Literal["customer", "host"]

    @field_validator("password")
    @classmethod
    def reject_common_password(cls, password: SecretStr) -> SecretStr:
        if password.get_secret_value().strip().lower() in COMMON_PASSWORDS:
            raise ValueError("Choose a password that is less commonly used.")
        return password


MOCK_USERS = {
    "user-a-token": {"id": "user-a", "role": "user"},
    "user-b-token": {"id": "user-b", "role": "user"},
    "admin-token": {"id": "admin", "role": "admin"},
}
bearer_scheme = HTTPBearer(auto_error=False)


def unauthorized(message: str) -> HTTPException:
    return HTTPException(
        status_code=401,
        detail={"code": "UNAUTHORIZED", "message": message},
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    user = None
    if credentials is not None:
        token = credentials.credentials
        user = MOCK_USERS.get(token)

    if user is None:
        raise unauthorized("A valid bearer token is required.")
    return user
def get_booking_owner(user: dict = Depends(get_current_user)) -> str:
    return user["id"]
def require_booking_access(booking: dict, user: dict) -> None:
    is_admin = user["role"] == "admin"
    is_owner = booking["ownerId"] == user["id"]

    if not is_admin and not is_owner:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "BOOKING_FORBIDDEN",
                "message": "You can access only your own bookings.",
            },
        )


def get_signing_key() -> str:
    signing_key = getenv("JWT_SECRET_KEY", "").strip()
    if len(signing_key.encode("utf-8")) < 32:
        raise HTTPException(
            status_code=503,
            detail={"code": "AUTH_UNAVAILABLE", "message": "Sign-in is not configured."},
        )
    return signing_key


def get_authenticated_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    invalid_token = "A valid bearer token is required."
    if credentials is None:
        raise unauthorized(invalid_token)

    signing_key = get_signing_key()
    try:
        claims = jwt.decode(
            credentials.credentials,
            signing_key,
            algorithms=[JWT_ALGORITHM],
            audience=JWT_AUDIENCE,
            issuer=JWT_ISSUER,
            options={"require": ["sub", "iat", "exp"]},
        )
        user_id = int(claims["sub"])
    except (jwt.InvalidTokenError, TypeError, ValueError):
        raise unauthorized(invalid_token) from None

    if not 1 <= user_id <= 2**31 - 1:
        raise unauthorized(invalid_token)

    user = db.get(User, user_id)
    if user is None:
        raise unauthorized(invalid_token)
    return user


def account_data(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "approvalStatus": user.approval_status,
    }
@router.post("/register", status_code=201)
def register(request: RegistrationRequest, db: Annotated[Session, Depends(get_db)]):
    approval_status = "pending" if request.role == "host" else "approved"
    statement = (
        insert(User)
        .values(
            name=request.name,
            email=request.email,
            password_hash=password_hash.hash(request.password.get_secret_value()),
            role=request.role,
            approval_status=approval_status,
        )
        .on_conflict_do_nothing(index_elements=[User.email])
        .returning(User.id)
    )
    with db.begin():
        user_id = db.scalar(statement)
        if user_id is None:
            raise HTTPException(
                status_code=409,
                detail={
                    "code": "CONFLICT",
                    "message": "An account with this email already exists.",
                },
            )

    return {
        "success": True,
        "message": "Account created.",
        "data": {
            "id": user_id,
            "name": request.name,
            "email": request.email,
            "role": request.role,
            "approvalStatus": approval_status,
        },
    }


@router.post("/login")
def login(
    request: LoginRequest,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    signing_key: Annotated[str, Depends(get_signing_key)],
):
    user = db.scalar(select(User).where(User.email == request.email))
    submitted_password = request.password.get_secret_value()
    stored_hash = user.password_hash if user is not None else DUMMY_PASSWORD_HASH
    try:
        password_matches = password_hash.verify(submitted_password, stored_hash)
    except PwdlibError:
        password_hash.verify(submitted_password, DUMMY_PASSWORD_HASH)
        password_matches = False

    if user is None or not password_matches:
        raise unauthorized("Email or password is incorrect.")

    issued_at = datetime.now(timezone.utc)
    access_token = jwt.encode(
        {
            "sub": str(user.id),
            "iat": issued_at,
            "exp": issued_at + ACCESS_TOKEN_DURATION,
            "iss": JWT_ISSUER,
            "aud": JWT_AUDIENCE,
        },
        signing_key,
        algorithm=JWT_ALGORITHM,
    )
    response.headers["Cache-Control"] = "no-store"
    return {
        "success": True,
        "message": "Signed in.",
        "data": {
            "accessToken": access_token,
            "tokenType": "bearer",
            "user": account_data(user),
        },
    }

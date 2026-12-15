from datetime import datetime, timedelta
from secrets import token_hex
import jwt
import pytest
import auth
REGISTER = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"
PROFILE = "/api/v1/users/me"
@pytest.fixture(autouse=True)
def signing_key(monkeypatch):
    key = token_hex(32)
    monkeypatch.setenv("JWT_SECRET_KEY", key)
    return key
@pytest.mark.parametrize("role, status", [("customer", "approved"), ("host", "pending")])
def test_register_then_sign_in(client, signing_key, role, status):
    email = f"account-{role}@example.com"
    password = token_hex(16)
    created = client.post(REGISTER, json={
        "name": "New user", "email": email.upper(), "password": password, "role": role,
    })
    assert created.status_code == 201
    account = created.json()["data"]
    assert account["email"] == email
    assert account["role"] == role
    assert account["approvalStatus"] == status
    assert "password" not in created.text
    signed_in = client.post(LOGIN, json={"email": email, "password": password})
    assert signed_in.status_code == 200
    assert signed_in.headers["Cache-Control"] == "no-store"
    token = signed_in.json()["data"]["accessToken"]
    claims = jwt.decode(
        token, signing_key, algorithms=[auth.JWT_ALGORITHM],
        audience=auth.JWT_AUDIENCE, issuer=auth.JWT_ISSUER,
    )
    assert claims["sub"] == str(account["id"])
    assert claims["exp"] - claims["iat"] == 30 * 60
    profile = client.get(PROFILE, headers={"Authorization": f"Bearer {token}"})
    assert profile.status_code == 200
    assert profile.json()["data"] == account
def test_register_rejects_duplicate_email(client):
    response = client.post(REGISTER, json={
        "name": "Duplicate user", "email": "USERA@EXAMPLE.COM",
        "password": token_hex(16), "role": "customer",
    })
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "CONFLICT"
@pytest.mark.parametrize("email", ["usera@example.com", "unknown@example.com"])
def test_login_rejects_invalid_credentials(client, email):
    response = client.post(LOGIN, json={"email": email, "password": token_hex(16)})
    assert response.status_code == 401
    assert response.json()["error"]["message"] == "Email or password is incorrect."
    assert "accessToken" not in response.text
def test_expired_token_cannot_open_profile(client, monkeypatch):
    class EarlierClock(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime.now(tz) - timedelta(minutes=31)
    monkeypatch.setattr(auth, "datetime", EarlierClock)
    signed_in = client.post(LOGIN, json={
        "email": "usera@example.com", "password": "LocalLens-Test-2026!",
    })
    assert signed_in.status_code == 200
    token = signed_in.json()["data"]["accessToken"]
    response = client.get(PROFILE, headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert response.json()["error"]["code"] == "UNAUTHORIZED"

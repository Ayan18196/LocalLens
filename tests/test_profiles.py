from secrets import token_hex
import pytest
PROFILE_PATH = "/api/v1/users/me"
@pytest.fixture(autouse=True)
def set_signing_key(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", token_hex(32))
def login(client, email):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "LocalLens-Test-2026!"},
    )
    assert response.status_code == 200
    token = response.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}
@pytest.mark.parametrize(
    ("email", "role"),
    [
        ("usera@example.com", "customer"),
        ("hosttest@example.com", "host"),
        ("admin@example.com", "admin"),
    ],
)
def test_view_profile(client, email, role):
    response = client.get(PROFILE_PATH, headers=login(client, email))
    assert response.status_code == 200
    profile = response.json()["data"]
    assert profile["email"] == email
    assert profile["role"] == role
    assert set(profile) == {"id", "name", "email", "role", "approvalStatus"}
def test_update_only_own_profile(client):
    user_a = login(client, "usera@example.com")
    user_b = login(client, "userb@example.com")
    own_profile = client.get(PROFILE_PATH, headers=user_a).json()["data"]
    other_profile = client.get(PROFILE_PATH, headers=user_b).json()["data"]
    expected = own_profile.copy()
    expected["name"] = own_profile["name"].upper()
    name_with_spaces = " " + expected["name"] + " "
    response = client.put(PROFILE_PATH, headers=user_a, json={"name": name_with_spaces})
    assert response.status_code == 200
    assert response.json()["data"] == expected
    assert client.get(PROFILE_PATH, headers=user_a).json()["data"] == expected
    assert client.get(PROFILE_PATH, headers=user_b).json()["data"] == other_profile
def test_profile_requires_access_token(client):
    assert client.get(PROFILE_PATH).status_code == 401
    assert client.put(PROFILE_PATH, json={"name": "User A"}).status_code == 401
@pytest.mark.parametrize("extra_field", ["id", "email", "role", "approvalStatus", "password"])
def test_profile_changes_only_allow_name(client, extra_field):
    user_a = login(client, "usera@example.com")
    response = client.put(
        PROFILE_PATH, headers=user_a, json={"name": "User A", extra_field: None}
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
def test_profile_rejects_blank_name(client):
    user_a = login(client, "usera@example.com")
    response = client.put(
        PROFILE_PATH, headers=user_a, json={"name": " "}
    )
    assert response.status_code == 400

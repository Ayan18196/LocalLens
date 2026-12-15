from secrets import token_hex
import pytest
from database import get_db
from main import app
from models import Experience, User
ADMIN_HOSTS = "/api/v1/admin/hosts"
ADMIN_EXPERIENCES = "/api/v1/admin/experiences"
PUBLIC_EXPERIENCES = "/api/v1/experiences"
@pytest.fixture(autouse=True)
def set_signing_key(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", token_hex(32))
@pytest.fixture
def approval_db(client):
    session = app.dependency_overrides[get_db]()
    try:
        yield next(session)
    finally:
        session.close()
def login(client, email):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "LocalLens-Test-2026!"},
    )
    assert response.status_code == 200
    token = response.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}
@pytest.fixture
def admin_headers(client):
    return login(client, "admin@example.com")
@pytest.mark.parametrize("path", [ADMIN_HOSTS, ADMIN_EXPERIENCES])
def test_only_admin_can_view_approval_queue(client, path):
    assert client.get(path).status_code == 401
    customer = login(client, "usera@example.com")
    assert client.get(path, headers=customer).status_code == 403
def test_queue_lists_pending_hosts_and_experiences(client, approval_db, admin_headers):
    approval_db.get(User, 1).approval_status = "pending"
    approval_db.get(User, 4).approval_status = "pending"
    approval_db.get(Experience, 1).approval_status = "pending"
    approval_db.commit()
    hosts = client.get(ADMIN_HOSTS, headers=admin_headers)
    experiences = client.get(ADMIN_EXPERIENCES, headers=admin_headers)
    assert hosts.status_code == 200
    assert experiences.status_code == 200
    pending_hosts = hosts.json()["data"]
    pending_experiences = experiences.json()["data"]
    assert [host["id"] for host in pending_hosts] == [4]
    assert set(pending_hosts[0]) == {"id", "name", "email", "approvalStatus"}
    assert pending_hosts[0]["approvalStatus"] == "pending"
    assert [experience["id"] for experience in pending_experiences] == [1]
    assert pending_experiences[0]["approvalStatus"] == "pending"
def test_pending_host_hides_approved_experience(client, approval_db):
    approval_db.get(User, 4).approval_status = "pending"
    approval_db.commit()
    public_list = client.get(PUBLIC_EXPERIENCES)
    assert public_list.status_code == 200
    assert public_list.json()["data"] == []
    assert client.get(f"{PUBLIC_EXPERIENCES}/1").status_code == 404
    assert client.get(f"{PUBLIC_EXPERIENCES}/1/slots").status_code == 404
    assert client.get(f"{PUBLIC_EXPERIENCES}/1/reviews").status_code == 404
    customer = login(client, "usera@example.com")
    booking = client.post("/api/v1/bookings", headers=customer, json={"slotId": 205})
    assert booking.status_code == 404
    assert client.get("/api/v1/bookings/101", headers=customer).status_code == 200
@pytest.mark.parametrize("path", [f"{ADMIN_HOSTS}/4/approval", f"{ADMIN_EXPERIENCES}/1/approval"])
def test_only_admin_can_update_approval(client, path):
    decision = {"approvalStatus": "rejected"}
    assert client.put(path, json=decision).status_code == 401
    host = login(client, "hosttest@example.com")
    assert client.put(path, headers=host, json=decision).status_code == 403
def test_admin_can_change_approval_decisions(client, approval_db, admin_headers):
    approval_db.get(User, 4).approval_status = "pending"
    approval_db.get(Experience, 1).approval_status = "pending"
    approval_db.commit()
    approve = {"approvalStatus": "approved"}
    reject = {"approvalStatus": "rejected"}
    host_path = f"{ADMIN_HOSTS}/4/approval"
    experience_path = f"{ADMIN_EXPERIENCES}/1/approval"
    listing = f"{PUBLIC_EXPERIENCES}/1"
    response = client.put(experience_path, headers=admin_headers, json=approve)
    assert response.status_code == 200
    assert response.json()["data"]["approvalStatus"] == "approved"
    assert client.get(listing).status_code == 404
    response = client.put(host_path, headers=admin_headers, json=approve)
    assert response.status_code == 200
    assert response.json()["data"]["approvalStatus"] == "approved"
    assert client.get(listing).status_code == 200
    assert client.get(ADMIN_HOSTS, headers=admin_headers).json()["data"] == []
    assert client.get(ADMIN_EXPERIENCES, headers=admin_headers).json()["data"] == []
    response = client.put(experience_path, headers=admin_headers, json=reject)
    assert response.status_code == 200
    assert response.json()["data"]["approvalStatus"] == "rejected"
    assert client.get(listing).status_code == 404
    assert client.put(experience_path, headers=admin_headers, json=approve).status_code == 200
    assert client.get(listing).status_code == 200
    response = client.put(host_path, headers=admin_headers, json=reject)
    assert response.status_code == 200
    assert response.json()["data"]["approvalStatus"] == "rejected"
    assert client.get(listing).status_code == 404
    assert client.put(host_path, headers=admin_headers, json=approve).status_code == 200
    assert client.get(listing).status_code == 200
def test_approval_requires_a_valid_decision_and_record(client, admin_headers):
    invalid = client.put(
        f"{ADMIN_HOSTS}/4/approval",
        headers=admin_headers,
        json={"approvalStatus": "pending"},
    )
    assert invalid.status_code == 400
    approve = {"approvalStatus": "approved"}
    customer = client.put(f"{ADMIN_HOSTS}/1/approval", headers=admin_headers, json=approve)
    missing = client.put(f"{ADMIN_EXPERIENCES}/999/approval", headers=admin_headers, json=approve)
    assert customer.status_code == 404
    assert missing.status_code == 404
def test_host_edit_sends_approved_listing_back_to_queue(client, admin_headers):
    path = f"{PUBLIC_EXPERIENCES}/1"
    original = client.get(path).json()["data"]
    fields = (
        "title", "description", "category", "location", "meeting_point", "price",
        "duration_minutes", "language", "image_url",
    )
    changes = {field: original[field] for field in fields}
    changes["title"] = original["title"].upper()
    host = login(client, "hosttest@example.com")
    response = client.put(path, headers=host, json=changes)
    assert response.status_code == 200
    assert response.json()["data"]["approval_status"] == "pending"
    assert client.get(path).status_code == 404
    queue = client.get(ADMIN_EXPERIENCES, headers=admin_headers).json()["data"]
    assert [experience["id"] for experience in queue] == [1]

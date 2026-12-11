import pytest


def login(client, email):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": "LocalLens-Test-2026!"
        }
    )

    assert response.status_code == 200

    token = response.json()["data"]["accessToken"]

    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def user_a(client):
    return login(client, "usera@example.com")


@pytest.fixture
def user_b(client):
    return login(client, "userb@example.com")


@pytest.fixture
def admin(client):
    return login(client, "admin@example.com")


# ---------- List bookings ----------

def test_user_a_lists_only_own_bookings(client, user_a):
    response = client.get("/api/v1/bookings", headers=user_a)

    assert response.status_code == 200
    ids = [b["id"] for b in response.json()["data"]]
    assert sorted(ids) == [101, 102]


def test_user_b_lists_only_own_bookings(client, user_b):
    response = client.get("/api/v1/bookings", headers=user_b)

    assert response.status_code == 200
    ids = [b["id"] for b in response.json()["data"]]
    assert sorted(ids) == [103, 104]


def test_admin_lists_all_bookings(client, admin):
    response = client.get("/api/v1/bookings", headers=admin)

    assert response.status_code == 200
    assert response.json()["meta"]["total"] == 4


def test_list_pagination(client, user_a):
    response = client.get(
        "/api/v1/bookings?page=2&perPage=1",
        headers=user_a
    )

    assert response.status_code == 200
    assert len(response.json()["data"]) == 1
    assert response.json()["meta"]["total"] == 2


def test_list_page_past_the_end(client, user_a):
    response = client.get(
        "/api/v1/bookings?page=5",
        headers=user_a
    )

    assert response.status_code == 200
    assert response.json()["data"] == []


@pytest.mark.parametrize("query", [
    "page=0",
    "page=abc",
    "perPage=0",
    "perPage=51"
])
def test_invalid_pagination(client, user_a, query):
    response = client.get(
        f"/api/v1/bookings?{query}",
        headers=user_a
    )

    assert response.status_code == 400


# ---------- Authentication ----------

def test_without_token(client):
    response = client.get("/api/v1/bookings")
    assert response.status_code == 401


def test_invalid_token(client):
    response = client.get(
        "/api/v1/bookings",
        headers={"Authorization": "Bearer wrong-token"}
    )

    assert response.status_code == 401


# ---------- View booking ----------

def test_view_own_booking(client, user_a):
    response = client.get(
        "/api/v1/bookings/101",
        headers=user_a
    )

    assert response.status_code == 200
    assert response.json()["data"]["id"] == 101


def test_cannot_view_another_booking(client, user_a):
    response = client.get(
        "/api/v1/bookings/103",
        headers=user_a
    )

    assert response.status_code == 403


def test_user_b_cannot_view_user_a_booking(client, user_b):
    response = client.get(
        "/api/v1/bookings/101",
        headers=user_b
    )

    assert response.status_code == 403


def test_admin_views_any_booking(client, admin):
    response = client.get(
        "/api/v1/bookings/103",
        headers=admin
    )

    assert response.status_code == 200


def test_missing_booking(client, user_a):
    response = client.get(
        "/api/v1/bookings/999",
        headers=user_a
    )

    assert response.status_code == 404


@pytest.mark.parametrize("booking_id", ["abc", "0", "-1"])
def test_invalid_booking_id(client, user_a, booking_id):
    response = client.get(
        f"/api/v1/bookings/{booking_id}",
        headers=user_a
    )

    assert response.status_code == 400


# ---------- Create booking ----------

def test_create_booking(client, user_a):
    response = client.post(
        "/api/v1/bookings",
        headers=user_a,
        json={"slotId": 205}
    )

    assert response.status_code == 201


def test_create_missing_slot(client, user_a):
    response = client.post(
        "/api/v1/bookings",
        headers=user_a,
        json={"slotId": 99999}
    )

    assert response.status_code == 404


def test_duplicate_booking(client, user_a):
    response = client.post(
        "/api/v1/bookings",
        headers=user_a,
        json={"slotId": 201}
    )

    assert response.status_code == 409


# ---------- Update booking ----------

def test_update_own_booking(client, user_a):
    response = client.put(
        "/api/v1/bookings/101",
        headers=user_a,
        json={"slotId": 206}
    )

    assert response.status_code == 200

    saved = client.get(
        "/api/v1/bookings/101",
        headers=user_a
    )

    assert saved.json()["data"]["slotId"] == 206


def test_admin_updates_booking(client, admin):
    response = client.put(
        "/api/v1/bookings/103",
        headers=admin,
        json={"slotId": 207}
    )

    assert response.status_code == 200


def test_cannot_update_another_booking(client, user_a):
    response = client.put(
        "/api/v1/bookings/103",
        headers=user_a,
        json={"slotId": 206}
    )

    assert response.status_code == 403


def test_user_b_cannot_update_user_a_booking(client, user_b):
    response = client.put(
        "/api/v1/bookings/101",
        headers=user_b,
        json={"slotId": 206}
    )

    assert response.status_code == 403


def test_update_missing_booking(client, user_a):
    response = client.put(
        "/api/v1/bookings/999",
        headers=user_a,
        json={"slotId": 206}
    )

    assert response.status_code == 404


@pytest.mark.parametrize("payload", [
    {},
    {"slotId": "206"},
    {"slotId": 0},
    {"slotId": -3},
    {"slotId": 2.5},
    {"slotId": 206, "ownerId": 2}
])
def test_update_invalid_body(client, user_a, payload):
    response = client.put(
        "/api/v1/bookings/101",
        headers=user_a,
        json=payload
    )

    assert response.status_code == 400


# ---------- Delete booking ----------

def test_cancel_booking(client, user_a):
    response = client.delete(
        "/api/v1/bookings/101",
        headers=user_a
    )

    assert response.status_code == 200


def test_cannot_cancel_another_booking(client, user_a):
    response = client.delete(
        "/api/v1/bookings/103",
        headers=user_a
    )

    assert response.status_code == 403


# ---------- Other errors ----------

def test_view_without_token(client):
    response = client.get("/api/v1/bookings/101")
    assert response.status_code == 401


def test_update_without_token(client):
    response = client.put(
        "/api/v1/bookings/101",
        json={"slotId": 206}
    )

    assert response.status_code == 401


def test_unsupported_method(client, user_a):
    response = client.patch(
        "/api/v1/bookings/101",
        headers=user_a,
        json={"slotId": 206}
    )

    assert response.status_code == 405
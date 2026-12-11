import pytest
from datetime import datetime, timedelta, timezone
from database import get_db
from main import app
from models import TimeSlot

@pytest.fixture
def customer(client):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "usera@example.com",
            "password": "LocalLens-Test-2026!"
        }
    )

    assert response.status_code == 200
    token = response.json()["data"]["accessToken"]

    return {"Authorization": f"Bearer {token}"}


def test_review_without_token(client):
    response = client.post(
        "/api/v1/reviews",
        json={"booking_id": 101, "rating": 5}
    )

    assert response.status_code == 401


def test_review_before_experience_ends(client, customer):
    response = client.post(
        "/api/v1/reviews",
        headers=customer,
        json={
            "booking_id": 101,
            "rating": 5,
            "comment": "Great experience"
        }
    )

    assert response.status_code == 400


@pytest.mark.parametrize("rating", [0, 6, -1])
def test_invalid_rating(client, customer, rating):
    response = client.post(
        "/api/v1/reviews",
        headers=customer,
        json={"booking_id": 101, "rating": rating}
    )

    assert response.status_code == 400


def test_get_experience_reviews(client):
    response = client.get(
        "/api/v1/experiences/1/reviews"
    )

    assert response.status_code == 200


def test_missing_experience_reviews(client):
    response = client.get(
        "/api/v1/experiences/99999/reviews"
    )

    assert response.status_code == 404

@pytest.fixture
def completed_booking(client):
    # Mark the test experience as completed
    session = app.dependency_overrides[get_db]()
    db = next(session)

    try:
        slot = db.get(TimeSlot, 201)
        slot.start_time = datetime.now(timezone.utc) - timedelta(days=2)
        slot.end_time = datetime.now(timezone.utc) - timedelta(days=1)
        db.commit()
    finally:
        session.close()


def test_create_review(client, customer, completed_booking):
    response = client.post(
        "/api/v1/reviews",
        headers=customer,
        json={
            "booking_id": 101,
            "rating": 5,
            "comment": "Great experience"
        }
    )

    assert response.status_code == 201


def test_duplicate_review(client, customer, completed_booking):
    payload = {
        "booking_id": 101,
        "rating": 5,
        "comment": "Great experience"
    }

    first = client.post(
        "/api/v1/reviews",
        headers=customer,
        json=payload
    )

    assert first.status_code == 201

    second = client.post(
        "/api/v1/reviews",
        headers=customer,
        json=payload
    )

    assert second.status_code == 409


def test_cannot_review_another_booking(client, customer):
    response = client.post(
        "/api/v1/reviews",
        headers=customer,
        json={"booking_id": 103, "rating": 5}
    )

    assert response.status_code == 403
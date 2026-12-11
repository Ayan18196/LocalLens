import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient

from database import Base, get_db
from main import app
from models import User, Experience, TimeSlot, Booking
from auth import password_hash
from sqlalchemy.pool import StaticPool
from sqlalchemy import event
from unittest.mock import AsyncMock


@pytest.fixture
def client(monkeypatch):
    # Separate database for testing
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, record):
        connection.execute("PRAGMA foreign_keys=ON")

    TestingSession = sessionmaker(bind=engine)
    Base.metadata.create_all(engine)

    # Do not send real Telegram alerts during tests
    monkeypatch.setattr(
        "monitoring.send_alert",
        AsyncMock(return_value=True)
    )

    db = TestingSession()

    hashed = password_hash.hash("LocalLens-Test-2026!")

    users = [
        User(id=1, name="User A",
             email="usera@example.com",
             password_hash=hashed,
             role="customer",
             approval_status="approved"),

        User(id=2, name="User B",
             email="userb@example.com",
             password_hash=hashed,
             role="customer",
             approval_status="approved"),

        User(id=3, name="Admin",
             email="admin@example.com",
             password_hash=hashed,
             role="admin",
             approval_status="approved"),

        User(id=4, name="Host",
             email="hosttest@example.com",
             password_hash=hashed,
             role="host",
             approval_status="approved")
    ]

    db.add_all(users)
    db.commit()

    experience = Experience(
        id=1,
        host_id=4,
        title="Baku Walking Tour",
        description="Explore Baku",
        category="Tour",
        location="Baku",
        meeting_point="Old City",
        price=25,
        duration_minutes=60,
        language="English",
        approval_status="approved"
    )

    db.add(experience)
    db.commit()

    start = datetime.now(timezone.utc) + timedelta(days=10)

    for slot_id in range(201, 208):
        db.add(TimeSlot(
            id=slot_id,
            experience_id=1,
            start_time=start,
            end_time=start + timedelta(hours=1),
            capacity=10,
            remaining_places=9 if slot_id <= 204 else 10
        ))

    db.commit()

    db.add_all([
        Booking(id=101, customer_id=1, slot_id=201,
                status="confirmed"),
        Booking(id=102, customer_id=1, slot_id=202,
                status="confirmed"),
        Booking(id=103, customer_id=2, slot_id=203,
                status="confirmed"),
        Booking(id=104, customer_id=2, slot_id=204,
                status="confirmed")
    ])

    db.commit()
    db.close()

    def override_get_db():
        session = TestingSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()
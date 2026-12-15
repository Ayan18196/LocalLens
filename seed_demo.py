from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from database import SessionLocal
from models import User, Experience, TimeSlot

experiences = [
    ("Old City Walking Tour", "Walking", 25, 120, "Icherisheher"),
    ("Baku Boulevard Tour", "Walking", 20, 90, "Seaside Boulevard"),
    ("Flame Towers Tour", "Walking", 35, 120, "Yasamal"),
    ("Surakhani Heritage Tour", "Walking", 80, 240, "Surakhani"),
    ("Baku Night Tour", "Walking", 40, 120, "City centre"),
    ("Azerbaijani Cooking Class", "Food", 45, 120, "Yasamal"),
    ("Traditional Breakfast", "Food", 20, 60, "Icherisheher"),
    ("Local Food Tasting", "Food", 35, 90, "City centre"),
    ("Baklava Making Class", "Food", 30, 90, "Narimanov"),
    ("Traditional Tea Experience", "Food", 15, 60, "Surakhani"),
    ("Carpet Weaving Workshop", "Workshop", 50, 120, "Icherisheher"),
    ("Pottery Workshop", "Workshop", 35, 90, "Narimanov"),
    ("Painting Workshop", "Workshop", 30, 90, "Yasamal"),
    ("Photography Workshop", "Workshop", 45, 120, "Seaside Boulevard"),
    ("Jewelry Making Workshop", "Workshop", 55, 120, "Narimanov"),
    ("Azerbaijan History Tour", "Culture", 30, 120, "Icherisheher"),
    ("Traditional Music Experience", "Culture", 25, 90, "City centre"),
    ("Art Gallery Visit", "Culture", 20, 60, "City centre"),
    ("Carpet Museum Visit", "Culture", 25, 90, "Seaside Boulevard"),
    ("Azerbaijani Dance Class", "Culture", 35, 90, "Surakhani"),
]

db = SessionLocal()

try:
    host = db.query(User).filter_by(
        email="host@example.com",
        role="host",
        approval_status="approved"
    ).first()

    if not host:
        raise ValueError("Approved host account not found")

    timezone = ZoneInfo("Asia/Baku")
    today = datetime.now(timezone).date()

    added_experiences = 0
    added_slots = 0

    for title, category, price, duration, location in experiences:

        experience = db.query(Experience).filter_by(
            title=title,
            host_id=host.id
        ).first()

        # Keep the existing demo listing and its bookings
        if not experience and title == "Surakhani Heritage Tour":
            experience = db.query(Experience).filter_by(
                title="Gobustan Adventure",
                host_id=host.id
            ).first()

        if not experience:
            experience = Experience(
                host_id=host.id,
                title=title,
                description=f"Discover Baku through our {title.lower()} experience.",
                category=category,
                location=location,
                meeting_point=location,
                price=price,
                duration_minutes=duration,
                language="English",
                approval_status="approved"
            )

            db.add(experience)
            db.flush()
            added_experiences += 1

        else:
            experience.title = title
            experience.location = location
            experience.category = category
            experience.meeting_point = location

        # Create slots for the next 30 days
        for day in range(1, 31):
            date = today + timedelta(days=day)

            for hour in [10, 15]:
                start = datetime(
                    date.year,
                    date.month,
                    date.day,
                    hour,
                    tzinfo=timezone
                )

                end = start + timedelta(minutes=duration)

                existing_slot = db.query(TimeSlot).filter_by(
                    experience_id=experience.id,
                    start_time=start
                ).first()

                if not existing_slot:
                    slot = TimeSlot(
                        experience_id=experience.id,
                        start_time=start,
                        end_time=end,
                        capacity=10,
                        remaining_places=10
                    )

                    db.add(slot)
                    added_slots += 1

    db.commit()

    print("Demo data updated successfully!")
    print("Experiences added:", added_experiences)
    print("Time slots added:", added_slots)

except Exception as error:
    db.rollback()
    print("Error:", error)
    raise

finally:
    db.close()
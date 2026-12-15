from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from database import SessionLocal
from models import User, Experience, TimeSlot

db = SessionLocal()

experiences = [
    ("Old City Walking Tour", "Tour", 25, 120),
    ("Baku Boulevard Tour", "Tour", 20, 90),
    ("Flame Towers Tour", "Tour", 35, 120),
    ("Gobustan Adventure", "Tour", 80, 240),
    ("Baku Night Tour", "Tour", 40, 120),
    ("Azerbaijani Cooking Class", "Food", 45, 120),
    ("Traditional Breakfast", "Food", 20, 60),
    ("Local Food Tasting", "Food", 35, 90),
    ("Baklava Making Class", "Food", 30, 90),
    ("Traditional Tea Experience", "Food", 15, 60),
    ("Carpet Weaving Workshop", "Workshop", 50, 120),
    ("Pottery Workshop", "Workshop", 35, 90),
    ("Painting Workshop", "Workshop", 30, 90),
    ("Photography Workshop", "Workshop", 45, 120),
    ("Jewelry Making Workshop", "Workshop", 55, 120),
    ("Azerbaijan History Tour", "Culture", 30, 120),
    ("Traditional Music Experience", "Culture", 25, 90),
    ("Art Gallery Visit", "Culture", 20, 60),
    ("Carpet Museum Visit", "Culture", 25, 90),
    ("Azerbaijani Dance Class", "Culture", 35, 90),
]

try:
    host = db.query(User).filter_by(
        email="host@example.com",
        role="host"
    ).first()

    if not host:
        raise ValueError("Host account not found")

    today = datetime.now(ZoneInfo("Asia/Baku")).date()
    added_experiences = 0
    added_slots = 0

    for title, category, price, duration in experiences:

        experience = db.query(Experience).filter_by(
            title=title,
            host_id=host.id
        ).first()

        # Create experience if it does not exist
        if not experience:
            experience = Experience(
                host_id=host.id,
                title=title,
                description=f"Discover Baku through our {title.lower()} experience.",
                category=category,
                location="Baku",
                meeting_point="Baku City Center",
                price=price,
                duration_minutes=duration,
                language="English",
                approval_status="approved"
            )

            db.add(experience)
            db.flush()
            added_experiences += 1

        # Create available slots for the next 30 days
        for day in range(1, 31):
            date = today + timedelta(days=day)

            for hour in [10, 15]:
                start = datetime(
                    date.year,
                    date.month,
                    date.day,
                    hour,
                    tzinfo=ZoneInfo("Asia/Baku")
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

    print("Demo data added successfully!")
    print("Experiences added:", added_experiences)
    print("Time slots added:", added_slots)

except Exception as error:
    db.rollback()
    print("Error:", error)

finally:
    db.close()

    db = SessionLocal()

locations = {
    "Icherisheher": [
        "Old City Walking Tour",
        "Carpet Weaving Workshop",
        "Traditional Breakfast",
        "Azerbaijan History Tour"
    ],
    "City centre": [
        "Baku Night Tour",
        "Local Food Tasting",
        "Traditional Music Experience",
        "Art Gallery Visit"
    ],
    "Seaside Boulevard": [
        "Baku Boulevard Tour",
        "Photography Workshop",
        "Carpet Museum Visit"
    ],
    "Yasamal": [
        "Flame Towers Tour",
        "Painting Workshop",
        "Azerbaijani Cooking Class"
    ],
    "Narimanov": [
        "Pottery Workshop",
        "Jewelry Making Workshop",
        "Baklava Making Class"
    ],
    "Surakhani": [
        "Gobustan Adventure",
        "Traditional Tea Experience",
        "Azerbaijani Dance Class"
    ]
}

try:
    for location, titles in locations.items():
        for title in titles:
            db.query(Experience).filter_by(
                title=title,
                host_id=host.id
            ).update({"location": location})

    db.commit()
    print("Locations updated successfully!")

except Exception as error:
    db.rollback()
    print(error)

finally:
    db.close()
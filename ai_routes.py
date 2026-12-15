from datetime import datetime, time, timedelta, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo
from anyio.from_thread import run
from fastapi import APIRouter, Depends, HTTPException, Path
from fastapi.encoders import jsonable_encoder
from sqlalchemy.orm import Session
from ai_schemas import MAX_CATALOG_SLOTS, ItinerarySlots, Recommendations, TripPreferences
from auth import get_authenticated_user
from database import get_db
from experiences import public_experiences
from gemini import GeminiRequestFailed, generate_json
from models import Experience, Itinerary, TimeSlot, User
router = APIRouter(prefix="/api/v1", tags=["AI planning"])
BAKU = ZoneInfo("Asia/Baku")
def baku_time(value):
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(BAKU)
def daily_time_limit(preferences):
    return timedelta(seconds=float(preferences.availableHoursPerDay * 3600))
def available_slots(db, preferences, slot_ids=None):
    now = datetime.now(timezone.utc)
    start = max(now, datetime.combine(preferences.startDate, time.min, BAKU))
    end = datetime.combine(preferences.endDate, time.max, BAKU)
    time_limit = daily_time_limit(preferences)
    query = public_experiences(db).join(
        TimeSlot, TimeSlot.experience_id == Experience.id,
    ).add_entity(TimeSlot).filter(
        Experience.location.icontains(preferences.location, autoescape=True),
        Experience.price <= preferences.budget,
        TimeSlot.start_time >= start.astimezone(timezone.utc),
        TimeSlot.start_time > now,
        TimeSlot.end_time <= end.astimezone(timezone.utc),
        TimeSlot.remaining_places > 0,
    )
    if slot_ids is not None:
        query = query.filter(TimeSlot.id.in_(slot_ids))
    options = {}
    for experience, slot in query.order_by(TimeSlot.start_time, TimeSlot.id).yield_per(MAX_CATALOG_SLOTS):
        start_at = baku_time(slot.start_time)
        end_at = baku_time(slot.end_time)
        if end_at - start_at > time_limit:
            continue
        options[slot.id] = {
            "slotId": slot.id,
            "experienceId": experience.id,
            "title": experience.title,
            "description": experience.description[:300],
            "category": experience.category,
            "location": experience.location,
            "startAt": start_at,
            "endAt": end_at,
            "price": experience.price,
        }
        if len(options) == MAX_CATALOG_SLOTS:
            break
    return options
def ask_gemini(db, preferences, instructions, response_model):
    options = available_slots(db, preferences)
    if not options:
        return None, options, False
    catalog = jsonable_encoder({
        "preferences": preferences,
        "currency": "AZN",
        "slots": list(options.values()),
    })
    # Release the database connection while waiting for Gemini.
    db.rollback()
    try:
        result = run(generate_json, instructions, catalog, response_model)
    except GeminiRequestFailed:
        return None, available_slots(db, preferences, list(options)), True
    return result, available_slots(db, preferences, list(options)), False
def rank_fallback_slots(options, preferences):
    interests = {interest.casefold() for interest in preferences.interests}
    ranked = []
    for slot in options.values():
        description = f"{slot['title']} {slot['category']} {slot['description']}".casefold()
        matches = sum(interest in description for interest in interests)
        ranked.append((matches, slot))
    return sorted(ranked, key=lambda item: (-item[0], item[1]["price"], item[1]["startAt"]))
def time_by_day(start, end):
    durations = {}
    while start.date() < end.date():
        midnight = datetime.combine(start.date() + timedelta(days=1), time.min, BAKU)
        durations[start.date()] = midnight - start
        start = midnight
    if start < end:
        durations[start.date()] = end - start
    return durations
def make_plan(slot_ids, options, preferences, *, distinct_experiences=False):
    slots = [options[slot_id] for slot_id in dict.fromkeys(slot_ids) if slot_id in options]
    slots.sort(key=lambda slot: slot["startAt"])
    days = {}
    time_used = {}
    selected_experiences = set()
    total = Decimal("0")
    time_limit = daily_time_limit(preferences)
    previous_end = None
    for slot in slots:
        start = slot["startAt"]
        end = slot["endAt"]
        price = slot["price"]
        experience_id = slot["experienceId"]
        if distinct_experiences and experience_id in selected_experiences:
            continue
        if previous_end is not None and start < previous_end:
            continue
        if total + price > preferences.budget:
            continue
        durations = time_by_day(start, end)
        if any(time_used.get(day, timedelta()) + duration > time_limit for day, duration in durations.items()):
            continue
        for day, duration in durations.items():
            time_used[day] = time_used.get(day, timedelta()) + duration
        activities = days.setdefault(start.date().isoformat(), [])
        activities.append({
            "experienceId": experience_id,
            "slotId": slot["slotId"],
            "startAt": start.isoformat(),
            "endAt": end.isoformat(),
            "estimatedCost": float(price),
        })
        selected_experiences.add(experience_id)
        total += price
        previous_end = end
    return {
        "days": [{"date": day, "activities": activities} for day, activities in days.items()],
        "estimatedCost": float(total),
    }
@router.post("/recommendations", dependencies=[Depends(get_authenticated_user)])
def recommend_experiences(preferences: TripPreferences, db: Session = Depends(get_db)):
    result, options, fallback = ask_gemini(
        db, preferences,
        "Recommend experiences from the provided slots based on the trip preferences. "
        "Use only listed experience IDs and give one short reason per experience.",
        Recommendations,
    )
    data = []
    if fallback:
        seen = set()
        for matches, slot in rank_fallback_slots(options, preferences):
            experience_id = slot["experienceId"]
            if experience_id in seen:
                continue
            seen.add(experience_id)
            reason = "Matches your interests and fits your budget." if matches else "Available in your area and within budget."
            data.append({"experienceId": experience_id, "reason": reason})
        return {"success": True, "data": data, "meta": {"source": "fallback"}}
    if result is not None:
        available_ids = {slot["experienceId"] for slot in options.values()}
        for recommendation in result.recommendations:
            if recommendation.experienceId in available_ids:
                data.append(recommendation.model_dump())
                available_ids.remove(recommendation.experienceId)
    return {"success": True, "data": data}
@router.post("/itineraries", status_code=201)
def create_itinerary(
    preferences: TripPreferences,
    user: User = Depends(get_authenticated_user),
    db: Session = Depends(get_db),
):
    owner_id = user.id
    result, options, fallback = ask_gemini(
        db, preferences,
        "Choose slot IDs for a daily itinerary that fits the interests, total trip budget, "
        "and available hours per day. Use listed slots and avoid overlapping activities.",
        ItinerarySlots,
    )
    if fallback:
        ranked = rank_fallback_slots(options, preferences)
        matched_ids = [slot["slotId"] for matches, slot in ranked if matches]
        slot_ids = matched_ids or list(options)
    else:
        slot_ids = result.slotIds if result is not None else []
    plan = make_plan(slot_ids, options, preferences, distinct_experiences=fallback)
    if fallback:
        plan["source"] = "fallback"
    itinerary = Itinerary(owner_id=owner_id, preferences=preferences.model_dump(mode="json"), plan=plan)
    db.add(itinerary)
    db.flush()
    itinerary_id = itinerary.id
    db.commit()
    return {"success": True, "data": {"id": itinerary_id, **plan}}
@router.get("/itineraries/{id}")
def get_itinerary(
    id: int = Path(gt=0),
    user: User = Depends(get_authenticated_user),
    db: Session = Depends(get_db),
):
    itinerary = db.query(Itinerary).filter(Itinerary.id == id, Itinerary.owner_id == user.id).first()
    if itinerary is None:
        raise HTTPException(status_code=404, detail="Itinerary not found.")
    return {"success": True, "data": {"id": itinerary.id, **itinerary.plan}}

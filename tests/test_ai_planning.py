from contextlib import contextmanager
from datetime import date, datetime, time, timedelta, timezone
import json
from secrets import token_hex
from unittest.mock import AsyncMock
import httpx
import pytest
from ai_routes import BAKU
from database import get_db
import gemini
from main import app
from models import TimeSlot
RECOMMENDATIONS = "/api/v1/recommendations"
ITINERARIES = "/api/v1/itineraries"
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
@pytest.fixture
def headers(client):
    return login(client, "usera@example.com")
@pytest.fixture
def trip(client):
    first_day = datetime.now(BAKU).date() + timedelta(days=1)
    second_day = first_day + timedelta(days=1)
    last_day = first_day + timedelta(days=2)
    times = [
        (201, first_day, time(9)), (202, first_day, time(10)),
        (203, first_day, time(11)), (204, second_day, time(9)),
        (205, second_day, time(9, 30)), (206, last_day, time(9)),
        (207, last_day, time(10)),
    ]
    with contextmanager(app.dependency_overrides[get_db])() as db:
        for slot_id, day, hour in times:
            slot = db.get(TimeSlot, slot_id)
            slot.start_time = datetime.combine(day, hour, BAKU).astimezone(timezone.utc)
            slot.end_time = slot.start_time + timedelta(hours=1)
        db.get(TimeSlot, 207).remaining_places = 0
        db.commit()
    return {
        "interests": ["walking"], "location": "Baku", "budget": 75,
        "startDate": first_day.isoformat(), "endDate": last_day.isoformat(),
        "availableHoursPerDay": 2,
    }
@pytest.fixture
def provider(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", token_hex(32))
    monkeypatch.setenv("GEMINI_MODEL", "gemini-4-hydrogen")
    monkeypatch.setattr(gemini, "check_alert", AsyncMock())
    client_class = httpx.AsyncClient
    state = {"status": 200, "result": {}, "requests": []}
    def respond(request):
        state["requests"].append(json.loads(request.content))
        if state["status"] != 200:
            return httpx.Response(state["status"], json={"error": "provider details"})
        if "before_response" in state:
            state["before_response"]()
        return httpx.Response(200, json={
            "status": "completed",
            "steps": [{
                "type": "model_output",
                "content": [{"type": "text", "text": json.dumps(state["result"])}],
            }],
        })
    def local_client(**kwargs):
        return client_class(transport=httpx.MockTransport(respond), **kwargs)
    monkeypatch.setattr(httpx, "AsyncClient", local_client)
    return state
def test_recommendations_use_catalog_ids_and_hide_user_data(client, headers, trip, provider):
    match = {"experienceId": 1, "reason": "Matches your walking interest."}
    provider["result"] = {"recommendations": [match, {"experienceId": 999, "reason": "Unknown."}, match]}
    response = client.post(RECOMMENDATIONS, headers=headers, json=trip)
    assert response.status_code == 200
    assert response.json()["data"] == [match]
    sent = provider["requests"][0]
    catalog = json.loads(sent["input"])
    assert sent["store"] is False
    assert "usera@example.com" not in sent["input"]
    assert {slot["slotId"] for slot in catalog["slots"]} == {201, 202, 203, 204, 205, 206}
def test_itinerary_respects_total_budget_and_daily_hours(client, headers, trip, provider):
    provider["result"] = {"slotIds": [206, 204, 203, 202, 201, 201, 207, 999]}
    response = client.post(ITINERARIES, headers=headers, json=trip)
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["estimatedCost"] == 75
    second_day = date.fromisoformat(trip["startDate"]) + timedelta(days=1)
    assert [day["date"] for day in data["days"]] == [
        trip["startDate"], second_day.isoformat(),
    ]
    assert [[activity["slotId"] for activity in day["activities"]] for day in data["days"]] == [[201, 202], [204]]
    path = f"{ITINERARIES}/{data['id']}"
    assert client.get(path, headers=headers).json()["data"] == data
    other_user = login(client, "userb@example.com")
    assert client.get(path, headers=other_user).status_code == 404
def test_itinerary_skips_overlaps_and_slots_that_fill_up(client, headers, trip, provider):
    provider["result"] = {"slotIds": [204, 205, 206]}
    def fill_slot():
        with contextmanager(app.dependency_overrides[get_db])() as db:
            db.get(TimeSlot, 206).remaining_places = 0
            db.commit()
    provider["before_response"] = fill_slot
    response = client.post(ITINERARIES, headers=headers, json=trip)
    assert response.status_code == 201
    assert [activity["slotId"] for activity in response.json()["data"]["days"][0]["activities"]] == [204]
def test_no_available_slots_skips_gemini(client, headers, trip, provider):
    trip["location"] = trip["location"][::-1]
    response = client.post(RECOMMENDATIONS, headers=headers, json=trip)
    assert response.status_code == 200
    assert response.json()["data"] == []
    plan = client.post(ITINERARIES, headers=headers, json=trip)
    assert plan.status_code == 201
    assert plan.json()["data"]["days"] == []
    assert provider["requests"] == []
def test_planning_needs_login_and_valid_dates(client, headers, trip, provider):
    assert client.post(RECOMMENDATIONS, json=trip).status_code == 401
    assert client.post(ITINERARIES, json=trip).status_code == 401
    assert client.get(f"{ITINERARIES}/1").status_code == 401
    trip["startDate"], trip["endDate"] = trip["endDate"], trip["startDate"]
    assert client.post(ITINERARIES, headers=headers, json=trip).status_code == 400
    assert provider["requests"] == []
@pytest.mark.parametrize("status", [200, 429])
def test_gemini_failures_return_a_safe_error(client, headers, trip, provider, status):
    provider["status"] = status
    provider["result"] = {"slotIds": ["invalid"]}
    response = client.post(ITINERARIES, headers=headers, json=trip)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AI_UNAVAILABLE"
    assert "provider details" not in response.text
    gemini.check_alert.assert_awaited_once()

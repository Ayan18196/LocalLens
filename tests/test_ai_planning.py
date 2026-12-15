from contextlib import contextmanager
from datetime import date, datetime, time, timedelta, timezone
import json
import logging
from secrets import token_hex
from unittest.mock import AsyncMock
import httpx
import pytest
from ai_routes import BAKU
from database import get_db
import gemini
import monitoring
import telegram_alerts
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
    monkeypatch.setattr(gemini, "sleep", AsyncMock())
    client_class = httpx.AsyncClient
    state = {"status": 200, "result": {}, "requests": [], "notifications": []}
    def respond(request):
        if request.url.host == "api.telegram.org":
            state["notifications"].append(json.loads(request.content))
            return httpx.Response(200)
        state["requests"].append(json.loads(request.content))
        if state.get("timed_out"):
            raise httpx.ReadTimeout("provider details", request=request)
        statuses = state.get("statuses", [])
        status = statuses.pop(0) if statuses else state["status"]
        if status != 200:
            return httpx.Response(status, json={"error": "provider details"})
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
@pytest.mark.parametrize("status, attempts", [(200, 1), (400, 1), (429, 3), (503, 3)])
def test_gemini_failures_return_a_safe_itinerary(client, headers, trip, provider, status, attempts):
    provider["status"] = status
    provider["result"] = {"slotIds": ["invalid"]}
    response = client.post(ITINERARIES, headers=headers, json={**trip, "budget": 25})
    assert response.status_code == 201
    plan = response.json()["data"]
    assert plan["source"] == "fallback"
    assert plan["estimatedCost"] == 25
    activities = [activity for day in plan["days"] for activity in day["activities"]]
    assert [activity["slotId"] for activity in activities] == [201]
    path = f"{ITINERARIES}/{plan['id']}"
    assert client.get(path, headers=headers).json()["data"] == plan
    assert client.get(path, headers=login(client, "userb@example.com")).status_code == 404
    assert len(provider["requests"]) == attempts
    assert "provider details" not in response.text
    gemini.check_alert.assert_awaited_once_with("Gemini request errors", 1, 0, until_recovery=True)
def test_gemini_recovers_on_the_second_retry(client, headers, trip, provider):
    provider["statuses"] = [503, 429, 200]
    provider["result"] = {"recommendations": [{"experienceId": 1, "reason": "Matches your interest."}]}
    response = client.post(RECOMMENDATIONS, headers=headers, json=trip)
    assert response.status_code == 200
    assert response.json() == {"success": True, "data": provider["result"]["recommendations"]}
    assert len(provider["requests"]) == 3
    assert gemini.sleep.await_count == 2
    assert gemini.sleep.await_args_list[0].args[0] < gemini.sleep.await_args_list[1].args[0]
    gemini.check_alert.assert_awaited_once_with("Gemini request errors", 0, 0, until_recovery=True)
def test_fallback_recommendations_use_available_catalog(client, headers, trip, provider):
    provider["status"] = 503
    response = client.post(RECOMMENDATIONS, headers=headers, json=trip)
    assert response.status_code == 200
    assert response.json()["meta"] == {"source": "fallback"}
    assert response.json()["data"] == [{"experienceId": 1, "reason": "Matches your interests and fits your budget."}]
    assert len(provider["requests"]) == 3
    assert "provider details" not in response.text
@pytest.mark.parametrize("setting", ["GEMINI_API_KEY", "GEMINI_MODEL"])
def test_planning_requires_gemini_settings(client, headers, trip, provider, monkeypatch, setting):
    monkeypatch.delenv(setting)
    response = client.post(ITINERARIES, headers=headers, json=trip)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "AI_UNAVAILABLE"
    assert provider["requests"] == []
def test_gemini_timeout_alerts_again_only_after_recovery(client, headers, trip, provider, monkeypatch, caplog):
    bot_token = token_hex(16)
    monkeypatch.setenv("TELEGRAM_BOT_TOKEN", bot_token)
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "1")
    monkeypatch.setattr(monitoring, "last_alerts", {})
    monkeypatch.setattr(monitoring, "send_alert", telegram_alerts.send_alert)
    monkeypatch.setattr(gemini, "check_alert", monitoring.check_alert)
    caplog.set_level(logging.INFO)
    provider["timed_out"] = True
    first = client.post(ITINERARIES, headers=headers, json=trip)
    assert first.status_code == 201
    assert first.json()["data"]["source"] == "fallback"
    assert len(provider["requests"]) == 3
    assert "provider details" not in first.text
    assert len(provider["notifications"]) == 1
    assert "Gemini request errors" in provider["notifications"][0]["text"]
    monitoring.last_alerts["Gemini request errors"] -= 61
    repeat = client.post(ITINERARIES, headers=headers, json=trip)
    assert repeat.json()["data"]["source"] == "fallback"
    assert len(provider["notifications"]) == 1
    provider["timed_out"] = False
    provider["result"] = {"slotIds": [201]}
    recovered = client.post(ITINERARIES, headers=headers, json=trip)
    assert recovered.status_code == 201
    assert "source" not in recovered.json()["data"]
    provider["timed_out"] = True
    failed_again = client.post(ITINERARIES, headers=headers, json=trip)
    assert failed_again.json()["data"]["source"] == "fallback"
    assert len(provider["notifications"]) == 2
    assert "Gemini request errors" in caplog.text
    assert "provider details" not in caplog.text
    assert bot_token not in caplog.text

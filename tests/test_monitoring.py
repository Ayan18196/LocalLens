import pytest
import monitoring
from unittest.mock import AsyncMock


@pytest.fixture(autouse=True)
def reset_monitoring(monkeypatch):
    for key in monitoring.metrics:
        monkeypatch.setitem(monitoring.metrics, key, 0)

    monkeypatch.setattr(monitoring, "last_alerts", {})

    mock_alert = AsyncMock(return_value=True)
    monkeypatch.setattr(monitoring, "send_alert", mock_alert)

    return mock_alert


@pytest.mark.asyncio
async def test_below_threshold(reset_monitoring):
    await monitoring.check_alert("API", 1000, 2000)

    reset_monitoring.assert_not_called()


@pytest.mark.asyncio
async def test_threshold_exceeded(reset_monitoring):
    await monitoring.check_alert("API", 2500, 2000)

    reset_monitoring.assert_awaited_once_with(
        "API", 2500, 2000
    )


@pytest.mark.asyncio
async def test_alert_cooldown(reset_monitoring):
    await monitoring.check_alert("API", 2500, 2000)
    await monitoring.check_alert("API", 3000, 2000)

    assert reset_monitoring.await_count == 1


@pytest.mark.asyncio
async def test_ai_metric():
    await monitoring.record_ai_response(3000)

    assert monitoring.metrics["ai_requests"] == 1
    assert monitoring.metrics["ai_response_time_ms"] == 3000


@pytest.mark.asyncio
async def test_ai_alert(reset_monitoring):
    await monitoring.record_ai_response(6000)

    reset_monitoring.assert_awaited_once_with(
        "AI response time (ms)", 6000, 5000
    )
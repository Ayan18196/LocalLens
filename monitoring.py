import time
import logging

from fastapi import APIRouter, Request, Depends, HTTPException
from auth import get_authenticated_user
from models import User
from telegram_alerts import send_alert

router = APIRouter(
    prefix="/api/v1/monitoring",
    tags=["Monitoring"]
)

logging.basicConfig(level=logging.INFO)

API_THRESHOLD = 2000
BOOKING_THRESHOLD = 20
AI_THRESHOLD = 5000

metrics = {
    "total_requests": 0,
    "server_errors": 0,
    "api_response_time_ms": 0,
    "booking_attempts": 0,
    "booking_failures": 0,
    "booking_failure_rate": 0,
    "ai_response_time_ms": 0,
    "ai_requests": 0
}

last_alerts = {}


# Prevents repeated alerts for 60 seconds, or until the metric recovers.
async def check_alert(metric, value, threshold, *, until_recovery=False):
    if value <= threshold:
        if until_recovery:
            last_alerts.pop(metric, None)
        return

    now = time.monotonic()

    if metric in last_alerts:
        if until_recovery or now - last_alerts[metric] < 60:
            return
    if until_recovery:
        last_alerts[metric] = now

    logging.warning(
        "%s: %s exceeded %s",
        metric, value, threshold
    )

    sent = await send_alert(metric, value, threshold)

    if sent and not until_recovery:
        last_alerts[metric] = now


# Records API and booking metrics
async def monitor_requests(request: Request, call_next):
    start = time.perf_counter()

    response = await call_next(request)

    duration = round(
        (time.perf_counter() - start) * 1000, 2
    )

    path = request.url.path

    if path.startswith("/api/v1/monitoring"):
        return response

    metrics["total_requests"] += 1
    metrics["api_response_time_ms"] = duration

    if response.status_code >= 500:
        metrics["server_errors"] += 1

    await check_alert(
        "API response time (ms)",
        duration,
        API_THRESHOLD
    )

    if path == "/api/v1/bookings" and request.method == "POST":
        metrics["booking_attempts"] += 1

        if response.status_code >= 400:
            metrics["booking_failures"] += 1

        rate = round(
            metrics["booking_failures"]
            / metrics["booking_attempts"] * 100,
            2
        )

        metrics["booking_failure_rate"] = rate

        if metrics["booking_attempts"] >= 5:
            await check_alert(
                "Booking failure rate (%)",
                rate,
                BOOKING_THRESHOLD
            )

    return response


# Records AI response time
async def record_ai_response(duration, *, failed=False):
    metrics["ai_requests"] += 1
    metrics["ai_response_time_ms"] = duration
    if not failed:
        await check_alert("AI response time (ms)", duration, AI_THRESHOLD)

# Only admins can view monitoring metrics
@router.get("/metrics")
def get_metrics(user: User = Depends(get_authenticated_user)):
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only admins can view monitoring metrics"
        )

    return {
        "success": True,
        "data": metrics
    }
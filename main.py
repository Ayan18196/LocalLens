from pathlib import Path
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import HTMLResponse, JSONResponse
from starlette.exceptions import HTTPException

from admin import router as admin_router
from ai_routes import router as ai_router
from booking_create import router as booking_create_router
from booking_delete import router as booking_delete_router
from booking_read_update import router as booking_read_update_router
from experiences import router as experience_router
from slots import router as slot_router
from host_dashboard import router as host_router
from reviews import router as review_router
from auth import router as auth_router
from users import router as users_router
from monitoring import router as monitoring_router
from monitoring import monitor_requests
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="LocalLens API")

# Allow frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(experience_router)
app.include_router(slot_router)
app.include_router(booking_create_router)
app.include_router(booking_delete_router)
app.include_router(booking_read_update_router)
app.include_router(host_router)
app.include_router(review_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(ai_router)
app.include_router(users_router)
app.include_router(monitoring_router)

app.middleware("http")(monitor_requests)

@app.exception_handler(HTTPException)
async def handle_http_error(_request, error: HTTPException):
    detail = error.detail

    if not isinstance(detail, dict):
        detail = {
            "code": f"HTTP_{error.status_code}",
            "message": str(detail),
        }

    return JSONResponse(
        status_code=error.status_code,
        content={"success": False, "error": detail},
        headers=error.headers,
    )


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request, error: RequestValidationError):
    details = []

    for item in error.errors():
        field_parts = item["loc"][1:]
        field_name = ".".join(str(part) for part in field_parts)

        details.append({
            "field": field_name or "body",
            "message": item["msg"],
        })

    response = {
        "success": False,
        "error": {
            "code": "VALIDATION_ERROR",
            "message": "Check the submitted fields.",
            "details": details,
        },
    }

    return JSONResponse(
        status_code=400,
        content=response
    )


@app.get("/api/v1/greeting", response_class=HTMLResponse)
def greeting():
    page = Path(__file__).with_name("greeting.html")
    return page.read_text(encoding="utf-8")
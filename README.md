# LocalLens

LocalLens is a web application that helps travelers discover and book local experiences in Baku. Users can explore activities, reserve available time slots, and receive personalized AI-powered travel recommendations and itineraries.

## Main Features

- User registration and JWT authentication
- Customer, host, and admin roles
- Experience browsing and filtering
- Time slot and booking management
- Booking cancellation and rescheduling
- Host dashboard
- Customer reviews
- Admin approval management
- AI-powered recommendations and itinerary planning
- System, business, and AI monitoring
- Telegram alerts

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database migrations | Alembic |
| Authentication | JWT, Argon2 |
| AI | Google Gemini API |
| Monitoring | Custom monitoring system |
| Notifications | Telegram Bot API |
| Testing | Pytest |

## Getting Started

### Backend Setup

Clone the repository:

```bash
git clone https://github.com/Ayan18196/LocalLens.git
cd LocalLens
```

Create a virtual environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Create a PostgreSQL database and configure a local `.env` file using `.env.example` as a template.

Configure the database connection, JWT secret, Gemini API credentials, and Telegram credentials.

Apply database migrations:

```bash
python -m alembic upgrade head
```

Start the backend:

```bash
python -m uvicorn main:app --reload
```

API documentation: http://127.0.0.1:8000/docs

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a frontend `.env` file:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
VITE_USE_FIXTURES=false
```

Start the frontend:

```bash
npm run dev
```

Open http://localhost:5173.

### Demo Data

Create an approved host account before running the demo data script. The script currently expects the host account `host@example.com`.

```bash
python seed_demo.py
```

The script provides sample experiences and available time slots for demonstration purposes.

## System Architecture

The React frontend communicates with the FastAPI backend through REST API endpoints. The backend validates requests, checks user permissions, and manages persistent data through PostgreSQL.

The Gemini API is accessed exclusively from the backend. Monitoring collects system, business, and AI metrics and sends Telegram notifications when configured thresholds are exceeded.

## AI Trip Planning

Users provide their interests, preferred location, budget, travel dates, and available hours.

The system uses available experiences and time slots from the database to generate personalized recommendations and itineraries.

LocalLens validates AI results before showing them. When Gemini fails, the planner can show recommendations or a basic itinerary made from available LocalLens slots. The planner labels these results. See [AI evaluation](AI_EVALUATION.md) for live measurements and simulated failure tests.

## Monitoring and Alerting

| Metric | Threshold | Reason |
|---|---|---|
| API response time | 2000 ms | Detect slow API responses. |
| Booking failure rate | 20% | Detect problems affecting reservations. |
| AI response time | 5000 ms | Detect slow AI requests. |
| Gemini request errors | Greater than 0 | Detect external AI service failures. |

Monitoring metrics are accessible only to administrators.

Telegram notifications include the metric, current value, and threshold.

See `ALERT_RESPONSE.md` for incident response procedures.

## Automated Testing

Run all automated tests:

```bash
python -m pytest -q
```

The latest verified test run completed with 92 passed tests.

Tests cover authentication, permissions, booking operations, validation, experience management, AI planning, and monitoring.

## Security

- Passwords are hashed.
- Authentication uses JWT access tokens.
- Permissions are checked on the backend.
- Database constraints protect data integrity.
- API keys and secrets are stored outside frontend code.

## Documentation

- `API.md` – API reference
- `USE_CASES.md` – User scenarios
- `ALERT_RESPONSE.md` – Alert response procedures
- `AI_DISCLOSURE.md` – AI tool usage disclosure

## Team Contributions

| Team Member | Responsibilities |
|---|---|
| Ayan Isgandarova | Database, experiences, time slots, bookings, reviews, host dashboard, monitoring, Telegram alerting, testing and demo data |
| Fatima Baghirli | Frontend development, user interface and frontend integration |
| Nabati Hidayatov | Authentication, user management, admin functionality and AI integration |

ADA University

CSCI 3509 – Introduction to Software Engineering

Team 10 – Fall 2026
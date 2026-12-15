# LocalLens frontend

React (Vite) and plain CSS interface for LocalLens. Owner: Fatima Baghirli.

Live demo (demo data mode): https://teal-malasada-527922.netlify.app

## Run it

Install Node.js 20 or newer, then from the repository root:

```powershell
cd frontend
copy .env.example .env      # macOS/Linux: cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

## Settings (`frontend/.env`)

| Variable | Meaning |
| --- | --- |
| `VITE_API_BASE_URL` | Backend base URL with the version prefix, for example `http://127.0.0.1:8000/api/v1`. |
| `VITE_USE_FIXTURES` | `true`: use the built-in demo data (no backend needed). `false`: call the real FastAPI backend. |

`.env` is not committed. Only `VITE_` variables reach the browser, so never put secrets there.

### Demo data mode

`VITE_USE_FIXTURES=true` answers every request from `src/api/mock/`, which follows the same paths,
fields, status codes and rules as the backend (capacity, ownership, approvals, review rules). The data
is saved in the browser's localStorage. Demo accounts:

| Role | Email | Password |
| --- | --- | --- |
| Customer | `fatima@locallens.az` | `fatima123` |
| Host (approved) | `ayan@locallens.az` | `ayan123` |
| Host (pending) | `elvin@locallens.az` | `baku-demo-password` |
| Admin | `nabati@locallens.az` | `nabati123` |

To reset the demo data, clear the site's local storage in the browser DevTools.

### Real backend mode

Set `VITE_USE_FIXTURES=false`, run the backend (see the main README) and restart `npm run dev`. The
backend allows requests from `http://localhost:5173` and `http://127.0.0.1:5173` (CORS in `main.py`).

## Tests

```powershell
npm test
```

The tests cover the formatters, the API client and error handling, form validation, the request
bodies sent to the backend, and the demo backend's rules (filters, capacity, cancellation, other
users' bookings, reviews, approvals, host access, time slot checks, AI planning rules).

## Build and deploy (Netlify)

`npm run build` writes the site to `frontend/dist`. On Netlify:

- Base directory: `frontend` (settings are in `frontend/netlify.toml`)
- Environment variables: `VITE_API_BASE_URL` = the backend URL + `/api/v1`, and `VITE_USE_FIXTURES` = `false`
- Add the Netlify site URL to `allow_origins` in `main.py` so the browser may call the backend.

## Folder structure

```
src/
  api/          client.js (only place that calls fetch), one file per resource, normalize.js
  api/mock/     demo-data backend used when VITE_USE_FIXTURES=true
  components/   reusable UI (cards, forms, dialogs, slot picker…)
  context/      AuthContext (signed-in user and token)
  hooks/        useApi (loading / error / data)
  pages/        one file per page
  styles/       global.css (all styles, responsive)
  utils/        formatting (AZN prices, Baku time)
  test/         Vitest tests
```

## Notes on the backend data

- Responses use the database's snake_case names (`start_time`, `meeting_point`) and some camelCase
  names (`slotId`, `approvalStatus`). `src/api/normalize.js` accepts both.
- Listings, time slots and reviews are sent with the snake_case fields the backend schemas require
  (`meeting_point`, `duration_minutes`, `start_time`, `booking_id`).
- The bookings API does not return the experience or time of a booking, so the browser remembers
  them when the customer books. On another browser, "My bookings" shows the time slot number instead.
- The AI planner (`/planner`) uses `POST /recommendations`, `POST /itineraries` and
  `GET /itineraries/{id}`. The AI answers with IDs, so the page loads each experience's details.
  In demo mode a simple interest match stands in for Gemini.

## User guide

**Guests and customers**
1. Browse **Experiences** and filter by category, date, max price and language.
2. Open an experience to see details, the meeting point, the times with free places and reviews.
3. Pick a time and press **Book**. You are asked to log in if needed. One booking is one place;
   payment is made to the host on the day.
4. **My bookings** lists your bookings. Change the time or cancel upcoming ones, and leave a
   review (1–5 stars) after an experience ends.
5. **Profile** shows your account and lets you change your name.
6. **AI planner** (signed in): choose interests, an area, a total budget, dates and free hours
   per day. **Build my itinerary** saves a day-by-day plan you can bookmark and book from;
   **Just suggest experiences** lists matching experiences with a reason for each.

**Hosts**
1. Sign up as a host. An admin approves your account first.
2. In **Host dashboard → My listings**, add a listing (it waits for admin approval), edit it (it goes
   back to admin review) or delete it, and open **Manage times** to add dates, times and capacity.
3. **Upcoming bookings** shows the guests booked on your experiences.

**Admins**
1. **Approvals → Hosts waiting** and **Listings waiting**: approve or reject. Only approved
   listings of approved hosts are visible to guests.
2. **All bookings** shows every booking.
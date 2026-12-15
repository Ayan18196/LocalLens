# LocalLens – Use Cases

## UC1 – Discover Local Experiences

**Actor:** Customer

**Goal:** Find suitable local experiences.

**Main flow:**
1. The customer opens the Experiences page.
2. The customer selects category, date, budget, and language filters.
3. The system retrieves matching approved experiences.
4. The customer selects an experience and views its details.

**Alternative flow:** If no experiences match, the system displays an empty-result message.

**Result:** The customer finds relevant activities.

## UC2 – Book an Experience

**Actor:** Customer

**Goal:** Reserve an available experience.

**Main flow:**
1. The customer signs in.
2. The customer selects an experience.
3. The customer chooses an available time slot.
4. The backend validates availability and permissions.
5. The booking is stored and remaining capacity is reduced.

**Alternative flow:** If the selected slot is unavailable, the booking is rejected.

**Result:** A confirmed booking appears under My Bookings.

## UC3 – Cancel a Booking

**Actor:** Customer

**Goal:** Cancel an existing reservation.

**Main flow:**
1. The customer opens My Bookings.
2. The customer selects a confirmed booking.
3. The customer requests cancellation.
4. The backend validates ownership and cancellation rules.
5. The booking status changes and available capacity is restored.

**Alternative flow:** Unauthorized or invalid cancellation requests are rejected.

**Result:** The booking is cancelled.

## UC4 – Generate an AI Travel Plan

**Actor:** Customer

**Goal:** Receive personalized travel recommendations or an itinerary.

**Main flow:**
1. The customer opens AI Planner.
2. The customer enters interests, location, budget, dates, and available hours.
3. The backend retrieves eligible experiences and available slots.
4. Gemini generates recommendations or an itinerary.
5. The backend validates the AI output.
6. The result is displayed to the customer.

**Alternative flow:** If no suitable activities exist or the AI service fails, the system displays an appropriate message.

**Result:** The customer receives a personalized travel recommendation or itinerary.

## UC5 – Monitor System Performance

**Actor:** Administrator

**Goal:** Detect system failures and performance problems.

**Main flow:**
1. The administrator signs in.
2. The administrator accesses monitoring metrics.
3. The system tracks API, booking, and AI performance.
4. A metric exceeds its configured threshold.
5. The system sends a Telegram notification.

**Alternative flow:** Non-admin users attempting to access monitoring receive a forbidden response.

**Result:** The administrator receives information about system performance and incidents.
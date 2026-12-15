# LocalLens AI evaluation

LocalLens uses Gemini to match free-text interests to local activities and propose a daily itinerary. PostgreSQL is the source of truth for which listings and slots are available. The backend validates Gemini's response, checks the selected slots again, and enforces the trip budget, time limits, and overlap rules. The API key is loaded in the backend environment.

## Live evaluation, December 15, 2026

Four requests ran through the FastAPI planner with `gemini-3.5-flash-lite` and a temporary catalog of approved listings. Each case used one date with a matching one-hour slot and a two-hour daily limit. The timing covers the full endpoint request, including Gemini.

| Case | Area and budget | HTTP | Time | Observed result |
| --- | --- | --- | --- | --- |
| Walking recommendations | Baku, 30 AZN | 200 | 1.12 s | Returned the approved walking experience. |
| Walking itinerary | Baku, 25 AZN | 201 | 3.88 s | Scheduled an available slot within budget and saved the plan. |
| Food recommendations | Icherisheher, 20 AZN | 200 | 6.07 s | Returned the approved food experience. |
| Food itinerary | Icherisheher, 18 AZN | 201 | 3.99 s | Scheduled an available slot within budget and saved the plan. |

All four requests used Gemini successfully. Both saved plans could be retrieved. A separate request with a 0 AZN budget returned an empty list without calling Gemini. This sample measures endpoint response time on selected cases.

## Failure checks

| Simulated condition | Verified behavior |
| --- | --- |
| Gemini returned `503`, then `429`, then succeeded | LocalLens retried twice and returned Gemini's result. |
| Gemini continued to return `429` or `503` | LocalLens stopped after three attempts and returned results labeled as fallback. |
| Gemini returned `400` or invalid structured output | LocalLens used fallback results after one attempt. |
| Gemini timed out | LocalLens returned a fallback itinerary and triggered one notification until Gemini recovered. Telegram delivery was simulated. |
| Key or model setting was missing | LocalLens returned the controlled `503 AI_UNAVAILABLE` response before contacting Gemini. |

Fallback recommendations use approved listings with eligible slots. A fallback itinerary goes through the same scheduling checks as a Gemini itinerary and is saved for its owner. The planner shows a notice for both types of fallback results.

Run the backend checks with `python -m pytest -q tests/test_ai_planning.py tests/test_monitoring.py`. The retry policy follows [Google's guidance for transient errors](https://aistudio.google.com/docs/troubleshooting#retry-strategy).

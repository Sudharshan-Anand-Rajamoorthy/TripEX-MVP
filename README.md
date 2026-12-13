# TripEX

TripEX is a local-first travel-planning prototype for students and budget-conscious travelers. It turns a destination, dates, budget, travel party, and interests into a day-by-day itinerary, with optional student discounts, map enrichment, and safety context.

The application is intended to run on your own computer. There is no hosted TripEX website or hosted backend. GitHub Actions validates changes; it does not deploy the application.

## Screenshots

![TripEX application screenshot](https://github.com/user-attachments/assets/6bcb3f40-e86d-4369-ae0c-c01f83e6c303)

![TripEX application screenshot](https://github.com/user-attachments/assets/d5d0746c-9a38-4249-bb33-376e6efd5ff2)

![TripEX application screenshot](https://github.com/user-attachments/assets/2a8db4da-95dc-4960-b217-46c18fd23507)

## What it does

- Builds itineraries around a budget, dates, interests, and travel party.
- Uses a deterministic local planner when the backend is unavailable, and can use Gemini when configured.
- Shows itinerary activities on a map. Google Maps features require a browser API key; some place details also require a server API key.
- Adds safety and live-signal context where available. Third-party data requires an internet connection and may be unavailable.
- Includes prototype student-savings, premium-tier, alerts, and journal UI. These are demonstrations, not bookings, verified discounts, persistent journal storage, or emergency services.

## Stack

- Frontend: React 19, TypeScript, Vite, Tailwind CSS
- Backend: Python, FastAPI, Uvicorn
- Local storage: SQLite (`backend/tripex.db`)

## Run locally

Prerequisites: Node.js 20.19+ (or 22.12+) and Python 3.10+.

1. In a terminal, install and start the backend:

   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   python db_seed.py
   python main.py
   ```

   The API listens only on `127.0.0.1:8000`. Interactive API docs are at <http://127.0.0.1:8000/docs>. The seed script creates/refreshes the local sample discounts and attractions in `backend/tripex.db`.

2. In a second terminal, install and start the frontend:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

   Open the local URL printed by Vite (normally <http://localhost:5173>). Keep both terminals running while using the backend-powered planner.

On Windows PowerShell, activate the virtual environment with `.venv\Scripts\Activate.ps1` instead of `source .venv/bin/activate`.

If the backend is stopped or unreachable, the frontend can still create a browser-generated sample itinerary. Backend features such as server-side Gemini generation and place enrichment will not be available in that mode.

## Optional integrations

No API keys are needed to start the application. To enable integrations, copy the examples and add only the keys you intend to use:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

- `GEMINI_API_KEY` (backend): enables Gemini itinerary generation. Without it, the backend uses its local planner.
- `GOOGLE_MAPS_API_KEY` (backend): enables Google Places enrichment and supported live traffic lookups.
- `VITE_GOOGLE_MAPS_API_KEY` (frontend): enables the Google Maps JavaScript map. This key is exposed to the browser; restrict it to the local development origin and the required Maps APIs in Google Cloud.
- `OPENWEATHER_API_KEY` and `TICKETMASTER_API_KEY` (backend): optional weather and event data providers. Open-Meteo and other no-key sources may still be used.
- `VITE_API_URL` (frontend): optional backend URL override. Leave it unset for the local default, `http://localhost:8000`.

Never commit `.env` files or put server-side keys in frontend variables. External integrations make outbound requests to their providers; local hosting does not mean the application is fully offline.

## API

The local FastAPI service exposes:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | API health/message |
| `POST` | `/api/itinerary` | Generate an itinerary |
| `GET` | `/api/places/suggest` | Suggest destinations |
| `GET` | `/api/places/photo` | Retrieve a place photo |
| `GET` | `/api/places/cache-stats` | Inspect the local places cache |
| `GET` | `/api/alerts` | Return prototype alert data |
| `POST` | `/api/journal/upload` | Return a prototype journal response (does not persist uploads) |

The request and response schemas are available in the local Swagger UI at `/docs`.

## Checks

```bash
cd frontend && npm run build
cd ../backend
python -m compileall -q .
python test_security.py
```

The CI workflow runs the frontend build and backend compile/security checks on pushes and pull requests. It is validation only, not a deployment workflow.

## Repository layout

```text
backend/      FastAPI service, itinerary agents, SQLite data and tests
frontend/     React/Vite user interface
mock-api/     Legacy sample JSON fixtures; not used or served by the application
.github/      CI validation workflow
```

# TripEX ✈️
C:\Users\goofy\TripEX\docs\screenshots\
> A student-first travel planner for smarter budgets, safer itineraries, and better trips.

TripEX helps students build practical, budget-aware travel plans with personalized activities, student savings, safety adjustments, mapped places, and travel-journal features.

[![Validate](https://github.com/Sudharshan-Anand-Rajamoorthy/TripEX-MVP/actions/workflows/validate.yml/badge.svg)](https://github.com/Sudharshan-Anand-Rajamoorthy/TripEX-MVP/actions/workflows/validate.yml)
[![License](https://img.shields.io/badge/license-not--specified-lightgrey)](https://github.com/Sudharshan-Anand-Rajamoorthy/TripEX-MVP)

## Product preview

### Trip planning workspace

Start with a destination, dates, budget, travel party, and interests. TripEX turns those choices into a structured itinerary designed around the way you actually travel.

<img src="docs/Screenshot%202026-12-14%20010812.png" alt="TripEX itinerary planning workspace" width="100%" />

### Day-by-day itinerary and budget view

Review each day’s activities, estimated costs, student savings, and destination context in one place.

<img src="docs/Screenshot%202026-12-14%20010732.png" alt="TripEX day-by-day itinerary and budget view" width="100%" />

### Mapped activities and travel experience

See resolved activities on the map, inspect place details, and use the itinerary as the source of truth for the trip.

<img src="docs/Screenshot%202026-12-14%20010647.png" alt="TripEX mapped activities and travel experience" width="100%" />

### Safety intelligence and trip summary

Review live or simulated safety signals, transport availability, weather context, and trip-level budget summaries alongside the itinerary.

<img src="docs/Screenshot%202026-12-14%20010751.png" alt="TripEX safety intelligence and trip summary" width="100%" />

## What TripEX does

- **Personalized itinerary generation** based on destination, dates, budget, travel party, and interests.
- **Student-oriented cost planning** with ISIC/Erasmus-aware savings calculations.
- **Safety-aware adjustments** that can replace activities when a simulated or live hazard affects the plan.
- **Mapped places** with Google Maps JavaScript API integration and a centralized, Strict Mode-safe loader.
- **Place suggestions and photos** through backend Places integrations so sensitive backend configuration stays server-side.
- **Journey Journal** support for saving a short travel recap and generating a shareable recap response.
- **Free and Premium presentation modes** for the product’s monetization experience.
- **Local-first fallback behavior** so the frontend can still demonstrate itinerary planning when the API is unavailable.

## Architecture

```mermaid
graph LR
    A[React + Vite frontend] -->|POST /api/itinerary| B[FastAPI backend]
    A -->|GET place suggestions and photos| B
    A -->|Google Maps loader| C[Google Maps JavaScript API]
    B --> D[Central orchestrator]
    D --> E[Budget and savings logic]
    D --> F[Safety and adaptive itinerary logic]
    D --> G[Visual journey and place data]
    B --> H[(SQLite database)]
```

### Repository layout

```text
TripEX-MVP/
├── backend/                 # FastAPI API and itinerary orchestration
│   ├── main.py              # API routes and application entry point
│   ├── agents.py            # Planning, budget, visual, and adaptive agents
│   ├── orchestrator.py      # Coordinates itinerary generation
│   ├── requirements.txt     # Python dependencies
│   └── test_security.py     # Backend security validation
├── frontend/                # React + TypeScript + Vite application
│   ├── src/components/      # Planner, itinerary, map, journal, and UI components
│   ├── src/lib/             # Frontend utilities, including Google Maps loading
│   ├── package.json         # Frontend scripts and dependencies
│   └── package-lock.json    # Reproducible Node dependency lockfile
└── .github/workflows/       # CI validation for frontend and backend
```

## Tech stack

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide React
- Google Maps JavaScript API

### Backend

- Python
- FastAPI
- Uvicorn
- Pydantic
- HTTPX
- SQLite
- Asynchronous itinerary orchestration

## Run locally

### Prerequisites

- Node.js 18 or newer
- Python 3.10 or newer
- npm
- A Google Maps browser key if you want to enable the interactive map

### 1. Clone the repository

```bash
git clone https://github.com/Sudharshan-Anand-Rajamoorthy/TripEX-MVP.git
cd TripEX-MVP
```

### 2. Configure the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```powershell
.venv\Scripts\Activate.ps1
```

```bash
# macOS/Linux
source .venv/bin/activate
```

Install dependencies and optionally seed the local database:

```bash
python -m pip install -r requirements.txt
python db_seed.py
```

Start the API:

```bash
python main.py
```

The API runs at `http://127.0.0.1:8000`. OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.

### 3. Configure and run the frontend

In a second terminal:

```bash
cd frontend
npm ci
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=your_browser_restricted_google_maps_key
```

Start Vite:

```bash
npm run dev
```

The frontend runs at `http://localhost:5173`.

> Never commit `.env` files or API keys. Restrict the Google Maps browser key by allowed website referrers and enable only the APIs required by the application.

## Environment variables

### Frontend

Configure these in `frontend/.env` locally and in the Vercel project dashboard for production:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Public URL of the deployed FastAPI backend |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser-restricted Google Maps JavaScript API key |

Vite exposes variables prefixed with `VITE_` to browser code. Do not put backend-only secrets in the frontend environment.

### Backend

Configure backend variables in `backend/.env` locally and in the Render dashboard for production. Common settings include:

| Variable | Purpose |
| --- | --- |
| `PORT` | Local server port; Render provides its own `PORT` value |
| `HOST` | Local bind host |
| `FRONTEND_URL` | Production frontend origin allowed by CORS |
| `ALLOWED_ORIGINS` | Optional comma-separated CORS allowlist |
| `GEMINI_API_KEY` | Server-side Gemini provider credential |
| `GEMINI_MODEL` | Gemini model used by the backend |
| `GOOGLE_MAPS_API_KEY` | Server-side Google Maps/Places credential |

Keep provider credentials server-side only. See [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) for the repository’s environment templates.

The exact backend integrations enabled for a deployment determine which provider variables are needed. Do not commit them to GitHub.

## API overview

The API is served by FastAPI at `/docs` and currently includes:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/` | Backend health/message response |
| `POST` | `/api/itinerary` | Generate a personalized itinerary |
| `GET` | `/api/alerts` | Return active safety alerts |
| `GET` | `/api/places/suggest` | Return place suggestions |
| `GET` | `/api/places/photo` | Proxy a validated place photo |
| `GET` | `/api/places/cache-stats` | Return place-cache statistics |
| `POST` | `/api/journal/upload` | Save a journal recap response |

Example itinerary request:

```json
{
  "destination": "Kaunas, Lithuania",
  "budget": 150,
  "duration": 3,
  "has_isic": true,
  "is_premium": false,
  "simulate_hazard": "weather",
  "travel_party": "solo",
  "interests": ["culture", "food"]
}
```

## Quality checks

The repository includes GitHub Actions validation in [`.github/workflows/validate.yml`](.github/workflows/validate.yml). It runs for pushes to `main` and pull requests targeting `main`.

Run the same checks locally:

```bash
# Frontend
cd frontend
npm ci
npm run build

# Backend
cd ../backend
python -m pip install -r requirements.txt
python -m compileall -q .
python test_security.py
```

## Deployment

GitHub is the source of truth for deployments. Pushes to `main` are validated by GitHub Actions and then deployed by the connected hosting providers.

### Vercel frontend

Configure the existing Vercel project with:

- Repository: `Sudharshan-Anand-Rajamoorthy/TripEX-MVP`
- Root directory: `frontend`
- Production branch: `main`
- Build command: `npm run build`
- Output directory: `dist`
- Production variables: `VITE_API_URL` and `VITE_GOOGLE_MAPS_API_KEY`

### Render backend

Configure the existing Render service with:

- Repository: `Sudharshan-Anand-Rajamoorthy/TripEX-MVP`
- Root directory: `backend`
- Branch: `main`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- Backend environment variables in the Render dashboard only
- `FRONTEND_URL` or `ALLOWED_ORIGINS` set to the deployed Vercel origin

Vercel and Render should deploy through their native GitHub integrations. The GitHub Actions workflow validates the code but does not contain deployment hooks or production secrets.

## Contributing

1. Create a feature branch.
2. Make the smallest focused change possible.
3. Run the frontend and backend checks locally.
4. Open a pull request targeting `main`.
5. Merge only after GitHub Actions passes.

## Status

TripEX is an actively developed MVP. Some integrations are intentionally lightweight or simulated while the product workflow, safety model, place enrichment, and deployment architecture continue to evolve.

## License

A license has not yet been specified for this repository. Add a `LICENSE` file before distributing the code under an open-source license.

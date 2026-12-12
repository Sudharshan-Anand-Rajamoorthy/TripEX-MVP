import os
from datetime import datetime
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

from orchestrator import CentralOrchestrator
from live_signals import suggest_places

app = FastAPI(title="TripEx MVP API", version="1.0.0")

# Serve generated cinematic journey videos
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(os.path.join(STATIC_DIR, "videos"), exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# Enable CORS for frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development, allow all origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Instantiate Orchestrator
orchestrator = CentralOrchestrator()

# Request Models
class ItineraryRequest(BaseModel):
    destination: str
    budget: float
    duration: int
    has_isic: bool
    is_premium: bool = False
    simulate_hazard: str = "live" # "live", "weather", "transit", or "none"
    lat: Optional[float] = None
    lon: Optional[float] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    travel_party: str = "solo"
    travel_party_note: Optional[str] = None
    interests: List[str] = []
    interests_note: Optional[str] = None


def _resolve_duration(req: ItineraryRequest) -> int:
    if req.start_date and req.end_date:
        try:
            start = datetime.strptime(req.start_date, "%Y-%m-%d")
            end = datetime.strptime(req.end_date, "%Y-%m-%d")
            span = (end - start).days + 1
            if 1 <= span <= 14:
                return span
        except ValueError:
            pass
    return max(1, min(int(req.duration), 14))

class JournalUploadRequest(BaseModel):
    title: str
    content: str
    mood: str
    has_isic: bool

@app.get("/")
def read_root():
    return {"message": "Welcome to TripEx MVP Backend API"}

@app.get("/api/places/suggest")
async def places_suggest(q: str = ""):
    return {"suggestions": await suggest_places(q)}

@app.post("/api/itinerary")
async def generate_itinerary(req: ItineraryRequest):
    try:
        plan = await orchestrator.plan_trip({
            "destination": req.destination,
            "budget": req.budget,
            "duration": _resolve_duration(req),
            "has_isic": req.has_isic,
            "is_premium": req.is_premium,
            "simulate_hazard": req.simulate_hazard,
            "lat": req.lat,
            "lon": req.lon,
            "start_date": req.start_date,
            "end_date": req.end_date,
            "travel_party": req.travel_party,
            "travel_party_note": req.travel_party_note,
            "interests": req.interests,
            "interests_note": req.interests_note,
        })
        return plan
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/alerts")
async def get_active_alerts():
    # Return quick alerts for display in the landing page if desired
    return {
        "alerts": [
            {
                "id": "global-01",
                "type": "weather",
                "title": "Unsettled weather in Kaunas",
                "message": "Scattered rain predicted this week. Keep your indoor museums alternatives ready!",
                "severity": "info"
            }
        ]
    }

@app.post("/api/journal/upload")
async def upload_journal(req: JournalUploadRequest):
    # Mocking photo/journal uploads
    return {
        "success": True,
        "message": "Recap journal saved successfully!",
        "recap_card_url": "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=800&auto=format&fit=crop&q=60",
        "saved_item": {
            "title": req.title,
            "content": req.content,
            "mood": req.mood,
            "social_share_text": f"Just finished planning my optimized trip to Kaunas with TripEX! Saved { '35%' if req.has_isic else '10%' } using student perks! #Erasmus #TripEx #Kaunas"
        }
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)

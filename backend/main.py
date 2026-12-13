import os
from datetime import datetime
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from typing import List, Optional
import uvicorn

from orchestrator import CentralOrchestrator
from live_signals import suggest_places
from places_service import get_photo_url, get_cache_stats
from security import (
    SlidingWindowRateLimiter,
    get_allowed_origins,
    is_valid_photo_ref,
    sanitize_text,
)

app = FastAPI(title="TripEx MVP API", version="1.0.0")

# Serve generated cinematic journey videos
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
os.makedirs(os.path.join(STATIC_DIR, "videos"), exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# Restrict CORS origins and disable credentials (no cookie auth)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


# Rate limiters (per client IP, sliding 60s window)
itinerary_limiter = SlidingWindowRateLimiter(max_requests=12, window_seconds=60)
suggest_limiter = SlidingWindowRateLimiter(max_requests=30, window_seconds=60)
photo_limiter = SlidingWindowRateLimiter(max_requests=60, window_seconds=60)
journal_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60)

# Instantiate Orchestrator
orchestrator = CentralOrchestrator()

# Request Models
class ItineraryRequest(BaseModel):
    destination: str = Field(..., min_length=2, max_length=100)
    budget: float = Field(..., ge=20.0, le=10000.0)
    duration: int = Field(default=3, ge=1, le=14)
    has_isic: bool = False
    is_premium: bool = False
    simulate_hazard: str = Field(default="live", max_length=20)
    lat: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    lon: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    start_date: Optional[str] = Field(default=None, max_length=20)
    end_date: Optional[str] = Field(default=None, max_length=20)
    travel_party: str = Field(default="solo", max_length=24)
    travel_party_note: Optional[str] = Field(default=None, max_length=200)
    interests: List[str] = Field(default_factory=list, max_length=12)
    interests_note: Optional[str] = Field(default=None, max_length=200)
    user_prompt: Optional[str] = Field(default=None, max_length=300)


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
    title: str = Field(..., min_length=1, max_length=120)
    content: str = Field(..., min_length=1, max_length=2000)
    mood: str = Field(..., min_length=1, max_length=16)
    has_isic: bool = False

@app.get("/")
def read_root():
    return {"message": "Welcome to TripEx MVP Backend API"}

@app.get("/api/places/suggest")
async def places_suggest(
    q: str = Query(default="", max_length=80),
    _: None = Depends(suggest_limiter.check),
):
    return {"suggestions": await suggest_places(sanitize_text(q, 80))}

@app.get("/api/places/photo")
async def places_photo(
    ref: str = Query(..., min_length=10, max_length=512),
    maxwidth: int = Query(default=400, ge=100, le=800),
    _: None = Depends(photo_limiter.check),
):
    """Proxy Google Places photos to avoid exposing API key in frontend."""
    if not is_valid_photo_ref(ref):
        raise HTTPException(status_code=400, detail="Invalid photo reference")

    photo_url = get_photo_url(ref, maxwidth)
    if not photo_url:
        raise HTTPException(status_code=404, detail="Photo not available")

    import httpx
    from fastapi.responses import Response
    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            img_resp = await client.get(photo_url)
            if img_resp.status_code != 200:
                raise HTTPException(status_code=502, detail="Failed to fetch place photo")
            return Response(
                content=img_resp.content,
                media_type=img_resp.headers.get("content-type", "image/jpeg"),
                headers={"Cache-Control": "public, max-age=86400"},
            )
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="Failed to fetch place photo")

@app.get("/api/places/cache-stats")
async def places_cache_stats():
    """Get Places API cache statistics."""
    return get_cache_stats()

@app.post("/api/itinerary")
async def generate_itinerary(
    req: ItineraryRequest,
    _: None = Depends(itinerary_limiter.check),
):
    try:
        plan = await orchestrator.plan_trip({
            "destination": sanitize_text(req.destination, 100),
            "budget": req.budget,
            "duration": _resolve_duration(req),
            "has_isic": req.has_isic,
            "is_premium": req.is_premium,
            "simulate_hazard": sanitize_text(req.simulate_hazard, 20),
            "lat": req.lat,
            "lon": req.lon,
            "start_date": req.start_date,
            "end_date": req.end_date,
            "travel_party": sanitize_text(req.travel_party, 24),
            "travel_party_note": sanitize_text(req.travel_party_note or "", 200),
            "interests": [sanitize_text(i, 30) for i in req.interests[:12]],
            "interests_note": sanitize_text(req.interests_note or "", 200),
            "user_prompt": sanitize_text(req.user_prompt or "", 300),
        })
        return plan
    except Exception as e:
        print(f"[API] /api/itinerary error: {type(e).__name__}")
        raise HTTPException(status_code=500, detail="Failed to generate itinerary")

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
async def upload_journal(
    req: JournalUploadRequest,
    _: None = Depends(journal_limiter.check),
):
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

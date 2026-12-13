import asyncio
import hashlib
import json
import os
import time
from typing import Any, Optional
import httpx

from security import sanitize_text

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
_GEMINI_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_GEMINI_CACHE_TTL_SECONDS = 600
_GEMINI_CACHE_MAX_ITEMS = 64


def _load_env_key(key: str) -> Optional[str]:
    """Read key from os.environ or a local backend/.env file without extra dependencies."""
    val = os.environ.get(key)
    if val:
        return val.strip()

    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(env_path):
        return None

    try:
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                stripped = line.strip()
                if not stripped or stripped.startswith("#") or "=" not in stripped:
                    continue
                k, v = stripped.split("=", 1)
                if k.strip() == key:
                    return v.strip().strip('"').strip("'")
    except OSError:
        return None
    return None


def get_gemini_config() -> tuple[Optional[str], str]:
    api_key = _load_env_key("GEMINI_API_KEY")
    model = _load_env_key("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL
    return api_key, model


async def generate_trip_with_gemini(
    input_data: dict,
    live_signals: Optional[dict[str, Any]] = None,
) -> Optional[dict[str, Any]]:
    """
    Calls Google Gemini Free Tier (gemini-3.5-flash-lite) to generate a structured
    student-optimized itinerary, hazard rerouting, and video overlay script.
    Returns None if no API key is configured or if the request fails, allowing
    the orchestrator to fall back to the deterministic local agents.
    """
    api_key, model = get_gemini_config()
    if not api_key:
        return None

    destination = sanitize_text(input_data.get("destination", "Kaunas, Lithuania"), 100) or "Kaunas, Lithuania"
    budget = min(10000.0, max(20.0, float(input_data.get("budget", 150.0))))
    duration = min(14, max(1, int(input_data.get("duration", 3))))
    has_isic = bool(input_data.get("has_isic", False))
    simulate_hazard = sanitize_text(input_data.get("simulate_hazard", "live"), 20)
    start_date = sanitize_text(str(input_data.get("start_date") or "unspecified"), 20)
    end_date = sanitize_text(str(input_data.get("end_date") or "unspecified"), 20)
    travel_party = sanitize_text(str(input_data.get("travel_party") or "solo"), 24)
    travel_party_note = sanitize_text(str(input_data.get("travel_party_note") or ""), 160)
    interests = [sanitize_text(str(i), 30) for i in (input_data.get("interests") or [])[:10]]
    interests_note = sanitize_text(str(input_data.get("interests_note") or ""), 160)
    user_prompt = sanitize_text(str(input_data.get("user_prompt") or ""), 300)

    cache_key = hashlib.sha256(
        json.dumps(
            {
                "destination": destination.lower(),
                "budget": round(budget, 2),
                "duration": duration,
                "has_isic": has_isic,
                "simulate_hazard": simulate_hazard,
                "start_date": start_date,
                "end_date": end_date,
                "travel_party": travel_party,
                "interests": sorted(interests),
            },
            sort_keys=True,
        ).encode("utf-8")
    ).hexdigest()

    now = time.monotonic()
    cached_entry = _GEMINI_CACHE.get(cache_key)
    if cached_entry and cached_entry[0] > now:
        return cached_entry[1]

    live_context_block = ""
    if simulate_hazard == "live" and live_signals:
        weather = live_signals.get("weather", {})
        headlines = live_signals.get("news", {}).get("headlines", [])
        events = live_signals.get("events", {}).get("events", [])
        traffic = live_signals.get("traffic", {})
        live_context_block = f"""
LIVE REAL-WORLD SIGNALS FOR {destination} (use these instead of inventing hazards):
- Weather ({weather.get('source', 'live')}): {weather.get('summary', 'Unknown')} (hazard={weather.get('is_hazard', False)})
- Traffic ({traffic.get('source', 'live')}): {traffic.get('status', 'Unknown')}
- Recent Google News Headlines: {json.dumps(headlines[:5])}
- Upcoming Local Events: {json.dumps(events[:5])}

Evaluate these real signals:
- Only raise alerts and reroute outdoor/transit activities if the live weather, traffic, or news actually indicate rain/storm/snow/strike/disruption.
- If conditions are good/clear, keep alerts and applied_modifications empty [] and mention the real weather/headline in sentiment_summary and news_headline.
"""

    prompt = f"""
You are TripEX, an AI travel planner specializing in budget-conscious student travel.
Your job is to create DETAILED, OPTIMIZED itineraries that maximize experiences while minimizing costs.

TRIP PARAMETERS:
- Destination(s): {destination}
- Dates: {start_date} to {end_date} ({duration} days total)
- Budget: €{budget:.2f} per person (must be STRICTLY respected)
- Travel Party: {travel_party} ({travel_party_note or 'standard'})
- Interests: {', '.join(interests) if interests else 'general'}
- Has ISIC Card: {has_isic}
- User Notes / Preferences: {user_prompt or 'none'}

{live_context_block}

YOUR TASK:
Create a realistic, day-by-day itinerary that:

1. MAXIMIZES VALUE:
   - Prioritize free attractions (museums on free days, parks, walking tours)
   - Use student discounts aggressively (aim for 30-40% savings with ISIC)
   - Find budget food options (markets, street food, local eateries not tourist traps)
   - Mix paid + free activities to stay within budget
   
2. RESPECTS THE TRAVELER:
   - {travel_party} travelers have different needs:
     * Solo: Personal pace, flexible timing, social opportunities
     * Couple: Romantic experiences, shared meals, specific timing
     * Family: Breaks, kid-friendly activities, meal variety
     * Friends: Social activities, nightlife if desired, group dining
   
3. ALIGNS WITH INTERESTS:
   - If history: Ancient sites, museums, old quarters, heritage walks
   - If food: Markets, food tours, cooking classes, local restaurants
   - If nightlife: Bars, clubs, late dining, evening activities
   - If nature: Parks, hiking, scenic views, outdoor activities
   - If museums: Quality over quantity, free hours, combined tickets
   - If shopping: Markets, local shops, bargain areas

4. PRACTICAL TIMING:
   - Activities fit real opening hours and travel times
   - Meal times are realistic for the country
   - Activity descriptions mention WHY this works on THIS DATE
   - Consider daylight hours, season, local events

5. COST TRANSPARENCY:
   - Provide ACTUAL costs, not guesses
   - Student costs are 25-40% less than mainstream (if ISIC)
   - Include breakfast, lunch, dinner costs
   - Activities should fit budget (€{budget/duration:.0f} per day target)

RESPONSE FORMAT - Return ONLY valid JSON:
{{
  "days": [
    {{
      "day": 1,
      "focus": "opening day: explore the historic city center and get oriented",
      "activities": [
        {{
          "time": "08:00",
          "activity": "Breakfast at local cafe",
          "location": "Reykjavik downtown",
          "mainstream_cost": 12.0,
          "student_cost": 10.0,
          "description": "Coffee and pastry at a typical Icelandic cafe. Good energy start, local vibe.",
          "category": "food"
        }},
        {{
          "time": "09:30",
          "activity": "Free walking tour of the city center",
          "location": "Reykjavik historic area",
          "mainstream_cost": 0.0,
          "student_cost": 0.0,
          "description": "Free walking tour (tip-based). See main squares, churches, and street art. Good for orientation.",
          "category": "walking"
        }},
        {{
          "time": "12:30",
          "activity": "Lunch at a local hotdog stand",
          "location": "Reykjavik street food",
          "mainstream_cost": 6.0,
          "student_cost": 5.5,
          "description": "Famous Icelandic street food. Cheap, iconic, filling.",
          "category": "food"
        }},
        {{
          "time": "14:00",
          "activity": "National Museum (free for students)",
          "location": "Reykjavik museum quarter",
          "mainstream_cost": 15.0,
          "student_cost": 0.0,
          "description": "FREE with ISIC card. Iceland's history from Vikings to modern. 2-3 hours.",
          "category": "museums"
        }},
        {{
          "time": "17:30",
          "activity": "Walk to Hallgrímskirkja church",
          "location": "Reykjavik city center",
          "mainstream_cost": 0.0,
          "student_cost": 0.0,
          "description": "Walk up for free views (or pay €5 for elevator). Beautiful at sunset.",
          "category": "walking"
        }},
        {{
          "time": "19:00",
          "activity": "Dinner at a casual restaurant",
          "location": "Reykjavik downtown",
          "mainstream_cost": 18.0,
          "student_cost": 15.0,
          "description": "Local fish or lamb, typically €15-18. ISIC might give 10% off.",
          "category": "food"
        }}
      ]
    }}
  ],
  "erasmus_perks": [
    {{
      "partner": "Reykjavik Museums",
      "discount_desc": "Free entry with valid ISIC card",
      "criteria": "ISIC Card"
    }},
    {{
      "partner": "Iceland Tourism Board",
      "discount_desc": "Student hostels 10-20% discount",
      "criteria": "ESN Card + Valid Student ID"
    }}
  ],
  "visual_overlays": [
    {{
      "time_seconds": 1,
      "title": "Reykjavik: City Center",
      "subtitle": "Free walking tour of historic downtown",
      "cost": "Free",
      "saving": "Saved €25.00"
    }},
    {{
      "time_seconds": 5,
      "title": "National Museum",
      "subtitle": "Free for students with ISIC card",
      "cost": "Free",
      "saving": "Saved €15.00"
    }},
    {{
      "time_seconds": 9,
      "title": "Local Food",
      "subtitle": "Street food and casual dining",
      "cost": "€5-15",
      "saving": "Saved €10.00"
    }},
    {{
      "time_seconds": 13,
      "title": "Day 1 Total",
      "subtitle": "Experience like a local",
      "cost": "€46.50",
      "saving": "Saved €54.50"
    }}
  ],
  "safety_backbone": {{
    "sentiment_summary": "Reykjavik: Safe, cold but clear weather, friendly locals",
    "news_headline": "Iceland tourism thriving, good conditions for travelers",
    "alerts": [],
    "applied_modifications": []
  }}
}}

CRITICAL RULES:
- Include 5-7 activities per day (lodging/breakfast/transit as activities)
- Each activity needs REALISTIC costs for that destination
- Descriptions should be 1-2 sentences explaining why it's good
- Focus string must reference the specific DATE or PARTY TYPE
- Total student costs must NOT exceed daily budget
- If simulate_hazard is "none", set alerts and modifications to []
- Do NOT invent attractions - only mention real, known places
- Activity categories must be: stay | transit | history | food | museums | walking | nature | nightlife | shopping | beaches | other
- Provide exactly 4 visual overlays with appropriate time_seconds
""".strip()

    url = f"{GEMINI_API_BASE}/{model}:generateContent"
    headers = {
        "x-goog-api-key": api_key,
        "Content-Type": "application/json",
    }
    max_output_tokens = min(4096, 650 * duration + 800)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.4,
            "maxOutputTokens": max_output_tokens,
        },
    }

    try:
        data = None
        async with httpx.AsyncClient(timeout=30.0) as client:
            for attempt in range(3):
                resp = await client.post(url, json=payload, headers=headers)
                if resp.status_code in (429, 500, 502, 503, 504) and attempt < 2:
                    await asyncio.sleep(1.0 * (attempt + 1))
                    continue
                resp.raise_for_status()
                data = resp.json()
                break

        if not data:
            return None

        candidates = data.get("candidates") or []
        if not candidates:
            return None
        parts = candidates[0].get("content", {}).get("parts") or []
        if not parts or "text" not in parts[0]:
            return None

        raw_text = parts[0]["text"].strip()
        if raw_text.startswith("```"):
            raw_text = raw_text.strip("`").lstrip("json").strip()

        parsed = json.loads(raw_text)
        if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
            parsed = parsed[0]
        if not isinstance(parsed, dict) or not parsed.get("days"):
            print(f"[Gemini] Unexpected JSON shape: {str(parsed)[:200]}")
            return None

        if len(_GEMINI_CACHE) >= _GEMINI_CACHE_MAX_ITEMS:
            _GEMINI_CACHE.clear()
        _GEMINI_CACHE[cache_key] = (time.monotonic() + _GEMINI_CACHE_TTL_SECONDS, parsed)
        return parsed
    except Exception as e:
        print(f"[Gemini] Error calling {model}: {type(e).__name__}")
        return None

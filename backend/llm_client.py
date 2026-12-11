import asyncio
import json
import os
from typing import Any, Optional
import httpx

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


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

    destination = input_data.get("destination", "Kaunas, Lithuania")
    budget = float(input_data.get("budget", 150.0))
    duration = int(input_data.get("duration", 3))
    has_isic = bool(input_data.get("has_isic", False))
    simulate_hazard = input_data.get("simulate_hazard", "live")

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
You are TripEX, a student budget travel optimizer.
Generate a realistic {duration}-day student itinerary for {destination} with a total budget limit of €{budget:.2f}.
ISIC/ESN Student Card active: {has_isic}.
Hazard mode: "{simulate_hazard}" ("live", "weather", "transit", or "none").
{live_context_block}

Return ONLY valid JSON matching this exact schema:
{{
  "days": [
    {{
      "day": 1,
      "activities": [
        {{
          "time": "08:00",
          "activity": "string (if rerouted due to hazard, append ' (Rerouted: <short reason>)')",
          "location": "real street or landmark in {destination}",
          "mainstream_cost": 12.0,
          "student_cost": 8.0,
          "description": "1 concise sentence"
        }}
      ]
    }}
  ],
  "erasmus_perks": [
    {{
      "partner": "real or realistic local student partner",
      "discount_desc": "e.g. 20% off with ESN/ISIC",
      "criteria": "ISIC / ESN Card"
    }}
  ],
  "visual_overlays": [
    {{
      "time_seconds": 1,
      "title": "short milestone title",
      "subtitle": "short subtitle for {destination}",
      "cost": "e.g. €2.00 or Free",
      "saving": "e.g. Saved €5.00"
    }}
  ],
  "safety_backbone": {{
    "sentiment_summary": "short status line",
    "news_headline": "realistic local headline for {destination} matching hazard '{simulate_hazard}'",
    "alerts": [
      {{
        "id": "gemini-alert-1",
        "type": "{simulate_hazard}",
        "title": "short alert title",
        "message": "1 sentence explanation",
        "severity": "medium"
      }}
    ],
    "applied_modifications": [
      {{
        "original": "original outdoor or transit activity",
        "rerouted_to": "safe indoor or alternative activity in {destination}",
        "reason": "short reason"
      }}
    ]
  }}
}}

Rules:
- Include 5 to 6 activities per day (lodging, local transit, morning attraction, lunch, afternoon spot, dinner).
- If has_isic is true, student_cost should be 25-40% lower than mainstream_cost on paid items; if false, student_cost equals mainstream_cost.
- Provide exactly 4 visual_overlays at time_seconds 1, 5, 9, and 13.
- If simulate_hazard is "none", set alerts and applied_modifications to empty arrays [].
- Keep total student cost within €{budget:.2f} when possible.
""".strip()

    url = f"{GEMINI_API_BASE}/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.4,
        },
    }

    try:
        data = None
        async with httpx.AsyncClient(timeout=30.0) as client:
            for attempt in range(3):
                resp = await client.post(url, json=payload)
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
        return parsed
    except Exception as e:
        print(f"[Gemini] Error calling {model}: {type(e).__name__}")
        return None

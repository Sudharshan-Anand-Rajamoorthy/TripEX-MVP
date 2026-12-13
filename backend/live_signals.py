import asyncio
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import os
import re
import urllib.parse
import xml.etree.ElementTree as ET
from typing import Any, Optional
import httpx

from llm_client import _load_env_key

OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search"
OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
OPENWEATHER_URL = "https://api.openweathermap.org/data/2.5/weather"
GOOGLE_NEWS_RSS_URL = "https://news.google.com/rss/search"
TICKETMASTER_EVENTS_URL = "https://app.ticketmaster.com/discovery/v2/events.json"
GOOGLE_ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes"

WMO_WEATHER_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail",
}


async def suggest_places(query: str, count: int = 6) -> list[dict[str, Any]]:
    """Query Open-Meteo Geocoding API (free, no API key) for destination autocomplete."""
    clean_q = query.strip()[:80]
    if len(clean_q) < 2:
        return []
    safe_count = min(8, max(1, count))

    params = {
        "name": clean_q,
        "count": safe_count,
        "language": "en",
        "format": "json",
    }
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(OPEN_METEO_GEOCODE_URL, params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception:
        return []

    results = []
    seen = set()
    for item in data.get("results") or []:
        name = item.get("name", "")
        admin1 = item.get("admin1", "")
        country = item.get("country", "")
        parts = [p for p in [name, country] if p]
        label = ", ".join(parts)
        if not label or label in seen:
            continue
        seen.add(label)
        results.append({
            "label": label,
            "name": name,
            "region": admin1,
            "country": country,
            "lat": item.get("latitude"),
            "lon": item.get("longitude"),
        })
    return results


async def _fetch_weather(city: str, lat: Optional[float], lon: Optional[float]) -> dict[str, Any]:
    owm_key = _load_env_key("OPENWEATHER_API_KEY")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            if owm_key and lat is not None and lon is not None:
                resp = await client.get(
                    OPENWEATHER_URL,
                    params={"lat": lat, "lon": lon, "appid": owm_key, "units": "metric"},
                )
                resp.raise_for_status()
                w = resp.json()
                desc = (w.get("weather") or [{}])[0].get("description", "clear")
                temp = w.get("main", {}).get("temp")
                wind = w.get("wind", {}).get("speed")
                is_hazard = any(k in desc.lower() for k in ("rain", "storm", "thunder", "snow", "heavy"))
                return {
                    "source": "openweathermap",
                    "condition": desc.title(),
                    "temp_c": temp,
                    "wind_ms": wind,
                    "is_hazard": is_hazard,
                    "summary": f"{desc.title()}, {temp}°C" if temp is not None else desc.title(),
                }

            if lat is not None and lon is not None:
                resp = await client.get(
                    OPEN_METEO_FORECAST_URL,
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "current": "temperature_2m,precipitation,weather_code,wind_speed_10m",
                    },
                )
                resp.raise_for_status()
                cur = resp.json().get("current", {})
                code = int(cur.get("weather_code", 0))
                cond = WMO_WEATHER_CODES.get(code, "Clear")
                temp = cur.get("temperature_2m")
                precip = cur.get("precipitation", 0.0) or 0.0
                is_hazard = code >= 51 or precip > 0.5
                return {
                    "source": "open-meteo",
                    "condition": cond,
                    "temp_c": temp,
                    "precipitation_mm": precip,
                    "is_hazard": is_hazard,
                    "summary": f"{cond}, {temp}°C" if temp is not None else cond,
                }
    except Exception:
        pass
    return {"source": "unavailable", "condition": "Unknown", "is_hazard": False, "summary": f"Weather check unavailable for {city}"}


async def _fetch_google_news(city: str) -> dict[str, Any]:
    query = urllib.parse.quote(
        f'"{city}" (weather OR storm OR strike OR protest OR gathering OR festival OR accident OR transit OR traffic OR closure)'
    )
    url = f"{GOOGLE_NEWS_RSS_URL}?q={query}&hl=en-US&gl=US&ceid=US:en"
    try:
        async with httpx.AsyncClient(timeout=5.0, follow_redirects=True) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            root = ET.fromstring(resp.text)

        now_utc = datetime.now(timezone.utc)
        cutoff = now_utc - timedelta(days=7)
        seen_titles: set[str] = set()
        articles: list[dict[str, Any]] = []
        headlines: list[str] = []

        for item in root.findall("./channel/item"):
            raw_title = (item.findtext("title") or "").strip()
            if not raw_title:
                continue

            # Extract source from <source> element or trailing " - Publisher"
            source_el = item.find("source")
            publisher = (source_el.text or "").strip() if source_el is not None else ""
            clean_title = raw_title
            if not publisher and " - " in raw_title:
                clean_title, publisher = raw_title.rsplit(" - ", 1)
            elif publisher and raw_title.endswith(f" - {publisher}"):
                clean_title = raw_title[: -(len(publisher) + 3)].strip()

            norm_key = re.sub(r"[^a-z0-9]+", " ", clean_title.lower()).strip()
            if not norm_key or norm_key in seen_titles:
                continue

            pub_raw = (item.findtext("pubDate") or "").strip()
            pub_iso = None
            if pub_raw:
                try:
                    dt = parsedate_to_datetime(pub_raw)
                    if dt.tzinfo is None:
                        dt = dt.replace(tzinfo=timezone.utc)
                    if dt < cutoff:
                        continue  # Drop outdated news older than 7 days
                    pub_iso = dt.astimezone(timezone.utc).isoformat()
                except Exception:
                    pub_iso = pub_raw

            seen_titles.add(norm_key)
            link = (item.findtext("link") or "").strip()
            headlines.append(raw_title)
            articles.append({
                "title": clean_title,
                "raw_title": raw_title,
                "source": publisher or "Google News",
                "url": link,
                "published_at": pub_iso,
            })
            if len(articles) >= 8:
                break

        return {
            "source": "google-news-rss",
            "headlines": headlines,
            "articles": articles,
        }
    except Exception:
        return {"source": "unavailable", "headlines": [], "articles": []}


async def _fetch_events(
    city: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> dict[str, Any]:
    tm_key = _load_env_key("TICKETMASTER_API_KEY")
    if not tm_key:
        return {"source": "not_configured", "events": []}
    try:
        params: dict[str, Any] = {"apikey": tm_key, "city": city, "size": 5, "sort": "date,asc"}
        if start_date:
            params["startDateTime"] = f"{start_date}T00:00:00Z"
        if end_date:
            params["endDateTime"] = f"{end_date}T23:59:59Z"
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(TICKETMASTER_EVENTS_URL, params=params)
            resp.raise_for_status()
            data = resp.json()
        events = []
        for ev in data.get("_embedded", {}).get("events", []):
            venue_obj = (ev.get("_embedded", {}).get("venues") or [{}])[0]
            loc = venue_obj.get("location") or {}
            events.append({
                "name": ev.get("name"),
                "date": ev.get("dates", {}).get("start", {}).get("localDate"),
                "venue": venue_obj.get("name"),
                "lat": float(loc["latitude"]) if loc.get("latitude") else None,
                "lon": float(loc["longitude"]) if loc.get("longitude") else None,
            })
        return {"source": "ticketmaster", "events": events}
    except Exception:
        return {"source": "unavailable", "events": []}


async def _fetch_traffic(lat: Optional[float], lon: Optional[float]) -> dict[str, Any]:
    maps_key = _load_env_key("GOOGLE_MAPS_API_KEY")
    if not maps_key or lat is None or lon is None:
        return {"source": "not_configured", "delay_pct": 0, "status": "No Google Maps key; using news RSS for transit/traffic."}
    try:
        body = {
            "origin": {"location": {"latLng": {"latitude": lat, "longitude": lon}}},
            "destination": {"location": {"latLng": {"latitude": lat + 0.025, "longitude": lon + 0.025}}},
            "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_AWARE",
        }
        headers = {
            "X-Goog-Api-Key": maps_key,
            "X-Goog-FieldMask": "routes.duration,routes.staticDuration",
        }
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(GOOGLE_ROUTES_URL, json=body, headers=headers)
            resp.raise_for_status()
            routes = resp.json().get("routes") or []
        if not routes:
            return {"source": "google-maps-routes", "delay_pct": 0, "status": "Normal traffic flow"}
        dur = int(str(routes[0].get("duration", "0s")).rstrip("s") or 0)
        static_dur = int(str(routes[0].get("staticDuration", "0s")).rstrip("s") or 0)
        delay_pct = round(((dur - static_dur) / static_dur) * 100, 1) if static_dur > 0 else 0.0
        status = f"Heavy traffic (+{delay_pct}% delay)" if delay_pct >= 25 else f"Normal traffic ({delay_pct}% delay)"
        return {"source": "google-maps-routes", "delay_pct": delay_pct, "status": status}
    except Exception:
        return {"source": "unavailable", "delay_pct": 0, "status": "Traffic check unavailable"}


async def fetch_live_signals(
    destination: str,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> dict[str, Any]:
    """Fetch live weather, Google News RSS, events, and traffic signals concurrently."""
    city = destination.split(",")[0].strip() or destination
    if lat is None or lon is None:
        matches = await suggest_places(city, count=1)
        if matches:
            lat = matches[0].get("lat")
            lon = matches[0].get("lon")

    weather, news, events, traffic = await asyncio.gather(
        _fetch_weather(city, lat, lon),
        _fetch_google_news(city),
        _fetch_events(city, start_date=start_date, end_date=end_date),
        _fetch_traffic(lat, lon),
    )

    return {
        "city": city,
        "coordinates": {"lat": lat, "lon": lon},
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "weather": weather,
        "news": news,
        "events": events,
        "traffic": traffic,
    }

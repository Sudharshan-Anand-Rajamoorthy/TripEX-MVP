"""
Google Places API Integration Service
Enriches AI-generated activities with real venue data, coordinates, photos, and ratings.
Implements caching to minimize API costs.
"""

import os
import json
import hashlib
import sqlite3
from typing import Optional, Dict, Any, List
from datetime import datetime, timedelta
import httpx

# Google Places API Configuration
from llm_client import _load_env_key

PLACES_NEW_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
PLACES_NEW_BASE = "https://places.googleapis.com/v1"
PLACES_API_BASE = "https://maps.googleapis.com/maps/api/place"
GEOCODING_API_BASE = "https://maps.googleapis.com/maps/api/geocode"

PRICE_LEVEL_MAP = {
    "PRICE_LEVEL_FREE": 0,
    "PRICE_LEVEL_INEXPENSIVE": 1,
    "PRICE_LEVEL_MODERATE": 2,
    "PRICE_LEVEL_EXPENSIVE": 3,
    "PRICE_LEVEL_VERY_EXPENSIVE": 4,
}


def _get_maps_api_key() -> str:
    return _load_env_key("GOOGLE_MAPS_API_KEY") or ""

# Cache TTL - 30 days for place data (venues don't change often)
CACHE_TTL_DAYS = 30

# Database path
from db import DB_PATH


def init_places_cache():
    """Initialize the places cache table in the database."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Places cache - stores resolved venue information
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS places_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        query_hash TEXT UNIQUE NOT NULL,
        query_text TEXT NOT NULL,
        destination TEXT NOT NULL,
        place_id TEXT,
        place_name TEXT,
        formatted_address TEXT,
        lat REAL,
        lon REAL,
        rating REAL,
        user_ratings_total INTEGER,
        price_level INTEGER,
        photo_reference TEXT,
        photo_width INTEGER,
        photo_height INTEGER,
        types TEXT,
        is_resolved INTEGER DEFAULT 1,
        resolution_confidence TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP,
        api_response TEXT
    )
    """)
    
    # Index for fast lookups
    cursor.execute("""
    CREATE INDEX IF NOT EXISTS idx_query_hash ON places_cache(query_hash)
    """)
    
    cursor.execute("""
    CREATE INDEX IF NOT EXISTS idx_destination ON places_cache(destination)
    """)
    
    conn.commit()
    conn.close()


def _generate_query_hash(activity: str, location: str, destination: str) -> str:
    """Generate a unique hash for caching purposes."""
    query_string = f"{activity}|{location}|{destination}".lower().strip()
    return hashlib.md5(query_string.encode()).hexdigest()


def _get_cached_place(query_hash: str) -> Optional[Dict[str, Any]]:
    """Retrieve place data from cache if not expired."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("""
        SELECT * FROM places_cache 
        WHERE query_hash = ? AND (expires_at IS NULL OR expires_at > ?)
    """, (query_hash, datetime.now().isoformat()))
    
    row = cursor.fetchone()
    conn.close()
    
    if not row:
        return None
    
    return {
        "place_id": row["place_id"],
        "name": row["place_name"],
        "formatted_address": row["formatted_address"],
        "lat": row["lat"],
        "lon": row["lon"],
        "rating": row["rating"],
        "user_ratings_total": row["user_ratings_total"],
        "price_level": row["price_level"],
        "photo_reference": row["photo_reference"],
        "photo_width": row["photo_width"],
        "photo_height": row["photo_height"],
        "types": json.loads(row["types"]) if row["types"] else [],
        "is_resolved": bool(row["is_resolved"]),
        "confidence": row["resolution_confidence"],
        "cached": True,
    }


def _save_place_to_cache(
    query_hash: str,
    query_text: str,
    destination: str,
    place_data: Optional[Dict[str, Any]],
    is_resolved: bool,
    confidence: str,
    api_response: Optional[str] = None
) -> None:
    """Save resolved place data to cache."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    expires_at = (datetime.now() + timedelta(days=CACHE_TTL_DAYS)).isoformat()
    
    if place_data:
        cursor.execute("""
            INSERT OR REPLACE INTO places_cache (
                query_hash, query_text, destination, place_id, place_name,
                formatted_address, lat, lon, rating, user_ratings_total,
                price_level, photo_reference, photo_width, photo_height,
                types, is_resolved, resolution_confidence, expires_at, api_response
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            query_hash, query_text, destination,
            place_data.get("place_id"),
            place_data.get("name"),
            place_data.get("formatted_address"),
            place_data.get("lat"),
            place_data.get("lon"),
            place_data.get("rating"),
            place_data.get("user_ratings_total"),
            place_data.get("price_level"),
            place_data.get("photo_reference"),
            place_data.get("photo_width"),
            place_data.get("photo_height"),
            json.dumps(place_data.get("types", [])),
            is_resolved,
            confidence,
            expires_at,
            api_response
        ))
    else:
        # Cache negative result (unresolved)
        cursor.execute("""
            INSERT OR REPLACE INTO places_cache (
                query_hash, query_text, destination, is_resolved,
                resolution_confidence, expires_at, api_response
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            query_hash, query_text, destination, 0, confidence, expires_at, api_response
        ))
    
    conn.commit()
    conn.close()


async def _call_nominatim_fallback(query: str) -> Optional[Dict[str, Any]]:
    """Free OpenStreetMap Nominatim fallback when Google Places is rate-limited (429) or unavailable."""
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/search",
                params={"q": query[:120], "format": "json", "limit": 1, "addressdetails": 1},
                headers={"User-Agent": "TripEX/1.0 (student-travel-planner)"},
            )
            if resp.status_code != 200:
                return None
            items = resp.json() or []
        if not items:
            return None
        item = items[0]
        return {
            "place_id": f"osm-{item.get('osm_id', '')}",
            "name": (item.get("name") or item.get("display_name", "").split(",")[0]).strip(),
            "formatted_address": item.get("display_name", ""),
            "geometry": {
                "location": {
                    "lat": float(item["lat"]),
                    "lng": float(item["lon"]),
                }
            },
            "rating": None,
            "user_ratings_total": None,
            "price_level": None,
            "types": [item.get("type", "point_of_interest")],
            "photos": [],
        }
    except Exception:
        return None


async def _call_places_text_search(query: str, location_bias: Optional[tuple] = None) -> Optional[Dict[str, Any]]:
    """
    Call Google Places API (New) Text Search (places:searchText).
    Normalizes the response into the internal structure expected by enrich_activity.
    """
    api_key = _get_maps_api_key()
    if not api_key:
        print("[Places] No Google Maps API key configured")
        return None

    headers = {
        "X-Goog-Api-Key": api_key,
        "X-Goog-FieldMask": (
            "places.id,places.displayName,places.formattedAddress,"
            "places.location,places.rating,places.userRatingCount,"
            "places.priceLevel,places.photos,places.types"
        ),
    }
    body: Dict[str, Any] = {
        "textQuery": query,
        "maxResultCount": 1,
    }

    if location_bias:
        lat, lon = location_bias
        body["locationBias"] = {
            "circle": {
                "center": {"latitude": lat, "longitude": lon},
                "radius": 50000.0,
            }
        }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            for attempt in range(2):
                response = await client.post(PLACES_NEW_SEARCH_URL, json=body, headers=headers)
                if response.status_code == 429 and attempt == 0:
                    import asyncio
                    await asyncio.sleep(0.8)
                    continue
                response.raise_for_status()
                data = response.json()
                break

        places = data.get("places") or []
        if not places:
            return None

        p = places[0]
        loc = p.get("location") or {}
        photos = p.get("photos") or []
        norm_photos = [
            {
                "photo_reference": ph.get("name"),
                "width": ph.get("widthPx"),
                "height": ph.get("heightPx"),
            }
            for ph in photos
            if ph.get("name")
        ]
        price_raw = p.get("priceLevel")
        return {
            "place_id": p.get("id"),
            "name": (p.get("displayName") or {}).get("text"),
            "formatted_address": p.get("formattedAddress", ""),
            "geometry": {
                "location": {
                    "lat": loc.get("latitude"),
                    "lng": loc.get("longitude"),
                }
            },
            "rating": p.get("rating"),
            "user_ratings_total": p.get("userRatingCount"),
            "price_level": PRICE_LEVEL_MAP.get(price_raw) if isinstance(price_raw, str) else price_raw,
            "types": p.get("types", []),
            "photos": norm_photos,
        }
    except Exception as e:
        print(f"[Places] Error calling Places API (New): {e}")
        return None


async def _validate_location_match(place_result: Dict[str, Any], destination: str) -> tuple[bool, str]:
    """
    Validate that the resolved place is actually in the intended destination.
    Returns (is_valid, confidence_level)
    """
    formatted_address = place_result.get("formatted_address", "").lower()
    destination_lower = destination.lower()
    
    # Extract city name from destination (e.g., "Barcelona, Spain" -> "barcelona")
    dest_city = destination_lower.split(",")[0].strip()
    
    # High confidence: destination is in the address
    if dest_city in formatted_address:
        return True, "high"
    
    # Medium confidence: country matches but city doesn't
    dest_parts = [p.strip() for p in destination_lower.split(",")]
    if len(dest_parts) > 1:
        dest_country = dest_parts[-1]
        if dest_country in formatted_address:
            return True, "medium"
    
    # Low confidence: no clear match
    return False, "low"


def _extract_photo_reference(place_result: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Extract the first photo reference from a place result."""
    photos = place_result.get("photos", [])
    if photos:
        photo = photos[0]
        return {
            "photo_reference": photo.get("photo_reference"),
            "width": photo.get("width"),
            "height": photo.get("height"),
        }
    return None


def get_photo_url(photo_reference: str, max_width: int = 400) -> str:
    """
    Generate a Google Places Photo URL (supports Places API (New) resource names).
    """
    api_key = _get_maps_api_key()
    if not photo_reference or not api_key:
        return ""

    if photo_reference.startswith("places/"):
        return f"{PLACES_NEW_BASE}/{photo_reference}/media?maxWidthPx={max_width}&key={api_key}"
    return f"{PLACES_API_BASE}/photo?maxwidth={max_width}&photo_reference={photo_reference}&key={api_key}"


async def enrich_activity(
    activity_name: str,
    location: str,
    destination: str,
    destination_lat: Optional[float] = None,
    destination_lon: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Enrich an activity with real place data from Google Places API.
    
    Args:
        activity_name: The activity description (e.g., "Visit Sagrada Familia")
        location: Activity location hint (e.g., "Barcelona city center")
        destination: Full destination string (e.g., "Barcelona, Spain")
        destination_lat: Destination latitude for location biasing
        destination_lon: Destination longitude for location biasing
    
    Returns:
        Enriched place data with coordinates, photos, ratings, etc.
    """
    # Generate cache key
    query_hash = _generate_query_hash(activity_name, location, destination)
    
    # Check cache first
    cached = _get_cached_place(query_hash)
    if cached:
        print(f"[Places] Cache hit for: {activity_name}")
        return cached
    
    print(f"[Places] Resolving: {activity_name} in {location}")
    
    # Construct search query - combine activity and destination for better results
    # E.g., "Sagrada Familia Barcelona" instead of just "Sagrada Familia"
    search_query = f"{activity_name} {destination}"[:120]
    
    # Call Places API (New), with Nominatim fallback if rate-limited (429) or empty
    location_bias = (destination_lat, destination_lon) if destination_lat and destination_lon else None
    place_result = await _call_places_text_search(search_query, location_bias)

    if not place_result and location and location.lower() not in search_query.lower():
        place_result = await _call_nominatim_fallback(f"{location}, {destination}")
    if not place_result:
        place_result = await _call_nominatim_fallback(search_query)
    
    if not place_result:
        print(f"[Places] No results for: {activity_name}")
        return {
            "is_resolved": False,
            "confidence": "unresolved",
            "cached": False,
        }
    
    # Validate location match
    is_valid, confidence = await _validate_location_match(place_result, destination)
    
    if not is_valid:
        print(f"[Places] Location mismatch for: {activity_name} - got {place_result.get('formatted_address')}")
        _save_place_to_cache(
            query_hash, activity_name, destination,
            None, False, "location_mismatch", json.dumps(place_result)
        )
        return {
            "is_resolved": False,
            "confidence": "location_mismatch",
            "suggested_address": place_result.get("formatted_address"),
            "cached": False,
        }
    
    # Extract relevant data
    geometry = place_result.get("geometry", {})
    location_data = geometry.get("location", {})
    photo_data = _extract_photo_reference(place_result)
    
    enriched_data = {
        "place_id": place_result.get("place_id"),
        "name": place_result.get("name"),
        "formatted_address": place_result.get("formatted_address"),
        "lat": location_data.get("lat"),
        "lon": location_data.get("lng"),
        "rating": place_result.get("rating"),
        "user_ratings_total": place_result.get("user_ratings_total"),
        "price_level": place_result.get("price_level"),
        "types": place_result.get("types", []),
        "is_resolved": True,
        "confidence": confidence,
        "cached": False,
    }
    
    # Add photo reference if available
    if photo_data:
        enriched_data.update({
            "photo_reference": photo_data["photo_reference"],
            "photo_width": photo_data["width"],
            "photo_height": photo_data["height"],
        })
    
    # Save to cache
    _save_place_to_cache(
        query_hash, activity_name, destination,
        enriched_data, True, confidence,
        json.dumps(place_result)
    )
    
    print(f"[Places] Resolved: {activity_name} -> {enriched_data['name']} ({confidence} confidence)")
    return enriched_data


MAX_PLACES_PER_ITINERARY = 18


async def enrich_itinerary_days(
    days: List[Dict[str, Any]],
    destination: str,
    destination_lat: Optional[float] = None,
    destination_lon: Optional[float] = None,
) -> List[Dict[str, Any]]:
    """
    Enrich activities in an itinerary with place data.
    Caps total unique Google Places lookups per trip (MAX_PLACES_PER_ITINERARY)
    and runs lookups concurrently with a bounded semaphore to control latency & cost.
    """
    import asyncio

    sem = asyncio.Semaphore(1)
    inflight: Dict[str, Any] = {}
    enriched_days = []

    async def _bounded_enrich(act_name: str, loc: str) -> Dict[str, Any]:
        async with sem:
            res = await enrich_activity(act_name, loc, destination, destination_lat, destination_lon)
            await asyncio.sleep(0.2)
            return res

    for day in days:
        day_slots = []
        for activity in day.get("activities", []):
            if activity.get("category") in ["stay", "transit"]:
                day_slots.append((activity, None))
                continue

            q_hash = _generate_query_hash(activity.get("activity", ""), activity.get("location", ""), destination)
            if q_hash not in inflight and len(inflight) >= MAX_PLACES_PER_ITINERARY:
                day_slots.append((activity, None))
                continue

            if q_hash not in inflight:
                inflight[q_hash] = asyncio.create_task(
                    _bounded_enrich(activity.get("activity", ""), activity.get("location", ""))
                )
            day_slots.append((activity, inflight[q_hash]))

        enriched_activities = []
        for activity, task in day_slots:
            if task is None:
                enriched_activities.append({**activity, "place_enriched": False})
                continue
            try:
                place_data = await task
                enriched_activities.append({
                    **activity,
                    "place_data": place_data,
                    "place_enriched": True,
                })
            except Exception as e:
                print(f"[Places] Error enriching activity {activity.get('activity')}: {type(e).__name__}")
                enriched_activities.append({
                    **activity,
                    "place_enriched": False,
                })

        enriched_days.append({
            **day,
            "activities": enriched_activities,
        })

    return enriched_days


def get_cache_stats() -> Dict[str, Any]:
    """Get statistics about the places cache."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) FROM places_cache")
    total = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM places_cache WHERE is_resolved = 1")
    resolved = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM places_cache WHERE expires_at > ?", (datetime.now().isoformat(),))
    valid = cursor.fetchone()[0]
    
    conn.close()
    
    return {
        "total_cached": total,
        "resolved": resolved,
        "unresolved": total - resolved,
        "valid_entries": valid,
        "expired_entries": total - valid,
    }


if __name__ == "__main__":
    # Initialize the cache table
    init_places_cache()
    print("Places cache initialized successfully.")
    
    # Print cache stats
    stats = get_cache_stats()
    print(f"Cache stats: {json.dumps(stats, indent=2)}")

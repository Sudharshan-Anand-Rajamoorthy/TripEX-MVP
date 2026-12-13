"""
Context-Aware Silent Safety Intelligence Engine.
Independently consumes the structured, geocoded itinerary and real-time signals
to verify incidents, match them geospatially against scheduled activities,
distinguish incident severity from itinerary relevance, and recommend
non-destructive rerouting actions.
"""

from datetime import datetime, timezone
import math
import re
from typing import Any, Optional

from places_service import _call_places_text_search, _validate_location_match

OUTDOOR_KEYWORDS = (
    "walk", "walking", "park", "garden", "beach", "canal", "stroll",
    "outdoor", "hiking", "bike", "cycling", "square", "promenade", "tower",
    "ruins", "zoo", "boat", "cruise", "viewpoint",
)
TRANSIT_KEYWORDS = (
    "transit", "bus", "metro", "train", "tram", "trolleybus", "ferry",
    "airport", "station", "shuttle", "day trip",
)

INCIDENT_RULES = [
    ("protest_gathering", "high", ("protest", "strike", "riot", "unrest", "curfew", "evacuation", "lockdown")),
    ("security", "high", ("attack", "shooting", "explosion", "bomb", "security alert", "emergency")),
    ("weather", "high", ("cyclone", "hurricane", "typhoon", "flood", "severe storm", "red alert", "blizzard")),
    ("transit_disruption", "medium", ("transit", "metro", "rail", "train", "bus", "flight", "airport", "road closure", "traffic jam", "gridlock", "diversion")),
    ("accident", "medium", ("accident", "crash", "collision", "derailment", "fire")),
    ("weather", "medium", ("heavy rain", "thunderstorm", "storm", "heatwave", "yellow alert", "warning", "gale")),
    ("public_gathering", "low", ("festival", "marathon", "parade", "concert", "rally", "carnival", "match")),
]


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def _is_outdoor_activity(act: dict[str, Any]) -> bool:
    cat = (act.get("category") or "").lower()
    if cat in ("nature", "beach", "walking"):
        return True
    text = f"{act.get('activity', '')} {act.get('description', '')}".lower()
    return any(k in text for k in OUTDOOR_KEYWORDS)


def _is_transit_sensitive(act: dict[str, Any]) -> bool:
    cat = (act.get("category") or "").lower()
    if cat == "transit":
        return True
    text = f"{act.get('activity', '')} {act.get('location', '')}".lower()
    return any(k in text for k in TRANSIT_KEYWORDS)


def _classify_article(title: str) -> tuple[str, str]:
    lower = title.lower()
    for category, severity, keywords in INCIDENT_RULES:
        if any(k in lower for k in keywords):
            return category, severity
    return "general", "low"


def _flatten_itinerary_activities(itinerary: dict[str, Any]) -> list[dict[str, Any]]:
    flat: list[dict[str, Any]] = []
    for day in itinerary.get("days", []):
        day_num = day.get("day", 1)
        day_date = day.get("date")
        for act in day.get("activities", []):
            pd = act.get("place_data") or {}
            flat.append({
                "day": day_num,
                "date": day_date,
                "time": act.get("time", ""),
                "activity": act.get("activity", ""),
                "location": act.get("location", ""),
                "category": act.get("category", ""),
                "is_outdoor": _is_outdoor_activity(act),
                "is_transit": _is_transit_sensitive(act),
                "lat": pd.get("lat") if pd.get("is_resolved") else None,
                "lon": pd.get("lon") if pd.get("is_resolved") else None,
            })
    return flat


def _nearest_activity(
    inc_lat: Optional[float],
    inc_lon: Optional[float],
    activities: list[dict[str, Any]],
    prefer_outdoor: bool = False,
    prefer_transit: bool = False,
) -> tuple[Optional[dict[str, Any]], Optional[float]]:
    if not activities:
        return None, None

    candidates = activities
    if prefer_outdoor:
        outdoor = [a for a in activities if a["is_outdoor"]]
        if outdoor:
            candidates = outdoor
    elif prefer_transit:
        transit = [a for a in activities if a["is_transit"]]
        if transit:
            candidates = transit

    if inc_lat is not None and inc_lon is not None:
        with_coords = [a for a in candidates if a["lat"] is not None and a["lon"] is not None]
        if with_coords:
            best = min(with_coords, key=lambda a: _haversine_km(inc_lat, inc_lon, a["lat"], a["lon"]))
            dist = _haversine_km(inc_lat, inc_lon, best["lat"], best["lon"])
            return best, dist

    return candidates[0], None


async def _find_indoor_alternative(destination: str, city_lat: Optional[float], city_lon: Optional[float]) -> Optional[dict[str, Any]]:
    """Find a real indoor cultural/museum alternative in the destination using Places API (New)."""
    bias = (city_lat, city_lon) if city_lat is not None and city_lon is not None else None
    result = await _call_places_text_search(f"best indoor museum or art gallery in {destination}", bias)
    if not result:
        return None
    is_valid, _ = await _validate_location_match(result, destination)
    if not is_valid:
        return None
    loc = (result.get("geometry") or {}).get("location") or {}
    return {
        "name": result.get("name"),
        "address": result.get("formatted_address"),
        "lat": loc.get("lat"),
        "lon": loc.get("lng"),
        "rating": result.get("rating"),
    }


async def assess_safety_intelligence(
    itinerary: dict[str, Any],
    live_signals: Optional[dict[str, Any]],
    hazard_mode: str = "live",
) -> dict[str, Any]:
    """
    Independently evaluates real-time signals against the structured itinerary.
    Preserves the original itinerary; returns verified incidents, geospatial distance,
    impact assessment, and non-destructive rerouting recommendations.
    """
    destination = itinerary.get("destination", "")
    activities = _flatten_itinerary_activities(itinerary)
    checked_at = (live_signals or {}).get("checked_at") or datetime.now(timezone.utc).isoformat()
    city_coords = (live_signals or {}).get("coordinates") or {}
    city_lat = city_coords.get("lat")
    city_lon = city_coords.get("lon")

    weather = (live_signals or {}).get("weather") or {}
    news = (live_signals or {}).get("news") or {}
    events_data = (live_signals or {}).get("events") or {}
    traffic = (live_signals or {}).get("traffic") or {}

    # 1. Honest Monitoring Status (never interpret unavailable data as safe)
    data_gaps: list[str] = []
    if hazard_mode != "live":
        monitoring_status = {
            "mode": f"demo:{hazard_mode}",
            "weather": "simulated",
            "incidents": "simulated",
            "gatherings": "simulated",
            "traffic": "simulated",
        }
    else:
        w_src = weather.get("source", "unavailable")
        n_src = news.get("source", "unavailable")
        e_src = events_data.get("source", "not_configured")
        t_src = traffic.get("source", "not_configured")

        if w_src == "unavailable":
            data_gaps.append("Live weather feed unavailable")
        if n_src == "unavailable":
            data_gaps.append("Live news & incident feed unavailable")
        if t_src in ("unavailable", "not_configured"):
            data_gaps.append("Live road traffic API not active (relying on incident news)")

        monitoring_status = {
            "mode": "live",
            "weather": "live" if w_src not in ("unavailable", "not_configured") else w_src,
            "incidents": "live" if n_src not in ("unavailable", "not_configured") else n_src,
            "gatherings": "live" if e_src not in ("unavailable", "not_configured") else e_src,
            "traffic": "live" if t_src not in ("unavailable", "not_configured") else t_src,
        }

    verified_incidents: list[dict[str, Any]] = []
    itinerary_impacts: list[dict[str, Any]] = []
    recommended_actions: list[dict[str, Any]] = []

    # 2. Evaluate Weather Condition
    weather_is_hazard = bool(weather.get("is_hazard")) or hazard_mode == "weather"
    if weather_is_hazard:
        outdoor_acts = [a for a in activities if a["is_outdoor"]]
        relevance = "high" if outdoor_acts else "low"
        severity = "medium"
        target_act = outdoor_acts[0] if outdoor_acts else (activities[0] if activities else None)
        dist_km = 0.0 if target_act else None

        inc = {
            "id": "weather-active",
            "category": "weather",
            "title": weather.get("summary") or "Adverse weather conditions detected",
            "severity": severity,
            "itinerary_relevance": relevance,
            "source": weather.get("source", "open-meteo"),
            "published_at": checked_at,
            "url": None,
            "affected_activity": target_act["activity"] if target_act else None,
            "affected_day": target_act["day"] if target_act else None,
            "affected_time": target_act["time"] if target_act else None,
            "distance_km": dist_km,
            "geo_scope": "city_wide",
        }
        verified_incidents.append(inc)

        if outdoor_acts and target_act:
            itinerary_impacts.append({
                "incident_id": inc["id"],
                "day": target_act["day"],
                "time": target_act["time"],
                "activity": target_act["activity"],
                "impact_level": "high",
                "reason": f"Outdoor activity exposed to {weather.get('condition', 'adverse weather')}.",
            })
            alt = await _find_indoor_alternative(destination, city_lat, city_lon)
            if alt and alt.get("name"):
                recommended_actions.append({
                    "id": f"reroute-{target_act['day']}-{target_act['time']}",
                    "day": target_act["day"],
                    "time": target_act["time"],
                    "original_activity": target_act["activity"],
                    "recommended_activity": alt["name"],
                    "recommended_location": alt.get("address") or destination,
                    "reason": f"Indoor alternative recommended due to {weather.get('condition', 'weather')}.",
                    "route_advice": "Verified indoor venue in the same city; original itinerary preserved until approved.",
                    "distance_km": _haversine_km(target_act["lat"], target_act["lon"], alt["lat"], alt["lon"])
                    if target_act["lat"] and alt.get("lat") else None,
                    "auto_applied": False,
                })

    # 3. Evaluate Traffic / Transit Conditions
    delay_pct = float(traffic.get("delay_pct") or 0.0)
    if delay_pct >= 25.0 or hazard_mode == "transit":
        transit_acts = [a for a in activities if a["is_transit"]]
        relevance = "high" if (transit_acts or delay_pct >= 40.0) else "moderate"
        target_act = transit_acts[0] if transit_acts else (activities[0] if activities else None)
        inc = {
            "id": "traffic-active",
            "category": "transit_disruption",
            "title": traffic.get("status") or "Significant transit/traffic disruption",
            "severity": "high" if delay_pct >= 40.0 else "medium",
            "itinerary_relevance": relevance,
            "source": traffic.get("source", "google-maps-routes"),
            "published_at": checked_at,
            "url": None,
            "affected_activity": target_act["activity"] if target_act else None,
            "affected_day": target_act["day"] if target_act else None,
            "affected_time": target_act["time"] if target_act else None,
            "distance_km": 0.0 if target_act else None,
            "geo_scope": "city_wide",
        }
        verified_incidents.append(inc)
        if target_act:
            itinerary_impacts.append({
                "incident_id": inc["id"],
                "day": target_act["day"],
                "time": target_act["time"],
                "activity": target_act["activity"],
                "impact_level": relevance,
                "reason": "Expected transit or road congestion along scheduled route.",
            })
            recommended_actions.append({
                "id": f"transit-advice-{target_act['day']}",
                "day": target_act["day"],
                "time": target_act["time"],
                "original_activity": target_act["activity"],
                "recommended_activity": f"Walk / Bike Alternative to {target_act['location'] or destination}",
                "recommended_location": target_act["location"] or destination,
                "reason": traffic.get("status") or "Transit disruption detected.",
                "route_advice": "Leave 20 minutes earlier or switch to walking/e-bike for short city-center hops.",
                "distance_km": None,
                "auto_applied": False,
            })

    # 4. Evaluate Verified News Articles (Incident Extraction + Geospatial Matching)
    for idx, art in enumerate(news.get("articles") or []):
        title = art.get("title", "")
        cat, sev = _classify_article(title)
        if cat == "general":
            continue  # Ignore non-safety/non-travel general news

        nearest, dist_km = _nearest_activity(
            city_lat,
            city_lon,
            activities,
            prefer_outdoor=(cat == "weather"),
            prefer_transit=(cat in ("transit_disruption", "accident")),
        )

        # Relevance depends on both category and proximity/exposure
        if sev == "high" and (dist_km is None or dist_km <= 5.0):
            relevance = "high"
        elif sev == "medium" and (dist_km is None or dist_km <= 3.0):
            relevance = "moderate"
        else:
            relevance = "low"

        inc = {
            "id": f"news-{idx}",
            "category": cat,
            "title": title,
            "severity": sev,
            "itinerary_relevance": relevance,
            "source": art.get("source", "Google News"),
            "published_at": art.get("published_at") or checked_at,
            "url": art.get("url"),
            "affected_activity": nearest["activity"] if nearest else None,
            "affected_day": nearest["day"] if nearest else None,
            "affected_time": nearest["time"] if nearest else None,
            "distance_km": dist_km,
            "geo_scope": "city_wide",
        }
        verified_incidents.append(inc)

        if relevance in ("high", "moderate") and nearest:
            itinerary_impacts.append({
                "incident_id": inc["id"],
                "day": nearest["day"],
                "time": nearest["time"],
                "activity": nearest["activity"],
                "impact_level": relevance,
                "reason": f"Reported {cat.replace('_', ' ')} in {destination.split(',')[0]} ({art.get('source', 'News')}).",
            })

    # 5. Evaluate Ticketmaster / Public Gatherings
    for idx, ev in enumerate(events_data.get("events") or []):
        nearest, dist_km = _nearest_activity(ev.get("lat") or city_lat, ev.get("lon") or city_lon, activities)
        relevance = "moderate" if (dist_km is not None and dist_km <= 1.5) else "low"
        verified_incidents.append({
            "id": f"event-{idx}",
            "category": "public_gathering",
            "title": f"{ev.get('name')} ({ev.get('date') or 'Upcoming'})",
            "severity": "low",
            "itinerary_relevance": relevance,
            "source": "Ticketmaster",
            "published_at": checked_at,
            "url": None,
            "affected_activity": nearest["activity"] if nearest else None,
            "affected_day": nearest["day"] if nearest else None,
            "affected_time": nearest["time"] if nearest else None,
            "distance_km": dist_km,
            "geo_scope": "venue_specific" if ev.get("lat") else "city_wide",
        })

    # 6. Determine Primary State (All Clear / Attention Required / Action Recommended)
    has_high_impact = any(imp.get("impact_level") == "high" for imp in itinerary_impacts) or len(recommended_actions) > 0
    has_moderate_impact = any(imp.get("impact_level") == "moderate" for imp in itinerary_impacts)
    core_feeds_missing = (
        monitoring_status["weather"] == "unavailable" or monitoring_status["incidents"] == "unavailable"
    )

    if has_high_impact:
        status = "action_recommended"
        status_label = "Action Recommended"
    elif has_moderate_impact or core_feeds_missing or verified_incidents:
        status = "attention_required"
        status_label = "Attention Required"
    else:
        status = "all_clear"
        status_label = "All Clear"

    # Build backwards-compatible alerts list ONLY for meaningful disruptions
    meaningful_alerts = [
        {
            "id": inc["id"],
            "type": inc["category"],
            "title": inc["title"],
            "message": f"Source: {inc['source']} · Relevance: {inc['itinerary_relevance'].title()}"
            + (f" · Nearest stop: {inc['affected_activity']}" if inc.get("affected_activity") else ""),
            "severity": inc["severity"],
        }
        for inc in verified_incidents
        if inc["itinerary_relevance"] in ("high", "moderate")
    ]

    top_headline = (
        verified_incidents[0]["title"]
        if verified_incidents
        else (
            (news.get("headlines") or [None])[0]
            or ("Core feeds unavailable; cannot verify local incidents." if core_feeds_missing else f"No active safety incidents reported for {destination}.")
        )
    )

    return {
        "status": status,
        "status_label": status_label,
        "last_updated": checked_at,
        "monitoring_status": monitoring_status,
        "data_gaps": data_gaps,
        "conditions": {
            "weather": weather.get("summary") or "Unavailable",
            "weather_source": weather.get("source", "unavailable"),
            "incidents_count": len([i for i in verified_incidents if i["category"] not in ("weather", "public_gathering")]),
            "gatherings_count": len([i for i in verified_incidents if i["category"] == "public_gathering"]),
            "traffic": traffic.get("status") or "Unavailable",
        },
        "verified_incidents": verified_incidents,
        "itinerary_impacts": itinerary_impacts,
        "recommended_actions": recommended_actions,
        # Backwards-compatible fields
        "sentiment_summary": f"{status_label} · {len(verified_incidents)} verified signal(s), {len(itinerary_impacts)} itinerary impact(s)",
        "news_headline": top_headline,
        "alerts": meaningful_alerts,
        "applied_modifications": [],  # Original itinerary preserved until user approves
        "weather_description": weather.get("condition"),
        "temperature": weather.get("temp_c"),
    }

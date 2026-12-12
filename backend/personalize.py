"""Rewrite local Kaunas templates so dates, party, and interests change the days."""

from datetime import datetime, timedelta
from typing import Optional


PARTY_PACE = {
    "solo": "Your own pace. One thing to linger on, and evenings you can skip.",
    "couple": "Fewer stops, longer meals, walks that are not a march.",
    "family": "Shorter blocks, a real break, and an early dinner.",
    "friends": "A fuller day, shared tables, and a late slot when you want nightlife.",
    "other": "A balanced pace you can bend to whoever is actually coming.",
}

INTEREST_LABELS = {
    "history": "History & old towns",
    "food": "Food & markets",
    "museums": "Museums & art",
    "walking": "Walking tours",
    "nature": "Nature & day trips",
    "nightlife": "Nightlife",
    "shopping": "Shopping",
    "beaches": "Beaches",
    "other": "Other",
}


def city_of(destination: str) -> str:
    city = (destination or "the city").split(",")[0].strip()
    return city or "the city"


def parse_date(value):
    if not value:
        return None
    try:
        return datetime.strptime(str(value), "%Y-%m-%d")
    except ValueError:
        return None


def _dated(dt: datetime) -> str:
    return f"{dt.strftime('%a')} {dt.day} {dt.strftime('%b')}"


def seasonal_stop(city: str, dt: datetime, day_index: int) -> dict:
    when = _dated(dt)
    month = dt.month
    weekend = dt.weekday() >= 5

    if month == 12 and dt.day < 24:
        options = [
            {
                "category": "food",
                "activity": f"{city} Christmas market",
                "location": f"{city} main square",
                "description": f"Running on {when}. Lights, stalls, and a hot drink — the December reason to be in the square after dark.",
            },
            {
                "category": "history",
                "activity": "Advent concert in the old town",
                "location": f"{city} historic center",
                "description": f"A dated stop for {when}, while the Christmas season is actually on.",
            },
            {
                "category": "walking",
                "activity": "Evening lights walk",
                "location": f"{city} old town",
                "description": f"Sunset is early on {when}. The walk is the plan: windows, the square, no ticket.",
            },
        ]
        return options[day_index % len(options)]

    if month == 12:
        return {
            "category": "history",
            "activity": "Quiet Christmas in the old town",
            "location": f"{city} historic center",
            "description": f"{when} sits on the holiday. Keep the day short and close to where you sleep.",
        }

    if month in (6, 7, 8):
        options = [
            {
                "category": "nature",
                "activity": "Late sunset outside",
                "location": f"A viewpoint or the water in {city}",
                "description": f"{when} stays light late. The evening is part of the plan.",
            },
            {
                "category": "food",
                "activity": "Summer evening outside" if not weekend else "Summer weekend stalls",
                "location": f"{city} main square",
                "description": f"Peak season on {when}. One outdoor evening beats three indoor tickets.",
            },
            {
                "category": "beaches",
                "activity": "Water when it's actually warm",
                "location": f"The nearest swim spot to {city}",
                "description": f"{when} is in the swim season. Give it a real block of the day.",
            },
        ]
        return options[day_index % len(options)]

    if month in (4, 5, 9):
        return {
            "category": "walking" if month != 9 else "nature",
            "activity": "Long-light walk" if month != 9 else "Autumn color walk",
            "location": f"Parks and streets around {city}",
            "description": f"Timed for {when}. Use the daylight outside, and move indoors once it's dark.",
        }

    if month in (1, 2):
        return {
            "category": "food",
            "activity": "Winter food hall",
            "location": f"{city} market hall",
            "description": f"The warm plan for {when}. Eat inside and let that be the afternoon.",
        }

    if month in (3, 4):
        return {
            "category": "food",
            "activity": "First outdoor market of the season" if not weekend else "Weekend spring market",
            "location": f"{city} market square",
            "description": f"{when} is early outdoor season. Stalls are back before the terraces are.",
        }

    return {
        "category": "food",
        "activity": "Lights-on food stop",
        "location": f"{city} market hall",
        "description": f"On {when} it is dark by late afternoon. A long indoor meal is the seasonal plan.",
    }


def beach_stop(city: str, dt: datetime) -> dict:
    when = _dated(dt)
    if dt.month in (6, 7, 8):
        return {
            "category": "beaches",
            "activity": "Beach afternoon",
            "location": f"The swim spot nearest {city}",
            "description": f"{when} is warm enough. Don't stack a museum behind the water.",
        }
    if dt.month in (5, 9):
        return {
            "category": "beaches",
            "activity": "Coast walk, not a swim",
            "location": f"The waterfront at {city}",
            "description": f"{when} is shoulder season. Walk the water and leave swimming for summer.",
        }
    return {
        "category": "beaches",
        "activity": "Winter waterfront",
        "location": f"The seafront or river at {city}",
        "description": f"You asked for beaches. On {when} that means wind and a warm drink, not a swim.",
    }


def interest_stop(interest: str, city: str, dt: datetime, party: str, note: str) -> dict:
    when = _dated(dt)
    weekend = dt.weekday() >= 5
    if interest == "history":
        return {
            "category": "history",
            "activity": "Old town, in short loops" if party == "family" else "Old town without a rush",
            "location": f"{city} historic center",
            "description": f"The oldest streets, sized for {when}. Leave when you've had enough.",
        }
    if interest == "food":
        return {
            "category": "food",
            "activity": f"The {when} market" if weekend else "Market hall",
            "location": f"{city} market",
            "description": f"Eat here on {when} instead of booking a restaurant.",
        }
    if interest == "museums":
        return {
            "category": "museums",
            "activity": "One gallery, slowly" if party == "solo" else "One museum, not three",
            "location": f"{city} museum quarter",
            "description": f"One exhibition on {when}, then back outside.",
        }
    if interest == "walking":
        return {
            "category": "walking",
            "activity": "A slow walk for two" if party == "couple" else "A walking loop",
            "location": f"{city} center",
            "description": f"No tickets. On {when} the route is the activity.",
        }
    if interest == "nature":
        return {
            "category": "nature",
            "activity": "Out of the center",
            "location": f"A park or viewpoint near {city}",
            "description": f"A few hours of green on {when}. Don't pair it with a late museum.",
        }
    if interest == "shopping":
        return {
            "category": "shopping",
            "activity": "Weekend stalls and makers" if weekend else "Independent shops",
            "location": f"{city} shopping streets",
            "description": f"{'Go in the morning before stalls pack up.' if weekend else 'Browsing, not a mall.'} Set for {when}.",
        }
    if interest == "beaches":
        return beach_stop(city, dt)
    if interest == "other":
        custom = (note or "").strip()
        return {
            "category": "other",
            "activity": custom or "Open time",
            "location": city,
            "description": f"You asked for this on {when}: {custom}." if custom else f"Nothing booked on {when}, on purpose.",
        }
    return {
        "category": "walking",
        "activity": "Time in the center",
        "location": f"{city} center",
        "description": f"A loose block on {when}.",
    }


def _hour(time_str: str) -> int:
    try:
        return int(str(time_str).split(":")[0])
    except (TypeError, ValueError):
        return 12


def _kind(activity: dict) -> str:
    name = str(activity.get("activity", "")).lower()
    if "rerouted" in name:
        return "locked"
    if any(word in name for word in ("hostel", "stay", "lodging", "checkout", "room")):
        return "stay"
    if any(word in name for word in ("transit", "trolley", "scooter", "bus")):
        return "move"
    if any(word in name for word in ("lunch", "pizza")):
        return "lunch"
    if any(word in name for word in ("coffee", "cafe", "café")):
        return "pause"
    if any(word in name for word in ("dinner", "shake", "bar")):
        return "evening"
    hour = _hour(activity.get("time", "12:00"))
    if hour < 12:
        return "morning"
    if hour < 17:
        return "afternoon"
    return "evening"


def _apply(activity: dict, content: dict, time_value: Optional[str] = None) -> None:
    activity["activity"] = content["activity"]
    activity["location"] = content["location"]
    activity["description"] = content["description"]
    activity["category"] = content["category"]
    if time_value:
        activity["time"] = time_value


def personalize_days(days: list, input_data: dict) -> list:
    """Relabel activities using the requested dates, party, and interests. Costs stay put."""
    if not days:
        return days

    party = input_data.get("travel_party") or "solo"
    if party not in PARTY_PACE:
        party = "other"
    interests = [item for item in (input_data.get("interests") or []) if item in INTEREST_LABELS]
    note = input_data.get("interests_note") or ""
    party_note = (input_data.get("travel_party_note") or "").strip()
    city = city_of(input_data.get("destination", ""))
    start = parse_date(input_data.get("start_date"))
    wants_night = "nightlife" in interests
    pool = [item for item in interests if item != "nightlife"] or ["history", "food", "walking"]

    stay = {
        "solo": ("A quiet room", "Your own door. The morning starts when you want it to."),
        "couple": ("A small stay for two", "Somewhere to come back to between a long lunch and a slow walk."),
        "family": ("A family room", "Room to reset. The day includes a real break."),
        "friends": ("One shared stay", "Everybody in the same place so the group doesn't split before dinner."),
        "other": ("A flexible base", party_note and f"Traveling as: {party_note}." or "A central base with a balanced pace."),
    }[party]

    move = {
        "family": ("One short ride, then walk", "A single hop, then stay in that neighborhood."),
        "friends": ("Day tickets, then you're on foot", "Cover the far stop together. Everything else stays walkable."),
        "couple": ("Walk, unless the stop is far", "The center is on foot."),
        "solo": ("Mostly walking", "You set the route. One ride is enough."),
        "other": ("Mostly walking", "One ride if a stop sits outside the center."),
    }[party]

    for index, day in enumerate(days):
        current = start + timedelta(days=index) if start else None
        if current:
            day["date"] = current.strftime("%Y-%m-%d")
        when = _dated(current) if current else f"Day {index + 1}"
        primary_id = pool[index % len(pool)]
        seasonal = seasonal_stop(city, current, index) if current else interest_stop(primary_id, city, datetime.now(), party, note)
        primary = interest_stop(primary_id, city, current or datetime.now(), party, note)
        afternoon = seasonal if seasonal["activity"] != primary["activity"] else interest_stop(pool[(index + 1) % len(pool)], city, current or datetime.now(), party, note)
        day["focus"] = (
            f"{when} · {party} pace. The day leans on {INTEREST_LABELS.get(primary_id, primary_id).lower()}, "
            f"and {afternoon['activity']} is the stop that belongs to this date."
        )

        times = {
            "family": {"stay": "08:00", "move": "09:00", "morning": "10:00", "lunch": "12:15", "afternoon": "14:15", "pause": "16:00", "evening": "17:30"},
            "couple": {"stay": "09:00", "move": "10:15", "morning": "11:00", "lunch": "13:30", "afternoon": "16:00", "pause": "18:00", "evening": "20:00"},
            "friends": {"stay": "09:30", "move": "10:20", "morning": "11:00", "lunch": "13:30", "afternoon": "16:00", "pause": "18:30", "evening": "21:00" if wants_night else "19:30"},
            "solo": {"stay": "08:30", "move": "09:30", "morning": "10:15", "lunch": "13:00", "afternoon": "15:30", "pause": "17:30", "evening": "20:30" if wants_night else "18:45"},
            "other": {"stay": "09:00", "move": "09:45", "morning": "10:30", "lunch": "13:00", "afternoon": "15:30", "pause": "17:30", "evening": "19:00"},
        }[party]
        evening_time = times["evening"]
        if party == "family" and wants_night:
            evening = {
                "category": "nightlife",
                "activity": "Early evening lights",
                "location": f"{city} center",
                "description": f"You picked nightlife. For a family on {when} that means lights and an early table, not a bar street.",
            }
        elif wants_night and party == "friends":
            evening = {
                "category": "nightlife",
                "activity": "Dinner and the late street",
                "location": f"{city} evening streets",
                "description": f"The group evening on {when}. Eat together, then stay out in one area.",
            }
        elif wants_night and party == "solo":
            evening = {
                "category": "nightlife",
                "activity": "A seat at the bar",
                "location": f"{city} evening streets",
                "description": f"Only if you want company on {when}.",
            }
        elif wants_night and party == "couple":
            evening = {
                "category": "nightlife",
                "activity": "Dinner, then one bar",
                "location": f"{city} center",
                "description": f"A table first on {when}, then a single place after.",
            }
        elif party == "couple":
            evening = {
                "category": "food",
                "activity": "Dinner you don't rush",
                "location": f"{city} center",
                "description": "The evening is the meal. No second plan stacked behind it.",
            }
        elif party == "friends":
            evening = {
                "category": "food",
                "activity": "Group dinner",
                "location": f"{city} center",
                "description": f"The table is the evening on {when}.",
            }
        elif party == "family":
            evening = {
                "category": "food",
                "activity": "Early dinner",
                "location": f"{city} center",
                "description": "Dinner while the kitchen is still calm. The day ends here.",
            }
        else:
            evening = {
                "category": "food",
                "activity": "Dinner",
                "location": f"{city} center",
                "description": "Close the day near where you're sleeping. Easy to drop if you're tired.",
            }

        lunch = {
            "category": "food",
            "activity": "A long lunch" if party == "couple" else ("An early, easy lunch" if party == "family" else ("A shared table" if party == "friends" else "Lunch when you're hungry")),
            "location": f"{city} center",
            "description": "This meal is part of the pace, not a gap between sights.",
        }
        pause = {
            "family": {
                "category": "other",
                "activity": "The afternoon break",
                "location": f"{city}",
                "description": "This block is the rest. No new sight.",
            },
            "couple": {
                "category": "food",
                "activity": "A long coffee",
                "location": f"{city} center",
                "description": "Nothing ticketed. The afternoon is allowed to be just this.",
            },
            "friends": {
                "category": "food",
                "activity": "Regroup",
                "location": f"A cafe in {city}",
                "description": "Everyone back in one place before the evening.",
            },
            "solo": {
                "category": "food",
                "activity": "A cafe, if you want it",
                "location": f"{city} center",
                "description": "Optional on purpose.",
            },
            "other": {
                "category": "food",
                "activity": "A pause",
                "location": f"{city} center",
                "description": "Space before dinner.",
            },
        }[party]

        seen = set()
        for activity in day.get("activities", []):
            kind = _kind(activity)
            if kind in seen or kind == "locked":
                if kind != "locked" and "category" not in activity:
                    activity["category"] = "other"
                continue
            seen.add(kind)
            if kind == "stay":
                _apply(activity, {"category": "stay", "activity": stay[0], "location": f"{city} center", "description": stay[1]}, times["stay"])
            elif kind == "move":
                _apply(activity, {"category": "transit", "activity": move[0], "location": f"{city} transit", "description": move[1]}, times["move"])
            elif kind == "morning":
                _apply(activity, primary, times["morning"])
            elif kind == "lunch":
                _apply(activity, lunch, times["lunch"])
            elif kind == "afternoon":
                _apply(activity, afternoon, times["afternoon"])
            elif kind == "pause":
                _apply(activity, pause, times["pause"])
            elif kind == "evening":
                _apply(activity, evening, evening_time)

    return days


def trip_context(input_data: dict) -> dict:
    party = input_data.get("travel_party") or "solo"
    if party not in PARTY_PACE:
        party = "other"
    return {
        "start_date": input_data.get("start_date"),
        "end_date": input_data.get("end_date"),
        "travel_party": party,
        "travel_party_note": input_data.get("travel_party_note") or "",
        "interests": input_data.get("interests") or [],
        "interests_note": input_data.get("interests_note") or "",
        "pace_label": PARTY_PACE[party],
    }


def stamp_day_dates(days: list, start_date: Optional[str]) -> None:
    start = parse_date(start_date)
    if not start:
        return
    for index, day in enumerate(days):
        day["date"] = (start + timedelta(days=index)).strftime("%Y-%m-%d")

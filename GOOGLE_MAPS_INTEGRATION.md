# Google Maps Platform Integration - TripEX

## Overview

TripEX now integrates with **Google Maps Platform** and **Google Places API** to provide:
- ✅ Real venue data with verified coordinates
- ✅ Venue photos, ratings, and reviews
- ✅ Accurate mapping with Google Maps
- ✅ Smart caching to minimize API costs
- ✅ TripAdvisor-style enriched activity cards

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     USER ENTERS PROMPT                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
         ┌─────────────────────────┐
         │   Gemini LLM Generates  │
         │   AI Itinerary          │
         └────────────┬─────────────┘
                      │
                      ▼
         ┌─────────────────────────┐
         │  Places Enrichment      │
         │  Service (Backend)      │
         │  • Query Cache First    │
         │  • Call Places API      │
         │  • Validate Locations   │
         │  • Extract Photos       │
         │  • Cache Results        │
         └────────────┬─────────────┘
                      │
                      ▼
         ┌─────────────────────────┐
         │  Enhanced Itinerary     │
         │  with Place Data        │
         └────────────┬─────────────┘
                      │
                      ▼
         ┌─────────────────────────┐
         │   Frontend Renders      │
         │   • Google Maps         │
         │   • Enriched Cards      │
         │   • Venue Photos        │
         │   • Ratings & Reviews   │
         └─────────────────────────┘
```

## Setup Instructions

### 1. Google Cloud Console Setup

1. **Create a Google Cloud Project**
   - Go to https://console.cloud.google.com/
   - Create new project: "TripEX-Production"

2. **Enable Required APIs**
   ```
   - Maps JavaScript API
   - Places API (New)
   - Geocoding API
   ```

3. **Create API Keys**

   **Backend Key (Server-Side)**:
   - Go to APIs & Services → Credentials
   - Create API Key → Name: "TripEX-Backend-Key"
   - Restrict by IP address (your server IP)
   - Enable ONLY: Places API, Geocoding API
   - Copy key to `backend/.env` as `GOOGLE_MAPS_API_KEY`

   **Frontend Key (Browser-Side)**:
   - Create API Key → Name: "TripEX-Frontend-Key"
   - Restrict by HTTP referrer:
     ```
     http://localhost:5174/*
     https://yourdomain.com/*
     ```
   - Enable ONLY: Maps JavaScript API
   - Copy key to `frontend/.env` as `VITE_GOOGLE_MAPS_API_KEY`

### 2. Backend Configuration

**File**: `backend/.env`
```bash
# Gemini API
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.5-flash-lite

# Google Maps (Server-Side)
GOOGLE_MAPS_API_KEY=your_backend_key_here
```

**Initialize Database**:
```bash
cd backend
python db.py
python places_service.py
```

This creates the `places_cache` table for storing resolved venue data.

### 3. Frontend Configuration

**File**: `frontend/.env`
```bash
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=your_frontend_key_here
```

### 4. Install Dependencies

No new dependencies needed! The integration uses:
- **Backend**: `httpx` (already installed)
- **Frontend**: Google Maps loaded via CDN

## Cost Optimization Strategy

### Free Monthly Allowances (2024)

| API | SKU | Free Quota | Cost After Free |
|-----|-----|------------|-----------------|
| Maps JavaScript API | Map Load | None | $7/1000 loads |
| Places API | Text Search (Basic) | $200 credit | $17/1000 requests |
| Places API | Photos | $200 credit | $7/1000 requests |
| Geocoding API | Requests | $200 credit | $5/1000 requests |

**$200/month free credit** = ~11,000 place searches or ~28,000 photos

### Caching Strategy

**What We Cache**:
- Place ID, name, address
- Coordinates (lat/lon)
- Ratings and review counts
- Price level
- Photo references (not the images themselves)
- Venue types

**Cache Duration**: 30 days

**Cache Hits**: After initial resolution, subsequent requests are FREE

**Example**:
```
1st user searches "Barcelona, Sagrada Familia" → API Call ($0.017)
Next 1000 users → Cache Hit (FREE)
```

### Cost per Itinerary

**Average 5-day trip with 25 activities**:
- Initial generation: ~25 place searches = $0.42
- Photo loading: ~25 photos = $0.17
- **Total first time**: ~$0.60/itinerary
- **Cached**: $0.00/itinerary

**Break-even**: After ~330 unique itineraries/month, you stay within free tier

### API Call Reduction Techniques

1. **Text Search (Basic)** instead of New Text Search
   - Saves 47% per request ($17 vs $32)

2. **Deduplication**
   - Hash query before API call
   - Skip if recently cached

3. **Validation**
   - Only cache successful resolutions
   - Cache negative results to avoid retries

4. **Photo References**
   - Store reference, not image
   - Load photo on-demand via proxy
   - Use `maxwidth` instead of `maxheight` (cheaper)

5. **Batch Processing**
   - Process all activities in parallel
   - Single DB transaction per itinerary

6. **Frontend Lazy Loading**
   - Maps load on scroll
   - Photos load on viewport entry

## Database Schema

### `places_cache` Table

```sql
CREATE TABLE places_cache (
    id INTEGER PRIMARY KEY,
    query_hash TEXT UNIQUE NOT NULL,        -- MD5 hash for fast lookup
    query_text TEXT NOT NULL,               -- Original activity name
    destination TEXT NOT NULL,              -- City name
    place_id TEXT,                          -- Google Place ID
    place_name TEXT,                        -- Resolved venue name
    formatted_address TEXT,                 -- Full address
    lat REAL,                               -- Latitude
    lon REAL,                               -- Longitude
    rating REAL,                            -- Google rating (0-5)
    user_ratings_total INTEGER,             -- Number of reviews
    price_level INTEGER,                    -- Price (1-4)
    photo_reference TEXT,                   -- Photo API reference
    photo_width INTEGER,
    photo_height INTEGER,
    types TEXT,                             -- JSON array of types
    is_resolved INTEGER DEFAULT 1,          -- 1=found, 0=not found
    resolution_confidence TEXT,             -- high, medium, low
    created_at TIMESTAMP,
    expires_at TIMESTAMP,                   -- Auto-expire after 30 days
    api_response TEXT                       -- Full API response (debugging)
);

CREATE INDEX idx_query_hash ON places_cache(query_hash);
CREATE INDEX idx_destination ON places_cache(destination);
```

## API Endpoints

### Backend

#### `POST /api/itinerary`
Generates AI itinerary with enriched place data.

**Response includes**:
```json
{
  "itinerary": {
    "days": [
      {
        "day": 1,
        "activities": [
          {
            "activity": "Visit Sagrada Familia",
            "location": "Barcelona city center",
            "time": "10:00",
            "student_cost": 15.0,
            "place_enriched": true,
            "place_data": {
              "place_id": "ChIJi2...actual_id",
              "name": "Basílica de la Sagrada Família",
              "formatted_address": "...",
              "lat": 41.4036,
              "lon": 2.1744,
              "rating": 4.7,
              "user_ratings_total": 285000,
              "price_level": 2,
              "photo_reference": "AeJbb3...",
              "is_resolved": true,
              "confidence": "high",
              "cached": false
            }
          }
        ]
      }
    ]
  }
}
```

#### `GET /api/places/photo?ref={photo_ref}&maxwidth=400`
Proxies Google Places photos securely (hides backend API key).

#### `GET /api/places/cache-stats`
Returns cache statistics:
```json
{
  "total_cached": 1247,
  "resolved": 1189,
  "unresolved": 58,
  "valid_entries": 1180,
  "expired_entries": 67
}
```

## Frontend Components

### `GoogleMapView.tsx`
Interactive Google Map with:
- Dark theme matching TripEX design
- Numbered markers for activities
- Hover sync with activity cards
- Info windows with venue details
- Auto-fit bounds to show all markers
- Graceful fallback if API key missing

### `EnrichedActivityCard.tsx`
Enhanced activity cards with:
- Venue photos (if available)
- Google ratings and review counts
- Price level indicators
- Verified addresses
- Confidence badges
- Unresolved location warnings
- Cache hit indicators
- Student savings highlights

### `ItineraryWithMap.tsx`
Side-by-side layout with:
- Day switcher tabs
- Activity timeline (left)
- Google Map (right, sticky)
- Hover synchronization
- Day summaries

## Validation & Confidence Levels

### Location Matching

**High Confidence**:
- Destination city name appears in resolved address
- Example: "Sagrada Familia" → "Barcelona, Spain" ✅

**Medium Confidence**:
- Country matches but city doesn't
- Example: "Local Market" → "Madrid, Spain" (expected Barcelona)

**Low Confidence**:
- No geographic match
- Fallback to unresolved

### Unresolved Activities

Activities that can't be mapped show:
- ⚠️ Warning badge on card
- Not plotted on map
- Fallback to AI-provided location text

**Common causes**:
- Generic activity names ("Breakfast", "Free time")
- Fictional/non-existent venues
- Very local/small venues not in Google database

## Security Best Practices

### API Key Restrictions

**Backend Key**:
```
✅ IP Address Restriction
✅ API Restrictions (Places, Geocoding only)
❌ No HTTP Referrer (server-to-server)
```

**Frontend Key**:
```
✅ HTTP Referrer Restriction
✅ API Restrictions (Maps JavaScript only)
❌ No IP restriction (varies by user)
```

### Key Rotation

Rotate keys every 90 days:
1. Create new key with same restrictions
2. Update `.env` files
3. Test thoroughly
4. Delete old key after 24h grace period

### Monitoring

Track usage in Google Cloud Console:
- APIs & Services → Dashboard
- Set up billing alerts at $50, $100, $150
- Monitor for unusual spikes (potential key leak)

## Testing

### Manual Testing

1. **Start services**:
```bash
# Backend
cd backend
python main.py

# Frontend
cd frontend
npm run dev
```

2. **Test prompt**:
```
Plan a 5-day trip to Barcelona with €300 budget. 
I love history, museums, and food. I have an ISIC card.
```

3. **Verify**:
- ✅ Map loads with Google branding
- ✅ Activity cards show venue photos
- ✅ Ratings and addresses visible
- ✅ Markers appear in correct locations
- ✅ Hover highlights sync between card and map
- ✅ No console errors

### Cache Testing

```bash
# Check cache stats
curl http://localhost:8000/api/places/cache-stats

# Second request should be instant (cached)
# Check backend logs for "[Places] Cache hit"
```

### Error Handling

Test these scenarios:
1. **Missing API key**: Shows fallback message
2. **Invalid key**: Map error with helpful text
3. **Quota exceeded**: Logs error, continues without enrichment
4. **Unresolved place**: Shows warning, still displays activity
5. **Network error**: Graceful degradation

## Troubleshooting

### "Map not loading"

**Check**:
1. `VITE_GOOGLE_MAPS_API_KEY` set in `frontend/.env`
2. Key has Maps JavaScript API enabled
3. HTTP referrer restrictions include your domain
4. Browser console for specific error
5. No ad-blocker blocking Google scripts

### "No places found"

**Check**:
1. `GOOGLE_MAPS_API_KEY` set in `backend/.env`
2. Key has Places API enabled
3. Backend logs show API calls
4. Database has `places_cache` table
5. Activity names are specific enough

### "Photos not loading"

**Check**:
1. Backend proxy endpoint working: `/api/places/photo`
2. Photo references exist in database
3. Backend key has Places API enabled
4. CORS headers allow image loading
5. Check browser Network tab for 404s

### "High API costs"

**Actions**:
1. Check cache hit rate: `/api/places/cache-stats`
2. Look for duplicate queries (fix hash function)
3. Increase cache TTL to 60 days
4. Add query deduplication
5. Implement request rate limiting

## Monitoring & Analytics

### Key Metrics

Track these in your database:
```sql
-- Cache hit rate
SELECT 
    COUNT(*) as total_requests,
    SUM(CASE WHEN cached = 1 THEN 1 ELSE 0 END) as cache_hits,
    ROUND(SUM(CASE WHEN cached = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) as hit_rate
FROM places_enrichment_logs;

-- Unresolved rate
SELECT 
    COUNT(*) as total_activities,
    SUM(CASE WHEN is_resolved = 0 THEN 1 ELSE 0 END) as unresolved,
    ROUND(SUM(CASE WHEN is_resolved = 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) as unresolved_rate
FROM places_cache;

-- Top cached destinations
SELECT destination, COUNT(*) as cached_places
FROM places_cache
WHERE is_resolved = 1
GROUP BY destination
ORDER BY cached_places DESC
LIMIT 10;
```

### Google Cloud Monitoring

Set up alerts for:
- API quota approaching 80%
- Unusual traffic spikes
- Error rate > 5%
- Latency > 2 seconds

## Production Deployment

### Environment Variables

**Backend**:
```bash
export GEMINI_API_KEY="production_gemini_key"
export GOOGLE_MAPS_API_KEY="production_backend_key"
```

**Frontend**:
```bash
# .env.production
VITE_API_URL=https://api.tripex.com
VITE_GOOGLE_MAPS_API_KEY=production_frontend_key
```

### Database Migration

```bash
# Production database upgrade
cd backend
python db.py  # Creates places_cache table

# Optional: Import existing cache from development
sqlite3 tripex.db ".dump places_cache" | sqlite3 production.db
```

### CDN Configuration

For photo performance, consider:
1. Cloudflare Image Resizing
2. CDN caching with 30-day TTL
3. WebP conversion for smaller sizes

### Scaling Considerations

**When to optimize**:
- > 10,000 itineraries/month
- Cache hit rate < 70%
- API costs > $100/month

**Optimization strategies**:
1. Redis for hot cache
2. Batch geocoding jobs
3. Pre-populate popular destinations
4. Implement request coalescing
5. Use Datastore or Firestore for cache

## Future Enhancements

1. **Route visualization**: Draw lines between activities
2. **Travel time estimates**: Google Directions API
3. **Street View integration**: Preview venues
4. **Reviews summary**: Extract top reviews
5. **Availability checking**: Check opening hours
6. **Booking links**: Deep links to reservation systems
7. **Multi-city routes**: Optimize travel between cities
8. **AR navigation**: Google AR Navigation integration

## Support

For issues:
- Check logs: `backend/logs/places_service.log`
- Review cache stats: `/api/places/cache-stats`
- Google Cloud Console: Check API quotas
- GitHub Issues: Report bugs with logs

## License

Google Maps Platform Terms of Service apply:
https://cloud.google.com/maps-platform/terms

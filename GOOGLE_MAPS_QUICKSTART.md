# Google Maps Integration - Quick Start Guide

## 🚀 5-Minute Setup

### Step 1: Get Google Maps API Keys (5 min)

1. Go to https://console.cloud.google.com/
2. Create a new project: "TripEX"
3. Enable these APIs:
   - **Maps JavaScript API**
   - **Places API (New)**
4. Create TWO API keys:

**Backend Key**:
   - Name: "TripEX-Backend"
   - Restrict by: **API** (enable Places API only)
   - Copy this key

**Frontend Key**:
   - Name: "TripEX-Frontend"  
   - Restrict by: **HTTP referrer** (add `http://localhost:5174/*`)
   - Restrict by: **API** (enable Maps JavaScript API only)
   - Copy this key

### Step 2: Configure Backend

Create `backend/.env`:
```bash
GEMINI_API_KEY=your_gemini_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GOOGLE_MAPS_API_KEY=your_backend_key_here
```

### Step 3: Configure Frontend

Create `frontend/.env`:
```bash
VITE_API_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=your_frontend_key_here
```

### Step 4: Initialize Database

```bash
cd backend
python db.py
python places_service.py
```

### Step 5: Start Services

**Terminal 1 - Backend**:
```bash
cd backend
python main.py
```

**Terminal 2 - Frontend**:
```bash
cd frontend
npm run dev
```

### Step 6: Test

1. Open http://localhost:5174/
2. Enter prompt: "Plan a 5-day trip to Barcelona with €300 budget"
3. Click "Generate"
4. ✅ You should see:
   - Google Map with markers
   - Activity cards with photos
   - Ratings and addresses

## ✨ What You Get

**Before (Old Map)**:
- Random circular markers
- No real locations
- No venue photos
- No ratings

**After (Google Maps)**:
- ✅ Real verified venues
- ✅ Actual coordinates
- ✅ Venue photos from Google
- ✅ Ratings & review counts
- ✅ Verified addresses
- ✅ Interactive map with info windows

## 💰 Cost Optimization

**Free Tier**: $200/month Google Cloud credit

**What it covers**:
- ~11,000 place searches
- ~28,000 venue photos
- Unlimited map loads (with credit)

**Caching**: After first search, subsequent requests are FREE
- "Sagrada Familia" searched once → cached forever
- 1000 users see same place → 0 additional cost

**Expected cost**: ~$0.60 per unique itinerary first time, $0.00 cached

## 🐛 Troubleshooting

### Map not loading?
- Check `VITE_GOOGLE_MAPS_API_KEY` in `frontend/.env`
- Verify key has "Maps JavaScript API" enabled
- Check HTTP referrer includes `http://localhost:5174/*`

### No venue data?
- Check `GOOGLE_MAPS_API_KEY` in `backend/.env`
- Verify key has "Places API" enabled
- Check backend console for errors
- Run `python places_service.py` to test

### Photos not showing?
- Check backend logs for photo proxy errors
- Verify `/api/places/photo` endpoint works
- Test: `curl http://localhost:8000/api/places/cache-stats`

## 📊 Monitor Usage

Check cache effectiveness:
```bash
curl http://localhost:8000/api/places/cache-stats
```

Should show high cache hit rate after initial usage.

## 🔒 Security

**Backend key**: Never expose in frontend code
**Frontend key**: OK to expose, but restrict by HTTP referrer
**Rate limiting**: Implement if going to production

## 📚 Full Documentation

See `GOOGLE_MAPS_INTEGRATION.md` for:
- Complete architecture
- Cost optimization strategies
- Production deployment
- Monitoring & analytics
- Troubleshooting guide

## ✅ Success Checklist

- [ ] Both API keys created and restricted
- [ ] Backend `.env` configured
- [ ] Frontend `.env` configured  
- [ ] Database initialized
- [ ] Both services running
- [ ] Map loads in browser
- [ ] Activity cards show photos
- [ ] Markers appear on map
- [ ] Hover sync works
- [ ] No console errors

## 🆘 Support

If stuck:
1. Check browser console (F12)
2. Check backend logs
3. Test API keys in Cloud Console
4. Review `GOOGLE_MAPS_INTEGRATION.md`
5. Check database: `sqlite3 backend/tripex.db "SELECT COUNT(*) FROM places_cache;"`

## 🎉 You're Done!

Your TripEX now has TripAdvisor-style enriched itineraries with real venue data!

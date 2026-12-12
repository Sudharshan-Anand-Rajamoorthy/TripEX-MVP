# Search Input Fix - Debugging Guide

## Issue
Users reported they cannot type in the destination search box or see autocomplete suggestions.

## Changes Made

### 1. Fixed Typo in Backend (`backend/llm_client.py`)
- **Fixed**: `simport asyncio` → `import asyncio`
- This was preventing the backend from starting at all

### 2. Removed Form-Level Key Handler
- **Removed**: Form-level `onKeyDown` that was blocking Enter key globally
- **Why**: This could have been interfering with normal text input
- **New approach**: Only block Enter key directly in the search input itself

### 3. Enhanced Search Input with Debugging
Added explicit logging and attributes:
```tsx
<input
  id="destination-search"
  name="destination-search"
  type="text"
  value={searchQuery}
  autoFocus={step === 0}
  onFocus={() => console.log('🔍 Search input focused')}
  onChange={(e) => {
    console.log('⌨️ Search input changed:', e.target.value);
    setSearchQuery(e.target.value);
    // ... rest of logic
  }}
  onKeyDown={(e) => {
    console.log('⌨️ Search input key:', e.key);
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
    }
  }}
  className="relative z-20 w-full ..."
/>
```

### 4. Added Z-Index Protection
- Added explicit z-index values to prevent any overlay issues
- Search icon: `z-10`, Input field: `z-20`, Suggestions dropdown: `z-30`

## How to Test

### 1. Start Both Services

**Frontend** (should auto-refresh if dev server is running):
```bash
cd frontend
npm run dev
# Running on http://localhost:5174/
```

**Backend**:
```bash
cd backend
python main.py
# Running on http://127.0.0.1:8000
```

### 2. Open Browser
Navigate to: `http://localhost:5174/`

### 3. Test Search Functionality
1. **Click on the search input** at the top of Step 1 (Cities)
2. **Type a city name** like "Paris" or "Barcelona"
3. **Check browser console** (F12 → Console tab) for logs:
   - `🔍 Search input focused` - Should appear when you click the input
   - `⌨️ Search input changed: P` - Should appear as you type each letter
   - `⌨️ Search input key: p` - Should show each key press

### 4. Expected Behavior
- ✅ You should be able to type freely in the search box
- ✅ After typing 2+ characters, autocomplete suggestions should appear
- ✅ Clicking a suggestion should populate the destination card below
- ✅ You should be able to add multiple destinations using "+ Add another city"
- ✅ Pressing Enter in the search box should NOT submit the form

### 5. If Still Not Working

**Check 1: Backend API**
```bash
# Test the places API directly
curl "http://localhost:8000/api/places/suggest?q=Paris"
```
Should return JSON with suggestions.

**Check 2: Browser Console Errors**
- Open F12 → Console tab
- Look for any red error messages
- Check Network tab → Filter by "suggest" to see if API calls are being made

**Check 3: React DevTools**
- Install React Developer Tools browser extension
- Check if `searchQuery` state is updating when you type
- Check if `suggestions` array is being populated

**Check 4: CSS/Z-Index Issues**
- In browser DevTools, right-click the search input → Inspect
- Check computed styles - look for `pointer-events: none` or low z-index
- Try clicking the input while keeping DevTools open

**Check 5: Form Conflicts**
- Temporarily disable any browser extensions (especially form fillers)
- Try in incognito/private mode
- Try a different browser

## Technical Details

### API Endpoint
- **URL**: `http://localhost:8000/api/places/suggest?q={query}`
- **Response Format**:
```json
{
  "suggestions": [
    {
      "label": "Paris, France",
      "name": "Paris",
      "region": "Île-de-France Region",
      "country": "France",
      "lat": 48.85341,
      "lon": 2.3488
    }
  ]
}
```

### State Flow
1. User types → `onChange` fires → `setSearchQuery(value)`
2. `useEffect` watches `searchQuery` → debounces for 250ms
3. API call made → `setSuggestions(results)`
4. `showSuggestions && suggestions.length > 0` → dropdown appears
5. User clicks suggestion → `selectPlace()` → updates destination

### Key Prevention Strategy
- **Form level**: No key handler (removed)
- **Input level**: Only prevents Enter from bubbling up
- **Other inputs**: No special handling needed

## Ports Reference
- **Frontend Dev**: http://localhost:5174/
- **Backend API**: http://localhost:8000
- **Places API**: http://localhost:8000/api/places/suggest
- **Itinerary API**: http://localhost:8000/api/itinerary/generate

## Build Status
✅ Frontend builds successfully: `npm run build`
✅ Backend starts without errors: `python main.py`
✅ Places API responds correctly: tested with curl

## Next Steps If Issue Persists
1. Check browser console for specific error messages
2. Verify network tab shows API calls are being made
3. Test input element directly in DevTools console:
   ```javascript
   document.getElementById('destination-search').focus();
   document.getElementById('destination-search').value = 'test';
   ```
4. Check if any parent component is preventing state updates
5. Temporarily simplify the component to isolate the issue

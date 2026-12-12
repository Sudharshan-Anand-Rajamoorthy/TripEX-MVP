# Quick Start - Multi-City TripEX

## What Changed?

✅ **Fixed**: Auto-generation (budget now on step 2, not final step)
✅ **Added**: Multi-city support (add Barcelona + Madrid + Valencia)
✅ **Improved**: AI is smarter (better prompt, more realistic)

## 5-Step Form (New)

```
1. CITIES              2. SCHEDULE & BUDGET   3. WHO           4. INTERESTS      5. REVIEW
   Add destinations       Set dates/budget       Travel party     What you like      Final check
   (Barcelona,            per destination        (solo/couple/    (history/food/    before build
    Madrid, etc)          (3 days+2 days)        family/friends)  museums/etc)
```

## How to Use

### Step 1: Add Cities
1. Search for first city (Barcelona)
2. Click "Add another city"
3. Search for second city (Madrid)
4. Repeat for more cities

### Step 2: Schedule & Budget
1. Click each city card to edit dates
2. Choose flexible duration (1 day, 1 week) or exact dates
3. Slide budget bar (€50-€500 per person)
4. See total trip days update automatically

### Steps 3-5: Same as Before
- Choose travel party
- Select interests
- Review and build

## Why This is Better

| Old | New |
|-----|-----|
| Budget on final step | Budget on step 2 |
| One city only | Multiple cities |
| Generic AI prompts | Smart AI with context |
| Auto-submit risk | Zero submit risk |

## Testing

```bash
# Terminal 1 - Backend
cd backend
python main.py

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Then:
1. Open http://localhost:5173
2. Add Barcelona → Madrid
3. Set Barcelona 3 days, Madrid 2 days
4. Set budget €100
5. Fill rest of form
6. Click "Build my adventure" on step 5
7. See multi-city itinerary

## What You'll See

**New UI**:
```
Step 1 (Cities):
  ┌─────────────────────┬──────────────┐
  │ Barcelona card      │ Map preview  │
  │ [+ Add another]     │ 2 cities     │
  │ Madrid card         │              │
  └─────────────────────┴──────────────┘

Step 2 (Schedule & Budget):
  Timeline:
    Barcelona → 3 days
    Madrid    → 2 days
    Total:      5 days
  
  Budget: [===●====] €100
```

## AI Improvements

Old itinerary might say:
```
"Visit Sagrada Familia, €10"
```

New itinerary says:
```
"Visit Sagrada Familia, €17 (€14 with ISIC)
 Historical masterpiece, 2-3 hours, photography allowed.
 Free walking tour included for context."
```

## No Breaking Changes

- Same backend
- Same map
- Same safety checks
- Same discounts system
- Just better UX + smarter AI

## Common Issues

**"Can't add more than one city"**
- After adding first city, search bar appears
- Click "Add another city" button (green, dashed border)

**"Budget keeps resetting"**
- It's on step 2 now (not step 5)
- Try not using browser back button, use form "Back" button

**"Form submitting automatically"**
- Should NOT happen anymore
- Budget is mid-form, can't trigger submit
- Only submit button appears on step 5

## Questions?

See `MULTI_CITY_UPDATE.md` for full details.


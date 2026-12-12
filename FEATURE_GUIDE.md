# TripEX MVP V1.0 - Feature User Guide

## Feature 1: Manual Build Trigger

### What Changed
The itinerary no longer builds automatically. Users control when generation starts.

### User Flow
```
1. Fill out all trip details (destination, dates, party, interests, budget)
2. Review all settings on the final step
3. Click "Build my itinerary" button
4. Wait for generation to complete
```

### Benefits
- ✅ Time to review settings before committing to generation
- ✅ Avoid wasted API calls for exploratory planning
- ✅ Clear control over when processing starts
- ✅ Better feedback with loading states

### Screenshots of UI
- **Final Step**: Budget slider, ISIC toggle, safety check dropdown, then the big green "Build my itinerary" button

---

## Feature 2: Flexible Duration Dates

### What Changed
Users can now choose trip duration in two ways:

#### Mode 1: Flexible Duration (Default)
Quick buttons for common trip lengths:
- 1 day
- 2 days
- 3 days
- 1 week (7 days)
- 10 days

#### Mode 2: Exact Dates
Traditional calendar picker for specific start/end dates. Click "Exact dates" button to switch modes.

### How It Works
1. **In Flexible Mode**:
   - Click your desired duration button
   - Pick a start date from the calendar
   - End date is automatically calculated
   - Example: Select "1 week" + start date "Dec 15" → ends "Dec 21"

2. **In Exact Mode**:
   - Click "Exact dates" button
   - Pick start date
   - Pick end date (must be on or after start)
   - Both fields visible

### Benefits
- ✅ Faster date entry for spontaneous trips
- ✅ No calculation needed ("I'm going for a week")
- ✅ Still supports exact planning when needed
- ✅ Shows trip length and season info immediately

### UI Elements
- **Duration Buttons**: Arranged horizontally, highlighted when selected
- **Date Input**: Single "Start date" for flexible mode, two for exact mode
- **Summary Box**: Shows final count and season hint

---

## Feature 3: Enhanced Safety Backbone UI

### What Changed
The safety section now combines text, icons, and visual indicators for quick understanding.

### New Visual Elements

#### Weather Card
```
┌─────────────────────────────┐
│ WEATHER                     │
│ 18°  Rainy                  │
│          [🌧️ icon]         │
└─────────────────────────────┘
```
- Shows temperature at a glance
- Icon indicates condition (sun, clouds, rain, wind)
- Brief description underneath

#### News Scan Card
```
┌─────────────────────────────┐
│ LATEST NEWS SCAN            │
│ "Rain is expected in city.  │
│  Outdoor stops move indoors" │
│ Sentiment: Positive         │
└─────────────────────────────┘
```
- Current threat assessment
- Sentiment summary
- News headline excerpt

#### Alert Display
If hazards detected:
```
⚠️ Rain on the outdoor stop
The open-air plan moves indoors. Meals and 
the evening stay put.
```

#### Rerouting Actions
```
╔═══════════════════════════════════════╗
║ Autonomous Rerouting Applied          ║
║ ↻ Rerouted activity:                  ║
║   ~~Historic square visit~~ → Modern  ║
║   gallery tour                        ║
║   Reason: Rain disruption             ║
╚═══════════════════════════════════════╝
```

### Key Improvements
- ✅ Visual weather representation (icons + temp)
- ✅ Concise news headline instead of long paragraphs
- ✅ Sentiment indicators at a glance
- ✅ Clear before/after for rerouted activities
- ✅ Responsive grid layout (stacked on mobile)

### Information Hierarchy
1. **At a glance**: Weather icon + temperature, Headline
2. **On second look**: Full descriptions, sentiment
3. **If needed**: Detailed alert messages and rerouting reasons

---

## Feature 4: 2D Trip Map Visualization

### What It Shows
An interactive map visualization of your entire trip at a glance.

### Map Components

#### Center (Destination)
- Purple marker with pulsing animation
- Your main destination city name at the top
- Represents your base location

#### Day Nodes
- Arranged in a circle around the destination
- Each day gets a numbered node (1, 2, 3... etc)
- Connected to center with lines
- Currently selected day highlighted in cyan/blue
- Other days in neutral gray

#### Visual Elements
- Geographic grid background for depth
- Lines showing connections between days
- Color coding for active day (cyan) vs inactive (gray)
- Legend at bottom showing context

### How to Use
1. **At a glance**: See how many days you're staying (number of nodes)
2. **Day tracking**: Click on day numbers in the itinerary to see them highlighted on the map
3. **Context**: Understand the geographic relationship between your different days
4. **Planning**: Visualize if you're staying in one place or moving around

### Map Legend
```
Day 3 highlighted • 7 days total • Center: Barcelona
```
Shows:
- Currently selected day
- Total trip duration
- Destination name

### What's NOT on the Map (MVP Version)
- Actual coordinates
- Travel routes between days
- Activity locations
- Real geography
- These are planned for future versions

### Benefits
- ✅ Quick visual understanding of trip spread
- ✅ See active day context immediately
- ✅ Responsive scaling for all screen sizes
- ✅ No external dependencies (pure SVG)
- ✅ Instant rendering

---

## User Workflow Example

### Scenario: Planning a 1-week trip to Barcelona

#### Step 1: Where
- Input: "Barcelona"
- See suggestions dropdown
- Select "Barcelona, Spain"

#### Step 2: When (NEW!)
- Click "1 week" button
- Pick "December 15, 2024" as start date
- System calculates end as "December 21, 2024"
- See: "7 days in Barcelona | December in Barcelona: Christmas markets..."

#### Step 3: Who
- Select "Friends"
- Skip custom note

#### Step 4: What
- Select: "History", "Food", "Nightlife"
- Skip "other"

#### Step 5: Budget
- Drag slider to €80/day
- Toggle "ISIC / ESN card on"
- Select "Live check"
- **NEW: Click "Build my itinerary" button** ← Manual trigger!

#### Generation
- Loading bar appears with status
- Takes 2-3 seconds

#### Results Screen
- **NEW: See interactive 2D map** showing 7 days arranged around Barcelona
- TripItinerary with daily breakdown
- **NEW: Enhanced Safety Backbone** with weather icon (sunny ☀️ 18°) and news headline
- Visual Journey player
- Monetization offers

---

## Quick Reference

### Date Flexibility Options
| Option | Use Case | Input Needed |
|--------|----------|--------------|
| 1 day | Quick city visit | Start date only |
| 2 days | Weekend trip | Start date only |
| 3 days | Long weekend | Start date only |
| 1 week | Standard vacation | Start date only |
| 10 days | Extended trip | Start date only |
| Exact dates | Specific planning | Start + End date |

### Weather Icons (Safety Backbone)
| Icon | Meaning | Rerouting |
|------|---------|-----------|
| ☀️ | Sunny | No changes |
| ☁️ | Cloudy | Possibly some indoor options |
| 🌧️ | Rainy | Outdoor stops moved indoors |
| 💨 | Windy | May suggest covered activities |

### Map Color Legend
| Color | Meaning |
|-------|---------|
| Purple (pulsing) | Destination center |
| Cyan/Blue | Currently selected day |
| Gray | Other days |
| Light grid | Background depth |

---

## Tips for Best Experience

1. **Mobile**: Tap duration buttons, then scroll down to see calculated end date
2. **Desktop**: Use keyboard to navigate between form fields
3. **Map**: Hover over day nodes to see day numbers (future enhancement)
4. **Safety**: Check weather card first to understand conditions
5. **Weather**: Cold weather (blue snow icon) affects indoor recommendations

---

## Common Questions

**Q: Can I change the trip after building?**
A: Yes! Click "Edit plan" button to go back and modify settings.

**Q: Why does the map show days in a circle?**
A: It visualizes that all activities radiate from your destination as the base.

**Q: What if I need an exact date I can't pick with buttons?**
A: Click "Exact dates" button to switch to calendar mode.

**Q: Does weather affect my itinerary?**
A: Yes! Rainy weather automatically reroutes outdoor activities indoors.

**Q: Is the map showing real geography?**
A: Not in this MVP. It's a conceptual visualization. Real coordinates coming soon!

---

## Keyboard Shortcuts (Coming Soon)

- `D` - Toggle date mode (flexible ↔ exact)
- `B` - Focus build button
- `M` - Jump to map
- `S` - Jump to safety section

*Note: These will be added in a future update*


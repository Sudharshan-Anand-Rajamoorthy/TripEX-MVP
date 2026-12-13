export type TravelParty = 'solo' | 'couple' | 'family' | 'friends' | 'other';

export interface TripRequest {
  destination: string;
  budget: number;
  duration: number;
  has_isic: boolean;
  simulate_hazard: string;
  lat?: number;
  lon?: number;
  start_date: string;
  end_date: string;
  travel_party: TravelParty;
  travel_party_note?: string;
  interests: string[];
  interests_note?: string;
  user_prompt?: string;
}

export interface Activity {
  time: string;
  activity: string;
  location: string;
  mainstream_cost: number;
  student_cost: number;
  description: string;
  category?: string;
  is_flexible?: boolean;
}

export interface ItineraryDay {
  day: number;
  date?: string;
  focus?: string;
  mainstream_cost: number;
  student_cost: number;
  activities: Activity[];
}

export interface Financials {
  total_mainstream_cost: number;
  total_student_cost: number;
  savings_value: number;
  savings_percentage: number;
}

export interface Itinerary {
  destination: string;
  duration: number;
  budget_limit: number;
  has_isic: boolean;
  start_date?: string;
  end_date?: string;
  travel_party?: string;
  travel_party_note?: string;
  interests?: string[];
  interests_note?: string;
  pace_label?: string;
  days: ItineraryDay[];
  financials: Financials;
  erasmus_perks: { partner: string; discount_desc: string; criteria: string }[];
}

export interface SafetyIncident {
  id: string;
  category: string;
  title: string;
  severity: string;
  itinerary_relevance: string;
  source: string;
  published_at?: string;
  url?: string | null;
  affected_activity?: string | null;
  affected_day?: number | null;
  affected_time?: string | null;
  distance_km?: number | null;
  geo_scope?: string;
}

export interface SafetyImpact {
  incident_id: string;
  day: number;
  time: string;
  activity: string;
  impact_level: string;
  reason: string;
}

export interface SafetyRecommendation {
  id: string;
  day: number;
  time: string;
  original_activity: string;
  recommended_activity: string;
  recommended_location: string;
  reason: string;
  route_advice?: string;
  distance_km?: number | null;
  auto_applied?: boolean;
}

export interface SafetyBackbone {
  status?: 'all_clear' | 'attention_required' | 'action_recommended';
  status_label?: string;
  last_updated?: string;
  monitoring_status?: {
    mode: string;
    weather: string;
    incidents: string;
    gatherings: string;
    traffic: string;
  };
  data_gaps?: string[];
  conditions?: {
    weather: string;
    weather_source?: string;
    incidents_count: number;
    gatherings_count: number;
    traffic: string;
  };
  verified_incidents?: SafetyIncident[];
  itinerary_impacts?: SafetyImpact[];
  recommended_actions?: SafetyRecommendation[];
  sentiment_summary: string;
  news_headline: string;
  alerts: { id: string; type: string; title: string; message: string; severity: string }[];
  applied_modifications: { original: string; rerouted_to: string; reason: string }[];
  weather_icon?: string;
  weather_description?: string;
  temperature?: number;
}

export interface ItineraryResponse {
  itinerary: Itinerary;
  visual_journey: {
    video_path: string;
    overlays: { time_seconds: number; title: string; subtitle: string; cost: string; saving: string }[];
  };
  safety_backbone: SafetyBackbone;
  monetization: {
    tier: string;
    show_ads: boolean;
    unlocked_features?: string[];
    ads: { id: string; title: string; content: string; action_url: string; image_url: string }[];
  };
}

export const PARTIES: { id: TravelParty; label: string; pace: string }[] = [
  {
    id: 'solo',
    label: 'Solo',
    pace: 'Your own pace. One thing to linger on, and evenings you can skip.',
  },
  {
    id: 'couple',
    label: 'Couple',
    pace: 'Fewer stops, longer meals, walks that are not a march.',
  },
  {
    id: 'family',
    label: 'Family',
    pace: 'Shorter blocks, a real break, and an early dinner. Nightlife becomes an early evening.',
  },
  {
    id: 'friends',
    label: 'Friends',
    pace: 'A fuller day, shared tables, and a late slot when you want nightlife.',
  },
  {
    id: 'other',
    label: 'Other',
    pace: 'A balanced pace you can bend to whoever is actually coming.',
  },
];

export const INTERESTS: { id: string; label: string }[] = [
  { id: 'history', label: 'History & old towns' },
  { id: 'food', label: 'Food & markets' },
  { id: 'museums', label: 'Museums & art' },
  { id: 'walking', label: 'Walking tours' },
  { id: 'nature', label: 'Nature & day trips' },
  { id: 'nightlife', label: 'Nightlife' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'beaches', label: 'Beaches' },
  { id: 'other', label: 'Other' },
];

export function cityOf(destination: string): string {
  const city = destination.split(',')[0]?.trim();
  return city || 'the city';
}

export function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function toISODate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function tripLength(start: string, end: string): number | null {
  if (!start || !end) return null;
  const ms = parseISODate(end).getTime() - parseISODate(start).getTime();
  const days = Math.round(ms / 86400000) + 1;
  if (!Number.isFinite(days)) return null;
  return days;
}

export function formatDay(iso: string, withYear = false): string {
  return parseISODate(iso).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
  });
}

export function partyMeta(id: string) {
  return PARTIES.find((party) => party.id === id) ?? PARTIES[0];
}

export function interestLabel(id: string): string {
  return INTERESTS.find((item) => item.id === id)?.label ?? id;
}

export function seasonHint(startIso: string, destination: string): string {
  const city = cityOf(destination);
  const month = parseISODate(startIso).getMonth();
  const hints = [
    `January in ${city}: short days, winter streets, and indoor food halls set the pace.`,
    `February in ${city}: still winter. Plan on lights, markets, and one warm room a day.`,
    `March in ${city}: the city is just opening up. Markets return before the terraces do.`,
    `April in ${city}: blossom and longer afternoons. Outdoor time is back, swimming is not.`,
    `May in ${city}: long light and outdoor season. Parks and late walks earn a place on the plan.`,
    `June in ${city}: late sunsets. Evenings can stay outside, and the water is finally worth it.`,
    `July in ${city}: peak summer. Festivals, long lunches outside, and beach time if you want it.`,
    `August in ${city}: high summer and busy evenings. Book the one thing you care about, wander the rest.`,
    `September in ${city}: harvest markets and milder walking weather. Days are still long enough.`,
    `October in ${city}: autumn color, earlier dark. Mornings outdoors, evenings indoors.`,
    `November in ${city}: lights come on mid-afternoon. Cozy food beats another museum marathon.`,
    `December in ${city}: Christmas markets, early sunsets, and evening lights shape the days.`,
  ];
  return hints[month] ?? hints[0];
}

interface Blueprint {
  activity: string;
  location: string;
  description: string;
  category: string;
  mainstream: number;
  outdoor?: boolean;
}

function dated(date: Date): string {
  return formatDay(toISODate(date));
}

function seasonalStop(city: string, date: Date, dayIndex: number): Blueprint {
  const month = date.getMonth();
  const day = date.getDate();
  const when = dated(date);
  const weekend = date.getDay() === 0 || date.getDay() === 6;

  const pick = (options: Blueprint[]) => options[dayIndex % options.length];

  if (month === 11 && day < 24) {
    return pick([
      {
        category: 'food',
        outdoor: true,
        mainstream: 9,
        activity: `${city} Christmas market`,
        location: `${city} main square`,
        description: `Running on ${when}. Lights, stalls, and a mug of something hot — this is the December reason to be in the square after dark.`,
      },
      {
        category: 'history',
        outdoor: false,
        mainstream: 6,
        activity: `Advent concert in the old town`,
        location: `${city} historic center`,
        description: `A dated stop for ${when}, while the Christmas season is actually on. One hour, then back to the lights outside.`,
      },
      {
        category: 'walking',
        outdoor: true,
        mainstream: 0,
        activity: `Evening lights walk`,
        location: `${city} old town`,
        description: `Sunset is early on ${when}. The walk is the plan: shop windows, the square, and nowhere you need a ticket.`,
      },
    ]);
  }

  if (month === 11) {
    return {
      category: 'history',
      outdoor: false,
      mainstream: 0,
      activity: `Quiet Christmas in the old town`,
      location: `${city} historic center`,
      description: `${when} sits on the holiday itself. Streets are softer and a lot of kitchens are closed — keep the day short and close to where you sleep.`,
    };
  }

  if (month === 0 && day <= 6) {
    return {
      category: 'walking',
      outdoor: true,
      mainstream: 0,
      activity: `New Year streets`,
      location: `${city} center`,
      description: `${when} is still the holiday week. Lights are up, hours are odd, and a slow walk beats a packed museum.`,
    };
  }

  if (month <= 1) {
    return pick([
      {
        category: 'food',
        outdoor: false,
        mainstream: 11,
        activity: `Winter food hall`,
        location: `${city} market hall`,
        description: `The warm plan for ${when}. Eat inside, stay longer than you meant to, and treat it as the afternoon's main event.`,
      },
      {
        category: 'museums',
        outdoor: false,
        mainstream: 8,
        activity: `A museum while it's dark outside`,
        location: `${city} museum quarter`,
        description: `Daylight is short on ${when}. This is the indoor stop that earns its place in winter, not a filler.`,
      },
    ]);
  }

  if (month === 2 || month === 3) {
    return pick([
      {
        category: 'food',
        outdoor: true,
        mainstream: 8,
        activity: weekend ? `Weekend spring market` : `First outdoor market of the season`,
        location: `${city} market square`,
        description: `${when} is early in the outdoor season. Stalls are back before the terraces are. Go before the lunch rush.`,
      },
      {
        category: 'nature',
        outdoor: true,
        mainstream: 0,
        activity: `Blossom or riverside walk`,
        location: `A green edge of ${city}`,
        description: `Timed for ${when}, when the city starts opening up. Keep it to a few hours, not a hike.`,
      },
    ]);
  }

  if (month === 4 || month === 8) {
    return pick([
      {
        category: 'walking',
        outdoor: true,
        mainstream: 0,
        activity: `Long-light neighborhood walk`,
        location: `${city} center to the river`,
        description: `On ${when} you still have a real afternoon. Use it outside. Museums can wait for a wetter day.`,
      },
      {
        category: 'food',
        outdoor: true,
        mainstream: 10,
        activity: weekend ? `Weekend producers' market` : `Outdoor lunch season`,
        location: `${city} market`,
        description: `This is the right week for eating outside in ${city}. ${when} is mild enough to linger.`,
      },
    ]);
  }

  if (month >= 5 && month <= 7) {
    return pick([
      {
        category: 'nature',
        outdoor: true,
        mainstream: 0,
        activity: `Late sunset outside`,
        location: `A viewpoint or the water in ${city}`,
        description: `${when} stays light late. The evening is part of the plan, not an afterthought after dinner.`,
      },
      {
        category: 'food',
        outdoor: true,
        mainstream: 12,
        activity: weekend ? `Summer weekend festival stalls` : `Open-air evening`,
        location: `${city} festival grounds or main square`,
        description: `Peak season on ${when}. One outdoor evening beats three indoor tickets.`,
      },
      {
        category: 'beaches',
        outdoor: true,
        mainstream: 0,
        activity: `Water when it's actually warm`,
        location: `The nearest swim spot to ${city}`,
        description: `${when} is in the swim season. Give it a real block of the day, not a photo stop.`,
      },
    ]);
  }

  if (month === 9) {
    return {
      category: 'nature',
      outdoor: true,
      mainstream: 0,
      activity: `Autumn color walk`,
      location: `Parks around ${city}`,
      description: `${when} is the week for this. Mornings are still good outside; after dark, move the plan indoors.`,
    };
  }

  return pick([
    {
      category: 'food',
      outdoor: false,
      mainstream: 10,
      activity: `Lights-on food stop`,
      location: `${city} market hall`,
      description: `On ${when} it is dark by late afternoon. A long indoor meal is the seasonal plan, not a backup.`,
    },
    {
      category: 'walking',
      outdoor: true,
      mainstream: 0,
      activity: `Afternoon lights, on purpose`,
      location: `${city} center`,
      description: `Street lights are part of ${when}. Walk while the city switches on, then go inside.`,
    },
  ]);
}

function beachStop(city: string, date: Date): Blueprint {
  const month = date.getMonth();
  const when = dated(date);
  if (month >= 5 && month <= 7) {
    return {
      category: 'beaches',
      outdoor: true,
      mainstream: 0,
      activity: `Beach afternoon`,
      location: `The swim spot nearest ${city}`,
      description: `${when} is warm enough. Block the afternoon for the water and don't stack a museum behind it.`,
    };
  }
  if (month === 4 || month === 8) {
    return {
      category: 'beaches',
      outdoor: true,
      mainstream: 4,
      activity: `Coast walk, not a swim`,
      location: `The waterfront at ${city}`,
      description: `${when} is shoulder season. Walk the water, get a warm drink, and leave the swimming for summer.`,
    };
  }
  return {
    category: 'beaches',
    outdoor: true,
    mainstream: 4,
    activity: `Winter waterfront`,
    location: `The seafront or river at ${city}`,
    description: `You asked for beaches. On ${when} that means wind, a promenade, and something hot — not a swim.`,
  };
}

function interestStop(
  id: string,
  city: string,
  date: Date,
  party: TravelParty,
  note?: string,
): Blueprint {
  const when = dated(date);
  const weekend = date.getDay() === 0 || date.getDay() === 6;

  if (id === 'history') {
    return {
      category: 'history',
      outdoor: true,
      mainstream: 0,
      activity: party === 'family' ? `Old town, in short loops` : `Old town without a rush`,
      location: `${city} historic center`,
      description:
        party === 'family'
          ? `The oldest streets, with a stop whenever someone needs one. Sized for ${when}, not a four-hour tour.`
          : `The square and the streets that are actually old. Built around ${when}, so you can leave when you've had enough.`,
    };
  }
  if (id === 'food') {
    return {
      category: 'food',
      outdoor: false,
      mainstream: 12,
      activity: weekend ? `The ${when} market` : `Market hall`,
      location: `${city} market`,
      description: `Eat here on ${when} instead of booking a restaurant. Counter seats, local stalls, done when you're full.`,
    };
  }
  if (id === 'museums') {
    return {
      category: 'museums',
      outdoor: false,
      mainstream: 8,
      activity: party === 'solo' ? `One gallery, slowly` : `One museum, not three`,
      location: `${city} museum quarter`,
      description:
        party === 'solo'
          ? `A single wing on ${when}. Take the time a group would not sit still for.`
          : `One exhibition on ${when}, then you're back outside. Better than spending the daylight indoors.`,
    };
  }
  if (id === 'walking') {
    return {
      category: 'walking',
      outdoor: true,
      mainstream: 0,
      activity: party === 'couple' ? `A slow walk for two` : `A walking loop`,
      location: `${city} center`,
      description: `No tickets. On ${when} the route is the activity — ${party === 'friends' ? 'keep the group together and skip the detours' : 'leave room to turn around'}.`,
    };
  }
  if (id === 'nature') {
    return {
      category: 'nature',
      outdoor: true,
      mainstream: 0,
      activity: `Out of the center`,
      location: `A park or viewpoint near ${city}`,
      description: `A few hours of green on ${when}. Daylight decides how far you go; don't pair it with a late museum.`,
    };
  }
  if (id === 'shopping') {
    return {
      category: 'shopping',
      outdoor: true,
      mainstream: 0,
      activity: weekend ? `Weekend stalls and makers` : `Independent shops`,
      location: weekend ? `${city} weekend market` : `${city} shopping streets`,
      description: weekend
        ? `${when} is a market day. Go in the morning before the good stalls pack up.`
        : `Browsing, not a mall. ${when} is for the streets where people actually make things.`,
    };
  }
  if (id === 'beaches') return beachStop(city, date);
  if (id === 'other') {
    const custom = note?.trim();
    return {
      category: 'other',
      outdoor: false,
      mainstream: 0,
      activity: custom ? custom : `Open time`,
      location: city,
      description: custom
        ? `You asked for this on ${when}: ${custom}.`
        : `Nothing booked on ${when}, on purpose. Use the gap when the day should breathe.`,
    };
  }
  return {
    category: 'walking',
    outdoor: true,
    mainstream: 0,
    activity: `Time in the center`,
    location: `${city} center`,
    description: `A loose block on ${when} so the day is not only tickets and tables.`,
  };
}

function stayCopy(party: TravelParty, city: string, note?: string): Blueprint {
  const custom = note?.trim();
  if (party === 'solo') {
    return {
      category: 'stay',
      mainstream: 22,
      activity: `A quiet room in ${city}`,
      location: `${city} center`,
      description: `Your own door. The morning starts when you want it to, not on a group clock.`,
    };
  }
  if (party === 'couple') {
    return {
      category: 'stay',
      mainstream: 28,
      activity: `A small stay for two`,
      location: `${city} center`,
      description: `Somewhere you can come back to between a long lunch and a slow walk.`,
    };
  }
  if (party === 'family') {
    return {
      category: 'stay',
      mainstream: 32,
      activity: `A family room`,
      location: `A calmer street in ${city}`,
      description: `Room to reset. The day is built with a real break, and this is where you take it.`,
    };
  }
  if (party === 'friends') {
    return {
      category: 'stay',
      mainstream: 24,
      activity: `One shared stay`,
      location: `${city} center`,
      description: `Everybody in the same place so the group doesn't split before dinner.`,
    };
  }
  return {
    category: 'stay',
    mainstream: 24,
    activity: `A flexible base in ${city}`,
    location: `${city} center`,
    description: custom
      ? `Traveling as: ${custom}. The stay stays central so the plan can flex.`
      : `A central base. The pace stays balanced until you decide otherwise.`,
  };
}

function moveCopy(party: TravelParty, city: string): Blueprint {
  if (party === 'family') {
    return {
      category: 'transit',
      mainstream: 6,
      activity: `One short ride, then walk`,
      location: `${city} transit`,
      description: `A single hop into the neighborhood you're spending the day in. No crossing the city twice.`,
    };
  }
  if (party === 'friends') {
    return {
      category: 'transit',
      mainstream: 4,
      activity: `Day tickets, then you're on foot`,
      location: `${city} transit`,
      description: `Cover the one far stop together. Everything else stays walkable so nobody gets left on a platform.`,
    };
  }
  if (party === 'couple') {
    return {
      category: 'transit',
      mainstream: 3,
      activity: `Walk, unless the stop is far`,
      location: `${city} center`,
      description: `The center is on foot. Transit is only there if the seasonal stop sits outside it.`,
    };
  }
  return {
    category: 'transit',
    mainstream: 3,
    activity: `Mostly walking`,
    location: `${city} center`,
    description: `You set the route. One ride is enough if something you want is outside the center.`,
  };
}

function lunchCopy(party: TravelParty, city: string, wantsFood: boolean): Blueprint {
  if (party === 'solo') {
    return {
      category: 'food',
      mainstream: wantsFood ? 14 : 11,
      activity: wantsFood ? `Counter lunch at the market` : `Lunch when you're hungry`,
      location: `${city} market`,
      description: wantsFood
        ? `This is the food stop, not a side errand. Eat at the counter and stay as long as it's interesting.`
        : `A simple lunch on your clock. Easy to move earlier or later.`,
    };
  }
  if (party === 'couple') {
    return {
      category: 'food',
      mainstream: 18,
      activity: `A long lunch`,
      location: `A small dining room in ${city}`,
      description: `Sit down. This meal is one of the activities, not a gap between them.`,
    };
  }
  if (party === 'family') {
    return {
      category: 'food',
      mainstream: 14,
      activity: `An early, easy lunch`,
      location: `${city} center`,
      description: `Eat before anyone is exhausted. Pick somewhere you can leave without a speech.`,
    };
  }
  if (party === 'friends') {
    return {
      category: 'food',
      mainstream: 16,
      activity: wantsFood ? `A shared table` : `Group lunch`,
      location: `${city} center`,
      description: `Order together. The table is the meetup, so don't scatter to four different counters.`,
    };
  }
  return {
    category: 'food',
    mainstream: 13,
    activity: `Lunch in the middle of the day`,
    location: `${city} center`,
    description: `A proper pause. The afternoon starts after this, not on top of it.`,
  };
}

function pauseCopy(party: TravelParty, city: string): Blueprint {
  if (party === 'family') {
    return {
      category: 'other',
      mainstream: 4,
      activity: `The afternoon break`,
      location: `Back at the stay, or a nearby cafe in ${city}`,
      description: `This block is the rest. No new sight. Ice cream, a bench, or the room — then dinner.`,
    };
  }
  if (party === 'couple') {
    return {
      category: 'food',
      mainstream: 7,
      activity: `A long coffee`,
      location: `${city} center`,
      description: `Nothing ticketed. The afternoon is allowed to be just this.`,
    };
  }
  if (party === 'friends') {
    return {
      category: 'food',
      mainstream: 6,
      activity: `Regroup`,
      location: `A cafe in ${city}`,
      description: `Everyone back in one place before the evening. Decide here if the late plan still sounds good.`,
    };
  }
  if (party === 'solo') {
    return {
      category: 'food',
      mainstream: 4,
      activity: `A cafe, if you want it`,
      location: `${city} center`,
      description: `Optional on purpose. Sit down, or walk through it and keep the evening free.`,
    };
  }
  return {
    category: 'food',
    mainstream: 5,
    activity: `A pause`,
    location: `${city} center`,
    description: `Space before dinner so the day isn't a list you have to finish.`,
  };
}

function eveningCopy(
  party: TravelParty,
  city: string,
  date: Date,
  wantsNight: boolean,
): Blueprint {
  const when = dated(date);
  const friday = date.getDay() === 5 || date.getDay() === 6;

  if (party === 'family') {
    return {
      category: wantsNight ? 'nightlife' : 'food',
      mainstream: 16,
      activity: wantsNight ? `Early evening lights` : `Early dinner`,
      location: `${city} center`,
      description: wantsNight
        ? `You picked nightlife. For a family on ${when} that means the lights and an early table, then home. Not a bar street.`
        : `Dinner while the kitchen is still calm. The day ends here.`,
    };
  }
  if (party === 'couple') {
    return {
      category: wantsNight ? 'nightlife' : 'food',
      mainstream: wantsNight ? 22 : 20,
      activity: wantsNight ? `Dinner, then one bar` : `Dinner you don't rush`,
      location: `${city} center`,
      description: wantsNight
        ? `A table first, then a single place after. ${friday ? `${when} is a night the city stays out.` : `Leave when you've had the one you wanted.`}`
        : `The evening is the meal. No second plan stacked behind it.`,
    };
  }
  if (party === 'friends' && wantsNight) {
    return {
      category: 'nightlife',
      mainstream: 20,
      activity: friday ? `Dinner and the late street` : `A shared dinner, then out`,
      location: `${city} evening streets`,
      description: friday
        ? `${when} is a weekend night. Eat together, then stay out — this is the slot the day was built toward.`
        : `The group evening on ${when}. One area, so people can peel off without losing everyone.`,
    };
  }
  if (party === 'solo' && wantsNight) {
    return {
      category: 'nightlife',
      mainstream: 16,
      activity: `A seat at the bar`,
      location: `${city} evening streets`,
      description: `Only if you want company on ${when}. A bar seat beats a club you have to plan.`,
    };
  }
  if (party === 'friends') {
    return {
      category: 'food',
      mainstream: 18,
      activity: `Group dinner`,
      location: `${city} center`,
      description: `The table is the evening. ${friday ? `${when} is busy, so go a little early.` : `Keep it in one neighborhood.`}`,
    };
  }
  return {
    category: 'food',
    mainstream: 15,
    activity: `Dinner`,
    location: `${city} center`,
    description: `Close the day with a meal near where you're sleeping. Easy to drop if you're tired.`,
  };
}

function price(mainstream: number, hasIsic: boolean, rate = 0.22) {
  const mainstream_cost = Math.round(mainstream * 100) / 100;
  const student_cost = mainstream <= 0 || !hasIsic ? mainstream_cost : Math.round(mainstream * (1 - rate) * 100) / 100;
  return { mainstream_cost, student_cost };
}

function toActivity(time: string, blueprint: Blueprint, hasIsic: boolean): Activity {
  return {
    time,
    activity: blueprint.activity,
    location: blueprint.location,
    description: blueprint.description,
    category: blueprint.category,
    ...price(blueprint.mainstream, hasIsic, blueprint.category === 'stay' ? 0.18 : 0.22),
  };
}

function daytimePool(interests: string[]): string[] {
  const pool = interests.filter((id) => id !== 'nightlife');
  return pool.length > 0 ? pool : ['history', 'food', 'walking'];
}

function buildDay(dayIndex: number, dateIso: string, params: TripRequest): ItineraryDay {
  const city = cityOf(params.destination);
  const date = parseISODate(dateIso);
  const party = params.travel_party;
  const wantsNight = params.interests.includes('nightlife');
  const wantsFood = params.interests.includes('food');
  const pool = daytimePool(params.interests);
  const primaryId = pool[dayIndex % pool.length];
  const secondaryId = pool[(dayIndex + 1) % pool.length];
  const seasonal = seasonalStop(city, date, dayIndex);
  const primary = interestStop(primaryId, city, date, party, params.interests_note);
  let secondary = interestStop(secondaryId, city, date, party, params.interests_note);
  if (secondary.category === seasonal.category || secondary.activity === primary.activity) {
    secondary = seasonal;
  }
  const afternoon = seasonal.activity === primary.activity ? secondary : seasonal;

  const nightlifeOn = wantsNight && party !== 'family';
  const times =
    party === 'family'
      ? { stay: '08:00', move: '09:00', primary: '10:00', lunch: '12:15', afternoon: '14:15', pause: '16:00', evening: '17:30' }
      : party === 'couple'
        ? { stay: '09:00', move: '10:15', primary: '11:00', lunch: '13:30', afternoon: '16:00', pause: '18:00', evening: '20:00' }
        : party === 'friends'
          ? { stay: '09:30', move: '10:20', primary: '11:00', lunch: '13:30', afternoon: '16:00', pause: '18:30', evening: nightlifeOn ? '21:00' : '19:30' }
          : party === 'solo'
            ? { stay: '08:30', move: '09:30', primary: '10:15', lunch: '13:00', afternoon: '15:30', pause: '17:30', evening: nightlifeOn ? '20:30' : '18:45' }
            : { stay: '09:00', move: '09:45', primary: '10:30', lunch: '13:00', afternoon: '15:30', pause: '17:30', evening: '19:00' };

  const activities: Activity[] = [
    toActivity(times.stay, stayCopy(party, city, params.travel_party_note), params.has_isic),
    toActivity(times.move, moveCopy(party, city), params.has_isic),
    toActivity(times.primary, primary, params.has_isic),
    toActivity(times.lunch, lunchCopy(party, city, wantsFood), params.has_isic),
    toActivity(times.afternoon, afternoon, params.has_isic),
    toActivity(times.pause, pauseCopy(party, city), params.has_isic),
    toActivity(times.evening, eveningCopy(party, city, date, wantsNight), params.has_isic),
  ];

  const focusInterest = interestLabel(primaryId);
  const focus = `${dated(date)} · ${partyMeta(party).label.toLowerCase()} pace. The day leans on ${focusInterest.toLowerCase()}, and ${afternoon.activity} is the stop that belongs to this date.`;

  const mainstream_cost = Math.round(activities.reduce((sum, item) => sum + item.mainstream_cost, 0) * 100) / 100;
  const student_cost = Math.round(activities.reduce((sum, item) => sum + item.student_cost, 0) * 100) / 100;

  return {
    day: dayIndex + 1,
    date: dateIso,
    focus,
    mainstream_cost,
    student_cost,
    activities,
  };
}

function applyHazard(days: ItineraryDay[], params: TripRequest) {
  const alerts: ItineraryResponse['safety_backbone']['alerts'] = [];
  const applied_modifications: ItineraryResponse['safety_backbone']['applied_modifications'] = [];
  const city = cityOf(params.destination);

  if (params.simulate_hazard === 'weather' && days[0]) {
        const outdoor = days[0].activities.find((item) =>
      ['history', 'walking', 'nature', 'beaches', 'food', 'shopping'].includes(item.category || '') &&
      /market|walk|old town|water|park|coast|lights|sunset|square|beach|promenade|stall/i.test(`${item.activity} ${item.description}`),
    ) || days[0].activities.find((item) => item.category && !['stay', 'transit', 'food'].includes(item.category));
    if (outdoor) {
      const original = outdoor.activity;
      outdoor.activity = `Indoor gallery instead (Rerouted: rain)`;
      outdoor.location = `${city} museum quarter`;
      outdoor.category = 'museums';
      outdoor.description = `Rain on this day. ${original} moves indoors so the rest of the plan can stay.`;
      outdoor.mainstream_cost = Math.max(outdoor.mainstream_cost, 8);
      outdoor.student_cost = params.has_isic ? 5 : outdoor.mainstream_cost;
      applied_modifications.push({
        original,
        rerouted_to: outdoor.activity,
        reason: 'Rain disruption',
      });
    }
    alerts.push({
      id: 'alert-weather',
      type: 'weather_warning',
      title: 'Rain on the outdoor stop',
      message: 'The open-air plan moves indoors. Meals and the evening stay put.',
      severity: 'medium',
    });
  }

  if (params.simulate_hazard === 'transit' && days[0]) {
    const ride = days[0].activities.find((item) => item.category === 'transit');
    if (ride) {
      const original = ride.activity;
      ride.activity = `Walk or a shared scooter (Rerouted: transit strike)`;
      ride.description = `Transit is disrupted. Stay in one neighborhood and skip the ride.`;
      ride.mainstream_cost = 3;
      ride.student_cost = params.has_isic ? 1.5 : 3;
      applied_modifications.push({
        original,
        rerouted_to: ride.activity,
        reason: 'Transit strike bypass',
      });
    }
    alerts.push({
      id: 'alert-transit',
      type: 'transit_disruption',
      title: 'Transit disruption',
      message: 'The plan stays on foot in the center instead of relying on buses.',
      severity: 'medium',
    });
  }

  days.forEach((day) => {
    day.mainstream_cost = Math.round(day.activities.reduce((sum, item) => sum + item.mainstream_cost, 0) * 100) / 100;
    day.student_cost = Math.round(day.activities.reduce((sum, item) => sum + item.student_cost, 0) * 100) / 100;
  });

  const headline =
    params.simulate_hazard === 'weather'
      ? `Rain is expected in ${city}. Outdoor stops on day one move indoors.`
      : params.simulate_hazard === 'transit'
        ? `Transit trouble in ${city}. Day one stays walkable.`
        : `${seasonHint(params.start_date, params.destination)} No hazard was flagged for this preview.`;

  const sentiment =
    params.simulate_hazard === 'weather'
      ? 'Hazard check: rain. Outdoor stops rerouted.'
      : params.simulate_hazard === 'transit'
        ? 'Hazard check: transit disruption. Day one is on foot.'
        : 'Dates, season, and your picks set the plan.';

  // Add weather data
  const weatherData = {
    weather_icon: params.simulate_hazard === 'weather' ? 'rain' : 'sun',
    weather_description:
      params.simulate_hazard === 'weather'
        ? 'Rainy'
        : params.simulate_hazard === 'transit'
          ? 'Clear with transit disruption'
          : 'Partly cloudy',
    temperature: 18,
  };

  return { alerts, applied_modifications, news_headline: headline, sentiment_summary: sentiment, ...weatherData };
}

function fitBudget(days: ItineraryDay[], budget: number) {
  const total = () => days.reduce((sum, day) => sum + day.student_cost, 0);
  const current = total();
  if (current > budget && current > 0) {
    const factor = budget / current;
    days.forEach((day) => {
      day.activities.forEach((item) => {
        item.mainstream_cost = Math.round(item.mainstream_cost * factor * 100) / 100;
        item.student_cost = Math.round(item.student_cost * factor * 100) / 100;
      });
    });
  }
  days.forEach((day) => {
    day.mainstream_cost = Math.round(day.activities.reduce((sum, item) => sum + item.mainstream_cost, 0) * 100) / 100;
    day.student_cost = Math.round(day.activities.reduce((sum, item) => sum + item.student_cost, 0) * 100) / 100;
  });
}

export function buildLocalPlan(params: TripRequest, isPremium: boolean): ItineraryResponse {
  const length = Math.min(14, Math.max(1, params.duration));
  const days = Array.from({ length }, (_, index) => buildDay(index, addDays(params.start_date, index), params));
  const safety = applyHazard(days, params);
  fitBudget(days, params.budget);

  const totalMainstream = Math.round(days.reduce((sum, day) => sum + day.mainstream_cost, 0) * 100) / 100;
  const totalStudent = Math.round(days.reduce((sum, day) => sum + day.student_cost, 0) * 100) / 100;
  const savings = Math.round((totalMainstream - totalStudent) * 100) / 100;
  const savingsPct = totalMainstream > 0 ? Math.round((savings / totalMainstream) * 1000) / 10 : 0;
  const city = cityOf(params.destination);

  const highlights = days[0]?.activities.filter((item) => !['stay', 'transit'].includes(item.category || '')).slice(0, 4) ?? [];
  const overlays = highlights.map((item, index) => ({
    time_seconds: 1 + index * 4,
    title: item.activity,
    subtitle: item.description.slice(0, 90),
    cost: item.student_cost <= 0 ? 'Free' : `€${item.student_cost.toFixed(2)}`,
    saving:
      item.mainstream_cost > item.student_cost
        ? `Saved €${(item.mainstream_cost - item.student_cost).toFixed(2)}`
        : 'Included in the day',
  }));

  return {
    itinerary: {
      destination: params.destination,
      duration: length,
      budget_limit: params.budget,
      has_isic: params.has_isic,
      start_date: params.start_date,
      end_date: params.end_date,
      travel_party: params.travel_party,
      travel_party_note: params.travel_party_note,
      interests: params.interests,
      interests_note: params.interests_note,
      pace_label: partyMeta(params.travel_party).pace,
      days,
      financials: {
        total_mainstream_cost: totalMainstream,
        total_student_cost: totalStudent,
        savings_value: savings,
        savings_percentage: savingsPct,
      },
      erasmus_perks: params.has_isic
        ? [
            { partner: 'Ryanair', discount_desc: '10% off flights and a free cabin bag', criteria: 'Active ESNcard' },
            { partner: 'FlixBus', discount_desc: 'Student voucher on intercity buses', criteria: 'ESNcard single-use code' },
            { partner: 'Local ISIC partners', discount_desc: 'Museum and cafe prices once you show the card', criteria: 'ISIC or ESNcard' },
          ]
        : [],
    },
    visual_journey: {
      video_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
      overlays:
        overlays.length > 0
          ? overlays
          : [{ time_seconds: 1, title: city, subtitle: 'Your day plan', cost: 'See itinerary', saving: '' }],
    },
    safety_backbone: safety,
    monetization: {
      tier: isPremium ? 'Premium' : 'Free',
      show_ads: !isPremium,
      ads: [
        {
          id: 'ad-ryanair',
          title: `Get to ${city} for less`,
          content: 'Ryanair offers a student fare break and a free cabin bag for ESNcard holders.',
          action_url: 'https://www.ryanair.com',
          image_url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&auto=format&fit=crop&q=60',
        },
        {
          id: 'ad-stay',
          title: `A bed in ${city}`,
          content: 'Hostel and apartment deals aimed at students. Check the price against the stay in your plan.',
          action_url: 'https://www.hostelworld.com',
          image_url: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&auto=format&fit=crop&q=60',
        },
      ],
    },
  };
}

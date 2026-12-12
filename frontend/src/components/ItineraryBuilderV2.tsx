import React, { useState, useRef, useEffect } from 'react';
import { MapPin, Search, Users, Plus, Trash2, Map } from 'lucide-react';
import {
  INTERESTS,
  PARTIES,
  type TravelParty,
  type TripRequest,
  tripLength,
  toISODate,
} from '../lib/tripPlan';

interface PlaceSuggestion {
  label: string;
  name: string;
  region?: string;
  country?: string;
  lat?: number;
  lon?: number;
}

interface Destination {
  id: string;
  name: string;
  fullName: string;
  lat?: number;
  lon?: number;
  dateMode: 'flexible' | 'exact';
  flexibleDuration: number;
  startDate: string;
  endDate: string;
}

interface ItineraryBuilderV2Props {
  apiBaseUrl: string;
  onGenerate: (data: TripRequest) => void;
  isLoading: boolean;
}

const STEPS = ['Cities', 'Schedule & Budget', 'Who', 'Interests', 'Review'] as const;
const FLEXIBLE_DURATIONS = [
  { label: '1 day', days: 1 },
  { label: '2 days', days: 2 },
  { label: '3 days', days: 3 },
  { label: '1 week', days: 7 },
  { label: '10 days', days: 10 },
  { label: 'Exact dates', days: null },
];

function defaultRange() {
  const start = new Date();
  const end = new Date();
  end.setDate(end.getDate() + 2);
  return { start: toISODate(start), end: toISODate(end) };
}

function generateId() {
  return Math.random().toString(36).substring(7);
}

export const ItineraryBuilderV2: React.FC<ItineraryBuilderV2Props> = ({ apiBaseUrl, onGenerate, isLoading }) => {
  const initialDates = defaultRange();
  const [step, setStep] = useState(0);

  // Multi-destination management
  const [destinations, setDestinations] = useState<Destination[]>([
    {
      id: generateId(),
      name: '',
      fullName: '',
      dateMode: 'flexible',
      flexibleDuration: 2,
      startDate: initialDates.start,
      endDate: initialDates.end,
    },
  ]);

  // Global trip settings
  const [budget, setBudget] = useState(150);
  const [party, setParty] = useState<TravelParty>('solo');
  const [partyNote, setPartyNote] = useState('');
  const [interests, setInterests] = useState<string[]>(['history', 'food']);
  const [interestNote, setInterestNote] = useState('');
  const [hasIsic, setHasIsic] = useState(true);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  // Search state
  const [activeDestId, setActiveDestId] = useState<string>(destinations[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showMap, setShowMap] = useState(false);

  const skipNextFetchRef = useRef(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Location search
  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`${apiBaseUrl}/api/places/suggest?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, apiBaseUrl]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const updateDestination = (id: string, updates: Partial<Destination>) => {
    setDestinations(destinations.map(d => d.id === id ? { ...d, ...updates } : d));
  };

  const addDestination = () => {
    const newDest: Destination = {
      id: generateId(),
      name: '',
      fullName: '',
      dateMode: 'flexible',
      flexibleDuration: 2,
      startDate: initialDates.start,
      endDate: initialDates.end,
    };
    setDestinations([...destinations, newDest]);
    setActiveDestId(newDest.id);
  };

  const removeDestination = (id: string) => {
    if (destinations.length <= 1) return; // Keep at least one
    const filtered = destinations.filter(d => d.id !== id);
    setDestinations(filtered);
    if (activeDestId === id) {
      setActiveDestId(filtered[0]?.id || '');
    }
  };

  const selectPlace = (place: PlaceSuggestion) => {
    skipNextFetchRef.current = true;
    updateDestination(activeDestId, {
      name: place.name,
      fullName: place.label,
      lat: place.lat,
      lon: place.lon,
    });
    setSearchQuery('');
    setShowSuggestions(false);
  };

  const toggleInterest = (id: string) => {
    setInterests(current =>
      current.includes(id) ? current.filter(item => item !== id) : [...current, id]
    );
  };

  const canLeaveStep = () => {
    if (step === 0) {
      // Cities: at least one with a name
      return destinations.some(d => d.name.trim().length > 0);
    }
    if (step === 1) {
      // Schedule & Budget: all destinations have valid dates and budget is set
      return destinations.every(d => {
        const days = d.dateMode === 'flexible' ? d.flexibleDuration : tripLength(d.startDate, d.endDate);
        return days !== null && days >= 1 && days <= 14;
      }) && budget > 0;
    }
    return true;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    event.stopPropagation();

    const isLastStep = step === STEPS.length - 1;
    if (!isLastStep) {
      console.error('🚫 Submission blocked: not on final step');
      return;
    }

    if (hasSubmitted) {
      console.error('🚫 Submission blocked: already submitted');
      return;
    }

    if (isLoading) {
      console.error('🚫 Submission blocked: already loading');
      return;
    }

    if (!canLeaveStep()) {
      console.error('🚫 Validation failed');
      return;
    }

    setHasSubmitted(true);

    // Combine all destinations into single request
    // For MVP, we'll just use the first destination and total days
    // In future, could support multi-city itineraries
    const firstDest = destinations[0];
    const totalDays = destinations.reduce((sum, d) => {
      const days = d.dateMode === 'flexible' ? d.flexibleDuration : (tripLength(d.startDate, d.endDate) || 0);
      return sum + days;
    }, 0);

    console.log('✅ SUBMITTING ITINERARY REQUEST');
    console.log('📋 Destinations:', destinations.length);
    console.log('📋 Total days:', totalDays);

    onGenerate({
      destination: destinations.map(d => d.fullName).join(' → '),
      budget,
      duration: totalDays,
      has_isic: hasIsic,
      simulate_hazard: 'live',
      lat: firstDest?.lat,
      lon: firstDest?.lon,
      start_date: destinations[0]?.startDate,
      end_date: destinations[destinations.length - 1]?.endDate,
      travel_party: party,
      travel_party_note: party === 'other' ? partyNote.trim() : undefined,
      interests,
      interests_note: interests.includes('other') ? interestNote.trim() : undefined,
    });
  };

  const goNext = () => {
    if (!canLeaveStep()) return;
    setHasSubmitted(false);
    setStep(current => Math.min(STEPS.length - 1, current + 1));
  };

  const goBack = () => {
    setHasSubmitted(false);
    setStep(current => current - 1);
  };

  const totalDays = destinations.reduce((sum, d) => {
    const days = d.dateMode === 'flexible' ? d.flexibleDuration : (tripLength(d.startDate, d.endDate) || 0);
    return sum + days;
  }, 0);

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel rounded-3xl p-6 md:p-8 shadow-xl"
    >
      <div className="flex items-center justify-between gap-3 mb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-brand-secondary font-bold">Plan the trip</p>
          <h2 className="text-2xl md:text-3xl font-black mt-1">Your multi-city adventure</h2>
        </div>
        <span className="text-xs font-bold text-gray-400 bg-[#111622] border border-brand-border rounded-full px-3 py-1">
          {step + 1} / {STEPS.length}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2 mb-8">
        {STEPS.map((label, index) => {
          const reached = index <= step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (index < step) setStep(index);
              }}
              className="text-left"
            >
              <div className={`h-1 rounded-full mb-2 ${reached ? 'bg-brand-primary' : 'bg-brand-border'}`} />
              <span className={`text-[11px] font-bold uppercase tracking-wide ${reached ? 'text-white' : 'text-gray-500'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* STEP 0: Cities */}
      {step === 0 && (
        <div className="space-y-5 min-h-[400px]">
          <div>
            <h3 className="font-bold text-lg mb-2">Where are you going?</h3>
            <p className="text-sm text-gray-400">Add multiple cities for a multi-destination trip</p>
          </div>

          {/* Search for Destination - Always Visible */}
          <div className="space-y-3" ref={wrapperRef}>
            <label className="text-sm text-gray-300 font-semibold block">
              {activeDestId ? 
                `Search for destination ${destinations.findIndex(d => d.id === activeDestId) + 1}` : 
                'Search for your first destination'}
            </label>
            <div className="relative z-10">
              <Search className="h-4 w-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
              <input
                id="destination-search"
                name="destination-search"
                type="text"
                value={searchQuery}
                onFocus={() => {
                  console.log('🔍 Search input focused');
                  setShowSuggestions(true);
                }}
                onChange={(e) => {
                  console.log('⌨️ Search input changed:', e.target.value);
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim().length < 2) setSuggestions([]);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  console.log('⌨️ Search input key:', e.key);
                  // Allow typing in search input, but prevent form submission on Enter
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
                placeholder="Type city name: Barcelona, Tokyo, Paris..."
                autoComplete="off"
                autoFocus={step === 0}
                className="relative z-20 w-full bg-[#111622] border-2 border-brand-border rounded-xl pl-10 pr-4 py-3.5 text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition"
              />
              {showSuggestions && (suggestions.length > 0 || isSearching) && (
                <div className="absolute z-30 left-0 right-0 mt-1 bg-[#111622] border border-brand-border rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
                  {isSearching && suggestions.length === 0 ? (
                    <div className="px-4 py-2.5 text-xs text-gray-400">Searching destinations...</div>
                  ) : (
                    suggestions.map((place, index) => (
                      <button
                        type="button"
                        key={`${place.label}-${index}`}
                        onClick={() => selectPlace(place)}
                        className="w-full text-left px-4 py-2.5 hover:bg-brand-primary/15 flex items-center space-x-2.5 border-b border-brand-border/40 last:border-none transition"
                      >
                        <MapPin className="h-4 w-4 text-brand-secondary shrink-0" />
                        <span className="min-w-0">
                          <span className="block text-xs font-bold text-white truncate">{place.name}</span>
                          <span className="block text-[10px] text-gray-400 truncate">
                            {[place.region, place.country].filter(Boolean).join(', ')}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            <p className="text-xs text-gray-500">Type at least 2 characters to search</p>
          </div>

          {/* Destination Cards + Map Side by Side */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
            {/* Destinations List */}
            <div className="lg:col-span-2 space-y-3">
              {destinations.map((dest, idx) => (
                <div
                  key={dest.id}
                  onClick={() => setActiveDestId(dest.id)}
                  className={`p-4 rounded-2xl border-2 transition cursor-pointer ${
                    activeDestId === dest.id
                      ? 'border-brand-primary bg-brand-primary/10'
                      : 'border-brand-border bg-[#111622]/50 hover:border-brand-primary/50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <span className="text-xs font-bold text-brand-secondary">Stop {idx + 1}</span>
                      {dest.name ? (
                        <div>
                          <p className="font-bold text-white">{dest.name}</p>
                          <p className="text-xs text-gray-400">{dest.fullName}</p>
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500 italic">Not selected yet</p>
                      )}
                    </div>
                    {destinations.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeDestination(dest.id);
                        }}
                        className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addDestination}
                className="w-full py-3 rounded-2xl border-2 border-dashed border-brand-border text-brand-secondary hover:border-brand-primary hover:bg-brand-primary/5 transition font-semibold flex items-center justify-center gap-2"
              >
                <Plus className="h-5 w-5" />
                Add another city
              </button>
            </div>

            {/* Mini Map */}
            <div className="lg:col-span-1">
              <button
                type="button"
                onClick={() => setShowMap(!showMap)}
                className="w-full h-40 rounded-2xl border border-brand-border bg-[#111622] flex items-center justify-center hover:border-brand-primary/50 transition"
              >
                <div className="text-center">
                  <Map className="h-6 w-6 text-brand-secondary mx-auto mb-2" />
                  <p className="text-xs text-gray-400">Preview map</p>
                  <p className="text-[10px] text-gray-500 mt-1">{destinations.length} destination{destinations.length !== 1 ? 's' : ''}</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 1: Schedule & Budget - Per City Planning */}
      {step === 1 && destinations.length > 0 && (
        <div className="space-y-6 min-h-[400px]">
          <div>
            <h3 className="font-bold text-lg">Schedule & Budget</h3>
            <p className="text-sm text-gray-400 mt-1">Set dates and budget allocation for each city</p>
          </div>

          {/* All Destinations with Individual Controls */}
          <div className="space-y-4">
            {destinations.map((dest, idx) => (
              <div key={dest.id} className="bg-[#111622] border border-brand-border rounded-2xl p-4">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-secondary">Stop {idx + 1}</span>
                      <span className="text-sm font-bold text-white">{dest.name || `City ${idx + 1}`}</span>
                    </div>
                    <p className="text-xs text-gray-400">{dest.fullName || 'Add a destination name'}</p>
                  </div>
                  <div className="text-xs text-brand-secondary font-bold">
                    {(() => {
                      const days = dest.dateMode === 'flexible' ? dest.flexibleDuration : (tripLength(dest.startDate, dest.endDate) || 0);
                      return `${days} day${days !== 1 ? 's' : ''}`;
                    })()}
                  </div>
                </div>

                {/* City-Specific Date Controls */}
                <div className="space-y-3">
                  {/* Duration Mode */}
                  <div>
                    <label className="text-xs font-semibold text-gray-400 mb-2 block">Stay duration</label>
                    <div className="flex flex-wrap gap-2">
                      {FLEXIBLE_DURATIONS.map((item) => {
                        const isSelected = (item.days === null && dest.dateMode === 'exact') ||
                          (item.days === dest.flexibleDuration && dest.dateMode === 'flexible');
                        return (
                          <button
                            key={`${dest.id}-${item.label}`}
                            type="button"
                            onClick={() => {
                              if (item.days === null) {
                                updateDestination(dest.id, { dateMode: 'exact' });
                              } else {
                                updateDestination(dest.id, { dateMode: 'flexible', flexibleDuration: item.days });
                              }
                            }}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                              isSelected
                                ? 'bg-brand-secondary/15 border-brand-secondary text-white'
                                : 'bg-[#1e293b] border-brand-border text-gray-300 hover:border-gray-500'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Start Date */}
                  <label className="space-y-2 block">
                    <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Start date</span>
                    <input
                      type="date"
                      value={dest.startDate}
                      onChange={(e) => updateDestination(dest.id, { startDate: e.target.value })}
                      className="w-full bg-[#1e293b] border border-brand-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-primary [color-scheme:dark]"
                    />
                  </label>

                  {/* End Date (only for exact) */}
                  {dest.dateMode === 'exact' && (
                    <label className="space-y-2 block">
                      <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">End date</span>
                      <input
                        type="date"
                        value={dest.endDate}
                        min={dest.startDate}
                        onChange={(e) => updateDestination(dest.id, { endDate: e.target.value })}
                        className="w-full bg-[#1e293b] border border-brand-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-primary [color-scheme:dark]"
                      />
                    </label>
                  )}
                </div>

                {/* Budget Allocation for This City (Optional - Future Feature) */}
                <div className="mt-4 pt-4 border-t border-brand-border">
                  <label className="flex items-center gap-2 text-xs text-gray-400">
                    <span className="font-semibold">Budget allocation</span>
                    <span className="text-[10px] italic">(Total trip budget: €{budget})</span>
                  </label>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1">
                      <div className="h-1 bg-[#1e293b] rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-brand-success" 
                          style={{ width: `${Math.min(100, (totalDays > 0 ? (dest.dateMode === 'flexible' ? dest.flexibleDuration : (tripLength(dest.startDate, dest.endDate) || 0)) / totalDays * 100 : 0))}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xs font-bold text-brand-success whitespace-nowrap">
                      €{Math.round(budget / totalDays * (dest.dateMode === 'flexible' ? dest.flexibleDuration : (tripLength(dest.startDate, dest.endDate) || 0)))}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-1">
                    Estimated: {Math.round((totalDays > 0 ? (dest.dateMode === 'flexible' ? dest.flexibleDuration : (tripLength(dest.startDate, dest.endDate) || 0)) / totalDays * 100 : 0))}% of total budget
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Total Trip Budget */}
          <div className="bg-[#111622] border border-brand-border rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-bold text-white">Total Trip Budget</h4>
                <p className="text-xs text-gray-400">Adjust for entire {totalDays}-day trip</p>
              </div>
              <span className="text-lg font-black text-brand-success">€{budget}</span>
            </div>
            <div className="space-y-3">
              <input
                type="range"
                min="50"
                max="1000"
                step="10"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full h-2 bg-[#1e293b] rounded-lg appearance-none cursor-pointer accent-brand-success"
              />
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>€50 budget</span>
                <span className="text-xs font-bold text-brand-success">€{budget} total</span>
                <span>€1000 budget</span>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-brand-border">
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400">Per day average:</span>
                <span className="text-sm font-bold text-white">
                  €{totalDays > 0 ? Math.round(budget / totalDays) : 0}
                  <span className="text-gray-500 text-xs ml-1">/day</span>
                </span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-gray-400">Total trip days:</span>
                <span className="text-sm font-bold text-brand-primary">{totalDays} days</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Who */}
      {step === 2 && (
        <div className="space-y-4 min-h-[400px]">
          <div className="flex items-start gap-3">
            <Users className="h-5 w-5 text-brand-secondary mt-0.5" />
            <div>
              <h3 className="font-bold">Who's traveling?</h3>
              <p className="text-sm text-gray-400 mt-1">This changes the pace and meal times</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {PARTIES.map((item) => {
              const selected = party === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setParty(item.id)}
                  className={`text-left rounded-2xl border px-4 py-3 transition ${
                    selected
                      ? 'border-brand-primary bg-brand-primary/15 shadow-md shadow-brand-primary/10'
                      : 'border-brand-border bg-[#111622] hover:border-brand-primary/40'
                  }`}
                >
                  <span className="block font-bold">{item.label}</span>
                  <span className="block text-xs text-gray-400 mt-1 leading-relaxed">{item.pace}</span>
                </button>
              );
            })}
          </div>
          {party === 'other' && (
            <input
              type="text"
              value={partyNote}
              onChange={(e) => setPartyNote(e.target.value)}
              placeholder="Who's coming?"
              className="w-full bg-[#111622] border border-brand-border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary"
            />
          )}
        </div>
      )}

      {/* STEP 3: Interests */}
      {step === 3 && (
        <div className="space-y-4 min-h-[400px]">
          <div>
            <h3 className="font-bold text-lg">What are you interested in?</h3>
            <p className="text-sm text-gray-400 mt-1">Pick as many as you like</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {INTERESTS.map((item) => {
              const selected = interests.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleInterest(item.id)}
                  className={`px-4 py-2.5 rounded-full text-sm font-semibold border transition ${
                    selected
                      ? 'bg-brand-secondary/15 border-brand-secondary text-white'
                      : 'bg-[#111622] border-brand-border text-gray-300 hover:border-gray-500'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {interests.includes('other') && (
            <input
              type="text"
              value={interestNote}
              onChange={(e) => setInterestNote(e.target.value)}
              placeholder="What else?"
              className="w-full bg-[#111622] border border-brand-border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary"
            />
          )}
        </div>
      )}

      {/* STEP 4: Review */}
      {step === 4 && (
        <div className="space-y-5 min-h-[400px]">
          <div>
            <h3 className="font-bold text-lg">Review your trip</h3>
            <p className="text-sm text-gray-400 mt-1">Make sure everything looks good</p>
          </div>

          <div className="space-y-3">
            {/* Destinations */}
            <div className="rounded-2xl border border-brand-border bg-[#111622] p-4">
              <p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-2">Destinations</p>
              <div className="space-y-2">
                {destinations.map((dest, idx) => (
                  <div key={dest.id} className="text-sm text-white">
                    <span className="text-brand-secondary font-bold">{idx + 1}.</span> {dest.fullName}
                  </div>
                ))}
              </div>
            </div>

            {/* Trip Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#111622] border border-brand-border p-3">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Total days</p>
                <p className="text-xl font-black text-brand-secondary mt-1">{totalDays}</p>
              </div>
              <div className="rounded-xl bg-[#111622] border border-brand-border p-3">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Budget</p>
                <p className="text-xl font-black text-brand-success mt-1">€{budget}</p>
              </div>
              <div className="rounded-xl bg-[#111622] border border-brand-border p-3">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Party</p>
                <p className="text-sm font-black text-white mt-1">{PARTIES.find(p => p.id === party)?.label}</p>
              </div>
              <div className="rounded-xl bg-[#111622] border border-brand-border p-3">
                <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Interests</p>
                <p className="text-sm font-black text-white mt-1">{interests.length} selected</p>
              </div>
            </div>

            {/* Additional Options */}
            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-brand-border bg-[#111622] hover:border-brand-primary/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasIsic}
                  onChange={(e) => setHasIsic(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm font-semibold text-white">ISIC / ESN Student Card</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center gap-3 mt-8">
        {step > 0 && (
          <button
            type="button"
            onClick={goBack}
            className="px-5 py-3 rounded-xl border border-brand-border text-sm font-bold text-gray-300 hover:text-white"
          >
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={goNext}
            disabled={!canLeaveStep()}
            className="flex-1 glow-btn-primary py-3.5 rounded-xl text-white font-bold text-sm disabled:opacity-40"
          >
            Next
          </button>
        ) : (
          <button
            type="submit"
            disabled={isLoading || !canLeaveStep()}
            className="flex-1 glow-btn-primary py-3.5 rounded-xl text-white font-bold text-sm disabled:opacity-40"
          >
            {isLoading ? 'Building your adventure...' : 'Build my adventure'}
          </button>
        )}
      </div>
    </form>
  );
};

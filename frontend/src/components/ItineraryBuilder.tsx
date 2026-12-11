import React, { useEffect, useRef, useState } from 'react';
import { Compass, ShieldAlert, BadgeDollarSign, CalendarDays, MapPin, Search } from 'lucide-react';

interface PlaceSuggestion {
  label: string;
  name: string;
  region?: string;
  country?: string;
  lat?: number;
  lon?: number;
}

interface ItineraryBuilderProps {
  apiBaseUrl: string;
  onGenerate: (data: {
    destination: string;
    budget: number;
    duration: number;
    has_isic: boolean;
    simulate_hazard: string;
    lat?: number;
    lon?: number;
  }) => void;
  isLoading: boolean;
}

export const ItineraryBuilder: React.FC<ItineraryBuilderProps> = ({ apiBaseUrl, onGenerate, isLoading }) => {
  const [destination, setDestination] = useState('Kaunas, Lithuania');
  const [coords, setCoords] = useState<{ lat?: number; lon?: number }>({});
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const skipNextFetchRef = useRef(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const [budget, setBudget] = useState(150);
  const [duration, setDuration] = useState(3);
  const [hasIsic, setHasIsic] = useState(true);
  const [simulateHazard, setSimulateHazard] = useState('live');

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const q = destination.trim();
    if (q.length < 2) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingPlaces(true);
      try {
        const res = await fetch(`${apiBaseUrl}/api/places/suggest?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [destination, apiBaseUrl]);

  const handleSelectPlace = (place: PlaceSuggestion) => {
    skipNextFetchRef.current = true;
    setDestination(place.label);
    setCoords({ lat: place.lat, lon: place.lon });
    setShowSuggestions(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    onGenerate({
      destination,
      budget,
      duration,
      has_isic: hasIsic,
      simulate_hazard: simulateHazard,
      lat: coords.lat,
      lon: coords.lon,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="glass-panel rounded-2xl p-6 shadow-xl flex flex-col space-y-6">
      <div className="flex items-center space-x-3 border-b border-brand-border pb-4">
        <Compass className="h-6 w-6 text-brand-secondary animate-spin-slow" />
        <h2 className="text-xl font-bold font-sans text-glow-primary">Create Your Journey</h2>
      </div>

      {/* Destination Autocomplete */}
      <div className="space-y-2 relative" ref={wrapperRef}>
        <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Destination</label>
        <div className="relative">
          <Search className="h-4 w-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={destination}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              const val = e.target.value;
              setDestination(val);
              setCoords({});
              if (val.trim().length < 2) {
                setSuggestions([]);
              }
              setShowSuggestions(true);
            }}
            placeholder="Start typing any city (e.g. Prague, Barcelona)..."
            required
            autoComplete="off"
            className="w-full bg-[#111622] border border-brand-border rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary"
          />
        </div>

        {showSuggestions && (suggestions.length > 0 || isSearchingPlaces) && (
          <div className="absolute z-30 left-0 right-0 mt-1 bg-[#111622] border border-brand-border rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
            {isSearchingPlaces && suggestions.length === 0 ? (
              <div className="px-4 py-2.5 text-xs text-gray-400">Searching destinations...</div>
            ) : (
              suggestions.map((place, idx) => (
                <button
                  type="button"
                  key={`${place.label}-${idx}`}
                  onClick={() => handleSelectPlace(place)}
                  className="w-full text-left px-4 py-2.5 hover:bg-brand-primary/15 flex items-center space-x-2.5 border-b border-brand-border/40 last:border-none transition"
                >
                  <MapPin className="h-4 w-4 text-brand-secondary shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{place.name}</div>
                    <div className="text-[10px] text-gray-400 truncate">
                      {[place.region, place.country].filter(Boolean).join(', ')}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Budget Slider */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold flex items-center">
            <BadgeDollarSign className="h-4 w-4 mr-1 text-brand-success" /> Max Budget
          </label>
          <span className="text-sm font-bold text-brand-success">€{budget}</span>
        </div>
        <input
          type="range"
          min="50"
          max="500"
          step="10"
          value={budget}
          onChange={(e) => setBudget(Number(e.target.value))}
          className="w-full h-2 bg-[#1e293b] rounded-lg appearance-none cursor-pointer accent-brand-success"
        />
        <div className="flex justify-between text-[10px] text-gray-500 font-semibold">
          <span>€50 (Shoestring)</span>
          <span>€500 (Erasmus Baller)</span>
        </div>
      </div>

      {/* Duration and Traveller count */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold flex items-center">
            <CalendarDays className="h-4 w-4 mr-1 text-brand-accent" /> Duration
          </label>
          <div className="flex items-center space-x-2 bg-[#111622] border border-brand-border rounded-xl p-1">
            <button
              type="button"
              onClick={() => setDuration(Math.max(1, duration - 1))}
              className="px-3 py-1 bg-[#161B26] hover:bg-brand-border text-gray-300 font-bold rounded-lg transition"
            >
              -
            </button>
            <span className="flex-1 text-center font-bold text-white">{duration} Days</span>
            <button
              type="button"
              onClick={() => setDuration(Math.min(7, duration + 1))}
              className="px-3 py-1 bg-[#161B26] hover:bg-brand-border text-gray-300 font-bold rounded-lg transition"
            >
              +
            </button>
          </div>
        </div>

        {/* ISIC / ESN status */}
        <div className="space-y-2 flex flex-col justify-end">
          <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold mb-2">Student Benefits</label>
          <button
            type="button"
            onClick={() => setHasIsic(!hasIsic)}
            className={`w-full py-2.5 px-4 rounded-xl font-bold border transition duration-300 flex items-center justify-center ${
              hasIsic
                ? 'bg-brand-primary/20 border-brand-primary text-brand-secondary shadow-md shadow-brand-primary/10'
                : 'bg-transparent border-brand-border text-gray-400 hover:text-white'
            }`}
          >
            {hasIsic ? 'ISIC / ESN Card Active' : 'No ISIC / ESN Card'}
          </button>
        </div>
      </div>

      {/* Silent Safety Backbone Mode */}
      <div className="space-y-2">
        <label className="text-xs uppercase tracking-wider text-gray-400 font-semibold flex items-center">
          <ShieldAlert className="h-4 w-4 mr-1 text-brand-warning animate-pulse-subtle" /> Safety &amp; Live Signals
        </label>
        <select
          value={simulateHazard}
          onChange={(e) => setSimulateHazard(e.target.value)}
          className="w-full bg-[#111622] border border-brand-border rounded-xl px-4 py-3 text-white focus:outline-none focus:border-brand-primary"
        >
          <option value="live">🌐 Live Auto-Check (Weather, News, Events, Traffic)</option>
          <option value="weather">⛈️ Demo: Severe Rains &amp; Storms</option>
          <option value="transit">🚌 Demo: Transit Drivers Strike</option>
          <option value="none">☀️ Demo: Clear Weather (No Alerts)</option>
        </select>
        <p className="text-[10px] text-gray-500 italic">
          Checks real weather, Google News RSS, events, and traffic to trigger budget-safe rerouting.
        </p>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="w-full glow-btn-primary py-4 rounded-xl text-white font-bold tracking-wide text-sm flex items-center justify-center transition disabled:opacity-50 disabled:transform-none"
      >
        {isLoading ? (
          <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
        ) : (
          'GENERATE OPTIMIZED TRIP'
        )}
      </button>
    </form>
  );
};

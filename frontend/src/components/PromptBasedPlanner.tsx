import React, { useState, useRef } from 'react';
import { Send, Sparkles, MapPin, Calendar, Users, DollarSign, Loader2 } from 'lucide-react';
import type { TripRequest } from '../lib/tripPlan';

interface PromptBasedPlannerProps {
  onGenerate: (data: TripRequest) => void;
  isLoading: boolean;
}

const EXAMPLE_PROMPTS = [
  "Plan a 5-day student trip to Barcelona with €300 budget. I love history and nightlife.",
  "Weekend in Amsterdam for 2 people, budget €400. We're into museums and local food.",
  "Solo backpacking trip to Prague for 4 days with €250. I have an ISIC card.",
  "7-day Italy trip: Rome (3 days) → Florence (2 days) → Venice (2 days). Budget €600, traveling with friends.",
];

export const PromptBasedPlanner: React.FC<PromptBasedPlannerProps> = ({ onGenerate, isLoading }) => {
  const [prompt, setPrompt] = useState('');
  const [showExamples, setShowExamples] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    // Parse the prompt using simple keyword extraction
    // For MVP, we'll extract: destination, duration, budget, party
    const parsed = parsePrompt(prompt);
    
    if (!parsed.destination) {
      alert('Please mention a destination in your prompt (e.g., "Barcelona", "Paris", "Rome")');
      return;
    }

    onGenerate(parsed);
    setShowExamples(false);
  };

  const handleExampleClick = (example: string) => {
    setPrompt(example);
    setShowExamples(false);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Submit on Cmd/Ctrl + Enter
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit(e);
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-6 md:p-8 shadow-xl">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="h-5 w-5 text-brand-secondary" />
          <p className="text-[11px] uppercase tracking-[0.18em] text-brand-secondary font-bold">
            AI Travel Planner
          </p>
        </div>
        <h2 className="text-2xl md:text-3xl font-black">Describe your dream trip</h2>
        <p className="text-sm text-gray-400 mt-2">
          Tell us where you want to go, your budget, interests, and travel style. We'll create a personalized itinerary with student discounts.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setShowExamples(false)}
            placeholder="Example: Plan a 5-day student trip to Barcelona with €300 budget. I love history, food, and nightlife. I have an ISIC card and I'm traveling solo..."
            className="w-full bg-[#111622] border-2 border-brand-border rounded-2xl px-5 py-4 pr-14 text-white placeholder-gray-500 focus:outline-none focus:border-brand-primary transition resize-none min-h-[140px] text-[15px] leading-relaxed"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!prompt.trim() || isLoading}
            className="absolute bottom-4 right-4 p-3 rounded-xl bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center group"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 text-white animate-spin" />
            ) : (
              <Send className="h-5 w-5 text-white group-hover:translate-x-0.5 transition-transform" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>Press Cmd/Ctrl + Enter to generate</span>
          {prompt.length > 0 && (
            <span className={prompt.length > 500 ? 'text-orange-400' : ''}>
              {prompt.length} / 500 characters
            </span>
          )}
        </div>
      </form>

      {/* Example Prompts */}
      {showExamples && !isLoading && (
        <div className="mt-8 space-y-3">
          <p className="text-xs uppercase tracking-wider text-gray-500 font-bold">Try these examples:</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {EXAMPLE_PROMPTS.map((example, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleExampleClick(example)}
                className="text-left p-4 rounded-xl bg-[#111622] border border-brand-border hover:border-brand-primary/50 hover:bg-brand-primary/5 transition-all group"
              >
                <p className="text-sm text-gray-300 leading-relaxed group-hover:text-white transition-colors">
                  {example}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* What We Extract */}
      <div className="mt-8 pt-6 border-t border-brand-border">
        <p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-4">What we look for:</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="flex items-start gap-2">
            <MapPin className="h-4 w-4 text-brand-secondary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Destination</p>
              <p className="text-[10px] text-gray-500">Cities you want to visit</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="h-4 w-4 text-brand-secondary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Duration</p>
              <p className="text-[10px] text-gray-500">How many days</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <DollarSign className="h-4 w-4 text-brand-secondary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Budget</p>
              <p className="text-[10px] text-gray-500">Total spending limit</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Users className="h-4 w-4 text-brand-secondary mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-white">Travel Style</p>
              <p className="text-[10px] text-gray-500">Solo, couple, friends</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Simple prompt parser - extracts key information from natural language
function parsePrompt(prompt: string): TripRequest {
  const lower = prompt.toLowerCase();
  
  // Extract destination (supports any city worldwide, not just a hardcoded list)
  const destinations = extractDestinations(prompt);
  
  // Extract duration
  const duration = extractDuration(lower);
  
  // Extract budget
  const budget = extractBudget(lower);
  
  // Extract travel party
  const party = extractTravelParty(lower);
  
  // Extract interests
  const interests = extractInterests(lower);
  
  // Check for ISIC card
  const hasIsic = /isic|student card|esn/i.test(prompt);

  // Generate dates from today
  const startDate = new Date();
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + duration - 1);

  return {
    destination: destinations[0] || '',
    budget: budget || 300,
    duration: duration || 3,
    has_isic: hasIsic,
    travel_party: party,
    interests: interests.length > 0 ? interests : ['food', 'history'],
    simulate_hazard: 'live',
    start_date: startDate.toISOString().split('T')[0],
    end_date: endDate.toISOString().split('T')[0],
    user_prompt: prompt.trim().slice(0, 300),
  };
}

function extractDestinations(rawText: string): string[] {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Try preposition-based extraction: "trip to Chennai", "in Tokyo, Japan", "visit Kaunas"
  const prepRegex = /\b(?:to|in|visit|visiting|explore|exploring|around)\s+([a-zA-Z\u00C0-\u024F][a-zA-Z\u00C0-\u024F\s,'-]{1,40}?)(?=\s+(?:with|for|on|from|under|at|during|budget|days?|weeks?|solo|couple|friends|family|i\s+|we\s+)|[€$!?.]|$)/i;
  const prepMatch = text.match(prepRegex);
  if (prepMatch && prepMatch[1]) {
    const candidate = prepMatch[1].replace(/[,\s]+$/, '').trim();
    if (candidate && !/^(a|an|the|my|our|trip|vacation|holiday|\d+)$/i.test(candidate)) {
      const formatted = candidate
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      return [formatted];
    }
  }

  // 2. Fallback: match common city names anywhere in the prompt
  const cities = [
    'barcelona', 'madrid', 'paris', 'rome', 'florence', 'venice', 'milan',
    'amsterdam', 'berlin', 'prague', 'vienna', 'budapest', 'lisbon', 'porto',
    'london', 'dublin', 'edinburgh', 'copenhagen', 'stockholm', 'oslo',
    'athens', 'santorini', 'istanbul', 'krakow', 'warsaw', 'bratislava',
    'reykjavik', 'helsinki', 'tallinn', 'riga', 'vilnius', 'kaunas', 'zagreb',
    'brussels', 'antwerp', 'munich', 'hamburg', 'cologne', 'geneva',
    'zurich', 'salzburg', 'innsbruck', 'dubrovnik', 'split', 'chennai',
    'mumbai', 'delhi', 'bengaluru', 'bangalore', 'tokyo', 'kyoto', 'osaka',
    'seoul', 'bangkok', 'singapore', 'dubai', 'new york', 'los angeles',
  ];

  const found: string[] = [];
  for (const city of cities) {
    if (lower.includes(city)) {
      found.push(
        city
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ')
      );
    }
  }
  if (found.length > 0) return found;

  // 3. If user just typed a short city name directly (e.g. "Chennai" or "Chennai, India")
  const words = text.split(/\s+/);
  if (words.length <= 3 && !/\d/.test(text)) {
    return [
      words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    ];
  }

  return [];
}

function extractDuration(text: string): number {
  // Look for patterns like "5 days", "5-day", "week", "weekend"
  const dayMatch = text.match(/(\d+)\s*[-\s]?days?/);
  if (dayMatch) return parseInt(dayMatch[1]);
  
  const weekMatch = text.match(/(\d+)\s*weeks?/);
  if (weekMatch) return parseInt(weekMatch[1]) * 7;
  
  if (text.includes('weekend')) return 2;
  if (text.includes('week')) return 7;
  
  return 3; // default
}

function extractBudget(text: string): number {
  // Look for patterns like "€300", "300 euros", "$400"
  const euroMatch = text.match(/€\s?(\d+)/);
  if (euroMatch) return parseInt(euroMatch[1]);
  
  const numberMatch = text.match(/(\d+)\s*(?:euros?|eur)/);
  if (numberMatch) return parseInt(numberMatch[1]);
  
  const dollarMatch = text.match(/\$\s?(\d+)/);
  if (dollarMatch) return parseInt(dollarMatch[1]);
  
  return 300; // default
}

function extractTravelParty(text: string): 'solo' | 'couple' | 'friends' | 'family' | 'other' {
  if (/solo|alone|by myself/i.test(text)) return 'solo';
  if (/couple|partner|girlfriend|boyfriend|wife|husband/i.test(text)) return 'couple';
  if (/friends|group/i.test(text)) return 'friends';
  if (/family|kids|children|parents/i.test(text)) return 'family';
  
  return 'solo'; // default
}

function extractInterests(text: string): string[] {
  const interests: string[] = [];
  
  if (/history|historical|museum|culture/i.test(text)) interests.push('history');
  if (/food|culinary|restaurant|eating|cuisine/i.test(text)) interests.push('food');
  if (/night.*life|party|club|bar/i.test(text)) interests.push('nightlife');
  if (/nature|hiking|outdoor|park/i.test(text)) interests.push('nature');
  if (/beach|sea|coast|swimming/i.test(text)) interests.push('beaches');
  if (/shop|shopping|market/i.test(text)) interests.push('shopping');
  if (/art|gallery|museum/i.test(text)) interests.push('museums');
  
  return interests;
}

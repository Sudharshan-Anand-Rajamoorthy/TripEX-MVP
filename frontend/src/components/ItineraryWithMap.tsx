import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import type { ItineraryDay } from '../lib/tripPlan';
import { GoogleMapView } from './GoogleMapView';
import { EnrichedActivityCard } from './EnrichedActivityCard';

interface ItineraryWithMapProps {
  destination: string;
  days: ItineraryDay[];
  lat?: number;
  lon?: number;
  totalBudget: number;
  totalCost: number;
  savings: number;
}

export const ItineraryWithMap: React.FC<ItineraryWithMapProps> = ({
  destination,
  days,
  lat,
  lon,
  totalBudget,
  totalCost,
  savings,
}) => {
  const [selectedDay, setSelectedDay] = useState(1);
  const [hoveredActivity, setHoveredActivity] = useState<number | null>(null);

  const currentDay = days.find(d => d.day === selectedDay) || days[0];

  if (!currentDay) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Side: Itinerary */}
      <div className="space-y-4">
        {/* Day Selector */}
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold">Select Day</h3>
            <span className="text-xs text-gray-400">{days.length} days total</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {days.map((day) => (
              <button
                key={day.day}
                onClick={() => setSelectedDay(day.day)}
                className={`px-4 py-2 rounded-xl font-semibold text-sm transition ${
                  selectedDay === day.day
                    ? 'bg-brand-primary text-white'
                    : 'bg-[#111622] border border-brand-border text-gray-300 hover:border-brand-primary/50'
                }`}
              >
                Day {day.day}
              </button>
            ))}
          </div>
        </div>

        {/* Day Focus */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-brand-secondary mt-0.5" />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl font-black">Day {currentDay.day}</h2>
                {currentDay.date && (
                  <span className="text-sm text-gray-400">· {currentDay.date}</span>
                )}
              </div>
              <p className="text-sm text-gray-300 leading-relaxed">{currentDay.focus}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Daily cost</p>
              <p className="text-lg font-black text-brand-success">
                €{currentDay.student_cost.toFixed(0)}
              </p>
            </div>
          </div>
        </div>

        {/* Activities Timeline */}
        <div className="glass-panel rounded-2xl p-5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-4">
            Activities
          </h3>
          <div className="space-y-3">
            {currentDay.activities.map((activity, idx) => (
              <EnrichedActivityCard
                key={idx}
                activity={activity}
                index={idx}
                isHovered={hoveredActivity === idx}
                onHover={() => setHoveredActivity(idx)}
                onLeave={() => setHoveredActivity(null)}
                onClick={() => {
                  // Scroll map to activity or show info
                  console.log('Activity clicked:', activity);
                }}
              />
            ))}
          </div>
        </div>

        {/* Day Summary */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-gray-500 mb-1">Activities</p>
              <p className="text-2xl font-black text-brand-secondary">
                {currentDay.activities.filter(a => !['stay', 'transit'].includes(a.category || '')).length}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">Student Cost</p>
              <p className="text-2xl font-black text-brand-success">
                €{currentDay.student_cost.toFixed(0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">You Save</p>
              <p className="text-2xl font-black text-brand-primary">
                €{(currentDay.mainstream_cost - currentDay.student_cost).toFixed(0)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Side: Map */}
      <div className="space-y-4">
        <div className="glass-panel rounded-2xl p-5 lg:sticky lg:top-4">
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg font-bold">{destination}</span>
            </div>
            <p className="text-sm text-gray-400">
              Day {currentDay.day} activities on the map
            </p>
          </div>

          <GoogleMapView
            activities={currentDay.activities}
            destination={destination}
            defaultLat={lat}
            defaultLon={lon}
            hoveredActivityIndex={hoveredActivity}
            onMarkerClick={(index) => {
              setHoveredActivity(index);
              // Could scroll to activity card here
            }}
          />

          {/* Trip Summary */}
          <div className="mt-4 space-y-3">
            <div className="p-4 bg-[#111622] border border-brand-border rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">Total Budget</span>
                <span className="text-lg font-black text-white">€{totalBudget}</span>
              </div>
            </div>
            <div className="p-4 bg-[#111622] border border-brand-success/20 rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">Your Cost</span>
                <span className="text-lg font-black text-brand-success">€{totalCost.toFixed(0)}</span>
              </div>
            </div>
            <div className="p-4 bg-gradient-to-r from-brand-primary/20 to-brand-secondary/20 border border-brand-primary/30 rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Total Savings</span>
                <span className="text-xl font-black text-brand-primary">€{savings.toFixed(0)}</span>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                With student discounts & smart planning
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

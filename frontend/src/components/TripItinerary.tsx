import type { FC } from 'react';
import {
  BedDouble,
  Bus,
  CalendarRange,
  Footprints,
  Landmark,
  MapPin,
  Moon,
  Palette,
  ShoppingBag,
  Trees,
  UtensilsCrossed,
  Waves,
} from 'lucide-react';
import type { Itinerary, ItineraryDay, TripRequest } from '../lib/tripPlan';
import { formatDay, interestLabel, partyMeta } from '../lib/tripPlan';

interface TripItineraryProps {
  itinerary: Itinerary;
  trip: TripRequest;
  activeDay: number;
  onSelectDay: (day: number) => void;
  onEdit: () => void;
}

const ICONS: Record<string, typeof Landmark> = {
  stay: BedDouble,
  transit: Bus,
  history: Landmark,
  food: UtensilsCrossed,
  museums: Palette,
  walking: Footprints,
  nature: Trees,
  nightlife: Moon,
  shopping: ShoppingBag,
  beaches: Waves,
};

function blockOf(time: string): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(time.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const BLOCKS: { id: 'morning' | 'afternoon' | 'evening'; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
];

export const TripItinerary: FC<TripItineraryProps> = ({
  itinerary,
  trip,
  activeDay,
  onSelectDay,
  onEdit,
}) => {
  const party = partyMeta(trip.travel_party);
  const days = itinerary.days || [];
  const active = days.find((day) => day.day === activeDay) || days[0];
  const interests = trip.interests.length > 0 ? trip.interests : ['history', 'food', 'walking'];
  const startLabel = formatDay(trip.start_date, true);
  const endLabel = formatDay(trip.end_date, true);

  return (
    <div className="space-y-5">
      <header className="glass-panel rounded-3xl p-6 md:p-8 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-brand-secondary font-bold">Itinerary</p>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight mt-2">{itinerary.destination}</h2>
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="px-4 py-2 rounded-xl border border-brand-border text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white"
          >
            Edit plan
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-gray-200">
          <span className="inline-flex items-center gap-1.5 bg-[#111622] border border-brand-border rounded-full px-3 py-1.5">
            <CalendarRange className="h-3.5 w-3.5 text-brand-secondary" />
            {startLabel} – {endLabel}
          </span>
          <span className="bg-[#111622] border border-brand-border rounded-full px-3 py-1.5">
            {itinerary.duration} {itinerary.duration === 1 ? 'day' : 'days'}
          </span>
          <span className="bg-[#111622] border border-brand-border rounded-full px-3 py-1.5">{party.label}</span>
        </div>

        <p className="mt-4 text-base text-gray-200 max-w-3xl leading-relaxed">{itinerary.pace_label || party.pace}</p>
        {trip.travel_party === 'other' && trip.travel_party_note && (
          <p className="mt-1 text-sm text-gray-400">Traveling as: {trip.travel_party_note}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {interests.map((id) => (
            <span key={id} className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-secondary/10 text-brand-secondary border border-brand-secondary/20">
              {id === 'other' && trip.interests_note ? trip.interests_note : interestLabel(id)}
            </span>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#111622] border border-brand-border px-4 py-3">
            <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Your price</p>
            <p className="text-xl font-black text-brand-success mt-1">€{itinerary.financials.total_student_cost.toFixed(0)}</p>
          </div>
          <div className="rounded-2xl bg-[#111622] border border-brand-border px-4 py-3">
            <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Full price</p>
            <p className="text-xl font-black mt-1">€{itinerary.financials.total_mainstream_cost.toFixed(0)}</p>
          </div>
          <div className="rounded-2xl bg-[#111622] border border-brand-border px-4 py-3">
            <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Kept</p>
            <p className="text-xl font-black text-brand-accent mt-1">€{itinerary.financials.savings_value.toFixed(0)}</p>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-gray-500">Costs are per person, inside a €{itinerary.budget_limit} budget.</p>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((day: ItineraryDay) => {
          const selected = active?.day === day.day;
          return (
            <button
              key={day.day}
              type="button"
              onClick={() => onSelectDay(day.day)}
              className={`shrink-0 rounded-2xl px-4 py-3 text-left border transition ${
                selected
                  ? 'bg-brand-primary text-white border-brand-primary shadow-lg shadow-brand-primary/20'
                  : 'bg-[#111622] text-gray-300 border-brand-border hover:text-white'
              }`}
            >
              <span className="block text-[10px] uppercase tracking-wider font-bold opacity-80">Day {day.day}</span>
              <span className="block text-sm font-black mt-0.5">
                {day.date ? formatDay(day.date) : `Day ${day.day}`}
              </span>
            </button>
          );
        })}
      </div>

      {active && (
        <article className="glass-panel rounded-3xl p-6 md:p-8 shadow-xl space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-brand-border pb-5">
            <div>
              <h3 className="text-2xl font-black">
                {active.date ? formatDay(active.date, true) : `Day ${active.day}`}
              </h3>
              <p className="text-sm text-gray-300 mt-2 max-w-2xl leading-relaxed">
                {active.focus || party.pace}
              </p>
            </div>
            <p className="text-sm text-gray-400">
              Day total <span className="text-white font-bold">€{active.student_cost.toFixed(0)}</span>
            </p>
          </div>

          {BLOCKS.map((block) => {
            const items = active.activities.filter((item) => blockOf(item.time) === block.id);
            if (items.length === 0) return null;
            return (
              <section key={block.id} className="space-y-3">
                <h4 className="text-[11px] uppercase tracking-[0.18em] text-gray-500 font-bold">{block.label}</h4>
                <div className="space-y-3">
                  {items.map((item, index) => {
                    const Icon = ICONS[item.category || ''] || MapPin;
                    const rerouted = /rerouted/i.test(item.activity);
                    return (
                      <div
                        key={`${item.time}-${index}`}
                        className={`rounded-2xl border p-4 md:p-5 flex gap-4 ${
                          rerouted ? 'border-brand-warning/50 bg-brand-warning/5' : 'border-brand-border bg-[#111622]/70'
                        }`}
                      >
                        <div className="w-16 shrink-0 text-center">
                          <p className="text-sm font-black">{item.time}</p>
                          <div className={`mx-auto mt-2 h-9 w-9 rounded-xl flex items-center justify-center ${rerouted ? 'bg-brand-warning/15 text-brand-warning' : 'bg-brand-primary/15 text-brand-secondary'}`}>
                            <Icon className="h-4 w-4" />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <h5 className={`font-extrabold leading-snug ${rerouted ? 'text-brand-warning' : 'text-white'}`}>
                              {item.activity}
                            </h5>
                            <div className="text-right">
                              {item.mainstream_cost > item.student_cost && (
                                <span className="block text-[11px] text-gray-500 line-through">€{item.mainstream_cost.toFixed(0)}</span>
                              )}
                              <span className="text-sm font-black text-brand-success">
                                {item.student_cost <= 0 ? 'Free' : `€${item.student_cost.toFixed(0)}`}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {item.location}
                          </p>
                          <p className="text-sm text-gray-200 mt-3 leading-relaxed">{item.description}</p>
                          {item.category && !['stay', 'transit', 'other'].includes(item.category) && (
                            <span className="inline-block mt-3 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                              {interestLabel(item.category)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </article>
      )}
    </div>
  );
};

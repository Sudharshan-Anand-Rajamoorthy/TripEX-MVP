import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Navigation,
  Calendar,
  Radio,
  ExternalLink,
  MapPin,
  Clock,
  RotateCcw,
} from 'lucide-react';
import type { SafetyBackbone, SafetyRecommendation } from '../lib/tripPlan';

interface AdaptiveAlertProps {
  safety: SafetyBackbone;
  onApplyRecommendation?: (rec: SafetyRecommendation) => void;
}

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function statusPillClass(state: string): string {
  if (state === 'live') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  if (state === 'simulated') return 'bg-brand-primary/15 text-brand-secondary border-brand-primary/30';
  if (state === 'not_configured') return 'bg-gray-800 text-gray-400 border-gray-700';
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export const AdaptiveAlert: React.FC<AdaptiveAlertProps> = ({
  safety,
  onApplyRecommendation,
}) => {
  const [appliedIds, setAppliedIds] = useState<Record<string, boolean>>({});

  const status = safety.status || (safety.alerts?.length ? 'action_recommended' : 'all_clear');
  const statusLabel =
    safety.status_label ||
    (status === 'action_recommended'
      ? 'Action Recommended'
      : status === 'attention_required'
        ? 'Attention Required'
        : 'All Clear');

  const statusStyles =
    status === 'action_recommended'
      ? {
          border: 'border-l-rose-500',
          badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
          dot: 'bg-rose-400',
          icon: <ShieldAlert className="h-5 w-5 text-rose-400" />,
        }
      : status === 'attention_required'
        ? {
            border: 'border-l-amber-400',
            badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
            dot: 'bg-amber-400',
            icon: <AlertTriangle className="h-5 w-5 text-amber-400" />,
          }
        : {
            border: 'border-l-emerald-500',
            badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
            dot: 'bg-emerald-400',
            icon: <ShieldCheck className="h-5 w-5 text-emerald-400" />,
          };

  const monitoring = safety.monitoring_status;
  const conditions = safety.conditions;
  const incidents = safety.verified_incidents || [];
  const impacts = safety.itinerary_impacts || [];
  const recommendations = safety.recommended_actions || [];
  const dataGaps = safety.data_gaps || [];

  const handleApprove = (rec: SafetyRecommendation) => {
    setAppliedIds((prev) => ({ ...prev, [rec.id]: true }));
    onApplyRecommendation?.(rec);
  };

  return (
    <div className={`glass-panel rounded-2xl p-5 md:p-6 shadow-xl border-l-4 space-y-4 ${statusStyles.border}`}>
      {/* Header: Primary State + Last Update */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-brand-border pb-4">
        <div className="flex items-center gap-3">
          {statusStyles.icon}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold font-sans text-white">Silent Safety Intelligence</h2>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusStyles.badge}`}>
                <span className={`h-2 w-2 rounded-full ${statusStyles.dot}`} />
                {statusLabel}
              </span>
            </div>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Context-aware incident verification &amp; geospatial itinerary matching
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-gray-400 bg-[#111622] px-3 py-1.5 rounded-lg border border-brand-border shrink-0">
          <Clock className="h-3.5 w-3.5 text-brand-secondary" />
          <span>Updated {formatTimestamp(safety.last_updated)}</span>
        </div>
      </div>

      {/* System Monitoring Status */}
      {monitoring && (
        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          <span className="text-gray-500 uppercase tracking-wider font-bold flex items-center gap-1 mr-1">
            <Radio className="h-3 w-3 text-brand-secondary" /> Feeds:
          </span>
          {(
            [
              ['Weather', monitoring.weather],
              ['Incidents', monitoring.incidents],
              ['Gatherings', monitoring.gatherings],
              ['Traffic', monitoring.traffic],
            ] as const
          ).map(([label, state]) => (
            <span
              key={label}
              className={`px-2 py-0.5 rounded-md border font-semibold capitalize ${statusPillClass(state)}`}
            >
              {label}: {state.replace('_', ' ')}
            </span>
          ))}
        </div>
      )}

      {/* Explicit Data Gaps (never treat unavailable data as safe) */}
      {dataGaps.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5 text-[11px] text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Monitoring notice: </span>
            {dataGaps.join(' · ')}
          </div>
        </div>
      )}

      {/* Compact Conditions Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#111622] border border-brand-border rounded-xl p-3">
          <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
            <Cloud className="h-3 w-3 text-brand-secondary" /> Weather
          </div>
          <div className="text-xs font-bold text-white mt-1 truncate">
            {conditions?.weather || safety.weather_description || 'Unavailable'}
          </div>
        </div>

        <div className="bg-[#111622] border border-brand-border rounded-xl p-3">
          <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
            <ShieldAlert className="h-3 w-3 text-amber-400" /> Incidents
          </div>
          <div className="text-xs font-bold text-white mt-1">
            {conditions ? `${conditions.incidents_count} verified` : `${incidents.length} checked`}
          </div>
        </div>

        <div className="bg-[#111622] border border-brand-border rounded-xl p-3">
          <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
            <Calendar className="h-3 w-3 text-brand-primary" /> Gatherings
          </div>
          <div className="text-xs font-bold text-white mt-1">
            {conditions ? `${conditions.gatherings_count} nearby` : '0 nearby'}
          </div>
        </div>

        <div className="bg-[#111622] border border-brand-border rounded-xl p-3">
          <div className="text-[10px] text-gray-500 uppercase font-bold flex items-center gap-1">
            <Navigation className="h-3 w-3 text-emerald-400" /> Transport
          </div>
          <div className="text-xs font-bold text-white mt-1 truncate" title={conditions?.traffic}>
            {conditions?.traffic || 'Checked via news'}
          </div>
        </div>
      </div>

      {/* Verified Incidents & Geospatial Distance */}
      {incidents.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
            Verified Incidents &amp; Itinerary Proximity
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className="bg-[#111622] border border-brand-border rounded-xl p-3 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-white leading-snug">{inc.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-gray-800 text-[10px] text-gray-300 font-semibold">
                      Sev: {inc.severity}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inc.itinerary_relevance === 'high'
                          ? 'bg-rose-500/20 text-rose-300'
                          : inc.itinerary_relevance === 'moderate'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-gray-800 text-gray-400'
                      }`}
                    >
                      Impact: {inc.itinerary_relevance}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-gray-400">
                  <span>Source: <strong className="text-gray-300">{inc.source}</strong></span>
                  {inc.published_at && <span>· {formatTimestamp(inc.published_at)}</span>}
                  {inc.affected_activity && (
                    <span className="flex items-center gap-1 text-brand-secondary">
                      <MapPin className="h-3 w-3" />
                      {inc.distance_km !== null && inc.distance_km !== undefined
                        ? `${inc.distance_km} km from `
                        : 'Near '}
                      {inc.affected_activity}
                      {inc.affected_day ? ` (Day ${inc.affected_day}${inc.affected_time ? `, ${inc.affected_time}` : ''})` : ''}
                    </span>
                  )}
                  {inc.url && (
                    <a
                      href={inc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-brand-primary hover:underline"
                    >
                      Source <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actual Itinerary Impact */}
      {impacts.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
            Actual Itinerary Impact
          </div>
          {impacts.map((imp, i) => (
            <div
              key={`${imp.incident_id}-${i}`}
              className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3.5 py-2.5 text-xs flex items-start justify-between gap-3"
            >
              <div>
                <span className="font-bold text-amber-200">
                  Day {imp.day} · {imp.time} — {imp.activity}
                </span>
                <p className="text-[11px] text-gray-300 mt-0.5">{imp.reason}</p>
              </div>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                {imp.impact_level}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Recommended Actions (Non-Destructive — requires user approval) */}
      {recommendations.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-gray-400 font-bold">
            Recommended Rerouting (Original Itinerary Preserved)
          </div>
          {recommendations.map((rec) => {
            const isApplied = appliedIds[rec.id] || rec.auto_applied;
            return (
              <div
                key={rec.id}
                className="bg-brand-primary/10 border border-brand-primary/25 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2 text-white font-bold">
                    <RotateCcw className="h-3.5 w-3.5 text-brand-secondary shrink-0" />
                    <span>
                      Day {rec.day} ({rec.time}):{' '}
                      <span className="line-through text-gray-400 font-normal">{rec.original_activity}</span>
                      {' → '}
                      <span className="text-brand-secondary">{rec.recommended_activity}</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300">
                    {rec.reason} {rec.route_advice ? `· ${rec.route_advice}` : ''}
                  </p>
                </div>

                {onApplyRecommendation && (
                  <button
                    type="button"
                    disabled={isApplied}
                    onClick={() => handleApprove(rec)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition ${
                      isApplied
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : 'bg-brand-primary hover:bg-brand-primary/90 text-white'
                    }`}
                  >
                    {isApplied ? 'Applied ✓' : 'Approve & Apply'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Clean All-Clear confirmation when no incidents & no gaps */}
      {status === 'all_clear' && incidents.length === 0 && (
        <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>No verified disruptions affecting your scheduled destinations or routes.</span>
        </div>
      )}
    </div>
  );
};

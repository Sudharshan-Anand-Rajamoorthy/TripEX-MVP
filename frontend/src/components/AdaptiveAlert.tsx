import React from 'react';
import { ShieldCheck, ShieldAlert, RotateCcw, Cloud, CloudRain, Sun, Wind } from 'lucide-react';

interface AlertItem {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: string;
}

interface ModificationItem {
  original: string;
  rerouted_to: string;
  reason: string;
}

interface AdaptiveAlertProps {
  newsHeadline: string;
  sentimentSummary: string;
  alerts: AlertItem[];
  modifications: ModificationItem[];
  weatherIcon?: string;
  weatherDescription?: string;
  temperature?: number;
}

export const AdaptiveAlert: React.FC<AdaptiveAlertProps> = ({
  newsHeadline,
  sentimentSummary,
  alerts,
  modifications,
  weatherIcon,
  weatherDescription,
  temperature,
}) => {
  const hasAlerts = alerts.length > 0;

  // Map weather descriptions to icons
  const getWeatherIcon = () => {
    if (!weatherIcon && !weatherDescription) return Sun;
    
    const desc = (weatherDescription || weatherIcon || '').toLowerCase();
    if (desc.includes('rain')) return CloudRain;
    if (desc.includes('cloud') || desc.includes('overcast')) return Cloud;
    if (desc.includes('sun') || desc.includes('clear')) return Sun;
    if (desc.includes('wind')) return Wind;
    return Cloud;
  };

  const WeatherIconComponent = getWeatherIcon();

  return (
    <div className={`glass-panel rounded-2xl p-6 shadow-xl border-l-4 transition-all duration-500 ${
      hasAlerts ? 'border-l-brand-warning' : 'border-l-brand-success'
    }`}>
      <div className="flex justify-between items-start border-b border-brand-border pb-4 mb-4">
        <div className="flex items-center space-x-3">
          {hasAlerts ? (
            <ShieldAlert className="h-6 w-6 text-brand-warning animate-bounce" />
          ) : (
            <ShieldCheck className="h-6 w-6 text-brand-success" />
          )}
          <div>
            <h2 className="text-xl font-bold font-sans text-glow-primary">Silent Safety Backbone</h2>
            <p className="text-xs text-gray-400">Grok sentiment scan & active rerouting engine</p>
          </div>
        </div>
      </div>

      {/* News and Weather Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* News Source */}
        <div className="bg-[#111622] border border-brand-border rounded-xl p-4">
          <div className="font-semibold text-gray-400 mb-2 uppercase tracking-wider text-[10px]">
            Latest News Scan
          </div>
          <p className="text-gray-200 font-medium text-sm leading-relaxed line-clamp-2">
            {newsHeadline || "Local news feeds indicate optimal travel conditions."}
          </p>
          <p className="text-[10px] text-gray-500 mt-2">
            Sentiment: <span className="text-gray-300 font-semibold">{sentimentSummary || "Positive"}</span>
          </p>
        </div>

        {/* Weather Card */}
        {(weatherDescription || temperature !== undefined) && (
          <div className="bg-[#111622] border border-brand-border rounded-xl p-4 flex items-center justify-between">
            <div>
              <div className="font-semibold text-gray-400 mb-2 uppercase tracking-wider text-[10px]">
                Weather
              </div>
              <div className="flex items-baseline gap-2">
                {temperature !== undefined && (
                  <span className="text-2xl font-black text-white">{temperature}°</span>
                )}
                <span className="text-xs text-gray-300 capitalize">
                  {weatherDescription || 'Checking...'}
                </span>
              </div>
            </div>
            <div className="p-3 bg-brand-primary/15 rounded-lg">
              <WeatherIconComponent className="h-7 w-7 text-brand-secondary" />
            </div>
          </div>
        )}
      </div>

      {/* Alerts and Rerouting */}
      {hasAlerts ? (
        <div className="space-y-4">
          {alerts.map((alert) => (
            <div key={alert.id} className="bg-brand-warning/10 border border-brand-warning/20 rounded-xl p-4">
              <h4 className="text-sm font-bold text-brand-warning mb-1 flex items-center">
                ⚠️ {alert.title}
              </h4>
              <p className="text-xs text-gray-300 leading-relaxed">{alert.message}</p>
            </div>
          ))}

          {/* Rerouted activities breakdown */}
          {modifications.length > 0 && (
            <div className="space-y-2 mt-2">
              <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider text-[10px]">
                Autonomous Rerouting Applied
              </div>
              {modifications.map((mod, index) => (
                <div key={index} className="flex items-start space-x-3 bg-brand-primary/10 border border-brand-primary/20 rounded-xl p-4">
                  <div className="p-1.5 bg-brand-primary/20 rounded-lg text-brand-secondary shrink-0">
                    <RotateCcw className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="text-xs font-bold text-white">
                      Rerouted activity: <span className="line-through text-gray-400 font-normal">{mod.original}</span>
                    </h5>
                    <p className="text-xs font-semibold text-brand-secondary mt-0.5">
                      New activity: {mod.rerouted_to}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      Reason: {mod.reason}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center space-x-2 bg-brand-success/10 border border-brand-success/20 rounded-xl p-4 text-xs text-brand-success">
          <span>✔️</span>
          <span className="font-medium">
            Active safety monitoring enabled. Conditions optimal for travel.
          </span>
        </div>
      )}
    </div>
  );
};

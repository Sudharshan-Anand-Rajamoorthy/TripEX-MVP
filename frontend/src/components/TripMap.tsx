import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Maximize2, Minimize2 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ItineraryDay } from '../lib/tripPlan';

// Fix default marker icon issue in Leaflet with Vite
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface TripMapProps {
  destination: string;
  lat?: number;
  lon?: number;
  days: ItineraryDay[];
  activeDay?: number;
}

export const TripMap: React.FC<TripMapProps> = ({ destination, lat, lon, days, activeDay = 1 }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Default to a reasonable location if no coords provided
  const centerLat = lat || 48.8566; // Paris as fallback
  const centerLon = lon || 2.3522;

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Initialize map
    const map = L.map(mapContainerRef.current, {
      center: [centerLat, centerLon],
      zoom: 13,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    // Cleanup
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [centerLat, centerLon]);

  useEffect(() => {
    if (!mapRef.current) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.remove());
    markersRef.current = [];

    // Create custom icons
    const destinationIcon = L.divIcon({
      className: 'custom-destination-marker',
      html: `
        <div style="
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%);
          border: 3px solid white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(124, 58, 237, 0.4);
          animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        ">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
          </svg>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 40],
    });

    // Add main destination marker
    const mainMarker = L.marker([centerLat, centerLon], { icon: destinationIcon })
      .addTo(mapRef.current)
      .bindPopup(`
        <div style="font-family: system-ui, -apple-system, sans-serif; padding: 8px;">
          <div style="font-weight: bold; font-size: 16px; color: #7c3aed; margin-bottom: 4px;">
            ${destination}
          </div>
          <div style="font-size: 13px; color: #64748b;">
            Your base location for ${days.length} day${days.length === 1 ? '' : 's'}
          </div>
        </div>
      `);
    
    markersRef.current.push(mainMarker);

    // Add day markers in a circle pattern around the destination
    const radius = 0.015; // degrees (roughly 1.5km)
    const angleStep = (Math.PI * 2) / days.length;

    days.forEach((day, index) => {
      const angle = angleStep * index - Math.PI / 2;
      const dayLat = centerLat + radius * Math.sin(angle);
      const dayLon = centerLon + radius * Math.cos(angle);
      const isActive = day.day === activeDay;

      const dayIcon = L.divIcon({
        className: 'custom-day-marker',
        html: `
          <div style="
            width: 32px;
            height: 32px;
            background: ${isActive ? 'linear-gradient(135deg, #06b6d4 0%, #22d3ee 100%)' : '#1e293b'};
            border: 2px solid ${isActive ? '#22d3ee' : '#475569'};
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: bold;
            font-size: 14px;
            color: white;
            box-shadow: 0 2px 8px ${isActive ? 'rgba(6, 182, 212, 0.4)' : 'rgba(0, 0, 0, 0.3)'};
            ${isActive ? 'transform: scale(1.2);' : ''}
            transition: all 0.3s ease;
          ">
            ${day.day}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const activitiesList = day.activities
        .filter(a => !['stay', 'transit'].includes(a.category || ''))
        .slice(0, 3)
        .map(a => `<li style="margin: 4px 0;">${a.activity}</li>`)
        .join('');

      const dayMarker = L.marker([dayLat, dayLon], { icon: dayIcon })
        .addTo(mapRef.current!)
        .bindPopup(`
          <div style="font-family: system-ui, -apple-system, sans-serif; padding: 8px; min-width: 200px;">
            <div style="font-weight: bold; font-size: 15px; color: ${isActive ? '#06b6d4' : '#1e293b'}; margin-bottom: 6px;">
              Day ${day.day} ${day.date ? `· ${day.date}` : ''}
            </div>
            <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">
              ${day.focus || 'Your daily itinerary'}
            </div>
            ${activitiesList ? `
              <div style="font-size: 11px; color: #475569; font-weight: 600; margin-bottom: 4px;">
                TOP ACTIVITIES:
              </div>
              <ul style="margin: 0; padding-left: 16px; font-size: 12px; color: #64748b;">
                ${activitiesList}
              </ul>
            ` : ''}
            <div style="font-size: 12px; color: #10b981; font-weight: bold; margin-top: 8px;">
              €${day.student_cost.toFixed(0)} per person
            </div>
          </div>
        `);

      markersRef.current.push(dayMarker);

      // Draw line from center to day marker
      L.polyline(
        [[centerLat, centerLon], [dayLat, dayLon]],
        {
          color: isActive ? '#06b6d4' : '#475569',
          weight: isActive ? 3 : 1.5,
          opacity: isActive ? 0.8 : 0.4,
          dashArray: '5, 5',
        }
      ).addTo(mapRef.current!);
    });

    // Fit bounds to show all markers
    if (markersRef.current.length > 0) {
      const group = L.featureGroup(markersRef.current);
      mapRef.current.fitBounds(group.getBounds().pad(0.2));
    }
  }, [days, activeDay, centerLat, centerLon, destination]);

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
    // Give map a moment to adjust to new size
    setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 100);
  };

  return (
    <div className={`glass-panel rounded-3xl p-6 md:p-8 shadow-xl ${isFullscreen ? 'fixed inset-4 z-50 overflow-auto' : ''}`}>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-brand-secondary font-bold">Trip overview</p>
          <h2 className="text-2xl font-bold mt-1">Your journey on the map</h2>
          <p className="text-sm text-gray-400 mt-2">
            Interactive OpenStreetMap showing your trip across {destination}
          </p>
        </div>
        <button
          onClick={toggleFullscreen}
          className="p-2 rounded-lg border border-brand-border hover:border-brand-primary hover:bg-brand-primary/10 transition-colors"
          title={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
        >
          {isFullscreen ? (
            <Minimize2 className="h-5 w-5 text-brand-secondary" />
          ) : (
            <Maximize2 className="h-5 w-5 text-brand-secondary" />
          )}
        </button>
      </div>

      <div
        ref={mapContainerRef}
        className="rounded-2xl border border-brand-border overflow-hidden shadow-inner"
        style={{ height: isFullscreen ? 'calc(100vh - 300px)' : '500px', width: '100%' }}
      />

      <div className="mt-6 grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-xl bg-[#111622] border border-brand-border px-4 py-3">
          <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Total days</p>
          <p className="text-xl font-black text-brand-secondary mt-1">{days.length}</p>
        </div>
        <div className="rounded-xl bg-[#111622] border border-brand-border px-4 py-3">
          <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Currently on</p>
          <p className="text-xl font-black text-brand-primary mt-1">Day {activeDay}</p>
        </div>
        <div className="rounded-xl bg-[#111622] border border-brand-border px-4 py-3">
          <p className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Destination</p>
          <p className="text-sm font-black text-white mt-1 truncate flex items-center gap-1">
            <MapPin className="h-4 w-4 text-brand-secondary shrink-0" />
            {destination}
          </p>
        </div>
      </div>

      <div className="mt-4 text-xs text-gray-500 text-center">
        Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-brand-secondary hover:underline">OpenStreetMap</a> contributors
      </div>
    </div>
  );
};

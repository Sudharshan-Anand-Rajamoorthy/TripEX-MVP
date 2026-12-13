import React, { useEffect, useRef, useState } from 'react';
import { MapPin, AlertCircle } from 'lucide-react';

interface Activity {
  time: string;
  activity: string;
  location: string;
  description?: string;
  place_data?: {
    place_id?: string;
    name?: string;
    formatted_address?: string;
    lat?: number;
    lon?: number;
    rating?: number;
    is_resolved: boolean;
    confidence?: string;
  };
  place_enriched?: boolean;
}

interface GoogleMapViewProps {
  activities: Activity[];
  destination: string;
  defaultLat?: number;
  defaultLon?: number;
  hoveredActivityIndex: number | null;
  onMarkerClick?: (index: number) => void;
}

// Google Maps API key - loaded from env
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  activities,
  defaultLat = 48.8566,
  defaultLon = 2.3522,
  hoveredActivityIndex,
  onMarkerClick,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load Google Maps script
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) {
      setMapError('Google Maps API key not configured');
      setIsLoading(false);
      return;
    }

    // Check if already loaded
    if (window.google?.maps) {
      setIsLoading(false);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=marker`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      setIsLoading(false);
    };
    script.onerror = () => {
      setMapError('Failed to load Google Maps');
      setIsLoading(false);
    };
    document.head.appendChild(script);

    return () => {
      // Cleanup not needed - script should stay loaded
    };
  }, []);

  // Initialize map
  useEffect(() => {
    if (!mapRef.current || !window.google?.maps || googleMapRef.current) return;

    try {
      const map = new google.maps.Map(mapRef.current, {
        center: { lat: defaultLat, lng: defaultLon },
        zoom: 13,
        styles: [
          {
            featureType: 'all',
            elementType: 'geometry',
            stylers: [{ color: '#1e293b' }],
          },
          {
            featureType: 'all',
            elementType: 'labels.text.fill',
            stylers: [{ color: '#94a3b8' }],
          },
          {
            featureType: 'all',
            elementType: 'labels.text.stroke',
            stylers: [{ color: '#0f172a' }],
          },
          {
            featureType: 'road',
            elementType: 'geometry',
            stylers: [{ color: '#334155' }],
          },
          {
            featureType: 'water',
            elementType: 'geometry',
            stylers: [{ color: '#0f172a' }],
          },
          {
            featureType: 'poi',
            elementType: 'geometry',
            stylers: [{ color: '#1e293b' }],
          },
        ],
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });

      googleMapRef.current = map;
      infoWindowRef.current = new google.maps.InfoWindow();
    } catch (error) {
      console.error('Error initializing Google Map:', error);
      setMapError('Failed to initialize map');
    }
  }, [isLoading, defaultLat, defaultLon]);

  // Update markers when activities change
  useEffect(() => {
    if (!googleMapRef.current || !window.google?.maps) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    const map = googleMapRef.current;
    const bounds = new google.maps.LatLngBounds();
    let hasValidMarkers = false;

    // Filter activities with valid coordinates
    const enrichedActivities = activities.filter(
      activity => activity.place_data?.is_resolved && 
                  activity.place_data?.lat && 
                  activity.place_data?.lon
    );

    enrichedActivities.forEach((activity, index) => {
      const placeData = activity.place_data;
      if (!placeData?.lat || !placeData?.lon) return;

      const position = { lat: placeData.lat, lng: placeData.lon };
      const isHovered = hoveredActivityIndex === index;

      // Create custom numbered marker
      const marker = new google.maps.Marker({
        position,
        map,
        title: placeData.name || activity.activity,
        label: {
          text: (index + 1).toString(),
          color: 'white',
          fontWeight: 'bold',
          fontSize: '14px',
        },
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: isHovered ? 18 : 15,
          fillColor: isHovered ? '#06b6d4' : '#7c3aed',
          fillOpacity: 1,
          strokeColor: 'white',
          strokeWeight: 2,
        },
        animation: isHovered ? google.maps.Animation.BOUNCE : undefined,
      });

      // Add click listener
      marker.addListener('click', () => {
        if (onMarkerClick) {
          onMarkerClick(index);
        }

        // Show info window
        const content = `
          <div style="padding: 8px; font-family: system-ui; max-width: 250px;">
            <div style="font-weight: bold; color: #7c3aed; margin-bottom: 4px; font-size: 15px;">
              ${placeData.name || activity.activity}
            </div>
            <div style="color: #64748b; font-size: 13px; margin-bottom: 6px;">
              ${activity.time} · ${activity.location}
            </div>
            ${placeData.formatted_address ? `
              <div style="color: #94a3b8; font-size: 12px; margin-bottom: 6px;">
                📍 ${placeData.formatted_address}
              </div>
            ` : ''}
            ${placeData.rating ? `
              <div style="color: #fbbf24; font-size: 13px; font-weight: 600;">
                ⭐ ${placeData.rating.toFixed(1)}
              </div>
            ` : ''}
            ${activity.description ? `
              <div style="color: #94a3b8; font-size: 12px; margin-top: 6px; line-height: 1.4;">
                ${activity.description}
              </div>
            ` : ''}
          </div>
        `;

        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(content);
          infoWindowRef.current.open(map, marker);
        }
      });

      markersRef.current.push(marker);
      bounds.extend(position);
      hasValidMarkers = true;
    });

    // Fit bounds to show all markers
    if (hasValidMarkers) {
      map.fitBounds(bounds);
      // Adjust zoom if too close
      const listener = google.maps.event.addListener(map, 'bounds_changed', () => {
        if (map.getZoom() && map.getZoom()! > 15) {
          map.setZoom(15);
        }
        google.maps.event.removeListener(listener);
      });
    } else {
      // No enriched activities, center on default location
      map.setCenter({ lat: defaultLat, lng: defaultLon });
      map.setZoom(13);
    }
  }, [activities, hoveredActivityIndex, onMarkerClick, defaultLat, defaultLon]);

  // Update marker style when hover changes
  useEffect(() => {
    if (!window.google?.maps) return;

    markersRef.current.forEach((marker, index) => {
      const isHovered = hoveredActivityIndex === index;
      marker.setIcon({
        path: google.maps.SymbolPath.CIRCLE,
        scale: isHovered ? 18 : 15,
        fillColor: isHovered ? '#06b6d4' : '#7c3aed',
        fillOpacity: 1,
        strokeColor: 'white',
        strokeWeight: 2,
      });
      marker.setAnimation(isHovered ? google.maps.Animation.BOUNCE : undefined);
    });
  }, [hoveredActivityIndex]);

  if (isLoading) {
    return (
      <div className="rounded-xl border border-brand-border bg-[#111622] overflow-hidden flex items-center justify-center" style={{ height: '500px' }}>
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-brand-primary border-t-transparent rounded-full mx-auto mb-3"></div>
          <p className="text-sm text-gray-400">Loading Google Maps...</p>
        </div>
      </div>
    );
  }

  if (mapError) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-900/10 p-6 flex items-start gap-3" style={{ minHeight: '300px' }}>
        <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-red-400 mb-1">Map Error</p>
          <p className="text-sm text-gray-400">{mapError}</p>
          <p className="text-xs text-gray-500 mt-2">
            Configure VITE_GOOGLE_MAPS_API_KEY in your environment to enable maps.
          </p>
        </div>
      </div>
    );
  }

  const enrichedCount = activities.filter(a => a.place_data?.is_resolved).length;
  const totalCount = activities.length;

  return (
    <div className="space-y-3">
      <div
        ref={mapRef}
        className="rounded-xl border border-brand-border overflow-hidden shadow-lg"
        style={{ height: '500px', width: '100%' }}
      />
      
      {/* Map Stats */}
      <div className="flex items-center justify-between text-xs text-gray-500 px-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-3 w-3" />
          <span>{enrichedCount} of {totalCount} activities plotted</span>
        </div>
        <span className="text-[10px]">Powered by Google Maps</span>
      </div>

      {/* Unresolved Activities Warning */}
      {enrichedCount < totalCount && (
        <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 text-xs text-orange-300">
          <p className="font-semibold mb-1">⚠️ Some activities couldn't be mapped</p>
          <p className="text-orange-400/80">
            {totalCount - enrichedCount} activities don't have verified locations yet.
          </p>
        </div>
      )}
    </div>
  );
};

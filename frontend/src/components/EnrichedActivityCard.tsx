import React, { useState } from 'react';
import { Clock, MapPin, Star, DollarSign, AlertTriangle, Image as ImageIcon } from 'lucide-react';

interface PlaceData {
  place_id?: string;
  name?: string;
  formatted_address?: string;
  lat?: number;
  lon?: number;
  rating?: number;
  user_ratings_total?: number;
  price_level?: number;
  photo_reference?: string;
  is_resolved: boolean;
  confidence?: string;
  cached?: boolean;
}

interface Activity {
  time: string;
  activity: string;
  location: string;
  mainstream_cost: number;
  student_cost: number;
  description?: string;
  category?: string;
  place_data?: PlaceData;
  place_enriched?: boolean;
}

interface EnrichedActivityCardProps {
  activity: Activity;
  index: number;
  isHovered: boolean;
  onHover: () => void;
  onLeave: () => void;
  onClick: () => void;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000' : 'https://tripex-mvp.onrender.com');

function getPhotoUrl(photoReference: string): string {
  // Construct photo URL via backend proxy to avoid exposing API key
  return `${API_BASE_URL}/api/places/photo?ref=${encodeURIComponent(photoReference)}&maxwidth=400`;
}

function getPriceLevelText(priceLevel?: number): string {
  if (!priceLevel) return '';
  return '€'.repeat(priceLevel);
}

export const EnrichedActivityCard: React.FC<EnrichedActivityCardProps> = ({
  activity,
  index,
  isHovered,
  onHover,
  onLeave,
  onClick,
}) => {
  const [imageError, setImageError] = useState(false);
  const placeData = activity.place_data;
  const hasPhoto = placeData?.photo_reference && !imageError;
  const isResolved = placeData?.is_resolved;
  const hasSavings = activity.student_cost < activity.mainstream_cost;

  return (
    <div
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onClick={onClick}
      className={`group rounded-xl border-2 transition-all cursor-pointer overflow-hidden ${
        isHovered
          ? 'border-brand-primary bg-brand-primary/10 shadow-lg shadow-brand-primary/20'
          : 'border-brand-border bg-[#111622]/50 hover:border-brand-primary/50'
      }`}
    >
      {/* Photo Header (if available) */}
      {hasPhoto && (
        <div className="relative h-32 overflow-hidden bg-gradient-to-br from-brand-primary/20 to-brand-secondary/20">
          <img
            src={getPhotoUrl(placeData.photo_reference!)}
            alt={placeData.name || activity.activity}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover transition-transform group-hover:scale-105"
          />
          {placeData.rating && (
            <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm rounded-lg px-2 py-1 flex items-center gap-1">
              <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
              <span className="text-xs font-bold text-white">{placeData.rating.toFixed(1)}</span>
            </div>
          )}
        </div>
      )}

      {/* No Photo Placeholder */}
      {!hasPhoto && placeData?.photo_reference && (
        <div className="relative h-20 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 flex items-center justify-center">
          <ImageIcon className="h-6 w-6 text-gray-600" />
        </div>
      )}

      {/* Card Content */}
      <div className="p-4">
        <div className="flex items-start gap-3">
          {/* Number Badge */}
          <div className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition ${
            isHovered
              ? 'bg-brand-primary text-white'
              : 'bg-brand-secondary/20 text-brand-secondary'
          }`}>
            {index + 1}
          </div>
          
          <div className="flex-1 min-w-0">
            {/* Time & Cost Header */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-3 w-3 text-gray-500" />
                <span className="text-xs font-semibold text-gray-400">
                  {activity.time}
                </span>
              </div>
              <span className={`text-sm font-bold transition ${
                isHovered ? 'text-brand-success' : 'text-gray-400'
              }`}>
                €{activity.student_cost.toFixed(2)}
              </span>
            </div>
            
            {/* Activity Name */}
            <h4 className={`font-bold mb-1 transition ${
              isHovered ? 'text-brand-primary' : 'text-white'
            }`}>
              {placeData?.name || activity.activity}
            </h4>
            
            {/* Location */}
            <div className="flex items-start gap-1.5 text-xs text-gray-500 mb-2">
              <MapPin className="h-3 w-3 shrink-0 mt-0.5" />
              <span className="line-clamp-1">
                {placeData?.formatted_address || activity.location}
              </span>
            </div>

            {/* Place Details Row */}
            {isResolved && (
              <div className="flex items-center gap-3 mb-2 text-xs">
                {placeData.rating && (
                  <div className="flex items-center gap-1">
                    <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" />
                    <span className="font-semibold text-white">{placeData.rating.toFixed(1)}</span>
                    {placeData.user_ratings_total && (
                      <span className="text-gray-500">({placeData.user_ratings_total})</span>
                    )}
                  </div>
                )}
                {placeData.price_level && (
                  <div className="flex items-center gap-1 text-green-400">
                    <DollarSign className="h-3 w-3" />
                    <span className="font-semibold">{getPriceLevelText(placeData.price_level)}</span>
                  </div>
                )}
                {placeData.confidence && (
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                    placeData.confidence === 'high' 
                      ? 'bg-green-500/20 text-green-400'
                      : placeData.confidence === 'medium'
                      ? 'bg-yellow-500/20 text-yellow-400'
                      : 'bg-orange-500/20 text-orange-400'
                  }`}>
                    {placeData.confidence} confidence
                  </span>
                )}
              </div>
            )}
            
            {/* Description */}
            {activity.description && (
              <p className="text-sm text-gray-400 leading-relaxed line-clamp-2 mb-2">
                {activity.description}
              </p>
            )}

            {/* Savings Badge */}
            {hasSavings && (
              <div className="flex items-center gap-2 text-xs mt-2 pt-2 border-t border-brand-border/50">
                <span className="text-gray-500 line-through">
                  €{activity.mainstream_cost.toFixed(2)}
                </span>
                <span className="text-brand-success font-semibold">
                  Save €{(activity.mainstream_cost - activity.student_cost).toFixed(2)}
                </span>
              </div>
            )}

            {/* Unresolved Warning */}
            {!isResolved && placeData && (
              <div className="mt-2 flex items-start gap-2 bg-orange-500/10 border border-orange-500/20 rounded-lg p-2">
                <AlertTriangle className="h-3 w-3 text-orange-400 shrink-0 mt-0.5" />
                <div className="text-xs text-orange-300">
                  <p className="font-semibold">Location not verified</p>
                  <p className="text-orange-400/80 text-[10px]">
                    {placeData.confidence === 'location_mismatch' 
                      ? 'Could not confirm this is in the right city'
                      : 'Could not find this place on Google Maps'}
                  </p>
                </div>
              </div>
            )}

            {/* Cached Indicator */}
            {placeData?.cached && (
              <div className="mt-2 text-[10px] text-gray-600">
                ⚡ From cache
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { Compass, MapPin, Navigation, Search } from 'lucide-react';
import React, { useState } from 'react';

interface MapViewProps {
  apiKey?: string;
}

export const MapView: React.FC<MapViewProps> = ({ apiKey }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [center, setCenter] = useState<{ lat: number; lng: number }>({ lat: 37.7749, lng: -122.4194 }); // San Francisco default
  const [markerPosition, setMarkerPosition] = useState<{ lat: number; lng: number }>({ lat: 37.7749, lng: -122.4194 });
  const [locationLabel, setLocationLabel] = useState('San Francisco, CA');
  const [loadingLoc, setLoadingLoc] = useState(false);

  const effectiveApiKey = apiKey || (import.meta as unknown as { env: { VITE_GOOGLE_MAPS_API_KEY?: string } }).env.VITE_GOOGLE_MAPS_API_KEY || '';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    // Simple deterministic demo coordinates or fallback
    if (q.includes('new york') || q.includes('ny')) {
      const pos = { lat: 40.7128, lng: -74.006 };
      setCenter(pos);
      setMarkerPosition(pos);
      setLocationLabel('New York, NY');
    } else if (q.includes('tokyo')) {
      const pos = { lat: 35.6762, lng: 139.6503 };
      setCenter(pos);
      setMarkerPosition(pos);
      setLocationLabel('Tokyo, Japan');
    } else if (q.includes('london')) {
      const pos = { lat: 51.5074, lng: -0.1278 };
      setCenter(pos);
      setMarkerPosition(pos);
      setLocationLabel('London, UK');
    } else {
      setLocationLabel(searchQuery);
    }
  };

  const handleGetCurrentLocation = () => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setLoadingLoc(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCenter(coords);
          setMarkerPosition(coords);
          setLocationLabel('Current GPS Location');
          setLoadingLoc(false);
        },
        () => {
          setLoadingLoc(false);
          alert('Unable to retrieve your GPS location. Please check browser permissions.');
        },
        { timeout: 6000 },
      );
    }
  };

  if (!effectiveApiKey) {
    return (
      <div className="hud-frame p-6 text-center space-y-4">
        <Compass className="w-12 h-12 text-[#00B8D4] mx-auto animate-pulse" />
        <h2 className="font-hud text-base uppercase text-[#7DF9FF]">Google Maps API Key Required</h2>
        <p className="text-xs text-[#8AD8E8] max-w-md mx-auto">
          Google Maps Platform is not yet connected. Please provision or supply a valid `VITE_GOOGLE_MAPS_API_KEY` secret.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="map-view">
      <div className="hud-frame p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#00B8D4]/25 pb-2">
          <div>
            <h2 className="font-hud text-sm uppercase text-[#7DF9FF] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#7DF9FF]" aria-hidden="true" />
              Google Maps Navigation &amp; Radar
            </h2>
            <p className="text-xs text-[#8AD8E8] mt-0.5">
              Interactive vector maps, advanced markers, and location telemetry powered by Google Maps Platform.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={loadingLoc}
            className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 bg-[#00B8D4]/25 hover:bg-[#00B8D4]/40 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm transition-colors"
          >
            <Navigation className={`w-3.5 h-3.5 ${loadingLoc ? 'animate-spin' : ''}`} />
            {loadingLoc ? 'Locating...' : 'My Location'}
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#6DB3C4] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destination or landmark (e.g. New York, Tokyo)..."
              aria-label="Search map location"
              className="w-full min-h-[42px] bg-[#031018] border border-[#00B8D4]/45 pl-9 pr-3 text-sm text-[#E6FAFF] placeholder:text-[#5B8E9C] focus:outline-none focus:border-[#7DF9FF]"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 bg-[#00B8D4]/25 border border-[#7DF9FF]/70 text-[#7DF9FF] text-xs font-hud uppercase hud-chamfer-sm"
          >
            Navigate
          </button>
        </form>
      </div>

      <div className="hud-frame p-2 h-[480px] sm:h-[540px] w-full relative overflow-hidden">
        <APIProvider apiKey={effectiveApiKey}>
          <Map
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            center={center}
            defaultZoom={13}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%', borderRadius: '4px' }}
          >
            <AdvancedMarker position={markerPosition}>
              <Pin background="#00B8D4" glyphColor="#031018" borderColor="#7DF9FF" />
            </AdvancedMarker>
          </Map>
        </APIProvider>

        <div className="absolute bottom-4 left-4 z-10 bg-black/85 backdrop-blur-md border border-[#00B8D4]/50 px-3 py-2 text-xs font-mono-hud text-[#7DF9FF] hud-chamfer-sm flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-[#7DF9FF]" />
          <span>Location: {locationLabel}</span>
        </div>
      </div>
    </div>
  );
};

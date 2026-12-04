import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, LocateFixed, Navigation, Route as RouteIcon, Search, X } from 'lucide-react';
import { UnitSystem } from '../utils/carMods';
import { headingToCardinal } from '../utils/telemetry';

interface MapsViewProps {
  gpsPosition: { lat: number; lng: number } | null;
  gpsActive: boolean;
  gpsHeadingDeg: number | null;
  gpsError: string | null;
  units: UnitSystem;
  onToggleGps: () => void;
}

interface SelectedDestination {
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  steps: string[];
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

interface InnerNavMapProps extends MapsViewProps {
  destination: SelectedDestination | null;
  onDestinationSelect: (dest: SelectedDestination | null) => void;
  routeSummary: RouteSummary | null;
  onRouteSummary: (summary: RouteSummary | null) => void;
  routeError: string | null;
  onRouteError: (msg: string | null) => void;
}

const DestinationSearchControl: React.FC<{
  gpsPosition: { lat: number; lng: number } | null;
  onSelect: (dest: SelectedDestination) => void;
  onClear: () => void;
  hasDestination: boolean;
}> = ({ gpsPosition, onSelect, onClear, hasDestination }) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (!placesLib) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setSearching(true);
      setSearchError(null);
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        const request: google.maps.places.AutocompleteRequest = {
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          ...(gpsPosition
            ? {
                locationBias: {
                  center: gpsPosition,
                  radius: 40000,
                },
              }
            : {}),
        };
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
        if (!cancelled) {
          setSuggestions(res.suggestions ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setSuggestions([]);
          setSearchError('Unable to fetch place suggestions. Check network or API status.');
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query, gpsPosition]);

  const handlePickSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        if (loc) {
          onSelect({
            name: place.displayName || suggestion.placePrediction.text.text,
            address: place.formattedAddress || '',
            location: { lat: loc.lat(), lng: loc.lng() },
          });
          setQuery(place.displayName || suggestion.placePrediction.text.text);
          setSuggestions([]);
          sessionTokenRef.current = null;
        }
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSearchError('Could not load destination coordinates.');
      }
    },
    [placesLib, onSelect]
  );

  return (
    <div className="relative flex-1 min-w-[260px]">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search destination address or place..."
          aria-label="Search navigation destination"
          className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#0A0D12] border border-[#232D3F] rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#C8102E]/60"
        />
        {(query || hasDestination) && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              sessionTokenRef.current = null;
              onClear();
            }}
            aria-label="Clear destination"
            className="absolute right-2.5 p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {searching && (
        <div className="mt-1.5 text-xs text-slate-400">Searching places...</div>
      )}
      {searchError && (
        <div role="alert" className="mt-1.5 text-xs text-amber-400">
          {searchError}
        </div>
      )}

      {suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="Destination suggestions"
          className="absolute z-30 mt-1.5 w-full bg-[#121720] border border-[#283448] rounded-lg divide-y divide-[#1C2433] shadow-xl max-h-60 overflow-y-auto"
        >
          {suggestions.map((item) => {
            const pred = item.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handlePickSuggestion(item)}
                  className="w-full text-left px-3.5 py-2.5 text-sm text-slate-200 hover:bg-[#1B2435] transition-colors cursor-pointer"
                >
                  {pred.text.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const RouteOverlayController: React.FC<{
  origin: google.maps.LatLngLiteral | null;
  destination: SelectedDestination | null;
  onSummary: (summary: RouteSummary | null) => void;
  onError: (msg: string | null) => void;
}> = ({ origin, destination, onSummary, onError }) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!map) return;
    if (destination && !origin) {
      map.panTo(destination.location);
      map.setZoom(14);
    } else if (origin && !destination) {
      map.panTo(origin);
      map.setZoom(14);
    }
  }, [map, origin, destination]);

  useEffect(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || !origin || !destination) {
      onSummary(null);
      onError(null);
      return;
    }

    let cancelled = false;
    onError(null);

    const request: google.maps.routes.ComputeRoutesRequest = {
      origin,
      destination: destination.location,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    routesLib.Route.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled) return;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onSummary(null);
          onError('No driving route found between your GPS location and destination.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: '#E11D48',
            strokeWeight: 6,
            strokeOpacity: 0.92,
          });
          poly.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const legs = primaryRoute.legs ?? [];
        const steps: string[] = [];
        legs.forEach((leg) => {
          leg.steps?.forEach((step) => {
            if (step.instructions) {
              steps.push(step.instructions);
            }
          });
        });

        onSummary({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          steps: steps.slice(0, 12),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSummary(null);
        onError('Unable to compute route. Verify GPS location or network connection.');
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin, destination, onSummary, onError]);

  return null;
};

const NavigationWorkspace: React.FC<InnerNavMapProps> = ({
  gpsPosition,
  gpsActive,
  gpsHeadingDeg,
  gpsError,
  units,
  onToggleGps,
  destination,
  onDestinationSelect,
  routeSummary,
  onRouteSummary,
  routeError,
  onRouteError,
}) => {
  const formatDistance = (meters: number) => {
    if (units === 'metric') {
      return `${(meters / 1000).toFixed(1)} km`;
    }
    return `${(meters / 1609.344).toFixed(1)} mi`;
  };

  const formatDuration = (ms: number) => {
    const mins = Math.max(1, Math.round(ms / 60000));
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return `${hrs} hr ${rem} min`;
  };

  return (
    <div className="space-y-5">
      {/* Navigation Control Bar */}
      <section className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
        <DestinationSearchControl
          gpsPosition={gpsPosition}
          onSelect={onDestinationSelect}
          onClear={() => {
            onDestinationSelect(null);
            onRouteSummary(null);
            onRouteError(null);
          }}
          hasDestination={Boolean(destination)}
        />

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleGps}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              gpsActive
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30'
                : 'bg-[#161E2B] hover:bg-[#1E2839] text-slate-100 border border-[#283448]'
            }`}
          >
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
            {gpsActive ? 'Stop Live GPS' : 'Enable Live GPS'}
          </button>
        </div>

        {gpsError && (
          <div role="alert" className="w-full text-xs text-amber-400">
            {gpsError}
          </div>
        )}
      </section>

      {/* Main Map + Route Guidance Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-[#0F141C] border border-[#1E2736] rounded-xl overflow-hidden min-h-[480px] h-[560px]">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={gpsPosition ?? { lat: 39.8283, lng: -98.5795 }}
            defaultZoom={gpsPosition ? 14 : 4}
            gestureHandling="greedy"
            colorScheme="DARK"
            streetViewControl={false}
            mapTypeControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {gpsPosition && (
              <AdvancedMarker position={gpsPosition} title="Current Vehicle Location">
                <Pin background="#22C55E" borderColor="#052E16" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}
            {destination && (
              <AdvancedMarker position={destination.location} title={destination.name}>
                <Pin background="#C8102E" borderColor="#450A0A" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            )}
            <RouteOverlayController
              origin={gpsPosition}
              destination={destination}
              onSummary={onRouteSummary}
              onError={onRouteError}
            />
          </GoogleMap>
        </div>

        {/* Route & GPS Telemetry Sidebar */}
        <aside className="lg:col-span-4 bg-[#0F141C] border border-[#1E2736] rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E2736] pb-3.5">
              <h2 className="font-display text-base font-semibold text-slate-100 flex items-center gap-2">
                <Navigation className="w-4 h-4 text-[#E11D48]" aria-hidden="true" />
                <span>Route Guidance</span>
              </h2>
              <span className="text-xs font-mono text-slate-400 flex items-center gap-1 tabular-nums">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                {headingToCardinal(gpsHeadingDeg)}
              </span>
            </div>

            {routeError && (
              <div role="alert" className="text-xs text-amber-400 bg-[#0A0D12] border border-amber-500/30 rounded-lg p-3">
                {routeError}
              </div>
            )}

            {destination ? (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-4 space-y-2">
                <div className="text-xs text-slate-400">Destination</div>
                <div className="text-sm font-semibold text-slate-100">{destination.name}</div>
                {destination.address && (
                  <div className="text-xs text-slate-400">{destination.address}</div>
                )}

                {routeSummary ? (
                  <div className="grid grid-cols-2 gap-3 pt-3 mt-2 border-t border-[#1C2433]">
                    <div>
                      <div className="text-xs text-slate-500">Distance</div>
                      <div className="font-mono text-lg font-bold text-white tabular-nums">
                        {formatDistance(routeSummary.distanceMeters)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-500">Est. Drive Time</div>
                      <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                        {formatDuration(routeSummary.durationMillis)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 pt-2 border-t border-[#1C2433]">
                    {gpsPosition
                      ? 'Computing driving route...'
                      : 'Enable Live GPS to calculate turn-by-turn route from your current location.'}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#0A0D12] border border-[#1C2433] rounded-lg p-4 space-y-2">
                <div className="text-sm font-medium text-slate-200 flex items-center gap-2">
                  <RouteIcon className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>No active route</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Search any destination above and enable Live GPS to calculate real-time driving directions and distance via Google Maps Routes API.
                </p>
              </div>
            )}

            {routeSummary && routeSummary.steps.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Maneuvers</div>
                <ol className="bg-[#0A0D12] border border-[#1C2433] rounded-lg divide-y divide-[#18202E] max-h-56 overflow-y-auto text-xs text-slate-300">
                  {routeSummary.steps.map((step, idx) => (
                    <li key={idx} className="px-3.5 py-2.5 flex gap-2.5">
                      <span className="font-mono text-slate-500 tabular-nums">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <div className="border-t border-[#1E2736] pt-3.5 space-y-1 text-xs text-slate-400 font-mono tabular-nums">
            <div className="flex justify-between">
              <span>GPS Fix</span>
              <span className={gpsActive ? 'text-emerald-400' : 'text-slate-500'}>
                {gpsPosition
                  ? `${gpsPosition.lat.toFixed(4)}, ${gpsPosition.lng.toFixed(4)}`
                  : gpsActive
                    ? 'Acquiring...'
                    : 'Off'}
              </span>
            </div>
            <div className="text-[11px] font-sans text-slate-500 pt-1">
              Location access is explicit and revocable via Enable / Stop Live GPS.
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
};

export const MapsView: React.FC<MapsViewProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [destination, setDestination] = useState<SelectedDestination | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  if (!apiKey) {
    return (
      <section className="bg-[#0F141C] border border-[#1E2736] rounded-xl p-8 text-center space-y-2">
        <h1 className="font-display text-lg font-semibold text-slate-100">
          Google Maps API Key Not Configured
        </h1>
        <p className="text-sm text-slate-400 max-w-lg mx-auto">
          Set <code className="text-slate-200">VITE_GOOGLE_MAPS_API_KEY</code> in your environment secrets to activate live Google Maps navigation, Places autocomplete, and Routes API guidance.
        </p>
      </section>
    );
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="US">
      <NavigationWorkspace
        {...props}
        destination={destination}
        onDestinationSelect={setDestination}
        routeSummary={routeSummary}
        onRouteSummary={setRouteSummary}
        routeError={routeError}
        onRouteError={setRouteError}
      />
    </APIProvider>
  );
};

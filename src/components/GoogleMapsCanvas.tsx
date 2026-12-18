import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
} from '@vis.gl/react-google-maps';
import { Navigation, ExternalLink, Plus } from 'lucide-react';
import { CampusMapPin } from '../utils/campusMapPins';
import { pinDirectionsDestination, pinSearchQuery } from '../utils/campusMapPins';
import {
  GoogleMapType,
  buildDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  buildOpenInGoogleMapsUrl,
} from '../utils/googleMaps';

interface MapCamera {
  lat: number;
  lng: number;
  zoom: number;
}

interface GoogleMapsCanvasProps {
  apiKey: string | null;
  mapType: GoogleMapType;
  camera: MapCamera;
  embedQuery: string;
  embedPlaceQuery: boolean;
  pins: CampusMapPin[];
  selectedPin: CampusMapPin | null;
  onSelectPin: (id: string) => void;
  onClearPin: () => void;
  onOpenComposerWithVenue?: (venueName: string, university: CampusMapPin['university']) => void;
}

const PIN_COLORS: Record<CampusMapPin['kind'], { background: string; border: string }> = {
  campus: { background: '#059669', border: '#064e3b' },
  hotspot: { background: '#f59e0b', border: '#b45309' },
  hostel: { background: '#8b5cf6', border: '#6d28d9' },
  library: { background: '#0284c7', border: '#0369a1' },
  sports: { background: '#10b981', border: '#047857' },
  food: { background: '#f43f5e', border: '#be123c' },
  admin: { background: '#64748b', border: '#334155' },
  event: { background: '#a855f7', border: '#6b21a8' },
  whisper: { background: '#f97316', border: '#c2410c' },
  marketplace: { background: '#14b8a6', border: '#0f766e' },
};

function useMapColorScheme(): 'DARK' | 'LIGHT' {
  const read = () => (document.documentElement.classList.contains('dark') ? 'DARK' : 'LIGHT') as 'DARK' | 'LIGHT';
  const [scheme, setScheme] = useState<'DARK' | 'LIGHT'>(read);

  useEffect(() => {
    const observer = new MutationObserver(() => setScheme(read()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return scheme;
}

function FlyTo({ camera }: { camera: MapCamera }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.moveCamera({ center: { lat: camera.lat, lng: camera.lng }, zoom: camera.zoom });
  }, [map, camera.lat, camera.lng, camera.zoom]);

  return null;
}

function JsCampusMap({
  mapType,
  camera,
  pins,
  selectedPin,
  onSelectPin,
  onClearPin,
  onOpenComposerWithVenue,
}: Omit<GoogleMapsCanvasProps, 'apiKey' | 'embedQuery' | 'embedPlaceQuery'>) {
  const colorScheme = useMapColorScheme();

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={{ lat: camera.lat, lng: camera.lng }}
      defaultZoom={camera.zoom}
      mapTypeId={mapType}
      colorScheme={colorScheme}
      gestureHandling="greedy"
      disableDefaultUI={false}
      fullscreenControl
      zoomControl
      clickableIcons
      reuseMaps={false}
      style={{ width: '100%', height: '100%' }}
    >
      <FlyTo camera={camera} />
      {pins.map((pin) => {
        const colors = PIN_COLORS[pin.kind];
        return (
          <AdvancedMarker
            key={pin.id}
            position={{ lat: pin.lat, lng: pin.lng }}
            title={pin.name}
            onClick={() => onSelectPin(pin.id)}
          >
            <Pin
              background={colors.background}
              borderColor={colors.border}
              glyphColor="#ffffff"
              scale={selectedPin?.id === pin.id ? 1.35 : 1.05}
            />
          </AdvancedMarker>
        );
      })}
      {selectedPin && (
        <InfoWindow
          position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
          onCloseClick={onClearPin}
          maxWidth={300}
        >
          <div className="p-1 space-y-2 text-slate-900 font-sans">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                {selectedPin.university} · {selectedPin.kind}
              </div>
              <h3 className="font-bold text-sm leading-tight">{selectedPin.name}</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{selectedPin.description}</p>
            {selectedPin.detail && (
              <p className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
                {selectedPin.detail}
              </p>
            )}
            <div className="flex flex-col gap-1.5 pt-1">
              {onOpenComposerWithVenue && (
                <button
                  type="button"
                  onClick={() => onOpenComposerWithVenue(selectedPin.name, selectedPin.university)}
                  className="w-full py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Spill tea at this spot
                </button>
              )}
              <a
                href={buildDirectionsUrl(pinDirectionsDestination(selectedPin))}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Navigation className="w-3.5 h-3.5" />
                Get directions
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
              <a
                href={buildOpenInGoogleMapsUrl(pinSearchQuery(selectedPin))}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-1.5 px-2 text-slate-600 text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                Open in Google Maps
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}

function EmbedCampusMap({
  mapType,
  camera,
  embedQuery,
  embedPlaceQuery,
  label,
}: {
  mapType: GoogleMapType;
  camera: MapCamera;
  embedQuery: string;
  embedPlaceQuery: boolean;
  label: string;
}) {
  const src = buildGoogleMapsEmbedUrl({
    query: embedQuery,
    lat: camera.lat,
    lng: camera.lng,
    zoom: camera.zoom,
    mapType,
    preferPlaceQuery: embedPlaceQuery,
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    const timer = window.setTimeout(() => setLoaded(true), 8000);
    return () => window.clearTimeout(timer);
  }, [src]);

  return (
    <>
      {!loaded && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0b1220] text-slate-300">
          <div className="text-center space-y-2">
            <div className="mx-auto h-8 w-8 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
            <p className="text-xs font-medium">Loading Google Maps…</p>
          </div>
        </div>
      )}
      <iframe
        title={`Google Map of ${label}`}
        src={src}
        className="w-full h-full border-0"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        onLoad={() => setLoaded(true)}
      />
    </>
  );
}

export const GoogleMapsCanvas: React.FC<GoogleMapsCanvasProps> = (props) => {
  const [jsFailed, setJsFailed] = useState(false);
  const useJsApi = Boolean(props.apiKey) && !jsFailed;

  useLayoutEffect(() => {
    const fail = () => setJsFailed(true);
    window.addEventListener('gmp-quota-exceeded', fail);
    return () => window.removeEventListener('gmp-quota-exceeded', fail);
  }, []);

  if (!useJsApi) {
    return (
      <EmbedCampusMap
        mapType={props.mapType}
        camera={props.camera}
        embedQuery={props.embedQuery}
        embedPlaceQuery={props.embedPlaceQuery}
        label={props.selectedPin?.name || props.embedQuery}
      />
    );
  }

  return (
    <APIProvider
      apiKey={props.apiKey as string}
      language="en"
      region="ZM"
      onError={() => setJsFailed(true)}
    >
      <JsCampusMap
        mapType={props.mapType}
        camera={props.camera}
        pins={props.pins}
        selectedPin={props.selectedPin}
        onSelectPin={props.onSelectPin}
        onClearPin={props.onClearPin}
        onOpenComposerWithVenue={props.onOpenComposerWithVenue}
      />
    </APIProvider>
  );
};

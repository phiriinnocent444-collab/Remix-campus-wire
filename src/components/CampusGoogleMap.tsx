import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building,
  Calendar,
  Coffee,
  Compass,
  ExternalLink,
  Flame,
  GraduationCap,
  MapPin,
  MessageSquare,
  Navigation,
  Plus,
  Search,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import { UNIVERSITIES } from '../data/mockData';
import { getCampusTarget } from '../data/zambiaCampuses';
import { GossipPost, UniversityId } from '../types';
import { MarketplaceProduct } from '../types/marketplace';
import { GoogleMapsCanvas } from './GoogleMapsCanvas';
import {
  CampusMapPin,
  MapLayerId,
  collectCampusMapPins,
  filterCampusMapPins,
  findPinForQuery,
  pinDirectionsDestination,
  pinSearchQuery,
} from '../utils/campusMapPins';
import {
  GoogleMapType,
  buildDirectionsUrl,
  buildOpenInGoogleMapsUrl,
  resolveGoogleMapsApiKey,
} from '../utils/googleMaps';

interface MapFocus {
  token: number;
  query: string;
}

interface CampusGoogleMapProps {
  selectedUniversity: UniversityId;
  onSelectUniversity: (uni: UniversityId) => void;
  posts?: GossipPost[];
  products?: MarketplaceProduct[];
  focus?: MapFocus | null;
  onOpenComposerWithVenue?: (venueName: string, university: UniversityId) => void;
  onViewEventsForVenue?: (venueName: string) => void;
  onOpenWhisper?: (postId: string) => void;
  onOpenProduct?: (productId: string) => void;
}

const LAYERS: { id: MapLayerId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'campus', label: 'Campuses' },
  { id: 'hotspot', label: 'Hotspots' },
  { id: 'hostel', label: 'Hostels' },
  { id: 'library', label: 'Libraries' },
  { id: 'sports', label: 'Sports' },
  { id: 'food', label: 'Food' },
  { id: 'event', label: 'Events' },
  { id: 'whisper', label: 'Whispers' },
  { id: 'marketplace', label: 'Store' },
];

function layerIcon(kind: string) {
  switch (kind) {
    case 'campus':
      return <GraduationCap className="w-3.5 h-3.5" />;
    case 'hotspot':
      return <Flame className="w-3.5 h-3.5" />;
    case 'hostel':
      return <Building className="w-3.5 h-3.5" />;
    case 'library':
      return <BookOpen className="w-3.5 h-3.5" />;
    case 'sports':
      return <Trophy className="w-3.5 h-3.5" />;
    case 'food':
      return <Coffee className="w-3.5 h-3.5" />;
    case 'event':
      return <Calendar className="w-3.5 h-3.5" />;
    case 'whisper':
      return <MessageSquare className="w-3.5 h-3.5" />;
    case 'marketplace':
      return <ShoppingBag className="w-3.5 h-3.5" />;
    default:
      return <MapPin className="w-3.5 h-3.5" />;
  }
}

export const CampusGoogleMap: React.FC<CampusGoogleMapProps> = ({
  selectedUniversity,
  onSelectUniversity,
  posts = [],
  products = [],
  focus,
  onOpenComposerWithVenue,
  onViewEventsForVenue,
  onOpenWhisper,
  onOpenProduct,
}) => {
  const apiKey = resolveGoogleMapsApiKey(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
  const [mapType, setMapType] = useState<GoogleMapType>('roadmap');
  const [layer, setLayer] = useState<MapLayerId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [externalQuery, setExternalQuery] = useState<string | null>(null);

  const allPins = useMemo(() => collectCampusMapPins({ posts, products }), [posts, products]);
  const visiblePins = useMemo(
    () => filterCampusMapPins(allPins, { university: selectedUniversity, layer, search: searchQuery }),
    [allPins, selectedUniversity, layer, searchQuery]
  );

  const selectedPin = allPins.find((pin) => pin.id === selectedPinId) ?? null;
  const campus = getCampusTarget(selectedUniversity);
  const focusToken = useRef<number | null>(null);

  useEffect(() => {
    if (focus && focus.token !== focusToken.current) return;
    setSelectedPinId(null);
    setExternalQuery(null);
  }, [selectedUniversity]);

  useEffect(() => {
    if (!focus?.query || focusToken.current === focus.token) return;
    focusToken.current = focus.token;
    setLayer('all');
    setSearchQuery('');
    const match = findPinForQuery(allPins, focus.query, selectedUniversity);
    setSelectedPinId(match?.id ?? null);
    setExternalQuery(match ? null : focus.query);
  }, [focus?.token, focus?.query, allPins, selectedUniversity]);

  useEffect(() => {
    if (!selectedPinId) return;
    document.getElementById(`map-pin-${selectedPinId}`)?.scrollIntoView({ block: 'nearest' });
  }, [selectedPinId, visiblePins.length]);

  const pinCampus = selectedPin ? getCampusTarget(selectedPin.university) : campus;
  const camera = selectedPin
    ? {
        lat: selectedPin.lat,
        lng: selectedPin.lng,
        zoom: selectedPin.kind === 'campus' ? pinCampus.zoom : 17,
      }
    : { lat: campus.lat, lng: campus.lng, zoom: campus.zoom };
  const mapPins =
    selectedPin && !visiblePins.some((pin) => pin.id === selectedPin.id)
      ? [selectedPin, ...visiblePins]
      : visiblePins;

  const embedQuery = selectedPin?.mapsQuery ?? externalQuery ?? campus.mapsQuery;
  const embedPlaceQuery = selectedPin ? selectedPin.preferPlaceQuery : true;
  const openQuery = selectedPin ? pinSearchQuery(selectedPin) : externalQuery ?? campus.mapsQuery;
  const directionsQuery = selectedPin ? pinDirectionsDestination(selectedPin) : externalQuery ?? campus.mapsQuery;
  const placeLabel = selectedPin?.name ?? (selectedUniversity === 'all' ? 'All Zambian universities' : campus.mapsQuery);

  const selectUniversity = (id: UniversityId) => {
    setSelectedPinId(null);
    setExternalQuery(null);
    onSelectUniversity(id);
  };

  return (
    <div className="space-y-4 w-full min-w-0 max-w-full">
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                <span>Zambian Campus Google Map</span>
                <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  Live Google Maps
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {placeLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(['roadmap', 'satellite', 'hybrid'] as GoogleMapType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMapType(type)}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg capitalize cursor-pointer ${
                    mapType === type
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
            <a
              href={buildOpenInGoogleMapsUrl(openQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Google Maps
            </a>
            <a
              href={buildDirectionsUrl(directionsQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-emerald-500"
            >
              <Navigation className="w-3.5 h-3.5 text-emerald-500" />
              Get directions
            </a>
          </div>
        </div>

        <div className="flex w-full max-w-full gap-2 overflow-x-auto pb-1">
          {UNIVERSITIES.map((uni) => {
            const active = selectedUniversity === uni.id;
            return (
              <button
                key={uni.id}
                type="button"
                onClick={() => selectUniversity(uni.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-500/50'
                }`}
              >
                {uni.shortName}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search campus, hostel, event, whisper, or store drop..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex w-full max-w-full gap-1.5 overflow-x-auto pb-1">
            {LAYERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLayer(item.id)}
                className={`shrink-0 px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer inline-flex items-center gap-1 ${
                  layer === item.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                {layerIcon(item.id)}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-[#0b1220] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm relative h-[min(70vh,540px)] sm:h-[620px]">
          <GoogleMapsCanvas
            apiKey={apiKey}
            mapType={mapType}
            camera={camera}
            embedQuery={embedQuery}
            embedPlaceQuery={embedPlaceQuery}
            pins={mapPins}
            selectedPin={selectedPin}
            onSelectPin={setSelectedPinId}
            onClearPin={() => setSelectedPinId(null)}
            onOpenComposerWithVenue={onOpenComposerWithVenue}
          />
          <div className="absolute top-3 left-3 z-20 max-w-[70%] pointer-events-none">
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">{placeLabel}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-auto lg:h-[620px] max-h-[620px]">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-emerald-500" />
              Places ({visiblePins.length})
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tap a place to center Google Maps. All Campuses shows every university plus located events.
            </p>
          </div>

          {selectedPin && (
            <div className="mt-3 p-3 rounded-2xl border border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/30 shrink-0 space-y-2">
              <div className="flex items-start gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  {layerIcon(selectedPin.kind)}
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-slate-900 dark:text-white leading-tight">{selectedPin.name}</h4>
                  <p className="text-[10px] uppercase text-slate-500">{selectedPin.university} · {selectedPin.kind}</p>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3">{selectedPin.description}</p>
              {selectedPin.detail && (
                <p className="text-[10px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50 rounded-lg px-2 py-1">
                  {selectedPin.detail}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <a
                  href={buildOpenInGoogleMapsUrl(pinSearchQuery(selectedPin))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-emerald-600 text-white"
                >
                  <ExternalLink className="w-3 h-3" />
                  Google Maps
                </a>
                <a
                  href={buildDirectionsUrl(pinDirectionsDestination(selectedPin))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Navigation className="w-3 h-3" />
                  Directions
                </a>
                {onOpenComposerWithVenue && selectedPin.university !== undefined && (
                  <button
                    type="button"
                    onClick={() => onOpenComposerWithVenue(selectedPin.name, selectedPin.university)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Spill tea
                  </button>
                )}
                {selectedPin.kind === 'event' && onViewEventsForVenue && (
                  <button
                    type="button"
                    onClick={() => onViewEventsForVenue(selectedPin.campusBranch)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Calendar className="w-3 h-3" />
                    Events
                  </button>
                )}
                {selectedPin.kind === 'whisper' && selectedPin.sourceId && onOpenWhisper && (
                  <button
                    type="button"
                    onClick={() => onOpenWhisper(selectedPin.sourceId as string)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <MessageSquare className="w-3 h-3" />
                    Open whisper
                  </button>
                )}
                {selectedPin.kind === 'marketplace' && selectedPin.sourceId && onOpenProduct && (
                  <button
                    type="button"
                    onClick={() => onOpenProduct(selectedPin.sourceId as string)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    Open listing
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2 pt-3 pr-1 min-h-[220px]">
            {visiblePins.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                No places match that campus, layer, or search.
              </div>
            ) : (
              visiblePins.map((pin) => {
                const active = selectedPin?.id === pin.id;
                return (
                  <button
                    key={pin.id}
                    id={`map-pin-${pin.id}`}
                    type="button"
                    onClick={() => {
                      setExternalQuery(null);
                      setSelectedPinId(pin.id);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border cursor-pointer ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          active ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {layerIcon(pin.kind)}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-xs text-slate-900 dark:text-white leading-tight truncate">{pin.name}</h4>
                        <span className="text-[10px] text-slate-500 uppercase">
                          {pin.university} · {pin.campusBranch}
                        </span>
                      </div>
                    </div>
                    {pin.detail && (
                      <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400 truncate">{pin.detail}</p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

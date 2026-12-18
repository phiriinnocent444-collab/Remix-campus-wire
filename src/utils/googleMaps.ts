export type GoogleMapType = 'roadmap' | 'satellite' | 'hybrid';

export interface MapViewRequest {
  query: string;
  lat?: number;
  lng?: number;
  zoom: number;
  mapType: GoogleMapType;
  /** Search a place name instead of dropping a coordinate pin. */
  preferPlaceQuery?: boolean;
}

/**
 * Demo key previously shipped in netlify.toml and .env.example.
 * It is quota-exhausted and paints an API error over the map, so it is
 * treated as "no key" and the embed is used instead.
 */
export const EXHAUSTED_DEMO_MAPS_KEY = 'AIzaSyBXZOIL2J_UckXJsUmXxQ0NHxRydEIw2Xs';

/**
 * Returns a Maps JavaScript API key only when one is actually configured.
 * Empty values, placeholders, and the exhausted demo key return null so the
 * app can use the keyless Google Maps embed.
 */
export function resolveGoogleMapsApiKey(raw: string | undefined | null): string | null {
  const key = (raw ?? '').trim().replace(/^["']|["']$/g, '');
  if (!key) return null;
  if (key === EXHAUSTED_DEMO_MAPS_KEY) return null;

  const upper = key.toUpperCase();
  if (
    upper.includes('YOUR_') ||
    upper.includes('MY_') ||
    upper.includes('REPLACE') ||
    upper.includes('API_KEY') ||
    upper.includes('CHANGEME') ||
    upper === 'UNDEFINED' ||
    upper === 'NULL' ||
    key.length < 20
  ) {
    return null;
  }

  return key;
}

function embedMapTypeCode(mapType: GoogleMapType): 0 | 1 | 2 {
  if (mapType === 'satellite') return 1;
  if (mapType === 'hybrid') return 2;
  return 0;
}

/** Keep place text inside the embed `pb` payload without breaking its `!` fields. */
function embedPbText(value: string): string {
  return encodeURIComponent(value.replace(/!/g, ' ').replace(/\s+/g, ' ').trim())
    .replace(/%20/g, '+')
    .replace(/%2C/gi, ',')
    .replace(/%2B/gi, '+');
}

/**
 * Keyless interactive Google Map.
 * Points straight at the frameable `/maps/embed` page (no API key). The older
 * `output=embed` URL 301s with `X-Frame-Options: SAMEORIGIN`, which blanks the
 * iframe, so this builder uses the final embed target.
 * Map type codes: 0 roadmap, 1 satellite, 2 hybrid.
 */
export function buildGoogleMapsEmbedUrl(view: MapViewRequest): string {
  const hasPoint = typeof view.lat === 'number' && typeof view.lng === 'number';
  const query = view.preferPlaceQuery || !hasPoint ? view.query : `${view.lat},${view.lng}`;
  const zoom = Math.max(1, Math.min(21, Math.round(view.zoom)));
  const pb = `!1m4!2m1!1s${embedPbText(query)}!5e${embedMapTypeCode(view.mapType)}!6i${zoom}!3m1!1sen!5m1!1sen`;
  return `https://www.google.com/maps/embed?origin=mfe&pb=${pb}`;
}

/** Official Maps URLs "search" link. No API key required. */
export function buildOpenInGoogleMapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Official Maps URLs directions link. No API key required. */
export function buildDirectionsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

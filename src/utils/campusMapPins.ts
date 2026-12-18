import { CAMPUS_EVENTS, CAMPUS_LOCATIONS } from '../data/campusLocationsAndEvents';
import { UNIVERSITIES } from '../data/mockData';
import { CAMPUS_TARGETS, getCampusTarget } from '../data/zambiaCampuses';
import { CampusLocation, GossipPost, UniversityId } from '../types';
import { MarketplaceProduct } from '../types/marketplace';

export type MapPinKind =
  | 'campus'
  | 'hotspot'
  | 'hostel'
  | 'library'
  | 'sports'
  | 'food'
  | 'admin'
  | 'event'
  | 'whisper'
  | 'marketplace';

export type MapLayerId = 'all' | MapPinKind;

export interface CampusMapPin {
  id: string;
  sourceId?: string;
  name: string;
  university: Exclude<UniversityId, 'all'>;
  campusBranch: string;
  kind: MapPinKind;
  lat: number;
  lng: number;
  description: string;
  detail?: string;
  mapsQuery: string;
  preferPlaceQuery: boolean;
}

const STOP_WORDS = new Set([
  'campus',
  'university',
  'road',
  'main',
  'hall',
  'block',
  'great',
  'east',
  'north',
  'the',
  'and',
  'college',
  'school',
  'zambia',
  'lusaka',
]);

const MAX_WHISPERS = 40;

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function offsetPoint(lat: number, lng: number, id: string, meters: number): { lat: number; lng: number } {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const angle = (unsigned % 360) * (Math.PI / 180);
  const radius = meters * (0.55 + ((unsigned >>> 8) % 45) / 100);
  const dLat = (radius * Math.cos(angle)) / 111320;
  const dLng = (radius * Math.sin(angle)) / (111320 * Math.cos((lat * Math.PI) / 180));
  return { lat: round6(lat + dLat), lng: round6(lng + dLng) };
}

function universityInfo(id: UniversityId) {
  return UNIVERSITIES.find((uni) => uni.id === id);
}

function landmarkScore(location: CampusLocation, text: string): number {
  const haystack = text.toLowerCase();
  const name = location.name.toLowerCase();
  if (haystack.includes(name)) return 100;

  const tokens = name.split(/[^a-z0-9]+/).filter((token) => token.length > 3 && !STOP_WORDS.has(token));
  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 12;
  }
  return score;
}

export function findLandmark(university: UniversityId, text: string): CampusLocation | undefined {
  const pool =
    university === 'all' ? CAMPUS_LOCATIONS : CAMPUS_LOCATIONS.filter((location) => location.university === university);
  const ranked = pool
    .map((location) => ({ location, score: landmarkScore(location, text) }))
    .filter((entry) => entry.score >= 12)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) return undefined;
  if (ranked.length > 1 && ranked[0].score === ranked[1].score) return undefined;
  return ranked[0].location;
}

function campusPins(): CampusMapPin[] {
  return CAMPUS_TARGETS.map((target) => {
    const info = universityInfo(target.id);
    return {
      id: `campus-${target.id}`,
      name: info?.name ?? target.mapsQuery,
      university: target.id as Exclude<UniversityId, 'all'>,
      campusBranch: info?.campuses[0] ?? info?.city ?? 'Main campus',
      kind: 'campus' as const,
      lat: target.lat,
      lng: target.lng,
      description: info ? `${info.city} · ${info.motto}` : target.mapsQuery,
      detail: info?.studentSlang,
      mapsQuery: target.mapsQuery,
      preferPlaceQuery: true,
    };
  });
}

function landmarkPins(): CampusMapPin[] {
  return CAMPUS_LOCATIONS.map((location) => {
    const campus = getCampusTarget(location.university);
    return {
      id: location.id,
      name: location.name,
      university: location.university as Exclude<UniversityId, 'all'>,
      campusBranch: location.campusBranch,
      kind: location.category,
      lat: location.lat,
      lng: location.lng,
      description: location.description,
      detail: location.popularWhisper || location.wiFiStatus,
      mapsQuery: `${location.name}, ${campus.mapsQuery}`,
      preferPlaceQuery: false,
    };
  });
}

function eventPins(): CampusMapPin[] {
  return CAMPUS_EVENTS.flatMap((event) => {
    if (!event.locationCoords || event.university === 'all') return [];
    return [
      {
        id: event.id,
        sourceId: event.id,
        name: event.title,
        university: event.university,
        campusBranch: event.venue,
        kind: 'event' as const,
        lat: event.locationCoords.lat,
        lng: event.locationCoords.lng,
        description: event.description,
        detail: `${event.date} · ${event.time} · ${event.venue}`,
        mapsQuery: `${event.venue}, Zambia`,
        preferPlaceQuery: true,
      },
    ];
  });
}

function isLocationTagged(post: GossipPost, landmark: CampusLocation | undefined): boolean {
  if (landmark) return true;
  if (post.eventVenue?.trim()) return true;
  if (post.campusBranch?.trim() && post.university !== 'all') return true;
  if ((post.category === 'hostel' || post.category === 'events') && post.university !== 'all') return true;
  return false;
}

function whisperPins(posts: GossipPost[]): CampusMapPin[] {
  const pins: CampusMapPin[] = [];
  for (const post of posts) {
    const text = `${post.title} ${post.content} ${post.eventVenue ?? ''} ${post.campusBranch ?? ''} ${(post.tags ?? []).join(' ')}`;
    const landmark = findLandmark(post.university, text);
    if (!isLocationTagged(post, landmark)) continue;

    const campusId = landmark?.university ?? (post.university !== 'all' ? post.university : undefined);
    if (!campusId || campusId === 'all') continue;
    const campus = getCampusTarget(campusId);
    const anchorLat = landmark?.lat ?? campus.lat;
    const anchorLng = landmark?.lng ?? campus.lng;
    const point = offsetPoint(anchorLat, anchorLng, post.id, landmark ? 35 : 90);

    pins.push({
      id: `whisper-${post.id}`,
      sourceId: post.id,
      name: post.title,
      university: campusId,
      campusBranch: post.eventVenue || post.campusBranch || landmark?.name || campus.mapsQuery,
      kind: 'whisper',
      lat: point.lat,
      lng: point.lng,
      description: post.content,
      detail: `@${post.authorAlias}`,
      mapsQuery: post.eventVenue
        ? `${post.eventVenue}, Zambia`
        : landmark
          ? `${landmark.name}, ${campus.mapsQuery}`
          : campus.mapsQuery,
      preferPlaceQuery: Boolean(post.eventVenue),
    });

    if (pins.length >= MAX_WHISPERS) break;
  }
  return pins;
}

function marketplacePins(products: MarketplaceProduct[]): CampusMapPin[] {
  return products.flatMap((product) => {
    if (product.university === 'all') return [];
    const text = `${product.campusLocation} ${product.title} ${product.tags.join(' ')}`;
    const landmark = findLandmark(product.university, text);
    const campus = getCampusTarget(product.university);
    const anchorLat = landmark?.lat ?? campus.lat;
    const anchorLng = landmark?.lng ?? campus.lng;
    const point = offsetPoint(anchorLat, anchorLng, product.id, landmark ? 45 : 110);

    return [
      {
        id: `market-${product.id}`,
        sourceId: product.id,
        name: product.title,
        university: product.university,
        campusBranch: product.campusLocation,
        kind: 'marketplace' as const,
        lat: point.lat,
        lng: point.lng,
        description: product.description,
        detail: `K${product.price.toLocaleString()} ZMW · ${product.campusLocation}`,
        mapsQuery: `${product.campusLocation}, Zambia`,
        preferPlaceQuery: false,
      },
    ];
  });
}

export function collectCampusMapPins(input: {
  posts?: GossipPost[];
  products?: MarketplaceProduct[];
} = {}): CampusMapPin[] {
  return [
    ...campusPins(),
    ...landmarkPins(),
    ...eventPins(),
    ...whisperPins(input.posts ?? []),
    ...marketplacePins(input.products ?? []),
  ];
}

export function filterCampusMapPins(
  pins: CampusMapPin[],
  input: { university: UniversityId; layer: MapLayerId; search: string }
): CampusMapPin[] {
  const query = input.search.trim().toLowerCase();

  return pins.filter((pin) => {
    if (input.university !== 'all' && pin.university !== input.university) return false;
    if (input.layer !== 'all' && pin.kind !== input.layer) return false;
    if (input.layer === 'all' && !query && input.university === 'all' && pin.kind !== 'campus' && pin.kind !== 'event') {
      return false;
    }
    if (!query) return true;

    const blob = `${pin.name} ${pin.description} ${pin.detail ?? ''} ${pin.campusBranch} ${pin.mapsQuery}`.toLowerCase();
    return blob.includes(query);
  });
}

export function findPinForQuery(
  pins: CampusMapPin[],
  query: string,
  university?: UniversityId
): CampusMapPin | undefined {
  const needle = query.trim().toLowerCase();
  if (!needle) return undefined;

  const tokens = needle.split(/[^a-z0-9]+/).filter((token) => token.length > 3 && !STOP_WORDS.has(token));
  const scored = pins
    .map((pin) => {
      const name = pin.name.toLowerCase();
      const detail = (pin.detail ?? '').toLowerCase();
      const mapsQuery = pin.mapsQuery.toLowerCase();
      const branch = pin.campusBranch.toLowerCase();
      let score = 0;

      if (name === needle || mapsQuery === needle || branch === needle) score = 100;
      else if (
        name.includes(needle) ||
        needle.includes(name) ||
        detail.includes(needle) ||
        mapsQuery.includes(needle) ||
        branch.includes(needle)
      ) {
        score = 60;
      } else if (tokens.some((token) => name.includes(token) || detail.includes(token) || branch.includes(token))) {
        score = 30;
      }

      if (score > 0 && university && university !== 'all' && pin.university === university) score += 5;
      return { pin, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored[0]?.pin;
}

export function pinSearchQuery(pin: CampusMapPin): string {
  if (pin.preferPlaceQuery) return pin.mapsQuery;
  return `${pin.lat},${pin.lng}`;
}

export function pinDirectionsDestination(pin: CampusMapPin): string {
  if (pin.kind === 'campus') return pin.mapsQuery;
  return `${pin.lat},${pin.lng}`;
}

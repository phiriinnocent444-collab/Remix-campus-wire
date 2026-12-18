import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_TARGETS } from '../data/zambiaCampuses';
import {
  buildDirectionsUrl,
  buildGoogleMapsEmbedUrl,
  buildOpenInGoogleMapsUrl,
  EXHAUSTED_DEMO_MAPS_KEY,
  resolveGoogleMapsApiKey,
} from './googleMaps';
import { collectCampusMapPins, filterCampusMapPins, findPinForQuery } from './campusMapPins';
import { GossipPost } from '../types';
import { MarketplaceProduct } from '../types/marketplace';

test('resolveGoogleMapsApiKey ignores empty, placeholder, and exhausted demo keys', () => {
  assert.equal(resolveGoogleMapsApiKey(undefined), null);
  assert.equal(resolveGoogleMapsApiKey(''), null);
  assert.equal(resolveGoogleMapsApiKey('  '), null);
  assert.equal(resolveGoogleMapsApiKey('YOUR_API_KEY'), null);
  assert.equal(resolveGoogleMapsApiKey('MY_GOOGLE_MAPS_API_KEY'), null);
  assert.equal(resolveGoogleMapsApiKey(EXHAUSTED_DEMO_MAPS_KEY), null);
  assert.equal(resolveGoogleMapsApiKey(`"${EXHAUSTED_DEMO_MAPS_KEY}"`), null);
});

test('resolveGoogleMapsApiKey keeps a real configured key', () => {
  const key = 'AIzaSyARealConfiguredKeyForTests12345';
  assert.equal(resolveGoogleMapsApiKey(key), key);
  assert.equal(resolveGoogleMapsApiKey(`  ${key}  `), key);
});

test('embed urls never include an API key and honor the map type', () => {
  const roadmap = buildGoogleMapsEmbedUrl({
    query: 'University of Zambia, Great East Road Campus, Lusaka, Zambia',
    zoom: 16,
    mapType: 'roadmap',
    preferPlaceQuery: true,
  });
  const satellite = buildGoogleMapsEmbedUrl({
    query: 'Monk Square',
    lat: -15.3923,
    lng: 28.3285,
    zoom: 17,
    mapType: 'satellite',
  });

  assert.equal(roadmap.startsWith('https://www.google.com/maps/embed?'), true);
  assert.equal(roadmap.includes('key='), false);
  assert.equal(satellite.includes('key='), false);
  assert.equal(roadmap.includes('5e0'), true);
  assert.equal(satellite.includes('5e1'), true);
  assert.equal(roadmap.includes('6i16'), true);
  assert.equal(satellite.includes('-15.3923,28.3285'), true);
  assert.equal(roadmap.includes('University+of+Zambia'), true);

  const hybrid = buildGoogleMapsEmbedUrl({
    query: 'Copperbelt University',
    zoom: 15,
    mapType: 'hybrid',
    preferPlaceQuery: true,
  });
  assert.equal(hybrid.includes('5e2'), true);
  assert.equal(hybrid.includes('6i15'), true);
});

test('open and directions links use the keyless Maps URLs scheme', () => {
  const open = buildOpenInGoogleMapsUrl('Copperbelt University, Riverside Campus, Kitwe, Zambia');
  const directions = buildDirectionsUrl('-12.8052,28.2395');

  assert.equal(open.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
  assert.equal(open.includes('key='), false);
  assert.equal(directions.startsWith('https://www.google.com/maps/dir/?api=1&destination='), true);
  assert.equal(directions.includes('travelmode=driving'), true);
  assert.equal(directions.includes('key='), false);
});

test('every Zambian campus has coordinates inside Zambia', () => {
  assert.equal(CAMPUS_TARGETS.length, 12);
  const ids = CAMPUS_TARGETS.map((campus) => campus.id);
  for (const id of ['unza', 'cbu', 'nipa', 'mulungushi', 'lmmu', 'evelyn_hone', 'cavendish', 'zcas', 'apex', 'mukuba', 'nkrumah', 'eden']) {
    assert.equal(ids.includes(id as (typeof CAMPUS_TARGETS)[number]['id']), true);
  }
  for (const campus of CAMPUS_TARGETS) {
    assert.equal(campus.lat < -8 && campus.lat > -18, true, campus.id);
    assert.equal(campus.lng > 22 && campus.lng < 34, true, campus.id);
    assert.equal(campus.mapsQuery.toLowerCase().includes('zambia'), true);
  }
});

test('all-campuses view lists campus centers and located events', () => {
  const pins = collectCampusMapPins();
  const visible = filterCampusMapPins(pins, { university: 'all', layer: 'all', search: '' });
  const kinds = new Set(visible.map((pin) => pin.kind));

  assert.equal(visible.filter((pin) => pin.kind === 'campus').length, 12);
  assert.equal(kinds.has('event'), true);
  assert.equal(kinds.has('hostel'), false);
  assert.equal(kinds.has('marketplace'), false);
});

test('campus, hostel, and search filters narrow the map', () => {
  const pins = collectCampusMapPins();
  const unza = filterCampusMapPins(pins, { university: 'unza', layer: 'all', search: '' });
  assert.equal(unza.every((pin) => pin.university === 'unza'), true);
  assert.equal(unza.some((pin) => pin.name.includes('Monk Square')), true);
  assert.equal(unza.some((pin) => pin.university === 'cbu'), false);

  const hostels = filterCampusMapPins(pins, { university: 'all', layer: 'hostel', search: '' });
  assert.equal(hostels.length > 0, true);
  assert.equal(hostels.every((pin) => pin.kind === 'hostel'), true);

  const soweto = filterCampusMapPins(pins, { university: 'all', layer: 'all', search: 'soweto' });
  assert.equal(soweto.some((pin) => pin.name.includes('Soweto')), true);
});

test('marketplace items and location-tagged whispers become map pins', () => {
  const post: GossipPost = {
    id: 'post-lib',
    title: 'UNZA Main Library WiFi is flying',
    content: 'Basement sockets are back on at the quiet wing.',
    university: 'unza',
    campusBranch: 'Great East Road',
    category: 'exams',
    authorAlias: 'LibraryMonk',
    isAnonymous: false,
    upvotes: 3,
    downvotes: 0,
    commentsCount: 0,
    comments: [],
    timestamp: 'Just now',
    tags: ['Library'],
  };
  const untagged: GossipPost = {
    ...post,
    id: 'post-plain',
    title: 'Allowance rumours again',
    content: 'No location in this one.',
    campusBranch: undefined,
    category: 'gossip',
    tags: [],
  };
  const product: MarketplaceProduct = {
    id: 'prod-test',
    title: 'Engineering calculator',
    description: 'For the labs.',
    price: 400,
    currency: 'ZMW',
    category: 'tech',
    condition: 'brand_new',
    university: 'cbu',
    campusLocation: 'CBU Riverside Campus, Engineering Block A',
    images: [],
    sellerAlias: 'Tester',
    sellerUniversity: 'cbu',
    isVerifiedSeller: true,
    stock: 1,
    rating: 5,
    reviewsCount: 1,
    createdAt: '2026-01-01T00:00:00Z',
    tags: ['cbu'],
  };

  const pins = collectCampusMapPins({ posts: [post, untagged], products: [product] });
  const whisper = pins.find((pin) => pin.id === 'whisper-post-lib');
  const missing = pins.find((pin) => pin.id === 'whisper-post-plain');
  const listing = pins.find((pin) => pin.id === 'market-prod-test');

  assert.ok(whisper);
  assert.equal(whisper.university, 'unza');
  assert.equal(whisper.kind, 'whisper');
  assert.equal(missing, undefined);
  assert.ok(listing);
  assert.equal(listing.university, 'cbu');
  assert.equal(listing.detail?.includes('400'), true);

  const focused = findPinForQuery(pins, 'OYDC Arena, Great North Rd, Lusaka', 'unza');
  assert.ok(focused);
  assert.equal(focused.kind, 'event');
});

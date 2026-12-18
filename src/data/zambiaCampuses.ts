import { UniversityId } from '../types';

/**
 * Published coordinates for Zambian university campuses.
 * Place queries are what Google Maps searches, so the embed and
 * "Open in Google Maps" links snap to the official campus even when
 * a marker coordinate is only the campus center.
 *
 * Sources include Wikipedia campus coordinates, the Zambia PDU facility
 * navigator, GeoNames, and OpenStreetMap.
 */
export interface CampusTarget {
  id: UniversityId;
  lat: number;
  lng: number;
  zoom: number;
  mapsQuery: string;
}

export const ZAMBIA_OVERVIEW: CampusTarget = {
  id: 'all',
  lat: -14.1,
  lng: 28.35,
  zoom: 6,
  mapsQuery: 'universities in Zambia',
};

export const CAMPUS_TARGETS: CampusTarget[] = [
  {
    id: 'unza',
    lat: -15.3923,
    lng: 28.3285,
    zoom: 16,
    mapsQuery: 'University of Zambia, Great East Road Campus, Lusaka, Zambia',
  },
  {
    id: 'cbu',
    lat: -12.8052,
    lng: 28.2395,
    zoom: 16,
    mapsQuery: 'Copperbelt University, Riverside Campus, Kitwe, Zambia',
  },
  {
    id: 'nipa',
    lat: -15.4188,
    lng: 28.2914,
    zoom: 17,
    mapsQuery: 'National Institute of Public Administration, Dushambe Road, Lusaka, Zambia',
  },
  {
    id: 'mulungushi',
    lat: -14.2952,
    lng: 28.5603,
    zoom: 15,
    mapsQuery: 'Mulungushi University, Great North Road, Kabwe, Zambia',
  },
  {
    id: 'lmmu',
    lat: -15.385,
    lng: 28.3539,
    zoom: 16,
    mapsQuery: 'Levy Mwanawasa Medical University, Chainama Hill, Lusaka, Zambia',
  },
  {
    id: 'evelyn_hone',
    lat: -15.4169,
    lng: 28.2914,
    zoom: 17,
    mapsQuery: 'Evelyn Hone College, Church Road, Lusaka, Zambia',
  },
  {
    id: 'cavendish',
    lat: -15.4132,
    lng: 28.3204,
    zoom: 17,
    mapsQuery: 'Cavendish University Zambia, Longacres, Alick Nkhata Road, Lusaka, Zambia',
  },
  {
    id: 'zcas',
    lat: -15.4191,
    lng: 28.2867,
    zoom: 17,
    mapsQuery: 'ZCAS University, Dedan Kimathi Road, Lusaka, Zambia',
  },
  {
    id: 'apex',
    lat: -15.4765,
    lng: 28.3305,
    zoom: 16,
    mapsQuery: 'Lusaka Apex Medical University, Chalala, Lusaka, Zambia',
  },
  {
    id: 'mukuba',
    lat: -12.7229,
    lng: 28.1524,
    zoom: 15,
    mapsQuery: 'Mukuba University, Itimpi, Kitwe, Zambia',
  },
  {
    id: 'nkrumah',
    lat: -14.4447,
    lng: 28.4672,
    zoom: 16,
    mapsQuery: 'Kwame Nkrumah University, Munkoyo Campus, Kabwe, Zambia',
  },
  {
    id: 'eden',
    lat: -15.3637,
    lng: 28.4001,
    zoom: 16,
    mapsQuery: 'Eden University, Barlastone Park, Lusaka, Zambia',
  },
];

export function getCampusTarget(id: UniversityId): CampusTarget {
  if (id === 'all') return ZAMBIA_OVERVIEW;
  return CAMPUS_TARGETS.find((campus) => campus.id === id) ?? ZAMBIA_OVERVIEW;
}

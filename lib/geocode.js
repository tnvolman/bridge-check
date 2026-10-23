'use strict';

const CENSUS_ONELINE =
  'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress';

async function geocodeAddress(address) {
  const url = new URL(CENSUS_ONELINE);
  url.searchParams.set('address', address);
  url.searchParams.set('benchmark', 'Public_AR_Current');
  url.searchParams.set('format', 'json');

  const res = await fetch(url, {
    headers: { 'User-Agent': 'bridge-check-mcp/0.1 (census-geocoder)' },
  });
  if (!res.ok) {
    throw new Error(`Census Geocoder HTTP ${res.status}`);
  }
  const data = await res.json();
  const match = data?.result?.addressMatches?.[0];
  if (!match?.coordinates) {
    throw new Error('Address not found by Census Geocoder');
  }
  return {
    lat: match.coordinates.y,
    lon: match.coordinates.x,
    matchedAddress: match.matchedAddress,
  };
}

module.exports = { geocodeAddress };

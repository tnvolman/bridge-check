'use strict';

const EARTH_RADIUS_MI = 3958.7613;

function haversineMiles(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(a));
}

function bridgesWithin(bridges, lat, lon, radiusMiles) {
  const r = Number(radiusMiles);
  if (!Number.isFinite(r) || r <= 0) {
    throw new Error('radius must be a positive number (miles)');
  }
  const hits = [];
  for (const b of bridges) {
    const d = haversineMiles(lat, lon, b.lat, b.lon);
    if (d <= r) hits.push({ ...b, distanceMiles: Math.round(d * 1000) / 1000 });
  }
  hits.sort((a, b) => a.distanceMiles - b.distanceMiles);
  return hits;
}

module.exports = { haversineMiles, bridgesWithin };

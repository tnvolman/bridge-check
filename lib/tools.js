'use strict';

const { loadIndex, resolveBridge } = require('./data');
const { geocodeAddress } = require('./geocode');
const { bridgesWithin } = require('./spatial');

const DISCLAIMER =
  'Not for route clearance (FHWA). Data as of 2025 submission.';

function summarizeBridge(b) {
  return {
    structureNumber: b.structureNumber,
    id: b.id,
    lat: b.lat,
    lon: b.lon,
    condition: b.condition,
    yearBuilt: b.yearBuilt,
    lastInspectionDate: b.inspectionDate,
    postedLoad: b.operatingRating,
    location: b.location,
    feature: b.feature,
    disclaimer: DISCLAIMER,
  };
}

async function bridgesNear(args) {
  const index = loadIndex();
  let lat = args.lat;
  let lon = args.lon;
  let geocoded = null;

  if (args.address) {
    geocoded = await geocodeAddress(args.address);
    lat = geocoded.lat;
    lon = geocoded.lon;
  }

  if (lat == null || lon == null) {
    throw new Error('Provide address or both lat and lon');
  }

  const radius = args.radius != null ? args.radius : 5;
  const hits = bridgesWithin(index.bridges, Number(lat), Number(lon), radius);
  const limit = args.limit != null ? Math.min(Number(args.limit), 100) : 50;

  return {
    query: {
      lat: Number(lat),
      lon: Number(lon),
      radiusMiles: Number(radius),
      geocoded,
      bundledState: index.meta.state,
    },
    count: hits.length,
    bridges: hits.slice(0, limit).map(summarizeBridge),
    disclaimer: DISCLAIMER,
  };
}

function bridgeDetail(args) {
  const index = loadIndex();
  const b = resolveBridge(index, args.structure_number ?? args.structureNumber);
  if (!b) {
    throw new Error(`Bridge not found in bundled index: ${args.structure_number}`);
  }
  return {
    ...summarizeBridge(b),
    facilityCarried: b.facilityCarried,
    structureStatus: b.structureStatus,
    postingClass: b.postingClass,
    inventoryRoute: b.inventoryRoute,
    disclaimer: DISCLAIMER,
  };
}

const TOOL_DEFINITIONS = [
  {
    name: 'bridges_near',
    description:
      'Find bridges near a US address (Census Geocoder) or lat/lon within radius miles. Uses bundled NBI 2025 state index.',
    inputSchema: {
      type: 'object',
      properties: {
        address: { type: 'string', description: 'US mailing address (street number required)' },
        lat: { type: 'number' },
        lon: { type: 'number' },
        radius: { type: 'number', description: 'Search radius in miles (default 5)' },
        limit: { type: 'number', description: 'Max results (default 50, max 100)' },
      },
    },
  },
  {
    name: 'bridge_detail',
    description:
      'Return NBI condition (Good/Fair/Poor), last inspection, posted operating rating, and year built for a structure number.',
    inputSchema: {
      type: 'object',
      properties: {
        structure_number: {
          type: 'string',
          description: 'NBI structure number or full id (e.g. 037:2NC0328)',
        },
      },
      required: ['structure_number'],
    },
  },
];

async function callTool(name, args) {
  if (name === 'bridges_near') return bridgesNear(args || {});
  if (name === 'bridge_detail') return bridgeDetail(args || {});
  throw new Error(`Unknown tool: ${name}`);
}

module.exports = { TOOL_DEFINITIONS, callTool, bridgesNear, bridgeDetail, DISCLAIMER };

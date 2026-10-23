'use strict';

/** NBI ASCII record layout (445+ download fields). See FHWA format.cfm */

const CONDITION_FROM_RATING = (r) => {
  if (r === 'N' || r === '' || r === ' ') return 'Unknown';
  const n = Number(r);
  if (Number.isNaN(n)) return 'Unknown';
  if (n >= 7) return 'Good';
  if (n >= 5) return 'Fair';
  return 'Poor';
};

const CAT10_MAP = { G: 'Good', F: 'Fair', P: 'Poor', N: 'Unknown' };

// Item 70, Coding Guide p. 55. 5 is at or above legal loads; 0 is the low end.
const POSTING_70 = {
  '5': 'Equal to or above legal loads',
  '4': '0.1 - 9.9% below',
  '3': '10.0 - 19.9% below',
  '2': '20.0 - 29.9% below',
  '1': '30.0 - 39.9% below',
  '0': '> 39.9% below',
};

// Item 41, Coding Guide pp. 22–23. Closed is K. There is no code C.
const STATUS_41 = {
  A: 'Open',
  B: 'Open, posting recommended',
  D: 'Open, temporary shoring',
  E: 'Open, temporary structure',
  G: 'Not yet open',
  K: 'Closed',
  P: 'Posted',
  R: 'Posted for other restriction',
};

/**
 * Decode NBI DMS coordinate field (lat: 8 digits, lon: 9 digits).
 * Format: DDMMSSss / DDDMMSSss (last two digits = hundredths of a second).
 */
function decodeDmsField(raw, isLongitude) {
  const s = String(raw || '').trim();
  if (!s || /^0+$/.test(s)) return null;
  const width = isLongitude ? 9 : 8;
  const padded = s.padStart(width, '0');
  const degLen = isLongitude ? 3 : 2;
  const deg = Number(padded.slice(0, degLen));
  const min = Number(padded.slice(degLen, degLen + 2));
  const secWhole = Number(padded.slice(degLen + 2, degLen + 4));
  const secFrac = Number(padded.slice(degLen + 4, degLen + 6)) / 100;
  const seconds = secWhole + secFrac;
  let decimal = deg + min / 60 + seconds / 3600;
  if (isLongitude) decimal = -decimal;
  return decimal;
}

function slice(record, start, len) {
  return record.slice(start - 1, start - 1 + len);
}

function parseInspectionDate(mmYY) {
  const s = String(mmYY || '').trim();
  if (!/^\d{4}$/.test(s)) return null;
  const month = Number(s.slice(0, 2));
  const year = 2000 + Number(s.slice(2, 4));
  if (month < 1 || month > 12) return null;
  return `${year}-${String(month).padStart(2, '0')}`;
}

function shortTonsFromMetric(metricTons) {
  return Math.round(metricTons * 1.10231 * 10) / 10;
}

// Item 63, FHWA coding-guide revision of November 15, 2011.
// 6–8 and D–F report Item 64 as a rating factor. Every other code is metric tons.
const RATING_FACTOR_METHODS = new Set(['6', '7', '8', 'D', 'E', 'F']);

/**
 * Item 64, Coding Guide p. 43: 3 digits, XX.X metric tons, assumed decimal,
 * when Item 63 is a tons method.
 * 693 codes 69.3 metric tons (the guide's own example is 324 = 32.4).
 * 999 is not 99.9: the guide defines it as live load insignificant.
 * 000 is 0.0 and also marks a bridge under 2.7 metric tons, or a temporary bridge.
 * Item 63 codes 6, 7, 8, D, E, and F leave tonnage empty and say rating factor.
 */
function parseOperatingRating(raw, method) {
  const methodCode = String(method || '').trim().toUpperCase();
  if (RATING_FACTOR_METHODS.has(methodCode)) {
    return {
      metricTons: null,
      shortTons: null,
      meaning: 'Rating factor',
    };
  }
  const s = String(raw || '').trim();
  if (!s || !/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (n === 999) {
    return {
      metricTons: null,
      shortTons: null,
      meaning: 'Live load insignificant (structure under fill)',
    };
  }
  const metricTons = Math.round(n) / 10;
  const rating = {
    metricTons,
    shortTons: shortTonsFromMetric(metricTons),
  };
  if (n === 0) {
    rating.meaning = 'Under 2.7 metric tons, or a temporary bridge coded 000';
  }
  return rating;
}

function bridgeCondition(record) {
  const cat10 = slice(record, 434, 1).trim();
  if (cat10 && CAT10_MAP[cat10]) return CAT10_MAP[cat10];
  const cat23 = slice(record, 435, 1).trim();
  if (cat23) return CONDITION_FROM_RATING(cat23);
  // NBI record format: item 58 deck = 259, 59 superstructure = 260,
  // 60 substructure = 261, 62 culvert = 263. Position 262 is item 61
  // (channel). CAT23 is the lowest of 58, 59, 60, and 62, so 262 is excluded.
  const ratings = [259, 260, 261, 263].map((pos) => slice(record, pos, 1).trim());
  let worst = null;
  for (const r of ratings) {
    if (r === 'N' || r === '') continue;
    const n = Number(r);
    if (Number.isNaN(n)) continue;
    if (worst === null || n < worst) worst = n;
  }
  if (worst === null) return 'Unknown';
  return CONDITION_FROM_RATING(String(worst));
}

function makeBridgeId(record) {
  const stateCode = slice(record, 1, 3).trim();
  const structure = slice(record, 4, 15).trim();
  return `${stateCode}:${structure}`;
}

function parseRecord(line) {
  const record = line.replace(/\r?\n$/, '');
  if (record.length < 290) return null;

  const lat = decodeDmsField(slice(record, 130, 8), false);
  const lon = decodeDmsField(slice(record, 138, 9), true);
  if (lat == null || lon == null) return null;

  const operatingMethod = slice(record, 264, 1).trim().toUpperCase();
  const operating = parseOperatingRating(slice(record, 265, 3), operatingMethod);
  const postingCode = slice(record, 275, 1).trim();
  const openPosted = slice(record, 199, 1).trim().toUpperCase();

  return {
    id: makeBridgeId(record),
    stateCode: slice(record, 1, 3).trim(),
    structureNumber: slice(record, 4, 15).trim(),
    lat,
    lon,
    location: slice(record, 81, 25).trim(),
    feature: slice(record, 38, 25).trim(),
    facilityCarried: slice(record, 63, 18).trim(),
    yearBuilt: slice(record, 157, 4).trim() || null,
    condition: bridgeCondition(record),
    inspectionDate: parseInspectionDate(slice(record, 287, 4)),
    structureStatus: STATUS_41[openPosted] || 'Unknown',
    postingClass: POSTING_70[postingCode] || null,
    operatingRatingMethod: operatingMethod || null,
    operatingRating: operating,
    inventoryRoute: slice(record, 19, 9).trim(),
  };
}

module.exports = {
  decodeDmsField,
  parseRecord,
  parseInspectionDate,
  bridgeCondition,
  makeBridgeId,
  CONDITION_FROM_RATING,
};

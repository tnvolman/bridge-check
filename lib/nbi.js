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

const POSTING_70 = {
  '0': 'Not posted',
  '1': '≤ 3 metric tons',
  '2': '3–10 metric tons',
  '3': '10–20 metric tons',
  '4': '20–30 metric tons',
  '5': '30–40 metric tons',
  '6': '40–50 metric tons',
  '7': '50–60 metric tons',
  '8': '> 60 metric tons or open',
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

function parseOperatingRating(raw) {
  const s = String(raw || '').trim();
  if (!s || !/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (n >= 999) return null;
  return { metricTons: n, shortTons: Math.round((n * 1.10231) * 10) / 10 };
}

function bridgeCondition(record) {
  const cat10 = slice(record, 434, 1).trim();
  if (cat10 && CAT10_MAP[cat10]) return CAT10_MAP[cat10];
  const cat23 = slice(record, 435, 1).trim();
  if (cat23) return CONDITION_FROM_RATING(cat23);
  const ratings = [58, 59, 60, 62].map((item) => slice(record, item, 1).trim());
  let worst = 9;
  for (const r of ratings) {
    if (r === 'N' || r === '') continue;
    const n = Number(r);
    if (!Number.isNaN(n) && n < worst) worst = n;
  }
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

  const operating = parseOperatingRating(slice(record, 265, 3));
  const postingCode = slice(record, 275, 1).trim();
  const openPosted = slice(record, 199, 1).trim();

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
    structureStatus: openPosted === 'P' ? 'Posted' : openPosted === 'C' ? 'Closed' : 'Open',
    postingClass: POSTING_70[postingCode] || null,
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

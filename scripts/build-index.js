#!/usr/bin/env node
'use strict';

/**
 * Download FHWA NBI 2025 ASCII for a state and write a compact JSON index.
 *
 * Usage:
 *   node scripts/build-index.js NC
 *   node scripts/build-index.js --all   # all states (large download)
 */

const fs = require('fs');
const path = require('path');
const { parseRecord } = require('../lib/nbi');

const YEAR = 2025;
const BASE = `https://www.fhwa.dot.gov/bridge/nbi/${YEAR}`;

const STATE_CODES = {
  AL: '01', AK: '02', AZ: '04', AR: '05', CA: '06', CO: '08', CT: '09', DE: '10', DC: '11',
  FL: '12', GA: '13', HI: '15', ID: '16', IL: '17', IN: '18', IA: '19', KS: '20', KY: '21',
  LA: '22', ME: '23', MD: '24', MA: '25', MI: '26', MN: '27', MS: '28', MO: '29', MT: '30',
  NE: '31', NV: '32', NH: '33', NJ: '34', NM: '35', NY: '36', NC: '37', ND: '38', OH: '39',
  OK: '40', OR: '41', PA: '42', RI: '44', SC: '45', SD: '46', TN: '47', TX: '48', UT: '49',
  VT: '50', VA: '51', WA: '53', WV: '54', WI: '55', WY: '56', PR: '72', VI: '78',
};

async function downloadStateFile(stateAbbr) {
  const file = `${stateAbbr}${String(YEAR).slice(-2)}.txt`;
  const url = `${BASE}/${file}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
  return res.text();
}

function buildFromText(stateAbbr, text) {
  const bridges = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    const rec = parseRecord(line);
    if (!rec) continue;
    bridges.push(rec);
  }
  return {
    meta: {
      state: stateAbbr,
      stateFips: STATE_CODES[stateAbbr] || null,
      nbiYear: YEAR,
      builtAt: new Date().toISOString(),
      sourceUrl: `${BASE}/${stateAbbr}${String(YEAR).slice(-2)}.txt`,
      recordLayout: 'https://www.fhwa.dot.gov/bridge/nbi/format.cfm',
    },
    bridges,
  };
}

function writeIndex(stateAbbr, payload) {
  const outDir = path.join(__dirname, '..', 'data', stateAbbr.toLowerCase());
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'bridges.json');
  fs.writeFileSync(outPath, JSON.stringify(payload));
  return outPath;
}

async function buildState(stateAbbr) {
  console.log(`Downloading ${stateAbbr}...`);
  const text = await downloadStateFile(stateAbbr);
  const payload = buildFromText(stateAbbr, text);
  const outPath = writeIndex(stateAbbr, payload);
  const size = fs.statSync(outPath).size;
  console.log(`Wrote ${outPath} (${payload.bridges.length} bridges, ${size} bytes)`);
}

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Usage: node scripts/build-index.js <STATE>|--all');
    process.exit(1);
  }
  if (arg === '--all') {
    for (const abbr of Object.keys(STATE_CODES)) {
      await buildState(abbr);
    }
    return;
  }
  await buildState(arg.toUpperCase());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

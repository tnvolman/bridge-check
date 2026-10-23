'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DEFAULT_INDEX = path.join(ROOT, 'data', 'nc', 'bridges.json');

let cache = null;

function loadIndex(indexPath = process.env.BRIDGE_CHECK_INDEX || DEFAULT_INDEX) {
  if (cache && cache._path === indexPath) return cache;
  const raw = fs.readFileSync(indexPath, 'utf8');
  const data = JSON.parse(raw);
  const byId = new Map();
  for (const b of data.bridges) byId.set(b.id, b);
  const byStructure = new Map();
  for (const b of data.bridges) {
    byStructure.set(b.structureNumber.toUpperCase(), b);
    byStructure.set(b.id.toUpperCase(), b);
  }
  cache = { _path: indexPath, meta: data.meta, bridges: data.bridges, byId, byStructure };
  return cache;
}

function resolveBridge(index, structureNumber) {
  const key = String(structureNumber || '').trim().toUpperCase();
  if (!key) return null;
  return (
    index.byId.get(key) ||
    index.byStructure.get(key) ||
    index.byId.get(key.replace(/^(\d{3})[:\-]?/, '$1:')) ||
    null
  );
}

module.exports = { loadIndex, resolveBridge, DEFAULT_INDEX };

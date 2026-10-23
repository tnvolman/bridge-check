'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { decodeDmsField, parseRecord, parseInspectionDate } = require('../lib/nbi');

const fixtureLine = fs
  .readFileSync(path.join(__dirname, 'fixtures', 'sample-nbi-line.txt'), 'utf8')
  .replace(/\r?\n$/, '');

describe('NBI coordinate decoding', () => {
  it('decodes latitude DMS field', () => {
    const lat = decodeDmsField('34435370', false);
    assert.ok(Math.abs(lat - 34.731583333333) < 0.000001);
  });

  it('decodes longitude DMS field (west)', () => {
    const lon = decodeDmsField('077240780', true);
    assert.ok(Math.abs(lon - -77.40216666666667) < 0.000001);
  });

  it('parses fixture record', () => {
    const rec = parseRecord(fixtureLine);
    assert.equal(rec.structureNumber, '2NC0328');
    assert.equal(rec.stateCode, '374');
    assert.equal(rec.condition, 'Good');
    assert.equal(rec.inspectionDate, '2024-10');
    assert.equal(rec.yearBuilt, '2018');
    assert.equal(rec.operatingRating.metricTons, 69.3);
    assert.equal(rec.operatingRating.shortTons, 76.4);
  });

  it('parses inspection MMYY', () => {
    assert.equal(parseInspectionDate('1024'), '2024-10');
    assert.equal(parseInspectionDate('bad'), null);
  });
});

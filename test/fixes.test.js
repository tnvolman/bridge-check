'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseRecord } = require('../lib/nbi');
const { TOOL_DEFINITIONS, bridgeDetail, bridgesNear } = require('../lib/tools');

const root = path.join(__dirname, '..');
const fixtureLine = fs
  .readFileSync(path.join(__dirname, 'fixtures', 'sample-nbi-line.txt'), 'utf8')
  .replace(/\r?\n$/, '');

function patch(line, edits) {
  const chars = [...line];
  for (const [start, value] of edits) {
    for (let i = 0; i < value.length; i++) chars[start - 1 + i] = value[i];
  }
  return chars.join('');
}

describe('regression fixes', () => {
  it('(a) mcp.json uses CURSOR_PLUGIN_ROOT and cwd', () => {
    const raw = fs.readFileSync(path.join(root, 'mcp.json'), 'utf8');
    assert.equal(raw.includes('${pluginRoot}'), false);
    const cfg = JSON.parse(raw).mcpServers['bridge-check'];
    assert.equal(cfg.cwd, '${CURSOR_PLUGIN_ROOT}');
    assert.deepEqual(cfg.args, ['${CURSOR_PLUGIN_ROOT}/server/mcp-stdio.js']);
    assert.equal(cfg.env.BRIDGE_CHECK_INDEX, '${CURSOR_PLUGIN_ROOT}/data/nc/bridges.json');
  });

  it('(b) item 70 labels are the 0-5 legal-load scale', () => {
    const atLegal = parseRecord(patch(fixtureLine, [[275, '5']]));
    const farBelow = parseRecord(patch(fixtureLine, [[275, '0']]));
    const notACode = parseRecord(patch(fixtureLine, [[275, '8']]));
    assert.equal(atLegal.postingClass, 'Equal to or above legal loads');
    assert.equal(farBelow.postingClass, '> 39.9% below');
    assert.equal(notACode.postingClass, null);
    assert.notEqual(atLegal.postingClass, '30–40 metric tons');
    assert.notEqual(farBelow.postingClass, 'Not posted');
  });

  it('(c) item 41 closed is K, not C', () => {
    const closed = parseRecord(patch(fixtureLine, [[199, 'K']]));
    const notClosed = parseRecord(patch(fixtureLine, [[199, 'C']]));
    const posted = parseRecord(patch(fixtureLine, [[199, 'P']]));
    const other = parseRecord(patch(fixtureLine, [[199, 'R']]));
    assert.equal(closed.structureStatus, 'Closed');
    assert.notEqual(notClosed.structureStatus, 'Closed');
    assert.equal(notClosed.structureStatus, 'Unknown');
    assert.equal(posted.structureStatus, 'Posted');
    assert.equal(other.structureStatus, 'Posted for other restriction');
  });

  it('(d) item 64 is an operating rating with an implied decimal', () => {
    const bundled = parseRecord(fixtureLine);
    assert.equal(bundled.operatingRating.metricTons, 69.3);
    assert.equal(bundled.operatingRating.shortTons, 76.4);
    assert.notEqual(bundled.operatingRating.metricTons, 693);

    const guideExample = parseRecord(patch(fixtureLine, [[265, '324']]));
    assert.equal(guideExample.operatingRating.metricTons, 32.4);

    const underFill = parseRecord(patch(fixtureLine, [[265, '999']]));
    assert.equal(underFill.operatingRating.metricTons, null);
    assert.notEqual(underFill.operatingRating.metricTons, 99.9);
    assert.match(underFill.operatingRating.meaning, /under fill/);

    const detail = bridgeDetail({ structure_number: '2NC0328' });
    assert.equal(detail.operatingRating.metricTons, 69.3);
    assert.equal(Object.hasOwn(detail, 'postedLoad'), false);
  });

  it('(e) condition fallback reads positions 259, 260, 261, and 263', () => {
    // Blank the download-only CAT10/CAT23 bytes so the fallback runs.
    // Positions 58-62 are item numbers, not record positions. A poor code
    // there must not win. Position 262 (item 61, channel) is inside
    // 259-263 but is not part of the lowest condition code.
    const good = parseRecord(
      patch(fixtureLine, [
        [58, '00000'],
        [259, '8880N'],
        [434, ' '],
        [435, ' '],
      ]),
    );
    assert.equal(good.condition, 'Good');

    const poor = parseRecord(
      patch(fixtureLine, [
        [58, '99999'],
        [259, '5545N'],
        [434, ' '],
        [435, ' '],
      ]),
    );
    assert.equal(poor.condition, 'Poor');

    const none = parseRecord(
      patch(fixtureLine, [
        [259, 'NNNNN'],
        [434, ' '],
        [435, ' '],
      ]),
    );
    assert.equal(none.condition, 'Unknown');
  });

  it('(f) schema example id is 374:2NC0328', () => {
    const detail = TOOL_DEFINITIONS.find((t) => t.name === 'bridge_detail');
    const description = detail.inputSchema.properties.structure_number.description;
    assert.match(description, /374:2NC0328/);
    assert.equal(description.includes('037:2NC0328'), false);
  });

  it('(g) MIT license and plugin author', () => {
    const license = fs.readFileSync(path.join(root, 'LICENSE'), 'utf8');
    assert.match(license, /MIT License/);
    assert.match(license, /Copyright \(c\) 2026 Michael McClanahan/);
    assert.match(license, /public domain/i);
    const plugin = JSON.parse(fs.readFileSync(path.join(root, 'plugin.json'), 'utf8'));
    assert.equal(plugin.author.name, 'Michael McClanahan');
  });

  it('(h) README has real bridge_detail and bridges_near calls', async () => {
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    const detailArgs = { structure_number: '2NC0328' };
    const detail = bridgeDetail(detailArgs);
    assert.ok(readme.includes(JSON.stringify(detailArgs, null, 2)));
    assert.ok(readme.includes(JSON.stringify(detail, null, 2)));

    const nearArgs = {
      lat: 34.73158333333333,
      lon: -77.40216666666667,
      radius: 0.2,
      limit: 1,
    };
    const near = await bridgesNear(nearArgs);
    assert.ok(readme.includes(JSON.stringify(nearArgs, null, 2)));
    assert.ok(readme.includes(JSON.stringify(near, null, 2)));
  });
});

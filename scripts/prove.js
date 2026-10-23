#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const indexPath = path.join(root, 'data', 'nc', 'bridges.json');

function main() {
  if (!fs.existsSync(indexPath)) {
    console.error('Missing bundled index. Run: node scripts/build-index.js NC');
    process.exit(1);
  }

  const stat = fs.statSync(indexPath);
  const data = JSON.parse(fs.readFileSync(indexPath, 'utf8'));

  const result = spawnSync(
    process.execPath,
    ['--test', 'test/nbi.test.js', 'test/mcp.test.js', 'test/fixes.test.js'],
    {
      cwd: root,
      encoding: 'utf8',
      stdio: 'pipe',
    },
  );

  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');

  console.log('---');
  console.log(`index: ${indexPath}`);
  console.log(`index bytes: ${stat.size}`);
  console.log(`bridge rows: ${data.bridges.length}`);
  console.log(`state: ${data.meta.state} (NBI ${data.meta.nbiYear})`);

  process.exit(result.status === 0 ? 0 : 1);
}

main();

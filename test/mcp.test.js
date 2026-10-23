'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');

function mcpRoundTrip() {
  return new Promise((resolve, reject) => {
    const server = spawn(process.execPath, [path.join(__dirname, '../server/mcp-stdio.js')], {
      stdio: ['pipe', 'pipe', 'inherit'],
    });

    const responses = [];
    let buffer = '';

    server.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (line.trim()) responses.push(JSON.parse(line));
      }
    });

    server.on('error', reject);

    const send = (obj) => {
      server.stdin.write(JSON.stringify(obj) + '\n');
    };

    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {} },
    });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    send({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'bridge_detail',
        arguments: { structure_number: '2NC0328' },
      },
    });

    setTimeout(() => {
      server.stdin.end();
      server.kill();
      resolve(responses);
    }, 1500);
  });
}

describe('MCP stdio', () => {
  it('initialize, tools/list, and bridge_detail round-trip', async () => {
    const responses = await mcpRoundTrip();
    const byId = new Map(responses.filter((r) => r.id != null).map((r) => [r.id, r]));

    assert.equal(byId.get(1)?.result?.serverInfo?.name, 'bridge-check');
    const tools = byId.get(2)?.result?.tools || [];
    assert.ok(tools.some((t) => t.name === 'bridges_near'));
    assert.ok(tools.some((t) => t.name === 'bridge_detail'));

    const detailText = byId.get(3)?.result?.content?.[0]?.text || '';
    const detail = JSON.parse(detailText);
    assert.equal(detail.structureNumber, '2NC0328');
    assert.match(detail.disclaimer, /Not for route clearance/);
  });
});

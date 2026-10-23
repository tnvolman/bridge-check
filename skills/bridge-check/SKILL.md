---
name: bridge-check
description: Query FHWA NBI 2025 bridge condition and load data near a US address or coordinate. Use when the user asks about bridge condition, postings, or inspections near a location.
---

# Bridge Check

Use MCP tools `bridges_near` and `bridge_detail` from the **bridge-check** server.

## Rules

- Every user-facing answer **must** end with: **Not for route clearance (FHWA). Data as of 2025 submission.**
- Bundled data is **North Carolina only** unless the user rebuilt another state index.
- Do not infer truck route clearance from NBI operating ratings.
- For addresses, use US street addresses with a street number (Census Geocoder).

## Tools

- `bridges_near` — `address` or `lat`/`lon`, optional `radius` (miles, default 5).
- `bridge_detail` — `structure_number` (e.g. `2NC0328` or `374:2NC0328`).

## Rebuild other states

From the plugin root: `node scripts/build-index.js TX` then set `BRIDGE_CHECK_INDEX` to `data/tx/bridges.json`.

# Bridge Check (Cursor / Agent Plugin v0.1)

MCP stdio plugin for **FHWA National Bridge Inventory (NBI) 2025 ASCII** nearby search and bridge detail. Zero npm dependencies; Node 18+.

**Not for route clearance (FHWA). Data as of 2025 submission.**

## Layout

```
plugin.json          # Cursor plugin manifest
mcp.json             # stdio MCP server entry
PRIVACY.md
README.md
skills/bridge-check/SKILL.md
scripts/
  build-index.js     # download NBI + build JSON index
  prove.js           # tests + index stats
server/mcp-stdio.js  # MCP over stdio
lib/                 # parser, geocoder, spatial search
data/nc/bridges.json # bundled NC index (out of the box)
test/                # unit + MCP round-trip tests
```

## Tools

| Tool | Description |
|------|-------------|
| `bridges_near` | Bridges within `radius` miles (default 5) of a US `address` (Census Geocoder) or `lat`/`lon`. |
| `bridge_detail` | Condition (Good/Fair/Poor), last inspection (MMYY → `YYYY-MM`), operating rating (metric tons), year built, posting status. |

Every tool response includes the disclaimer line above.

## Data sources

- **NBI 2025 ASCII** — [Download page](https://www.fhwa.dot.gov/bridge/nbi/ascii.cfm), per-state files under `https://www.fhwa.dot.gov/bridge/nbi/2025/{ST}25.txt` (after disclaimer). Record layout: [format.cfm](https://www.fhwa.dot.gov/bridge/nbi/format.cfm).
- **Geocoding** — [Census Geocoder oneline API](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html) (free, keyless).

### Terms and limits (FHWA)

- NBI data **must not be used for route clearance**; inspections are typically biennial so clearances may be stale.
- 2025 was the **last** year submitted in Coding Guide ASCII; newer data uses SNBI.
- No explicit license text on the FHWA pages; treat as US federal bridge inventory data. Confirm use with your counsel if needed.
- Operating/posted capacity fields are in **metric tons** in the ASCII download.

### Coordinates

Latitude (items 16–17) and longitude (items 17–18) are fixed-width **DMS** numerics: `DDMMSSss` / `DDDMMSSss` with the last two digits as **hundredths of a second**.

## Bundled index

Ships **North Carolina** (`data/nc/bridges.json`) so the plugin works offline for bridge queries. Rebuild or add states:

```bash
node scripts/build-index.js NC    # one state
node scripts/build-index.js TX    # another state → data/tx/bridges.json
node scripts/build-index.js --all # all states (large download)
```

Point the server at another index:

```bash
export BRIDGE_CHECK_INDEX=/path/to/data/tx/bridges.json
node server/mcp-stdio.js
```

Keep each committed index **under ~20 MB** if you vendor state data in git.

## Tests

```bash
node scripts/prove.js
# or
node --test test/nbi.test.js test/mcp.test.js
```

## Known limits (v0.1)

- **NC-only** in the default bundle; other states require `build-index.js`.
- No `bridges_along` polyline search.
- Structure numbers use the **raw Item 1 state field** from the file (e.g. `374:2NC0328` for NC records in the 2025 file).
- Address geocoding is US-only via Census; failed geocodes return an error.
- Nearby search is a linear scan (~19k rows for NC); fine for v0.1, not a national spatial index.
- Network required only for address geocoding and rebuilding indexes.

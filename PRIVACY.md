# Privacy

## Local data

The plugin ships a prebuilt **North Carolina** slice of the FHWA National Bridge Inventory (2025 ASCII). Bridge records are read from disk on your machine. No bridge data is sent to third parties when you query the bundled index.

## Network use

| Action | Data sent | Recipient |
|--------|-----------|-----------|
| `bridges_near` with **address** | Full address string | [US Census Geocoder](https://geocoding.geo.census.gov/) (free, keyless) |
| `bridges_near` with **lat/lon** | None | — |
| `bridge_detail` | None | — |
| `scripts/build-index.js` | HTTP GET for state `.txt` files | [FHWA NBI ASCII](https://www.fhwa.dot.gov/bridge/nbi/ascii.cfm) |

The MCP server does not collect telemetry or credentials.

## Disclaimer

Not for route clearance (FHWA). Data as of 2025 submission.

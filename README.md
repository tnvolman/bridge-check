# Bridge Check

Bridge Check is a Cursor plugin that answers questions about North Carolina bridges from the FHWA 2025 National Bridge Inventory.

The server is a zero-dependency Node process that speaks MCP over stdio. It reads a bundled index on disk and returns condition, year built, last inspection, operating rating, and posting category.

## Install in Cursor

Install Node.js 18 or newer and leave `node` on your `PATH`. Nothing is installed from npm. `server/mcp-stdio.js` uses only Node built-in modules.

This repository is an Agent Plugin. [`plugin.json`](plugin.json) is the manifest. It points `mcpServers` at [`mcp.json`](mcp.json), which starts the stdio server and selects the bundled North Carolina index:

```json
{
  "mcpServers": {
    "bridge-check": {
      "command": "node",
      "args": ["${CURSOR_PLUGIN_ROOT}/server/mcp-stdio.js"],
      "cwd": "${CURSOR_PLUGIN_ROOT}",
      "env": {
        "BRIDGE_CHECK_INDEX": "${CURSOR_PLUGIN_ROOT}/data/nc/bridges.json"
      }
    }
  }
}
```

**Local plugin.** Copy this repository to `~/.cursor/plugins/local/bridge-check`, so that `plugin.json` and `mcp.json` are in that folder. Restart Cursor, or run **Developer: Reload Window**, then open **Customize** and confirm the bridge-check server is listed. On an Enterprise account, an admin has to allow local plugin imports.

Cursor expands `${CURSOR_PLUGIN_ROOT}` to that folder. `cwd` is set to the same value, and the server script is `server/mcp-stdio.js`.

**Manual MCP config.** Add this to `~/.cursor/mcp.json` (every project) or `.cursor/mcp.json` (one project):

```json
{
  "mcpServers": {
    "bridge-check": {
      "command": "node",
      "args": ["/absolute/path/to/bridge-check/server/mcp-stdio.js"],
      "env": {
        "BRIDGE_CHECK_INDEX": "/absolute/path/to/bridge-check/data/nc/bridges.json"
      }
    }
  }
}
```

With `BRIDGE_CHECK_INDEX` unset, the server reads `data/nc/bridges.json` beside the code. Restart Cursor after saving the file.

Two tools are exposed:

| Tool | What it asks for |
|------|------------------|
| `bridges_near` | A US `address`, or `lat` and `lon`. Optional `radius` in miles (default 5) and `limit` (default 50, maximum 100). |
| `bridge_detail` | `structure_number`, such as `2NC0328` or `374:2NC0328`. |

An address query sends that string to the [US Census Geocoder](https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html). Latitude/longitude queries and structure lookups do not use the network.

## Examples

These two calls were run against the bundled index `data/nc/bridges.json`. The JSON under each call is the tool's return value.

`bridge_detail` for structure `2NC0328` (Florence Road over Scales Creek):

```json
{
  "structure_number": "2NC0328"
}
```

```json
{
  "structureNumber": "2NC0328",
  "id": "374:2NC0328",
  "lat": 34.73158333333333,
  "lon": -77.40216666666667,
  "condition": "Good",
  "yearBuilt": "2018",
  "lastInspectionDate": "2024-10",
  "operatingRating": {
    "metricTons": null,
    "shortTons": null,
    "meaning": "Rating factor"
  },
  "location": "1.2MI SW OF WILSON BLVD",
  "feature": "SCALES CREEK",
  "disclaimer": "Not for route clearance (FHWA). Data as of 2025 submission.",
  "facilityCarried": "FLORENCE ROAD",
  "structureStatus": "Open",
  "postingClass": "Equal to or above legal loads",
  "inventoryRoute": "180000000"
}
```

`bridges_near` at that bridge's coordinates, within 0.2 miles, limited to one hit:

```json
{
  "lat": 34.73158333333333,
  "lon": -77.40216666666667,
  "radius": 0.2,
  "limit": 1
}
```

```json
{
  "query": {
    "lat": 34.73158333333333,
    "lon": -77.40216666666667,
    "radiusMiles": 0.2,
    "geocoded": null,
    "bundledState": "NC"
  },
  "count": 1,
  "bridges": [
    {
      "structureNumber": "2NC0328",
      "id": "374:2NC0328",
      "lat": 34.73158333333333,
      "lon": -77.40216666666667,
      "condition": "Good",
      "yearBuilt": "2018",
      "lastInspectionDate": "2024-10",
      "operatingRating": {
        "metricTons": null,
        "shortTons": null,
        "meaning": "Rating factor"
      },
      "location": "1.2MI SW OF WILSON BLVD",
      "feature": "SCALES CREEK",
      "disclaimer": "Not for route clearance (FHWA). Data as of 2025 submission."
    }
  ],
  "disclaimer": "Not for route clearance (FHWA). Data as of 2025 submission."
}
```

The record is open and in Good condition, built in 2018, last inspected in October 2024. Item 63 (operating rating method) is code 8, so `operatingRating.meaning` is `Rating factor` and `metricTons` and `shortTons` are empty. `postingClass` is Item 70: code 5, equal to or above legal loads. Every response includes `Not for route clearance (FHWA). Data as of 2025 submission.`

## Limits

The bundled index covers North Carolina only: **19,343** bridges parsed from the 2025 National Bridge Inventory. Records without a decodable latitude and longitude are omitted. Another state requires `node scripts/build-index.js <STATE>` and `BRIDGE_CHECK_INDEX` pointed at the new file. 2025 was the last year submitted in Coding Guide ASCII. Later inventory data uses the Specifications for the National Bridge Inventory (SNBI), which this plugin does not read.

Route clearance and oversize/overweight permitting are outside what this plugin does. [FHWA's download notes](https://www.fhwa.dot.gov/bridge/nbi/ascii.cfm) say NBI data should not be used for route clearance: bridges are generally inspected every 24 months, so clearance data may not be current. These tools do not return vertical or horizontal clearance. An operating rating or posting category from this file is not a permit to cross a bridge.

The data can be out of date. The committed index was built from the 2025 state submission on 2026-10-23 (`meta.builtAt` `2026-10-23T23:47:03.437Z`). States may correct a submission during the year, and a bridge may have been inspected, posted, or replaced since the month stored here.

Address search is US-only through the Census Geocoder and fails when Census returns no match. Nearby search walks the whole North Carolina list.

## Data source

The North Carolina bridge index under data/ is parsed from the FHWA National Bridge Inventory. That inventory is a work of the United States Government and is not protected by copyright in the United States (17 U.S.C. § 105). It is US public domain. This MIT license covers the code in this repository, not the NBI data.

## Data and license

The index is parsed from the FHWA file [`NC25.txt`](https://www.fhwa.dot.gov/bridge/nbi/2025/NC25.txt), linked from the [NBI ASCII download page](https://www.fhwa.dot.gov/bridge/nbi/ascii.cfm). Column positions follow the [NBI record format](https://www.fhwa.dot.gov/bridge/nbi/format.cfm). Item 63 (operating rating method, position 264) codes 6, 7, 8, D, E, and F store Item 64 as a rating factor. For those codes the parser reports `Rating factor` and leaves tonnage empty. The shipped North Carolina index stores that code on each bridge as `operatingRatingMethod` and was rebuilt so those bridges carry no tonnage. For every other Item 63 code, Item 64 (operating rating, positions 265–267) is metric tons with an implied decimal, so `324` is 32.4. Code `999` in that tons coding means the live load is insignificant, which is not 99.9 metric tons. Item 70 (bridge posting, position 275) is a 0–5 comparison with legal load.

The National Bridge Inventory is produced by the Federal Highway Administration, a United States government agency, and FHWA publishes the files for public use. A work of the United States Government is not protected by US copyright under [17 U.S.C. § 105](https://www.law.cornell.edu/uscode/text/17/105). FHWA's [May 17, 2007 disclosure policy](https://www.fhwa.dot.gov/bridge/nbi/20070517.cfm) makes all NBI data elements available to the public. The ASCII download page does not attach a separate license file.

The code is under the [MIT license](LICENSE), copyright 2026 Michael McClanahan. The NBI data is US public domain and is outside that license.

## Privacy

What stays on the machine, and what an address query sends to the Census Geocoder, is described in [PRIVACY.md](PRIVACY.md).

## Tests

```bash
node --test test/nbi.test.js test/mcp.test.js test/fixes.test.js
```

`node scripts/prove.js` runs those tests and prints the bundled index count.

Built by Michael McClanahan (@tnvolman)

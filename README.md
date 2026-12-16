# ClearDocket MCP Server (`cleardocket-mcp`)

Open-source **Model Context Protocol (MCP)** server and zero-dependency stdio bridge for **ClearDocket** ([`https://cleardocket.paran.app`](https://cleardocket.paran.app)) — a live regulatory cross-index of U.S. FDA medical device datasets:

- **510(k) Clearances** (`5,000` recent clearances, `151d` mean review time, `20` FDA review panels)
- **Recalls & Class I–III Enforcements** (`3,069` recalls, `353` Class I events, `2,403` direct K-number predicate links)
- **MAUDE Adverse Events** (`7,108` product codes with trailing 12-month vs. prior 12-month YoY surge tracking)
- **Manufacturers** (`2,966` normalized firm profiles)

---

## Quickstart

### Option 1: Direct Remote MCP HTTP Endpoint (Zero Install)

Point any MCP client that supports remote HTTP JSON-RPC 2.0 directly to:

```text
https://cleardocket.paran.app/mcp
```

### Option 2: Claude Desktop / Cursor / Local Stdio Bridge (Node >= 18)

Add this to your `claude_desktop_config.json` or `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "cleardocket": {
      "command": "npx",
      "args": ["-y", "github:kaidos1111/cleardocket-mcp"],
      "env": {
        "CLEARDOCKET_API_KEY": ""
      }
    }
  }
}
```

- **Free Discovery ($0, no API key required):** Leave `CLEARDOCKET_API_KEY` empty to run any tool (returns up to 5 records per query).
- **Team & MCP API ($149/mo):** Set `CLEARDOCKET_API_KEY` (`cd_live_...` from [`https://cleardocket.paran.app/pricing`](https://cleardocket.paran.app/pricing)) for up to **50 records per MCP call**, 50 daily watchlist targets, and full CSV exports.

---

## CLI Usage

```bash
# List available tools
npx -y github:kaidos1111/cleardocket-mcp --list-tools

# Inspect product code dossier + MAUDE 12M YoY trends
npx -y github:kaidos1111/cleardocket-mcp --tool get_product_code_intel --args '{"product_code":"DZE"}'

# Search recent 510(k) clearances
npx -y github:kaidos1111/cleardocket-mcp --tool search_clearances --args '{"q":"glucose","limit":5}'

# Check recent Class I recalls
npx -y github:kaidos1111/cleardocket-mcp --tool get_recent_recalls --args '{"classification":"Class I","limit":5}'
```

---

## Available MCP Tools

| Tool | Purpose | Required Args |
| --- | --- | --- |
| `search_clearances` | Search U.S. FDA 510(k) clearances by device name, K-number, firm, or product code | none (`q`, `product_code`, `device_class`, `limit`) |
| `get_product_code_intel` | Full product code dossier: FDA Class, 21 CFR regulation, avg review days, recall count, 12M YoY MAUDE trend | `product_code` |
| `get_company_profile` | Normalized corporate profile: 510(k) count, review days, Class I–III recalls, top codes | `slug_or_name` |
| `get_recent_recalls` | Filter recent device recalls & enforcement severity by Class I–III, product code, or keyword | none (`classification`, `product_code`, `q`, `limit`) |

---

## Related ClearDocket Web Tools

- **2026 FDA 510(k) Review Speed & Recall Report:** [`https://cleardocket.paran.app/report/2026-fda-510k-review-times`](https://cleardocket.paran.app/report/2026-fda-510k-review-times)
- **2026 FDA Class I Recalls & Root Cause Report:** [`https://cleardocket.paran.app/report/2026-fda-class-1-recalls`](https://cleardocket.paran.app/report/2026-fda-class-1-recalls)
- **20 FDA Medical Specialty Panel Benchmarks:** [`https://cleardocket.paran.app/panels`](https://cleardocket.paran.app/panels)
- **Side-by-Side 510(k) Predicate Risk Comparator:** [`https://cleardocket.paran.app/compare`](https://cleardocket.paran.app/compare)
- **Live Daily Diff RSS Feeds:** [`https://cleardocket.paran.app/feed.xml`](https://cleardocket.paran.app/feed.xml)
- **Docs & Pricing:** [`https://cleardocket.paran.app/mcp`](https://cleardocket.paran.app/mcp) · [`https://cleardocket.paran.app/pricing`](https://cleardocket.paran.app/pricing)

---

## License & Legal Disclaimer

MIT License — see [LICENSE](./LICENSE).

ClearDocket aggregates official public U.S. Food & Drug Administration (`openFDA`) datasets for regulatory intelligence and market research. ClearDocket is an independent platform not affiliated with, endorsed by, or sponsored by the U.S. FDA. Information is provided "as is" without warranty and does not constitute legal, regulatory, or medical advice.

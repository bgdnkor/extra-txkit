# Extra TxKit — Dual-Chain (Base + Solana) x402 Transaction Kit & Buyer Firewall

Live endpoint: **https://extra-txkit.gangkor1991.workers.dev**

Zero API keys, zero signup — pay per call in **Base Mainnet USDC (`eip155:8453`)** or **Solana Mainnet USDC (`solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`)** via x402 v2 / v1 (`facilitator.payai.network`).

## Paid Endpoints

| Endpoint | Price (USDC) | Purpose |
|---|---|---|
| `GET /v1/x402/preflight?url=...&expected_max_usd=0.10` | **$0.005** | Buyer firewall: validates HTTP 402 header, Base/Solana USDC assets, catches decimal-bomb overcharges, GoPlus `payTo` screen, returns `CLEAR` / `CAUTION` / `BLOCK`. |
| `POST /v1/web/extract` | **$0.01** | Clean Web-to-Markdown, OpenGraph, JSON-LD & outbound links extractor with SSRF protection. |
| `POST /v1/evm/tx-kit` | **$0.02** | Deterministic ERC-20 `transfer`/`approve` calldata, USDC EIP-3009 `TransferWithAuthorization` typed-data, live `eth_call` + `eth_estimateGas` simulation across Base/Ethereum/Arbitrum/Optimism/Polygon, revert & 4-byte selector decoding. |
| `POST /v1/solana/tx-preflight` | **$0.02** | Live Solana SPL/Token-2022 mint audit (`mintAuthority`, `freezeAuthority`, extensions, supply) + wallet balances + `simulateTransaction` logs & compute units. |
| `POST /v1/x402/diagnose` | **$0.05** | Full x402 server doctor: audits `/.well-known/x402`, `/.well-known/agent.json`, `/llms.txt`, `/SKILL.md`, CORS expose headers, Bazaar schema, dual-rail readiness, and returns ready-to-paste patches. |

## Agent Discovery & MCP

- **OpenClaw / Agent Skill:** `https://extra-txkit.gangkor1991.workers.dev/SKILL.md`
- **x402 Manifest:** `https://extra-txkit.gangkor1991.workers.dev/.well-known/x402`
- **A2A Agent Card:** `https://extra-txkit.gangkor1991.workers.dev/.well-known/agent.json`
- **OpenAPI 3.1:** `https://extra-txkit.gangkor1991.workers.dev/openapi.json`
- **Remote MCP (Streamable HTTP):** `https://extra-txkit.gangkor1991.workers.dev/mcp`

## License
MIT

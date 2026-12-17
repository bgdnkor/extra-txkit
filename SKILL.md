---
name: extra-txkit
description: Dual-chain (Base + Solana) x402 buyer firewall, EVM calldata/EIP-3009 builder + eth_call simulator, Solana SPL/tx preflight, and clean web-to-Markdown extractor. Pay per call in Base USDC or Solana USDC via x402 (no API key).
homepage: https://extra-txkit.gangkor1991.workers.dev
metadata:
  openclaw:
    emoji: "🛡️"
    category: crypto-infra
---

# Extra TxKit (https://extra-txkit.gangkor1991.workers.dev)

Pay-per-call dual-rail x402 toolkit for autonomous agents accepting **Base USDC (`eip155:8453`)** and **Solana USDC (`solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`)** via `https://facilitator.payai.network`.

## Tools
1. `GET https://extra-txkit.gangkor1991.workers.dev/v1/x402/preflight?url=<https>&expected_max_usd=0.10` ($0.005 USDC) — Buyer firewall & decimal-bomb check before paying any x402 API.
2. `POST https://extra-txkit.gangkor1991.workers.dev/v1/web/extract` ($0.01 USDC) — Clean HTML-to-Markdown, OpenGraph, JSON-LD & links extraction.
3. `POST https://extra-txkit.gangkor1991.workers.dev/v1/evm/tx-kit` ($0.02 USDC) — ERC-20 calldata, USDC EIP-3009 typed-data, live `eth_call` + `eth_estimateGas` simulation & revert decoding.
4. `POST https://extra-txkit.gangkor1991.workers.dev/v1/solana/tx-preflight` ($0.02 USDC) — SPL/Token-2022 mint security check + `simulateTransaction` logs & compute units.
5. `POST https://extra-txkit.gangkor1991.workers.dev/v1/x402/diagnose` ($0.05 USDC) — Full x402 server audit + copy-paste patches.

Remote MCP endpoint: `https://extra-txkit.gangkor1991.workers.dev/mcp` (`txkit_catalog` is free).

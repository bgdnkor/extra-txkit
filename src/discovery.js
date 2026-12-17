/**
 * Agent Discovery Stack for Extra TxKit:
 * /.well-known/x402, /.well-known/agent.json, /llms.txt, /SKILL.md, /openapi.json, /mcp, and /
 */

import { BASE_NETWORK_V2, getCatalog, SOLANA_NETWORK_V2 } from "./x402.js";

export function buildWellKnownX402(env) {
  const cat = getCatalog(env);
  const eps = Object.values(cat.endpoints);
  return {
    version: 1,
    x402Version: 2,
    serviceName: "Extra TxKit — Dual-Chain (Base + Solana) x402 Transaction Kit & Buyer Firewall",
    payTo: cat.basePayTo,
    payToSolana: cat.solPayTo,
    networks: [BASE_NETWORK_V2, SOLANA_NETWORK_V2],
    assets: { [BASE_NETWORK_V2]: cat.baseAsset, [SOLANA_NETWORK_V2]: cat.solAsset },
    facilitator: cat.facilitator,
    mcp: `${cat.origin}/mcp`,
    skill: `${cat.origin}/SKILL.md`,
    openapi: `${cat.origin}/openapi.json`,
    resources: eps.map((e) => `${cat.origin}${e.path}`),
    endpoints: eps.map((e) => ({
      url: `${cat.origin}${e.path}`,
      method: e.method,
      price_usdc: e.priceUsd,
      amount_atomic: e.amountAtomic,
      networks: [BASE_NETWORK_V2, SOLANA_NETWORK_V2],
      category: e.category,
      description: e.description,
      tags: e.tags,
    })),
    instructions:
      "Dual-rail x402 API accepting Base USDC and Solana USDC per call with no API key. Read /SKILL.md or /openapi.json for exact schemas.",
  };
}

export function buildAgentCard(env) {
  const cat = getCatalog(env);
  const eps = Object.values(cat.endpoints);
  return {
    name: "Extra TxKit",
    description:
      "Dual-chain (Base + Solana) x402 Buyer Firewall, EVM Calldata/EIP-3009 Builder & eth_call Simulator, Solana SPL Preflight, and Web-to-Markdown Extractor for autonomous AI agents.",
    url: cat.origin,
    version: "1.0.0",
    capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
    defaultInputModes: ["application/json"],
    defaultOutputModes: ["application/json"],
    protocols: ["x402-v2", "x402-v1", "mcp-2024-11-05"],
    payment: {
      protocol: "x402",
      networks: [BASE_NETWORK_V2, SOLANA_NETWORK_V2],
      payTo: { [BASE_NETWORK_V2]: cat.basePayTo, [SOLANA_NETWORK_V2]: cat.solPayTo },
    },
    skills: eps.map((e) => ({
      id: e.path.replace(/^\/v1\//, "").replace(/\//g, "_"),
      name: e.serviceName,
      description: e.description,
      tags: e.tags,
      endpoint: `${cat.origin}${e.path}`,
      method: e.method,
      price_usdc: e.priceUsd,
    })),
  };
}

export function buildLlmsTxt(env) {
  const cat = getCatalog(env);
  const lines = [
    "# Extra TxKit — Dual-Chain x402 Agent Transaction Kit & Buyer Firewall",
    "",
    `> Origin: ${cat.origin}`,
    `> Payment: x402 v2 & v1 — Base USDC (${cat.basePayTo}) OR Solana USDC (${cat.solPayTo})`,
    "> No signup, no API keys, pay-per-call via PayAI facilitator.",
    "",
    "## Paid x402 Endpoints (Base + Solana USDC)",
  ];
  for (const ep of Object.values(cat.endpoints)) {
    lines.push(`- ${ep.method} ${cat.origin}${ep.path} — $${ep.priceUsd} USDC — ${ep.description}`);
  }
  lines.push(
    "",
    "## Free Discovery & Integration",
    `- OpenClaw / Agent Skill: ${cat.origin}/SKILL.md`,
    `- x402 Manifest: ${cat.origin}/.well-known/x402`,
    `- A2A Agent Card: ${cat.origin}/.well-known/agent.json`,
    `- OpenAPI 3.1 Spec: ${cat.origin}/openapi.json`,
    `- Remote MCP (Streamable HTTP): ${cat.origin}/mcp`,
    `- Free Self-Check Demo: ${cat.origin}/v1/free/ping`,
  );
  return lines.join("\n") + "\n";
}

export function buildSkillMd(env) {
  const cat = getCatalog(env);
  return `---
name: extra-txkit
description: Dual-chain (Base + Solana) x402 buyer firewall, EVM calldata/EIP-3009 builder + eth_call simulator, Solana SPL/tx preflight, and clean web-to-Markdown extractor. Pay per call in Base USDC or Solana USDC via x402 (no API key).
homepage: ${cat.origin}
metadata:
  openclaw:
    emoji: "🛡️"
    category: crypto-infra
---

# Extra TxKit (` + cat.origin + `)

Use Extra TxKit whenever your agent needs to:
1. **Verify an unknown x402 endpoint before paying** (catch decimal-bomb overcharges, invalid USDC assets, or flagged \`payTo\` addresses).
2. **Build & simulate EVM transactions** (ERC-20 transfer/approve calldata, USDC EIP-3009 \`TransferWithAuthorization\` typed-data, live \`eth_call\` + revert decoding on Base/Ethereum/Arbitrum/Optimism/Polygon).
3. **Preflight Solana SPL tokens & transactions** (mint/freeze authority check, Token-2022 detection, \`simulateTransaction\` logs + compute units).
4. **Diagnose a broken x402 server** and get copy-paste header/Bazaar/Solana patches.
5. **Extract clean Markdown & JSON-LD from any public HTTPS URL** without needing a SaaS API key.

## Payment Rails (x402 v2 & v1)
Every \`/v1/*\` endpoint accepts **either**:
- **Base Mainnet USDC** (\`${BASE_NETWORK_V2}\`, payTo \`${cat.basePayTo}\`)
- **Solana Mainnet USDC** (\`${SOLANA_NETWORK_V2}\`, payTo \`${cat.solPayTo}\`)

## Endpoints

| Tool | Method & URL | Price | Example Input |
|---|---|---|---|
| x402 Buyer Firewall | \`GET ${cat.origin}/v1/x402/preflight?url=<https>&expected_max_usd=0.10\` | **$0.005** | Query \`url\` + \`expected_max_usd\` |
| Clean Web Extractor | \`POST ${cat.origin}/v1/web/extract\` | **$0.01** | \`{"url":"https://example.com","max_chars":15000}\` |
| EVM TxKit & Simulator | \`POST ${cat.origin}/v1/evm/tx-kit\` | **$0.02** | \`{"action":"eip3009_auth","chain":"base","from":"0x...","to":"0x...","value_atomic":"10000"}\` |
| Solana SPL & Tx Preflight | \`POST ${cat.origin}/v1/solana/tx-preflight\` | **$0.02** | \`{"mint":"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}\` |
| x402 Server Doctor | \`POST ${cat.origin}/v1/x402/diagnose\` | **$0.05** | \`{"url":"https://your-api.example/paid"}\` |

## Remote MCP
Connect any MCP client to \`${cat.origin}/mcp\` (Streamable HTTP JSON-RPC 2.0) to inspect tools and invoke \`txkit_catalog\` for live pricing and schemas.
`;
}

export function buildOpenApi(env) {
  const cat = getCatalog(env);
  const paths = {};
  for (const ep of Object.values(cat.endpoints)) {
    const m = ep.method.toLowerCase();
    paths[ep.path] = {
      [m]: {
        summary: ep.serviceName,
        description: ep.description,
        "x-payment-info": {
          protocol: "x402",
          priceUsd: ep.priceUsd,
          amountAtomic: ep.amountAtomic,
          networks: [BASE_NETWORK_V2, SOLANA_NETWORK_V2],
        },
        ...(m === "get"
          ? {
              parameters: Object.entries(ep.schema.properties || {}).map(([name, prop]) => ({
                name,
                in: "query",
                required: (ep.schema.required || []).includes(name),
                schema: prop,
              })),
            }
          : {
              requestBody: {
                required: true,
                content: { "application/json": { schema: ep.schema } },
              },
            }),
        responses: {
          200: { description: "Successful verified tool output (JSON)" },
          402: { description: "x402 Payment Required (Base USDC or Solana USDC)" },
        },
      },
    };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Extra TxKit — Dual-Chain x402 Agent API",
      version: "1.0.0",
      description: "Pay-per-call Base + Solana USDC toolkit for autonomous agents: x402 buyer firewall, EVM calldata/EIP-3009/eth_call simulator, Solana SPL preflight, x402 server doctor, and web-to-Markdown extractor.",
    },
    servers: [{ url: cat.origin }],
    paths,
  };
}

export function buildMcpTools(env) {
  const cat = getCatalog(env);
  const tools = [
    {
      name: "txkit_catalog",
      description: "Free: list all Extra TxKit paid x402 endpoints, dual-chain Base/Solana USDC pricing, and exact request schemas.",
      inputSchema: { type: "object", properties: {} },
    },
  ];
  for (const ep of Object.values(cat.endpoints)) {
    tools.push({
      name: "txkit_" + ep.path.replace(/^\/v1\//, "").replace(/[/-]/g, "_"),
      description: `${ep.serviceName} ($${ep.priceUsd} USDC via x402 Base/Solana). ${ep.description}`,
      inputSchema: ep.schema,
    });
  }
  return tools;
}

export function buildLandingHtml(env) {
  const cat = getCatalog(env);
  const rows = Object.values(cat.endpoints)
    .map(
      (e) =>
        `<tr><td><code>${e.method} ${e.path}</code></td><td><b>$${e.priceUsd} USDC</b></td><td>${e.description}</td></tr>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Extra TxKit — Dual-Chain x402 Agent Transaction Kit &amp; Buyer Firewall</title>
<style>
body{font-family:system-ui,-apple-system,sans-serif;max-width:920px;margin:2rem auto;padding:0 1rem;background:#0b1020;color:#e6edf7;line-height:1.55}
h1,h2{color:#7ee7ff}code,pre{background:#151d36;padding:.15rem .4rem;border-radius:4px;color:#9ef0b8}
table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{border:1px solid #263253;padding:.6rem;text-align:left;vertical-align:top}
th{background:#121a30}a{color:#7ee7ff}.pill{display:inline-block;padding:.2rem .6rem;border-radius:999px;background:#16304c;margin-right:.4rem;font-size:.85rem}
</style>
</head>
<body>
<h1>Extra TxKit</h1>
<p><span class="pill">x402 v2 &amp; v1</span><span class="pill">Base USDC</span><span class="pill">Solana USDC</span><span class="pill">Remote MCP</span><span class="pill">OpenClaw SKILL.md</span></p>
<p>Pay-per-call transaction engineering, preflight firewall, and web extraction for autonomous AI agents. Zero API keys, zero signup — pay directly on <b>Base</b> (<code>${cat.basePayTo}</code>) or <b>Solana</b> (<code>${cat.solPayTo}</code>).</p>
<h2>Paid Endpoints</h2>
<table><thead><tr><th>Endpoint</th><th>Price</th><th>What it does</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Agent Discovery</h2>
<ul>
<li><a href="/SKILL.md">/SKILL.md</a> — OpenClaw / ClawHub skill file</li>
<li><a href="/.well-known/x402">/.well-known/x402</a> — Dual-chain x402 manifest</li>
<li><a href="/.well-known/agent.json">/.well-known/agent.json</a> — A2A Agent Card</li>
<li><a href="/llms.txt">/llms.txt</a> — LLM quickstart</li>
<li><a href="/openapi.json">/openapi.json</a> — OpenAPI 3.1 schema</li>
<li><code>POST /mcp</code> — Remote MCP (Streamable HTTP JSON-RPC 2.0)</li>
</ul>
</body></html>`;
}

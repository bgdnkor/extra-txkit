/**
 * Dual-chain (Base + Solana USDC) x402 v2 (+ v1 compatibility) Payment Engine.
 * Supports PayAI primary facilitator and Ultravioleta fallback with zero KV writes.
 */

export const BASE_NETWORK_V2 = "eip155:8453";
export const SOLANA_NETWORK_V2 = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";
export const DEFAULT_BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const DEFAULT_SOLANA_USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const DEFAULT_SOLANA_FEE_PAYER = "CjNFTjvBhbJJd2B5ePPMHRLx1ELZpa8dwQgGL727eKww";

export function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function base64ToUtf8(b64) {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function getCatalog(env = {}) {
  const origin = (env.SERVICE_ORIGIN || "https://extra-txkit.gangkor1991.workers.dev").replace(/\/$/, "");
  const basePayTo = env.BASE_PAY_TO || "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726";
  const baseAsset = env.BASE_USDC_ASSET || DEFAULT_BASE_USDC;
  const solPayTo = env.SOLANA_PAY_TO || "8ygUG3vGHATMpkiGZwVntXTNihpBT8errNh55kgkaKWn";
  const solAsset = env.SOLANA_USDC_ASSET || DEFAULT_SOLANA_USDC;
  const solFeePayer = env.SOLANA_FEE_PAYER || DEFAULT_SOLANA_FEE_PAYER;

  return {
    origin,
    basePayTo,
    baseAsset,
    solPayTo,
    solAsset,
    solFeePayer,
    facilitator: env.FACILITATOR_PRIMARY || "https://facilitator.payai.network",
    endpoints: {
      "/v1/x402/preflight": {
        method: "GET",
        path: "/v1/x402/preflight",
        amountAtomic: "5000",
        priceUsd: "0.005",
        serviceName: "Extra TxKit: x402 Buyer Firewall & Decimal-Bomb Preflight",
        description:
          "Pre-payment safety check for autonomous agents before paying any x402 endpoint: validates HTTP 402 PAYMENT-REQUIRED v1/v2 headers, checks Base/Solana USDC asset authenticity, flags decimal-bomb or overcharge traps against expected_max_usd, screens payTo via GoPlus, and returns CLEAR/CAUTION/BLOCK. $0.005 USDC (Base or Solana).",
        category: "crypto/payment-verification",
        tags: ["x402", "preflight", "firewall", "payment-verification", "base", "solana"],
        bazaarInfo: {
          input: {
            type: "http",
            method: "GET",
            queryParams: {
              url: "https://extra-txkit.gangkor1991.workers.dev/v1/web/extract",
              expected_max_usd: "0.10",
            },
          },
          output: {
            type: "json",
            example: {
              ok: true,
              verdict: "CLEAR",
              score: 96,
              offers: [{ network: "eip155:8453", price_usd: 0.01, asset_valid: true }],
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Public HTTPS x402 endpoint URL to inspect" },
            expected_max_usd: { type: "string", description: "Max acceptable price in USD (default 0.50)" },
          },
          required: ["url"],
        },
      },
      "/v1/x402/diagnose": {
        method: "POST",
        path: "/v1/x402/diagnose",
        amountAtomic: "50000",
        priceUsd: "0.05",
        serviceName: "Extra TxKit: x402 Server Doctor & Auto-Patch Diagnostics",
        description:
          "Full diagnostic audit of an x402 server origin and route: checks /.well-known/x402, /.well-known/agent.json, /llms.txt, /SKILL.md, CORS expose headers, Bazaar discovery schema, dual-rail Base+Solana readiness, and outputs concrete JSON/header patch fixes. $0.05 USDC (Base or Solana).",
        category: "crypto/payment-verification",
        tags: ["x402", "doctor", "diagnose", "bazaar", "audit", "developer-tools"],
        bazaarInfo: {
          input: {
            type: "http",
            method: "POST",
            bodyType: "json",
            body: {
              url: "https://extra-txkit.gangkor1991.workers.dev/v1/x402/preflight",
            },
          },
          output: {
            type: "json",
            example: {
              ok: true,
              score: 95,
              grade: "A",
              checks: {},
              patches: [],
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Target x402 endpoint or origin HTTPS URL" },
          },
          required: ["url"],
        },
      },
      "/v1/evm/tx-kit": {
        method: "POST",
        path: "/v1/evm/tx-kit",
        amountAtomic: "20000",
        priceUsd: "0.02",
        serviceName: "Extra TxKit: EVM Calldata Encoder, EIP-3009 Builder & Live eth_call Simulator",
        description:
          "Deterministic EVM transaction toolkit for AI agents on Base, Ethereum, Arbitrum, Optimism & Polygon: builds ERC-20 transfer/approve calldata, constructs EIP-712 / EIP-3009 TransferWithAuthorization typed-data for USDC, runs live eth_call + eth_estimateGas simulation, and decodes Error(string)/Panic(uint256) revert reasons & 4-byte selectors. $0.02 USDC (Base or Solana).",
        category: "crypto/evm-transactions",
        tags: ["evm", "calldata", "eip3009", "eip712", "simulate", "base", "usdc"],
        bazaarInfo: {
          input: {
            type: "http",
            method: "POST",
            bodyType: "json",
            body: {
              action: "eip3009_auth",
              chain: "base",
              from: "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726",
              to: "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726",
              value_atomic: "10000",
            },
          },
          output: {
            type: "json",
            example: {
              ok: true,
              action: "eip3009_auth",
              chain_id: 8453,
              typedData: { primaryType: "TransferWithAuthorization" },
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["erc20_transfer", "erc20_approve", "eip3009_auth", "simulate", "decode_selector"],
            },
            chain: { type: "string", enum: ["base", "ethereum", "arbitrum", "optimism", "polygon"], default: "base" },
            token: { type: "string" },
            from: { type: "string" },
            to: { type: "string" },
            spender: { type: "string" },
            value_atomic: { type: "string" },
            data: { type: "string" },
            value_wei: { type: "string" },
            selector: { type: "string" },
          },
          required: ["action"],
        },
      },
      "/v1/solana/tx-preflight": {
        method: "POST",
        path: "/v1/solana/tx-preflight",
        amountAtomic: "20000",
        priceUsd: "0.02",
        serviceName: "Extra TxKit: Solana SPL Token Security & Transaction Preflight",
        description:
          "Live Solana mainnet preflight for autonomous agents: inspects SPL/Token-2022 mint accounts (mintAuthority, freezeAuthority, decimals, supply, owner program) and/or runs simulateTransaction on a base64-encoded Solana transaction returning logs, unitsConsumed, and exact error diagnostics before broadcasting. $0.02 USDC (Base or Solana).",
        category: "crypto/solana-transactions",
        tags: ["solana", "spl", "preflight", "simulate", "rugcheck", "token-2022"],
        bazaarInfo: {
          input: {
            type: "http",
            method: "POST",
            bodyType: "json",
            body: {
              mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
            },
          },
          output: {
            type: "json",
            example: {
              ok: true,
              network: "solana-mainnet",
              mint_report: { decimals: 6, mint_authority_active: true, freeze_authority_active: true },
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            mint: { type: "string", description: "Solana SPL token mint pubkey (base58)" },
            wallet: { type: "string", description: "Optional Solana wallet pubkey for SOL/USDC balance check" },
            tx_base64: { type: "string", description: "Optional base64 Solana transaction for simulateTransaction" },
          },
        },
      },
      "/v1/web/extract": {
        method: "POST",
        path: "/v1/web/extract",
        amountAtomic: "10000",
        priceUsd: "0.01",
        serviceName: "Extra TxKit: Clean Web-to-Markdown & Structured Metadata Extractor",
        description:
          "Fetch any public HTTPS webpage and extract clean LLM-ready Markdown, title, meta description, canonical URL, OpenGraph tags, JSON-LD structured data, and outbound links with zero API keys. $0.01 USDC (Base or Solana).",
        category: "data/web-extraction",
        tags: ["web", "markdown", "scraper", "extract", "reader", "agent-tools"],
        bazaarInfo: {
          input: {
            type: "http",
            method: "POST",
            bodyType: "json",
            body: {
              url: "https://example.com",
              max_chars: 12000,
            },
          },
          output: {
            type: "json",
            example: {
              ok: true,
              url: "https://example.com",
              title: "Example Domain",
              markdown: "# Example Domain...",
              links_count: 1,
            },
          },
        },
        schema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Public HTTPS webpage URL" },
            max_chars: { type: "integer", minimum: 500, maximum: 50000, default: 15000 },
          },
          required: ["url"],
        },
      },
    },
  };
}

export function buildBazaarExtension(spec) {
  const info = spec.bazaarInfo;
  const input = info.input;
  const isBody = ["POST", "PUT", "PATCH"].includes(input.method);
  const inputProps = {
    type: { type: "string", const: "http" },
    method: { type: "string", enum: isBody ? ["POST", "PUT", "PATCH"] : ["GET", "HEAD", "DELETE"] },
  };
  if (isBody) {
    inputProps.bodyType = { type: "string", enum: ["json", "form-data", "text"] };
    inputProps.body = spec.schema;
  } else {
    inputProps.queryParams = { type: "object", ...spec.schema };
  }
  return {
    bazaar: {
      discoverable: true,
      category: spec.category,
      tags: spec.tags,
      info,
      schema: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: {
          input: {
            type: "object",
            properties: inputProps,
            required: isBody ? ["type", "method", "bodyType", "body"] : ["type", "method"],
            additionalProperties: false,
          },
          output: {
            type: "object",
            properties: { type: { type: "string" }, example: { type: "object" } },
            required: ["type"],
          },
        },
        required: ["input"],
      },
    },
  };
}

export function buildPaymentRequired(env, endpointKey, fullUrl) {
  const cat = getCatalog(env);
  const spec = cat.endpoints[endpointKey];
  const resourceUrl = fullUrl || `${cat.origin}${spec.path}`;
  return {
    x402Version: 2,
    error: "Payment Required",
    resource: {
      url: resourceUrl,
      description: spec.description,
      mimeType: "application/json",
      serviceName: spec.serviceName,
      tags: spec.tags,
    },
    accepts: [
      {
        scheme: "exact",
        network: BASE_NETWORK_V2,
        amount: spec.amountAtomic,
        asset: cat.baseAsset,
        payTo: cat.basePayTo,
        maxTimeoutSeconds: 300,
        extra: { name: "USD Coin", version: "2" },
      },
      {
        scheme: "exact",
        network: SOLANA_NETWORK_V2,
        amount: spec.amountAtomic,
        asset: cat.solAsset,
        payTo: cat.solPayTo,
        maxTimeoutSeconds: 300,
        extra: { feePayer: cat.solFeePayer },
      },
    ],
    extensions: buildBazaarExtension(spec),
  };
}

export function build402Response(env, endpointKey, fullUrl, extraReason = null) {
  const cat = getCatalog(env);
  const spec = cat.endpoints[endpointKey];
  const pr = buildPaymentRequired(env, endpointKey, fullUrl);
  const headerVal = utf8ToBase64(JSON.stringify(pr));

  const body = {
    ...pr,
    ok: false,
    code: "payment_required",
    error: extraReason || `Payment required: $${spec.priceUsd} USDC on Base (eip155:8453) or Solana (${SOLANA_NETWORK_V2}) via x402.`,
    pricing: {
      usd: spec.priceUsd,
      atomic_usdc: spec.amountAtomic,
      rails: [
        { network: BASE_NETWORK_V2, asset: cat.baseAsset, payTo: cat.basePayTo },
        { network: SOLANA_NETWORK_V2, asset: cat.solAsset, payTo: cat.solPayTo, feePayer: cat.solFeePayer },
      ],
    },
    discovery: {
      x402: `${cat.origin}/.well-known/x402`,
      skill: `${cat.origin}/SKILL.md`,
      mcp: `${cat.origin}/mcp`,
      openapi: `${cat.origin}/openapi.json`,
    },
  };

  return new Response(JSON.stringify(body, null, 2), {
    status: 402,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "PAYMENT-REQUIRED": headerVal,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
      "Cache-Control": "no-store",
    },
  });
}

async function callFacilitator(baseUrl, action, body) {
  const resp = await fetch(`${baseUrl.replace(/\/$/, "")}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const text = await resp.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 300) };
  }
  return { ok: resp.ok, status: resp.status, data };
}

function detectPaymentRail(payload) {
  const net = String(payload?.accepted?.network || payload?.network || "").toLowerCase();
  if (net.includes("solana")) return "solana";
  if (payload?.payload?.transaction && !payload?.payload?.authorization) return "solana";
  return "base";
}

export async function verifyX402Payment(request, env, endpointKey) {
  const v2Header = request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("payment-signature");
  const v1Header = request.headers.get("X-PAYMENT") || request.headers.get("x-payment");
  const rawHeader = v2Header || v1Header;

  if (!rawHeader) {
    return { paid: false, isChallenge: true, response: build402Response(env, endpointKey, request.url) };
  }

  let paymentPayload;
  try {
    paymentPayload = JSON.parse(base64ToUtf8(rawHeader));
  } catch {
    return {
      paid: false,
      isChallenge: false,
      response: build402Response(env, endpointKey, request.url, "Invalid base64 JSON in payment header."),
    };
  }

  const version = Number(paymentPayload?.x402Version || (v2Header ? 2 : 1));
  const rail = detectPaymentRail(paymentPayload);
  const cat = getCatalog(env);
  const spec = cat.endpoints[endpointKey];

  let paymentRequirements;
  if (version === 1) {
    paymentRequirements = rail === "solana"
      ? {
          scheme: "exact",
          network: "solana",
          maxAmountRequired: spec.amountAtomic,
          resource: request.url,
          description: spec.description,
          mimeType: "application/json",
          payTo: cat.solPayTo,
          maxTimeoutSeconds: 300,
          asset: cat.solAsset,
          extra: { feePayer: cat.solFeePayer },
        }
      : {
          scheme: "exact",
          network: "base",
          maxAmountRequired: spec.amountAtomic,
          resource: request.url,
          description: spec.description,
          mimeType: "application/json",
          payTo: cat.basePayTo,
          maxTimeoutSeconds: 300,
          asset: cat.baseAsset,
          extra: { name: "USD Coin", version: "2" },
        };
  } else {
    paymentRequirements = rail === "solana"
      ? {
          scheme: "exact",
          network: SOLANA_NETWORK_V2,
          amount: spec.amountAtomic,
          asset: cat.solAsset,
          payTo: cat.solPayTo,
          maxTimeoutSeconds: 300,
          extra: { feePayer: cat.solFeePayer },
        }
      : {
          scheme: "exact",
          network: BASE_NETWORK_V2,
          amount: spec.amountAtomic,
          asset: cat.baseAsset,
          payTo: cat.basePayTo,
          maxTimeoutSeconds: 300,
          extra: { name: "USD Coin", version: "2" },
        };
  }

  const verifyBody = { x402Version: version, paymentPayload, paymentRequirements };
  const facilitators = rail === "solana"
    ? [env?.FACILITATOR_PRIMARY || "https://facilitator.payai.network"]
    : [
        env?.FACILITATOR_PRIMARY || "https://facilitator.payai.network",
        env?.FACILITATOR_FALLBACK || "https://facilitator.ultravioletadao.xyz",
      ].filter(Boolean);

  let lastReason = "Facilitator verification failed.";
  for (const facUrl of facilitators) {
    try {
      const res = await callFacilitator(facUrl, "verify", verifyBody);
      if (res.data && res.data.isValid === true) {
        return {
          paid: true,
          version,
          rail,
          facilitatorUrl: facUrl,
          settleBody: verifyBody,
          payer: res.data.payer || null,
          amountAtomic: Number(spec.amountAtomic),
        };
      }
      if (res.data && res.data.isValid === false) {
        lastReason = res.data.invalidMessage || res.data.invalidReason || "Payment signature invalid.";
        return {
          paid: false,
          isChallenge: false,
          response: build402Response(env, endpointKey, request.url, `Payment rejected: ${lastReason}`),
        };
      }
      lastReason = `Facilitator HTTP ${res.status}`;
    } catch (err) {
      lastReason = `Facilitator unreachable: ${String(err)}`;
    }
  }

  return {
    paid: false,
    isChallenge: false,
    response: build402Response(env, endpointKey, request.url, lastReason),
  };
}

export async function settleX402Payment(verified) {
  try {
    const res = await callFacilitator(verified.facilitatorUrl, "settle", verified.settleBody);
    if (res.data && (res.data.success === true || res.data.transaction || res.data.txHash)) {
      return { ok: true, settlement: res.data };
    }
    return {
      ok: false,
      error: res.data?.errorReason || res.data?.error || `Settlement failed (HTTP ${res.status})`,
    };
  } catch (err) {
    return { ok: false, error: `Settlement network error: ${String(err)}` };
  }
}

/**
 * Extra TxKit Cloudflare Worker entrypoint.
 * Dual-chain (Base + Solana USDC) x402 v2/v1 paid toolkit + Remote MCP + Discovery stack.
 */

import {
  buildAgentCard,
  buildLandingHtml,
  buildLlmsTxt,
  buildMcpTools,
  buildOpenApi,
  buildSkillMd,
  buildWellKnownX402,
} from "./discovery.js";
import {
  runEvmTxKit,
  runSolanaPreflight,
  runWebExtract,
  runX402Diagnose,
  runX402Preflight,
} from "./tools.js";
import {
  buildPaymentRequired,
  getCatalog,
  settleX402Payment,
  utf8ToBase64,
  verifyX402Payment,
} from "./x402.js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, PAYMENT-SIGNATURE, X-PAYMENT, Accept",
  "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
};

function jsonResponse(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS, ...extraHeaders },
  });
}

function textResponse(body, contentType = "text/plain; charset=utf-8", status = 200) {
  return new Response(body, { status, headers: { "Content-Type": contentType, ...CORS_HEADERS } });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    throw new Error("Request body must be valid JSON");
  }
}

async function executePaidEndpoint(request, env, endpointKey, handler) {
  const verified = await verifyX402Payment(request, env, endpointKey);
  if (!verified.paid) return verified.response;

  let result;
  try {
    result = await handler();
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err?.message || err) }, 400);
  }

  const settled = await settleX402Payment(verified);
  if (!settled.ok) {
    return jsonResponse(
      { ok: false, code: "settlement_failed", error: settled.error || "Payment settlement failed" },
      402,
    );
  }

  const receiptHeader = utf8ToBase64(JSON.stringify(settled.settlement));
  const respHeaders = {
    "PAYMENT-RESPONSE": receiptHeader,
    "X-PAYMENT-RESPONSE": receiptHeader,
    "Cache-Control": "no-store",
  };
  return jsonResponse({ ...result, payment_receipt: { rail: verified.rail, payer: verified.payer, settled: true } }, 200, respHeaders);
}

async function handleMcp(request, env) {
  let rpc;
  try {
    rpc = await request.json();
  } catch {
    return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  const id = rpc?.id ?? null;
  const method = rpc?.method;
  const ok = (result) => jsonResponse({ jsonrpc: "2.0", id, result });
  const err = (code, message) => jsonResponse({ jsonrpc: "2.0", id, error: { code, message } });

  if (method === "initialize") {
    return ok({
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "extra-txkit", version: "1.0.0" },
      instructions:
        "Extra TxKit provides Base + Solana x402 preflight, EVM calldata/EIP-3009/eth_call simulation, Solana SPL preflight, x402 server diagnostics, and web-to-Markdown extraction. Call txkit_catalog for free live schemas & pricing.",
    });
  }
  if (method === "ping") return ok({});
  if (method === "tools/list") return ok({ tools: buildMcpTools(env) });
  if (method === "tools/call") {
    const toolName = rpc?.params?.name;
    if (toolName === "txkit_catalog") {
      return ok({ content: [{ type: "text", text: JSON.stringify(buildWellKnownX402(env), null, 2) }] });
    }
    const cat = getCatalog(env);
    const matchEp = Object.values(cat.endpoints).find(
      (e) => "txkit_" + e.path.replace(/^\/v1\//, "").replace(/[/-]/g, "_") === toolName,
    );
    if (!matchEp) return err(-32602, `Unknown tool: ${toolName}`);
    const pr = buildPaymentRequired(env, matchEp.path, `${cat.origin}${matchEp.path}`);
    return ok({
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              code: "x402_payment_required",
              message: `Call ${matchEp.method} ${cat.origin}${matchEp.path} with an x402 Base USDC or Solana USDC PAYMENT-SIGNATURE header ($${matchEp.priceUsd} USDC).`,
              paymentRequired: pr,
            },
            null,
            2,
          ),
        },
      ],
    });
  }
  return err(-32601, `Method not found: ${method}`);
}

export default {
  async fetch(request, env = {}) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // Discovery & free routes
    if (path === "/" && request.method === "GET") {
      return textResponse(buildLandingHtml(env), "text/html; charset=utf-8");
    }
    if (path === "/health" && request.method === "GET") {
      return jsonResponse({ ok: true, service: "extra-txkit", version: "1.0.0", rails: ["eip155:8453", "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp"] });
    }
    if (path === "/.well-known/x402" && request.method === "GET") {
      return jsonResponse(buildWellKnownX402(env));
    }
    if (path === "/.well-known/agent.json" && request.method === "GET") {
      return jsonResponse(buildAgentCard(env));
    }
    if (path === "/.well-known/402index-verify.txt" && request.method === "GET") {
      const tok = String(env.INDEX402_VERIFY_TOKEN || "").trim();
      if (!tok) return textResponse("not_configured", "text/plain; charset=utf-8", 404);
      return textResponse(tok, "text/plain; charset=utf-8");
    }
    if (path === "/llms.txt" && request.method === "GET") {
      return textResponse(buildLlmsTxt(env), "text/plain; charset=utf-8");
    }
    if (path === "/SKILL.md" && request.method === "GET") {
      return textResponse(buildSkillMd(env), "text/markdown; charset=utf-8");
    }
    if (path === "/openapi.json" && request.method === "GET") {
      return jsonResponse(buildOpenApi(env));
    }
    if (path === "/v1/free/ping" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        service: "extra-txkit",
        sample_erc20_transfer_selector: "0xa9059cbb",
        paid_endpoints: Object.keys(getCatalog(env).endpoints),
        skill_url: `${getCatalog(env).origin}/SKILL.md`,
      });
    }
    if (path === "/mcp" && request.method === "POST") {
      return handleMcp(request, env);
    }

    // Paid x402 v2/v1 dual-rail endpoints (GET without payment on POST routes also returns 402 discovery challenge)
    if (path === "/v1/x402/preflight" && request.method === "GET") {
      return executePaidEndpoint(request, env, "/v1/x402/preflight", () => {
        const target = url.searchParams.get("url");
        const maxUsd = url.searchParams.get("expected_max_usd") || "0.50";
        return runX402Preflight(target, maxUsd);
      });
    }
    if (path === "/v1/x402/diagnose" && (request.method === "POST" || request.method === "GET")) {
      return executePaidEndpoint(request, env, "/v1/x402/diagnose", async () => {
        const body = request.method === "POST" ? await readJsonBody(request) : { url: url.searchParams.get("url") };
        return runX402Diagnose(body.url);
      });
    }
    if (path === "/v1/evm/tx-kit" && (request.method === "POST" || request.method === "GET")) {
      return executePaidEndpoint(request, env, "/v1/evm/tx-kit", async () => {
        const body = request.method === "POST"
          ? await readJsonBody(request)
          : {
              action: url.searchParams.get("action") || "decode_selector",
              chain: url.searchParams.get("chain") || "base",
              selector: url.searchParams.get("selector") || "0xa9059cbb",
            };
        return runEvmTxKit(body);
      });
    }
    if (path === "/v1/solana/tx-preflight" && (request.method === "POST" || request.method === "GET")) {
      return executePaidEndpoint(request, env, "/v1/solana/tx-preflight", async () => {
        const body = request.method === "POST"
          ? await readJsonBody(request)
          : { mint: url.searchParams.get("mint") || "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" };
        return runSolanaPreflight(body);
      });
    }
    if (path === "/v1/web/extract" && (request.method === "POST" || request.method === "GET")) {
      return executePaidEndpoint(request, env, "/v1/web/extract", async () => {
        const body = request.method === "POST"
          ? await readJsonBody(request)
          : { url: url.searchParams.get("url") || "https://example.com", max_chars: url.searchParams.get("max_chars") };
        return runWebExtract(body.url, body.max_chars);
      });
    }

    return jsonResponse({ ok: false, error: "Not found", discovery: "/.well-known/x402" }, 404);
  },
};

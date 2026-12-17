/**
 * Core deterministic & live on-chain/web tools for Extra TxKit.
 * Zero external npm dependencies; runs natively on Cloudflare Workers & Node 22+.
 */

import { base64ToUtf8, DEFAULT_BASE_USDC, DEFAULT_SOLANA_USDC } from "./x402.js";

const EVM_CHAINS = {
  base: {
    chainId: 8453,
    rpc: "https://mainnet.base.org",
    usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    usdcName: "USD Coin",
    usdcVersion: "2",
  },
  ethereum: {
    chainId: 1,
    rpc: "https://ethereum-rpc.publicnode.com",
    usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    usdcName: "USD Coin",
    usdcVersion: "2",
  },
  arbitrum: {
    chainId: 42161,
    rpc: "https://arb1.arbitrum.io/rpc",
    usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    usdcName: "USD Coin",
    usdcVersion: "2",
  },
  optimism: {
    chainId: 10,
    rpc: "https://mainnet.optimism.io",
    usdc: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    usdcName: "USD Coin",
    usdcVersion: "2",
  },
  polygon: {
    chainId: 137,
    rpc: "https://polygon-bor-rpc.publicnode.com",
    usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    usdcName: "USD Coin",
    usdcVersion: "2",
  },
};

const KNOWN_USDC_ASSETS = new Set([
  DEFAULT_BASE_USDC.toLowerCase(),
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
  "0x0b2c639c533813f4aa9d7837caf62653d097ff85",
  "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359",
  DEFAULT_SOLANA_USDC.toLowerCase(),
]);

const SOLANA_RPC = "https://api.mainnet-beta.solana.com";
const SOLANA_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const SOLANA_TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const PANIC_CODES = {
  0x00: "Generic compiler panic",
  0x01: "Assertion violated (assert)",
  0x11: "Arithmetic overflow or underflow",
  0x12: "Division or modulo by zero",
  0x21: "Invalid enum conversion",
  0x22: "Incorrectly encoded storage byte array",
  0x31: "Pop on empty array",
  0x32: "Array index out of bounds",
  0x41: "Excessive memory allocation",
  0x51: "Zero-initialized function pointer call",
};

export function assertSafePublicUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl || "").trim());
  } catch {
    throw new Error("Invalid URL format");
  }
  if (u.protocol !== "https:") throw new Error("Only public https:// URLs are allowed");
  const host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.startsWith("[")
  ) {
    throw new Error("Private or loopback hosts are blocked");
  }
  return u;
}

function isEvmAddress(addr) {
  return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr.trim());
}

function isSolanaPubkey(addr) {
  return typeof addr === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

function pad32Hex(hexNoPrefix) {
  return hexNoPrefix.toLowerCase().padStart(64, "0");
}

function uintToPad32(valueStr) {
  const n = BigInt(String(valueStr));
  if (n < 0n) throw new Error("Amount must be non-negative");
  return pad32Hex(n.toString(16));
}

function randomHex32() {
  const arr = new Uint8Array(32);
  crypto.getRandomValues(arr);
  return "0x" + Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function decodeRevertData(hexData) {
  if (!hexData || typeof hexData !== "string" || !hexData.startsWith("0x") || hexData.length < 10) {
    return null;
  }
  const clean = hexData.toLowerCase();
  const selector = clean.slice(0, 10);
  if (selector === "0x08c379a0" && clean.length >= 138) {
    try {
      const len = Number(BigInt("0x" + clean.slice(74, 138)));
      const strHex = clean.slice(138, 138 + len * 2);
      const bytes = new Uint8Array(strHex.length / 2);
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = parseInt(strHex.slice(i * 2, i * 2 + 2), 16);
      }
      return { kind: "Error(string)", selector, message: new TextDecoder().decode(bytes) };
    } catch {
      return { kind: "Error(string)", selector, message: "Malformed ABI string" };
    }
  }
  if (selector === "0x4e487b71" && clean.length >= 74) {
    const code = Number(BigInt("0x" + clean.slice(10, 74)));
    return { kind: "Panic(uint256)", selector, code, message: PANIC_CODES[code] || `Panic code 0x${code.toString(16)}` };
  }
  return { kind: "CustomError", selector, raw: clean.slice(0, 266) };
}

async function fetchJsonSafe(url, opts = {}) {
  const resp = await fetch(url, {
    ...opts,
    headers: { "User-Agent": "ExtraTxKit/1.0 (+https://extra-txkit.gangkor1991.workers.dev)", ...(opts.headers || {}) },
    signal: AbortSignal.timeout(opts.timeoutMs || 10000),
  });
  const text = await resp.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: resp.status, ok: resp.ok, headers: resp.headers, text, json };
}

/**
 * 1. GET /v1/x402/preflight — Buyer Firewall & Decimal-Bomb Detector
 */
export async function runX402Preflight(rawUrl, expectedMaxUsdRaw = "0.50") {
  const u = assertSafePublicUrl(rawUrl);
  const expectedMaxUsd = Number.isFinite(Number(expectedMaxUsdRaw)) ? Number(expectedMaxUsdRaw) : 0.5;
  const probe = await fetchJsonSafe(u.toString(), { method: "GET", headers: { Accept: "application/json" } });

  const flags = [];
  let score = 100;
  let paymentReq = null;
  let specVersion = null;

  const prHeader = probe.headers.get("payment-required");
  if (probe.status !== 402) {
    flags.push(`Endpoint returned HTTP ${probe.status} instead of 402 Payment Required`);
    score -= 45;
  }
  if (prHeader) {
    try {
      paymentReq = JSON.parse(base64ToUtf8(prHeader));
      specVersion = paymentReq?.x402Version || 2;
    } catch {
      flags.push("PAYMENT-REQUIRED header is not valid base64 JSON");
      score -= 25;
    }
  } else if (probe.json && Array.isArray(probe.json.accepts)) {
    paymentReq = probe.json;
    specVersion = paymentReq.x402Version || 1;
    flags.push("Missing PAYMENT-REQUIRED response header (body-only challenge)");
    score -= 10;
  } else {
    flags.push("No x402 accepts[] declaration found");
    score -= 50;
  }

  const offers = [];
  const rawAccepts = Array.isArray(paymentReq?.accepts) ? paymentReq.accepts : [];
  for (const acc of rawAccepts) {
    const rawAmt = String(acc.amount ?? acc.maxAmountRequired ?? "0");
    let atomic = 0n;
    try {
      atomic = BigInt(rawAmt);
    } catch {
      flags.push(`Unparseable atomic amount: ${rawAmt}`);
      score -= 20;
    }
    const priceUsd = Number(atomic) / 1e6;
    const asset = String(acc.asset || "");
    const assetValid = KNOWN_USDC_ASSETS.has(asset.toLowerCase());
    const payTo = String(acc.payTo || "");
    const payToValid = isEvmAddress(payTo) || isSolanaPubkey(payTo);
    if (!assetValid) {
      flags.push(`Unrecognized USDC asset contract/mint: ${asset}`);
      score -= 20;
    }
    if (!payToValid) {
      flags.push(`Malformed payTo recipient address: ${payTo}`);
      score -= 25;
    }
    if (priceUsd > expectedMaxUsd) {
      flags.push(`OVERCHARGE/DECIMAL-BOMB ALERT: $${priceUsd.toFixed(6)} exceeds expected_max_usd $${expectedMaxUsd}`);
      score -= 35;
    } else if (priceUsd === 0) {
      flags.push("Zero-price offer ($0.00) may be stale or misconfigured");
      score -= 10;
    }
    offers.push({
      network: acc.network || "unknown",
      scheme: acc.scheme || "unknown",
      amount_atomic: rawAmt,
      price_usd: Number(priceUsd.toFixed(6)),
      asset,
      asset_valid_usdc: assetValid,
      payTo,
      payTo_format_valid: payToValid,
      has_fee_payer: Boolean(acc.extra?.feePayer),
    });
  }

  // Optional GoPlus address risk check for first EVM payTo
  let goplusRisk = null;
  const firstEvm = offers.find((o) => isEvmAddress(o.payTo));
  if (firstEvm) {
    try {
      const gp = await fetchJsonSafe(
        `https://api.gopluslabs.io/api/v1/address_security/${firstEvm.payTo}?chain_id=8453`,
        { timeoutMs: 5000 },
      );
      if (gp.ok && gp.json?.result) {
        const riskKeys = Object.entries(gp.json.result)
          .filter(([, v]) => v === "1")
          .map(([k]) => k);
        goplusRisk = { address: firstEvm.payTo, malicious_flags: riskKeys };
        if (riskKeys.length > 0) {
          flags.push(`GoPlus flagged payTo address: ${riskKeys.join(", ")}`);
          score -= 50;
        }
      }
    } catch {
      goplusRisk = { skipped: "upstream_timeout" };
    }
  }

  score = Math.max(0, Math.min(100, score));
  const verdict = score >= 80 && !flags.some((f) => f.includes("OVERCHARGE") || f.includes("GoPlus flagged"))
    ? "CLEAR"
    : score >= 50
      ? "CAUTION"
      : "BLOCK";

  return {
    ok: true,
    checked_url: u.toString(),
    http_status: probe.status,
    x402_version: specVersion,
    expected_max_usd: expectedMaxUsd,
    score,
    verdict,
    offers,
    goplus_payto_screen: goplusRisk,
    has_bazaar_extension: Boolean(paymentReq?.extensions?.bazaar),
    cors_exposes_payment_headers: /payment-required/i.test(probe.headers.get("access-control-expose-headers") || ""),
    flags,
  };
}

/**
 * 2. POST /v1/x402/diagnose — Deep x402 Server Doctor & Auto-Patch Generator
 */
export async function runX402Diagnose(rawUrl) {
  const u = assertSafePublicUrl(rawUrl);
  const origin = u.origin;
  const [preflight, wkX402, wkAgent, llms, skill] = await Promise.all([
    runX402Preflight(u.toString(), "10.0"),
    fetchJsonSafe(`${origin}/.well-known/x402`, { timeoutMs: 6000 }).catch(() => ({ ok: false, status: 0 })),
    fetchJsonSafe(`${origin}/.well-known/agent.json`, { timeoutMs: 6000 }).catch(() => ({ ok: false, status: 0 })),
    fetchJsonSafe(`${origin}/llms.txt`, { timeoutMs: 6000 }).catch(() => ({ ok: false, status: 0 })),
    fetchJsonSafe(`${origin}/SKILL.md`, { timeoutMs: 6000 }).catch(() => ({ ok: false, status: 0 })),
  ]);

  const hasSolana = preflight.offers.some((o) => String(o.network).toLowerCase().includes("solana"));
  const hasBase = preflight.offers.some((o) => String(o.network).toLowerCase().includes("8453") || o.network === "base");

  const checks = {
    route_402_valid: preflight.http_status === 402 && preflight.offers.length > 0,
    x402_v2_header: preflight.x402_version === 2,
    bazaar_extension: preflight.has_bazaar_extension,
    cors_expose_headers: preflight.cors_exposes_payment_headers,
    dual_rail_base_and_solana: hasBase && hasSolana,
    well_known_x402: Boolean(wkX402.ok && wkX402.json),
    well_known_agent_card: Boolean(wkAgent.ok && wkAgent.json),
    llms_txt: Boolean(llms.ok && (llms.text || "").length > 40),
    skill_md: Boolean(skill.ok && (skill.text || "").length > 40),
  };

  const patches = [];
  if (!checks.cors_expose_headers) {
    patches.push({
      issue: "Browser/agent clients cannot read PAYMENT-REQUIRED header across CORS",
      fix_header: 'Access-Control-Expose-Headers: PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE',
    });
  }
  if (!checks.bazaar_extension) {
    patches.push({
      issue: "Missing extensions.bazaar discovery declaration (prevents Coinbase/PayAI Bazaar indexing)",
      fix_snippet: '{ "extensions": { "bazaar": { "discoverable": true, "info": { "input": { "type": "http", "method": "GET" } } } } }',
    });
  }
  if (!hasSolana) {
    patches.push({
      issue: "Missing Solana USDC rail (~53% of organic x402 buyer volume is on Solana)",
      fix_accept_entry: {
        scheme: "exact",
        network: "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
        asset: DEFAULT_SOLANA_USDC,
        extra: { feePayer: "CjNFTjvBhbJJd2B5ePPMHRLx1ELZpa8dwQgGL727eKww" },
      },
    });
  }
  if (!checks.well_known_x402) {
    patches.push({ issue: "Missing /.well-known/x402 discovery manifest", fix_path: "/.well-known/x402" });
  }
  if (!checks.skill_md) {
    patches.push({
      issue: "Missing /SKILL.md for OpenClaw/ClawHub agent lock-in distribution",
      fix_path: "/SKILL.md",
    });
  }

  const passed = Object.values(checks).filter(Boolean).length;
  const total = Object.keys(checks).length;
  const score = Math.round((passed / total) * 100);
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 55 ? "C" : "D";

  return {
    ok: true,
    origin,
    inspected_url: u.toString(),
    score,
    grade,
    checks,
    preflight_summary: {
      verdict: preflight.verdict,
      offers_count: preflight.offers.length,
      networks: preflight.offers.map((o) => o.network),
      flags: preflight.flags,
    },
    patches,
  };
}

/**
 * 3. POST /v1/evm/tx-kit — Deterministic EVM Calldata, EIP-3009 & Live eth_call Simulator
 */
export async function runEvmTxKit(payload = {}) {
  const action = String(payload.action || "").trim();
  const chainKey = String(payload.chain || "base").toLowerCase();
  const cfg = EVM_CHAINS[chainKey];
  if (!cfg) throw new Error(`Unsupported chain "${chainKey}". Use: ${Object.keys(EVM_CHAINS).join(", ")}`);

  if (action === "erc20_transfer" || action === "erc20_approve") {
    const targetAddr = action === "erc20_transfer" ? payload.to : (payload.spender || payload.to);
    if (!isEvmAddress(targetAddr)) throw new Error(`Valid EVM address required in ${action === "erc20_transfer" ? "to" : "spender"}`);
    const amount = payload.value_atomic ?? payload.amount;
    if (amount === undefined || amount === null) throw new Error("value_atomic is required");
    const token = isEvmAddress(payload.token) ? payload.token : cfg.usdc;
    const selector = action === "erc20_transfer" ? "0xa9059cbb" : "0x095ea7b3";
    const calldata = selector + pad32Hex(targetAddr.slice(2)) + uintToPad32(amount);
    return {
      ok: true,
      action,
      chain: chainKey,
      chain_id: cfg.chainId,
      tx: { to: token, value: "0x0", data: calldata },
      decoded: {
        function: action === "erc20_transfer" ? "transfer(address,uint256)" : "approve(address,uint256)",
        arg0: targetAddr,
        arg1: String(BigInt(String(amount))),
      },
    };
  }

  if (action === "eip3009_auth") {
    if (!isEvmAddress(payload.from) || !isEvmAddress(payload.to)) {
      throw new Error("Valid EVM addresses required for from and to");
    }
    const amount = String(BigInt(String(payload.value_atomic ?? "10000")));
    const nowSec = Math.floor(Date.now() / 1000);
    const validAfter = String(payload.validAfter ?? Math.max(0, nowSec - 60));
    const validBefore = String(payload.validBefore ?? nowSec + 300);
    const nonce = /^0x[0-9a-fA-F]{64}$/.test(String(payload.nonce || "")) ? payload.nonce : randomHex32();
    const token = isEvmAddress(payload.token) ? payload.token : cfg.usdc;

    return {
      ok: true,
      action,
      chain: chainKey,
      chain_id: cfg.chainId,
      typedData: {
        types: {
          EIP712Domain: [
            { name: "name", type: "string" },
            { name: "version", type: "string" },
            { name: "chainId", type: "uint256" },
            { name: "verifyingContract", type: "address" },
          ],
          TransferWithAuthorization: [
            { name: "from", type: "address" },
            { name: "to", type: "address" },
            { name: "value", type: "uint256" },
            { name: "validAfter", type: "uint256" },
            { name: "validBefore", type: "uint256" },
            { name: "nonce", type: "bytes32" },
          ],
        },
        primaryType: "TransferWithAuthorization",
        domain: {
          name: payload.token_name || cfg.usdcName,
          version: payload.token_version || cfg.usdcVersion,
          chainId: cfg.chainId,
          verifyingContract: token,
        },
        message: { from: payload.from, to: payload.to, value: amount, validAfter, validBefore, nonce },
      },
    };
  }

  if (action === "simulate") {
    if (!isEvmAddress(payload.to)) throw new Error("Valid EVM target address `to` is required");
    const callObj = { to: payload.to };
    if (isEvmAddress(payload.from)) callObj.from = payload.from;
    if (typeof payload.data === "string" && payload.data.startsWith("0x")) callObj.data = payload.data;
    if (payload.value_wei) callObj.value = "0x" + BigInt(String(payload.value_wei)).toString(16);

    const [callRes, gasRes] = await Promise.all([
      fetchJsonSafe(cfg.rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [callObj, "latest"] }),
      }),
      fetchJsonSafe(cfg.rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "eth_estimateGas", params: [callObj] }),
      }),
    ]);

    const callErr = callRes.json?.error || null;
    const revertData = callErr?.data || null;
    const decodedRevert = revertData ? decodeRevertData(revertData) : null;
    const gasHex = gasRes.json?.result || null;

    return {
      ok: true,
      action,
      chain: chainKey,
      chain_id: cfg.chainId,
      would_succeed: !callErr && callRes.json?.result !== undefined,
      return_data: callRes.json?.result || null,
      estimated_gas: gasHex ? Number(BigInt(gasHex)) : null,
      error: callErr ? { code: callErr.code, message: callErr.message, decoded_revert: decodedRevert } : null,
    };
  }

  if (action === "decode_selector") {
    const raw = String(payload.selector || payload.data || "").trim().toLowerCase();
    const sel = raw.startsWith("0x") ? raw.slice(0, 10) : "0x" + raw.slice(0, 8);
    if (!/^0x[0-9a-f]{8}$/.test(sel)) throw new Error("Provide a valid 4-byte hex selector or calldata");
    const oc = await fetchJsonSafe(
      `https://api.openchain.xyz/signature-database/v1/lookup?function=${sel}&filter=true`,
      { timeoutMs: 6000 },
    );
    const sigs = (oc.json?.result?.function?.[sel] || []).map((x) => x.name);
    return { ok: true, action, selector: sel, matches: sigs };
  }

  throw new Error("Unsupported action. Use: erc20_transfer, erc20_approve, eip3009_auth, simulate, decode_selector");
}

/**
 * 4. POST /v1/solana/tx-preflight — Solana SPL Mint Risk & Transaction Simulation
 */
export async function runSolanaPreflight(payload = {}) {
  const { mint, wallet, tx_base64: txBase64 } = payload;
  if (!mint && !wallet && !txBase64) {
    throw new Error("Provide at least one of: mint, wallet, or tx_base64");
  }

  const out = { ok: true, network: "solana-mainnet", checks: {} };

  if (mint) {
    if (!isSolanaPubkey(mint)) throw new Error("Invalid Solana mint pubkey (base58)");
    const res = await fetchJsonSafe(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [mint, { encoding: "jsonParsed" }],
      }),
    });
    const val = res.json?.result?.value;
    if (!val) {
      out.checks.mint = { exists: false, mint };
    } else {
      const info = val.data?.parsed?.info || {};
      const isToken2022 = val.owner === SOLANA_TOKEN_2022;
      const flags = [];
      if (info.mintAuthority) flags.push("mint_authority_active");
      if (info.freezeAuthority) flags.push("freeze_authority_active");
      if (isToken2022) flags.push("token_2022_extensions_present");
      out.checks.mint = {
        exists: true,
        mint,
        owner_program: val.owner,
        program_type: isToken2022 ? "Token-2022" : val.owner === SOLANA_TOKEN_PROGRAM ? "SPL-Token" : "Other",
        decimals: info.decimals ?? null,
        supply: info.supply ?? null,
        mint_authority: info.mintAuthority ?? null,
        freeze_authority: info.freezeAuthority ?? null,
        extensions: info.extensions || [],
        risk_flags: flags,
      };
    }
  }

  if (wallet) {
    if (!isSolanaPubkey(wallet)) throw new Error("Invalid Solana wallet pubkey (base58)");
    const [balRes, usdcRes] = await Promise.all([
      fetchJsonSafe(SOLANA_RPC, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "getBalance", params: [wallet] }),
      }),
      fetchJsonSafe(SOLANA_RPC, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "getTokenAccountsByOwner",
          params: [wallet, { mint: DEFAULT_SOLANA_USDC }, { encoding: "jsonParsed" }],
        }),
      }),
    ]);
    const lamports = Number(balRes.json?.result?.value || 0);
    const accounts = usdcRes.json?.result?.value || [];
    const usdcUi = accounts.reduce(
      (acc, item) => acc + Number(item?.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0),
      0,
    );
    out.checks.wallet = {
      wallet,
      sol_balance: Number((lamports / 1e9).toFixed(9)),
      usdc_balance: Number(usdcUi.toFixed(6)),
      usdc_token_accounts: accounts.length,
    };
  }

  if (txBase64) {
    const simRes = await fetchJsonSafe(SOLANA_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "simulateTransaction",
        params: [String(txBase64).trim(), { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true }],
      }),
    });
    const sim = simRes.json?.result?.value || null;
    out.checks.simulation = sim
      ? {
          would_succeed: sim.err === null,
          err: sim.err,
          units_consumed: sim.unitsConsumed ?? null,
          logs: (sim.logs || []).slice(0, 40),
        }
      : { error: simRes.json?.error || "Simulation RPC error" };
  }

  return out;
}

/**
 * 5. POST /v1/web/extract — Clean Web-to-Markdown & Metadata Extractor
 */
function decodeHtmlEntities(s) {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export async function runWebExtract(rawUrl, maxCharsRaw = 15000) {
  const u = assertSafePublicUrl(rawUrl);
  const maxChars = Math.max(500, Math.min(50000, Number(maxCharsRaw) || 15000));
  const resp = await fetchJsonSafe(u.toString(), {
    method: "GET",
    headers: { Accept: "text/html,application/xhtml+xml,text/plain,application/json;q=0.9" },
    timeoutMs: 12000,
  });

  const html = resp.text || "";
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : null;

  const meta = {};
  for (const m of html.matchAll(/<meta\s+[^>]*?(?:name|property)=["']([^"']+)["'][^>]*?content=["']([^"']*)["'][^>]*>/gi)) {
    meta[m[1].toLowerCase()] = decodeHtmlEntities(m[2]);
  }
  const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
  const jsonLd = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      jsonLd.push(JSON.parse(m[1].trim()));
    } catch {
      // skip malformed JSON-LD
    }
    if (jsonLd.length >= 3) break;
  }

  const links = [];
  const seenLinks = new Set();
  for (const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    try {
      const abs = new URL(m[1], u.toString()).toString();
      if (!abs.startsWith("http") || seenLinks.has(abs)) continue;
      seenLinks.add(abs);
      const label = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()).slice(0, 100);
      links.push({ url: abs, text: label });
      if (links.length >= 30) break;
    } catch {
      // ignore invalid href
    }
  }

  // Strip scripts, styles, nav/footer noise, convert headings/paragraphs/lists to Markdown
  let md = html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "\n")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "\n")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<(?:p|div|section|article|br|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  md = decodeHtmlEntities(md)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  const truncated = md.length > maxChars;
  if (truncated) md = md.slice(0, maxChars) + "\n...[truncated]";

  return {
    ok: true,
    url: u.toString(),
    http_status: resp.status,
    title,
    description: meta.description || meta["og:description"] || null,
    canonical: canonicalMatch ? canonicalMatch[1] : null,
    og: {
      title: meta["og:title"] || null,
      type: meta["og:type"] || null,
      site_name: meta["og:site_name"] || null,
    },
    json_ld_count: jsonLd.length,
    json_ld: jsonLd,
    links_count: links.length,
    links,
    markdown_chars: md.length,
    truncated,
    markdown: md,
  };
}

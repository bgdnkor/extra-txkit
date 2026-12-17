import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/index.js";
import { assertSafePublicUrl, decodeRevertData, runEvmTxKit } from "../src/tools.js";
import { base64ToUtf8, BASE_NETWORK_V2, SOLANA_NETWORK_V2 } from "../src/x402.js";

const ENV = {
  SERVICE_ORIGIN: "https://extra-txkit.gangkor1991.workers.dev",
  BASE_PAY_TO: "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726",
  BASE_USDC_ASSET: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  SOLANA_PAY_TO: "8ygUG3vGHATMpkiGZwVntXTNihpBT8errNh55kgkaKWn",
  SOLANA_USDC_ASSET: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  SOLANA_FEE_PAYER: "CjNFTjvBhbJJd2B5ePPMHRLx1ELZpa8dwQgGL727eKww",
  INDEX402_VERIFY_TOKEN: "test-verify-tok",
};

test("discovery routes return valid dual-chain manifests", async () => {
  const wk = await worker.fetch(new Request("https://extra-txkit.gangkor1991.workers.dev/.well-known/x402"), ENV);
  assert.equal(wk.status, 200);
  const wkJson = await wk.json();
  assert.equal(wkJson.x402Version, 2);
  assert.deepEqual(wkJson.networks, [BASE_NETWORK_V2, SOLANA_NETWORK_V2]);
  assert.equal(wkJson.resources.length, 5);

  const ac = await worker.fetch(new Request("https://extra-txkit.gangkor1991.workers.dev/.well-known/agent.json"), ENV);
  assert.equal(ac.status, 200);
  const acJson = await ac.json();
  assert.equal(acJson.skills.length, 5);

  const skill = await worker.fetch(new Request("https://extra-txkit.gangkor1991.workers.dev/SKILL.md"), ENV);
  assert.equal(skill.status, 200);
  assert.match(await skill.text(), /extra-txkit/);

  const verify = await worker.fetch(new Request("https://extra-txkit.gangkor1991.workers.dev/.well-known/402index-verify.txt"), ENV);
  assert.equal(verify.status, 200);
  assert.equal(await verify.text(), "test-verify-tok");
});

test("all 5 paid routes return valid dual-rail Base + Solana 402 challenges", async () => {
  const routes = [
    ["GET", "/v1/x402/preflight?url=https://example.com", "5000"],
    ["POST", "/v1/x402/diagnose", "50000"],
    ["POST", "/v1/evm/tx-kit", "20000"],
    ["POST", "/v1/solana/tx-preflight", "20000"],
    ["POST", "/v1/web/extract", "10000"],
  ];
  for (const [method, path, expectedAtomic] of routes) {
    const req = new Request(`https://extra-txkit.gangkor1991.workers.dev${path}`, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : {},
      body: method === "POST" ? "{}" : undefined,
    });
    const res = await worker.fetch(req, ENV);
    assert.equal(res.status, 402, `expected 402 on ${path}`);
    const hdr = res.headers.get("PAYMENT-REQUIRED");
    assert.ok(hdr, `missing PAYMENT-REQUIRED header on ${path}`);
    assert.match(res.headers.get("Access-Control-Expose-Headers") || "", /PAYMENT-REQUIRED/);
    const decoded = JSON.parse(base64ToUtf8(hdr));
    assert.equal(decoded.x402Version, 2);
    assert.equal(decoded.accepts.length, 2);
    assert.equal(decoded.accepts[0].network, BASE_NETWORK_V2);
    assert.equal(decoded.accepts[0].amount, expectedAtomic);
    assert.equal(decoded.accepts[1].network, SOLANA_NETWORK_V2);
    assert.equal(decoded.accepts[1].amount, expectedAtomic);
    assert.equal(decoded.accepts[1].extra.feePayer, ENV.SOLANA_FEE_PAYER);
    assert.ok(decoded.extensions?.bazaar?.discoverable);
  }
});

test("SSRF guard blocks private, loopback, and non-https URLs", () => {
  assert.throws(() => assertSafePublicUrl("http://example.com"));
  assert.throws(() => assertSafePublicUrl("https://127.0.0.1/test"));
  assert.throws(() => assertSafePublicUrl("https://169.254.169.254/latest"));
  assert.throws(() => assertSafePublicUrl("https://10.0.0.1/internal"));
  assert.throws(() => assertSafePublicUrl("https://localhost:8080/a"));
  assert.equal(assertSafePublicUrl("https://example.com/ok").hostname, "example.com");
});

test("EVM TxKit builds exact ERC-20 calldata, EIP-3009 typedData, and decodes reverts", async () => {
  const tr = await runEvmTxKit({
    action: "erc20_transfer",
    chain: "base",
    to: "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726",
    value_atomic: "1000000",
  });
  assert.equal(tr.ok, true);
  assert.equal(tr.chain_id, 8453);
  assert.equal(
    tr.tx.data,
    "0xa9059cbb000000000000000000000000222bfcd923ce1c9f5cbfb78d241de361236d072600000000000000000000000000000000000000000000000000000000000f4240",
  );

  const auth = await runEvmTxKit({
    action: "eip3009_auth",
    chain: "base",
    from: "0x222bFCd923CE1c9F5cbFb78D241DE361236d0726",
    to: "0xe83C8CA2Ef123341fCB77320dd8d93d3eB2B644a",
    value_atomic: "50000",
  });
  assert.equal(auth.typedData.primaryType, "TransferWithAuthorization");
  assert.equal(auth.typedData.domain.chainId, 8453);
  assert.equal(auth.typedData.message.value, "50000");

  const errHex =
    "0x08c379a0" +
    "0000000000000000000000000000000000000000000000000000000000000020" +
    "000000000000000000000000000000000000000000000000000000000000000b" +
    "496e73756666696369656e000000000000000000000000000000000000000000";
  assert.equal(decodeRevertData(errHex).message, "Insufficien");
  assert.equal(decodeRevertData("0x4e487b710000000000000000000000000000000000000000000000000000000000000011").code, 0x11);
});

test("MCP endpoint supports initialize, tools/list, and free txkit_catalog", async () => {
  const callMcp = (method, params = {}) =>
    worker.fetch(
      new Request("https://extra-txkit.gangkor1991.workers.dev/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
      ENV,
    );

  const init = await (await callMcp("initialize")).json();
  assert.equal(init.result.serverInfo.name, "extra-txkit");

  const list = await (await callMcp("tools/list")).json();
  assert.equal(list.result.tools.length, 6);

  const cat = await (await callMcp("tools/call", { name: "txkit_catalog" })).json();
  assert.match(cat.result.content[0].text, /solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/);
});

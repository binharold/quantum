/* SUPERPOSED admin panel — zero dependencies.
 * This page carries no built-in privileges: the contract enforces "owner only" on every call.
 * Client-side validations simply catch invalid inputs before submitting a transaction.
 */
(() => {
  "use strict";

  const C = window.QCONFIG || {};
  const CHAIN_IDS = { mainnet: "0x534e5f4d41494e", sepolia: "0x534e5f5345504f4c4941" };
  const SEL = {
    owner: "0x2016836a56b71f0d02689e69e326f4f4c1b9057164ef592671cf0d37c8040c0",
    mint_info: "0x37a085bcf6276a09bd7d2caecc37717dd4f2d0fc8121b84cd05bda33be200c7",
    treasury: "0x3d818ad4dd6f1ff9338c2bb62480241424dd9a65f9f3284101a01cd099ad8ac",
    is_metadata_frozen: "0x2076ff987b3e56069709d89a9d020d4325b25078c68894e45e19e374dc3bb4e",
    royalty_info: "0x345dd6e5cb47eaa078f32efd06c3f2987cf8f2a8bbe65ca28ecb93f30c247ae",
  };
  const MAX_OWNER_BATCH = 100; // matches MAX_OWNER_BATCH in the contract
  const MAX_ROYALTY_BPS = 1000n; // UI cap: 10% (contract allows up to 100%)
  const MASK128 = (1n << 128n) - 1n;
  const U32_MAX = 4294967295;

  const network = C.network === "sepolia" ? "sepolia" : "mainnet";
  const decimals = Number.isInteger(C.tokenDecimals) ? C.tokenDecimals : 18;
  const symbol = C.tokenSymbol || "STRK";
  const contract = isAddress(C.contractAddress) ? C.contractAddress.toLowerCase() : "";
  const explorer = C.explorer?.[network] || "https://voyager.online";

  const $ = (id) => document.getElementById(id);
  const state = { wallet: null, account: "", owner: "", info: null, frozen: false, busy: false };

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function isAddress(a) {
    return typeof a === "string" && /^0x[0-9a-fA-F]{1,64}$/.test(a.trim()) && BigInt(a.trim()) !== 0n &&
      BigInt(a.trim()) < 2n ** 251n;
  }
  const toHex = (n) => "0x" + BigInt(n).toString(16);
  const sameAddr = (a, b) => { try { return BigInt(a) === BigInt(b); } catch (_) { return false; } };
  const u256 = (low, high) => BigInt(low) + (BigInt(high) << 128n);
  const u256Calldata = (v) => [toHex(v & MASK128), toHex(v >> 128n)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const short = (a) => (!a ? "" : a.length <= 18 ? a : a.slice(0, 8) + "…" + a.slice(-6));

  class InputError extends Error {}
  const fail = (msg) => { throw new InputError(msg); };

  function parseUnits(str, dec) {
    const s = String(str).trim();
    if (!/^\d+(\.\d+)?$/.test(s)) fail("Invalid number: " + s);
    const [i, f = ""] = s.split(".");
    if (f.length > dec) fail(`At most ${dec} decimal places allowed.`);
    return BigInt(i) * 10n ** BigInt(dec) + BigInt((f + "0".repeat(dec)).slice(0, dec));
  }
  function formatUnits(v, dec) {
    const base = 10n ** BigInt(dec);
    const frac = (v % base).toString().padStart(dec, "0").replace(/0+$/, "");
    return (v / base).toString() + (frac ? "." + frac : "");
  }
  function parseInt32(str, min, max, label) {
    const s = String(str).trim();
    if (!/^\d+$/.test(s)) fail(`${label}: enter an integer.`);
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) fail(`${label}: must be between ${min} and ${max}.`);
    return n;
  }
  function parseAddress(str, label) {
    const s = String(str).trim();
    if (!isAddress(s)) fail(`${label}: invalid Starknet address (must start with 0x).`);
    return toHex(BigInt(s));
  }

  /** Cairo ByteArray serialization: [full_word_count, ...31-byte words, pending_word, pending_word_len]
   *  ASCII only (exact match with starknet.js byteArrayFromString). */
  function encodeByteArray(str) {
    if (!/^[\x20-\x7e]*$/.test(str)) fail("URI must contain ASCII characters only (no spaces, accents, or emojis).");
    const hexOf = (chunk) => {
      let h = "";
      for (let k = 0; k < chunk.length; k++) h += chunk.charCodeAt(k).toString(16).padStart(2, "0");
      return h ? "0x" + BigInt("0x" + h).toString(16) : "0x0";
    };
    const full = Math.floor(str.length / 31);
    const out = [toHex(full)];
    for (let k = 0; k < full; k++) out.push(hexOf(str.slice(k * 31, k * 31 + 31)));
    const rest = str.slice(full * 31);
    out.push(hexOf(rest), toHex(rest.length));
    return out;
  }

  function parseUri(str, { mustEndWithSlash }) {
    const s = String(str).trim();
    if (!s) fail("URI cannot be empty.");
    if (!/^(ipfs:\/\/|https:\/\/|ar:\/\/)/.test(s)) fail("URI must start with ipfs:// (recommended), ar://, or https://.");
    if (s.length > 300) fail("URI is too long.");
    if (mustEndWithSlash && !s.endsWith("/")) fail("Metadata folder URI must end with / (e.g. ipfs://CID/).");
    if (!mustEndWithSlash && s.endsWith("/")) fail("Hidden URI must point to a single JSON file and must not end with /.");
    return s;
  }

  // ------------------------------------------------------------------
  // RPC
  // ------------------------------------------------------------------
  async function rpc(method, params) {
    const urls = (C.rpcUrls && C.rpcUrls[network]) || [];
    let lastErr = new Error("no rpc");
    for (const url of urls) {
      if (!/^https:\/\//.test(url)) continue;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const json = await res.json();
        if (json.error) {
          const e = new Error(json.error.message || "rpc error");
          e.rpcCode = json.error.code;
          throw e;
        }
        return json.result;
      } catch (e) {
        lastErr = e;
        if (e.rpcCode !== undefined) throw e;
      }
    }
    throw lastErr;
  }
  const call = (selector, calldata = []) =>
    rpc("starknet_call", {
      request: { contract_address: contract, entry_point_selector: selector, calldata },
      block_id: "latest",
    });

  async function load() {
    if (!contract) {
      $("vContract").textContent = "contractAddress in config.js is empty or invalid";
      return;
    }
    try {
      const [o, i, tr, fz, ro] = await Promise.all([
        call(SEL.owner),
        call(SEL.mint_info),
        call(SEL.treasury),
        call(SEL.is_metadata_frozen),
        call(SEL.royalty_info, ["0x1", "0x0", toHex(10000n), "0x0"]),
      ]);
      state.owner = toHex(o[0]);
      state.info = {
        minted: u256(i[0], i[1]), supply: u256(i[2], i[3]), price: u256(i[4], i[5]),
        token: toHex(i[6]), saleActive: BigInt(i[7]) === 1n, maxPerWallet: Number(BigInt(i[8])),
        revealed: BigInt(i[9]) === 1n,
      };
      state.frozen = BigInt(fz[0]) === 1n;
      const inf = state.info;
      $("vOwner").textContent = state.owner;
      $("vSupply").textContent = `${inf.minted} / ${inf.supply}`;
      $("vPrice").textContent = `${formatUnits(inf.price, decimals)} ${symbol}` +
        (isAddress(C.paymentToken) && !sameAddr(inf.token, C.paymentToken) ? "  ⚠ payment token differs from config.js!" : "");
      $("vLimit").textContent = inf.maxPerWallet > 0 ? String(inf.maxPerWallet) : "unlimited";
      $("vSale").textContent = inf.saleActive ? "OPEN" : "closed";
      $("vTreasury").textContent = toHex(tr[0]);
      $("vRevealed").textContent = inf.revealed ? "revealed" : "not yet";
      $("vFrozen").textContent = state.frozen ? "FROZEN (permanent)" : "unlocked";
      // royalty_info(1, 10000) -> amount directly equals basis points (bps)
      const bps = u256(ro[1], ro[2]);
      $("vRoyalty").textContent = `${Number(bps) / 100}% → ${short(toHex(ro[0]))}`;
    } catch (e) {
      console.warn(e);
      setStatus("Could not read contract. Are network (config.js -> network) and contractAddress correct?", "err");
    }
    renderAccount();
  }

  // ------------------------------------------------------------------
  // Wallet
  // ------------------------------------------------------------------
  function scanWallets() {
    const found = new Map();
    for (const key of Object.getOwnPropertyNames(window)) {
      if (!key.startsWith("starknet")) continue;
      let w;
      try { w = window[key]; } catch (_) { continue; }
      if (w && typeof w === "object" && typeof w.request === "function" &&
          typeof w.id === "string" && typeof w.name === "string" && !found.has(w.id)) found.set(w.id, w);
    }
    return [...found.values()];
  }

  function showWallets() {
    const list = $("walletList");
    list.replaceChildren();
    const wallets = scanWallets();
    if (!wallets.length) { setStatus("No Starknet wallet found in this browser (install Ready X / Braavos).", "err"); return; }
    if (wallets.length === 1) { connect(wallets[0]); return; }
    for (const w of wallets) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-ghost";
      b.textContent = w.name;
      b.addEventListener("click", () => { list.replaceChildren(); connect(w); });
      list.appendChild(b);
    }
  }

  async function connect(w) {
    try {
      const accounts = await w.request({ type: "wallet_requestAccounts" });
      if (!Array.isArray(accounts) || !accounts.length) return;
      state.wallet = w;
      state.account = toHex(accounts[0]);
      if (typeof w.on === "function") {
        w.on("accountsChanged", (a) => {
          state.account = Array.isArray(a) && a.length ? toHex(a[0]) : "";
          if (!state.account) state.wallet = null;
          renderAccount();
        });
      }
      setStatus("");
      renderAccount();
    } catch (_) {
      setStatus("Connection rejected.", "err");
    }
  }

  function renderAccount() {
    $("vAccount").textContent = state.account || "—";
    $("connectBtn").textContent = state.account ? "● " + short(state.account) : "Connect wallet";
    $("ownerWarn").hidden = !(state.account && state.owner && !sameAddr(state.account, state.owner));
    document.querySelectorAll("[data-act]").forEach((b) => { b.disabled = state.busy; });
  }

  async function ensureChain() {
    try {
      const id = await state.wallet.request({ type: "wallet_requestChainId" });
      if (sameAddr(id, CHAIN_IDS[network])) return true;
      await state.wallet.request({ type: "wallet_switchStarknetChain", params: { chainId: CHAIN_IDS[network] } });
      const id2 = await state.wallet.request({ type: "wallet_requestChainId" });
      return sameAddr(id2, CHAIN_IDS[network]);
    } catch (_) {
      return false;
    }
  }

  // ------------------------------------------------------------------
  // Actions
  // ------------------------------------------------------------------
  const inv = (entry_point, calldata = []) => ({ contract_address: contract, entry_point, calldata });

  /** Each button returns {calls, confirm?}. Throws InputError on invalid form input. */
  const ACTIONS = {
    saleOn: () => ({ calls: [inv("set_sale_active", ["0x1"])], confirm: "OPEN public sale? Anyone will be able to mint." }),
    saleOff: () => ({ calls: [inv("set_sale_active", ["0x0"])] }),
    price: () => {
      const v = parseUnits($("inPrice").value, decimals);
      return { calls: [inv("set_mint_price", u256Calldata(v))], confirm: `New price: ${formatUnits(v, decimals)} ${symbol}${v === 0n ? " (FREE mint!)" : ""}. Confirm?` };
    },
    limit: () => {
      const n = parseInt32($("inLimit").value, 0, U32_MAX, "Wallet limit");
      return { calls: [inv("set_max_per_wallet", [toHex(n)])] };
    },
    ownerMint: () => {
      const to = parseAddress($("inMintTo").value, "Recipient address");
      const n = parseInt32($("inMintQty").value, 1, MAX_OWNER_BATCH, "Quantity");
      return { calls: [inv("owner_mint", [to, toHex(n)])], confirm: `Mint ${n} free NFTs -> ${short(to)}. Confirm?` };
    },
    airdrop: () => {
      const lines = $("inAirdrop").value.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
      if (!lines.length) fail("Airdrop list is empty.");
      if (lines.length > MAX_OWNER_BATCH) fail(`Maximum ${MAX_OWNER_BATCH} addresses per batch (currently ${lines.length}). Split the list.`);
      const addrs = lines.map((l, k) => parseAddress(l, `Line ${k + 1}`));
      const uniq = new Set(addrs.map((a) => BigInt(a).toString()));
      if (uniq.size !== addrs.length) fail("Duplicate address found in list. Use 'Free mint' to send multiple tokens to the same recipient.");
      return { calls: [inv("airdrop", [toHex(addrs.length), ...addrs])], confirm: `Send 1 NFT to ${addrs.length} addresses. Confirm?` };
    },
    reveal: () => {
      const uri = parseUri($("inBase").value, { mustEndWithSlash: true });
      return {
        calls: [inv("reveal", encodeByteArray(uri))],
        confirm: `REVEAL: all NFTs will resolve to:\n${uri}\n\nAre you sure the folder contains extensionless JSON files named 1, 2, 3 ...? Test ${uri}1 in a browser first.`,
      };
    },
    hidden: () => {
      const uri = parseUri($("inHidden").value, { mustEndWithSlash: false });
      return { calls: [inv("set_unrevealed_uri", encodeByteArray(uri))] };
    },
    freeze: () => ({
      calls: [inv("freeze_metadata")],
      confirm: "WARNING: Metadata will be PERMANENTLY frozen. This is IRREVERSIBLE; URIs can never be changed again. Continue?",
      confirm2: "Final confirmation: have you verified several NFTs on a marketplace before freezing?",
    }),
    treasury: () => {
      const a = parseAddress($("inTreasury").value, "Treasury address");
      if (sameAddr(a, contract) || (state.info && sameAddr(a, state.info.token))) fail("Treasury cannot be the NFT contract or STRK contract (funds would be locked). Enter your own wallet address.");
      return { calls: [inv("set_treasury", [a])], confirm: `All future payments will route to:\n${a}\n\nIs this YOUR wallet? (Do NOT use an exchange deposit address.)` };
    },
    supply: () => {
      const n = parseInt32($("inSupply").value, 1, Number.MAX_SAFE_INTEGER, "New supply");
      if (state.info && BigInt(n) >= state.info.supply) fail(`Supply can only be reduced (currently ${state.info.supply}).`);
      if (state.info && BigInt(n) < state.info.minted) fail(`Cannot be lower than minted count (${state.info.minted}).`);
      return { calls: [inv("reduce_max_supply", u256Calldata(BigInt(n)))], confirm: `Max supply will become ${n}. This is IRREVERSIBLE (supply can never increase). Continue?` };
    },
    royalty: () => {
      const to = parseAddress($("inRoyaltyTo").value, "Royalty recipient address");
      const s = String($("inRoyalty").value).trim();
      if (!/^\d+(\.\d{1,2})?$/.test(s)) fail("Royalty percentage: e.g. 5 or 2.5");
      const bps = parseUnits(s, 2); // 5% -> 500 bps
      if (bps > MAX_ROYALTY_BPS) fail("Royalty cannot exceed 10%.");
      return { calls: [inv("set_default_royalty", [to, toHex(bps)])], confirm: `Royalty: ${s}% -> ${short(to)}. Confirm?` };
    },
  };

  async function run(name) {
    if (state.busy) return;
    if (!contract) return setStatus("contractAddress is not configured in config.js.", "err");
    if (!state.wallet) return showWallets();
    let spec;
    try {
      spec = ACTIONS[name]();
    } catch (e) {
      if (e instanceof InputError) return setStatus(e.message, "err");
      throw e;
    }
    if (state.owner && !sameAddr(state.account, state.owner)) {
      return setStatus("Connected wallet is not the contract owner. Connect with the owner wallet.", "err");
    }
    if (state.frozen && (name === "reveal" || name === "hidden" || name === "freeze")) {
      return setStatus("Metadata is permanently frozen; this action is no longer available.", "err");
    }
    if (spec.confirm && !window.confirm(spec.confirm)) return;
    if (spec.confirm2 && !window.confirm(spec.confirm2)) return;
    if (!(await ensureChain())) return setStatus(`Select ${network === "sepolia" ? "Starknet Sepolia" : "Starknet Mainnet"} in your wallet.`, "err");

    state.busy = true;
    renderAccount();
    setStatus("Confirm in wallet…");
    try {
      const res = await state.wallet.request({ type: "wallet_addInvokeTransaction", params: { calls: spec.calls } });
      const hash = res && res.transaction_hash;
      if (!hash) throw new Error("no hash");
      setStatusLink("Submitted, waiting for receipt: ", hash);
      const r = await waitForReceipt(hash);
      if (!r) setStatusLink("Confirmation delayed, check explorer: ", hash, "err");
      else if (r.execution_status === "SUCCEEDED") setStatusLink("Done ✓ ", hash, "ok");
      else setStatusLink("Failed: " + String(r.revert_reason || "").slice(0, 200) + " · ", hash, "err");
    } catch (_) {
      setStatus("Transaction cancelled or rejected by wallet.", "err");
    } finally {
      state.busy = false;
      await load();
    }
  }

  async function waitForReceipt(hash) {
    const started = Date.now();
    while (Date.now() - started < 180000) {
      try {
        const r = await rpc("starknet_getTransactionReceipt", { transaction_hash: hash });
        if (r && r.execution_status) return r;
      } catch (_) {}
      await sleep(2500);
    }
    return null;
  }

  function setStatus(text, kind) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.textContent = text;
  }
  function setStatusLink(text, hash, kind) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.replaceChildren(document.createTextNode(text));
    const a = document.createElement("a");
    a.href = `${explorer}/tx/${hash}`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = short(hash);
    el.appendChild(a);
  }

  function init() {
    $("vNetwork").textContent = network === "sepolia" ? "Starknet Sepolia (test)" : "Starknet Mainnet";
    $("vContract").textContent = contract || "—";
    $("connectBtn").addEventListener("click", () => (state.account ? null : showWallets()));
    document.querySelectorAll("[data-act]").forEach((b) => {
      b.addEventListener("click", () => run(b.getAttribute("data-act")));
    });
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* SUPERPOSED mint & Quantum x Starknet interface — zero dependencies, vanilla JavaScript.
 * Wallets: Ready X (formerly Argent X), Braavos, and any wallet implementing
 * the Starknet Wallet API (window.starknet_* providers).
 */
(() => {
  "use strict";

  const C = window.QCONFIG || {};

  // ------------------------------------------------------------------
  // Constants
  // ------------------------------------------------------------------
  const CHAIN_IDS = { mainnet: "0x534e5f4d41494e", sepolia: "0x534e5f5345504f4c4941" };
  const NETWORK_NAMES = { mainnet: "Starknet Mainnet", sepolia: "Starknet Sepolia" };
  // starknet_keccak(entry point name) — generated via starknet.js hash.getSelectorFromName
  const SEL = {
    mint_info: "0x37a085bcf6276a09bd7d2caecc37717dd4f2d0fc8121b84cd05bda33be200c7",
    minted_by: "0x1b3d1f3c72cd185a92290f16ee65b247b5add9a3e30562cbce9ab991d1f9907",
    balance_of: "0x35a73cd311a05d46deda634c5ee045db92f811b4e74bca4437fcb5302b7af33",
    MintedEvent: "0x10bf1371d2e8135b470f00faa9f2c8b17d141530da60511c52125e2228908e5",
  };
  const MAX_PER_TX = 20; // matches MAX_PER_TX in the contract
  const MASK128 = (1n << 128n) - 1n;
  const REFRESH_MS = 15000;

  const network = C.network === "sepolia" ? "sepolia" : "mainnet";
  const decimals = Number.isInteger(C.tokenDecimals) ? C.tokenDecimals : 18;
  const symbol = C.tokenSymbol || "STRK";
  const contract = isAddress(C.contractAddress) ? C.contractAddress.toLowerCase() : "";

  const STR = {
    btn_soon: "Coming soon",
    btn_connect: "Connect wallet",
    btn_install: "Get a wallet",
    btn_switch: "Switch to {net}",
    btn_not_live: "Mint not live yet",
    btn_sold_out: "Fully observed",
    btn_limit: "Wallet limit reached",
    btn_no_balance: "Not enough {sym}",
    btn_mint: "Mint {n}",
    btn_confirm: "Confirm in wallet…",
    btn_pending: "Collapsing wave function…",
    st_rejected: "Transaction cancelled.",
    st_sent: "Transaction sent: ",
    st_success: "Observed! Your entities: ",
    st_reverted: "Transaction failed: ",
    st_timeout: "Confirmation is slow, check the explorer: ",
    st_rpc: "Network unreachable, please try again shortly.",
    st_wrong_net: "Please select {net} in your wallet.",
    countdown: "Mint opens in ",
    block_prefix: "Block #",
    pat_zero: "Ground Zero Eigenstate",
    pat_one: "Full Excited Eigenstate",
    pat_alt: "Alternating Eigenstate",
    pat_pal: "Symmetric Palindrome State",
    pat_std: "Standard Basis State",
    pat_sup: "Superposition (512 states)",
    reg_super: "Superpose (H⊗⁹)",
    reg_sup_btn_stop: "Hold Wave",
  };

  // ------------------------------------------------------------------
  // Reference Specimens & Rarity Data (synced with metadata/out/rarity.md)
  // ------------------------------------------------------------------
  const SPECIMENS = {
    unobserved: {
      img: "assets/specimens/unobserved.png",
      ket: "|0⟩ + |1⟩",
      rarity: "PRE-REVEAL · 100%",
      title: "Unobserved Quantum Sphere",
      desc: "Before the Starknet block-hash reveal, every minted token shares this single uncollapsed IPFS artifact—preventing rarity sniping.",
      traits: {
        "Quantum State": "Superposition (Uncollapsed)",
        Form: "Smoked Cryo Sphere",
        Aura: "Cryo Ice + Dilution Gold",
        Eyes: "Unobserved",
        Headpiece: "Cryostat Rings",
        Artifact: "Pre-Reveal JSON",
        Background: "Obsidian Vacuum",
      },
    },
    ground: {
      img: "assets/specimens/specimen-ground.png",
      ket: "|000000101⟩ · #6",
      rarity: "|0⟩ GROUND · 30.1% (154)",
      title: "Crystal Lattice Observer",
      desc: "Ground-state eigenstate sculpted in dark faceted crystal lattice inside a dilution cryostat chandelier—calm, coherent photon glow.",
      traits: {
        "Quantum State": "|0⟩ Ground (154 / 512)",
        Form: "Crystal Lattice",
        Aura: "Cryo Ice",
        Eyes: "Photon",
        Headpiece: "Halo Ring",
        Artifact: "None",
        Background: "Cryo Chamber",
      },
    },
    superposition: {
      img: "assets/specimens/specimen-superposition.png",
      ket: "|010011101⟩ · #158",
      rarity: "|+⟩ SUPERPOSITION · 18.0% (92)",
      title: "Phase-Shifted Chrome Entity",
      desc: "Liquid titanium silhouette split into two translucent phase-shifted eigenstates while a golden wireframe tesseract orbits nearby.",
      traits: {
        "Quantum State": "|+⟩ Superposition (92 / 512)",
        Form: "Liquid Chrome",
        Aura: "Cryo Ice & Gold",
        Eyes: "Photon Visor",
        Headpiece: "Photon Visor",
        Artifact: "Tesseract",
        Background: "Wave Interference",
      },
    },
    bell: {
      img: "assets/specimens/specimen-bell.png",
      ket: "|101010101⟩ · #342",
      rarity: "Φ⁺ BELL STATE · 5.1% (26 / 13 PAIRS)",
      title: "Entangled Twin Architecture",
      desc: "Two perfectly mirrored obsidian-glass silhouettes bound by Starknet coral-gold and cryo-blue entanglement threads. 13 pairs unlock Season 2 priority.",
      traits: {
        "Quantum State": "Bell State (26 / 512)",
        Form: "Obsidian Glass",
        Aura: "Coral & Ice",
        Eyes: "Entangled Reflection",
        Headpiece: "Orbital Rings",
        Artifact: "Entangled Pair",
        Background: "Event Horizon",
      },
    },
    qday: {
      img: "assets/specimens/specimen-qday.png",
      ket: "|111111111⟩ · #512",
      rarity: "Q-DAY SOVEREIGN · 1.0% (5 ONLY)",
      title: "Post-Quantum Sovereign",
      desc: "Only 5 entities in the entire 512 register. Fractured obsidian fused with molten dilution gold, Bloch sphere crown, and superconducting qubit chip.",
      traits: {
        "Quantum State": "Q-Day (5 / 512)",
        Form: "Obsidian Glass (Gold Seams)",
        Aura: "Molten Gold",
        Eyes: "Void",
        Headpiece: "Bloch Crown",
        Artifact: "Qubit Chip",
        Background: "Event Horizon",
      },
    },
  };

  const TRAIT_DATA = {
    Form: [
      ["Crystal Lattice", 113, 22.1],
      ["Plasma Shell", 102, 19.9],
      ["Wireframe", 92, 18.0],
      ["Liquid Chrome", 82, 16.0],
      ["Particle Cloud", 72, 14.1],
      ["Obsidian Glass", 51, 10.0],
    ],
    Aura: [
      ["Cyan / Cryo Ice", 113, 22.1],
      ["Magenta", 102, 19.9],
      ["Violet", 92, 18.0],
      ["Emerald", 77, 15.0],
      ["Infrared", 61, 11.9],
      ["Ultraviolet", 41, 8.0],
      ["Molten Gold", 26, 5.1],
    ],
    Eyes: [
      ["Photon", 153, 29.9],
      ["Void", 128, 25.0],
      ["Qubit Glow", 113, 22.1],
      ["Spiral", 77, 15.0],
      ["Closed", 41, 8.0],
    ],
    Headpiece: [
      ["None", 154, 30.1],
      ["Halo Ring", 102, 19.9],
      ["Photon Visor", 92, 18.0],
      ["Orbital Rings", 77, 15.0],
      ["Bloch Crown", 61, 11.9],
      ["Interference Helm", 26, 5.1],
    ],
    Artifact: [
      ["None", 179, 35.0],
      ["Qubit Chip", 102, 19.9],
      ["Entangled Dice", 77, 15.0],
      ["Tesseract", 62, 12.1],
      ["Hourglass", 51, 10.0],
      ["Sealed Box", 41, 8.0],
    ],
    Background: [
      ["Quantum Foam", 113, 22.1],
      ["Probability Grid", 102, 19.9],
      ["Cryo Chamber", 92, 18.0],
      ["Wave Interference", 92, 18.0],
      ["Cleanroom", 72, 14.1],
      ["Event Horizon", 41, 8.0],
    ],
  };

  const $ = (id) => document.getElementById(id);

  function t(key, vars) {
    let s = STR[key] || key;
    if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, String(vars[k]));
    return s;
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function isAddress(a) {
    return typeof a === "string" && /^0x[0-9a-fA-F]{1,64}$/.test(a) && BigInt(a) !== 0n;
  }
  const toHex = (n) => "0x" + BigInt(n).toString(16);
  const sameAddr = (a, b) => { try { return BigInt(a) === BigInt(b); } catch (_) { return false; } };
  const u256 = (low, high) => BigInt(low) + (BigInt(high) << 128n);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");

  function parseUnits(str, dec) {
    const [i, f = ""] = String(str).trim().split(".");
    return BigInt(i || "0") * 10n ** BigInt(dec) + BigInt((f + "0".repeat(dec)).slice(0, dec) || "0");
  }
  function formatUnits(v, dec) {
    const base = 10n ** BigInt(dec);
    const whole = v / base;
    const frac = (v % base).toString().padStart(dec, "0").slice(0, 4).replace(/0+$/, "");
    return whole.toString() + (frac ? "." + frac : "");
  }
  const fmtToken = (v) => `${formatUnits(v, decimals)} ${symbol}`;
  const explorerTx = (h) => `${C.explorer?.[network] || "https://voyager.online"}/tx/${h}`;
  const explorerContract = (a) => `${C.explorer?.[network] || "https://voyager.online"}/contract/${a}`;
  const safeUrl = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");

  // ------------------------------------------------------------------
  // RPC (read-only)
  // ------------------------------------------------------------------
  async function rpc(method, params) {
    const urls = (C.rpcUrls && C.rpcUrls[network]) || [];
    let lastErr = new Error("no rpc");
    for (const url of urls) {
      if (!safeUrl(url)) continue;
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

  const call = (to, selector, calldata = []) =>
    rpc("starknet_call", {
      request: { contract_address: to, entry_point_selector: selector, calldata },
      block_id: "latest",
    });

  // ------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------
  const state = {
    wallets: [],
    wallet: null,
    account: "",
    chainOk: true,
    info: null,
    mintedByMe: 0,
    balance: null,
    qty: 1,
    busy: "",
    rpcDown: false,
    tokenMismatch: false,
    blockNumber: null,
  };

  async function loadBlockHeight() {
    if (!contract) return;
    try {
      const bn = await rpc("starknet_blockNumber", []);
      if (typeof bn === "number" && Number.isFinite(bn)) {
        state.blockNumber = bn;
      } else if (typeof bn === "string" && /^0x[0-9a-f]+$/i.test(bn)) {
        state.blockNumber = parseInt(bn, 16);
      }
      if (state.blockNumber !== null) {
        const el = $("liveBlock");
        el.textContent = `${t("block_prefix")}${state.blockNumber.toLocaleString("en-US")}`;
        el.hidden = false;
      }
    } catch (_) {
      // Block number is optional telemetry; fail silently
    }
  }

  async function loadInfo() {
    if (!contract) return;
    try {
      const r = await call(contract, SEL.mint_info);
      state.info = {
        minted: u256(r[0], r[1]),
        supply: u256(r[2], r[3]),
        price: u256(r[4], r[5]),
        token: toHex(r[6]),
        saleActive: BigInt(r[7]) === 1n,
        maxPerWallet: Number(BigInt(r[8])),
        revealed: BigInt(r[9]) === 1n,
      };
      state.rpcDown = false;
      state.tokenMismatch = isAddress(C.paymentToken) && !sameAddr(state.info.token, C.paymentToken);
      if (state.tokenMismatch) console.error("Payment token mismatch", state.info.token);
      if (state.account) {
        const [m, b] = await Promise.all([
          call(contract, SEL.minted_by, [state.account]),
          call(state.info.token, SEL.balance_of, [state.account]),
        ]);
        state.mintedByMe = Number(BigInt(m[0]));
        state.balance = u256(b[0], b[1]);
      }
    } catch (e) {
      console.warn("read failed", e);
      state.rpcDown = true;
    }
    render();
    loadBlockHeight();
  }

  // ------------------------------------------------------------------
  // Wallet discovery & connection
  // ------------------------------------------------------------------
  function scanWallets() {
    const found = new Map();
    for (const key of Object.getOwnPropertyNames(window)) {
      if (!key.startsWith("starknet")) continue;
      let w;
      try { w = window[key]; } catch (_) { continue; }
      if (w && typeof w === "object" && typeof w.request === "function" &&
          typeof w.id === "string" && typeof w.name === "string" && !found.has(w.id)) {
        found.set(w.id, w);
      }
    }
    return [...found.values()];
  }

  function walletIcon(w) {
    const icon = typeof w.icon === "string" ? w.icon : (w.icon && (w.icon.dark || w.icon.light)) || "";
    return /^data:image\/(svg\+xml|png|jpeg|webp)/.test(icon) ? icon : "";
  }

  function openWalletDialog() {
    state.wallets = scanWallets();
    const list = $("walletList");
    list.replaceChildren();
    for (const w of state.wallets) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-ghost";
      const src = walletIcon(w);
      if (src) {
        const img = document.createElement("img");
        img.src = src;
        img.alt = "";
        b.appendChild(img);
      }
      const span = document.createElement("span");
      span.textContent = w.name;
      b.appendChild(span);
      b.addEventListener("click", async () => {
        $("walletDialog").close();
        await connect(w, false);
      });
      list.appendChild(b);
    }
    $("noWallet").hidden = state.wallets.length > 0;
    const dappPath = location.host + location.pathname.replace(/\/$/, "");
    $("braavosMobile").href = `https://link.braavos.app/dapp/${encodeURIComponent(dappPath)}`;
    $("walletDialog").showModal();
  }

  async function connect(w, silent) {
    try {
      const params = silent ? { silent_mode: true } : undefined;
      const accounts = await w.request({ type: "wallet_requestAccounts", params });
      if (!Array.isArray(accounts) || accounts.length === 0) return false;
      state.wallet = w;
      state.account = toHex(accounts[0]);
      try { localStorage.setItem("qwallet", w.id); } catch (_) {}
      if (typeof w.on === "function") {
        w.on("accountsChanged", onAccountsChanged);
        w.on("networkChanged", onNetworkChanged);
      }
      await checkChain();
      setStatus("");
      await loadInfo();
      return true;
    } catch (_) {
      if (!silent) setStatus(t("st_rejected"), "err");
      return false;
    }
  }

  async function checkChain() {
    if (!state.wallet) return;
    try {
      const id = await state.wallet.request({ type: "wallet_requestChainId" });
      state.chainOk = sameAddr(id, CHAIN_IDS[network]);
    } catch (_) {
      state.chainOk = true;
    }
    render();
  }

  async function switchChain() {
    try {
      await state.wallet.request({ type: "wallet_switchStarknetChain", params: { chainId: CHAIN_IDS[network] } });
    } catch (_) {
      setStatus(t("st_wrong_net", { net: NETWORK_NAMES[network] }), "err");
    }
    await checkChain();
    await loadInfo();
  }

  function onAccountsChanged(accounts) {
    if (Array.isArray(accounts) && accounts.length) {
      state.account = toHex(accounts[0]);
    } else {
      state.account = "";
      state.wallet = null;
      state.balance = null;
    }
    loadInfo();
  }

  function onNetworkChanged() {
    checkChain().then(loadInfo);
  }

  // ------------------------------------------------------------------
  // Mint
  // ------------------------------------------------------------------
  function maxQty() {
    const i = state.info;
    if (!i) return 1;
    let m = MAX_PER_TX;
    const left = i.supply - i.minted;
    if (left < BigInt(m)) m = Number(left);
    if (i.maxPerWallet > 0) m = Math.min(m, i.maxPerWallet - state.mintedByMe);
    return Math.max(m, 0);
  }

  async function mint() {
    const i = state.info;
    if (!i || !state.wallet || state.busy || state.tokenMismatch) return;
    const qty = state.qty;
    const total = i.price * BigInt(qty);
    const calls = [];
    if (total > 0n) {
      // Request exact allowance only (no unlimited approvals)
      calls.push({
        contract_address: i.token,
        entry_point: "approve",
        calldata: [contract, toHex(total & MASK128), toHex(total >> 128n)],
      });
    }
    calls.push({ contract_address: contract, entry_point: "mint", calldata: [toHex(qty)] });

    state.busy = "confirm";
    setStatus("");
    render();
    let txHash;
    try {
      const res = await state.wallet.request({ type: "wallet_addInvokeTransaction", params: { calls } });
      txHash = res && res.transaction_hash;
      if (!txHash) throw new Error("no hash");
    } catch (_) {
      state.busy = "";
      setStatus(t("st_rejected"), "err");
      render();
      return;
    }

    state.busy = "pending";
    setStatusLink(t("st_sent"), short(txHash), explorerTx(txHash));
    render();

    const receipt = await waitForReceipt(txHash);
    state.busy = "";
    if (!receipt) {
      setStatusLink(t("st_timeout"), short(txHash), explorerTx(txHash), "err");
    } else if (receipt.execution_status === "SUCCEEDED") {
      const ids = mintedIds(receipt);
      setStatusLink(t("st_success") + (ids.length ? ids.map((n) => "#" + n).join(", ") + " · " : ""), short(txHash), explorerTx(txHash), "ok");
      $("orb").classList.add("collapsed");
    } else {
      setStatusLink(t("st_reverted") + friendlyRevert(receipt.revert_reason) + " · ", short(txHash), explorerTx(txHash), "err");
    }
    await loadInfo();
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

  function mintedIds(receipt) {
    const out = [];
    for (const ev of receipt.events || []) {
      if (!sameAddr(ev.from_address, contract) || !ev.keys || !sameAddr(ev.keys[0], SEL.MintedEvent)) continue;
      if (state.account && ev.keys[1] && !sameAddr(ev.keys[1], state.account)) continue;
      const first = u256(ev.data[0], ev.data[1]);
      const n = Number(BigInt(ev.data[2]));
      for (let k = 0n; k < BigInt(n) && out.length < 50; k++) out.push((first + k).toString());
    }
    return out;
  }

  function friendlyRevert(reason) {
    const r = String(reason || "");
    const known = ["Sale is not active", "Wallet limit reached", "Exceeds max supply", "insufficient balance", "insufficient allowance", "Too many in one tx"];
    for (const k of known) if (r.includes(k)) return k;
    return r.slice(0, 120) || "reverted";
  }

  // ------------------------------------------------------------------
  // UI (Mint Console)
  // ------------------------------------------------------------------
  function setStatus(text, kind) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.textContent = text;
  }

  function setStatusLink(text, linkText, href, kind) {
    const el = $("status");
    el.className = "status" + (kind ? " " + kind : "");
    el.replaceChildren();
    el.appendChild(document.createTextNode(text));
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = linkText;
    el.appendChild(a);
  }

  function render() {
    const i = state.info;
    const supply = i ? i.supply : BigInt(C.preview?.supply || 512);
    const minted = i ? i.minted : 0n;
    const price = i ? i.price : parseUnits(C.preview?.price || "0", decimals);
    const limit = i ? i.maxPerWallet : Number(C.preview?.maxPerWallet || 0);

    $("statSupply").textContent = supply.toString();
    $("statPrice").textContent = formatUnits(price, decimals);
    $("statPriceLabel").textContent = symbol;
    $("statLimit").textContent = limit > 0 ? String(limit) : "∞";
    $("mintedCount").textContent = minted.toString();
    $("maxSupply").textContent = supply.toString();
    const pct = supply > 0n ? Number((minted * 10000n) / supply) / 100 : 0;
    $("progressFill").style.width = pct + "%";
    $("progressBar").setAttribute("aria-valuenow", String(Math.round(pct)));
    $("orbLabel").textContent = i && i.revealed ? "|ψ⟩ → |x⟩" : "|0⟩ + |1⟩";

    const mq = maxQty();
    if (state.qty > mq && mq > 0) state.qty = mq;
    if (state.qty < 1) state.qty = 1;
    $("qty").textContent = String(state.qty);
    $("qtyMinus").disabled = state.qty <= 1 || !!state.busy;
    $("qtyPlus").disabled = state.qty >= mq || !!state.busy;
    $("priceText").textContent = fmtToken(price);
    $("totalText").textContent = fmtToken(price * BigInt(state.qty));

    $("walletBtn").textContent = state.account ? `● ${short(state.account)}` : t("btn_connect");

    const btn = $("mintBtn");
    btn.classList.toggle("busy", !!state.busy);
    let label;
    let enabled = false;
    if (!contract) {
      label = t("btn_soon");
    } else if (state.busy === "confirm") {
      label = t("btn_confirm");
    } else if (state.busy === "pending") {
      label = t("btn_pending");
    } else if (i && i.minted >= i.supply) {
      label = t("btn_sold_out");
    } else if (!state.account) {
      label = scanWallets().length ? t("btn_connect") : t("btn_install");
      enabled = true;
    } else if (!state.chainOk) {
      label = t("btn_switch", { net: NETWORK_NAMES[network] });
      enabled = true;
    } else if (!i || state.tokenMismatch) {
      label = t("btn_soon");
    } else if (!i.saleActive) {
      label = t("btn_not_live");
    } else if (mq <= 0) {
      label = t("btn_limit");
    } else if (state.balance !== null && state.balance < price * BigInt(state.qty)) {
      label = t("btn_no_balance", { sym: symbol });
    } else {
      label = t("btn_mint", { n: state.qty });
      enabled = true;
    }
    $("mintBtnText").textContent = label;
    btn.disabled = !enabled;

    if (state.rpcDown && contract && !state.busy && !$("status").textContent) {
      setStatus(t("st_rpc"), "err");
    }
    if (state.blockNumber !== null) {
      $("liveBlock").textContent = `${t("block_prefix")}${state.blockNumber.toLocaleString("en-US")}`;
    }
  }

  function onMintClick() {
    if (!contract) return;
    if (!state.account) return openWalletDialog();
    if (!state.chainOk) return switchChain();
    mint();
  }

  // ------------------------------------------------------------------
  // Countdown
  // ------------------------------------------------------------------
  function tickCountdown() {
    const el = $("countdown");
    const ts = Date.parse(C.mintStartsAt || "");
    if (!ts || (state.info && state.info.saleActive)) { el.hidden = true; return; }
    const diff = ts - Date.now();
    if (diff <= 0) { el.hidden = true; return; }
    const s = Math.floor(diff / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const pad = (x) => String(x).padStart(2, "0");
    el.textContent = t("countdown") + (d ? d + "d " : "") + `${pad(h)}:${pad(m)}:${pad(sec)}`;
    el.hidden = false;
  }

  // ------------------------------------------------------------------
  // Specimen Inspector
  // ------------------------------------------------------------------
  function renderSpecimen(key) {
    const sp = SPECIMENS[key] || SPECIMENS.unobserved;
    document.querySelectorAll(".specimen-card").forEach((b) => {
      const match = b.getAttribute("data-spec") === key;
      b.classList.toggle("is-active", match);
      b.setAttribute("aria-selected", match ? "true" : "false");
    });

    const img = $("specImg");
    if (img.getAttribute("src") !== sp.img) img.setAttribute("src", sp.img);
    img.alt = sp.title;
    $("specRarity").textContent = sp.rarity;
    $("specKet").textContent = sp.ket;
    $("specTitle").textContent = sp.title;
    $("specDesc").textContent = sp.desc;

    const dl = $("specTraits");
    dl.replaceChildren();
    for (const [tk, tv] of Object.entries(sp.traits)) {
      const wrap = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = tk;
      const dd = document.createElement("dd");
      dd.textContent = tv;
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      dl.appendChild(wrap);
    }
  }

  function initSpecimens() {
    document.querySelectorAll(".specimen-card").forEach((btn) => {
      btn.addEventListener("click", () => renderSpecimen(btn.getAttribute("data-spec")));
    });
    renderSpecimen("unobserved");
  }

  // ------------------------------------------------------------------
  // Interactive 9-Qubit Quantum Register (2^9 = 512)
  // ------------------------------------------------------------------
  const qubits = [0, 1, 0, 0, 1, 1, 1, 0, 1]; // |010011101⟩ -> #158 / 512
  let superposed = false;
  let wavePhase = 0;
  let waveRaf = 0;

  function classifyBits(bits) {
    const s = bits.join("");
    if (s === "000000000") return t("pat_zero");
    if (s === "111111111") return t("pat_one");
    if (s === "010101010" || s === "101010101") return t("pat_alt");
    if (s === s.split("").reverse().join("")) return t("pat_pal");
    return t("pat_std");
  }

  function renderRegister() {
    const row = $("qubitRow");
    if (!row) return;
    if (row.children.length !== 9) {
      row.replaceChildren();
      for (let i = 0; i < 9; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "qubit-btn";
        btn.setAttribute("data-q", String(i));

        const idx = document.createElement("span");
        idx.className = "q-idx";
        idx.textContent = `q${8 - i}`;

        const val = document.createElement("span");
        val.className = "q-val";

        btn.appendChild(idx);
        btn.appendChild(val);
        btn.addEventListener("click", () => {
          superposed = false;
          qubits[i] = qubits[i] ? 0 : 1;
          renderRegister();
        });
        row.appendChild(btn);
      }
    }

    const buttons = row.children;
    for (let i = 0; i < 9; i++) {
      const b = buttons[i];
      b.classList.toggle("is-super", superposed);
      b.classList.toggle("is-one", !superposed && qubits[i] === 1);
      b.querySelector(".q-val").textContent = superposed ? "|+⟩" : `|${qubits[i]}⟩`;
      b.setAttribute("aria-pressed", String(qubits[i] === 1));
    }

    const btnSup = $("btnSuperpose");
    if (btnSup) {
      btnSup.textContent = superposed ? t("reg_sup_btn_stop") : t("reg_super");
    }

    if (superposed) {
      $("regKet").textContent = "(|0⟩+|1⟩)⊗⁹ / √512";
      $("regToken").textContent = "#1 – #512";
      $("regHamming").textContent = "~4.5 / 9";
      $("regPattern").textContent = t("pat_sup");
    } else {
      const bin = qubits.join("");
      const idx = parseInt(bin, 2) + 1;
      const ham = qubits.reduce((a, b) => a + b, 0);
      $("regKet").textContent = `|${bin}⟩`;
      $("regToken").textContent = `#${idx} / 512`;
      $("regHamming").textContent = `${ham} / 9`;
      $("regPattern").textContent = classifyBits(qubits);
    }

    drawWaveCanvas();
  }

  function drawWaveCanvas() {
    const canvas = $("waveCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 960;
    const h = canvas.clientHeight || 110;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(241, 244, 249, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const nx = (x / w) * Math.PI * 2;
      let y = 0;
      for (let q = 0; q < 9; q++) {
        const amp = superposed ? 0.65 : (qubits[q] ? 1.0 : 0.22);
        const freq = q + 1.5;
        const shift = superposed ? wavePhase * (0.4 + q * 0.14) : qubits[q] * 1.1;
        y += Math.sin(nx * freq + shift) * amp;
      }
      const py = h / 2 + (y / 9) * (h * 0.44);
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.strokeStyle = superposed ? "rgba(217, 167, 86, 0.85)" : "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const nx = (x / w) * Math.PI * 2;
      let y = 0;
      for (let q = 0; q < 9; q++) {
        const amp = superposed ? 0.55 : (qubits[q] ? 0.72 : 0.15);
        y += Math.cos(nx * (q + 2) - (superposed ? wavePhase * 0.7 : 0.4 * q)) * amp;
      }
      const py = h / 2 + (y / 9) * (h * 0.34);
      if (x === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    }
    ctx.strokeStyle = superposed ? "rgba(56, 189, 248, 0.45)" : "rgba(217, 167, 86, 0.42)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  function animateWave() {
    if (!superposed) {
      waveRaf = 0;
      return;
    }
    wavePhase += 0.045;
    drawWaveCanvas();
    waveRaf = requestAnimationFrame(animateWave);
  }

  function randomBits() {
    const arr = new Uint8Array(9);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(arr);
      return Array.from(arr, (v) => v & 1);
    }
    return Array.from({ length: 9 }, () => (Math.random() < 0.5 ? 0 : 1));
  }

  function initRegister() {
    const supBtn = $("btnSuperpose");
    const colBtn = $("btnCollapse");
    if (supBtn) {
      supBtn.addEventListener("click", () => {
        superposed = !superposed;
        renderRegister();
        if (superposed && !waveRaf && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          waveRaf = requestAnimationFrame(animateWave);
        }
      });
    }
    if (colBtn) {
      colBtn.addEventListener("click", () => {
        superposed = false;
        const next = randomBits();
        for (let i = 0; i < 9; i++) qubits[i] = next[i];
        renderRegister();
      });
    }
    renderRegister();
  }

  // ------------------------------------------------------------------
  // Physical Trait Explorer
  // ------------------------------------------------------------------
  function renderTraits(category) {
    const rows = TRAIT_DATA[category] || TRAIT_DATA.Form;

    document.querySelectorAll(".trait-tab").forEach((b) => {
      const on = b.getAttribute("data-trait") === category;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });

    const list = $("traitList");
    if (!list) return;
    list.replaceChildren();
    const maxPct = rows[0][2] || 35;

    for (const [name, count, pct] of rows) {
      const item = document.createElement("div");
      item.className = "trait-item";

      const label = document.createElement("span");
      label.className = "trait-item-name";
      label.textContent = name;

      const track = document.createElement("div");
      track.className = "bar-track";
      const fill = document.createElement("div");
      fill.className = "bar-fill cryo";
      fill.style.width = Math.max(6, Math.round((pct / maxPct) * 100)) + "%";
      track.appendChild(fill);

      const stat = document.createElement("span");
      stat.className = "trait-item-stat";
      stat.textContent = `${count} · ${pct.toFixed(1)}%`;

      item.appendChild(label);
      item.appendChild(track);
      item.appendChild(stat);
      list.appendChild(item);
    }
  }

  function initTraits() {
    document.querySelectorAll(".trait-tab").forEach((btn) => {
      btn.addEventListener("click", () => renderTraits(btn.getAttribute("data-trait")));
    });
    renderTraits("Form");
  }

  // ------------------------------------------------------------------
  // Background: subtle quantum wave interference field (Cryo Ice & Gold)
  // ------------------------------------------------------------------
  function startField() {
    const canvas = $("field");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, running = true;
    const pointer = { x: -9999, y: -9999 };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth || window.innerWidth;
      h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) frame(0);
    }

    const lines = [
      { yFrac: 0.24, amp: 22, freq: 0.0042, speed: 0.00055, color: "56, 189, 248", alpha: 0.075 },
      { yFrac: 0.34, amp: 18, freq: 0.0056, speed: -0.00042, color: "217, 167, 86", alpha: 0.055 },
      { yFrac: 0.62, amp: 26, freq: 0.0036, speed: 0.00038, color: "56, 189, 248", alpha: 0.06 },
      { yFrac: 0.76, amp: 16, freq: 0.0051, speed: -0.00048, color: "236, 121, 107", alpha: 0.045 },
    ];

    function frame(time) {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);

      for (const ln of lines) {
        const baseY = h * ln.yFrac;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 14) {
          const dx = x - pointer.x;
          const dy = baseY - pointer.y;
          const dist2 = dx * dx + dy * dy;
          const perturb = dist2 < 48000 ? (1 - dist2 / 48000) * 14 * Math.sin(x * 0.04) : 0;
          const y = baseY + Math.sin(x * ln.freq + time * ln.speed) * ln.amp + perturb;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${ln.color}, ${ln.alpha})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      if (!reduce) requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      const wasRunning = running;
      running = !document.hidden;
      if (running && !wasRunning && !reduce) requestAnimationFrame(frame);
    });
    if (!reduce) requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------
  // Initialize
  // ------------------------------------------------------------------
  function initLinks() {
    $("networkBadge").textContent = network === "sepolia" ? "SEPOLIA" : "MAINNET";
    $("mintNetwork").textContent = NETWORK_NAMES[network];

    const cl = $("contractLink");
    if (contract) {
      cl.textContent = contract;
      cl.href = explorerContract(contract);
    } else {
      cl.textContent = "—";
      cl.removeAttribute("href");
    }
    const pairs = [["marketLink", C.marketplaceUrl], ["twitterLink", C.links?.twitter], ["discordLink", C.links?.discord]];
    for (const [id, url] of pairs) {
      const u = safeUrl(url);
      if (u) { $(id).href = u; $(id).hidden = false; }
    }
  }

  function init() {
    $("walletBtn").addEventListener("click", () => (state.account ? null : openWalletDialog()));
    $("mintBtn").addEventListener("click", onMintClick);
    $("qtyMinus").addEventListener("click", () => { state.qty = Math.max(1, state.qty - 1); render(); });
    $("qtyPlus").addEventListener("click", () => { state.qty = Math.min(maxQty(), state.qty + 1); render(); });

    initLinks();
    initSpecimens();
    initRegister();
    initTraits();
    render();
    startField();
    tickCountdown();
    setInterval(tickCountdown, 1000);

    if (!contract) {
      if (C.contractAddress) console.error("config.js: invalid contractAddress");
      return;
    }
    loadInfo();
    setInterval(() => { if (!document.hidden && !state.busy) loadInfo(); }, REFRESH_MS);

    // Wallets may inject slightly after initial load: attempt silent reconnect briefly after startup.
    setTimeout(async () => {
      let saved = "";
      try { saved = localStorage.getItem("qwallet") || ""; } catch (_) {}
      const w = scanWallets().find((x) => x.id === saved);
      if (w) await connect(w, true);
      render();
    }, 600);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

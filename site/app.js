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
    token_uri: "0x226ad7e84c1fe08eb4c525ed93cccadf9517670341304571e66f7c4f95cbe54",
    owner_of: "0x3552df12bdc6089cf963c40c4cf56fbfd4bd14680c244d1c5494c2790f1ea5c",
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
    gal_empty: "No entity has been observed yet. Be the first Observer.",
    gal_preview: "The live register opens with the mint. Minted tokens will appear here, read straight from Starknet.",
    gal_mine_empty: "This wallet does not hold a Superposed yet.",
    gal_connect: "Connect your wallet to see your entities.",
    gal_scanning: "Scanning the register for your entities…",
    gal_not_found: "#{n} has not been observed yet.",
    gal_you: "You",
    gal_unobserved: "Unobserved",
    gal_count: "{n} observed",
    gal_meta_err: "Metadata could not be loaded. Try again shortly.",
    see_gallery: "See in gallery",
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
  const addr64 = (n) => "0x" + BigInt(n).toString(16).padStart(64, "0"); // full 64-digit address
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
  const rpcUrls = () => ((C.rpcUrls && C.rpcUrls[network]) || []).filter((u) => safeUrl(u));

  async function postJson(url, body, ms = 12000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function rpc(method, params) {
    let lastErr = new Error("no rpc");
    for (const url of rpcUrls()) {
      try {
        const json = await postJson(url, { jsonrpc: "2.0", id: 1, method, params });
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
    syncGallery();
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
      const see = document.createElement("button");
      see.type = "button";
      see.className = "linklike";
      see.textContent = t("see_gallery");
      see.addEventListener("click", () => {
        gal.filter = "mine";
        gal.shown = GALLERY_PAGE;
        gal.search = "";
        $("galSearch").value = "";
        renderGallery();
        if (gal.mine === null) scanMine();
        $("gallery").scrollIntoView({ behavior: "smooth" });
      });
      $("status").append(" · ", see);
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
  // Gallery: minted NFTs, read straight from the chain (owner_of, token_uri) and IPFS.
  // No server. All text goes through textContent; links and images are validated.
  // ------------------------------------------------------------------
  const GALLERY_PAGE = 24;
  const BATCH_SIZE = 40;
  const DEFAULT_GATEWAYS = ["https://ipfs.io/ipfs/", "https://dweb.link/ipfs/"];
  const gateways = (Array.isArray(C.ipfsGateways) ? C.ipfsGateways : DEFAULT_GATEWAYS)
    .filter((g) => safeUrl(g) && g.endsWith("/"));

  const gal = {
    filter: "all",      // "all" | "mine"
    sort: "desc",       // "desc" (newest) | "asc"
    search: "",
    shown: GALLERY_PAGE,
    minted: -1,         // minted count the gallery last rendered
    revealed: null,
    owners: new Map(),  // id -> address (hex)
    uris: new Map(),    // id -> token_uri
    meta: new Map(),    // uri -> Promise<meta|null>
    cards: new Map(),   // id -> card elements
    mine: null,         // token ids of the connected wallet (null = not scanned)
    mineFor: "",
    scanning: false,
    ready: false,
    gen: 0,
  };

  const callReq = (to, selector, calldata = []) => ({
    request: { contract_address: to, entry_point_selector: selector, calldata },
    block_id: "latest",
  });

  /** Many reads: JSON-RPC batch request; if no node supports it, single calls (max 6 in parallel). */
  async function rpcMany(method, paramsList) {
    const out = [];
    for (let i = 0; i < paramsList.length; i += BATCH_SIZE) {
      out.push(...(await rpcChunk(method, paramsList.slice(i, i + BATCH_SIZE))));
    }
    return out;
  }

  async function rpcChunk(method, list) {
    for (const url of rpcUrls()) {
      try {
        const res = await postJson(url, list.map((params, id) => ({ jsonrpc: "2.0", id, method, params })), 20000);
        if (!Array.isArray(res)) continue;
        const out = new Array(list.length);
        for (const r of res) {
          if (r && Number.isInteger(r.id) && r.id >= 0 && r.id < list.length) {
            out[r.id] = r.error ? { error: r.error } : { result: r.result };
          }
        }
        if (out.every(Boolean)) return out;
      } catch (_) { /* next node */ }
    }
    // Batch failed on every node: fall back to single calls.
    const out = new Array(list.length);
    let next = 0;
    const worker = async () => {
      while (next < list.length) {
        const k = next++;
        try { out[k] = { result: await rpc(method, list[k]) }; } catch (e) { out[k] = { error: e }; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, list.length) }, worker));
    return out;
  }

  /** Cairo ByteArray (felt array) -> string. null for malformed data. */
  function decodeByteArray(felts) {
    try {
      const n = Number(BigInt(felts[0]));
      if (!Number.isInteger(n) || n < 0 || n > 64 || felts.length < n + 3) return null;
      const bytes = [];
      const push = (word, len) => {
        let w = BigInt(word);
        const chunk = new Array(len);
        for (let k = len - 1; k >= 0; k--) { chunk[k] = Number(w & 0xffn); w >>= 8n; }
        bytes.push(...chunk);
      };
      for (let k = 0; k < n; k++) push(felts[1 + k], 31);
      const pendingLen = Number(BigInt(felts[2 + n]));
      if (pendingLen < 0 || pendingLen > 30) return null;
      push(felts[1 + n], pendingLen);
      return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes));
    } catch (_) {
      return null;
    }
  }

  /** ipfs:// / ar:// / https:// -> https URLs to try. Everything else is rejected. */
  function httpCandidates(uri, allowData) {
    const u = String(uri || "").trim();
    if (u.startsWith("ipfs://")) {
      const path = u.slice(7).replace(/^ipfs\//, "");
      if (!/^[A-Za-z0-9]{20,100}(\/[A-Za-z0-9._~%\-\/]*)?$/.test(path)) return [];
      return gateways.map((g) => g + path);
    }
    if (u.startsWith("ar://")) {
      const path = u.slice(5);
      return /^[A-Za-z0-9_\-]{20,100}(\/[A-Za-z0-9._~%\-\/]*)?$/.test(path) ? ["https://arweave.net/" + path] : [];
    }
    if (/^https:\/\//.test(u)) {
      try { return new URL(u).protocol === "https:" ? [u] : []; } catch (_) { return []; }
    }
    if (allowData && /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/.test(u) && u.length < 500000) return [u];
    return [];
  }

  const clip = (v, max) => String(v ?? "").slice(0, max);

  function fetchMeta(uri) {
    if (gal.meta.has(uri)) return gal.meta.get(uri);
    const p = (async () => {
      for (const url of httpCandidates(uri, false)) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        try {
          const res = await fetch(url, { signal: ctrl.signal, credentials: "omit", referrerPolicy: "no-referrer" });
          if (!res.ok) continue;
          const text = await res.text();
          if (text.length > 200000) continue;
          const j = JSON.parse(text);
          if (!j || typeof j !== "object") continue;
          const attrs = Array.isArray(j.attributes)
            ? j.attributes.slice(0, 40)
              .filter((a) => a && typeof a === "object")
              .map((a) => [clip(a.trait_type, 60), clip(a.value, 120)])
            : [];
          return {
            name: clip(j.name, 120),
            description: clip(j.description, 1000),
            images: httpCandidates(j.image, true),
            attrs,
          };
        } catch (_) {
          /* next gateway */
        } finally {
          clearTimeout(timer);
        }
      }
      return null;
    })();
    gal.meta.set(uri, p);
    p.then((m) => { if (!m) setTimeout(() => gal.meta.delete(uri), 30000); }); // on failure: allow a retry after 30 s
    return p;
  }

  /** Tries to load the image from each gateway in turn. */
  function setImage(img, candidates) {
    const list = candidates.slice();
    img.onerror = () => {
      if (list.length) img.src = list.shift();
      else { img.onerror = null; img.removeAttribute("src"); img.closest(".nft-media")?.classList.add("broken"); }
    };
    img.onload = () => img.closest(".nft-media")?.classList.add("loaded");
    if (list.length) img.src = list.shift();
    else img.onerror(); // no valid image URL: show as broken
  }

  function tierOf(value) {
    const v = String(value);
    if (/Q-Day/i.test(v)) return "legendary";
    if (/Bell/i.test(v)) return "epic";
    if (/Entangled|ψ/i.test(v)) return "rare";
    return "";
  }

  function getCard(id) {
    let c = gal.cards.get(id);
    if (c) return c;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "nft-card";
    el.dataset.id = String(id);
    const media = document.createElement("div");
    media.className = "nft-media";
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    media.appendChild(img);
    const info = document.createElement("div");
    info.className = "nft-info";
    const idEl = document.createElement("span");
    idEl.className = "nft-id mono";
    idEl.textContent = "#" + id;
    const chip = document.createElement("span");
    chip.className = "nft-chip";
    chip.hidden = true;
    const owner = document.createElement("span");
    owner.className = "nft-owner mono";
    info.append(idEl, chip, owner);
    el.append(media, info);
    el.addEventListener("click", () => openToken(id));
    c = { el, img, chip, owner, uri: "" };
    gal.cards.set(id, c);
    return c;
  }

  function paintOwner(id) {
    const c = gal.cards.get(id);
    const o = gal.owners.get(id);
    if (!c || !o) return;
    const mine = state.account && sameAddr(o, state.account);
    c.owner.textContent = mine ? t("gal_you") : short(o);
    c.el.classList.toggle("is-mine", !!mine);
  }

  async function paintMeta(id) {
    const c = gal.cards.get(id);
    const uri = gal.uris.get(id);
    if (!c || !uri || c.uri === uri) return;
    c.uri = uri;
    const m = await fetchMeta(uri);
    if (c.uri !== uri) return;
    if (!m) { c.uri = ""; c.el.querySelector(".nft-media").classList.add("broken"); return; }
    c.el.querySelector(".nft-media").classList.remove("broken");
    setImage(c.img, m.images);
    c.img.alt = m.name || "#" + id;
    const qs = m.attrs.find(([k]) => k === "Quantum State");
    const value = qs ? qs[1] : (state.info && !state.info.revealed ? t("gal_unobserved") : "");
    c.chip.textContent = value;
    c.chip.hidden = !value;
    c.chip.className = "nft-chip " + (qs ? tierOf(value) : "hidden-state");
  }

  /** Batch-reads owner and token_uri for the visible cards from the chain. */
  async function hydrate(ids, gen) {
    const needUri = ids.filter((id) => !gal.uris.has(id));
    const reqs = [
      ...ids.map((id) => callReq(contract, SEL.owner_of, [toHex(id), "0x0"])),
      ...needUri.map((id) => callReq(contract, SEL.token_uri, [toHex(id), "0x0"])),
    ];
    let res;
    try { res = await rpcMany("starknet_call", reqs); } catch (_) { return; }
    if (gen !== gal.gen) return;
    ids.forEach((id, k) => {
      const r = res[k];
      if (r && r.result && r.result[0]) { gal.owners.set(id, addr64(r.result[0])); paintOwner(id); }
    });
    needUri.forEach((id, k) => {
      const r = res[ids.length + k];
      const uri = r && r.result ? decodeByteArray(r.result) : null;
      if (uri) gal.uris.set(id, uri);
    });
    // metadata: at most 6 in parallel
    let next = 0;
    const worker = async () => { while (next < ids.length) { const id = ids[next++]; await paintMeta(id); } };
    await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker));
  }

  function galleryIds() {
    const minted = state.info ? Number(state.info.minted) : 0;
    if (gal.search) {
      const n = Number(gal.search);
      return Number.isInteger(n) && n >= 1 && n <= minted ? [n] : [];
    }
    let ids;
    if (gal.filter === "mine") ids = (gal.mine || []).slice();
    else ids = Array.from({ length: minted }, (_, k) => k + 1);
    ids.sort((a, b) => (gal.sort === "asc" ? a - b : b - a));
    return ids;
  }

  function galMessage(text) {
    const el = $("galMsg");
    el.textContent = text || "";
    el.hidden = !text;
  }

  function renderSkeleton(n) {
    const frag = [];
    for (let k = 0; k < n; k++) {
      const d = document.createElement("div");
      d.className = "nft-card skeleton";
      d.setAttribute("aria-hidden", "true");
      const m = document.createElement("div");
      m.className = "nft-media";
      const i = document.createElement("div");
      i.className = "nft-info";
      d.append(m, i);
      frag.push(d);
    }
    $("galGrid").replaceChildren(...frag);
  }

  function renderGallery() {
    const gen = ++gal.gen;
    const minted = state.info ? Number(state.info.minted) : 0;
    $("galCount").textContent = state.info ? t("gal_count", { n: minted }) : "";
    $("galAll").classList.toggle("is-active", gal.filter === "all");
    $("galMine").classList.toggle("is-active", gal.filter === "mine");
    $("galAll").setAttribute("aria-selected", String(gal.filter === "all"));
    $("galMine").setAttribute("aria-selected", String(gal.filter === "mine"));
    $("galMineCount").textContent = gal.mine && state.account ? `(${gal.mine.length})` : "";
    $("galMore").hidden = true;

    if (!contract) { renderSkeleton(8); galMessage(t("gal_preview")); return; }
    if (!state.info) { renderSkeleton(8); galMessage(""); return; }
    if (gal.filter === "mine") {
      if (!state.account) { $("galGrid").replaceChildren(); galMessage(t("gal_connect")); return; }
      if (gal.mine === null || gal.scanning) { renderSkeleton(4); galMessage(t("gal_scanning")); return; }
    }
    const ids = galleryIds();
    if (!ids.length) {
      $("galGrid").replaceChildren();
      galMessage(gal.search ? t("gal_not_found", { n: gal.search }) : gal.filter === "mine" ? t("gal_mine_empty") : t("gal_empty"));
      return;
    }
    galMessage("");
    const visible = ids.slice(0, gal.shown);
    $("galGrid").replaceChildren(...visible.map((id) => getCard(id).el));
    visible.forEach(paintOwner);
    $("galMore").hidden = ids.length <= visible.length;
    hydrate(visible, gen);
  }

  /** "Mine": finds the tokens owned by the connected wallet. */
  async function scanMine() {
    if (!contract || !state.account || !state.info || gal.scanning) return;
    const account = state.account;
    gal.scanning = true;
    renderGallery();
    try {
      const minted = Number(state.info.minted);
      const bal = await call(contract, SEL.balance_of, [account]);
      let mine = [];
      if (u256(bal[0], bal[1]) > 0n) {
        const ids = Array.from({ length: minted }, (_, k) => k + 1);
        const res = await rpcMany("starknet_call", ids.map((id) => callReq(contract, SEL.owner_of, [toHex(id), "0x0"])));
        ids.forEach((id, k) => {
          const r = res[k];
          if (r && r.result && r.result[0]) {
            gal.owners.set(id, addr64(r.result[0]));
            if (sameAddr(r.result[0], account)) mine.push(id);
          }
        });
      }
      if (account === state.account) { gal.mine = mine; gal.mineFor = account; }
    } catch (e) {
      console.warn("scan failed", e);
      gal.mine = null;
      if (gal.filter === "mine") galMessage(t("st_rpc"));
    } finally {
      gal.scanning = false;
    }
    if (gal.filter === "mine" && gal.mine !== null) renderGallery();
    else $("galMineCount").textContent = gal.mine && state.account ? `(${gal.mine.length})` : "";
  }

  /** After loadInfo: refresh the gallery on new mints or reveal. */
  function syncGallery() {
    if (!state.info) { renderGallery(); return; }
    const minted = Number(state.info.minted);
    const revealed = state.info.revealed;
    if (gal.revealed !== null && gal.revealed !== revealed) {
      // Revealed: drop the old (hidden) URIs and cards.
      gal.uris.clear();
      gal.meta.clear();
      gal.cards.clear();
    }
    const changed = minted !== gal.minted || revealed !== gal.revealed;
    const accountChanged = gal.mineFor !== state.account;
    gal.minted = minted;
    gal.revealed = revealed;
    if (changed || accountChanged) {
      gal.mine = null; // new mint / transfer / wallet: "Mine" must be rescanned
      gal.mineFor = state.account;
      renderGallery();
    }
    if (gal.filter === "mine" && gal.mine === null && state.account) scanMine();
  }

  async function openToken(id) {
    const d = $("tokenDialog");
    $("tdId").textContent = "#" + id;
    $("tdName").textContent = "…";
    $("tdDesc").textContent = "";
    $("tdAttrs").replaceChildren();
    const img = $("tdImg");
    img.removeAttribute("src");
    img.alt = "";
    img.closest(".nft-media").classList.remove("loaded", "broken");
    const owner = gal.owners.get(id);
    const ownerEl = $("tdOwner");
    ownerEl.textContent = owner ? (state.account && sameAddr(owner, state.account) ? `${t("gal_you")} · ${short(owner)}` : owner) : "—";
    if (owner) ownerEl.href = explorerContract(owner); else ownerEl.removeAttribute("href");
    const tpl = typeof C.tokenUrlTemplate === "string" ? C.tokenUrlTemplate : "";
    const market = safeUrl(tpl.replace("{contract}", contract).replace("{id}", String(id)));
    $("tdMarket").hidden = !market;
    if (market) $("tdMarket").href = market;
    if (!d.open) d.showModal();

    const uri = gal.uris.get(id);
    const m = uri ? await fetchMeta(uri) : null;
    if ($("tdId").textContent !== "#" + id) return; // another token was opened meanwhile
    if (!m) { $("tdName").textContent = t("gal_meta_err"); img.closest(".nft-media").classList.add("broken"); return; }
    $("tdName").textContent = m.name || "#" + id;
    $("tdDesc").textContent = m.description;
    img.alt = m.name || "";
    setImage(img, m.images);
    const rows = [];
    for (const [k, v] of m.attrs) {
      const wrap = document.createElement("div");
      wrap.className = "attr " + (k === "Quantum State" ? tierOf(v) : "");
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      wrap.append(dt, dd);
      rows.push(wrap);
    }
    $("tdAttrs").replaceChildren(...rows);
  }

  function initGallery() {
    $("galAll").addEventListener("click", () => { gal.filter = "all"; gal.shown = GALLERY_PAGE; renderGallery(); });
    $("galMine").addEventListener("click", () => {
      gal.filter = "mine";
      gal.shown = GALLERY_PAGE;
      if (!state.account && contract) { renderGallery(); openWalletDialog(); return; }
      renderGallery();
      if (gal.mine === null) scanMine();
    });
    $("galSort").addEventListener("change", (e) => { gal.sort = e.target.value === "asc" ? "asc" : "desc"; gal.shown = GALLERY_PAGE; renderGallery(); });
    let timer = 0;
    $("galSearch").addEventListener("input", (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        gal.search = String(e.target.value).replace(/[^0-9]/g, "").slice(0, 6);
        renderGallery();
      }, 250);
    });
    $("galMore").addEventListener("click", () => { gal.shown += GALLERY_PAGE; renderGallery(); });
    const d = $("tokenDialog");
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // close on backdrop click
    gal.ready = true;
    renderGallery();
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
    initGallery();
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

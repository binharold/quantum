/* SUPERPOSED mint page — bağımlılık yok, saf JavaScript.
 * Cüzdanlar: Ready X (eski Argent X), Braavos ve Starknet Wallet API'yi
 * destekleyen tüm cüzdanlar (window.starknet_* nesneleri).
 */
(() => {
  "use strict";

  const C = window.QCONFIG || {};

  // ------------------------------------------------------------------
  // Sabitler
  // ------------------------------------------------------------------
  const CHAIN_IDS = { mainnet: "0x534e5f4d41494e", sepolia: "0x534e5f5345504f4c4941" };
  const NETWORK_NAMES = { mainnet: "Starknet Mainnet", sepolia: "Starknet Sepolia" };
  // starknet_keccak(entry point adı) — starknet.js hash.getSelectorFromName ile üretildi
  const SEL = {
    mint_info: "0x37a085bcf6276a09bd7d2caecc37717dd4f2d0fc8121b84cd05bda33be200c7",
    minted_by: "0x1b3d1f3c72cd185a92290f16ee65b247b5add9a3e30562cbce9ab991d1f9907",
    balance_of: "0x35a73cd311a05d46deda634c5ee045db92f811b4e74bca4437fcb5302b7af33",
    MintedEvent: "0x10bf1371d2e8135b470f00faa9f2c8b17d141530da60511c52125e2228908e5",
  };
  const MAX_PER_TX = 20; // kontrattaki MAX_PER_TX ile aynı
  const MASK128 = (1n << 128n) - 1n;
  const REFRESH_MS = 15000;

  const network = C.network === "sepolia" ? "sepolia" : "mainnet";
  const decimals = Number.isInteger(C.tokenDecimals) ? C.tokenDecimals : 18;
  const symbol = C.tokenSymbol || "STRK";
  const contract = isAddress(C.contractAddress) ? C.contractAddress.toLowerCase() : "";

  // ------------------------------------------------------------------
  // Çeviriler
  // ------------------------------------------------------------------
  const I18N = {
    en: {},
    tr: {
      nav_how: "Nasıl", nav_lore: "Hikâye", nav_states: "Durumlar", nav_faq: "SSS",
      connect: "Cüzdan bağla",
      eyebrow: "Starknet üzerinde · kuantum sonrası çağ için doğdu",
      tagline: "Gözlemlenene kadar, aynı anda her şeydir.",
      sub: "STARK kanıtlarıyla korunan zincirde yaşayan 512 kuantum varlığı. Birini mintle, dalga fonksiyonunu çökert, Gözlemci ol.",
      stat_supply: "varlık", stat_limit: "cüzdan başı",
      observed: "Gözlemlenen", price: "Fiyat", total: "Toplam",
      fineprint: "Tek işlem: sadece gereken miktara izin verir ve mintler. Sınırsız onay yok.",
      how_title: "Nasıl gözlemlenir",
      how1_t: "Bağlan", how1_d: "Siteyi Ready (eski Argent) veya Braavos ile aç ve bağlan.",
      how2_t: "Seç", how2_d: "Kaç varlık gözlemlemek istediğini seç.",
      how3_t: "Çökert", how3_d: "Cüzdanında bir kez onayla. Varlığın saniyeler içinde belirir.",
      lore_title: "Hikâye",
      lore_1: "Q-Day geldiği yıl, eliptik eğrilerle korunan her zincir savunmasız uyandı. Tek bir ağ irkilmedi: kanıtları hash'lerden yapılmıştı ve hash'ler kübitlerden korkmaz.",
      lore_2: "O olayın gürültüsünden 512 varlık doğdu. Her biri aynı anda bütün olası durumlarda var. Biri onu gözlemlediği an dalga fonksiyonu çöker ve gerçek formu sonsuza dek ortaya çıkar.",
      lore_3: "Sahiplerine Gözlemci denir. Her gözlem kalıcıdır.",
      states_title: "Kuantum durumları",
      states_sub: "Koleksiyon tamamen gözlemlenene kadar tüm varlıklar süperpozisyonda gizli kalır. Sonra açılış herkes için aynı anda, önceden duyurulan bir blok hash'iyle adilce karıştırılarak yapılır.",
      faq_title: "SSS",
      faq1_q: "Hangi cüzdan gerekli?", faq1_a: "Herhangi bir Starknet cüzdanı: Ready (eski Argent X) veya Braavos. Mobilde bu siteyi cüzdan uygulamasının içindeki tarayıcıdan aç.",
      faq2_q: "Ne kadar öderim?", faq2_a: "STRK cinsinden mint fiyatı + çok küçük bir Starknet ağ ücreti. Site, cüzdanından sadece mintlediğin NFT'ler kadar tutara izin ister.",
      faq3_q: "Açılış ne zaman?", faq3_a: "Koleksiyon tükendiğinde. Karıştırma için önceden duyurulan bir Starknet blok hash'i kullanılır; ekip dahil kimse nadir olanları seçemez.",
      faq4_q: "Kontrat güvenli mi?", faq4_a: "Denetlenmiş OpenZeppelin Cairo bileşenleri üzerine kurulu, yükseltilemez; ödemeler doğrudan hazineye gider, arz asla artırılamaz ve metadata kalıcı olarak dondurulabilir.",
      contract: "Kontrat", market: "Pazar yeri",
      disclaimer: "Dijital koleksiyon. Yatırım tavsiyesi değildir. Kontrat adresini her zaman doğrula.",
      choose_wallet: "Cüzdan seç", no_wallet: "Bu tarayıcıda Starknet cüzdanı bulunamadı.",
      open_in_braavos: "Braavos uygulamasında aç", close: "Kapat",
      // dinamik
      btn_soon: "Yakında", btn_connect: "Cüzdan bağla", btn_install: "Cüzdan kur",
      btn_switch: "{net} ağına geç", btn_not_live: "Mint henüz açık değil",
      btn_sold_out: "Tamamen gözlemlendi", btn_limit: "Cüzdan limitine ulaştın",
      btn_no_balance: "Yetersiz {sym}", btn_mint: "{n} adet mintle",
      btn_confirm: "Cüzdanda onayla…", btn_pending: "Dalga fonksiyonu çöküyor…",
      st_rejected: "İşlem iptal edildi.", st_sent: "İşlem gönderildi: ",
      st_success: "Gözlem tamam! Senin varlıkların: ", st_reverted: "İşlem başarısız: ",
      st_timeout: "Onay gecikti, durumu kaşifte kontrol et: ",
      st_rpc: "Ağa ulaşılamadı, biraz sonra tekrar dene.",
      st_wrong_net: "Lütfen cüzdanında {net} ağını seç.",
      st_not_set: "Kontrat henüz yayında değil.",
      countdown: "Mint açılışına: ", connected: "Bağlı",
    },
  };
  const EN_DYNAMIC = {
    btn_soon: "Coming soon", btn_connect: "Connect wallet", btn_install: "Get a wallet",
    btn_switch: "Switch to {net}", btn_not_live: "Mint not live yet",
    btn_sold_out: "Fully observed", btn_limit: "Wallet limit reached",
    btn_no_balance: "Not enough {sym}", btn_mint: "Mint {n}",
    btn_confirm: "Confirm in wallet…", btn_pending: "Collapsing wave function…",
    st_rejected: "Transaction cancelled.", st_sent: "Transaction sent: ",
    st_success: "Observed! Your entities: ", st_reverted: "Transaction failed: ",
    st_timeout: "Confirmation is slow, check the explorer: ",
    st_rpc: "Network unreachable, please try again shortly.",
    st_wrong_net: "Please select {net} in your wallet.",
    st_not_set: "The contract is not live yet.",
    countdown: "Mint opens in ", connected: "Connected",
  };

  const $ = (id) => document.getElementById(id);
  const englishText = new Map();
  let lang = "en";
  try { lang = localStorage.getItem("qlang") || ((navigator.language || "").startsWith("tr") ? "tr" : "en"); } catch (_) {}

  function t(key, vars) {
    let s = (lang === "tr" && I18N.tr[key]) || EN_DYNAMIC[key] || englishText.get(key) || key;
    if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, String(vars[k]));
    return s;
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (!englishText.has(key)) englishText.set(key, el.textContent);
      el.textContent = lang === "tr" && I18N.tr[key] ? I18N.tr[key] : englishText.get(key);
    });
    $("langBtn").textContent = lang === "tr" ? "EN" : "TR";
    render();
  }

  // ------------------------------------------------------------------
  // Yardımcılar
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
    let frac = (v % base).toString().padStart(dec, "0").slice(0, 4).replace(/0+$/, "");
    return whole.toString() + (frac ? "." + frac : "");
  }
  const fmtToken = (v) => `${formatUnits(v, decimals)} ${symbol}`;
  const explorerTx = (h) => `${C.explorer?.[network] || "https://voyager.online"}/tx/${h}`;
  const explorerContract = (a) => `${C.explorer?.[network] || "https://voyager.online"}/contract/${a}`;
  const safeUrl = (u) => (typeof u === "string" && /^https:\/\//.test(u) ? u : "");

  // ------------------------------------------------------------------
  // RPC (okuma)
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
          throw e; // sözleşme/istek hatası: diğer düğümde de aynı olur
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
  // Durum
  // ------------------------------------------------------------------
  const state = {
    wallets: [],
    wallet: null,
    account: "",
    chainOk: true,
    info: null, // kontrattan okunan mint_info
    mintedByMe: 0,
    balance: null,
    qty: 1,
    busy: "", // "", "confirm", "pending"
    rpcDown: false,
    tokenMismatch: false,
  };

  async function loadInfo() {
    if (!contract) return;
    try {
      const r = await call(contract, SEL.mint_info);
      // MintInfo: total_minted(u256) max_supply(u256) mint_price(u256) payment_token sale_active max_per_wallet revealed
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
      // Savunma: RPC'nin bildirdiği ödeme token'ı config'deki ile aynı olmalı.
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
  }

  // ------------------------------------------------------------------
  // Cüzdan keşfi ve bağlantı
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
    $("braavosMobile").href = `https://link.braavos.app/dapp/${encodeURIComponent(location.host)}`;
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
    } catch (e) {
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
      state.chainOk = true; // bilinmiyorsa engelleme; cüzdan işlemde zaten uyarır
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
      // Sadece gereken miktar kadar izin (sınırsız approve YOK)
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
    } catch (e) {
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
      } catch (_) { /* henüz yok */ }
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
  // Arayüz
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

    // Cüzdan butonu
    $("walletBtn").textContent = state.account ? `● ${short(state.account)}` : t("btn_connect");

    // Ana buton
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
  }

  function onMintClick() {
    if (!contract) return;
    if (!state.account) return openWalletDialog();
    if (!state.chainOk) return switchChain();
    mint();
  }

  // ------------------------------------------------------------------
  // Geri sayım (sadece görsel; asıl kontrol kontrattaki sale_active)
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
  // Arka plan: kuantum parçacık alanı (imlece yakın parçacıklar "gözlemlenir")
  // ------------------------------------------------------------------
  function startField() {
    const canvas = $("field");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, particles = [], running = true;
    const pointer = { x: -9999, y: -9999 };
    const colors = ["0,240,255", "139,92,246", "255,43,214"];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(110, Math.floor((w * h) / 14000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        phase: Math.random() * Math.PI * 2, c: colors[(Math.random() * colors.length) | 0],
      }));
    }

    function frame(time) {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx + Math.sin(time / 1800 + p.phase) * 0.15;
        p.y += p.vy + Math.cos(time / 2100 + p.phase) * 0.15;
        if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
      }
      for (let a = 0; a < particles.length; a++) {
        const p = particles[a];
        for (let b = a + 1; b < particles.length; b++) {
          const q = particles[b];
          const dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
          if (d2 < 12000) {
            ctx.strokeStyle = `rgba(${p.c},${0.12 * (1 - d2 / 12000)})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        const pdx = p.x - pointer.x, pdy = p.y - pointer.y;
        const observed = pdx * pdx + pdy * pdy < 16000;
        const flicker = 0.5 + 0.5 * Math.sin(time / 400 + p.phase);
        ctx.fillStyle = `rgba(${p.c},${observed ? 0.95 : 0.25 + 0.35 * flicker})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, observed ? 2.6 : 1.4, 0, Math.PI * 2);
        ctx.fill();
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
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------
  // Başlat
  // ------------------------------------------------------------------
  function initLinks() {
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
    $("langBtn").addEventListener("click", () => {
      lang = lang === "tr" ? "en" : "tr";
      try { localStorage.setItem("qlang", lang); } catch (_) {}
      applyLang();
    });
    $("walletBtn").addEventListener("click", () => (state.account ? null : openWalletDialog()));
    $("mintBtn").addEventListener("click", onMintClick);
    $("qtyMinus").addEventListener("click", () => { state.qty = Math.max(1, state.qty - 1); render(); });
    $("qtyPlus").addEventListener("click", () => { state.qty = Math.min(maxQty(), state.qty + 1); render(); });

    initLinks();
    applyLang();
    startField();
    tickCountdown();
    setInterval(tickCountdown, 1000);

    if (!contract) {
      if (C.contractAddress) console.error("config.js: contractAddress geçersiz");
      return;
    }
    loadInfo();
    setInterval(() => { if (!document.hidden && !state.busy) loadInfo(); }, REFRESH_MS);

    // Cüzdanlar sayfaya biraz geç enjekte olabilir: kısa bir süre sonra sessizce yeniden bağlan.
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

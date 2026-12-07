/* SUPERPOSED yönetim paneli — bağımlılık yok.
 * Bu sayfa hiçbir yetki taşımaz: her fonksiyonu kontrat kendisi "sadece sahip" diye kontrol eder.
 * Burada yapılan kontroller sadece yanlış girişi işlem göndermeden yakalamak içindir.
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
  const MAX_OWNER_BATCH = 100; // kontrattaki MAX_OWNER_BATCH ile aynı
  const MAX_ROYALTY_BPS = 1000n; // panel sınırı: %10 (kontrat %100'e kadar izin verir)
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
  // Yardımcılar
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
    if (!/^\d+(\.\d+)?$/.test(s)) fail("Geçersiz sayı: " + s);
    const [i, f = ""] = s.split(".");
    if (f.length > dec) fail(`En fazla ${dec} ondalık basamak girilebilir.`);
    return BigInt(i) * 10n ** BigInt(dec) + BigInt((f + "0".repeat(dec)).slice(0, dec));
  }
  function formatUnits(v, dec) {
    const base = 10n ** BigInt(dec);
    const frac = (v % base).toString().padStart(dec, "0").replace(/0+$/, "");
    return (v / base).toString() + (frac ? "." + frac : "");
  }
  function parseInt32(str, min, max, label) {
    const s = String(str).trim();
    if (!/^\d+$/.test(s)) fail(`${label}: tam sayı gir.`);
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < min || n > max) fail(`${label}: ${min} ile ${max} arasında olmalı.`);
    return n;
  }
  function parseAddress(str, label) {
    const s = String(str).trim();
    if (!isAddress(s)) fail(`${label}: geçerli bir Starknet adresi değil (0x ile başlamalı).`);
    return toHex(BigInt(s));
  }

  /** Cairo ByteArray serileştirmesi: [tam_kelime_sayısı, ...31 baytlık kelimeler, kalan_kelime, kalan_uzunluk]
   *  Sadece ASCII kabul edilir (starknet.js byteArrayFromString ile birebir aynı çıktı). */
  function encodeByteArray(str) {
    if (!/^[\x20-\x7e]*$/.test(str)) fail("Link sadece İngilizce karakter içerebilir (boşluk, Türkçe harf, emoji yok).");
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
    if (!s) fail("Link boş olamaz.");
    if (!/^(ipfs:\/\/|https:\/\/|ar:\/\/)/.test(s)) fail("Link ipfs:// (önerilen), ar:// veya https:// ile başlamalı.");
    if (s.length > 300) fail("Link çok uzun.");
    if (mustEndWithSlash && !s.endsWith("/")) fail("Metadata klasör linkinin sonu / ile bitmeli (ör. ipfs://CID/).");
    if (!mustEndWithSlash && s.endsWith("/")) fail("Gizli link tek bir JSON dosyasını göstermeli, / ile bitmemeli.");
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
      $("vContract").textContent = "config.js içinde contractAddress boş veya geçersiz";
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
        (isAddress(C.paymentToken) && !sameAddr(inf.token, C.paymentToken) ? "  ⚠ ödeme token'ı config.js ile aynı değil!" : "");
      $("vLimit").textContent = inf.maxPerWallet > 0 ? String(inf.maxPerWallet) : "sınırsız";
      $("vSale").textContent = inf.saleActive ? "AÇIK" : "kapalı";
      $("vTreasury").textContent = toHex(tr[0]);
      $("vRevealed").textContent = inf.revealed ? "yapıldı" : "henüz değil";
      $("vFrozen").textContent = state.frozen ? "KİLİTLİ (kalıcı)" : "açık";
      // royalty_info(1, 10000) → miktar doğrudan baz puan (bps) olur
      const bps = u256(ro[1], ro[2]);
      $("vRoyalty").textContent = `%${Number(bps) / 100} → ${short(toHex(ro[0]))}`;
    } catch (e) {
      console.warn(e);
      setStatus("Kontrat okunamadı. Ağ (config.js → network) ve kontrat adresi doğru mu?", "err");
    }
    renderAccount();
  }

  // ------------------------------------------------------------------
  // Cüzdan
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
    if (!wallets.length) { setStatus("Bu tarayıcıda Starknet cüzdanı bulunamadı (Ready / Braavos kur).", "err"); return; }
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
      setStatus("Bağlantı reddedildi.", "err");
    }
  }

  function renderAccount() {
    $("vAccount").textContent = state.account || "—";
    $("connectBtn").textContent = state.account ? "● " + short(state.account) : "Cüzdan bağla";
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
  // İşlemler
  // ------------------------------------------------------------------
  const inv = (entry_point, calldata = []) => ({ contract_address: contract, entry_point, calldata });

  /** Her buton bir {calls, confirm?} döndürür. Hatalı girişte InputError fırlatır. */
  const ACTIONS = {
    saleOn: () => ({ calls: [inv("set_sale_active", ["0x1"])], confirm: "Satış AÇILSIN mı? Herkes mint edebilir hale gelir." }),
    saleOff: () => ({ calls: [inv("set_sale_active", ["0x0"])] }),
    price: () => {
      const v = parseUnits($("inPrice").value, decimals);
      return { calls: [inv("set_mint_price", u256Calldata(v))], confirm: `Yeni fiyat: ${formatUnits(v, decimals)} ${symbol}${v === 0n ? " (ÜCRETSİZ mint!)" : ""}. Onaylıyor musun?` };
    },
    limit: () => {
      const n = parseInt32($("inLimit").value, 0, U32_MAX, "Cüzdan limiti");
      return { calls: [inv("set_max_per_wallet", [toHex(n)])] };
    },
    ownerMint: () => {
      const to = parseAddress($("inMintTo").value, "Alıcı adres");
      const n = parseInt32($("inMintQty").value, 1, MAX_OWNER_BATCH, "Adet");
      return { calls: [inv("owner_mint", [to, toHex(n)])], confirm: `${n} adet ücretsiz NFT → ${short(to)}. Onaylıyor musun?` };
    },
    airdrop: () => {
      const lines = $("inAirdrop").value.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
      if (!lines.length) fail("Airdrop listesi boş.");
      if (lines.length > MAX_OWNER_BATCH) fail(`Tek seferde en fazla ${MAX_OWNER_BATCH} adres (şu an ${lines.length}). Listeyi böl.`);
      const addrs = lines.map((l, k) => parseAddress(l, `${k + 1}. satır`));
      const uniq = new Set(addrs.map((a) => BigInt(a).toString()));
      if (uniq.size !== addrs.length) fail("Listede aynı adres birden fazla kez var. Birine birden fazla vermek için 'Ücretsiz mint et' kullan.");
      return { calls: [inv("airdrop", [toHex(addrs.length), ...addrs])], confirm: `${addrs.length} adrese birer NFT gönderilecek. Onaylıyor musun?` };
    },
    reveal: () => {
      const uri = parseUri($("inBase").value, { mustEndWithSlash: true });
      return {
        calls: [inv("reveal", encodeByteArray(uri))],
        confirm: `AÇILIŞ: tüm NFT'ler şu klasörü gösterecek:\n${uri}\n\nKlasörde 1, 2, 3 … adlı (uzantısız) JSON dosyaları olduğundan emin misin? Önce tarayıcıda ${uri}1 açılıyor mu kontrol et.`,
      };
    },
    hidden: () => {
      const uri = parseUri($("inHidden").value, { mustEndWithSlash: false });
      return { calls: [inv("set_unrevealed_uri", encodeByteArray(uri))] };
    },
    freeze: () => ({
      calls: [inv("freeze_metadata")],
      confirm: "DİKKAT: Metadata KALICI olarak kilitlenecek. Bu GERİ ALINAMAZ; linkler bir daha asla değiştirilemez. Devam?",
      confirm2: "Son kez soruyorum: kilitlemeden önce birkaç NFT'nin pazar yerinde doğru göründüğünü kontrol ettin mi?",
    }),
    treasury: () => {
      const a = parseAddress($("inTreasury").value, "Hazine adresi");
      if (sameAddr(a, contract) || (state.info && sameAddr(a, state.info.token))) fail("Hazine NFT kontratı veya STRK kontratı olamaz (para kilitlenir). Kendi cüzdan adresini gir.");
      return { calls: [inv("set_treasury", [a])], confirm: `Bundan sonraki TÜM ödemeler şu adrese gidecek:\n${a}\n\nBu adres SENİN cüzdanın mı? (Borsa yatırma adresi KULLANMA.)` };
    },
    supply: () => {
      const n = parseInt32($("inSupply").value, 1, Number.MAX_SAFE_INTEGER, "Yeni arz");
      if (state.info && BigInt(n) >= state.info.supply) fail(`Arz sadece düşürülebilir (şu an ${state.info.supply}).`);
      if (state.info && BigInt(n) < state.info.minted) fail(`Basılan miktardan (${state.info.minted}) az olamaz.`);
      return { calls: [inv("reduce_max_supply", u256Calldata(BigInt(n)))], confirm: `Arz ${n} olacak. Bu GERİ ALINAMAZ (arz bir daha artırılamaz). Devam?` };
    },
    royalty: () => {
      const to = parseAddress($("inRoyaltyTo").value, "Royalty alıcı adresi");
      const s = String($("inRoyalty").value).trim();
      if (!/^\d+(\.\d{1,2})?$/.test(s)) fail("Royalty yüzdesi: ör. 5 veya 2.5");
      const bps = parseUnits(s, 2); // %5 → 500 baz puan
      if (bps > MAX_ROYALTY_BPS) fail("Royalty en fazla %10 olabilir.");
      return { calls: [inv("set_default_royalty", [to, toHex(bps)])], confirm: `Royalty: %${s} → ${short(to)}. Onaylıyor musun?` };
    },
  };

  async function run(name) {
    if (state.busy) return;
    if (!contract) return setStatus("config.js içinde contractAddress ayarlı değil.", "err");
    if (!state.wallet) return showWallets();
    let spec;
    try {
      spec = ACTIONS[name]();
    } catch (e) {
      if (e instanceof InputError) return setStatus(e.message, "err");
      throw e;
    }
    if (state.owner && !sameAddr(state.account, state.owner)) {
      return setStatus("Bağlı cüzdan kontratın sahibi değil. Sahip cüzdanla bağlan.", "err");
    }
    if (state.frozen && (name === "reveal" || name === "hidden" || name === "freeze")) {
      return setStatus("Metadata kalıcı olarak kilitli; bu işlem artık yapılamaz.", "err");
    }
    if (spec.confirm && !window.confirm(spec.confirm)) return;
    if (spec.confirm2 && !window.confirm(spec.confirm2)) return;
    if (!(await ensureChain())) return setStatus(`Cüzdanında ${network === "sepolia" ? "Starknet Sepolia" : "Starknet Mainnet"} ağını seç.`, "err");

    state.busy = true;
    renderAccount();
    setStatus("Cüzdanda onayla…");
    try {
      const res = await state.wallet.request({ type: "wallet_addInvokeTransaction", params: { calls: spec.calls } });
      const hash = res && res.transaction_hash;
      if (!hash) throw new Error("no hash");
      setStatusLink("Gönderildi, bekleniyor: ", hash);
      const r = await waitForReceipt(hash);
      if (!r) setStatusLink("Onay gecikti, kaşifte kontrol et: ", hash, "err");
      else if (r.execution_status === "SUCCEEDED") setStatusLink("Tamam ✓ ", hash, "ok");
      else setStatusLink("Başarısız: " + String(r.revert_reason || "").slice(0, 200) + " · ", hash, "err");
    } catch (_) {
      setStatus("İşlem iptal edildi veya cüzdan reddetti.", "err");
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
      } catch (_) { /* henüz yok */ }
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

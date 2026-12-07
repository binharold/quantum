// End-to-end site test suite: mock Starknet JSON-RPC + mock wallet provider + mock IPFS.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { CallData, cairo, hash, byteArray } from 'starknet';

const SITE = new URL('../site', import.meta.url).pathname.replace(/\/$/, '');
const SHOTS = new URL('./shots', import.meta.url).pathname;
fs.mkdirSync(SHOTS, { recursive: true });

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname === '/' ? '/index.html' : new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const NFT = '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcd';
const STRK = '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d';
const ACCOUNT = '0x0777aaa000000000000000000000000000000000000000000000000000000001';
const SEL = {
  mint_info: hash.getSelectorFromName('mint_info'),
  minted_by: hash.getSelectorFromName('minted_by'),
  balance_of: hash.getSelectorFromName('balance_of'),
  owner_of: hash.getSelectorFromName('owner_of'),
  token_uri: hash.getSelectorFromName('token_uri'),
  Minted: hash.getSelectorFromName('Minted'),
};
const hex = (n) => '0x' + BigInt(n).toString(16);
const PRICE = 44n * 10n ** 18n;

let failures = 0;
const check = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failures++; };

function liveConfig(extra = '') {
  const src = fs.readFileSync(path.join(SITE, 'config.js'), 'utf8')
    .replace('contractAddress: ""', `contractAddress: "${NFT}"`)
    .replace(/mainnet: \[[^\]]*\]/, 'mainnet: ["https://rpc.test/mainnet"]');
  return src + extra;
}

// Mock IPFS content for the gallery
const CID = {
  hiddenJson: 'bafkreihiddenjson00000000000000000000000000000000000000',
  hiddenImg: 'bafkreihiddenimg000000000000000000000000000000000000000',
  meta: 'bafybeimetadata00000000000000000000000000000000000000000',
  images: 'bafybeiimages0000000000000000000000000000000000000000000',
};
const OTHER = '0x0555bbb000000000000000000000000000000000000000000000000000000002';
const MY_TOKENS = [3, 5, 7];
const felts = (str) => CallData.compile([byteArray.byteArrayFromString(str)]).map((x) => hex(x));
// Test artwork: coloured sphere + label (stands in for the real images)
const svg = (label, color) => {
  const n = parseInt(label, 10) || 0;
  const hue = (n * 47) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><radialGradient id="g" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="hsl(${hue},90%,70%)"/><stop offset="0.45" stop-color="${color}"/><stop offset="1" stop-color="#05060f"/></radialGradient></defs><rect width="256" height="256" fill="#070914"/><circle cx="128" cy="128" r="92" fill="url(#g)"/><ellipse cx="128" cy="128" rx="118" ry="34" fill="none" stroke="hsl(${(hue + 160) % 360},90%,65%)" stroke-opacity="0.7" stroke-width="2" transform="rotate(-24 128 128)"/><text x="128" y="140" font-family="monospace" font-size="34" fill="#fff" fill-opacity="0.85" text-anchor="middle">${label === '?' ? '|?⟩' : '|ψ⟩'}</text></svg>`;
};
const STATES = ['|0⟩ Ground', '|1⟩ Excited', '|+⟩ Superposition', '|−⟩ Phase Flip', '|ψ⟩ Entangled', 'Bell State', 'Q-Day'];

async function setupIpfs(page, opts = {}) {
  const gw = { ipfsDown: false, evilToken: 0, ...opts };
  const handler = async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname.replace(/^\/ipfs\//, '');
    if (gw.ipfsDown && url.host === 'ipfs.io') return route.fulfill({ status: 500, body: 'down' });
    if (p === CID.hiddenJson) {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ name: 'Superposed (unobserved)', image: `ipfs://${CID.hiddenImg}`, attributes: [{ trait_type: 'Quantum State', value: 'Unobserved' }] }) });
    }
    if (p === CID.hiddenImg) return route.fulfill({ contentType: 'image/svg+xml', body: svg('?', '#3b1d7a') });
    if (p.startsWith(CID.meta + '/')) {
      const id = Number(p.split('/')[1]);
      if (id === gw.evilToken) {
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ name: '<img src=x onerror="window.__xss=1">Evil', description: '<script>window.__xss=2</script>', image: 'javascript:window.__xss=3', attributes: [{ trait_type: '<b>x</b>', value: '<i>y</i>' }] }) });
      }
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({
        name: `Superposed #${id}`, description: 'test entity',
        image: `ipfs://${CID.images}/${(id * 7) % 512 + 1}.png`,
        attributes: [{ trait_type: 'Quantum State', value: id === 7 ? 'Q-Day' : STATES[id % 4] }, { trait_type: 'Form', value: 'Wireframe' }, { trait_type: 'Basis State', value: '|' + (id - 1).toString(2).padStart(9, '0') + '⟩' }],
      }) });
    }
    if (p.startsWith(CID.images + '/')) return route.fulfill({ contentType: 'image/svg+xml', body: svg(p.split('/')[1], '#2a1a6e') });
    return route.fulfill({ status: 404, body: 'not found' });
  };
  await page.route('https://ipfs.io/ipfs/**', handler);
  await page.route('https://dweb.link/ipfs/**', handler);
  return gw;
}

async function setupLive(page, chain, opts) {
  const o = { minted: 12n, supply: 512n, sale: 1, limit: 5, mintedByMe: 0, balance: 1000n * 10n ** 18n, revealed: 0, batch: true, ...opts };
  o.stats = { batches: 0, singles: 0, ownerCalls: 0 };
  await page.route('**/config.js', (route) => route.fulfill({ contentType: 'text/javascript', body: liveConfig() }));
  await setupIpfs(page, opts);
  let receiptCalls = 0;
  const answer = (body) => {
    let result, error;
    if (body.method === 'starknet_call') {
      const { contract_address, entry_point_selector, calldata } = body.params.request;
      const sel = BigInt(entry_point_selector);
      if (sel === BigInt(SEL.mint_info)) {
        result = [hex(o.minted), '0x0', hex(o.supply), '0x0', hex(PRICE & ((1n << 128n) - 1n)), hex(PRICE >> 128n), STRK, hex(o.sale), hex(o.limit), hex(o.revealed)];
      } else if (sel === BigInt(SEL.minted_by)) {
        if (BigInt(calldata[0]) !== BigInt(ACCOUNT)) check(false, 'minted_by called with connected account');
        result = [hex(o.mintedByMe)];
      } else if (sel === BigInt(SEL.balance_of)) {
        if (BigInt(contract_address) === BigInt(STRK)) result = [hex(o.balance & ((1n << 128n) - 1n)), hex(o.balance >> 128n)];
        else if (BigInt(contract_address) === BigInt(NFT)) result = [hex(MY_TOKENS.filter((x) => x <= Number(o.minted)).length), '0x0'];
        else error = { code: 40, message: 'bad contract' };
      } else if (sel === BigInt(SEL.owner_of) || sel === BigInt(SEL.token_uri)) {
        const id = Number(BigInt(calldata[0]));
        if (id < 1 || id > Number(o.minted)) error = { code: 40, message: 'Contract error: ERC721: invalid token ID' };
        else if (sel === BigInt(SEL.owner_of)) { o.stats.ownerCalls++; result = [MY_TOKENS.includes(id) ? ACCOUNT : OTHER]; }
        else result = felts(o.revealed ? `ipfs://${CID.meta}/${id}` : `ipfs://${CID.hiddenJson}`);
      } else error = { code: 21, message: 'unknown selector' };
    } else if (body.method === 'starknet_getTransactionReceipt') {
      receiptCalls++;
      if (receiptCalls === 1) error = { code: 29, message: 'Transaction hash not found' };
      else result = {
        execution_status: 'SUCCEEDED', finality_status: 'ACCEPTED_ON_L2',
        events: [
          { from_address: STRK, keys: [hash.getSelectorFromName('Transfer')], data: [] },
          { from_address: NFT, keys: [SEL.Minted, ACCOUNT], data: ['0xd', '0x0', '0x3', hex(PRICE * 3n), '0x0'] },
        ],
      };
    }
    return { jsonrpc: '2.0', id: body.id, ...(error ? { error } : { result }) };
  };
  await page.route('https://rpc.test/**', async (route) => {
    const body = JSON.parse(route.request().postData());
    let out;
    if (Array.isArray(body)) {
      o.stats.batches++;
      // Simulates a node that refuses batch requests
      out = o.batch ? body.map(answer) : { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'batch not supported' } };
    } else {
      o.stats.singles++;
      out = answer(body);
    }
    await route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(out) });
  });
  await page.addInitScript(({ chain, account }) => {
    window.__walletCalls = [];
    const listeners = {};
    window.starknet_mockwallet = {
      id: 'mockwallet', name: 'Mock Wallet', version: '1.0.0',
      icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=',
      async request(req) {
        window.__walletCalls.push(JSON.parse(JSON.stringify(req)));
        switch (req.type) {
          case 'wallet_requestAccounts': return req.params && req.params.silent_mode ? [] : [account];
          case 'wallet_requestChainId': return chain;
          case 'wallet_switchStarknetChain': chain = req.params.chainId; return true;
          case 'wallet_addInvokeTransaction': return { transaction_hash: '0x0abc' };
          default: throw new Error('unsupported ' + req.type);
        }
      },
      on(ev, fn) { (listeners[ev] ||= []).push(fn); },
      off() {},
    };
  }, { chain, account: ACCOUNT });
  return o;
}

const browser = await chromium.launch();
const consoleErrors = [];

// ---------- A) Preview mode (no deployed contract) ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('A: ' + m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('A pageerror: ' + e.message));
  await page.goto(BASE);
  await page.waitForTimeout(1200);
  check((await page.textContent('#mintBtnText')).trim() === 'Coming soon', 'preview: button says Coming soon');
  check(await page.isDisabled('#mintBtn'), 'preview: mint disabled');
  check((await page.textContent('#priceText')).trim() === '44 STRK', 'preview: price 44 STRK');
  check((await page.textContent('#maxSupply')).trim() === '512', 'preview: supply 512');
  check((await page.textContent('#galMsg')).includes('opens with the mint'), 'preview: gallery explains it opens with the mint');
  check((await page.locator('#galGrid .nft-card.skeleton').count()) === 8, 'preview: gallery shows 8 skeleton cards');
  await page.screenshot({ path: `${SHOTS}/preview-desktop.png` });
  await page.screenshot({ path: `${SHOTS}/preview-desktop-full.png`, fullPage: true });

  // Interactive Specimen Inspector & 9-Qubit Register checks
  await page.click('[data-spec="qday"]');
  check((await page.textContent('#specTitle')).includes('Post-Quantum Sovereign'), 'specimen inspector: qday updates title');
  await page.click('[data-spec="unobserved"]');
  check((await page.textContent('#regKet')).trim() === '|010011101⟩', 'register: initial ket |010011101⟩');
  await page.click('[data-q="0"]');
  check((await page.textContent('#regKet')).trim() === '|110011101⟩', 'register: clicking q8 flips MSB to |110011101⟩');
  await ctx.close();

  const m = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await m.newPage();
  mp.on('pageerror', (e) => consoleErrors.push('mobile pageerror: ' + e.message));
  await mp.goto(BASE);
  await mp.waitForTimeout(1000);
  await mp.screenshot({ path: `${SHOTS}/preview-mobile.png` });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, 'mobile: no horizontal overflow');
  await m.close();
}

// ---------- B) Live mode: connect wallet + mint 3 ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'en-US' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push('B: ' + m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('B pageerror: ' + e.message));
  await setupLive(page, '0x534e5f4d41494e');
  await page.goto(BASE);
  await page.waitForTimeout(1500);
  check((await page.textContent('#mintedCount')).trim() === '12', 'live: minted count from contract');
  check((await page.textContent('#mintBtnText')).trim() === 'Connect wallet', 'live: needs connect');
  await page.click('#mintBtn');
  await page.waitForSelector('#walletDialog[open]');
  check((await page.textContent('#walletList')).includes('Mock Wallet'), 'wallet discovered via window.starknet_*');
  await page.click('#walletList button');
  await page.waitForTimeout(800);
  check((await page.textContent('#walletBtn')).includes('0x777a'), 'connected account shown');
  check((await page.textContent('#mintBtnText')).trim() === 'Mint 1', 'ready to mint');
  await page.click('#qtyPlus'); await page.click('#qtyPlus');
  check((await page.textContent('#totalText')).trim() === '132 STRK', 'total = 3 x 44');
  await page.screenshot({ path: `${SHOTS}/live-ready.png` });
  await page.click('#mintBtn');
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('Observed'), null, { timeout: 15000 });
  const calls = await page.evaluate(() => window.__walletCalls.filter((c) => c.type === 'wallet_addInvokeTransaction'));
  check(calls.length === 1, 'exactly one invoke transaction');
  const [approve, mintCall] = calls[0].params.calls;
  const expectedApprove = CallData.compile({ spender: NFT, amount: cairo.uint256(PRICE * 3n) });
  check(BigInt(approve.contract_address) === BigInt(STRK) && approve.entry_point === 'approve', 'call 1 = STRK.approve');
  check(approve.calldata.length === 3 && approve.calldata.every((x, i) => BigInt(x) === BigInt(expectedApprove[i])), 'approve calldata matches starknet.js encoding (exact amount)');
  check(BigInt(mintCall.contract_address) === BigInt(NFT) && mintCall.entry_point === 'mint' && mintCall.calldata.length === 1 && BigInt(mintCall.calldata[0]) === 3n, 'call 2 = NFT.mint(3)');
  const status = await page.textContent('#status');
  check(status.includes('#13') && status.includes('#15'), 'minted token ids parsed from receipt: ' + status.trim());
  await page.screenshot({ path: `${SHOTS}/live-success.png` });
  await page.click('#status .linklike');
  await page.waitForFunction(() => document.querySelectorAll('#galGrid .nft-card:not(.skeleton)').length === 3, null, { timeout: 10000 });
  check(await page.evaluate(() => document.getElementById('galMine').classList.contains('is-active')), 'mint success -> "See in gallery" opens the Mine tab');
  await ctx.close();
}

// ---------- C) Wrong network, paused sale, sold out, wallet limit, balance ----------
async function labelFor(chain, opts, label) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, locale: 'en-US' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => consoleErrors.push('C pageerror: ' + e.message));
  await setupLive(page, chain, opts);
  await page.goto(BASE);
  await page.waitForTimeout(1200);
  if ((await page.textContent('#mintBtnText')).trim() === 'Connect wallet') {
    await page.click('#mintBtn');
    await page.click('#walletList button');
    await page.waitForTimeout(800);
  }
  const got = (await page.textContent('#mintBtnText')).trim();
  check(got === label, `state "${label}" (got "${got}")`);
  return { ctx, page };
}
{
  const { ctx, page } = await labelFor('0x534e5f5345504f4c4941', {}, 'Switch to Starknet Mainnet');
  await page.click('#mintBtn');
  await page.waitForTimeout(800);
  const t = (await page.textContent('#mintBtnText')).trim();
  check(t === 'Mint 1', 'after switching network -> Mint 1 (got ' + t + ')');
  await ctx.close();
}
(await labelFor('0x534e5f4d41494e', { sale: 0 }, 'Mint not live yet')).ctx.close();
(await labelFor('0x534e5f4d41494e', { minted: 512n }, 'Fully observed')).ctx.close();
(await labelFor('0x534e5f4d41494e', { mintedByMe: 5 }, 'Wallet limit reached')).ctx.close();
(await labelFor('0x534e5f4d41494e', { balance: 10n ** 18n }, 'Not enough STRK')).ctx.close();
{
  // Near max supply: quantity capped by remaining supply
  const { ctx, page } = await labelFor('0x534e5f4d41494e', { minted: 510n, limit: 0 }, 'Mint 1');
  for (let k = 0; k < 5; k++) await page.click('#qtyPlus', { force: true });
  check((await page.textContent('#qty')).trim() === '2', 'quantity capped by remaining supply');
  await ctx.close();
}

// ---------- D) Gallery ----------
const MAINNET = '0x534e5f4d41494e';
const cardIds = (page) => page.$$eval('#galGrid .nft-card:not(.skeleton)', (els) => els.map((e) => Number(e.dataset.id)));
const waitCards = (page, n) => page.waitForFunction((n) => document.querySelectorAll('#galGrid .nft-card:not(.skeleton)').length === n, n, { timeout: 15000 });
const waitLoaded = (page, n) => page.waitForFunction((n) => document.querySelectorAll('#galGrid .nft-media.loaded').length >= n, n, { timeout: 15000 });
async function galleryPage(opts, ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'en-US', ...ctxOpts });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) consoleErrors.push('D: ' + m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('D pageerror: ' + e.message));
  const o = await setupLive(page, MAINNET, opts);
  await page.goto(BASE + '#gallery');
  return { ctx, page, o };
}

{
  // D1: pre-reveal (hidden), connect, Mine tab, search, sort
  const { ctx, page, o } = await galleryPage({});
  await waitCards(page, 12);
  check(JSON.stringify(await cardIds(page)) === JSON.stringify([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]), 'gallery: 12 minted, newest first');
  check((await page.textContent('#galCount')).trim() === '12 observed', 'gallery: count from contract');
  await page.locator('#gallery').scrollIntoViewIfNeeded();
  await waitLoaded(page, 12);
  const srcs = await page.$$eval('#galGrid .nft-card img', (els) => els.map((e) => e.getAttribute('src')));
  check(srcs.every((u) => u === `https://ipfs.io/ipfs/${CID.hiddenImg}`), 'gallery: hidden image via ipfs:// gateway before reveal');
  check((await page.textContent('.nft-card[data-id="4"] .nft-chip')).trim() === 'Unobserved', 'gallery: hidden chip shows "Unobserved"');
  check(o.stats.batches > 0, `gallery: on-chain reads use JSON-RPC batch (${o.stats.batches} batch, ${o.stats.singles} single)`);
  await page.screenshot({ path: `${SHOTS}/gallery-hidden.png` });

  // "Mine" while disconnected -> wallet dialog
  await page.click('#galMine');
  await page.waitForSelector('#walletDialog[open]');
  check((await page.textContent('#galMsg')).includes('Connect your wallet'), 'gallery: Mine asks to connect first');
  await page.click('#walletList button');
  await waitCards(page, 3);
  check(JSON.stringify(await cardIds(page)) === JSON.stringify([7, 5, 3]), 'gallery: Mine shows exactly the connected wallet tokens');
  check((await page.textContent('#galMineCount')).trim() === '(3)', 'gallery: Mine count (3)');
  await page.click('#galAll');
  await waitCards(page, 12);
  const mine = await page.$$eval('#galGrid .nft-card.is-mine', (els) => els.map((e) => Number(e.dataset.id)).sort((a, b) => a - b));
  check(JSON.stringify(mine) === '[3,5,7]', 'gallery: own cards highlighted');
  check((await page.textContent('.nft-card[data-id="5"] .nft-owner')).trim() === 'You', 'gallery: own card says "You"');
  check((await page.textContent('.nft-card[data-id="6"] .nft-owner')).trim() === '0x0555…0002', 'gallery: other owner shortened');

  await page.fill('#galSearch', '5');
  await waitCards(page, 1);
  check(JSON.stringify(await cardIds(page)) === '[5]', 'gallery: search #5');
  await page.fill('#galSearch', '99');
  await page.waitForFunction(() => document.getElementById('galMsg').textContent.includes('#99'));
  check((await page.locator('#galGrid .nft-card').count()) === 0, 'gallery: unknown id shows a message, no cards');
  await page.fill('#galSearch', '');
  await page.selectOption('#galSort', 'asc');
  await waitCards(page, 12);
  check((await cardIds(page))[0] === 1, 'gallery: sort oldest first');
  await ctx.close();
}

{
  // D2: post-reveal, load more, detail dialog
  const { ctx, page, o } = await galleryPage({ revealed: 1, minted: 30n });
  await waitCards(page, 24);
  check(await page.isVisible('#galMore'), 'gallery: load more visible (24 of 30)');
  await page.locator('#gallery').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.nft-card[data-id="7"] .nft-chip')?.textContent === 'Q-Day', null, { timeout: 15000 });
  check(await page.evaluate(() => document.querySelector('.nft-card[data-id="7"] .nft-chip').classList.contains('legendary')), 'gallery: Q-Day chip is legendary');
  await page.click('#galMore');
  await waitCards(page, 30);
  check(await page.isHidden('#galMore'), 'gallery: load more hidden when all shown');
  await page.click('.nft-card[data-id="7"]');
  await page.waitForSelector('#tokenDialog[open]');
  await page.waitForFunction(() => document.getElementById('tdName').textContent === 'Superposed #7');
  await page.waitForFunction(() => document.querySelector('#tokenDialog .nft-media').classList.contains('loaded'), null, { timeout: 10000 });
  const attrs = await page.$$eval('#tdAttrs .attr', (els) => els.map((e) => [e.querySelector('dt').textContent, e.querySelector('dd').textContent]));
  check(attrs.some(([k, v]) => k === 'Quantum State' && v === 'Q-Day'), 'dialog: shows traits');
  check(attrs.some(([k, v]) => k === 'Basis State' && v === '|000000110⟩'), 'dialog: shows basis state');
  { const ow = (await page.textContent('#tdOwner')).trim(); check(ow === ACCOUNT, 'dialog: shows full owner address (not connected, so no "You")'); }
  check(await page.isHidden('#tdMarket'), 'dialog: no marketplace link when not configured');
  await page.screenshot({ path: `${SHOTS}/gallery-dialog.png` });
  await page.keyboard.press('Escape');
  check(!(await page.evaluate(() => document.getElementById('tokenDialog').open)), 'dialog: closes with Escape');
  await page.evaluate(() => { document.activeElement?.blur(); document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('gallery').scrollIntoView(); });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/gallery-revealed.png` });
  await ctx.close();
}

{
  // D3: RPC without batch support + ipfs.io gateway down
  const { ctx, page, o } = await galleryPage({ batch: false, ipfsDown: true, revealed: 1 });
  await waitCards(page, 12);
  await page.locator('#gallery').scrollIntoViewIfNeeded();
  await waitLoaded(page, 12);
  check(o.stats.singles >= 24, `gallery: falls back to single calls when batch is refused (${o.stats.singles})`);
  const srcs = await page.$$eval('#galGrid .nft-card img', (els) => els.map((e) => e.getAttribute('src')));
  check(srcs.every((u) => u.startsWith('https://dweb.link/ipfs/')), 'gallery: falls back to the 2nd IPFS gateway');
  check((await page.textContent('.nft-card[data-id="5"] .nft-chip')).trim() === STATES[1], 'gallery: metadata loaded through fallback');
  await ctx.close();
}

{
  // D4: malicious metadata (XSS attempt)
  const { ctx, page } = await galleryPage({ revealed: 1, evilToken: 4 });
  await waitCards(page, 12);
  await page.locator('#gallery').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.nft-card[data-id="4"] .nft-media').classList.contains('broken'), null, { timeout: 15000 });
  check(!(await page.getAttribute('.nft-card[data-id="4"] img', 'src')), 'xss: javascript: image never used as src');
  await page.click('.nft-card[data-id="4"]');
  await page.waitForFunction(() => document.getElementById('tdName').textContent.includes('Evil'));
  check((await page.textContent('#tdName')) === '<img src=x onerror="window.__xss=1">Evil', 'xss: name shown as plain text');
  check((await page.textContent('#tdDesc')) === '<script>window.__xss=2</script>', 'xss: description shown as plain text');
  check((await page.locator('#tokenDialog script, #tokenDialog b, #tokenDialog i, #tdName img').count()) === 0, 'xss: no injected elements');
  await page.waitForTimeout(500);
  check(await page.evaluate(() => window.__xss === undefined), 'xss: no script executed');
  await ctx.close();
}

{
  // D5: mobile
  const m = await browser.newContext({ ...devices['iPhone 13'], locale: 'en-US' });
  const page = await m.newPage();
  page.on('pageerror', (e) => consoleErrors.push('D5 pageerror: ' + e.message));
  await setupLive(page, MAINNET, { revealed: 1 });
  await page.goto(BASE + '#gallery');
  await waitCards(page, 12);
  await page.locator('#gallery').scrollIntoViewIfNeeded();
  await waitLoaded(page, 4);
  const cols = await page.evaluate(() => getComputedStyle(document.getElementById('galGrid')).gridTemplateColumns.split(' ').length);
  check(cols === 2, 'mobile: gallery has 2 columns (got ' + cols + ')');
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'mobile: gallery has no horizontal overflow');
  await page.screenshot({ path: `${SHOTS}/gallery-mobile.png` });
  await page.click('.nft-card[data-id="7"]');
  await page.waitForFunction(() => document.getElementById('tdName').textContent === 'Superposed #7');
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'mobile: dialog has no horizontal overflow');
  await page.waitForFunction(() => document.querySelector('#tokenDialog .nft-media').classList.contains('loaded'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/gallery-mobile-dialog.png` });
  await m.close();
}

await browser.close();
server.close();
console.log('console errors:', consoleErrors.length ? consoleErrors : 'none');
console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);

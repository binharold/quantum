// End-to-end site test suite: mock Starknet JSON-RPC + mock wallet provider.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { CallData, cairo, hash } from 'starknet';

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

async function setupLive(page, chain, opts) {
  const o = { minted: 12n, supply: 512n, sale: 1, limit: 5, mintedByMe: 0, balance: 1000n * 10n ** 18n, revealed: 0, ...opts };
  await page.route('**/config.js', (route) => route.fulfill({ contentType: 'text/javascript', body: liveConfig() }));
  let receiptCalls = 0;
  await page.route('https://rpc.test/**', async (route) => {
    const body = JSON.parse(route.request().postData());
    let result, error;
    if (body.method === 'starknet_call') {
      const { contract_address, entry_point_selector, calldata } = body.params.request;
      if (BigInt(entry_point_selector) === BigInt(SEL.mint_info)) {
        result = [hex(o.minted), '0x0', hex(o.supply), '0x0', hex(PRICE & ((1n << 128n) - 1n)), hex(PRICE >> 128n), STRK, hex(o.sale), hex(o.limit), hex(o.revealed)];
      } else if (BigInt(entry_point_selector) === BigInt(SEL.minted_by)) {
        check(BigInt(calldata[0]) === BigInt(ACCOUNT), 'minted_by called with connected account');
        result = [hex(o.mintedByMe)];
      } else if (BigInt(entry_point_selector) === BigInt(SEL.balance_of)) {
        check(BigInt(contract_address) === BigInt(STRK), 'balance_of called on payment token');
        result = [hex(o.balance & ((1n << 128n) - 1n)), hex(o.balance >> 128n)];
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
    await route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ jsonrpc: '2.0', id: body.id, ...(error ? { error } : { result }) }) });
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

await browser.close();
server.close();
console.log('console errors:', consoleErrors.length ? consoleErrors : 'none');
console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);

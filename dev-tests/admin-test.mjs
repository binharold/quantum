// End-to-end admin panel test suite: mock RPC + mock wallet; compares calldata against starknet.js.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { CallData, cairo, hash, byteArray } from 'starknet';

const SITE = new URL('../site', import.meta.url).pathname.replace(/\/$/, '');
const SHOTS = new URL('./shots', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const pn = new URL(req.url, 'http://x').pathname;
  const p = path.join(SITE, decodeURIComponent(pn === '/' ? '/index.html' : pn));
  if (!p.startsWith(SITE) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/admin.html`;

const NFT = '0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcd';
const STRK = '0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d';
const OWNER = '0x0777aaa000000000000000000000000000000000000000000000000000000001';
const OTHER = '0x0555bbb000000000000000000000000000000000000000000000000000000002';
const hex = (n) => '0x' + BigInt(n).toString(16);
const S = (n) => BigInt(hash.getSelectorFromName(n));
const PRICE = 44n * 10n ** 18n;

let failures = 0;
const check = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failures++; };
const eqCalldata = (a, b) => a.length === b.length && a.every((x, i) => BigInt(x) === BigInt(b[i]));

const config = fs.readFileSync(path.join(SITE, 'config.js'), 'utf8')
  .replace('contractAddress: ""', `contractAddress: "${NFT}"`)
  .replace(/mainnet: \[[^\]]*\]/, 'mainnet: ["https://rpc.test/mainnet"]');

async function open(account, { frozen = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', (d) => { page.__dialogs = (page.__dialogs || 0) + 1; d.accept(); });
  await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: config }));
  await page.route('https://rpc.test/**', async (route) => {
    const body = JSON.parse(route.request().postData());
    let result;
    if (body.method === 'starknet_call') {
      const sel = BigInt(body.params.request.entry_point_selector);
      if (sel === S('owner')) result = [OWNER];
      else if (sel === S('mint_info')) result = [hex(40), '0x0', hex(512), '0x0', hex(PRICE), '0x0', STRK, '0x0', '0x5', '0x0'];
      else if (sel === S('treasury')) result = [OWNER];
      else if (sel === S('is_metadata_frozen')) result = [hex(frozen)];
      else if (sel === S('royalty_info')) result = [OWNER, hex(500), '0x0'];
    } else if (body.method === 'starknet_getTransactionReceipt') {
      result = { execution_status: 'SUCCEEDED', finality_status: 'ACCEPTED_ON_L2', events: [] };
    }
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id: body.id, result }) });
  });
  await page.addInitScript(({ account }) => {
    window.__walletCalls = [];
    window.starknet_mock = {
      id: 'mock', name: 'Mock Wallet', version: '1', icon: '',
      async request(req) {
        window.__walletCalls.push(JSON.parse(JSON.stringify(req)));
        if (req.type === 'wallet_requestAccounts') return [account];
        if (req.type === 'wallet_requestChainId') return '0x534e5f4d41494e';
        if (req.type === 'wallet_addInvokeTransaction') return { transaction_hash: '0xabc' };
        throw new Error('unsupported');
      },
      on() {}, off() {},
    };
  }, { account });
  await page.goto(BASE);
  await page.waitForTimeout(800);
  return { ctx, page };
}

const lastInvoke = (page) => page.evaluate(() => {
  const c = window.__walletCalls.filter((x) => x.type === 'wallet_addInvokeTransaction');
  return c.length ? c[c.length - 1].params.calls : null;
});
const invokeCount = (page) => page.evaluate(() => window.__walletCalls.filter((x) => x.type === 'wallet_addInvokeTransaction').length);

async function act(page, act, fills = {}) {
  for (const [id, v] of Object.entries(fills)) await page.fill('#' + id, v);
  const before = await invokeCount(page);
  await page.click(`[data-act="${act}"]`);
  await page.waitForTimeout(400);
  const after = await invokeCount(page);
  return { sent: after > before, calls: after > before ? await lastInvoke(page) : null, status: (await page.textContent('#status')).trim() };
}

const errors = [];
const browser = await chromium.launch();

// ---------- Owner wallet ----------
{
  const { ctx, page } = await open(OWNER);
  check((await page.textContent('#vSupply')).trim() === '40 / 512', 'reads mint_info');
  check((await page.textContent('#vPrice')).startsWith('44 STRK'), 'price shown');
  check((await page.textContent('#vRoyalty')).startsWith('5%'), 'royalty 5% shown');
  check((await page.textContent('#vOwner')).trim() === hex(OWNER), 'owner shown');
  await page.click('#connectBtn');
  await page.waitForTimeout(300);
  check((await page.textContent('#vAccount')).trim() === hex(OWNER), 'connected');
  check(await page.isHidden('#ownerWarn'), 'no owner warning for owner');
  await page.screenshot({ path: `${SHOTS}/admin-desktop.png`, fullPage: true });

  let r = await act(page, 'saleOn');
  check(r.sent && r.calls[0].entry_point === 'set_sale_active' && eqCalldata(r.calls[0].calldata, ['0x1']), 'saleOn -> set_sale_active(true)');
  check(r.status.includes('Done'), 'success status after receipt: ' + r.status);
  r = await act(page, 'saleOff');
  check(r.sent && eqCalldata(r.calls[0].calldata, ['0x0']), 'saleOff -> set_sale_active(false)');

  r = await act(page, 'price', { inPrice: '44.5' });
  check(r.sent && r.calls[0].entry_point === 'set_mint_price' && eqCalldata(r.calls[0].calldata, CallData.compile([cairo.uint256(445n * 10n ** 17n)])), 'price 44.5 -> u256 calldata matches starknet.js');
  r = await act(page, 'price', { inPrice: '1e5' });
  check(!r.sent && r.status.includes('Invalid'), 'price rejects "1e5"');
  r = await act(page, 'price', { inPrice: '0' });
  check(r.sent && eqCalldata(r.calls[0].calldata, ['0x0', '0x0']), 'price 0 (free mint) allowed');

  r = await act(page, 'limit', { inLimit: '3' });
  check(r.sent && r.calls[0].entry_point === 'set_max_per_wallet' && eqCalldata(r.calls[0].calldata, ['0x3']), 'limit 3');
  r = await act(page, 'limit', { inLimit: '-1' });
  check(!r.sent, 'limit rejects negative');

  r = await act(page, 'ownerMint', { inMintTo: OTHER, inMintQty: '25' });
  check(r.sent && r.calls[0].entry_point === 'owner_mint' && eqCalldata(r.calls[0].calldata, [OTHER, '0x19']), 'owner_mint(other, 25)');
  r = await act(page, 'ownerMint', { inMintTo: OTHER, inMintQty: '101' });
  check(!r.sent, 'owner_mint rejects > 100');
  r = await act(page, 'ownerMint', { inMintTo: '0x0', inMintQty: '1' });
  check(!r.sent, 'owner_mint rejects zero address');
  r = await act(page, 'ownerMint', { inMintTo: '0x' + 'f'.repeat(64), inMintQty: '1' });
  check(!r.sent, 'owner_mint rejects out-of-range address');

  const drop = [OTHER, '0x123', '0xabc'];
  r = await act(page, 'airdrop', { inAirdrop: drop.join('\n') + '\n' });
  check(r.sent && r.calls[0].entry_point === 'airdrop' && eqCalldata(r.calls[0].calldata, CallData.compile([drop])), 'airdrop calldata = Span encoding from starknet.js');
  r = await act(page, 'airdrop', { inAirdrop: `${OTHER}\n0x123\n0x0123` });
  check(!r.sent && r.status.includes('Duplicate'), 'airdrop rejects duplicates (0x123 == 0x0123)');
  r = await act(page, 'airdrop', { inAirdrop: Array.from({ length: 101 }, (_, k) => hex(k + 1)).join('\n') });
  check(!r.sent && r.status.includes('100'), 'airdrop rejects > 100 recipients');
  r = await act(page, 'airdrop', { inAirdrop: '0x1, hello' });
  check(!r.sent, 'airdrop rejects garbage line');

  const uris = [
    'ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi/',
    'ipfs://Qm/',
    'https://example.com/meta/abcdefghij/',            // 37
    'ipfs://' + 'a'.repeat(23) + '/',                   // exactly 31 bytes
    'ipfs://' + 'b'.repeat(54) + '/',                   // exactly 62 bytes
  ];
  for (const u of uris) {
    r = await act(page, 'reveal', { inBase: u });
    const exp = CallData.compile([byteArray.byteArrayFromString(u)]);
    check(r.sent && r.calls[0].entry_point === 'reveal' && eqCalldata(r.calls[0].calldata, exp), `reveal ByteArray matches starknet.js (len ${u.length})`);
  }
  r = await act(page, 'reveal', { inBase: 'ipfs://bafy' });
  check(!r.sent && r.status.includes('/'), 'reveal rejects missing trailing slash');
  r = await act(page, 'reveal', { inBase: 'ipfs://bafyğ/' });
  check(!r.sent && r.status.includes('ASCII'), 'reveal rejects non-ASCII');
  r = await act(page, 'reveal', { inBase: 'javascript:alert(1)/' });
  check(!r.sent, 'reveal rejects other schemes');

  r = await act(page, 'hidden', { inHidden: 'ipfs://bafyhidden' });
  check(r.sent && r.calls[0].entry_point === 'set_unrevealed_uri' && eqCalldata(r.calls[0].calldata, CallData.compile([byteArray.byteArrayFromString('ipfs://bafyhidden')])), 'set_unrevealed_uri ByteArray');
  r = await act(page, 'hidden', { inHidden: 'ipfs://bafyhidden/' });
  check(!r.sent, 'hidden uri must not end with /');

  r = await act(page, 'treasury', { inTreasury: OTHER });
  check(r.sent && r.calls[0].entry_point === 'set_treasury' && eqCalldata(r.calls[0].calldata, [OTHER]), 'set_treasury');
  r = await act(page, 'treasury', { inTreasury: NFT });
  check(!r.sent, 'treasury cannot be the NFT contract');
  r = await act(page, 'treasury', { inTreasury: STRK });
  check(!r.sent, 'treasury cannot be the STRK contract');

  r = await act(page, 'supply', { inSupply: '400' });
  check(r.sent && r.calls[0].entry_point === 'reduce_max_supply' && eqCalldata(r.calls[0].calldata, CallData.compile([cairo.uint256(400)])), 'reduce_max_supply(400)');
  r = await act(page, 'supply', { inSupply: '600' });
  check(!r.sent, 'supply cannot increase');
  r = await act(page, 'supply', { inSupply: '39' });
  check(!r.sent, 'supply cannot go below minted');

  r = await act(page, 'royalty', { inRoyaltyTo: OWNER, inRoyalty: '2.5' });
  check(r.sent && r.calls[0].entry_point === 'set_default_royalty' && eqCalldata(r.calls[0].calldata, [OWNER, '0xfa']), 'royalty 2.5% -> 250 bps');
  r = await act(page, 'royalty', { inRoyaltyTo: OWNER, inRoyalty: '15' });
  check(!r.sent, 'royalty > 10% rejected');

  page.__dialogs = 0;
  r = await act(page, 'freeze');
  check(r.sent && r.calls[0].entry_point === 'freeze_metadata' && r.calls[0].calldata.length === 0 && page.__dialogs === 2, 'freeze asks twice then sends');
  for (const c of [r.calls[0]]) check(BigInt(c.contract_address) === BigInt(NFT), 'calls target the NFT contract');
  await ctx.close();
}

// ---------- Non-owner wallet ----------
{
  const { ctx, page } = await open(OTHER);
  await page.click('#connectBtn');
  await page.waitForTimeout(300);
  check(await page.isVisible('#ownerWarn'), 'non-owner warning visible');
  const r = await act(page, 'saleOn');
  check(!r.sent && r.status.includes('not the contract owner'), 'non-owner: nothing sent');
  await ctx.close();
}

// ---------- Frozen metadata ----------
{
  const { ctx, page } = await open(OWNER, { frozen: 1 });
  await page.click('#connectBtn');
  await page.waitForTimeout(300);
  const r = await act(page, 'reveal', { inBase: 'ipfs://x/' });
  check(!r.sent && r.status.includes('frozen'), 'frozen: reveal blocked in UI');
  await ctx.close();
}

// ---------- Mobile ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.waitForTimeout(500);
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'admin mobile: no horizontal overflow');
  await page.screenshot({ path: `${SHOTS}/admin-mobile.png` });
  await ctx.close();
}

await browser.close();
server.close();
console.log('errors:', errors.length ? errors : 'none');
console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL ADMIN CHECKS PASSED');
process.exit(failures ? 1 : 0);

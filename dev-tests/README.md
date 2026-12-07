# Site E2E Tests (optional)

End-to-end Playwright test suite for the mint site and owner admin panel using a mock Starknet wallet + mock JSON-RPC, cross-checking generated calldata against `starknet.js`. Not required for static deployment.

```bash
cd dev-tests && npm init -y && npm i starknet@10 playwright && npx playwright install chromium
node site-test.mjs
node admin-test.mjs
```

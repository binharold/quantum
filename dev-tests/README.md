# Site testleri (isteğe bağlı)

Mint sitesini ve yönetim panelini sahte cüzdan + sahte RPC ile uçtan uca test eder ve
üretilen işlem verisini starknet.js ile karşılaştırır. Siteyi yayınlamak için GEREKMEZ.

```bash
cd dev-tests && npm init -y && npm i starknet@10 playwright && npx playwright install chromium
node site-test.mjs
node admin-test.mjs
```

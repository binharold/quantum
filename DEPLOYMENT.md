# SUPERPOSED — Step-by-Step Deployment Guide

Everything needed to launch the **SUPERPOSED (`QBIT`)** Starknet NFT collection is included in this repository:
Cairo smart contract, live mint frontend with on-chain gallery (`https://binharold.github.io/quantum/`), owner admin panel, and artwork/metadata tools.

**Sale model:** everyone, the owner included, mints from the site by paying STRK. There is no whitelist, launchpad, team reserve, free mint or airdrop. The contract enforces this: it has no free-mint function and the price can never be 0.

> **Important note:** The Cairo contract has not yet been compiled inside the sandbox environment because `scarb` / `snforge` were not installed there. The implementation strictly follows OpenZeppelin Contracts for Cairo v4.0.1 patterns. **As your first step**, run `scarb build` and `snforge test` locally in `contract/`, then test the complete flow on Starknet Sepolia before deploying to mainnet.

---

## 0. Repository Structure

```text
quantum/
├── README.md              <- overview & live GitHub Pages links
├── DEPLOYMENT.md          <- this guide
├── RESEARCH.md            <- market research, 512 x 44 STRK analysis, marketing plan & risks
├── contract/              <- Cairo smart contract
│   ├── Scarb.toml
│   ├── .tool-versions     <- pins Scarb 2.18.0 and Starknet Foundry 0.64.0
│   ├── src/quantum_nft.cairo   <- main ERC-721 + ERC-2981 contract
│   ├── src/mocks.cairo         <- mock STRK ERC-20 used only in snforge tests
│   └── tests/test_quantum_nft.cairo  <- 36 snforge tests
├── metadata/
│   ├── collection.json    <- name, description, traits, rarity weights, prompt template
│   ├── generate.py        <- plan / provenance / hidden / metadata CLI
│   └── out/               <- plan.csv, prompts.txt (512 prompts), rarity.md
├── site/
│   ├── index.html, style.css, app.js   <- mint site + live gallery (served at https://binharold.github.io/quantum/)
│   ├── admin.html, admin.css, admin.js <- owner admin panel
│   ├── config.js          <- edit ONLY this file to wire your deployed contract
│   ├── assets/            <- self-hosted fonts, specimen renders, SVG icon
│   ├── _headers           <- Netlify security headers
│   └── vercel.json        <- Vercel security headers
├── previews/              <- UI screenshots (desktop, mint success, mobile, admin, gallery)
└── dev-tests/             <- optional automated Playwright + starknet.js E2E tests
```

## Quick Launch Checklist

| # | Step | Where |
|---|---|---|
| 1 | Install toolchain, compile, run tests | local terminal |
| 2 | Create a separate low-balance deployer account | `sncast` |
| 3 | Generate 512 artworks + 1 hidden image | AI image tool + `prompts.txt` |
| 4 | Compute & publish provenance hash | `generate.py provenance` |
| 5 | Pin pre-reveal image & hidden JSON on IPFS | Pinata / Filebase |
| 6 | Deploy & end-to-end test on **Sepolia** | `sncast` + site + admin panel |
| 7 | Deploy to Mainnet & verify on Voyager | `sncast` |
| 8 | Point `site/config.js` to mainnet contract & push | GitHub Pages / Netlify / Vercel |
| 9 | Open the public sale | `admin.html` |
| 10 | Fair block-hash reveal & permanent metadata freeze | `generate.py metadata` + `admin.html` |

---

## 1. Install Toolchain, Build & Test

On macOS, Linux, or Windows **WSL** (Ubuntu):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.starkup.sh | sh
```

Open a new terminal. `contract/.tool-versions` pins Scarb 2.18.0 and Starknet Foundry 0.64.0 via `asdf`:

```bash
asdf install scarb 2.18.0
asdf install starknet-foundry 0.64.0
```

Then compile and execute the Cairo test suite:

```bash
cd contract
scarb build
snforge test
```

The first build downloads OpenZeppelin dependencies and can take a few minutes. Expect `36 passed`; do not continue until every test passes.

## 2. Deployer Account (Separate from Owner Wallet)

Your main wallet (**Ready X** or **Braavos**) will be passed as the contract **owner** and **treasury**. Keep deployment separate using a fresh `sncast` account funded only with gas fees so your main private key never touches disk or CLI history. The deployer account holds **zero privileges** on the contract.

First on Sepolia testnet:

```bash
sncast account create --network sepolia --name deployer
```

Send test STRK from the faucet (`https://starknet-faucet.vercel.app`) to the printed address, then deploy the account:

```bash
sncast account deploy --network sepolia --name deployer
```

Repeat for mainnet with `--network mainnet --name deployer-main`, funding it with a few STRK for declaration/deployment gas and returning any surplus to your main wallet afterward.

## 3. Generate the 512 Artworks

```bash
cd metadata
python3 generate.py plan
```

This generates (already pre-generated in `metadata/out/`):
- `out/plan.csv`: 512 strictly unique trait combinations.
- `out/prompts.txt`: 512 English prompts matching `collection.json`.
- `out/rarity.md`: calibrated trait count and share breakdown.

Workflow:
- Generate each line `N` at `1:1` (`1024×1024`) and save as `metadata/images/1.png` ... `512.png`.
- Also generate one **pre-reveal superposition image** (e.g. an uncollapsed sphere) saved as `hidden.png` **outside** `metadata/images/`.
- Confirm your AI tool's paid plan grants commercial usage rights.

To adjust supply or rarity weights, update `collection.json` and re-run `python3 generate.py plan`.

## 4. Compute & Publish Provenance

Once all 512 images are finalized:

```bash
python3 generate.py provenance --images-dir images
```

Pin the combined SHA-256 hash on X / Discord **before** minting starts, and do not modify any image after publishing it.

## 5. Pin Hidden Pre-Reveal JSON to IPFS

1. Upload `hidden.png` to Pinata (`https://pinata.cloud`) or Filebase (`https://filebase.com`) as a single file and copy its CID (`bafy...`).
2. Generate `out/hidden.json`:
   ```bash
   python3 generate.py hidden --image-cid <HIDDEN_PNG_CID>
   ```
3. Upload `out/hidden.json` as a single file and copy its CID. Pass `ipfs://<HIDDEN_JSON_CID>` as `unrevealed_uri`.

> **Do NOT upload the 512 images or final metadata before reveal.** Pinata's free tier caps at 500 files, so use **Filebase** (5 GB free, CAR/folder uploads) or Pinata's paid plan for the reveal folder.

## 6. Test End-to-End on Starknet Sepolia (Do Not Skip)

Inside `contract/`:

```bash
sncast --account deployer deploy --network sepolia --contract-name QuantumNFT --arguments '0xYOUR_MAIN_WALLET, "Superposed", "QBIT", "ipfs://HIDDEN_JSON_CID", 512_u256, 44000000000000000000_u256, 0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d, 5_u32'
```

| # | Argument | Purpose |
|---|---|---|
| 1 | `0xYOUR_MAIN_WALLET` | Ready X / Braavos address (contract owner & treasury). |
| 2 | `"Superposed"` | Collection name |
| 3 | `"QBIT"` | Token symbol |
| 4 | `"ipfs://HIDDEN_JSON_CID"` | Pre-reveal JSON URI from Step 5 |
| 5 | `512_u256` | Max supply. **Can only be reduced later, never increased.** |
| 6 | `44000000000000000000_u256` | Mint price: `44 STRK` (18 decimals). Editable via admin panel, but **never 0**. |
| 7 | `0x04718f…938d` | Official STRK ERC-20 address (identical on Mainnet & Sepolia). |
| 8 | `5_u32` | Per-wallet cap (`0` = unlimited). Editable via admin panel. |

Copy the deployed **Contract Address**, set `network: "sepolia"` and `contractAddress` in `site/config.js`, and verify locally:

```bash
cd site
python3 -m http.server 8080
```

Open `http://localhost:8080` and `http://localhost:8080/admin.html` with your wallet switched to **Sepolia** and verify:
- Try to mint while the sale is closed: it must fail, for the owner wallet too.
- Open sale in admin panel -> mint 1 and 3 NFTs -> confirm STRK arrives at treasury.
- Hit the per-wallet limit (`5`).
- Update the price, then try to set it to `0`: both the panel and the contract must refuse.
- Check the **gallery**: your mints appear, the **Mine** tab shows only your tokens, clicking a card opens the detail window.
- Run a mock folder `reveal` and watch the gallery switch to the revealed art. Do **not** freeze on Sepolia if you want to reuse the test contract.

## 7. Mainnet Deployment & Voyager Verification

Deploy to mainnet using `--account deployer-main --network mainnet`:

```bash
sncast --account deployer-main deploy --network mainnet --contract-name QuantumNFT --arguments '0xYOUR_MAIN_WALLET, "Superposed", "QBIT", "ipfs://HIDDEN_JSON_CID", 512_u256, 44000000000000000000_u256, 0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d, 5_u32'
```

Verify the contract source on Voyager using the `class_hash` from the deploy output:

```bash
sncast verify --class-hash <CLASS_HASH> --contract-name QuantumNFT --verifier voyager --network mainnet
```

Double-check on Voyager's **Read** tab: `owner`, `treasury`, and `mint_info`.

## 8. Publish the Frontend

Edit `site/config.js`:
- `network: "mainnet"`
- `contractAddress`: deployed mainnet address
- `mintStartsAt`: optional UTC launch timestamp
- `links`: X / Discord / marketplace URLs
- `ipfsGateways` (gallery): IPFS gateways tried in order for metadata and art. If Pinata / Filebase gives you a dedicated gateway, put it **first**; the gallery loads much faster.
- `tokenUrlTemplate` (gallery, optional): adds a "View on marketplace" button to the token detail window, e.g. `https://marketplace.example/asset/{contract}/{id}`. Leave empty to hide it.
- Optional: prepend an Alchemy / Infura / Chainstack Starknet RPC URL to `rpcUrls.mainnet` for higher reliability.

Push to `main` (GitHub Pages automatically deploys `site/` to `https://binharold.github.io/quantum/`) or deploy `site/` via **Netlify Drop** (`_headers`) or **Vercel** (`vercel.json`).

## 9. Mint Day Operations

Open `https://binharold.github.io/quantum/admin.html` with your owner wallet:
1. **Open public sale.** From now on anyone can mint from the site by paying STRK.
2. At the end of the **72h Observation Window**, either lower the price (never to 0) or permanently close unminted supply via **Reduce supply** (`reduce_max_supply`).

> There is no team reserve or giveaway path. If you want tokens yourself, mint them on the site like everyone else; to gift one, transfer it from your wallet afterwards.

**How the gallery works:** no server or database. The site reads each minted token's owner and URI straight from Starknet and loads metadata/art from IPFS. Before the mint opens it shows a short notice; before reveal every card shows the hidden artwork; after `reveal` the real art and traits appear on their own.

## 10. Provably Fair Reveal

1. Announce a future Starknet block number `N` (1–2 hours ahead) as the shuffle seed.
2. Close sale and, if anything is left unsold, reduce supply to the minted count.
3. Upload the `metadata/images/` **folder** to IPFS -> `IMAGES_CID`.
4. Once block `N` is mined on Voyager, copy its block hash and run:
   ```bash
   python3 generate.py metadata --image-cid <IMAGES_CID> --seed 0xBLOCK_HASH --images-dir images
   ```
5. Upload `metadata/out/metadata/` as a **folder** -> `META_CID` and verify `https://ipfs.io/ipfs/<META_CID>/1` loads in a browser.
6. In `admin.html`, call **Reveal collection** with `ipfs://<META_CID>/` (**trailing `/` is mandatory**).
7. Verify artwork on **Element**, **Pyramid**, and **Flex**, then execute **PERMANENTLY freeze metadata** (`freeze_metadata`).
8. Publish `out/reveal_map.csv`, the seed block hash, and the provenance hash so anyone can independently audit the shuffle.

---

## Security Rules & Guarantees

- **Never share seed phrases or private keys.** Support DMs asking you to connect elsewhere are scams.
- **`renounce_ownership` is intentionally omitted from `admin.html`** so you never accidentally brick admin controls.
- **Two-step ownership transfer** (`transfer_ownership` -> `accept_ownership`) prevents accidental transfer to a typo address.
- **Never point `treasury` to an exchange deposit address.** Both the contract and admin UI reject the NFT contract and STRK contract as treasury.
- **No free-mint path:** every mint pays price × quantity in STRK, the owner included; the price can never be 0; nobody can mint while the sale is closed.
- **Contract invariants:** supply can only decrease; STRK routes directly to treasury on every mint; frontend requests exact-amount `approve` only; contract is non-upgradeable; `mint` (not `safe_mint`) eliminates reentrancy callbacks; metadata can be permanently frozen post-reveal.

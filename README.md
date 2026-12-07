# SUPERPOSED — Quantum × Starknet NFT Collection (`QBIT`)

**512 (`2⁹`) quantum entities living natively on Starknet.** Every token represents a unique 9-qubit computational basis state (`|000000000⟩` through `|111111111⟩`) secured by hash-based STARK validity proofs and a non-upgradeable Cairo ERC-721 contract.

- **Live Mint Site:** [https://binharold.github.io/quantum/](https://binharold.github.io/quantum/)
- **Owner Admin Panel:** [https://binharold.github.io/quantum/admin.html](https://binharold.github.io/quantum/admin.html)
- **Guides:** [DEPLOYMENT.md](DEPLOYMENT.md) (step-by-step launch) · [RESEARCH.md](RESEARCH.md) (tokenomics, market research & security)

![SUPERPOSED Mint Site](previews/1-homepage.png)

## Collection Highlights

- **9-Qubit Register (`512 = 2⁹` Supply):** Every minted token corresponds to a deterministic 9-bit eigenstate (`|010011101⟩`) with 7 calibrated Quantum State tiers (`|0⟩ Ground` 30.1% down to 5 sovereign `Q-Day` tokens at 1.0% and 13 mirrored `Φ⁺ Bell State` pairs).
- **Open Public Mint, STRK Only:** Everyone, the team included, mints from this site at the same price. No whitelist, no launchpad, no team reserve, no free mint, no airdrop. The contract enforces it: there is no free-mint function and the price can never be set to 0.
- **Starknet Native UX (`44 STRK`, Max `5` per Wallet):** Auto-discovers **Ready X** (formerly Argent X) and **Braavos** via the Starknet Wallet API and batches exact-amount `approve` + `mint` into a single atomic multicall—zero unlimited token allowances.
- **Immutable Cairo Contract (OpenZeppelin v4.0.1):** Non-upgradeable ERC-721 + ERC-2981 (5% royalty) + Two-Step Ownable. Payments route straight to treasury (zero pooled contract funds), `reduce_max_supply` supports a **72h Observation Window** collapse (supply can never increase), and `freeze_metadata` locks revealed URIs permanently.
- **Provably Fair Reveal:** Published SHA-256 provenance pre-mint (`generate.py provenance`), pre-announced future Starknet block-hash shuffle (`generate.py metadata`), and EIP-4906 marketplace refresh signals for **Element**, **Pyramid**, and **Flex**.
- **Live On-Chain Gallery:** Every minted token is read straight from Starknet (`owner_of`, `token_uri`) with JSON-RPC batching and its metadata/art from IPFS with gateway failover. Search by `#`, newest/oldest sort, a **Mine** tab for the connected wallet, paging, rarity chips and a detail window. No server, no database.
- **Zero-Dependency Strict-CSP Frontend:** Pure HTML/CSS/JS with self-hosted variable `.woff2` fonts (`font-src 'self'`), zero `innerHTML`, multi-RPC failover, interactive **Specimen Inspector**, and an interactive **9-Qubit Quantum Register** simulator.

## Repository Structure

| Path | Description |
|---|---|
| `contract/` | Cairo smart contract (`QuantumNFT`), OpenZeppelin 4.0.1 dependencies, and `snforge` test suite |
| `site/` | Zero-dependency mint dApp (`index.html`), owner admin panel (`admin.html`), and single-file `config.js` |
| `metadata/` | Trait weights (`collection.json`), Python CLI (`generate.py`), 512 unique prompts, and rarity breakdown (`out/rarity.md`) |
| `previews/` | Desktop, live mint success, mobile, owner panel and gallery screenshots |
| `dev-tests/` | Optional Playwright + `starknet.js` end-to-end tests with mock wallet and JSON-RPC |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Complete testnet-to-mainnet deployment, IPFS reveal, and security checklist |
| [RESEARCH.md](RESEARCH.md) | Post-quantum Starknet thesis, pricing/supply analysis, marketing schedule, and risk notes |

## Quick Start

### 1. Preview the Mint Site Locally

```bash
cd site
python3 -m http.server 8080
```

Configure `site/config.js` (`network`, `contractAddress`, `mintStartsAt`, `marketplaceUrl`, `links`, and for the gallery `ipfsGateways` / `tokenUrlTemplate`) when your contract is deployed.

### 2. Build & Test the Cairo Contract

```bash
cd contract
scarb build
snforge test
```

### 3. Generate Metadata & Provenance

```bash
cd metadata
python3 generate.py plan
python3 generate.py provenance --images-dir images
python3 generate.py hidden --image-cid <HIDDEN_IMAGE_CID>
python3 generate.py metadata --image-cid <IMAGES_FOLDER_CID> --seed 0xBLOCK_HASH
```

### 4. Run End-to-End Frontend & Admin Tests

```bash
cd dev-tests
npm init -y && npm i starknet@10 playwright && npx playwright install chromium
node site-test.mjs
node admin-test.mjs
```

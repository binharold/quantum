# SUPERPOSED: Market Research, Tokenomics & Launch Plan

*Research snapshot: December 2026.*

## 1. Executive Summary

- **Recommended spec: 512 supply, 44 STRK per mint, max 5 per wallet.** Because 512 = 2⁹, every token corresponds to a basis state of a 9-qubit quantum register (e.g. `|010011101⟩`)—tying supply directly to the quantum narrative.
- **Strong Starknet timing:** In December 2026 StarkWare unveiled plans for a post-quantum Layer 1 backed by STRK (~93.52% governance support), driving sharp community interest around "Quantum × Starknet".
- **Core risk:** Overall NFT liquidity remains selective and the Starknet NFT ecosystem is niche. Building 1,000–1,500 genuinely engaged followers *before* opening mint matters far more than raw supply.
- **72h Observation Window mechanic:** Mint stays open for 72 hours. Any unminted entities "collapse unobserved" via `reduce_max_supply`, turning supply discipline into an authentic on-chain narrative.

## 2. Market Research

### 2.1 Broader NFT Market
- Ethereum monthly NFT volume sits well below 2022 highs while recovering from 2024 lows, with trading heavily concentrated in flagship collections.
- Best practices for independent collections: keep supply tight, cultivate a community 4–8 weeks pre-mint targeting 2–3× supply in active followers, and run a Sepolia testnet rehearsal first.

### 2.2 Starknet NFT Ecosystem
- Active Starknet marketplaces: **Element** (multi-chain with Starknet support), **Pyramid** (Starknet-native with permissionless launchpad), and **Flex**.
- Core buyer demographic: STRK holders, Starknet ecosystem participants, and post-quantum cryptography enthusiasts.
- Wallets: **Ready X** (formerly Argent X) and **Braavos**. The frontend auto-discovers any wallet implementing the Starknet Wallet API (`window.starknet_*`). On mobile, users open the dApp inside the wallet's built-in browser.

### 2.3 Post-Quantum Starknet Context
- **Hash-based STARK proofs:** Starknet validity proofs rely on collision-resistant hashes with zero trusted setup rather than elliptic-curve pairings.
- **Native Account Abstraction:** Every Starknet account is a smart contract capable of adopting modular post-quantum signature verification (such as Falcon-512 demos already showcased on Starknet) along StarkWare's 2027 post-quantum roadmap.
- **Honest framing:** Because full post-quantum account migration across mainnet is still on the 2027 roadmap, the site avoids overclaiming "100% quantum-proof today" and accurately states *"built for the post-quantum era"*.

## 3. Supply & Pricing Analysis

Modeling two STRK reference prices (`$0.045` and `$0.069`) at full sell-out:

| Option | Supply | Mint Price | Total STRK | At $0.045 | At $0.069 | Notes |
|---|---:|---:|---:|---:|---:|---|
| **Recommended** | **512** | **44** | **22,528** | **~$1,014** | **~$1,554** | 2⁹ narrative + realistic sell-out target |
| Alternative | 555 | 44 | 24,420 | ~$1,099 | ~$1,685 | +8% cap, +8% harder to sell out |
| Tight & higher | 256 | 88 | 22,528 | ~$1,014 | ~$1,554 | 2⁸; safest if initial community is small |
| Large & cheap | 1024 | 22 | 22,528 | ~$1,014 | ~$1,554 | Harder to clear on a niche L2 |

- **Why 44 STRK?** Around $2–$3 impulse territory, optimizing for full sell-out and healthy secondary trading + 5% ERC-2981 royalties.
- **Open public mint only:** no whitelist, launchpad, team reserve, free mint or airdrop. Everyone pays the same STRK price on the project's own site; the contract has no free-mint function and the price can never be 0, so not even the owner can mint around the sale. This removes the usual "the team sniped the rares" suspicion and is a strong launch message.
- **Parameters:** max 5 per wallet, max 20 per tx, adjustable STRK price in `admin.html`, optional 72h Observation Window collapse via `reduce_max_supply`.

## 4. Concept: SUPERPOSED

- **Lore:** When Q-Day arrives, elliptic-curve chains wake up exposed while Starknet's hash-based proofs hold steady. From that transition emerge 512 entities across a 9-qubit register; holders are **Observers**.
- **Pre-reveal vs. Reveal:** All tokens render the shared unobserved superposition artifact until reveal, then simultaneously resolve using a pre-announced future Starknet block hash as the shuffle seed.
- **Traits (`metadata/collection.json`):** `Quantum State` (7 tiers: `|0⟩ Ground` 30.1%, `|1⟩ Excited` 25.0%, `|+⟩ Superposition` 18.0%, `|−⟩ Phase Flip` 11.9%, `|ψ⟩ Entangled` 9.0%, `Φ⁺ Bell State` 5.1% / 26 tokens = 13 mirrored pairs, `Q-Day` 1.0% / 5 sovereign tokens), `Form` (6), `Aura` (7), `Eyes` (5), `Headpiece` (6), `Artifact` (6), `Background` (6), plus unique 9-bit `Basis State`.

## 5. Community Mechanics (Zero Extra Contract Risk)

1. **Live Reveal Spaces:** Reveal simultaneously on X Spaces when the pre-announced Starknet seed block lands.
2. **5 Q-Day Sovereigns:** Special 1/1 collector deliverable for holders of the 5 `Q-Day` tokens.
3. **13 Entangled Bell Pairs:** Social Season 2 priority for collectors holding both halves of a mirrored Bell State pair.
4. **Basis State Patterns:** Collect symmetric palindromes (`|101010101⟩`, `|000000000⟩`, `|111111111⟩`).

## 6. Launch Calendar & Estimated Budget

| Phase | Actions |
|---|---|
| Week 1 | Launch X account, post logo + unobserved orb + 3–5 previews + Starknet quantum thread; begin rendering 512 assets. |
| Week 2 | Daily specimen teasers, connect with Starknet communities, lead with "no WL, no team reserve, everyone mints equal". |
| Week 3 | Finish Sepolia E2E rehearsal, pin SHA-256 provenance hash, announce mint date & 72h window, enable countdown. |
| Mint Day | Open sale, post milestone updates every 50 mints; screenshots of the live gallery make good posts. |
| Reveal | Collapse unminted supply if needed, announce seed block, reveal live, freeze metadata permanently. |

**Estimated Budget (<$100):** AI generation plan ($10–30), IPFS pinning via Filebase/Pinata ($0–20), Starknet gas (a few STRK), static hosting on GitHub Pages / Netlify / Vercel (free), optional custom domain ($10–15/yr).

## 7. Key Risks & Technical Overview

- **Risks:** Small Starknet NFT demand (mitigated via pre-mint community & 72h Observation Window), STRK price volatility around token unlocks, optional marketplace enforcement of ERC-2981 royalties, occasional L2 sequencer downtime, commercial AI licensing compliance. Never market as an investment product.
- **Smart Contract (`contract/src/quantum_nft.cairo`):** Cairo 2.18 + OpenZeppelin 4.0.1 (`ERC721`, `OwnableTwoStep`, `ERC2981`, `SRC5`). Non-upgradeable, checks-effects-interactions, `mint` instead of `safe_mint`, direct-to-treasury payouts, no `owner_mint` / `airdrop` (the paid `mint` is the only way to create a token), price can never be 0, supply decrease-only, irreversible `freeze_metadata`, EIP-4906 `BatchMetadataUpdate`.
- **Gallery (`site/`):** Serverless. `owner_of` / `token_uri` via JSON-RPC batches of 40 (falls back to single calls when a node refuses batches), metadata and art via ordered IPFS gateways. Metadata is untrusted: all text is rendered with `textContent`, lengths are capped, responses over 200 KB are ignored, and only `ipfs://`, `ar://`, `https://` and image `data:` URLs are accepted (`javascript:` and the rest are dropped).
- **Tests:** 36 `snforge` contract tests (not compiled in the sandbox; run them before deploying), 63 site/gallery checks and 43 admin-panel checks in Playwright, including batch fallback, a dead IPFS gateway, the Mine tab, search, paging, mobile layout and an XSS attempt via malicious metadata.
- **Frontend & Admin (`site/`):** Zero-dependency JS, multi-RPC failover, exact-amount `approve` + `mint` multicall, payment token verification, strict CSP (`'self'`), zero `innerHTML`, double confirmation on irreversible admin actions, verified E2E via Playwright & `starknet.js` calldata checks.

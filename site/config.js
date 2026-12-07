// =====================================================================
//  SITE CONFIGURATION — edit only this file before deploying.
// =====================================================================
window.QCONFIG = {
  // "mainnet" or "sepolia" (test thoroughly on Sepolia first!)
  network: "mainnet",

  // Deployed contract address. Leave empty to keep the site in "Coming soon" preview mode.
  contractAddress: "",

  // Payment token. The UI verifies that the token returned by the contract matches
  // this address (otherwise the mint button stays disabled). Official STRK on mainnet & sepolia.
  paymentToken: "0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d",
  tokenSymbol: "STRK",
  tokenDecimals: 18,

  // Values shown before the contract is deployed
  preview: {
    supply: 512,
    price: "44",
    maxPerWallet: 5,
  },

  // Optional mint start timestamp for countdown (ISO-8601 UTC), e.g. "2027-01-15T18:00:00Z"
  mintStartsAt: "",

  // Public JSON-RPC endpoints (tried sequentially with automatic failover).
  // For higher reliability, prepend a free API endpoint from Alchemy, Infura, or Chainstack.
  rpcUrls: {
    mainnet: [
      "https://api.zan.top/public/starknet-mainnet/rpc/v0_10",
      "https://starknet-rpc.publicnode.com",
      "https://rpc.starknet.lava.build",
    ],
    sepolia: [
      "https://api.zan.top/public/starknet-sepolia/rpc/v0_10",
      "https://starknet-sepolia-rpc.publicnode.com",
      "https://rpc.starknet-testnet.lava.build",
    ],
  },

  // Gallery: IPFS gateways for metadata and images, tried in order (each must end with /).
  // If Pinata / Filebase gives you a dedicated gateway, put it FIRST: the gallery loads much faster.
  ipfsGateways: [
    "https://ipfs.io/ipfs/",
    "https://dweb.link/ipfs/",
  ],

  // Gallery (optional): link for the "View on marketplace" button in the token detail window.
  // {contract} and {id} are filled in automatically. Leave empty to hide the button.
  // Example: "https://marketplace.example/asset/{contract}/{id}"
  tokenUrlTemplate: "",

  explorer: {
    mainnet: "https://voyager.online",
    sepolia: "https://sepolia.voyager.online",
  },

  // Add your marketplace collection URL once listed (e.g. Element, Pyramid, or Flex)
  marketplaceUrl: "",

  links: {
    twitter: "",
    discord: "",
  },
};

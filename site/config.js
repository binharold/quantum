// =====================================================================
//  SİTE AYARLARI — sadece bu dosyayı düzenlemen yeterli.
// =====================================================================
window.QCONFIG = {
  // "mainnet" veya "sepolia" (önce sepolia'da dene!)
  network: "mainnet",

  // Kontratı deploy edince çıkan adres. Boş bırakırsan site "yakında" modunda açılır.
  contractAddress: "",

  // Ödeme token'ı. Site, kontrattan okunan adresin bununla AYNI olduğunu kontrol eder
  // (aynı değilse mint butonu kapanır). Bu adres hem mainnet hem sepolia'daki resmi STRK'dır.
  paymentToken: "0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d",
  tokenSymbol: "STRK",
  tokenDecimals: 18,

  // Kontrat deploy edilmeden önce sitede görünecek değerler
  preview: {
    supply: 512,
    price: "44",
    maxPerWallet: 5,
  },

  // İsteğe bağlı: mint açılış zamanı (geri sayım için). Örn: "2027-01-15T18:00:00Z"
  mintStartsAt: "",

  // Okuma için kullanılan herkese açık RPC adresleri (sırayla denenir).
  // Daha stabil olması için Alchemy / Infura / Chainstack'ten ücretsiz anahtarlı
  // bir adres alıp EN BAŞA ekleyebilirsin.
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

  explorer: {
    mainnet: "https://voyager.online",
    sepolia: "https://sepolia.voyager.online",
  },

  // Koleksiyon pazar yerinde listelenince linkini koy (ör. Element / Pyramid sayfası)
  marketplaceUrl: "",

  links: {
    twitter: "",
    discord: "",
  },
};

// SPDX-License-Identifier: MIT
//
// QuantumNFT — Starknet ERC-721 koleksiyon kontratı
// OpenZeppelin Contracts for Cairo v4.0.1 üzerine kuruludur.
//
// Özellikler:
//   * STRK (veya başka bir ERC-20) ile ücretli public mint
//   * Sahibin ücretsiz mint'i (owner_mint) ve toplu dağıtım (airdrop)
//   * Fiyat, cüzdan başı limit, satış açık/kapalı sonradan değiştirilebilir
//   * Maksimum arz SADECE azaltılabilir (alıcıyı korur, asla artırılamaz)
//   * Gizli açılış: "Superposition" (tüm NFT'ler aynı gizli görsel) -> "Collapse" (reveal)
//   * Metadata kalıcı olarak dondurulabilir (freeze)
//   * ERC-2981 royalty bilgisi (varsayılan %5, sahibi değiştirebilir)
//   * Ödemeler kontratta BEKLEMEZ, doğrudan treasury cüzdanına gider
//   * Yükseltilemez (upgradeable DEĞİL): kod deploy edildikten sonra değişmez
//   * İki adımlı sahiplik devri (yanlış adrese devri önler)

use starknet::ContractAddress;

/// Mint sayfasının ihtiyaç duyduğu her şey tek çağrıda.
#[derive(Copy, Drop, Serde, PartialEq, Debug)]
pub struct MintInfo {
    pub total_minted: u256,
    pub max_supply: u256,
    pub mint_price: u256,
    pub payment_token: ContractAddress,
    pub sale_active: bool,
    pub max_per_wallet: u32,
    pub revealed: bool,
}

#[starknet::interface]
pub trait IQuantumNFT<TState> {
    // ---- Herkes ----
    /// `quantity` adet NFT mint eder. Önce ödeme token'ı için
    /// `quantity * mint_price` kadar approve gerekir (site bunu tek işlemde yapar).
    fn mint(ref self: TState, quantity: u32);

    // ---- Görüntüleme (view) ----
    fn mint_info(self: @TState) -> MintInfo;
    fn total_supply(self: @TState) -> u256;
    fn max_supply(self: @TState) -> u256;
    fn mint_price(self: @TState) -> u256;
    fn payment_token(self: @TState) -> ContractAddress;
    fn treasury(self: @TState) -> ContractAddress;
    fn sale_active(self: @TState) -> bool;
    fn max_per_wallet(self: @TState) -> u32;
    fn minted_by(self: @TState, account: ContractAddress) -> u32;
    fn is_revealed(self: @TState) -> bool;
    fn is_metadata_frozen(self: @TState) -> bool;

    // ---- Sadece sahip (owner) ----
    fn owner_mint(ref self: TState, to: ContractAddress, quantity: u32);
    fn airdrop(ref self: TState, recipients: Span<ContractAddress>);
    fn set_sale_active(ref self: TState, active: bool);
    fn set_mint_price(ref self: TState, new_price: u256);
    fn set_max_per_wallet(ref self: TState, new_limit: u32);
    fn set_treasury(ref self: TState, new_treasury: ContractAddress);
    fn reduce_max_supply(ref self: TState, new_max_supply: u256);
    fn set_unrevealed_uri(ref self: TState, uri: ByteArray);
    fn reveal(ref self: TState, base_uri: ByteArray);
    fn freeze_metadata(ref self: TState);
}

#[starknet::contract]
pub mod QuantumNFT {
    use core::num::traits::Zero;
    use openzeppelin_access::ownable::OwnableComponent;
    use openzeppelin_interfaces::erc20::{IERC20Dispatcher, IERC20DispatcherTrait};
    use openzeppelin_introspection::src5::SRC5Component;
    use openzeppelin_token::common::erc2981::{DefaultConfig, ERC2981Component};
    use openzeppelin_token::erc721::{
        ERC721Component, ERC721HooksEmptyImpl, ERC721OwnerOfDefaultImpl,
    };
    use starknet::storage::{
        Map, StorageMapReadAccess, StorageMapWriteAccess, StoragePointerReadAccess,
        StoragePointerWriteAccess,
    };
    use starknet::{ContractAddress, get_caller_address, get_contract_address};
    use super::{IQuantumNFT, MintInfo};

    component!(path: ERC721Component, storage: erc721, event: ERC721Event);
    component!(path: SRC5Component, storage: src5, event: SRC5Event);
    component!(path: OwnableComponent, storage: ownable, event: OwnableEvent);
    component!(path: ERC2981Component, storage: erc2981, event: ERC2981Event);

    // ERC721 (snake_case + camelCase, name/symbol/token_uri, supports_interface)
    #[abi(embed_v0)]
    impl ERC721MixinImpl = ERC721Component::ERC721MixinImpl<ContractState>;
    impl ERC721InternalImpl = ERC721Component::InternalImpl<ContractState>;

    // Ownable (iki adımlı devir: transfer_ownership + accept_ownership)
    #[abi(embed_v0)]
    impl OwnableTwoStepMixinImpl =
        OwnableComponent::OwnableTwoStepMixinImpl<ContractState>;
    impl OwnableInternalImpl = OwnableComponent::InternalImpl<ContractState>;

    // ERC2981 royalty (royalty_info + sahibin yönetim fonksiyonları)
    #[abi(embed_v0)]
    impl ERC2981Impl = ERC2981Component::ERC2981Impl<ContractState>;
    #[abi(embed_v0)]
    impl ERC2981AdminOwnableImpl =
        ERC2981Component::ERC2981AdminOwnableImpl<ContractState>;
    impl ERC2981InternalImpl = ERC2981Component::InternalImpl<ContractState>;

    /// Tek bir public mint işleminde en fazla bu kadar NFT.
    pub const MAX_PER_TX: u32 = 20;
    /// owner_mint / airdrop için tek işlemdeki üst sınır (işlem boyutu limiti için).
    pub const MAX_OWNER_BATCH: u32 = 100;
    /// Varsayılan royalty: 500 / 10_000 = %5
    pub const DEFAULT_ROYALTY_BPS: u128 = 500;
    /// ASCII '/'
    const SLASH: u8 = 47;

    pub mod Errors {
        pub const SALE_NOT_ACTIVE: felt252 = 'Sale is not active';
        pub const ZERO_QUANTITY: felt252 = 'Quantity must be > 0';
        pub const TX_LIMIT: felt252 = 'Too many in one tx';
        pub const SOLD_OUT: felt252 = 'Exceeds max supply';
        pub const WALLET_LIMIT: felt252 = 'Wallet limit reached';
        pub const PAYMENT_FAILED: felt252 = 'Payment failed';
        pub const ZERO_ADDRESS: felt252 = 'Zero address';
        pub const INVALID_TREASURY: felt252 = 'Invalid treasury';
        pub const INVALID_SUPPLY: felt252 = 'Invalid max supply';
        pub const METADATA_FROZEN: felt252 = 'Metadata is frozen';
        pub const NOT_REVEALED: felt252 = 'Not revealed yet';
        pub const EMPTY_URI: felt252 = 'URI is empty';
        pub const MISSING_SLASH: felt252 = 'Base URI must end with /';
    }

    #[storage]
    pub struct Storage {
        #[substorage(v0)]
        pub erc721: ERC721Component::Storage,
        #[substorage(v0)]
        pub src5: SRC5Component::Storage,
        #[substorage(v0)]
        pub ownable: OwnableComponent::Storage,
        #[substorage(v0)]
        pub erc2981: ERC2981Component::Storage,
        total_minted: u256,
        max_supply: u256,
        mint_price: u256,
        payment_token: ContractAddress,
        treasury: ContractAddress,
        sale_active: bool,
        max_per_wallet: u32,
        minted_by: Map<ContractAddress, u32>,
        revealed: bool,
        metadata_frozen: bool,
        unrevealed_uri: ByteArray,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        #[flat]
        ERC721Event: ERC721Component::Event,
        #[flat]
        SRC5Event: SRC5Component::Event,
        #[flat]
        OwnableEvent: OwnableComponent::Event,
        #[flat]
        ERC2981Event: ERC2981Component::Event,
        Minted: Minted,
        SaleStateChanged: SaleStateChanged,
        MintPriceChanged: MintPriceChanged,
        MaxPerWalletChanged: MaxPerWalletChanged,
        TreasuryChanged: TreasuryChanged,
        MaxSupplyReduced: MaxSupplyReduced,
        Revealed: Revealed,
        MetadataFrozen: MetadataFrozen,
        BatchMetadataUpdate: BatchMetadataUpdate,
    }

    #[derive(Drop, starknet::Event)]
    pub struct Minted {
        #[key]
        pub to: ContractAddress,
        pub first_token_id: u256,
        pub quantity: u32,
        pub amount_paid: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct SaleStateChanged {
        pub active: bool,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MintPriceChanged {
        pub old_price: u256,
        pub new_price: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MaxPerWalletChanged {
        pub new_limit: u32,
    }

    #[derive(Drop, starknet::Event)]
    pub struct TreasuryChanged {
        pub new_treasury: ContractAddress,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MaxSupplyReduced {
        pub old_max_supply: u256,
        pub new_max_supply: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct Revealed {
        pub base_uri: ByteArray,
    }

    #[derive(Drop, starknet::Event)]
    pub struct MetadataFrozen {
        pub base_uri: ByteArray,
    }

    /// EIP-4906: pazar yerlerine "metadata değişti, yenile" sinyali.
    #[derive(Drop, starknet::Event)]
    pub struct BatchMetadataUpdate {
        pub from_token_id: u256,
        pub to_token_id: u256,
    }

    /// owner: koleksiyon sahibi (kendi ana cüzdanın). Deploy eden hesap farklı olabilir.
    /// unrevealed_uri: açılış öncesi TÜM NFT'lerin göstereceği tek JSON (ipfs://.../hidden.json).
    /// mint_price: en küçük birimde (STRK 18 ondalık: 44 STRK = 44000000000000000000).
    /// max_per_wallet: 0 = sınırsız.
    #[constructor]
    fn constructor(
        ref self: ContractState,
        owner: ContractAddress,
        name: ByteArray,
        symbol: ByteArray,
        unrevealed_uri: ByteArray,
        max_supply: u256,
        mint_price: u256,
        payment_token: ContractAddress,
        max_per_wallet: u32,
    ) {
        assert(owner.is_non_zero(), Errors::ZERO_ADDRESS);
        assert(payment_token.is_non_zero(), Errors::ZERO_ADDRESS);
        assert(max_supply > 0, Errors::INVALID_SUPPLY);
        assert(unrevealed_uri.len() > 0, Errors::EMPTY_URI);

        self.erc721.initializer(name, symbol, "");
        self.ownable.initializer(owner);
        self.erc2981.initializer(owner, DEFAULT_ROYALTY_BPS);

        self.max_supply.write(max_supply);
        self.mint_price.write(mint_price);
        self.payment_token.write(payment_token);
        self.treasury.write(owner);
        self.max_per_wallet.write(max_per_wallet);
        self.unrevealed_uri.write(unrevealed_uri);
    }

    /// token_uri: açılıştan önce herkes aynı gizli JSON'u görür ("superposition"),
    /// açılıştan sonra base_uri + token_id ("collapse").
    impl ERC721TokenURIImpl of ERC721Component::ERC721TokenURITrait<ContractState> {
        fn token_uri(
            self: @ERC721Component::ComponentState<ContractState>, token_id: u256,
        ) -> ByteArray {
            self._require_owned(token_id);
            let contract = self.get_contract();
            if contract.revealed.read() {
                format!("{}{}", self._base_uri(), token_id)
            } else {
                contract.unrevealed_uri.read()
            }
        }
    }

    #[abi(embed_v0)]
    impl QuantumNFTImpl of IQuantumNFT<ContractState> {
        fn mint(ref self: ContractState, quantity: u32) {
            // 1) Kontroller
            assert(self.sale_active.read(), Errors::SALE_NOT_ACTIVE);
            assert(quantity > 0, Errors::ZERO_QUANTITY);
            assert(quantity <= MAX_PER_TX, Errors::TX_LIMIT);

            let caller = get_caller_address();
            let new_count = self.minted_by.read(caller) + quantity;
            let limit = self.max_per_wallet.read();
            if limit != 0 {
                assert(new_count <= limit, Errors::WALLET_LIMIT);
            }

            // 2) Durum güncellemeleri (dış çağrıdan ÖNCE: checks-effects-interactions)
            self.minted_by.write(caller, new_count);
            let first_token_id = self._mint_batch(caller, quantity);

            // 3) Ödeme: doğrudan treasury'ye. Kontrat hiç para tutmaz.
            // Başarısız olursa tüm işlem (mint dahil) geri alınır.
            let amount_paid = self.mint_price.read() * quantity.into();
            if amount_paid > 0 {
                let token = IERC20Dispatcher { contract_address: self.payment_token.read() };
                let ok = token.transfer_from(caller, self.treasury.read(), amount_paid);
                assert(ok, Errors::PAYMENT_FAILED);
            }

            self.emit(Minted { to: caller, first_token_id, quantity, amount_paid });
        }

        fn mint_info(self: @ContractState) -> MintInfo {
            MintInfo {
                total_minted: self.total_minted.read(),
                max_supply: self.max_supply.read(),
                mint_price: self.mint_price.read(),
                payment_token: self.payment_token.read(),
                sale_active: self.sale_active.read(),
                max_per_wallet: self.max_per_wallet.read(),
                revealed: self.revealed.read(),
            }
        }

        fn total_supply(self: @ContractState) -> u256 {
            // Yakma (burn) yok, bu yüzden basılan adet = toplam arz.
            self.total_minted.read()
        }

        fn max_supply(self: @ContractState) -> u256 {
            self.max_supply.read()
        }

        fn mint_price(self: @ContractState) -> u256 {
            self.mint_price.read()
        }

        fn payment_token(self: @ContractState) -> ContractAddress {
            self.payment_token.read()
        }

        fn treasury(self: @ContractState) -> ContractAddress {
            self.treasury.read()
        }

        fn sale_active(self: @ContractState) -> bool {
            self.sale_active.read()
        }

        fn max_per_wallet(self: @ContractState) -> u32 {
            self.max_per_wallet.read()
        }

        fn minted_by(self: @ContractState, account: ContractAddress) -> u32 {
            self.minted_by.read(account)
        }

        fn is_revealed(self: @ContractState) -> bool {
            self.revealed.read()
        }

        fn is_metadata_frozen(self: @ContractState) -> bool {
            self.metadata_frozen.read()
        }

        // ---------------- Sadece sahip ----------------

        /// Ücretsiz mint (ekip, ödül, iş birlikleri). Satış kapalıyken de çalışır,
        /// cüzdan limitine takılmaz ama maksimum arzı asla aşamaz.
        fn owner_mint(ref self: ContractState, to: ContractAddress, quantity: u32) {
            self.ownable.assert_only_owner();
            assert(quantity > 0, Errors::ZERO_QUANTITY);
            assert(quantity <= MAX_OWNER_BATCH, Errors::TX_LIMIT);
            let first_token_id = self._mint_batch(to, quantity);
            self.emit(Minted { to, first_token_id, quantity, amount_paid: 0 });
        }

        /// Listede her adrese 1 NFT gönderir (en fazla 100 adres / işlem).
        fn airdrop(ref self: ContractState, recipients: Span<ContractAddress>) {
            self.ownable.assert_only_owner();
            let count = recipients.len();
            assert(count > 0, Errors::ZERO_QUANTITY);
            assert(count <= MAX_OWNER_BATCH, Errors::TX_LIMIT);

            let minted = self.total_minted.read();
            let new_total = minted + count.into();
            assert(new_total <= self.max_supply.read(), Errors::SOLD_OUT);
            self.total_minted.write(new_total);

            let mut token_id = minted + 1;
            let mut recipients = recipients;
            while recipients.len() != 0 {
                let to = *recipients.pop_front().unwrap();
                self.erc721.mint(to, token_id);
                token_id += 1;
            }
        }

        fn set_sale_active(ref self: ContractState, active: bool) {
            self.ownable.assert_only_owner();
            self.sale_active.write(active);
            self.emit(SaleStateChanged { active });
        }

        fn set_mint_price(ref self: ContractState, new_price: u256) {
            self.ownable.assert_only_owner();
            let old_price = self.mint_price.read();
            self.mint_price.write(new_price);
            self.emit(MintPriceChanged { old_price, new_price });
        }

        fn set_max_per_wallet(ref self: ContractState, new_limit: u32) {
            self.ownable.assert_only_owner();
            self.max_per_wallet.write(new_limit);
            self.emit(MaxPerWalletChanged { new_limit });
        }

        fn set_treasury(ref self: ContractState, new_treasury: ContractAddress) {
            self.ownable.assert_only_owner();
            assert(new_treasury.is_non_zero(), Errors::ZERO_ADDRESS);
            // Bu iki adrese giden ödeme sonsuza dek kilitlenir (kontratta çekme fonksiyonu yok).
            assert(new_treasury != get_contract_address(), Errors::INVALID_TREASURY);
            assert(new_treasury != self.payment_token.read(), Errors::INVALID_TREASURY);
            self.treasury.write(new_treasury);
            self.emit(TreasuryChanged { new_treasury });
        }

        /// Arzı sadece AZALTIR (ör. satış yavaşsa koleksiyonu basılan adette kapatmak için).
        /// Basılmış miktarın altına inemez, asla artırılamaz.
        fn reduce_max_supply(ref self: ContractState, new_max_supply: u256) {
            self.ownable.assert_only_owner();
            let old_max_supply = self.max_supply.read();
            assert(new_max_supply < old_max_supply, Errors::INVALID_SUPPLY);
            assert(new_max_supply >= self.total_minted.read(), Errors::INVALID_SUPPLY);
            self.max_supply.write(new_max_supply);
            self.emit(MaxSupplyReduced { old_max_supply, new_max_supply });
        }

        fn set_unrevealed_uri(ref self: ContractState, uri: ByteArray) {
            self.ownable.assert_only_owner();
            assert(!self.metadata_frozen.read(), Errors::METADATA_FROZEN);
            assert(uri.len() > 0, Errors::EMPTY_URI);
            self.unrevealed_uri.write(uri);
            self._emit_metadata_refresh();
        }

        /// Açılış ("collapse"): base_uri'yi ayarlar ve gerçek metadata'yı gösterir.
        /// Dondurulmadan önce yanlışlık düzeltmek için tekrar çağrılabilir.
        /// base_uri "/" ile bitmeli: ipfs://<CID>/  -> token 7 = ipfs://<CID>/7
        fn reveal(ref self: ContractState, base_uri: ByteArray) {
            self.ownable.assert_only_owner();
            assert(!self.metadata_frozen.read(), Errors::METADATA_FROZEN);
            let len = base_uri.len();
            assert(len > 0, Errors::EMPTY_URI);
            // "ipfs://CID" + "7" = bozuk link olur; "/" ile bitmesini zorunlu tutuyoruz.
            let last_char: u8 = base_uri.at(len - 1).unwrap();
            assert(last_char == SLASH, Errors::MISSING_SLASH);
            self.erc721._set_base_uri(base_uri.clone());
            self.revealed.write(true);
            self.emit(Revealed { base_uri });
            self._emit_metadata_refresh();
        }

        /// Metadata'yı KALICI olarak kilitler. Geri alınamaz. Sadece açılıştan sonra.
        fn freeze_metadata(ref self: ContractState) {
            self.ownable.assert_only_owner();
            assert(self.revealed.read(), Errors::NOT_REVEALED);
            assert(!self.metadata_frozen.read(), Errors::METADATA_FROZEN);
            self.metadata_frozen.write(true);
            self.emit(MetadataFrozen { base_uri: self.erc721._base_uri() });
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
        /// Sıradaki `quantity` token'ı `to` adresine basar ve ilk token id'sini döner.
        /// Token id'leri 1'den başlar (1..max_supply), metadata dosya adlarıyla birebir.
        fn _mint_batch(ref self: ContractState, to: ContractAddress, quantity: u32) -> u256 {
            let minted = self.total_minted.read();
            let new_total = minted + quantity.into();
            assert(new_total <= self.max_supply.read(), Errors::SOLD_OUT);
            self.total_minted.write(new_total);

            let first_token_id = minted + 1;
            let mut token_id = first_token_id;
            while token_id <= new_total {
                // `mint` (safe_mint değil): alıcıya dış çağrı yapmaz -> reentrancy yok.
                self.erc721.mint(to, token_id);
                token_id += 1;
            }
            first_token_id
        }

        fn _emit_metadata_refresh(ref self: ContractState) {
            let max_supply = self.max_supply.read();
            self.emit(BatchMetadataUpdate { from_token_id: 1, to_token_id: max_supply });
        }
    }
}

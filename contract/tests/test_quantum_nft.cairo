// QuantumNFT test suite — run with:  snforge test
use openzeppelin_interfaces::access::ownable::{
    IOwnableTwoStepDispatcher, IOwnableTwoStepDispatcherTrait,
};
use openzeppelin_interfaces::erc20::{IERC20Dispatcher, IERC20DispatcherTrait};
use openzeppelin_interfaces::erc2981::{IERC2981Dispatcher, IERC2981DispatcherTrait, IERC2981_ID};
use openzeppelin_interfaces::erc721::{
    IERC721Dispatcher, IERC721DispatcherTrait, IERC721MetadataDispatcher,
    IERC721MetadataDispatcherTrait, IERC721_ID,
};
use openzeppelin_interfaces::introspection::{ISRC5Dispatcher, ISRC5DispatcherTrait};
use quantum_nft::{IQuantumNFTDispatcher, IQuantumNFTDispatcherTrait};
use snforge_std::{
    ContractClassTrait, DeclareResultTrait, declare, start_cheat_caller_address,
    stop_cheat_caller_address,
};
use starknet::ContractAddress;

// 44 STRK (18 decimals)
const PRICE: u256 = 44_000_000_000_000_000_000;
const BIG_BALANCE: u256 = 1_000_000_000_000_000_000_000_000; // 1M STRK
const SUPPLY: u256 = 10;
const LIMIT: u32 = 5;

fn OWNER() -> ContractAddress {
    'OWNER'.try_into().unwrap()
}
fn ALICE() -> ContractAddress {
    'ALICE'.try_into().unwrap()
}
fn BOB() -> ContractAddress {
    'BOB'.try_into().unwrap()
}
fn VAULT() -> ContractAddress {
    'VAULT'.try_into().unwrap()
}
fn ZERO() -> ContractAddress {
    0.try_into().unwrap()
}

fn HIDDEN_URI() -> ByteArray {
    "ipfs://hiddenCID/hidden.json"
}
fn BASE_URI() -> ByteArray {
    "ipfs://metadataCID/"
}

#[derive(Drop, Copy)]
struct Env {
    nft: IQuantumNFTDispatcher,
    strk: IERC20Dispatcher,
}

fn deploy_strk() -> IERC20Dispatcher {
    let class = declare("MockSTRK").unwrap().contract_class();
    let mut calldata: Array<felt252> = array![];
    ALICE().serialize(ref calldata);
    BIG_BALANCE.serialize(ref calldata);
    let (address, _) = class.deploy(@calldata).unwrap();
    let strk = IERC20Dispatcher { contract_address: address };
    // Fund Bob with some STRK as well.
    start_cheat_caller_address(address, ALICE());
    strk.transfer(BOB(), 1_000_000_000_000_000_000_000);
    stop_cheat_caller_address(address);
    strk
}

fn nft_calldata(
    owner: ContractAddress,
    max_supply: u256,
    price: u256,
    payment_token: ContractAddress,
    limit: u32,
) -> Array<felt252> {
    let mut calldata: Array<felt252> = array![];
    owner.serialize(ref calldata);
    let name: ByteArray = "Superposed";
    let symbol: ByteArray = "QBIT";
    name.serialize(ref calldata);
    symbol.serialize(ref calldata);
    HIDDEN_URI().serialize(ref calldata);
    max_supply.serialize(ref calldata);
    price.serialize(ref calldata);
    payment_token.serialize(ref calldata);
    limit.serialize(ref calldata);
    calldata
}

fn setup_with(max_supply: u256, price: u256, limit: u32) -> Env {
    let strk = deploy_strk();
    let class = declare("QuantumNFT").unwrap().contract_class();
    let calldata = nft_calldata(OWNER(), max_supply, price, strk.contract_address, limit);
    let (address, _) = class.deploy(@calldata).unwrap();
    Env { nft: IQuantumNFTDispatcher { contract_address: address }, strk }
}

fn setup() -> Env {
    setup_with(SUPPLY, PRICE, LIMIT)
}

fn open_sale(env: Env) {
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_sale_active(true);
    stop_cheat_caller_address(env.nft.contract_address);
}

fn approve(env: Env, who: ContractAddress, amount: u256) {
    start_cheat_caller_address(env.strk.contract_address, who);
    env.strk.approve(env.nft.contract_address, amount);
    stop_cheat_caller_address(env.strk.contract_address);
}

fn mint_as(env: Env, who: ContractAddress, quantity: u32) {
    start_cheat_caller_address(env.nft.contract_address, who);
    env.nft.mint(quantity);
    stop_cheat_caller_address(env.nft.contract_address);
}

fn erc721(env: Env) -> IERC721Dispatcher {
    IERC721Dispatcher { contract_address: env.nft.contract_address }
}

fn metadata(env: Env) -> IERC721MetadataDispatcher {
    IERC721MetadataDispatcher { contract_address: env.nft.contract_address }
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

#[test]
fn test_constructor_state() {
    let env = setup();
    let info = env.nft.mint_info();
    assert_eq!(info.total_minted, 0);
    assert_eq!(info.max_supply, SUPPLY);
    assert_eq!(info.mint_price, PRICE);
    assert_eq!(info.payment_token, env.strk.contract_address);
    assert!(!info.sale_active);
    assert_eq!(info.max_per_wallet, LIMIT);
    assert!(!info.revealed);
    assert_eq!(env.nft.treasury(), OWNER());
    assert_eq!(metadata(env).name(), "Superposed");
    assert_eq!(metadata(env).symbol(), "QBIT");

    let ownable = IOwnableTwoStepDispatcher { contract_address: env.nft.contract_address };
    assert_eq!(ownable.owner(), OWNER());

    let src5 = ISRC5Dispatcher { contract_address: env.nft.contract_address };
    assert!(src5.supports_interface(IERC721_ID));
    assert!(src5.supports_interface(IERC2981_ID));
}

#[test]
fn test_constructor_rejects_zero_owner() {
    let strk = deploy_strk();
    let class = declare("QuantumNFT").unwrap().contract_class();
    let calldata = nft_calldata(ZERO(), SUPPLY, PRICE, strk.contract_address, LIMIT);
    match class.deploy(@calldata) {
        Result::Ok(_) => panic!("deploy should fail"),
        Result::Err(data) => assert_eq!(*data.at(0), 'Zero address'),
    }
}

#[test]
fn test_constructor_rejects_zero_supply() {
    let strk = deploy_strk();
    let class = declare("QuantumNFT").unwrap().contract_class();
    let calldata = nft_calldata(OWNER(), 0, PRICE, strk.contract_address, LIMIT);
    match class.deploy(@calldata) {
        Result::Ok(_) => panic!("deploy should fail"),
        Result::Err(data) => assert_eq!(*data.at(0), 'Invalid max supply'),
    }
}

// ---------------------------------------------------------------------------
// Public mint
// ---------------------------------------------------------------------------

#[test]
#[should_panic(expected: 'Sale is not active')]
fn test_mint_requires_open_sale() {
    let env = setup();
    approve(env, ALICE(), PRICE);
    mint_as(env, ALICE(), 1);
}

#[test]
fn test_mint_pays_treasury_and_mints() {
    let env = setup();
    open_sale(env);
    let alice_before = env.strk.balance_of(ALICE());

    approve(env, ALICE(), PRICE * 3);
    mint_as(env, ALICE(), 3);

    assert_eq!(erc721(env).balance_of(ALICE()), 3);
    assert_eq!(erc721(env).owner_of(1), ALICE());
    assert_eq!(erc721(env).owner_of(3), ALICE());
    assert_eq!(env.nft.total_supply(), 3);
    assert_eq!(env.nft.minted_by(ALICE()), 3);
    // Payment routed directly to treasury (owner); 0 remains in the contract.
    assert_eq!(env.strk.balance_of(OWNER()), PRICE * 3);
    assert_eq!(env.strk.balance_of(env.nft.contract_address), 0);
    assert_eq!(env.strk.balance_of(ALICE()), alice_before - PRICE * 3);
    // No excess allowance remains.
    assert_eq!(env.strk.allowance(ALICE(), env.nft.contract_address), 0);
}

#[test]
fn test_token_ids_are_sequential_across_buyers() {
    let env = setup();
    open_sale(env);
    approve(env, ALICE(), PRICE * 2);
    mint_as(env, ALICE(), 2);
    approve(env, BOB(), PRICE);
    mint_as(env, BOB(), 1);
    assert_eq!(erc721(env).owner_of(2), ALICE());
    assert_eq!(erc721(env).owner_of(3), BOB());
}

#[test]
#[should_panic(expected: 'ERC20: insufficient allowance')]
fn test_mint_without_approval_fails() {
    let env = setup();
    open_sale(env);
    mint_as(env, ALICE(), 1);
}

#[test]
#[should_panic(expected: 'ERC20: insufficient allowance')]
fn test_mint_with_too_small_approval_fails() {
    let env = setup();
    open_sale(env);
    approve(env, ALICE(), PRICE); // allowance for 1 token
    mint_as(env, ALICE(), 2); // attempting to mint 2
}

#[test]
#[should_panic(expected: 'Quantity must be > 0')]
fn test_mint_zero_quantity_fails() {
    let env = setup();
    open_sale(env);
    mint_as(env, ALICE(), 0);
}

#[test]
#[should_panic(expected: 'Wallet limit reached')]
fn test_wallet_limit() {
    let env = setup();
    open_sale(env);
    approve(env, ALICE(), PRICE * 6);
    mint_as(env, ALICE(), 5);
    mint_as(env, ALICE(), 1);
}

#[test]
#[should_panic(expected: 'Too many in one tx')]
fn test_tx_limit() {
    let env = setup_with(100, PRICE, 0); // no per-wallet limit
    open_sale(env);
    approve(env, ALICE(), PRICE * 21);
    mint_as(env, ALICE(), 21);
}

#[test]
#[should_panic(expected: 'Exceeds max supply')]
fn test_cannot_exceed_max_supply() {
    let env = setup_with(3, PRICE, 0);
    open_sale(env);
    approve(env, ALICE(), PRICE * 4);
    mint_as(env, ALICE(), 4);
}

#[test]
fn test_free_mint_when_price_is_zero() {
    let env = setup_with(SUPPLY, 0, LIMIT);
    open_sale(env);
    mint_as(env, ALICE(), 2); // no approve required
    assert_eq!(erc721(env).balance_of(ALICE()), 2);
    assert_eq!(env.strk.balance_of(OWNER()), 0);
}

#[test]
fn test_price_change_applies_to_next_mint() {
    let env = setup();
    open_sale(env);
    let new_price: u256 = 66_000_000_000_000_000_000;
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_mint_price(new_price);
    stop_cheat_caller_address(env.nft.contract_address);

    approve(env, ALICE(), new_price);
    mint_as(env, ALICE(), 1);
    assert_eq!(env.strk.balance_of(OWNER()), new_price);
}

#[test]
#[should_panic(expected: 'ERC20: insufficient allowance')]
fn test_price_increase_cannot_overcharge_buyer() {
    // If buyer approved at the old price, a price increase cannot overcharge them.
    let env = setup();
    open_sale(env);
    approve(env, ALICE(), PRICE);
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_mint_price(PRICE * 2);
    stop_cheat_caller_address(env.nft.contract_address);
    mint_as(env, ALICE(), 1);
}

#[test]
fn test_set_treasury_redirects_payments() {
    let env = setup();
    open_sale(env);
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_treasury(VAULT());
    stop_cheat_caller_address(env.nft.contract_address);

    approve(env, ALICE(), PRICE);
    mint_as(env, ALICE(), 1);
    assert_eq!(env.strk.balance_of(VAULT()), PRICE);
    assert_eq!(env.strk.balance_of(OWNER()), 0);
}

// ---------------------------------------------------------------------------
// Owner functions
// ---------------------------------------------------------------------------

#[test]
fn test_owner_mint_works_while_sale_closed() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.owner_mint(BOB(), 4);
    stop_cheat_caller_address(env.nft.contract_address);
    assert_eq!(erc721(env).balance_of(BOB()), 4);
    assert_eq!(env.nft.total_supply(), 4);
    // Owner mint does not count against the recipient's wallet limit.
    assert_eq!(env.nft.minted_by(BOB()), 0);
}

#[test]
#[should_panic(expected: 'Exceeds max supply')]
fn test_owner_mint_respects_max_supply() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.owner_mint(BOB(), 11);
}

#[test]
fn test_airdrop() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.airdrop(array![ALICE(), BOB(), VAULT()].span());
    stop_cheat_caller_address(env.nft.contract_address);
    assert_eq!(erc721(env).owner_of(1), ALICE());
    assert_eq!(erc721(env).owner_of(2), BOB());
    assert_eq!(erc721(env).owner_of(3), VAULT());
    assert_eq!(env.nft.total_supply(), 3);
}

#[test]
#[should_panic(expected: 'Exceeds max supply')]
fn test_airdrop_respects_max_supply() {
    let env = setup_with(2, PRICE, LIMIT);
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.airdrop(array![ALICE(), BOB(), VAULT()].span());
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_open_sale() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.set_sale_active(true);
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_change_price() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.set_mint_price(0);
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_owner_mint() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.owner_mint(ALICE(), 1);
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_airdrop() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.airdrop(array![ALICE()].span());
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_set_treasury() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.set_treasury(ALICE());
}

#[test]
#[should_panic(expected: 'Caller is not the owner')]
fn test_only_owner_can_reveal() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, ALICE());
    env.nft.reveal(BASE_URI());
}

#[test]
#[should_panic(expected: 'Zero address')]
fn test_treasury_cannot_be_zero() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_treasury(ZERO());
}

#[test]
#[should_panic(expected: 'Invalid treasury')]
fn test_treasury_cannot_be_nft_contract() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_treasury(env.nft.contract_address);
}

#[test]
#[should_panic(expected: 'Invalid treasury')]
fn test_treasury_cannot_be_payment_token() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.set_treasury(env.strk.contract_address);
}

#[test]
fn test_reduce_max_supply() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.owner_mint(BOB(), 3);
    env.nft.reduce_max_supply(3);
    stop_cheat_caller_address(env.nft.contract_address);
    assert_eq!(env.nft.max_supply(), 3);
}

#[test]
#[should_panic(expected: 'Invalid max supply')]
fn test_max_supply_cannot_increase() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.reduce_max_supply(SUPPLY + 1);
}

#[test]
#[should_panic(expected: 'Invalid max supply')]
fn test_max_supply_cannot_go_below_minted() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.owner_mint(BOB(), 3);
    env.nft.reduce_max_supply(2);
}

// ---------------------------------------------------------------------------
// Metadata: hidden -> reveal -> freeze
// ---------------------------------------------------------------------------

#[test]
fn test_token_uri_hidden_then_revealed() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.owner_mint(ALICE(), 7);
    assert_eq!(metadata(env).token_uri(7), HIDDEN_URI());

    env.nft.reveal(BASE_URI());
    stop_cheat_caller_address(env.nft.contract_address);
    assert!(env.nft.is_revealed());
    assert_eq!(metadata(env).token_uri(7), "ipfs://metadataCID/7");
    assert_eq!(metadata(env).token_uri(1), "ipfs://metadataCID/1");
}

#[test]
#[should_panic(expected: 'ERC721: invalid token ID')]
fn test_token_uri_of_unminted_token_fails() {
    let env = setup();
    metadata(env).token_uri(1);
}

#[test]
#[should_panic(expected: 'Metadata is frozen')]
fn test_frozen_metadata_cannot_change() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.reveal(BASE_URI());
    env.nft.freeze_metadata();
    assert!(env.nft.is_metadata_frozen());
    env.nft.reveal("ipfs://another/");
}

#[test]
#[should_panic(expected: 'Not revealed yet')]
fn test_freeze_requires_reveal() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.freeze_metadata();
}

#[test]
#[should_panic(expected: 'Base URI must end with /')]
fn test_reveal_requires_trailing_slash() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.reveal("ipfs://metadataCID");
}

#[test]
fn test_constructor_rejects_empty_hidden_uri() {
    let strk = deploy_strk();
    let class = declare("QuantumNFT").unwrap().contract_class();
    let mut calldata: Array<felt252> = array![];
    OWNER().serialize(ref calldata);
    let name: ByteArray = "Superposed";
    let symbol: ByteArray = "QBIT";
    let empty: ByteArray = "";
    name.serialize(ref calldata);
    symbol.serialize(ref calldata);
    empty.serialize(ref calldata);
    SUPPLY.serialize(ref calldata);
    PRICE.serialize(ref calldata);
    strk.contract_address.serialize(ref calldata);
    LIMIT.serialize(ref calldata);
    match class.deploy(@calldata) {
        Result::Ok(_) => panic!("deploy should fail"),
        Result::Err(data) => assert_eq!(*data.at(0), 'URI is empty'),
    }
}

#[test]
#[should_panic(expected: 'URI is empty')]
fn test_reveal_rejects_empty_uri() {
    let env = setup();
    start_cheat_caller_address(env.nft.contract_address, OWNER());
    env.nft.reveal("");
}

// ---------------------------------------------------------------------------
// Royalty
// ---------------------------------------------------------------------------

#[test]
fn test_default_royalty_is_five_percent() {
    let env = setup();
    let royalty = IERC2981Dispatcher { contract_address: env.nft.contract_address };
    let (receiver, amount) = royalty.royalty_info(1, 1_000);
    assert_eq!(receiver, OWNER());
    assert_eq!(amount, 50);
}

# SUPERPOSED — Adım adım yayın rehberi

Bu klasörde bir Starknet NFT koleksiyonunu baştan sona yayınlamak için gereken her şey var:
akıllı kontrat, mint sitesi, yönetim paneli ve görsel/metadata araçları.

> **Önce şunu bil:** Kontrat bu ortamda **derlenmedi**. Derleme aracını (Scarb) çalıştırma izni
> verilmedi. Kod, OpenZeppelin 4.0.1'in kaynak kodundaki kalıplara birebir uyularak yazıldı ve
> satır satır kontrol edildi. Yine de **ilk iş** aşağıdaki 1. adımda `scarb build` ve `snforge test`
> komutlarını çalıştır. Hata çıkarsa çıktıyı bana yapıştır, düzeltirim. Testler geçmeden ve
> Sepolia (test ağı) denemesi bitmeden mainnet'e çıkma.

---

## 0. Klasör yapısı

```
quantum-nft/
├── BENI-OKU.md            ← bu dosya
├── RAPOR.md               ← araştırma, fiyat/adet analizi, fikirler, pazarlama
├── contract/              ← Cairo akıllı kontratı
│   ├── Scarb.toml
│   ├── .tool-versions     ← Scarb 2.18.0 ve Starknet Foundry 0.64.0'ı sabitler
│   ├── src/quantum_nft.cairo   ← ana kontrat
│   ├── src/mocks.cairo         ← sadece testlerde kullanılan sahte STRK
│   └── tests/test_quantum_nft.cairo  ← 40 test
├── metadata/
│   ├── collection.json    ← isim, açıklama, özellikler ve oranları, prompt şablonu
│   ├── generate.py        ← plan / provenance / hidden / metadata komutları
│   └── out/               ← plan.csv, prompts.txt (512 prompt), rarity.md
└── site/
    ├── index.html, style.css, app.js   ← mint sitesi
    ├── admin.html, admin.css, admin.js ← yönetim paneli
    ├── config.js          ← SADECE bunu düzenlersin
    ├── _headers           ← Netlify güvenlik başlıkları
    └── vercel.json        ← Vercel güvenlik başlıkları
├── onizleme/              ← sitenin ekran görüntüleri
└── dev-tests/             ← isteğe bağlı otomatik site testleri (yayın için gerekmez)
```

## Kısa özet: neyi ne zaman yapacaksın

| # | Adım | Nerede |
|---|---|---|
| 1 | Araçları kur, derle, testleri çalıştır | bilgisayarın |
| 2 | Deploy için ayrı küçük bir hesap aç | sncast |
| 3 | 512 görseli üret | AI aracın + `prompts.txt` |
| 4 | Provenance hash'ini çıkar ve paylaş | `generate.py provenance` |
| 5 | Gizli (açılış öncesi) görseli ve JSON'u IPFS'e yükle | Pinata / Filebase |
| 6 | **Sepolia'da** deploy et ve her şeyi dene | sncast + site + panel |
| 7 | Mainnet'e deploy et, Voyager'da doğrula | sncast |
| 8 | Siteyi yayınla | Netlify / Vercel |
| 9 | Ekip payını mintle, satışı aç | admin.html |
| 10 | Açılış (reveal) ve metadata kilidi | `generate.py metadata` + admin.html |

---

## 1. Araçları kur, derle, test et

macOS, Linux veya Windows'ta **WSL** (Ubuntu) kullan.

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.starkup.sh | sh
```

Yeni bir terminal aç. Starkup en son sürümleri kurar; bu proje Scarb 2.18.0 ve Starknet Foundry
0.64.0 ile yazıldı. `contract/.tool-versions` dosyası bu sürümleri asdf'e bildirir:

```bash
asdf install scarb 2.18.0
```

```bash
asdf install starknet-foundry 0.64.0
```

Sonra derle ve test et:

```bash
cd quantum-nft/contract
```

```bash
scarb build
```

```bash
snforge test
```

Beklenen: `40 passed`. İlk derleme OpenZeppelin paketlerini indirir; birkaç dakika sürebilir.
Hata alırsan çıktının tamamını bana gönder.

## 2. Deploy hesabı (ana cüzdanından AYRI)

Kontratın **sahibi (owner)** senin ana cüzdanın (Ready veya Braavos) olacak. Ama deploy işlemini
ayrı, içinde az STRK olan bir hesapla yapacağız. Böylece ana cüzdanının gizli anahtarı hiçbir
zaman bir dosyaya ya da terminale girmez. Deploy hesabının kontrat üzerinde **hiçbir yetkisi
olmaz.**

Önce test ağı (Sepolia) için:

```bash
sncast account create --network sepolia --name deployer
```

Çıktıdaki adrese test STRK'sı gönder. Ücretsiz test STRK'sı için:
https://starknet-faucet.vercel.app

Sonra hesabı ağa kur:

```bash
sncast account deploy --network sepolia --name deployer
```

Mainnet için aynı iki komutu `--network mainnet --name deployer-main` ile tekrarla. O adrese
ana cüzdanından **birkaç STRK** gönder; `account create` çıktısı tahmini ücreti gösterir.

> sncast bu hesabın anahtarını bilgisayarında düz bir dosyada saklar
> (`~/.starknet_accounts/`). O yüzden içinde sadece deploy ücretine yetecek kadar STRK tut.
> İş bitince kalanı ana cüzdanına geri gönder.

## 3. Görselleri üret

```bash
cd quantum-nft/metadata
```

```bash
python3 generate.py plan
```

Bu komut şunları üretir:

- `out/plan.csv`: her görselin özellikleri. 512 satırın hepsi farklıdır.
- `out/prompts.txt`: her görsel için hazır İngilizce prompt.
- `out/rarity.md`: nadirlik tablosu.

Şu an üretilmiş hâlleri zaten klasörde.

- Her prompt'u AI aracına ver. Görseli **satır numarasıyla** kaydet: `1.png`, `2.png`, …,
  `512.png`. Hepsini `metadata/images/` klasörüne koy.
- Hepsinde aynı tarzı, oranı (1:1) ve çözünürlüğü kullan. 1024×1024 yeterli.
- Ayrıca bir **gizli görsel** üret: açılıştan önce herkesin göreceği "süperpozisyon" görseli
  (ör. bulanık, parlayan bir küre). Adı `hidden.png` olsun ve 512'lik klasörün DIŞINDA dursun.
- Bir görsel kötü çıktıysa aynı prompt ile yeniden üret. Numara aynı kalmalı.
- **Lisans:** Kullandığın aracın ücretli planı ticari kullanıma izin vermeli. Midjourney,
  Leonardo, DALL·E/ChatGPT gibi araçların güncel kullanım şartlarını kontrol et.

Adet ya da özellik değiştirmek istersen önce `collection.json` içinde `supply` ve trait
ağırlıklarını değiştir. Sonra `python3 generate.py plan` komutunu yeniden çalıştır.

## 4. Provenance (hile yapılmadığının kanıtı)

Bütün görseller bitince:

```bash
python3 generate.py provenance --images-dir images
```

Çıkan hash'i mint'ten **önce** X/Discord'da sabitle. Bu hash, görsellerin sonradan değiştirilmediğini
kanıtlar. Ondan sonra hiçbir görseli değiştirme.

## 5. Gizli JSON'u IPFS'e yükle

1. `hidden.png` dosyasını Pinata'ya (https://pinata.cloud) **tek dosya** olarak yükle. Çıkan CID'yi
   kopyala. CID, `bafy…` ile başlayan uzun bir koddur.
2. JSON'u üret:
   ```bash
   python3 generate.py hidden --image-cid <HIDDEN_PNG_CID>
   ```
3. `out/hidden.json` dosyasını da tek dosya olarak yükle. Çıkan CID'yi kopyala.
   Kontratın `unrevealed_uri` değeri `ipfs://<HIDDEN_JSON_CID>` olacak.

> **512 görseli ve metadata'yı şimdi YÜKLEME.** Onlar açılış gününde yüklenecek (adım 10).
> Erken yüklersen insanlar hangi görselin nadir olduğunu önceden görür.

**IPFS dosya sınırı:** Pinata'nın ücretsiz planında toplam 500 dosya sınırı var. 512 görsel ve
512 metadata dosyası bu sınırı aşar. Seçeneklerin:

- **Filebase** (https://filebase.com): ücretsiz planda 5 GB, klasör veya CAR dosyası olarak
  yüklemeyi destekler.
- Pinata'nın ücretli planı: açılış ayında bir ay al, sonra iptal et.

Her iki durumda da **klasör olarak** yükle. Klasörün tek bir CID'si olur.

## 6. Sepolia'da (test ağı) dene: bu adımı ATLAMA

`contract` klasöründe çalıştır:

```bash
sncast --account deployer deploy --network sepolia --contract-name QuantumNFT --arguments '0xANA_CUZDAN_ADRESIN, "Superposed", "QBIT", "ipfs://HIDDEN_JSON_CID", 512_u256, 44000000000000000000_u256, 0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d, 5_u32'
```

| Sıra | Argüman | Anlamı |
|---|---|---|
| 1 | `0xANA_CUZDAN_ADRESIN` | Ready/Braavos adresin. Sahip ve ödemelerin gittiği adres (hazine). |
| 2 | `"Superposed"` | Koleksiyon adı |
| 3 | `"QBIT"` | Kısa simge |
| 4 | `"ipfs://HIDDEN_JSON_CID"` | 5. adımdaki gizli JSON |
| 5 | `512_u256` | Maksimum adet. **Sonradan sadece düşürülebilir, asla artırılamaz.** |
| 6 | `44000000000000000000_u256` | Fiyat: 44 STRK (18 sıfır = 1 STRK). Panelden değiştirilebilir. |
| 7 | `0x04718f…938d` | Resmi STRK kontratı. Mainnet ve Sepolia'da aynı adres. |
| 8 | `5_u32` | Cüzdan başı limit. 0 = sınırsız. Panelden değiştirilebilir. |

Çıktıdaki **Contract Address** değerini kopyala. Sonra:

1. `site/config.js` içinde `network: "sepolia"` yap ve `contractAddress` alanına adresi yaz.
2. Siteyi bilgisayarında aç:
   ```bash
   cd quantum-nft/site
   ```
   ```bash
   python3 -m http.server 8080
   ```
   Tarayıcıda `http://localhost:8080` (mint sitesi) ve `http://localhost:8080/admin.html` (panel)
   adreslerini aç.
3. Cüzdanını **Sepolia** ağına al ve şunları dene:
   - Panelden satışı aç → siteden 1 ve 3 adet mint et → STRK'nın hazineye gittiğini gör.
   - Cüzdan limitine takıl.
   - Ücretsiz mint (owner_mint) ve airdrop yap.
   - Fiyatı değiştir.
   - Sahte bir metadata klasörüyle reveal yap. Kilitleme (freeze) **yapma**, mainnet'te yaparsın.

Her şey düzgünse mainnet'e geç.

## 7. Mainnet deploy ve doğrulama

Aynı komutu `--account deployer-main --network mainnet` ile çalıştır:

```bash
sncast --account deployer-main deploy --network mainnet --contract-name QuantumNFT --arguments '0xANA_CUZDAN_ADRESIN, "Superposed", "QBIT", "ipfs://HIDDEN_JSON_CID", 512_u256, 44000000000000000000_u256, 0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d, 5_u32'
```

Kaynak kodunu Voyager'da doğrula. Bu, insanların güvenmesi için önemli. Class hash'i deploy
çıktısında bulursun:

```bash
sncast verify --class-hash <CLASS_HASH> --contract-name QuantumNFT --verifier voyager --network mainnet
```

Kontrol listesi (Voyager'da kontratın "Read" sekmesinden):

- `owner` = senin ana cüzdanın
- `mint_info` doğru değerleri gösteriyor
- `treasury` = senin ana cüzdanın

## 8. Siteyi yayınla

`site/config.js` dosyasını düzenle:

- `network: "mainnet"`
- `contractAddress`: mainnet adresi
- `mintStartsAt`: isteğe bağlı geri sayım
- `links`: X ve Discord linklerin

Sonra iki yoldan birini seç:

- **Netlify Drop** (en kolayı): https://app.netlify.com/drop adresine `site` klasörünü sürükle-bırak.
  `_headers` dosyası güvenlik başlıklarını otomatik uygular.
- **Vercel:** `site` klasörünü proje olarak yükle. `vercel.json` aynı işi yapar.

İstersen bir alan adı bağla. Paneli herkes açabilir ama sadece sahip cüzdan işlem yapabilir.
Yine de linkini paylaşma.

> İstersen RPC'yi güçlendir: Alchemy, Infura veya Chainstack'ten ücretsiz bir Starknet anahtarı
> al ve `config.js` içinde `rpcUrls.mainnet` listesinin **başına** ekle.

## 9. Mint günü

`admin.html` sayfasını aç ve ana cüzdanınla bağlan.

1. **Ekip / hediye payı:** "Ücretsiz mint et" ile kendine ayır, ör. 32 adet. Tek işlemde en fazla 100.
2. Erken destekçilere **airdrop**: her satıra bir adres yaz, tek işlemde en fazla 100 adres.
3. **Satışı AÇ.**
4. Satış yavaşlarsa iki seçeneğin var:
   - Fiyatı düşür (fiyat değişikliği anında geçerli olur).
   - **Arzı düşür:** basılan miktara indirirsen koleksiyon "tükendi" olur. Bu geri alınamaz.

## 10. Açılış (reveal): adil karıştırma

Amaç: ne sen ne de alıcılar hangi token'ın nadir çıkacağını önceden bilmesin.

1. Açılıştan **önce** duyur: "Karıştırma seed'i Starknet'in N numaralı bloğunun hash'i olacak."
   N için 1-2 saat sonrasına denk gelen bir blok numarası seç (Voyager'da güncel bloğu görürsün).
2. Satışı kapat. Kalan varsa ya arzı düşür ya da kendine mintle.
3. 512 görseli **klasör olarak** IPFS'e yükle → `IMAGES_CID`.
4. N bloğu oluşunca Voyager'dan hash'ini al ve metadata'yı üret:
   ```bash
   python3 generate.py metadata --image-cid <IMAGES_CID> --seed 0xBLOK_HASHI --images-dir images
   ```
   Bu, `out/metadata/` klasörünü üretir: uzantısız `1`, `2`, … `512` dosyaları. Ayrıca
   `out/reveal_map.csv` dosyasını yazar (hangi token hangi görseli aldı).
5. `out/metadata` **klasörünü** yükle → `META_CID`. Tarayıcıda
   `https://ipfs.io/ipfs/<META_CID>/1` adresinin açıldığını kontrol et.
6. Panel → "Açılışı yap" alanına `ipfs://<META_CID>/` yaz. **Sondaki `/` şart**; panel ve kontrat
   bunu kontrol eder.
7. Pazar yerinde birkaç NFT'nin doğru göründüğünü kontrol et. Sonra "Metadata'yı KALICI kilitle".
   Bu **geri alınamaz**; bundan sonra linkler asla değişmez.

`reveal_map.csv` dosyasını, seed'i ve provenance hash'ini birlikte paylaş. Böylece herkes
karıştırmanın dürüst yapıldığını kendisi kontrol edebilir.

## 11. Pazar yerleri

Starknet'teki NFT pazar yerleri: **Element** (element.market), **Pyramid** ve **Flex**. Yeni
koleksiyonlar genelde zincirden otomatik bulunur. Doğrulanmış rozet ve koleksiyon sayfası için
pazar yerinin başvuru formunu ya da X hesabını kullan. Royalty (%5) kontratta ERC-2981 olarak
tanımlı, ancak pazar yerleri bunu uygulamak **zorunda değil**.

---

## Güvenlik kuralları (önemli)

- **Gizli anahtarını ya da kurtarma kelimelerini kimseyle paylaşma**, hiçbir siteye yazma.
  "Destek ekibi" ya da "mod" diye yazan kişiler dolandırıcıdır.
- `renounce_ownership` fonksiyonunu **ÇAĞIRMA**. Panelde bilerek yok. Çağırırsan sahiplik sonsuza
  dek kaybolur; fiyat, açılış ve kilit gibi işlemleri bir daha yapamazsın.
- Sahipliği başka cüzdana devretmek istersen iki adımlı çalışır: Voyager'da `transfer_ownership`
  çağrılır, sonra yeni cüzdan `accept_ownership` ile kabul eder. Yanlış adrese devir böylece
  önlenir.
- Hazine adresini değiştirirken **borsa yatırma adresi kullanma**; kendi cüzdanını kullan. Kontrat
  ve panel, NFT ve STRK kontrat adreslerini hazine olarak kabul etmez.
- Duyurularda kontrat adresini hep aynı yerden paylaş (sitenin alt kısmı + sabitlenmiş tweet).
  Sahte mint siteleri çıkabilir.
- Cüzdan limiti birden fazla cüzdanla aşılabilir. Bu her NFT kontratında böyledir; limit sadece
  kaba bir adalet aracıdır.

## Kontrat neyi garanti ediyor

- Arz **asla artırılamaz**, sadece düşürülebilir (basılan miktarın altına inemez).
- Ödemeler kontratta beklemez, her mint'te doğrudan hazineye gider. Kontratta çalınacak para olmaz.
- Site her mint'te sadece gereken kadar izin (approve) ister; **sınırsız onay yok**. Fiyat sen
  işlemi onaylarken yükseltilse bile alıcıdan fazla para çekilemez. Bunun için ayrı bir test var.
- Kontrat yükseltilemez: kod deploy edildikten sonra kimse değiştiremez, sen dahil.
- Metadata kilitlendikten sonra linkler sonsuza dek sabit kalır.
- Mint fonksiyonu alıcıya dış çağrı yapmaz (`mint`, `safe_mint` değil). Bu yüzden yeniden giriş
  (reentrancy) saldırısı olmaz.
- ERC-721, sahiplik ve royalty işlemleri denetlenmiş OpenZeppelin Cairo bileşenleriyle yapılıyor.

## Sık sorulanlar

**Adet veya fiyatı değiştirmek istiyorum.**
Fiyat ve cüzdan limiti her zaman panelden değişir. Adet deploy'da belirlenir; sonradan sadece
azaltılabilir. Örneğin 555 istiyorsan iki yeri değiştir:
- `collection.json` → `"supply": 555`, sonra `generate.py plan` komutunu yeniden çalıştır.
- Deploy argümanı → `555_u256`.

**Ücretsiz mint yapmak istiyorum.**
Panelden fiyatı `0` yap. Ücretsiz mintte bot riski yüksek olur; limiti 1-2'de tut.

**Mobilde mint nasıl yapılır?**
Siteyi Braavos ya da Ready uygulamasının içindeki tarayıcıdan aç. Sitede bunun için bir
"Braavos'ta aç" butonu var.

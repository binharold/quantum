# SUPERPOSED: araştırma, öneriler ve plan

*Hazırlanma tarihi: 6 Aralık 2026. Fiyatlar ve haberler bu tarihe aittir ve çok hızlı değişiyor.*

## 1. Kısa sonuç

- **Öneri: 512 adet, adet başı 44 STRK, cüzdan başı en fazla 5.** 512 = 2⁹ ettiği için her NFT 9
  kübitlik bir kuantum yazmacının bir "taban durumu" olur (ör. `|010011101⟩`). Hikâye sayının
  kendisinden doğuyor.
- Senin ilk fikrin olan 555 × 44 de olur. 512'nin farkı, sayının konsepte anlam katması ve az
  da olsa daha kolay tükenmesi.
- **Zamanlama çok iyi.** 3 Aralık 2026'da StarkWare, kuantuma dayanıklı bir Layer 1 planını
  açıkladı ve STRK bir günde yaklaşık %40–44 yükseldi. "Kuantum" şu an Starknet'in ana gündemi.
- **Asıl risk:** NFT piyasası 2022 zirvesinin çok altında ve Starknet'teki NFT pazarı küçük.
  Satışı belirleyecek olan sanat değil, mint'ten önce kurulan topluluk. Hedef: en az 1.000–1.500
  gerçekten ilgili takipçi.
- **Benim eklediğim fikir: "Gözlem penceresi".** Mint 72 saat açık kalır. Satılmayanlar
  "gözlemlenmeden çöker" ve arz kalıcı olarak basılan adede düşürülür. Bu, satış yavaş giderse
  ortaya çıkacak riski hikâyenin bir parçasına çeviriyor. Kontratta bunun için hazır bir
  fonksiyon var: `reduce_max_supply`.

## 2. Piyasa araştırması

### 2.1 NFT piyasası (2026)

- Ethereum'da aylık NFT hacmi yaklaşık **720 milyon $**. Bu, 2022 zirvesinin yaklaşık %79 altında,
  2024 dibinin ise yaklaşık %50 üstünde
  ([cleansky](https://cleansky.io/blog/nft-market-2026/),
  [bex](https://bex.co/blog/2026/03/14/nft-k-shaped-recovery-2026-utility-infrastructure-pfp-speculation)).
- PFP hacmi birkaç büyük koleksiyonda toplanmış durumda. Bir kaynağa göre mint edilen
  koleksiyonların yaklaşık **%96'sında anlamlı bir işlem yok**
  ([intokened](https://intokened.com/en/articles/the-end-of-the-nft-era-how-the-market-fell-98-from-its-peak-and-what-s-left-in-2026)).
- Küçük koleksiyon rehberlerinin ortak tavsiyeleri
  ([finpr](https://finpr.agency/tpost/how-to-start-an-nft-collection),
  [themintlab](https://themintlab.xyz/how-to-create-an-nft-collection-in-2026-step-by-step-guide/)):
  - Küçük arz.
  - Mint'ten 4–8 hafta önce topluluk kurmaya başlamak.
  - Arzın **2–3 katı** kadar ilgili takipçi.
  - Önce küçük bir test mint'i.
- Not: Bu kaynakların bir kısmı pazarlama blogu. Rakamlar yön göstersin, kesin bilgi diye
  okunmasın.

### 2.2 Starknet NFT pazarı

- Aktif pazar yerleri: **Element** (çok zincirli, Starknet destekli), **Pyramid** (Starknet'e özel,
  izinsiz launchpad'i var) ve **Flex**
  ([starknet.io dapps](https://www.starknet.io/dapps/),
  [alchemy](https://www.alchemy.com/dapps/list-of/nft-marketplaces-on-starknet),
  [braavos/pyramid](https://braavos.app/pyramid-nft-marketplace-starknet/)).
- 2026'ya ait güvenilir bir Starknet NFT hacim verisi **bulamadım**. Bu, pazarın küçük olduğuna
  işaret ediyor. Alıcı kitlen çoğunlukla STRK tutan Starknet kullanıcıları ve kuantum hikâyesine
  ilgi duyanlar olacak.
- Cüzdanlar:
  - **Ready X** (eski adı Argent X; Chrome mağazasında "Ready X: Starknet wallet") ve
    **Braavos**.
  - Site, Starknet Wallet API'yi kullanan her cüzdanı otomatik bulur.
  - Mobilde siteyi cüzdan uygulamasının içindeki tarayıcıdan açmak gerekiyor.
  - Kaynaklar: [Ready App Store](https://apps.apple.com/us/app/ready-x/id6744935604),
    [get-starknet](https://github.com/starknet-io/get-starknet).

### 2.3 Kuantum gündemi ve STRK (Aralık 2026)

- **3 Aralık 2026:** StarkWare, Ethereum'dan ayrılan, kuantuma dayanıklı yeni bir Layer 1 planını
  açıkladı. Bu zincirin yerel varlığı STRK olacak.
  - Planlanan takvim: 45 gün içinde açık testnet, 2027'nin ilk çeyreğinde mainnet.
  - Planın öncesinde yapılan yönetişim oylamasında katılımın %93,52'si bu araştırmayı destekledi.
  - Nikita Bier danışman olarak katıldı.
  - STRK aynı gün yaklaşık %40–44 yükseldi.
  - Kaynaklar: [tokenpost](https://www.tokenpost.com/news/technology/68308),
    [coinpaprika](https://coinpaprika.com/news/strk-soars-40-day-starknet-races-beat-quantum),
    [finscans](https://finscans.com/news/2026/12/03/starknet-strk-jumps-436-on-quantum-resistant-l1-plans-and),
    [briefs](https://www.briefs.co/news/strk-pops-as-starknet-lays-out-quantum-resistant-l1-plans-an/).
- **Teknik zemin:**
  - Starknet'teki STARK kanıtları hash tabanlı.
  - Hesaplar akıllı kontrat olduğu için her hesap kendi imza şemasını seçebiliyor.
  - Falcon-512 kullanan kuantum sonrası bir hesap mainnet'te gösterildi, ama henüz denetlenmedi
    ve sıradan kullanıcılar için hazır değil.
  - StarkWare'in yol haritası tam kuantum güvenliğini 2027'ye koyuyor.
  - Kaynaklar: [starknet.io](https://www.starknet.io/blog/quantum-resistance/),
    [quantumcomputingreport](https://quantumcomputingreport.com/starkware-outlines-post-quantum-cryptographic-roadmap-for-starknet-architecture/),
    [starkware](https://starkware.co/blog/what-chains-can-become-post-quantum/).
  - Bu yüzden sitede "kuantuma dayanıklı" gibi kesin bir teknik iddia **kullanmadım**. Yerine
    "kuantum sonrası çağ için doğdu" yazdım. Hikâye (lore) kısmı ise açıkça kurgu.
- **STRK fiyatı:** Kaynağa ve saate göre yaklaşık **0,044–0,069 $** arasında
  ([coincentral](https://coincentral.com/starknet-strk-price-surges-96-as-quantum-security-plans-fuel-investor-interest),
  [okx](https://www.okx.com/en-us/orbit/insight/94634349610496)).
- **Yakın risk:** 15 Aralık 2026'da yaklaşık **127 milyon STRK'nın kilidi açılıyor**
  ([coincentral](https://coincentral.com/starknet-strk-price-surges-96-as-quantum-security-plans-fuel-investor-interest),
  [tokenomist](https://tokenomist.ai/starknet)).

## 3. Adet ve fiyat analizi

STRK = 0,045 $ ve 0,069 $ iki senaryosu, maksimum hasılat (hepsi satılırsa):

| Seçenek | Adet | Fiyat | Toplam STRK | 0,045 $'dan | 0,069 $'dan | Yorum |
|---|---:|---:|---:|---:|---:|---|
| **Önerilen** | **512** | **44** | **22.528** | **~1.014 $** | **~1.554 $** | 2⁹ hikâyesi, makul satış ihtimali |
| Senin fikrin | 555 | 44 | 24.420 | ~1.099 $ | ~1.685 $ | %8 daha fazla hasılat, %8 daha zor tükenir |
| Az ve pahalı | 256 | 88 | 22.528 | ~1.014 $ | ~1.554 $ | 2⁸; takipçi kitlen küçükse en güvenlisi |
| Çok ve ucuz | 1024 | 22 | 22.528 | ~1.014 $ | ~1.554 $ | Tükenmesi zor; önermiyorum |

**Neden 44 STRK?**
44 STRK yaklaşık 2–3 $ ediyor. Bu, düşünmeden alınabilecek bir fiyat. Zayıf bir piyasada
koleksiyonun **tükenmesi**, yüksek fiyattan çok daha değerli. Tükenen koleksiyon ikinci el
piyasada fiyat bulur ve royalty geliri (%5) oradan gelir.

**Ayarlar:**

- **Ekip / hediye payı:** 32 adet (%6,25). `owner_mint` ile, satış açılmadan önce ayır.
- **Cüzdan limiti 5, işlem başı en fazla 20:** Botları yavaşlatır. Tam engel değil; birden fazla
  cüzdanla aşılabilir.
- **Fiyat STRK cinsinden sabit:** STRK çok oynak. Fiyat dolar bazında 2–5 $ aralığının dışına
  çıkarsa panelden tek tıkla güncelle.
  - Fiyatı düşürmek alıcının aleyhine işlemez.
  - Fiyatı yükseltirsen, cüzdanında onay bekleyen alıcının işlemi sadece başarısız olur; fazla
    para çekilmez (sitedeki tam tutar onayı sayesinde).
- **İsteğe bağlı erken fiyat:** İlk 24 saat 33 STRK, sonra 44 STRK. Panelden elle yaparsın.

**Gözlem penceresi (önerim):**
Mint'i 72 saatle sınırla. Süre bitince panelden "Arzı düşür" ile arzı basılan adede indir.
"Gözlemlenmeyen durumlar çöktü" diye duyur. Böylece koleksiyon her durumda "tükendi" olur.
Kalan arzı satmaya çalışırken fiyatın düşmesi gibi kötü bir görüntü oluşmaz.

## 4. Konsept: SUPERPOSED

- **Hikâye:** Q-Day geldiğinde eliptik eğrilerle korunan zincirler savunmasız uyanır. Kanıtları
  hash'lerden yapılmış Starknet ise irkilmez. Olayın gürültüsünden 512 varlık doğar. Her biri
  gözlemlenene kadar bütün durumlarda aynı anda vardır. Sahiplerine **Gözlemci** denir.
- **Açılış öncesi:** Bütün NFT'ler aynı "süperpozisyon" görselini gösterir. Açılışta dalga
  fonksiyonu "çöker" ve gerçek görsel ortaya çıkar. Kontrat bunu doğrudan destekliyor.
- **Özellikler** (`metadata/collection.json`):

  | Özellik | Seçenek sayısı | Not |
  |---|---:|---|
  | Quantum State | 7 | Nadirlik omurgası |
  | Form | 6 | |
  | Aura | 7 | |
  | Eyes | 5 | |
  | Headpiece | 6 | |
  | Artifact | 6 | |
  | Background | 6 | |
  | Basis State | 512 | Her token için benzersiz, ör. `|000000101⟩` |

  - **Quantum State** dağılımı: |0⟩ %30 · |1⟩ %25 · |+⟩ %18 · |−⟩ %12 · |ψ⟩ %9 · Bell %5 ·
    **Q-Day %1 (sadece 5 adet)**.
  - 512 kombinasyonun hepsi farklı. Tam dağılım `out/rarity.md` dosyasında.
- **Adil açılış:**
  1. Görsellerin SHA-256 parmak izi (provenance) mint'ten önce yayınlanır.
  2. Karıştırma, önceden duyurulan gelecekteki bir Starknet bloğunun hash'iyle yapılır.
  3. Kimse (ekip dahil) nadir olanları seçemez, herkes bunu kendisi doğrulayabilir.

## 5. Ek fikirler (bedava ya da çok ucuz)

1. **Canlı açılış:** X Spaces'te seed bloğunun oluşmasını birlikte bekle, açılışı canlı yap.
2. **Q-Day sahipleri (5 kişi):** Kişiye özel 1/1 eser ya da baskı. Sınırlı ve somut bir ödül.
3. **Dolanık çiftler:** 26 "Bell State" NFT'yi açılıştan sonra 13 çifte böl. İki eşini birden
   tutan kişi bir sonraki sezonda öncelik kazansın. Tamamen sosyal bir mekanik; kontrat değişikliği
   gerektirmez.
4. **Taban durumu oyunu:** Her token'ın 9 bitlik kimliği var. "Kendi taban durumunu paylaş"
   kampanyası; `|101010101⟩` gibi güzel desenler kendi aralarında koleksiyonluk olur.
5. **Sezon 2 ("Entangled"):** Sahiplere öncelik. Ancak **getiri vaadi verme**; "yatırım değil,
   koleksiyon" dilini koru.

## 6. Pazarlama planı (öneri takvimi)

| Ne zaman | Yapılacak |
|---|---|
| 1. hafta (şimdi) | X hesabı aç; logo + hidden görseli + 3–5 bulanık önizleme paylaş. Hikâyeyi bir thread olarak anlat. Görselleri üretmeye başla. |
| 2. hafta | Günlük önizlemeler ("bir durum gözlemlendi…"). Starknet topluluklarıyla (Türk Starknet toplulukları dahil) iletişim kur. Ücretsiz mint çekilişleri yap (ekip payından). |
| 3. hafta | Sepolia'da test bitmiş olsun. Provenance hash'ini sabitle. Mint tarihini ve 72 saatlik pencereyi duyur. Siteyi geri sayımla aç. |
| Mint günü | Satışı aç. Her 50 mint'te bir ilerleme paylaş. |
| Pencere sonu | Arzı düşür (gerekirse). Seed bloğunu duyur. Canlı açılışı yap, sonra kilitle. |
| Sonrası | Nadirlik tablosu, Q-Day sahiplerine ödül, pazar yerinde doğrulanmış rozet başvurusu. |

**Zamanlama önerisi:** StarkWare'in açıkladığı kuantum L1 **testnet'i 45 gün içinde** bekleniyor.
Bu, yaklaşık Ocak 2027 ortasına denk geliyor. Mint'i bu habere yakın bir tarihe koymak gündemi
arkana alır. Yılbaşı haftası genelde ölü geçer; o haftadan kaçın.

**Yapma:** Sahte takipçi ya da bot etkileşimi satın alma; Starknet topluluğu küçük ve fark eder.
"Kesin kazandırır" gibi vaatlerde bulunma.

## 7. Maliyetler (tahmini)

| Kalem | Maliyet |
|---|---|
| AI görsel aracı (1 ay ücretli plan, ticari lisans) | ~10–30 $ |
| IPFS: Filebase ücretsiz ya da Pinata 1 ay | 0–20 $ |
| Gas (hesap kurulumu + declare + deploy + panel işlemleri) | birkaç STRK |
| Site barındırma (Netlify / Vercel) | ücretsiz |
| Alan adı (isteğe bağlı) | ~10–15 $/yıl |

Toplam 100 $'ın altında kalır.

## 8. Riskler

1. **Talep riski:** Starknet'te NFT talebi küçük ve en büyük belirsizlik bu. Topluluk olmadan
   mint açma. "Gözlem penceresi" bu riski yumuşatır.
2. **STRK oynaklığı:** 15 Aralık'taki 127 milyon STRK'lık kilit açılımı fiyatı düşürebilir. Fiyatı
   dolar bazında takip et.
3. **Ağ değişikliği belirsizliği:** Starknet'in yeni bir L1'e taşınma planı henüz netleşmedi.
   Mevcut Starknet varlıklarının (NFT'ler dahil) nasıl etkileneceği resmi olarak açıklanmadı.
   Gelişmeleri takip et.
4. **Kesintiler:** 2025–2026'da Starknet mainnet'te birkaç saatlik duruşlar yaşandı
   ([cointelegraph](https://cointelegraph.com/news/starknet-hit-by-fresh-downtime-team-probes-cause)).
   Mint günü bir duruş olursa sakin bir duyuru yeter; kontrat etkilenmez.
5. **Royalty uygulanmayabilir:** ERC-2981 sadece bilgi verir; pazar yerleri ödemek zorunda değil
   ([EIP-2981](https://eips.ethereum.org/EIPS/eip-2981)).
6. **Yasal / vergi:** Kripto ile elde edilen gelirin vergisel durumu için bir mali müşavire danış.
   Koleksiyonu yatırım aracı gibi pazarlama.
7. **AI lisansı:** Kullandığın aracın şartları ticari satışa izin vermeli. Başka bir eserin ya da
   markanın karakterlerini prompt'lara koyma.

## 9. Teknik özet ve güvenlik incelemesi

### Kontrat (`contract/src/quantum_nft.cairo`)

**Temel:** Cairo 2.18 ve OpenZeppelin 4.0.1 üzerine kurulu. Kullanılan bileşenler: ERC-721,
iki adımlı Ownable, ERC-2981 royalty ve SRC5.

**Fonksiyonlar:**
- Herkese açık: `mint(adet)`.
- Sadece sahip: `owner_mint`, `airdrop`, fiyat / limit / satış / hazine ayarları,
  `reduce_max_supply`, `reveal`, `freeze_metadata`.

**Güvenlik kararları:**
- Önce kontroller ve durum güncellemeleri, en son ödeme (checks-effects-interactions).
- `safe_mint` yerine `mint` kullanılıyor; alıcıya dış çağrı yapılmaz, reentrancy olmaz.
- Ödeme her mint'te doğrudan hazineye gider; kontratta para birikmez.
- Arz sadece düşürülebilir.
- Hazine adresi sıfır adres, NFT kontratının kendisi ya da STRK kontratı olamaz. Bu kural bu
  turda eklendi.
- Reveal linki boş olamaz ve "/" ile bitmek zorunda.
- Metadata kalıcı olarak kilitlenebilir; kilit sadece açılıştan sonra mümkün.
- Kontrat yükseltilemez.
- Pazar yerlerinin metadata'yı yenilemesi için EIP-4906 olayı yayınlanıyor.

**Testler:** 40 snforge testi. Kapsananlar: ödeme, limitler, arz, yetkiler, açılış, kilit,
royalty ve fiyat artışında fazla para çekilememesi.

**⚠ Derleme:** Bu ortamda derleme izni olmadığı için kontrat **derlenmedi ve testleri
çalıştırılmadı**. Yayından önce `scarb build` ve `snforge test` şart (BENI-OKU.md, adım 1).

### Mint sitesi (`site/`)

- Bağımlılık yok, saf JavaScript. Türkçe / İngilizce.
- Kontrattan canlı veri okur; RPC adresleri sırayla denenir, biri çökerse diğerine geçer.
- Tek işlemde iki çağrı yapar: tam tutar kadar `approve` ve `mint`. Sınırsız onay istemez.
- Kontrattaki ödeme token'ı config'deki STRK adresiyle aynı değilse mint butonunu kapatır.
- Güvenlik önlemleri: sıkı CSP, `innerHTML` hiç kullanılmıyor, `frame-ancestors 'none'`
  (clickjacking'e karşı) ve diğer güvenlik başlıkları.

### Yönetim paneli (`site/admin.html`)

- Bütün sahip işlemleri tek sayfada. `renounce` ve sahiplik devri bilerek yok.
- Girdi kontrolleri:
  - Adres formatı ve aralığı.
  - Airdrop listesinde tekrar eden adres, 100 sınırı.
  - Sadece ASCII link, "/" kuralı.
  - Arz artırma denemesi.
  - Royalty en fazla %10.
  - Hazine olarak kontrat adresi.
- Geri alınamaz işlemlerde (kilit, arz düşürme, hazine değişikliği) onay sorusu çıkar. Kilit
  için iki kez sorulur.

### Otomatik testler (bu ortamda çalıştırıldı)

- Playwright ile uçtan uca, sahte cüzdan ve sahte RPC kullanılarak.
- Mint sitesi: bütün kontroller geçti.
- Yönetim paneli: 46 kontrolün hepsi geçti.
- Üretilen calldata (`approve`, u256, ByteArray, Span) **starknet.js'in kendi kodlamasıyla
  birebir karşılaştırıldı**.
- `generate.py`: 512 benzersiz kombinasyon, eksik görsel ve hatalı CID kontrolleri ve tohumlu
  karıştırma test edildi.

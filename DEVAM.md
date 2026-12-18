# Devam notu (Claude için) — son güncelleme 2026-12-03

Bu dosya, işe başka bir bilgisayarda/oturumda devam edilirken bağlamı aktarmak içindir.
Yeni oturumda: "DEVAM.md'yi oku, kaldığımız yerden devam et."

## Proje ve anlaşma
- TYG Oto Kurtarma (Ankara çekici / oto kurtarma) sitesi 2026-12-02'de müşteriye teslim edildi;
  2 ayda bir dönemlik SEO bakımı yapılıyor.
- Hedef: Google'da "Ankara oto kurtarma", "Ankara çekici", "en yakın çekici" ve ilçe/semt aramalarında 1. sıra ve orada kalmak.
  (1. sıra garanti edilemez; müşteriye dürüstçe söylenmeli.)
- Güncellemeler doğrudan bu repoya (main) push edilir; Netlify push'ta otomatik yayınlar.

## KESİN KURAL
**Sitede hiçbir yerde sigorta / sigortalı / kasko konusu geçmeyecek.** Yeni içerikte de kullanma.
Build sonrası kontrol: `dist` içindeki HTML'lerde "sigorta" ve "kasko" sayısı 0 olmalı.

## İletişim bilgileri
- Telefon: 0546 512 06 14 (`+905465120614`), WhatsApp `905465120614`
- E-posta: tygotokurtarma@gmail.com

## Barındırma
- Netlify projesi `basoftworks-demo` (yalnızca proje adı; demo değil). Birincil ve tek adres: https://tygotokurtarma.com.tr
  Sitede demo.basoftworks.com.tr bağlantısı yok (2026-12-03 kaldırıldı); build yalnızca eski bağlantılar için 301 yazar.
- Build: `node scripts/build.mjs` → `dist/` (ayrıntılar README'de). Ortam değişkeni `BUILD_HOOK_URL` ayarlı.
- Yönetim paneli: `/admin.html`. Panel kaydı Netlify Blobs'ta tutulur, build sırasında
  `https://basoftworks-demo.netlify.app/api/content` adresinden okunur.
- Panel şifresi Netlify ortam değişkeni `ADMIN_PASS` ile belirlenir.

## Güvenlik (2026-12-02)
- `ADMIN_PASS` 12 karakterden kısaysa panel girişi tamamen kapalı (403).
- Aynı IP'den 15 dk içinde 5 hatalı giriş → 30 dk engel (Blobs store `giris-korumasi`).
- Oturum imzası SESSION_SECRET + ADMIN_PASS'ten türetilir: şifre değişince tüm açık oturumlar düşer.
- Panel kaydında telefon/WhatsApp/e-posta/harita linki biçim kontrolü (javascript: bağlantısı girilemez).
- netlify.toml: CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, HSTS. Admin sayfası çerçevelenemez.
  Yeni bir dış kaynak (ör. Google Analytics) eklenirse CSP'ye o alan adı eklenmeli, yoksa tarayıcı engeller.

## Alan adı: tygotokurtarma.com.tr (Metunic)
- 2026-12-02'de alındı. Metunic DNS: `A @ 75.2.60.5`, `CNAME www → basoftworks-demo.netlify.app`.
- Netlify'da `tygotokurtarma.com.tr` ve `www` alias olarak eklendi. `seo.json > siteUrl` zaten bu adreste,
  yani canonical, sitemap ve schema bu adresi gösteriyor.
- **Durum (2026-12-02 gece):** .tr kayıt sistemi alan adını henüz yayınlamadı; ns.tr sunucularında kaydı yok.
  Metunic desteğinin yanıtı: .tr DNS güncellemeleri 09–21 arası saat başı, ayrıca 01.00 ve 06.00'da yapılıyor;
  alan adı 2026-12-03 saat 01.00 güncellemesiyle yönlenecek. Sonrasında açılmadıysa Metunic'e tekrar yazılmalı.
- **Kontrol (2026-12-03 01.17):** 01.00 güncellemesinde de yayınlanmadı. 8 ns.tr sunucusunun hepsi "alan adı yok" diyor.
  Metunic paneli: durum *Aktif*, sunucular ns1/ns2.metunic.com.tr; Metunic sunucularındaki kayıtlar doğru
  (`A 75.2.60.5`, `www → basoftworks-demo.netlify.app`). Yani eksik olan yalnızca .tr kayıt merkezindeki yayın.
  Sıradaki gece güncellemesi 06.00. O da olmazsa Metunic'e alan adının .tr tarafına neden gönderilmediği sorulmalı.
- **Kontrol (2026-12-03 02.47):** Alan adı yayına girdi (8.8.8.8 ve 1.1.1.1: `A 75.2.60.5`, www → Netlify).
  Ancak HTTPS sertifikası hâlâ yalnızca demo.basoftworks.com.tr'yi kapsıyor; https://tygotokurtarma.com.tr SSL hatası veriyor.
  **Yapılacak (1 dk):** Netlify › basoftworks-demo › Domain management › HTTPS › *Renew certificate* › onayla.
  Sertifika gelince (birkaç dakika) aynı sayfada tygotokurtarma.com.tr › Options › *Set as primary domain*.
  Bu ikisi bitmeden ana adres değiştirilmedi (sertifikasız değiştirmek siteyi bozardı).
  Search Console, Bing ve Yandex bu yüzden henüz yapılmadı; yerel rehber kayıtları bilerek yapılmadı (adres bekleniyor).
- **Kontrol (2026-12-03 06.17):** Durum aynı. Alan adı çözülüyor, sertifika kendiliğinden gelmedi (SSL hatası),
  demo adresi 200 ile çalışıyor. Yukarıdaki *Renew certificate* adımı kullanıcı tarafından yapılmalı.
- **2026-12-03 sabah — TAMAMLANDI:** Sertifika yenilendi, `tygotokurtarma.com.tr` Netlify'da birincil alan adı.
  www, http ve eski demo adresi 301 ile https://tygotokurtarma.com.tr'ye yönleniyor (`scripts/build.mjs` → `dist/_redirects`).
  Search Console: `https://tygotokurtarma.com.tr/` URL-ön eki mülkü HTML dosyasıyla doğrulandı
  (`googlefcae0e888cea3541.html` repo kökünde ve STATIC listesinde — **silmeyin**). `sitemap.xml` gönderildi
  (ilk okuma "Getirilemedi": alan adı yeni açıldığı için, Google tekrar deneyecek), ana sayfa için dizine ekleme istendi.
  Bing: GSC'den içe aktarıldı, sitemap "Success" (54 URL). Google sitemap da "Başarılı" (54 URL).
  IndexNow: anahtar `7ad4eb71e8f6fe10119588382ac2a51a.txt` (repo kökü + STATIC, **silmeyin**);
  `netlify/functions/deploy-succeeded.mjs` her üretim yayınından sonra sitemap'teki tüm adresleri Bing/Yandex'e bildirir.
  İlk elle gönderim: 54 URL → 202 (kabul).
  Yandex: yapılmadı. Yerel rehberler: adres/İşletme Profili sonrası.
  Erişim: şimdilik yalnızca site sahibi (GSC ve Bing'de başka kullanıcı yok; kullanıcı istemedi).
  Teslim istenirse: müşterinin e-postasını Search Console (Ayarlar › Kullanıcılar ve izinler) ve Bing (Settings › User management)
  hesaplarına sahip olarak ekleyin.
  Kontrol: `Resolve-DnsName tygotokurtarma.com.tr -Server 8.8.8.8`

### Alan adı açılınca yapılacaklar
1. Netlify › Domain management: tygotokurtarma.com.tr'yi **birincil (primary)** yap; HTTPS sertifikasının çıktığını doğrula.
2. Eski adreslerden (demo.basoftworks.com.tr, tyg.basoftworks.com.tr) 301 yönlendirme.
   GitHub Pages kopyası (`CNAME` dosyası, tyg.basoftworks.com.tr) kapatılmalı; yoksa kopya içerik oluşur.
3. Google Search Console: mülkü ekle (kullanıcı Google hesabıyla giriş yapmalı), doğrula, `sitemap.xml` gönder,
   ana sayfa ve önemli sayfalar için dizine ekleme iste.

## Yapılan SEO işi (2026-12-02)
- Ana sayfa içeriği HTML'e prerender ediliyor; schema.org @graph (AutomotiveBusiness, WebSite, FAQPage, BreadcrumbList, Service, BlogPosting).
- 25 ilçe sayfası `/<ilce>-oto-kurtarma/`, 6 hizmet sayfası `/hizmetler/<slug>/`.
- 17 semt sayfası `/<semt>-cekici/` (`seo.json > semtler`).
- Fiyat sayfası `/ankara-cekici-fiyatlari/`; rakam yok, müşteri fiyat verirse eklenebilir.
- Blog `/blog/`, 3 yazı (`seo.json > blog`).
- Başlıklarda "En Yakın Çekici". Toplam 54 URL sitemap'te.
- Rakip analizi: üst sıradaki siteler ilçe ve semt sayfaları, fiyat sayfası, SSS, Google İşletme Profili ve yorum sayısıyla öne çıkıyor.

## SEO raporu ve PageSpeed düzeltmeleri (2026-12-03)
- SEO raporu (B.A Softworks aracı, 91 puan) maddeleri: meta açıklamalar 120–157, başlıklar ≤60 karakter.
  build.mjs'de `fit()` adaylardan sığanı seçiyor; sınırı aşan sayfa olursa build "UYARI" yazar.
- Loader logosuna alt metin eklendi. Hizmet/blog "Detaylı bilgi" linklerine aria-label eklendi.
- Raporda "LocalBusiness yok" maddesi yanlış alarm: AutomotiveBusiness ve EmergencyService, LocalBusiness'ın alt türleri.
  Rapor aracının bu alt türleri tanıması gerekiyor. Sokak adresi İşletme Profili açılınca panelden girilecek.
- Bilerek yapılmayanlar: sosyal medya linkleri (hesap yok). Google Analytics 2026-12-02 kaldırılmıştı, 2026-12-04 GTM ile geri eklendi (aşağıda).
- PageSpeed (öncesi: mobil 92 / erişilebilirlik 97, masaüstü 99/100):
  logo-560.webp (38 KB) loader/header/footer'da; hero metni opaklık animasyonsuz (LCP), içerik aynıysa yeniden yazılmıyor,
  WhatsApp butonu #0f8040 (kontrast), kullanılmayan google.com preconnect kaldırıldı, ETA çubuğu transform ile animasyonlu.
- Fontlar siteye gömüldü (assets/fonts, yalnızca latin + latin-ext; @font-face style.css başında). Google Fonts bağlantısı yok,
  CSP'den fonts.googleapis/gstatic çıkarıldı, fontlar 1 yıl önbellekli. Yeni ağırlık gerekirse aynı yöntemle eklenmeli.

## Adres ve İşletme Profili (2026-12-03)
- Adres: 860. Sk. No:5, Şafak, 06830 Gölbaşı/Ankara (2026-12-15: İşletme Profili "860. Sk." gösterdiği için "Cad." → "Sk." yapıldı, kullanıcı onayıyla; önceki "867. Sk." yanlıştı). content.json'da; panel kaydında hâlâ eski "Ankara, Türkiye" var,
  build bu genel değeri görünce content.json'daki adresi kullanır. Panelden adres girilirse panel değeri geçerli olur.
  Sitede: iletişim bölümü (ayarlar.adresTam), schema PostalAddress + hasMap, alt sayfa yan kartı, Gölbaşı sayfasında "Merkezimiz" paragrafı.
- İşletme Profili (tygotokurtarma@gmail.com, müşterinin Chrome profili) açılır açılmaz askıya alındı. Askı nedeni: "Aldatıcı içerik".
- Profilde adres YOK/GİZLİ ("Konum yok", hizmet bölgesi işletmesi). Sitede adres görünmeye devam ediyor.
- Hizmet bölgesi 20 yer (Google sınırı 20): Ankara + Gölbaşı, Çankaya, Keçiören, Yenimahalle, Mamak, Etimesgut, Sincan,
  Altındağ, Pursaklar, Polatlı, Kahramankazan, Elmadağ, Akyurt, Çubuk, Beypazarı, Haymana, Bala, Kalecik, Kızılcahamam.
  Sığmayanlar: Ayaş, Çamlıdere, Evren, Güdül, Nallıhan, Şereflikoçhisar. Semtler sığmıyor (sitede semt sayfaları var).
- Askıdayken profilde gereksiz değişiklik yapma (itirazı zorlaştırabilir).

### İtiraz durumu (GÖNDERİLMEDİ, 2026-12-03)
- İtiraz TEK SEFERLİK; reddedilirse profil kalıcı kapanır. Akış: support.google.com/business/workflow/13569690 → kanıt yükleme adımında bekliyor.
- Gelen belgeler (dosyalar repoda YOK, kişisel bilgi içeriyor; kullanıcının Downloads klasöründe):
  1. Esnaf odası faaliyet belgesi (2021): iş yeri adı "TYG METAL", meslek demir/çelik eşya imalatı, süresi dolmuş → KULLANMA.
  2. Dijital Vergi Dairesi mükellefiyet yazısı (03.12.2026): faal mükellef, Gölbaşı VD, iş yeri Şafak Mah. 860 Cad. No:5.
     Faaliyetler: demir kapı/pencere imalatı + otomobil perakende ticareti. Çekici/yol yardım kodu YOK. Kullanılabilir ama tek başına zayıf.
- Kullanıcı faaliyet kodunu eklettirmeden göndermek istiyor. Karar: kodsuz olur, AMA şunlar gelmeden gönderme:
  - Çekici ruhsatı (aynı kişi adına, cinsi çekici) + varsa K yetki belgesi
  - Çekici fotoğrafları: "TYG Oto Kurtarma" yazısı + 0546 512 06 14 görünür, plaka görünür, biri iş yeri önünde
- Belgeler gelince: itiraz metnini yaz → kullanıcıya göster → onayıyla gönder. İtirazda adres 860. Sk. No:5 (İşletme Profili ile aynı).
  Metinde açıklanacak: işletme şahıs işletmesi, "TYG" sahibinin baş harfleri, çekici hizmeti hizmet bölgesinde veriliyor.

### YENİ İşletme Profili (2026-12-03, kullanıcı başka bir Gmail ile açtı — öneriye rağmen)
- Ad: "Gölbaşı TYG Oto Kurtarma", kategori Çekici Hizmeti, doğrulandı (mavi tik), adres gizli. CID: 4720785240050852203
  → https://maps.google.com/?cid=4720785240050852203 (content.json `haritaLinki`, schema hasMap + sameAs, footer "Google'da biz").
- Yorum linki: https://g.page/r/CWthI_4pmYNBECE/review → content.json `yorumLinki`; https://tygotokurtarma.com.tr/yorum 302 ile buraya gider.
- Instagram: https://www.instagram.com/tygotomotiv/ ("TYG OTOMOTİV", aynı telefon, kayar kasa çekici paylaşımları) → `instagram`, schema sameAs, footer.
- Panel kaydında bu üç alan boş; build boş panel değerinde content.json'u kullanır. Panelde Instagram alanı da var.
- **Kullanıcıya önerilen, profilde YAPILMASI GEREKEN (tek seferde):** telefon sitedeki 0546 512 06 14 olmalı (profilde farklı numara var);
  ad gerçek hayattaki ad olmalı (Instagram/enyakin: "TYG Otomotiv"; "Gölbaşı" ve "Oto Kurtarma" adda kalırsa askı riski — eski profil
  büyük ihtimalle bu yüzden askıya alındı); çalışma saatleri 24 saat açık; Instagram bağlantısı; çekici/iş yeri fotoğrafları.
- Eski (askıdaki) profile itiraz GÖNDERİLMEYECEK (iki profil birbirine bağlanır).
- Sitede marka adı hâlâ "TYG Oto Kurtarma"; profil adı kesinleşince schema `name`/`alternateName` ona göre güncellenebilir.

## Dizin kayıtları
- enyakin.com: müşterinin kendi kaydı (2026-12-03 doğrulandı) → https://enyakin.com/27842/tyg-otomotiv.html
  Ad "Tyg Otomotiv", Ankara / Gölbaşı, Çekici, 7/24. **Eksik:** telefon, web sitesi, adres, açıklama (arayan enyakin çağrı merkezine düşüyor).
  Müşteri kaydı sahiplenip telefon 0546 512 06 14, site https://tygotokurtarma.com.tr ve İşletme Profili ile birebir aynı ad/adresi girmeli (NAP tutarlılığı).
  Kayıt tamamlanınca schema sameAs listesine eklenebilir.

## Sıradaki fikirler (2 aylık bakım dönemleri)
- Her dönem 1–2 yeni blog yazısı. Konu önerileri: kışın aracı çalıştırma, lastik patlayınca ne yapılır,
  otoyolda arıza, şehirlerarası araç taşıma nasıl yapılır.
- Yeni semtler: Sincan Fatih, Keçiören merkez, Pursaklar vb. (Gölbaşı semtleri 2026-12-03'te eklendi.)
- Müşteriden istenecekler: Google İşletme Profili (en önemlisi) ve oradan yorum toplama, gerçek araç ve ekip fotoğrafları,
  kuruluş yılı, fiyat bilgisi (varsa), dizin kayıtları (Yandex, enyakin, armut, sahibinden).
- Google İşletme Profili linki gelince panelde *Genel Ayarlar › Google İşletme Profili* alanına yazılmalı (schema'ya hasMap/sameAs olarak girer).
- Search Console verisi geldikten sonra: hangi sorgularda kaçıncı sırada olunduğuna bakıp başlık ve açıklamaları iyileştir.

## Sıralama durumu (2026-12-03)
- PageSpeed son ölçüm: masaüstü 100/100/100/100, mobil 98/100/100/100 (Speed Index 3,3 sn; ölçüm oynaması, işlem gerekmez).
- Google (oturumsuz, Ankara): site dizinde (site: aramasında ilçe sayfaları çıkıyor). "ankara oto kurtarma" ilk 3 sayfada yok,
  "gölbaşı oto kurtarma" ilk sayfada yok. Üstte harita kutusu (Gölbaşı'ndan 3 çekici, 15–37 yorum) ve rehber siteler var.
- Gizli/arka plan anahtar kelime EKLENMEYECEK (Google cezası). Kelimeler zaten başlık, açıklama, ilçe/semt sayfalarında görünür halde.
- Öncelik: 1) İşletme Profili itirazı + yorum toplama 2) Search Console (doğrulama dosyası sitede: googlefcae0e888cea3541.html)
  3) rehberlere aynı NAP ile kayıt (OtoPak, hemencagir, chekici) 4) blog: "Çekici ücreti ne kadar?", "Oto kurtarma için hangi SRC gerekli?"
  gibi Google "Diğer sorular" kutusundaki sorular.

## Blog (2026-12-03, ikinci bilgisayar)
- 4 yeni yazı yayında (toplam 7, sitemap 58 URL): en-yakin-cekici-nasil-bulunur, lastik-patlayinca-ne-yapilir,
  kisin-arac-calismiyorsa-ne-yapilir, sehirlerarasi-arac-tasima-nasil-yapilir.
- seo.json blog kaydında yeni alanlar: `hizmet` (content.json ikon adı → hizmet sayfasında "İlgili yazılar" + yazıda o hizmet önce),
  `sss` (yazı altında SSS + FAQPage schema), bölümlerde `maddeler` (madde listesi). Blog listesi en yeni yazı önce.
- "Çekici ücreti ne kadar" ayrı yazı YAPILMADI: /ankara-cekici-fiyatlari/ sayfası aynı aramayı hedefliyor (kanibalizasyon olurdu);
  yazılar oraya bağlantı veriyor. Fiyat rakamı yok (müşteri vermedi, uydurulmaz).
- IndexNow yeni sayfaları otomatik bildirdi. Google'da 4 yazı için URL denetimiyle dizine ekleme istendi (2026-12-03, kabul edildi).
  GSC "Sayfa sayısı" raporu henüz "Veri işleniyor"; birkaç gün sonra hangi sayfaların dizinde olduğuna bakılmalı.
- Askıdaki İşletme Profili için yeni Gmail ile ikinci profil AÇILMAYACAK (askıdan kaçma = iki profil de kalıcı kapanma riski,
  itiraz hakkı yanar). Kullanıcıya önerilen: bugün çekici fotoğrafları, vergi kaydına çekici/yol yardım faaliyet kodu, sonra itiraz;
  bu arada Bing Places, Apple Business Connect, Yandex Haritalar, rehberler (aynı NAP).

## Rakip analizi ve Gölbaşı sayfaları (2026-12-03, ikinci bilgisayar)
- golbasiotokurtarma.com.tr sayfa içi SEO'da zayıf (H1 yok, ~265 kelime, schema yok) ama birebir alan adı, yaş ve
  ~50 ince Gölbaşı mahalle/yol sayfasıyla üstte. Harita kutusunda isimleri anahtar kelimeli, 18–41 yorumlu rakipler var.
- Bizim durum: "tyg oto kurtarma" 1. sıra; "gölbaşı oto kurtarma" ilk 50'de yok; "ankara oto kurtarma" ilk 10'da yok.
- 12 yeni Gölbaşı sayfası yayında (toplam 29 semt, sitemap 70 URL): Şafak (merkezimiz, Gölbaşı Sanayi Sitesi), İncek, Kızılcaşar,
  Taşpınar, Gölbaşı Bahçelievler (Çankaya Bahçelievler ile çakışmasın diye bu ad), Karşıyaka, Eymir, Mogan Gölü, Oğulbey,
  Konya Yolu, Haymana Yolu, Ankara–Niğde Otoyolu. Gölbaşı ilçe sayfası genişletildi (~975 kelime, 6 SSS, komşular + Bala, Haymana).
- seo.json'da yeni isteğe bağlı alanlar: semt ve ilçe kayıtlarında `metin` (ek paragraflar) ve `sss` (sayfaya ek SSS).
  Semt başlıkları artık 60 karaktere sığdırılıyor.
- Google'da dizine ekleme istendi: Şafak ve Gölbaşı ilçe sayfası (Gölbaşı'nda ilk denemede "Hata" çıktı, ikincisi kabul göründü).
  Konya Yolu isteği doğrulanamadı. Kalanlar için sonraki günlerde URL denetimiyle istenebilir (günlük kota ~10);
  IndexNow ve site haritası zaten bildiriyor.
- Sıradaki adımlar: Gölbaşı'nda yeni mahalle sayfaları (Gaziosmanpaşa, Hacılar, Karagedik vb. — yalnızca doğrulanmış coğrafya),
  İşletme Profili adı/telefonu düzeltilince schema name/alternateName güncellemesi, yorum toplama (/yorum).

## Gerçek fotoğraflar ve içerik (2026-12-04)
- Müşterinin gönderdiği 13 fotoğraftan 8'i `assets/foto/<ad>-640|1200.webp` (4:3) olarak eklendi: merkez (dükkân + çekici + tabela),
  gece-tir, kaza-audi, yol-kenari, iveco-yuklu, agir-cekici, agir-yuk, surucu. og-image.jpg artık merkez fotoğrafı.
  Kullanılmayanlar: üzerinde başka firma adı olan kasalar (SAYHAN, ÖLMEZ VİNÇ) ve sahibinin portresi.
  iveco-yuklu'da yandaki park halindeki aracın plakası kırpıldı, yol-kenari'nda müşteri aracının plakası bulanıklaştırıldı.
- build.mjs: `PHOTOS` (alt metinler), `ROTATE`, `SERVICE_PHOTO`, `photo()`. İlçe ve semt sayfalarında 1 fotoğraf (merkez ilçesi ve
  adresin mahallesi = merkez fotoğrafı), hizmet sayfalarında slug'a göre, blogda `foto` alanı varsa ilk bölümden sonra.
  Ana sayfada "Sahadan" galerisi (#filo, 8 foto). Schema `image` artık dizi (og + 3 fotoğraf).
- `not` paragrafı olmayan 8 ilçeye özgü metin eklendi (Mamak, Etimesgut, Altındağ, Kahramankazan, Elmadağ, Akyurt, Çubuk, Ayaş).
- Yeni blog: oto-kurtarici-kac-ton (foto gece-tir, hizmet cekici). "Çekici ücreti" ve "kaza sonrası sigorta" yazıları yazıldı
  ama yayınlanmadı: biri fiyat sayfasıyla çakışıyor, diğeri sigorta/kasko yasağına takılıyor.
- Not: fotoğraflardaki "GÖNÜL İŞ" logolu kasalar ve tabela, aynı iş yerinin çekici kasası da ürettiğini gösteriyor (vergi kaydındaki
  demir/çelik faaliyeti bununla açıklanabilir; eski profil itirazı gönderilecekse metinde kullanılabilir).

## Google Tag Manager / GA4 (2026-12-04)
- GTM kapsayıcısı GTM-NN7QTTFM, içinde GA4 etiketi G-NKLRCHCNCZ (kullanıcı verdi; ölçüm verisi geldiği doğrulandı).
- script.js: GTM yalnızca çerez onayından ("Kabul Et") sonra yüklenir (KVKK). Tercih localStorage `tyg_cerez` (evet/hayir).
  Banner JS ile oluşturulur (#consent); alt bilgide "Çerez tercihleri" düğmesi kararı değiştirmeyi sağlar. Kimlik `GTM_ID` sabitinde.
- dataLayer olayları (GTM'de "Özel etkinlik" tetikleyicisi + GA4 etkinlik etiketiyle GA4'e gönderilmeli):
  phone_click, whatsapp_click (link_location), location_share (result, link_location), generate_lead (method, service).
  GA4'te phone_click ve whatsapp_click "önemli etkinlik" (dönüşüm) olarak işaretlenmeli.
- netlify.toml CSP: script-src/frame-src googletagmanager.com, connect-src google-analytics.com + analytics.google.com eklendi.
- Not: onay vermeyen ziyaretçiler ölçülmez; GA4 sayıları gerçek trafikten düşük görünür.

## İş makinesi kiralama (2026-12-05)
- Müşteri operatörlü **teleskopik forklift** ve **makaslı platform** kiralıyor. Ana sayfada ayrı bölüm (`#kiralama`, menüde "Kiralama"),
  iki sayfa: `/teleskopik-forklift-kiralama/`, `/makasli-platform-kiralama/`. Footer ve form listesinde de var.
- İçerik `seo.json › kiralama` (panelde yok). Kapasite bilgisi müşteriden gelince her makinenin `ozellikler` alanına
  `[{ "etiket": "Kaldırma yüksekliği", "deger": "17 m" }]` biçiminde yazılır; sayfada "Makine bilgileri" tablosu çıkar.
- Fotoğraf yok (müşterinin gönderdiği görsellerden biri PAFTAR katalog fotoğrafı → telif riski). Kendi makinelerinin
  fotoğrafı gelince `assets/foto/` + sayfaya eklenecek.
- Menüye 8. bağlantı eklenince 870–1100 px'te taşıyordu: mobil menü eşiği 860 → 1100 px yapıldı.

## Durum ve bekleyen işler (2026-12-15)
- Yeni İşletme Profili onaylı: "Gölbaşı TYG Oto Kurtarma", 5,0 puan / 32 yorum, 7/24, tel. doğru, adres "Şafak, 860. Sk. No:5".
  Site adresi de "860. Sk." yapıldı (önceden "Cad."). Ad içinde "Gölbaşı" → Google ad kuralı riski; karar müşteride.
- Search Console (2–13 Ara): 458 gösterim, 18 tıklama, ort. sıra 19,9; 48 sayfa dizinde, 26 "Keşfedildi – dizine eklenmedi" (yeni site, normal).
  Site haritası 13 Ara okundu, 73 URL. Kiralama sayfaları için 15 Ara "Dizine eklenmesini iste" yapıldı.
- "gölbaşı oto kurtarma" harita ilk 3'te değiliz (rakipler 18/47/24 yorum).
- **DURAKLATILDI, sonra devam:** rehber kayıtları. Sıra: Bing Places (Google profilinden içe aktar; hangi Google hesabıyla
  girileceğini kullanıcı söyleyecek — profilin sahibi başka bir Gmail), sonra Yandex İşletme, Apple Business Connect, enyakin
  ("Tyg Otomotiv" kaydı). Hesap açma/şifre/doğrulama kodu kullanıcıda; her form göndermeden önce kullanıcıya gösterilecek.

## Teknik notlar
- Windows'ta Git: `C:\Program Files\Git\cmd\git.exe`, Node: `C:\Program Files\nodejs` (araç kabuğunda PATH'te olmayabilir).
- Türkçe ek üretimi build.mjs'de; düzensiz isimler için seo.json'da `de` / `den` alanları kullanılıyor
  (ör. Gölbaşı'nda, Çayyolu'nda).
- `slugify` hem build.mjs hem script.js'de var; ikisi aynı kalmalı.

## Gölbaşı odaklı ana sayfa (2026-12-18)
- Ana sayfa artık "Gölbaşı oto kurtarma"yı hedefliyor: title/description/og, H1 üstünde "Gölbaşı Oto Kurtarma ve Çekici" satırı (.h1-kicker), hizmetlerden önce #golbasi bölümü (metin: seo.json › anasayfa.golbasi; 13 Gölbaşı sayfasına bağlantı).
- Gölbaşı ilçe sayfası ana sayfayla çakışmasın diye başlığı "Gölbaşı Çekici 7/24 – İncek, Oğulbey, Eymir, Şafak | TYG" (seo.json › ilceler.Gölbaşı.title; ilçe sayfalarında `d.title` varsa o kullanılır).
- Hero rozet/açıklama panelden geliyor (Netlify Blobs). content.json güncellendi ama canlıda panel kaydı geçerli: panelde "Giriş Bölümü" › rozet "Gölbaşı · Ankara · 7/24 Acil Yol Yardım", açıklama Gölbaşı'nı içerecek şekilde güncellenmeli.
- Kiralama sayfaları güçlendirildi (bolumler, ek SSS, 54 ilçe/semt sayfasından bağlantı) + blog "teleskopik-forklift-mi-makasli-platform-mi". Blog yazısı `hizmet` alanı artık dizi olabilir.
- 18 Aralık: ana sayfa, Gölbaşı sayfası, yeni blog ve iki kiralama sayfası için dizine ekleme istendi. Makaslı platform ve forklift dizinde görünüyor.
- Ölçüm (16 Aralık verisi): 555 gösterim, 27 tıklama, ort. sıra 19,2. Haritalar "gölbaşı oto kurtarma": 5. sıra. Takip: 2–3 hafta sonra "gölbaşı oto kurtarma" sıralamasını ve ana sayfa sorgularını karşılaştır.
- 10 yeni Gölbaşı mahalle sayfası (seo.json › semtler): Gölbaşı Gaziosmanpaşa, Seğmenler, Örencik, Tulumtaş, Hacıhasan, Gölbek, Karagedik, Yurtbeyi, Ahiboz, Hacılar. Gölbaşı'nda toplam 22 semt sayfası. Mahalle adları tr.wikipedia "Gölbaşı, Ankara" listesinden doğrulandı; konum iddiaları yalnızca doğrulananlarla sınırlı (Tulumtaş: İncek bölgesi, Hacıhasan: Mogan çevresi, Gaziosmanpaşa/Seğmenler/Örencik: merkez). Kırsal mahallelerin yol bilgisi bilinmediği için yazılmadı; işletmeden gerçek bilgi gelirse eklenmeli.
- Site haritası 18 Aralık'ta yeniden gönderildi, Google 84 URL okudu.
- Sıradaki aday mahalleler: Bezirhane, Velihimmetli, Yaylabağ, Tepeyurt, Emirler, Boyalık, Selametli, Karaoğlan, Ballıkpınar (önce işletmeden o bölgelere iş gidip gitmediği ve yol bilgisi alınmalı).

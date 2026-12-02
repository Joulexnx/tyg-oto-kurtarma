# TYG Oto Kurtarma — Web Sitesi

Ankara oto kurtarma / çekici firması için statik, animasyonlu web sitesi.
Demo adresi: **https://demo.basoftworks.com.tr** (Netlify, `basoftworks-demo` sitesi).
Aynı site GitHub Pages'te de `tyg.basoftworks.com.tr` adresine bağlıdır (DNS yayına girince açılır).

> Netlify'daki demo şu an elle yükleniyor (`netlify deploy --prod`). Yönetim panelinden yapılan
> değişikliklerin demo adresine de otomatik yansıması için Netlify'da `basoftworks-demo` sitesini
> bu GitHub deposuna bağlayın: *Site configuration › Build & deploy › Link repository*.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html`, `style.css`, `script.js` | Site |
| `content.json` | **Tüm düzenlenebilir içerik** (telefon, hizmetler, ilçeler, yorumlar, SSS) |
| `admin.html`, `admin.css`, `admin.js` | Yönetim paneli (`/admin.html`) |
| `CNAME` | Özel alan adı (`tyg.basoftworks.com.tr`) |
| `robots.txt`, `sitemap.xml`, `404.html` | SEO ve hata sayfası |
| `assets/` | Logo, favicon, sosyal medya paylaşım görseli |

## GitHub Pages'te yayınlama

1. Bu klasörü bir GitHub deposuna yükleyin (ör. `tyg-oto-kurtarma`).
2. Depoda **Settings › Pages** bölümüne gidin:
   - *Source*: **Deploy from a branch**
   - *Branch*: `main` / `(root)` → **Save**
3. Aynı sayfada *Custom domain* alanında `tyg.basoftworks.com.tr` yazdığından emin olun
   (`CNAME` dosyası bunu otomatik doldurur).
4. Alan adı sağlayıcınızın (Metunic) DNS panelinde `basoftworks.com.tr` için şu kaydı ekleyin:

   | Tür | Ad | Değer |
   |---|---|---|
   | CNAME | `tyg` | `joulexnx.github.io` |

5. DNS yayıldıktan sonra (birkaç dakika – birkaç saat) **Enforce HTTPS** kutusunu işaretleyin.

> Not: Bir alan adı aynı anda yalnızca **bir** GitHub Pages deposuna bağlanabilir.
> `tyg.basoftworks.com.tr` başka bir demo deposunda kullanılıyorsa önce oradan kaldırın.

## Yönetim paneli

Adres: `https://tyg.basoftworks.com.tr/admin.html`

Panel, içerikleri doğrudan GitHub'daki `content.json` dosyasına kaydeder; site ~1 dakika içinde güncellenir.
Veritabanı veya sunucu gerekmez.

**Giriş anahtarı (token) oluşturma:**

1. GitHub › Settings › Developer settings › **Fine-grained personal access tokens** › *Generate new token*
2. *Repository access*: **Only select repositories** → bu depoyu seçin
3. *Permissions › Repository permissions › Contents*: **Read and write**
4. Oluşan `github_pat_…` anahtarını panelde kullanın.

Anahtarı müşteriyle paylaşacaksanız yalnızca bu depoya erişimli ayrı bir anahtar oluşturun; gerekirse GitHub'dan tek tıkla iptal edebilirsiniz.

## SEO sayfaları (build)

`npm run build` (Netlify bunu otomatik çalıştırır) `dist/` klasörünü üretir:

- `index.html`: tüm içerik doğrudan HTML'e yazılır, schema.org verisi (işletme, SSS) eklenir.
- Her ilçe için `/<ilce>-oto-kurtarma/` (25 ilçe), her hizmet için `/hizmetler/<hizmet>/` sayfası.
- Semt sayfaları `/<semt>-cekici/` (`seo.json > semtler`), fiyat sayfası `/ankara-cekici-fiyatlari/` (`seo.json > fiyat`),
  blog `/blog/` ve `/blog/<slug>/` (`seo.json > blog`; yeni yazı = diziye yeni kayıt).
- `sitemap.xml` ve `robots.txt` otomatik üretilir.

İçerik kaynağı: panel kaydı (build sırasında `https://<site>.netlify.app/api/content` adresinden okunur), yoksa `content.json`. İlçe/hizmet SEO metinleri `seo.json` içindedir.
Panelden kayıt sonrası sayfaların da güncellenmesi için Netlify'da bir **Build hook** oluşturup adresini
`BUILD_HOOK_URL` ortam değişkenine yazın.

**Alan adı değişince:** Netlify'da `SITE_URL` ortam değişkenini (ör. `https://www.firma.com.tr`) verin ya da
`seo.json > siteUrl` alanını değiştirin; canonical, sitemap ve schema adresleri buna göre üretilir.

## Google SEO

- **Search Console:** `https://tyg.basoftworks.com.tr` mülkünü ekleyip `sitemap.xml` gönderin.
- Takip edilen olaylar: `phone_click`, `whatsapp_click`, `location_share`, `generate_lead`, `district_select`, `map_open`.
  GA4'te `phone_click` ve `generate_lead` olaylarını **Temel etkinlik** olarak işaretleyin.
- Firma Google İşletme Profili açtığında linkini panelde *Genel Ayarlar › Google İşletme Profili* alanına ekleyin.
- Gerçek alan adına geçildiğinde `index.html` (canonical / og etiketleri), `robots.txt`, `sitemap.xml` ve `CNAME`
  içindeki `tyg.basoftworks.com.tr` adresini değiştirin.

## Yerelde çalıştırma

```powershell
python -m http.server 5173
```

Ardından `http://localhost:5173` adresini açın.

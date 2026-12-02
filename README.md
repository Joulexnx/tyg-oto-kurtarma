# TYG Oto Kurtarma — Web Sitesi

Ankara oto kurtarma / çekici firması için statik, animasyonlu web sitesi.
Alan adı: **https://tygotokurtarma.com.tr** (Netlify, `basoftworks-demo` projesi; demo adresi `demo.basoftworks.com.tr`).
Netlify bu GitHub deposuna bağlıdır: `main` dalına her push siteyi otomatik yeniden yayınlar.

> Eski GitHub Pages kopyası (`tyg.basoftworks.com.tr`) 2026-12-03'te kapatıldı; site yalnızca Netlify'dan yayınlanır.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html`, `style.css`, `script.js` | Site (ana sayfa şablonu) |
| `content.json` | Varsayılan düzenlenebilir içerik (telefon, hizmetler, ilçeler, yorumlar, SSS) |
| `seo.json` | İlçe, semt, hizmet, fiyat ve blog sayfalarının SEO metinleri |
| `scripts/build.mjs` | `dist/` klasörünü üretir |
| `admin.html`, `admin.css`, `admin.js` | Yönetim paneli (`/admin.html`) |
| `netlify/functions/` | Panel girişi (`/api/login`) ve içerik kaydı (`/api/content`) |
| `netlify.toml` | Build ayarları ve güvenlik başlıkları |
| `assets/` | Logo, favicon, sosyal medya paylaşım görseli |

## Yönetim paneli

Adres: `/admin.html`. Kullanıcı adı ve şifre Netlify ortam değişkenlerindedir (`ADMIN_USER`, `ADMIN_PASS`, `SESSION_SECRET`).
Şifre en az 12 karakter olmalıdır; değiştirdikten sonra siteyi yeniden yayınlayın (*Deploys › Trigger deploy*).
Kayıtlar Netlify Blobs'ta tutulur; kayıttan sonra `BUILD_HOOK_URL` ile site yeniden üretilir (~1 dk).

## SEO sayfaları (build)

`npm run build` (Netlify bunu otomatik çalıştırır) `dist/` klasörünü üretir:

- `index.html`: tüm içerik doğrudan HTML'e yazılır, schema.org verisi (işletme, SSS) eklenir.
- Her ilçe için `/<ilce>-oto-kurtarma/` (25 ilçe), her hizmet için `/hizmetler/<hizmet>/` sayfası.
- Semt sayfaları `/<semt>-cekici/` (`seo.json > semtler`), fiyat sayfası `/ankara-cekici-fiyatlari/` (`seo.json > fiyat`),
  blog `/blog/` ve `/blog/<slug>/` (`seo.json > blog`; yeni yazı = diziye yeni kayıt).
- `sitemap.xml` ve `robots.txt` otomatik üretilir.

İçerik kaynağı: panel kaydı (build sırasında `https://<site>.netlify.app/api/content` adresinden okunur), yoksa `content.json`.

**Alan adı değişince:** Netlify'da `SITE_URL` ortam değişkenini verin ya da `seo.json > siteUrl` alanını değiştirin;
canonical, sitemap ve schema adresleri buna göre üretilir.

## Google SEO

- **Search Console:** `https://tygotokurtarma.com.tr` mülkü, `sitemap.xml` gönderilir.
- Takip edilen olaylar: `phone_click`, `whatsapp_click`, `location_share`, `generate_lead`, `district_select`, `map_open`.
- Firma Google İşletme Profili açtığında linkini panelde *Genel Ayarlar › Google İşletme Profili* alanına ekleyin.
- Yeni bir dış hizmet (ör. Google Analytics) eklenirse `netlify.toml` içindeki Content-Security-Policy'ye alan adını ekleyin.

## Yerelde çalıştırma

```powershell
node scripts/build.mjs
```

Ardından `dist/` klasörünü herhangi bir statik sunucuyla açın (ör. `npx serve dist`).

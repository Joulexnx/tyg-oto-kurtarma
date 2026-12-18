// Siteyi dist/ klasörüne üretir:
//  - index.html: içerik (hizmetler, SSS, yorumlar, ilçeler, telefon) doğrudan HTML'e yazılır + yapılandırılmış veri
//  - her ilçe için /<ilce>-oto-kurtarma/ ve her hizmet için /hizmetler/<hizmet>/ sayfası
//  - sitemap.xml ve robots.txt
// İçerik: önce panelden kaydedilen (Netlify Blobs), yoksa content.json. SEO metinleri: seo.json.
// Alan adı: SITE_URL ortam değişkeni ya da seo.json > siteUrl.
import { readFileSync, writeFileSync, cpSync, rmSync, mkdirSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// script.js içindeki slugify ile aynı kalmalı
const slugify = (s) =>
  String(s).toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ---------- Veriler ---------- */
const seo = JSON.parse(read("seo.json"));
const SITE = (process.env.SITE_URL || seo.siteUrl).replace(/\/+$/, "");
const DEFAULT_SITE = "https://tygotokurtarma.com.tr"; // index.html içinde yazılı olan adres

const GENERIC_ADDR = /^\s*(ankara\s*(,\s*türkiye)?)?\s*$/i; // sokak adresi sayılmayan değerler

async function loadContent() {
  const base = JSON.parse(read("content.json"));
  // Panel kaydı, yayındaki sitenin /api/content adresinden okunur (Netlify build ortamında Blobs'a doğrudan erişim yok).
  // SITE_NAME Netlify build'inde tanımlıdır; <ad>.netlify.app adresi alan adı DNS'i hazır olmasa da çalışır.
  const api = process.env.CONTENT_API_URL || (process.env.SITE_NAME ? `https://${process.env.SITE_NAME}.netlify.app/api/content` : "");
  try {
    if (!api) throw new Error("SITE_NAME yok (yerel build)");
    const res = await fetch(api, { signal: AbortSignal.timeout(10000), headers: { "Cache-Control": "no-cache" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = await res.json();
    if (saved?.ayarlar) {
      console.log(`İçerik kaynağı: panel kaydı (${api})`);
      // Panelde olmayan ama content.json'a eklenen ilçeler de korunur (ör. sonradan eklenen ilçe sayfaları)
      const ilceler = [...new Set([...(saved.bolgeler?.ilceler || []), ...(base.bolgeler?.ilceler || [])])];
      // Panelde adres hiç girilmemişse ya da eski varsayılan "Ankara, Türkiye" duruyorsa content.json'daki adres kullanılır
      const ayarlar = { ...base.ayarlar, ...(saved.ayarlar || {}) };
      if (GENERIC_ADDR.test(saved.ayarlar?.adres || "") && !GENERIC_ADDR.test(base.ayarlar?.adres || "")) {
        for (const k of ["adres", "ilce", "postaKodu"]) ayarlar[k] = base.ayarlar[k];
      }
      // Panelde boş bırakılan bağlantılar content.json'daki değeri silmesin (panel kaydı eski/boş olabilir)
      for (const k of ["yorumLinki", "haritaLinki", "instagram"]) if (!saved.ayarlar[k] && base.ayarlar[k]) ayarlar[k] = base.ayarlar[k];
      return {
        ...base, ...saved,
        ayarlar,
        bolgeler: { ...base.bolgeler, ...(saved.bolgeler || {}), ilceler },
      };
    }
  } catch (e) {
    console.log("Panel kaydı okunamadı, content.json kullanılıyor:", e.message.split("\n")[0]);
  }
  return base;
}

const C = await loadContent();
const A = C.ayarlar;
const CITY = A.sehir || "Ankara";
// Görünen tam adres: "860. Sk. No:5, Şafak, 06830 Gölbaşı/Ankara" (İşletme Profili ile birebir aynı biçim)
A.adresTam = GENERIC_ADDR.test(A.adres || "")
  ? `${A.ilce ? `${A.ilce}/` : ""}${CITY}`
  : `${A.adres}, ${[A.postaKodu, A.ilce ? `${A.ilce}/${CITY}` : CITY].filter(Boolean).join(" ")}`;
const FIRMA = A.firmaAdi || "TYG Oto Kurtarma";
const TODAY = new Date().toISOString().slice(0, 10);
const waUrl = (text) => `https://wa.me/${A.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/* ---------- Başlık / açıklama uzunluğu ---------- */
// Google başlıkta ~60, açıklamada ~160 karakterden sonrasını keser. Adaylardan sığan ilki seçilir.
const TITLE_MAX = 60, DESC_MAX = 158;
const fit = (max, ...cands) => cands.find((c) => c.length <= max) || cands[cands.length - 1];

/* ---------- Türkçe ekler ---------- */
const lower = (s) => s.toLocaleLowerCase("tr");
const lastVowel = (s) => (lower(s).match(/[aeıioöuü](?=[^aeıioöuü]*$)/) || ["e"])[0];
const locative = (name, d = {}) =>
  d.de || `${name}'${/[fstkçşhp]$/.test(lower(name)) ? "t" : "d"}${"aıou".includes(lastVowel(name)) ? "a" : "e"}`;
const ablative = (name, d = {}) => d.den || `${locative(name, d)}n`;
const listTr = (arr) => (arr.length < 2 ? arr.join("") : `${arr.slice(0, -1).join(", ")} ve ${arr.at(-1)}`);

/* ---------- Sayfa adresleri ---------- */
const services = (C.hizmetler || []).map((h) => {
  const s = seo.hizmetler?.[h.ikon] || {};
  return { ...h, seo: s, path: `/hizmetler/${s.slug || slugify(h.baslik)}/` };
});
// Aynı ikonlu iki hizmet aynı adrese düşmesin
const seenPaths = new Set();
for (const s of services) {
  if (seenPaths.has(s.path)) { s.path = `/hizmetler/${slugify(s.baslik)}/`; s.seo = {}; }
  seenPaths.add(s.path);
}
// Operatörlü iş makinesi kiralama (yol yardımdan ayrı bölüm; içerik seo.json › kiralama)
const rentals = (seo.kiralama || []).map((r) => ({ ...r, path: `/${r.slug}/` }));
const districts = (C.bolgeler?.ilceler || []).map((name) => ({
  name,
  d: seo.ilceler?.[name] || {},
  path: `/${slugify(name)}-oto-kurtarma/`,
}));
const districtByName = Object.fromEntries(districts.map((x) => [x.name, x]));
// Semt sayfaları yalnızca bağlı oldukları ilçe sitede varsa üretilir
const semts = Object.entries(seo.semtler || {})
  .filter(([, s]) => districtByName[s.ilce])
  .map(([name, s]) => ({ name, s, path: `/${slugify(name)}-cekici/`, parent: districtByName[s.ilce] }));
const semtByName = Object.fromEntries(semts.map((x) => [x.name, x]));
const FIYAT_PATH = "/ankara-cekici-fiyatlari/";
const posts = (seo.blog || []).map((b) => ({ ...b, path: `/blog/${b.slug}/` }))
  .sort((a, b) => b.date.localeCompare(a.date)); // en yeni yazı önce
// Yazının "hizmet" alanı (ikon adı ya da ikon adları listesi) hizmet/kiralama sayfasıyla karşılıklı bağlantı kurar
const postTags = (p) => [].concat(p.hizmet || []);
const postsFor = (h) => posts.filter((p) => postTags(p).includes(h.ikon));

/* ---------- Ortak parçalar ---------- */
const ICONS = {
  cekici: '<path d="M4 32V22l6-8h14v18M24 20h10l6 6v6M4 32h40"/><circle cx="12" cy="34" r="4"/><circle cx="36" cy="34" r="4"/>',
  aku: '<rect x="6" y="14" width="36" height="24" rx="3"/><path d="M14 14v-4h6v4M28 14v-4h6v4M14 26h8M18 22v8M28 26h8"/>',
  lastik: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="6"/><path d="M24 7v11M24 30v11M7 24h11M30 24h11"/>',
  kaza: '<path d="M24 4 6 12v12c0 10 8 18 18 20 10-2 18-10 18-20V12z"/><path d="m16 24 6 6 10-12"/>',
  transfer: '<path d="M10 40V18M10 18l8-10h12l8 10M38 18v22M4 40h40M18 40V28h12v12"/>',
  yakit: '<path d="M8 8h20v32H8zM28 16h8l6 8v16H28"/><path d="M14 16h8M14 22h8"/>',
  anahtar: '<circle cx="16" cy="24" r="9"/><path d="M25 24h18M37 24v7M43 24v5"/>',
  vinc: '<path d="M6 40h36M12 40V12l24 6M12 12l10 28M36 18v10"/><circle cx="36" cy="31" r="3"/>',
  motosiklet: '<circle cx="11" cy="32" r="7"/><circle cx="37" cy="32" r="7"/><path d="M11 32l9-12h8l9 12M24 20l-3-6h-5"/>',
  servis: '<path d="M30 6a8 8 0 0 0-7 11L7 33a4 4 0 0 0 6 6l16-16a8 8 0 0 0 11-7l-5 3-4-1-1-4z"/>',
  forklift: '<path d="M4 36V24h12l4-8h6v20M4 36h26"/><path d="M18 24 40 12M40 12v8M37 20h9"/><circle cx="10" cy="38" r="4"/><circle cx="26" cy="38" r="4"/>',
  platform: '<path d="M10 4v8M38 4v8M10 4h28M8 12h32"/><path d="M12 14l24 9M36 14 12 23M12 23l24 9M36 23 12 32"/><path d="M8 32h32v6H8z"/><circle cx="14" cy="42" r="3"/><circle cx="34" cy="42" r="3"/>',
};
const PHONE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';

const serviceCards = (list) => list.map((h, i) => `
          <article class="service-card reveal" style="--d:${(i % 3) * 0.08}s">
            <div class="service-icon"><svg viewBox="0 0 48 48">${ICONS[h.ikon] || ICONS.cekici}</svg></div>
            <h3><a href="${h.path}">${esc(h.baslik)}</a></h3>
            <p>${esc(h.aciklama)}</p>
            <a href="${h.path}" class="service-more" aria-label="${esc(h.baslik)} hakkında detaylı bilgi">Detaylı bilgi →</a>
          </article>`).join("");

const faqItems = (list) => list.map((s) => `
          <details class="faq-item reveal">
            <summary>${esc(s.soru)}<span class="faq-icon"></span></summary>
            <div class="faq-body"><p>${esc(s.cevap)}</p></div>
          </details>`).join("");

const actions = () => `
          <div class="hero-actions">
            <a href="tel:${esc(A.telefon)}" class="btn btn-primary btn-lg btn-shine" data-phone-link>${PHONE_SVG} Hemen Ara: <span data-phone-text>${esc(A.telefonGorunen)}</span></a>
            <button type="button" class="btn btn-ghost btn-lg" data-send-location>${PIN_SVG}<span>Konumumu Gönder</span></button>
          </div>`;

const ctaBand = (title, sub = "Gece gündüz, bayram tatil demeden 7/24 bir telefon uzağınızdayız.") => `
    <section class="cta-band">
      <div class="cta-stripes" aria-hidden="true"></div>
      <div class="container cta-inner">
        <div>
          <h2>${esc(title)}</h2>
          <p>${esc(sub)}</p>
        </div>
        <a href="tel:${esc(A.telefon)}" class="btn btn-dark btn-lg" data-phone-link>${PHONE_SVG}<span data-phone-text>${esc(A.telefonGorunen)}</span></a>
      </div>
    </section>`;

// Kiralama kartlarının yanındaki "hangi makine?" kartı
const rentalCta = () => `
          <article class="service-card rental-cta reveal" style="--d:.16s">
            <h3>Hangi makine işinize uygun?</h3>
            <p>Yapılacak işi, yüksekliği ve yükü anlatın; uygun makineyi ve fiyatı baştan söyleyelim. Makine operatörüyle birlikte gelir.</p>
            <a href="tel:${esc(A.telefon)}" class="btn btn-primary" data-phone-link>${PHONE_SVG}<span data-phone-text>${esc(A.telefonGorunen)}</span></a>
          </article>`;

// İlçe/semt sayfalarından kiralama sayfalarına bağlantı (iç bağlantı gücü)
const rentalLine = (loc) => rentals.length
  ? `<p>${esc(loc)} şantiye, depo ve yüksekte çalışma işleri için operatörlü ${rentals.map((r) => `<a href="${r.path}">${esc(lower(r.baslik))}</a>`).join(" ve ")} hizmetimiz de var.</p>`
  : "";

const linkCloud = (items) => `<ul class="link-cloud">${items.map(([href, text]) => `<li><a href="${href}">${esc(text)}</a></li>`).join("")}</ul>`;

/* ---------- Gerçek fotoğraflar (assets/foto/<ad>-640|1200.webp, 4:3) ---------- */
const PHOTOS = {
  merkez: "TYG Oto Kurtarma merkezi ve kayar kasa çekicisi, Şafak Mahallesi, Gölbaşı",
  "gece-tir": "TYG çekicisi gece tır çekicisini taşıyor",
  "kaza-audi": "Kazalı otomobil TYG kayar kasa çekicisinin üzerinde",
  "yol-kenari": "Yolda kalan otomobil TYG çekicisiyle taşınıyor",
  "iveco-yuklu": "TYG çekicisi kamyoneti servise taşıyor",
  "agir-cekici": "Ağır vasıta kurtarıcı kamyon taşıyor",
  "agir-yuk": "Ağır vasıta çekiciye kamyon yükleniyor",
  surucu: "TYG çekici şoförü arazi aracını taşıyor",
};
const ROTATE = ["yol-kenari", "kaza-audi", "iveco-yuklu", "gece-tir", "surucu", "agir-cekici", "agir-yuk"];
const SERVICE_PHOTO = {
  "cekici-hizmeti": "iveco-yuklu", "kaza-sonrasi-arac-kurtarma": "kaza-audi", "sehirlerarasi-arac-tasima": "gece-tir",
  "lastik-degisimi": "yol-kenari", "aku-takviyesi": "surucu", "yakit-ve-anahtar-destegi": "yol-kenari",
};
const photo = (key, alt) => `<figure class="photo"><img src="/assets/foto/${key}-640.webp" srcset="/assets/foto/${key}-640.webp 640w, /assets/foto/${key}-1200.webp 1200w" sizes="(max-width: 900px) 100vw, 720px" width="1200" height="900" loading="lazy" decoding="async" alt="${esc(alt)}"></figure>`;

/* ---------- Yapılandırılmış veri ---------- */
const businessId = `${SITE}/#isletme`;
const business = () => {
  // "Ankara, Türkiye" gibi genel değerler sokak adresi sayılmaz
  const street = GENERIC_ADDR.test(A.adres || "") ? "" : A.adres;
  const b = {
    "@type": ["AutomotiveBusiness", "EmergencyService"],
    "@id": businessId,
    name: FIRMA,
    description: C.hero?.aciklama || `${CITY} genelinde 7/24 oto kurtarma, çekici ve yol yardım hizmeti.`,
    url: `${SITE}/`,
    telephone: A.telefon,
    ...(A.eposta ? { email: A.eposta } : {}),
    image: [`${SITE}/assets/og-image.jpg`, ...["merkez", "iveco-yuklu", "gece-tir"].map((k) => `${SITE}/assets/foto/${k}-1200.webp`)],
    logo: `${SITE}/assets/logo.webp`,
    priceRange: "₺₺",
    currenciesAccepted: "TRY",
    paymentAccepted: "Nakit, Kredi Kartı, Havale/EFT",
    knowsAbout: [...services, ...rentals].map((h) => h.baslik),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: A.telefon,
      contactType: "emergency",
      areaServed: "TR-06",
      availableLanguage: "Turkish",
      hoursAvailable: { "@type": "OpeningHoursSpecification", opens: "00:00", closes: "23:59", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] },
    },
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      addressLocality: A.ilce || CITY,
      addressRegion: CITY,
      ...(A.postaKodu ? { postalCode: A.postaKodu } : {}),
      addressCountry: "TR",
    },
    areaServed: [{ "@type": "City", name: CITY }, ...districts.map((x) => ({ "@type": "AdministrativeArea", name: `${x.name}, ${CITY}` }))],
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "00:00", closes: "23:59",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: rentals.length ? "Oto kurtarma, yol yardım ve operatörlü iş makinesi kiralama" : "Oto kurtarma ve yol yardım hizmetleri",
      itemListElement: [...services, ...rentals].map((h) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: h.baslik, url: `${SITE}${h.path}` } })),
    },
  };
  // sameAs: Google İşletme Profili + sosyal hesaplar → Google site, profil ve Instagram'ı aynı işletme olarak eşleştirir
  const sameAs = [A.haritaLinki, A.instagram].filter((u) => /^https:\/\/\S+$/.test(u || ""));
  if (sameAs.length) b.sameAs = sameAs;
  if (A.haritaLinki) b.hasMap = A.haritaLinki;
  else if (street) b.hasMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${FIRMA}, ${A.adresTam}`)}`;
  return b;
};
const faqSchema = (list) => list?.length ? {
  "@type": "FAQPage",
  mainEntity: list.map((s) => ({ "@type": "Question", name: s.soru, acceptedAnswer: { "@type": "Answer", text: s.cevap } })),
} : null;
const breadcrumb = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});
const schemaTag = (nodes) =>
  `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": nodes.filter(Boolean) }).replace(/</g, "\\u003c")}</script>`;

/* ---------- Şablon yardımcıları ---------- */
let home = read("index.html");
const block = (name) => {
  const m = home.match(new RegExp(`<!--@${name}-->([\\s\\S]*?)<!--/@${name}-->`));
  if (!m) throw new Error(`index.html içinde @${name} bloğu yok`);
  return m[1];
};
const fill = (html, id, inner) => {
  const re = new RegExp(`(<!--#${id}-->)[\\s\\S]*?(<!--/#${id}-->)`);
  if (!re.test(html)) throw new Error(`#${id} işareti bulunamadı`);
  return html.replace(re, (_, a, b) => `${a}${inner}${b}`);
};
const getPath = (p) => p.split(".").reduce((o, k) => (o == null ? undefined : o[k]), C);

// Telefon, WhatsApp ve data-c alanlarını doldurur
function applyContent(html) {
  return html
    .replace(/href="#"(?=[^>]*data-phone-link)/g, `href="tel:${esc(A.telefon)}"`)
    .replace(/href="#"(?=[^>]*data-wa-link)/g, `href="${esc(waUrl(A.whatsappMesaji))}"`)
    .replace(/href="[^"]*"(?=[^>]*data-email-link)/g, `href="mailto:${esc(A.eposta || "")}"`)
    .replace(/(<span data-phone-text>)[^<]*(<\/span>)/g, `$1${esc(A.telefonGorunen)}$2`)
    .replace(/(<[^>]+data-c="([^"]+)"[^>]*>)[^<]*(<\/)/g, (m, open, path, close) => {
      const v = getPath(path);
      return typeof v === "string" && v ? `${open}${esc(v)}${close}` : m;
    });
}
// Alt sayfalarda #bolum bağlantıları ana sayfaya, göreli dosya yolları köke gider
const absolutize = (html) =>
  html.replace(/href="#([A-Za-z])/g, 'href="/#$1').replace(/(src|href)="assets\//g, '$1="/assets/');
const stripMarkers = (html) => html.replace(/<!--\/?[#@]\w+-->/g, "");

/* ---------- Ana sayfa ---------- */
home = fill(home, "footerServices", [...services, ...rentals].map((h) => `<li><a href="${h.path}">${esc(h.baslik)}</a></li>`).join(""));
home = fill(home, "footerDistricts", districts.map((x) => `<a href="${x.path}">${esc(x.name)} Oto Kurtarma</a>`).join(" · "));
{
  const isUrl = (u) => /^https:\/\/\S+$/.test(u || "");
  const links = [
    isUrl(A.haritaLinki) && `<a href="${esc(A.haritaLinki)}" target="_blank" rel="noopener">Google'da biz</a>`,
    isUrl(A.instagram) && `<a href="${esc(A.instagram)}" target="_blank" rel="noopener">Instagram</a>`,
    isUrl(A.yorumLinki) && `<a href="/yorum">Bize yorum yazın</a>`,
  ].filter(Boolean);
  home = fill(home, "footerLinks", links.join(" · "));
}
home = applyContent(home);

const HEADER = absolutize(block("header"));
const FOOTER = absolutize(block("footer"));

const hero = C.hero || {};
if (hero.maddeler?.length) home = fill(home, "heroPoints", hero.maddeler.map((m) => `<li><span class="check">✓</span> ${esc(m)}</li>`).join(""));
if (hero.kelimeler?.length) home = home.replace(/(id="typewriter">)[^<]*/, `$1${esc(hero.kelimeler[0])}`);
if (C.istatistikler?.length) {
  home = fill(home, "statsGrid", C.istatistikler.map((s, i) =>
    `<div class="stat reveal" style="--d:${i * 0.1}s"><strong data-count="${Number(s.sayi) || 0}">0</strong><span class="plus">${esc(s.ek)}</span><p>${esc(s.etiket)}</p></div>`).join(""));
}
home = fill(home, "servicesGrid", serviceCards(services));
home = fill(home, "rentalGrid", serviceCards(rentals) + rentalCta());
home = fill(home, "fService", [...services.map((h) => h.baslik), ...rentals.map((h) => h.baslik), "Diğer"].map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join(""));
if (C.yorumlar?.length) {
  home = fill(home, "slides", C.yorumlar.map((y) => {
    const initials = String(y.isim || "?").split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toLocaleUpperCase("tr");
    const stars = "★".repeat(Math.max(1, Math.min(5, Number(y.puan) || 5)));
    return `
            <figure class="testimonial">
              <div class="stars" aria-label="${stars.length} yıldız">${stars}</div>
              <blockquote>${esc(y.metin)}</blockquote>
              <figcaption><span class="avatar">${esc(initials)}</span><div><strong>${esc(y.isim)}</strong><small>${esc(y.hizmet)}</small></div></figcaption>
            </figure>`;
  }).join(""));
}
if (C.sss?.length) home = fill(home, "faqList", faqItems(C.sss));
home = fill(home, "districtList",
  `<button type="button" class="district" data-all="1">Tüm ${esc(CITY)}</button>` +
  districts.map((x) => `<button type="button" class="district">${esc(x.name)}</button>`).join(""));
home = fill(home, "districtPages", districts.map((x) => `<a href="${x.path}">${esc(x.name)}</a>`).join(", "));
{ // Ana sayfa Gölbaşı bölümü (seo.json › anasayfa.golbasi)
  const g = districtByName["Gölbaşı"];
  home = fill(home, "golbasiText", (seo.anasayfa?.golbasi || []).map((p) => `<p>${esc(p)}</p>`).join(""));
  home = fill(home, "golbasiLinks", [...(g ? [`<a href="${g.path}">Gölbaşı çekici</a>`] : []),
    ...semts.filter((x) => x.parent.name === "Gölbaşı").map((x) => `<a href="${x.path}">${esc(x.name)} çekici</a>`)].join(", "));
}
home = fill(home, "semtPages", semts.map((x) => `<a href="${x.path}">${esc(x.name)} çekici</a>`).join(", "));

const pageMap = {
  hizmet: Object.fromEntries(services.map((h) => [h.baslik, h.path])),
  kiralama: rentals.map((h) => [h.baslik, h.path]),
  ilceler: districts.map((x) => x.name),
};
home = fill(home, "schema",
  schemaTag([
    { "@type": "WebSite", "@id": `${SITE}/#site`, url: `${SITE}/`, name: FIRMA, inLanguage: "tr-TR", publisher: { "@id": businessId } },
    business(),
    faqSchema(C.sss),
  ]) + `\n  <script id="pageMap" type="application/json">${JSON.stringify(pageMap).replace(/</g, "\\u003c")}</script>`);
home = home.split(DEFAULT_SITE).join(SITE);

/* ---------- Alt sayfa kabuğu ---------- */
const lengthWarnings = [];
function page({ path, title, description, body, schema }) {
  if (title.length > TITLE_MAX) lengthWarnings.push(`${path} başlık ${title.length} karakter`);
  if (path !== "/yorum/" && (description.length > 160 || description.length < 70)) lengthWarnings.push(`${path} açıklama ${description.length} karakter`);
  const url = `${SITE}${path}`;
  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${url}" />
  <meta name="geo.region" content="TR-06" />
  <meta name="geo.placename" content="${esc(CITY)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="tr_TR" />
  <meta property="og:site_name" content="${esc(FIRMA)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${SITE}/assets/og-image.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="#070b18" />
  <link rel="icon" type="image/png" href="/assets/favicon.png" />
  <link rel="apple-touch-icon" href="/assets/favicon.png" />
  <link rel="preload" href="/assets/fonts/barlow-condensed-800-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="preload" href="/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/style.css" />
  <noscript><style>.reveal{opacity:1;transform:none}</style></noscript>
  ${schemaTag([business(), ...schema])}
</head>
<body class="subpage">
${HEADER}
  <main>
${body}
  </main>
${FOOTER}
  <script src="/script.js"></script>
</body>
</html>
`;
}

const pageHero = ({ crumbs, badge, h1, lead }) => `
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Sayfa konumu">${crumbs.map(([name, href], i) =>
          i === crumbs.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${href}">${esc(name)}</a>`).join(" <span aria-hidden=\"true\">›</span> ")}</nav>
        <span class="badge"><span class="pulse-dot"></span> ${esc(badge)}</span>
        <h1>${h1}</h1>
        <p class="hero-lead">${esc(lead)}</p>
${actions()}
      </div>
    </section>`;

const asideCard = (mapQuery) => `
        <aside class="page-aside">
          <div class="aside-card">
            <small>7/24 Acil Hat</small>
            <a href="tel:${esc(A.telefon)}" class="aside-phone" data-phone-link><span data-phone-text>${esc(A.telefonGorunen)}</span></a>
            <p>Arayın ya da konumunuzu WhatsApp'tan gönderin, en yakın ekibimiz yola çıksın.</p>
            <a href="${esc(waUrl(A.whatsappMesaji))}" class="btn btn-ghost btn-block" data-wa-link target="_blank" rel="noopener">WhatsApp'tan yazın</a>
            ${GENERIC_ADDR.test(A.adres || "") ? "" : `<p class="aside-address"><small>Merkez</small>${esc(A.adresTam)}</p>`}
          </div>
          ${mapQuery ? `<div class="aside-map"><iframe title="${esc(mapQuery)} haritası" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
            src="https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&amp;z=12&amp;hl=tr&amp;output=embed"></iframe></div>` : ""}
        </aside>`;

const pages = [];

/* ---------- İlçe sayfaları ---------- */
districts.forEach(({ name, d, path }, i) => {
  const loc = locative(name, d);
  const abl = ablative(name, d);
  const mahalleler = (d.mahalleler || []).filter((m) => !/merkez$/i.test(m));
  const yollar = d.yollar?.length ? d.yollar : [];
  const intros = [
    `${FIRMA} olarak ${loc} aracı arızalanan, kaza yapan ya da yolda kalan sürücülere 7 gün 24 saat çekici ve yol yardım hizmeti veriyoruz. Aradığınızda konumunuzu alıyor, size en yakın ekibimizi yönlendiriyoruz.`,
    `${name} içinde ya da ${name} çıkışında yolda kaldıysanız tek bir telefonla çekici çağırabilirsiniz. Gece, hafta sonu ve bayram demeden ${loc} 7/24 oto kurtarma hizmeti sunuyoruz.`,
    `Aracınız ${loc} çalışmıyor, lastiğiniz patladı ya da kaza mı yaptınız? ${FIRMA}, ${name} genelinde çekici, akü takviyesi ve lastik yardımında hızlı ve şeffaf fiyatlı hizmet verir.`,
  ];
  const paras = [
    intros[i % intros.length],
    A.ilce === name && !GENERIC_ADDR.test(A.adres || "")
      ? `Merkezimiz ${loc}: ${A.adresTam}. ${name} içinde ve çevresinde yolda kalan araçlara en kısa sürede ulaşıyoruz.`
      : null,
    mahalleler.length
      ? `${loc} ${listTr(mahalleler)} başta olmak üzere tüm mahallelere hizmet veriyoruz.`
      : `${name} merkez ve çevresindeki tüm mahallelere hizmet veriyoruz.`,
    yollar.length
      ? `${listTr(yollar)} üzerinde kalan araçlara da müdahale ediyoruz. Hızlı akan yollarda emniyet şeridine çekip dörtlüleri yakın ve ekibimizi bariyerin arkasında, güvenli bir yerde bekleyin.`
      : "",
    d.not || "",
    ...(d.metin || []),
    `Fiyatı yola çıkmadan önce söylüyoruz, sonradan ek ücret çıkmaz. Aracınızı ${abl} istediğiniz servise, evinize ya da ${CITY} dışına taşıyabiliriz.`,
  ].filter(Boolean);

  const faq = [
    { soru: `${loc} çekici ne kadar sürede gelir?`, cevap: `Varış süresi bulunduğunuz mahalleye ve trafiğe göre değişir. Aradığınızda ${name} için net bir süre söylüyoruz.` },
    { soru: `${loc} gece de çekici hizmeti var mı?`, cevap: `Evet. ${loc} gece, hafta sonu ve resmi tatiller dahil 7/24 hizmet veriyoruz.` },
    { soru: `${loc} çekici ücreti ne kadar?`, cevap: "Ücret; aracın bulunduğu yer, götürüleceği adres ve araç tipine göre değişir. Fiyatı yola çıkmadan önce net olarak bildiriyoruz." },
    { soru: `Aracımı ${abl} başka bir şehre taşıyabilir misiniz?`, cevap: `Evet. ${abl} Türkiye'nin her yerine şehirlerarası araç taşıma yapıyoruz.` },
    ...(d.sss || []),
  ];

  const districtPhoto = A.ilce === name ? "merkez" : ROTATE[i % ROTATE.length];
  const neighbors = (d.komsular || []).map((n) => districtByName[n]).filter(Boolean);
  const others = neighbors.length ? neighbors : districts.filter((x) => x.name !== name).slice(0, 6);
  const title = d.title || fit(TITLE_MAX, `${name} Oto Kurtarma & Çekici 7/24 – En Yakın Çekici | TYG`, `${name} Oto Kurtarma & Çekici 7/24 | TYG`);
  const childSemts = semts.filter((x) => x.parent.name === name);
  const description = fit(DESC_MAX, ...[3, 2, 1, 0].map((n) =>
    `${name} oto kurtarma ve çekici: ${mahalleler.length && n ? `${mahalleler.slice(0, n).join(", ")} ve ` : ""}tüm ${name} genelinde 7/24 yol yardım, akü takviyesi, lastik değişimi. Fiyat yola çıkmadan bildirilir.`));
  const crumbs = [["Ana Sayfa", "/"], ["Hizmet Bölgeleri", "/#bolgeler"], [`${name} Oto Kurtarma`, path]];

  const body = `${pageHero({
      crumbs,
      badge: `${name} · 7/24 Acil Yol Yardım`,
      h1: `${esc(name)} <span class="text-accent">Oto Kurtarma</span> ve Çekici`,
      lead: `${loc} en yakın çekici bir telefon uzağınızda: 7/24 oto kurtarma ve yol yardım. Size en yakın ekibimizi yönlendiriyor, varış süresini ve fiyatı yola çıkmadan bildiriyoruz.`,
    })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          <h2>${esc(loc)} 7/24 çekici ve yol yardım</h2>
          ${paras.map((p) => `<p>${esc(p)}</p>`).join("\n          ")}
          ${photo(districtPhoto, `${name} oto kurtarma: ${PHOTOS[districtPhoto]}`)}
          <h3>${esc(loc)} verdiğimiz hizmetler</h3>
          <ul class="check-list">${services.map((h) => `<li><a href="${h.path}">${esc(name)} ${esc(lower(h.baslik))}</a></li>`).join("")}</ul>
          ${rentalLine(loc)}
          ${childSemts.length ? `<h3>${esc(name)} semtlerinde çekici</h3>
          ${linkCloud(childSemts.map((x) => [x.path, `${x.name} çekici`]))}` : ""}
          <p>Ücretin nasıl belirlendiğini <a href="${FIYAT_PATH}">Ankara çekici fiyatları</a> sayfamızda anlattık.</p>
        </article>
${asideCard(`${name}, ${CITY}`)}
      </div>
    </section>
    <section class="section section-alt">
      <div class="container">
        <div class="section-head reveal"><span class="eyebrow">Hizmetlerimiz</span><h2>${esc(name)} için <span class="text-accent">hizmetlerimiz</span></h2></div>
        <div class="services">${serviceCards(services)}
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>${esc(name)} çekici <span class="text-accent">soruları</span></h2></div>
        <div class="faq">${faqItems(faq)}
        </div>
        <div class="nearby">
          <h3>Yakın bölgeler</h3>
          ${linkCloud(others.map((x) => [x.path, `${x.name} Oto Kurtarma`]))}
        </div>
      </div>
    </section>
${ctaBand(`${loc} yolda mı kaldınız?`)}`;

  pages.push({
    path,
    html: page({
      path, title, description, body,
      schema: [
        breadcrumb(crumbs.filter(([, p]) => !p.includes("#"))),
        {
          "@type": "Service",
          name: `${name} Oto Kurtarma ve Çekici Hizmeti`,
          serviceType: "Oto kurtarma ve çekici",
          url: `${SITE}${path}`,
          provider: { "@id": businessId },
          areaServed: { "@type": "AdministrativeArea", name: `${name}, ${CITY}` },
        },
        faqSchema(faq),
      ],
    }),
  });
});

/* ---------- Hizmet sayfaları ---------- */
services.forEach((h) => {
  const s = h.seo;
  const h1Text = s.h1 || `${CITY} ${h.baslik}`;
  const baseTitle = s.title || `${CITY} ${h.baslik} 7/24`;
  const shortTitle = baseTitle.split(" – ")[0];
  const title = fit(TITLE_MAX, `${baseTitle} | ${FIRMA}`, `${baseTitle} | TYG`, `${shortTitle} 7/24 | ${FIRMA}`, `${shortTitle} | ${FIRMA}`, `${shortTitle} | TYG`);
  const description = s.description || `${CITY} ${lower(h.baslik)}: ${h.aciklama}`;
  const crumbs = [["Ana Sayfa", "/"], ["Hizmetler", "/#hizmetler"], [h.baslik, h.path]];
  const faq = s.sss || [];
  const others = services.filter((x) => x !== h);

  const body = `${pageHero({
      crumbs,
      badge: `${CITY} · 7/24 ${h.baslik}`,
      h1: esc(h1Text).replace(new RegExp(`^(${esc(CITY)}) `), `$1 <span class="text-accent">`) + (h1Text.startsWith(`${CITY} `) ? "</span>" : ""),
      lead: s.giris || h.aciklama,
    })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          <h2>${esc(h.baslik)} nasıl yapılır?</h2>
          ${(s.metin || [h.aciklama]).map((p) => `<p>${esc(p)}</p>`).join("\n          ")}
          ${SERVICE_PHOTO[s.slug] ? photo(SERVICE_PHOTO[s.slug], `${h.baslik}: ${PHOTOS[SERVICE_PHOTO[s.slug]]}`) : ""}
          ${s.maddeler?.length ? `<h3>Neler yapıyoruz?</h3>
          <ul class="check-list">${s.maddeler.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}
          <h3>Hizmet verdiğimiz ilçeler</h3>
          <p>${esc(CITY)}'nın tüm ilçelerinde ${esc(lower(h.baslik))} veriyoruz:</p>
          ${linkCloud(districts.map((x) => [x.path, x.name]))}
          ${postsFor(h).length ? `<h3>İlgili yazılar</h3>
          ${linkCloud(postsFor(h).map((x) => [x.path, x.title]))}` : ""}
        </article>
${asideCard("")}
      </div>
    </section>
    ${faq.length ? `<section class="section section-alt">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>${esc(h.baslik)} <span class="text-accent">soruları</span></h2></div>
        <div class="faq">${faqItems(faq)}
        </div>
      </div>
    </section>` : ""}
    <section class="section">
      <div class="container">
        <div class="section-head reveal"><span class="eyebrow">Diğer Hizmetler</span><h2>Diğer <span class="text-accent">hizmetlerimiz</span></h2></div>
        <div class="services">${serviceCards(others)}
        </div>
      </div>
    </section>
${ctaBand(`${h.baslik} için hemen arayın`)}`;

  pages.push({
    path: h.path,
    html: page({
      path: h.path, title, description, body,
      schema: [
        breadcrumb(crumbs.filter(([, p]) => !p.includes("#"))),
        {
          "@type": "Service",
          name: h.baslik,
          serviceType: h.baslik,
          description,
          url: `${SITE}${h.path}`,
          provider: { "@id": businessId },
          areaServed: { "@type": "City", name: CITY },
        },
        faqSchema(faq),
      ],
    }),
  });
});

/* ---------- Kiralama sayfaları (operatörlü iş makinesi) ---------- */
rentals.forEach((r) => {
  const h1Text = r.h1 || `${CITY} ${r.baslik}`;
  const baseTitle = r.title || `${CITY} ${r.baslik}`;
  const shortTitle = baseTitle.split(" – ")[0];
  const title = fit(TITLE_MAX, `${baseTitle} | TYG`, `${shortTitle} | ${FIRMA}`, `${shortTitle} | TYG`);
  const description = r.description || `${CITY} ${lower(r.baslik)}: ${r.aciklama}`;
  const crumbs = [["Ana Sayfa", "/"], ["İş Makinesi Kiralama", "/#kiralama"], [r.baslik, r.path]];
  const faq = r.sss || [];
  const others = rentals.filter((x) => x !== r);
  // Kapasite bilgisi seo.json › kiralama › ozellikler: [{ "etiket": "Kaldırma yüksekliği", "deger": "17 m" }]
  const specs = (r.ozellikler || []).filter((o) => o?.etiket && o?.deger);

  const body = `${pageHero({
      crumbs,
      badge: `${CITY} · Operatörlü Kiralama`,
      h1: esc(h1Text).replace(new RegExp(`^(${esc(CITY)}) `), `$1 <span class="text-accent">`) + (h1Text.startsWith(`${CITY} `) ? "</span>" : ""),
      lead: r.giris || r.aciklama,
    })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          <h2>${esc(r.baslik)} nedir, nerede kullanılır?</h2>
          ${(r.metin || [r.aciklama]).map((p) => `<p>${esc(p)}</p>`).join("\n          ")}
          ${r.maddeler?.length ? `<h3>Neler yapıyoruz?</h3>
          <ul class="check-list">${r.maddeler.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}
          ${(r.bolumler || []).map((b) => `<h2>${esc(b.baslik)}</h2>
          ${(b.paragraflar || []).map((t) => `<p>${esc(t)}</p>`).join("\n          ")}
          ${b.maddeler?.length ? `<ul class="check-list">${b.maddeler.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}`).join("\n          ")}
          ${others.length ? `<p>Yüksekte çalışma ya da yük kaldırma işiniz için <a href="${others[0].path}">${esc(lower(others[0].baslik))}</a> hizmetimize de göz atabilirsiniz.</p>` : ""}
          ${specs.length ? `<h3>Makine bilgileri</h3>
          <table class="spec-table"><tbody>${specs.map((o) => `<tr><th scope="row">${esc(o.etiket)}</th><td>${esc(o.deger)}</td></tr>`).join("")}</tbody></table>` : ""}
          <h3>Hizmet verdiğimiz ilçeler</h3>
          <p>${esc(CITY)}'nın tüm ilçelerinde operatörlü ${esc(lower(r.baslik))} hizmeti veriyoruz:</p>
          ${linkCloud(districts.map((x) => [x.path, x.name]))}
          ${postsFor(r).length ? `<h3>İlgili yazılar</h3>
          ${linkCloud(postsFor(r).map((x) => [x.path, x.title]))}` : ""}
        </article>
${asideCard("")}
      </div>
    </section>
    ${faq.length ? `<section class="section section-alt">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>${esc(r.baslik)} <span class="text-accent">soruları</span></h2></div>
        <div class="faq">${faqItems(faq)}
        </div>
      </div>
    </section>` : ""}
    <section class="section">
      <div class="container">
        <div class="section-head reveal"><span class="eyebrow">Diğer Hizmetler</span><h2>Diğer <span class="text-accent">hizmetlerimiz</span></h2></div>
        <div class="services">${serviceCards([...others, ...services].slice(0, 3))}
        </div>
      </div>
    </section>
${ctaBand(`${r.baslik} için hemen arayın`, "İşi anlatın, uygun makineyi ve net fiyatı baştan söyleyelim.")}`;

  pages.push({
    path: r.path,
    html: page({
      path: r.path, title, description, body,
      schema: [
        breadcrumb(crumbs.filter(([, p]) => !p.includes("#"))),
        {
          "@type": "Service",
          name: r.baslik,
          serviceType: r.baslik,
          description,
          url: `${SITE}${r.path}`,
          provider: { "@id": businessId },
          areaServed: { "@type": "City", name: CITY },
        },
        faqSchema(faq),
      ],
    }),
  });
});

/* ---------- Semt sayfaları ---------- */
semts.forEach(({ name, s, path, parent }, i) => {
  const loc = locative(name, s);
  const abl = ablative(name, s);
  const pLoc = locative(parent.name, parent.d);
  const yollar = s.yollar || [];
  const intros = [
    `${loc} aracınız arızalandıysa, aküsü bittiyse ya da kaza yaptıysanız ${FIRMA} 7/24 yanınızda. Aradığınızda konumunuzu alıyor, ${name} çevresindeki en yakın çekicimizi yönlendiriyoruz.`,
    `${name} ve çevresinde yolda kalan sürücülere gece gündüz çekici ve yol yardım hizmeti veriyoruz. Tek bir telefonla en yakın ekibimiz yola çıkar, varış süresini ve fiyatı baştan söyleriz.`,
  ];
  const yakinlar = (s.yakin || []).map((n) => semtByName[n]).filter(Boolean);
  const faq = [
    { soru: `${loc} en yakın çekici ne kadar sürede gelir?`, cevap: `Varış süresi trafiğe ve tam konumunuza göre değişir. Aradığınızda ${name} için net bir süre söylüyor, en yakın ekibimizi yönlendiriyoruz.` },
    { soru: `${loc} gece çekici bulabilir miyim?`, cevap: `Evet. ${loc} gece, hafta sonu ve bayramlar dahil 7/24 çekici ve yol yardım hizmeti veriyoruz.` },
    { soru: `${loc} çekici ücreti ne kadar?`, cevap: "Ücret mesafe, araç tipi ve aracın durumuna göre değişir. Fiyatı yola çıkmadan önce net olarak bildiriyoruz, sonradan ek ücret çıkmaz." },
    ...(s.sss || []),
  ];
  const title = fit(TITLE_MAX, `${name} Çekici 7/24 – En Yakın Oto Kurtarma | TYG`, `${name} Çekici 7/24 – Oto Kurtarma | TYG`, `${name} Çekici 7/24 | TYG`);
  const description = fit(DESC_MAX,
    `${name} çekici ve oto kurtarma: ${loc} 7/24 en yakın çekici, akü takviyesi, lastik değişimi ve yol yardım. ${parent.name} genelinde hızlı hizmet, fiyat yola çıkmadan bildirilir.`,
    `${name} çekici ve oto kurtarma: ${loc} 7/24 en yakın çekici, akü takviyesi, lastik değişimi ve yol yardım. Fiyat yola çıkmadan bildirilir.`,
    `${loc} en yakın çekici: 7/24 oto kurtarma, akü takviyesi ve lastik yardımı. Fiyat yola çıkmadan bildirilir.`);
  const crumbs = [["Ana Sayfa", "/"], [`${parent.name} Oto Kurtarma`, parent.path], [`${name} Çekici`, path]];

  const body = `${pageHero({
      crumbs,
      badge: `${name} · ${parent.name} · 7/24`,
      h1: `${esc(name)} <span class="text-accent">Çekici</span> ve Oto Kurtarma`,
      lead: `${loc} en yakın çekici: 7/24 oto kurtarma, akü takviyesi ve lastik yardımı. Varış süresini ve fiyatı yola çıkmadan bildiriyoruz.`,
    })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          <h2>${esc(loc)} 7/24 çekici hizmeti</h2>
          <p>${esc(intros[i % intros.length])}</p>
          ${s.not ? `<p>${esc(s.not)}</p>` : ""}
          ${(s.metin || []).map((p) => `<p>${esc(p)}</p>`).join("\n          ")}
          ${yollar.length ? `<p>${esc(listTr(yollar))} çevresinde kalan araçlara da müdahale ediyoruz. Ekibimizi beklerken dörtlüleri yakın ve mümkünse aracı yolun dışına, güvenli bir yere çekin.</p>` : ""}
          <p>${esc(name)}, <a href="${parent.path}">${esc(parent.name)} oto kurtarma</a> hizmet bölgemizin bir parçası; ${esc(pLoc)} her mahalleye hizmet veriyoruz. Aracınızı ${esc(abl)} istediğiniz servise, evinize ya da ${esc(CITY)} dışına taşıyabiliriz.</p>
          ${(() => { const k = (A.adres || "").includes(name) && A.ilce === parent.name ? "merkez" : ROTATE[(i + 3) % ROTATE.length]; return photo(k, `${name} çekici: ${PHOTOS[k]}`); })()}
          <h3>${esc(loc)} verdiğimiz hizmetler</h3>
          <ul class="check-list">${services.map((h) => `<li><a href="${h.path}">${esc(h.baslik)}</a></li>`).join("")}</ul>
          ${rentalLine(loc)}
          <p>Ücretin nasıl belirlendiğini <a href="${FIYAT_PATH}">Ankara çekici fiyatları</a> sayfamızda anlattık.</p>
        </article>
${asideCard(`${name}, ${parent.name}, ${CITY}`)}
      </div>
    </section>
    <section class="section section-alt">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>${esc(name)} çekici <span class="text-accent">soruları</span></h2></div>
        <div class="faq">${faqItems(faq)}
        </div>
        <div class="nearby">
          <h3>Yakın semtler ve ilçe</h3>
          ${linkCloud([[parent.path, `${parent.name} Oto Kurtarma`], ...yakinlar.map((x) => [x.path, `${x.name} çekici`])])}
        </div>
      </div>
    </section>
${ctaBand(`${loc} yolda mı kaldınız?`)}`;

  pages.push({
    path,
    html: page({
      path, title, description, body,
      schema: [
        breadcrumb(crumbs),
        {
          "@type": "Service",
          name: `${name} Çekici ve Oto Kurtarma`,
          serviceType: "Oto kurtarma ve çekici",
          url: `${SITE}${path}`,
          provider: { "@id": businessId },
          areaServed: { "@type": "Place", name: `${name}, ${parent.name}, ${CITY}` },
        },
        faqSchema(faq),
      ],
    }),
  });
});

/* ---------- Fiyat sayfası ---------- */
if (seo.fiyat) {
  const f = seo.fiyat;
  const path = FIYAT_PATH;
  const crumbs = [["Ana Sayfa", "/"], [f.h1, path]];
  const body = `${pageHero({
      crumbs,
      badge: `${CITY} · Şeffaf Fiyat`,
      h1: `${esc(CITY)} <span class="text-accent">Çekici Fiyatları</span>`,
      lead: f.giris,
    })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          <h2>Çekici ücretini neler belirler?</h2>
          ${(f.etkenler || []).map((e) => `<h3>${esc(e.baslik)}</h3>
          <p>${esc(e.metin)}</p>`).join("\n          ")}
          <h2>Fiyatı nasıl öğrenirsiniz?</h2>
          ${(f.metin || []).map((p) => `<p>${esc(p)}</p>`).join("\n          ")}
          <h3>Hizmetlerimiz</h3>
          ${linkCloud(services.map((h) => [h.path, h.baslik]))}
          <h3>İlçelere göre çekici</h3>
          ${linkCloud(districts.map((x) => [x.path, `${x.name} çekici`]))}
        </article>
${asideCard("")}
      </div>
    </section>
    ${f.sss?.length ? `<section class="section section-alt">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>Çekici fiyatı <span class="text-accent">soruları</span></h2></div>
        <div class="faq">${faqItems(f.sss)}
        </div>
      </div>
    </section>` : ""}
${ctaBand("Net fiyat için hemen arayın")}`;
  pages.push({
    path,
    html: page({
      path, title: fit(TITLE_MAX, `${f.title} | TYG`, f.title), description: f.description, body,
      schema: [breadcrumb(crumbs), faqSchema(f.sss)],
    }),
  });
}

/* ---------- Blog ---------- */
const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
if (posts.length) {
  const path = "/blog/";
  const crumbs = [["Ana Sayfa", "/"], ["Blog", path]];
  const body = `${pageHero({
      crumbs,
      badge: "Yol Yardım Rehberi",
      h1: `Yol Yardım <span class="text-accent">Blog</span>`,
      lead: "Yolda kaldığınızda, aküniz bittiğinde ya da çekici çağırmanız gerektiğinde işinize yarayacak pratik bilgiler.",
    })}
    <section class="section">
      <div class="container">
        <div class="services">${posts.map((p, i) => `
          <article class="service-card reveal" style="--d:${(i % 3) * 0.08}s">
            <small>${esc(fmtDate(p.date))}</small>
            <h3><a href="${p.path}">${esc(p.title)}</a></h3>
            <p>${esc(p.ozet || p.description)}</p>
            <a href="${p.path}" class="service-more" aria-label="${esc(p.title)} yazısını oku">Yazıyı oku →</a>
          </article>`).join("")}
        </div>
      </div>
    </section>
${ctaBand("Yolda mı kaldınız? Hemen arayın")}`;
  pages.push({
    path,
    html: page({
      path, title: `Yol Yardım Blog – Çekici ve Akü Rehberi | TYG`,
      description: "Yolda kalınca, akü bitince, lastik patlayınca ya da kışın araç çalışmayınca ne yapılır? En yakın çekiciyi bulma ve araç taşıma rehberi.",
      body,
      schema: [breadcrumb(crumbs), { "@type": "Blog", name: `${FIRMA} Blog`, url: `${SITE}${path}`, publisher: { "@id": businessId } }],
    }),
  });

  posts.forEach((p) => {
    const crumbs = [["Ana Sayfa", "/"], ["Blog", "/blog/"], [p.title, p.path]];
    const others = posts.filter((x) => x !== p);
    const mains = [...services, ...rentals].filter((h) => postTags(p).includes(h.ikon));
    const related = [...mains, ...services.filter((h) => !mains.includes(h))].map((h) => [h.path, h.baslik]);
    const body = `${pageHero({ crumbs, badge: fmtDate(p.date), h1: esc(p.title), lead: p.description })}
    <section class="section">
      <div class="container page-grid">
        <article class="prose">
          ${(p.bolumler || []).map((b, j) => `<h2>${esc(b.baslik)}</h2>
          ${(b.paragraflar || []).map((t) => `<p>${esc(t)}</p>`).join("\n          ")}
          ${b.maddeler?.length ? `<ul class="check-list">${b.maddeler.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}${j === 0 && PHOTOS[p.foto] ? `\n          ${photo(p.foto, PHOTOS[p.foto])}` : ""}`).join("\n          ")}
          <h3>İlgili hizmetler</h3>
          ${linkCloud([...related, ...(mains.some((h) => rentals.includes(h)) ? [] : [[FIYAT_PATH, `${CITY} çekici fiyatları`]])])}
          ${others.length ? `<h3>Diğer yazılar</h3>
          ${linkCloud(others.map((x) => [x.path, x.title]))}` : ""}
        </article>
${asideCard("")}
      </div>
    </section>
    ${p.sss?.length ? `<section class="section section-alt">
      <div class="container narrow">
        <div class="section-head reveal"><span class="eyebrow">Sıkça Sorulan Sorular</span><h2>Merak <span class="text-accent">edilenler</span></h2></div>
        <div class="faq">${faqItems(p.sss)}
        </div>
      </div>
    </section>` : ""}
${ctaBand(`${CITY}'da yolda mı kaldınız?`)}`;
    pages.push({
      path: p.path,
      html: page({
        path: p.path, title: fit(TITLE_MAX, `${p.title} | TYG`, p.title), description: p.description, body,
        schema: [
          breadcrumb(crumbs),
          {
            "@type": "BlogPosting",
            headline: p.title,
            description: p.description,
            datePublished: p.date,
            dateModified: p.guncelleme || p.date,
            inLanguage: "tr-TR",
            image: PHOTOS[p.foto] ? `${SITE}/assets/foto/${p.foto}-1200.webp` : `${SITE}/assets/og-image.jpg`,
            mainEntityOfPage: `${SITE}${p.path}`,
            author: { "@id": businessId },
            publisher: { "@id": businessId },
          },
          faqSchema(p.sss),
        ],
      }),
    });
  });
}

/* ---------- Yorum sayfası (/yorum/) ----------
   Panelde Google yorum linki varsa /yorum adresi doğrudan oraya yönlenir (_redirects).
   Yoksa sade bir teşekkür sayfası gösterilir; QR kart / WhatsApp mesajı her durumda çalışır. */
const YORUM_PATH = "/yorum/";
const yorumLink = /^https:\/\/\S+$/.test(A.yorumLinki || "") ? A.yorumLinki : "";
if (!yorumLink) {
  pages.push({
    path: YORUM_PATH,
    noindex: true,
    html: page({
      path: YORUM_PATH,
      title: `Bizi Değerlendirin | ${FIRMA}`,
      description: `${FIRMA} hizmetini değerlendirin.`,
      body: `${pageHero({
          crumbs: [["Ana Sayfa", "/"], ["Bizi Değerlendirin", YORUM_PATH]],
          badge: "Teşekkürler",
          h1: `Bizi tercih ettiğiniz için <span class="text-accent">teşekkürler</span>`,
          lead: "Görüşleriniz bizim için çok değerli. Deneyiminizi WhatsApp'tan bize yazabilirsiniz.",
        })}`,
      schema: [],
    }).replace('content="index, follow, max-image-preview:large"', 'content="noindex, follow"'),
  });
}

/* ---------- Yaz ---------- */
const STATIC = ["404.html", "admin.html", "style.css", "script.js", "admin.css", "admin.js", "content.json", "assets",
  "googlefcae0e888cea3541.html", // Search Console doğrulama dosyası: silmeyin
  "7ad4eb71e8f6fe10119588382ac2a51a.txt"]; // IndexNow anahtarı (Bing/Yandex): silmeyin
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const f of STATIC) cpSync(f, `dist/${f}`, { recursive: true });

writeFileSync("dist/index.html", stripMarkers(home));
for (const p of pages) {
  mkdirSync(`dist${p.path}`, { recursive: true });
  writeFileSync(`dist${p.path}index.html`, stripMarkers(p.html));
}

const urls = [["/", "1.0"], ...pages.filter((p) => !p.noindex).map((p) => [p.path, p.path.startsWith("/blog/") ? "0.6" : "0.8"])];
// Eski demo adresine eskiden gelen ziyaretçi/Google bağlantıları kaybolmasın diye 301 (sitede bu adrese hiçbir bağlantı yok).
const OLD_HOSTS = ["https://demo.basoftworks.com.tr", "http://demo.basoftworks.com.tr"].filter((h) => !SITE.endsWith(h.split("//")[1]));
writeFileSync("dist/_redirects",
  OLD_HOSTS.map((h) => `${h}/*  ${SITE}/:splat  301!\n`).join("") +
  (yorumLink ? `/yorum  ${yorumLink}  302\n/yorum/  ${yorumLink}  302\n` : ""));
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, pr]) => `  <url><loc>${SITE}${p}</loc><lastmod>${TODAY}</lastmod><priority>${pr}</priority></url>`).join("\n")}
</urlset>
`);
writeFileSync("dist/robots.txt", `User-agent: *
Allow: /
Disallow: /admin.html

Sitemap: ${SITE}/sitemap.xml
`);

if (lengthWarnings.length) console.warn("UYARI: arama sonucunda kesilebilecek başlık/açıklama:\n  " + lengthWarnings.join("\n  "));
console.log(`dist hazır → ${SITE}: ana sayfa + ${districts.length} ilçe + ${semts.length} semt + ${services.length} hizmet + fiyat + ${posts.length} blog yazısı (${urls.length} URL)`);

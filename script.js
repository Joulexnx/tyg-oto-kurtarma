/* =========================================================
   TYG Oto Kurtarma — Site betiği
   Tüm içerik (telefon, hizmetler, ilçeler, yorumlar, SSS)
   content.json dosyasından gelir. Bu dosyayı admin.html paneli düzenler.
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* yoksay */ } },
};

// content.json okunamazsa (ör. dosya doğrudan açıldığında) kullanılacak temel ayarlar
let C = {
  ayarlar: {
    firmaAdi: "TYG Oto Kurtarma",
    telefonGorunen: "05465120614",
    telefon: "+905465120614",
    whatsapp: "905465120614",
    whatsappMesaji: "Merhaba, yol yardım hizmeti almak istiyorum.",
    eposta: "tygotokurtarma@gmail.com",
    sehir: "Ankara",
    adres: "Ankara, Türkiye",
    haritaLinki: "",
  },
};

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
};

// Ana sayfa mı, ilçe/hizmet alt sayfası mı?
const isHome = !!document.getElementById("servicesGrid");
// Build sırasında üretilen hizmet sayfası adresleri (scripts/build.mjs)
let PAGES = { hizmet: {} };
try { PAGES = JSON.parse(document.getElementById("pageMap")?.textContent || "null") || PAGES; } catch { /* yoksay */ }
// scripts/build.mjs içindeki slugify ile aynı kalmalı
const slugify = (s) =>
  String(s).toLocaleLowerCase("tr")
    .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ş/g, "s").replace(/ü/g, "u")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const servicePath = (h) => PAGES.hizmet?.[h.baslik] || `/hizmetler/${slugify(h.baslik)}/`;

const get = (path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), C);
const A = () => C.ayarlar || {};
const waUrl = (text) => `https://wa.me/${A().whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/* ---------- İçeriği yükle ---------- */
async function loadContent() {
  if (new URLSearchParams(location.search).has("onizleme")) {
    const draft = store.get("tyg_onizleme");
    if (draft) {
      try { return JSON.parse(draft); } catch { /* yoksay */ }
    }
  }
  // Önce panelden kaydedilen içerik, yoksa sitenin ilk içeriği (content.json)
  for (const url of ["/api/content", "content.json"]) {
    try {
      const r = await fetch(url, { cache: "no-cache" });
      if (r.ok && (r.headers.get("content-type") || "").includes("json")) return await r.json();
    } catch { /* dosyadan açıldıysa ya da fonksiyon yoksa sıradakine geç */ }
  }
  return null;
}

/* ---------- İçeriği sayfaya yerleştir ---------- */
function render() {
  $$("[data-c]").forEach((el) => {
    const v = get(el.dataset.c);
    if (v != null && v !== "" && el.textContent !== String(v)) el.textContent = v; // aynıysa dokunma (gereksiz yeniden çizim olmasın)
  });

  const hero = C.hero || {};
  if (hero.maddeler?.length) {
    $("#heroPoints").innerHTML = hero.maddeler.map((m) => `<li><span class="check">✓</span> ${esc(m)}</li>`).join("");
  }
  if (hero.kelimeler?.length) $("#typewriter").textContent = hero.kelimeler[0];

  if (C.istatistikler?.length) {
    $("#statsGrid").innerHTML = C.istatistikler
      .map((s, i) => `<div class="stat reveal" style="--d:${i * 0.1}s"><strong data-count="${Number(s.sayi) || 0}">0</strong><span class="plus">${esc(s.ek)}</span><p>${esc(s.etiket)}</p></div>`)
      .join("");
  }

  if (C.hizmetler?.length) {
    $("#servicesGrid").innerHTML = C.hizmetler
      .map((h, i) => `
        <article class="service-card reveal" style="--d:${(i % 3) * 0.08}s">
          <div class="service-icon"><svg viewBox="0 0 48 48">${ICONS[h.ikon] || ICONS.cekici}</svg></div>
          <h3><a href="${servicePath(h)}">${esc(h.baslik)}</a></h3>
          <p>${esc(h.aciklama)}</p>
          <a href="${servicePath(h)}" class="service-more" aria-label="${esc(h.baslik)} hakkında detaylı bilgi">Detaylı bilgi →</a>
        </article>`)
      .join("");
    // Kiralama (iş makinesi) sayfaları panelde değil, build'in ürettiği sayfa haritasından gelir
    const rentals = Array.isArray(PAGES.kiralama) ? PAGES.kiralama : []; // [[başlık, adres], ...]
    $("#footerServices").innerHTML = [
      ...C.hizmetler.map((h) => [h.baslik, servicePath(h)]),
      ...rentals,
    ].map(([t, href]) => `<li><a href="${esc(href)}">${esc(t)}</a></li>`).join("");
    $("#fService").innerHTML = [...C.hizmetler.map((h) => h.baslik), ...rentals.map(([t]) => t), "Diğer"]
      .map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
  }

  if (C.yorumlar?.length) {
    $("#slides").innerHTML = C.yorumlar
      .map((y) => {
        const initials = String(y.isim || "?").split(/\s+/).map((p) => p[0] || "").join("").slice(0, 2).toUpperCase();
        const stars = "★".repeat(Math.max(1, Math.min(5, Number(y.puan) || 5)));
        return `
          <figure class="testimonial">
            <div class="stars" aria-label="${stars.length} yıldız">${stars}</div>
            <blockquote>${esc(y.metin)}</blockquote>
            <figcaption><span class="avatar">${esc(initials)}</span><div><strong>${esc(y.isim)}</strong><small>${esc(y.hizmet)}</small></div></figcaption>
          </figure>`;
      })
      .join("");
  }

  if (C.sss?.length) {
    $("#faqList").innerHTML = C.sss
      .map((s) => `
        <details class="faq-item reveal">
          <summary>${esc(s.soru)}<span class="faq-icon"></span></summary>
          <div class="faq-body"><p>${esc(s.cevap)}</p></div>
        </details>`)
      .join("");
  }

  // Panel listesi + sayfası üretilmiş tüm ilçeler
  const ilceler = [...new Set([...(C.bolgeler?.ilceler || []), ...(PAGES.ilceler || [])])];
  if (ilceler?.length) {
    $("#districtList").innerHTML = ilceler.map((d) => `<button type="button" class="district">${esc(d)}</button>`).join("");
  }
  // Şehrin tamamı için ilk seçenek
  $$("[data-all]", $("#districtList")).forEach((b) => b.remove());
  const all = document.createElement("button");
  all.type = "button";
  all.className = "district";
  all.dataset.all = "1";
  all.textContent = `Tüm ${A().sehir || "Ankara"}`;
  $("#districtList").prepend(all);
}

/* ---------- Telefon / WhatsApp linkleri ---------- */
function applyContact() {
  const a = A();
  $$("[data-phone-link]").forEach((el) => (el.href = `tel:${a.telefon}`));
  $$("[data-phone-text]").forEach((el) => (el.textContent = a.telefonGorunen));
  $$("[data-wa-link]").forEach((el) => (el.href = waUrl(a.whatsappMesaji)));
  if (a.eposta) $$("[data-email-link]").forEach((el) => (el.href = `mailto:${a.eposta}`));
  $("#year").textContent = new Date().getFullYear();
}

/* Google yapılandırılmış verisi (schema.org) artık build sırasında HTML'e yazılır: scripts/build.mjs */

/* ---------- Toast ---------- */
let toastTimer;
function showToast(msg, ms = 3500) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

/* ---------- Tek dokunuşla WhatsApp'tan konum gönder ---------- */
let locating = false;

function setLocating(on) {
  locating = on;
  $$("[data-send-location]").forEach((b) => {
    const label = b.querySelector("span");
    if (!label) return;
    if (on) {
      b.dataset.label = label.textContent;
      label.textContent = "Konum alınıyor…";
    } else if (b.dataset.label) {
      label.textContent = b.dataset.label;
    }
    b.classList.toggle("is-loading", on);
    b.disabled = on;
  });
}
// Geri tuşuyla siteye dönülünce buton takılı kalmasın
window.addEventListener("pageshow", () => setLocating(false));

function sendLocation(btn) {
  if (locating) return;
  const noLocMsg = "Merhaba, yolda kaldım, yardım istiyorum. Konumumu buradan paylaşacağım.";
  // WhatsApp aynı sekmede açılır: telefonda doğrudan uygulama açılır, pop-up engeline takılmaz
  const openWhatsApp = (text) => { window.location.href = waUrl(text); };
  const where = whereOf(btn);
  const fail = (msg, result = "basarisiz") => {
    track("location_share", { result, link_location: where });
    setLocating(false);
    showToast(msg, 6000);
    setTimeout(() => openWhatsApp(noLocMsg), 1800);
  };

  if (!navigator.geolocation || !window.isSecureContext) {
    return fail("Bu tarayıcı konum vermiyor. WhatsApp açılıyor; konumunuzu 📎 › Konum ile gönderebilirsiniz.");
  }

  setLocating(true);
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const lat = coords.latitude.toFixed(6);
      const lng = coords.longitude.toFixed(6);
      const msg =
        `Merhaba, yolda kaldım, yardım istiyorum.\n` +
        `Konumum: https://www.google.com/maps?q=${lat},${lng}`;
      setLocating(false);
      track("location_share", { result: "gonderildi", link_location: where });
      openWhatsApp(msg);
    },
    (err) => {
      const msg = err.code === 1
        ? "Konum izni verilmedi. WhatsApp açılıyor; konumunuzu 📎 › Konum ile gönderebilirsiniz."
        : "Konum bulunamadı. WhatsApp açılıyor; konumunuzu 📎 › Konum ile gönderebilirsiniz.";
      fail(msg);
    },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 120000 }
  );
}

/* ---------- Hizmet bölgeleri + Google Haritalar ---------- */
function initRegions() {
  const list = $("#districtList");
  const frame = $("#regionMap");
  const nameEl = $("#regionName");
  const link = $("#regionMapLink");
  const city = A().sehir || "Ankara";
  let mapReady = false;
  let pending = null;

  const select = (btn) => {
    $$(".district", list).forEach((b) => b.classList.toggle("active", b === btn));
    const isAll = btn.dataset.all === "1";
    const query = isAll ? `${city}, Türkiye` : `${btn.textContent}, ${city}`;
    nameEl.textContent = isAll ? city : btn.textContent;
    link.href = isAll && A().haritaLinki
      ? A().haritaLinki
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    const src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=${isAll ? 10 : 13}&hl=tr&output=embed`;
    if (mapReady) frame.src = src; else pending = src;
  };

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".district");
    if (btn) select(btn);
  });

  // Haritayı yalnızca bölüm ekrana yaklaşınca yükle (hız + gizlilik)
  new IntersectionObserver((entries, obs) => {
    if (!entries[0].isIntersecting) return;
    mapReady = true;
    if (pending) frame.src = pending;
    obs.disconnect();
  }, { rootMargin: "400px 0px" }).observe(frame);

  select($(".district", list));
}

/* ---------- Navigasyon ---------- */
function initNav() {
  const nav = $("#nav");
  const burger = $("#burger");
  const navLinks = $("#navLinks");

  const toggleMenu = (force) => {
    const open = force ?? !navLinks.classList.contains("open");
    navLinks.classList.toggle("open", open);
    burger.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", open);
    document.documentElement.classList.toggle("no-scroll", open);
  };
  burger.addEventListener("click", () => toggleMenu());
  $$("a", navLinks).forEach((a) => a.addEventListener("click", () => toggleMenu(false)));

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        $$("a", navLinks).forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  $$("main section[id]").forEach((s) => sectionObserver.observe(s));

  const stepsEl = $(".steps");
  const stepsProgress = $("#stepsProgress");
  const onScroll = () => {
    nav.classList.toggle("scrolled", window.scrollY > 30);
    if (stepsEl) {
      const r = stepsEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(Math.max((vh * 0.8 - r.top) / (r.height + vh * 0.3), 0), 1);
      stepsProgress.style.width = `${p * 100}%`;
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------- Animasyonlar ---------- */
function initAnimations() {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          revealObserver.unobserve(e.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
  );
  $$(".reveal").forEach((el) => revealObserver.observe(el));

  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const target = +el.dataset.count;
        const dur = reduceMotion ? 0 : 2000;
        const start = performance.now();
        const tick = (now) => {
          const p = dur ? Math.min((now - start) / dur, 1) : 1;
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 4))).toLocaleString("tr-TR");
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        counterObserver.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  $$("[data-count]").forEach((el) => counterObserver.observe(el));

  // Daktilo efekti
  const words = C.hero?.kelimeler?.length ? C.hero.kelimeler : ["Dakikalar içinde", "Gece gündüz", "7/24 hızla", "Güvenle"];
  const tw = $("#typewriter");
  if (tw && !reduceMotion && words.length > 1) {
    let wi = 0, ci = words[0].length, deleting = true;
    const type = () => {
      const word = words[wi];
      ci += deleting ? -1 : 1;
      tw.textContent = word.slice(0, ci) || " ";
      let delay = deleting ? 45 : 90;
      if (!deleting && ci === word.length) { deleting = true; delay = 2200; }
      else if (deleting && ci === 0) { deleting = false; wi = (wi + 1) % words.length; delay = 300; }
      setTimeout(type, delay);
    };
    setTimeout(type, 3000);
  }

  const eta = $("#etaMin");
  if (eta && !reduceMotion) setInterval(() => (eta.textContent = 18 + Math.floor(Math.random() * 15)), 4000);

  $$(".service-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
}

/* ---------- Yorum slider ---------- */
function initSlider() {
  const slides = $("#slides");
  const dotsWrap = $("#dots");
  const total = slides.children.length;
  let current = 0;
  let autoTimer;
  dotsWrap.innerHTML = "";

  const goTo = (i, user) => {
    current = (i + total) % total;
    slides.style.transform = `translateX(-${current * 100}%)`;
    $$("button", dotsWrap).forEach((d, di) => d.classList.toggle("active", di === current));
    if (user) restartAuto();
  };
  const restartAuto = () => {
    clearInterval(autoTimer);
    if (!reduceMotion && total > 1) autoTimer = setInterval(() => goTo(current + 1), 5500);
  };
  for (let i = 0; i < total; i++) {
    const b = document.createElement("button");
    b.setAttribute("aria-label", `${i + 1}. yorum`);
    b.addEventListener("click", () => goTo(i, true));
    dotsWrap.appendChild(b);
  }
  $("#prevSlide").addEventListener("click", () => goTo(current - 1, true));
  $("#nextSlide").addEventListener("click", () => goTo(current + 1, true));

  let touchX = null;
  slides.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  slides.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) goTo(current + (dx < 0 ? 1 : -1), true);
    touchX = null;
  });
  goTo(0);
  restartAuto();
}

/* ---------- SSS: aynı anda tek açık ---------- */
function initFaq() {
  $$(".faq-item").forEach((item) => {
    item.addEventListener("toggle", () => {
      if (item.open) $$(".faq-item").forEach((o) => o !== item && (o.open = false));
    });
  });
}

/* ---------- İletişim formu → WhatsApp ---------- */
function initForm() {
  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = form.elements;
    const name = f.name.value.trim();
    const phone = f.phone.value.trim();
    let ok = true;

    [["name", name.length >= 2], ["phone", phone.replace(/\D/g, "").length >= 10]].forEach(([key, valid]) => {
      const field = f[key].closest(".field");
      field.classList.remove("invalid");
      if (!valid) {
        void field.offsetWidth;
        field.classList.add("invalid");
        ok = false;
      }
    });

    if (!ok) {
      $("#formNote").textContent = "Lütfen adınızı ve geçerli bir telefon numarası girin.";
      return;
    }

    const msg =
      `Merhaba ${A().firmaAdi},\n` +
      `Ad Soyad: ${name}\n` +
      `Telefon: ${phone}\n` +
      `Hizmet: ${f.service.value}\n` +
      (f.message.value.trim() ? `Mesaj: ${f.message.value.trim()}` : "");
    track("generate_lead", { method: "whatsapp_form", service: f.service.value, link_location: "iletisim_formu" });
    window.open(waUrl(msg), "_blank");
    $("#formNote").textContent = "Teşekkürler! Talebiniz WhatsApp üzerinden iletiliyor.";
    form.reset();
  });
}

/* ---------- Google Tag Manager (yalnızca çerez onayından sonra yüklenir) ----------
   GA4 etiketi GTM içinde kurulur. Sitenin gönderdiği olaylar (GTM'de "Özel etkinlik" tetikleyicisiyle yakalanır):
   phone_click, whatsapp_click, location_share, generate_lead — hepsinde link_location parametresi var. */
const GTM_ID = "GTM-NN7QTTFM";
const CONSENT_KEY = "tyg_cerez";
window.dataLayer = window.dataLayer || [];
let gtmLoaded = false;

function loadGTM() {
  if (gtmLoaded || !/^GTM-[A-Z0-9]+$/.test(GTM_ID)) return;
  gtmLoaded = true;
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(s);
}

function track(event, params = {}) {
  if (gtmLoaded) window.dataLayer.push({ event, ...params });
}

// Tıklamanın sayfanın neresinden geldiği (link_location)
function whereOf(el) {
  if (el.dataset.track) return el.dataset.track;
  if (el.closest(".floating")) return "sabit_buton";
  if (el.closest(".action-bar")) return "alt_cubuk";
  if (el.closest(".nav")) return "menu";
  if (el.closest(".footer")) return "alt_bilgi";
  if (el.closest(".cta-band")) return "acil_bant";
  if (el.closest(".aside-card")) return "yan_kart";
  if (el.closest(".page-hero, .hero")) return "ust_bolum";
  return el.closest("section[id]")?.id || location.pathname;
}

function showConsent() {
  let box = $("#consent");
  if (!box) {
    box = document.createElement("div");
    box.className = "consent";
    box.id = "consent";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Çerez tercihi");
    box.innerHTML = `<p>Sitemizi geliştirmek için ziyaret istatistikleri tutan analiz çerezleri (Google Analytics) kullanmak istiyoruz. Onay vermezseniz bu çerezler yüklenmez.</p>
      <div class="consent-actions">
        <button type="button" class="btn btn-ghost" data-consent="hayir">Reddet</button>
        <button type="button" class="btn btn-primary" data-consent="evet">Kabul Et</button>
      </div>`;
    document.body.appendChild(box);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-consent]");
      if (!b) return;
      store.set(CONSENT_KEY, b.dataset.consent);
      box.hidden = true;
      if (b.dataset.consent === "evet") loadGTM();
      else if (gtmLoaded) location.reload(); // onay geri alındıysa yüklenmiş etiketi temizlemek için
    });
  }
  box.hidden = false;
}

function initConsent() {
  const choice = store.get(CONSENT_KEY);
  if (choice === "evet") loadGTM();
  else if (choice !== "hayir") showConsent();
  // Alt bilgide "Çerez tercihleri" bağlantısı: kullanıcı kararını her zaman değiştirebilir
  const bottom = $(".footer-bottom") || $(".footer");
  if (bottom && !$("[data-cookie-settings]")) {
    const a = document.createElement("button");
    a.type = "button";
    a.className = "cookie-link";
    a.dataset.cookieSettings = "";
    a.textContent = "Çerez tercihleri";
    a.addEventListener("click", showConsent);
    bottom.appendChild(a);
  }
}

document.addEventListener("click", (e) => {
  const phone = e.target.closest("[data-phone-link]");
  if (phone) track("phone_click", { link_location: whereOf(phone) });
  const wa = e.target.closest("[data-wa-link]");
  if (wa) track("whatsapp_click", { link_location: whereOf(wa) });
});

/* ---------- Başlat ---------- */
(async function start() {
  // Alt sayfalarda içerik build sırasında HTML'e yazıldı; yalnızca menü, SSS ve iletişim davranışları kurulur.
  if (isHome) {
    const loaded = await loadContent();
    if (loaded) {
      C = { ...loaded, ayarlar: { ...C.ayarlar, ...(loaded.ayarlar || {}) } };
      render();
    }
    applyContact();
  }
  $("#year").textContent = new Date().getFullYear();
  initNav();
  initFaq();
  if (isHome) {
    initSlider();
    initRegions();
    initForm();
  }
  $$("[data-send-location]").forEach((b) => b.addEventListener("click", () => sendLocation(b)));
  initConsent();

  // Yükleme ekranı (yalnızca ana sayfa): logo yüklenince (en geç 1,5 sn) kalkar; giriş animasyonları ondan sonra başlar.
  // Google'ın hız ölçümünü (LCP) olumsuz etkilememesi için kısa tutulur.
  let hidden = false;
  const hideLoader = () => {
    if (hidden) return;
    hidden = true;
    $("#loader")?.classList.add("hide");
    document.documentElement.classList.add("ready");
    initAnimations();
  };
  const logo = $(".loader-logo");
  if (!logo) return hideLoader();
  const minShow = reduceMotion ? 0 : 300;
  const t0 = performance.now();
  const whenLogo = logo.complete ? Promise.resolve() : new Promise((r) => { logo.onload = logo.onerror = r; });
  whenLogo.then(() => setTimeout(hideLoader, Math.max(0, minShow - (performance.now() - t0))));
  setTimeout(hideLoader, 1500);
})();

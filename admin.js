/* =========================================================
   TYG Oto Kurtarma — Yönetim paneli
   Kullanıcı adı/şifre ile /api/login'e giriş yapılır; içerik
   /api/content üzerinden okunur ve kaydedilir (Netlify fonksiyonu).
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const CFG_KEY = "tyg_admin";
const store = {
  get(k) {
    try { return localStorage.getItem(k) ?? sessionStorage.getItem(k); } catch { return null; }
  },
  set(k, v, remember) {
    try {
      (remember ? localStorage : sessionStorage).setItem(k, v);
      (remember ? sessionStorage : localStorage).removeItem(k);
    } catch { /* yoksay */ }
  },
  del(k) {
    try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* yoksay */ }
  },
};

let token = null;    // oturum anahtarı (12 saat)
let data = null;     // site içeriği
let dirty = false;
let activeTab = "ayarlar";

/* ---------- Bölüm tanımları ---------- */
const ICON_OPTIONS = [
  ["cekici", "Çekici"], ["aku", "Akü"], ["lastik", "Lastik"], ["kaza", "Kalkan (kaza)"],
  ["transfer", "Bina (transfer)"], ["yakit", "Yakıt"], ["anahtar", "Anahtar"], ["vinc", "Vinç"],
  ["motosiklet", "Motosiklet"], ["servis", "Servis / tamir"],
];

const SECTIONS = [
  {
    id: "ayarlar", ico: "⚙️", title: "Genel Ayarlar", desc: "İletişim bilgileri sitenin her yerinde (butonlar, alt bilgi, WhatsApp) otomatik güncellenir.",
    fields: [
      { path: "ayarlar.firmaAdi", label: "Firma adı" },
      { path: "ayarlar.telefonGorunen", label: "Sitede görünen telefon", hint: "Örn: 0555 555 55 55" },
      { path: "ayarlar.telefon", label: "Arama numarası", hint: "Ülke koduyla, boşluksuz: +905555555555", pattern: /^\+\d{10,15}$/ },
      { path: "ayarlar.whatsapp", label: "WhatsApp numarası", hint: "Sadece rakam, + olmadan: 905555555555", pattern: /^\d{10,15}$/ },
      { path: "ayarlar.whatsappMesaji", label: "WhatsApp hazır mesajı", wide: true },
      { path: "ayarlar.eposta", label: "E-posta adresi", hint: "Örn: firma@gmail.com", pattern: /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
      { path: "ayarlar.sehir", label: "Şehir" },
      { path: "ayarlar.adres", label: "Açık adres (sokak, no)", hint: "Google İşletme Profili'ndeki adresle birebir aynı yazın.", wide: true },
      { path: "ayarlar.ilce", label: "İlçe", hint: "Örn: Yenimahalle" },
      { path: "ayarlar.postaKodu", label: "Posta kodu", hint: "Örn: 06370", pattern: /^$|^[0-9]{5}$/ },
      { path: "ayarlar.haritaLinki", label: "Google İşletme Profili / Haritalar linki", hint: "İsteğe bağlı. Google Haritalar'daki işletme sayfanızın linki.", wide: true, pattern: /^$|^https:\/\/\S+$/ },
      { path: "ayarlar.instagram", label: "Instagram hesabı linki", hint: "Örn: https://www.instagram.com/hesapadi/ — Google'a site ve hesabın aynı işletme olduğunu bildirir.", wide: true, pattern: /^$|^https:\/\/\S+$/ },
      { path: "ayarlar.yorumLinki", label: "Google yorum yazma linki", hint: "İşletme Profili › 'Yorum iste' bağlantısı. sitenizin /yorum adresi buraya yönlenir (QR kart, WhatsApp mesajı için).", wide: true, pattern: /^$|^https:\/\/\S+$/ },
    ],
  },
  {
    id: "hero", ico: "🏁", title: "Giriş Bölümü", desc: "Sayfanın en üstündeki büyük başlık alanı.",
    fields: [
      { path: "hero.rozet", label: "Üst rozet yazısı", wide: true },
      { path: "hero.aciklama", label: "Açıklama metni", type: "textarea", wide: true },
      { path: "hero.kelimeler", label: "Değişen başlık kelimeleri (daktilo efekti)", type: "strings", add: "Kelime ekle" },
      { path: "hero.maddeler", label: "Onay işaretli maddeler", type: "strings", add: "Madde ekle" },
    ],
  },
  {
    id: "istatistikler", ico: "📊", title: "Rakamlar", desc: "Sayarak artan rakamlar.",
    list: { path: "istatistikler", add: "Rakam ekle", blank: { sayi: 0, ek: "+", etiket: "" },
      fields: [
        { key: "sayi", label: "Sayı", type: "number" },
        { key: "ek", label: "Sonundaki ek (+, %, dk)" },
        { key: "etiket", label: "Açıklama" },
      ] },
  },
  {
    id: "hizmetler", ico: "🛠️", title: "Hizmetler", desc: "Hizmet kartları, alt bilgi listesi ve formdaki hizmet seçenekleri buradan gelir.",
    list: { path: "hizmetler", add: "Hizmet ekle", blank: { ikon: "cekici", baslik: "", aciklama: "" },
      fields: [
        { key: "baslik", label: "Başlık" },
        { key: "ikon", label: "İkon", type: "select", options: ICON_OPTIONS },
        { key: "aciklama", label: "Açıklama", type: "textarea", wide: true },
      ] },
  },
  {
    id: "bolgeler", ico: "📍", title: "Hizmet Bölgeleri", desc: "Haritadaki ilçe düğmeleri. Google'a hizmet bölgesi olarak da bildirilir.",
    fields: [
      { path: "bolgeler.ilceler", label: "İlçeler", type: "strings", add: "İlçe ekle" },
      { path: "bolgeler.yollar", label: "Otoyol ve ana yollar", type: "textarea", wide: true },
    ],
  },
  {
    id: "yorumlar", ico: "⭐", title: "Müşteri Yorumları", desc: "Kayan yorum alanı.",
    list: { path: "yorumlar", add: "Yorum ekle", blank: { isim: "", hizmet: "", puan: 5, metin: "" },
      fields: [
        { key: "isim", label: "Müşteri adı" },
        { key: "hizmet", label: "Aldığı hizmet" },
        { key: "puan", label: "Puan (1-5)", type: "number", min: 1, max: 5 },
        { key: "metin", label: "Yorum", type: "textarea", wide: true },
      ] },
  },
  {
    id: "sss", ico: "❓", title: "Sık Sorulan Sorular", desc: "",
    list: { path: "sss", add: "Soru ekle", blank: { soru: "", cevap: "" },
      fields: [
        { key: "soru", label: "Soru", wide: true },
        { key: "cevap", label: "Cevap", type: "textarea", wide: true },
      ] },
  },
];

/* ---------- Yardımcılar ---------- */
const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
function setPath(obj, path, val) {
  const keys = path.split(".");
  let o = obj;
  keys.slice(0, -1).forEach((k) => { if (o[k] == null || typeof o[k] !== "object") o[k] = {}; o = o[k]; });
  o[keys.at(-1)] = val;
}

let toastTimer;
function toast(msg, ms = 3500) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

function setDirty(v) {
  dirty = v;
  $("#dirtyBadge").hidden = !v;
}

/* ---------- Sunucu ---------- */
async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    cache: "no-store",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || `Sunucu hatası (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return json;
}

// Panelde henüz kayıt yoksa sitenin ilk içeriği (content.json) ile başlanır
async function loadRemote() {
  try {
    data = await api("GET", "/api/content");
  } catch (e) {
    if (e.status !== 404) throw e;
    const r = await fetch("content.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("İçerik okunamadı.");
    data = await r.json();
  }
}

const saveRemote = () => api("PUT", "/api/content", data);

function sessionExpired() {
  store.del(CFG_KEY);
  token = null;
  $("#panelView").hidden = true;
  $("#loginView").hidden = false;
  $("#loginError").textContent = "Oturum süresi doldu, tekrar giriş yapın.";
}

function friendlyError(e) {
  if (e instanceof TypeError) return "Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.";
  return e.message || "Bilinmeyen hata";
}

/* ---------- Giriş ---------- */
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget.elements;
  const btn = $("#loginBtn");
  btn.disabled = true;
  btn.textContent = "Giriş yapılıyor…";
  $("#loginError").textContent = "";
  try {
    const res = await api("POST", "/api/login", { username: f.username.value.trim(), password: f.password.value });
    token = res.token;
    await loadRemote();
    store.set(CFG_KEY, token, f.remember.checked);
    f.password.value = "";
    openPanel();
  } catch (err) {
    token = null;
    $("#loginError").textContent = friendlyError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Giriş Yap";
  }
});

function openPanel() {
  $("#loginView").hidden = true;
  $("#panelView").hidden = false;
  setDirty(false);
  renderTabs();
  renderSection();
}

/* ---------- Sekmeler ---------- */
function renderTabs() {
  $("#tabs").innerHTML = SECTIONS.map(
    (s) => `<button type="button" class="tab${s.id === activeTab ? " active" : ""}" data-tab="${s.id}"><span class="tab-ico">${s.ico}</span>${esc(s.title)}</button>`
  ).join("");
  $("#tabs .tab.active")?.scrollIntoView({ block: "nearest", inline: "center" });
}
$("#tabs").addEventListener("click", (e) => {
  const t = e.target.closest("[data-tab]");
  if (!t) return;
  activeTab = t.dataset.tab;
  renderTabs();
  renderSection();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- Form alanları ---------- */
function fieldHtml(f, value, bind) {
  const label = `<span>${esc(f.label)}</span>`;
  const hint = f.hint ? `<small>${esc(f.hint)}</small>` : "";
  const cls = `f${f.wide ? " wide" : ""}`;
  if (f.type === "textarea") {
    return `<label class="${cls}">${label}<textarea ${bind}>${esc(value)}</textarea>${hint}</label>`;
  }
  if (f.type === "select") {
    const opts = f.options.map(([v, t]) => `<option value="${esc(v)}"${v === value ? " selected" : ""}>${esc(t)}</option>`).join("");
    return `<label class="${cls}">${label}<select ${bind}>${opts}</select>${hint}</label>`;
  }
  const type = f.type === "number" ? "number" : "text";
  const extra = [f.min != null ? `min="${f.min}"` : "", f.max != null ? `max="${f.max}"` : ""].join(" ");
  return `<label class="${cls}">${label}<input type="${type}" ${extra} value="${esc(value)}" ${bind} />${hint}</label>`;
}

function stringsHtml(f, arr) {
  const rows = (arr || []).map((v, i) => `
    <div class="str-row f">
      <input type="text" value="${esc(v)}" data-str="${f.path}" data-i="${i}" />
      <button type="button" class="mini" data-act="str-up" data-path="${f.path}" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Yukarı">↑</button>
      <button type="button" class="mini" data-act="str-down" data-path="${f.path}" data-i="${i}" ${i === arr.length - 1 ? "disabled" : ""} aria-label="Aşağı">↓</button>
      <button type="button" class="mini del" data-act="str-del" data-path="${f.path}" data-i="${i}" aria-label="Sil">✕</button>
    </div>`).join("");
  return `
    <div class="f wide"><span>${esc(f.label)}</span>
      <div class="items">${rows}</div>
      <button type="button" class="add-btn" data-act="str-add" data-path="${f.path}">+ ${esc(f.add || "Ekle")}</button>
    </div>`;
}

function renderSection() {
  const s = SECTIONS.find((x) => x.id === activeTab);
  let body = "";

  if (s.fields) {
    const simple = s.fields.filter((f) => f.type !== "strings");
    const lists = s.fields.filter((f) => f.type === "strings");
    if (simple.length) {
      body += `<div class="item-fields">${simple.map((f) => fieldHtml(f, getPath(data, f.path) ?? "", `data-path="${f.path}"`)).join("")}</div>`;
    }
    body += lists.map((f) => stringsHtml(f, getPath(data, f.path) || [])).join("");
  }

  if (s.list) {
    const arr = getPath(data, s.list.path) || [];
    body += `<div class="items">${arr.map((item, i) => `
      <div class="item">
        <div class="item-head">
          <span class="item-no">#${i + 1}</span>
          <button type="button" class="mini" data-act="up" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Yukarı taşı">↑</button>
          <button type="button" class="mini" data-act="down" data-i="${i}" ${i === arr.length - 1 ? "disabled" : ""} aria-label="Aşağı taşı">↓</button>
          <button type="button" class="mini del" data-act="del" data-i="${i}" aria-label="Sil">✕</button>
        </div>
        <div class="item-fields">
          ${s.list.fields.map((f) => fieldHtml(f, item[f.key] ?? "", `data-list="${s.list.path}" data-i="${i}" data-key="${f.key}" data-type="${f.type || ""}"`)).join("")}
        </div>
      </div>`).join("")}</div>
      <button type="button" class="add-btn" data-act="add">+ ${esc(s.list.add)}</button>`;
  }

  if (s.help) body += `<div class="help">${s.help}</div>`;

  $("#editor").innerHTML = `
    <section class="card">
      <div class="card-head"><h2>${s.ico} ${esc(s.title)}</h2></div>
      ${s.desc ? `<p class="desc">${esc(s.desc)}</p>` : ""}
      ${body}
    </section>`;
}

/* ---------- Düzenleme olayları ---------- */
$("#editor").addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.path) {
    setPath(data, el.dataset.path, el.value);
  } else if (el.dataset.str) {
    getPath(data, el.dataset.str)[+el.dataset.i] = el.value;
  } else if (el.dataset.list) {
    const v = el.dataset.type === "number" ? (el.value === "" ? 0 : Number(el.value)) : el.value;
    getPath(data, el.dataset.list)[+el.dataset.i][el.dataset.key] = v;
  } else return;
  el.closest(".f")?.classList.remove("invalid");
  setDirty(true);
});

$("#editor").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const s = SECTIONS.find((x) => x.id === activeTab);
  const i = +b.dataset.i;
  const act = b.dataset.act;
  const swap = (arr, a, c) => { [arr[a], arr[c]] = [arr[c], arr[a]]; };

  if (act.startsWith("str-")) {
    let arr = getPath(data, b.dataset.path);
    if (!Array.isArray(arr)) { arr = []; setPath(data, b.dataset.path, arr); }
    if (act === "str-add") arr.push("");
    if (act === "str-del") arr.splice(i, 1);
    if (act === "str-up") swap(arr, i, i - 1);
    if (act === "str-down") swap(arr, i, i + 1);
  } else {
    let arr = getPath(data, s.list.path);
    if (!Array.isArray(arr)) { arr = []; setPath(data, s.list.path, arr); }
    if (act === "add") arr.push(structuredClone(s.list.blank));
    if (act === "del") {
      if (!confirm(`#${i + 1} numaralı kaydı silmek istiyor musunuz?`)) return;
      arr.splice(i, 1);
    }
    if (act === "up") swap(arr, i, i - 1);
    if (act === "down") swap(arr, i, i + 1);
  }
  setDirty(true);
  renderSection();
  if (act === "add" || act === "str-add") {
    const inputs = $$("#editor input, #editor textarea");
    const target = act === "add" ? $$(".item", $("#editor")).at(-1)?.querySelector("input, textarea") : inputs.filter((x) => x.dataset.str === b.dataset.path).at(-1);
    target?.focus();
  }
});

/* ---------- Doğrulama ---------- */
function validate() {
  for (const s of SECTIONS) {
    for (const f of s.fields || []) {
      if (!f.pattern) continue;
      const v = String(getPath(data, f.path) ?? "").trim();
      if (!f.pattern.test(v)) return { tab: s.id, path: f.path, msg: `"${f.label}" alanı hatalı. ${f.hint || ""}` };
    }
  }
  return null;
}

/* ---------- Üst çubuk işlemleri ---------- */
function download() {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "content.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$("#saveBtn").addEventListener("click", async () => {
  const err = validate();
  if (err) {
    activeTab = err.tab;
    renderTabs();
    renderSection();
    const el = $(`[data-path="${err.path}"]`);
    el?.closest(".f")?.classList.add("invalid");
    el?.focus();
    toast(err.msg, 5000);
    return;
  }
  const btn = $("#saveBtn");
  btn.disabled = true;
  btn.textContent = "Kaydediliyor…";
  try {
    await saveRemote();
    setDirty(false);
    toast("Kaydedildi ✓ Değişiklikler sitede yayında.", 5000);
  } catch (e) {
    if (e.status === 401) return sessionExpired();
    toast(friendlyError(e), 6000);
  } finally {
    btn.disabled = false;
    btn.textContent = "Kaydet ve Yayınla";
  }
});

$("#previewBtn").addEventListener("click", () => {
  try {
    localStorage.setItem("tyg_onizleme", JSON.stringify(data));
    window.open("./?onizleme=1", "_blank");
  } catch {
    toast("Önizleme açılamadı (tarayıcı depolaması kapalı).");
  }
});

$("#menuBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  $("#moreMenu").hidden = !$("#moreMenu").hidden;
});
document.addEventListener("click", () => ($("#moreMenu").hidden = true));

$("#downloadBtn").addEventListener("click", download);

$("#reloadBtn").addEventListener("click", async () => {
  if (dirty && !confirm("Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?")) return;
  try {
    await loadRemote();
    setDirty(false);
    renderSection();
    toast("Son hâli yüklendi.");
  } catch (e) {
    toast(friendlyError(e));
  }
});

$("#logoutBtn").addEventListener("click", () => {
  if (dirty && !confirm("Kaydedilmemiş değişiklikler var. Yine de çıkılsın mı?")) return;
  store.del(CFG_KEY);
  dirty = false;
  location.reload();
});

window.addEventListener("beforeunload", (e) => {
  if (dirty) { e.preventDefault(); e.returnValue = ""; }
});

/* ---------- Kayıtlı oturumla otomatik giriş ---------- */
(async function autoLogin() {
  const saved = store.get(CFG_KEY);
  if (!saved) return;
  try {
    const { exp } = JSON.parse(atob(saved.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")));
    if (!(exp > Date.now() + 60000)) throw 0;
  } catch {
    store.del(CFG_KEY); // süresi dolmuş ya da eski biçim
    return;
  }
  token = saved;
  try {
    await loadRemote();
    openPanel();
  } catch (e) {
    token = null;
    store.del(CFG_KEY);
    $("#loginError").textContent = friendlyError(e);
  }
})();

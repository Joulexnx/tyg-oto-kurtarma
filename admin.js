/* =========================================================
   TYG Oto Kurtarma — Yönetim paneli
   content.json dosyasını GitHub API üzerinden okur ve günceller.
   Token yalnızca api.github.com'a gönderilir.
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

let cfg = null;      // { owner, repo, branch, path, token, local }
let data = null;     // content.json içeriği
let sha = null;      // GitHub dosya sürümü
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
      { path: "ayarlar.sehir", label: "Şehir" },
      { path: "ayarlar.adres", label: "Adres" },
      { path: "ayarlar.haritaLinki", label: "Google İşletme Profili / Haritalar linki", hint: "İsteğe bağlı. Google Haritalar'daki işletme sayfanızın linki.", wide: true },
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
  {
    id: "analytics", ico: "📈", title: "Google & Analytics", desc: "Ziyaretçi ve telefon tıklama takibi.",
    fields: [
      { path: "ayarlar.gaId", label: "Google Analytics 4 ölçüm kimliği", hint: "Örn: G-ABC123XYZ. Boş bırakılırsa Analytics ve çerez uyarısı hiç yüklenmez.", pattern: /^$|^G-[A-Z0-9]+$/i },
    ],
    help: `<b>Otomatik takip edilen olaylar</b>
      <ol>
        <li><code>phone_click</code>: telefon butonuna tıklama (hangi butondan olduğu <code>link_location</code> alanında)</li>
        <li><code>whatsapp_click</code>: WhatsApp butonuna tıklama</li>
        <li><code>location_share</code>: "Konum Gönder" kullanımı</li>
        <li><code>generate_lead</code>: iletişim formunun gönderilmesi</li>
        <li><code>district_select</code> / <code>map_open</code>: hizmet bölgesi haritası kullanımı</li>
      </ol>
      <br /><b>Öneri:</b> Analytics'te Yönetici › Etkinlikler bölümünden <code>phone_click</code> ve <code>generate_lead</code> olaylarını "Temel etkinlik" olarak işaretleyin, böylece aramalar dönüşüm olarak raporlanır.`,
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

const b64ToUtf8 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
function utf8ToB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/* ---------- GitHub API ---------- */
async function gh(method, url, body) {
  const res = await fetch(`https://api.github.com${url}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${cfg.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.message || `GitHub hatası (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return json;
}

const contentUrl = () =>
  `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${cfg.path.split("/").map(encodeURIComponent).join("/")}`;

async function loadRemote() {
  const file = await gh("GET", `${contentUrl()}?ref=${encodeURIComponent(cfg.branch)}`);
  sha = file.sha;
  data = JSON.parse(b64ToUtf8(file.content));
}

async function saveRemote() {
  const res = await gh("PUT", contentUrl(), {
    message: `İçerik güncellendi (yönetim paneli) — ${new Date().toLocaleString("tr-TR")}`,
    content: utf8ToB64(JSON.stringify(data, null, 2) + "\n"),
    sha,
    branch: cfg.branch,
  });
  sha = res.content.sha;
}

/* ---------- Giriş ---------- */
function friendlyError(e) {
  if (e.status === 401) return "Erişim anahtarı geçersiz veya süresi dolmuş.";
  if (e.status === 403) return "Bu anahtarın depoya erişim izni yok (Contents: Read and write gerekli).";
  if (e.status === 404) return "Depo, dal veya content.json bulunamadı. Bilgileri ve anahtarın bu depoya erişimini kontrol edin.";
  if (e.status === 409) return "Dosya başka bir yerden değişmiş. Sunucudaki son hâli yükleyip tekrar deneyin.";
  if (e instanceof SyntaxError) return "content.json dosyası bozuk (geçersiz JSON).";
  return e.message || "Bilinmeyen hata";
}

$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget.elements;
  const remember = f.remember.checked;
  cfg = {
    owner: f.owner.value.trim(),
    repo: f.repo.value.trim(),
    branch: f.branch.value.trim() || "main",
    path: f.path.value.trim() || "content.json",
    token: f.token.value.trim(),
  };
  const btn = $("#loginBtn");
  btn.disabled = true;
  btn.textContent = "Bağlanılıyor…";
  $("#loginError").textContent = "";
  try {
    await loadRemote();
    store.set(CFG_KEY, JSON.stringify(cfg), remember);
    openPanel();
  } catch (err) {
    $("#loginError").textContent = friendlyError(err);
  } finally {
    btn.disabled = false;
    btn.textContent = "Giriş Yap";
  }
});

$("#localBtn").addEventListener("click", async () => {
  try {
    const r = await fetch("content.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("content.json okunamadı");
    data = await r.json();
    cfg = { local: true };
    openPanel();
    toast("Dosya indirme modu: kaydettiğinizde content.json indirilir, siteye kendiniz yüklersiniz.", 6000);
  } catch {
    $("#loginError").textContent = "content.json okunamadı. Paneli sitenin bulunduğu adresten açın.";
  }
});

function openPanel() {
  $("#loginView").hidden = true;
  $("#panelView").hidden = false;
  $("#repoInfo").innerHTML = cfg.local
    ? "Dosya indirme modu"
    : `<b>${esc(cfg.owner)}/${esc(cfg.repo)}</b> · ${esc(cfg.branch)} · ${esc(cfg.path)}`;
  $("#saveBtn").textContent = cfg.local ? "content.json İndir" : "Kaydet ve Yayınla";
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
  if (cfg.local) {
    download();
    setDirty(false);
    return;
  }
  const btn = $("#saveBtn");
  btn.disabled = true;
  btn.textContent = "Kaydediliyor…";
  try {
    await saveRemote();
    setDirty(false);
    toast("Kaydedildi ✓ Site yaklaşık 1 dakika içinde güncellenecek.", 5000);
  } catch (e) {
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
    if (cfg.local) {
      data = await (await fetch("content.json", { cache: "no-cache" })).json();
    } else {
      await loadRemote();
    }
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
    cfg = JSON.parse(saved);
    const f = $("#loginForm").elements;
    ["owner", "repo", "branch", "path"].forEach((k) => (f[k].value = cfg[k] || f[k].value));
    await loadRemote();
    openPanel();
  } catch (e) {
    $("#loginError").textContent = friendlyError(e);
  }
})();

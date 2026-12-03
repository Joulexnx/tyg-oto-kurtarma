// Site içeriği: GET herkese açık (site bunu okur), PUT yalnızca panelden giriş yapmış kullanıcı.
import { getStore } from "@netlify/blobs";
import { verify, json } from "../lib/auth.mjs";

const MAX_BYTES = 200 * 1024;
const REQUIRED = ["ayarlar", "hero", "hizmetler", "bolgeler", "yorumlar", "sss"];
const store = () => getStore({ name: "site-icerik", consistency: "strong" });

// Bağlantıya dönüşen alanlarda yalnızca güvenli biçimler kabul edilir (ör. javascript: bağlantısı girilemesin)
function invalid(a) {
  if (a.telefon && !/^\+?[0-9 ]{10,16}$/.test(a.telefon)) return "Telefon (arama) biçimi geçersiz. Örn: +905xxxxxxxxx";
  if (a.whatsapp && !/^[0-9]{10,15}$/.test(a.whatsapp)) return "WhatsApp numarası yalnızca rakam olmalı. Örn: 905xxxxxxxxx";
  if (a.eposta && !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(a.eposta)) return "E-posta biçimi geçersiz.";
  if (a.haritaLinki && !/^https:\/\/[^\s"'<>]+$/.test(a.haritaLinki)) return "Harita bağlantısı https:// ile başlamalı.";
  if (a.instagram && !/^https:\/\/[^\s"'<>]+$/.test(a.instagram)) return "Instagram bağlantısı https:// ile başlamalı.";
  if (a.yorumLinki && !/^https:\/\/[^\s"'<>]+$/.test(a.yorumLinki)) return "Yorum bağlantısı https:// ile başlamalı.";
  if (a.postaKodu && !/^[0-9]{5}$/.test(a.postaKodu)) return "Posta kodu 5 haneli olmalı.";
  return "";
}

export default async (req) => {
  if (req.method === "GET") {
    const data = await store().get("content", { type: "json" });
    if (!data) return json({ error: "Henüz kayıt yok" }, 404);
    return json(data);
  }

  if (req.method === "PUT") {
    if (!verify(req)) return json({ error: "Oturum süresi doldu, tekrar giriş yapın." }, 401);
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ error: "İçerik çok büyük." }, 413);
    let data;
    try { data = JSON.parse(text); } catch { return json({ error: "Geçersiz içerik." }, 400); }
    if (!data || typeof data !== "object" || REQUIRED.some((k) => !(k in data))) {
      return json({ error: "İçerik eksik." }, 400);
    }
    const bad = invalid(data.ayarlar || {});
    if (bad) return json({ error: bad }, 400);
    await store().setJSON("content", data);
    // İlçe/hizmet sayfaları ve Google'ın gördüğü HTML build sırasında üretilir.
    // BUILD_HOOK_URL tanımlıysa (Netlify › Build hooks) kayıttan sonra site yeniden üretilir (~1 dk).
    if (process.env.BUILD_HOOK_URL) {
      try { await fetch(process.env.BUILD_HOOK_URL, { method: "POST" }); } catch { /* kayıt yine de geçerli */ }
    }
    return json({ ok: true, savedAt: new Date().toISOString() });
  }

  return json({ error: "Desteklenmeyen istek" }, 405);
};

export const config = { path: "/api/content" };

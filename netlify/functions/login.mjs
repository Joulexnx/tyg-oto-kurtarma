// Panel girişi + deneme-yanılma koruması:
// aynı IP'den 15 dakika içinde 5 hatalı denemede o IP 30 dakika engellenir (sayaçlar Netlify Blobs'ta).
import { getStore } from "@netlify/blobs";
import { checkCredentials, createToken, passTooWeak, clientIp, json } from "../lib/auth.mjs";

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 30 * 60 * 1000;
const store = () => getStore({ name: "giris-korumasi", consistency: "strong" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "Yalnızca POST" }, 405);
  const ip = clientIp(req, context);
  const k = `ip-${ip.replace(/[^0-9a-fA-F.:]/g, "_")}`;
  const now = Date.now();

  let rec = null;
  try { rec = await store().get(k, { type: "json" }); } catch { /* sayaç okunamazsa yine de devam */ }
  if (rec?.until > now) {
    const dk = Math.ceil((rec.until - now) / 60000);
    return json({ error: `Çok fazla hatalı deneme. ${dk} dakika sonra tekrar deneyin.` }, 429, { "retry-after": String(Math.ceil((rec.until - now) / 1000)) });
  }

  let body;
  try { body = await req.json(); } catch { return json({ error: "Geçersiz istek" }, 400); }
  const username = String(body?.username || "").trim().slice(0, 100);
  const password = String(body?.password || "").slice(0, 200);

  if (passTooWeak()) {
    return json({ error: "Panel şifresi çok zayıf olduğu için giriş kapalı. Netlify'da ADMIN_PASS en az 12 karakter olmalı." }, 403);
  }

  if (!checkCredentials(username, password)) {
    const fresh = !rec || now - (rec.first || 0) > WINDOW_MS;
    const next = fresh ? { n: 1, first: now } : { ...rec, n: (rec.n || 0) + 1 };
    if (next.n >= MAX_FAILS) next.until = now + LOCK_MS;
    try { await store().setJSON(k, next); } catch { /* yoksay */ }
    await wait(1000);
    const left = MAX_FAILS - next.n;
    return json({ error: left > 0 ? `Kullanıcı adı veya şifre hatalı. Kalan deneme: ${left}.` : "Çok fazla hatalı deneme. 30 dakika sonra tekrar deneyin." }, 401);
  }

  try { await store().delete(k); } catch { /* yoksay */ }
  return json({ token: createToken(username) });
};

export const config = { path: "/api/login" };

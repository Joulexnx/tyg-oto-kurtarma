// Panel girişi: kullanıcı adı/şifre Netlify ortam değişkenlerinde durur (ADMIN_USER, ADMIN_PASS).
// Giriş başarılıysa 12 saat geçerli, imzalı bir oturum anahtarı verilir.
// İmza anahtarı SESSION_SECRET + ADMIN_PASS'ten türetilir: şifre değişince eski oturumların hepsi geçersiz olur.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

const env = (k) => process.env[k] || "";
const SESSION_MS = 12 * 60 * 60 * 1000;
export const MIN_PASS_LENGTH = 12;

function same(a, b) {
  // Uzunluk farkı da sabit sürede karşılaştırılsın diye önce özetlenir
  const A = createHash("sha256").update(String(a)).digest();
  const B = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(A, B);
}

// Zayıf şifreyle panel hiç açılmaz (ör. "123")
export const passTooWeak = () => env("ADMIN_PASS").length < MIN_PASS_LENGTH;

export function checkCredentials(user, pass) {
  if (!env("ADMIN_USER") || !env("ADMIN_PASS") || !env("SESSION_SECRET") || passTooWeak()) return false;
  const u = same(user, env("ADMIN_USER"));
  const p = same(pass, env("ADMIN_PASS"));
  return u && p;
}

const key = () => createHash("sha256").update(`${env("SESSION_SECRET")}|${env("ADMIN_PASS")}`).digest();
const sign = (s) => createHmac("sha256", key()).update(s).digest("base64url");

export function createToken(user) {
  const payload = Buffer.from(JSON.stringify({ u: user, exp: Date.now() + SESSION_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verify(req) {
  if (!env("SESSION_SECRET") || !env("ADMIN_PASS") || passTooWeak()) return false;
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "");
  if (!m) return false;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig || !same(sig, sign(payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.exp === "number" && data.exp > Date.now() && data.u === env("ADMIN_USER");
  } catch {
    return false;
  }
}

export const clientIp = (req, context) =>
  context?.ip || req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "bilinmiyor";

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers,
    },
  });

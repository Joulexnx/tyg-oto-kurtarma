// Panel girişi: kullanıcı adı/şifre Netlify ortam değişkenlerinde durur (ADMIN_USER, ADMIN_PASS).
// Giriş başarılıysa 12 saat geçerli, SESSION_SECRET ile imzalı bir oturum anahtarı verilir.
import { createHmac, timingSafeEqual } from "node:crypto";

const env = (k) => process.env[k] || "";
const SESSION_MS = 12 * 60 * 60 * 1000;

function same(a, b) {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && timingSafeEqual(A, B);
}

export function checkCredentials(user, pass) {
  if (!env("ADMIN_USER") || !env("ADMIN_PASS") || !env("SESSION_SECRET")) return false;
  const u = same(user, env("ADMIN_USER"));
  const p = same(pass, env("ADMIN_PASS"));
  return u && p;
}

const sign = (s) => createHmac("sha256", env("SESSION_SECRET")).update(s).digest("base64url");

export function createToken(user) {
  const payload = Buffer.from(JSON.stringify({ u: user, exp: Date.now() + SESSION_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verify(req) {
  if (!env("SESSION_SECRET")) return false;
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") || "");
  if (!m) return false;
  const [payload, sig] = m[1].split(".");
  if (!payload || !sig || !same(sig, sign(payload))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

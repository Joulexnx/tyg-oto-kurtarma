import { checkCredentials, createToken, json } from "../lib/auth.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Yalnızca POST" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Geçersiz istek" }, 400); }
  const username = String(body?.username || "").trim();
  const password = String(body?.password || "");
  if (!checkCredentials(username, password)) {
    await new Promise((r) => setTimeout(r, 800)); // deneme-yanılmayı yavaşlatır
    return json({ error: "Kullanıcı adı veya şifre hatalı." }, 401);
  }
  return json({ token: createToken(username) });
};

export const config = { path: "/api/login" };

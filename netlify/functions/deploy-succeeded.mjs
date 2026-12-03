// Netlify her başarılı yayından sonra bu fonksiyonu kendisi çağırır (adı "deploy-succeeded" olduğu için).
// Site haritasındaki tüm adresleri IndexNow ile Bing ve Yandex'e bildirir; yeni/değişen sayfalar hızlı taranır.
// Anahtar dosyası (KEY.txt) herkese açık olmak zorundadır, gizli bilgi değildir.
const KEY = "7ad4eb71e8f6fe10119588382ac2a51a";
const SITE = (process.env.SITE_URL || "https://tygotokurtarma.com.tr").replace(/\/+$/, "");

export default async (req) => {
  let context = "production";
  try { context = (await req.json())?.payload?.context || context; } catch { /* gövde yoksa üretim say */ }
  if (context !== "production") return new Response("skip");

  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).slice(0, 10000);
  if (!urlList.length) return new Response("sitemap boş");

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }),
  });
  console.log(`IndexNow: ${urlList.length} adres, yanıt ${res.status}`);
  return new Response(`IndexNow ${res.status}`);
};

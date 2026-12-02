// Yayına yalnızca sitenin dosyalarını kopyalar (README, netlify/, scripts/ vb. hariç).
import { cpSync, rmSync, mkdirSync } from "node:fs";
const FILES = ["index.html", "404.html", "admin.html", "style.css", "script.js", "admin.css", "admin.js",
  "content.json", "robots.txt", "sitemap.xml", "assets"];
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const f of FILES) cpSync(f, `dist/${f}`, { recursive: true });
console.log("dist hazır:", FILES.join(", "));

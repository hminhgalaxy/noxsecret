import { routes, url } from "./public/routes.js";
import {
  cpSync,
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
const demo = false,
  out = demo ? "preview" : "dist";
rmSync(out, { recursive: true, force: true });
cpSync("public", out, { recursive: true });
write(out+"/storefront.css",["style","winter","theme","atelier","glacier"].map(name=>read("public/"+name+".css","utf8")).join("\n"));
let icons =
  "download volume-2 badge-percent bell arrow-up-right camera log-out mail check-check users settings-2 arrow-right image lock-keyhole layout-dashboard activity package snowflake tree-pine origami cat ghost gift scan-line network qr-code house store wallet shopping-bag circle-user search gamepad-2 book-open layers star flame crown gem zap waves swords heart plus filter sliders-horizontal chevron-down chevron-right chevron-left x clock copy circle-check menu headphones user badge-check sparkles history layout-grid log-in shopping-cart compass tag shield-check eye eye-off refresh-cw circle-help list-filter ticket trash-2 settings pencil check".split(
    " ",
  );
write(
  out + "/icons.js",
  "export default " +
    JSON.stringify(
      Object.fromEntries(
        icons.map((i) => [
          i,
          read("node_modules/lucide-static/icons/" + i + ".svg", "utf8").match(
            /<svg[^>]+>([\s\S]*?)<\/svg>/,
          )[1],
        ]),
      ),
    ),
);
const font = "node_modules/@fontsource/be-vietnam-pro/";
mkdirSync(out + "/files");
write(
  out + "/fonts.css",
  [400, 500, 600, 700, 800]
    .map((w) =>
      read(font + w + ".css", "utf8")
        .replace(/, url\(.+?\.woff\) format\('woff'\)/g, "")
        .replace(/url\(\.\/files\/(.*?woff2)\)/g, (m, f) => {
          cpSync(font + "files/" + f, out + "/files/" + f);
          return m;
        }),
    )
    .join("\n"),
);
cpSync("node_modules/papaparse/papaparse.min.js", out + "/csv.js");
for (let [k, f] of Object.entries({
  lucide: "node_modules/lucide-static/LICENSE",
  font: font + "LICENSE",
  csv: "node_modules/papaparse/LICENSE",
}))
  cpSync(f, out + "/" + k + "-LICENSE.txt");
const site = demo
  ? "https://noxeras-shop-vn-72c.gauzyant8192.chatgpt.site"
  : process.env.APP_URL || "https://noxeras.xyz";
const safePages = [
  "home",
  "shop",
  "help",
  "news",
  "sitemap",
  "login",
  "register",
];
const layout = read(out + "/index.html", "utf8");
for (const [key, [slug, title]] of Object.entries(routes)) {
  if (!slug) continue;
  mkdirSync(out + "/" + slug, { recursive: true });
  write(
    out + "/" + slug + "/index.html",
    layout.replace(
      /<title>.*?<\/title>/,
      "<title>" +
        title +
        " · Noxeras Shop</title>" +
        (safePages.includes(key)
          ? ""
          : '<meta name="robots" content="noindex">'),
    ),
  );
}
write(
  out + "/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    safePages
      .map((id) => "<url><loc>" + site + url(id) + "</loc></url>")
      .join("") +
    "</urlset>",
);
write(
  out + "/robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " + site + "/sitemap.xml\n",
);
for (const part of ["three.core.js"])
  cpSync("node_modules/three/build/" + part, out + "/" + part);
cpSync("node_modules/three/LICENSE", out + "/three-LICENSE.txt");
if (!demo) rmSync(out + "/img/vietqr.webp", { force: true });
for (let f of [
  "app","contacts","recovery","framing","controls","studio","stella","perks","startup",
  "api",
  "icons",
  "admin",
  "config",
  "core",
  "landscape",
  "pine",
  "routes",
  "snow",
  "payment",
  "support",
  "hub",
])
  if (!["config", "core"].includes(f) || f === (demo ? "core" : "config"))
    execFileSync(process.execPath, ["--check", out + "/" + f + ".js"]);
console.log("Đã tạo " + out);


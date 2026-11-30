// Checks that every English page and its Spanish twin still match in structure.
// Run: node scripts/check-i18n.mjs   (no dependencies; exits 1 on any mismatch)
//
// It catches the usual way translations drift: a section, link, photo or phone
// number added to one language and not the other. It cannot tell whether the
// wording says the same thing, so changed facts still need both files edited.
import { readFileSync } from "node:fs";

const SITE = "https://pagosacontainerhome.com";
const PAIRS = [
  { en: "pages/home.html", es: "pages/home.es.html", enUrl: "/", esUrl: "/es", indexed: true },
  { en: "public/crews.html", es: "public/es/cuadrillas.html", enUrl: "/crews", esUrl: "/es/cuadrillas", indexed: true },
  { en: "public/explore.html", es: "public/es/explorar.html", enUrl: "/explore", esUrl: "/es/explorar", indexed: true },
  { en: "public/guide.html", es: "public/es/guia.html", enUrl: "/guide", esUrl: "/es/guia", indexed: false },
];
const INTERNAL = { "/": "/es", "/crews": "/es/cuadrillas", "/explore": "/es/explorar", "/guide": "/es/guia" };

const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

const body = (html) => html.slice(html.indexOf("<body"));
// Tag names plus class, in order: the page's skeleton without its words.
const skeleton = (html) =>
  [...body(html).replace(/<script[\s\S]*?<\/script>/g, "").matchAll(/<(\/?[a-z0-9]+)([^>]*)>/gi)]
    .map(([, tag, attrs]) => tag.toLowerCase() + ((attrs.match(/\sclass="([^"]*)"/) || [])[1] ? "." + attrs.match(/\sclass="([^"]*)"/)[1] : ""));
const attrs = (html, name) => [...body(html).matchAll(new RegExp(`\\s${name}="([^"]*)"`, "g"))].map((m) => m[1]);
const external = (html) =>
  attrs(html, "href").filter((h) => !h.startsWith("/") && !h.startsWith("#")).map((h) => h.replace("?locale=es-419", "")).sort();
const internal = (html) => attrs(html, "href").filter((h) => h.startsWith("/") && !h.startsWith("/photos") && h !== "/llms.txt");
const media = (html) => [...attrs(html, "src"), ...attrs(html, "data-full"), ...attrs(html, "poster")].sort();

const firstDiff = (a, b) => {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return `item ${i + 1}: English has "${a[i] ?? "(nothing)"}", Spanish has "${b[i] ?? "(nothing)"}"`;
  return null;
};

const sitemap = readFileSync("public/sitemap.xml", "utf8");

for (const p of PAIRS) {
  const en = readFileSync(p.en, "utf8"), es = readFileSync(p.es, "utf8");

  if (!en.includes('<html lang="en">')) fail(p.en, 'missing <html lang="en">');
  if (!es.includes('<html lang="es">')) fail(p.es, 'missing <html lang="es">');

  for (const [file, html] of [[p.en, en], [p.es, es]]) {
    for (const [lang, url] of [["en", p.enUrl], ["es", p.esUrl], ["x-default", p.enUrl]]) {
      const tag = `<link rel="alternate" hreflang="${lang}" href="${SITE}${url}">`;
      if (!html.includes(tag)) fail(file, `missing ${tag}`);
    }
  }
  if (!en.includes(`<link rel="canonical" href="${SITE}${p.enUrl}">`)) fail(p.en, "canonical does not point at itself");
  if (!es.includes(`<link rel="canonical" href="${SITE}${p.esUrl}">`)) fail(p.es, "canonical does not point at itself");

  let d = firstDiff(skeleton(en), skeleton(es));
  if (d) fail(p.es, `page structure differs from ${p.en} (${d})`);
  d = firstDiff(external(en), external(es));
  if (d) fail(p.es, `outside links, emails or phone numbers differ from ${p.en} (${d})`);
  d = firstDiff(media(en), media(es));
  if (d) fail(p.es, `photos or video differ from ${p.en} (${d})`);

  // Spanish pages should only link to Spanish pages, apart from the language switch.
  const enTwin = p.enUrl;
  for (const h of internal(es)) if (!h.startsWith("/es") && h !== enTwin) fail(p.es, `links to English page ${h}; expected ${INTERNAL[h] ?? "a /es page"}`);
  if (!internal(es).includes(enTwin)) fail(p.es, `no language switch back to ${enTwin}`);
  if (!internal(en).includes(p.esUrl)) fail(p.en, `no language switch to ${p.esUrl}`);

  for (const url of [p.enUrl, p.esUrl]) {
    const listed = sitemap.includes(`<loc>${SITE}${url}</loc>`);
    if (p.indexed && !listed) fail("public/sitemap.xml", `missing ${url}`);
    if (!p.indexed && listed) fail("public/sitemap.xml", `${url} is noindex and should not be listed`);
  }
  if (!p.indexed) for (const [file, html] of [[p.en, en], [p.es, es]]) if (!html.includes('<meta name="robots" content="noindex">')) fail(file, "should be noindex");
}

if (errors.length) {
  console.error(`English and Spanish pages are out of step (${errors.length}):\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`OK: ${PAIRS.length} page pairs match in structure, links, media, hreflang and sitemap.`);

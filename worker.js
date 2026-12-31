// pagosacontainerhome.com: a small static site served by a Cloudflare Worker.
// The home page lives in pages/home.html (English) and pages/home.es.html (Spanish).
// Wrangler bundles .html imports as plain text, so they are edited as normal HTML.
import HTML from "./pages/home.html";
import HTML_ES from "./pages/home.es.html";

// To change booking links, edit BOOKING_URL below and redeploy. The home page files
// carry AIRBNB_URL as written; the Worker swaps in BOOKING_URL when it serves them.
// Spanish buttons add ?locale=es-419, which opens the Spanish listing on Airbnb.
const AIRBNB_URL = "https://www.airbnb.com/rooms/1801771072829548696";
const BOOKING_URL = AIRBNB_URL;
const BOOKING_URL_ES = BOOKING_URL + (BOOKING_URL.includes("airbnb.com") ? "?locale=es-419" : "");
// Static assets don't answer HTTP Range requests, and iPhone Safari won't play
// an MP4 without them. wrangler.jsonc routes /video/* here first; this serves
// the requested byte range by streaming the asset and keeping only those bytes.
// Plain-text fact sheet for AI agents (https://llmstxt.org). Keep it in step with the page copy.
const LLMS_TXT = (booking) => `# Pagosa Container Home

> A two-bedroom, two-bath steel container home on one acre in Aspen Springs, west of Pagosa Springs, Colorado. Sleeps 4. Short-term rental, Archuleta County vacation rental permit VRP-26-0400.

## Languages

- English pages: https://pagosacontainerhome.com/, /crews, /explore, /guide
- Spanish pages (en español): https://pagosacontainerhome.com/es, /es/cuadrillas, /es/explorar, /es/guia
- The host speaks Spanish; messages in Spanish are answered in Spanish

## Booking

- Check dates and book: ${booking}
- The exact street address is shared after booking. Self check-in with a door code that works only during the stay.

## The house

- 2 bedrooms, each with a king bed; 2 bathrooms; sleeps 4
- 640 sq ft on a 1-acre lot
- Full kitchen, stocked for cooking and baking: pots and pans, bakeware, utensils, plenty of spices and everyday basics
- Washer and dryer
- Heat and air conditioning: mini-split heat pumps in each bedroom and the main room, plus electric backup heat
- Natural light: sun most of the day, winter included; the main room and both bedrooms are bright with the shades open
- Internet: Starlink, 80-100 Mbps download, 15-50 Mbps upload, independent of local cell towers
- Deck
- Built by Custom Container Living, Double Duo model (two joined steel shipping containers)

## Parking and EV charging

- Gravel pad with parking for up to 6 vehicles; bike, dirt bike and OHV trailers welcome
- Level 2 EV charger on site with a NACS (Tesla-style) plug and a J1772 adapter. Installed; in service after its electrical inspection, expected winter 2026-27
- One exterior security camera covers the driveway, EV charger and electrical disconnect. On at all times, video only (no audio). It does not view the front of the house. No cameras inside.

## Crew stays

- Work crews welcome: parking for up to 6 vehicles with trailers, washer and dryer, full kitchen, 80-100 Mbps Starlink internet
- Beds: two kings plus a futon. Two workers get their own rooms, a third takes the futon, a crew of four shares.
- Stays of 2 to 14 nights, weekly discount; book on Airbnb for itemized receipts
- Parking is for the vehicles guests are driving. No staging materials or equipment for other job sites, and no work on the property.
- Leaving before dawn is fine; no idling trucks before 7 am
- Contact before booking: lodging@pagosacontainerhome.com
- Details: https://pagosacontainerhome.com/crews (Spanish: https://pagosacontainerhome.com/es/cuadrillas)
- Spanish-speaking crews welcome; questions in Spanish are answered in Spanish

## House rules

- Guests must be 21 or older to book
- No smoking, inside or out
- Up to two dogs; no other pets. Dog towels are under the sinks in the primary and secondary bathrooms

## Location and access

- Aspen Springs, off US-160 west of Pagosa Springs, Colorado. Rural lot on a county road.
- The road up is dirt and gravel. Regular two-wheel-drive cars handle it most of the year. November through April, bring AWD or good snow tires, and check Wolf Creek Pass conditions (cotrip.org) before driving in from the east.
- San Juan National Forest trails: about 15 min
- Downtown Pagosa Springs and the hot springs: 15 min east
- Wolf Creek Ski Area: 45 min east on US-160
- Durango: 60 min west on US-160

## Night sky

- Far from city lights; on clear nights the Milky Way runs across the whole sky and shooting stars are a regular sight.
- Chimney Rock National Monument, west on US-160, is a certified DarkSky Park.

## Pages

- [Home page](https://pagosacontainerhome.com/): photos, video walkthrough, details
- [Guidebook](https://pagosacontainerhome.com/explore): host picks for mountain biking, trail running, hot springs and restaurants; groceries and EV charging; Wolf Creek, splitboarding and winter driving; dogs; off days
- [Crew stays](https://pagosacontainerhome.com/crews): lodging for work crews, parking, beds, ground rules and contact
- [House guide for guests](https://pagosacontainerhome.com/guide): check-in, drinking water (reverse osmosis tap), heat and AC, kitchen sink and septic, trash, check-out
`;

const assetSizes = new Map();  // etag -> byte length, cached per isolate

async function assetSize(url, env, etag) {
  const cached = assetSizes.get(etag);
  if (cached) return cached;
  const r = await env.ASSETS.fetch(url);
  let n = Number(r.headers.get("content-length")) || 0;
  if (!n && r.body) {
    const reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.byteLength; }
  } else if (r.body) await r.body.cancel();
  if (n) assetSizes.set(etag, n);
  return n;
}

async function serveVideo(request, env) {
  const res = await env.ASSETS.fetch(request.url, { method: "GET" });
  if (res.status !== 200) return res;
  const total = Number(res.headers.get("content-length")) || await assetSize(request.url, env, res.headers.get("etag") || request.url);
  const headers = new Headers(res.headers);
  headers.set("accept-ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  if (total) headers.set("content-length", String(total));
  if (!m || !total || (m[1] === "" && m[2] === "")) return new Response(request.method === "HEAD" ? null : res.body, { status: 200, headers });
  let start, end;
  if (m[1] === "") { start = Math.max(0, total - Number(m[2])); end = total - 1; }
  else { start = Number(m[1]); end = m[2] === "" ? total - 1 : Math.min(Number(m[2]), total - 1); }
  if (start > end || start >= total) {
    if (res.body) await res.body.cancel();
    return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}` } });
  }
  headers.set("content-range", `bytes ${start}-${end}/${total}`);
  headers.set("content-length", String(end - start + 1));
  if (request.method === "HEAD" || !res.body) { if (res.body) await res.body.cancel(); return new Response(null, { status: 206, headers }); }
  const reader = res.body.getReader();
  let offset = 0;
  const body = new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) { controller.close(); return; }
        const chunkStart = offset;
        offset += value.byteLength;
        if (offset <= start) continue;
        const from = Math.max(0, start - chunkStart);
        const to = Math.min(value.byteLength, end + 1 - chunkStart);
        if (to > from) controller.enqueue(value.subarray(from, to));
        if (offset > end) { controller.close(); await reader.cancel(); }
        return;
      }
    },
    cancel() { return reader.cancel(); }
  });
  return new Response(body, { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith("/video/")) return serveVideo(request, env);
    if (url.pathname === "/llms.txt") {
      return new Response(LLMS_TXT(BOOKING_URL), { headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=300",
        "x-content-type-options": "nosniff"
      }});
    }
    if (url.pathname === "/es/") return Response.redirect(url.origin + "/es", 301);
    const isEs = url.pathname === "/es";
    // Unknown paths go to the home page in the language of the path.
    if (url.pathname !== "/" && !isEs) {
      return Response.redirect(url.origin + (url.pathname.startsWith("/es/") ? "/es" : "/"), 302);
    }
    const body = isEs
      ? HTML_ES.split(AIRBNB_URL + "?locale=es-419").join(BOOKING_URL_ES)
      : HTML.split(AIRBNB_URL).join(BOOKING_URL);
    return new Response(body, { headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin"
    }});
  }
};

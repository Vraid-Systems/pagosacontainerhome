# pagosacontainerhome.com

Live at https://pagosacontainerhome.com

One-page site for a two-bedroom container home short-term rental west of Pagosa Springs, Colorado. Archuleta County vacation rental permit VRP-26-0400.

The site is one Cloudflare Worker (`worker.js`) plus plain HTML files, in English and Spanish. No build step, no framework, no dependencies.

## Deploying

Pushing to `main` deploys. Cloudflare Workers Builds is connected to this repo and runs `npx wrangler deploy` on every push. Build status is in the Cloudflare dashboard under Workers & Pages, `pagosacontainerhome`, Deployments.

Local deploy, if you ever need it:

```sh
npx wrangler login
npx wrangler deploy
```

## Running locally

Use this to look at a branch or pull request before it goes live. You need Node 20 or newer. `wrangler dev` runs on your machine and doesn't need a Cloudflare login.

```sh
git clone https://github.com/Vraid-Systems/pagosacontainerhome.git
cd pagosacontainerhome
git switch <branch-name>   # or, with the GitHub CLI: gh pr checkout <PR number>
npx wrangler dev
```

If you already have the repo, run `git fetch origin && git switch <branch-name>` instead of cloning.

Then open http://localhost:8787. The pages to check are `/`, `/crews`, `/explore`, `/guide`, their Spanish twins under `/es`, and `/llms.txt`. Edits to files in `public/` show up on refresh, and changes to `worker.js` reload automatically.

The static pages in `public/` (`crews.html`, `explore.html`, `guide.html`) also open straight from disk in a browser if you only need to look at one of them.

Branch builds on Cloudflare don't get a public preview URL (`preview_urls` is off in `wrangler.jsonc`), so running locally is the way to see a change before merging. Merging to `main` deploys in about 30 seconds.

## Common edits

- **Booking link:** change `BOOKING_URL` at the top of `worker.js`. It drives the "Check dates and book" buttons on both home pages. The crew pages (`public/crews.html`, `public/es/cuadrillas.html`) carry the Airbnb link directly, so change it there too.
- **Home page copy:** `pages/home.html` (English) and `pages/home.es.html` (Spanish). They're ordinary HTML files; `worker.js` imports them as text and serves them at `/` and `/es`. They sit outside `public/` so the Worker can swap in `BOOKING_URL` and redirect `www`.
- **Photos:** live in `public/photos/` as WebP at 800px and 1600px, plus `og.jpg` for link previews. Cloudflare serves them straight from the edge, with a one-week browser cache set in `public/_headers`. The gallery markup is the "Take a look" section in `pages/home.html` and `pages/home.es.html`. The walkthrough video lives in `public/video/` (H.264, 8-bit, 30 fps, no audio, under the 25 MiB asset limit) with its poster frame. Strip metadata from new photos before adding them, since phone photos carry GPS.

- **House guide:** `public/guide.html`, served at `/guide` (check-in, house manual, check-out). It's plain HTML, not inside `worker.js`, so edit it directly. Its detail photos are in `public/photos/guide/`. It's marked `noindex` so search engines skip it, and the home page footer links to it. Never put door codes or Wi-Fi passwords on it: the site is public.
- **Guidebook:** `public/explore.html`, served at `/explore` (riding, running, hot springs, food, groceries and EV charging, winter, dogs, off days). Plain HTML like the house guide, but indexable and listed in `public/sitemap.xml` and `/llms.txt`. Update the "Last updated" line at the bottom when you change it.

- **Crew stays:** `public/crews.html`, served at `/crews`, for work crews (builders, utility and mitigation crews, agency travel). Plain HTML, indexable, in `sitemap.xml` and `/llms.txt`, linked from the home page under "Bring your gear" and from the footer. Keep it to 2 to 14 nights and keep staging or yard language off it.

- **AI agents:** `/llms.txt` is a plain-text fact sheet for AI assistants, generated in `worker.js` (`LLMS_TXT`) so it always carries the current `BOOKING_URL`. The home page also has schema.org `VacationRental` JSON-LD. Both repeat facts from the page copy, so update them together. `public/robots.txt` allows all crawlers and sets Cloudflare Content Signals (`search=yes, ai-input=yes, ai-train=yes`); `public/sitemap.xml` lists the home page.

## Spanish pages

The site has a full Spanish version for Spanish-speaking guests and work crews. Every English page has a Spanish twin, and each pair links to the other with `hreflang` tags and an English/Español switch:

| English | Spanish | Lives in |
|---|---|---|
| `/` | `/es` | `pages/home.html`, `pages/home.es.html` |
| `/crews` | `/es/cuadrillas` | `public/crews.html`, `public/es/cuadrillas.html` |
| `/explore` | `/es/explorar` | `public/explore.html`, `public/es/explorar.html` |
| `/guide` | `/es/guia` | `public/guide.html`, `public/es/guia.html` |

- **Change both languages in the same commit.** Any fact that changes on an English page (prices, internet, rules, the EV charger date, places in the guidebook) changes on its Spanish twin too, plus `/llms.txt` and the JSON-LD.
- Spanish copy uses informal *tú* and Latin American Spanish that reads fine in Mexico, the US Southwest and South America. Metric goes next to imperial where it helps (60 m², 18 °C).
- Spanish "Check dates and book" buttons link to Airbnb with `?locale=es-419`, which opens the Spanish listing on es.airbnb.com. The Airbnb listing has its own Spanish title and description; keep it in step too.
- `public/sitemap.xml` lists both languages with `xhtml:link` alternates.
- **`node scripts/check-i18n.mjs` checks the pairs match**: same page structure, same outside links, emails and phone numbers, same photos, correct `hreflang`, language switches and sitemap entries. GitHub runs it on every pull request and push to `main` (`.github/workflows/check.yml`). It catches a section or link added to one language only. It can't read meaning, so a changed fact still has to be edited in both files.
- Adding a third language? That's the point to move to a small static site generator with one template per page and one strings file per language. With two languages and four pages, twin files plus the check are less to maintain.

## How the Worker behaves

- Serves the page at `/` with `cache-control: public, max-age=300`.
- `www.pagosacontainerhome.com` 301s to the bare domain.
- `/es` serves the Spanish home page; `/es/` 301s to `/es`.
- Any other path 302s to `/`, or to `/es` if it starts with `/es/`.
- Both hostnames are Custom Domains, declared in `wrangler.jsonc`.
- Real files in `public/` are served directly and never hit the Worker, except `/video/*`: static assets ignore HTTP Range requests and iPhone Safari won't play MP4 without them, so `wrangler.jsonc` routes video through `worker.js`, which answers ranges itself.

## Ground rules for the copy

- The street address stays off the site. Guests get it with their booking.
- The county requires the permit number on all advertising. It appears in the data plate and the footer.

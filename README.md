# Reverse Geocache Helper

A modern, improved take on the reverse-geocaching helper at
[x.gcx.me](https://x.gcx.me/). Add distance circles around candidate points
and triangulate the most likely location from where they intersect.

## Run it

No build step or install is required. Start the tiny local static server:

```bash
npm start
# → http://localhost:5173
```

Then open <http://localhost:5173>. Any static file server works as well
(`python3 -m http.server`, GitHub Pages, Netlify, etc.).

Run the unit tests with:

```bash
npm test
```

## What it does

- **Interactive map** — Leaflet + OpenStreetMap with an optional satellite
  layer. Click the map to pick a point; no Google Maps API key needed.
- **Flexible coordinate input** — accepts decimal degrees (`DD`), degrees
  decimal minutes (`DMM`, including the original site's `N43 23.820 W03 58.011`
  style) and degrees/minutes/seconds (`DMS`), with N/S/E/W prefix or suffix.
  Picked points and solutions are shown in all formats with copy buttons, and a
  compact **Nav** button opens the selected point in Apple Maps.
- **Circle management** — add, edit, delete, zoom to, temporarily exclude, or
  clear distance circles. Each circle is rendered on the map and listed in the
  sidebar.
- **Best-fit triangulation** — instead of simply averaging circle centres, the
  solver minimizes the squared residual between measured distances and circle
  radii with a damped Gauss-Newton (Levenberg-Marquardt) fit, refined against
  haversine distances. It reports RMS/max error and a per-circle residual
  ("120 m inside", "35 m outside", etc.) so outliers are easy to spot.
- **Ambiguity handling** — two intersecting circles can produce two possible
  locations; the alternative is marked on the map with `?`.
- **Persistence and sharing** — circles are saved to `localStorage` and encoded
  into the URL hash, so the browser address bar is already a shareable link
  (there is also a **Copy link** button).
- **Import / export** — compatible with the original site's text format. The
  textarea accepts entries separated by newlines or semicolons:

  ```text
  43.397,-3.96685,500;
  N43 23.820,W003 58.011,250;
  ```

- **Responsive** — sidebar + map on desktop; map above the controls on mobile.
- **Installable PWA** — web app manifest, regular + maskable icons, Apple touch
  icon, theme colour, and a service worker with an offline app shell.
- **Settings, updates and languages** — top-right Settings gear and native
  Language selector supporting English and European Portuguese (`pt-PT`) with
  immediate switching. Settings includes a complete versioned JSON backup
  (circles + preferences) with previewed replace/merge restore, last-export
  status, installation/offline help, controlled **Check for updates** and
  **Update app** actions, privacy help and copyable diagnostics.

## Install as an app / offline use

When served over HTTPS (or `localhost` during development), the browser can
install the tool as a standalone app from its address bar / app menu.

The service worker (`sw.js`) precaches the local app shell and the pinned
Leaflet CDN assets on first load. It also runtime-caches Leaflet assets and
recently viewed map tiles, so after one online visit the tool opens and remains
usable offline for the areas already viewed. Unviewed map tiles still need a
network connection.

If you change any shell asset, bump `VERSION` in `sw.js`, `APP_CONFIG.version`
in `src/config.js` and `data-version` in `index.html` together so returning
users receive the updated files. The service worker waits for an explicit
**Update app** action instead of activating updates silently.

## Deployment

The production site is configured for `https://gc.basecentral.link`, served
from the DreamHost checkout `$HOME/gc` into the public directory
`$HOME/gc.basecentral.link`.

Deployment is host-side, pull-only and explicit. From `$HOME/gc` on the host:

```sh
bash scripts/deploy.sh --dry-run "$HOME/gc.basecentral.link"
bash scripts/deploy.sh "$HOME/gc.basecentral.link"
bash scripts/deploy.sh --verify "$HOME/gc.basecentral.link"
```

Only the reviewed files in `deploy-files.txt` are published. See
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the allowlist, cache headers and
safety details.

## Project layout

```text
index.html            Page markup, controls and settings dialog
styles.css            UI and marker styling
src/config.js         Version, palette and backup identity
src/geo.js            Pure coordinate parsing/formatting and circle solver
src/i18n.js           English / European Portuguese catalogues and translation
src/backup.js         Versioned backup validation, merge and fingerprinting
src/pwa.js            Service worker updates, install prompt, cache status
src/app.js            Map, state, persistence, settings and UI wiring
sw.js                 Service worker (app-shell precache + runtime caching)
manifest.webmanifest  PWA manifest
icons/                App icons, maskable icons, Apple touch icon, favicon
server.mjs            Zero-dependency local static server
scripts/deploy*.sh    Host-side deployment wrapper and shared engine
deploy-files.txt      Reviewed public file allowlist
hosting/              DreamHost Apache header/MIME template
docs/DEPLOYMENT.md    Host deployment guide
test/geo.test.js      Coordinate and solver unit tests (node:test)
test/app.test.js      I18n, backup, version and inventory tests (node:test)
```

## Notes

- Circle radii are in metres.
- Share links encode the circles in the URL hash; nothing is sent to a server.

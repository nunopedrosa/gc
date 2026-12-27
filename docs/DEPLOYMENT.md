# Reverse Geocache Helper deployment

Deployment is host-side and explicit. No production deployment has been
performed by this project.

## Destination

- Public site: `https://gc.basecentral.link`
- Host checkout: `$HOME/gc` (DreamHost user `basecentral`)
- Default public directory: `$HOME/gc.basecentral.link` (override with
  `DEPLOY_SITE` or the command argument)
- `DEPLOY_URL` in `scripts/deploy-profile.sh` is `https://gc.basecentral.link`
  for catalogue discovery and `--verify` HTTP checks.

The source checkout must be its own clean tracked Git checkout with an upstream
branch. `scripts/deploy.sh` pulls with `--ff-only`, refuses local-only commits,
stages the allowlist and publishes per file.

## Public allowlist

`deploy-files.txt` and `PUBLIC_FILES` in `scripts/deploy-profile.sh` must agree.
They contain only the app shell, service worker, manifest, source modules and
icons required at runtime:

```text
index.html
styles.css
manifest.webmanifest
sw.js
src/config.js
src/i18n.js
src/backup.js
src/pwa.js
src/app.js
src/geo.js
icons/favicon.svg
icons/icon-192.png
icons/icon-512.png
icons/icon-maskable-192.png
icons/icon-maskable-512.png
icons/apple-touch-icon.png
```

Documentation, tests, icon SVG sources, deployment scripts and the local server
are not published.

## Commands

Run from the host checkout under `$HOME/gc`:

```sh
bash scripts/deploy.sh --dry-run "$HOME/gc.basecentral.link"
bash scripts/deploy.sh "$HOME/gc.basecentral.link"
bash scripts/deploy.sh --verify "$HOME/gc.basecentral.link"
```

`--dry-run` checks the currently checked-out inventory without fetching or
writing. A normal run requires a clean tracked branch and publishes only the
allowlist. `--verify` runs an HTTP check on the configured URL after publishing.

## Cache headers

`hosting/dreamhost.htaccess` installs MIME types for `.webmanifest`, `.js` and
`.svg`, sets revalidation headers for runtime files, and disables caching for
`sw.js`. The service worker uses a versioned app-shell cache; keep `VERSION` in `sw.js`,
`APP_CONFIG.version` in `src/config.js` and `data-version` in `index.html`
synchronized when shell assets change. Confirm deployed headers
and the update flow on the host; a local service-worker test is not proof of
host caching.

## External requests

The app loads Leaflet from `unpkg.com`, map tiles from OpenStreetMap, and
optional satellite tiles from Esri. The service worker precaches the pinned
Leaflet assets and runtime-caches recently viewed tiles, but a first offline
visit still requires the app shell to have been cached before. The hosting
directory has no server runtime, accounts, analytics or uploads.

## Safety

- Preserve unrelated host files, including an existing `.htaccess`.
- Do not publish documentation, tests, private data or credentials.
- Do not configure credentials, DNS or hosting settings from this repository.
- Treat deployment as a separate action authorized by the user.

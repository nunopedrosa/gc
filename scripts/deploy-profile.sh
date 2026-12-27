# Reverse Geocache Helper public allowlist; shared deployment engine 1.0.0.
APP_ID=gc
SOURCE_SUBDIR=.
DEFAULT_DESTINATION="${DEPLOY_SITE:-$HOME/gc.basecentral.link}"
DEPLOY_URL=https://gc.basecentral.link
PRESERVE_HTACCESS=1
HEADER_TEMPLATE=hosting/dreamhost.htaccess
PUBLIC_FILES='index.html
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
icons/apple-touch-icon.png'

deploy_validate(){
  cmp -s <(printf '%s\n' "$PUBLIC_FILES" | sort) <(sort "$DEPLOY_CHECKOUT/deploy-files.txt") || deploy_fail 'Public inventory differs from reviewed profile.'
}

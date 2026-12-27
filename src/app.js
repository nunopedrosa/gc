import { APP_CONFIG, PALETTE } from './config.js';
import {
  formatDecimal,
  formatDMM,
  formatDMS,
  isValidLatLng,
  parseCirclesText,
  parseCoordinate,
  serializeCircles,
  solveCircles,
  trimFixed,
} from './geo.js';
import {
  detectLanguage,
  isSupportedLanguage,
  languageName,
  localizeError,
  setLanguage,
  t,
  translateDocument,
} from './i18n.js';
import {
  backupFilename,
  backupFingerprint,
  createBackup,
  mergeCircleLists,
  validateBackup,
} from './backup.js';
import * as pwa from './pwa.js';

const STORAGE_KEY = 'reverse-geocache-helper-v1';
const PREFS_KEY = 'reverse-geocache-helper-prefs-v1';
const EXPORT_KEY = 'reverse-geocache-helper-export-v1';
const DEFAULT_VIEW = { lat: 43.397, lng: -3.96685, zoom: 13 };
const MAX_SHOWN_BACKUP_ERRORS = 6;

const $ = (id) => document.getElementById(id);

const els = {
  map: $('map'),
  locateBtn: $('locate-btn'),
  fitBtn: $('fit-btn'),
  settingsBtn: $('settings-btn'),
  languageSelect: $('language-select'),
  coordInput: $('coord-input'),
  navBtn: $('nav-btn'),
  coordError: $('coord-error'),
  latInput: $('lat-input'),
  lngInput: $('lng-input'),
  pointDmm: $('point-dmm'),
  pointDms: $('point-dms'),
  radiusInput: $('radius-input'),
  addBtn: $('add-btn'),
  cancelEditBtn: $('cancel-edit-btn'),
  pointHint: $('point-hint'),
  circleCount: $('circle-count'),
  clearAllBtn: $('clear-all-btn'),
  circleList: $('circle-list'),
  circleEmpty: $('circle-empty'),
  dataDetails: $('data-details'),
  dataTextarea: $('data-textarea'),
  dataError: $('data-error'),
  applyDataBtn: $('apply-data-btn'),
  copyDataBtn: $('copy-data-btn'),
  shareBtn: $('share-btn'),
  solutionCard: $('solution-card'),
  solutionStatus: $('solution-status'),
  solutionEmpty: $('solution-empty'),
  solutionBody: $('solution-body'),
  solBadge: $('sol-badge'),
  solDetail: $('sol-detail'),
  solDmm: $('sol-dmm'),
  solDms: $('sol-dms'),
  solDd: $('sol-dd'),
  centerSolutionBtn: $('center-solution-btn'),
  altNote: $('alt-note'),
  residualsDetails: $('residuals-details'),
  residualList: $('residual-list'),
  toast: $('toast'),
  settingsOverlay: $('settings-overlay'),
  settingsPanel: $('settings-panel'),
  settingsClose: $('settings-close'),
  settingsLanguage: $('settings-language'),
  settingsLanguageError: $('settings-language-error'),
  exportBackupBtn: $('export-backup-btn'),
  importBackupBtn: $('import-backup-btn'),
  backupFileInput: $('backup-file-input'),
  lastExportStatus: $('last-export-status'),
  backupError: $('backup-error'),
  backupPreview: $('backup-preview'),
  installStatus: $('install-status'),
  installBtn: $('install-btn'),
  offlineStatus: $('offline-status'),
  connectionStatus: $('connection-status'),
  updateStatus: $('update-status'),
  checkUpdateBtn: $('check-update-btn'),
  updateAppBtn: $('update-app-btn'),
  diagnosticsBtn: $('diagnostics-btn'),
  diagnosticsStatus: $('diagnostics-status'),
  diagnosticsText: $('diagnostics-text'),
  settingsVersion: $('settings-version'),
};

let circles = [];
let picked = null;
let editingId = null;
let solution = null;
let coordDirty = false;

let currentLanguage = 'en';
let prefsSaveFailed = false;
let lastCoordError = null;
let lastDataError = null;
let backupErrors = null;
let backupPreviewState = null;
let exportMetadata = null;
let installMessageKey = '';
let diagnosticsStatusKey = '';
let settingsOpen = false;
let lastFocusedBeforeSettings = null;
let pwaStatus = pwa.status();

let map = null;
let mapReady = false;
let circlesLayer = null;
let solutionLayer = null;
let pickMarker = null;
let solutionIcon = null;
let altIcon = null;
let osmLayer = null;
let satelliteLayer = null;
let layersControl = null;

let toastTimer = null;

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

function newId() {
  if (
    window.crypto &&
    typeof window.crypto.randomUUID === 'function'
  ) {
    return window.crypto.randomUUID();
  }
  return `c-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

function roundTo(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function trimNum(value, digits = 6) {
  return trimFixed(value, digits);
}

function localeCode() {
  return currentLanguage === 'pt-PT' ? 'pt-PT' : 'en-GB';
}

function formatMeters(m) {
  try {
    if (m < 10) {
      return (
        Number(m).toLocaleString(localeCode(), {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }) +
        ' m'
      );
    }
    return Math.round(m).toLocaleString(localeCode()) + ' m';
  } catch {
    return m < 10 ? `${m.toFixed(1)} m` : `${Math.round(m)} m`;
  }
}

function formatDateTime(iso) {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleString(localeCode(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function nextColor() {
  const used = new Set(
    circles.map(function (circle) {
      return circle.color;
    })
  );
  return (
    PALETTE.find(function (color) {
      return !used.has(color);
    }) || PALETTE[circles.length % PALETTE.length]
  );
}

const ICON_PATHS = {
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18.6 18.6 0 0 1-3.2 4.2M6.2 6.2A18.8 18.8 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.1-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  edit: '<path d="m15 4 5 5M4 20l4-1L20 7l-4-4L4 15Z"/>',
  trash:
    '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

function createEl(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    els.toast.classList.remove('show');
  }, 2200);
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  if (!ok) throw new Error('Copy command failed');
}

async function copyText(text, successMessage) {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    if (successMessage) toast(successMessage);
    return true;
  } catch {
    try {
      fallbackCopy(text);
      if (successMessage) toast(successMessage);
      return true;
    } catch {
      toast(t('toast.clipboardFailed'));
      return false;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Preferences and persistence                                         */
/* ------------------------------------------------------------------ */

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    // Ignore unreadable preferences and fall back to browser language.
  }
  return {};
}

function persistPrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

function loadExportMeta() {
  try {
    const raw = localStorage.getItem(EXPORT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (
      data &&
      typeof data.exportedAt === 'string' &&
      typeof data.fingerprint === 'string'
    ) {
      return data;
    }
  } catch {
    // Missing or invalid export metadata is treated as never exported.
  }
  return null;
}

function persistExportMeta(meta) {
  try {
    localStorage.setItem(EXPORT_KEY, JSON.stringify(meta));
  } catch {
    // Export status is advisory metadata; failure does not affect the backup.
  }
}

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, function (ch) {
    return ch.charCodeAt(0);
  });
  return new TextDecoder().decode(bytes);
}

function normalizeCircle(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const lat = raw.lat;
  const lng = raw.lng;
  const radius = raw.radius;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    typeof radius !== 'number' ||
    !isValidLatLng(lat, lng) ||
    !Number.isFinite(radius) ||
    radius <= 0
  ) {
    return null;
  }
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    lat: lat,
    lng: lng,
    radius: radius,
    color: PALETTE.includes(raw.color)
      ? raw.color
      : PALETTE[index % PALETTE.length],
    enabled: raw.enabled !== false,
  };
}

function encodeCircles(list) {
  const payload = list.map(function (circle) {
    return [
      Number(circle.lat.toFixed(6)),
      Number(circle.lng.toFixed(6)),
      Number(circle.radius.toFixed(3)),
      circle.enabled === false ? 0 : 1,
      Math.max(0, PALETTE.indexOf(circle.color)),
    ];
  });
  return toBase64Url(JSON.stringify(payload));
}

function decodeCircles(encoded) {
  const data = JSON.parse(fromBase64Url(encoded));
  if (!Array.isArray(data)) throw new Error('Invalid shared state');
  const out = [];
  data.forEach(function (item, index) {
    if (!Array.isArray(item)) return;
    const lat = item[0];
    const lng = item[1];
    const radius = item[2];
    const enabled = item[3];
    const colorIndex = item[4];
    const normalized = normalizeCircle(
      {
        lat: lat,
        lng: lng,
        radius: radius,
        enabled: enabled !== 0,
        color: PALETTE[Math.trunc(Number(colorIndex))],
      },
      index
    );
    if (normalized) out.push(normalized);
  });
  return out;
}

function loadState() {
  const match = location.hash.match(/^#c=(.+)$/);
  if (match) {
    try {
      return decodeCircles(match[1]);
    } catch (err) {
      console.warn('Could not read shared link state:', err);
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .map(function (item, index) {
        return normalizeCircle(item, index);
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function updateUrlHash() {
  try {
    const url = new URL(location.href);
    url.hash = circles.length ? `c=${encodeCircles(circles)}` : '';
    history.replaceState(null, '', url);
  } catch {
    // history.replaceState can fail on some file:// setups; ignore.
  }
}

function persist(options) {
  const notify = !options || options.notifyFailure !== false;
  let saved = true;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(circles));
  } catch {
    saved = false;
  }
  updateUrlHash();
  updateExportStatus();
  if (!saved && notify) toast(t('toast.circlesSaveFailed'));
  return saved;
}

/* ------------------------------------------------------------------ */
/* Localized errors                                                    */
/* ------------------------------------------------------------------ */

function renderCoordError() {
  if (!lastCoordError) {
    els.coordError.hidden = true;
    els.coordError.textContent = '';
    els.coordInput.removeAttribute('aria-invalid');
    return;
  }
  els.coordError.textContent = localizeError(
    lastCoordError,
    'errors.invalidCoordinate'
  );
  els.coordError.hidden = false;
  els.coordInput.setAttribute('aria-invalid', 'true');
}

function hideCoordError() {
  lastCoordError = null;
  renderCoordError();
}

function showCoordError(error) {
  lastCoordError = error;
  renderCoordError();
}

function renderDataError() {
  if (!lastDataError) {
    els.dataError.hidden = true;
    els.dataError.textContent = '';
    return;
  }
  els.dataError.textContent = localizeError(lastDataError, 'errors.invalidCoordinate');
  els.dataError.hidden = false;
}

function clearDataError() {
  lastDataError = null;
  renderDataError();
}

function showDataError(error) {
  lastDataError = error;
  renderDataError();
}

/* ------------------------------------------------------------------ */
/* Language                                                            */
/* ------------------------------------------------------------------ */

function changeLanguage(code) {
  if (!isSupportedLanguage(code) || code === currentLanguage) {
    els.languageSelect.value = currentLanguage;
    els.settingsLanguage.value = currentLanguage;
    return;
  }
  currentLanguage = code;
  const saved = persistPrefs({ language: code });
  prefsSaveFailed = !saved;
  applyLanguageDom();
  if (!saved) toast(t('toast.languageSaveFailed'));
}

function applyLanguageDom() {
  setLanguage(currentLanguage);
  document.documentElement.lang = currentLanguage;
  document.title = t('app.title');
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute('content', t('meta.description'));
  translateDocument(document);

  const languageLabel = t('language.label', {
    language: languageName(currentLanguage),
  });
  els.languageSelect.setAttribute('aria-label', languageLabel);
  els.settingsLanguage.setAttribute('aria-label', languageLabel);
  els.languageSelect.value = currentLanguage;
  els.settingsLanguage.value = currentLanguage;

  if (!mapReady) renderMapFallback();
  updateMapLayerLabels();
  updateEditUI();
  updateNavButton();
  renderCoordError();
  renderDataError();
  renderAll();
  renderSettings();
}

/* ------------------------------------------------------------------ */
/* Map                                                                 */
/* ------------------------------------------------------------------ */

function renderMapFallback() {
  els.map.innerHTML = '';
  const message = createEl('div', 'map-fallback', t('map.unavailable'));
  els.map.appendChild(message);
}

function updateMapLayerLabels() {
  if (!mapReady || !window.L || !osmLayer || !satelliteLayer) return;
  if (layersControl) {
    map.removeControl(layersControl);
    layersControl = null;
  }
  const baseLayers = {};
  baseLayers[t('map.street')] = osmLayer;
  baseLayers[t('map.satellite')] = satelliteLayer;
  layersControl = L.control
    .layers(baseLayers, null, { position: 'topright', collapsed: true })
    .addTo(map);
}

function initMap() {
  if (!window.L) {
    mapReady = false;
    renderMapFallback();
    return;
  }

  map = L.map('map', {
    zoomControl: true,
    worldCopyJump: true,
  }).setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom);

  osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  });
  satelliteLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution:
        'Imagery &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>',
    }
  );
  osmLayer.addTo(map);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
  updateMapLayerLabels();

  circlesLayer = L.layerGroup().addTo(map);
  solutionLayer = L.layerGroup().addTo(map);

  pickMarker = L.marker([0, 0], {
    icon: L.divIcon({
      className: '',
      html: '<div class="pick-marker"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    }),
    interactive: false,
    keyboard: false,
    zIndexOffset: 800,
  });
  solutionIcon = L.divIcon({
    className: '',
    html: '<div class="solution-marker"></div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
  altIcon = L.divIcon({
    className: '',
    html: '<div class="alt-marker">?</div>',
    iconSize: [25, 25],
    iconAnchor: [12.5, 12.5],
  });

  map.on('click', function (event) {
    setPicked(roundTo(event.latlng.lat, 6), roundTo(event.latlng.lng, 6), {
      source: 'map',
    });
  });

  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      if (map) map.invalidateSize();
    }).observe(els.map);
  }

  mapReady = true;
}

function updatePickMarker() {
  if (!mapReady) return;
  if (!picked) {
    if (map.hasLayer(pickMarker)) map.removeLayer(pickMarker);
    return;
  }
  pickMarker.setLatLng([picked.lat, picked.lng]);
  if (!map.hasLayer(pickMarker)) pickMarker.addTo(map);
}

function renderMapCircles() {
  if (!mapReady) return;
  circlesLayer.clearLayers();
  circles.forEach(function (circle, index) {
    if (!circle.enabled) return;
    const editing = circle.id === editingId;
    const layer = L.circle([circle.lat, circle.lng], {
      radius: circle.radius,
      color: circle.color,
      weight: editing ? 3 : 2,
      opacity: 0.95,
      fillColor: circle.color,
      fillOpacity: editing ? 0.18 : 0.11,
      dashArray: editing ? '7 5' : null,
    });
    layer.bindTooltip(
      t('circles.tooltip', {
        number: index + 1,
        radius: trimFixed(circle.radius, 3),
      }),
      { sticky: true, direction: 'top', opacity: 0.9 }
    );
    circlesLayer.addLayer(layer);
  });
}

function circleBounds(circle) {
  const mPerDegLat = 111320;
  const latDelta = (circle.radius / mPerDegLat) * 1.08;
  const cos = Math.max(Math.cos((circle.lat * Math.PI) / 180), 0.02);
  const lngDelta = (circle.radius / (mPerDegLat * cos)) * 1.08;
  const south = Math.max(-90, circle.lat - latDelta);
  const north = Math.min(90, circle.lat + latDelta);
  return L.latLngBounds(
    [south, circle.lng - lngDelta],
    [north, circle.lng + lngDelta]
  );
}

function fitCircle(circle) {
  if (!mapReady) return;
  map.fitBounds(circleBounds(circle), { padding: [30, 30], maxZoom: 18 });
}

function fitMap(animate = true, silent = false) {
  if (!mapReady) return;
  const bounds = L.latLngBounds([]);
  let hasContent = false;

  circles.forEach(function (circle) {
    if (!circle.enabled) return;
    const cb = circleBounds(circle);
    bounds.extend(cb.getSouthWest());
    bounds.extend(cb.getNorthEast());
    hasContent = true;
  });
  if (picked) {
    bounds.extend([picked.lat, picked.lng]);
    hasContent = true;
  }
  if (solution) {
    bounds.extend([solution.lat, solution.lng]);
    (solution.alternatives || []).forEach(function (alt) {
      bounds.extend([alt.lat, alt.lng]);
    });
    hasContent = true;
  }

  if (!hasContent) {
    if (!silent) toast(t('toast.fitNothing'));
    return;
  }
  map.fitBounds(bounds, { padding: [28, 28], maxZoom: 18, animate: animate });
}

/* ------------------------------------------------------------------ */
/* Point selection UI                                                  */
/* ------------------------------------------------------------------ */

function appleMapsUrl(lat, lng) {
  const latText = trimFixed(lat, 6);
  const lngText = trimFixed(lng, 6);
  return `https://maps.apple.com/?ll=${latText},${lngText}&q=${latText},${lngText}`;
}

function updateNavButton() {
  const active = Boolean(picked);
  els.navBtn.classList.toggle('is-inactive', !active);
  if (active) {
    els.navBtn.setAttribute('href', appleMapsUrl(picked.lat, picked.lng));
    els.navBtn.removeAttribute('aria-disabled');
  } else {
    els.navBtn.removeAttribute('href');
    els.navBtn.setAttribute('aria-disabled', 'true');
  }
}

function updateFormatOutputs() {
  const hasPoint = Boolean(picked);
  els.pointDmm.textContent = hasPoint
    ? formatDMM(picked.lat, picked.lng)
    : '—';
  els.pointDms.textContent = hasPoint
    ? formatDMS(picked.lat, picked.lng)
    : '—';
  document.querySelectorAll('[data-copy-point]').forEach(function (btn) {
    btn.disabled = !hasPoint;
  });
  updateNavButton();
}

function updateAddButton() {
  els.addBtn.disabled = !picked;
}

function clearPicked(options) {
  const opts = options || {};
  const clearLatLngInputs = opts.clearLatLngInputs !== false;
  const clearCoordInput = opts.clearCoordInput !== false;
  picked = null;
  if (clearLatLngInputs) {
    els.latInput.value = '';
    els.lngInput.value = '';
  }
  if (clearCoordInput) els.coordInput.value = '';
  updateFormatOutputs();
  updateAddButton();
  updatePickMarker();
}

function setPicked(lat, lng, options) {
  const opts = options || {};
  const source = opts.source || 'api';
  if (!isValidLatLng(lat, lng)) return false;
  picked = { lat: lat, lng: lng };
  coordDirty = false;
  hideCoordError();
  els.latInput.removeAttribute('aria-invalid');
  els.lngInput.removeAttribute('aria-invalid');

  if (source !== 'coord') {
    els.coordInput.value = formatDMM(lat, lng);
  }
  if (source !== 'lat') {
    els.latInput.value = trimNum(lat, 6);
  }
  if (source !== 'lng') {
    els.lngInput.value = trimNum(lng, 6);
  }

  updateFormatOutputs();
  updateAddButton();
  updatePickMarker();
  return true;
}

function applyCoordInput(options) {
  const opts = options || {};
  const normalize = opts.normalize !== false;
  const text = els.coordInput.value.trim();
  if (!text) {
    coordDirty = false;
    hideCoordError();
    clearPicked({ clearLatLngInputs: true, clearCoordInput: false });
    return true;
  }
  try {
    const parsed = parseCoordinate(text);
    setPicked(parsed.lat, parsed.lng, { source: 'coord' });
    coordDirty = false;
    hideCoordError();
    if (normalize) {
      els.coordInput.value = formatDMM(parsed.lat, parsed.lng);
    }
    return true;
  } catch (err) {
    coordDirty = false;
    showCoordError(err);
    clearPicked({ clearLatLngInputs: true, clearCoordInput: false });
    return false;
  }
}

function handleLatLngInput() {
  const latText = els.latInput.value.trim();
  const lngText = els.lngInput.value.trim();
  const lat = Number(latText);
  const lng = Number(lngText);

  const latInvalid =
    latText !== '' && (!Number.isFinite(lat) || lat < -90 || lat > 90);
  const lngInvalid =
    lngText !== '' && (!Number.isFinite(lng) || lng < -180 || lng > 180);
  if (latInvalid) els.latInput.setAttribute('aria-invalid', 'true');
  else els.latInput.removeAttribute('aria-invalid');
  if (lngInvalid) els.lngInput.setAttribute('aria-invalid', 'true');
  else els.lngInput.removeAttribute('aria-invalid');

  if (
    latText === '' ||
    lngText === '' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !isValidLatLng(lat, lng)
  ) {
    hideCoordError();
    clearPicked({ clearLatLngInputs: false, clearCoordInput: true });
    coordDirty = false;
    return;
  }

  const source =
    document.activeElement === els.latInput
      ? 'lat'
      : document.activeElement === els.lngInput
        ? 'lng'
        : 'api';
  setPicked(lat, lng, { source: source });
}

/* ------------------------------------------------------------------ */
/* Circle list and editing                                             */
/* ------------------------------------------------------------------ */

function updateEditUI() {
  const isEditing = Boolean(editingId);
  els.addBtn.textContent = isEditing ? t('point.update') : t('point.add');
  els.addBtn.setAttribute(
    'aria-label',
    isEditing ? t('point.updateAria') : t('point.add')
  );
  els.cancelEditBtn.hidden = !isEditing;
  els.pointHint.textContent = isEditing
    ? t('point.hintEditing')
    : t('point.hint');
}

function cancelEdit() {
  editingId = null;
  updateEditUI();
  renderCircleList();
  renderMapCircles();
}

function startEdit(circle) {
  editingId = circle.id;
  els.radiusInput.value = trimFixed(circle.radius, 3);
  els.radiusInput.removeAttribute('aria-invalid');
  setPicked(circle.lat, circle.lng, { source: 'edit' });
  updateEditUI();
  renderCircleList();
  renderMapCircles();
  if (window.matchMedia && window.matchMedia('(max-width: 880px)').matches) {
    $('point-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function deleteCircle(circle) {
  circles = circles.filter(function (item) {
    return item.id !== circle.id;
  });
  if (editingId === circle.id) {
    editingId = null;
    updateEditUI();
  }
  persist();
  renderAll();
  toast(t('toast.circleRemoved'));
}

function renderCircleList() {
  els.circleCount.textContent = String(circles.length);
  els.clearAllBtn.disabled = circles.length === 0;
  els.circleEmpty.hidden = circles.length > 0;
  els.circleList.innerHTML = '';

  circles.forEach(function (circle, index) {
    const li = document.createElement('li');
    li.className =
      'circle-row' +
      (circle.enabled ? '' : ' is-disabled') +
      (circle.id === editingId ? ' is-editing' : '');
    li.dataset.id = circle.id;
    const number = index + 1;
    const dmm = formatDMM(circle.lat, circle.lng);
    const radius = trimFixed(circle.radius, 3);
    const meta = circle.enabled
      ? t('circles.metaEnabled', { radius: radius })
      : t('circles.metaExcluded', { radius: radius });
    const toggleLabel = circle.enabled
      ? t('circles.excludeAria', { number: number })
      : t('circles.includeAria', { number: number });
    const toggleTitle = circle.enabled
      ? t('circles.excludeTitle')
      : t('circles.includeTitle');
    li.innerHTML = `
      <span class="circle-dot" style="background:${circle.color}" aria-hidden="true"></span>
      <div class="circle-info">
        <div class="circle-title">${t('circles.circle', { number: number })}</div>
        <div class="circle-coords" title="${dmm}">${dmm}</div>
        <div class="circle-meta">${meta}</div>
      </div>
      <div class="row-actions">
        <button class="icon-btn" type="button" data-action="focus" title="${t('circles.zoomTitle')}" aria-label="${t('circles.zoomAria', { number: number })}">${icon('target')}</button>
        <button class="icon-btn" type="button" data-action="toggle" title="${toggleTitle}" aria-label="${toggleLabel}" aria-pressed="${circle.enabled}">${icon(circle.enabled ? 'eye' : 'eyeOff')}</button>
        <button class="icon-btn" type="button" data-action="edit" title="${t('circles.editTitle')}" aria-label="${t('circles.editAria', { number: number })}">${icon('edit')}</button>
        <button class="icon-btn" type="button" data-action="delete" title="${t('circles.deleteTitle')}" aria-label="${t('circles.deleteAria', { number: number })}">${icon('trash')}</button>
      </div>`;
    els.circleList.appendChild(li);
  });
}

function readRadius() {
  const value = Number(els.radiusInput.value);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value;
}

function addOrUpdateCircle() {
  if (coordDirty) {
    if (!applyCoordInput({ normalize: true })) {
      els.coordInput.focus();
      return;
    }
  }
  if (!picked) {
    toast(t('toast.pickPointFirst'));
    els.coordInput.focus();
    return;
  }
  const radius = readRadius();
  if (radius === null) {
    els.radiusInput.setAttribute('aria-invalid', 'true');
    els.radiusInput.focus();
    toast(t('toast.radiusInvalid'));
    return;
  }
  els.radiusInput.removeAttribute('aria-invalid');

  if (editingId) {
    const circle = circles.find(function (item) {
      return item.id === editingId;
    });
    if (!circle) {
      cancelEdit();
      return;
    }
    circle.lat = roundTo(picked.lat, 6);
    circle.lng = roundTo(picked.lng, 6);
    circle.radius = radius;
    editingId = null;
    updateEditUI();
    persist();
    renderAll();
    toast(t('toast.circleUpdated'));
    return;
  }

  circles.push({
    id: newId(),
    lat: roundTo(picked.lat, 6),
    lng: roundTo(picked.lng, 6),
    radius: radius,
    color: nextColor(),
    enabled: true,
  });
  persist();
  renderAll();
  toast(t('toast.circleAdded'));
}

/* ------------------------------------------------------------------ */
/* Solution panel                                                      */
/* ------------------------------------------------------------------ */

function renderSolution() {
  if (mapReady) solutionLayer.clearLayers();

  const active = circles
    .map(function (circle, index) {
      return { ...circle, number: index + 1 };
    })
    .filter(function (circle) {
      return circle.enabled;
    });

  if (active.length < 2) {
    solution = null;
    els.solutionCard.classList.remove('has-solution');
    els.solutionEmpty.hidden = false;
    els.solutionBody.hidden = true;
    if (active.length === 0) {
      els.solutionEmpty.textContent = t('solution.empty');
      els.solutionStatus.textContent = '';
    } else {
      els.solutionEmpty.textContent = t('solution.needOneMore');
      els.solutionStatus.textContent = t('solution.oneCircle');
    }
    return;
  }

  solution = solveCircles(active);
  if (!solution) {
    els.solutionCard.classList.remove('has-solution');
    els.solutionEmpty.hidden = false;
    els.solutionBody.hidden = true;
    els.solutionEmpty.textContent = t('solution.failed');
    els.solutionStatus.textContent = '';
    return;
  }

  els.solutionCard.classList.add('has-solution');
  els.solutionEmpty.hidden = true;
  els.solutionBody.hidden = false;
  els.solutionStatus.textContent = t('solution.nCircles', {
    count: active.length,
  });

  els.solDmm.textContent = formatDMM(solution.lat, solution.lng);
  els.solDms.textContent = formatDMS(solution.lat, solution.lng);
  els.solDd.textContent = formatDecimal(solution.lat, solution.lng);

  const rms = solution.rms;
  let tone = '';
  if (rms > 100) tone = 'bad';
  else if (rms > 15) tone = 'warn';
  els.solBadge.className = `accuracy-badge${tone ? ` ${tone}` : ''}`;
  els.solBadge.textContent = t('solution.rms', {
    value: formatMeters(rms),
  });
  els.solDetail.textContent = t('solution.detail', {
    max: formatMeters(solution.maxError),
    count: active.length,
  });

  els.residualList.innerHTML = active
    .map(function (circle, index) {
      const residual = solution.residuals[index];
      const abs = Math.abs(residual.error);
      const cls = abs < 1 ? 'res-ok' : abs <= 25 ? 'res-warn' : 'res-bad';
      let text;
      if (abs < 0.05) text = t('solution.residualOn');
      else if (residual.error > 0) {
        text = t('solution.residualOutside', {
          distance: formatMeters(abs),
        });
      } else {
        text = t('solution.residualInside', {
          distance: formatMeters(abs),
        });
      }
      return `<li><span class="res-name">${t('circles.circle', { number: circle.number })}</span><span class="res-value ${cls}">${text}</span></li>`;
    })
    .join('');

  const alternatives = solution.alternatives || [];
  if (alternatives.length) {
    els.altNote.hidden = false;
    els.altNote.textContent =
      alternatives.length === 1
        ? t('solution.altOne')
        : t('solution.altMany', { count: alternatives.length });
  } else {
    els.altNote.hidden = true;
    els.altNote.textContent = '';
  }

  if (mapReady) {
    solutionLayer.addLayer(
      L.marker([solution.lat, solution.lng], {
        icon: solutionIcon,
        interactive: false,
        keyboard: false,
        zIndexOffset: 1000,
      })
    );
    alternatives.forEach(function (alt) {
      solutionLayer.addLayer(
        L.marker([alt.lat, alt.lng], {
          icon: altIcon,
          interactive: false,
          keyboard: false,
          zIndexOffset: 900,
        })
      );
    });
  }
}

/* ------------------------------------------------------------------ */
/* Import / export circle text                                         */
/* ------------------------------------------------------------------ */

function renderDataText() {
  if (document.activeElement !== els.dataTextarea) {
    els.dataTextarea.value = serializeCircles(circles);
  }
}

function translateBackupError(error) {
  if (!error) return '';
  switch (error.code) {
    case 'invalidApp':
      return t('settings.backupInvalidApp');
    case 'unsupportedSchema':
      return t('settings.backupUnsupportedSchema', error.params || {});
    case 'invalidCircles':
      return t('settings.backupInvalidCircles');
    case 'tooManyCircles':
      return t('settings.backupTooManyCircles', error.params || {});
    case 'invalidPrefs':
      return t('settings.backupInvalidPrefs');
    case 'invalidLanguage':
      return t('settings.backupInvalidLanguage', error.params || {});
    case 'tooLarge':
      return t('settings.backupTooLarge', error.params || {});
    case 'readFailed':
      return t('settings.backupReadFailed');
    case 'invalidJson':
      return t('settings.backupInvalidJson');
    case 'saveFailed':
      return t('settings.importFailedSave');
    case 'circleError':
      return t('settings.backupCircleError', {
        index: error.index,
        message: translateBackupError(error.inner),
      });
    case 'invalidId':
      return t('settings.backupInvalidId');
    case 'duplicateId':
      return t('settings.backupDuplicateId');
    case 'invalidLatLng':
      return t('settings.backupInvalidLatLng');
    case 'invalidRadius':
      return t('settings.backupInvalidRadius');
    case 'invalidColor':
      return t('settings.backupInvalidColor');
    case 'invalidEnabled':
      return t('settings.backupInvalidEnabled');
    case 'invalidCircle':
      return t('settings.backupInvalidCircle');
    default:
      return t('settings.backupInvalidCircles');
  }
}

function renderBackupErrors() {
  if (!backupErrors || !backupErrors.length) {
    els.backupError.hidden = true;
    els.backupError.textContent = '';
    return;
  }
  const shown = backupErrors.slice(0, MAX_SHOWN_BACKUP_ERRORS);
  const lines = shown.map(translateBackupError);
  if (backupErrors.length > shown.length) {
    lines.push(
      t('settings.moreErrors', {
        count: backupErrors.length - shown.length,
      })
    );
  }
  els.backupError.textContent = lines.join('\n');
  els.backupError.hidden = false;
}

function setBackupErrors(errors) {
  backupErrors = errors;
  renderBackupErrors();
}

function renderBackupPreview() {
  const container = els.backupPreview;
  container.innerHTML = '';
  if (!backupPreviewState) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  const preview = backupPreviewState;
  const backup = preview.backup;

  container.appendChild(
    createEl('h4', 'backup-preview-title', t('settings.previewTitle'))
  );
  container.appendChild(
    createEl('p', 'hint', t('settings.previewFile', { name: preview.fileName }))
  );
  const enabledCount = backup.circles.filter(function (circle) {
    return circle.enabled;
  }).length;
  container.appendChild(
    createEl(
      'p',
      'hint',
      backup.circles.length === 1
        ? t('settings.previewSummaryOne', { enabled: enabledCount })
        : t('settings.previewSummary', {
            count: backup.circles.length,
            enabled: enabledCount,
          })
    )
  );

  const fieldset = document.createElement('fieldset');
  fieldset.className = 'backup-modes';
  fieldset.appendChild(
    createEl('legend', '', t('settings.previewMode'))
  );
  const modeNote = createEl('p', 'hint');

  function updateModeNote() {
    if (preview.mode === 'merge') {
      const stats = mergeCircleLists(circles, backup.circles, newId);
      if (stats.added === 0) {
        modeNote.textContent = t('settings.previewMergeNoteNone', {
          duplicates: stats.duplicates,
        });
      } else if (stats.added === 1) {
        modeNote.textContent = t('settings.previewMergeNoteOne', {
          duplicates: stats.duplicates,
        });
      } else {
        modeNote.textContent = t('settings.previewMergeNote', {
          fresh: stats.added,
          duplicates: stats.duplicates,
        });
      }
    } else {
      modeNote.textContent = t('settings.previewReplaceNote', {
        count: circles.length,
      });
    }
  }

  function addMode(value, labelKey) {
    const label = document.createElement('label');
    label.className = 'backup-radio';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'backup-mode';
    input.value = value;
    input.checked = preview.mode === value;
    input.addEventListener('change', function () {
      if (input.checked) {
        preview.mode = value;
        updateModeNote();
      }
    });
    label.appendChild(input);
    label.appendChild(document.createTextNode(' ' + t(labelKey)));
    fieldset.appendChild(label);
  }
  addMode('replace', 'settings.modeReplace');
  addMode('merge', 'settings.modeMerge');
  container.appendChild(fieldset);
  updateModeNote();
  container.appendChild(modeNote);

  const backupLanguage =
    backup.preferences && backup.preferences.language
      ? backup.preferences.language
      : null;
  if (backupLanguage) {
    const prefLabel = document.createElement('label');
    prefLabel.className = 'backup-check';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = preview.restorePrefs;
    const prefNote = createEl('p', 'hint');
    function updatePrefNote() {
      if (!checkbox.checked) {
        prefNote.textContent = t('settings.prefsKept');
      } else if (backupLanguage === currentLanguage) {
        prefNote.textContent = t('settings.prefsSame', {
          language: languageName(currentLanguage),
        });
      } else {
        prefNote.textContent = t('settings.prefsChange', {
          from: languageName(currentLanguage),
          to: languageName(backupLanguage),
        });
      }
    }
    checkbox.addEventListener('change', function () {
      preview.restorePrefs = checkbox.checked;
      updatePrefNote();
    });
    prefLabel.appendChild(checkbox);
    prefLabel.appendChild(
      document.createTextNode(' ' + t('settings.restorePrefs'))
    );
    container.appendChild(prefLabel);
    updatePrefNote();
    container.appendChild(prefNote);
  } else {
    preview.restorePrefs = false;
    container.appendChild(createEl('p', 'hint', t('settings.prefsNone')));
  }

  const actions = createEl('div', 'settings-actions');
  const confirmBtn = createEl(
    'button',
    'btn primary small',
    t('settings.confirmImport')
  );
  confirmBtn.type = 'button';
  confirmBtn.addEventListener('click', commitBackupImport);
  const cancelBtn = createEl(
    'button',
    'btn ghost small',
    t('settings.cancel')
  );
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', function () {
    cancelBackupPreview();
    els.importBackupBtn.focus();
  });
  actions.appendChild(confirmBtn);
  actions.appendChild(cancelBtn);
  container.appendChild(actions);
}

function cancelBackupPreview() {
  backupPreviewState = null;
  backupErrors = null;
  renderBackupErrors();
  renderBackupPreview();
  if (els.backupFileInput) els.backupFileInput.value = '';
}

function readFileText(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () {
      resolve(String(reader.result));
    };
    reader.onerror = function () {
      reject(reader.error || new Error('read failed'));
    };
    reader.readAsText(file);
  });
}

async function handleBackupFile(event) {
  const input = event.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  backupErrors = null;
  renderBackupErrors();
  backupPreviewState = null;
  renderBackupPreview();

  if (file.size > APP_CONFIG.backupMaxBytes) {
    setBackupErrors([
      {
        code: 'tooLarge',
        params: { size: formatBytes(APP_CONFIG.backupMaxBytes) },
      },
    ]);
    return;
  }
  let text;
  try {
    text = await readFileText(file);
  } catch {
    setBackupErrors([{ code: 'readFailed' }]);
    return;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    setBackupErrors([{ code: 'invalidJson' }]);
    return;
  }
  const validation = validateBackup(data);
  if (!validation.ok) {
    setBackupErrors(validation.errors);
    return;
  }
  backupPreviewState = {
    fileName: file.name,
    backup: validation.backup,
    mode: 'replace',
    restorePrefs: Boolean(
      validation.backup.preferences &&
        validation.backup.preferences.language
    ),
  };
  renderBackupPreview();
}

function commitBackupImport() {
  if (!backupPreviewState) return;
  const preview = backupPreviewState;
  const backup = preview.backup;
  const imported = backup.circles.map(function (circle) {
    return {
      id: circle.id || newId(),
      lat: circle.lat,
      lng: circle.lng,
      radius: circle.radius,
      color: circle.color,
      enabled: circle.enabled !== false,
    };
  });
  const nextCircles =
    preview.mode === 'merge'
      ? mergeCircleLists(circles, imported, newId).circles
      : imported;
  const backupLanguage =
    backup.preferences && backup.preferences.language
      ? backup.preferences.language
      : null;
  const nextLanguage =
    preview.restorePrefs && backupLanguage
      ? backupLanguage
      : currentLanguage;
  const languageChanges = nextLanguage !== currentLanguage;

  let oldCirclesRaw = null;
  let oldPrefsRaw = null;
  try {
    oldCirclesRaw = localStorage.getItem(STORAGE_KEY);
    oldPrefsRaw = localStorage.getItem(PREFS_KEY);
  } catch {
    // Rollback snapshot is best-effort; storage errors are caught below.
  }
  let writeFailed = false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCircles));
    if (languageChanges) {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ language: nextLanguage }));
    }
  } catch {
    writeFailed = true;
    try {
      if (oldCirclesRaw === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, oldCirclesRaw);
      if (oldPrefsRaw === null) localStorage.removeItem(PREFS_KEY);
      else localStorage.setItem(PREFS_KEY, oldPrefsRaw);
    } catch {
      // Existing in-memory state remains untouched regardless.
    }
  }

  if (writeFailed) {
    setBackupErrors([{ code: 'saveFailed' }]);
    renderBackupPreview();
    return;
  }

  circles = nextCircles;
  if (languageChanges) {
    currentLanguage = nextLanguage;
    prefsSaveFailed = false;
  }
  backupPreviewState = null;
  backupErrors = null;
  updateUrlHash();
  applyLanguageDom();
  toast(t('toast.backupImported'));
}

function exportBackup() {
  backupErrors = null;
  renderBackupErrors();
  const backup = createBackup(circles, currentLanguage);
  const text = JSON.stringify(backup, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = backupFilename();
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
  const meta = {
    exportedAt: new Date().toISOString(),
    fingerprint: backupFingerprint(circles, currentLanguage),
  };
  exportMetadata = meta;
  persistExportMeta(meta);
  updateExportStatus();
  toast(t('toast.backupExported'));
}

function updateExportStatus() {
  if (!els.lastExportStatus) return;
  if (!exportMetadata || !exportMetadata.exportedAt) {
    els.lastExportStatus.textContent = t('settings.noExport');
    return;
  }
  const fingerprint = backupFingerprint(circles, currentLanguage);
  const changed = fingerprint !== exportMetadata.fingerprint;
  els.lastExportStatus.textContent =
    t('settings.lastExported', {
      date: formatDateTime(exportMetadata.exportedAt),
    }) +
    ' ' +
    t(changed ? 'settings.changesSince' : 'settings.noChangesSince');
}

/* ------------------------------------------------------------------ */
/* Settings panel                                                      */
/* ------------------------------------------------------------------ */

function updateLanguageSaveError() {
  if (prefsSaveFailed) {
    els.settingsLanguageError.textContent = t(
      'settings.languageSaveFailed'
    );
    els.settingsLanguageError.hidden = false;
  } else {
    els.settingsLanguageError.hidden = true;
    els.settingsLanguageError.textContent = '';
  }
}

function updatePwaSettings() {
  const s = pwaStatus;
  if (!els.installStatus) return;

  if (installMessageKey) {
    els.installStatus.textContent = t(installMessageKey);
  } else if (s.installed) {
    els.installStatus.textContent = t('settings.installed');
  } else if (s.isIos) {
    els.installStatus.textContent = t('settings.installIos');
  } else if (s.installAvailable) {
    els.installStatus.textContent = t('settings.installAvailable');
  } else {
    els.installStatus.textContent = t('settings.installUnavailable');
  }
  els.installBtn.hidden = s.installed || !s.installAvailable;
  els.installBtn.disabled = s.installed || !s.installAvailable;

  if (!s.supported) {
    els.offlineStatus.textContent = t('settings.offlineUnsupported');
  } else if (!s.cacheChecked) {
    els.offlineStatus.textContent = t('settings.offlineChecking');
  } else if (s.offlineReady) {
    els.offlineStatus.textContent = t('settings.offlineReady');
  } else {
    els.offlineStatus.textContent = t('settings.offlineNotReady');
  }

  els.connectionStatus.textContent = t(
    s.online ? 'settings.online' : 'settings.offline'
  );

  if (!s.supported) {
    els.updateStatus.textContent = t('settings.updateUnsupported');
  } else if (s.applying) {
    els.updateStatus.textContent = t('settings.updateApplying');
  } else if (s.updateAvailable) {
    els.updateStatus.textContent = t('settings.updateAvailable');
  } else if (s.checking) {
    els.updateStatus.textContent = t('settings.updateChecking');
  } else if (s.lastCheckResult === 'current') {
    els.updateStatus.textContent = t('settings.updateCurrent');
  } else if (s.lastCheckResult === 'offline') {
    els.updateStatus.textContent = t('settings.updateOffline');
  } else if (s.lastCheckResult === 'failed') {
    els.updateStatus.textContent = t('settings.updateFailed');
  } else if (s.lastCheckResult === 'checking') {
    els.updateStatus.textContent = t('settings.updateChecking');
  } else {
    els.updateStatus.textContent = '';
  }

  els.checkUpdateBtn.disabled = !s.supported || s.checking || s.applying;
  els.checkUpdateBtn.setAttribute(
    'aria-busy',
    s.checking || s.applying ? 'true' : 'false'
  );
  els.updateAppBtn.hidden = !s.updateAvailable || s.applying;
  els.updateAppBtn.disabled = !s.updateAvailable || s.applying;
}

function buildDiagnostics() {
  const s = pwaStatus;
  const yesNo = function (value) {
    return t(value ? 'diagnostics.yes' : 'diagnostics.no');
  };
  return [
    t('diagnostics.title', {
      version: APP_CONFIG.version,
      build: APP_CONFIG.build,
    }),
    t('diagnostics.browser', { value: navigator.userAgent }),
    t('diagnostics.language', {
      value: `${currentLanguage} (${languageName(currentLanguage)})`,
    }),
    t('diagnostics.online', {
      value: t(s.online ? 'diagnostics.onlineYes' : 'diagnostics.onlineNo'),
    }),
    t('diagnostics.swSupported', { value: yesNo(s.supported) }),
    t('diagnostics.swControlled', { value: yesNo(s.controlled) }),
    t('diagnostics.offlineReady', { value: yesNo(s.offlineReady) }),
    t('diagnostics.installed', { value: yesNo(s.installed) }),
  ].join('\n');
}

function updateDiagnosticsStatus() {
  els.diagnosticsStatus.textContent = diagnosticsStatusKey
    ? t(diagnosticsStatusKey)
    : '';
  if (!els.diagnosticsText.hidden) {
    els.diagnosticsText.value = buildDiagnostics();
  }
}

async function handleCopyDiagnostics() {
  const text = buildDiagnostics();
  els.diagnosticsText.value = text;
  els.diagnosticsText.hidden = false;
  const copied = await copyText(text, '');
  diagnosticsStatusKey = copied
    ? 'settings.diagnosticsCopied'
    : 'settings.diagnosticsCopyFailed';
  updateDiagnosticsStatus();
  if (copied) {
    toast(t('settings.diagnosticsCopied'));
  } else {
    try {
      els.diagnosticsText.focus();
      els.diagnosticsText.select();
    } catch {
      // Textarea remains selectable even if focus is unavailable.
    }
  }
}

function renderSettings() {
  els.settingsVersion.textContent = t('settings.version', {
    version: APP_CONFIG.version,
  });
  updateLanguageSaveError();
  updateExportStatus();
  renderBackupErrors();
  renderBackupPreview();
  updateDiagnosticsStatus();
  updatePwaSettings();
}

function openSettings() {
  if (settingsOpen) return;
  settingsOpen = true;
  lastFocusedBeforeSettings = document.activeElement;
  els.settingsOverlay.hidden = false;
  document.body.classList.add('modal-open');
  renderSettings();
  els.settingsPanel.focus();
}

function closeSettings() {
  if (!settingsOpen) return;
  settingsOpen = false;
  els.settingsOverlay.hidden = true;
  document.body.classList.remove('modal-open');
  const target =
    lastFocusedBeforeSettings && document.contains(lastFocusedBeforeSettings)
      ? lastFocusedBeforeSettings
      : els.settingsBtn;
  if (target && typeof target.focus === 'function') target.focus();
  lastFocusedBeforeSettings = null;
}

function handleSettingsKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeSettings();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusable = Array.prototype.slice
    .call(
      els.settingsPanel.querySelectorAll(
        'button, select, input, textarea, [tabindex]:not([tabindex="-1"])'
      )
    )
    .filter(function (element) {
      return (
        !element.hidden &&
        !element.disabled &&
        element.getClientRects().length > 0
      );
    });
  if (!focusable.length) {
    event.preventDefault();
    els.settingsPanel.focus();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (event.shiftKey) {
    if (active === first || active === els.settingsPanel) {
      event.preventDefault();
      last.focus();
    }
  } else if (active === last) {
    event.preventDefault();
    first.focus();
  }
}

function handlePwaStatus(next) {
  const wasInstalled = pwaStatus.installed;
  pwaStatus = next;
  if (next.installed) {
    if (!wasInstalled) installMessageKey = '';
  } else if (next.installAvailable && installMessageKey === 'settings.installDismissed') {
    installMessageKey = '';
  }
  updatePwaSettings();
}

/* ------------------------------------------------------------------ */
/* Geolocation                                                         */
/* ------------------------------------------------------------------ */

function locateUser(options) {
  const silent = Boolean(options && options.silent);
  if (!navigator.geolocation) {
    if (!silent) toast(t('toast.locationUnsupported'));
    return;
  }
  if (!silent) els.locateBtn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    function (position) {
      els.locateBtn.disabled = false;
      const lat = roundTo(position.coords.latitude, 6);
      const lng = roundTo(position.coords.longitude, 6);
      setPicked(lat, lng, { source: 'locate' });
      if (mapReady) {
        map.setView([lat, lng], Math.max(map.getZoom(), 15));
      }
      if (!silent) toast(t('toast.locationCentered'));
    },
    function (err) {
      els.locateBtn.disabled = false;
      if (silent) return;
      const messages = {
        1: t('toast.locationDenied'),
        2: t('toast.locationUnavailable'),
        3: t('toast.locationTimeout'),
      };
      toast(messages[err.code] || t('toast.locationFailed'));
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function maybeAutoLocate() {
  if (
    !navigator.geolocation ||
    !navigator.permissions ||
    !navigator.permissions.query
  ) {
    return;
  }
  navigator.permissions
    .query({ name: 'geolocation' })
    .then(function (status) {
      if (status.state === 'granted' && !picked && circles.length === 0) {
        locateUser({ silent: true });
      }
    })
    .catch(function () {
      // Permission query is optional; the locate button remains available.
    });
}

/* ------------------------------------------------------------------ */
/* Rendering and events                                                */
/* ------------------------------------------------------------------ */

function renderAll() {
  renderCircleList();
  renderMapCircles();
  renderSolution();
  renderDataText();
  updateAddButton();
  updatePickMarker();
  updateExportStatus();
}

async function onCheckUpdates() {
  await pwa.checkUpdates(true);
  updatePwaSettings();
}

function onUpdateApp() {
  if (coordDirty) {
    toast(t('settings.updateBlockedEditing'));
    els.updateStatus.textContent = t('settings.updateBlockedEditing');
    return;
  }
  pwa.applyUpdate();
}

function onInstallApp() {
  pwa.promptInstall().then(function (result) {
    if (result.status === 'accepted') {
      installMessageKey = 'settings.installAccepted';
    } else if (result.status === 'dismissed') {
      installMessageKey = 'settings.installDismissed';
    } else if (result.status === 'failed') {
      installMessageKey = 'settings.installFailed';
    } else {
      installMessageKey = 'settings.installUnavailable';
    }
    updatePwaSettings();
  });
}

function bindEvents() {
  els.coordInput.addEventListener('input', function () {
    coordDirty = true;
    hideCoordError();
  });
  els.coordInput.addEventListener('blur', function () {
    if (coordDirty) applyCoordInput({ normalize: true });
  });
  els.coordInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (applyCoordInput({ normalize: true })) els.coordInput.blur();
    }
  });

  els.latInput.addEventListener('input', handleLatLngInput);
  els.lngInput.addEventListener('input', handleLatLngInput);
  els.latInput.addEventListener('blur', function () {
    if (picked && document.activeElement !== els.latInput) {
      els.latInput.value = trimNum(picked.lat, 6);
    }
  });
  els.lngInput.addEventListener('blur', function () {
    if (picked && document.activeElement !== els.lngInput) {
      els.lngInput.value = trimNum(picked.lng, 6);
    }
  });

  els.addBtn.addEventListener('click', addOrUpdateCircle);
  els.cancelEditBtn.addEventListener('click', cancelEdit);
  els.radiusInput.addEventListener('input', function () {
    els.radiusInput.removeAttribute('aria-invalid');
  });
  els.radiusInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      addOrUpdateCircle();
    }
  });

  document.querySelectorAll('[data-copy-point]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!picked) return;
      const format = btn.dataset.copyPoint;
      const text =
        format === 'dmm'
          ? formatDMM(picked.lat, picked.lng)
          : formatDMS(picked.lat, picked.lng);
      copyText(
        text,
        t('toast.pointCopied', { format: format.toUpperCase() })
      );
    });
  });

  els.navBtn.addEventListener('click', function (event) {
    if (coordDirty) {
      if (!applyCoordInput({ normalize: true })) {
        event.preventDefault();
        els.coordInput.focus();
        return;
      }
    }
    if (!picked) {
      event.preventDefault();
      toast(t('toast.pickPointFirst'));
      els.coordInput.focus();
      return;
    }
    els.navBtn.setAttribute('href', appleMapsUrl(picked.lat, picked.lng));
  });

  els.circleList.addEventListener('click', function (event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const row = button.closest('li[data-id]');
    if (!row) return;
    const circle = circles.find(function (item) {
      return item.id === row.dataset.id;
    });
    if (!circle) return;
    const action = button.dataset.action;
    if (action === 'focus') {
      fitCircle(circle);
    } else if (action === 'toggle') {
      circle.enabled = !circle.enabled;
      persist();
      renderAll();
    } else if (action === 'edit') {
      startEdit(circle);
    } else if (action === 'delete') {
      deleteCircle(circle);
    }
  });

  els.clearAllBtn.addEventListener('click', function () {
    if (!circles.length) return;
    if (!window.confirm(t('circles.clearConfirm', { count: circles.length }))) {
      return;
    }
    circles = [];
    editingId = null;
    updateEditUI();
    persist();
    renderAll();
    toast(t('toast.allCleared'));
  });

  els.dataDetails.addEventListener('toggle', renderDataText);
  els.applyDataBtn.addEventListener('click', function () {
    try {
      const parsed = parseCirclesText(els.dataTextarea.value);
      circles = parsed.map(function (circle, index) {
        return {
          id: newId(),
          lat: roundTo(circle.lat, 6),
          lng: roundTo(circle.lng, 6),
          radius: circle.radius,
          color: PALETTE[index % PALETTE.length],
          enabled: true,
        };
      });
      editingId = null;
      updateEditUI();
      clearDataError();
      persist();
      renderAll();
      if (parsed.length) fitMap(true, true);
      toast(
        parsed.length
          ? parsed.length === 1
            ? t('toast.loadedOne')
            : t('toast.loadedMany', { count: parsed.length })
          : t('toast.clearedAll')
      );
    } catch (err) {
      showDataError(err);
    }
  });
  els.copyDataBtn.addEventListener('click', function () {
    const text = els.dataTextarea.value.trim();
    if (!text) {
      toast(t('toast.nothingToCopy'));
      return;
    }
    copyText(text, t('toast.circleTextCopied'));
  });
  els.shareBtn.addEventListener('click', function () {
    if (!circles.length) {
      toast(t('toast.addCircleForLink'));
      return;
    }
    persist();
    copyText(location.href, t('toast.shareLinkCopied'));
  });

  document.querySelectorAll('[data-copy-solution]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!solution) return;
      const format = btn.dataset.copySolution;
      const text =
        format === 'dmm'
          ? formatDMM(solution.lat, solution.lng)
          : format === 'dms'
            ? formatDMS(solution.lat, solution.lng)
            : formatDecimal(solution.lat, solution.lng);
      copyText(
        text,
        t('toast.solutionCopied', { format: format.toUpperCase() })
      );
    });
  });
  els.centerSolutionBtn.addEventListener('click', function () {
    if (!solution || !mapReady) return;
    map.setView([solution.lat, solution.lng], Math.max(map.getZoom(), 16));
  });

  els.locateBtn.addEventListener('click', function () {
    locateUser();
  });
  els.fitBtn.addEventListener('click', function () {
    fitMap();
  });

  els.settingsBtn.addEventListener('click', openSettings);
  els.settingsClose.addEventListener('click', closeSettings);
  els.settingsOverlay.addEventListener('click', function (event) {
    if (event.target === els.settingsOverlay) closeSettings();
  });
  els.settingsOverlay.addEventListener('keydown', handleSettingsKeydown);

  els.languageSelect.addEventListener('change', function () {
    changeLanguage(els.languageSelect.value);
  });
  els.settingsLanguage.addEventListener('change', function () {
    changeLanguage(els.settingsLanguage.value);
  });

  els.exportBackupBtn.addEventListener('click', exportBackup);
  els.importBackupBtn.addEventListener('click', function () {
    backupErrors = null;
    renderBackupErrors();
    els.backupFileInput.click();
  });
  els.backupFileInput.addEventListener('change', handleBackupFile);
  els.installBtn.addEventListener('click', onInstallApp);
  els.checkUpdateBtn.addEventListener('click', onCheckUpdates);
  els.updateAppBtn.addEventListener('click', onUpdateApp);
  els.diagnosticsBtn.addEventListener('click', handleCopyDiagnostics);
}

function init() {
  const prefs = loadPrefs();
  currentLanguage = detectLanguage(prefs.language);
  setLanguage(currentLanguage);
  exportMetadata = loadExportMeta();
  circles = loadState();

  initMap();
  bindEvents();
  pwa.subscribe(handlePwaStatus);
  pwa.initPwa();
  applyLanguageDom();

  if (circles.length) {
    fitMap(false, true);
  } else {
    maybeAutoLocate();
  }
}

init();

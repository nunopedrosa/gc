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

const PALETTE = [
  '#e8590c',
  '#1971c2',
  '#2f9e44',
  '#9c36b5',
  '#e03131',
  '#0c8599',
  '#f08c00',
  '#5f3dc4',
];
const STORAGE_KEY = 'reverse-geocache-helper-v1';
const DEFAULT_VIEW = { lat: 43.397, lng: -3.96685, zoom: 13 };

const $ = (id) => document.getElementById(id);

const els = {
  map: $('map'),
  locateBtn: $('locate-btn'),
  fitBtn: $('fit-btn'),
  coordInput: $('coord-input'),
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
};

let circles = [];
let picked = null;
let editingId = null;
let solution = null;
let coordDirty = false;

let map = null;
let mapReady = false;
let circlesLayer = null;
let solutionLayer = null;
let pickMarker = null;
let solutionIcon = null;
let altIcon = null;

let toastTimer = null;

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

function newId() {
  if (globalThis.crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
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

function formatMeters(m) {
  return m < 10 ? `${m.toFixed(1)} m` : `${Math.round(m)} m`;
}

function nextColor() {
  const used = new Set(circles.map((c) => c.color));
  return (
    PALETTE.find((color) => !used.has(color)) ||
    PALETTE[circles.length % PALETTE.length]
  );
}

const ICON_PATHS = {
  target:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:
    '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a18.6 18.6 0 0 1-3.2 4.2M6.2 6.2A18.8 18.8 0 0 0 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.1-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="M13.5 6.5l4 4"/>',
  trash:
    '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 10v7M14 10v7"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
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
  if (!text) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopy(text);
    }
    if (successMessage) toast(successMessage);
  } catch {
    try {
      fallbackCopy(text);
      if (successMessage) toast(successMessage);
    } catch {
      toast('Could not copy to the clipboard.');
    }
  }
}

/* ------------------------------------------------------------------ */
/* Persistence and sharing                                             */
/* ------------------------------------------------------------------ */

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
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function normalizeCircle(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const { lat, lng, radius } = raw;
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
    lat,
    lng,
    radius,
    color: PALETTE.includes(raw.color) ? raw.color : PALETTE[index % PALETTE.length],
    enabled: raw.enabled !== false,
  };
}

function encodeCircles(list) {
  const payload = list.map((c) => [
    Number(c.lat.toFixed(6)),
    Number(c.lng.toFixed(6)),
    Number(c.radius.toFixed(3)),
    c.enabled === false ? 0 : 1,
    Math.max(0, PALETTE.indexOf(c.color)),
  ]);
  return toBase64Url(JSON.stringify(payload));
}

function decodeCircles(encoded) {
  const data = JSON.parse(fromBase64Url(encoded));
  if (!Array.isArray(data)) throw new Error('Invalid shared state');
  const out = [];
  data.forEach((item, index) => {
    if (!Array.isArray(item)) return;
    const [lat, lng, radius, enabled, colorIndex] = item;
    const normalized = normalizeCircle(
      {
        lat,
        lng,
        radius,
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
      .map((item, index) => normalizeCircle(item, index))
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

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(circles));
  } catch {
    // Storage may be unavailable (private mode / quota); URL sharing still works.
  }
  updateUrlHash();
}

/* ------------------------------------------------------------------ */
/* Map                                                                 */
/* ------------------------------------------------------------------ */

function initMap() {
  if (!window.L) {
    els.map.innerHTML =
      '<div style="padding:24px;text-align:center;color:#6d6d78;font-size:13px;">The map library could not be loaded. Check your internet connection and reload.</div>';
    return;
  }

  map = L.map('map', {
    zoomControl: true,
    worldCopyJump: true,
  }).setView([DEFAULT_VIEW.lat, DEFAULT_VIEW.lng], DEFAULT_VIEW.zoom);

  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  });
  const satellite = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution:
        'Imagery &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener">Esri</a>',
    }
  );
  osm.addTo(map);
  L.control
    .layers({ 'Street map': osm, Satellite: satellite }, null, {
      position: 'topright',
      collapsed: true,
    })
    .addTo(map);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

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

  map.on('click', (event) => {
    setPicked(roundTo(event.latlng.lat, 6), roundTo(event.latlng.lng, 6), {
      source: 'map',
    });
  });

  if (window.ResizeObserver) {
    new ResizeObserver(() => {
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
  circles.forEach((circle, index) => {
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
      `Circle ${index + 1} · r = ${trimFixed(circle.radius, 3)} m`,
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

  circles.forEach((circle) => {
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
    (solution.alternatives || []).forEach((alt) =>
      bounds.extend([alt.lat, alt.lng])
    );
    hasContent = true;
  }

  if (!hasContent) {
    if (!silent) toast('Nothing to fit yet — add a circle or pick a point.');
    return;
  }
  map.fitBounds(bounds, { padding: [28, 28], maxZoom: 18, animate });
}

/* ------------------------------------------------------------------ */
/* Point selection UI                                                  */
/* ------------------------------------------------------------------ */

function updateFormatOutputs() {
  const hasPoint = Boolean(picked);
  els.pointDmm.textContent = hasPoint
    ? formatDMM(picked.lat, picked.lng)
    : '—';
  els.pointDms.textContent = hasPoint
    ? formatDMS(picked.lat, picked.lng)
    : '—';
  document.querySelectorAll('[data-copy-point]').forEach((btn) => {
    btn.disabled = !hasPoint;
  });
}

function updateAddButton() {
  els.addBtn.disabled = !picked;
}

function hideCoordError() {
  els.coordError.hidden = true;
  els.coordError.textContent = '';
  els.coordInput.removeAttribute('aria-invalid');
}

function showCoordError(message) {
  els.coordError.textContent = message;
  els.coordError.hidden = false;
  els.coordInput.setAttribute('aria-invalid', 'true');
}

function clearPicked({ clearLatLngInputs = true, clearCoordInput = true } = {}) {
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

function setPicked(lat, lng, { source = 'api' } = {}) {
  if (!isValidLatLng(lat, lng)) return false;
  picked = { lat, lng };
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

function applyCoordInput({ normalize = true } = {}) {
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
    showCoordError(err.message || 'Invalid coordinates');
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
  setPicked(lat, lng, { source });
}

/* ------------------------------------------------------------------ */
/* Circle list and editing                                             */
/* ------------------------------------------------------------------ */

function updateEditUI() {
  const isEditing = Boolean(editingId);
  els.addBtn.textContent = isEditing ? 'Update' : 'Add circle';
  els.addBtn.setAttribute('aria-label', isEditing ? 'Update circle' : 'Add circle');
  els.cancelEditBtn.hidden = !isEditing;
  els.pointHint.textContent = isEditing
    ? 'Editing — adjust the point or radius, then click Update.'
    : 'Paste DD/DMM/DMS coordinates or click the map to pick a point.';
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
  circles = circles.filter((c) => c.id !== circle.id);
  if (editingId === circle.id) {
    editingId = null;
    updateEditUI();
  }
  persist();
  renderAll();
  toast('Circle removed');
}

function renderCircleList() {
  els.circleCount.textContent = String(circles.length);
  els.clearAllBtn.disabled = circles.length === 0;
  els.circleEmpty.hidden = circles.length > 0;
  els.circleList.innerHTML = '';

  circles.forEach((circle, index) => {
    const li = document.createElement('li');
    li.className =
      'circle-row' +
      (circle.enabled ? '' : ' is-disabled') +
      (circle.id === editingId ? ' is-editing' : '');
    li.dataset.id = circle.id;
    const dmm = formatDMM(circle.lat, circle.lng);
    li.innerHTML = `
      <span class="circle-dot" style="background:${circle.color}" aria-hidden="true"></span>
      <div class="circle-info">
        <div class="circle-title">Circle ${index + 1}</div>
        <div class="circle-coords" title="${dmm}">${dmm}</div>
        <div class="circle-meta">r = ${trimFixed(circle.radius, 3)} m${circle.enabled ? '' : ' · excluded'}</div>
      </div>
      <div class="row-actions">
        <button class="icon-btn" type="button" data-action="focus" title="Zoom to circle" aria-label="Zoom to circle ${index + 1}">${icon('target')}</button>
        <button class="icon-btn" type="button" data-action="toggle" title="${circle.enabled ? 'Exclude from solution' : 'Include in solution'}" aria-label="${circle.enabled ? 'Exclude' : 'Include'} circle ${index + 1}" aria-pressed="${circle.enabled}">${icon(circle.enabled ? 'eye' : 'eyeOff')}</button>
        <button class="icon-btn" type="button" data-action="edit" title="Edit circle" aria-label="Edit circle ${index + 1}">${icon('edit')}</button>
        <button class="icon-btn" type="button" data-action="delete" title="Delete circle" aria-label="Delete circle ${index + 1}">${icon('trash')}</button>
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
    toast('Pick a point on the map or enter coordinates first.');
    els.coordInput.focus();
    return;
  }
  const radius = readRadius();
  if (radius === null) {
    els.radiusInput.setAttribute('aria-invalid', 'true');
    els.radiusInput.focus();
    toast('Enter a radius greater than 0.');
    return;
  }
  els.radiusInput.removeAttribute('aria-invalid');

  if (editingId) {
    const circle = circles.find((c) => c.id === editingId);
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
    toast('Circle updated');
    return;
  }

  circles.push({
    id: newId(),
    lat: roundTo(picked.lat, 6),
    lng: roundTo(picked.lng, 6),
    radius,
    color: nextColor(),
    enabled: true,
  });
  persist();
  renderAll();
  toast('Circle added');
}

/* ------------------------------------------------------------------ */
/* Solution panel                                                      */
/* ------------------------------------------------------------------ */

function renderSolution() {
  if (mapReady) solutionLayer.clearLayers();

  const active = circles
    .map((circle, index) => ({ ...circle, number: index + 1 }))
    .filter((circle) => circle.enabled);

  if (active.length < 2) {
    solution = null;
    els.solutionCard.classList.remove('has-solution');
    els.solutionEmpty.hidden = false;
    els.solutionBody.hidden = true;
    if (active.length === 0) {
      els.solutionEmpty.textContent =
        'Add at least two circles to calculate the best-fit location.';
      els.solutionStatus.textContent = '';
    } else {
      els.solutionEmpty.textContent =
        'Add one more circle (or include a hidden one) to calculate a solution.';
      els.solutionStatus.textContent = '1 circle';
    }
    return;
  }

  solution = solveCircles(active);
  if (!solution) {
    els.solutionCard.classList.remove('has-solution');
    els.solutionEmpty.hidden = false;
    els.solutionBody.hidden = true;
    els.solutionEmpty.textContent =
      'Could not calculate a solution from these circles.';
    els.solutionStatus.textContent = '';
    return;
  }

  els.solutionCard.classList.add('has-solution');
  els.solutionEmpty.hidden = true;
  els.solutionBody.hidden = false;
  els.solutionStatus.textContent = `${active.length} circles`;

  els.solDmm.textContent = formatDMM(solution.lat, solution.lng);
  els.solDms.textContent = formatDMS(solution.lat, solution.lng);
  els.solDd.textContent = formatDecimal(solution.lat, solution.lng);

  const rms = solution.rms;
  let tone = '';
  if (rms > 100) tone = 'bad';
  else if (rms > 15) tone = 'warn';
  els.solBadge.className = `accuracy-badge${tone ? ` ${tone}` : ''}`;
  els.solBadge.textContent = `RMS ${formatMeters(rms)}`;
  els.solDetail.textContent = `max ${formatMeters(solution.maxError)} · ${active.length} circles`;

  els.residualList.innerHTML = active
    .map((circle, index) => {
      const residual = solution.residuals[index];
      const abs = Math.abs(residual.error);
      const cls = abs < 1 ? 'res-ok' : abs <= 25 ? 'res-warn' : 'res-bad';
      let text;
      if (abs < 0.05) text = 'on circle';
      else if (residual.error > 0) text = `${formatMeters(abs)} outside`;
      else text = `${formatMeters(abs)} inside`;
      return `<li><span class="res-name">Circle ${circle.number}</span><span class="res-value ${cls}">${text}</span></li>`;
    })
    .join('');

  const alternatives = solution.alternatives || [];
  if (alternatives.length) {
    els.altNote.hidden = false;
    els.altNote.textContent =
      alternatives.length === 1
        ? 'Another location also fits these circles — marked with “?” on the map.'
        : `${alternatives.length} other locations also fit these circles — marked with “?” on the map.`;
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
    alternatives.forEach((alt) => {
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
/* Import / export text                                                */
/* ------------------------------------------------------------------ */

function renderDataText() {
  if (document.activeElement !== els.dataTextarea) {
    els.dataTextarea.value = serializeCircles(circles);
  }
}

function showDataError(message) {
  if (message) {
    els.dataError.textContent = message;
    els.dataError.hidden = false;
  } else {
    els.dataError.textContent = '';
    els.dataError.hidden = true;
  }
}

/* ------------------------------------------------------------------ */
/* Geolocation                                                         */
/* ------------------------------------------------------------------ */

function locateUser({ silent = false } = {}) {
  if (!navigator.geolocation) {
    if (!silent) toast('Geolocation is not supported by this browser.');
    return;
  }
  if (!silent) els.locateBtn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      els.locateBtn.disabled = false;
      const lat = roundTo(position.coords.latitude, 6);
      const lng = roundTo(position.coords.longitude, 6);
      setPicked(lat, lng, { source: 'locate' });
      if (mapReady) {
        map.setView([lat, lng], Math.max(map.getZoom(), 15));
      }
      if (!silent) toast('Centered on your location');
    },
    (err) => {
      els.locateBtn.disabled = false;
      if (silent) return;
      const messages = {
        1: 'Location permission was denied.',
        2: 'Location is unavailable right now.',
        3: 'The location request timed out.',
      };
      toast(messages[err.code] || 'Could not get your location.');
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

function maybeAutoLocate() {
  if (!navigator.geolocation || !navigator.permissions || !navigator.permissions.query) {
    return;
  }
  navigator.permissions
    .query({ name: 'geolocation' })
    .then((status) => {
      if (status.state === 'granted' && !picked && circles.length === 0) {
        locateUser({ silent: true });
      }
    })
    .catch(() => {});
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
}

function bindEvents() {
  // Point inputs
  els.coordInput.addEventListener('input', () => {
    coordDirty = true;
    hideCoordError();
  });
  els.coordInput.addEventListener('blur', () => {
    if (coordDirty) applyCoordInput({ normalize: true });
  });
  els.coordInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (applyCoordInput({ normalize: true })) els.coordInput.blur();
    }
  });

  els.latInput.addEventListener('input', handleLatLngInput);
  els.lngInput.addEventListener('input', handleLatLngInput);
  els.latInput.addEventListener('blur', () => {
    if (picked && document.activeElement !== els.latInput) {
      els.latInput.value = trimNum(picked.lat, 6);
    }
  });
  els.lngInput.addEventListener('blur', () => {
    if (picked && document.activeElement !== els.lngInput) {
      els.lngInput.value = trimNum(picked.lng, 6);
    }
  });

  // Add / update / cancel
  els.addBtn.addEventListener('click', addOrUpdateCircle);
  els.cancelEditBtn.addEventListener('click', cancelEdit);
  els.radiusInput.addEventListener('input', () => {
    els.radiusInput.removeAttribute('aria-invalid');
  });
  els.radiusInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addOrUpdateCircle();
    }
  });

  // Copy point formats
  document.querySelectorAll('[data-copy-point]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!picked) return;
      const format = btn.dataset.copyPoint;
      const text =
        format === 'dmm'
          ? formatDMM(picked.lat, picked.lng)
          : formatDMS(picked.lat, picked.lng);
      copyText(text, `${format.toUpperCase()} coordinates copied`);
    });
  });

  // Circle list actions
  els.circleList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const row = button.closest('li[data-id]');
    if (!row) return;
    const circle = circles.find((c) => c.id === row.dataset.id);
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

  els.clearAllBtn.addEventListener('click', () => {
    if (!circles.length) return;
    if (!window.confirm(`Remove all ${circles.length} circles?`)) return;
    circles = [];
    editingId = null;
    updateEditUI();
    persist();
    renderAll();
    toast('All circles cleared');
  });

  // Import / export
  els.dataDetails.addEventListener('toggle', renderDataText);
  els.applyDataBtn.addEventListener('click', () => {
    try {
      const parsed = parseCirclesText(els.dataTextarea.value);
      circles = parsed.map((circle, index) => ({
        id: newId(),
        lat: roundTo(circle.lat, 6),
        lng: roundTo(circle.lng, 6),
        radius: circle.radius,
        color: PALETTE[index % PALETTE.length],
        enabled: true,
      }));
      editingId = null;
      updateEditUI();
      showDataError('');
      persist();
      renderAll();
      if (parsed.length) fitMap(true, true);
      toast(
        parsed.length
          ? `Loaded ${parsed.length} circle${parsed.length === 1 ? '' : 's'}`
          : 'Cleared all circles'
      );
    } catch (err) {
      showDataError(err.message || 'Could not parse circles');
    }
  });
  els.copyDataBtn.addEventListener('click', () => {
    const text = els.dataTextarea.value.trim();
    if (!text) {
      toast('Nothing to copy yet.');
      return;
    }
    copyText(text, 'Circle text copied');
  });
  els.shareBtn.addEventListener('click', () => {
    if (!circles.length) {
      toast('Add a circle to create a shareable link.');
      return;
    }
    persist();
    copyText(location.href, 'Share link copied');
  });

  // Solution actions
  document.querySelectorAll('[data-copy-solution]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!solution) return;
      const format = btn.dataset.copySolution;
      const text =
        format === 'dmm'
          ? formatDMM(solution.lat, solution.lng)
          : format === 'dms'
            ? formatDMS(solution.lat, solution.lng)
            : formatDecimal(solution.lat, solution.lng);
      copyText(text, `Solution ${format.toUpperCase()} copied`);
    });
  });
  els.centerSolutionBtn.addEventListener('click', () => {
    if (!solution || !mapReady) return;
    map.setView([solution.lat, solution.lng], Math.max(map.getZoom(), 16));
  });

  // Header map actions
  els.locateBtn.addEventListener('click', () => locateUser());
  els.fitBtn.addEventListener('click', () => fitMap());
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

function init() {
  circles = loadState();
  initMap();
  bindEvents();
  updateEditUI();
  updateFormatOutputs();
  updateAddButton();
  updatePickMarker();
  renderAll();

  if (circles.length) {
    fitMap(false, true);
  } else {
    maybeAutoLocate();
  }
}

init();
registerServiceWorker();

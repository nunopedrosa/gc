import { APP_CONFIG, PALETTE } from './config.js';
import { isValidLatLng } from './geo.js';
import { isSupportedLanguage } from './i18n.js';

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeCircle(circle, index, seenIds) {
  if (!isObject(circle)) {
    return { error: { code: 'invalidCircle' } };
  }
  let id = null;
  if (circle.id !== undefined) {
    if (typeof circle.id !== 'string' || !circle.id || circle.id.length > 128) {
      return { error: { code: 'invalidId' } };
    }
    id = circle.id;
    if (seenIds.has(id)) {
      return { error: { code: 'duplicateId' } };
    }
    seenIds.add(id);
  }
  if (
    typeof circle.lat !== 'number' ||
    typeof circle.lng !== 'number' ||
    !isValidLatLng(circle.lat, circle.lng)
  ) {
    return { error: { code: 'invalidLatLng' } };
  }
  if (
    typeof circle.radius !== 'number' ||
    !Number.isFinite(circle.radius) ||
    circle.radius <= 0
  ) {
    return { error: { code: 'invalidRadius' } };
  }
  let color = null;
  if (typeof circle.color === 'string') {
    const lowered = circle.color.toLowerCase();
    for (let i = 0; i < PALETTE.length; i += 1) {
      if (PALETTE[i].toLowerCase() === lowered) {
        color = PALETTE[i];
        break;
      }
    }
  }
  if (!color) {
    return { error: { code: 'invalidColor' } };
  }
  if (circle.enabled !== undefined && typeof circle.enabled !== 'boolean') {
    return { error: { code: 'invalidEnabled' } };
  }
  return {
    circle: {
      id,
      lat: circle.lat,
      lng: circle.lng,
      radius: circle.radius,
      color,
      enabled: circle.enabled !== false,
    },
  };
}

/**
 * Validate an imported backup object without touching app state.
 * Returns normalized data or a bounded list of error descriptors.
 */
export function validateBackup(data) {
  const errors = [];
  if (!isObject(data)) {
    return {
      ok: false,
      errors: [{ code: 'invalidApp' }],
      backup: null,
    };
  }
  if (data.app !== APP_CONFIG.backupApp) {
    errors.push({ code: 'invalidApp' });
  }
  if (data.schema !== APP_CONFIG.backupSchema) {
    errors.push({ code: 'unsupportedSchema', params: { schema: data.schema } });
  }
  if (!Array.isArray(data.circles)) {
    errors.push({ code: 'invalidCircles' });
  } else if (data.circles.length > APP_CONFIG.maxBackupCircles) {
    errors.push({
      code: 'tooManyCircles',
      params: { max: APP_CONFIG.maxBackupCircles },
    });
  }

  let preferences = null;
  if (data.preferences !== undefined) {
    if (!isObject(data.preferences)) {
      errors.push({ code: 'invalidPrefs' });
    } else if (data.preferences.language !== undefined) {
      if (!isSupportedLanguage(data.preferences.language)) {
        errors.push({
          code: 'invalidLanguage',
          params: { value: String(data.preferences.language) },
        });
      } else {
        preferences = { language: data.preferences.language };
      }
    } else {
      preferences = {};
    }
  }

  const circles = [];
  if (Array.isArray(data.circles) && data.circles.length <= APP_CONFIG.maxBackupCircles) {
    const seenIds = new Set();
    data.circles.forEach(function (raw, index) {
      const result = normalizeCircle(raw, index, seenIds);
      if (result.error) {
        errors.push({
          code: 'circleError',
          index: index + 1,
          inner: result.error,
        });
      } else if (result.circle) {
        circles.push(result.circle);
      }
    });
  }

  if (errors.length) {
    return { ok: false, errors: errors, backup: null };
  }
  return {
    ok: true,
    errors: [],
    backup: {
      app: APP_CONFIG.backupApp,
      schema: APP_CONFIG.backupSchema,
      exportedAt:
        typeof data.exportedAt === 'string' ? data.exportedAt : null,
      preferences: preferences,
      circles: circles,
    },
  };
}

export function createBackup(circles, language, date) {
  const exportedAt = (date || new Date()).toISOString();
  return {
    app: APP_CONFIG.backupApp,
    schema: APP_CONFIG.backupSchema,
    appVersion: APP_CONFIG.version,
    exportedAt: exportedAt,
    preferences: { language: language },
    circles: circles.map(function (circle) {
      return {
        id: circle.id,
        lat: circle.lat,
        lng: circle.lng,
        radius: circle.radius,
        color: circle.color,
        enabled: circle.enabled !== false,
      };
    }),
  };
}

export function backupFilename(date) {
  const d = date || new Date();
  const pad = function (value, length) {
    return String(value).padStart(length, '0');
  };
  return (
    'reverse-geocache-helper-backup-' +
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1, 2) +
    '-' +
    pad(d.getDate(), 2) +
    '.json'
  );
}

export function mergeCircleLists(existing, imported, makeId) {
  const result = existing.slice();
  const seenIds = new Set(
    existing.map(function (circle) {
      return circle.id;
    })
  );
  const seenShapes = new Set(
    existing.map(function (circle) {
      return shapeKey(circle);
    })
  );
  let added = 0;
  let duplicates = 0;

  imported.forEach(function (raw) {
    const id = raw.id || makeId();
    const candidate = {
      id: id,
      lat: raw.lat,
      lng: raw.lng,
      radius: raw.radius,
      color: raw.color,
      enabled: raw.enabled !== false,
    };
    const shape = shapeKey(candidate);
    if (seenIds.has(candidate.id) || seenShapes.has(shape)) {
      duplicates += 1;
      return;
    }
    seenIds.add(candidate.id);
    seenShapes.add(shape);
    result.push(candidate);
    added += 1;
  });

  return { circles: result, added: added, duplicates: duplicates };
}

function shapeKey(circle) {
  return [
    Number(circle.lat).toFixed(6),
    Number(circle.lng).toFixed(6),
    Number(circle.radius).toFixed(3),
    circle.color,
    circle.enabled === false ? '0' : '1',
  ].join('|');
}

export function backupFingerprint(circles, language) {
  const payload = JSON.stringify({
    language: language,
    circles: circles.map(function (circle) {
      return [
        circle.id || '',
        circle.lat,
        circle.lng,
        circle.radius,
        circle.color,
        circle.enabled !== false,
      ];
    }),
  });
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

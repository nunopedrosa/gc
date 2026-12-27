/**
 * Pure geospatial helpers for the Reverse Geocache Helper.
 *
 * Coordinate parsing accepts decimal degrees (DD), degrees decimal minutes
 * (DMM) and degrees/minutes/seconds (DMS), with optional hemispheres and
 * common separators. The solver fits a point to a set of distance circles
 * using a damped Gauss-Newton (Levenberg-Marquardt) least-squares fit.
 */

const R_EARTH = 6371008.8; // mean Earth radius in metres
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function makeError(code, message, params) {
  const error = new Error(message);
  error.code = code;
  if (params) error.params = params;
  return error;
}

function fail(code, message, params) {
  throw makeError(code, message, params);
}

function entryError(index, error) {
  const wrapped = makeError(
    'entry',
    `Entry ${index + 1}: ${error.message}`,
    { index: index + 1, inner: error }
  );
  return wrapped;
}

export function normalizeCoordinateText(input) {
  return String(input)
    .replace(/[\u2212\u2013\u2014\u2010\u2011]/g, '-')
    .replace(/[º˚]/g, '°')
    .replace(/[’‘′]/g, "'")
    .replace(/[”“″]/g, '"')
    .replace(/\u00a0/g, ' ')
    .trim();
}

function stripLabels(text) {
  return text
    .replace(/\b(latitude|longitude|lat|lng|lon)\b\s*[:=]?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pad(value, length) {
  return String(value).padStart(length, '0');
}

export function trimFixed(value, digits) {
  let s = Number(value).toFixed(digits);
  if (s.includes('.')) {
    s = s.replace(/0+$/, '').replace(/\.$/, '');
  }
  return s === '-0' ? '0' : s;
}

function parseDegreesComponent(raw, options = {}) {
  const { hemi = null, axis = null } = options;
  let text = normalizeCoordinateText(raw);
  text = stripLabels(text);
  text = text.replace(/^[(\[]+|[)\]]+$/g, '').trim();
  if (!text) fail('missingValue', 'Missing coordinate value');
  if (/[a-z]/i.test(text)) {
    fail('unexpectedText', `Unexpected text in coordinate "${String(raw).trim()}"`, {
      raw: String(raw).trim(),
    });
  }
  if (!/^[\s\d.,'"°+\-]+$/.test(text)) {
    fail('invalidCharacters', `Invalid characters in coordinate "${String(raw).trim()}"`, {
      raw: String(raw).trim(),
    });
  }
  if ((text.match(/-/g) || []).length > 1) {
    fail('invalidMinus', 'Invalid minus sign in coordinate');
  }

  const numberStrings = text.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g);
  if (!numberStrings || numberStrings.length === 0) {
    fail('missingValue', 'Missing coordinate value');
  }
  if (numberStrings.length > 3) {
    fail('tooManyNumbers', 'Too many numbers in coordinate');
  }

  const nums = numberStrings.map((s) => Number(s));
  if (nums.some((n) => !Number.isFinite(n))) {
    fail('invalidNumber', 'Invalid number in coordinate');
  }
  if (nums.slice(1).some((n) => n < 0)) {
    fail('negativeMinutes', 'Minutes and seconds cannot be negative');
  }

  const deg = nums[0];
  const min = nums[1] ?? 0;
  const sec = nums[2] ?? 0;
  if (min >= 60 || sec >= 60) {
    fail('minutesRange', 'Minutes and seconds must be less than 60');
  }

  let sign = 1;
  if (nums[0] < 0 || text.includes('-')) sign = -1;

  let finalHemi = null;
  if (hemi) {
    finalHemi = hemi.toUpperCase();
    if (!'NSEW'.includes(finalHemi)) {
      fail('invalidHemisphere', 'Invalid hemisphere');
    }
    if (sign === -1) {
      fail('hemisphereConflict', 'Hemisphere conflicts with a negative sign');
    }
    sign = finalHemi === 'S' || finalHemi === 'W' ? -1 : 1;
  }

  const value = sign * (Math.abs(deg) + min / 60 + sec / 3600);
  const hemiAxis = finalHemi ? ('NS'.includes(finalHemi) ? 'lat' : 'lng') : null;
  if (axis && hemiAxis && axis !== hemiAxis) {
    if (axis === 'lat') {
      fail('expectedLat', `Expected a latitude, got hemisphere ${finalHemi}`, {
        hemi: finalHemi,
      });
    }
    fail('expectedLng', `Expected a longitude, got hemisphere ${finalHemi}`, {
      hemi: finalHemi,
    });
  }
  const finalAxis = axis || hemiAxis;
  if (finalAxis === 'lat' && Math.abs(value) > 90) {
    fail('latRange', 'Latitude must be between -90 and 90');
  }
  if (finalAxis === 'lng' && Math.abs(value) > 180) {
    fail('lngRange', 'Longitude must be between -180 and 180');
  }

  return { value, axis: finalAxis };
}

export function parseAxisValue(text, axis) {
  let s = stripLabels(normalizeCoordinateText(text));
  let hemi = null;
  let m = s.match(/^([NSEW])\s*(.+)$/i);
  if (m) {
    hemi = m[1];
    s = m[2];
  } else {
    m = s.match(/^(.+?)\s*([NSEW])$/i);
    if (m) {
      hemi = m[2];
      s = m[1];
    }
  }
  return parseDegreesComponent(s, { axis, hemi }).value;
}

/**
 * Parse a coordinate pair in a variety of common formats.
 * @returns {{lat: number, lng: number}}
 */
export function parseCoordinate(input) {
  if (typeof input !== 'string') {
    fail('mustBeText', 'Coordinates must be text');
  }
  let s = normalizeCoordinateText(input);
  if (!s) fail('enterCoordinates', 'Enter coordinates');
  s = stripLabels(s);
  s = s.replace(/^[(\[]+|[)\]]+$/g, '').trim();
  if (!s) fail('enterCoordinates', 'Enter coordinates');

  const hemiMatches = [...s.matchAll(/[NSEW]/gi)];

  if (hemiMatches.length === 0) {
    const parts = s.split(/[,;]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      return {
        lat: parseDegreesComponent(parts[0], { axis: 'lat' }).value,
        lng: parseDegreesComponent(parts[1], { axis: 'lng' }).value,
      };
    }
    if (parts.length > 2) fail('couldNotParse', 'Could not parse coordinates');

    if (!/^[\s\d.,'"°+\-]+$/.test(s)) {
      fail('couldNotParse', 'Could not parse coordinates');
    }
    const nums = s.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g) || [];
    if (nums.length === 2) {
      return {
        lat: parseDegreesComponent(nums[0], { axis: 'lat' }).value,
        lng: parseDegreesComponent(nums[1], { axis: 'lng' }).value,
      };
    }
    if (nums.length === 4 || nums.length === 6) {
      const half = nums.length / 2;
      return {
        lat: parseDegreesComponent(nums.slice(0, half).join(' '), { axis: 'lat' }).value,
        lng: parseDegreesComponent(nums.slice(half).join(' '), { axis: 'lng' }).value,
      };
    }
    fail('couldNotParse', 'Could not parse coordinates');
  }

  if (hemiMatches.length !== 2) {
    fail('couldNotParse', 'Could not parse coordinates');
  }

  const assign = (rawA, hemiA, rawB, hemiB) => {
    const a = parseDegreesComponent(rawA, { hemi: hemiA });
    const b = parseDegreesComponent(rawB, { hemi: hemiB });
    if (a.axis === b.axis) {
      fail('expectedOneLatLng', 'Expected one latitude and one longitude');
    }
    return a.axis === 'lat'
      ? { lat: a.value, lng: b.value }
      : { lat: b.value, lng: a.value };
  };

  // Prefix hemispheres: "N43 23.820 W003 58.011"
  let m = s.match(/^([NSEW])\s*(.+?)\s*[,;]?\s*([NSEW])\s*(.+)$/i);
  if (m) {
    return assign(m[2], m[1], m[4], m[3]);
  }

  // Suffix hemispheres: "43.397N 3.96685W" or "43 23.820 N, 3 58.011 W"
  m = s.match(/^(.+?)\s*([NSEW])\s*[,;]?\s*(.+?)\s*([NSEW])$/i);
  if (m) {
    return assign(m[1], m[2], m[3], m[4]);
  }

  // Mixed prefix/suffix layout, e.g. "N43 23.820 3 58.011 W"
  const clean = s.replace(/[NSEW]/gi, ' ');
  if (/^[\s\d.,'"°+\-]+$/.test(clean)) {
    const nums = clean.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)/g) || [];
    if (nums.length === 2 || nums.length === 4 || nums.length === 6) {
      const half = nums.length / 2;
      const [h1, h2] = hemiMatches.map((x) => x[0]);
      return assign(
        nums.slice(0, half).join(' '),
        h1,
        nums.slice(half).join(' '),
        h2
      );
    }
  }

  fail('couldNotParse', 'Could not parse coordinates');
}

export function isValidLatLng(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function toDMM(value, isLat) {
  const hemi = isLat ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E');
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  let minutes = Math.round(((abs - deg) * 60) * 1000) / 1000;
  if (minutes >= 60) {
    deg += 1;
    minutes = 0;
  }
  const degPad = pad(deg, isLat ? 2 : 3);
  return `${hemi}${degPad} ${minutes.toFixed(3).padStart(6, '0')}`;
}

export function formatDMM(lat, lng) {
  if (!isValidLatLng(lat, lng)) return '';
  return `${toDMM(lat, true)} ${toDMM(lng, false)}`;
}

function toDMS(value, isLat) {
  const hemi = isLat ? (value < 0 ? 'S' : 'N') : (value < 0 ? 'W' : 'E');
  const abs = Math.abs(value);
  let deg = Math.floor(abs);
  let minuteFloat = (abs - deg) * 60;
  let min = Math.floor(minuteFloat);
  let sec = Math.round((minuteFloat - min) * 60 * 10) / 10;
  if (sec >= 60) {
    sec = 0;
    min += 1;
  }
  if (min >= 60) {
    min = 0;
    deg += 1;
  }
  const degPad = pad(deg, isLat ? 2 : 3);
  const secFixed = sec.toFixed(1);
  const [secInt, secFrac] = secFixed.split('.');
  return `${hemi}${degPad}°${pad(min, 2)}'${pad(secInt, 2)}.${secFrac}"`;
}

export function formatDMS(lat, lng) {
  if (!isValidLatLng(lat, lng)) return '';
  return `${toDMS(lat, true)} ${toDMS(lng, false)}`;
}

export function formatDecimal(lat, lng, precision = 6) {
  if (!isValidLatLng(lat, lng)) return '';
  return `${trimFixed(lat, precision)}, ${trimFixed(lng, precision)}`;
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * D2R;
  const dLng = (lng2 - lng1) * D2R;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

/* ------------------------------------------------------------------ */
/* Distance-circle fitting                                             */
/* ------------------------------------------------------------------ */

function sumSqCost(circles, x, y) {
  let total = 0;
  for (const c of circles) {
    const d = Math.hypot(x - c.x, y - c.y) - c.r;
    total += d * d;
  }
  return total;
}

function circleIntersections(c1, c2) {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-9) return [];
  if (d > c1.r + c2.r + 1e-9) return [];
  if (d < Math.abs(c1.r - c2.r) - 1e-9) return [];

  const a = (c1.r * c1.r - c2.r * c2.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, c1.r * c1.r - a * a));
  const ux = dx / d;
  const uy = dy / d;
  const px = c1.x + a * ux;
  const py = c1.y + a * uy;
  if (h < 1e-9) return [{ x: px, y: py }];
  return [
    { x: px - h * uy, y: py + h * ux },
    { x: px + h * uy, y: py - h * ux },
  ];
}

function solveLM(circles, startX, startY) {
  let x = startX;
  let y = startY;
  let lambda = 1e-3;
  let cost = sumSqCost(circles, x, y);
  if (!Number.isFinite(cost)) return null;

  for (let iter = 0; iter < 200; iter++) {
    let h00 = 0;
    let h01 = 0;
    let h11 = 0;
    let g0 = 0;
    let g1 = 0;

    for (const c of circles) {
      const dx = x - c.x;
      const dy = y - c.y;
      const d = Math.hypot(dx, dy);
      const residual = d - c.r;
      let jx;
      let jy;
      if (d < 1e-9) {
        // Any direction increases distance from the centre; pick one.
        jx = 1;
        jy = 0;
      } else {
        jx = dx / d;
        jy = dy / d;
      }
      h00 += jx * jx;
      h01 += jx * jy;
      h11 += jy * jy;
      g0 += jx * residual;
      g1 += jy * residual;
    }

    const a = h00 + lambda;
    const b = h01;
    const c = h11 + lambda;
    const det = a * c - b * b;
    if (det <= 1e-18) {
      lambda *= 10;
      if (lambda > 1e12) break;
      continue;
    }

    const stepX = (-g0 * c + b * g1) / det;
    const stepY = (-a * g1 + b * g0) / det;
    const nextX = x + stepX;
    const nextY = y + stepY;
    const nextCost = sumSqCost(circles, nextX, nextY);

    if (nextCost < cost) {
      const improvement = cost - nextCost;
      x = nextX;
      y = nextY;
      cost = nextCost;
      lambda = Math.max(lambda * 0.3, 1e-12);
      if (Math.hypot(stepX, stepY) < 1e-8 || improvement < 1e-12) break;
    } else {
      lambda *= 10;
      if (lambda > 1e12) break;
    }
  }

  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/**
 * Fit a point to a collection of circles `{lat, lng, radius}` (radius in m).
 * Returns the lowest-residual local minimum plus any other nearby minima
 * (useful when two circles intersect in two places).
 *
 * @returns {null | {
 *   lat: number, lng: number, rms: number, maxError: number,
 *   residuals: Array<{distance: number, error: number}>,
 *   alternatives: Array<{lat: number, lng: number, rms: number, maxError: number,
 *                        residuals: Array<{distance: number, error: number}>}>
 * }}
 */
function createProjection(lat0, lng0) {
  const mPerDegLat = R_EARTH * D2R;
  const mPerDegLng = mPerDegLat * Math.max(Math.cos(lat0 * D2R), 1e-6);
  return {
    project(lat, lng) {
      return {
        x: (lng - lng0) * mPerDegLng,
        y: (lat - lat0) * mPerDegLat,
      };
    },
    unproject(x, y) {
      return {
        lat: lat0 + y / mPerDegLat,
        lng: lng0 + x / mPerDegLng,
      };
    },
  };
}

function geodesicCost(circles, lat, lng) {
  let total = 0;
  for (const c of circles) {
    const e = haversineMeters(lat, lng, c.lat, c.lng) - c.radius;
    total += e * e;
  }
  return total;
}

/**
 * Polish a local-plane solution against true haversine distances so the
 * fitted point is not biased by the local projection's curvature error.
 */
function refineGeodesic(circles, startLat, startLng) {
  let lat = startLat;
  let lng = startLng;
  let cost = geodesicCost(circles, lat, lng);
  let lambda = 1e-6;

  for (let iter = 0; iter < 80; iter++) {
    const mPerDegLat = R_EARTH * D2R;
    const mPerDegLng = mPerDegLat * Math.max(Math.cos(lat * D2R), 1e-6);
    let h00 = 0;
    let h01 = 0;
    let h11 = 0;
    let g0 = 0;
    let g1 = 0;

    for (const c of circles) {
      const d = haversineMeters(lat, lng, c.lat, c.lng);
      const residual = d - c.radius;
      let jEast;
      let jNorth;
      if (d < 1e-9) {
        jEast = -1;
        jNorth = 0;
      } else {
        const phi1 = lat * D2R;
        const phi2 = c.lat * D2R;
        const dLng = (c.lng - lng) * D2R;
        const y = Math.sin(dLng) * Math.cos(phi2);
        const x =
          Math.cos(phi1) * Math.sin(phi2) -
          Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLng);
        const bearing = Math.atan2(y, x);
        jEast = -Math.sin(bearing);
        jNorth = -Math.cos(bearing);
      }
      h00 += jEast * jEast;
      h01 += jEast * jNorth;
      h11 += jNorth * jNorth;
      g0 += jEast * residual;
      g1 += jNorth * residual;
    }

    const a = h00 + lambda;
    const b = h01;
    const c = h11 + lambda;
    const det = a * c - b * b;
    if (det <= 1e-18) {
      lambda *= 10;
      if (lambda > 1e12) break;
      continue;
    }
    const stepEast = (-g0 * c + b * g1) / det;
    const stepNorth = (-a * g1 + b * g0) / det;
    const nextLat = lat + stepNorth / mPerDegLat;
    const nextLng = lng + stepEast / mPerDegLng;
    const nextCost = geodesicCost(circles, nextLat, nextLng);

    if (nextCost < cost) {
      const improvement = cost - nextCost;
      const step = Math.hypot(stepEast, stepNorth);
      lat = nextLat;
      lng = nextLng;
      cost = nextCost;
      lambda = Math.max(lambda * 0.3, 1e-12);
      if (step < 1e-6 || improvement < 1e-14) break;
    } else {
      lambda *= 10;
      if (lambda > 1e12) break;
    }
  }
  return { lat, lng };
}

function refineFromLatLng(circles, startLat, startLng) {
  const projection = createProjection(startLat, startLng);
  const planar = circles.map((c) => {
    const p = projection.project(c.lat, c.lng);
    return { x: p.x, y: p.y, r: c.radius };
  });
  const fitted = solveLM(planar, 0, 0);
  let lat = startLat;
  let lng = startLng;
  if (fitted) {
    const next = projection.unproject(fitted.x, fitted.y);
    lat = next.lat;
    lng = next.lng;
  }
  return refineGeodesic(circles, lat, lng);
}

export function solveCircles(circles) {
  if (!Array.isArray(circles)) {
    throw new TypeError('circles must be an array');
  }
  const valid = circles.filter(
    (c) =>
      c &&
      Number.isFinite(c.lat) &&
      Number.isFinite(c.lng) &&
      Number.isFinite(c.radius) &&
      c.radius > 0 &&
      isValidLatLng(c.lat, c.lng)
  );
  if (valid.length < 2) return null;

  const lat0 = valid.reduce((sum, c) => sum + c.lat, 0) / valid.length;
  const lng0 = valid.reduce((sum, c) => sum + c.lng, 0) / valid.length;
  const projection = createProjection(lat0, lng0);
  const planar = valid.map((c) => {
    const p = projection.project(c.lat, c.lng);
    return { x: p.x, y: p.y, r: c.radius };
  });

  const cx = planar.reduce((sum, p) => sum + p.x, 0) / planar.length;
  const cy = planar.reduce((sum, p) => sum + p.y, 0) / planar.length;

  // Seeds: centroid (the old tool's estimate), small offsets so a seed
  // exactly on a circle centre can still move radially, and pairwise
  // circle intersections.
  const seeds = [
    { x: cx, y: cy },
    { x: cx + 1, y: cy },
    { x: cx - 1, y: cy },
    { x: cx, y: cy + 1 },
    { x: cx, y: cy - 1 },
  ];
  for (let i = 0; i < planar.length; i++) {
    for (let j = i + 1; j < planar.length; j++) {
      for (const point of circleIntersections(planar[i], planar[j])) {
        seeds.push(point);
      }
    }
  }

  const build = (lat, lng) => {
    const residuals = valid.map((c) => {
      const distance = haversineMeters(lat, lng, c.lat, c.lng);
      return { distance, error: distance - c.radius };
    });
    const rms = Math.sqrt(
      residuals.reduce((sum, r) => sum + r.error * r.error, 0) /
        residuals.length
    );
    const maxError = Math.max(...residuals.map((r) => Math.abs(r.error)));
    return { lat, lng, rms, maxError, residuals };
  };

  const candidates = [];
  for (const seed of seeds) {
    const start = projection.unproject(seed.x, seed.y);
    const fitted = refineFromLatLng(valid, start.lat, start.lng);
    const candidate = build(fitted.lat, fitted.lng);
    if (!Number.isFinite(candidate.rms)) continue;
    const existing = candidates.find(
      (pt) => haversineMeters(pt.lat, pt.lng, candidate.lat, candidate.lng) < 2
    );
    if (existing) {
      if (candidate.rms < existing.rms) {
        Object.assign(existing, candidate);
      }
    } else {
      candidates.push(candidate);
    }
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => a.rms - b.rms);

  const primary = candidates[0];
  const alternatives = [];
  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.rms <= primary.rms * 2 + 10) {
      alternatives.push(candidate);
    }
  }
  primary.alternatives = alternatives.slice(0, 3);
  return primary;
}

/* ------------------------------------------------------------------ */
/* Circle list text format (compatible with x.gcx.me)                  */
/* ------------------------------------------------------------------ */

export function serializeCircles(circles) {
  return circles
    .map(
      (c) =>
        `${trimFixed(c.lat, 6)},${trimFixed(c.lng, 6)},${trimFixed(c.radius, 3)};`
    )
    .join('\n');
}

export function parseCirclesText(text) {
  const entries = String(text)
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = [];
  entries.forEach((entry, index) => {
    const parts = entry.split(',').map((s) => s.trim());
    if (parts.length !== 3) {
      throw entryError(
        index,
        makeError('circleExpected', 'expected "lat,lng,radius"')
      );
    }
    let lat;
    let lng;
    try {
      lat = parseAxisValue(parts[0], 'lat');
      lng = parseAxisValue(parts[1], 'lng');
    } catch (err) {
      throw entryError(
        index,
        err && err.code
          ? err
          : makeError('couldNotParse', err && err.message ? err.message : 'Could not parse coordinates')
      );
    }
    const rText = parts[2].replace(/\s+/g, '');
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(rText)) {
      throw entryError(
        index,
        makeError('circleInvalidRadius', `invalid radius "${parts[2]}"`, {
          value: parts[2],
        })
      );
    }
    const radius = Number(rText);
    if (!Number.isFinite(radius) || radius <= 0) {
      throw entryError(
        index,
        makeError('circleRadiusPositive', 'radius must be greater than 0')
      );
    }
    out.push({ lat, lng, radius });
  });
  return out;
}

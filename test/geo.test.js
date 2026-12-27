import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatDMM,
  formatDMS,
  formatDecimal,
  haversineMeters,
  parseCirclesText,
  parseCoordinate,
  serializeCircles,
  solveCircles,
} from '../src/geo.js';

function close(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message ?? 'value'}: expected ${expected} ± ${tolerance}, got ${actual}`
  );
}

test('parses decimal coordinates with comma, whitespace and labels', () => {
  assert.deepEqual(parseCoordinate('43.397, -3.96685'), {
    lat: 43.397,
    lng: -3.96685,
  });
  assert.deepEqual(parseCoordinate('43.397 -3.96685'), {
    lat: 43.397,
    lng: -3.96685,
  });
  assert.deepEqual(parseCoordinate('lat: 43.397, lng: -3.96685'), {
    lat: 43.397,
    lng: -3.96685,
  });
  assert.deepEqual(parseCoordinate('(43.397, -3.96685)'), {
    lat: 43.397,
    lng: -3.96685,
  });
  assert.deepEqual(parseCoordinate('43.397, \u22123.96685'), {
    lat: 43.397,
    lng: -3.96685,
  });
});

test('parses DMM with prefix or suffix hemispheres', () => {
  const parsed = parseCoordinate('N43 23.820 W003 58.011');
  close(parsed.lat, 43.397, 1e-9, 'lat');
  close(parsed.lng, -3.96685, 1e-9, 'lng');

  const original = parseCoordinate('N43 23.820 W03 58.011');
  close(original.lat, 43.397, 1e-9, 'lat');
  close(original.lng, -3.96685, 1e-9, 'lng');

  const suffix = parseCoordinate('43 23.820 N, 3 58.011 W');
  close(suffix.lat, 43.397, 1e-9, 'lat');
  close(suffix.lng, -3.96685, 1e-9, 'lng');

  const compact = parseCoordinate('N43°23.820\' W003°58.011\'');
  close(compact.lat, 43.397, 1e-9, 'lat');
  close(compact.lng, -3.96685, 1e-9, 'lng');
});

test('parses DMS and swapped axis order', () => {
  const parsed = parseCoordinate('N 43° 23\' 49.2" W 003° 58\' 0.66"');
  close(parsed.lat, 43.397, 1e-9, 'lat');
  close(parsed.lng, -3.96685, 1e-9, 'lng');

  const swapped = parseCoordinate('W003 58.011 N43 23.820');
  close(swapped.lat, 43.397, 1e-9, 'lat');
  close(swapped.lng, -3.96685, 1e-9, 'lng');

  const suffixDms = parseCoordinate('43°23\'49.2"N 3°58\'0.66"W');
  close(suffixDms.lat, 43.397, 1e-9, 'lat');
  close(suffixDms.lng, -3.96685, 1e-9, 'lng');
});

test('parses mixed prefix/suffix hemisphere layout', () => {
  const parsed = parseCoordinate('N43 23.820 3 58.011 W');
  close(parsed.lat, 43.397, 1e-9, 'lat');
  close(parsed.lng, -3.96685, 1e-9, 'lng');
});

test('parses hemisphere-less DMM and DMS', () => {
  const dmm = parseCoordinate('43 23.820, 3 58.011');
  close(dmm.lat, 43.397, 1e-9, 'lat');
  close(dmm.lng, 3.96685, 1e-9, 'lng');

  const dms = parseCoordinate('43 23 49.2 3 58 0.66');
  close(dms.lat, 43.397, 1e-9, 'lat');
  close(dms.lng, 3.96685, 1e-6, 'lng');
});

test('rejects invalid coordinates', () => {
  assert.throws(() => parseCoordinate(''));
  assert.throws(() => parseCoordinate('hello'));
  assert.throws(() => parseCoordinate('91, 0'));
  assert.throws(() => parseCoordinate('0, 181'));
  assert.throws(() => parseCoordinate('N43 60.000 W3 10.000'));
  assert.throws(() => parseCoordinate('N43 23.820'));
  assert.throws(() => parseCoordinate('N43 23.820 N3 58.011'));
  assert.throws(() => parseCoordinate('N-43 23.820 W3 58.011'));
});

test('formats DD, DMM and DMS', () => {
  assert.equal(formatDMM(43.397, -3.96685), 'N43 23.820 W003 58.011');
  assert.equal(formatDMS(43.397, -3.96685), 'N43°23\'49.2" W003°58\'00.7"');
  assert.equal(formatDecimal(43.397, -3.96685), '43.397, -3.96685');
  assert.equal(formatDMM(-33.8688, 151.2093), 'S33 52.128 E151 12.558');
  assert.equal(formatDMM(0, 0), 'N00 00.000 E000 00.000');
  assert.equal(formatDecimal(-0.0000001, 0.0000001), '0, 0');
});

test('DMM rounding carries into degrees', () => {
  assert.equal(formatDMM(43.9999999, -3.9999999), 'N44 00.000 W004 00.000');
});

test('formatted coordinate strings parse back to the same point', () => {
  const lat = -33.8688;
  const lng = 151.2093;
  const fromDmm = parseCoordinate(formatDMM(lat, lng));
  close(fromDmm.lat, lat, 1e-6, 'DMM lat');
  close(fromDmm.lng, lng, 1e-6, 'DMM lng');
  const fromDms = parseCoordinate(formatDMS(lat, lng));
  close(fromDms.lat, lat, 1e-5, 'DMS lat');
  close(fromDms.lng, lng, 1e-5, 'DMS lng');
});

test('haversine distance is accurate for a known pair', () => {
  // ~111.195 km per degree of latitude
  close(haversineMeters(0, 0, 1, 0), 111194.9, 10, 'one degree latitude');
  close(haversineMeters(43.397, -3.96685, 43.397, -3.96685), 0, 1e-9, 'same point');
});

test('circle text serialization and parsing round-trip, including DMM', () => {
  const circles = [
    { lat: 43.397, lng: -3.96685, radius: 500 },
    { lat: 43.401234, lng: -3.96, radius: 125.5 },
  ];
  const text = serializeCircles(circles);
  assert.equal(text, '43.397,-3.96685,500;\n43.401234,-3.96,125.5;');
  assert.deepEqual(parseCirclesText(text), circles);

  const legacy =
    'N43 23.820,W03 58.011,500; 43.401234,-3.96,125.5;\n43.397,-3.96685,100';
  const parsed = parseCirclesText(legacy);
  assert.equal(parsed.length, 3);
  close(parsed[0].lat, 43.397, 1e-9, 'legacy lat');
  close(parsed[0].lng, -3.96685, 1e-9, 'legacy lng');
  assert.equal(parsed[0].radius, 500);
  assert.deepEqual(parsed[1], { lat: 43.401234, lng: -3.96, radius: 125.5 });
});

test('circle text parser reports useful errors', () => {
  assert.throws(() => parseCirclesText('43.397,-3.96685'), /expected/);
  assert.throws(() => parseCirclesText('43.397,-3.96685,0'), /radius/);
  assert.throws(() => parseCirclesText('bad,-3.96685,50'), /Entry 1/);
  assert.deepEqual(parseCirclesText('  ; \n '), []);
});

test('solves exact intersecting circles', () => {
  const truth = { lat: 43.397, lng: -3.96685 };
  const specs = [
    [43.4, -3.97],
    [43.392, -3.955],
    [43.405, -3.95],
    [43.389, -3.978],
  ];
  const circles = specs.map(([lat, lng]) => ({
    lat,
    lng,
    radius: haversineMeters(truth.lat, truth.lng, lat, lng),
  }));
  const result = solveCircles(circles);
  assert.ok(result);
  close(result.lat, truth.lat, 1e-7, 'lat');
  close(result.lng, truth.lng, 1e-7, 'lng');
  assert.ok(result.rms < 0.01, `rms was ${result.rms}`);
  assert.equal(result.residuals.length, 4);
  for (const r of result.residuals) {
    assert.ok(Math.abs(r.error) < 0.01);
  }
});

test('solves noisy circles and evaluates residuals', () => {
  const truth = { lat: 48.8584, lng: 2.2945 };
  const offsets = [
    [48.87, 2.28, 2],
    [48.85, 2.31, -2],
    [48.84, 2.29, 1],
    [48.875, 2.305, -1],
  ];
  const circles = offsets.map(([lat, lng, noise]) => ({
    lat,
    lng,
    radius: haversineMeters(truth.lat, truth.lng, lat, lng) + noise,
  }));
  const result = solveCircles(circles);
  assert.ok(result);
  assert.ok(haversineMeters(result.lat, result.lng, truth.lat, truth.lng) < 10);
  assert.ok(result.rms > 0 && result.maxError >= result.rms / 2);
  assert.equal(result.residuals.length, 4);
});

test('returns two distinct alternatives for two intersecting circles', () => {
  const truth1 = { lat: 43.397, lng: -3.96685 };
  const truth2 = { lat: 43.41, lng: -3.95 };
  const c1 = { lat: 43.4, lng: -3.97 };
  const c2 = { lat: 43.405, lng: -3.945 };
  const circles = [
    { ...c1, radius: haversineMeters(truth1.lat, truth1.lng, c1.lat, c1.lng) },
    { ...c2, radius: haversineMeters(truth1.lat, truth1.lng, c2.lat, c2.lng) },
  ];
  // Use radii that create two clearly distinct intersections.
  const d = haversineMeters(c1.lat, c1.lng, c2.lat, c2.lng);
  circles[0].radius = d * 0.7;
  circles[1].radius = d * 0.7;
  const result = solveCircles(circles);
  assert.ok(result);
  const all = [result, ...result.alternatives];
  assert.equal(all.length, 2);
  const separation = haversineMeters(
    all[0].lat,
    all[0].lng,
    all[1].lat,
    all[1].lng
  );
  assert.ok(separation > 100, `solutions too close: ${separation}`);
  assert.ok(result.rms < 0.1);
  assert.ok(result.alternatives[0].rms < 0.1);
});

test('handles non-intersecting two-circle case with a least-squares fit', () => {
  const circles = [
    { lat: 0, lng: 0, radius: 500 },
    { lat: 0, lng: 0.01, radius: 500 },
  ];
  const result = solveCircles(circles);
  assert.ok(result);
  // The circles are ~1112 m apart with radius 500 m: the least-squares
  // point is the midpoint between the centres.
  close(result.lat, 0, 1e-6, 'lat');
  close(result.lng, 0.005, 1e-4, 'lng');
  close(result.rms, 56.1, 0.5, 'rms');
  close(result.maxError, 56.1, 0.5, 'max error');
});

test('handles co-located circles and degenerate inputs', () => {
  assert.equal(solveCircles([]), null);
  assert.equal(solveCircles([{ lat: 0, lng: 0, radius: 100 }]), null);
  const concentric = solveCircles([
    { lat: 0, lng: 0, radius: 100 },
    { lat: 0, lng: 0, radius: 100 },
  ]);
  assert.ok(concentric);
  const dist = haversineMeters(0, 0, concentric.lat, concentric.lng);
  close(dist, 100, 0.5, 'distance from centre');
});

test('ignores invalid circles in solver', () => {
  const result = solveCircles([
    { lat: 0, lng: 0, radius: 500 },
    { lat: 0, lng: 0.005, radius: 500 },
    { lat: 0, lng: 0.01, radius: -5 },
    { lat: NaN, lng: 2, radius: 100 },
  ]);
  assert.ok(result);
  assert.equal(result.residuals.length, 2);
});

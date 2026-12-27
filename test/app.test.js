import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_CONFIG, PALETTE } from '../src/config.js';
import {
  backupFilename,
  backupFingerprint,
  createBackup,
  mergeCircleLists,
  validateBackup,
} from '../src/backup.js';
import {
  catalogueKeys,
  chooseLanguage,
  isSupportedLanguage,
  messageForTest,
  setLanguage,
  t,
} from '../src/i18n.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sampleCircles() {
  return [
    {
      id: 'a',
      lat: 43.397,
      lng: -3.96685,
      radius: 500,
      color: PALETTE[0],
      enabled: true,
    },
    {
      id: 'b',
      lat: 43.401,
      lng: -3.96,
      radius: 250.5,
      color: PALETTE[1],
      enabled: false,
    },
  ];
}

test('language preference selection follows saved, browser order, then English', () => {
  assert.equal(chooseLanguage('pt-PT', ['en-US']), 'pt-PT');
  assert.equal(chooseLanguage('en', ['pt-PT']), 'en');
  assert.equal(chooseLanguage(null, ['fr-FR', 'pt-BR', 'en-US']), 'pt-PT');
  assert.equal(chooseLanguage(null, ['fr-FR', 'en-GB']), 'en');
  assert.equal(chooseLanguage(null, ['de-DE']), 'en');
  assert.equal(chooseLanguage('bad', ['pt']), 'pt-PT');
  assert.equal(isSupportedLanguage('pt-PT'), true);
  assert.equal(isSupportedLanguage('pt'), false);
});

test('English and European Portuguese catalogues have identical keys', () => {
  const en = catalogueKeys('en');
  const pt = catalogueKeys('pt-PT');
  assert.deepEqual(en.slice().sort(), pt.slice().sort());
  for (const key of en) {
    assert.ok(messageForTest('en', key).trim(), `empty English key ${key}`);
    assert.ok(messageForTest('pt-PT', key).trim(), `empty pt-PT key ${key}`);
  }
});

test('all static translation keys exist and interpolation works', () => {
  const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
  const keys = new Set();
  const attrPattern = /data-i18n(?:-aria-label|-title|-placeholder)?="([^"]+)"/g;
  let match;
  while ((match = attrPattern.exec(indexHtml))) keys.add(match[1]);
  const callPattern = /\bt\('([^']+)'/g;
  while ((match = callPattern.exec(appJs))) keys.add(match[1]);
  const en = new Set(catalogueKeys('en'));
  const missing = [...keys].filter((key) => !en.has(key));
  assert.deepEqual(missing, []);

  setLanguage('pt-PT');
  assert.equal(
    t('circles.circle', { number: 2 }),
    'Círculo 2'
  );
  setLanguage('en');
  assert.equal(t('circles.circle', { number: 2 }), 'Circle 2');
});

test('backup create/validate round-trip preserves circles and preferences', () => {
  const circles = sampleCircles();
  const backup = createBackup(circles, 'pt-PT', new Date('2026-12-27T10:00:00Z'));
  assert.equal(backup.app, APP_CONFIG.backupApp);
  assert.equal(backup.schema, APP_CONFIG.backupSchema);
  assert.equal(backup.exportedAt, '2026-12-27T10:00:00.000Z');
  assert.deepEqual(backup.preferences, { language: 'pt-PT' });
  assert.deepEqual(backup.circles, circles);

  const validation = validateBackup(backup);
  assert.equal(validation.ok, true);
  assert.deepEqual(validation.backup.circles, circles);
  assert.deepEqual(validation.backup.preferences, { language: 'pt-PT' });
  assert.match(
    backupFilename(new Date(2026, 11, 27)),
    /^reverse-geocache-helper-backup-\d{4}-\d{2}-\d{2}\.json$/
  );
});

test('backup validation rejects invalid app, schema, circles and preferences', () => {
  assert.equal(validateBackup(null).ok, false);
  assert.equal(
    validateBackup({ app: 'wrong', schema: 1, circles: [] }).errors[0].code,
    'invalidApp'
  );
  assert.equal(
    validateBackup({
      app: APP_CONFIG.backupApp,
      schema: 99,
      circles: [],
    }).errors[0].code,
    'unsupportedSchema'
  );
  const badCircle = validateBackup({
    app: APP_CONFIG.backupApp,
    schema: 1,
    circles: [{ id: 'x', lat: 100, lng: 0, radius: 50, color: PALETTE[0] }],
  });
  assert.equal(badCircle.ok, false);
  assert.equal(badCircle.errors[0].code, 'circleError');
  assert.equal(badCircle.errors[0].inner.code, 'invalidLatLng');

  const duplicate = validateBackup({
    app: APP_CONFIG.backupApp,
    schema: 1,
    circles: [
      { id: 'dup', lat: 0, lng: 0, radius: 50, color: PALETTE[0] },
      { id: 'dup', lat: 1, lng: 1, radius: 50, color: PALETTE[1] },
    ],
  });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.errors[0].inner.code, 'duplicateId');

  const badPrefs = validateBackup({
    app: APP_CONFIG.backupApp,
    schema: 1,
    circles: [],
    preferences: { language: 'fr' },
  });
  assert.equal(badPrefs.ok, false);
  assert.equal(badPrefs.errors[0].code, 'invalidLanguage');

  const noPrefs = validateBackup({
    app: APP_CONFIG.backupApp,
    schema: 1,
    circles: [],
  });
  assert.equal(noPrefs.ok, true);
  assert.equal(noPrefs.backup.preferences, null);
});

test('merge import skips duplicates and preserves order and metadata', () => {
  const existing = sampleCircles();
  const imported = [
    {
      id: 'b',
      lat: 43.401,
      lng: -3.96,
      radius: 250.5,
      color: PALETTE[1],
      enabled: false,
    },
    {
      id: 'c',
      lat: 10,
      lng: 20,
      radius: 75,
      color: PALETTE[2],
      enabled: true,
    },
    {
      id: 'c2',
      lat: 10,
      lng: 20,
      radius: 75,
      color: PALETTE[2],
      enabled: true,
    },
  ];
  let idCounter = 0;
  const makeId = () => `generated-${(idCounter += 1)}`;
  const merged = mergeCircleLists(existing, imported, makeId);
  assert.equal(merged.added, 1);
  assert.equal(merged.duplicates, 2);
  assert.equal(merged.circles.length, 3);
  assert.deepEqual(merged.circles[2], {
    id: 'c',
    lat: 10,
    lng: 20,
    radius: 75,
    color: PALETTE[2],
    enabled: true,
  });
  const again = mergeCircleLists(merged.circles, imported, makeId);
  assert.equal(again.added, 0);
  assert.equal(again.duplicates, 3);
  assert.equal(again.circles.length, 3);
});

test('backup fingerprint changes when circles or language change', () => {
  const circles = sampleCircles();
  const fp1 = backupFingerprint(circles, 'en');
  const fp2 = backupFingerprint(circles, 'pt-PT');
  assert.notEqual(fp1, fp2);
  const changed = circles.map((circle) => ({ ...circle }));
  changed[0].radius += 1;
  assert.notEqual(fp1, backupFingerprint(changed, 'en'));
  assert.equal(fp1, backupFingerprint(sampleCircles(), 'en'));
});

test('version markers and deployment inventory stay synchronized', () => {
  const config = fs.readFileSync(path.join(root, 'src/config.js'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const deployFiles = fs
    .readFileSync(path.join(root, 'deploy-files.txt'), 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .sort();
  const profile = fs.readFileSync(
    path.join(root, 'scripts/deploy-profile.sh'),
    'utf8'
  );
  const publicFilesMatch = profile.match(/PUBLIC_FILES='([\s\S]*?)'/);
  assert.ok(publicFilesMatch);
  const profileFiles = publicFilesMatch[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .sort();
  assert.deepEqual(profileFiles, deployFiles);

  const version = APP_CONFIG.version;
  assert.match(config, new RegExp(`version: '${version.replace(/\./g, '\\.')}'`));
  assert.match(sw, new RegExp(`const VERSION = '${version.replace(/\./g, '\\.')}';`));
  assert.match(html, new RegExp(`data-version="${version.replace(/\./g, '\\.')}"`));

  for (const rel of deployFiles) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing deploy file ${rel}`);
  }
  for (const moduleFile of [
    'src/config.js',
    'src/i18n.js',
    'src/backup.js',
    'src/pwa.js',
  ]) {
    assert.ok(deployFiles.includes(moduleFile), `${moduleFile} not deployable`);
    assert.ok(sw.includes(`'${moduleFile}'`), `${moduleFile} not precached`);
  }
});

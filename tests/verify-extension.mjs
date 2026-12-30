import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');

function loadScript(relPath, sandbox) {
  const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  vm.runInContext(code, sandbox, { filename: relPath });
}

// 1. Validate Manifest & DNR JSON files
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.name, 'Demo - MovieBox Streaming');
for (const iconPath of Object.values(manifest.icons)) {
  assert.ok(fs.existsSync(path.join(ROOT, iconPath)), `Missing icon: ${iconPath}`);
}
const headerRules = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/headers.json'), 'utf8'));
const adblockRules = JSON.parse(fs.readFileSync(path.join(ROOT, 'rules/adblock.json'), 'utf8'));
assert.ok(Array.isArray(headerRules) && headerRules.length >= 4);
assert.ok(headerRules[0].action.responseHeaders?.some((h) => h.header === 'Access-Control-Expose-Headers'), 'Expected Access-Control-Expose-Headers rule for x-user');
const cdnRules = headerRules.filter((r) => /hakunaymatata|aoneroom/.test(r.condition?.urlFilter || ''));
assert.ok(cdnRules.length >= 2 && cdnRules.every((r) => r.condition.resourceTypes.includes('sub_frame')), 'Expected sub_frame DNR Referer rules for CDN downloads');
assert.ok(Array.isArray(adblockRules) && adblockRules.length >= 10);
const playerHtml = fs.readFileSync(path.join(ROOT, 'player/player.html'), 'utf8');
assert.ok(!/<video[^>]*\bcontrols\b/i.test(playerHtml), 'Must not use default browser <video controls>');
assert.ok(!/<select\b/i.test(playerHtml), 'Must not use default browser <select>');
console.log('[PASS] Manifest V3, icons, DNR rules (incl. x-user expose), and zero-default-controls UI validated.');

// 2. Load shared/storage.js & shared/api.js in a clean VM context
const sandbox = vm.createContext({
  globalThis: null,
  fetch,
  URL,
  URLSearchParams,
  AbortSignal,
  Intl,
  Date,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  JSON,
  Error,
  RegExp,
  encodeURIComponent,
  decodeURIComponent,
  unescape,
  parseInt,
  process,
  console,
});
sandbox.globalThis = sandbox;
loadScript('shared/storage.js', sandbox);
loadScript('shared/api.js', sandbox);

const Store = sandbox.MovieBoxStorage;
const API = sandbox.MovieBoxAPI;

// 3. Pure logic unit tests
assert.equal(Store.parseDetailPath('https://movieboxwatch.com/detail/harry-potter-oaDpJfMkMR6'), 'harry-potter-oaDpJfMkMR6');
assert.equal(Store.parseDetailPath('/movies/harry-potter-oaDpJfMkMR6?id=123'), 'harry-potter-oaDpJfMkMR6');
assert.equal(Store.parseDetailPath('harry-potter-oaDpJfMkMR6'), 'harry-potter-oaDpJfMkMR6');

assert.equal(API.md5Hex('hello'), '5d41402abc4b2a76b9719d911017c592');
assert.equal(API.isDecoyStream({ id: '1', resolutions: '', duration: 23, url: 'https://macdn.aoneroom.com/other/2026/10/10/x.mp4' }), true);
assert.equal(API.isDecoyStream({ id: '6584705120062560416', resolutions: '1080', duration: 3689, url: 'https://bcdnxw.hakunaymatata.com/resource/x.mp4' }), false);

const vtt = API.srtToVtt('1\r\n00:00:01,500 --> 00:00:03,200\r\nHello Khmer!\r\n');
assert.ok(vtt.startsWith('WEBVTT\n\n') && vtt.includes('00:00:01.500 --> 00:00:03.200'));
console.log('[PASS] Pure logic tests (parseDetailPath, md5Hex, isDecoyStream, srtToVtt).');

// 4. Live MovieBox API end-to-end verification (Harry Potter 2026)
const ping = await API.pingHealth();
assert.ok(ping.ok, `Ping failed: ${JSON.stringify(ping)}`);
console.log(`[PASS] Live API Ping: HTTP ${ping.status} (${ping.latencyMs}ms)`);

const detail = await API.getDetail('harry-potter-oaDpJfMkMR6');
assert.equal(detail.title, 'Harry Potter');
assert.equal(detail.isSeries, true);
assert.ok(detail.seasons.length >= 1 && detail.seasons[0].episodeCount >= 2);
console.log(`[PASS] Live Detail: ${detail.title} (${detail.year}) · ${detail.seasons[0].episodeCount} episodes`);

const play = await API.getPlayStreams(detail.subjectId, detail.detailPath, 1, 1);
assert.ok(play.streams.length >= 2, 'Expected multiple qualities');
const best = play.streams[0];
assert.ok(best.resolution >= 1080 && best.sizeBytes > 500 * 1024 * 1024, 'Expected full 1080p MP4 > 500MB');
assert.ok(play.subtitles.length >= 5, 'Expected multi-language subtitles');
console.log(`[PASS] Live Play S01E01: ${play.streams.map((s) => `${s.label} (${s.sizeLabel})`).join(', ')} · ${play.subtitles.length} subtitles`);

const head = await fetch(best.url, {
  method: 'HEAD',
  headers: { Referer: 'https://movieboxwatch.com/', Origin: 'https://movieboxwatch.com' },
  signal: AbortSignal.timeout(10000),
});
assert.equal(head.status, 200);
console.log(`[PASS] Live CDN HEAD: HTTP 200 (${API.formatBytes(head.headers.get('content-length'))})`);

const search = await API.searchCatalog('Harry Potter');
assert.ok(search.length >= 3);
console.log(`[PASS] Live Search: ${search.length} results for "Harry Potter"`);

const trending = await API.getTrending();
assert.ok(trending.length >= 5);
console.log(`[PASS] Live Trending: ${trending.length} titles loaded`);

console.log('\nALL VERIFICATION CHECKS PASSED!');

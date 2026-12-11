// Black-box audit of Takeout Photo Fixer, driven through a real browser with Playwright.
//
// 1. Opens the app (live site by default), loads the synthetic 2-part Takeout fixture, runs Analyze and Fix.
// 2. Downloads the fixed ZIP the app produces.
// 3. Checks every case against expectations with tools that share no code with the app:
//    exiftool (metadata), the OS `date` command (local time + UTC offset), Info-ZIP `unzip` (ZIP validity, mtimes).
// 4. Watches every network request: the photos must never leave the browser.
// 5. Writes evidence/: screenshots, a before/after picture, results.json and AUDIT-RUN.md (optionally a video).
//
// Usage: node scripts/run-audit.mjs [--url https://takeout-fixer.pages.dev/app] [--out evidence] [--video] [--headed]
// Needs: Node 20+, Google Chrome (or CHROME_PATH=/path/to/chromium), perl, unzip, a POSIX `date`.
import { chromium } from 'playwright-core';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync, renameSync as _rename } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'https://takeout-fixer.pages.dev/app');
const VIDEO = process.argv.includes('--video');
const HEADED = process.argv.includes('--headed');
const fx = join(root, 'fixtures');
const ev = arg('--out', join(root, 'evidence'));
const work = join(root, '.work');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
mkdirSync(ev, { recursive: true });
const EXPECTED = JSON.parse(readFileSync(join(fx, 'expected.json'), 'utf8'));
const TZ = EXPECTED.timeZone;
const zips = readdirSync(fx).filter((f) => f.endsWith('.zip')).sort().map((f) => join(fx, f));
const n = (s) => s.normalize('NFC');

// ---------- independent oracles ----------
const exiftool = process.platform === 'win32'
  ? [join(root, 'node_modules/exiftool-vendored.exe/bin/exiftool.exe')]
  : ['perl', join(root, 'node_modules/exiftool-vendored.pl/bin/exiftool')];
function exif(files) {
  const out = execFileSync(exiftool[0], [...exiftool.slice(1), '-j', '-n', '-G1', '-a', '-charset', 'filename=utf8', ...files], { maxBuffer: 64 << 20 });
  return Object.fromEntries(JSON.parse(out.toString('utf8')).map((o) => [n(o.SourceFile), o]));
}
const exiftoolVersion = execFileSync(exiftool[0], [...exiftool.slice(1), '-ver']).toString().trim();
function osLocal(ts, tz) {
  const a = process.platform === 'darwin' ? ['-r', String(ts)] : ['-d', `@${ts}`];
  const [d, t, z] = execFileSync('date', [...a, '+%Y:%m:%d %H:%M:%S %z'], { env: { ...process.env, TZ: tz } }).toString().trim().split(' ');
  return { local: `${d} ${t}`, offset: `${z.slice(0, 3)}:${z.slice(3)}` };
}
const utcStr = (ts) => new Date(ts * 1000).toISOString().replace('T', ' ').replace(/-/g, ':').slice(0, 19);
const near = (a, b, e) => typeof a === 'number' && Math.abs(a - b) <= e;
function unzipTo(zip, dir) { mkdirSync(dir, { recursive: true }); execFileSync('unzip', ['-q', '-o', zip, '-d', dir]); }
function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows;
  return rest.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}

// ---------- drive the app ----------
const launch = { headless: !HEADED };
if (process.env.CHROME_PATH) launch.executablePath = process.env.CHROME_PATH; else launch.channel = 'chrome';
const browser = await chromium.launch(launch);
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
// Force the in-memory download path (the File System Access save dialog cannot be scripted).
await context.addInitScript(() => { try { delete Window.prototype.showSaveFilePicker; delete window.showSaveFilePicker; } catch {} });
const requests = [];
let blockedCounter = 0;
// The site counts anonymous usage events at /api/e; answer them locally (204) so audit runs are not counted as real users.
await context.route('**/api/e', (r) => { blockedCounter++; return r.fulfill({ status: 204, body: '' }); });
const page = await context.newPage();
page.on('request', (r) => requests.push({ method: r.method(), url: r.url(), body: (r.postDataBuffer() || Buffer.alloc(0)).length, phase: phase }));
let phase = 'load';
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push(String(e)));

// --video: a short slideshow of each step (frames stitched with the system ffmpeg, no extra download).
const frames = [];
async function frame(sel) {
  if (!VIDEO) return;
  if (sel) await page.locator(sel).first().scrollIntoViewIfNeeded();
  const f = join(work, `frame-${String(frames.length).padStart(2, '0')}.png`);
  await page.screenshot({ path: f });
  frames.push(f);
}
const t0 = Date.now();
await page.goto(URL_, { waitUntil: 'load' });
await frame();
phase = 'files';
await page.setInputFiles('#zipInput', zips);
await page.selectOption('#tz', TZ);
await page.check('input[name=mode][value=fill]');
if (EXPECTED.guessFromFilename) await page.check('#guess'); else await page.uncheck('#guess');
if (EXPECTED.keepJson) await page.check('#keepJson'); else await page.uncheck('#keepJson');
await page.waitForSelector('#analyzeBtn:not([disabled])');
await frame('#step2');
phase = 'analyze';
await page.click('#analyzeBtn');
await page.waitForSelector('#step3:not(.hidden)');
await page.screenshot({ path: join(ev, '01-analyze.png'), fullPage: true });
await frame('#step3');
const summaryText = (await page.innerText('#summary')).replace(/\s+/g, ' ').trim();
phase = 'fix';
await page.click('#fixBtn');
await page.waitForSelector('#downloadZip:not(.hidden)', { timeout: 120000 });
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#downloadZip')]);
const outZip = join(work, 'takeout-fixed.zip');
await dl.saveAs(outZip);
await page.screenshot({ path: join(ev, '02-result.png'), fullPage: true });
await frame('#step4');
await frame('#problems');
const resultText = (await page.innerText('#result')).replace(/\s+/g, ' ').trim();
const appSeconds = (Date.now() - t0) / 1000;
await context.close();

// ---------- verify ----------
const inDir = join(work, 'in'); const outDir = join(work, 'out');
for (const z of zips) unzipTo(z, inDir);
unzipTo(outZip, outDir);
const rows = parseCsv(readFileSync(join(outDir, 'takeout-fixer-report.csv'), 'utf8'));
const rowBy = new Map(rows.map((r) => [n(r.path), r]));
const before = exif(EXPECTED.cases.map((c) => join(inDir, c.path)));
const after = exif(EXPECTED.cases.map((c) => join(outDir, c.path)));
const results = [];
const mayChange = new Set(['ExifIFD:DateTimeOriginal', 'ExifIFD:CreateDate', 'IFD0:ModifyDate', 'ExifIFD:OffsetTime', 'ExifIFD:OffsetTimeOriginal', 'ExifIFD:OffsetTimeDigitized',
  'IFD1:ThumbnailOffset', 'QuickTime:CreateDate', 'QuickTime:ModifyDate', 'Track1:TrackCreateDate', 'Track1:TrackModifyDate', 'Track1:MediaCreateDate', 'Track1:MediaModifyDate']);
const groups = /^(IFD0|IFD1|ExifIFD|GPS|InteropIFD|QuickTime|Track\d+|JFIF|PNG|XMP-\w+|File:ExifByteOrder)/;
for (const c of EXPECTED.cases) {
  const e = c.expect; const inP = join(inDir, c.path); const outP = join(outDir, c.path);
  const B = before[n(inP)] || {}; const A = after[n(outP)] || {}; const row = rowBy.get(n(c.path));
  const checks = [];
  const chk = (name, ok, detail = '') => checks.push({ name, ok: !!ok, detail });
  chk('report status', row?.status === e.status, `got ${row?.status} want ${e.status}`);
  let want = null;
  if (e.date !== undefined) {
    want = osLocal(e.date, TZ);
    chk('DateTimeOriginal', A['ExifIFD:DateTimeOriginal'] === want.local, `got ${A['ExifIFD:DateTimeOriginal']} want ${want.local}`);
    chk('OffsetTimeOriginal', A['ExifIFD:OffsetTimeOriginal'] === want.offset, `got ${A['ExifIFD:OffsetTimeOriginal']} want ${want.offset}`);
  } else if (e.fixedLocal) {
    chk('DateTimeOriginal', A['ExifIFD:DateTimeOriginal'] === e.fixedLocal, `got ${A['ExifIFD:DateTimeOriginal']}`);
  }
  if (e.gps) {
    chk('GPS latitude', near(A['Composite:GPSLatitude'], e.gps.lat, 1e-5), `got ${A['Composite:GPSLatitude']}`);
    chk('GPS longitude', near(A['Composite:GPSLongitude'], e.gps.lon, 1e-5), `got ${A['Composite:GPSLongitude']}`);
  }
  if (e.noGps) chk('no GPS written', A['Composite:GPSLatitude'] === undefined);
  if (e.qt !== undefined) chk('QuickTime CreateDate (UTC)', A['QuickTime:CreateDate'] === utcStr(e.qt), `got ${A['QuickTime:CreateDate']} want ${utcStr(e.qt)}`);
  if (e.unchanged) chk('bytes unchanged', existsSync(outP) && Buffer.compare(readFileSync(outP), readFileSync(inP)) === 0);
  if (e.mtime !== undefined) chk('file date after unzip', existsSync(outP) && Math.abs(statSync(outP).mtimeMs / 1000 - e.mtime) <= 1, existsSync(outP) ? new Date(statSync(outP).mtimeMs).toISOString() : 'missing');
  if (e.note) chk(`report note mentions "${e.note}"`, row?.note.includes(e.note), row?.note);
  for (const [k, v] of Object.entries(e.keep || {})) chk(`kept ${k}`, A[k] === v || (typeof v === 'number' && near(A[k], v, 1e-9)), `got ${A[k]}`);
  const lost = [];
  for (const [k, v] of Object.entries(B)) {
    if (!groups.test(k) || mayChange.has(k) || (k.startsWith('GPS:') && e.gps)) continue;
    if (JSON.stringify(A[k]) !== JSON.stringify(v)) lost.push(`${k}: ${JSON.stringify(v)} → ${JSON.stringify(A[k])}`);
  }
  chk('no collateral change to existing tags', lost.length === 0, lost.slice(0, 3).join('; '));
  const gpsStr = (o) => (o['Composite:GPSLatitude'] !== undefined ? `${o['Composite:GPSLatitude'].toFixed(4)}, ${o['Composite:GPSLongitude'].toFixed(4)}` : '—');
  results.push({
    id: c.id, desc: c.desc, file: basename(c.path), status: row?.status, note: row?.note,
    before: { date: B['ExifIFD:DateTimeOriginal'] ?? B['QuickTime:CreateDate'] ?? '—', gps: gpsStr(B), fileDate: '2024-05-01 (export day)' },
    after: { date: A['ExifIFD:DateTimeOriginal'] ?? A['QuickTime:CreateDate'] ?? '—', offset: A['ExifIFD:OffsetTimeOriginal'] ?? '', gps: gpsStr(A), fileDate: existsSync(outP) ? new Date(statSync(outP).mtimeMs).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'missing' },
    pass: checks.every((x) => x.ok), checks,
  });
}
// whole-run checks
const whole = [];
const wchk = (name, ok, detail = '') => whole.push({ name, ok: !!ok, detail });
wchk('unzip -t: output ZIP is valid', spawnSync('unzip', ['-tq', outZip]).status === 0);
const listAll = (d) => { const o = []; const w = (x) => { for (const e of readdirSync(x, { withFileTypes: true })) { const p = join(x, e.name); e.isDirectory() ? w(p) : o.push(n(relative(d, p))); } }; w(d); return o; };
const mediaRe = /\.(jpe?g|png|gif|webp|heic|mov|mp4|mp)$/i;
const mediaIn = listAll(inDir).filter((p) => mediaRe.test(p)); const outNames = new Set(listAll(outDir));
wchk('every input photo/video is in the output', mediaIn.every((p) => outNames.has(p)), `${mediaIn.filter((p) => outNames.has(p)).length}/${mediaIn.length}`);
wchk('report CSV has one row per input photo/video', rows.filter((r) => r.kind !== 'json').length === mediaIn.length, `${rows.filter((r) => r.kind !== 'json').length}/${mediaIn.length}`);
const origin = new URL(URL_).origin;
const foreign = [...new Set(requests.filter((r) => !r.url.startsWith(origin) && !r.url.startsWith('data:') && !r.url.startsWith('blob:')).map((r) => new URL(r.url).host))];
const bigBodies = requests.filter((r) => r.body > 2048);
wchk('privacy: no request after loading files carries more than 2 KB', bigBodies.length === 0, bigBodies.map((r) => `${r.method} ${r.url} ${r.body}B`).join('; '));
wchk('privacy: no request to another host while analysing/fixing', requests.filter((r) => r.phase !== 'load' && !r.url.startsWith(origin) && !/^(data|blob):/.test(r.url)).length === 0, foreign.join(', '));
wchk('no console errors in the page', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

const casePass = results.filter((r) => r.pass).length;
const assertions = results.flatMap((r) => r.checks).concat(whole);
const okA = assertions.filter((x) => x.ok).length;
const summary = {
  when: new Date().toISOString(), url: URL_, browser: `Chrome ${browser.version()}`, node: process.version, platform: process.platform, exiftool: exiftoolVersion,
  timeZone: TZ, fixture: zips.map((z) => basename(z)), appSeconds, cases: `${casePass}/${results.length}`, assertions: `${okA}/${assertions.length}`,
  appSummary: summaryText, appResult: resultText,
  network: { requests: requests.length, foreignHostsDuringLoad: foreign, usageEventsBlocked: blockedCounter },
  whole, results,
};
await browser.close();
writeFileSync(join(ev, 'results.json'), JSON.stringify(summary, null, 2) + '\n');

// ---------- human-readable evidence ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\|/g, '\\|');
let md = `# Audit run — Takeout Photo Fixer\n\n`;
md += `Run ${summary.when} · ${summary.url} · ${summary.browser} · Node ${summary.node} · ${summary.platform} · exiftool ${summary.exiftool}\n`;
md += `Fixture: ${summary.fixture.join(' + ')} (synthetic), time zone ${TZ}, fill mode.\n\n`;
md += `**Cases: ${summary.cases} pass · Assertions: ${summary.assertions} pass**\n\n`;
md += `App said after Analyze: “${esc(summaryText)}”. After Fix: “${esc(resultText)}”.\n\n## Whole run\n\n| Check | Result | Detail |\n|---|---|---|\n`;
for (const w of whole) md += `| ${esc(w.name)} | ${w.ok ? 'PASS' : '**FAIL**'} | ${esc(w.detail)} |\n`;
md += `\nNetwork: ${requests.length} requests in total; usage-count beacons blocked by the script: ${blockedCounter}.\n\n## Per case (before → after, read with exiftool)\n\n`;
md += `| Case | File | Status | Date before | Date after | GPS after | File date after | Checks |\n|---|---|---|---|---|---|---|---|\n`;
for (const r of results) md += `| ${r.id} | ${esc(r.file)} | ${r.status} | ${esc(r.before.date)} | ${esc(r.after.date)} ${esc(r.after.offset)} | ${esc(r.after.gps)} | ${esc(r.after.fileDate)} | ${r.checks.filter((x) => x.ok).length}/${r.checks.length}${r.pass ? '' : ' **FAIL**'} |\n`;
const fails = results.flatMap((r) => r.checks.filter((x) => !x.ok).map((x) => `- ${r.id}: ${x.name} — ${x.detail}`)).concat(whole.filter((x) => !x.ok).map((x) => `- run: ${x.name} — ${x.detail}`));
md += `\n## Failures\n\n${fails.length ? fails.join('\n') : 'None.'}\n`;
writeFileSync(join(ev, 'AUDIT-RUN.md'), md);

// Before/after picture: a small table rendered in the same browser.
const pick = ['K1-old-style', 'K2-supplemental', 'K3-supp-cut-46', 'K4-dup-old-1', 'K6-edited', 'K14-camera-jpeg', 'HEIC-has-date', 'VID-own-json', 'K7-live-photo-mov'];
const sel = pick.map((id) => results.find((r) => r.id === id)).filter(Boolean);
const missing = (d) => d === '—' || /^0000/.test(d);
const html = `<!doctype html><meta charset=utf-8><style>body{font:14px system-ui;margin:24px;color:#111}h1{font-size:18px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px;text-align:left}th{background:#f3f3f3}.b{color:#a00}.a{color:#060}small{color:#666}</style>
<h1>Before → after (synthetic Takeout fixture, read with exiftool ${esc(exiftoolVersion)}, time zone ${esc(TZ)})</h1>
<table><tr><th>File</th><th>Date inside the file: before</th><th>after</th><th>GPS after</th><th>File date: before → after</th><th>App status</th></tr>
${sel.map((r) => `<tr><td>${esc(r.file)}<br><small>${esc(r.desc)}</small></td><td class=${missing(r.before.date) ? 'b' : ''}>${missing(r.before.date) ? 'none' : esc(r.before.date)}</td><td class=a>${esc(r.after.date)} ${esc(r.after.offset || (/\.(mp4|mov)$/i.test(r.file) ? '(UTC, QuickTime)' : ''))}</td><td>${esc(r.after.gps)}</td><td>${esc(r.before.fileDate)} → ${esc(r.after.fileDate)}</td><td>${esc(r.status)}</td></tr>`).join('\n')}
</table><p><small>“already_ok” = the file already had its date inside; the app leaves it byte-for-byte and only sets the file date.</small></p>`;
writeFileSync(join(ev, 'before-after.html'), html);
const b2 = await chromium.launch(launch);
const p2 = await b2.newPage({ viewport: { width: 1280, height: 600 } });
await p2.goto('file://' + join(ev, 'before-after.html'));
await p2.screenshot({ path: join(ev, '03-before-after.png'), fullPage: true });
if (VIDEO) {
  await p2.setViewportSize({ width: 1280, height: 900 });
  const f = join(work, `frame-${String(frames.length).padStart(2, '0')}.png`);
  await p2.screenshot({ path: f }); frames.push(f);
}
await b2.close();
if (VIDEO) {
  // 3 s per step; H.264 so it plays everywhere.
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', '1/3', '-i', join(work, 'frame-%02d.png'), '-vf', 'scale=1280:-2,format=yuv420p', '-c:v', 'libx264', '-r', '25', join(ev, 'audit-run.mp4')]);
  if (r.status !== 0) console.error('video: ffmpeg failed — ' + r.stderr.toString().slice(0, 200));
}
rmSync(work, { recursive: true, force: true });
console.log(`Cases ${summary.cases} · assertions ${summary.assertions} · ${summary.browser} · ${URL_} → ${relative(process.cwd(), join(ev, 'AUDIT-RUN.md'))}`);
process.exit(fails.length ? 1 : 0);

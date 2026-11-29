// "With ?btg-home off, the new bundle differs from the old release only by the offer texts." Renders every saved page with
// two bundles and compares what the browser ends up with: DOM, head tags, the box and main styles of every element, and
// the files asked for. Both bundles are given the same offer texts, so any difference left is a real one.
// Run: node test/e2e/flag-off-diff.mjs [--a base] [--b new] [--base v1.8.31] [--only home,reviews] [--widths 1440,768,390]
//   arms: base      the dist/ files of the --base git ref, with today's offer texts
//         new       the working copy
//         rig-early the working copy with the rig banner step back in its old place (to test that step on its own)
//         canary    the working copy plus a one-pixel style change, which the comparison must catch
// "--a base --b base" is the control: whatever it reports is noise of the test itself, not of the code. Run it first.
// It compares against one release, so it is not part of the *.e2e.mjs run. Nothing is written to the live site: the theme's
// public files are read once, kept in memory and replayed to both arms, so load order and the network can't differ.
import serve, { localJs } from './serve.mjs';
import { launch, sleep } from './cdp.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes('--' + name) ? args[args.indexOf('--' + name) + 1] : fallback);
const ARM_A = opt('a', 'base'), ARM_B = opt('b', 'new'), REF = opt('base', 'v1.8.31');
const WIDTHS = opt('widths', '1440,768,390').split(',').map(Number);
const ONLY = opt('only', '');
const PORT = Number(opt('port', 4533)), BASE = 'http://localhost:' + PORT; // several widths can run side by side on their own ports
const out = process.env.TEMP + '/btg-e2e'; mkdirSync(out, { recursive: true });

// ---------- The arms ----------
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const fromRef = (file) => execFileSync('git', ['show', `${REF}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 });
const offers = (js) => { const box = {}; box.window = box; createRequire(import.meta.url)('node:vm').runInNewContext(js, box); return Object.fromEntries(box.BTGOffer.OFFERS.map((o) => [o.key, o.body])); };
function once(s, from, to) {
  if (s.split(from).length !== 2) throw new Error('expected exactly one: ' + from.slice(0, 80));
  return s.split(from).join(to);
}
const newJs = read('dist/btg.js'), newCss = read('dist/btg.css');
function bundle(arm) {
  if (arm === 'new') return { js: newJs, css: newCss };
  if (arm === 'base') {
    const old = fromRef('dist/btg.js'), was = offers(old), now = offers(newJs);
    const changed = Object.keys(now).filter((k) => was[k] !== now[k]);
    console.log(`base ${REF}: given today's offer text for: ${changed.join(', ') || 'none'}`);
    return { js: changed.reduce((js, k) => once(js, `'${was[k]}'`, `'${now[k]}'`), old), css: fromRef('dist/btg.css') };
  }
  if (arm === 'rig-early') {
    const call = /\r?\n[ \t]*safely\(function \(\) \{ window\.BTGBob\.initRig\(document, window\); \}\);/;
    if (!call.test(newJs)) throw new Error('rig step not found');
    const without = newJs.replace(call, '');
    const anchor = 'safely(function () { window.BTGInit.rewriteNjLinks(document); });';
    return { js: once(without, anchor, 'safely(function () { window.BTGBob.initRig(document, window); });\n    ' + anchor), css: newCss };
  }
  // A deliberate one-pixel change, to show the comparison can fail: "--a new --b canary" must report differences.
  if (arm === 'canary') return { js: newJs, css: newCss + '\n.fusion-footer a { letter-spacing: 1px !important; }\n' };
  throw new Error('unknown arm ' + arm);
}
const arms = [bundle(ARM_A), bundle(ARM_B)];

// ---------- Everything from outside the machine: read once, replayed ----------
const KEEP = /^https:\/\/(bobthetechguy\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net\/npm)\//;
const seenOutside = new Map();
const outside = (url) => {
  if (!seenOutside.has(url)) seenOutside.set(url, (async () => {
    for (let t = 0; t < 3; t++) {
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' }, signal: AbortSignal.timeout(20000) });
        const headers = [...r.headers].filter(([k]) => !/^(content-length|content-encoding|transfer-encoding|set-cookie)$/i.test(k)).map(([name, value]) => ({ name, value }));
        return { responseCode: r.status, responseHeaders: headers, body: Buffer.from(await r.arrayBuffer()).toString('base64') };
      } catch { await sleep(1000); }
    }
    console.log('  (could not fetch ' + url + ')');
    return null;
  })());
  return seenOutside.get(url);
};

// ---------- What is compared ----------
const SNAP = `JSON.stringify((() => {
  const name = (e) => e.tagName + (e.id ? '#' + e.id : '') + '.' + String(e.getAttribute('class') || '').trim().split(/\\s+/)[0];
  // A known race, in v1.8.31 too (2 loads in 20 with either bundle, 2026-11-29): when Avada copies the menu for phones after
  // the page's load event, the copy keeps the Services panel's ARIA. Only those two attributes, only in that copy, are set aside.
  const raced = document.querySelectorAll('.fusion-mobile-nav-holder [aria-controls="btg-services-panel"]');
  raced.forEach((a) => { a.removeAttribute('aria-controls'); a.removeAttribute('aria-expanded'); });
  const body = document.body.cloneNode(true);
  body.querySelectorAll('script, iframe, .leaflet-pane, .leaflet-control-container').forEach((e) => e.remove());
  const els = [...document.querySelectorAll('body *')].filter((e) => !e.closest('script, svg, .leaflet-pane, .leaflet-control-container'));
  const boxes = els.map((e) => { const r = e.getBoundingClientRect(); return [name(e), Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)].join(' '); });
  const styles = els.map((e) => { const s = getComputedStyle(e); return [name(e), s.display, s.visibility, s.position, s.color, s.backgroundColor, s.backgroundImage.slice(0, 60), s.fontFamily, s.fontSize, s.fontWeight, s.margin, s.padding, s.borderTopWidth, s.order].join('|'); });
  // An empty style="" is what is left when the footer's map alignment set a padding during loading and later cleared it
  // (it flips between two loads of the same bundle). It styles nothing; boxes and styles are compared on their own.
  return { html: body.innerHTML.split(' style=""').join('').replace(/></g, '>\\n<').split('\\n'), boxes, styles,
    head: [document.title, document.documentElement.className.trim()].concat([...document.querySelectorAll('meta, link, script[type="application/ld+json"]')].map((e) => e.outerHTML)),
    height: document.documentElement.scrollHeight };
})())`;
// Waits until the page stops changing: fonts in, and the same snapshot twice in a row.
async function settled(b) {
  await b.evalJs('document.fonts.ready.then(() => 1)');
  let last = '', now = '';
  for (let i = 0; i < 30; i++) { await sleep(500); now = await b.evalJs(SNAP); if (now === last && i >= 3) return { snap: JSON.parse(now), steady: true }; last = now; }
  return { snap: JSON.parse(now), steady: false };
}

// One page with one bundle. Tried again if the browser shows its own error page instead (seen on 2 of 84 loads while three
// runs shared this computer); a page that never loads is reported as a difference.
async function render(arm, width, page, isHome, day) {
  for (let attempt = 1; ; attempt++) {
    // No extensions: ones installed on this computer (Grammarly, a dark-mode one) otherwise add their own files and styles.
    const b = await launch({ width, height: width > 900 ? 900 : width > 500 ? 1024 : 844, mobile: width < 900, args: ['--disable-extensions', '--disable-component-extensions-with-background-pages'] });
    const asked = new Set();
    await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, fixed = new R('${day}T12:00:00').getTime();
      window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
      try { localStorage.setItem('btg-offer-seen', '["new","holiday-2026","holiday-2027","spring-2027","fall-2027"]'); } catch (e) {} })()` });
    await b.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    b.on('Fetch.requestPaused', async (p) => {
      const url = p.request.url;
      if (url.startsWith('data:')) return b.send('Fetch.continueRequest', { requestId: p.requestId });
      asked.add(url.replace(BASE, ''));
      const file = url.startsWith(BASE) && /\/dist\/btg\.(js|css)(\?|$)/.exec(url);
      if (file) return b.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: file[1] === 'js' ? 'application/javascript' : 'text/css' }],
        body: Buffer.from(file[1] === 'js' ? localJs(arm.js) : arm.css).toString('base64') });
      if (url.startsWith(BASE)) return b.send('Fetch.continueRequest', { requestId: p.requestId });
      const kept = KEEP.test(url) && p.request.method === 'GET' ? await outside(url) : null;
      return kept ? b.send('Fetch.fulfillRequest', Object.assign({ requestId: p.requestId }, kept)) : b.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' });
    });
    await b.goto(isHome ? `${BASE}/?page=${page}` : `${BASE}/${page}/?head=1`);
    const s = await settled(b);
    const loaded = await b.evalJs(`!!document.querySelector('#wrapper')`);
    await b.close();
    if (loaded || attempt === 3) return Object.assign(s.snap, { steady: s.steady, loaded: !!loaded, asked: [...asked].sort() });
    console.log(`  (${page} did not load at ${width}, trying again)`);
  }
}

const server = await serve(PORT);
const pages = readdirSync(path.join(root, 'test/e2e/pages')).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter((p) => !ONLY || ONLY.split(',').includes(p));
const results = [];
for (const width of WIDTHS) {
  // render() gives each load its own browser, so nothing (cache, storage, remembered sizes) carries from one arm to the other.
  for (const page of pages) {
    // Home pages only build their Home features at "/"; two dates, so both a three-offer and a two-offer window are seen.
    const isHome = page.startsWith('home');
    for (const day of isHome ? ['2026-12-10', '2027-06-01'] : ['2027-06-01']) {
      const got = [];
      for (const arm of arms) got.push(await render(arm, width, page, isHome, day));
      const [x, y] = got, problems = [];
      for (const key of ['html', 'head', 'boxes', 'styles', 'asked']) {
        if (JSON.stringify(x[key]) === JSON.stringify(y[key])) continue;
        const lost = x[key].filter((v) => !y[key].includes(v)), gained = y[key].filter((v) => !x[key].includes(v));
        const at = x[key].findIndex((v, i) => v !== y[key][i]);
        problems.push({ key, lost: lost.length, gained: gained.length, count: [x[key].length, y[key].length], firstAt: at, a: String(x[key][at]).slice(0, 300), b: String(y[key][at]).slice(0, 300), lostSample: lost.slice(0, 6), gainedSample: gained.slice(0, 6) });
      }
      if (x.height !== y.height) problems.push({ key: 'height', a: x.height, b: y.height });
      if (!x.steady || !y.steady) problems.push({ key: 'never settled', a: x.steady, b: y.steady });
      if (!x.loaded || !y.loaded) problems.push({ key: 'did not load', a: x.loaded, b: y.loaded });
      results.push({ width, day, page, problems });
      console.log(`${problems.length ? 'DIFF' : 'same'} ${width} ${day} ${page} (${y.boxes.length} elements)` + problems.map((p) => `\n     ${p.key}${p.lost === undefined ? ' ' + p.a + ' / ' + p.b : ` -${p.lost} +${p.gained}\n        A: ${p.a}\n        B: ${p.b}`}`).join(''));
    }
  }
}
server.close();
const report = `${out}/flag-off-diff-${ARM_A}-${ARM_B}-${WIDTHS.join('-')}.json`;
writeFileSync(report, JSON.stringify(results, null, 1));
const same = results.filter((r) => !r.problems.length).length;
console.log(`${ARM_A} vs ${ARM_B}: ${same}/${results.length} identical; details in ${report}`);
process.exit(same === results.length ? 0 : 1);


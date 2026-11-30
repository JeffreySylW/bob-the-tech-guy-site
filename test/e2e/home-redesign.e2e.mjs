// The new Home look behind ?btg-home=new (release plan 2026-11-27), on the live Home as captured that day, with the
// words as they are ("old") and after tools/home-copy.js ("new"). Local pages only; nothing is written to the live site.
// Run: node test/e2e/home-redesign.e2e.mjs   (full-page screenshots in %TEMP%/btg-e2e/home-new-*.png)
import serve from './serve.mjs';
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.env.TEMP + '/btg-e2e'; mkdirSync(out, { recursive: true });
const PORT = 4511, BASE = 'http://localhost:' + PORT;
const server = await serve(PORT);
const results = [];
const check = (name, ok, info = '') => { results.push(!!ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (info && !ok ? '  ' + info : '')); };
const url = (words, flag = 'new') => `${BASE}/?page=home-redesign-${words}${flag ? '&btg-home=' + flag : ''}`;
const H1 = { old: 'Computer repair without the runaround. Fixed properly, explained plainly.', new: 'Computer repair and networking in Chesterfield, VA' };
const SIZES = [[1440, 900, false], [1024, 768, false], [768, 1024, true], [390, 844, true]];

// A browser with the clock pinned to local noon on `day`, every offer marked as seen (no pop-up), and requests and
// script errors recorded.
async function open(width, height, mobile, day = '2026-12-10') {
  const b = await launch({ width, height, mobile });
  if (!mobile) await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, off = new R('${day}T12:00:00').getTime() - R.now();
    window.Date = class extends R { constructor(...a) { super(...(a.length ? a : [R.now() + off])); } static now() { return R.now() + off; } };
    try { localStorage.setItem('btg-offer-seen', '["new","holiday-2026","holiday-2027","spring-2027","fall-2027"]'); } catch (e) {} })()` });
  b.requests = []; b.errors = []; b.warnings = [];
  await b.send('Network.enable'); await b.send('Runtime.enable');
  b.on('Network.requestWillBeSent', (p) => b.requests.push(p.request.url));
  // Each error with the script it came from, so a theme or extension error is not blamed on the bundle.
  b.on('Runtime.exceptionThrown', (p) => b.errors.push(((p.exceptionDetails.exception || {}).description || p.exceptionDetails.text).split('\n')[0] + ' @ ' + (p.exceptionDetails.url || '?')));
  b.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'warning' && p.args[0] && p.args[0].value === 'btg:') b.warnings.push(p.args.map((a) => a.value || a.description || '').join(' ')); });
  return b;
}
// Scrolls the whole page so lazy pictures and scroll animations have run, then returns to the top.
const scrollThrough = (b) => b.evalJs(`new Promise(async (ok) => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 90)); }
  await Promise.all([...document.querySelectorAll('.btg-hn img')].map((i) => i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); }))); await document.fonts.ready; scrollTo({ top: 0, behavior: 'instant' }); setTimeout(ok, 900); })`);
async function fullShot(b, file) {
  const m = (await b.send('Page.getLayoutMetrics')).result.cssContentSize;
  const r = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: Math.ceil(m.width), height: Math.ceil(m.height), scale: 1 } });
  if (r.result) writeFileSync(file, Buffer.from(r.result.data, 'base64')); else console.log('  (no screenshot: ' + JSON.stringify(r).slice(0, 200) + ')');
}
const head = `JSON.stringify({ title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content || null,
  canonical: (document.querySelector('link[rel="canonical"]') || {}).href || null, robots: [...document.querySelectorAll('meta[name="robots"]')].map((m) => m.content),
  ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent) })`;

const layout = `JSON.stringify((() => {
  const q = (s) => [...document.querySelectorAll(s)], R = (e) => e.getBoundingClientRect();
  const hn = document.querySelector('.btg-hn'), vw = document.documentElement.clientWidth;
  // Anything of the new look or the header sticking out of the screen (the reviews track scrolls sideways on purpose).
  const out = q('.btg-hn *').filter((e) => !e.closest('.btg-rv-track, .btg-offer-art, .btg-offer-decor, .btg-offer-sr') && R(e).width > 0 && (R(e).right > vw + 0.5 || R(e).left < -0.5)).map((e) => e.tagName + '.' + e.className).slice(0, 5);
  // Text that exists but cannot be seen.
  const unseen = q('.btg-hn h1, .btg-hn h2, .btg-hn h3, .btg-hn p, .btg-hn a').filter((e) => { if (e.closest('.btg-rv-track, .btg-offer-sr, .btg-hn-byline, .btg-hn-nj')) return false;
    for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.99) return true; } return R(e).width < 1 || R(e).height < 1; }).map((e) => e.tagName + ' ' + e.textContent.slice(0, 30));
  // Cards in the same row: same height, same bottom edge for their buttons.
  const rows = (s) => { const by = {}; q(s).forEach((c) => { const r = R(c), k = Math.round(r.top + scrollY); (by[k] = by[k] || []).push(Math.round(r.height)); }); return Object.values(by); };
  const css = (s, p) => getComputedStyle(document.querySelector(s))[p];
  const wraps = q('.btg-hn-wrap').map((w) => [Math.round(R(w).left), Math.round(vw - R(w).right)]);
  const hero = R(document.querySelector('.btg-hn-hero')), offers = R(document.querySelector('.btg-hn-offers'));
  return {
    cls: document.documentElement.classList.contains('btg-home-new'), h1: q('h1').map((h) => h.textContent.trim()), vw, pageW: document.documentElement.scrollWidth, out, unseen,
    sections: [...hn.children].map((s) => s.className.split(' ')[0]), fullBleed: Math.round(R(hn).width) === vw, wraps, heroTop: Math.round(hero.top + scrollY), heroBottom: Math.round(hero.bottom), offersTop: Math.round(offers.top),
    strips: q('.btg-offer-strip').length, stripUnderHero: !!document.querySelector('.btg-hn-offers .btg-offer-strip'), footerStrip: q('.fusion-footer .btg-offer-strip').length,
    old: q('.btg-hero, .btg-rig-pop, .fusion-reading-box-container, .fusion-one-fourth, .fusion-content-boxes').length, band: q('.btg-hn-reviews .btg-gr .btg-gr-card').length,
    svc: rows('.btg-hn-card'), items: rows('.btg-hn-item'), regions: rows('.btg-hn-region'),
    icons: q('.btg-hn-ico').map((i) => getComputedStyle(i, '::before').backgroundImage.startsWith('url("data:image/svg') && Math.round(R(i).width) === 72),
    font: { h1: css('.btg-hn h1', 'fontFamily'), card: css('.btg-hn-card p', 'fontFamily'), offer: css('.btg-hn-offers .btg-offer-title', 'fontFamily'), loaded: document.fonts.check('500 40px "Host Grotesk"') },
    h1Size: parseFloat(css('.btg-hn h1', 'fontSize')), h1Color: css('.btg-hn h1', 'color'), h2Colors: q('.btg-hn-svc h2, .btg-hn-why h2, .btg-hn-cta h2').map((h) => getComputedStyle(h).color),
    h3Colors: [css('.btg-hn-card h3', 'color'), css('.btg-hn-item h3', 'color')], btnColor: css('.btg-hn-hero .btg-hn-btn', 'color'),
    imgs: q('.btg-hn img').map((i) => ({ src: i.currentSrc.split('/').pop(), ok: i.complete && i.naturalWidth > 0, w: Math.round(R(i).width), h: Math.round(R(i).height) })),
    photo: R(document.querySelector('.btg-hn-photo')).top < R(document.querySelector('.btg-hn h1')).top, hidden: { byline: css('.btg-hn-byline', 'display'), nj: css('.btg-hn-nj', 'display') },
    pill: q('.btg-hn-hero .btg-hours-pill').length, gapAboveHero: Math.round(hero.top - R(document.querySelector('.fusion-header-wrapper')).bottom)
  };
})())`;

// Every offer in the window: the slider's height and the arrows must not move.
const sweep = `new Promise(async (ok) => { const s = document.querySelector('.btg-hn-offers .btg-offer-strip'), dots = [...s.querySelectorAll('.btg-offer-dot')], seen = [];
  for (const d of dots) { d.click(); await new Promise((r) => setTimeout(r, 60)); const r = s.getBoundingClientRect(), n = s.querySelector('.btg-offer-nav').getBoundingClientRect(), t = s.querySelector('.btg-offer-text').getBoundingClientRect(), g = s.querySelector('.btg-offer-go').getBoundingClientRect();
    seen.push({ h: Math.round(r.height), nav: Math.round(n.top - r.top), body: s.querySelector('.btg-offer-body').textContent, clipped: t.bottom > r.bottom || g.bottom > r.bottom || g.right > r.right || s.querySelector('.btg-offer-slide').scrollHeight > s.querySelector('.btg-offer-slide').clientHeight + 1 }); }
  dots[0].click(); ok(JSON.stringify(seen)); })`;

for (const [w, h, mobile] of SIZES) {
  for (const words of ['old', 'new']) {
    const at = `${w}px ${words} words`;
    const b = await open(w, h, mobile);
    await b.goto(url(words));
    await sleep(1200);
    const photoFirst = b.requests.filter((u) => /gaming-rig-white/.test(u)).map((u) => u.split('/').pop());
    await scrollThrough(b);
    const l = JSON.parse(await b.evalJs(layout));
    check(`${at}: the new Home is built, old blocks gone, one H1`, l.cls && l.old === 0 && l.h1.length === 1 && l.h1[0] === H1[words], JSON.stringify([l.cls, l.old, l.h1]));
    check(`${at}: sections in the approved order`, l.sections.join(' ') === 'btg-hn-hero btg-hn-offers btg-hn-svc btg-hn-why btg-hn-about btg-hn-reviews btg-hn-area btg-hn-cta', l.sections.join(' '));
    check(`${at}: nothing sticks out sideways`, l.pageW <= l.vw && l.out.length === 0, JSON.stringify([l.pageW, l.vw, l.out]));
    check(`${at}: full width, equal left and right edges, no strip above the hero`, l.fullBleed && l.wraps.every((x) => Math.abs(x[0] - x[1]) <= 1 && x[0] === l.wraps[0][0]) && Math.abs(l.gapAboveHero) <= 1, JSON.stringify([l.fullBleed, l.wraps, l.gapAboveHero]));
    check(`${at}: no text is hidden after scrolling`, l.unseen.length === 0, JSON.stringify(l.unseen.slice(0, 5)));
    check(`${at}: one offer slider, under the hero, none in the footer`, l.strips === 1 && l.stripUnderHero && l.footerStrip === 0 && l.offersTop >= l.heroBottom - 1);
    check(`${at}: reviews band kept, hours pill in the hero`, l.band > 3 && l.pill === 1, JSON.stringify([l.band, l.pill]));
    const even = (rows) => rows.every((r) => new Set(r).size === 1);
    check(`${at}: cards in a row are the same height`, even(l.svc) && even(l.items) && even(l.regions), JSON.stringify([l.svc, l.items, l.regions]));
    check(`${at}: six service icons drawn at 72px`, l.icons.length === 6 && l.icons.every(Boolean), JSON.stringify(l.icons));
    check(`${at}: Host Grotesk loaded and used`, l.font.loaded && [l.font.h1, l.font.card, l.font.offer].every((f) => /Host Grotesk/.test(f)), JSON.stringify(l.font));
    check(`${at}: our colours win over the theme's`, l.h1Color === 'rgb(246, 248, 245)' && l.h2Colors.join('|') === 'rgb(24, 28, 21)|rgb(246, 248, 245)|rgb(246, 248, 245)' && l.h3Colors.join('|') === 'rgb(24, 28, 21)|rgb(138, 217, 124)' && l.btnColor === 'rgb(255, 255, 255)', JSON.stringify([l.h1Color, l.h2Colors, l.h3Colors, l.btnColor]));
    check(`${at}: heading size as designed`, w > 900 ? Math.abs(l.h1Size - Math.min(64, Math.max(40, w * 0.046))) < 0.6 : l.h1Size === (w <= 400 ? 36 : 40), String(l.h1Size));
    // The byline portrait is off at 900px and below, as in the approved mock-up.
    check(`${at}: every picture loads, with a size`, l.imgs.length === 3 && l.imgs.every((i) => i.ok && (w <= 900 && /portrait/.test(i.src) ? i.w === 0 : i.w > 40 && i.h > 40)), JSON.stringify(l.imgs));
    const wantPhoto = w <= 600 ? 'gaming-rig-white-480.jpg' : 'gaming-rig-white.jpg';
    if (w <= 600 || w >= 1440) check(`${at}: asks for one rig photo file, ${wantPhoto}`, photoFirst.length === 1 && photoFirst[0] === wantPhoto, JSON.stringify(photoFirst));
    check(`${at}: ${w <= 900 ? 'photo above the heading, byline and NJ line off (as approved)' : 'photo beside the heading, byline and NJ line shown'}`,
      w <= 900 ? l.photo && l.hidden.byline === 'none' && l.hidden.nj === 'none' : l.hidden.byline === 'flex' && l.hidden.nj !== 'none', JSON.stringify([l.photo, l.hidden]));
    const offers = JSON.parse(await b.evalJs(sweep));
    check(`${at}: three offers; the window and its arrows never move; nothing clipped`, offers.length === 3 && new Set(offers.map((o) => o.h)).size === 1 && new Set(offers.map((o) => o.nav)).size === 1 && offers.every((o) => !o.clipped), JSON.stringify(offers.map((o) => [o.h, o.nav, o.clipped])));
    check(`${at}: the new offer texts`, offers[0].body === 'Take 10% off any service. Mention this offer when you call or book.' && offers[1].body === 'Applies to a new-computer setup or any other service.', JSON.stringify(offers.map((o) => o.body)));
    check(`${at}: no script error from the bundle, no build warning`, !b.errors.some((e) => /btg\.js|localhost/.test(e)) && b.warnings.length === 0, JSON.stringify([b.errors, b.warnings]));
    if (b.errors.length) console.log('  script errors (any source):', b.errors.join(' | '));
    await fullShot(b, `${out}/home-new-${words}-${w}.png`);
    await b.shot(`${out}/home-new-${words}-${w}-top.png`);
    await b.close();
  }
}

// ---------- Two offers (Jan 1 to Feb 29, and the other gaps) ----------
for (const [w, h, mobile] of [SIZES[0], SIZES[3]]) {
  const b = await open(w, h, mobile, '2027-01-01');
  await b.goto(url('new')); await sleep(1200);
  const offers = JSON.parse(await b.evalJs(sweep));
  check(`${w}px on Jan 1: two offers in one pinned window`, offers.length === 2 && offers[0].h === offers[1].h && offers[0].nav === offers[1].nav && offers.every((o) => !o.clipped), JSON.stringify(offers));
  await b.close();
}

// ---------- Resizing re-pins the offer window ----------
{
  const b = await open(1440, 900, false);
  await b.goto(url('new')); await sleep(1200);
  await b.send('Emulation.setDeviceMetricsOverride', { width: 520, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(900);
  const offers = JSON.parse(await b.evalJs(sweep));
  check('after narrowing 1440 -> 520: still one height, nothing clipped', new Set(offers.map((o) => o.h)).size === 1 && offers.every((o) => !o.clipped), JSON.stringify(offers));
  await b.close();
}

// ---------- Keyboard, in-page link, reduced motion ----------
{
  const b = await open(1440, 900, false);
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await b.goto(url('new')); await sleep(1200);
  check('reduced motion: no animation or transition on the new look', await b.evalJs(`[...document.querySelectorAll('.btg-hn-copy > *, .btg-hn-photo, .btg-hn-btn, .btg-hn-card')].every((e) => getComputedStyle(e).animationName === 'none' && getComputedStyle(e).transitionDuration === '0s')`));
  await b.evalJs(`document.querySelector('.btg-hn-offers .btg-offer-step[data-step="1"]').focus()`);
  await b.key('Enter', 'Enter', 13, '\r'); await sleep(200);
  check('keyboard: Enter on the next arrow shows the next offer and announces it', await b.evalJs(`/^Offer 2 of 3:/.test(document.querySelector('.btg-hn-offers .btg-offer-sr').textContent) && document.activeElement.classList.contains('btg-offer-step')`));
  await b.evalJs(`document.querySelector('.btg-hn-actions a[href="#btg-hn-area"]').click()`); await sleep(1800);
  const top = await b.evalJs(`Math.round(document.querySelector('#btg-hn-area h2').getBoundingClientRect().top)`);
  check('"See service area" brings the area heading on screen, clear of the header', top > 60 && top < 700, String(top));
  await b.close();
}

// ---------- ?btg-home=old: the Home as it was before the new look ----------
for (const words of ['old', 'new']) {
  const b = await open(1440, 900, false);
  await b.goto(url(words, 'old')); await sleep(1500);
  const off = JSON.parse(await b.evalJs(`JSON.stringify({ hn: document.querySelectorAll('.btg-hn').length, cls: document.documentElement.classList.contains('btg-home-new'), hero: document.querySelectorAll('.btg-hero').length,
    rig: document.querySelectorAll('.btg-rig-pop').length, strip: document.querySelectorAll('.fusion-footer .btg-offer-strip').length, strips: document.querySelectorAll('.btg-offer-strip').length, min: document.querySelector('.btg-offer-slide').style.minHeight,
    font: [...document.querySelectorAll('link[href*="Grotesk"]')].length })`));
  check(`switched off, ${words} words: the old Home, slider in the footer`, off.hn === 0 && !off.cls && off.hero === 1 && off.rig === 1 && off.strip === 1 && off.strips === 1 && off.min === '', JSON.stringify(off));
  check(`switched off, ${words} words: no new font or rig copy is requested`, off.font === 0 && !b.requests.some((u) => /Host\+Grotesk|gaming-rig-white-480/.test(u)));
  const offHead = await b.evalJs(head);
  await b.goto(url(words)); await sleep(1500);
  const onHead = await b.evalJs(head);
  check(`${words} words: title, description, canonical, robots and JSON-LD are the same with the flag on`, offHead === onHead, offHead.slice(0, 300) + ' / ' + onHead.slice(0, 300));
  await b.goto(url(words, 'old')); await sleep(1000);
  check(`${words} words: ?btg-home=old shows the old Home, and nothing is remembered`, await b.evalJs(`!document.querySelector('.btg-hn') && !Object.keys(localStorage).concat(Object.keys(sessionStorage)).some((k) => /home/i.test(k))`));
  await b.goto(url(words, false)); await sleep(1500);
  check(`${words} words: with no address flag the new look shows`, await b.evalJs(`!!document.querySelector('.btg-hn') && document.querySelectorAll('h1').length === 1`));
  await b.close();
}

// ---------- Failing open ----------
for (const [what, selector] of [['a missing service column', '.fusion-one-fourth'], ['a missing reviews band source', '.fusion-testimonials'], ['a missing area box', '.fusion-reading-box-container']]) {
  const b = await open(1440, 900, false);
  // Takes a piece of the theme's page away just before the bundle (a deferred script) runs.
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') { const e = document.querySelector('${selector}'); if (e) e.remove(); } })` });
  await b.goto(url('new')); await sleep(1500);
  const s = JSON.parse(await b.evalJs(`JSON.stringify({ hn: document.querySelectorAll('.btg-hn, .btg-home-new').length, hero: !!document.querySelector('.btg-hero') && getComputedStyle(document.querySelector('.btg-hero')).visibility, strip: document.querySelectorAll('.fusion-footer .btg-offer-strip').length, ready: document.documentElement.classList.contains('btg-ready'), font: document.querySelectorAll('link[href*="Grotesk"]').length })`));
  check(`fail open, ${what}: the old Home stays, shown, with its slider in the footer`, s.hn === 0 && s.hero === 'visible' && s.strip === 1 && s.ready && s.font === 0, JSON.stringify(s));
  check(`fail open, ${what}: the reason is logged`, b.warnings.some((x) => /btg-home: unexpected page/.test(x)), JSON.stringify(b.warnings));
  await b.close();
}
{
  const b = await open(390, 844, true);
  await b.send('Network.setBlockedURLs', { urls: ['*/dist/btg.js'] });
  await b.goto(url('new')); await sleep(2200);
  check('bundle blocked: the plain Avada Home is shown and readable', await b.evalJs(`getComputedStyle(document.querySelector('#main')).visibility === 'visible' && !document.querySelector('.btg-hn') && document.querySelector('h1').getBoundingClientRect().height > 0 && /Chesterfield/.test(document.querySelector('.post-content').innerText)`));
  await b.close();
}

server.close();
const bad = results.filter((x) => !x).length;
console.log(`${results.length - bad}/${results.length} passed; screenshots in ${out}`);
process.exit(bad ? 1 : 0);

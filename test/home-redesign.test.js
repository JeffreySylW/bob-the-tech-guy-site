// test/home-redesign.test.js — run: node --test test/home-redesign.test.js
// The new Home look behind ?btg-home=new (release plan 2026-11-27). The real functions run on a fake DOM filled with
// the live Home as a browser holds it (test/fixtures/home-dom-old.html; "-new" is the same page after tools/home-copy.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { fakeDocument } = require('./helpers/fake-dom.js');
global.window = global;
require('../dist/btg.js');
const N = () => window.BTGHomeNew;

test('the new look is off unless the address asks for it, and only on the Home', () => {
  const on = (p, q) => N().wanted(p, q, false);
  assert.strictEqual(on('/', ''), false);
  assert.strictEqual(on('/', '?btg-home=new'), true);
  assert.strictEqual(on('/', '?utm=1&btg-home=new'), true);
  assert.strictEqual(on('/', '?btg-home=old'), false);
  assert.strictEqual(on('/', '?btg-home=newer'), false);
  assert.strictEqual(on('/', '?xbtg-home=new'), false);
  assert.strictEqual(on('/about/', '?btg-home=new'), false);
});

test('v1.8.33: the new look is the default', () => {
  assert.strictEqual(N().DEFAULT_ON, true);
});

test('once the default is on (v1.8.33), ?btg-home=old shows the old Home', () => {
  assert.strictEqual(N().wanted('/', '', true), true);
  assert.strictEqual(N().wanted('/', '?btg-home=old', true), false);
  assert.strictEqual(N().wanted('/', '?btg-home=new', true), true);
  assert.strictEqual(N().wanted('/about/', '', true), false);
});

const TOWNS = 'throughout Chesterfield, Midlothian, Chester, Bon Air, Colonial Heights and the greater Richmond area';
test('the area text splits after its first sentence: old words', () => {
  assert.deepStrictEqual(N().splitArea('Bob The Tech Guy has expanded to Virginia! Now providing on-site computer repair, virus removal and networking ' + TOWNS + ' - while continuing to serve our New Jersey customers.'),
    ['Bob The Tech Guy has expanded to Virginia!', 'Now providing on-site computer repair, virus removal and networking ' + TOWNS + ' - while continuing to serve our New Jersey customers.']);
});

test('the area text splits after its first sentence: new words', () => {
  assert.deepStrictEqual(N().splitArea('Bob The Tech Guy has expanded to Virginia and still serves New Jersey customers. On-site computer repair, virus removal and networking ' + TOWNS + '.'),
    ['Bob The Tech Guy has expanded to Virginia and still serves New Jersey customers.', 'On-site computer repair, virus removal and networking ' + TOWNS + '.']);
});

test('one sentence stays whole as the intro line, and initials do not end a sentence', () => {
  assert.deepStrictEqual(N().splitArea('  We serve Chesterfield and nearby towns.  '), ['We serve Chesterfield and nearby towns.', '']);
  assert.deepStrictEqual(N().splitArea('No full stop at all'), ['No full stop at all', '']);
  assert.deepStrictEqual(N().splitArea('Run by a U.S. Marine Corps veteran in St. Louis.'), ['Run by a U.S. Marine Corps veteran in St. Louis.', '']);
  assert.deepStrictEqual(N().splitArea('We cover 5.5 miles. Call us.'), ['We cover 5.5 miles.', 'Call us.']);
});

// ---------- Building the new Home ----------
const fx = (words) => fs.readFileSync(path.join(__dirname, 'fixtures', 'home-dom-' + words + '.html'), 'utf8');
function home(words = 'old', { search = '?btg-home=new', pathname = '/', edit = (s) => s } = {}) {
  const doc = fakeDocument(edit(fx(words)));
  const win = { location: { pathname, search }, listeners: {}, addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); } };
  return { doc, win };
}
const text = (e) => e.textContent.replace(/\s+/g, ' ').trim();
const texts = (root, sel) => root.querySelectorAll(sel).map(text);
const hrefs = (root, sel) => root.querySelectorAll(sel).map((a) => a.getAttribute('href'));
function built(words, opts) {
  const h = home(words, opts);
  assert.strictEqual(N().init(h.doc, h.win), true);
  h.root = h.doc.querySelector('.post-content > .btg-hn');
  return h;
}
const CDN = 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@';
const SITE = (slug) => 'https://bobthetechguy.com/' + slug + '/';
const WORDS = {
  old: {
    h1: 'Computer repair without the runaround. Fixed properly, explained plainly.', lead: '25 years of hands-on IT experience for Chesterfield homes and small businesses.',
    area: 'Now Open in Chesterfield, Virginia!', intro: 'Bob The Tech Guy has expanded to Virginia!', va: /^Now providing on-site .* New Jersey customers\.$/,
    svc: 'Check Out Our Services', pc: 'Diagnostics, tune-ups and fixes that make your computer run like new.', virus: 'Viruses, spyware and malware removed, and we show you what we found.',
    why: 'Why Choose Bob?', cards: ['Veteran Owned & Operated', '25 Years of Experience', '5-Star Track Record', 'Service That Comes to You'],
    veteran: 'Founded and run by a U.S. Marine Corps veteran who brings military discipline to every job.', reviews: 'What Customers Say'
  },
  new: {
    h1: 'Computer repair and networking in Chesterfield, VA', lead: '25 years of hands-on IT experience for homes and small businesses.',
    area: 'Chesterfield, VA and northern New Jersey', intro: 'Bob The Tech Guy has expanded to Virginia and still serves New Jersey customers.', va: /^On-site computer repair, .* greater Richmond area\.$/,
    svc: 'Services', pc: 'Diagnosing performance problems and providing free estimates for solutions.', virus: 'Removing all viruses, spyware, rootkits and other malware.',
    why: 'About Bob', cards: ['Veteran Owned & Operated', '25 Years of Experience', '5-Star Reviews', 'On-Site Service'],
    veteran: 'Founded and run by Bob Dyer, a U.S. Marine Corps veteran.', reviews: 'Customer reviews'
  }
};
const SECTIONS = ['btg-hn-hero', 'btg-hn-offers', 'btg-hn-svc', 'btg-hn-why', 'btg-hn-about', 'btg-hn-reviews', 'btg-hn-area', 'btg-hn-cta'];

for (const words of ['old', 'new']) {
  const W = WORDS[words];

  test(words + ' words: the sections come in the approved order, with one H1', () => {
    const { doc, root } = built(words);
    assert.deepStrictEqual(root.children.map((s) => s.className.split(' ')[0]), SECTIONS);
    assert.deepStrictEqual(texts(doc, 'h1'), [W.h1]);
    assert.deepStrictEqual(texts(root, 'h2').filter((t) => !/^10% off/.test(t)), [W.svc, W.why, W.reviews, W.area, 'Need Computer Repair Services? Need A Quote?']);
    assert.ok(doc.documentElement.classList.contains('btg-home-new'));
  });

  test(words + ' words: the hero shows the page\'s lines, the call button and the hours pill', () => {
    const { root } = built(words), hero = root.querySelector('.btg-hn-hero');
    assert.strictEqual(text(hero.querySelector('.btg-hn-kicker')), 'Now Serving Chesterfield & Greater Richmond, VA');
    assert.strictEqual(text(hero.querySelector('.btg-hn-lead')), W.lead);
    assert.deepStrictEqual(texts(hero, '.btg-hn-actions a'), ['Call 844-TEKGUY-0', 'See service area']);
    assert.deepStrictEqual(hrefs(hero, '.btg-hn-actions a'), ['tel:8448354890', '#btg-hn-area']);
    assert.deepStrictEqual(texts(hero, '.btg-hn-trust span'), ['Veteran-owned & operated', 'Rated 5 stars across every review']);
    assert.strictEqual(text(hero.querySelector('.btg-hn-nj')), 'Still serving northern New Jersey →');
    assert.strictEqual(hero.querySelector('.btg-hn-nj').getAttribute('href'), '#btg-hn-area');
    assert.strictEqual(hero.querySelectorAll('.btg-hours-pill').length, 1);
    assert.strictEqual(hero.querySelector('.btg-hn-byline img').getAttribute('src'), window.BTGBob.PORTRAIT);
  });

  test(words + ' words: six icon service cards; PC Repair and Virus Removal carry the page\'s words and links', () => {
    const { root } = built(words), svc = root.querySelector('.btg-hn-svc');
    assert.deepStrictEqual(texts(svc, '.btg-hn-card h3'), ['PC Repair', 'Virus Removal', 'Screen Replacement', 'Memory Install', 'Operating System Install', 'Hardware Install']);
    assert.deepStrictEqual(texts(svc, '.btg-hn-card p'), [W.pc, W.virus,
      'Bob the Tech Guy replaces broken laptop screens for both PC and Mac laptops.', 'Install RAM into one computer and verify it is recognized.',
      'Microsoft Windows, Mac OS or Linux, installed on a functioning drive.', 'Install a graphics card, hard drive, webcam or other component.']);
    assert.deepStrictEqual(hrefs(svc, 'a.btg-hn-card'), ['computer-tune-up', 'anti-virus', 'screen-replacement', 'memory-install', 'operating-system-install', 'hardware-install'].map(SITE));
    assert.deepStrictEqual(svc.querySelectorAll('.btg-hn-ico').map((i) => /btg-card--([a-z]+)/.exec(i.className)[1]), ['tool', 'shield', 'screen', 'chip', 'window', 'plug']);
    assert.strictEqual(svc.querySelectorAll('img').length, 0, 'no service photos');
    assert.strictEqual(text(svc.querySelector('.btg-hn-more p')), 'More services: Networking, Backup Solutions, Data Recovery Service, Printer Solutions, Parental Controls, Email Setup.');
    assert.deepStrictEqual(hrefs(svc, '.btg-hn-more a'), ['networking', 'backup-solutions', 'data-recovery-service', 'printer-solutions', 'parental-controls', 'email-setup', 'services-2'].map(SITE));
    assert.strictEqual(text(svc.querySelector('.btg-hn-more .btg-hn-btn')), 'All Services');
  });

  test(words + ' words: About Bob keeps the four cards from the page and Bob\'s shop photo', () => {
    const { root } = built(words), why = root.querySelector('.btg-hn-why');
    assert.deepStrictEqual(texts(why, '.btg-hn-item h3'), W.cards);
    assert.strictEqual(texts(why, '.btg-hn-item p')[0], W.veteran);
    assert.strictEqual(why.querySelectorAll('.btg-hn-item p').length, 4);
    const img = why.querySelector('img');
    assert.ok(img.getAttribute('src').endsWith('bob-repairing-pc.jpg'));
    assert.strictEqual(img.getAttribute('loading'), 'lazy');
  });

  test(words + ' words: the four long paragraphs stay, word for word, with their links', () => {
    const before = texts(home(words).doc, '.post-content > p').filter((t) => t.length > 60);
    const { root } = built(words), about = root.querySelector('.btg-hn-about');
    assert.strictEqual(before.length, 4);
    assert.deepStrictEqual(texts(about, 'p'), before);
    assert.deepStrictEqual(hrefs(about, 'a'), ['/anti-virus/', '/about/']);
  });

  test(words + ' words: the Google reviews band is moved, not copied, with the "read all" link under it', () => {
    const h = home(words), band = h.doc.querySelector('.btg-rv');
    N().init(h.doc, h.win);
    assert.strictEqual(h.doc.querySelectorAll('.btg-rv').length, 1);
    assert.strictEqual(h.doc.querySelector('.btg-hn-reviews .btg-rv'), band);
    assert.deepStrictEqual(texts(h.doc, '.btg-hn-reviews .btg-hn-rev-more a'), ['Read all of our customer reviews']);
    assert.deepStrictEqual(hrefs(h.doc, '.btg-hn-reviews .btg-hn-rev-more a'), [SITE('reviews')]);
  });

  test(words + ' words: the area section splits the box text and links to both location pages', () => {
    const { root } = built(words), area = root.querySelector('.btg-hn-area');
    assert.strictEqual(area.getAttribute('id'), 'btg-hn-area');
    assert.strictEqual(text(area.querySelector('.btg-hn-head p')), W.intro);
    assert.deepStrictEqual(texts(area, 'h3'), ['Chesterfield & Greater Richmond', 'Northern New Jersey']);
    const cards = texts(area, '.btg-hn-region-body p');
    assert.match(cards[0], W.va);
    assert.strictEqual(cards[1], 'On-site computer repair, virus removal and networking in Pompton Lakes, Wyckoff, Ramsey and nearby.');
    assert.deepStrictEqual(texts(area, 'a'), ['Call 844-TEKGUY-0', 'See Chesterfield service', 'Call (862) 210-5656', 'See every NJ town we serve']);
    assert.deepStrictEqual(hrefs(area, 'a'), ['tel:8448354890', SITE('best-computer-repair-chesterfield-va'), 'tel:8622105656', SITE('northern-new-jersey')]);
  });

  test(words + ' words: the closing box has the page\'s question, the phone and the email', () => {
    const { root } = built(words), cta = root.querySelector('.btg-hn-cta');
    assert.deepStrictEqual(texts(cta, 'a'), ['Call 844-TEKGUY-0', 'info@bobthetechguy.com']);
    assert.deepStrictEqual(hrefs(cta, 'a'), ['tel:+18448354890', 'mailto:info@bobthetechguy.com']);
  });

  test(words + ' words: dropped lines are gone from the page, not hidden, and nothing is there twice', () => {
    const { doc, root } = built(words), content = doc.querySelector('.post-content'), all = text(content);
    for (const gone of ['Browse the full menu', 'done right.', 'Contact Us Today', 'New hardware', 'Learn More', 'Call Now']) assert.ok(!all.includes(gone), gone);
    assert.strictEqual(all.split('Rated 5 stars across every review').length - 1, 1);
    assert.strictEqual(doc.querySelectorAll('.btg-hero, .btg-rig-pop, .fusion-reading-box-container, .fusion-one-fourth, .fusion-content-boxes, .fusion-title').length, 0);
    assert.deepStrictEqual(content.children.filter((c) => !['style', 'script', 'link'].includes(c.localName)), [root]);
    assert.strictEqual(root.querySelectorAll('[hidden]').length, 0);
    const headings = texts(root, 'h1, h2, h3').filter((t) => !/^10% off/.test(t));
    assert.strictEqual(new Set(headings).size, headings.length);
  });

  test(words + ' words: every link the old Home had in its text is still there', () => {
    const old = home(words).doc;
    const before = hrefs(old, '.post-content a[href]').filter((h) => !['/contact-2/#btg-hours', '/hardware-install/'].includes(h));
    const { doc } = built(words), after = new Set(hrefs(doc, '.post-content a[href]'));
    assert.ok(before.length > 8);
    assert.deepStrictEqual([...new Set(before)].filter((h) => !after.has(h) && !/maps\.google/.test(h)), []);
  });
}

test('the one offer slider moves under the hero; there is never a second copy', () => {
  const h = home('old'), strip = h.doc.querySelector('.fusion-footer .btg-offer-strip');
  assert.ok(strip, 'the fixture has the footer strip');
  N().init(h.doc, h.win);
  assert.deepStrictEqual(h.doc.querySelectorAll('.btg-offer-strip'), [strip]);
  const section = h.doc.querySelector('.btg-hn-offers');
  assert.ok(section.contains(strip));
  assert.strictEqual(section.getAttribute('aria-label'), 'Current offers');
  assert.strictEqual(section.querySelectorAll('h3').length, 0);
  assert.strictEqual(h.doc.querySelectorAll('.btg-hn .fusion-footer, .btg-hn .fusion-footer-widget-area').length, 0, 'it does not borrow the footer\'s class names');
});

test('the hero is told the header\'s height, so heading and photo fill the first screen under it', () => {
  const h = home('new');
  h.doc.querySelector('.fusion-header-wrapper').offsetHeight = 132;
  N().init(h.doc, h.win);
  assert.match(h.doc.querySelector('.btg-hn').getAttribute('style'), /--btg-hn-hdr: 132px/);
  assert.strictEqual(built('new').root.getAttribute('style'), null, 'unknown height: the stylesheet\'s own default');
});

test('without an offer strip or an hours pill the new look still builds, minus that piece', () => {
  const h = home('new');
  for (const s of ['.btg-offer-strip', '.btg-hours-pill-wrap']) { const e = h.doc.querySelector(s); e.parentNode.removeChild(e); }
  assert.strictEqual(N().init(h.doc, h.win), true);
  assert.strictEqual(h.doc.querySelectorAll('.btg-hn-offers, .btg-hours-pill').length, 0);
});

test('the hero photo is the approved rig: 480px copy for phones, high priority, never lazy, sized', () => {
  const { root } = built('new'), pic = root.querySelector('.btg-hn-photo picture'), img = pic.querySelector('img'), src = pic.querySelector('source');
  assert.strictEqual(src.getAttribute('media'), '(max-width: 600px)');
  assert.strictEqual(src.getAttribute('srcset'), CDN + 'v1.8.32/dist/brand/photos/gaming-rig-white-480.jpg');
  assert.strictEqual(img.getAttribute('src'), CDN + 'v1.8.21/dist/brand/photos/gaming-rig-white.jpg');
  assert.strictEqual(img.getAttribute('srcset'), CDN + 'v1.8.32/dist/brand/photos/gaming-rig-white-480.jpg 480w, ' + CDN + 'v1.8.21/dist/brand/photos/gaming-rig-white.jpg 800w');
  assert.strictEqual(img.getAttribute('sizes'), '(max-width: 900px) 342px, 568px');
  assert.strictEqual(img.getAttribute('fetchpriority'), 'high');
  assert.strictEqual(img.getAttribute('loading'), null);
  assert.strictEqual(img.getAttribute('width') + 'x' + img.getAttribute('height'), '800x617');
  assert.ok(fs.statSync(path.join(__dirname, '..', 'dist', 'brand', 'photos', 'gaming-rig-white-480.jpg')).size < 60000);
});

test('PHOTO_BASE stays at v1.8.21', () => {
  assert.strictEqual(window.BTGBob.PHOTO_BASE, CDN + 'v1.8.21/dist/brand/photos/');
});

test('Host Grotesk loads once, with swap, only when the new look is built', () => {
  const fonts = (doc) => doc.head.querySelectorAll('link[href*="Host+Grotesk"]');
  const on = built('new');
  assert.strictEqual(fonts(on.doc).length, 1);
  assert.match(fonts(on.doc)[0].getAttribute('href'), /^https:\/\/fonts\.googleapis\.com\/css2\?family=Host\+Grotesk.*&display=swap$/);
  assert.strictEqual(N().init(on.doc, on.win), false, 'a second run does nothing');
  assert.strictEqual(fonts(on.doc).length, 1);
  assert.strictEqual(on.doc.querySelectorAll('.btg-hn').length, 1);
});

test('the flag is never stored, linked or mirrored into the title or head tags', () => {
  const h = home('new');
  Object.defineProperty(h.win, 'localStorage', { get() { throw new Error('the flag is never stored'); } });
  Object.defineProperty(h.win, 'sessionStorage', { get() { throw new Error('the flag is never stored'); } });
  h.doc.title = 'Computer Repair in Chesterfield, VA | Bob The Tech Guy';
  N().init(h.doc, h.win);
  assert.strictEqual(h.doc.title, 'Computer Repair in Chesterfield, VA | Bob The Tech Guy');
  assert.strictEqual(h.doc.head.querySelectorAll('meta').length, 0);
  assert.strictEqual(h.doc.querySelectorAll('a[href*="btg-home="]').length, 0);
  assert.doesNotMatch(h.doc.querySelector('.btg-hn').textContent, /mock-?up/i);
});

// ---------- Offers (release plan section 3) ----------
test('the two shorter offer texts; the other offers keep theirs', () => {
  const body = Object.fromEntries(window.BTGOffer.OFFERS.map((o) => [o.key, o.body]));
  assert.deepStrictEqual(body, {
    new: 'Take 10% off any service. Mention this offer when you call or book.',
    spring: 'Or put it toward any service of your choice. Mention this offer when you call or book.',
    fall: 'Or put it toward any service of your choice. Get running smoothly before winter.',
    holiday: 'Applies to a new-computer setup or any other service.',
    veterans: 'From one veteran to another, thank you. Tell Bob about your service when you call or book.'
  });
});

test('how many offers run, at every edge of every window (Dec 31 to Jan 1 too)', () => {
  const at = (y, m, d, h = 12) => window.BTGOffer.choose(new Date(y, m - 1, d, h), []).offers.map((o) => o.key).join(' ');
  const two = 'new veterans';
  assert.strictEqual(at(2026, 12, 31, 23), 'new holiday veterans');
  assert.strictEqual(at(2027, 1, 1, 0), two);
  assert.strictEqual(at(2027, 2, 28), two);
  assert.strictEqual(at(2028, 2, 29), two);
  assert.strictEqual(at(2027, 3, 1), 'new spring veterans');
  assert.strictEqual(at(2027, 4, 30), 'new spring veterans');
  assert.strictEqual(at(2027, 5, 1), two);
  assert.strictEqual(at(2027, 9, 14), two);
  assert.strictEqual(at(2027, 9, 15), 'new fall veterans');
  assert.strictEqual(at(2027, 11, 15), 'new fall veterans');
  assert.strictEqual(at(2027, 11, 16), two);
  assert.strictEqual(at(2027, 11, 19), two);
  assert.strictEqual(at(2027, 11, 20), 'new holiday veterans');
});

test('the offer window is pinned to the tallest running offer, without touching the slider', () => {
  const HEIGHT = { '10% off your first service': 200, '10% off a new-computer setup': 240, '10% off for veterans': 180 };
  const h = built('new'), slide = h.doc.querySelector('.btg-hn-offers .btg-offer-slide'), strip = h.doc.querySelector('.btg-offer-strip');
  const clone = slide.cloneNode.bind(slide);
  slide.cloneNode = (deep) => {
    const probe = clone(deep);
    Object.defineProperty(probe, 'offsetHeight', { get: () => HEIGHT[probe.querySelector('.btg-offer-title').textContent] });
    return probe;
  };
  const before = strip.innerHTML.replace(/ data-min-height="[^"]*"/g, '');
  assert.strictEqual(window.BTGHomeNew.pinOffer(h.doc, new Date(2026, 11, 10)), true);
  assert.strictEqual(slide.style.minHeight, '240px');
  window.BTGHomeNew.pinOffer(h.doc, new Date(2027, 5, 1)); // holiday not running
  assert.strictEqual(slide.style.minHeight, '200px');
  assert.strictEqual(strip.querySelectorAll('.btg-offer-slide').length, 1);
  assert.strictEqual(strip.innerHTML.replace(/ data-min-height="[^"]*"/g, ''), before);
});

test('the offer window is pinned again on load and when its width changes', () => {
  const h = built('new');
  assert.deepStrictEqual(Object.keys(h.win.listeners).sort(), ['load', 'resize']);
});

test('the page\'s start-up builds the new Home last, after the offer slider exists', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'btg.js'), 'utf8');
  const run = js.slice(js.indexOf('function run()'));
  assert.ok(run.indexOf('BTGHomeNew.init(') > run.indexOf('BTGOffer.initForm('));
  assert.ok(run.indexOf('BTGHomeNew.init(') < run.indexOf("classList.add('btg-ready')"), 'swapped before the page is revealed');
  // The old rig banner comes after: on the new look it finds no place to go, so its big photo is never asked for.
  assert.ok(run.indexOf('BTGBob.initRig(') > run.indexOf('BTGHomeNew.init('));
});

test('after the new look is built the old rig banner is not added; if the build fails it still is', () => {
  const without = (s) => { const d = fakeDocument(s), rig = d.querySelector('.btg-rig-pop'); rig.parentNode.removeChild(rig); return d.body.innerHTML; };
  const on = built('new', { edit: without });
  assert.strictEqual(window.BTGBob.initRig(on.doc, on.win), false);
  assert.strictEqual(on.doc.querySelectorAll('.btg-rig-pop').length, 0);
  const off = home('new', { edit: without, search: '?btg-home=old' });
  assert.strictEqual(N().init(off.doc, off.win), false);
  assert.strictEqual(window.BTGBob.initRig(off.doc, off.win), true);
  assert.strictEqual(off.doc.querySelectorAll('.btg-rig-pop').length, 1);
});

test('every new style rule needs the new Home\'s class, so none applies with the flag off', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'dist', 'btg.css'), 'utf8');
  const added = css.slice(css.indexOf('/* The new Home look')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes btg-hn-rise \{[^\n]*\}/, '');
  const selectors = added.replace(/@media[^{]*\{/g, '').match(/[^{}]+(?=\{)/g).flatMap((s) => s.split(/,(?![^()]*\))/)).map((s) => s.trim());
  assert.ok(selectors.length > 80, 'rules found: ' + selectors.length);
  assert.deepStrictEqual(selectors.filter((s) => !s.startsWith('html.btg-home-new ')), []);
});

// ---------- Failing open: the old Home stays exactly as it was ----------
const snapshot = (doc) => doc.documentElement.outerHTML;
function stays(words, opts, what) {
  const h = home(words, opts), before = snapshot(h.doc);
  assert.throws(() => N().init(h.doc, h.win), undefined, what);
  assert.strictEqual(snapshot(h.doc), before, what + ': the page changed');
}

test('with no address flag the Home gets the new look', () => {
  const h = home('new', { search: '' });
  assert.strictEqual(N().init(h.doc, h.win), true);
});

test('?btg-home=old, or any other page: nothing at all changes', () => {
  for (const opts of [{ search: '?btg-home=old' }, { pathname: '/about/' }]) {
    const h = home('old', opts), before = snapshot(h.doc);
    assert.strictEqual(N().init(h.doc, h.win), false);
    assert.strictEqual(snapshot(h.doc), before);
  }
});

test('a builder that throws halfway leaves the page unchanged, wherever it throws', () => {
  const count = home('new'); let calls = 0;
  const real = count.doc.createElement; count.doc.createElement = (t) => { calls++; return real(t); };
  N().init(count.doc, count.win);
  assert.ok(calls > 40, 'elements made: ' + calls);
  for (let at = 1; at <= calls; at += 1) {
    const h = home('new'), before = snapshot(h.doc), make = h.doc.createElement; let n = 0;
    h.doc.createElement = (t) => { if (++n === at) throw new Error('boom at ' + at); return make(t); };
    assert.throws(() => N().init(h.doc, h.win), /boom/);
    assert.strictEqual(snapshot(h.doc), before, 'changed after failing at element ' + at);
  }
});

test('a missing piece of the page means the old Home stays', () => {
  const drop = (selector) => ({ edit: (s) => { const d = fakeDocument(s), e = d.querySelector(selector); assert.ok(e, selector); e.parentNode.removeChild(e); return d.body.innerHTML; } });
  for (const selector of ['.btg-hero-title', '.btg-hero-lede', '.btg-hero-eyebrow', '.btg-hero-cta', '.btg-hero', '.fusion-reading-box-container', '.reading-box-description',
    '.fusion-one-fourth', '.fusion-content-boxes', '.content-box-column', '.content-box-heading', '.content-container', '.fusion-title', '.btg-rv', '.post-content > center', '.post-content']) {
    stays('old', drop(selector), 'without ' + selector);
  }
});

test('a block Bob added or moved means the old Home stays (nothing of his silently disappears)', () => {
  const swap = (a, b) => ({ edit: (s) => { assert.ok(s.includes(a), a); return s.replace(a, () => b); } });
  const after = (marker, html) => swap(marker, html + marker);
  stays('new', after('<div class="fusion-one-fourth', '<div class="fusion-text"><p>Gift cards now on sale</p></div>'), 'a new text block');
  stays('new', after('<div class="fusion-one-fourth', '<div class="fusion-image"><img src="x.jpg" alt=""></div>'), 'a new picture');
  stays('new', after('<section class="btg-rv', '<p><a href="/gift-cards/">Gift cards</a></p>'), 'a new link');
  stays('new', after('<p class="btg-hero-lede"', '<p>Closed on Friday</p>'), 'a new line in the hero');
  stays('new', swap('<div class="reading-box-description">Bob The Tech Guy', '<div class="reading-box-description"><a href="/offer/">See this</a> Bob The Tech Guy'), 'a link inside the area text');
  for (const tag of ['audio', 'embed', 'object', 'canvas', 'button']) stays('new', after('<div class="fusion-one-fourth', '<div><' + tag + '></' + tag + '></div>'), 'a new ' + tag);
  stays('new', { edit: (s) => s.replace('href="https://bobthetechguy.com/anti-virus/"', 'href="https://bobthetechguy.com/virus/"') }, 'a service link that moved');
  stays('new', { edit: (s) => { const d = fakeDocument(s), pc = d.querySelector('.post-content'); pc.appendChild(pc.querySelector('.fusion-content-boxes')); return d.body.innerHTML; } }, 'a moved block');
});

test('Bob\'s own text edits show in the new look', () => {
  const { root } = built('new', { edit: (s) => s.replace('Every rated customer review is five stars.', 'Five stars, every time.').replace('>Customer reviews</h2>', '>What people say</h2>') });
  assert.ok(texts(root, '.btg-hn-item p').includes('Five stars, every time.'));
  assert.ok(texts(root, 'h2').includes('What people say'));
});

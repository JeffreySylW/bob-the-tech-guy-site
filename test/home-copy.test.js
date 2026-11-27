// test/home-copy.test.js — run: node --test test/home-copy.test.js
// The text-only edit of the Home page (2318) from the release plan, section 2 (vault "Home Redesign Release Plan").
// The page below is a FIXTURE in shortcode form, not the real content: that test is release step A4, on the local clone.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const HC = require('../tools/home-copy.js');
const page = fs.readFileSync(path.join(__dirname, 'fixtures', 'home-2318.FIXTURE-not-real.html'), 'utf8');

// The plan's table, typed out here on purpose: the tool's own list is not the source of truth for these tests.
const PLAN = [
  ['Computer repair without the runaround. <strong>Fixed properly, explained plainly.</strong>', 'Computer repair and networking in Chesterfield, VA'],
  ['25 years of hands-on IT experience for Chesterfield homes and small businesses.', '25 years of hands-on IT experience for homes and small businesses.'],
  ['Now Open in Chesterfield, Virginia!', 'Chesterfield, VA and northern New Jersey'],
  ['Bob The Tech Guy has expanded to Virginia! Now providing on-site computer repair, virus removal and networking throughout Chesterfield, Midlothian, Chester, Bon Air, Colonial Heights and the greater Richmond area - while continuing to serve our New Jersey customers.',
    'Bob The Tech Guy has expanded to Virginia and still serves New Jersey customers. On-site computer repair, virus removal and networking throughout Chesterfield, Midlothian, Chester, Bon Air, Colonial Heights and the greater Richmond area.'],
  ['Check Out Our Services', 'Services'],
  ['Diagnostics, tune-ups and fixes that make your computer run like new.', 'Diagnosing performance problems and providing free estimates for solutions.'],
  ['Viruses, spyware and malware removed, and we show you what we found.', 'Removing all viruses, spyware, rootkits and other malware.'],
  ['Why Choose Bob?', 'About Bob'],
  ['Founded and run by a U.S. Marine Corps veteran who brings military discipline to every job.', 'Founded and run by Bob Dyer, a U.S. Marine Corps veteran.'],
  ['A quarter century in IT &mdash; from home PCs to corporate networks, Bob has fixed it all.', 'Troubleshooting computer and networking issues, including cabling and switching.'],
  ['5-Star Track Record', '5-Star Reviews'],
  ['An impeccable customer record, built one happy client at a time.', 'Every rated customer review is five stars.'],
  ['Service That Comes to You', 'On-Site Service'],
  ['What Customers Say', 'Customer reviews'],
];
// The fixture with exactly the plan's replacements, made by hand-rolled split/join.
const expected = PLAN.reduce((s, [a, b]) => s.split(a).join(b), page);

test('every old string is in the fixture exactly once (the fixture is usable)', () => {
  PLAN.forEach(([a], i) => assert.strictEqual(page.split(a).length - 1, 1, 'row ' + (i + 1)));
});

test('edit() makes the plan\'s 14 replacements and nothing else', () => {
  const out = HC.edit(page);
  assert.strictEqual(out, expected);
  assert.ok(out.includes('<h1 class="btg-hero-title">Computer repair and networking in Chesterfield, VA</h1>'));
  assert.ok(out.includes('title="Chesterfield, VA and northern New Jersey"'));
  assert.ok(out.includes('title="5-Star Reviews"'));
  assert.ok(out.includes('<center><h2><strong>Services</strong></h2></center>'));
});

test('edit() keeps "$" sequences in the page as they are', () => {
  const dollars = page.replace('[tagline_box', () => "<p>Cost: $$ and $& and $'</p>\n[tagline_box");
  assert.ok(HC.edit(dollars).includes("<p>Cost: $$ and $& and $'</p>"));
});

test('edit() refuses a page that is already edited', () => {
  assert.throws(() => HC.edit(expected), /already edited/i);
});

test('edit() refuses a half-edited page and names the rows', () => {
  const half = page.split(PLAN[4][0]).join(PLAN[4][1]);
  assert.throws(() => HC.edit(half), /row 5 .*found 0 times/);
});

test('edit() refuses a page where an old string is missing, changed or there twice', () => {
  assert.throws(() => HC.edit(page.replace('&mdash;', '—')), /row 10 .*found 0 times/);
  assert.throws(() => HC.edit(page + '\n<p>Why Choose Bob?</p>'), /row 8 .*found 2 times/);
  assert.throws(() => HC.edit(page.replace(' - while continuing', ' &#8211; while continuing')), /row 4 .*found 0 times/);
});

test('edit() refuses anything that is not the Home page', () => {
  assert.throws(() => HC.edit('<p>Hello</p>'), /Nothing was changed/);
  assert.throws(() => HC.edit(''), /Nothing was changed/);
  assert.throws(() => HC.edit(undefined), /Nothing was changed/);
});

test('edit() refuses a page whose H1 is not where it should be', () => {
  const moved = page.replace('<h1 class="btg-hero-title">', '<h2 class="btg-hero-title">').replace('</strong></h1>', '</strong></h2>');
  assert.throws(() => HC.edit(moved), /H1/);
});

test('problems() passes the real edit', () => {
  assert.deepStrictEqual(HC.problems(page, expected), []);
});

test('problems() catches any change that is not on the list', () => {
  const bad = (out, what) => {
    assert.notStrictEqual(out, expected, what + ': this tampering changed nothing, so the check proves nothing');
    assert.ok(HC.problems(page, out).length > 0, what);
  };
  bad(page, 'nothing edited');
  bad(expected.replace('military', 'Military').replace('Certified Computer', 'Computer'), 'a word elsewhere');
  bad(expected + ' ', 'a trailing character');
  bad(expected.slice(0, -1), 'a missing character');
  bad(expected.replace('href="/anti-virus/"', 'href="/"'), 'a link');
  bad(expected.replace('link="https://bobthetechguy.com/networking/"', 'link=""'), 'a shortcode link');
  bad(expected.replace(/<img [^>]*>/, ''), 'an image');
  bad(expected.replace('[/content_boxes]', ''), 'a shortcode');
  bad(expected.replace('<center><h2><strong>Services</strong></h2></center>', '<center><h2>Services</h2></center>'), 'another bold pair');
  bad(expected.replace('Computer repair and networking in Chesterfield, VA</h1>', '<strong>Computer repair and networking in Chesterfield, VA</strong></h1>'), 'bold left in the H1');
  bad(expected.split(PLAN[10][1]).join(PLAN[10][0]), 'one row left undone');
});

test('new text inside a shortcode attribute has no quote or square bracket', () => {
  [3, 4, 11, 13].forEach((row) => assert.doesNotMatch(PLAN[row - 1][1], /["\[\]]/, 'row ' + row));
  assert.deepStrictEqual(HC.ROWS.map((r) => [r.from, r.to]), PLAN);
});

test('there is no reverse function: undo is writing the saved copy back', () => {
  assert.deepStrictEqual(Object.keys(HC).sort(), ['ROWS', 'edit', 'problems']);
});

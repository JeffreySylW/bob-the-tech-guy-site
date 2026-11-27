// tools/home-copy.js
// The text-only edit of the Home page (WordPress page 2318) for the Home release: 14 exact replacements in the page's
// RAW source (vault "Home Redesign Release Plan", section 2). Nothing else changes: no shortcode, link, image or tag,
// except the <strong> pair inside the H1 (row 1). There is deliberately no reverse function: undo is writing the saved
// copy of the page back.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BTGHomeCopy = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Rows 3, 4, 11 and 13 sit inside shortcode attributes, so their new text has no quote or square bracket.
  var ROWS = [
    ['H1', 'Computer repair without the runaround. <strong>Fixed properly, explained plainly.</strong>', 'Computer repair and networking in Chesterfield, VA'],
    ['hero sentence', '25 years of hands-on IT experience for Chesterfield homes and small businesses.', '25 years of hands-on IT experience for homes and small businesses.'],
    ['area heading', 'Now Open in Chesterfield, Virginia!', 'Chesterfield, VA and northern New Jersey'],
    ['area text', 'Bob The Tech Guy has expanded to Virginia! Now providing on-site computer repair, virus removal and networking throughout Chesterfield, Midlothian, Chester, Bon Air, Colonial Heights and the greater Richmond area - while continuing to serve our New Jersey customers.',
      'Bob The Tech Guy has expanded to Virginia and still serves New Jersey customers. On-site computer repair, virus removal and networking throughout Chesterfield, Midlothian, Chester, Bon Air, Colonial Heights and the greater Richmond area.'],
    ['services heading', 'Check Out Our Services', 'Services'],
    ['PC Repair', 'Diagnostics, tune-ups and fixes that make your computer run like new.', 'Diagnosing performance problems and providing free estimates for solutions.'],
    ['Virus Removal', 'Viruses, spyware and malware removed, and we show you what we found.', 'Removing all viruses, spyware, rootkits and other malware.'],
    ['about heading', 'Why Choose Bob?', 'About Bob'],
    ['veteran card', 'Founded and run by a U.S. Marine Corps veteran who brings military discipline to every job.', 'Founded and run by Bob Dyer, a U.S. Marine Corps veteran.'],
    ['experience card', 'A quarter century in IT &mdash; from home PCs to corporate networks, Bob has fixed it all.', 'Troubleshooting computer and networking issues, including cabling and switching.'],
    ['reviews card title', '5-Star Track Record', '5-Star Reviews'],
    ['reviews card', 'An impeccable customer record, built one happy client at a time.', 'Every rated customer review is five stars.'],
    ['on-site card title', 'Service That Comes to You', 'On-Site Service'],
    ['reviews heading', 'What Customers Say', 'Customer reviews']
  ].map(function (r) { return { what: r[0], from: r[1], to: r[2] }; });
  var H1_OPEN = '<h1 class="btg-hero-title">';

  function count(s, part) { return s.split(part).length - 1; }

  function edit(raw) {
    var found = ROWS.map(function (r) { return count(String(raw), r.from); });
    var wrong = ROWS.map(function (r, i) { return found[i] === 1 ? null : 'row ' + (i + 1) + ' (' + r.what + ') found ' + found[i] + ' times'; }).filter(Boolean);
    if (wrong.length) {
      var done = found.every(function (n) { return n === 0; }) && ROWS.every(function (r) { return count(String(raw), r.to) > 0; });
      throw new Error((done ? 'This page is already edited.' : 'Unexpected page: ' + wrong.join('; ') + '.') + ' Nothing was changed.');
    }
    if (count(raw, H1_OPEN + ROWS[0].from + '</h1>') !== 1) throw new Error('Unexpected page: the old heading is not the H1 (' + H1_OPEN + '). Nothing was changed.');
    // split/join, never String.replace: replace() would rewrite "$" sequences.
    var out = ROWS.reduce(function (s, r) { return s.split(r.from).join(r.to); }, raw);
    var bad = problems(raw, out);
    if (bad.length) throw new Error('The edit failed its own check: ' + bad.join('; ') + '. Nothing was changed.');
    return out;
  }

  function all(s, re) { return s.match(re) || []; }
  // Everything that must come through untouched, listed in document order.
  var KEPT = {
    'tags': function (s) { return all(s, /<[^>]*>/g); },
    'links': function (s) { return all(s, /\b(?:href|link|linktext|src)="[^"]*"/g); },
    'images': function (s) { return all(s, /<img\b[^>]*>/g); },
    // Shortcodes by name and attribute names (the listed attribute values are what changes).
    'shortcodes': function (s) { return all(s, /\[\/?[a-z_]+(?:\s+[a-z_]+="[^"]*")*\s*\]/g).map(function (c) { return c.replace(/="[^"]*"/g, ''); }); }
  };

  // Checks a result against the page it was made from, without using edit(): walking both side by side, they may
  // differ only where a listed old string became its new one, each row once; tags, links, images and shortcodes are
  // then compared as lists. Returns what is wrong, or an empty list.
  function problems(before, after) {
    var out = [], used = [], i = 0, j = 0, k, r;
    while (i < before.length) {
      for (k = 0; k < ROWS.length; k++) if (!used[k] && before.startsWith(ROWS[k].from, i)) break;
      if (k < ROWS.length) {
        r = ROWS[k];
        if (!after.startsWith(r.to, j)) { out.push('row ' + (k + 1) + ' (' + r.what + ') was not replaced with its new text'); break; }
        used[k] = true; i += r.from.length; j += r.to.length;
      } else if (before.charAt(i) === after.charAt(j)) { i++; j++; } else { out.push('text differs outside the list, near "' + before.slice(i, i + 40) + '"'); break; }
    }
    if (!out.length && j !== after.length) out.push('text was added at the end');
    if (!out.length) ROWS.forEach(function (row, n) { if (!used[n]) out.push('row ' + (n + 1) + ' (' + row.what + ') is not on the page'); });
    if (count(after, H1_OPEN + ROWS[0].to + '</h1>') !== 1) out.push('the new H1 is not in place');
    // The one allowed tag change: the <strong> pair that was inside the H1.
    var allowed = before.split(ROWS[0].from).join(ROWS[0].from.replace(/<\/?strong>/g, ''));
    Object.keys(KEPT).forEach(function (what) {
      if (KEPT[what](allowed).join('\n') !== KEPT[what](after).join('\n')) out.push(what + ' differ');
    });
    return out;
  }

  return { ROWS: ROWS, edit: edit, problems: problems };
});

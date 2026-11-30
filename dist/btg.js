/* 01-accordion.js */
window.BTGAccordion = (function () {
  function toggle(button) {
    var item = button.closest('.btg-faq-item');
    var answer = item.querySelector('.btg-faq-answer');
    var isOpen = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!isOpen));
    if (isOpen) {
      answer.setAttribute('hidden', '');
    } else {
      answer.removeAttribute('hidden');
    }
  }

  function init(root) {
    root = root || document;
    root.querySelectorAll('.btg-faq-question').forEach(function (button) {
      button.addEventListener('click', function () {
        toggle(button);
      });
    });
  }

  return { init: init };
})();

/* 02-sticky-cta.js */
window.BTGStickyCTA = (function () {
  function init(phoneNumber, phoneHref) {
    var bar = document.createElement('div');
    bar.className = 'btg-sticky-cta';
    bar.setAttribute('hidden', '');

    var link = document.createElement('a');
    link.className = 'btg-sticky-cta-link';
    link.href = phoneHref;
    link.textContent = 'Call ' + phoneNumber;

    bar.appendChild(link);
    document.body.appendChild(bar);

    var THRESHOLD = 400;
    function onScroll() {
      if (window.scrollY > THRESHOLD) {
        bar.removeAttribute('hidden');
      } else {
        bar.setAttribute('hidden', '');
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  return { init: init };
})();

/* 03-scroll-reveal.js */
window.BTGScrollReveal = (function () {
  function init(root) {
    root = root || document;
    var elements = root.querySelectorAll('[data-btg-reveal]');
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      elements.forEach(function (el) {
        el.classList.add('btg-revealed');
      });
      return;
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('btg-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );

    elements.forEach(function (el) {
      observer.observe(el);
    });
  }

  return { init: init };
})();

/* 04-schema-meta.js */
window.BTGSchema = (function () {
  // Locality only (Jeff, 2026-10-20): town, state and country, never a street or ZIP. Copied field by field, so a
  // streetAddress or postalCode passed in by mistake is dropped (Rules: the Virginia street address is never shown).
  function localityAddress(a) {
    if (!a || !a.addressLocality) return undefined;
    return { '@type': 'PostalAddress', addressLocality: a.addressLocality, addressRegion: a.addressRegion, addressCountry: a.addressCountry };
  }

  function buildLocalBusiness(opts) {
    // Deliberately built field-by-field from an allowlist, never by spreading
    // `opts` — that's what guarantees a street address can't sneak in through a
    // future caller mistake.
    return {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      '@id': opts['@id'],
      name: opts.name,
      image: opts.image,
      logo: opts.logo,
      email: opts.email,
      founder: opts.founder,
      telephone: opts.telephone,
      address: localityAddress(opts.address),
      url: opts.url,
      openingHoursSpecification: opts.openingHoursSpecification,
      areaServed: opts.areaServed,
      priceRange: opts.priceRange,
      sameAs: opts.sameAs,
    };
  }

  // True when the page already carries a JSON-LD block with this @id (since v1.8.21 the head field prints the
  // business block server-side). Matched by @id, not @type: the reviews plugin has its own LocalBusiness.
  function hasId(doc, id) {
    return Array.prototype.some.call(doc.querySelectorAll('script[type="application/ld+json"]'), function (s) {
      try { return JSON.parse(s.textContent)['@id'] === id; } catch (e) { return false; }
    });
  }

  function inject(opts) {
    if (hasId(document, opts['@id'])) return false;
    var schema = buildLocalBusiness(opts);
    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
    return true;
  }

  function injectRaw(obj) {
    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(obj);
    document.head.appendChild(script);
  }

  return { buildLocalBusiness: buildLocalBusiness, localityAddress: localityAddress, hasId: hasId, inject: inject, injectRaw: injectRaw };
})();

window.BTGMeta = (function () {
  function setDescription(text) {
    var tag = document.head.querySelector('meta[name="description"]');
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', 'description');
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', text);
  }

  return { setDescription: setDescription };
})();

/* 05-init.js */
window.BTGInit = (function () {
  // Removes the Avada theme's own auto-rendered page-title bar
  // (.fusion-page-title-bar, which wraps an <h1 class="entry-title">) when
  // this page has a .btg-hero — the hero is the page's one canonical <h1>,
  // and this element isn't reachable at Editor level through WordPress's
  // REST API (its per-page "hide title bar" setting is unregistered custom
  // postmeta), so it's cleaned up here at runtime instead. Scoped strictly
  // to hero pages: a page with no .btg-hero is never touched.
  function removeDuplicateTitleBar(doc) {
    var hero = doc.querySelector('.btg-hero');
    if (!hero) return false;
    var bar = doc.querySelector('.fusion-page-title-bar');
    if (bar && bar.parentNode) {
      bar.parentNode.removeChild(bar);
      return true;
    }
    return false;
  }

  // Removes the homepage's old Revolution Slider banner ("KEEP YOUR SYSTEM
  // CLEAN AND RUNNING FAST!" etc.) so the new hero is the first thing
  // visitors see instead of a second, lower-quality banner stacked above
  // it. The slider is rendered by the theme via an Avada "Fusion Page
  // Options > Sliders" page setting — the same unregistered-postmeta
  // situation as the duplicate title bar — into a #sliders-container div
  // that exists on every page but is only ever populated (has children) on
  // the homepage; every other in-scope page already renders it empty, so
  // checking for children rather than hardcoding a page ID keeps this
  // correct even if that changes. Scoped strictly to hero pages, same as
  // removeDuplicateTitleBar.
  function removeHomeSlider(doc) {
    var hero = doc.querySelector('.btg-hero');
    if (!hero) return false;
    var slider = doc.getElementById('sliders-container');
    if (slider && slider.children && slider.children.length > 0 && slider.parentNode) {
      slider.parentNode.removeChild(slider);
      return true;
    }
    return false;
  }


  var SCHEMA = {
    '@id': 'https://bobthetechguy.com/#business',
    name: 'Bob The Tech Guy',
    get image() { return window.BTGBob ? window.BTGBob.PORTRAIT : undefined; },
    logo: 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@v1.8.6/dist/brand/logo-564x160.png',
    email: 'info@bobthetechguy.com',
    founder: { '@type': 'Person', name: 'Bob Dyer' },
    telephone: '+18448354890',
    url: 'https://bobthetechguy.com/',
    get openingHoursSpecification() { return window.BTGHours ? window.BTGHours.schemaHours() : undefined; },
    // Locality only, approved by Jeff 2026-10-20 (v1.8.22): no street, no ZIP.
    address: { addressLocality: 'Chesterfield', addressRegion: 'VA', addressCountry: 'US' },
    // Places, not strings, so search engines can match each town (v1.8.7).
    areaServed: [['Chesterfield', 'Virginia'], ['Midlothian', 'Virginia'], ['Chester', 'Virginia'], ['Bon Air', 'Virginia'],
      ['Brandermill', 'Virginia'], ['Woodlake', 'Virginia'], ['Moseley', 'Virginia'], ['Colonial Heights', 'Virginia'],
      ['Richmond', 'Virginia'], ['Pompton Lakes', 'New Jersey']].map(function (t) {
      return { '@type': 'City', name: t[0], containedInPlace: { '@type': 'State', name: t[1] } };
    }),
    priceRange: '$$',
    sameAs: ['https://maps.google.com/?cid=12486145650775343960', 'https://www.facebook.com/BobTheTechGuy',
      'https://www.veteranownedbusiness.com/business/24505/bob-the-tech-guy'],
  };
  // Service pages: the same Services groups as the Services index, used for "Related services" links.
  var SERVICE_GROUPS = [
    ['hardware-repair-upgrades', 'screen-replacement', 'memory-install', 'hardware-install', 'computer-tune-up', 'data-recovery-service'],
    ['computer-set-up', 'operating-system-install', 'software-installation-and-configuration', 'printer-solutions', 'email-setup', 'remote-support'],
    ['networking', 'anti-virus', 'backup-solutions', 'parental-controls']
  ];
  function servicePage(slug) {
    return (window.BTGSearch ? window.BTGSearch.PAGES : []).filter(function (p) { return p.type === 'SERVICE' && p.url === 'https://bobthetechguy.com/' + slug + '/'; })[0] || null;
  }
  function relatedServices(path) {
    var m = /^\/([a-z0-9-]+)\/?$/.exec(path || ''), out = [];
    if (!m) return out;
    SERVICE_GROUPS.forEach(function (g) {
      var i = g.indexOf(m[1]);
      if (i < 0) return;
      for (var k = 1; k <= 3; k++) { var p = servicePage(g[(i + k) % g.length]); if (p) out.push(p); }
    });
    return out;
  }
  function relatedHtml(path) {
    var items = relatedServices(path);
    if (!items.length) return '';
    return '<section class="btg-related" aria-label="Related services"><h2 class="btg-related-h">Related services</h2><ul class="btg-related-list">' +
      items.map(function (p) { return '<li><a class="btg-related-link btg-card--' + p.icon + '" href="' + p.url + '"><span class="btg-search-ico btg-card--' + p.icon + '" aria-hidden="true"></span><span>' + window.BTGSearch.esc(p.title) + '</span></a></li>'; }).join('') +
      '</ul><a class="btg-related-all" href="https://bobthetechguy.com/services-2/">See all services &rarr;</a></section>';
  }
  function addRelatedServices(doc, win) {
    var box = doc.querySelector('.btg-cta-block'), html = relatedHtml((win.location && win.location.pathname) || '/');
    if (!box || !html || doc.querySelector('.btg-related')) return false;
    box.insertAdjacentHTML('beforebegin', html);
    return true;
  }
  function serviceSchema(path) {
    var m = /^\/([a-z0-9-]+)\/?$/.exec(path || ''), page = m && servicePage(m[1]);
    if (!page) return null;
    return { '@context': 'https://schema.org', '@type': 'Service', name: page.title, serviceType: page.title, url: page.url, provider: { '@id': SCHEMA['@id'] }, areaServed: SCHEMA.areaServed };
  }
  // The search results page should not be a search result itself (Google honors a noindex added by script).
  function robotsFor(path) { return path === '/search/' ? 'noindex, follow' : null; }
  function setRobots(doc, win) {
    var v = robotsFor((win.location && win.location.pathname) || '/');
    if (!v || doc.querySelector('meta[name="robots"][content^="noindex"]')) return false;
    var meta = doc.createElement('meta');
    meta.name = 'robots'; meta.content = v;
    doc.head.appendChild(meta);
    return true;
  }
  function injectSchemaAndMeta(doc, win) {
    if (win.BTGSchema) win.BTGSchema.inject(SCHEMA);
    var svc = serviceSchema((win.location && win.location.pathname) || '/');
    if (svc && win.BTGSchema && win.BTGSchema.injectRaw) win.BTGSchema.injectRaw(svc);
    if (win.BTGMeta) {
      var lede = doc.querySelector('.btg-hero-lede'), here = (win.location && win.location.pathname) || '/';
      var desc = DESCRIPTIONS[here] || (lede && lede.textContent && lede.textContent.trim())
        || (doc.title ? doc.title + ' — Bob The Tech Guy computer repair.' : 'Computer repair and networking services from Bob The Tech Guy.');
      win.BTGMeta.setDescription(desc);
    }
  }

  // Old Avada buttons link to "tel:844-TEKGUY-0"; many phones won't dial
  // letters. Converts vanity letters to keypad digits sitewide.
  function fixTelLinks(doc) {
    var keypad = 'ABC2DEF3GHI4JKL5MNO6PQRS7TUV8WXYZ9';
    var links = doc.querySelectorAll('a[href^="tel:"]');
    Array.prototype.forEach.call(links, function (a) {
      var num = a.getAttribute('href').slice(4);
      if (!/[a-z]/i.test(num)) return;
      var digits = num.toUpperCase().replace(/[A-Z]/g, function (c) {
        return keypad.slice(keypad.indexOf(c)).match(/\d/)[0];
      }).replace(/\D/g, '');
      a.setAttribute('href', 'tel:+1' + digits.slice(-10));
    });
  }

  // "844-TEKGUY-0" alone can't be typed on many phones; show the digits
  // (from the CTA's tel: href) on a second line of the button.
  function addCtaDigits(doc) {
    var cta = doc.querySelector('.btg-hero-cta');
    if (!cta || !/[a-z]/i.test(cta.textContent)) return;
    var d = cta.getAttribute('href').replace(/\D/g, '').slice(-10);
    var span = doc.createElement('span');
    span.className = 'btg-hero-cta-digits';
    span.textContent = '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
    cta.appendChild(span);
  }

  // Trust line under the hero CTA. Claims already made elsewhere on the
  // site only ("Rated 5 stars across every review", Veteran Owned badges).
  function addHeroTrust(doc) {
    var hero = doc.querySelector('.btg-hero');
    if (!hero || hero.querySelector('.btg-hero-trust')) return;
    var cta = hero.querySelector('.btg-hero-cta');
    if (!cta) return;
    var p = doc.createElement('p');
    p.className = 'btg-hero-trust';
    // Stars hidden from screen readers (aria-label on a <p> is ignored).
    p.innerHTML = '<span aria-hidden="true">★★★★★</span> 5-star rated · Veteran-owned &amp; operated';
    cta.parentNode.insertBefore(p, cta.nextSibling);
  }

  // Page descriptions (110-160 characters) for search results; the hero lede is only the fallback.
  var DESCRIPTIONS = {
    '/': 'Bob The Tech Guy: on-site computer repair, virus removal and networking for homes and small businesses in Chesterfield, Midlothian and greater Richmond, VA.',
    '/about/': 'Meet Bob Dyer, the Marine Corps veteran behind Bob The Tech Guy, with 25 years of hands-on IT experience, now serving Chesterfield and Richmond, VA.',
    '/services-2/': 'Computer repair, virus removal, data recovery, networking, setup and upgrades. Browse every service Bob The Tech Guy offers homes and small businesses.',
    '/contact-2/': 'Call 844-TEKGUY-0 or send a message to book on-site computer repair in Chesterfield and greater Richmond, VA, or service in northern New Jersey.',
    '/testimonials/': 'Read what customers say about Bob The Tech Guy: honest, on-time computer repair and support that is done right the first time, at a fair price.',
    '/reviews/': 'Customer reviews of Bob The Tech Guy computer repair. Every rated review is five stars, for friendly, knowledgeable service at reasonable rates.',
    '/gallery/': 'Photos from real Bob The Tech Guy jobs: PC builds, upgrades, virus cleanups, data recovery and network installs for homes and small businesses.',
    '/support/': 'Download the Bob The Tech Guy support app, with step-by-step instructions for extracting and installing it. Call 844-TEKGUY-0 if you get stuck.',
    '/best-computer-repair-chesterfield-va/': 'Bob The Tech Guy brings on-site computer repair, virus removal and networking to Chesterfield, Richmond, Midlothian, Chester, Bon Air and nearby towns.',
    '/northern-new-jersey/': 'Bob The Tech Guy still serves northern New Jersey: on-site computer repair, virus removal and networking in Pompton Lakes, Wyckoff, Ramsey and nearby.',
    '/customer-log-in/': 'Sign in to your Bob The Tech Guy customer account to view your profile and update your settings, or create a new account in about a minute.',
    '/search/': 'Search Bob The Tech Guy services and pages to find the right help for a slow computer, a virus, Wi-Fi trouble, lost files, a new PC and more.',
    '/networking/': 'Home and small-business networking from Bob The Tech Guy: Wi-Fi setup, wired networks and routers installed and secured on-site in Chesterfield, VA.',
    '/anti-virus/': 'Virus, spyware and malware removal from Bob The Tech Guy. Bob cleans infected computers, installs current protection and explains what he found.',
    '/computer-tune-up/': 'Slow computer? A Bob The Tech Guy tune-up clears junk, fixes slow start-ups, installs critical updates and gets your PC running quickly again.',
    '/computer-set-up/': 'New computer setup by Bob The Tech Guy: updates, user accounts, email, Microsoft Office and printers set up so the computer is ready from day one.',
    '/data-recovery-service/': 'Lost files after a crash, deletion or failing drive? Bob The Tech Guy recovers photos, documents and other files from damaged or failed hard drives.',
    '/backup-solutions/': 'Backup solutions from Bob The Tech Guy: automatic local and cloud backups set up so your photos, documents and business files survive a failure.',
    '/software-installation-and-configuration/': 'Software installation and configuration by Bob The Tech Guy: Microsoft Office, security tools, drivers and business programs installed properly.',
    '/screen-replacement/': 'Cracked or dead laptop screen? Bob The Tech Guy replaces it with the right part and tests the display before your laptop comes back to you.',
    '/parental-controls/': 'Parental controls set up by Bob The Tech Guy: content filters, time limits and safer browsing configured on the computers your family uses.',
    '/printer-solutions/': 'Printer and scanner setup and troubleshooting from Bob The Tech Guy: wired and wireless printers installed, shared on your network and working.',
    '/operating-system-install/': 'Windows, Mac OS and Linux installs and reinstalls from Bob The Tech Guy, with drivers, critical updates and your software set up afterwards.',
    '/hardware-repair-upgrades/': 'Computer hardware repair and upgrades from Bob The Tech Guy: diagnostics, failed parts replaced, and upgrades that make an older PC fast again.',
    '/hardware-install/': 'Hardware installation by Bob The Tech Guy: graphics cards, hard drives, power supplies, webcams and more installed, configured and tested together.',
    '/memory-install/': 'RAM upgrades from Bob The Tech Guy: the right memory installed, verified in BIOS and the operating system, and tested so your computer runs faster.',
    '/email-setup/': 'Email setup by Bob The Tech Guy: Outlook, Gmail and business email accounts configured on your computers so mail arrives, sends and syncs properly.',
    '/remote-support/': 'Remote computer support from Bob The Tech Guy: Bob connects to your computer over the internet and fixes the problem remotely. Call 844-TEKGUY-0.',
  };

  // The ~375 New Jersey area posts were merged into one page; old links to them go there.
  var NJ_PAGE = '/northern-new-jersey/';
  var NJ_SLUG = /(-nj|new-jersey|pompton|pompon|passaic|bergen|pequannock|saddle-river|wanaque|butler|wyckoff|ramsey|mahwah|oakland|allendale|riverdale|totowa|montville|wayne|midland-park|waldwick|ridgewood|glen-rock|fair-lawn|paramus)/;
  function njTarget(path) {
    var m = /^\/([a-z0-9-]+)\/?$/.exec(path || '');
    if (!m || path === NJ_PAGE || !NJ_SLUG.test(m[1])) return null;
    return NJ_PAGE;
  }
  // The eight Virginia town posts were near-copies of each other; they fold into the one Chesterfield page.
  var VA_PAGE = '/best-computer-repair-chesterfield-va/';
  function vaTarget(path) { return /^\/pc-repair-service-[a-z-]+-virginia\/?$/.test(path || '') ? VA_PAGE : null; }
  function rewriteNjLinks(doc) {
    var host = 'bobthetechguy.com', seen = {};
    // The footer already lists the Chesterfield page itself; the town entries then simply disappear.
    if (doc.querySelector('.fusion-footer li a[href$="' + VA_PAGE + '"]')) seen[VA_PAGE] = true;
    Array.prototype.forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      if (a.hostname && a.hostname.replace(/^www\./, '') !== host) return;
      var t = njTarget(a.pathname) || vaTarget(a.pathname);
      if (!t) return;
      a.setAttribute('href', 'https://' + host + t);
      // In footer link lists, keep one entry per area page.
      var li = a.closest && a.closest('.fusion-footer li');
      if (!li) return;
      if (seen[t]) li.parentNode.removeChild(li); else { seen[t] = true; if (t === NJ_PAGE) a.textContent = 'Northern New Jersey'; }
    });
  }

  // The footer holds an old cryptocurrency price widget (admin-only to delete). Stop its script and remove it.
  // Also stops scripts for widgets nobody sees (hidden Facebook sidebar box, removed Twitter column, empty Instagram
  // feed) and, on pages with no slider, the slider's code: ~600KB the visitor never needed.
  var DEAD_SCRIPTS = /coinmarketcap\.com|platform\.twitter\.com|connect\.facebook\.net|easy-twitter-feed-widget|instagram-feed\/js/i;
  function isBlockedScript(src, doc) {
    if (DEAD_SCRIPTS.test(src || '')) return true;
    return /plugins\/revslider\/.*\/(rs6|rbtools)\.min\.js/i.test(src || '') && !!doc && !doc.querySelector('rs-module');
  }
  function blockCrypto(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('.coinmarketcap-currency-widget'), function (w) { w.parentNode.removeChild(w); });
  }

  // Service pages: a "Request a visit" button in the closing call box, pre-filling the contact form.
  function requestHref(service) { return '/contact-2/?service=' + encodeURIComponent(service) + '#btg-request'; }
  // The words for asking for a service. Every service asks for a visit except Remote Support, which has no visit (2026-10-17).
  function requestWording(service) {
    if (service === 'Remote Support') return { button: 'Request remote support', subject: 'Request remote support', message: 'I would like to request remote support.\n\n' };
    return { button: 'Request a visit', subject: 'Request a visit: ' + service, message: 'I would like to request a visit for ' + service + '.\n\n' };
  }
  function addRequestButton(doc, win) {
    var path = (win.location && win.location.pathname) || '/', page = null;
    (window.BTGSearch ? window.BTGSearch.PAGES : []).forEach(function (p) { if (p.type === 'SERVICE' && p.url.replace('https://bobthetechguy.com', '') === path) page = p; });
    var box = doc.querySelector('.btg-cta-block');
    if (!page || !box || box.querySelector('.btg-request-btn')) return false;
    var p = doc.createElement('p');
    p.className = 'btg-cta-request';
    p.innerHTML = '<a class="btg-request-btn" href="' + requestHref(page.title).replace(/&/g, '&amp;') + '">' + requestWording(page.title).button + '</a>';
    box.appendChild(p);
    return true;
  }
  function prefillContact(doc, win) {
    var form = doc.querySelector('.wpcf7');
    if (!form) return false;
    form.id = 'btg-request';
    var m = /[?&]service=([^&#]*)/.exec(win.location.search || '');
    if (!m) return false;
    var service = '';
    try { service = decodeURIComponent(m[1].replace(/\+/g, ' ')).slice(0, 80); } catch (e) { return false; }
    var msg = form.querySelector('[name="your-message"]'), subj = form.querySelector('[name="your-subject"]');
    var words = requestWording(service);
    if (subj && !subj.value) subj.value = words.subject;
    if (msg && !msg.value) msg.value = words.message;
    return true;
  }

  // No customer accounts (v1.6.7): drop the "Customer Log In" menu item, desktop and the mobile copy (menus are admin-only).
  // Runs on the main, mobile and sticky copies; Avada builds the mobile clone late, so run() calls it again on load.
  function fixLoginMenu(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('li'), function (li) {
      var a = null, i;
      for (i = 0; i < li.children.length; i++) if (li.children[i].tagName === 'A') { a = li.children[i]; break; }
      if (a && a.textContent.trim() === 'Customer Log In' && li.parentNode) li.parentNode.removeChild(li);
    });
  }

  // Privacy note under the contact form.
  var PRIVACY_NOTE = '<p class="btg-privacy-note">We use your name, email and message only to reply about your repair. We don\'t sell this information. Email <a href="mailto:info@bobthetechguy.com">info@bobthetechguy.com</a> to ask us to delete it.</p>';
  function addPrivacyNote(doc) {
    var form = doc.querySelector('.wpcf7');
    if (!form || doc.querySelector('.btg-privacy-note')) return false;
    form.insertAdjacentHTML('afterend', PRIVACY_NOTE);
    return true;
  }

  // Footer: drop the empty Instagram widget and the dead Twitter timeline. The Twitter script may add its iframe late.
  // Footer social icons: drop the ones that go nowhere ("#"), and name the rest for screen readers and search engines.
  function tidySocial(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('.fusion-social-networks a.fusion-social-network-icon'), function (a) {
      if (a.getAttribute('href') === '#') { if (a.parentNode) a.parentNode.removeChild(a); return; }
      a.setAttribute('aria-label', 'Bob The Tech Guy on ' + (a.getAttribute('data-title') || a.getAttribute('title') || 'social media'));
    });
  }
  // Theme markup that accessibility and agent checks flag (SEO audit 2026-10-19): the mobile menu link has no name,
  // the page has no main landmark, and two anchors have no href. The search icon is a toggle (Avada's script opens
  // the search box), so it becomes a named button; the page-load link is an empty target for Avada's scroll script,
  // so it's taken out of the accessibility tree. Attributes only: nothing moves and Avada's click handlers still match.
  function fixLandmarks(doc) {
    var set = function (sel, attrs) {
      Array.prototype.forEach.call(doc.querySelectorAll(sel), function (el) {
        Object.keys(attrs).forEach(function (k) { if (!el.hasAttribute(k)) el.setAttribute(k, attrs[k]); });
      });
    };
    set('a.fusion-icon-bars', { 'aria-label': 'Menu' });
    set('a.fusion-main-menu-icon:not([href])', { role: 'button', 'aria-label': 'Search' });
    set('a.fusion-one-page-text-link:not([href])', { role: 'presentation', 'aria-hidden': 'true' });
    if (!doc.querySelector('main, [role="main"]')) set('#main', { role: 'main' });
  }
  // Theme buttons that only say "Learn More": say where they go instead.
  var BUTTON_TEXT = { '/best-computer-repair-chesterfield-va/': 'See Chesterfield service' };
  function describeButtons(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('a.fusion-button'), function (a) {
      var label = /^learn more$/i.test(a.textContent.trim()) && BUTTON_TEXT[a.pathname];
      if (!label) return;
      var span = a.querySelector('span') || a;
      span.textContent = label;
    });
  }

  // Page titles with the city in them (the WordPress title is "Page – long site name", and the home one still names
  // Pompton Lakes; the site name and an SEO plugin are admin-only). Google reads the title after rendering.
  var TITLES = {
    '/': 'Computer Repair in Chesterfield, VA | Bob The Tech Guy',
    '/about/': 'About Bob Dyer, Marine Veteran Tech | Bob The Tech Guy',
    '/services-2/': 'Computer & IT Services in Chesterfield, VA | Bob The Tech Guy',
    '/contact-2/': 'Contact Bob The Tech Guy | Chesterfield & Richmond, VA',
    '/reviews/': 'Customer Reviews | Bob The Tech Guy, Chesterfield VA',
    '/testimonials/': 'Customer Testimonials | Bob The Tech Guy, Chesterfield VA',
    '/gallery/': 'Photo Gallery | Bob The Tech Guy, Chesterfield VA',
    '/support/': 'Support App Download | Bob The Tech Guy',
    '/remote-support/': 'Remote Computer Support | Bob The Tech Guy',
    '/search/': 'Search Services | Bob The Tech Guy',
    '/best-computer-repair-chesterfield-va/': 'Computer Repair in Chesterfield & Richmond, VA | Bob The Tech Guy',
    '/northern-new-jersey/': 'Computer Repair in Northern New Jersey | Bob The Tech Guy'
  };
  var SHORT_SERVICE = { '/software-installation-and-configuration/': 'Software Setup' };
  function pageTitle(path) {
    if (TITLES[path]) return TITLES[path];
    var page = (window.BTGSearch ? window.BTGSearch.PAGES : []).filter(function (p) { return p.type === 'SERVICE' && p.url.replace('https://bobthetechguy.com', '') === path; })[0];
    return page ? (SHORT_SERVICE[path] || page.title) + ' in Chesterfield, VA | Bob The Tech Guy' : null;
  }
  function setTitle(doc, win) {
    var t = pageTitle((win.location && win.location.pathname) || '/');
    if (!t) return false;
    doc.title = t;
    var og = doc.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute('content', t);
    return true;
  }

  function quietFooter(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('.fusion-footer .fusion-footer-widget-column'), function (col) {
      var h = col.querySelector('h1, h2, h3, h4, h5, h6, .widget-title');
      var insta = h && /instagram/i.test(h.textContent) && !col.querySelector('img, iframe');
      var tw = /Tweets by/.test(col.textContent) || !!col.querySelector('a.twitter-timeline') ||
        Array.prototype.some.call(col.querySelectorAll('iframe'), function (f) { return (f.getAttribute('src') || '').indexOf('twitter') !== -1; });
      if ((insta || tw) && col.parentNode) col.parentNode.removeChild(col);
    });
  }

  // Home hero: a way back to the New Jersey page, after the trust line (so run() calls this after addHeroTrust).
  function addNjLine(doc, win) {
    if (!win.location || win.location.pathname !== '/') return false;
    var hero = doc.querySelector('section.btg-hero');
    if (!hero || hero.querySelector('.btg-hero-alt')) return false;
    var p = doc.createElement('p');
    p.className = 'btg-hero-alt';
    p.innerHTML = '<a href="https://bobthetechguy.com/northern-new-jersey/">Still serving northern New Jersey &rarr;</a>';
    var trust = hero.querySelector('.btg-hero-trust');
    if (trust) trust.parentNode.insertBefore(p, trust.nextSibling); else hero.appendChild(p);
    return true;
  }

  return {
    DESCRIPTIONS: DESCRIPTIONS,
    fixLoginMenu: fixLoginMenu,
    PRIVACY_NOTE: PRIVACY_NOTE,
    addPrivacyNote: addPrivacyNote,
    quietFooter: quietFooter,
    addNjLine: addNjLine,
    njTarget: njTarget,
    vaTarget: vaTarget,
    rewriteNjLinks: rewriteNjLinks,
    isBlockedScript: isBlockedScript,
    blockCrypto: blockCrypto,
    requestHref: requestHref,
    addRequestButton: addRequestButton,
    prefillContact: prefillContact,
    addHeroTrust: addHeroTrust,
    addCtaDigits: addCtaDigits,
    fixTelLinks: fixTelLinks,
    removeDuplicateTitleBar: removeDuplicateTitleBar,
    removeHomeSlider: removeHomeSlider,
    injectSchemaAndMeta: injectSchemaAndMeta,
    SCHEMA: SCHEMA,
    tidySocial: tidySocial,
    fixLandmarks: fixLandmarks,
    describeButtons: describeButtons,
    pageTitle: pageTitle,
    relatedServices: relatedServices,
    relatedHtml: relatedHtml,
    addRelatedServices: addRelatedServices,
    serviceSchema: serviceSchema,
    robotsFor: robotsFor,
    setRobots: setRobots,
    setTitle: setTitle,
  };
})();

/* 06-search.js */
window.BTGSearch = (function () {
  /* search-data:start */
  var PAGES = [
    {"title":"Networking","url":"https://bobthetechguy.com/networking/","type":"SERVICE","icon":"wifi","keywords":["wifi","router","internet","wireless","network","modem"]},
    {"title":"Computer Set Up","url":"https://bobthetechguy.com/computer-set-up/","type":"SERVICE","icon":"laptop","keywords":["new","setup","install","accounts","office"]},
    {"title":"Computer Tune Up","url":"https://bobthetechguy.com/computer-tune-up/","type":"SERVICE","icon":"gauge","keywords":["slow","speed","cleanup","maintenance","sluggish","dust"]},
    {"title":"Anti-Virus","url":"https://bobthetechguy.com/anti-virus/","type":"SERVICE","icon":"shield","keywords":["virus","malware","spyware","ransomware","infected","hacked"]},
    {"title":"Backup Solutions","url":"https://bobthetechguy.com/backup-solutions/","type":"SERVICE","icon":"cloud","keywords":["backup","cloud","files","restore"]},
    {"title":"Data Recovery Service","url":"https://bobthetechguy.com/data-recovery-service/","type":"SERVICE","icon":"drive","keywords":["recover","lost","deleted","files","crashed","drive"]},
    {"title":"Software Installation and Configuration","url":"https://bobthetechguy.com/software-installation-and-configuration/","type":"SERVICE","icon":"box","keywords":["software","programs","apps","office","install"]},
    {"title":"Screen Replacement","url":"https://bobthetechguy.com/screen-replacement/","type":"SERVICE","icon":"screen","keywords":["screen","cracked","broken","laptop","display"]},
    {"title":"Parental Controls","url":"https://bobthetechguy.com/parental-controls/","type":"SERVICE","icon":"lock","keywords":["kids","children","parental","filter","safety"]},
    {"title":"Printer Solutions","url":"https://bobthetechguy.com/printer-solutions/","type":"SERVICE","icon":"printer","keywords":["printer","printing","scanner"]},
    {"title":"Operating System Install","url":"https://bobthetechguy.com/operating-system-install/","type":"SERVICE","icon":"window","keywords":["windows","mac","linux","os","reinstall","upgrade"]},
    {"title":"Hardware Repair & Upgrades","url":"https://bobthetechguy.com/hardware-repair-upgrades/","type":"SERVICE","icon":"tool","keywords":["repair","fix","broken","upgrade","diagnostics"]},
    {"title":"Hardware Install","url":"https://bobthetechguy.com/hardware-install/","type":"SERVICE","icon":"plug","keywords":["graphics","card","drive","webcam","install"]},
    {"title":"Memory Install","url":"https://bobthetechguy.com/memory-install/","type":"SERVICE","icon":"chip","keywords":["ram","memory","slow","upgrade","speed"]},
    {"title":"Email Setup","url":"https://bobthetechguy.com/email-setup/","type":"SERVICE","icon":"mail","keywords":["email","outlook","mail","gmail"]},
    {"title":"Remote Support","url":"https://bobthetechguy.com/remote-support/","type":"SERVICE","icon":"remote","keywords":["remote","online","internet","desktop","access","support","home"]},
    {"title":"Chesterfield & Richmond VA Service Area","url":"https://bobthetechguy.com/best-computer-repair-chesterfield-va/","type":"AREA","icon":"pin","keywords":["repair","computer","pc","near"]},
    {"title":"Home","url":"https://bobthetechguy.com/","type":"PAGE","icon":"page","keywords":["home","bob"]},
    {"title":"About","url":"https://bobthetechguy.com/about/","type":"PAGE","icon":"page","keywords":["bob","veteran","story","experience"]},
    {"title":"Reviews","url":"https://bobthetechguy.com/reviews/","type":"PAGE","icon":"page","keywords":["reviews","rating","stars"]},
    {"title":"Testimonials","url":"https://bobthetechguy.com/testimonials/","type":"PAGE","icon":"page","keywords":["customers","reviews"]},
    {"title":"Contact","url":"https://bobthetechguy.com/contact-2/","type":"PAGE","icon":"page","keywords":["contact","email","phone","call","quote"]}
  ];
  /* search-data:end */

  function norm(s) {
    return String(s).toLowerCase().replace(/&amp;/g, '&')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  // Per query word: title word starts with it (3) > title contains it (2) > a keyword starts with it (1).
  function score(words, page) {
    var title = norm(page.title), tw = title.split(' '), kw = (page.keywords || []).map(norm), total = 0;
    words.forEach(function (q) {
      if (tw.some(function (w) { return w.indexOf(q) === 0; })) total += 3;
      else if (title.indexOf(q) !== -1) total += 2;
      else if (kw.some(function (k) { return k.indexOf(q) === 0; })) total += 1;
    });
    return total;
  }

  function rank(query, pages, limit) {
    var q = norm(query);
    if (q.length < 2) return [];
    var words = q.split(' ');
    return pages.map(function (p, i) { return { p: p, s: score(words, p), i: i }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.i - b.i; })
      .slice(0, limit || 5)
      .map(function (x) { return x.p; });
  }

  var SEARCH_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38792f" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  // Results page (/search/?q=...): a page we control, so it wears the current header and cards.
  var SITE = 'https://bobthetechguy.com/';
  function item(p) {
    return '<li><a class="btg-sr-item btg-card--' + p.icon + '" href="' + esc(p.url) + '"><span class="btg-search-ico btg-card--' + p.icon + '" aria-hidden="true"></span>' +
      '<span class="btg-sr-title">' + esc(p.title) + '</span><span class="btg-search-type">' + p.type + '</span></a></li>';
  }
  function browseHtml() {
    var groups = (window.BTGHeader && window.BTGHeader.GROUPS) || [];
    return '<h2 class="btg-sr-h">Browse all services</h2>' + groups.map(function (g) {
      var items = g.items.map(function (it) {
        return PAGES.filter(function (p) { return p.url === SITE + it[0] + '/'; })[0];
      }).filter(Boolean);
      return '<h3 class="btg-sr-group">' + g.name + '</h3><ul class="btg-sr-list">' + items.map(item).join('') + '</ul>';
    }).join('');
  }
  function resultsHtml(query) {
    var q = String(query || '').trim(), out = '';
    if (norm(q).length < 2) return browseHtml();
    var found = rank(q, PAGES, 12);
    if (found.length) out += '<p class="btg-sr-count">' + found.length + (found.length === 1 ? ' page matches' : ' pages match') + ' \u201C' + esc(q) + '\u201D</p><ul class="btg-sr-list">' + found.map(item).join('') + '</ul>';
    else out += '<p class="btg-sr-none">No pages match \u201C' + esc(q) + '\u201D. Try a simpler word, or pick a service below.</p>' + browseHtml();
    out += '<p class="btg-sr-more">Not what you need? <a href="' + SITE + '?s=' + encodeURIComponent(q) + '">Search the full site text</a> or call <a href="tel:8448354890">844-TEKGUY-0</a>.</p>';
    return out;
  }
  function initPage(doc, win) {
    var box = doc.querySelector('.btg-search-page');
    if (!box || box.getAttribute('data-btg')) return false;
    box.setAttribute('data-btg', '1');
    var m = /[?&]q=([^&]*)/.exec(win.location.search || ''), q = '';
    try { q = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; } catch (e) { q = ''; }
    box.innerHTML = '<form class="btg-sr-form" role="search" action="/search/" method="get"><input class="btg-sr-input" type="search" name="q" aria-label="Search this site" placeholder="What do you need help with?" value="' + esc(q) + '"><button class="btg-sr-go" type="submit">Search</button></form><div class="btg-sr-body" aria-live="polite">' + resultsHtml(q) + '</div>';
    return true;
  }

  function init(doc, win) {
    var btn = doc.querySelector('.btg-search-btn'), header = doc.querySelector('.fusion-header');
    if (!btn || !header || doc.querySelector('.btg-search')) return false;
    var box = doc.createElement('div');
    box.className = 'btg-search';
    box.hidden = true;
    box.innerHTML = '<form class="btg-search-form" role="search" action="/search/" method="get">' +
      '<input id="btg-search-input" class="btg-search-input" type="search" name="q" placeholder="Search" aria-label="Search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="btg-search-list" aria-autocomplete="list">' +
      '<ul id="btg-search-list" class="btg-search-list" role="listbox" hidden></ul>' +
      '<p class="btg-search-status" role="status" aria-live="polite"></p></form>';
    header.appendChild(box);
    var input = box.querySelector('input'), list = box.querySelector('ul'), form = box.querySelector('form'), status = box.querySelector('[role=status]'), active = -1;

    function options() { return list.querySelectorAll('[role=option]'); }
    function openBox() { box.hidden = false; btn.setAttribute('aria-expanded', 'true'); input.focus(); }
    function closeBox() { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    function render() {
      var q = input.value, items = rank(q, PAGES, 5);
      active = -1;
      input.removeAttribute('aria-activedescendant');
      if (norm(q).length < 2) { list.hidden = true; list.innerHTML = ''; status.textContent = ''; input.setAttribute('aria-expanded', 'false'); return; }
      var html = items.map(function (p, i) {
        return '<li role="option" id="btg-opt-' + i + '" class="btg-search-opt" data-url="' + esc(p.url) + '">' +
          '<span class="btg-search-ico btg-card--' + p.icon + '" aria-hidden="true"></span>' +
          '<span class="btg-search-title">' + esc(p.title) + '</span><span class="btg-search-type">' + p.type + '</span></li>';
      }).join('');
      if (!items.length) html += '<li class="btg-search-empty" role="presentation">No matching pages. Press Enter to search the whole site.</li>';
      html += '<li role="option" id="btg-opt-all" class="btg-search-all">Search all pages for "' + esc(q) + '" &rarr;</li>';
      list.innerHTML = html;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      status.textContent = items.length ? items.length + (items.length === 1 ? ' suggestion' : ' suggestions') : 'No matching pages. Press Enter to search the whole site.';
    }
    function highlight(i) {
      var o = options();
      if (!o.length) return;
      active = (i + o.length) % o.length;
      for (var k = 0; k < o.length; k++) { o[k].classList.toggle('is-active', k === active); o[k].setAttribute('aria-selected', String(k === active)); }
      input.setAttribute('aria-activedescendant', o[active].id);
    }
    function go(el) {
      if (!el || el.id === 'btg-opt-all') form.submit();
      else win.location.href = el.getAttribute('data-url');
    }
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (active >= 0) go(options()[active]); else if (norm(input.value).length >= 2) go(null); else status.textContent = 'Type at least 2 letters to search.'; }
      else if (e.key === 'Escape') { e.preventDefault(); closeBox(); }
    });
    list.addEventListener('mousedown', function (e) {
      var el = e.target.closest('[role=option]');
      if (el) { e.preventDefault(); go(el); }
    });
    btn.addEventListener('click', function () { if (box.hidden) openBox(); else closeBox(); });
    // A click anywhere outside the panel and its button closes it.
    doc.addEventListener('mousedown', function (e) {
      if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-expanded', 'false'); status.textContent = ''; }
    });
    doc.addEventListener('keydown', function (e) {
      var a = doc.activeElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (a &&(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable))) return;
      e.preventDefault();
      openBox();
    });
    return true;
  }

  return { PAGES: PAGES, norm: norm, esc: esc, rank: rank, resultsHtml: resultsHtml, initPage: initPage, init: init, SEARCH_ICON: SEARCH_ICON };
})();


/* 07-header.js */
window.BTGHeader = (function () {
  var LOGO_SVG = '<svg class="btg-logo" viewBox="0 0 212 66" width="176" height="55" aria-hidden="true" focusable="false">' +
    '<text x="4" y="24" font-family="Roboto Slab, Georgia, serif" font-size="14" letter-spacing="3.5" class="btg-logo-top">BOB THE</text>' +
    '<text x="2" y="51" font-family="Roboto Slab, Georgia, serif" font-weight="700" font-size="30" class="btg-logo-main">Tech <tspan class="btg-logo-accent">Guy</tspan></text>' +
    '<path d="M4 60h122l8-8h58" fill="none" stroke="#54aa47" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle class="btg-logo-pad" cx="197" cy="52" r="5" fill="#54aa47"/>' +
    '<circle cx="197" cy="52" r="9.5" fill="none" stroke="#54aa47" stroke-opacity=".35" stroke-width="2"/></svg>';
  var ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1c201b"/>' +
    '<text x="15" y="44" font-family="Georgia, serif" font-weight="700" font-size="34" fill="#fff">B</text>' +
    '<path d="M13 53h24l5-5h9" fill="none" stroke="#6ec95f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="52" cy="48" r="4" fill="#6ec95f"/></svg>';
  // Keep equal to tools/services-index.js GROUPS (test/header.test.js enforces it).
  var GROUPS = [
    { name: 'Repairs &amp; Upgrades', items: [['hardware-repair-upgrades', 'tool'], ['screen-replacement', 'screen'], ['memory-install', 'chip'], ['hardware-install', 'plug'], ['computer-tune-up', 'gauge'], ['data-recovery-service', 'drive']] },
    { name: 'Setup &amp; Software', items: [['computer-set-up', 'laptop'], ['operating-system-install', 'window'], ['software-installation-and-configuration', 'box'], ['printer-solutions', 'printer'], ['email-setup', 'mail'], ['remote-support', 'remote']] },
    { name: 'Security &amp; Networking', items: [['networking', 'wifi'], ['anti-virus', 'shield'], ['backup-solutions', 'cloud'], ['parental-controls', 'lock']] }
  ];

  function slugOf(href) { var m = /\/([a-z0-9-]+)\/?$/.exec(href || ''); return m ? m[1] : ''; }

  function groupLinks(links) {
    var used = [];
    var out = GROUPS.map(function (g) {
      var items = [];
      g.items.forEach(function (it) {
        links.forEach(function (l) {
          if (slugOf(l.href) === it[0] && used.indexOf(l) === -1) { used.push(l); items.push({ href: l.href, text: l.text, icon: it[1] }); }
        });
      });
      return { name: g.name, items: items };
    }).filter(function (g) { return g.items.length; });
    var more = links.filter(function (l) { return used.indexOf(l) === -1; }).map(function (l) { return { href: l.href, text: l.text, icon: 'page' }; });
    if (more.length) out.push({ name: 'More', items: more });
    return out;
  }

  function panelsHtml(groups) {
    var esc = window.BTGSearch.esc;
    return '<div class="btg-panels">' + groups.map(function (g) {
      return '<section class="btg-panel"><h2 class="btg-panel-title">' + g.name + '</h2><ul class="btg-panel-list">' +
        g.items.map(function (i) { return '<li><a class="btg-panel-link btg-card--' + i.icon + '" href="' + esc(i.href) + '">' + esc(i.text) + '</a></li>'; }).join('') +
        '</ul></section>';
    }).join('') + '</div>';
  }

  function buildDropdown(doc, nav, header) {
    var svc = nav && nav.querySelector('a[href$="/services-2/"]');
    if (!svc) return;
    var li = svc.closest('li');
    var links = [].map.call(li.querySelectorAll('.sub-menu a'), function (a) { return { href: a.href, text: a.textContent.trim() }; });
    if (!links.length) return;
    var panel = doc.createElement('div');
    panel.className = 'btg-dropdown';
    panel.id = 'btg-services-panel';
    panel.hidden = true;
    panel.innerHTML = panelsHtml(groupLinks(links));
    li.classList.add('btg-has-panel');
    svc.setAttribute('aria-expanded', 'false');
    svc.setAttribute('aria-controls', panel.id);
    // Avada copies this menu into its phone menu after we run; that copy has no
    // panel, so drop the copied ARIA from it. The copy can come before or after
    // the load event, so watch the phone menu's holder instead of timing it.
    var stripClones = function () {
      [].forEach.call(doc.querySelectorAll('.fusion-mobile-nav-holder [aria-controls="' + panel.id + '"]'), function (a) {
        a.removeAttribute('aria-controls');
        a.removeAttribute('aria-expanded');
      });
    };
    var win = doc.defaultView;
    if (win && win.MutationObserver) {
      var watch = new win.MutationObserver(stripClones);
      [].forEach.call(doc.querySelectorAll('.fusion-mobile-nav-holder'), function (holder) { watch.observe(holder, { childList: true, subtree: true }); });
    }
    var t;
    // Attached on first open: Avada clones this menu into its mobile menu on
    // ready, and the clone must not carry a second copy of the panel.
    function open() {
      clearTimeout(t);
      if (!panel.parentNode) li.appendChild(panel);
      panel.hidden = false;
      svc.setAttribute('aria-expanded', 'true');
    }
    function close() { clearTimeout(t); panel.hidden = true; svc.setAttribute('aria-expanded', 'false'); }
    function later(fn) { clearTimeout(t); t = setTimeout(fn, 150); }
    li.addEventListener('mouseenter', function () { later(open); });
    li.addEventListener('mouseleave', function () { later(close); });
    // Returning focus to Services after Escape must not reopen the panel.
    var returning = false;
    svc.addEventListener('focus', function () { if (!returning) open(); });
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) close(); });
    li.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); close(); returning = true; svc.focus(); returning = false; }
    });
  }

  function init(doc, win) {
    var header = doc.querySelector('.fusion-header');
    if (!header || header.getAttribute('data-btg-header')) return false;
    header.setAttribute('data-btg-header', '1');
    var row = header.querySelector('.fusion-row') || header;

    var logo = header.querySelector('.fusion-logo-link');
    if (logo) {
      [].forEach.call(logo.querySelectorAll('img'), function (i) { i.parentNode.removeChild(i); });
      logo.insertAdjacentHTML('afterbegin', LOGO_SVG);
      logo.setAttribute('aria-label', 'Bob The Tech Guy — home');
    }
    if (doc.head) {
      var icon = doc.createElement('link');
      icon.rel = 'icon';
      icon.type = 'image/svg+xml';
      icon.href = 'data:image/svg+xml,' + encodeURIComponent(ICON_SVG);
      doc.head.appendChild(icon);
    }

    var nav = doc.querySelector('.fusion-secondary-main-menu .fusion-main-menu') || doc.querySelector('.fusion-header .fusion-main-menu');
    // Avada fills its mobile menu from the menu beside it (holder.parent().find('.fusion-main-menu'))
    // and toggles it inside .fusion-secondary-main-menu, so that whole row moves into the logo row
    // intact; CSS gives it display: contents so the menu joins the one-row layout.
    var sec = nav && nav.closest('.fusion-secondary-main-menu');
    if (sec) row.appendChild(sec); else if (nav) row.appendChild(nav);
    var tools = doc.createElement('div');
    tools.className = 'btg-header-tools';
    tools.innerHTML = '<button type="button" class="btg-search-btn" aria-label="Search" aria-expanded="false">' + window.BTGSearch.SEARCH_ICON + '</button>' +
      '<a class="btg-call" href="tel:8448354890">844-TEKGUY-0<small>(844) 835-4890</small></a>';
    row.appendChild(tools);
    var mob = header.querySelector('.fusion-mobile-menu-icons');
    if (mob) tools.appendChild(mob);

    // A failed panel build leaves the theme's own Services submenu working.
    try { buildDropdown(doc, nav, header); } catch (e) { if (win.console) win.console.error('btg: Services panel', e); }

    var wrapper = doc.querySelector('.fusion-header-wrapper');
    if (wrapper) {
      // Stick the main header row; let the top bar above it scroll away.
      // The top bar's height changes as fonts load, so re-measure rather than fix it once.
      var pin = function () { wrapper.style.top = -(header.getBoundingClientRect().top - wrapper.getBoundingClientRect().top) + 'px'; };
      var onScroll = function () { wrapper.classList.toggle('btg-scrolled', (win.pageYOffset || 0) > 80); pin(); };
      win.addEventListener('scroll', onScroll, { passive: true });
      win.addEventListener('resize', pin);
      win.addEventListener('load', pin);
      onScroll();
    }
    doc.documentElement.classList.add('btg-header-on');
    return true;
  }

  return { LOGO_SVG: LOGO_SVG, ICON_SVG: ICON_SVG, GROUPS: GROUPS, groupLinks: groupLinks, panelsHtml: panelsHtml, init: init };
})();

/* 08-account.js */
window.BTGAccount = (function () {
  var esc = window.BTGSearch.esc;
  function loginHtml(redirect) {
    return '<div class="btg-acct-grid"><section class="btg-acct-card"><h2 class="btg-acct-h">Sign in</h2>' +
      '<form class="btg-acct-form" action="/wp-login.php" method="post">' +
      '<label for="btg-log">Username or email</label><input id="btg-log" name="log" type="text" autocomplete="username" required>' +
      '<label for="btg-pwd">Password</label><input id="btg-pwd" name="pwd" type="password" autocomplete="current-password" required>' +
      '<label class="btg-acct-check"><input name="rememberme" type="checkbox" value="forever"> Keep me signed in</label>' +
      '<input type="hidden" name="redirect_to" value="' + esc(redirect) + '">' +
      '<button class="btg-acct-go" type="submit">Log in</button></form>' +
      '<p class="btg-acct-links"><a href="/wp-login.php?action=lostpassword">Forgot your password?</a></p></section>' +
      '<aside class="btg-acct-card btg-acct-side"><h2 class="btg-acct-h">New here?</h2><p>No account needed. Call Bob or send a request and he\u2019ll get back to you.</p>' +
      '<a class="btg-acct-alt" href="/contact-2/#btg-request">Request a visit</a>' +
      '<p class="btg-acct-help">Trouble signing in? Call <a href="tel:8448354890">844-TEKGUY-0</a>.</p></aside></div>';
  }
  function hubHtml() {
    var items = [['/members/me/profile/', 'Your profile', 'View your public profile.', 'page'], ['/members/me/profile/edit/', 'Edit profile', 'Update your name and details.', 'tool'],
      ['/members/me/settings/', 'Account settings', 'Email, password and notifications.', 'gauge'], ['/wp-login.php?action=logout', 'Log out', 'Sign out on this device.', 'lock']];
    return '<p class="btg-acct-in">You are signed in.</p><ul class="btg-sr-list">' + items.map(function (i) {
      return '<li><a class="btg-sr-item btg-acct-tile" href="' + i[0] + '"><span class="btg-search-ico btg-card--' + i[3] + '" aria-hidden="true"></span><span class="btg-acct-t"><strong>' + i[1] + '</strong><small>' + i[2] + '</small></span></a></li>';
    }).join('') + '</ul>';
  }
  function init(doc, win) {
    var box = doc.querySelector('.btg-account');
    if (!box || box.getAttribute('data-btg')) return false;
    box.setAttribute('data-btg', '1');
    box.innerHTML = /(^|\s)logged-in(\s|$)/.test(doc.body.className) ? hubHtml() : loginHtml(win.location.pathname || '/');
    return true;
  }
  return { loginHtml: loginHtml, hubHtml: hubHtml, init: init };
})();


/* 09-bob.js */
window.BTGBob = (function () {
  var PORTRAIT = 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@v1.5.9/dist/brand/bob-portrait.jpg';
  var ALT = 'Bob Dyer, Bob the Tech Guy';
  function faceHtml() { return '<img class="btg-hero-face" src="' + PORTRAIT + '" alt="' + ALT + '" width="88" height="88">'; }
  function facePaths() { return ['/', '/contact-2/']; }
  // Home and Contact get Bob's face above the hero heading; service pages don't (it repeated on all of them).
  function initHero(doc, win) {
    var path = win.location.pathname || '/';
    if (path.charAt(path.length - 1) !== '/') path += '/';
    if (facePaths().indexOf(path) === -1) return false;
    var hero = doc.querySelector('.btg-hero');
    if (!hero || hero.querySelector('.btg-hero-face')) return false;
    hero.insertAdjacentHTML('afterbegin', faceHtml());
    return true;
  }
  // A real photo beside the first card on six service pages (hand-picked; dated or off-topic shots are left out).
  // Bob's newer shop photos (2026-10-17) replaced the 2013 ones; the base is the tag where they first shipped.
  // v1.8.18 re-cut the home page's gaming rig (soft edges), so the base moved to that tag (it holds every earlier photo too).
  var PHOTO_BASE = 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@v1.8.21/dist/brand/photos/';
  // The 5th value aims the 3:2 frame at what matters in the photo (object-position; Jeff, 2026-10-27).
  var PHOTOS = {
    '/hardware-repair-upgrades/': ['bob-repairing-pc.jpg', 'Bob Dyer repairing a computer', 476, 635],
    '/hardware-install/': ['psu-install.jpg', 'Power supply cables inside a computer case during an installation', 600, 800, '50% 18%'],
    '/memory-install/': ['memory-ram.jpg', 'A memory (RAM) module ready to be installed', 600, 800, '50% 82%'],
    '/operating-system-install/': ['system-error.jpg', 'A desktop computer showing a blue-screen error', 600, 800, '50% 25%'],
    '/screen-replacement/': ['broken-screen.jpg', 'A laptop with a cracked screen', 600, 600, '50% 25%'],
    '/computer-tune-up/': ['laptop-fan.jpg', 'The cooling fan inside a laptop', 800, 600]
  };
  function photoFor(path) {
    if (path.charAt(path.length - 1) !== '/') path += '/';
    var p = PHOTOS[path];
    return p ? { src: PHOTO_BASE + p[0], alt: p[1], width: p[2], height: p[3], focus: p[4] || '' } : null;
  }
  // About page: Bob's Marine photos (2026-10-17) go right after the paragraph about his years in the Corps.
  var MARINE = [
    ['marine-portrait.jpg', 'Bob Dyer in his U.S. Marine Corps dress uniform', 600, 669],
    ['marine-flag.jpg', 'A U.S. Marine in dress blues saluting the American flag', 600, 880]
  ];
  function initMarine(doc, win) {
    if (((win.location && win.location.pathname) || '/').replace(/\/?$/, '/') !== '/about/') return false;
    var intro = doc.querySelector('.btg-bob-intro');
    if (!intro || doc.querySelector('.btg-marine-row')) return false;
    var row = doc.createElement('div');
    row.className = 'btg-marine-row';
    row.innerHTML = MARINE.map(function (m) {
      return '<figure class="btg-photo-fig"><img src="' + PHOTO_BASE + m[0] + '" alt="' + m[1] + '" width="' + m[2] + '" height="' + m[3] + '"></figure>';
    }).join('');
    intro.parentNode.insertBefore(row, intro.nextSibling);
    return true;
  }
  // Home page: Bob's all-white custom gaming rig (2026-10-18), a dark "pop-out" banner right after the "Now Open" box:
  // the Hardware Install page's own wording on the left, a cut-out of the rig sticking out past the banner's edges.
  var RIG = ['gaming-rig-cutout.webp', 'A custom gaming PC with an all-white case, white fans and a liquid cooler, side panel off', 720, 512];
  // Smaller copies (v1.8.21): it is drawn 332-360px wide on desktop and at most 420px when stacked (measured 2026-10-19),
  // so 1x screens no longer fetch the 720px file. sizes may overshoot (bigger file, same look), never undershoot.
  var RIG_SRCSET = ['gaming-rig-cutout-360.webp 360w', 'gaming-rig-cutout-540.webp 540w', 'gaming-rig-cutout.webp 720w'];
  var RIG_SIZES = '(max-width: 1000px) min(86vw, 420px), 360px';
  function initRig(doc, win) {
    if (((win.location && win.location.pathname) || '/') !== '/') return false;
    var box = doc.querySelector('.post-content > .fusion-reading-box-container');
    if (!box || doc.querySelector('.btg-rig-pop')) return false;
    var pop = doc.createElement('section');
    pop.className = 'btg-rig-pop';
    pop.style.setProperty('--btg-rig-bg', 'url("' + PHOTO_BASE + 'gaming-rig-white.jpg")');
    pop.innerHTML = '<div class="btg-rig-pop-text">' +
      '<p class="btg-rig-pop-eyebrow">Services &middot; Hardware</p>' +
      '<h2 class="btg-rig-pop-title">New hardware, <strong>installed and tested</strong>.</h2>' +
      '<p class="btg-rig-pop-lede">Graphics cards, drives, webcams and more, installed and working together.</p>' +
      '<a class="btg-rig-pop-btn" href="/hardware-install/">Hardware Install</a></div>' +
      '<img class="btg-rig-pop-img" src="' + PHOTO_BASE + RIG[0] + '" srcset="' + RIG_SRCSET.map(function (s) { return PHOTO_BASE + s; }).join(', ') +
      '" sizes="' + RIG_SIZES + '" alt="' + RIG[1] + '" width="' + RIG[2] + '" height="' + RIG[3] + '" loading="lazy">';
    box.parentNode.insertBefore(pop, box.nextSibling);
    return true;
  }
  function initPhoto(doc, win) {
    var photo = photoFor(win.location.pathname || '/');
    var hero = doc.querySelector('.btg-hero'), next = hero && hero.nextElementSibling;
    if (!photo || !next || doc.querySelector('.btg-photo-fig')) return false;
    var fig = doc.createElement('figure');
    fig.className = 'btg-photo-fig';
    fig.innerHTML = '<img src="' + photo.src + '" alt="' + photo.alt + '" width="' + photo.width + '" height="' + photo.height + '"' +
      (photo.focus ? ' style="object-position: ' + photo.focus + '"' : '') + '>';
    var text = /(^|\s)btg-split(\s|$)/.test(next.className) && next.querySelector('.btg-split-text');
    if (text) {
      // Split layouts: the photo goes first in the intro text: above it on two-column pages, floated so the text wraps on stacked ones.
      if (/btg-split--stacked/.test(next.className)) fig.className += ' btg-photo-fig--wrap';
      text.insertBefore(fig, text.firstChild);
      return true;
    }
    var row = doc.createElement('div');
    row.className = 'btg-photo-row';
    next.parentNode.insertBefore(row, next);
    row.appendChild(next);
    row.appendChild(fig);
    return true;
  }
  return { PORTRAIT: PORTRAIT, PHOTO_BASE: PHOTO_BASE, faceHtml: faceHtml, initHero: initHero, photoFor: photoFor, initPhoto: initPhoto, initMarine: initMarine, initRig: initRig };
})();


/* 10-reviews.js */
window.BTGReviews = (function () {
  var esc = window.BTGSearch.esc;
  // Bob's Google listing (rating and count as of 30 Sep 2026; update them when they change).
  // While url is empty the summary shows the on-site numbers and never mentions Google.
  var GOOGLE = { url: 'https://maps.google.com/?cid=12486145650775343960', rating: 5, count: 28 };
  // Real reviews from the Reviews, Testimonials and home pages (rating 0 = written testimonial, no stars given).
  var REVIEWS = [
   {
    "name": "Frank Abate",
    "place": "",
    "date": "Apr 28, 2022",
    "rating": 5,
    "text": "I had Bob come over and clean up my computer that was clogged with spyware. I decided to upgrade and got confused on what to buy. I turned this over to Bob and he built me a great computer that really moves fast at a great price. He's been very helpful on all things related to keeping my computer going top notch and he is extremely fair and trustworthy. I highly recommend him and am thankful to have him on my support team."
   },
   {
    "name": "Lauren",
    "place": "",
    "date": "Feb 24, 2022",
    "rating": 5,
    "text": "I had an external hard drive that had stopped working, I went to a computer repair store(out of the county) and they told me the drive could not be saved. All of my life’s pictures were on there and I knew I had to find someone else to try to save my drive, I asked a few neighbors and found Bob! He saved my files and photos from my failed hard drive and was able to get them onto a new external drive! If you have an issue with an external drive definitely bring it to Bob to check it out!"
   },
   {
    "name": "George Courter",
    "place": "",
    "date": "Jan 16, 2022",
    "rating": 5,
    "text": "I called Bob about an issue with my Toshiba laptop and he promptly got back to me. I was unable to get on the laptop at all. I had restored it to its new condition by wiping it entirely after it froze up on me. Bob was able to quickly gain access to the computer for me and install several programs so that I could use it once again. Bob is extremely knowledgeable and was able to answer all of my computer related questions with ease. His explanations are easy to follow and he helped me access my photos through Google/Gmail on all my devices. I would highly recommend Bob The Tech Guy for any computer repair or technical installation. Thank you, George Courter"
   },
   {
    "name": "Daniel F. Deraney, Esq.",
    "place": "",
    "date": "Jan 12, 2022",
    "rating": 5,
    "text": "Contacted Bob after the Screen went on my HP G6 Pavilion Laptop. I purchased the Laptop in 2011 when in my 2nd Year of Law School Finals, my previous Laptop crapped out. Something I think that is so so important for Businesses, and something that I practice myself, is trying to save the Customer money, even if it means the Business will not get your Business. Bob did just that by discussing with me the Cost of a New Laptop as an alternative and inquiring why I wanted to repair it. I still decided to move forward for various reasons but I appreciate that move so so much. After agreeing on a reasonable priced quote to repair the issue, vs. quotes I had received elsewhere, Bob was very patient with me in working through my busy schedule AND not being able to part with the Laptop for a very long time because it is my main Computer for my Law Firm. When we hit a time crunch, having the laptop operation on a short deadline, he was responsive, scheduled the drop-off, took care of the repair faster than expected, and coordinated the pick-up after hours. I couldn't be more pleased with his service and am delighted to highly recommend him for your Computer Needs."
   },
   {
    "name": "Selena",
    "place": "",
    "date": "Jan 4, 2021",
    "rating": 5,
    "text": "Bob helped me out with a computer set up for my son. I got an appointment quickly and he was so helpful and kind. He had us up and running in no time and was very reasonably priced. Highly recommend!"
   },
   {
    "name": "Larry Bertola",
    "place": "",
    "date": "May 14, 2020",
    "rating": 5,
    "text": "Great job in a timely manner, thanks"
   },
   {
    "name": "John Penek, MD",
    "place": "",
    "date": "Oct 28, 2019",
    "rating": 5,
    "text": "Bob was very professional. He got the job done in a quick and efficient manor. He was very professional and pleasant. I would definitely call him again."
   },
   {
    "name": "Dianne S.",
    "place": "",
    "date": "Aug 7, 2019",
    "rating": 5,
    "text": "Great job! Saved my computer! Thank you, Bob"
   },
   {
    "name": "jerry hurley",
    "place": "",
    "date": "Dec 28, 2018",
    "rating": 5,
    "text": "I have used the services of Bob the Tech Guy at least 5 or 6 times for a variety of computer and note book and cell phone situations that were from the not so simple to ones that were complex. Each one was handled professionally and tells you why I have used him more than once. When you find gold you don't throw it away."
   },
   {
    "name": "Pete",
    "place": "",
    "date": "Dec 21, 2018",
    "rating": 5,
    "text": "Fast service. Got my lap top working again FAST! Highly recommended."
   },
   {
    "name": "Patty Kapr",
    "place": "",
    "date": "Jun 8, 2018",
    "rating": 5,
    "text": "I have been so pleased with the prompt service and excellent work I have received over the past several months from Bob. My church also used Bob and was extremely pleased. I would highly recommend!"
   },
   {
    "name": "Bill D",
    "place": "",
    "date": "Jun 8, 2018",
    "rating": 5,
    "text": "Thanks Bob for the work you did to get my computer up & running. Going from an old system I was really having problems until you saved the day. In a short a period of time you had things running and we were able to communicate in a language that I could understand. It was easy working with someone like you on site. Thanks again for a great job. I will definitely call you again and would recommend you to my friends!"
   },
   {
    "name": "Rich F.",
    "place": "",
    "date": "Dec 19, 2017",
    "rating": 5,
    "text": "I used Bob The Tech Guy to simplify my business invoicing. Bob created custom excel documents to aid in making the invoicing of my customers quicker. I've also used them to speed up my small business network. They do it all! He's got me as a customer for life! Thanks Bob!!"
   },
   {
    "name": "Robert Papa",
    "place": "",
    "date": "Oct 11, 2016",
    "rating": 5,
    "text": "Very knowledgeable, great service, did a lot of extra work for no additional fees, will definitely use in the future."
   },
   {
    "name": "Abbe Keslinger",
    "place": "Westwood, NJ",
    "date": "Oct 11, 2016",
    "rating": 5,
    "text": "I have been using BobtheTechGuy to repair my laptops. He is really good. He is honest. He knows his stuff. If you are having computer problems I would highly recommend calling him to help you out."
   },
   {
    "name": "Mauricio",
    "place": "",
    "date": "Jul 18, 2016",
    "rating": 5,
    "text": "Thank you BTTG!!!"
   },
   {
    "name": "Mary and Dave Codispoti",
    "place": "",
    "date": "Mar 28, 2016",
    "rating": 5,
    "text": "Bob the Tech Guy is just what you and your computer need. A friendly, on time, guy who knows his way around any computer, printer, fax machine, etc. He will explain the problem(s) and fix them properly. He is honest and his fees are reasonable. We have been customers of his for years and have never been disappointed. Get repairs done right the first time, call Bob!"
   },
   {
    "name": "Drew C.",
    "place": "Pompton Lakes, NJ",
    "date": "",
    "rating": 0,
    "text": "Was having multiple problems with my home PC. Bob the Tech Guy picked it up and within days had it running like new. Cleaned up all the glitches and viruses. Run like new. Thanks Bob, feeling safe online again. If your having problems with your home or office computer system give Bob a call. Have him check it out. Very friendly and professional."
   },
   {
    "name": "Mark M.",
    "place": "Little Falls, NJ",
    "date": "",
    "rating": 0,
    "text": "If you want someone for all your computer needs...Bob the Tech Guy is the Man!! Very reliable with reasonable rates.Your computer doesn't have to be broken to call Bob.....he offers maintenance and management to keep your computer running fast and secure!!! Simply The Best!!!"
   },
   {
    "name": "Ray F.",
    "place": "Riverdale, NJ",
    "date": "",
    "rating": 0,
    "text": "Bob has been fixing my computers for a year now. I have had no problems when they come back; everything was fixed right the first time and at a fair rate. I had computers that crashed and he retrieved the data that I thought was lost. Great work at a great price. Thanks Bob!"
   },
   {
    "name": "Michelle P.",
    "place": "Little Falls, NJ",
    "date": "",
    "rating": 0,
    "text": "If you need any computer repair or you're just looking to do some upgrades, these guys are the ones for the job! My computer was really slow and acting weird, so I called Bob The Tech Guy to come see what was going on. They arrived, diagnosed the issue as malware infecting my PC, and had my PC running smoothly before they left. Prices are very reasonable also, especially when you compare them to other big chain services. I will definitely use them again for any of my future computer needs!"
   },
   {
    "name": "Cassie F.",
    "place": "Pompton Lakes, NJ",
    "date": "",
    "rating": 0,
    "text": "Bob the Tech Guy is very reasonably priced and very patient. He not only repaired my laptops, my daughters and nieces laptops ... but he also helped my 80 yr old father who barely knew how to turn his pc on. Just an overall great experience. Yes I will use his service again for sure."
   }
  ];
  // Reviews copied by hand from Bob's Google listing on 12 Oct 2026, in Google's order (the signed-in view loaded 10 of 28).
  // excerpt: Google's own list cuts the review short, so the card links to the listing for the rest. No dates: Google only shows "x years ago".
  var GOOGLE_REVIEWS = [
   {"name": "Richard McFarlane", "rating": 5, "text": "Wonderful and quick service for two of our computers. Bob was able to get the files we needed off a damaged laptop. He also got our main computer back up and running in a very short amount of time after a power supply failure. This was a critical machine for our work and we’re so grateful for the quick diagnosis and turnaround time. Everyone was easy to work with and we would recommend their services."},
   {"name": "Rudge Information", "rating": 5, "text": "Highly recommend his services. After enlisting multiple tech companies to take care of some things around the shop, the issues never seemed to be resolved. We found Bob and finally, FINALLY we got what we needed taken care of! He fixed the issues at hand, made recommendations on equipment that needed to be replaced -at reasonable prices- got everything set up for us, and always responds quickly if a question or problem arises. Additionally, Bob is incredibly personable and pleasant to work with. He is our new go-to guy for all things tech. Thanks Bob!"},
   {"name": "Linda Lukash", "rating": 5, "text": "We had Bob build a new computer for our father. Dealing with him was an absolute pleasure. He installed everything Dad asked for and transferred over all of his games & files from old computer to new one. We had to call on him with some questions and he was able to log into the new computer and fix what was needed quickly. I'm glad my brother found him because now if anyone needs help with fixing their computers Bob is getting the job. He is reasonably priced, efficient and an all around nice person to deal with. Thanks Bob The Tech Guy!"},
   {"name": "Marco Pio", "rating": 5, "text": "\"SATISFACTION GUARANTEE\" That is the phrase that define the work that Bob the Tech Guy does, and no folks, it's not a pizza join, is the humble name of a bigger shop than those with neon sign on their store front. The day I met Bob, I met an honest and friendly man, when he checked my PC, he was reassuring and precise in his diagnostic, I order the recommended piece needed and I didn't need to leave my child as payment. Bob the Tech Guy, will leave you with a smile and the know that when you need him he'll be there. A true and honorable marine, if he posted 10 stars in my eyes and experience he deserve every one. It's been a month, not a glitch on my machine. Truly very satisfied."},
   {"name": "Jesse Forbes", "rating": 5, "text": "Bob the Tech Guy was super helpful from the second I spoke with him on the phone. He fixed my Family's computer that my wife uses for home schooling our children. We had a ton of really important files on there. He fixed the computer and now it is better than new. Thanks again Bob. I recommend if you need a Tech Guy call Bob. He is the BEST!"},
   {"name": "Kenneth Shouler", "rating": 5, "text": "Bob the Tech Guy is the real deal. He diagnosed the problem with my laptop and gave me a very reasonable price. He finished two days ahead of time, despite having to order parts outside. I recommend Bob and Joyce wholeheartedly to anyone who needs tech help and desires a personal touch."},
   {"name": "Anthony Carolei", "rating": 5, "text": "I recently had Bob address an issue with our laptop. Bob was able to under cover the issue and fix the problem. He was super knowledgeable and a pleasure to do business with. It is nice to know that I have a \"guy\" in town that can handle", "excerpt": true},
   {"name": "Joyce Onorata bonhag", "rating": 5, "text": "I brought my computer to Bob the Tech Guy. It was running slow had many pop ups among other issues. The computer came back to me quickly with all issues resolved. I would most definitely recommend this firm to anyone who wants quick, fair and professional service."},
   {"name": "SnapThat Photobooth", "rating": 5, "text": "Wish I was able to give BOB The Tech Guy Higher than a 5 star review. The professionalism he provided was beyond expectation. I had an issue with my work PC before an event, I was freaking out! Let me tell you he came to the rescue. He", "excerpt": true},
   {"name": "Nick Caso", "rating": 5, "text": "Took care of my PC issue, reasonable price and quick turn around. when there was a small follow up item to fix he took care of it no problem."}
  ];
  var STAR = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" fill="#f5b301"/></svg>';
  function stars(n) { var h = ''; for (var i = 0; i < 5; i++) h += STAR; return '<span class="btg-rv-stars" role="img" aria-label="' + n + ' out of 5 stars">' + h + '</span>'; }
  function summaryHtml(g) {
    var rated = REVIEWS.filter(function (r) { return r.rating; });
    if (g && g.url && g.count) {
      return '<div class="btg-rv-sum"><p class="btg-rv-word">Excellent</p>' + stars(5) + '<p class="btg-rv-score"><b>' + Number(g.rating).toFixed(1) + '</b> from ' + g.count + ' Google reviews</p>' +
        '<a class="btg-rv-google" href="' + esc(g.url) + '" rel="noopener">Review us on Google</a></div>';
    }
    var avg = rated.reduce(function (a, r) { return a + r.rating; }, 0) / rated.length;
    return '<div class="btg-rv-sum"><p class="btg-rv-word">Excellent</p>' + stars(5) + '<p class="btg-rv-score"><b>' + avg.toFixed(1) + '</b> out of 5</p>' +
      '<p class="btg-rv-count">' + rated.length + ' star ratings · ' + REVIEWS.length + ' written reviews</p><a class="btg-rv-all" href="/reviews/">Read all reviews</a></div>';
  }
  function cardHtml(r, i) {
    var sub = [r.place, r.date].filter(Boolean).join(' · ');
    var long = r.text.length > 170;
    return '<article class="btg-rv-card" id="btg-rv-' + i + '"><header class="btg-rv-head"><span class="btg-rv-avatar" aria-hidden="true">' + esc(r.name.charAt(0)) + '</span>' +
      '<span><b class="btg-rv-name">' + esc(r.name) + '</b>' + (sub ? '<span class="btg-rv-sub">' + esc(sub) + '</span>' : '') + '</span></header>' +
      (r.rating ? stars(r.rating) : '') + '<p class="btg-rv-text' + (long ? ' is-clamped' : '') + '" id="btg-rv-text-' + i + '">' + esc(r.text) + '</p>' +
      (long ? '<button type="button" class="btg-rv-more" aria-expanded="false" aria-controls="btg-rv-text-' + i + '">Read more</button>' : '') + '</article>';
  }
  function bandHtml(g, plain, list) {
    return (plain ? '<section class="btg-rv btg-rv-plain" aria-label="Customer reviews">' : '<section class="btg-rv" aria-label="Customer reviews">' + summaryHtml(g)) +
      '<div class="btg-rv-slider"><div class="btg-rv-track" tabindex="0" aria-label="Reviews, scroll sideways for more">' + (list || REVIEWS).map(cardHtml).join('') + '</div>' +
      '<div class="btg-rv-nav"><button type="button" class="btg-rv-prev" aria-label="Previous reviews">&#8249;</button><button type="button" class="btg-rv-next" aria-label="Next reviews">&#8250;</button></div></div></section>';
  }
  // Google's "G" mark, so each card shows where the review was posted.
  var GMARK = '<svg class="btg-gr-g" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.6h7.1c4.2-3.9 6.6-9.6 6.6-16.3z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.6c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.5 46 24 46z"/><path fill="#FBBC05" d="M11.8 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.5C3 17 2 20.4 2 24s1 7 2.5 9.9l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.5 2 8.1 6.9 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9z"/></svg>';
  function googleCardHtml(r, i) {
    return '<article class="btg-gr-card"><header class="btg-rv-head"><span class="btg-rv-avatar" aria-hidden="true">' + esc(r.name.charAt(0)) + '</span>' +
      '<span><b class="btg-rv-name">' + esc(r.name) + '</b><span class="btg-gr-posted">Posted on Google</span></span>' + GMARK + '</header>' +
      stars(r.rating) + (r.excerpt
        ? '<p class="btg-rv-text is-clamped">' + esc(r.text) + ' …</p><a class="btg-gr-rest" href="' + esc(GOOGLE.url) + '" rel="noopener">Read the rest on Google</a>'
        : '<p class="btg-rv-text' + (r.text.length > 170 ? ' is-clamped' : '') + '" id="btg-gr-text-' + i + '">' + esc(r.text) + '</p>' +
          (r.text.length > 170 ? '<button type="button" class="btg-rv-more" aria-expanded="false" aria-controls="btg-gr-text-' + i + '">Read more</button>' : '')) + '</article>';
  }
  var GWORD = '<span class="btg-gr-word" aria-label="Google"><i style="color:#4285F4">G</i><i style="color:#EA4335">o</i><i style="color:#FBBC05">o</i><i style="color:#4285F4">g</i><i style="color:#34A853">l</i><i style="color:#EA4335">e</i></span>';
  function googleBandHtml() {
    return '<section class="btg-rv btg-gr" aria-label="Google reviews"><div class="btg-rv-sum"><p class="btg-rv-word">Excellent</p>' + stars(GOOGLE.rating) +
      '<p class="btg-rv-score">Based on <b>' + GOOGLE.count + '</b> reviews</p>' + GWORD +
      '<a class="btg-rv-google" href="' + esc(GOOGLE.url) + '" rel="noopener">Review us on Google</a></div>' +
      '<div class="btg-rv-slider"><div class="btg-rv-track" tabindex="0" aria-label="Google reviews, scroll sideways for more">' + GOOGLE_REVIEWS.map(googleCardHtml).join('') + '</div>' +
      '<div class="btg-rv-nav"><button type="button" class="btg-rv-prev" aria-label="Previous reviews">&#8249;</button><button type="button" class="btg-rv-next" aria-label="Next reviews">&#8250;</button></div></div></section>';
  }
  // Home: the Google band replaces the old testimonial slider. Testimonials: the site's own star-rated reviews follow the
  // five quotes already on that page (the five unrated originals are those quotes, so they are left out).
  function init(doc, win) {
    if (doc.querySelector('.btg-rv')) return false;
    var path = (win.location && win.location.pathname) || '/', html, s, replace;
    if (path === '/' && (s = doc.querySelector('.fusion-testimonials'))) { html = googleBandHtml(); replace = true; }
    else if (/^\/testimonials\/?$/.test(path) && (s = doc.querySelector('.btg-home-quotes'))) {
      html = bandHtml(null, true, REVIEWS.filter(function (r) { return r.rating; }));
    } else return false;
    var wrap = doc.createElement('div');
    wrap.innerHTML = html;
    var band = wrap.firstChild;
    if (replace) s.parentNode.replaceChild(band, s); else s.parentNode.insertBefore(band, s.nextSibling);
    [band].forEach(function (band) {
      var track = band.querySelector('.btg-rv-track');
      function page(dir) { track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: 'smooth' }); }
      band.querySelector('.btg-rv-prev').addEventListener('click', function () { page(-1); });
      band.querySelector('.btg-rv-next').addEventListener('click', function () { page(1); });
      band.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.btg-rv-more');
        if (!b) return;
        var open = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(open));
        doc.getElementById(b.getAttribute('aria-controls')).classList.toggle('is-clamped', !open);
        b.textContent = open ? 'Show less' : 'Read more';
      });
    });
    return true;
  }
  // Reviews page: the plugin's cards go into two columns, each card into whichever column is shorter, so the columns end
  // within one card of each other (in-order CSS columns left a 683px hole beside one very long review). Narrow screens get
  // one column in the plugin's order. Cards stay inside the plugin's LocalBusiness block, so the review schema is unchanged.
  // The plugin's page links load by AJAX and put a new holder inside the old one, so new lists are picked up as they appear.
  function balance(doc, win) {
    var top = doc.querySelector('.wpcr3_reviews_holder'), lists = [];
    if (!top || top.hasAttribute('data-btg-balance')) return false;
    top.setAttribute('data-btg-balance', '');
    function layout(l, force) {
      var width = l.holder.clientWidth;
      if (!force && width === l.width) return; // phones fire resize when the address bar slides; nothing to redo
      l.width = width;
      var w = width >= 656; // where "columns: 2 320px" used to switch to two columns
      l.cards.forEach(function (c) { l.anchor.parentNode.insertBefore(c, l.anchor); }); // back to the plugin's order, columns empty
      if (!w) { if (l.wrap.parentNode) l.wrap.parentNode.removeChild(l.wrap); return; }
      if (!l.wrap.parentNode) l.anchor.parentNode.insertBefore(l.wrap, l.anchor);
      l.cards.forEach(function (c) { l.cols[l.cols[1].offsetHeight < l.cols[0].offsetHeight ? 1 : 0].appendChild(c); });
    }
    function setup() {
      lists = lists.filter(function (l) { return doc.documentElement.contains(l.item); }); // drop pages the plugin replaced
      [].forEach.call(top.querySelectorAll('.wpcr3_item'), function (item) {
        if (item.hasAttribute('data-btg-masonry')) return;
        item.setAttribute('data-btg-masonry', '');
        var cards = [].slice.call(item.querySelectorAll('.wpcr3_review')), holder = item.closest('.wpcr3_reviews_holder');
        if (cards.length < 2) return;
        var l = { item: item, holder: holder, cards: cards, anchor: doc.createComment('btg-reviews'), wrap: doc.createElement('div'), cols: [doc.createElement('div'), doc.createElement('div')] };
        cards[0].parentNode.insertBefore(l.anchor, cards[0]);
        l.wrap.className = 'btg-rv-cols';
        l.cols.forEach(function (c) { c.className = 'btg-rv-col'; l.wrap.appendChild(c); });
        holder.classList.add('btg-masonry');
        lists.push(l);
        layout(l, true);
      });
    }
    setup();
    var queued = false, forced = false;
    function relayout(force) {
      forced = forced || force;
      if (queued) return;
      queued = true;
      win.requestAnimationFrame(function () { var f = forced; queued = forced = false; lists.forEach(function (l) { layout(l, f); }); });
    }
    win.addEventListener('resize', function () { relayout(false); });
    win.addEventListener('load', function () { relayout(true); }); // fonts and the stars can change card heights after the first pass
    // Our own card moves also land here; they add no unmarked list, so setup() then does nothing.
    if (win.MutationObserver) new win.MutationObserver(setup).observe(top, { childList: true, subtree: true });
    return true;
  }
  return { GOOGLE: GOOGLE, REVIEWS: REVIEWS, GOOGLE_REVIEWS: GOOGLE_REVIEWS, summaryHtml: summaryHtml, cardHtml: cardHtml, bandHtml: bandHtml, googleBandHtml: googleBandHtml, init: init, balance: balance };
})();

// Opening hours (from the Google listing, 2026-10-04; Bob to confirm they also apply in Virginia). One weekly schedule,
// in minutes after midnight Eastern Time, drives the home status pill, the contact hours card and the footer list.
window.BTGHours = (function () {
  'use strict';
  var WEEK = [null, null, [570, 1140], [570, 1020], [570, 1020], [570, 1020], [720, 900]]; // Sun..Sat
  var SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function fmt(min) {
    var h = Math.floor(min / 60), m = min % 60, h12 = h % 12 || 12;
    return h12 + (m ? ':' + (m < 10 ? '0' : '') + m : '') + (h < 12 ? ' AM' : ' PM');
  }
  function range(r, sep) {
    var a = fmt(r[0]), b = fmt(r[1]);
    if (a.slice(-2) === b.slice(-2)) a = a.slice(0, -3);
    return a + sep + b;
  }
  function et(d) {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return { day: SHORT.indexOf(p.weekday), min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  }
  function isOpen(d) { var t = et(d), r = WEEK[t.day]; return !!r && t.min >= r[0] && t.min < r[1]; }
  function status(d) {
    var t = et(d), r = WEEK[t.day], k, n;
    if (r && t.min >= r[0] && t.min < r[1]) return 'Open now · until ' + fmt(r[1]);
    if (r && t.min < r[0]) return 'Opens today at ' + fmt(r[0]);
    for (k = 1; k <= 7; k++) {
      n = (t.day + k) % 7;
      if (WEEK[n]) return (r ? 'Closed now' : 'Closed today') + ' · Opens ' + (k === 1 ? 'tomorrow' : LONG[n]) + ' ' + fmt(WEEK[n][0]);
    }
    return 'By appointment';
  }
  // Consecutive days with the same hours share a row, starting from the first open day after a closed one.
  function footerRows() {
    var label = function (i) { return WEEK[i] ? range(WEEK[i], '–') : 'Closed'; };
    var start = 0, i, rows = [];
    for (i = 0; i < 7; i++) if (WEEK[i] && !WEEK[(i + 6) % 7]) { start = i; break; }
    for (i = 0; i < 7; i++) {
      var d = (start + i) % 7, last = rows[rows.length - 1];
      if (last && last.v === label(d)) last.to = d; else rows.push({ from: d, to: d, v: label(d) });
    }
    return rows.map(function (g) { return [SHORT[g.from] + (g.to !== g.from ? '–' + SHORT[g.to] : ''), g.v]; });
  }
  function weekHtml(d) {
    var today = et(d).day;
    return '<dl class="btg-hours-week">' + [1, 2, 3, 4, 5, 6, 0].map(function (i) {
      var c = i === today ? ' class="is-today"' : '';
      return '<dt' + c + '>' + SHORT[i] + '</dt><dd' + c + '>' + (WEEK[i] ? range(WEEK[i], ' – ') : 'Closed') + '</dd>';
    }).join('') + '</dl>';
  }
  // Home hero: a live open/closed pill under the hero lines.
  function initPill(doc, win) {
    var hero = win.location.pathname === '/' && doc.querySelector('section.btg-hero');
    if (!hero || hero.querySelector('.btg-hours-pill')) return false;
    var now = new Date(), p = doc.createElement('p');
    p.className = 'btg-hours-pill-wrap';
    p.innerHTML = '<span class="btg-hours-pill ' + (isOpen(now) ? 'is-open' : 'is-closed') + '"><span class="btg-hours-now"><span class="btg-hours-dot" aria-hidden="true"></span>' +
      status(now).replace(/ (AM|PM)/g, ' $1') + '</span><a href="/contact-2/#btg-hours">All hours</a></span>';
    var after = hero.querySelector('.btg-hero-alt') || hero.querySelector('.btg-hero-trust');
    if (after) after.parentNode.insertBefore(p, after.nextSibling); else hero.appendChild(p);
    return true;
  }
  // schema.org OpeningHoursSpecification, consecutive days with the same hours grouped (Mon..Sun order).
  function schemaHours() {
    var hhmm = function (m) { var h = Math.floor(m / 60), n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; };
    var out = [];
    [1, 2, 3, 4, 5, 6, 0].forEach(function (d) {
      var r = WEEK[d], last = out[out.length - 1];
      if (!r) return;
      if (last && last.opens === hhmm(r[0]) && last.closes === hhmm(r[1]) && last.next === d) { last.dayOfWeek.push(LONG[d]); last.next = (d + 1) % 7; return; }
      out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: [LONG[d]], opens: hhmm(r[0]), closes: hhmm(r[1]), next: (d + 1) % 7 });
    });
    return out.map(function (s) { delete s.next; return s; });
  }
  return { WEEK: WEEK, status: status, isOpen: isOpen, footerRows: footerRows, weekHtml: weekHtml, schemaHours: schemaHours, initPill: initPill };
})();

// Footer (the widgets themselves are admin-only), arranged in four columns: Virginia | Northern New Jersey | Explore |
// Why Bob. Each region gets its own contact lines and service-area map; the old "Computer Repair Experts" list (two links
// already covered by the region links) is removed; the bottom bar gets a plain current line.
window.BTGFooter = (function () {
  'use strict';
  var SITE = 'https://bobthetechguy.com';
  var HOURS = window.BTGHours.footerRows();
  var LINKS = [['Services', '/services-2/'], ['About Bob', '/about/'], ['Gallery', '/gallery/'], ['Testimonials', '/testimonials/'], ['Contact', '/contact-2/']];
  var MAIL = '<li><a href="mailto:info@bobthetechguy.com">info@bobthetechguy.com</a></li>';
  // One column's content. Both regions have the same shape (service line, phone, email, map, link) so their maps sit level.
  function regionHtml(key) {
    if (key === 'nj') {
      return '<ul class="btg-foot-contact-list"><li>Serving northern New Jersey</li>' +
        '<li><a href="tel:8622105656">(862) 210-5656</a></li>' + MAIL + '</ul>' +
        '<div class="btg-foot-zone btg-zone-map btg-zone-nj" role="img" aria-label="' + window.BTGZone.areaLabel('nj') + '"></div>' +
        '<p class="btg-foot-zone-cap"><a href="' + SITE + '/northern-new-jersey/">See every NJ town we serve &rarr;</a></p>';
    }
    return '<ul class="btg-foot-contact-list"><li>Serving Chesterfield &amp; Greater Richmond, VA</li>' +
      '<li><a href="tel:8448354890">844-TEKGUY-0</a> <span>(844) 835-4890</span></li>' + MAIL + '</ul>' +
      '<div class="btg-foot-zone btg-zone-map" role="img" aria-label="' + window.BTGZone.areaLabel('va') + '"></div>' +
      '<p class="btg-foot-zone-cap"><a href="' + SITE + '/best-computer-repair-chesterfield-va/">See our Virginia service area &rarr;</a></p>' +
      hoursHtml(HOURS);
  }
  function linksHtml() {
    return '<ul class="btg-foot-links">' + LINKS.map(function (l) { return '<li><a href="' + SITE + l[1] + '">' + l[0] + '</a></li>'; }).join('') + '</ul>';
  }
  function ratingHtml(g) {
    return '<a class="btg-foot-rating" href="' + g.url + '" target="_blank" rel="noopener"><span class="btg-foot-stars" aria-hidden="true">&#9733;&#9733;&#9733;&#9733;&#9733;</span>' +
      '<span><b>' + g.rating.toFixed(1) + '</b> from ' + g.count + ' Google reviews</span></a>';
  }
  function hoursHtml(rows) {
    if (!rows.length) return '';
    return '<h4 class="widget-title btg-foot-hours-h">Hours</h4><dl class="btg-foot-hours">' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }
  // Bottom bar: the theme's text still names Pompton Lakes and credits the previous developer.
  function copyrightText(now) { return '© ' + (now || new Date()).getFullYear() + ' Bob The Tech Guy · Serving Chesterfield and Greater Richmond, VA, and northern New Jersey'; }
  function setCopyright(doc) {
    var el = doc.querySelector('.fusion-footer-copyright-area .fusion-copyright-notice > div') || doc.querySelector('.fusion-copyright-notice');
    if (!el) return false;
    el.textContent = copyrightText();
    return true;
  }
  // With the four columns side by side, put the Virginia and New Jersey maps exactly level. The lines above the maps can wrap
  // differently by screen width, so measure and add the difference to the shorter contact list (padding, because margins
  // collapse); the headings stay level and only the space above a map changes. Stacked layouts are left alone.
  function alignMaps(doc, win) {
    var va = doc.querySelector('#text-3 .btg-foot-zone'), nj = doc.querySelector('.btg-foot-zone.btg-zone-nj');
    var left = va && va.parentNode.querySelector('.btg-foot-contact-list'), right = nj && nj.parentNode.querySelector('.btg-foot-contact-list');
    if (!va || !nj || !left || !right) return false;
    left.style.paddingBottom = ''; right.style.paddingBottom = '';
    var a = va.getBoundingClientRect(), b = nj.getBoundingClientRect();
    if (Math.abs(a.left - b.left) < 100) return false;
    var dy = a.top - b.top, num = function (el) { return parseFloat(win.getComputedStyle(el).paddingBottom) || 0; };
    if (dy > 0) right.style.paddingBottom = (num(right) + dy) + 'px';
    else if (dy < 0) left.style.paddingBottom = (num(left) - dy) + 'px';
    return true;
  }
  var alignHooked = false;
  function hookAlign(doc, win) {
    if (alignHooked || !win.addEventListener) return;
    alignHooked = true;
    var t = null, run = function () { alignMaps(doc, win); };
    win.addEventListener('load', run);
    win.addEventListener('resize', function () { win.clearTimeout(t); t = win.setTimeout(run, 120); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(run);
  }
  function widget(doc, title, html, cls) {
    var w = doc.createElement('div');
    w.className = 'fusion-footer-widget-column widget btg-foot' + (cls ? ' ' + cls : '');
    w.innerHTML = (title ? '<h4 class="widget-title">' + title + '</h4>' : '') + html + '<div style="clear:both;"></div>';
    return w;
  }
  function init(doc) {
    var foot = doc.querySelector('.fusion-footer'), t3 = foot && foot.querySelector('#text-3');
    if (!t3 || doc.querySelector('.btg-foot-region')) return false;
    var cols = Array.prototype.slice.call(foot.querySelectorAll('.fusion-footer-widget-area .fusion-column'));
    var experts = foot.querySelector('#recent-posts-6'), t16 = foot.querySelector('#text-16');
    if (experts && experts.parentNode) experts.parentNode.removeChild(experts);
    // Column 1: Virginia (the theme's first widget, rewritten)
    t3.className += ' btg-foot-region';
    t3.innerHTML = '<h4 class="widget-title">Virginia</h4>' + regionHtml('va');
    var nj = widget(doc, 'Northern New Jersey', regionHtml('nj'), 'btg-foot-region');
    var explore = widget(doc, 'Explore', linksHtml());
    var rating = widget(doc, '', ratingHtml(window.BTGReviews.GOOGLE));
    if (t16) t16.insertBefore(Object.assign(doc.createElement('h4'), { className: 'widget-title', textContent: 'Why Bob' }), t16.firstChild);
    var col = function (i) { return cols.length === 4 ? cols[i] : null; };
    // Columns: 2 = New Jersey, 3 = Explore, 4 = Why Bob (veteran badge + Google rating). Any other theme layout: stack in order.
    var place = function (i, node, after) { var c = col(i); if (c) c.appendChild(node); else after.parentNode.insertBefore(node, after.nextSibling); };
    place(1, nj, t3);
    place(2, explore, nj);
    if (t16) { if (col(3)) col(3).appendChild(t16); place(3, rating, t16); } else place(3, rating, explore);
    alignMaps(doc, window);
    hookAlign(doc, window);
    return true;
  }
  return { HOURS: HOURS, regionHtml: regionHtml, alignMaps: alignMaps, copyrightText: copyrightText, setCopyright: setCopyright, linksHtml: linksHtml, ratingHtml: ratingHtml, hoursHtml: hoursHtml, init: init };
})();

// Virginia service zone: Bob's location is not shared, so the map shows a rounded area around the towns he covers
// (OpenStreetMap via Leaflet, no key). Contact page: map + weekly hours card under the location cards. Footer: a small
// map in the contact block. Leaflet's script loads from jsDelivr only when a map is about to scroll into view; its stylesheet is bundled in btg.css.
window.BTGZone = (function () {
  'use strict';
  var TOWNS = [['Richmond', 37.5407, -77.436], ['Bon Air', 37.5246, -77.5578], ['Midlothian', 37.5057, -77.6494], ['Brandermill', 37.4329, -77.6522],
    ['Woodlake', 37.4196, -77.6739], ['Moseley', 37.406, -77.77], ['Chesterfield', 37.3771, -77.5047], ['Chester', 37.3568, -77.4416], ['Colonial Heights', 37.2681, -77.4072]];
  // Northern New Jersey: the 21 towns on the Northern NJ page (the two counties are areas, not points). The 4th value marks
  // the towns that get a permanent label on the big map; the rest show their name on hover.
  var NJ_TOWNS = [['Pompton Lakes', 41.0034, -74.2891, 1], ['Wayne', 40.9254, -74.2765, 1], ['Wyckoff', 41.0004, -74.1727, 1], ['Ramsey', 41.0576, -74.1418, 1],
    ['Mahwah', 41.0887, -74.1438, 1], ['Oakland', 41.0126, -74.2379], ['Allendale', 41.031, -74.1285], ['Upper Saddle River', 41.0587, -74.1],
    ['Saddle River', 41.0537, -74.0971], ['Waldwick', 41.0104, -74.1263], ['Midland Park', 40.9965, -74.1424], ['Ridgewood', 40.9793, -74.1166, 1],
    ['Glen Rock', 40.9626, -74.1327], ['Fair Lawn', 40.9404, -74.1318], ['Paramus', 40.9445, -74.0654, 1], ['Riverdale', 40.9954, -74.3068],
    ['Butler', 41.0004, -74.3382, 1], ['Wanaque', 41.0443, -74.2921], ['Pequannock', 40.949, -74.304], ['Montville', 40.915, -74.35, 1], ['Totowa', 40.906, -74.209]];
  var AREAS = {
    va: { name: 'Virginia', towns: TOWNS, pad: [0.045, 0.057] },
    nj: { name: 'northern New Jersey', towns: NJ_TOWNS, pad: [0.03, 0.04] }
  };
  var LEAFLET = {
    js: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js',
    jsSri: 'sha512-BwHfrr4c9kmRkLw6iXFdzcdWV/PGkVgiIyIWLLlTSXzWQzxuSg4DiQUCpauz/EWjgk5TYQqX/kvn9pG1NpYfqg=='
  };
  // Convex hull of a ~5 km circle around each town: one smooth outline that covers them all.
  function zone(key) {
    var A = AREAS[key || 'va'], pts = [], i, k, a;
    A.towns.forEach(function (t) { for (k = 0; k < 36; k++) { a = (k / 36) * 2 * Math.PI; pts.push([t[1] + A.pad[0] * Math.sin(a), t[2] + A.pad[1] * Math.cos(a)]); } });
    pts.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
    var cross = function (o, p, q) { return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]); };
    var lower = [], upper = [];
    for (i = 0; i < pts.length; i++) { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop(); lower.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop(); upper.push(pts[i]); }
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  }
  var loading = null;
  function loadLeaflet(doc, win) {
    if (win.L) return Promise.resolve(win.L);
    if (loading) return loading;
    loading = new Promise(function (ok, fail) {
      var s = doc.createElement('script');
      s.src = LEAFLET.js; s.integrity = LEAFLET.jsSri; s.crossOrigin = 'anonymous';
      s.onload = function () { ok(win.L); }; s.onerror = fail;
      doc.head.appendChild(s);
    });
    return loading;
  }
  function draw(L, el) {
    var key = /(^|\s)btg-zone-nj(\s|$)/.test(el.className) ? 'nj' : 'va', A = AREAS[key];
    var small = el.clientWidth < 400;
    var map = L.map(el, { scrollWheelZoom: false, zoomControl: !small, attributionControl: false, zoomSnap: key === 'nj' ? 0.25 : 1 });
    // The "Leaflet" credit is optional; the OpenStreetMap credit is required by its licence, so it stays (tucked into an (i) on small maps).
    L.control.attribution({ prefix: false }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 15, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
    var ring = zone(key);
    // Everything outside the service area is veiled, so the area reads at a glance and the basemap's own labels fade back.
    L.polygon([[[85, -180], [85, 180], [-85, 180], [-85, -180]], ring], { stroke: false, fillColor: '#f1f4ef', fillOpacity: 0.62, interactive: false }).addTo(map);
    var area = L.polygon(ring, { color: '#2f6b27', weight: 2.5, fillColor: '#54aa47', fillOpacity: 0.06 }).addTo(map);
    var markers = A.towns.map(function (t) {
      return L.circleMarker([t[1], t[2]], { radius: small ? 3 : 6, color: '#fff', weight: 2, fillColor: '#2f6b27', fillOpacity: 1 }).addTo(map);
    });
    map.fitBounds(area.getBounds(), { padding: small ? [4, 4] : [12, 12] });
    // The NJ area is tall, so a small wide map fits it very tightly; back out a little so it reads like the Virginia one.
    if (key === 'nj' && small) map.setZoom(map.getZoom() - 0.75, { animate: false });
    placeLabels(map, A.towns, markers, key, small);
  }
  // Label pills go on the side of their dot that has room: each town tries right, left, above, below and takes the first
  // spot that does not touch a label already placed. A town with no free spot keeps a hover label instead.
  function placeLabels(map, towns, markers, key, small) {
    var placed = [], size = map.getSize(), SIDES = [['right', 1, 0], ['left', -1, 0], ['top', 0, -1], ['bottom', 0, 1]];
    towns.forEach(function (t, i) {
      var wanted = !small && (key === 'va' || t[3] === 1);
      if (!wanted) { markers[i].bindTooltip(t[0]); return; }
      var p = map.latLngToContainerPoint(markers[i].getLatLng()), w = t[0].length * 6.6 + 18, h = 22, pick = null;
      SIDES.some(function (s) {
        var x = s[1] > 0 ? p.x + 9 : s[1] < 0 ? p.x - 9 - w : p.x - w / 2, y = s[2] > 0 ? p.y + 9 : s[2] < 0 ? p.y - 9 - h : p.y - h / 2;
        var r = { l: x, t: y, r: x + w, b: y + h };
        var inside = r.l >= 2 && r.t >= 2 && r.r <= size.x - 2 && r.b <= size.y - 2;
        var clear = placed.every(function (o) { return r.r + 3 < o.l || r.l - 3 > o.r || r.b + 3 < o.t || r.t - 3 > o.b; }) && towns.every(function (u, j) {
          if (j === i) return true;
          var q = map.latLngToContainerPoint(markers[j].getLatLng());
          return q.x < r.l - 6 || q.x > r.r + 6 || q.y < r.t - 6 || q.y > r.b + 6;
        });
        if (inside && clear) { pick = { s: s, r: r }; return true; }
        return false;
      });
      if (!pick) { markers[i].bindTooltip(t[0]); return; }
      placed.push(pick.r);
      markers[i].bindTooltip(t[0], { permanent: true, direction: pick.s[0], offset: [pick.s[1] * 8, pick.s[2] * 8], className: 'btg-zone-lbl' });
    });
  }
  function areaLabel(key) {
    var A = AREAS[key || 'va'];
    return 'Map of the ' + A.name + ' service area: ' + A.towns.map(function (t) { return t[0]; }).join(', ');
  }
  function mapHtml(key) {
    return '<div class="btg-zone-map btg-zone-big' + (key === 'nj' ? ' btg-zone-nj' : '') + '" role="img" aria-label="' + areaLabel(key) + '"></div>';
  }
  function sectionHtml(now) {
    return '<section class="btg-zone" id="btg-hours"><h2 class="btg-zone-h">Our Virginia service area</h2>' +
      '<p class="btg-zone-sub">Bob comes to you anywhere in the shaded area. Not sure if you’re covered? Just call.</p>' +
      '<div class="btg-zone-grid"><div class="btg-zone-map btg-zone-big" role="img" aria-label="Map of the Virginia service area: ' + TOWNS.map(function (t) { return t[0]; }).join(', ') + '"></div>' +
      '<aside class="btg-hours-card"><h3>Hours</h3><p class="btg-hours-note">Eastern Time</p>' + window.BTGHours.weekHtml(now) + '</aside></div></section>';
  }
  function init(doc, win) {
    var loc = win.location.pathname === '/contact-2/' && doc.querySelector('.btg-locations');
    if (loc && !doc.querySelector('.btg-zone')) loc.insertAdjacentHTML('afterend', sectionHtml(new Date()));
    Array.prototype.forEach.call(doc.querySelectorAll('.btg-zone-slot'), function (slot) {
      if (!slot.querySelector('.btg-zone-map')) slot.innerHTML = mapHtml(/btg-zone-slot--nj/.test(slot.className) ? 'nj' : 'va');
    });
    var els = Array.prototype.slice.call(doc.querySelectorAll('.btg-zone-map'));
    if (!els.length) return false;
    var show = function (el) { if (el.getAttribute('data-drawn')) return; el.setAttribute('data-drawn', '1'); loadLeaflet(doc, win).then(function (L) { draw(L, el); }).catch(function () { el.style.display = 'none'; }); };
    if (typeof win.IntersectionObserver !== 'function') { els.forEach(show); return true; }
    var io = new win.IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } }); }, { rootMargin: '300px' });
    els.forEach(function (el) { io.observe(el); });
    return true;
  }
  return { TOWNS: TOWNS, AREAS: AREAS, LEAFLET: LEAFLET, zone: zone, areaLabel: areaLabel, mapHtml: mapHtml, sectionHtml: sectionHtml, init: init };
})();

// Veteran-owned badge: replaces the old flag image in the footer and sits under Bob's photo on the About page.
// It carries the VeteranOwnedBusiness.com logo and links to Bob's listing there, as the old image did.
window.BTGVet = (function () {
  'use strict';
  var VOB = 'https://www.veteranownedbusiness.com/business/24505/bob-the-tech-guy';
  var LOGO = 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@v1.8.21/dist/brand/vob-logo-300x64.webp';
  var STAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
  function badgeHtml(dark) {
    return '<a class="btg-vet' + (dark ? ' btg-vet--dark' : '') + '" href="' + VOB + '" target="_blank" rel="noopener" aria-label="Veteran-owned business: Bob The Tech Guy on VeteranOwnedBusiness.com">' +
      '<span class="btg-vet-ico">' + STAR + '</span><span class="btg-vet-txt"><b>Veteran-Owned Business</b><small>U.S. Marine Corps veteran</small>' +
      '<span class="btg-vet-vob"><img src="' + LOGO + '" alt="VeteranOwnedBusiness.com" width="150" height="32" loading="lazy"><em>Verified member &rarr;</em></span></span></a>';
  }
  function init(doc, win) {
    var foot = doc.querySelector('.fusion-footer #text-16 .textwidget');
    if (foot && !foot.querySelector('.btg-vet')) foot.innerHTML = badgeHtml(true);
    var photo = win.location.pathname === '/about/' && doc.querySelector('.btg-bob-photo');
    if (photo && !photo.querySelector('.btg-vet')) photo.insertAdjacentHTML('beforeend', '<figcaption class="btg-vet-wrap">' + badgeHtml(false) + '</figcaption>');
    return !!(foot || photo);
  }
  return { VOB: VOB, LOGO: LOGO, badgeHtml: badgeHtml, init: init };
})();

// Content-box rows (e.g. home "Why Choose Bob?"): the theme animates each card when that card's bottom scrolls into
// view, so a taller card arrives late. Start every card in the row together as soon as the row comes into view.
window.BTGCards = (function () {
  'use strict';
  function start(el) {
    if (el.classList.contains('animated')) return;
    var type = el.getAttribute('data-animationType'), dur = el.getAttribute('data-animationDuration');
    if (dur) el.style.animationDuration = dur + 's';
    el.classList.add('animated');
    if (type) el.classList.add(type);
    el.style.visibility = 'visible';
  }
  function init(doc, win) {
    var rows = Array.prototype.slice.call(doc.querySelectorAll('.fusion-content-boxes'));
    if (!rows.length || typeof win.IntersectionObserver !== 'function') return false;
    var io = new win.IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        Array.prototype.forEach.call(e.target.querySelectorAll('.fusion-animated'), start);
      });
    }, { rootMargin: '0px 0px -80px 0px' });
    rows.forEach(function (r) { io.observe(r); });
    return true;
  }
  return { init: init };
})();


// Bob's helper, phase 1 (2026-10-24, vault "AI Helper"): an "Ask Bob's helper" launcher on every page opens a panel
// (a bottom sheet on phones). Starter chips lead to service cards built from the site's own DESCRIPTIONS, and an in-chat
// form files a request through the Contact page's CF7 form 16906, so it reaches Bob's inbox the moment it is sent.
// Phase 2 (2026-10-25): when HELPER_API is set, a text box sends the chat to our Cloudflare Worker (worker/), which asks
// Claude (Haiku 5.5) and returns a short reply plus service slugs; the guided chips keep working without it. Never-say list: prices, diagnoses, turnaround, data-recovery success, warranty.
// Never the Virginia street address, no competitor names, no analytics.
window.BTGHelper = (function () {
  'use strict';
  var FORM_ID = 16906;
  var ENDPOINT = '/wp-json/contact-form-7/v1/contact-forms/' + FORM_ID + '/feedback';
  // The hidden fields the Contact page's own form sends (page 11802, CF7 6.0.6).
  var CF7_HIDDEN = { _wpcf7: String(FORM_ID), _wpcf7_version: '6.0.6', _wpcf7_locale: 'en_US', _wpcf7_unit_tag: 'wpcf7-f16906-p11802-o1', _wpcf7_container_post: '11802', _wpcf7_posted_data_hash: '' };
  var MAX_MESSAGE = 2000; // your-message maxlength on form 16906
  var BOB_EMAIL = 'info@bobthetechguy.com';
  var PRIVACY = 'Chats are answered by an AI service and deleted within 30 days.';
  var PHONES = [['VA', '844-TEKGUY-0', 'tel:+18448354890'], ['NJ', '(862) 210-5656', 'tel:+18622105656']];
  var AREAS = { va: 'Virginia (Chesterfield and greater Richmond)', nj: 'Northern New Jersey' };
  // The Worker's chat address (worker/, deployed by Jeff 2026-10-25). Empty = guided chips only, the AI switched off.
  var HELPER_API = 'https://bob-helper.bobthetechguy.workers.dev/chat';
  var MAX_TURNS = 12, MAX_CHARS = 500, MAX_BOT_CHARS = 1200; // the Worker refuses longer chats
  // Starter chips -> a plain line (no diagnosis) and the service pages that fit.
  var TOPICS = [
    { key: 'slow', chip: "It's running slow", label: 'Computer running slow', line: 'Bob can find out what is slowing it down. These services cover a slow computer:', slugs: ['computer-tune-up', 'memory-install', 'remote-support'] },
    { key: 'virus', chip: 'Virus or pop-ups', label: 'Possible virus or pop-ups', line: 'These services cover viruses, pop-ups and protection:', slugs: ['anti-virus', 'remote-support', 'backup-solutions'] },
    { key: 'power', chip: "Won't turn on", label: "Computer won't turn on", line: 'Bob checks it to find the cause. These services fit:', slugs: ['hardware-repair-upgrades', 'screen-replacement', 'data-recovery-service'] },
    { key: 'wifi', chip: 'Wi-Fi trouble', label: 'Wi-Fi or internet trouble', line: 'These services cover Wi-Fi, routers and home networks:', slugs: ['networking', 'remote-support'] },
    { key: 'files', chip: 'Lost files', label: 'Lost or deleted files', line: 'These services cover lost files and backups:', slugs: ['data-recovery-service', 'backup-solutions'] },
    { key: 'screen', chip: 'Cracked screen', label: 'Cracked or broken screen', line: 'These services cover cracked and dead screens:', slugs: ['screen-replacement', 'hardware-repair-upgrades'] }
  ];
  // Speech bubble (body x 3-21, y 4-18) with three solid dots on its exact centre line (x 8/12/16, y 11).
  var CHAT_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-4.5 3.5V18H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/><g fill="currentColor" stroke="none"><circle cx="8" cy="11" r="1.3"/><circle cx="12" cy="11" r="1.3"/><circle cx="16" cy="11" r="1.3"/></g></svg>';
  var RESTART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
  var SEND_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var CLOSE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function topic(key) { return TOPICS.filter(function (t) { return t.key === key; })[0] || null; }
  // A service card's facts: title and icon from the search data, words from the page's own description.
  function service(slug) {
    var url = 'https://bobthetechguy.com/' + slug + '/';
    var page = (window.BTGSearch ? window.BTGSearch.PAGES : []).filter(function (p) { return p.url === url; })[0];
    var desc = window.BTGInit && window.BTGInit.DESCRIPTIONS['/' + slug + '/'];
    if (!page || !desc) return null;
    return { slug: slug, title: page.title, icon: page.icon, href: '/' + slug + '/', desc: desc };
  }
  function cardsFor(key) {
    var t = topic(key);
    return t ? t.slugs.map(service).filter(Boolean) : [];
  }
  function summaryFor(key, serviceTitle) {
    var t = topic(key);
    return (t ? t.label + '.' : '') + (serviceTitle ? (t ? ' ' : '') + 'Interested in: ' + serviceTitle + '.' : '');
  }

  // The chat the Worker sees: alternating turns, starting and ending with the visitor. Two turns in a row from the same
  // side (a chip, then typed text) are joined, and every turn is cut to the Worker's limits.
  function pushTurn(history, role, text) {
    var last = history[history.length - 1], max = role === 'user' ? MAX_CHARS : MAX_BOT_CHARS;
    text = String(text).trim();
    if (!text) return history;
    if (last && last.role === role) last.content = (last.content + '\n' + text).slice(-max);
    else if (role === 'user' || history.length) history.push({ role: role, content: text.slice(0, max) });
    return history;
  }
  function userTurns(history) { return history.filter(function (m) { return m.role === 'user'; }).length; }

  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }
  function validPhone(s) { var d = digits(s); return d.length === 10 || (d.length === 11 && d.charAt(0) === '1'); }
  // Field errors, keyed by field; an empty object means the request can go.
  function validate(f) {
    var e = {}, name = (f.name || '').trim(), email = (f.email || '').trim(), phone = (f.phone || '').trim();
    if (!name) e.name = 'Please enter your name.';
    if (email && !validEmail(email)) e.email = 'That email address doesn\'t look right.';
    if (phone && !validPhone(phone)) e.phone = 'Please enter a 10-digit phone number.';
    if (!email && !phone) e.contact = 'Please give a phone number or an email address, so Bob can reply.';
    if (!AREAS[f.area]) e.area = 'Please choose Virginia or New Jersey.';
    if (!(f.summary || '').trim()) e.summary = 'Please describe the problem in a few words.';
    return e;
  }
  // The CF7 fields. your-email is required by the form, so a phone-only request carries Bob's own address
  // there (replying to it reaches Bob, never a stranger) and the subject says to call back.
  // source fills the form's hidden [source] field (default "fill-out form" on the Contact page); the mail template
  // puts "Sent via [source]" in front of the subject and as the first body line (v1.8.28).
  function buildFields(f) {
    var name = f.name.trim(), email = (f.email || '').trim(), phone = (f.phone || '').trim();
    var what = f.service || (topic(f.topic) || {}).label || 'General request';
    var subject = 'Helper request: ' + what + ' (' + f.area.toUpperCase() + ')' + (email ? '' : ' - no email, please call');
    var head = 'Name: ' + name + '\n' +
      'Phone: ' + (phone || 'not given') + '\n' +
      'Email: ' + (email || 'not given, please call') + '\n' +
      'Area: ' + AREAS[f.area] + '\n' +
      (f.service ? 'Service: ' + f.service + '\n' : '') + '\n';
    var summary = f.summary.trim().slice(0, MAX_MESSAGE - head.length);
    // discount / discount-tag: the 10% the visitor chose in the form (BTGOffer; "none" when not chosen), v1.8.30.
    var discount = window.BTGOffer ? window.BTGOffer.discountFields(f.discount, f.now) : { discount: 'none', 'discount-tag': '' };
    return Object.assign({ 'your-name': name.slice(0, 400), 'your-email': email || BOB_EMAIL, 'your-subject': subject.slice(0, 400), 'your-message': head + summary, source: 'AI helper' }, discount);
  }
  function hoursLine() {
    return window.BTGHours.footerRows().filter(function (r) { return r[1] !== 'Closed'; }).map(function (r) { return r[0] + ' ' + r[1]; }).join(', ');
  }
  // The confirmation; outside Bob's hours it says when he replies (Jeff, 2026-10-24: tickets go at once, any hour).
  function confirmHtml(name, now) {
    var first = String(name || '').trim().split(/\s+/)[0];
    var html = '<p><strong>Thanks' + (first ? ', ' + esc(first) : '') + '. Your request is with Bob.</strong></p>';
    if (window.BTGHours.isOpen(now)) html += '<p>He will reply by phone or email.</p>';
    else html += '<p>Bob is out of the office right now and replies during business hours (Eastern Time): ' + esc(hoursLine()) + '.</p>';
    return html + '<p>Need him sooner? Call ' + phonesHtml() + '.</p>';
  }
  function phonesHtml() {
    return PHONES.map(function (p) { return p[0] + ' <a href="' + p[2] + '">' + p[1] + '</a>'; }).join(' or ');
  }

  function cardHtml(s) {
    return '<li class="btg-hp-card"><span class="btg-search-ico btg-card--' + s.icon + '" aria-hidden="true"></span>' +
      '<div class="btg-hp-card-body"><strong class="btg-hp-card-title">' + esc(s.title) + '</strong><p>' + esc(s.desc) + '</p>' +
      '<div class="btg-hp-card-row"><a class="btg-hp-more" href="' + s.href + '">Read more<span class="btg-hp-sr"> about ' + esc(s.title) + '</span></a>' +
      '<button type="button" class="btg-hp-request" data-service="' + esc(s.title) + '">Request this service</button></div></div></li>';
  }
  function formHtml(summary, n) {
    var id = function (k) { return 'btg-hp-' + k + '-' + n; };
    return '<form class="btg-hp-form" novalidate>' +
      '<h3 class="btg-hp-form-title">Send Bob a request</h3>' +
      '<label for="' + id('name') + '">Name</label><input id="' + id('name') + '" name="name" type="text" autocomplete="name" maxlength="100" required aria-describedby="' + id('e-name') + '">' +
      '<p class="btg-hp-err" data-for="name" id="' + id('e-name') + '" hidden></p>' +
      '<p class="btg-hp-hint">A phone number or an email address (at least one):</p>' +
      '<div class="btg-hp-two"><div><label for="' + id('phone') + '">Phone</label><input id="' + id('phone') + '" name="phone" type="tel" autocomplete="tel" maxlength="30" aria-describedby="' + id('e-phone') + ' ' + id('e-contact') + '"></div>' +
      '<div><label for="' + id('email') + '">Email</label><input id="' + id('email') + '" name="email" type="email" autocomplete="email" maxlength="100" aria-describedby="' + id('e-email') + ' ' + id('e-contact') + '"></div></div>' +
      ['phone', 'email', 'contact'].map(function (k) { return '<p class="btg-hp-err" data-for="' + k + '" id="' + id('e-' + k) + '" hidden></p>'; }).join('') +
      '<fieldset class="btg-hp-area"><legend>Where are you?</legend>' +
      '<label><input type="radio" name="area" value="va"> Virginia</label><label><input type="radio" name="area" value="nj"> New Jersey</label></fieldset>' +
      '<p class="btg-hp-err" data-for="area" hidden></p>' +
      '<label for="' + id('summary') + '">What\'s going on? <span class="btg-hp-opt">(edit as you like)</span></label>' +
      '<textarea id="' + id('summary') + '" name="summary" rows="4" maxlength="1500" required aria-describedby="' + id('e-summary') + '">' + esc(summary) + '</textarea>' +
      '<p class="btg-hp-err" data-for="summary" id="' + id('e-summary') + '" hidden></p>' +
      (window.BTGOffer ? window.BTGOffer.discountHtml('discount', '') : '') +
      '<p class="btg-hp-fine">Please don\'t include passwords or card numbers. Bob gives prices once he has looked at the job.</p>' +
      '<button type="submit" class="btg-hp-send">Send to Bob</button>' +
      '<p class="btg-hp-err btg-hp-fail" role="alert" hidden></p></form>';
  }
  function askHtml() {
    return '<form class="btg-hp-ask"><label class="btg-hp-sr" for="btg-hp-q">Describe the problem or ask a question</label>' +
      '<input id="btg-hp-q" name="q" type="text" maxlength="' + MAX_CHARS + '" autocomplete="off" placeholder="Or type your question…">' +
      '<button type="submit" aria-label="Send">' + SEND_ICON + '</button></form>';
  }
  function panelHtml(ai) {
    return '<div class="btg-hp-head"><span class="btg-hp-badge" aria-hidden="true">B</span>' +
      '<div class="btg-hp-titles"><h2 class="btg-hp-title" id="btg-hp-title">Bob\'s helper</h2><span>Answers from bobthetechguy.com</span></div>' +
      '<button type="button" class="btg-hp-icon btg-hp-restart" aria-label="Start over">' + RESTART_ICON + '</button>' +
      '<button type="button" class="btg-hp-icon btg-hp-close" aria-label="Close helper">' + CLOSE_ICON + '</button></div>' +
      '<div class="btg-hp-log" aria-live="polite"></div>' +
      '<div class="btg-hp-foot">' + (ai ? askHtml() : '') + '<p class="btg-hp-phones">Call Bob: ' + PHONES.map(function (p) { return p[0] + ' <a href="' + p[2] + '">' + p[1] + '</a>'; }).join(' · ') + '</p>' +
      '<p class="btg-hp-privacy">' + PRIVACY + '</p></div>';
  }

  function init(doc, win) {
    if (!doc.body || doc.querySelector('.btg-hp-launch')) return false;
    var ai = !!HELPER_API && typeof win.fetch === 'function';
    var launch = doc.createElement('button');
    launch.type = 'button';
    launch.className = 'btg-hp-launch';
    launch.setAttribute('aria-controls', 'btg-hp-panel');
    launch.setAttribute('aria-expanded', 'false');
    launch.innerHTML = CHAT_ICON + '<span>Ask Bob\'s helper</span>';
    var panel = doc.createElement('section');
    panel.className = 'btg-hp-panel';
    panel.id = 'btg-hp-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'btg-hp-title');
    panel.hidden = true;
    panel.innerHTML = panelHtml(ai);
    doc.body.appendChild(launch);
    doc.body.appendChild(panel);
    // state.gen changes on "Start over", so an answer that arrives afterwards is dropped instead of landing in the new chat.
    var log = panel.querySelector('.btg-hp-log'), state = { topic: null, history: [], aiSummary: '', gen: 0 }, forms = 0;
    var askForm = panel.querySelector('.btg-hp-ask'), askInput = askForm && askForm.querySelector('input');

    function add(cls, html) {
      var el = doc.createElement('div');
      el.className = cls;
      el.innerHTML = html;
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
      return el;
    }
    function bot(html) { return add('btg-hp-msg btg-hp-bot', html); }
    function me(text) { return add('btg-hp-msg btg-hp-me', esc(text)); }
    function chips(list) {
      var box = add('btg-hp-chips', list.map(function (c, i) { return '<button type="button" data-i="' + i + '">' + esc(c[0]) + '</button>'; }).join(''));
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        log.removeChild(box);
        list[Number(b.getAttribute('data-i'))][1]();
      });
      return box;
    }
    function starters() {
      chips(TOPICS.map(function (t) { return [t.chip, function () { me(t.chip); pick(t.key); }]; })
        .concat([['Something else', function () { me('Something else'); state.topic = null; request(null); }]]));
    }
    function showCards(cards) {
      if (!cards.length) return;
      var list = add('btg-hp-cards-wrap', '<ul class="btg-hp-cards">' + cards.map(cardHtml).join('') + '</ul>');
      list.addEventListener('click', function (e) {
        var b = e.target.closest('.btg-hp-request');
        if (!b) return;
        me('Request ' + b.getAttribute('data-service'));
        request(b.getAttribute('data-service'));
      });
    }
    function nextSteps() {
      chips([['Send Bob a request', function () { me('Send Bob a request'); request(null); }], ['Something else', function () { me('Something else'); restart(true); }]]);
    }
    function pick(key) {
      var t = topic(key);
      state.topic = key;
      pushTurn(state.history, 'user', t.chip);
      pushTurn(state.history, 'assistant', t.line);
      bot('<p>' + esc(t.line) + '</p>');
      showCards(cardsFor(key));
      nextSteps();
    }
    // Free text (phase 2): the whole chat goes to the Worker; contact details are stripped there before Claude sees it.
    function askAi(text) {
      [].forEach.call(log.querySelectorAll('.btg-hp-chips'), function (c) { log.removeChild(c); });
      me(text);
      pushTurn(state.history, 'user', text);
      var typing = add('btg-hp-typing', '<span class="btg-hp-sr">Bob\'s helper is typing</span><i></i><i></i><i></i>');
      var gen = state.gen, ctl = typeof win.AbortController === 'function' ? new win.AbortController() : null;
      var timer = ctl && win.setTimeout(function () { ctl.abort(); }, 25000); // a hung network ends in the fallback line, not endless dots
      askInput.disabled = true;
      win.fetch(HELPER_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: state.history }), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (a) {
          if (!a || typeof a.reply !== 'string') throw new Error('no reply');
          return a;
        })
        .catch(function () {
          return { reply: 'Sorry, I can\'t answer right now. You can still send Bob a request, or call him.', services: [], offer_request: true, summary: '', failed: true };
        })
        .then(function (a) {
          if (timer) win.clearTimeout(timer);
          if (gen !== state.gen) return;
          if (typing.parentNode) typing.parentNode.removeChild(typing);
          bot('<p>' + esc(a.reply) + '</p>' + (a.failed ? '<p>Call ' + phonesHtml() + '.</p>' : ''));
          // A failed turn leaves the chat ending with the visitor, so the next question is joined to it.
          if (!a.failed) pushTurn(state.history, 'assistant', a.reply);
          if (a.summary) state.aiSummary = String(a.summary).slice(0, 300);
          showCards((a.services || []).map(service).filter(Boolean).slice(0, 3));
          if (a.offer_request || (a.services || []).length) nextSteps();
          if (userTurns(state.history) >= MAX_TURNS) {
            askInput.placeholder = 'Chat limit reached. Send Bob a request or call.';
          } else {
            askInput.disabled = false;
            askInput.focus({ preventScroll: true });
          }
        });
    }
    function request(serviceTitle) {
      bot('<p>I can send this to Bob. Fill in the form and he gets it by email right away.</p>');
      var summary = state.aiSummary ? state.aiSummary + (serviceTitle ? ' Interested in: ' + serviceTitle + '.' : '') : summaryFor(state.topic, serviceTitle);
      var wrap = add('btg-hp-form-wrap', formHtml(summary, ++forms));
      var form = wrap.querySelector('form');
      form.querySelector('[name=name]').focus({ preventScroll: true });
      // Scroll only the chat log to the form's top (scrollIntoView would also scroll the panel and hide its header).
      log.scrollTop += wrap.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var area = form.querySelector('[name=area]:checked');
        var f = { name: form.elements.name.value, phone: form.elements.phone.value, email: form.elements.email.value,
          area: area ? area.value : '', summary: form.elements.summary.value, topic: state.topic, service: serviceTitle,
          discount: (form.querySelector('[name=discount]:checked') || {}).value };
        var errs = validate(f), first = null;
        [].forEach.call(form.querySelectorAll('.btg-hp-err[data-for]'), function (p) {
          var k = p.getAttribute('data-for');
          p.hidden = !errs[k];
          p.textContent = errs[k] || '';
        });
        ['name', 'phone', 'email', 'summary'].forEach(function (k) {
          var bad = !!errs[k] || (errs.contact && (k === 'phone' || k === 'email'));
          form.elements[k].setAttribute('aria-invalid', String(bad));
          if (bad && !first) first = form.elements[k];
        });
        if (!first && errs.area) first = form.querySelector('[name=area]');
        if (first) { first.focus(); return; }
        send(form, buildFields(f), f.name);
      });
    }
    function send(form, fields, name) {
      var btn = form.querySelector('.btg-hp-send'), fail = form.querySelector('.btg-hp-fail');
      var body = new win.FormData();
      Object.keys(CF7_HIDDEN).forEach(function (k) { body.append(k, CF7_HIDDEN[k]); });
      Object.keys(fields).forEach(function (k) { body.append(k, fields[k]); });
      btn.disabled = true;
      btn.textContent = 'Sending…';
      fail.hidden = true;
      win.fetch(ENDPOINT, { method: 'POST', body: body, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || res.status !== 'mail_sent') throw new Error(res && res.status);
          var wrap = form.parentNode;
          if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
          bot(confirmHtml(name, new Date()));
          chips([['Start over', function () { restart(false); }]]);
        })
        .catch(function () {
          var msg = 'Sorry, that didn\'t go through. Please try again, or call ' + phonesHtml() + '.';
          btn.disabled = false;
          btn.textContent = 'Send to Bob';
          fail.innerHTML = msg;
          fail.hidden = false;
          if (!log.contains(form)) bot('<p>' + msg + '</p>'); // the chat was restarted while it was sending
        });
    }
    function restart(keep) {
      if (!keep) {
        state.gen++;
        log.innerHTML = '';
        state.history = [];
        state.aiSummary = '';
        if (askInput) { askInput.disabled = false; askInput.placeholder = 'Or type your question…'; }
      }
      state.topic = null;
      bot(keep ? '<p>Sure. Pick another topic' + (ai ? ' or type your question below' : '') + ':</p>' :
        ai ? '<p>Hi! I\'m Bob\'s AI helper. Pick what\'s going on or type your question below, and I\'ll point you to the right service or send Bob a request.</p>' :
        '<p>Hi! I\'m Bob\'s helper. Pick what\'s going on and I\'ll point you to the right service, or send Bob a request.</p>');
      starters();
    }
    function open() {
      launch.hidden = true;
      panel.hidden = false;
      launch.setAttribute('aria-expanded', 'true');
      doc.documentElement.classList.add('btg-hp-open');
      if (!log.childElementCount) restart(false);
      var focus = log.querySelector('.btg-hp-chips button') || panel.querySelector('.btg-hp-close');
      focus.focus({ preventScroll: true });
    }
    function close() {
      panel.hidden = true;
      launch.hidden = false;
      launch.setAttribute('aria-expanded', 'false');
      doc.documentElement.classList.remove('btg-hp-open');
      launch.focus({ preventScroll: true });
    }
    launch.addEventListener('click', open);
    panel.querySelector('.btg-hp-close').addEventListener('click', close);
    panel.querySelector('.btg-hp-restart').addEventListener('click', function () { restart(false); var b = log.querySelector('.btg-hp-chips button'); if (b) b.focus(); });
    panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    if (askForm) askForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = askInput.value.trim();
      if (!q || askInput.disabled) return;
      askInput.value = '';
      askAi(q);
    });
    return true;
  }
  return { TOPICS: TOPICS, PRIVACY: PRIVACY, ENDPOINT: ENDPOINT, CF7_HIDDEN: CF7_HIDDEN, MAX_MESSAGE: MAX_MESSAGE, cardsFor: cardsFor,
    summaryFor: summaryFor, validate: validate, buildFields: buildFields, confirmHtml: confirmHtml, pushTurn: pushTurn, HELPER_API: HELPER_API, init: init };
})();


// Bob's monthly offer (2026-11-02, vault "Ad Pop-up"): style A pop-up (centred, see-through, 40% dim under the helper
// launcher on desktop/tablet; a see-through bottom card on phones) and style D, a "Current offer" strip at the top of the footer.
// Every offer is 10% off any service, never combined. Both show every offer running now in a slider (arrows + dots, no
// auto-rotate): new customers first, then the season's (Jeff, 2026-11-02: a refresh must not take the new-customer offer away).
// The pop-up shows when a running offer is unseen and opens on it. Seen offers live in localStorage only (no cookies, nothing
// sent); storage blocked = no pop-up. One pop-up per visit.
// Windows repeat every year (month, day; inclusive) and must not overlap. Wording beyond Bob's "10%" is sample, for Bob to confirm.
window.BTGOffer = (function () {
  'use strict';
  var SEEN = 'btg-offer-seen', VISIT = 'btg-offer-visit', DELAY = 8000; // Jeff 2026-11-02: "lets do like 8 seconds"
  var FINE = 'Can’t be combined with other discounts';
  var NEW_RULE = 'if you haven’t purchased any services from Bob before', NEW_FINE = 'Only applies ' + NEW_RULE; // Jeff, 2026-11-02
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var OFFERS = [
    { key: 'new', kicker: 'New customers', title: '10% off your first service', button: 'Book a service',
      body: 'Take 10% off any service. Mention this offer when you call or book.' },
    { key: 'spring', from: [3, 1], to: [4, 30], kicker: 'Spring cleaning', title: '10% off a spring PC cleanup', button: 'Book a cleanup',
      body: 'Or put it toward any service of your choice. Mention this offer when you call or book.' },
    { key: 'fall', from: [9, 15], to: [11, 15], kicker: 'Fall clean-up', title: '10% off a fall clean-up', button: 'Book a clean-up',
      body: 'Or put it toward any service of your choice. Get running smoothly before winter.' },
    { key: 'holiday', from: [11, 20], to: [12, 31], kicker: 'Holiday', title: '10% off a new-computer setup', button: 'Book a setup',
      body: 'Applies to a new-computer setup or any other service.' },
    // Veterans (Jeff + Bob, 2026-11-13): all year, veterans only, honor system ("this would serve as an honor policy"), never combined.
    // quiet: always the last slide, but it never opens the pop-up on its own.
    { key: 'veterans', quiet: true, kicker: 'Veterans', title: '10% off for veterans', button: 'Book a service', fine: 'Honor system, no ID needed', note: 'honor system',
      body: 'From one veteran to another, thank you. Tell Bob about your service when you call or book.' }
  ];
  var SVG = function (body, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' + (extra || '') + '>' + body + '</svg>'; };
  var FLAKE = '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/>';
  var ICONS = {
    new: SVG('<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    spring: SVG('<circle cx="12" cy="7.5" r="3.5"/><path d="M12 11v10M12 16c-2-1.5-4-1.5-5.5-.5M12 18.5c2-1.5 4-1.5 5.5-.5"/>'),
    fall: SVG('<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l8-8"/>'),
    holiday: SVG(FLAKE),
    veterans: SVG('<path d="M8 2l4 7 4-7"/><circle cx="12" cy="15" r="6"/><path d="M12 12l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2-1.45-1.4 2-.3z"/>')
  };
  // Decorations: [kind, inline position]. They sit only in empty corners and edges, never behind text (e2e checks it).
  var LEAF = function (c) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2c4 3 7 7 6 12-1 4-4 6-6 8-2-2-5-4-6-8-1-5 2-9 6-12z" fill="' + c + '"/><path d="M12 6v16" stroke="rgba(0,0,0,.35)"/></svg>'; };
  var BLOSSOM = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="#f4a7c0"><circle cx="12" cy="6.5" r="4"/><circle cx="17.2" cy="10.3" r="4"/><circle cx="15.2" cy="16.4" r="4"/><circle cx="8.8" cy="16.4" r="4"/><circle cx="6.8" cy="10.3" r="4"/></g><circle cx="12" cy="12" r="2.6" fill="#f6d36b"/></svg>';
  var PIECES = {
    flake: SVG(FLAKE), leafA: LEAF('#d9822b'), leafB: LEAF('#c0532a'), leafC: LEAF('#e0a43a'), sprout: LEAF('#7cc46b'), blossom: BLOSSOM
  };
  var ORN = { red: '#d23b3b', gold: '#e2b93b', green: '#3f9b40', blue: '#3a78c9' };
  var DECOR = {
    spring: { box: [['blossom', 'left:31%;top:16px;width:30px'], ['sprout', 'left:46%;top:36px;width:16px'], ['blossom', 'left:58%;top:12px;width:26px'], ['sprout', 'left:70%;top:42px;width:14px'],
                    ['blossom', 'right:62px;bottom:46px;width:22px'], ['blossom', 'right:26px;bottom:22px;width:34px'], ['sprout', 'right:120px;bottom:22px;width:15px']],
              card: [['blossom', 'right:64px;bottom:20px;width:22px'], ['blossom', 'right:18px;bottom:30px;width:30px'], ['sprout', 'right:50px;bottom:64px;width:14px']],
              strip: [['blossom', 'left:10%;top:18%;width:26px'], ['sprout', 'left:46%;top:55%;width:16px'], ['blossom', 'left:72%;top:20%;width:22px'], ['sprout', 'left:30%;top:68%;width:14px']],
              dim: [['sprout', 'left:16%;top:30%;width:20px'], ['sprout', 'left:29%;top:22%;width:16px'], ['sprout', 'left:62%;top:24%;width:18px'], ['sprout', 'left:76%;top:55%;width:16px'], ['sprout', 'left:94%;top:41%;width:18px'], ['sprout', 'left:12%;top:83%;width:12px']] },
    fall: { box: [['leafA', 'left:34%;top:18px;width:26px;transform:rotate(-30deg)'], ['leafC', 'left:52%;top:38px;width:20px;transform:rotate(40deg)'], ['leafB', 'left:68%;top:14px;width:24px;transform:rotate(15deg)'],
                  ['leafA', 'right:28px;bottom:24px;width:32px;transform:rotate(20deg)'], ['leafB', 'right:84px;bottom:44px;width:22px;transform:rotate(-40deg)'], ['leafC', 'right:130px;bottom:18px;width:18px;transform:rotate(70deg)']],
            card: [['leafB', 'right:84px;bottom:36px;width:18px;transform:rotate(-30deg)'], ['leafA', 'right:22px;bottom:18px;width:28px;transform:rotate(25deg)']],
            strip: [['leafB', 'left:6%;top:24%;width:28px;transform:rotate(-30deg)'], ['leafA', 'left:58%;top:2%;width:34px;transform:rotate(20deg)'], ['leafC', 'left:36%;top:64%;width:22px'], ['leafC', 'left:82%;top:70%;width:20px;transform:rotate(50deg)']],
            dim: [['leafA', 'left:14%;top:28%;width:22px;transform:rotate(-20deg)'], ['leafC', 'left:80%;top:22%;width:18px;transform:rotate(30deg)'], ['leafB', 'left:88%;top:62%;width:20px;transform:rotate(-50deg)'], ['leafA', 'left:9%;top:78%;width:16px;transform:rotate(60deg)']] },
    holiday: { box: [['orn-red', 'left:30%;--len:22px'], ['orn-gold', 'left:40%;--len:12px'], ['orn-green', 'left:50%;--len:32px'], ['orn-blue', 'left:60%;--len:16px'], ['orn-red', 'left:70%;--len:24px'],
                     ['flake', 'right:30px;bottom:30px;width:26px'], ['flake', 'right:110px;bottom:22px;width:18px'], ['flake', 'right:74px;bottom:52px;width:15px']],
               card: [['orn-red', 'right:96px;top:auto;bottom:40px;--len:14px'], ['orn-gold', 'right:64px;top:auto;bottom:40px;--len:20px'], ['orn-green', 'right:32px;top:auto;bottom:40px;--len:10px'], ['flake', 'right:12px;bottom:62px;width:14px']],
               strip: [['orn-red', 'left:8%;--len:14px'], ['orn-gold', 'left:30%;--len:6px'], ['orn-green', 'left:52%;--len:18px'], ['orn-blue', 'left:74%;--len:8px'], ['flake', 'left:12%;top:62%;width:16px'], ['flake', 'left:62%;top:58%;width:20px']],
               dim: [['flake', 'left:6%;top:28%;width:20px'], ['flake', 'left:42%;top:20%;width:22px'], ['flake', 'left:69%;top:25%;width:20px'], ['flake', 'left:82%;top:24%;width:16px'],
                     ['flake', 'left:94%;top:40%;width:22px'], ['flake', 'left:73%;top:54%;width:18px'], ['flake', 'left:93%;top:56%;width:22px'], ['flake', 'left:14%;top:93%;width:22px'], ['flake', 'left:86%;top:64%;width:18px']] }
  };
  var CAP = '<span class="btg-od-cap"></span>';
  var PREV = SVG('<path d="M15 6l-6 6 6 6"/>', ' stroke-width="2.2"'), NEXT = SVG('<path d="M9 6l6 6-6 6"/>', ' stroke-width="2.2"');
  var CLOSE = SVG('<path d="M6 6l12 12M18 6L6 18"/>', ' stroke-width="2"');

  function md(m, d) { return m * 100 + d; }
  function season(now) {
    var t = md(now.getMonth() + 1, now.getDate());
    return OFFERS.filter(function (o) { return o.from && md(o.from[0], o.from[1]) <= t && t <= md(o.to[0], o.to[1]); })[0] || null;
  }
  // A season offer's id carries the year, so last year's fall clean-up doesn't hide this year's.
  function withId(o, now) { return Object.assign({ id: o.from ? o.key + '-' + now.getFullYear() : o.key }, o); }
  // offers: every offer running now, new customers first. popup: whether any is unseen. start: the first unseen one (else 0).
  function choose(now, seen) {
    var s = season(now), offers = [withId(OFFERS[0], now)].concat(s ? [withId(s, now)] : [], OFFERS.filter(function (o) { return o.quiet; }).map(function (o) { return withId(o, now); }));
    var i = offers.map(function (o) { return !o.quiet && seen.indexOf(o.id) === -1; }).indexOf(true);
    return { offers: offers, popup: i !== -1, start: Math.max(i, 0) };
  }
  function fineText(o) { return (o.fine || (o.to ? 'Ends ' + MONTHS[o.to[0] - 1] + ' ' + o.to[1] : NEW_FINE)) + ' · ' + FINE; }
  function skipPath(path) { return /^\/contact-2\/?$/.test(path || ''); } // Jeff 2026-11-02: "have it skip the contact page"
  function parseSeen(text) {
    try { var a = JSON.parse(text); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; } catch (e) { return []; }
  }

  function decorHtml(key, where) {
    var d = DECOR[key];
    if (!d) return '';
    return (key === 'holiday' && where !== 'dim' ? CAP : '') + (d[where] || []).map(function (p) {
      if (p[0].indexOf('orn-') === 0) return '<span class="btg-od-orn" style="' + p[1] + '"><i style="background-color:' + ORN[p[0].slice(4)] + '"></i></span>';
      return '<span class="btg-od-piece" style="' + p[1] + '">' + PIECES[p[0]] + '</span>';
    }).join('');
  }
  function textHtml(o, titleTag, idAttr, kicker) {
    return '<p class="btg-offer-kicker">' + kicker + '</p>' +
      '<' + titleTag + ' class="btg-offer-title"' + idAttr + '>' + o.title + '</' + titleTag + '>' +
      '<p class="btg-offer-body">' + o.body + '</p><p class="btg-offer-fine">' + fineText(o) + '</p>';
  }
  // One slide's content. where: 'box' (desktop pop-up), 'card' (phone pop-up) or 'strip' (footer).
  function slideHtml(o, where) {
    var ico = '<span class="btg-offer-ico" aria-hidden="true">' + ICONS[o.key] + '</span>', go = '<a class="btg-offer-go" href="' + hrefFor(o) + '">' + o.button + '</a>';
    if (where === 'strip') {
      return ico + '<div class="btg-offer-text">' + textHtml(o, 'p', '', 'Current offer · ' + o.kicker) + '</div>' +
        '<div class="btg-offer-art" aria-hidden="true">' + decorHtml(o.key, 'strip').replace(CAP, '') + '</div>' + go;
    }
    return ico + '<div class="btg-offer-text">' + textHtml(o, 'h2', ' id="btg-offer-title"', o.kicker) +
      '<p class="btg-offer-acts">' + go + (where === 'card' ? '' : '<button type="button" class="btg-offer-later">Maybe later</button>') + '</p></div>';
  }
  function navHtml(offers) {
    if (offers.length < 2) return '';
    return '<div class="btg-offer-nav"><button type="button" class="btg-offer-step" data-step="-1" aria-label="Previous offer">' + PREV + '</button>' +
      offers.map(function (o, i) { return '<button type="button" class="btg-offer-dot" data-i="' + i + '" aria-label="Offer ' + (i + 1) + ' of ' + offers.length + ': ' + o.kicker + '"></button>'; }).join('') +
      '<button type="button" class="btg-offer-step" data-step="1" aria-label="Next offer">' + NEXT + '</button><span class="btg-offer-sr" aria-live="polite"></span></div>';
  }
  function shellHtml(offers) { return '<div class="btg-offer-decor" aria-hidden="true"></div><div class="btg-offer-slide"></div>' + navHtml(offers); }
  // Shows offers[i] in el (its theme on el, and on the desktop dim); the arrows wrap around, the dots jump.
  function slider(el, offers, i, where, dim) {
    var base = el.className, nav = el.querySelector('.btg-offer-nav');
    function go(n, said) {
      i = (n + offers.length) % offers.length;
      var o = offers[i];
      el.className = base + ' btg-offer--' + o.key;
      el.querySelector('.btg-offer-decor').innerHTML = where === 'strip' ? (o.key === 'holiday' ? CAP : '') : decorHtml(o.key, where);
      el.querySelector('.btg-offer-slide').innerHTML = slideHtml(o, where);
      if (dim) dim.innerHTML = decorHtml(o.key, 'dim');
      if (!nav) return;
      Array.prototype.forEach.call(nav.querySelectorAll('.btg-offer-dot'), function (d, k) { d.setAttribute('aria-current', String(k === i)); });
      if (said) nav.querySelector('.btg-offer-sr').textContent = 'Offer ' + (i + 1) + ' of ' + offers.length + ': ' + o.title;
    }
    if (nav) nav.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) go(b.hasAttribute('data-i') ? Number(b.getAttribute('data-i')) : i + Number(b.getAttribute('data-step')), true);
    });
    go(i, false);
  }

  function init(doc, win) {
    if (!doc.body || doc.querySelector('.btg-offer-strip')) return false;
    var now = new Date(), store = null, seen = [];
    try { store = { l: win.localStorage, s: win.sessionStorage }; seen = parseSeen(store.l.getItem(SEEN)); if (store.s.getItem(VISIT)) store = null; } catch (e) { store = null; }
    var c = choose(now, seen), row = doc.querySelector('.fusion-footer-widget-area > .fusion-row');
    if (row) {
      var strip = doc.createElement('aside');
      strip.className = 'btg-offer-strip';
      strip.setAttribute('aria-label', c.offers.length > 1 ? 'Current offers' : 'Current offer');
      strip.innerHTML = shellHtml(c.offers);
      row.insertBefore(strip, row.firstChild);
      slider(strip, c.offers, 0, 'strip');
    }
    if (!store || !c.popup || skipPath(win.location && win.location.pathname)) return true;
    var start = function () { win.setTimeout(function () { show(doc, win, c, store, seen); }, DELAY); };
    if (doc.readyState === 'complete') start(); else win.addEventListener('load', start);
    return true;
  }
  function show(doc, win, c, store, seen) {
    // Not over an open helper panel; it stays unseen, so it can show on the next page instead.
    if (doc.documentElement.classList.contains('btg-hp-open') || doc.querySelector('.btg-offer')) return;
    var ids = c.offers.filter(function (o) { return !o.quiet; }).map(function (o) { return o.id; }).filter(function (id) { return seen.indexOf(id) === -1; });
    try { store.l.setItem(SEEN, JSON.stringify(seen.concat(ids))); store.s.setItem(VISIT, '1'); } catch (e) { return; }
    var phone = !!(win.matchMedia && win.matchMedia('(max-width: 600px)').matches);
    var box = doc.createElement('section'), dim = null, inerted = [], prev = doc.activeElement;
    var launch = doc.querySelector('.btg-hp-launch');
    box.className = 'btg-offer ' + (phone ? 'btg-offer--card' : 'btg-offer--modal');
    box.setAttribute('aria-labelledby', 'btg-offer-title');
    box.tabIndex = -1;
    box.innerHTML = '<button type="button" class="btg-offer-x" aria-label="Close offer">' + CLOSE + '</button>' + shellHtml(c.offers);
    function close(restore) {
      if (!box.parentNode) return;
      box.parentNode.removeChild(box);
      if (dim) dim.parentNode.removeChild(dim);
      inerted.forEach(function (n) { n.removeAttribute('inert'); });
      doc.removeEventListener('keydown', onKey, true);
      if (launch) launch.removeEventListener('click', onLaunch, true);
      if (restore && prev && prev.focus && doc.contains(prev)) prev.focus({ preventScroll: true });
    }
    function onKey(e) {
      if (e.key === 'Escape' && (!phone || box.contains(doc.activeElement))) { e.preventDefault(); close(true); return; }
      if (phone || e.key !== 'Tab') return;
      var f = box.querySelectorAll('a[href], button'), first = f[0], last = f[f.length - 1], a = doc.activeElement;
      if (e.shiftKey && (a === first || a === box)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (a === last || !box.contains(a))) { e.preventDefault(); first.focus(); }
    }
    // The helper launcher stays clickable above the dim: it closes the offer (already counted as seen) and the helper opens.
    function onLaunch() { close(false); }
    box.querySelector('.btg-offer-x').addEventListener('click', function () { close(true); });
    doc.addEventListener('keydown', onKey, true);
    if (phone) {
      box.setAttribute('role', 'region');
      slider(box, c.offers, c.start, 'card');
      doc.body.appendChild(box);
      return;
    }
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.addEventListener('click', function (e) { if (e.target.closest('.btg-offer-later')) close(true); });
    dim = doc.createElement('div');
    dim.className = 'btg-offer-dim';
    slider(box, c.offers, c.start, 'box', dim);
    dim.addEventListener('click', function () { close(true); });
    if (launch) launch.addEventListener('click', onLaunch, true);
    // Everything but the offer and the launcher is inert while the dialog is up.
    Array.prototype.forEach.call(doc.body.children, function (n) {
      if (n !== launch && n.tagName !== 'SCRIPT' && !n.hasAttribute('inert')) { n.setAttribute('inert', ''); inerted.push(n); }
    });
    doc.body.appendChild(dim);
    doc.body.appendChild(box);
    box.focus({ preventScroll: true });
  }

  // The discount choice on the Contact form and in the helper's request form (Jeff, 2026-11-02): "No discount" or one of the
  // offers running today (one per job). It fills form 16906's hidden fields: discount (the email's "Discount:" line) and
  // discount-tag (the subject, after "Sent via ..."). Bob still checks it when he prices the job.
  // An offer's Book button (Jeff picked the Contact page form) pre-selects its discount there.
  function hrefFor(o) { return '/contact-2/?offer=' + o.key + '#btg-request'; }
  function running(now, key) { return choose(now, []).offers.filter(function (o) { return o.key === key; })[0] || null; }
  function label(o) { return '10% ' + o.kicker.toLowerCase(); }
  function discountFields(key, now) {
    var o = running(now || new Date(), key);
    return o ? { discount: label(o), 'discount-tag': ' - ' + label(o) } : { discount: 'none', 'discount-tag': '' };
  }
  function discountHtml(name, key, now) {
    now = now || new Date();
    var pick = running(now, key) ? key : '';
    var opt = function (value, text) {
      return '<label class="btg-disc-opt"><input type="radio" name="' + name + '" value="' + value + '"' + (value === pick ? ' checked' : '') + '> <span>' + text + '</span></label>';
    };
    return '<fieldset class="btg-disc"><legend>Use a 10% discount? <span class="btg-disc-note">(one per job, can’t be combined)</span></legend>' + opt('', 'No discount') +
      choose(now, []).offers.map(function (o) {
        return opt(o.key, label(o) + ' <span class="btg-disc-note">(' + (o.note || (o.to ? 'ends ' + MONTHS[o.to[0] - 1] + ' ' + o.to[1] : 'only ' + NEW_RULE)) + ')</span>');
      }).join('') + '</fieldset>';
  }
  // Contact page: the choice goes just above the Send button; ?offer=<key> pre-selects it.
  function initForm(doc, win) {
    var form = doc.querySelector('.wpcf7 form'), send = form && form.querySelector('[type=submit]');
    if (!form || form.querySelector('.btg-disc')) return false;
    var m = /[?&]offer=([a-z]+)/.exec(win.location.search || ''), wrap = doc.createElement('div');
    wrap.innerHTML = discountHtml('btg-discount', m ? m[1] : '');
    var box = wrap.firstChild;
    // The form's own hidden fields once form 16906 has them; created here otherwise (CF7 ignores fields it doesn't know).
    var fields = ['discount', 'discount-tag'].map(function (n) {
      var i = form.querySelector('input[name="' + n + '"]');
      if (!i) { i = doc.createElement('input'); i.type = 'hidden'; i.name = n; form.appendChild(i); }
      return i;
    });
    function sync() { var c = box.querySelector('input:checked'), f = discountFields(c ? c.value : ''); fields[0].value = f.discount; fields[1].value = f['discount-tag']; }
    box.addEventListener('change', sync);
    sync();
    var at = send ? (send.closest('p') || send) : null;
    if (at && form.contains(at)) at.parentNode.insertBefore(box, at); else form.appendChild(box);
    return true;
  }
  return { OFFERS: OFFERS, DELAY: DELAY, season: season, choose: choose, fineText: fineText, skipPath: skipPath, parseSeen: parseSeen, init: init,
    hrefFor: hrefFor, discountFields: discountFields, discountHtml: discountHtml, initForm: initForm, slideHtml: slideHtml };
})();

// The new Home look (release plan 2026-11-27; the mock-up Jeff approved). Off by default: ?btg-home=new shows it. Never
// stored, never linked. It is built from the page's own text and links, found by structure, never by wording, so it works
// with the old and the new words. The layout is made off the page and swapped in as the last step: if anything is missing
// or unexpected, it throws before touching the page and the old Home stays as it is.
window.BTGHomeNew = (function () {
  'use strict';
  var DEFAULT_ON = false; // v1.8.33 turns this on; ?btg-home=old then shows the old Home

  function wanted(path, search, defaultOn) {
    if (path !== '/') return false;
    var m = /[?&]btg-home=(new|old)(?=&|$)/.exec(search || '');
    return m ? m[1] === 'new' : !!defaultOn;
  }

  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  // The area box's text becomes the section's intro line (first sentence) and the Virginia card's text (the rest).
  // A full stop after an initial ("U.S.") or a short title ("St. Louis") doesn't end a sentence.
  function splitArea(text) {
    var s = clean(text), stop = /[.!?](?= +[A-Z0-9])/g, m;
    while ((m = stop.exec(s))) {
      if (m[0] === '.' && /(^|[ .])([A-Za-z]|St|Mt|Ft|Dr|Mr|Mrs|Ms|Jr|Sr)$/.test(s.slice(0, m.index))) continue;
      return [s.slice(0, m.index + 1), s.slice(m.index + 1).trim()];
    }
    return [s, ''];
  }

  var SITE = 'https://bobthetechguy.com/';
  // The rig photo's 480px copy for phones, with its own pinned tag (where it first ships): PHOTO_BASE does not move.
  var PHOTO_480_BASE = 'https://cdn.jsdelivr.net/gh/JeffreySylW/bob-the-tech-guy-site@v1.8.32/dist/brand/photos/';
  var FONT = 'https://fonts.googleapis.com/css2?family=Host+Grotesk:wght@400..700&display=swap';
  // The six service cards: [page, icon, name, text]. PC Repair and Virus Removal take their name and text from the page.
  var CARDS = [
    ['computer-tune-up', 'tool'],
    ['anti-virus', 'shield'],
    ['screen-replacement', 'screen', 'Screen Replacement', 'Bob the Tech Guy replaces broken laptop screens for both PC and Mac laptops.'],
    ['memory-install', 'chip', 'Memory Install', 'Install RAM into one computer and verify it is recognized.'],
    ['operating-system-install', 'window', 'Operating System Install', 'Microsoft Windows, Mac OS or Linux, installed on a functioning drive.'],
    ['hardware-install', 'plug', 'Hardware Install', 'Install a graphics card, hard drive, webcam or other component.']
  ];
  var MORE = [['backup-solutions', 'Backup Solutions'], ['data-recovery-service', 'Data Recovery Service'], ['printer-solutions', 'Printer Solutions'],
    ['parental-controls', 'Parental Controls'], ['email-setup', 'Email Setup']];

  // ---- Reading the old Home. Anything missing, moved or unknown throws, so the old Home stays as it is. ----
  function need(x, what) { if (!x) throw new Error('btg-home: unexpected page (' + what + ')'); return x; }
  function list(x) { return Array.prototype.slice.call(x); }
  var CODE = /^(STYLE|SCRIPT|LINK)$/;
  // What a visitor reads in a node: its text, without style or script bodies and comments.
  function words(n) {
    if (n.nodeType === 3) return n.textContent;
    if (n.nodeType !== 1 || CODE.test(n.tagName)) return '';
    return list(n.childNodes).map(words).join('');
  }
  function holds(e, selector) { return e.matches(selector) || !!e.querySelector(selector); }
  var THINGS = 'a, img, iframe, video, audio, embed, object, canvas, form, input, button, table, svg';
  function blank(e) { return CODE.test(e.tagName) || (!clean(words(e)) && !holds(e, THINGS)); }
  function one(root, selector, what) { return need(root.querySelector(selector), what); }
  function say(root, selector, what) { return need(clean(words(one(root, selector, what))), what + ' text'); }
  function slugOf(href) { return String(href || '').replace(/^https?:\/\/[^\/]+/, '').replace(/^\/|\/$/g, ''); }
  // A copy of `root` without the parts the new look reads must have nothing left that a visitor would miss.
  function nothingElse(root, read, what) {
    var copy = root.cloneNode(true);
    read.forEach(function (selector) { list(copy.querySelectorAll(selector)).forEach(function (e) { e.parentNode.removeChild(e); }); });
    need(!clean(words(copy)) && !copy.querySelector(THINGS), 'more in ' + what + ' than the new look can show');
  }

  function readHero(hero, m) {
    var cta = one(hero, '.btg-hero-cta[href^="tel:"]', 'call button'), alt = hero.querySelector('.btg-hero-alt a');
    m.eyebrow = say(hero, '.btg-hero-eyebrow', 'hero eyebrow');
    m.title = say(hero, 'h1.btg-hero-title', 'heading');
    m.lede = say(hero, '.btg-hero-lede', 'hero sentence');
    m.callHref = cta.getAttribute('href');
    // The number as written, without the keypad digits the bundle adds under it.
    m.number = need(clean(list(cta.childNodes).filter(function (n) { return n.nodeType === 3; }).map(words).join('')), 'phone number');
    m.nj = (alt && clean(words(alt))) || 'Still serving northern New Jersey →';
    m.njHref = (alt && alt.getAttribute('href')) || SITE + 'northern-new-jersey/';
    m.pill = hero.querySelector('.btg-hours-pill-wrap');
    nothingElse(hero, ['.btg-hero-eyebrow', '.btg-hero-title', '.btg-hero-lede', '.btg-hero-cta', '.btg-hero-trust', '.btg-hero-alt', '.btg-hours-pill-wrap', '.btg-hero-face'], 'the hero');
  }
  function readBox(box, what) {
    var button = one(box, 'a.fusion-button', what + ' button'), text = one(box, '.reading-box-description', what + ' text');
    need(!text.querySelector(THINGS), 'plain ' + what + ' text');
    return { heading: say(box, 'h2', what + ' heading'), text: clean(words(text)),
      href: need(button.getAttribute('href'), what + ' link'), label: need(clean(words(button)), what + ' button label') };
  }
  function readServices(columns) {
    var out = {};
    columns.forEach(function (c) {
      var links = list(c.querySelectorAll('a'));
      need(links.length === 1 && !c.querySelector('img, iframe, video, form'), 'a service column with one link');
      var name = need(clean(words(links[0])), 'service name'), copy = c.cloneNode(true), a = copy.querySelector('a');
      a.parentNode.removeChild(a);
      out[slugOf(links[0].getAttribute('href'))] = { href: links[0].getAttribute('href'), name: name, text: clean(words(copy)) };
    });
    ['services-2', 'computer-tune-up', 'anti-virus', 'networking'].forEach(function (s) { need(out[s], 'the ' + s + ' column'); });
    need(out['computer-tune-up'].text && out['anti-virus'].text, 'service text');
    return out;
  }
  function read(doc) {
    var areas = doc.querySelectorAll('.post-content');
    need(areas.length === 1, 'content area');
    var content = areas[0], blocks = list(content.children);
    need(!list(content.childNodes).some(function (n) { return n.nodeType === 3 && clean(n.textContent); }), 'loose text');
    function find(cls, n) {
      var found = blocks.filter(function (e) { return e.classList.contains(cls); });
      need(found.length === n, n + ' of .' + cls);
      return found;
    }
    function between(a, b) { return blocks.slice(blocks.indexOf(a) + 1, blocks.indexOf(b)).filter(function (e) { return !blank(e); }); }
    var hero = find('btg-hero', 1)[0], boxes = find('fusion-reading-box-container', 2), titles = find('fusion-title', 3),
      columns = find('fusion-one-fourth', 4), why = find('fusion-content-boxes', 1)[0], band = find('btg-rv', 1)[0];
    // The home page's rig banner (added by this bundle) is not part of the new look: its photo is in the new hero.
    var rig = blocks.filter(function (e) { return e.classList.contains('btg-rig-pop'); });
    var services = between(titles[0], columns[0]), rated = between(titles[2], band), after = between(band, boxes[1]);
    need(services.length === 1, 'services heading');
    need(rated.length <= 1 && !rated.some(function (e) { return holds(e, THINGS); }), 'reviews line');
    var more = need(after[0], 'reviews link'), paragraphs = after.slice(1), reviews = list(more.querySelectorAll('a'));
    need(reviews.length === 1 && slugOf(reviews[0].getAttribute('href')) === 'reviews' && clean(words(more)) === clean(words(reviews[0])), 'reviews link');
    need(paragraphs.length && paragraphs.every(function (e) { return e.tagName === 'P' && !e.querySelector('img, iframe, video, form, input'); }), 'body paragraphs');
    var order = [hero, boxes[0], titles[0], services[0]].concat(columns, [titles[1], why, titles[2], band, more], paragraphs, [boxes[1]]);
    need(order.every(function (e, i) { return !i || blocks.indexOf(order[i - 1]) < blocks.indexOf(e); }), 'block order');
    var known = order.concat(rig, rated);
    need(blocks.every(function (e) { return known.indexOf(e) !== -1 || blank(e); }), 'an extra block');
    nothingElse(titles[0], ['h2'], 'the first title');

    var m = { content: content, band: band, paragraphs: paragraphs };
    readHero(hero, m);
    m.area = readBox(boxes[0], 'area box');
    need(m.area.text, 'area text');
    m.closing = readBox(boxes[1], 'closing box');
    need(/^tel:/.test(m.closing.href), 'closing phone link');
    m.servicesTitle = say(services[0], 'h2', 'services heading');
    m.services = readServices(columns);
    m.whyTitle = say(titles[1], 'h2', 'about heading');
    var cards = list(why.querySelectorAll('.content-box-column'));
    need(cards.length === 4, 'four about cards');
    m.cards = cards.map(function (c) {
      need(!c.querySelector('a, img'), 'a plain about card');
      return { title: say(c, '.content-box-heading', 'card title'), text: say(c, '.content-container', 'card text') };
    });
    m.reviewsTitle = say(titles[2], 'h2', 'reviews heading');
    m.allReviews = { href: reviews[0].getAttribute('href'), label: need(clean(words(reviews[0])).replace(/\s*»$/, ''), 'reviews link text') };
    m.strip = doc.querySelector('.btg-offer-strip');
    return m;
  }

  // ---- The new layout, made off the page from copies. Live pieces (offer slider, reviews band, hours pill) get a slot. ----
  function build(doc, m) {
    var moves = [];
    function el(tag, attrs, children) {
      var e = doc.createElement(tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      [].concat(children || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
      return e;
    }
    function div(cls, children) { return el('div', { class: cls }, children); }
    function wrap(children, extra) { return div('btg-hn-wrap' + (extra ? ' ' + extra : ''), children); }
    function link(cls, href, label) { return el('a', cls ? { class: cls, href: href } : { href: href }, label); }
    function call(cls) { return link(cls, m.callHref, 'Call ' + m.number); }
    function slot(node) { if (!node) return null; var s = el('span'); moves.push([s, node]); return s; }
    function section(name, tone, id, heading, children) {
      return el('section', { class: name + ' btg-hn-s' + tone, 'aria-labelledby': id }, wrap([div('btg-hn-head', [el('h2', { id: id }, heading)])].concat(children)));
    }

    // Hero: the approved split, with Bob's rig photo. The picture is assembled before the image gets its address,
    // so a phone asks for the 480px copy only.
    var picture = el('picture', {}, el('source', { media: '(max-width: 600px)', srcset: PHOTO_480_BASE + 'gaming-rig-white-480.jpg' }));
    var rig = el('img');
    picture.appendChild(rig);
    var full = window.BTGBob.PHOTO_BASE + 'gaming-rig-white.jpg';
    [['alt', 'Inside a custom white gaming PC that Bob built, fans and cooling loop in place'], ['width', '800'], ['height', '617'], ['fetchpriority', 'high'],
      ['sizes', '(max-width: 900px) 342px, 568px'], ['srcset', PHOTO_480_BASE + 'gaming-rig-white-480.jpg 480w, ' + full + ' 800w'], ['src', full]]
      .forEach(function (a) { rig.setAttribute(a[0], a[1]); });
    var hero = el('section', { class: 'btg-hn-hero btg-hn-dark', 'aria-labelledby': 'btg-hn-h1' }, wrap([
      div('btg-hn-copy', [
        el('p', { class: 'btg-hn-kicker' }, m.eyebrow),
        el('h1', { id: 'btg-hn-h1' }, m.title),
        el('p', { class: 'btg-hn-lead' }, m.lede),
        div('btg-hn-actions', [call('btg-hn-btn'), link('btg-hn-btn btg-hn-btn--ghost', '#btg-hn-area', 'See service area')]),
        div('btg-hn-byline', [
          el('img', { alt: 'Bob, the owner', width: '56', height: '56', src: window.BTGBob.PORTRAIT }),
          el('p', { class: 'btg-hn-trust' }, [el('span', {}, 'Veteran-owned & operated'), el('span', {}, 'Rated 5 stars across every review')])
        ]),
        link('btg-hn-nj', '#btg-hn-area', m.nj),
        slot(m.pill)
      ]),
      div('btg-hn-photo', picture)
    ]));

    var offers = m.strip && el('section', { class: 'btg-hn-offers', 'aria-label': 'Current offers' }, wrap(slot(m.strip)));

    var cards = CARDS.map(function (c) {
      var page = m.services[c[0]];
      return link('btg-hn-card', page && !c[2] ? page.href : SITE + c[0] + '/', div('btg-hn-card-tx', [
        el('span', { class: 'btg-hn-ico btg-card--' + c[1], 'aria-hidden': 'true' }),
        el('h3', {}, c[2] || page.name),
        el('p', {}, c[3] || page.text)
      ]));
    });
    var others = [m.services.networking].concat(MORE.map(function (x) { return { href: SITE + x[0] + '/', name: x[1] }; }));
    var line = ['More services: '];
    others.forEach(function (s, i) { if (i) line.push(', '); line.push(link('', s.href, s.name)); });
    line.push('.');
    var services = section('btg-hn-svc', ' btg-hn-surface', 'btg-hn-svc-h', m.servicesTitle, [
      div('btg-hn-grid3', cards),
      div('btg-hn-more', [el('p', {}, line), link('btg-hn-btn', m.services['services-2'].href, m.services['services-2'].name)])
    ]);

    var why = el('section', { class: 'btg-hn-why btg-hn-s btg-hn-dark', 'aria-labelledby': 'btg-hn-why-h' }, wrap([
      div('btg-hn-why-text', [
        el('h2', { id: 'btg-hn-why-h' }, m.whyTitle),
        div('btg-hn-items', m.cards.map(function (c) { return div('btg-hn-item', [el('h3', {}, c.title), el('p', {}, c.text)]); }))
      ]),
      div('btg-hn-why-photo', el('img', { alt: 'Bob on his knees beside a desktop PC tower, working on it', loading: 'lazy', width: '476', height: '635', src: window.BTGBob.PHOTO_BASE + 'bob-repairing-pc.jpg' }))
    ]));

    // The page's long text, kept word for word, with its links.
    var about = el('section', { class: 'btg-hn-about' }, wrap(div('btg-hn-prose', m.paragraphs.map(function (p) { return p.cloneNode(true); }))));

    var reviews = section('btg-hn-reviews', '', 'btg-hn-rev-h', m.reviewsTitle, [
      slot(m.band),
      el('p', { class: 'btg-hn-rev-more' }, link('btg-hn-btn btg-hn-btn--ghost', m.allReviews.href, m.allReviews.label))
    ]);

    var text = splitArea(m.area.text);
    function region(name, body, button, more) {
      return el('article', { class: 'btg-hn-region' }, [div('btg-hn-region-body', [el('h3', {}, name), body && el('p', {}, body)]), button, more]);
    }
    var area = el('section', { class: 'btg-hn-area btg-hn-s btg-hn-surface', id: 'btg-hn-area', 'aria-labelledby': 'btg-hn-area-h' }, wrap([
      div('btg-hn-head', [el('h2', { id: 'btg-hn-area-h' }, m.area.heading), el('p', {}, text[0])]),
      div('btg-hn-grid2', [
        region('Chesterfield & Greater Richmond', text[1], call('btg-hn-btn'), link('btg-hn-place', m.area.href, m.area.label)),
        region('Northern New Jersey', 'On-site computer repair, virus removal and networking in Pompton Lakes, Wyckoff, Ramsey and nearby.',
          link('btg-hn-btn', 'tel:8622105656', 'Call (862) 210-5656'), link('btg-hn-place', m.njHref, 'See every NJ town we serve'))
      ])
    ]));

    var closing = el('section', { class: 'btg-hn-cta btg-hn-dark', 'aria-labelledby': 'btg-hn-cta-h' }, wrap([
      el('h2', { id: 'btg-hn-cta-h' }, m.closing.heading),
      div('btg-hn-actions', [link('btg-hn-btn', m.closing.href, 'Call ' + m.number),
        link('btg-hn-btn btg-hn-btn--ghost', 'mailto:info@bobthetechguy.com', 'info@bobthetechguy.com')])
    ]));

    return {
      root: div('btg-hn', [hero, offers, services, why, about, reviews, area, closing]),
      font: el('link', { rel: 'stylesheet', href: FONT }),
      moves: moves
    };
  }

  // The offer window keeps the height of its tallest running offer, so the arrows and the page below never jump.
  function pinOffer(doc, now) {
    var strip = doc.querySelector('.btg-hn-offers .btg-offer-strip'), slide = strip && strip.querySelector('.btg-offer-slide');
    if (!slide) return false;
    // Each offer is measured in a hidden copy of the slide; the slider itself is not touched or announced.
    var probe = slide.cloneNode(false), tallest = 0;
    probe.setAttribute('style', 'position:absolute;visibility:hidden;left:0;top:0;width:' + slide.offsetWidth + 'px');
    probe.setAttribute('aria-hidden', 'true');
    strip.appendChild(probe);
    window.BTGOffer.choose(now || new Date(), []).offers.forEach(function (o) {
      probe.innerHTML = window.BTGOffer.slideHtml(o, 'strip');
      tallest = Math.max(tallest, probe.offsetHeight);
    });
    strip.removeChild(probe);
    if (tallest) slide.style.minHeight = tallest + 'px';
    return true;
  }
  function keepPinned(doc, win) {
    var width = null;
    function pin(force) {
      var strip = doc.querySelector('.btg-hn-offers .btg-offer-strip');
      if (!strip || (!force && strip.offsetWidth === width)) return; // phones fire resize when the address bar slides
      width = strip.offsetWidth;
      pinOffer(doc);
    }
    pin(true);
    win.addEventListener('resize', function () { pin(false); });
    win.addEventListener('load', function () { pin(true); });
    if (doc.fonts) {
      if (doc.fonts.ready) doc.fonts.ready.then(function () { pin(true); });
      if (doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', function () { pin(true); }); // Host Grotesk arrives later
    }
  }

  function init(doc, win) {
    var html = doc.documentElement, here = win.location || {};
    if (!wanted(here.pathname, here.search, DEFAULT_ON) || html.classList.contains('btg-home-new')) return false;
    var model = read(doc), made = build(doc, model); // both throw before the page is touched
    var header = doc.querySelector('.fusion-header-wrapper'); // the hero fills the first screen under it
    if (header && header.offsetHeight) made.root.style.setProperty('--btg-hn-hdr', header.offsetHeight + 'px');
    // The swap: only moves, removals and additions from here on.
    made.moves.forEach(function (m) { m[0].parentNode.replaceChild(m[1], m[0]); });
    list(model.content.children).forEach(function (e) { if (!CODE.test(e.tagName)) model.content.removeChild(e); });
    model.content.appendChild(made.root);
    doc.head.appendChild(made.font);
    html.classList.add('btg-home-new');
    keepPinned(doc, win);
    return true;
  }

  return { DEFAULT_ON: DEFAULT_ON, wanted: wanted, splitArea: splitArea, pinOffer: pinOffer, init: init };
})();

(function () {
  // Guards against the Node test environment's minimal `document` stub,
  // which has no querySelector/readyState/addEventListener — this file is
  // required directly by bundle/test/init.test.js to exercise the pure
  // BTGInit functions above without wanting this auto-run to fire.
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function' || typeof document.addEventListener !== 'function') {
    return;
  }

  // Block the footer's cryptocurrency widget script before the parser reaches it.
  if (typeof MutationObserver === 'function') {
    var cryptoWatch = new MutationObserver(function (list) {
      list.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          // Inline loaders (e.g. Twitter's) insert their script themselves, so catch the loader before it runs too.
          if (n.tagName === 'SCRIPT' && (window.BTGInit.isBlockedScript(n.src, document) || (!n.src && window.BTGInit.isBlockedScript(n.textContent, document)))) { n.type = 'javascript/blocked'; if (n.parentNode) n.parentNode.removeChild(n); }
        });
      });
    });
    cryptoWatch.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('load', function () { cryptoWatch.disconnect(); });
  }

  // Each enhancement runs on its own, so one failing (e.g. after a theme update)
  // never stops the others; the page itself always works without them.
  function safely(fn) { try { fn(); } catch (e) { if (window.console) console.warn('btg:', e); } }
  function run() {
    // The <head> loader and a page's own loader can both be present while pages are migrated (issue #3): build once.
    if (window.__btgRan) return;
    window.__btgRan = true;
    safely(function () { window.BTGInit.fixTelLinks(document); });
    safely(function () { window.BTGInit.addCtaDigits(document); });
    safely(function () { window.BTGInit.addHeroTrust(document); });
    safely(function () { window.BTGInit.addNjLine(document, window); });
    safely(function () { window.BTGInit.fixLoginMenu(document); });
    safely(function () { window.BTGInit.quietFooter(document); });
    safely(function () { window.BTGInit.tidySocial(document); });
    safely(function () { window.BTGInit.fixLandmarks(document); });
    safely(function () { window.BTGInit.describeButtons(document); });
    safely(function () { window.BTGInit.removeDuplicateTitleBar(document); });
    safely(function () { window.BTGInit.removeHomeSlider(document); });
    safely(function () { window.BTGInit.injectSchemaAndMeta(document, window); });
    safely(function () { window.BTGInit.setTitle(document, window); });
    safely(function () { window.BTGInit.setRobots(document, window); });
    safely(function () { window.BTGInit.addRelatedServices(document, window); });
    safely(function () { window.BTGHeader.init(document, window); });
    safely(function () { window.BTGSearch.init(document, window); });
    safely(function () { window.BTGSearch.initPage(document, window); });
    safely(function () { window.BTGAccount.init(document, window); });
    safely(function () { window.BTGBob.initHero(document, window); });
    safely(function () { window.BTGBob.initPhoto(document, window); });
    safely(function () { window.BTGBob.initMarine(document, window); });
    safely(function () { window.BTGInit.rewriteNjLinks(document); });
    safely(function () { window.BTGInit.blockCrypto(document); });
    safely(function () { window.BTGInit.addRequestButton(document, window); });
    safely(function () { window.BTGInit.prefillContact(document, window); });
    safely(function () { window.BTGInit.addPrivacyNote(document); });
    safely(function () { window.BTGReviews.init(document, window); });
    safely(function () { window.BTGReviews.balance(document, window); });
    safely(function () { window.BTGFooter.init(document); });
    safely(function () { window.BTGFooter.setCopyright(document); });
    safely(function () { window.BTGHours.initPill(document, window); });
    safely(function () { window.BTGZone.init(document, window); });
    safely(function () { window.BTGVet.init(document, window); });
    safely(function () { window.BTGCards.init(document, window); });
    safely(function () { window.BTGHelper.init(document, window); });
    safely(function () { window.BTGOffer.init(document, window); });
    safely(function () { window.BTGOffer.initForm(document, window); });
    // Last, so it reads the Home as every step above left it, and moves the offer slider made just before.
    safely(function () { window.BTGHomeNew.init(document, window); });
    // After it: the new look has no place for the rig banner, so its photo is never asked for there.
    safely(function () { window.BTGBob.initRig(document, window); });
    // Reveals the header and page area the loader's inline style kept hidden until now.
    document.documentElement.classList.add('btg-ready');
    // Avada builds its mobile menu clone and the Twitter script adds its iframe after DOMContentLoaded.
    window.addEventListener('load', function () {
      safely(function () { window.BTGInit.fixLoginMenu(document); });
      safely(function () { window.BTGInit.quietFooter(document); });
    });
  }
  if (document.readyState !== 'loading') {
    run();
  } else {
    document.addEventListener('DOMContentLoaded', run);
  }
})();

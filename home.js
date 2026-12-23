// The home page: the drawn dive, the left menu's mark, the episodes and the films.
(function () {
  'use strict';
  var all = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var watch = 'IntersectionObserver' in window;

  // the drawn dive: one of three, chosen on the segmented control
  var plan = document.getElementById('plan'), picks = all('.seg button', plan);
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      picks.forEach(function (o) {
        var on = o === b;
        o.setAttribute('aria-pressed', on);
        document.getElementById(o.getAttribute('aria-controls')).hidden = !on;
      });
      plan.className = 'plan ' + b.className;
    });
  });

  // the left menu marks the section in view
  var marks = {};
  all('.menu a[href^="#"]').forEach(function (a) { marks[a.getAttribute('href').slice(1)] = a; });
  if (watch) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var a = marks[e.target.id];
        if (!a) return;
        if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -54% 0px' });
    Object.keys(marks).forEach(function (id) { var s = document.getElementById(id); if (s) seen.observe(s); });
  }

  // where the left menu does not fit, the burger opens it under the bar
  var burger = document.querySelector('.burger'), menu = document.getElementById('menu'), page = document.querySelector('main');
  function openMenu(on) {
    menu.classList.toggle('open', on); document.documentElement.classList.toggle('menu-open', on); page.inert = on;
    burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Close the menu' : 'Menu');
  }
  burger.addEventListener('click', function () { openMenu(!menu.classList.contains('open')); });
  all('a', menu).concat(all('.top .brand')).forEach(function (a) { a.addEventListener('click', function () { openMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { openMenu(false); burger.focus(); } });
  window.matchMedia('(min-width: 1100px)').addEventListener('change', function () { openMenu(false); });

  // the episodes unfold from the menu and from a link to #answers; a poster with one play button until it plays
  var fold = document.querySelector('.answers-fold');
  function unfold() { if (location.hash === '#answers') fold.open = true; }
  unfold(); window.addEventListener('hashchange', unfold);
  all('a[href="#answers"]').forEach(function (a) { a.addEventListener('click', function () { fold.open = true; }); });
  all('.ep-stage').forEach(function (st) {
    var v = st.querySelector('video'), b = st.querySelector('.play');
    b.addEventListener('click', function () { v.controls = true; b.remove(); v.play(); });
  });

  // The films play while they are on screen, muted, and stop when they leave. In Low Power Mode Safari refuses autoplay for every
  // video, but plays the same file inside an image, so there the film is an image. With reduced motion a film waits for the diver.
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saver = navigator.connection && navigator.connection.saveData;
  var safari = /Apple/.test(navigator.vendor), low = false, films = all('.film[data-film]'), near = [], shown = new Map();

  function file(f) { return 'video/' + f.dataset.film + '.mp4?v=20261223b'; }   // bump when a film changes
  function load(f) {
    var v = f.querySelector('video');
    if (v.dataset.is !== f.dataset.film) { v.dataset.is = f.dataset.film; v.preload = 'auto'; v.src = file(f); }
    return v;
  }
  function controls(f) {
    var v = f.querySelector('video');
    f.querySelector('.hold').hidden = true;
    v.poster = f.querySelector('img').src; v.preload = 'none'; v.dataset.is = f.dataset.film; v.src = file(f); v.controls = true;
  }
  function drop(f) { var c = f.querySelector('.clip'); if (c) c.remove(); }
  function clip(f) {
    if (f.querySelector('.clip')) return;
    if (!safari) { controls(f); return; }
    var im = new Image();
    im.className = 'clip'; im.alt = '';
    im.onerror = function () { im.remove(); controls(f); };
    im.src = file(f);
    f.insertBefore(im, f.querySelector('.hold'));
  }
  function ahead(f) {
    if (!low) load(f);
    else if (safari && !f.dataset.ahead) { f.dataset.ahead = '1'; fetch(file(f)).catch(function () {}); }
  }
  function refused(err) { return err && err.name === 'NotAllowedError'; }
  function start(f) {
    if (f.dataset.held) return;
    if (low) { clip(f); return; }
    var p = load(f).play();
    if (p && p.catch) p.catch(function (err) { if (refused(err)) { low = true; clip(f); } });
  }
  function stop(f) { drop(f); var v = f.querySelector('video'); if (v.src) v.pause(); }

  // the segmented control over a film changes the film
  all('.seg[data-for]').forEach(function (seg) {
    var f = document.getElementById(seg.dataset.for), bs = all('button', seg);
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        bs.forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
        f.dataset.film = b.dataset.film;
        f.querySelector('img:not(.clip)').src = 'img/posters/' + b.dataset.film + '.jpg';
        delete f.dataset.held; drop(f);
        if (reduce) controls(f); else start(f);
      });
    });
  });

  if (reduce || !watch) { films.forEach(controls); return; }

  films.forEach(function (f) {
    f.querySelector('.hold').addEventListener('click', function () {
      if (f.dataset.held) { delete f.dataset.held; start(f); } else { f.dataset.held = '1'; stop(f); }
    });
  });
  var probe = document.createElement('video');   // one frame, to find out at once whether autoplay is refused
  probe.muted = true; probe.playsInline = true; probe.src = 'video/probe.mp4';
  var tried = probe.play();
  if (tried && tried.catch) tried.catch(function (err) {
    if (refused(err)) { low = true; near.forEach(ahead); films.forEach(function (f) { if (shown.get(f) >= 0.35) start(f); }); }
  });
  if (!saver) {
    var soon = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { near.push(e.target); ahead(e.target); soon.unobserve(e.target); } });
    }, { rootMargin: '120% 0px' });
    films.forEach(function (f) { soon.observe(f); });
  }
  var play = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      shown.set(e.target, e.intersectionRatio);
      if (e.intersectionRatio >= 0.35) start(e.target);
      else if (e.intersectionRatio < 0.15) stop(e.target);
    });
  }, { threshold: [0, 0.15, 0.35] });
  films.forEach(function (f) { play.observe(f); });
})();

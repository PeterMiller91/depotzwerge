// Depotzwerge – Animationen, Rechner & Newsletter-Formulare
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var fmt = function (x) { return Math.round(x).toLocaleString('de-DE'); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  // Zahl weich von "from" nach "to" laufen lassen
  function tween(el, from, to, duration) {
    if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
    var start = null;
    if (el._raf) cancelAnimationFrame(el._raf);
    var step = function (ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      el.textContent = fmt(from + (to - from) * easeOut(p));
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  /* ---------- Scroll-Reveal & hochzählende Zahlen ---------- */
  var revealEls = document.querySelectorAll('[data-reveal]');
  if (hasIO && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.classList.add('in');
        each(el.querySelectorAll('[data-count]'), function (n) {
          tween(n, 0, Number(n.getAttribute('data-count')), 1400);
        });
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    each(revealEls, function (el) { io.observe(el); });
  } else {
    each(revealEls, function (el) { el.classList.add('in'); });
  }

  /* ---------- Fester CTA-Button auf dem Handy ---------- */
  var sticky = document.getElementById('sticky-cta');
  if (sticky && hasIO) {
    // sichtbar, sobald der Hero weg ist – ausgeblendet über dem Guide-Formular und dem Footer
    var vis = { hero: true };
    var watch = { hero: document.getElementById('hero'), guide: document.getElementById('guide'), footer: document.querySelector('.site-footer') };
    var stickyObs = new IntersectionObserver(function (entries) {
      each(entries, function (en) {
        Object.keys(watch).forEach(function (k) { if (watch[k] === en.target) vis[k] = en.isIntersecting; });
      });
      sticky.classList.toggle('show', !vis.hero && !vis.guide && !vis.footer);
    });
    Object.keys(watch).forEach(function (k) { if (watch[k]) stickyObs.observe(watch[k]); });
  }

  /* ---------- Zinseszins-Rechner ---------- */
  var RATE = 0.05; // angenommene Rendite p. a.
  var range = document.getElementById('rate');
  if (range) {
    var out = document.getElementById('rate-out');
    var chips = document.querySelectorAll('.chip[data-start]');
    var el = {
      fv18: document.getElementById('fv18'),
      paid: document.getElementById('paid'),
      gain: document.getElementById('gain'),
      fv67: document.getElementById('fv67'),
      bar: document.getElementById('bar')
    };
    var bigBox = el.fv18.parentNode;
    var midBox = el.fv67.parentNode;
    var start = 0;
    var last = { fv18: 0, paid: 0, gain: 0, fv67: 0 };
    var started = false;

    var bump = function (node) {
      if (reduceMotion) return;
      node.classList.remove('bump');
      void node.offsetWidth; // Animation neu starten
      node.classList.add('bump');
    };

    var calc = function (animate) {
      var m = Number(range.value);
      var n = (18 - start) * 12;
      var r = RATE / 12;
      var fv18 = m * (Math.pow(1 + r, n) - 1) / r;
      var paid = m * n;
      var v = { fv18: fv18, paid: paid, gain: fv18 - paid, fv67: fv18 * Math.pow(1 + RATE, 67 - 18) };
      out.textContent = fmt(m) + ' €';
      Object.keys(v).forEach(function (k) { tween(el[k], last[k], v[k], animate ? 500 : 1200); });
      el.bar.style.width = (paid / fv18 * 100).toFixed(1) + '%';
      last = v;
    };

    range.addEventListener('input', function () { calc(true); });
    range.addEventListener('change', function () { bump(bigBox); bump(midBox); });
    each(chips, function (chip) {
      chip.addEventListener('click', function () {
        start = Number(chip.getAttribute('data-start'));
        each(chips, function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        calc(true);
        bump(bigBox); bump(midBox);
      });
    });

    // Erst rechnen (und hochzählen), wenn der Rechner sichtbar wird
    var run = function () { if (!started) { started = true; calc(false); } };
    if (hasIO && !reduceMotion) {
      new IntersectionObserver(function (e, obs) {
        if (e[0].isIntersecting) { run(); obs.disconnect(); }
      }, { threshold: 0.3 }).observe(document.getElementById('rechner'));
    } else {
      run();
    }
  }

  /* ---------- Newsletter-Formulare ---------- */
  var loadedAt = Date.now();
  each(document.querySelectorAll('form[data-signup]'), function (form) {
    var msg = form.querySelector('.signup-msg');
    var btn = form.querySelector('button[type=submit]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      data.append('elapsed', String(Date.now() - loadedAt));
      msg.className = 'signup-msg';
      msg.textContent = 'Einen Moment …';
      btn.disabled = true;

      fetch(form.action, { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
        .then(function (res) { return res.json().catch(function () { return { ok: false }; }); })
        .then(function (json) {
          if (json.ok) {
            msg.classList.add('ok');
            msg.textContent = json.message || 'Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.';
            form.querySelector('input[type=email]').value = '';
          } else {
            msg.classList.add('err');
            msg.textContent = json.message || 'Das hat leider nicht geklappt. Bitte versuche es später noch einmal.';
          }
        })
        .catch(function () {
          msg.classList.add('err');
          msg.textContent = 'Keine Verbindung zum Server. Bitte versuche es später noch einmal.';
        })
        .then(function () { btn.disabled = false; });
    });
  });
})();

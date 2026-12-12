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
  var RATE = 0.05;      // angenommene Rendite p. a.
  var STATE = 10;       // geplante Frühstart-Rente: 10 € / Monat
  var range = document.getElementById('rate');
  if (range) {
    var $ = function (id) { return document.getElementById(id); };
    var out = $('rate-out');
    var chart = $('chart');
    var fsr = $('fsr');
    var legendState = $('legend-state');
    var startChips = document.querySelectorAll('.chip[data-start]');
    var presets = document.querySelectorAll('.preset[data-amount]');
    var nums = { fv18: $('fv18'), paid: $('paid'), state: $('state'), gain: $('gain'), fv67: $('fv67') };
    var multi = $('multi');
    var start = 0;
    var last = { fv18: 0, paid: 0, state: 0, gain: 0, fv67: 0 };
    var started = false;

    // 18 Säulen (eine pro Lebensjahr) anlegen
    var cols = [];
    for (var y = 1; y <= 18; y++) {
      var col = document.createElement('div'); col.className = 'col';
      var stack = document.createElement('div'); stack.className = 'stack';
      stack.style.transitionDelay = (y * 0.03) + 's';
      var segs = {};
      ['paid', 'state', 'gain'].forEach(function (k) {
        var seg = document.createElement('div'); seg.className = 'seg seg-' + k;
        stack.appendChild(seg); segs[k] = seg;
      });
      col.appendChild(stack); chart.appendChild(col);
      cols.push({ stack: stack, segs: segs });
    }

    var bump = function (node) {
      if (reduceMotion || !node) return;
      node.classList.remove('bump'); void node.offsetWidth; node.classList.add('bump');
    };

    // Expertenmodus-Felder
    var ex = {
      rate: $('exp-rate'), cost: $('exp-cost'), lump: $('exp-lump'), dyn: $('exp-dyn'), infl: $('exp-infl')
    };
    var exOut = { rate: $('exp-rate-out'), cost: $('exp-cost-out'), lump: $('exp-lump-out'), dyn: $('exp-dyn-out') };
    var defaults = { rate: '5', cost: '0', lump: '0', dyn: '0' };
    var de = function (x, d) { return x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }); };
    var INFL = 0.02;

    // Monatlich simulieren: Einzahlung (+ Dynamik), Einmalbetrag, ggf. Staat, Verzinsung nach Kosten
    var simulate = function (o) {
      var r = (o.rate - o.cost) / 12, bal = 0, paid = 0, state = 0, years = [];
      for (var month = 0; month < 216; month++) {
        var age = month / 12;
        bal *= 1 + r;
        if (month === o.start * 12 && o.lump > 0) { bal += o.lump; paid += o.lump; }
        if (age >= o.start) {
          var rate = o.m * Math.pow(1 + o.dyn, Math.floor(age - o.start));
          bal += rate; paid += rate;
        }
        if (o.withState && age >= 6) { bal += STATE; state += STATE; }
        if ((month + 1) % 12 === 0) {
          var f = o.infl ? Math.pow(1 + INFL, (month + 1) / 12) : 1;
          years.push({ total: bal / f, paid: paid / f, state: state / f });
        }
      }
      return years;
    };

    var calc = function (animate) {
      var m = Number(range.value);
      var o = {
        m: m, start: start, withState: fsr.checked,
        rate: Number(ex.rate.value) / 100, cost: Number(ex.cost.value) / 100,
        lump: Number(ex.lump.value), dyn: Number(ex.dyn.value) / 100, infl: ex.infl.checked
      };
      exOut.rate.textContent = de(o.rate * 100, 1) + ' %';
      exOut.cost.textContent = de(o.cost * 100, 2) + ' %';
      exOut.lump.textContent = fmt(o.lump) + ' €';
      exOut.dyn.textContent = fmt(o.dyn * 100) + ' %';

      var years = simulate(o);
      var end = years[17];
      var net = o.rate - o.cost;
      var growth67 = Math.pow(1 + net, 67 - 18) / (o.infl ? Math.pow(1 + INFL, 67 - 18) : 1);
      var v = {
        fv18: end.total, paid: end.paid, state: end.state,
        gain: end.total - end.paid - end.state,
        fv67: end.total * growth67
      };
      out.textContent = fmt(m) + ' €';
      Object.keys(v).forEach(function (k) { tween(nums[k], last[k], v[k], animate ? 600 : 1400); });
      var own = v.paid + v.state;
      multi.innerHTML = '';
      multi.appendChild(document.createTextNode('aus ' + fmt(own) + ' € eingezahlt – das '));
      var strong = document.createElement('strong');
      strong.textContent = de(own > 0 ? v.fv18 / own : 0, 1) + '-fache';
      multi.appendChild(strong);
      legendState.hidden = !o.withState;
      $('fv18-label').textContent = o.infl ? 'So viel hat euer Kind zum 18. Geburtstag (in heutigem Geld)' : 'So viel hat euer Kind zum 18. Geburtstag';
      $('assume').textContent = 'Beispielrechnung mit angenommenen ' + de(o.rate * 100, 1) + ' % Rendite pro Jahr, ' +
        (o.cost > 0 ? de(o.cost * 100, 2) + ' % Kosten pro Jahr' : 'ohne Kosten') +
        (o.infl ? ', abzüglich 2 % Inflation' : '') + ', ohne Steuern.';

      var max = Math.max(end.total, 1);
      years.forEach(function (yr, i) {
        var c = cols[i];
        var g = Math.max(yr.total - yr.paid - yr.state, 0);
        var tot = Math.max(yr.paid + yr.state + g, 1);
        c.stack.style.height = (Math.max(yr.total, 0) / max * 100) + '%';
        c.segs.paid.style.height = (Math.min(yr.paid, yr.total) / tot * 100) + '%';
        c.segs.state.style.height = (yr.state / tot * 100) + '%';
        c.segs.gain.style.height = (g / tot * 100) + '%';
      });
      last = v;
      each(presets, function (p) { p.setAttribute('aria-pressed', Number(p.getAttribute('data-amount')) === m ? 'true' : 'false'); });
    };

    ['rate', 'cost', 'lump', 'dyn'].forEach(function (k) {
      ex[k].addEventListener('input', function () { calc(true); });
    });
    ex.infl.addEventListener('change', function () { calc(true); bump(nums.fv18.parentNode); bump(nums.fv67.parentNode); });
    $('exp-reset').addEventListener('click', function () {
      Object.keys(defaults).forEach(function (k) { ex[k].value = defaults[k]; });
      ex.infl.checked = false;
      calc(true); bump(nums.fv18.parentNode);
    });

    var setAmount = function (val) {
      var min = Number(range.min), max = Number(range.max);
      range.value = String(Math.min(max, Math.max(min, val)));
      bump(out);
      calc(true);
    };

    range.addEventListener('input', function () { calc(true); });
    range.addEventListener('change', function () { bump(nums.fv18.parentNode); });
    each(document.querySelectorAll('.round-btn[data-step]'), function (btn) {
      btn.addEventListener('click', function () { setAmount(Number(range.value) + Number(btn.getAttribute('data-step'))); });
    });
    each(presets, function (p) {
      p.addEventListener('click', function () { setAmount(Number(p.getAttribute('data-amount'))); bump(nums.fv18.parentNode); });
    });
    each(startChips, function (chip) {
      chip.addEventListener('click', function () {
        start = Number(chip.getAttribute('data-start'));
        each(startChips, function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        calc(true); bump(nums.fv18.parentNode); bump(nums.fv67.parentNode);
      });
    });
    fsr.addEventListener('change', function () { calc(true); bump(nums.fv18.parentNode); bump(nums.fv67.parentNode); });

    // Erst rechnen (Säulen wachsen, Zahlen zählen hoch), wenn der Rechner sichtbar wird
    var run = function () { if (!started) { started = true; calc(false); } };
    if (hasIO && !reduceMotion) {
      new IntersectionObserver(function (e, obs) {
        if (e[0].isIntersecting) { run(); obs.disconnect(); }
      }, { threshold: 0.25 }).observe($('rechner'));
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

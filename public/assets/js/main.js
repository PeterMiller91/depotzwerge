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
    var watch = { hero: document.getElementById('hero'), guide: document.getElementById('guide'), footer: document.querySelector('.site-footer'), mail: document.getElementById('result-mail'), quiz: document.querySelector('.quiz'), oma: document.querySelector('.oma-card') };
    var stickyObs = new IntersectionObserver(function (entries) {
      each(entries, function (en) {
        Object.keys(watch).forEach(function (k) { if (watch[k] === en.target) vis[k] = en.isIntersecting; });
      });
      sticky.classList.toggle('show', !vis.hero && !vis.guide && !vis.footer && !vis.mail && !vis.quiz && !vis.oma);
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
      window.dzCalc = { betrag: m, start: start, ergebnis18: Math.round(v.fv18) };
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
      if (window.dzBeforeSubmit) window.dzBeforeSubmit(form);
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
            if (window.dzSignedUp) window.dzSignedUp(form);
            msg.textContent = json.message || 'Fast geschafft! Bitte bestätigt eure E-Mail-Adresse über den Link in eurem Postfach.';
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


// Depotzwerge – Conversion-Features: Statistik, A/B-Test, Quiz, Kosten-Check, Oma-Link, Hinweis, Countdown
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var fmt = function (x) { return Math.round(x).toLocaleString('de-DE'); };
  var store = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- A/B-Test der Überschrift ---------- */
  var variant = store('dz_ab');
  if (variant !== 'A' && variant !== 'B') { variant = Math.random() < 0.5 ? 'A' : 'B'; store('dz_ab', variant); }
  var h1 = document.querySelector('h1[data-ab-b]');
  if (h1 && variant === 'B') h1.innerHTML = h1.getAttribute('data-ab-b');
  if (!h1) variant = '-';
  each(document.querySelectorAll('input[name=variant]'), function (i) { i.value = variant; });

  /* ---------- Eigene, cookiefreie Statistik ---------- */
  var sent = {};
  var track = function (e) {
    if (sent[e]) return; sent[e] = true;
    var body = 'e=' + encodeURIComponent(e) + '&v=' + encodeURIComponent(variant) + '&p=' + encodeURIComponent(location.pathname);
    try {
      if (navigator.sendBeacon) navigator.sendBeacon('/api/track.php', new Blob([body], { type: 'application/x-www-form-urlencoded' }));
      else fetch('/api/track.php', { method: 'POST', body: body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, keepalive: true });
    } catch (err) { /* Statistik darf nie stören */ }
  };
  window.dzTrack = track;
  track(location.pathname.indexOf('/ratgeber') === 0 ? 'rat_view' : 'view');
  if (/[?&]ref=oma/.test(location.search)) track('ref_oma');

  var onceVisible = function (el, fn, threshold) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en, obs) { if (en[0].isIntersecting) { fn(); obs.disconnect(); } }, { threshold: threshold || 0.3 }).observe(el);
  };
  onceVisible($('guide'), function () { track('form_view'); });
  onceVisible($('quiz'), function () { track('quiz_view'); });

  window.dzBeforeSubmit = function (form) {
    if (form.hasAttribute('data-calc') && window.dzCalc) {
      form.elements.betrag.value = window.dzCalc.betrag;
      form.elements.start.value = window.dzCalc.start;
      form.elements.ergebnis18.value = window.dzCalc.ergebnis18;
    }
  };
  window.dzSignedUp = function (form) {
    var src = form.elements.source ? form.elements.source.value : 'web';
    sent['signup'] = false; track('signup');
    track('signup_' + src);
    store('dz_signed', '1');
    hideNudge();
  };

  /* ---------- Hinweis nach Rechner-Nutzung ---------- */
  var nudge = $('nudge');
  var resultMail = $('result-mail');
  var resultVisible = false;
  if (resultMail && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { resultVisible = en[0].isIntersecting; }, { threshold: 0.6 }).observe(resultMail);
  }
  function hideNudge() { if (!nudge) return; nudge.hidden = true; document.body.classList.remove('nudge-open'); }
  var showNudge = function () {
    if (!nudge || store('dz_signed') || sessionStorage.getItem('dz_nudge') || resultVisible) return;
    nudge.hidden = false; document.body.classList.add('nudge-open');
    sessionStorage.setItem('dz_nudge', '1');
    track('nudge_show');
  };
  var calcUsed = false;
  var rechner = $('rechner');
  if (rechner) {
    var used = function () {
      if (calcUsed) return; calcUsed = true;
      track('calc');
      setTimeout(showNudge, 9000);
    };
    rechner.addEventListener('input', used);
    rechner.addEventListener('click', function (e) { if (e.target.closest('button, input, label')) used(); });
  }
  if (nudge) {
    $('nudge-close').addEventListener('click', hideNudge);
    $('nudge-go').addEventListener('click', function (e) {
      e.preventDefault(); hideNudge(); track('nudge_click');
      resultMail.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      resultMail.classList.remove('flash'); void resultMail.offsetWidth; resultMail.classList.add('flash');
      setTimeout(function () { $('mail-calc').focus({ preventScroll: true }); }, 500);
    });
  }

  /* ---------- Quiz ---------- */
  var quiz = document.querySelector('.quiz');
  if (quiz) {
    var steps = quiz.querySelectorAll('.quiz-step');
    var result = $('quiz-result');
    var bar = $('quiz-bar');
    var answers = {};
    var fv = function (m, years) { var r = 0.05 / 12, n = years * 12; return m * (Math.pow(1 + r, n) - 1) / r; };
    var show = function (el) {
      each(steps, function (s) { s.hidden = true; }); result.hidden = true;
      el.hidden = false; el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
    };
    var li = function (text) { var x = document.createElement('li'); x.textContent = text; return x; };
    var finish = function () {
      var age = Number(answers.alter), m = Number(answers.betrag), ziel = answers.ziel;
      var years = 18 - age, sum = fv(m, years);
      $('quiz-title').textContent = {
        kind: 'Euer Weg: ein Kinderdepot auf den Namen eures Kindes',
        eltern: 'Euer Weg: ein eigenes Depot, reserviert für euer Kind',
        offen: 'Euer Weg: ein Kinderdepot – die Namensfrage klärt der Startplan'
      }[ziel];
      var pts = $('quiz-points'); pts.innerHTML = '';
      pts.appendChild(li('Ein Sparplan mit ' + fmt(m) + ' € im Monat auf einen weltweiten, günstigen ETF.'));
      pts.appendChild(li({
        0: 'Ihr startet früh – perfekt: Euer Kind hat 18 Jahre Zeit, in denen das Geld wachsen kann.',
        4: 'Bis zum 18. Geburtstag sind es noch rund 14 Jahre – genug Zeit für den Zinseszins.',
        9: 'Bis 18 sind es noch rund 9 Jahre. Tipp: Lasst das Geld ruhig länger liegen oder erhöht die Sparrate später.',
        14: 'Bis 18 sind es nur noch wenige Jahre. Plant ruhig länger, etwa für Studium oder erste Wohnung – und schichtet kurz vor dem Ziel in sichere Anlagen um.'
      }[age]));
      if (age <= 9) pts.appendChild(li(age < 6 ? 'Ab dem 6. Geburtstag soll der Staat 10 € im Monat dazulegen (Frühstart-Rente, geplant).' : 'Der Staat plant zusätzlich 10 € im Monat bis zum 18. Geburtstag (Frühstart-Rente, geplant).'));
      pts.appendChild(li({
        kind: 'Das Geld gehört dann eurem Kind – oft steuerlich günstig. Was ihr beachten solltet, steht im Startplan.',
        eltern: 'Ihr bleibt flexibel und entscheidet später gemeinsam mit eurem Kind. Was das für Steuern bedeutet, steht im Startplan.',
        offen: 'Beide Wege sind gut. Im Startplan vergleichen wir sie auf einer Seite.'
      }[ziel]));
      $('quiz-sum').textContent = fmt(sum) + ' €';
      var f = result.querySelector('form');
      f.elements.weg.value = ziel; f.elements.betrag.value = m; f.elements.ergebnis18.value = Math.round(sum);
      bar.style.width = '100%';
      show(result);
      track('quiz_done');
    };
    each(steps, function (step, i) {
      each(step.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          answers[step.getAttribute('data-q')] = b.getAttribute('data-v');
          if (i === 0) track('quiz_start');
          bar.style.width = ((i + 1) / 3 * 100) + '%';
          if (i < steps.length - 1) { show(steps[i + 1]); steps[i + 1].querySelector('button').focus({ preventScroll: true }); }
          else finish();
        });
      });
    });
    $('quiz-again').addEventListener('click', function () { answers = {}; bar.style.width = '0'; show(steps[0]); });
  }

  /* ---------- Kosten-Check ---------- */
  var kcBoxes = document.querySelectorAll('[data-kc]');
  if (kcBoxes.length) {
    var verdict = $('kc-verdict');
    var kc = function () {
      var n = 0; each(kcBoxes, function (b) { if (b.checked) n++; });
      var lvl = n === 5 ? 3 : n >= 3 ? 2 : n > 0 ? 1 : 0;
      verdict.setAttribute('data-level', String(lvl));
      $('kc-title').textContent = ['Klickt an, was zutrifft', n + ' von 5 – lieber Finger weg', n + ' von 5 – genauer hinschauen', '5 von 5 – grünes Licht!'][lvl];
      $('kc-text').textContent = [
        'Bei 5 von 5 Häkchen habt ihr einen günstigen Anbieter gefunden.',
        'Hier gehen über die Jahre schnell tausende Euro verloren. Vergleicht lieber noch einen anderen Anbieter.',
        'Fast gut. Prüft, ob es für den fehlenden Punkt eine günstigere Alternative gibt.',
        'Dieser Anbieter ist günstig. Im Startplan zeigen wir euch die nächsten Schritte.'
      ][lvl];
      if (n === 5) track('kc_done');
    };
    each(kcBoxes, function (b) { b.addEventListener('change', kc); });
  }

  /* ---------- Oma-Link ---------- */
  var omaName = $('oma-name');
  if (omaName) {
    var omaText = function () {
      var n = omaName.value.trim() || 'unser Kind';
      return 'Liebe Oma, lieber Opa,\nwir haben für ' + n + ' ein kleines Depot angelegt – ein Polster für den großen Start ins Leben: Führerschein, Ausbildung, erste eigene Wohnung.\n\n' +
        'Wenn ihr zum Geburtstag oder zu Weihnachten etwas schenken möchtet: Ein Beitrag fürs Depot wächst über die Jahre mit.\n\nWie das funktioniert, steht hier: https://depotzwerge.de/?ref=oma';
    };
    var renderOma = function () {
      var t = omaText();
      $('oma-text').textContent = t;
      $('oma-wa').href = 'https://wa.me/?text=' + encodeURIComponent(t);
    };
    omaName.addEventListener('input', renderOma);
    renderOma();
    $('oma-wa').addEventListener('click', function () { track('share_whatsapp'); });
    $('oma-copy').addEventListener('click', function () {
      var t = omaText(), msg = $('oma-msg');
      var done = function () { msg.textContent = 'Kopiert! Jetzt einfach in WhatsApp, Signal oder eine E-Mail einfügen.'; track('share_copy'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { msg.textContent = 'Kopieren hat nicht geklappt – markiert den Text oben einfach von Hand.'; });
      else msg.textContent = 'Markiert den Text oben und kopiert ihn von Hand.';
    });
  }

  /* ---------- Countdown (erscheint erst, wenn data-date gesetzt ist) ---------- */
  var cd = $('countdown');
  if (cd && cd.getAttribute('data-date')) {
    var days = Math.ceil((new Date(cd.getAttribute('data-date') + 'T00:00:00') - new Date()) / 86400000);
    if (days > 0) { $('countdown-days').textContent = fmt(days); cd.hidden = false; }
  }
})();

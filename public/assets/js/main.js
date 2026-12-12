// Depotzwerge – Rechner & Newsletter-Formulare
(function () {
  'use strict';

  var fmt = function (x) { return Math.round(x).toLocaleString('de-DE'); };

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
    var start = 0;

    var update = function () {
      var m = Number(range.value);
      var n = (18 - start) * 12;
      var r = RATE / 12;
      var fv18 = m * (Math.pow(1 + r, n) - 1) / r;
      var paid = m * n;
      var fv67 = fv18 * Math.pow(1 + RATE, 67 - 18);
      out.textContent = fmt(m) + ' €';
      el.fv18.textContent = fmt(fv18);
      el.paid.textContent = fmt(paid);
      el.gain.textContent = fmt(fv18 - paid);
      el.fv67.textContent = fmt(fv67);
      el.bar.style.width = (paid / fv18 * 100).toFixed(1) + '%';
    };

    range.addEventListener('input', update);
    Array.prototype.forEach.call(chips, function (chip) {
      chip.addEventListener('click', function () {
        start = Number(chip.getAttribute('data-start'));
        Array.prototype.forEach.call(chips, function (c) {
          c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
        });
        update();
      });
    });
    update();
  }

  /* ---------- Newsletter-Formulare ---------- */
  var loadedAt = Date.now();
  var forms = document.querySelectorAll('form[data-signup]');
  Array.prototype.forEach.call(forms, function (form) {
    var msg = form.querySelector('.signup-msg');
    var btn = form.querySelector('button[type=submit]');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      data.append('elapsed', String(Date.now() - loadedAt));
      msg.className = 'signup-msg';
      msg.textContent = 'Einen Moment …';
      btn.disabled = true;

      fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      })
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

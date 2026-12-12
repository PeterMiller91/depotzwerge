// Erstellt das PDF aus startplan.html:  node guide/build.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'startplan.html'));
  await p.evaluate(() => document.fonts.ready);
  const out = path.join(__dirname, '..', 'public', 'downloads', 'depotzwerge-kinderdepot-startplan.pdf');
  await p.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  // Überlauf prüfen: Inhalt darf nicht in die Fußzeile ragen
  const over = await p.evaluate(() => [...document.querySelectorAll('.page')].map((pg, i) => {
    const foot = pg.querySelector('.foot'); const lim = foot ? foot.getBoundingClientRect().top : pg.getBoundingClientRect().bottom;
    let max = 0; pg.querySelectorAll(':scope > *:not(.foot):not(.stand)').forEach(el => { max = Math.max(max, el.getBoundingClientRect().bottom); });
    return max > lim ? (i + 1) + ': +' + Math.round(max - lim) + 'px' : null; }).filter(Boolean));
  console.log('PDF:', out, '\nÜberlauf:', over.length ? over : 'keiner');
  await b.close();
})();

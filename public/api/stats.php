<?php
/**
 * Statistik ansehen: https://depotzwerge.de/api/stats.php?key=DEIN_SCHLUESSEL
 * Den Schlüssel legst du in config/config.php unter 'stats_key' fest.
 */
declare(strict_types=1);
$root = dirname(__DIR__, 2);
$config = is_file($root . '/config/config.php') ? require $root . '/config/config.php' : [];
$key = (string)($config['stats_key'] ?? '');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
if (strlen($key) < 12 || !hash_equals($key, (string)($_GET['key'] ?? ''))) {
    http_response_code(403);
    exit('Kein Zugriff. Lege in config/config.php einen stats_key (mind. 12 Zeichen) fest.');
}
$days = max(1, min(400, (int)($_GET['tage'] ?? 30)));
$file = $root . '/data/stats.json';
$data = is_file($file) ? (json_decode((string)file_get_contents($file), true) ?: []) : [];
$since = date('Y-m-d', strtotime('-' . ($days - 1) . ' days'));
$sum = [];
foreach ($data as $day => $events) {
    if ($day < $since) {
        continue;
    }
    foreach ($events as $ev => $vs) {
        foreach ($vs as $v => $n) {
            $sum[$ev][$v] = ($sum[$ev][$v] ?? 0) + $n;
            $sum[$ev]['all'] = ($sum[$ev]['all'] ?? 0) + $n;
        }
    }
}
$g = fn(string $ev, string $v = 'all'): int => (int)($sum[$ev][$v] ?? 0);
$rate = fn(int $a, int $b): string => $b > 0 ? number_format($a / $b * 100, 1, ',', '.') . ' %' : '–';
$labels = [
    'view' => 'Seitenaufrufe', 'calc' => 'Rechner benutzt', 'nudge_show' => 'Hinweis „Ergebnis schicken“ gezeigt',
    'nudge_click' => 'Hinweis geklickt', 'quiz_view' => 'Quiz gesehen', 'quiz_start' => 'Quiz gestartet', 'quiz_done' => 'Quiz beendet',
    'kc_done' => 'Kosten-Check 5/5', 'form_view' => 'Startplan-Formular gesehen', 'signup' => 'Anmeldungen (Browser)',
    'signup_hero' => '… davon oben im Hero', 'signup_rechner' => '… davon im Rechner', 'signup_quiz' => '… davon im Quiz',
    'signup_guide' => '… davon im Startplan-Bereich', 'signup_ratgeber' => '… davon im Ratgeber', 'signup_server' => 'Anmeldungen (Server bestätigt)',
    'share_whatsapp' => 'Oma-Link per WhatsApp', 'share_copy' => 'Oma-Text kopiert', 'ref_oma' => 'Besuche über Oma-Link', 'rat_view' => 'Ratgeber-Aufrufe',
];
$h = fn(string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
?><!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Depotzwerge – Statistik</title>
<link rel="stylesheet" href="/assets/css/style.css"></head>
<body><main class="legal">
<h1>Statistik</h1>
<p>Letzte <?= $days ?> Tage · <a href="?key=<?= $h($key) ?>&amp;tage=7">7</a> · <a href="?key=<?= $h($key) ?>&amp;tage=30">30</a> · <a href="?key=<?= $h($key) ?>&amp;tage=90">90</a> Tage</p>
<h2>Wichtigste Quoten</h2>
<table class="stats">
<tr><th></th><th>Gesamt</th><th>Überschrift A</th><th>Überschrift B</th></tr>
<tr><td>Anmeldequote (Anmeldungen / Aufrufe)</td><td><?= $rate($g('signup'), $g('view')) ?></td><td><?= $rate($g('signup', 'A'), $g('view', 'A')) ?></td><td><?= $rate($g('signup', 'B'), $g('view', 'B')) ?></td></tr>
<tr><td>Rechner-Nutzung</td><td><?= $rate($g('calc'), $g('view')) ?></td><td><?= $rate($g('calc', 'A'), $g('view', 'A')) ?></td><td><?= $rate($g('calc', 'B'), $g('view', 'B')) ?></td></tr>
<tr><td>Quiz beendet / gestartet</td><td><?= $rate($g('quiz_done'), $g('quiz_start')) ?></td><td></td><td></td></tr>
</table>
<p class="small">A = „Das Altersvorsorgedepot kommt 2027 …“, B = „Jedes Jahr Warten kostet euer Kind rund 700 € …“. Erst ab ca. 100 Anmeldungen pro Variante aussagekräftig.</p>
<h2>Alle Ereignisse</h2>
<table class="stats">
<tr><th>Ereignis</th><th>Gesamt</th><th>A</th><th>B</th></tr>
<?php foreach ($labels as $ev => $label): ?>
<tr><td><?= $h($label) ?></td><td><?= $g($ev) ?></td><td><?= $g($ev, 'A') ?></td><td><?= $g($ev, 'B') ?></td></tr>
<?php endforeach; ?>
</table>
<p class="small">Gezählt werden nur anonyme Tageswerte – ohne Cookies, ohne IP-Adressen.</p>
</main></body></html>

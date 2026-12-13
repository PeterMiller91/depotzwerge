<?php
/** Nimmt anonyme Ereignisse der Seite entgegen (siehe stats-lib.php). */
declare(strict_types=1);
require __DIR__ . '/stats-lib.php';

header('Cache-Control: no-store');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    exit;
}
// Bots grob aussortieren
$ua = strtolower((string)($_SERVER['HTTP_USER_AGENT'] ?? ''));
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|preview/', $ua)) {
    http_response_code(204);
    exit;
}
dz_count(dirname(__DIR__, 2) . '/data', (string)($_POST['e'] ?? ''), (string)($_POST['v'] ?? '-'));
http_response_code(204);

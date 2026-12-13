<?php
/**
 * Depotzwerge – cookiefreie Statistik.
 * Speichert nur Tageszähler pro Ereignis und A/B-Variante. Keine IP, keine Cookies, keine Personenbezüge.
 */
declare(strict_types=1);

const DZ_EVENTS = [
    'view', 'calc', 'nudge_show', 'nudge_click', 'quiz_view', 'quiz_start', 'quiz_done', 'kc_done',
    'form_view', 'signup', 'signup_hero', 'signup_rechner', 'signup_quiz', 'signup_guide', 'signup_ratgeber', 'signup_server',
    'share_whatsapp', 'share_copy', 'ref_oma', 'rat_view',
];

function dz_count(string $dataDir, string $event, string $variant): void
{
    if (!in_array($event, DZ_EVENTS, true)) {
        return;
    }
    $variant = in_array($variant, ['A', 'B'], true) ? $variant : '-';
    if (!is_dir($dataDir)) {
        @mkdir($dataDir, 0750, true);
    }
    $file = $dataDir . '/stats.json';
    $fh = @fopen($file, 'c+');
    if (!$fh) {
        return;
    }
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $data = $raw ? (json_decode($raw, true) ?: []) : [];
    $day = date('Y-m-d');
    $data[$day][$event][$variant] = ($data[$day][$event][$variant] ?? 0) + 1;
    // nur die letzten 400 Tage behalten
    if (count($data) > 400) {
        ksort($data);
        $data = array_slice($data, -400, null, true);
    }
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($data));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
}

<?php
/**
 * Depotzwerge – Newsletter-Anmeldung
 * POST: email, website (Honeypot), source, elapsed
 * Antwortet mit JSON (fetch) oder leitet weiter (Formular ohne JavaScript).
 */
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$configFile = $root . '/config/config.php';
$dataDir = $root . '/data';

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function respond(bool $ok, string $message, int $status = 200): void
{
    global $wantsJson;
    if ($wantsJson) {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
    } else {
        header('Location: ' . ($ok ? '/bestaetigen.html' : '/fehler.html'), true, 303);
    }
    exit;
}

function logError(string $dataDir, string $text): void
{
    @file_put_contents($dataDir . '/error.log', date('c') . ' ' . $text . PHP_EOL, FILE_APPEND | LOCK_EX);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(false, 'Nur POST erlaubt.', 405);
}

if (!is_file($configFile)) {
    logError($dataDir, 'config/config.php fehlt');
    respond(false, 'Die Anmeldung ist gerade nicht eingerichtet. Bitte versuche es später noch einmal.', 500);
}
$config = require $configFile;

$okMessage = 'Fast geschafft! Bitte bestätigt eure E-Mail-Adresse über den Link in eurem Postfach.';

// Spam-Schutz: Honeypot-Feld und zu schnelles Absenden still "akzeptieren"
$honeypot = trim((string)($_POST['website'] ?? ''));
$elapsed = (int)($_POST['elapsed'] ?? 99999);
if ($honeypot !== '' || $elapsed < 1500) {
    respond(true, $okMessage);
}

$email = trim((string)($_POST['email'] ?? ''));
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(false, 'Bitte gebt eine gültige E-Mail-Adresse ein.', 422);
}
$source = preg_replace('/[^a-z0-9_-]/i', '', (string)($_POST['source'] ?? 'web')) ?: 'web';

// Zusatzangaben aus Rechner, Quiz und A/B-Test (alle optional, streng gefiltert)
$num = fn(string $k, int $max): ?int => (isset($_POST[$k]) && is_numeric($_POST[$k])) ? max(0, min($max, (int)$_POST[$k])) : null;
$extra = [
    'betrag' => $num('betrag', 100000),
    'start' => $num('start', 18),
    'ergebnis18' => $num('ergebnis18', 10000000),
    'weg' => in_array($_POST['weg'] ?? '', ['kind', 'eltern', 'offen'], true) ? $_POST['weg'] : null,
    'variante' => in_array($_POST['variant'] ?? '', ['A', 'B'], true) ? $_POST['variant'] : null,
];

// Rate-Limit pro IP (IP wird nur gehasht gespeichert)
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0750, true);
}
$limit = (int)($config['rate_limit_per_hour'] ?? 5);
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . date('Y-m-d-H'));
$rlFile = $dataDir . '/ratelimit.json';
$rl = is_file($rlFile) ? (json_decode((string)file_get_contents($rlFile), true) ?: []) : [];
$hourKey = date('Y-m-d-H');
$rl = array_filter($rl, fn($v) => ($v['h'] ?? '') === $hourKey);
$count = ($rl[$ipHash]['c'] ?? 0) + 1;
if ($count > $limit) {
    respond(false, 'Zu viele Versuche. Bitte versuche es in einer Stunde noch einmal.', 429);
}
$rl[$ipHash] = ['h' => $hourKey, 'c' => $count];
@file_put_contents($rlFile, json_encode($rl), LOCK_EX);

$mode = $config['mode'] ?? 'file';

if ($mode === 'brevo') {
    $payload = [
        'email' => $email,
        'includeListIds' => [(int)$config['brevo_list_id']],
        'templateId' => (int)$config['brevo_doi_template_id'],
        'redirectionUrl' => (string)$config['redirect_url'],
    ];
    // Kontakt-Attribute nur senden, wenn sie in Brevo angelegt sind (siehe README)
    if (!empty($config['brevo_attributes'])) {
        $attrs = ['DZ_QUELLE' => $source];
        $map = ['betrag' => 'DZ_BETRAG', 'start' => 'DZ_START', 'ergebnis18' => 'DZ_ERGEBNIS18', 'weg' => 'DZ_WEG', 'variante' => 'DZ_VARIANTE'];
        foreach ($map as $k => $attr) {
            if ($extra[$k] !== null) {
                $attrs[$attr] = $extra[$k];
            }
        }
        $payload['attributes'] = $attrs;
    }
    $ch = curl_init('https://api.brevo.com/v3/contacts/doubleOptinConfirmation');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => [
            'accept: application/json',
            'content-type: application/json',
            'api-key: ' . $config['brevo_api_key'],
        ],
        CURLOPT_POSTFIELDS => json_encode($payload),
    ]);
    $body = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    if ($status >= 200 && $status < 300) {
        require_once __DIR__ . '/stats-lib.php';
        dz_count($dataDir, 'signup_server', (string)($extra['variante'] ?? '-'));
        respond(true, $okMessage);
    }
    logError($dataDir, "Brevo HTTP $status $err " . substr((string)$body, 0, 500));
    respond(false, 'Das hat leider nicht geklappt. Bitte versuche es später noch einmal.', 502);
}

// Testmodus: in CSV speichern
$csv = $dataDir . '/subscribers.csv';
$isNew = !is_file($csv);
$fh = @fopen($csv, 'a');
if (!$fh) {
    logError($dataDir, 'subscribers.csv nicht beschreibbar');
    respond(false, 'Das hat leider nicht geklappt. Bitte versuche es später noch einmal.', 500);
}
flock($fh, LOCK_EX);
if ($isNew) {
    fputcsv($fh, ['datum', 'email', 'quelle', 'betrag', 'start', 'ergebnis18', 'weg', 'variante'], ',', '"', '\\');
}
fputcsv($fh, [date('c'), $email, $source, $extra['betrag'], $extra['start'], $extra['ergebnis18'], $extra['weg'], $extra['variante']], ',', '"', '\\');
flock($fh, LOCK_UN);
fclose($fh);

require_once __DIR__ . '/stats-lib.php';
dz_count($dataDir, 'signup_server', (string)($extra['variante'] ?? '-'));
respond(true, $okMessage);

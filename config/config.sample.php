<?php
/**
 * Depotzwerge – Konfiguration
 *
 * 1. Diese Datei auf dem Server kopieren:  cp config/config.sample.php config/config.php
 * 2. Werte in config/config.php eintragen.
 * config/config.php ist in .gitignore und landet NIE im Git-Repository.
 */
return [
    // 'brevo' = Anmeldung per Double-Opt-in über Brevo (für den Livebetrieb)
    // 'file'  = nur zum Testen: speichert Adressen in data/subscribers.csv (ohne Bestätigung!)
    'mode' => 'file',

    // --- Brevo (https://app.brevo.com) ---
    // API-Schlüssel: Brevo › Einstellungen › SMTP & API › API-Schlüssel
    'brevo_api_key' => '',
    // ID der Kontaktliste, in die bestätigte Adressen kommen (Kontakte › Listen)
    'brevo_list_id' => 0,
    // ID der Double-Opt-in-Vorlage (E-Mail-Vorlage mit dem Bestätigungslink {{ doubleoptin }})
    'brevo_doi_template_id' => 0,
    // Wohin der Bestätigungslink führt
    'redirect_url' => 'https://depotzwerge.de/danke.html',

    // --- Schutz vor Missbrauch ---
    // Max. Anmeldeversuche pro IP und Stunde
    // Kontakt-Attribute (DZ_QUELLE, DZ_BETRAG, DZ_START, DZ_ERGEBNIS18, DZ_WEG, DZ_VARIANTE) an Brevo senden?
    // Erst auf true setzen, wenn die Attribute in Brevo angelegt sind.
    'brevo_attributes' => false,

    // Schlüssel für die Statistik-Seite /api/stats.php?key=... (mind. 12 Zeichen, frei wählbar)
    'stats_key' => '',

    'rate_limit_per_hour' => 5,
];

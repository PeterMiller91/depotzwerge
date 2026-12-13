# depotzwerge.de

Landingpage für junge Familien rund um Altersvorsorgedepot, Frühstart-Rente und Kinderdepot.
Statisches HTML/CSS/JS plus ein kleines PHP-Skript für die Newsletter-Anmeldung (Brevo, Double-Opt-in).
Kein Build-Schritt, keine Datenbank, keine externen Abhängigkeiten. Läuft auf jedem netcup-Webhosting mit PHP ≥ 7.4.

## Ordnerstruktur

```
depotzwerge/
├── public/              ← Dokumentenstamm (Webroot) der Domain
│   ├── index.html       Landingpage
│   ├── impressum.html, datenschutz.html, risikohinweis.html
│   ├── bestaetigen.html (nach Anmeldung), danke.html (nach Bestätigung), fehler.html, 404.html
│   ├── api/subscribe.php  Newsletter-Anmeldung
│   ├── assets/          CSS, JS, Bilder, Schriften (lokal, DSGVO-freundlich)
│   └── .htaccess        HTTPS, Sicherheits-Header, Caching
├── config/
│   └── config.sample.php  Vorlage → auf dem Server als config.php kopieren
├── data/                Laufzeitdaten (Logs, Test-CSV) – nicht im Git
└── .htaccess            Fallback, falls der Webroot nicht auf public/ zeigt
```

## Einrichtung auf netcup (einmalig)

### Variante A: per SSH (empfohlen, wenn dein Tarif SSH hat)

1. Im netcup-Kundenbereich (WCP/Plesk) SSH-Zugang aktivieren und per SSH einloggen.
2. Repository holen (ersetze `DEIN-GITHUB-NAME`):

   ```bash
   cd ~
   git clone https://github.com/DEIN-GITHUB-NAME/depotzwerge.git
   ```

   Bei einem privaten Repository: auf dem Server einen Deploy-Key erzeugen
   (`ssh-keygen -t ed25519 -f ~/.ssh/depotzwerge`), den öffentlichen Schlüssel auf GitHub unter
   *Settings › Deploy keys* eintragen und per `git clone git@github.com:DEIN-GITHUB-NAME/depotzwerge.git` klonen.

3. Konfiguration anlegen:

   ```bash
   cd ~/depotzwerge
   cp config/config.sample.php config/config.php
   nano config/config.php
   ```

4. In Plesk: *Websites & Domains › depotzwerge.de › Hosting-Einstellungen › Dokumentenstamm*
   auf den Ordner `depotzwerge/public` setzen.
5. SSL: *SSL/TLS-Zertifikate › Let's Encrypt* aktivieren.

**Updates einspielen:**

```bash
cd ~/depotzwerge && git pull
```

### Variante B: Plesk-Git-Funktion (ohne SSH)

1. *Websites & Domains › depotzwerge.de › Git › Repository hinzufügen*
2. Remote-Repository: `https://github.com/DEIN-GITHUB-NAME/depotzwerge.git`
   (privat: Plesk zeigt einen SSH-Schlüssel an → auf GitHub als Deploy-Key eintragen).
3. Bereitstellungsmodus „Automatisch“ oder „Manuell“, Zielverzeichnis z. B. `/depotzwerge`.
4. Dokumentenstamm auf `/depotzwerge/public` setzen (siehe oben).
5. `config/config.sample.php` im Plesk-Dateimanager als `config/config.php` kopieren und ausfüllen.
6. Updates: in Plesk auf „Pull Updates“ klicken (oder Webhook für automatisches Deployment nutzen).

> Zeigt der Dokumentenstamm doch auf den Repository-Ordner selbst, leitet die `.htaccess` im
> Hauptordner alles nach `public/` weiter und sperrt `.git`, `config` und `data`.

## Newsletter mit Brevo einrichten

1. In Brevo eine Kontaktliste anlegen (z. B. „Depotzwerge Guide“) → **Listen-ID** notieren.
2. Eine E-Mail-Vorlage für das Double-Opt-in anlegen: Sie muss den Bestätigungslink
   `{{ doubleoptin }}` enthalten → **Vorlagen-ID** notieren.
3. API-Schlüssel erzeugen: *Einstellungen › SMTP & API › API-Schlüssel*.
4. In `config/config.php` eintragen und `'mode' => 'brevo'` setzen.
5. In Brevo eine Automation „Kontakt zur Liste hinzugefügt“ → Startplan-PDF verschicken.

Solange `'mode' => 'file'` gesetzt ist, landen Anmeldungen nur zum Testen in `data/subscribers.csv`
(**ohne** Bestätigung – nicht für echte Newsletter verwenden). Fehler stehen in `data/error.log`.

## Lokal testen

```bash
php -S localhost:8000 -t public
```

Dann <http://localhost:8000> öffnen. (`.htaccess` wird dabei nicht ausgewertet.)

## Vor dem Livegang

- [ ] Impressum und Datenschutz mit echten Angaben füllen und prüfen lassen
- [ ] `[DEIN NAME]` im FAQ (`public/index.html`) ersetzen
- [ ] Förderdetails zu Altersvorsorgedepot und Frühstart-Rente mit dem verabschiedeten Gesetz abgleichen
- [ ] Brevo einrichten und eine Testanmeldung durchspielen
- [ ] Startplan-PDF erstellen (Inhalte siehe Guide-Box auf der Startseite)

## Kinderdepot-Startplan (PDF)

- Quelle: `guide/startplan.html` (Texte und Layout hier ändern)
- PDF neu erzeugen (auf deinem Rechner oder hier, braucht Node + Playwright):
  `node guide/build.js` → schreibt `public/downloads/depotzwerge-kinderdepot-startplan.pdf`
- Download-Link für die Brevo-Mail: `https://depotzwerge.de/downloads/depotzwerge-kinderdepot-startplan.pdf`
- Vor dem Versand `[DEIN NAME], [ADRESSE], [E-MAIL]` auf der letzten Seite ersetzen.

## Brevo (Stand der Einrichtung)

- Vorlage **Double-Opt-in**: „Depotzwerge – Double-Opt-in Bestätigung“, ID **43** → in `config/config.php` als `brevo_doi_template_id`
- Vorlage **Willkommen + Startplan**: „Depotzwerge – Willkommen + Startplan“, ID **44** (für eine Automation „Kontakt zur Liste hinzugefügt“)
- Liste „Depotzwerge Newsletter“ in Brevo anlegen → ID als `brevo_list_id` eintragen
- Absender `hallo@depotzwerge.de` anlegen und Domain `depotzwerge.de` in Brevo verifizieren (DNS-Einträge bei netcup)
- Wöchentlicher Newsletter: Ein geplanter Claude-Task legt jeden Donnerstag gegen 11:30 Uhr einen Entwurf an und schickt eine Testmail. Versenden tust du selbst in Brevo.

## Conversion-Features

| Feature | Wo | Was du tun musst |
|---|---|---|
| Statistik (cookiefrei, eigene) | `/api/stats.php?key=…` | In `config/config.php` einen `stats_key` (mind. 12 Zeichen) setzen |
| A/B-Test Überschrift | Hero, Variante B im Attribut `data-ab-b` | Ergebnis in der Statistik ablesen (ab ca. 100 Anmeldungen je Variante) |
| Rechner-Ergebnis per Mail | im Rechner unter dem Ergebnis | optional Brevo-Attribute anlegen (s. u.) |
| Hinweis „Ergebnis schicken“ | erscheint 9 s nach Rechner-Nutzung, einmal pro Besuch | – |
| Quiz „Welcher Weg passt?“ | `#quiz` | – |
| Kosten-Check | `#kosten-check` | – |
| Über uns | `#ueber-uns` | `[DEIN NAME]`, Text und Foto (`assets/img/team.jpg`) einsetzen |
| Erfahrungen von Eltern | in `#ueber-uns` auskommentiert | nur echte Zitate mit Einverständnis einfügen |
| Oma-Link (WhatsApp/Kopieren) | `#oma` | – |
| Countdown | `#countdown` in `#avd`, ausgeblendet | sobald das Startdatum gesetzlich feststeht: `data-date="2027-01-01"` setzen |
| Ratgeber | `/ratgeber/` (3 Artikel) | Inhalte regelmäßig aktualisieren |

**Brevo-Attribute (optional):** Lege unter *Kontakte › Einstellungen › Kontaktattribute* an:
`DZ_QUELLE` (Text), `DZ_BETRAG` (Zahl), `DZ_START` (Zahl), `DZ_ERGEBNIS18` (Zahl), `DZ_WEG` (Text), `DZ_VARIANTE` (Text).
Dann in `config/config.php` `'brevo_attributes' => true` setzen. In Mails nutzbar z. B. als `{{ contact.DZ_ERGEBNIS18 }}`.

# Nutzerverwaltung 1.3 – Einrichtung (noch nicht produktiv)
Die Version liegt absichtlich im Branch accounts-v1.3. Main bleibt bis zur Einrichtung der D1-Datenbank unverändert.
## Cloudflare
1. Im Cloudflare-Konto eine D1-Datenbank namens eroerterungscoach-db anlegen. Die UUID (database_id) kopieren, nicht den API-Schlüssel.
2. In backend/wrangler.jsonc ergänzen:
```json
"d1_databases": [
  {"binding":"COACH_DB","database_name":"eroerterungscoach-db","database_id":"ECHTE_UUID","migrations_dir":"migrations"}
]
```
Die übrigen Einstellungen beibehalten, inklusive COACH_LIMIT. Keine erfundene UUID eintragen.
3. Migration backend/migrations/0001_accounts.sql im D1 SQL-Editor ausführen oder per CLI: npx wrangler d1 migrations apply eroerterungscoach-db --remote --config backend/wrangler.jsonc
4. Produktions-Secret COACH_ADMIN_SETUP mit einem zufälligen, mindestens 24 Zeichen langen Einrichtungscode anlegen. Nicht im Repository oder im Chat veröffentlichen. OPENAI_API_KEY beibehalten. COACH_TOKEN wird in 1.3 nicht mehr zur Anmeldung benutzt.
5. Erst nach Einrichtung und Tests den Branch mit main zusammenführen; Worker und Pages müssen beide auf 1.3 aktualisiert werden. Beim ersten Login einmalig den Admin mit Einrichtungscode, eigenem Benutzernamen und Passwort (mind. 12 Zeichen) erstellen. Danach Nutzer im Adminbereich anlegen. Das Setup-Secret kann nach erfolgreicher Admin-Erstellung entfernt werden.
## Datenmigration
Vor dem Umstieg auf eine andere Domain den bisherigen Lernstand auf dem ursprünglichen Gerät/Browser sichern (Lernstand exportieren). Nach dem Upgrade auf derselben GitHub-Pages-Adresse mit dem neuen Schülerkonto anmelden. Einstellungen > Konto > Alten lokalen Lernstand übernehmen. Nur leere Schülerkonten können importieren. Alte Browserdaten bleiben unangetastet. Erst danach Domain wechseln. Import der alten Bilder gelingt nur, wenn diese im ursprünglichen Browser noch existieren.
## Domain (optional)
Vorgeschlagen: lernen.nexwatt.de. Die bestehende NEXWATT-Domain nicht umkonfigurieren. In GitHub Pages die Custom Domain verifizieren und einstellen, DNS-CNAME für lernen auf draffelo.github.io setzen (Cloudflare zunächst DNS only), HTTPS aktivieren. Der Worker erlaubt bereits exakt die Origins https://draffelo.github.io und https://lernen.nexwatt.de. Kein Wildcard-CORS.
## Tests vor Freigabe
- Admin einrichten, zweiten Bootstrap ablehnen, zwei Schülerkonten anlegen.
- Schüler A und B getrennt anmelden; keine fremden Daten oder Admin-Endpunkte zugänglich.
- Schüler A Aufgabe bearbeiten, neues Gerät anmelden: gleicher Lernstand, Foto und digitales Blatt.
- Admin: alle Tage testbar; Testversuche bleiben nur im Admin-Sitzungsspeicher.
- Admin: Fortschritt, letzte Antworten, Passwortwechsel, Reset ab Tag X und vollständiger Reset; zwei Bestätigungen, alte Sitzungen ungültig.
- Paralleländerungen: Konflikt melden, keine stillen Überschreibungen. Export als Sicherung.
- Update von Frontend/Worker mit bestehender Datenbank: Fortschritt bleibt.
- Alte Browserdaten übernehmen; Bilder, Aufgabenvarianten und Lernfortschritt prüfen.
## Grenzen
Noch keine produktiven End-to-End-Tests, keine automatische Wiederherstellung aus Exportdateien. Lernfortschritt ist ein clientseitig erzeugter, servergespeicherter Lernstand, kein manipulationssicheres Schulnotenregister. Der Server prüft Rollen und Eigentümerzugriff; Bewertungsergebnisse werden nicht serverseitig signiert. Max. 1,7 MB JSON pro Nutzerkonto, Bilder separat bis 1,9 MB je Bild. Sitzung läuft nach 12 Stunden ab. Reset ab Tag löscht diesen und alle späteren Tage. Admin sieht letzte Antwort und Fortschritt, keine direkte Bildansicht der Schüler. Eine zentrale Speicherung von Schülerarbeiten erfordert passende Datenschutzinformationen und Zugriffsschutz. D1-Standort und Aufbewahrung vor produktiver Nutzung prüfen. Regelmäßige Datensicherungen vor größeren Versionsänderungen vorsehen.

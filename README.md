# SchreibCoach

Entwicklungsstand 1.9 für das bayerische Gymnasium. ErörterungsCoach und BerichteCoach teilen Anmeldung, Schreibblatt, KI-Korrektur und Münzshop. Die Reporter-Akademie für Klasse 5 enthält 14 Trainingstage und acht Kurse. Der produktive Stand wird unabhängig von diesem Entwicklungsbranch freigegeben.

- [Architektur und Migrationsplan](docs/1.9-architektur.md)
- [Bestandsinventar 1.8.7](docs/1.9-inventar.md)
- [Testimport, fachliche Abnahme und Wiederherstellung](docs/1.9-pruefung-und-import.md)

## Historische Einrichtungsnotizen zum ErörterungsCoach

Für den aktuellen Entwicklungsstand gelten die oben verlinkten Import- und Staging-Anweisungen.

## KI-Backend
Cloudflare Workers → Create application → GitHub → Draffelo/eroerterungscoach. Worker-Name `eroerterungscoach-api`, Root directory `backend`, Deploy command `npx wrangler deploy`, Branch `main`. Keine Build-Kommandos erforderlich. In Worker Settings → Variables and Secrets zwei Secrets setzen: `OPENAI_API_KEY` (OpenAI-Projekt-API-Schlüssel) und `COACH_TOKEN` (zufälliger Familien-Zugangscode, mindestens 24 Zeichen, empfohlen 32+). Keine Secrets im Repository speichern. Die Worker-URL und den Familien-Zugangscode in der Web-App unter Einstellungen eingeben.

## Grenzen
Rate Limit: ungefähr sechs Anfragen pro Minute pro Cloudflare-Standort, kein hartes Kostenlimit. Standardmodell gpt-4.1-mini. Kein echter Live-API-Test. Lernstand lokal im Browser, frühere v1-Daten bleiben im Export enthalten; kein Import und keine Synchronisierung. KI-Anfragen übertragen Aufgabe und Antwort an Cloudflare und OpenAI, keine personenbezogenen Daten eingeben. Der Zugangscode bleibt im Arbeitsspeicher der Seite. Das Kompetenzprofil verwendet je die letzte KI-Bewertung pro Teilaufgabe, nicht benotungsgeeignet.

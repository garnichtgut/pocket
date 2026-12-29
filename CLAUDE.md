# pocket – Anweisungen für Claude Code

Drum-Übe-App im Browser (Handy, iPad, Laptop, synchron). Ziel: **Üben ohne Planungshürde.** Übezeit einstellen, die App stellt die Session aus aktiven Übungen zusammen, Countdown, alles wird automatisch getrackt.
Was die App können soll: `docs/spezifikation.md`. Was sie nicht können soll: Abschnitt „Nicht-Ziele“ unten. **Bei Widerspruch gilt die Spezifikation. Bei Unklarheit fragen, nicht raten.**

## Designprinzip
- **Ein Workflow für alle Übungen**: Zeit einstellen → Aufteilung auf Kategorien → pro Kategorie eine gezogene Übung → üben mit Countdown → Weiter. Übungen unterscheiden sich nur im Inhaltstyp (Sticking, YouTube, Metronom, Datei, Frei). Keine zusätzlichen Verzweigungen in der Bedienung.
- Clean und reduziert. Die Funktion muss allein aus der Optik klar sein: Ein Laie soll ohne Einweisung in ≤ 5 min klarkommen.
- Oberfläche auf Deutsch.

## Technik
- **Kein Build-Schritt**: reines HTML, CSS und JavaScript (ES-Module). Keine Frameworks, kein npm im Produktivcode.
- Supabase (Datenbank, Login, Dateispeicher, Region Frankfurt). Die JS-Bibliothek kommt per CDN mit fester Version. Einzige mitgelieferte Fremddatei ist pdf.js in `vendor/`.
- PWA (Manifest + Service Worker), gehostet auf GitHub Pages.
- Logik (Zeitaufteilung, Ziehen und Reroll, Tracking, Kalender) liegt in reinen Funktionen ohne DOM. So lässt sie sich testen.
- Tests mit dem eingebauten Test-Runner von Node (`node --test`), ohne Abhängigkeiten. Browser-Tests laufen mit Playwright, nur lokal und außerhalb des Repos.
- Metronom-Muster werden **als Daten** gespeichert, als Liste mit einer Unterteilung pro Takt, die jeden Viertelpuls dieses 4/4-Takts unterteilt (Pyramide: `1,2,3,4,5,6,7,8,7,6,5,4,3,2`). Einen Editor in der App gibt es vorerst nicht, neue Muster werden über Claude angelegt.

## Sicherheit (öffentliches Repo)
- **Nie** Passwörter, Zugangsdaten, Service-Keys oder Nutzerdateien ins Repo. Erlaubt ist nur der öffentliche Supabase-Anon-Key. Der Supabase-Access-Token liegt außerhalb des Repos unter `~/.config/` und wird nie ausgegeben.
- Jede Tabelle und jeder Speicher-Bucket hat Row Level Security: Jeder Account sieht nur seine eigenen Daten.

## Arbeitsweise (Schleife)
1. Einmal am Anfang einen **Gesamtplan** über alle Bauschritte zeigen und **auf Freigabe warten**.
2. Danach die Bauschritte **selbstständig der Reihe nach** bauen:
   1a Grundgerüst, Themes, PWA · 1b Katalog mit Kategorien und Status · 1c Session-Baukasten, Countdown, Tracking, Kalender · 1d Login und Sync · 2 Sticking · 3 YouTube · 4 Metronom · 5 Datei-Upload
3. Nach **jedem** Bauschritt die Tests ausführen (alle müssen grün sein). Dann **ein Commit pro Bauschritt**, die Commit-Nachricht nennt den Schritt.
4. **Zwei Prüfpunkte des Nutzers, an denen gestoppt wird:**
   - **nach 1d (Fundament)**: sagen, was er auf welchem Gerät prüfen soll, und auf sein OK warten
   - **nach 5 (Alpha)**: Praxistest, danach mehrere Feedbackrunden bis zur Beta und zum fertigen Projekt
   Claude testet alles Technische (Tests, Datenverlust, Sync), der Nutzer alles Subjektive.
5. Den Abschnitt „Stand“ unten nach jedem Bauschritt aktualisieren.
Code, den der Nutzer nicht erklären könnte, kurz erklären, wenn er danach fragt. Keine Funktion bauen, die nicht in der Spezifikation steht. Wenn eine Idee sinnvoll erscheint: vorschlagen, nicht bauen.

## Nicht-Ziele
- Keine Notation mit Soundausgabe, keine Transkription, keine Audioanalyse des eigenen Spiels.
- Keine Push-Erinnerungen, keine Ziele pro Übung.
- Keine Accounts mit sozialen Funktionen, kein Teilen, keine Statistik über das hinaus, was die Spezifikation nennt.

## Stand
- 29.12.2026: Gesamtplan freigegeben, Name ist jetzt „pocket“, Spezifikation angepasst (Schritt 0).
- 1a fertig: Grundgerüst, vier Themes, PWA mit Offline-Start. Vor jedem Commit `node tools/version.mjs` ausführen, sonst laden die Geräte die neue Version nicht.
- 1b fertig: Katalog mit sechs Kategorien, Status, Anlegen, Bearbeiten, Löschen. Daten liegen in IndexedDB.
- 1c fertig: Session-Baukasten, Countdown, Tracking, Kalender, Gewichtung. Nach Schließen der App geht die Session pausiert weiter, die Zeit dazwischen zählt nicht.
- 1d fertig: Login per persönlichem Schlüssel, Abgleich über die Datenbankfunktion `abgleich` (`supabase/schema.sql`), am echten Server mit zwei Geräten getestet. `.github/workflows/wach.yml` hält das kostenlose Projekt wach.
- App: https://garnichtgut.github.io/pocket/
- Fundament vom Nutzer freigegeben (iPhone ungetestet). Regler rastet, Gewichtung liegt auf der Startseite.
- 2 fertig: Sticking. Inhaltstypen liegen in `js/typen/`.
- 3 fertig: YouTube mit Loop und Tempo in 5-%-Schritten. Automatisierte Browser bekommen von YouTube nur etwa die ersten 40 bis 60 Sekunden, Loops im Test daher an den Anfang legen.
- 4 fertig: Metronom mit Vorzähler und Pyramide. Muster stehen als Daten in `js/metronom.js`, Töne werden auf der Audio-Uhr vorausgeplant.
- 5 fertig: Bild- und PDF-Upload. Dateien liegen zuerst auf dem Gerät, dann im privaten Bucket `dateien`. PDFs zeigt pdf.js aus `vendor/pdfjs/` (feste Version, mit Prüfsumme geholt).
- Alpha, Runde 1: Autostart mit Einzählen, Loop-Knöpfe am Video, neue Versionen laden sich von selbst.
- Alpha, Runde 2: Übungen direkt aus dem Katalog starten (5 min), Noten scharf und im Vollbild, Loop als Schalter mit Von/Bis, Autostart und Einzählen abschaltbar, Kalender fasst gleiche Übungen pro Tag zusammen.
- **Stopp: Alpha.** Praxistest des Nutzers, danach Feedbackrunden bis zur Beta. Auf einem echten iPhone ist noch nichts getestet.

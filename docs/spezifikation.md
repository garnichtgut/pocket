# Spezifikation – Drum-Übe-App (Iteration 1)

Stand 29.12.2026. Die Entscheidungen stammen vom Nutzer. Mit *(Claude)* markierte Punkte hat Claude vorgeschlagen, der Nutzer kann sie ändern.

## Leitidee
Üben ohne Planungshürde: Zeit einstellen, und die App stellt eine Session aus deinen aktiven Übungen zusammen. Du übst mit Countdown, alles wird automatisch getrackt.
**Designprinzip gegen Bloat** (Nutzer): Ein Workflow für alle Übungen, keine Verzweigungen in der Bedienung. Übungen unterscheiden sich nur im Inhaltstyp.

## Workflow einer Session
1. **Übezeit einstellen** (gerundet auf 1 Minute).
2. Die App **teilt die Zeit auf die Kategorien auf**, nach der eigenen Gewichtung. Beispiel für 35 min: 5 / 10 / 5 / 5 / 10.
3. **Kategorie antippen** = deaktivieren bzw. wieder aktivieren (deaktiviert = ausgegraut). Mit **+/−** lässt sich pro Kategorie Zeit hinzufügen oder abziehen, in 1-Minuten-Schritten.
4. Pro Kategorie wird **automatisch eine Übung gezogen**, zufällig aus den aktiven Übungen dieser Kategorie *(Claude: Zufall, die gerade gezogene ist ausgeschlossen)*. Pro Kategorie gibt es einen **Reroll**.
5. **Üben mit Countdown** pro Übung. Ist der Countdown abgelaufen:
   - Es kommt ein **angenehmer Signalton**.
   - Ein laufender Click **läuft weiter**, bis du ihn stoppst.
   - Der Timer **zählt weiter hoch**. Volle weitergespielte Minuten landen auch im Tracker.
   - Mit dem **Weiter-Knopf** geht es zur nächsten Kategorie, nie automatisch.

## Kategorien
Warmup · Technik · Timing · Repertoire/Vokabular · Zu Musik. Jede Übung gehört zu **genau einer** Kategorie. Jede Kategorie hat eine Gewichtung, die man einstellen kann.

## Status einer Übung
| Status | Bedeutung | Im Zufallspool? |
| --- | --- | --- |
| Aktiv | Wird gerade geübt | ja |
| Geparkt | Bleibt interessant | nein |
| Sitzt | Jederzeit abrufbar, sicher drin | nein (Auffrischung entscheidest du selbst) |
| Verworfen | Aus dem Sinn | nein |

## Inhaltstypen einer Übung
| Typ | Inhalt | Besonderheiten |
| --- | --- | --- |
| **Sticking** | Text-Notation | 4er-Gruppen pro Zählzeit, ein Takt pro Zeile. Wiederholt sich eine Gruppe, wird sie kompakt angezeigt: `RLRL ×4` *(Claude)*. Alle Zeilen einer Übung werden der Reihe nach gezeigt (auch Wechsel der Führungshand innerhalb einer Übung). |
| **YouTube** | Link plus optionaler Loop-Abschnitt (Start/Ende) | Tempo in ±5-%-Schritten. Ob 1 % geht, wird getestet. |
| **Metronom** | BPM (selbst eingestellt) + Muster | 1 Takt Vorzähler. Unterteilungs-Pyramide 1–8–2, **1 Takt pro Stufe**, danach wieder von vorn *(Claude)*. Click und Unterteilungssound getrennt umschaltbar *(Claude)*. Zum Mitlesen wird die aktuelle Stufe groß angezeigt *(Claude)*. |
| **Datei** | Bild oder PDF (später auch Audio) | Upload, wird zwischen den Geräten synchronisiert. |
| **Frei** | nur der Timer | z. B. „Zu Musik spielen“. |

## Tracking
- Die **Dauer** wird pro Übung automatisch gespeichert, inklusive der nach dem Countdown weitergespielten vollen Minuten.
- **BPM** wird bei Metronom-Übungen gespeichert. Es ist eine **Notiz, kein Fortschrittsmaß**. Ein Diagramm über die Zeit ist trotzdem erlaubt.
- **Notizen**: vorerst weggelassen.
- **Kalender**: Die Übetage auf einen Blick. Ein Tag wird **grün**, sobald mindestens eine Übung abgeschlossen ist. Es muss keine ganze Session sein. **Abgeschlossen = der Countdown der Übung ist abgelaufen** (Entscheidung 29.12.). Wer vorher auf „Weiter“ tippt, bekommt die Zeit trotzdem getrackt.

## Aussehen und Sprache
- Sprache: **Deutsch**.
- Themes: drei dunkle mit Anthrazit (#2B2D31) und jeweils einer Akzentfarbe: **Messing** (#E0A84F), **Mint** (#5FD3B4), **Signalrot** (#E5534B). Dazu **ein helles Theme**.
- Clean und reduziert: Die Funktion soll allein aus der Optik klar werden (K3).
- Auf dem Homescreen installierbar (PWA), läuft auf Handy, iPad und Laptop.

## Daten und Sync
- Ort des Repos: `~/Projekte/<name>` (außerhalb der Nextcloud), auf GitHub öffentlich. Der Name ist noch offen.
- Sync-Dienst: **Supabase** (Datenbank, Login, Dateispeicher). Region Frankfurt. 
- Login per E-Mail-Link für der Nutzer, dazu ein **Testaccount mit Passwort** für die Laien. Im Testaccount kann man auch eigene Übungen und Dateien hochladen. Nach dem Test wird er geleert.
- **Öffentliches Repo ohne Daten**: keine Übungsdateien, Zugangsdaten oder Passwörter im Code. Dateien liegen in privatem Speicher, den jeder Account nur für sich sieht.

## Startkatalog
| Kategorie | Übung | Typ | Inhalt |
| --- | --- | --- | --- |
| Warmup | Singles & Doubles | Sticking | Z1 `RLRL ×4 · RRLL ×4` · Z2 `RLRL ×4 · RLLR ×4` (Inverted Doubles) · Z3 `LRLR ×4 · LLRR ×4` · Z4 `LRLR ×4 · LRRL ×4`. Je Zeile 2 Takte à 16 Sechzehntel. |
| Technik | Tommy Igoe – Better Hands for a Lifetime | YouTube | https://www.youtube.com/watch?v=hEbgzvFdSpk |
| Timing | Unterteilungs-Pyramide | Metronom | Pyramide 1–8–2, 1 Takt pro Stufe |
| Repertoire | (leer) | Datei | Hier wird der PDF- bzw. Bild-Upload getestet. |
| Zu Musik | Frei spielen | Frei | nur Timer |

## Nicht-Ziele (Grenzen für den Harness)
- Keine Notation mit Soundausgabe (geparkt).
- Keine Transkription und keine Audioanalyse des eigenen Spiels.
- Keine Push-Erinnerungen, keine Ziele pro Übung, keine Notizen (vorerst).
- Keine Funktion ohne Bezug zum Workflow oben.

## Bau-Reihenfolge (jeder Schritt einzeln testbar)
1. Kern: Katalog mit Status und Kategorien, Session-Baukasten, Countdown, Tracking, Kalender, Sync, Themes
2. Sticking-Anzeige
3. YouTube-Player mit Loop und Tempo
4. Metronom mit Pyramide
5. Datei-Upload (Bild/PDF)

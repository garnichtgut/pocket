# Spezifikation – pocket, Drum-Übe-App (Iteration 1)

Stand 29.12.2026. Die Entscheidungen stammen vom Nutzer. Mit *(Claude)* markierte Punkte hat Claude vorgeschlagen, der Nutzer kann sie ändern.

## Leitidee
Üben ohne Planungshürde: Zeit einstellen, und die App stellt eine Session aus deinen aktiven Übungen zusammen. Du übst mit Countdown, alles wird automatisch getrackt.
**Designprinzip gegen Bloat** (Nutzer): Ein Workflow für alle Übungen, keine Verzweigungen in der Bedienung. Übungen unterscheiden sich nur im Inhaltstyp.

## Workflow einer Session
1. **Übezeit einstellen** (1 bis 180 min). Der Regler rastet in 5er-Schritten von 5 bis 60, dann bei 75, 90, 105, 120, 150 und 180. Mit +/− geht es minutengenau, auch unter 5.
2. Die App **teilt die Zeit auf die Kategorien auf**, nach der eigenen Gewichtung. Ziel sind alle 6 Kategorien mit etwa 5 min pro Übung. Bei wenig Zeit werden es weniger Übungen, möglichst mindestens 3 mit je mindestens 3 min:

   | Übezeit | Übungen |
   | --- | --- |
   | bis 5 min | 1 |
   | 6–8 min | 2 |
   | 9–17 min | 3 |
   | 18–22 min | 4 |
   | 23–27 min | 5 |
   | ab 28 min | 6 |

   - Bei 1 oder 2 Übungen fällt Warmup weg, ab 3 Übungen ist es dabei. Die übrigen Plätze bekommen die Kategorien, die am längsten nicht dran waren *(Claude)*.
   - Kategorien ohne aktive Übung sind ausgegraut und bekommen keine Zeit.
   - Gewichtung und letzte Übezeit bleiben gespeichert. Die Gewichtung stellt man direkt auf der Startseite ein.
3. **Kategorie antippen** = deaktivieren bzw. wieder aktivieren (deaktiviert = ausgegraut). Mit **+/−** lässt sich pro Kategorie Zeit hinzufügen oder abziehen, in 1-Minuten-Schritten. Beim Deaktivieren bleibt die Gesamtzeit gleich und verteilt sich auf die übrigen Kategorien. Bei +/− ändert sich nur diese Kategorie, die Gesamtzeit geht mit. +/− gilt nur für die aktuelle Session. Sobald man eine Kategorie antippt oder +/− nutzt, gilt diese Eingabe: Ändert man danach die Übezeit, bleiben Auswahl und Verhältnis gleich.
4. Pro Kategorie wird **automatisch eine Übung gezogen**, zufällig aus den aktiven Übungen dieser Kategorie *(Claude: Zufall, die gerade gezogene ist ausgeschlossen)*. Pro Kategorie gibt es einen **Reroll**.
5. **Üben mit Countdown** pro Übung. Ist der Countdown abgelaufen:
   - Es kommt ein **angenehmer Signalton**.
   - Ein laufender Click **läuft weiter**, bis du ihn stoppst.
   - Der Timer **zählt weiter hoch**. Volle weitergespielte Minuten landen auch im Tracker.
   - Mit dem Knopf **„Nächste Übung starten – 5 min“** geht es zur nächsten Kategorie, nie automatisch.
   - Jede Übung **startet von selbst**, die Übezeit läuft sofort los: Videos spielen direkt ab, das Metronom beginnt mit dem Vorzähler, alles andere zählt von 4 herunter. In den Einstellungen lassen sich **Autostart** (aus: jede Übung wartet auf „Start“) und **Einzählen** abschalten.
   - **Direktstart**: Der Play-Knopf im Katalog startet eine einzelne Übung sofort mit 5 min. Getrackt wird sie wie jede andere.
6. **Pause und Unterbrechung**: Es gibt einen Pause-Knopf, das Display bleibt beim Üben an. Im Hintergrund zählt die Zeit bis zur doppelten Übezeit der Übung weiter, danach nur noch bei sichtbarer App. Nach Schließen oder Absturz lässt sich die Session fortsetzen.

## Kategorien
Warmup · Technik · Timing · Unabhängigkeit · Repertoire/Vokabular · Zu Musik. Jede Übung gehört zu **genau einer** Kategorie. Jede Kategorie hat eine Gewichtung, die man einstellen kann. Am Anfang: Technik und Zu Musik 2, alle anderen 1.

## Status einer Übung
| Status | Bedeutung | Im Zufallspool? |
| --- | --- | --- |
| Aktiv | Wird gerade geübt | ja |
| Geparkt | Bleibt interessant | nein |
| Sitzt | Jederzeit abrufbar, sicher drin | nein (Auffrischung entscheidest du selbst) |
| Verworfen | Aus dem Sinn | nein |

Übungen lassen sich auch **löschen**. Die getrackte Zeit bleibt dabei erhalten.

## Inhaltstypen einer Übung
| Typ | Inhalt | Besonderheiten |
| --- | --- | --- |
| **Sticking** | Text-Notation | 4er-Gruppen pro Zählzeit. Die Zeilen bleiben so, wie sie eingegeben sind (im Startkatalog 2 Takte pro Zeile). Wiederholt sich eine Gruppe, wird sie kompakt angezeigt: `RLRL ×4` *(Claude)*. Alle Zeilen einer Übung sind gleichzeitig untereinander sichtbar (auch Wechsel der Führungshand innerhalb einer Übung). |
| **YouTube** | Link plus optionaler Loop. Schalter „Loop“ mit „Von“ und „Bis“ auf ganze Sekunden, beim Üben jederzeit anpassbar. Aus heißt: Das Video läuft normal, die Zeiten bleiben gespeichert. An heißt: Es startet am Loop-Anfang. Ohne Zeiten wiederholt sich das ganze Video. Neue Videos übernehmen an/aus vom zuletzt benutzten Video | Tempo in ±5-%-Schritten (getestet in Chromium und Firefox, 1 % kann der Player nicht). |
| **Metronom** | BPM (selbst eingestellt) + Muster | 1 Takt Vorzähler, 4/4-Takt. Standard ist ein reiner Viertelklick. Unterteilungs-Pyramide als zweites Muster: Sie unterteilt jeden Viertelpuls, 1–8–2, **1 Takt pro Stufe**, danach wieder von vorn *(Claude)*. „Klick“ und „Subdivision“ getrennt an und aus. Zum Mitlesen wird die aktuelle Stufe groß angezeigt *(Claude)*. |
| **Datei** | Bild oder PDF (später auch Audio) | Upload, wird zwischen den Geräten synchronisiert. Vollbild mit kleinem Timer in der Ecke und Fortschrittsbalken: auf dem quer gehaltenen Handy von selbst, sonst per Knopf. |
| **Frei** | nur der Timer | z. B. „Zu Musik spielen“. |

## Tracking
- Die **Dauer** wird pro Übung automatisch gespeichert, inklusive der nach dem Countdown weitergespielten vollen Minuten.
- **BPM** wird bei Metronom-Übungen gespeichert. Es ist eine **Notiz, kein Fortschrittsmaß**. Ein Diagramm gibt es vorerst nicht.
- **Notizen**: eine optionale kurze Notiz pro Übung und Tag, erreichbar über den Kalender. Beim Üben wird nicht danach gefragt.
- **Kalender**: Die Übetage auf einen Blick. Ein Tag wird **grün**, sobald mindestens eine Übung abgeschlossen ist. Es muss keine ganze Session sein. **Abgeschlossen = der Countdown der Übung ist abgelaufen** (Entscheidung 29.12.). Wer vorher auf „Weiter“ tippt, bekommt die vollen Minuten trotzdem getrackt. Unter 1 Minute wird nichts gespeichert. **Tipp auf einen Tag**: Zeit pro Kategorie, darunter die Übungen. Mehrere Durchgänge derselben Übung an einem Tag stehen als eine Zeile mit der Summe da (10 × 1 min = 10 min). **Tipp auf eine Übung**: BPM und Notiz.

## Aussehen und Sprache
- Sprache: **Deutsch**.
- Themes: drei dunkle mit Anthrazit (#2B2D31) und jeweils einer Akzentfarbe: **Messing** (#E0A84F), **Mint** (#5FD3B4), **Signalrot** (#E5534B). Dazu **ein helles Theme**.
- Clean und reduziert: Die Funktion soll allein aus der Optik klar werden (K3).
- Auf dem Homescreen installierbar (PWA), läuft auf Handy, iPad und Laptop.

## Daten und Sync
- Name: **pocket**. Repo öffentlich auf GitHub: `garnichtgut/pocket`, lokal außerhalb der Nextcloud.
- Sync-Dienst: **Supabase** (Datenbank, Login, Dateispeicher). Region Frankfurt. 
- Login per **persönlichem Schlüssel**, ohne E-Mail: Die Website erzeugt ihn und zeigt ihn als Link. Auf weiteren Geräten den Link öffnen oder den Schlüssel einfügen (nötig in der installierten App auf iPhone und iPad). Er steht auch in den Einstellungen. Wer ihn hat, sieht die Daten. Laien erzeugen sich einen eigenen.
- **Offline**: Die App läuft nach dem ersten Login ohne Internet und synchronisiert später (außer YouTube und noch nicht geladenen Dateien). Übeeinträge werden nie überschrieben. Bei Übungen gilt die letzte Änderung.
- Dateien höchstens 20 MB.
- **Öffentliches Repo ohne Daten**: keine Übungsdateien, Zugangsdaten oder Passwörter im Code. Dateien liegen in privatem Speicher, den jeder Account nur für sich sieht.

## Startkatalog
| Kategorie | Übung | Typ | Inhalt |
| --- | --- | --- | --- |
| Warmup | Singles & Doubles | Sticking | Z1 `RLRL ×4 · RRLL ×4` · Z2 `RLRL ×4 · RLLR ×4` (Inverted Doubles) · Z3 `LRLR ×4 · LLRR ×4` · Z4 `LRLR ×4 · LRRL ×4`. Je Zeile 2 Takte à 16 Sechzehntel. |
| Technik | Tommy Igoe – Better Hands for a Lifetime | YouTube | https://www.youtube.com/watch?v=hEbgzvFdSpk |
| Timing | Unterteilungs-Pyramide | Metronom | Pyramide 1–8–2, 1 Takt pro Stufe |
| Unabhängigkeit | Ostinato + eine Gliedmaße auf Reise | Metronom | Viertelklick |
| Repertoire | (leer) | Datei | Hier wird der PDF- bzw. Bild-Upload getestet. |
| Zu Musik | Frei spielen | Frei | nur Timer |

## Nicht-Ziele (Grenzen für den Harness)
- Keine Notation mit Soundausgabe (geparkt).
- Keine Transkription und keine Audioanalyse des eigenen Spiels.
- Keine Push-Erinnerungen, keine Ziele pro Übung.
- Polyrhythmen (2:3, 3:4) im Metronom kommen später.
- Keine Funktion ohne Bezug zum Workflow oben.

## Bau-Reihenfolge (jeder Schritt einzeln testbar)
1. Kern: Katalog mit Status und Kategorien, Session-Baukasten, Countdown, Tracking, Kalender, Sync, Themes
2. Sticking-Anzeige
3. YouTube-Player mit Loop und Tempo
4. Metronom mit Pyramide
5. Datei-Upload (Bild/PDF)

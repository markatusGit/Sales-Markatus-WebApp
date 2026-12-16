# Projektüberblick – Sales Markatus

### 16.12.2026 – r53: Technische Hinweise und Profilname bei Notizen

- Der Hinweis zur noch offenen HQ-Übertragung einer in der App angelegten Firma, technische Kennzeichen und Detailmeldungen erscheinen in der Kundenakte nur mit „Technische Hinweise anzeigen“. Dieselbe Prüfung greift bei verwandten Hinweisen in Firmenformularen, der Kontakt-Historie und der Ausgabeauswahl.
- Neue Notizen zeigen unter „Erfasst von“ den Anzeigenamen aus der vorhandenen Firebase-Anmeldung. Liefert das Konto keinen Namen, erscheint seine E-Mail-Adresse. Frühere App-Notizen zeigen die gespeicherte Konto-E-Mail. Es ist keine manuelle Namensliste nötig.
- Lokal mit künstlichen Konten und beiden Einstellungen des Rechts geprüft. Die produktive Prüfung mit einem Mitarbeiterkonto steht gesondert aus. Keine Änderungen an Skripteigenschaften oder Bereitstellungseinstellungen.

### 16.12.2026 – r52: Firmenanlage für Mitarbeiter und Urheber von Notizen

- Die Kundenakte einer neu angelegten Firma stürzte beim Öffnen ab, wenn das Konto keine Auftragsliste aus dem Datenabgleich erhielt. Die Oberfläche kann die Akte jetzt auch ohne diese Liste anzeigen. Bereits gespeicherte Anlagen lassen sich über ihre bestehende Adresse öffnen.
- Unter „Kontakt-Historie“ steht bei zugeordneten App-Notizen „Erfasst von“ mit der E-Mail-Adresse des erfassenden Kontos. Die Zuordnung bleibt beim Einlesen der zugehörigen HQ-Historie erhalten. Bei Einträgen ohne bestätigten App-Autor bleibt das Feld aus.
- Lokale Prüfung mit künstlichen Daten und normalem Konto ohne Datenabgleichsrecht. Die Prüfung mit einem produktiven Mitarbeiterkonto steht gesondert aus. Keine Änderungen an Skripteigenschaften oder Bereitstellungseinstellungen.

### 11.12.2026 – r51: Kundenakte öffnet sofort

**Live-Messung r50 (vom Nutzer gemeldet):** Kundenakte 4,1 s / 3,9 s / 4,1 s, davon Anmeldeprüfung 0,4–0,6 s, Daten 0,1 s, Google-Übertragung 3,2–3,6 s, Antwort 2–5 KB.

Bewertung: Die Antwort ist klein. Die rund 3,3 s sind die feste Grundzeit von Google Apps Script pro Aufruf (Skriptstart und Weiterleitung). „Serverstart 0,0 s“ erfasst diese Startzeit nicht, weil die Messung erst nach dem Laden des Skripts beginnt.

Nutzerentscheidung (11.12.2026): Sofortiges Umschalten mit Nachladen umsetzen; außerdem das Serverskript verkleinern.

Umsetzung r51:
- Klick auf einen Kunden zeigt sofort die Kundenseite mit Name, Ort und allen Überschriften. Die Werte sind graue Platzhalter (bei „Bewegung reduzieren“ ohne Animation). Ist die Akte schon im Zwischenspeicher, erscheint sie wie bisher direkt. Gilt auch für Zurück/Vorwärts im Browser.
- Verkleinern des Serverskripts geprüft und nicht umgesetzt: Der Code der App selbst macht etwa 92 % aus und wird vollständig gebraucht. Die alten Teile (HQ-Test, Umsatztest) sind zusammen nur rund 20 KB von 530 KB, und der Firebase-Pilot nutzt Teile davon. Erwarteter Gewinn deutlich unter 0,1 s; dafür würden funktionierende Testwerkzeuge entfallen und die Veröffentlichungsprüfung müsste geändert werden. Die frühere Schätzung „0,2–0,5 s“ war zu hoch. Bleibt als mögliche Aufräumarbeit, nicht als Beschleunigung.
- Kennung `2026-12-11-r51`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

**Lokal geprüft:** Browsertest mit zurückgehaltener Antwort (Platzhalterseite mit allen Überschriften, keine Knöpfe, danach gefüllte Akte, keine Fehler), Bildschirmfoto der Platzhalterseite angesehen. Gesamter Testlauf `npm test` bestanden.

### 11.12.2026 – r50: Angemeldet bleiben, schnellere Anmeldeprüfung und Übertragung

**Live-Messung r49 (vom Nutzer gemeldet, 11.12.2026):** „gefühlt geht alles ein bisschen schneller“. Fußzeilenwerte:
- Kundenliste 3,0 s (Anmeldeprüfung 1,1 s · Daten 0,1 s · Google-Übertragung 1,8 s · 1 Lesezugriff)
- Kundenakte 4,0 s (0,5 · 0,1 · 3,5 · 5 Lesezugriffe)
- Kundenakte 4,0 s (1,3 · 0,1 · 2,6 · 5)
- Kundenakte 4,2 s (0,4 · 0,3 · 3,5 · 14)

Bewertung: Der Datenteil ist mit 0,1–0,3 s erledigt. Den größten Teil verursacht die Strecke zwischen Browser und Google Apps Script (Skriptstart, Übertragung), danach die Anmeldeprüfung.

Nutzerwunsch (11.12.2026): Nach F5 muss man sich jedes Mal neu anmelden. Das darf nicht sein. Wer sich angemeldet hat, soll den ganzen Tag angemeldet bleiben. Nachts beim HQ-Sync dürfen alle abgemeldet werden.

Umsetzung r50:
- Sitzung gilt bis zur nächsten Nacht um 2 Uhr (Europe/Berlin), mindestens eine Stunde. Vorher galt sie 8 Stunden ab Anmeldung. Der Browser merkt sich Sitzungsschlüssel, Rechtestand und Ablaufzeit (localStorage) und meldet sich nach F5 selbst wieder an. „Abmelden“ und jede beendete Sitzung löschen den Eintrag. Ein Einladungslink nutzt nie eine gespeicherte Sitzung. Hinweis: Auf gemeinsam genutzten Rechnern am Ende „Abmelden“ klicken.
- Anmeldeprüfung: Nach einer vollständigen Prüfung merkt sich der Server 10 Minuten lang, dass Google das Konto bestätigt hat (nur Kennung, E-Mail und ein Fingerabdruck des Google-Tokens, im serverseitigen Zwischenspeicher). In dieser Zeit werden Sitzung und Rechte gleichzeitig in einer Runde gelesen. Gesperrter Nutzer, geänderte Rechte, Abmelden und gesperrte Sitzungen wirken weiterhin sofort. Nur eine Sperre direkt im Google-/Firebase-Konto greift bis zu 10 Minuten später.
- Übertragung: Der Server antwortet mit einem JSON-Text statt einem großen Objekt.
- Fußzeile zusätzlich mit „Serverstart“ (Teil des Skriptstarts, soweit messbar) und Antwortgröße.
- Kennung `2026-12-11-r50`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

**Lokal geprüft:** Anmeldetests (schnelle Prüfung ohne Google-Aufruf, Sperre, Rechteänderung, Abmelden, geändertes Token, Sitzungsende 2 Uhr Winter/Sommer, Anmeldung kurz vor 2 Uhr), Browsertest (Sitzung gespeichert, zweimal F5 ohne Anmeldung, Abmelden löscht den Eintrag, Ablauf im Browser). Gesamter Testlauf `npm test` bestanden.

Offen: Live-Messung r50. Falls die Google-Strecke danach weiter den Großteil ausmacht, sind die nächsten Hebel: Vorladen der Kundenakte beim Überfahren mit der Maus und ein kleineres Serverskript.

### 11.12.2026 – r49: Kunden und Kundenakten schneller öffnen

Nutzermeldung (11.12.2026): Klick auf „Kunden“ dauert etwa 4–6 Sekunden, jeder Klick auf einen Kunden nochmals 4–6 Sekunden. Zügiges Arbeiten ist so kaum möglich. Gefragt war ein Knopf, der alle Kunden auf einmal in den Zwischenspeicher lädt.

Einschätzung (im Chat erklärt, vom Nutzer mit „Ja, messen und verbessern“ bestätigt): Alle rund 3.200 Kundenakten vorzuladen würde je Klick und Person geschätzt 10.000–25.000 Firebase-Lesezugriffe kosten (Tageskontingent 50.000), mehrere Minuten dauern und schnell veralten. Stattdessen wird die Wartezeit je Klick gesenkt. Der Alles-laden-Knopf ist zurückgestellt, nicht verworfen.

Messung vorher (Prüfmodell `scripts/audit-firestore.cjs`, künstliche Daten): Je Klick auf einen Kunden liefen etwa 8 Netzwerkanfragen nacheinander: 3 für die Anmeldeprüfung (Sitzung, Google-Kontoprüfung, Rechte) und 5 Firebase-Anfragen für die Akte. Die Kundenliste brauchte 3 + 1. Eine Live-Zeitmessung gab es vorher nicht.

Umsetzung r49:
- Kundenakte: eine Firebase-Sammelanfrage statt 5 (gleiche 5 Lesezugriffe). Aufgeteilte große Akten und die App-Historienaufträge eines Kunden ebenfalls gesammelt.
- Anmeldeprüfung: Google-Kontoprüfung und Rechte-Dokument gleichzeitig, also 2 statt 3 Runden. Die Prüfungen bleiben unverändert streng.
- Kundenliste: wird nach dem Start einmal im Hintergrund vorgeladen (1 Lesezugriff, nur mit Recht „Kunden ansehen“). Der Klick auf „Kunden“ zeigt sie danach sofort. Abweichend vom ersten Vorschlag wird die Liste nicht dauerhaft im Browser gespeichert: So bleiben keine Kundennamen auf dem Rechner liegen, und es gibt keine veralteten Listen.
- Ladezeit-Anzeige in der Fußzeile (nur mit Recht „Technische Hinweise anzeigen“): Gesamtzeit, Anmeldeprüfung, Daten, Google-Übertragung, Firebase-Lesezugriffe.
- Kennung `2026-12-11-r49`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

Messung nachher (Prüfmodell): Kundenakte 5 Lesezugriffe in 1 Firebase-Anfrage (vorher 5 Anfragen); Anmeldeprüfung 2 statt 3 Runden; „Kunden“ nach dem Vorladen ohne Anfrage.

Offen: Live-Messung nach der Veröffentlichung (Werte aus der Fußzeile). Erst danach ist bekannt, wie viel der Wartezeit Google selbst verursacht (Übertragung und Start des Skripts). Je nach Ergebnis mögliche nächste Schritte: gezieltes Vorladen zuletzt geöffneter Kunden, Verkleinern des Serverskripts.

**Lokal geprüft:** Anmeldetest (Sammelabruf, gesperrter Nutzer, ungültiges Google-Token), Prüfmodell (Kundenakte 5 Lesezugriffe in 1 Anfrage), Browsertest (genau eine Hintergrundanfrage für die Kundenliste, „Kunden“ danach ohne Anfrage). Gesamter Testlauf `npm test` bestanden.

### 01.12.2026 – r48: Magazinausgaben automatisch aus HQ, Nachtlauf um 2 Uhr

Umsetzung der Entscheidungen vom 01.12.2026 (Eintrag „Ausgaben-Automatik: Entscheidungen“ darunter).

Umsetzung r48:
- Neue Datei `sales-app/SalesEditionsAuto.gs`. Jeder HQ-Abgleich hat den neuen Abschnitt „Neue Magazinausgaben aus HQ erkennen“ (vor dem Verknüpfen der Ausgaben).
- Erkennung: HQ-Projektvorlage „Medienhaus“ (Kennung wird einmal über den Namen gesucht und gespeichert) und Projektname „NAME Ausgabe #N“; führende Nullen wie „#07“ sind erlaubt.
- Erster Abgleich nach dem Update: einmaliges Lesen aller HQ-Projekte mit dieser Vorlage (wenige HQ-Seiten). Pro Magazin gilt die kleinste bisher von Hand importierte Ausgabe als erste; ältere werden nie übernommen. Alle späteren Ausgaben (2026 mit Rechnungen, 2027) werden angelegt und im selben Lauf mit Rechnungen und Planumsätzen verknüpft. Alle bisherigen Ausgaben werden dabei einmal neu verknüpft, damit sie ihre Planumsätze bekommen.
- Ein Magazin, das bisher nie von Hand importiert wurde, wird beim ersten Abgleich nur vorgeschlagen („Neues Magazin in HQ“, mit „Ab Ausgabe übernehmen“). Ein Magazin, dessen erstes Projekt erst danach in HQ entsteht, wird automatisch ab dieser Ausgabe übernommen.
- Folgeabgleiche werten nur die geänderten HQ-Projekte aus, die der Abgleich ohnehin liest; dafür wird die Projektvorlage jetzt mit gespeichert. Kein zusätzlicher HQ-Gesamtabruf.
- Umbenennung in HQ: Die App folgt und zeigt einen Hinweis unter „Meine Änderungen“. Passt der neue Name nicht mehr oder ist die Nummer schon vergeben, bleibt die Ausgabe mit ihrem letzten Stand stehen und wird bis zur Entscheidung nicht neu verknüpft.
- Löschung in HQ: Fehlt das Projekt im HQ-Bestand, prüft die App es einzeln (HTTP 404) und entfernt dann die Ausgabe mit Hinweis.
- Medienhaus-Projekte mit abweichendem Namen: Vorschlag unter „Meine Änderungen“ mit Magazinname, Ausgabennummer, „Als Ausgabe übernehmen“ und „Ignorieren“. Ignorierte Projekte kommen nicht wieder. Hinweise werden mit „Erledigt“ entfernt. Nur der Admin sieht diese Einträge.
- Von Hand abgewählte Ausgaben bleiben abgewählt. Die App schreibt nichts nach HQ.
- Planumsätze: Jede Ausgabe speichert die HQ-Planumsätze ihres Projekts. Ein Kunde mit Planumsatz gilt in den Filtern „Letzte Ausgabe nicht, früher schon“ und „Mindestens einmal in den letzten 5 Ausgaben“ als gebucht. Magazinverkauf zeigt „Geplant …“ je Kunde, Mein Tag „zusätzlich geplant …“. Der fakturierte Umsatz bleibt getrennt.
- Vorauswahl: Pro Magazin ist die nächste Ausgabe vorausgewählt, deren Anzeigenschluss noch nicht vorbei ist; ohne Termin die kleinste Ausgabe ohne Rechnungen. In der Ausgabenliste stehen „aktuell im Verkauf“ und, 14 Tage lang, „neu aus HQ“.
- Nachtlauf: Unter „Datenabgleich“ → „Nächtlicher HQ-Abgleich“ schaltet der Admin ihn ein. Google startet dann jede Nacht gegen 2 Uhr (Europe/Berlin) einen Änderungsabgleich. Erreicht der Nachtlauf etwa 40.000 Firebase-Lesezugriffe, pausiert er und setzt in der nächsten Nacht fort. Ein wegen eines Fehlers oder von Hand angehaltener Lauf wartet auf den Admin. „HQ-Sync fortsetzen“ setzt einen pausierten Nachtlauf sofort fort, dann ohne Grenze.
- Die Lesezugriffe werden in der App gezählt (eine Lesung je gelesenem Dokument, mindestens eine je Anfrage) und im Datenabgleich als „Firebase-Lesezugriffe dieses Laufs (geschätzt)“ angezeigt. Die Firebase-Konsole bleibt die verbindliche Zahl.
- Kennung `2026-12-01-r48`. Keine Script Properties von Hand. Die App legt `SALES_NIGHTLY_TRIGGER` beim Einschalten selbst an. Keine Bereitstellungseinstellungen; neue Google-Berechtigung nicht nötig (Trigger-Recht besteht schon für den Hintergrundlauf).

Hinweis zur Lesegrenze: Das Firebase-Tageskontingent setzt sich gegen 9 Uhr deutscher Zeit zurück. Ein Nachtlauf um 2 Uhr teilt sich das Kontingent also mit der Arbeit des Vortags ab 9 Uhr. Die 40.000 zählen nur den Nachtlauf selbst.

**Lokal geprüft:** neue Tests `sales-app/test-editions-auto.cjs` (13 Fälle: Aktivierung, Untergrenze, andere Vorlage, Namensmuster, neues Magazin, Umbenennung, vergebene Nummer, Löschung, Entscheidungen, Abwahl, Ersatzfilter, fehlende Vorlage, Vorauswahl, Nachtlauf mit Lesegrenze, manuelles Fortsetzen) und `sales-app/test-editions-browser.cjs` (Vorauswahl, Planumsatz, „Meine Änderungen“, Nachtlauf-Schalter). Gesamter Testlauf `npm test`.

### 01.12.2026 – Ausgaben-Automatik: Entscheidungen (noch nicht umgesetzt)

Nutzerwunsch: Neue Magazinausgaben, die in HQ angelegt werden, sollen automatisch in die App kommen und geordnet angezeigt werden. Die bisher von Hand importierten Ausgaben sollen dabei mit geordnet werden. Grundlage sind auch die Beschlüsse aus dem Brainstorming vom 16.10.2026: Filter „nicht in der vorherigen Ausgabe“ und „zuletzt gebuchte Magazine“, Kennzahlen pro Heft, Premium-Seiten-Matrix, Themenplanung über anderthalb Jahre und weniger doppelte Pflege in Excel.

Entscheidungen des Nutzers (01.12.2026):
1. Erkennung: HQ-Projektvorlage „Medienhaus“ und Projektname nach dem Muster „NAME Ausgabe #N“ (z. B. „BAMBERGER Ausgabe #7“). So heißen alle Ausgaben von Bamberger, Coburger, Lichtenfelser und Kronacher.
2. Jedes passende Projekt zählt, auch ein ganz neues Magazin ab seiner ersten Ausgabe.
3. Untergrenze: Pro Magazin ist die erste von Hand importierte Ausgabe auch die erste im System. Ältere Ausgaben werden nicht geholt.
4. 2026 ist abgeschlossen und abgerechnet: Alle Rechnungen werden mit importiert. Die Ausgaben für 2027 sind in HQ angelegt und werden ebenfalls importiert.
5. Als „gebucht“ zählen weiterhin Rechnungen und Gutschriften. Zusätzlich werden die HQ-Planumsätze des Projekts getrennt als „geplant“ gezeigt; ein Kunde mit Planumsatz gilt als gebucht.
6. Medienhaus-Projekte mit abweichendem Namen (Sonderheft, Tippfehler) erscheinen als Vorschlag unter „Meine Änderungen“ mit „Als Ausgabe übernehmen“ oder „Ignorieren“.
7. Wird ein Ausgaben-Projekt in HQ umbenannt oder gelöscht, folgt die App HQ und zeigt einen Hinweis unter „Meine Änderungen“. Ist die neue Nummer schon vergeben, gibt es eine Rückfrage.
8. Vorausgewählte Ausgabe im Magazinverkauf: automatisch pro Magazin die nächste Ausgabe, deren Anzeigenschluss noch nicht vorbei ist; ohne Termin die kleinste Nummer ohne Rechnungen.
9. Termine und Zielumsatz neuer Ausgaben werden weiter in der App gepflegt, nicht aus HQ übernommen.
10. Früher von Hand abgewählte Ausgaben bleiben abgewählt.
11. Der HQ-Abgleich startet jede Nacht um 2 Uhr automatisch. Grenze: Erreicht der Lauf 40.000 Firebase-Lesezugriffe, pausiert er bis zur nächsten Nacht, damit am Folgetag in der App gearbeitet werden kann.

Technischer Befund (lesend, ohne Änderungen): Der HQ-Abgleich spiegelt bereits alle HQ-Projekte nach Firebase. Die neuen Ausgaben lassen sich daraus ohne zusätzliche HQ-Abrufe erkennen. Die Projektvorlage (`projectTemplateId`) wird bisher aber nicht mitgespeichert und muss ergänzt werden. Die heutige Zuordnung erfolgt von Hand unter Verwaltung → „Magazine und Ausgaben“.

Stand: nur Entscheidungen festgehalten; Umsetzung, Veröffentlichung und Live-Test offen.

### 01.12.2026 – r47: Technische Hinweise nur mit Häkchen

Nutzerwunsch: Rein technische Einblendungen sollen normale Nutzer nicht mehr sehen. Bestimmten Nutzern kann man per Häkchen erlauben, sie zu sehen. Gemeint sind Hinweise wie Importzeitpunkte, „Stammdatenänderungen werden beim gemeinsamen HQ-Sync übertragen.“, „Von HQ nicht geliefert“, „Letzter vollständiger Historienimport …“ und „Alle importierten Kontakte und lokal angelegten Ansprechpartner“. Warnungen und Hinweise, bei denen man reagieren muss, bleiben für alle sichtbar.

Entscheidungen des Nutzers (01.12.2026):
1. Neues Recht pro Nutzer. Für den Admin ist es standardmäßig an und für sich selbst abschaltbar.
2. Platzhalter wie „Von HQ nicht geliefert“ heißen für normale Nutzer „Nicht hinterlegt“.
3. Die Seite „Datenabgleich“ bleibt unverändert. Sie ist ohnehin nur mit dem Recht „Datenabgleich ansehen“ sichtbar.
4. Rein technische Meldungen in der Statuszeile werden ausgeblendet. Bestätigungen, Hinweise und Fehler bleiben.

Umsetzung r47:
- Neues Recht `notes.technical` „Technische Hinweise anzeigen (Importzeiten, Speicherorte, Abgleich)“ in der Gruppe „Anzeige“ der Benutzerverwaltung. Neue und bestehende Nutzer haben es nicht. Der Admin hat es, bis er es für sich abwählt.
- Ohne das Recht ausgeblendet:
  - Kopfzeile: Versionskennung „Stand …“.
  - Statuszeile: „Firebase-Daten geladen.“. Weitere technische Ladehinweise werden durch neutrale Texte ersetzt, z. B. „Kundenakte aktualisiert.“ oder „Ansicht aktualisiert.“.
  - Seitenleiste unten „Lesedaten aus HQ …“ und Fußzeile „Apps Script · Firebase · HQ / HQ-Import …“.
  - Unterzeilen der Seitenköpfe: Kunden, Ansprechpartner, Kundenakte, Firma anlegen. Magazinverkauf und Buchungshistorie zeigen stattdessen nur den fachlichen Teil.
  - Kundenakte: „Letzter vollständiger Historienimport“, „… Einträge in Firebase“ (jetzt „… Einträge“), Zusatz „Noch nicht importierte Daten …“; die Schaltfläche „Aus Firebase neu laden“ heißt „Neu laden“.
  - Mein Tag: „Letzter Ausgabeimport“; die Schaltfläche heißt „Neu laden“.
  - Ansprechpartner: Hinweis zum Kundendetailimport.
  - Formulare: „Auswahllisten aus Firebase …“, „… beim HQ-Abgleich übertragen“, „HQ-Feld noch nicht geladen …“, „Ergänzungen gehen beim nächsten HQ-Abgleich nach HQ.“ (der Satz zur Admin-Freigabe bleibt).
  - Platzhalter „… nicht geliefert“ heißen „Nicht hinterlegt“.
- Unverändert: Datenabgleich, Aufträge und Testseiten, Verwaltung, alle Warnungen, Fehler, Löschhinweise und Aufforderungen.
- Kennung `2026-12-01-r47`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen. Das neue Häkchen setzt der Admin unter Verwaltung → Benutzer.

**Lokal geprüft:** neuer Test `sales-app/test-tech-browser.cjs` (Rechte-Standardwerte sowie dieselben Seiten mit und ohne Recht). Anmeldetest angepasst: Ein normaler Nutzer sieht „Neu laden“. Gesamter Testlauf `npm test` bestanden.

### 01.12.2026 – r46.1: Tippfehler am Namensanfang in der Kundensuche

Rückmeldung des Nutzers nach dem Live-Test von r46: Popup und Suche funktionieren. Ein Tippfehler am Namensanfang („Meintal“ statt „Maintal“) wird beim Anlegen erkannt, in der Suche aber nicht. Grund: In der Suche tippt man meist nur den Anfang eines Namens, und ein Namensanfang mit Tippfehler deckte r46 nicht ab.

Umsetzung r46.1:
- Nur in der Kundensuche wird der eingegebene Text zusätzlich mit dem gleich langen Anfang des Namens und jedes weiteren Worts verglichen. Toleriert werden etwa 20 % Abweichung, ab 5 Zeichen Eingabe. Beispiele: „Meintal“ → „Maintal Betten“, „Beten“ → „Maintal Betten“, „Waldemr Grosch“ → „… Waldemar Grosch …“.
- Beim Anlegen bleibt es wie in r46: Ein kurzer Namensanfang allein löst kein Popup aus.
- Die Vorschläge erscheinen weiterhin nur, wenn kein Kunde genau passt.
- Kennung `2026-12-01-r46.1`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

**Lokal geprüft:** `sales-app/test-similar-browser.cjs` um diese Fälle ergänzt; gesamter Testlauf `npm test`.

### 01.12.2026 – r46: Ähnliche Kunden beim Anlegen und in der Suche

Nutzerwunsch: Beim Anlegen eines neuen Kunden soll im Hintergrund geprüft werden, ob es schon ähnlich geschriebene Kunden gibt. Wenn ja, fragt ein kleines Popup „Meinst du diesen Kunden?“, und ein Klick führt zur Kundenseite. So sollen Doppelanlagen vermieden werden (Beispiel: Suche nach „Maintalb“ findet „Maintal Betten“ nicht). In der Kundensuche sollen ähnliche Namen vorgeschlagen werden, wenn kein Name genau passt. Für den Nutzer darf keine Verzögerung spürbar sein.

Entscheidungen des Nutzers (01.12.2026):
1. Das Popup erscheint beim Verlassen des Namensfelds. Beim Speichern wird nochmals gefragt, solange die Frage nicht beantwortet ist.
2. Mittlere Schwelle: etwa 80 % Übereinstimmung, höchstens 3 Vorschläge.
3. Klick auf einen vorgeschlagenen Kunden: zuerst die bekannte Frage „Ungespeicherte Eingaben verwerfen?“, danach die Kundenseite.
4. Nur bei der Neuanlage, nicht beim Umbenennen bestehender Kunden.

Umsetzung r46:
- Neue Datei `sales-app/SalesSimilar.js`. Der Vergleich läuft im Browser gegen die Kundennamenliste, die auch die Kundenseite nutzt. Beim Öffnen von „Firma hinzufügen“ wird sie still nachgeladen. Es gibt keine Anfrage an Google und keine Wartezeit (rund 3000 Namen in wenigen Millisekunden).
- Vergleichsregeln: Groß- und Kleinschreibung, Umlaute (ä = ae), Leerzeichen, Satzzeichen und Rechtsformen (GmbH, & Co. KG, e.K. …) werden ignoriert. Tippfehler werden bis etwa 20 % des Namens erkannt, ebenso vertauschte Wortreihenfolge und Namensanfänge bzw. Namensteile, die mindestens 60 % des Namens ausmachen. Ein allgemeines Wort allein (z. B. „Autohaus“) löst nichts aus.
- Popup mit bis zu 3 Kunden. Ein Klick fragt nach den ungespeicherten Eingaben und öffnet dann die Kundenseite. Mit „Nein, neuen Kunden anlegen“ wird das Formular normal weitergeführt; die Frage kommt für diesen Namen nicht noch einmal. Escape schließt das Popup ohne zu speichern.
- Kundensuche: Zuerst wie bisher genaue Treffer. Gibt es keinen, erscheint „Kein Kunde enthält genau … Meintest du:“ mit bis zu 5 ähnlichen Kunden.
- Kennung `2026-12-01-r46`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen, keine neue Google-Berechtigung, keine Änderung am Server-Code.

**Lokal geprüft:** neuer Test `sales-app/test-similar-browser.cjs` (Vergleichsregeln, Geschwindigkeit, Popup beim Verlassen des Felds und beim Speichern, Escape, Rückfrage vor dem Verlassen, leeres Formular danach, normales Speichern ohne Popup, Suchvorschläge). Gesamter Testlauf `npm test` bestanden.

**Live-Ergebnis r45 (vom Nutzer gemeldet, 01.12.2026):** Der erste HQ-Abgleich hat 106 Kunden außerhalb des Subsystems „Markatus“ ausgeblendet. Der Nutzer hat das Ergebnis bestätigt.

### 01.12.2026 – r45: Nur Kunden aus dem HQ-Subsystem „Markatus“

Nutzermeldung: In der App erscheinen Kunden, die in HQ längst gelöscht sind, z. B. ein früherer Doppelkunde (HQ-Kennung 63920) neben dem richtigen Kunden (HQ-Kennung 61157).

Befund (lesend in Firebase, ohne Änderungen):
- Der Doppelkunde kam am 16.10.2026 mit dem ersten Vollimport aus der HQ-Kundenliste. HQ meldete am 26.11. 3209 Kunden, ebenso viele wie Firebase. Die Löschprüfung (Zahlenvergleich, dann Einzelprüfung) hatte also keinen Anlass.
- Der Nutzer fand den Kunden in HQ im Subsystem „Master“. Früher gab es drei Subsysteme, die inzwischen zusammengeführt sind. Gearbeitet wird nur noch im Subsystem „Markatus“; dort taucht der Kunde nicht auf. Die HQ-Schnittstelle liefert alle Subsysteme.
- In Firebase fehlte die Subsystem-Angabe bei fast allen Kunden: Nur seit etwa Mitte November geänderte oder neue Kunden haben sie.

Entscheidungen des Nutzers (01.12.2026):
1. In der App bleiben nur Kunden, die (auch) im Subsystem „Markatus“ sind. Kunden nur in Master, Markatus Motion Pictures oder Markatus Social Media fallen weg.
2. Nur aus der App entfernen, HQ bleibt unverändert.
3. Ansprechpartner, Projekte, Belege und Kontakthistorie dieser Kunden verschwinden ebenfalls aus der App.
4. Neue Kunden aus der App bekommen immer „Markatus“; das Feld „HQ-Unternehmensbereich“ entfällt im Formular.

Umsetzung r45:
- Neuer Abschnitt im HQ-Abgleich: Der erste Änderungsabgleich nach r45 prüft einmalig alle HQ-Unternehmen nur auf ihre Subsysteme (etwa 17 HQ-Seiten). Danach wertet jeder Abgleich die Subsysteme der gelesenen geänderten Kunden aus.
- Liste der ausgeblendeten Kunden in `sales_meta/company_scope`. Für neu ausgeblendete Kunden werden Kundenakte, Verzeichniseintrag und Kommunikationsdokument entfernt (höchstens 150 Kunden je Abschnitt), Namens- und Filterlisten bereinigt und offene App-Aufträge mit Hinweis gestoppt. Ausgaben mit Rechnungen dieser Kunden werden ohne sie neu berechnet.
- Alle Listen (Kunden, Ansprechpartner, Magazinverkauf, Buchungshistorie, Wiedervorlagen) blenden diese Kunden aus. Kommt ein Kunde in HQ wieder zu „Markatus“, erscheint er beim nächsten Abgleich wieder.
- Die HQ-Rohdaten in Firebase bleiben vollständig, damit Gesamtzahlen und die Löschprüfung gegen HQ unverändert funktionieren.
- Schutz: Meldet HQ keinen einzigen Kunden in „Markatus“, wird nichts ausgeblendet. Kunden, für die HQ keine Subsysteme liefert, bleiben sichtbar.
- Kundenformular: Feld „HQ-Unternehmensbereich“ entfällt. Neuanlagen erhalten immer „Markatus“; beim Bearbeiten bleibt das Subsystem unverändert.
- Der Datenabgleich meldet unter „Subsystem „Markatus““, wie viele Kunden ausgeblendet, wieder eingeblendet oder offene Aufträge gestoppt wurden.
- Kennung `2026-12-01-r45`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen, keine neue Google-Berechtigung.

Wie viele Kunden betroffen sind, zeigt erst der erste Abgleich nach der Veröffentlichung.

**Lokal geprüft:** neue Datei `sales-app/test-scope.cjs` (Erstimport, Umstellung bestehender Daten mit einmaliger Prüfung, Wiedereinblenden, Schutzfälle). Bestehende Tests an das gewünschte Verhalten angepasst: Formular ohne Unternehmensbereich, Bearbeiten ändert kein Subsystem, Testdaten-Subsystem heißt „Markatus“, Delta-Test erlaubt die einmalige Subsystem-Prüfung, Namensindex-Bootstrap +1 Lesevorgang. `npm test` vollständig bestanden.

### 01.12.2026 – r44.1: Feedback als erledigt markieren

Nutzerwunsch vom 01.12.2026 nach erfolgreichem Live-Test von r44 („funktioniert super“): Feedback soll sich in der Verwaltung auf „erledigt“ stellen lassen. Erledigtes Feedback erscheint nicht mehr in der normalen Liste, sondern in einem eigenen aufklappbaren Bereich „Abgeschlossenes Feedback“.

Umsetzung r44.1:
- Verwaltung → Feedback: aufklappbar „Offenes Feedback (Anzahl)“ und daneben eigenständig aufklappbar „Abgeschlossenes Feedback (Anzahl)“. Beide werden erst beim Aufklappen aus Firebase gelesen.
- Jeder offene Eintrag hat „Als erledigt markieren“, jeder erledigte „Wieder öffnen“. Erledigte Einträge zeigen „Erledigt am … von …“.
- Markieren darf, wer auch die Empfänger ändern darf (`settings.edit`). Mit `settings.read` sieht man beide Listen ohne Knöpfe. Diese Zuordnung ist eine vorläufige Annahme; der Nutzer hat sie nicht ausdrücklich festgelegt.
- Der Status steht in der Liste `sales_meta/feedback` und im Archivdokument `sales_feedback/<id>` (1 Lese- und 2 Schreibvorgänge je Klick).
- Ist die Liste voll (100 Einträge), fallen zuerst die ältesten erledigten Einträge heraus; offene bleiben so lange wie möglich. Alle Einträge bleiben im Archiv.
- Kennung `2026-12-01-r44.1`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen, keine neue Google-Berechtigung.

**Lokal geprüft:** neue Fälle in `sales-app/test-feedback.cjs` (Rechte, Archiv, wiederholter Klick, Wieder öffnen, unbekannter Eintrag, Kürzung der vollen Liste) und `sales-app/test-navigation-browser.cjs` (erledigt → Abgeschlossenes Feedback → Wieder öffnen).

### 01.12.2026 – r44: Zurück-Button des Browsers und Feedback-Button

Nutzerwünsche vom 01.12.2026:
- Der „Zurück“-Button des Browsers soll in der App auf die vorherige Seite führen, auch innerhalb eines Bereichs (z. B. Kundenliste → Kundenakte → Zurück → Kundenliste).
- Ein dauerhaft sichtbarer Feedback-Button oben rechts öffnet ein kleines Fenster. Dort beschreibt man kurz, was passiert ist, und schickt es ab oder bricht ab. Danach geht die Arbeit unverändert weiter.

Entscheidungen des Nutzers (Antworten auf Rückfragen vom 01.12.2026):
1. Zurück auch innerhalb der Bereiche, nicht nur zwischen den Menüpunkten.
2. Ungespeicherte Eingaben: vor dem Verlassen nachfragen.
3. Mehrere Empfängeradressen möglich; festlegen darf, wer „Ausgabeziele und Termine ändern“ (`settings.edit`, fachliche Verwaltung) hat.
4. Feedback-Button nur in der App, nicht auf der Anmeldeseite.
5. Mitgeschickt werden: Absender, Zeitpunkt, App-Version, aktuelle Seite, die letzten Seiten, die letzten Klicks (Beschriftung), letzte Fehlermeldungen, Browser und Bildschirmgröße.
6. Kundendaten (z. B. Kundenname der offenen Kundenakte) dürfen in die Mail.
7. Absender ist das Bereitstellerkonto; „Antworten an“ ist die Person, die das Feedback schickt.
8. Feedback zusätzlich in der App speichern, aufklappbar in der Verwaltung.
9. Kein Screenshot.

Umsetzung r44:
- **Zurück/Vor:** Jeder Seitenwechsel schreibt über `google.script.history` einen Eintrag in den Browserverlauf, auch Kundenakte, Stammdaten-Bearbeitung, Schreibauftrag und nicht zugeordnete Belege. Zurück und Vor öffnen die frühere Seite, ohne neue Einträge zu erzeugen. Die Adresse erhält einen Zusatz wie `#customers` oder `#company=101`; Neuladen und Lesezeichen öffnen dieselbe Seite (nach der Anmeldung).
- **Rückfrage:** Hat man auf der aktuellen Seite in ein Formular getippt und noch nicht gespeichert, fragt die App „Ungespeicherte Eingaben verwerfen?“ mit „Auf der Seite bleiben“ oder „Verwerfen und Seite verlassen“. Suchfelder lösen keine Rückfrage aus.
- **Feedback-Button:** oben rechts, fest sichtbar, nur nach der Anmeldung. Das Fenster liegt außerhalb des neu gezeichneten App-Bereichs; die Seite darunter bleibt unverändert. „Abbrechen“ verwirft den Text, ein Fehler beim Senden behält ihn. Nach dem Senden erscheint kurz „Danke! Dein Feedback wurde gesendet.“
- **Speicherung:** Jedes Feedback als eigenes Dokument `sales_feedback/<id>` plus Liste der letzten 100 Einträge in `sales_meta/feedback` (1 Lese- und 2 Schreibvorgänge je Feedback). Eine wiederholte Anfrage nach verlorener Antwort sendet keine zweite Mail.
- **E-Mail:** an alle hinterlegten Empfänger über `MailApp`, Betreff „[Sales Markatus] Feedback von … · Seite“. Ohne Empfänger oder bei Versandfehler wird das Feedback trotzdem gespeichert, der Status steht in der Liste.
- **Verwaltung:** neuer Bereich „Feedback“ mit Empfängerfeld (eine Adresse pro Zeile, höchstens 10) und aufklappbarer Liste „Eingegangenes Feedback“. Die Liste wird erst beim Aufklappen aus Firebase gelesen. Ansehen mit `settings.read`, Empfänger ändern mit `settings.edit`.
- Kennung `2026-12-01-r44`.

**Neue Einstellungen:**
- Neue Google-Berechtigung `script.send_mail` in `appsscript.json` (E-Mail senden). **Das Bereitstellerkonto muss sie nach der Veröffentlichung einmal im Apps-Script-Editor bestätigen** (Funktion `authorizeSalesFeedbackMail` ausführen). Bis dahin kann Google die Web-App für alle Nutzer mit „Autorisierung erforderlich“ sperren.
- Neue Script Property `SALES_FEEDBACK_EMAILS`. Sie wird von der App selbst über die Verwaltung gesetzt, nicht von Hand. Ausführung und Zugriff der Bereitstellung bleiben unverändert.

**Lokal geprüft:** `sales-app/test-feedback.cjs` (Versand, Wiederholung, fehlende Empfänger, Mailfehler, Größenbegrenzung, 100er-Liste, Rechte, kein Aufruf am Anmeldeschutz vorbei) und `sales-app/test-navigation-browser.cjs` (Zurück/Vor, Rückfrage bei ungespeicherter Eingabe, Lesezeichen-Adresse, Feedback-Fenster, Mailinhalt, Liste in der Verwaltung). Gefunden und behoben: Auf der Kundenakte im Handyformat lag der Feedback-Button über „Helle Ansicht“. `test-auth-browser.cjs` prüft jetzt alle Adresswechsel statt nur des letzten. `npm test` vollständig bestanden.

### 26.11.2026 – r43.1: Admin schaltet „ohne Admin-Freigabe ändern“ für sich selbst

Nutzermeldung: In der Verwaltung ließ sich beim eigenen Admin-Konto das Häkchen „Vorhandene Firmen- und Kontaktdaten ohne Admin-Freigabe ändern“ nicht setzen. Alle Rechte des Admins waren gesperrt, weil der Admin jedes Recht automatisch hat.

Umsetzung r43.1:
- Dieses Recht ist beim Admin-Konto jetzt schaltbar. Alle anderen Rechte bleiben für den Admin fest eingeschaltet, und das Konto bleibt aktiv.
- Voreinstellung für den Admin: eingeschaltet, wie in r43.
- Ohne Häkchen warten Admin-Änderungen vorhandener Werte auf eine Freigabe. Der Admin gibt sie selbst unter „Meine Änderungen“ frei.
- Die Einstellung gilt ab der nächsten Aktion. Der Admin wird dabei nicht abgemeldet, weil jeder Aufruf die aktuellen Rechte liest.
- Vor dem Schreiben in HQ wird auch beim Admin die gespeicherte Einstellung geprüft.
- Kennung `2026-11-26-r43.1`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

**Lokal geprüft:** neuer Fall in `sales-app/test-auth.cjs`: Der Admin schaltet das Recht aus und wieder ein. Andere Rechte und die Sitzung bleiben erhalten, eine veraltete Fassung wird abgewiesen, ein anderer Benutzer darf es nicht ändern. `npm test` vollständig bestanden.

### 26.11.2026 – r43: Mehrfach ändern vor dem Abgleich, Recht „ohne Freigabe ändern“, Admin-Freigabe unter „Meine Änderungen“

Nutzermeldungen:
- Nach einer gespeicherten Änderung an Kundendaten ließ sich derselbe Kunde vor dem nächsten HQ-Abgleich nicht erneut ändern: „Für diesen Kunden sind Stammdatenänderungen offen. Bitte zuerst den HQ-Abgleich abschließen.“
- Eine Änderung mit dem Admin-Konto wartete auf eine Admin-Freigabe. Unter „Meine Änderungen“ ließ sie sich nicht freigeben.

Entscheidung des Nutzers: Alles, was in der App geändert wird, ist sofort sichtbar und erneut änderbar. Der Abgleich überträgt den Stand zum Zeitpunkt des Abgleichs, egal wie oft der Wert vorher geändert wurde. Einzelne Benutzer dürfen vorhandene Werte ohne Admin-Freigabe ändern.

Umsetzung r43:
- Eine weitere Änderung an denselben Daten (Firma, Adresse, Firmenart, Zuständigkeiten, Ansprechpartner) wird in den offenen Auftrag eingerechnet, solange HQ für ihn noch nicht beschrieben wurde. Je Datenbereich gibt es weiter höchstens einen Auftrag; HQ erhält einmal den letzten Stand. Als Vergleichswert bleibt der HQ-Stand vor der ersten Änderung.
- Wird ein Wert in der App auf den HQ-Stand zurückgesetzt, entfällt er im Auftrag. Bleibt nichts übrig, wird der Auftrag ohne HQ-Zugriff abgeschlossen.
- Formulare starten mit den Werten, die die App anzeigt, also einschließlich offener Änderungen.
- Gesperrt bleibt nur ein Auftrag, der gerade übertragen wird, dessen Ausgang unklar ist oder der im Datenabgleich als Konflikt geklärt werden muss. Die Meldung sagt das.
- Neues Recht „Vorhandene Firmen- und Kontaktdaten ohne Admin-Freigabe ändern“ (`changes.direct`) in der Benutzerverwaltung. Der Admin hat es immer. Vor dem Schreiben in HQ wird es erneut geprüft; ist es inzwischen entzogen, geht die Änderung zur Admin-Freigabe.
- Benötigt die zusammengeführte Änderung eine Freigabe, wartet sie wieder auf den Admin, mit neuer Antragsfassung und erhaltenem Verlauf.
- Freigegebene Änderungen und Änderungen mit dem neuen Recht sind sofort in der App sichtbar, nicht erst nach dem Abgleich.
- Der Admin sieht unter „Meine Änderungen“ eigene Anträge und alle wartenden Anträge, mit bisherigem und vorgeschlagenem Wert, und entscheidet dort mit „Neuen Wert übernehmen“ oder „Alten Wert behalten“.
- Veröffentlichungsskript: Google meldet die Umstellung der Bereitstellung manchmal verzögert. Das Skript prüft bis zu etwa 2 Minuten lang alle 15 Sekunden. `release:recover` schließt eine bei `deployment-updated` unterbrochene Veröffentlichung ohne erneuten Upload ab.
- Kennung `2026-11-26-r43`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen. Bestehende Benutzer erhalten das neue Recht nicht automatisch.

**Lokal geprüft:** neue Fälle in `sales-app/test-business.cjs`: drei Änderungen am selben Ansprechpartner mit nur einem HQ-Schreibvorgang, Zurücknehmen ohne HQ-Zugriff, zweimal gespeichertes Kundenformular, erneute Freigabe nach Zusammenführung, Admin-Entscheidung unter „Meine Änderungen“, entzogenes Recht, gesperrter Konfliktfall. In `scripts/test-release.cjs` die verzögerte Google-Umstellung. Ältere Freigabetests laufen als Benutzer ohne das neue Recht.

### 26.11.2026 – r42.3: Wiederholung bei erschöpftem Kontingent, Notiz zu App-Firma, eigene Felder

Nutzermeldung zum dritten Abgleich mit r42.2: Er wurde am Vorabend gestartet, lief über die Kontingentgrenze und war am 26.11. um 09:31 fertig. 90 Abschnitte. Kennzeichnung: 22.544 von 30.400, in diesem Abgleich 6.544, 213 von 390 Gruppen fertig. Offene Punkte:
- Kundengruppe 19 „dreimal ohne Abschluss beendet“.
- Kundengruppe 13 „Firestore-Schutz für den Sammelimport fehlt“.
- Ansprechpartner-Übertragung „Eigene Felder stimmen nicht überein“.
- Kommunikationsnotiz „Kundendetails zuerst über den HQ-Sync importieren“.

Live-Test des Nutzers: Eine App-Neuanlage mit Ansprechpartner kam vollständig in HQ an; die Notiz dazu nicht. Eine HQ-Neuanlage mit Ansprechpartner kam vollständig in der App an. Die Wiedervorlage blieb wie vorgesehen nur in Firebase (Entscheidung r38).

Ursachen und Korrekturen r42.3:
- **Gruppe 13:** Die anonyme Schutzprüfung der Rohdaten-Sammlungen bekam bei erschöpftem Kontingent HTTP 429 statt 401/403. Das wurde als fehlender Schutz gewertet und der Abschnitt übersprungen. Jetzt gelten 429 und 5xx als vorübergehend; der Abschnitt wartet und wiederholt.
- **Gruppe 19:** Scheiterte eine Ausführung schon beim Lesen des Laufs am Kontingent, ging die Zuordnung der Wiederholung verloren. Die nächste Ausführung zählte das als abgebrochene Ausführung; nach drei solchen Fällen wurde der Abschnitt übersprungen. Jetzt zählen geplante Wiederholungen nicht mehr als Abbruch.
- **Notiz zur App-Firma:** Notizen setzten eine bereits importierte Kundenakte voraus. Bei einer im selben Abgleich angelegten App-Firma gab es die noch nicht. Jetzt genügt die in HQ bestätigte eigene Anlage der App.
- **Eigene Felder:** HQ kann denselben Wert in anderer Form zurückgeben, etwa ein Datum mit Zeitzone, eine Auswahlliste als Text oder Text mit anderen Zeilenenden. Verglichen wird jetzt die Bedeutung. Die Meldung nennt die abweichenden Felder. Welches Feld im Live-Test abwich, ist nicht belegt; der Auftrag prüft beim nächsten Abgleich nur lesend erneut.
- Übersprungene Gruppen und offene Aufträge holt der nächste Abgleich nach; es ist nichts neu anzulegen.
- Kennung `2026-11-26-r42.3`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

**Lokal geprüft:** neue Fälle in `test-sales-bulk.cjs` für Schutzprüfung bei 429/503, Zählung abgebrochener Ausführungen, Notiz zur App-Firma und Vergleich eigener Felder. `npm test` vollständig bestanden.


### 25.11.2026 – r42.2: Projektgruppen einzeln fertig kennzeichnen, Zusatzlesen begrenzen

Nutzermeldung zum zweiten Abgleich mit r42.1: etwa 33.900 Lese- und 14.000 Schreibvorgänge, 118 Abschnitte. Hinweis im Lauf: 30.400 Rohdaten gezählt, 16.000 gekennzeichnet (in diesem Abgleich 12.000, also die volle Grenze), 99 von 390 Gruppen fertig.

Einordnung: Die Kennzeichnung arbeitete wie vorgesehen. Die Lesevorgänge blieben hoch, weil die Änderungen erneut rund 100 Gruppen berührten und die meisten davon noch nicht fertig gekennzeichnet waren. Grob kostet eine Kundengruppe ohne Kennzeichen etwa 400 und eine Projektgruppe etwa 200 Lesevorgänge.

Gefundene Schwachstelle in r42/r42.1: Projektgruppen (Projekte, Belege, Planumsätze) galten erst als fertig, wenn die ganze Datenart gekennzeichnet war. Planumsätze werden aber nie nach Firmengruppen gelesen. Sie wären nur über den Zusatzschritt fertig geworden, und der entfällt bei großen Abgleichen. Projektgruppen wären dadurch womöglich dauerhaft vollständig gelesen worden. Außerdem war der Zusatzschritt nur bei den Schreib-, nicht bei den Lesevorgängen begrenzt.

Umsetzung r42.2:
- Jede Projektgruppe wird jetzt einzeln als fertig gekennzeichnet (`pdone` in `sales_meta/bulk.keyTags`), sobald ein Abgleich sie ohnehin liest und alle ihre Datensätze Kennungen tragen. Danach liest der Abgleich dort nur noch die geänderten Projekte.
- Der Zusatzschritt für noch unberührte Gruppen ist jetzt auch bei den Lesevorgängen auf 4.000 je Abgleich begrenzt.
- Kennung `2026-11-25-r42.2`. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.

Gemessen in `sales-app/test-performance.cjs` (synthetisch): Planumsätze ändern sich in 30 Projektgruppen. Der erste Abgleich liest 2.465 Projekt-Rohdaten und kennzeichnet die Gruppen; ändern sich dieselben Gruppen erneut, sind es nur noch 300. Ein eigener Fall prüft, dass der Zusatzschritt bei der Lesegrenze anhält, auch wenn nichts mehr zu schreiben ist.

Erwartung live: Rund 14.400 Rohdaten sind noch ohne Kennung. Der nächste Abgleich kennzeichnet bis zu 12.000 davon, der übernächste den Rest. Bis dahin bleiben Abgleiche mit vielen Änderungen lese-intensiv; danach kosten geänderte Gruppen nur noch wenige Lesevorgänge. Während dieser Phase höchstens einen HQ-Abgleich pro Tag starten, weil die Kennzeichnung bis zu 12.000 der 20.000 täglichen Schreibvorgänge nutzt.

Nutzerentscheidung vom 25.11.2026: Planumsätze bleiben in der App. Sie werden weiter aus HQ geladen und bei offenen Projekten in der Kundenakte mit Termin und Betrag angezeigt (Wunsch vom 24.09.2026). Nach Abschluss der Kennzeichnung kosten sie je Abgleich nur noch wenige Firebase-Zugriffe; die rund 3.300 Zugriffe für ihre Kennzeichnung fallen einmalig an.


### 24.11.2026 – r42.1: Gelesene Gruppen sofort vollständig kennzeichnen

Nutzermeldung: Der erste Abgleich mit r40 bis r42 (Apps-Script-Version 70) verbrauchte etwa 39.000 Lese- und 6.600 Schreibvorgänge. Bisher waren es rund 3.000 je Abgleich. Das Spark-Tageslimit liegt bei 50.000 Lesevorgängen.

Ursache aus dem Laufbericht (124 Abschnitte, Änderungen in allen sechs Datenarten, 46 im Bestandsabgleich bereinigte Abweichungen) und dem Code:
- Die Änderungen und Bereinigungen verteilten sich auf grob 95 Kunden- und Projektgruppen.
- Noch nicht gekennzeichnete Gruppen liest der Abgleich vollständig, wie vor r42 (etwa 400 bzw. 200 Lesevorgänge je Gruppe).
- Die rund 3.000 von früher galten für Abgleiche mit wenigen geänderten Gruppen.
- Fehler in r42: Die mitlaufende Kennzeichnung durfte nur 4.000 Datensätze schreiben. Der Großteil der ohnehin vollständig gelesenen Gruppen blieb deshalb ungekennzeichnet und wäre beim nächsten Mal erneut ganz gelesen worden.
- Weil das Budget aufgebraucht war, legte der Lauf außerdem keinen eigenen Kennzeichnungsabschnitt an. Damit fehlten Zählung und Hinweis.

Umsetzung r42.1:
- Gruppen, die ein Abgleich ohnehin liest, werden sofort vollständig gekennzeichnet, bis zu 12.000 Feldschreibvorgänge je Abgleich (unter dem Spark-Limit von 20.000 je Tag).
- Gruppen, die niemand berührt hat, werden nur noch zusätzlich gelesen und gekennzeichnet, solange der Abgleich weniger als 4.000 Kennzeichnungen geschrieben hat. Nach einem großen Abgleich kommen also keine zusätzlichen Lesevorgänge dazu.
- Zählung und Hinweis „Einmalige Nachkennzeichnung der Rohdaten“ stehen jetzt am Ende jedes Abgleichs, bis alles gekennzeichnet ist. Der Hinweis zeigt die gezählten Rohdaten, die gekennzeichnete Menge und die fertigen Gruppen (von 390). Eine fehlgeschlagene Zählung hält den Abgleich nicht an.
- Kennung `2026-11-24-r42.1`.

Gemessen in `sales-app/test-performance.cjs` (synthetisch, 30 berührte Gruppen ohne Kennzeichen): Der erste Abgleich kennzeichnet alle 1.770 Datensätze dieser Gruppen und liest dafür nichts zusätzlich. Ändern sich dieselben Gruppen erneut, sinken die Rohdaten-Lesevorgänge von 1.877 auf 250.

Erwartung live: Ein Abgleich mit so vielen Änderungen wie am 24.11. kostet beim nächsten Mal noch einmal ähnlich viele Lesevorgänge, weil die Gruppen noch nicht gekennzeichnet sind. Dazu kommen bis zu etwa 12.000 Schreibvorgänge für die Kennzeichnung. Danach sinkt der Verbrauch je geänderter Gruppe auf wenige Lesevorgänge. Keine Script Properties von Hand, keine Bereitstellungseinstellungen.


### 24.11.2026 – r42: Datensparender HQ-Abgleich (Kundenakten gezielt, nur offene Aufträge)

Auftrag aus der r40-Datenverbrauchsanalyse: Die zwei größten Firebase-Verbraucher des zentralen HQ-Abgleichs senken. Der Nutzer wünscht ausdrücklich einen möglichst datensparenden Abgleich.

Umsetzung 1 – Kundenakten und Projektübersichten: Jeder Firebase-Rohdatensatz trägt jetzt zusätzlich Firmen- und Projektkennung (`companyKey`, `projectKey`). Sie wird bei jedem Schreiben gesetzt. Ein Änderungsabgleich liest danach nur noch die Rohdaten der geänderten Firmen und Projekte (Abfrage mit bis zu 30 Kennungen je Anfrage) statt der ganzen Gruppe (1/64 des Bestands). Bereits gespeicherte Rohdaten werden einmalig nachgekennzeichnet, Gruppe für Gruppe. Dabei werden nur die zwei Kennfelder geschrieben, der Inhalt bleibt unverändert. Pro Abgleich höchstens 4.000 Schreibvorgänge, damit das Spark-Tageskontingent (20.000 Schreib-, 50.000 Lesevorgänge) frei bleibt. Gruppen, die ein Abgleich ohnehin vollständig liest, werden dabei gleich mit gekennzeichnet. Solange eine Gruppe noch nicht vollständig gekennzeichnet ist, gilt für sie die bisherige Gruppenabfrage. Der Fortschritt steht in `sales_meta/bulk` (`keyTags`). Auch die Löschprüfung einer Kundenakte nutzt die Kennung.

Kosten der einmaligen Nachkennzeichnung: Je gespeichertem Rohdatensatz ein Lese- und ein Schreibvorgang. Der erste Abgleich nach der Veröffentlichung zählt die Rohdaten vorher per Zählabfrage (etwa ein Lesevorgang je 1.000 Datensätze). Er zeigt die gemessene Zahl unter „Automatisch behoben“ als „Einmalige Nachkennzeichnung der Rohdaten“. Schätzung aus den dokumentierten Beständen (rund 3.190 Firmen, 3.990 Ansprechpartner, 9.100 Historieneinträge, 9.800 Projekte und Belege, dazu Planumsätze): etwa 26.000 bis 30.000 Schreib- und ebenso viele Lesevorgänge, einmalig, verteilt auf etwa 7 bis 8 Abgleiche. Die genaue Zahl liefert die Zählung im ersten Abgleich. Eine Live-Zählung vorab war in dieser Sitzung nicht freigegeben.

Umsetzung 2 – App-Aufträge: Jeder Auftrag trägt das Suchfeld `jobActive`. Es steht auf 1, solange der Auftrag offen ist (nicht „synced“/„canceled“) oder ein Änderungsantrag für „Meine Änderungen“ ist. Es wird zusammen mit dem Auftrag geschrieben. „Meine Änderungen“, der Start des HQ-Abgleichs, die Löschprüfungen für Kunden und die Ansichten „Kontakte“ und „Test“ lesen nur noch diese Aufträge. Die Ansichten lesen zusätzlich den Anlageauftrag jeder App-Firma. Abgeschlossene Aufträge bleiben unverändert als Nachweis gespeichert; nichts wird gelöscht oder verschoben. Einmalige Umstellung beim ersten Aufruf: ein vollständiges Lesen aller Aufträge wie bisher und ein Schreibvorgang je offenem Auftrag. Danach wird sie in der Script Property `SALES_JOBS_ACTIVE_INDEX` vermerkt, die die App selbst anlegt. Weiter vollständig gelesen werden nur die seltene Spiegelung einer HQ-Löschung (sucht auch abgeschlossene Anlageaufträge) und der einmalige Aufbau des Historienindex.

Gemessen in `sales-app/test-performance.cjs` (synthetisch, 640 Firmen in allen 64 Gruppen, 4.483 Rohdaten): 30 geänderte Firmen in 30 Gruppen lesen vorher 1.880 und nachher 290 Rohdaten-Dokumente. Der ganze Abgleich sinkt von 2.378 auf 518 Lesevorgänge, also etwa 78 % weniger. Die Nachkennzeichnung dieses Bestands kostete einmalig 4.453 Schreibvorgänge. Offene Aufträge bei 305 gespeicherten Aufträgen: vorher 305, nachher 4 Lesevorgänge. Die einmalige Umstellung kostete 4 Schreibvorgänge. Im echten Bestand ist die Ersparnis je geänderter Gruppe größer, weil eine Gruppe dort mehrere hundert Rohdaten umfasst.

**Lokal vorbereitet und geprüft:** `npm test` vollständig bestanden, darunter die neuen Messfälle. Noch nicht nach Google veröffentlicht, nicht live getestet. Keine neuen Script Properties von Hand und keine Bereitstellungseinstellungen (`SALES_JOBS_ACTIVE_INDEX` setzt die App selbst). Firestore legt die Einzelfeld-Indizes für `companyKey`, `projectKey` und `jobActive` automatisch an.


### 24.11.2026 – r41: Einzelne Ansprechpartner aus der App in HQ löschen

Nutzerauftrag vom 24.11.2026: Die nach r40 noch offenen Punkte sofort umsetzen. Das Löschen einzelner Ansprechpartner aus der App nach HQ gab es bisher nicht (nur Kundenlöschung samt Ansprechpartnern). Der zweite offene Punkt, die Senkung der Firebase-Lesezugriffe im HQ-Abgleich, läuft als eigene Arbeitssitzung im selben Projektordner und erhält eine eigene Versionskennung.

Umsetzung nach dem Muster der Kundenlöschung: Antrag mit Pflichtgrund in der Kundenakte, Freigabe nur durch den Admin mit zweitem Bestätigungsklick, Ausführung ausschließlich im zentralen HQ-Abgleich. Vor dem Löschen wird der Ansprechpartner in HQ gelesen (gehört er noch zur Firma?), danach wird die Löschung per Einzelabruf und exakt leerer HQ-Liste bestätigt. Erst dann werden Kundenakte, Verzeichnis, App-Kontaktkopie, Rohdaten und Bestandszähler in Firebase angepasst, damit keine Mengenabweichung entsteht. Kontakthistorie, Projekte und Belege bleiben. Nur Ansprechpartner, die bereits in HQ sind, erhalten die Schaltfläche. Kennung `2026-11-24-r41`.

**Lokal vorbereitet und geprüft:** alle Prüfdateien bestanden, darunter neue Fälle für Antrag, Sperren, Freigabe, HQ-Löschung mit Bestätigung, HQ-Ablehnung, Wiederholung, bereits in HQ gelöschte und verschobene Ansprechpartner sowie eine Browserprüfung. Veröffentlichung und Live-Test folgen getrennt.


### 24.11.2026 – r40: Bestand zwischen HQ und Firebase vollständig angleichen

Nutzermeldung nach dem r39-Abgleich: unklarer Historieneintrag, HQ-Löschabgleich HTTP 500 für Unternehmen und Ansprechpartner, Ausgabenprüfung und Mengenabweichungen (Unternehmen +1, Ansprechpartner +1, Belege +20, Planumsätze +24 in Firebase). Ursachen: Der Historienfehler stammte noch aus dem vor r39 begonnenen und mit „HQ-Sync fortsetzen“ weitergeführten Lauf. Die HTTP-500-Fehler kamen von HQ auf die alte v1-Kennungsabfrage `$select=Id` unserer App. Die Abweichung bei Unternehmen und Ansprechpartnern folgte daraus. Für Belege und Planumsätze gab es keinen Löschabgleich, deshalb blieben in HQ gelöschte Einträge dauerhaft in Firebase. Keine der Meldungen kam von Firebase.

Nutzerentscheidungen vom 24.11.2026: Möglichst keine Handarbeit; wo eine Entscheidung nötig ist, Schaltflächen unter „Meine Änderungen“. Es darf keine Mengenabweichungen geben. Unternehmen und Ansprechpartner werden in beide Richtungen synchronisiert, Löschungen und Neuanlagen jeweils auch auf der anderen Seite. Belege und Planumsätze kommen ausschließlich aus HQ und müssen exakt übereinstimmen. Ausgabenhinweise sollen Herkunft und Ausgabe nennen; eine Ausgaben-Automatisierung folgt als Nächstes. Der Abgleich soll so datensparend wie möglich sein.

Umsetzung: Bestandsabgleich per Kennungsvergleich für alle HQ-Datenarten (nur bei abweichenden Gesamtzahlen), Bestätigung jeder Löschung per Einzelabruf und leerer Liste, Nachladen fehlender Einträge, automatischer zweiter Durchgang im selben Lauf, Schutz vor Massenlöschung, benannte Ausgabenhinweise, zweite Erkennung unklarer Historieneinträge und Entscheidungsschaltflächen unter „Meine Änderungen“. Kennung `2026-11-24-r40`.

Datenverbrauch geprüft (Analyse, noch nicht umgesetzt): Größter Posten sind die Kundenakten- und Projektübersichten. Für jede Gruppe mit einer Änderung werden alle Firebase-Rohdaten dieser Gruppe gelesen (1/64 des Bestands, also mehrere hundert Lesevorgänge je Gruppe), auch wenn nur ein Datensatz geändert wurde. Zweitgrößter Posten: Mehrere Abläufe lesen bei jedem Aufruf alle gespeicherten App-Aufträge (`sales_jobs`), deren Zahl mit jeder Kommunikation wächst, u. a. „Meine Änderungen“ und der Abgleichstart. Vorschlag für eine Folgeversion: Rohdaten zusätzlich nach Firma bzw. Projekt kennzeichnen und gezielt nur die betroffenen Firmen lesen (einmalige Nachkennzeichnung nötig), abgeschlossene Aufträge aus der laufenden Liste in ein Archiv verschieben. Offen: Löschen einzelner Ansprechpartner aus der App nach HQ gibt es noch nicht (nur Kundenlöschung samt Ansprechpartnern).

**Lokal vorbereitet und geprüft:** alle Prüfdateien bestanden, darunter neue Fälle für Beleg-, Planumsatz-, Projekt- und Historienlöschungen, Nachladen, zweiten Durchgang, verdeckte HQ-Einträge, Ausgabenhinweise und die Entscheidungsschaltflächen. Veröffentlichung und Live-Test folgen getrennt.


### 23.11.2026 – r39: HQ-Abgleich wiederholt vorübergehende Fehler selbst

Nutzerwunsch vom 23.11.2026: Der HQ-Abgleich soll später einmal nachts allein laufen. Vermeidbare Fehler sollen ihn nicht mehr anhalten. Bei Bedarf läuft er ein paar Minuten später erneut an. Nur schwerwiegende Fehler sollen gemeldet werden, der restliche Abgleich soll durchlaufen. Entscheidungen des Nutzers: noch kein Nachtlauf, sondern weiter manueller Start mit demselben Verhalten wie unbeaufsichtigt. Verzögerungen nur als Minuten-Timer, keine festen Uhrzeiten. Das app-eigene Tagesbudget entfernen, Firebase begrenzt selbst. Keine E-Mail an den Admin, Meldung vorerst nur unten im „Datenabgleich“.

Ursachenanalyse der gemeldeten Abbrüche: Das „Tagesbudget des HQ-Imports“ war ein app-eigenes Firebase-Limit (Tag nach kalifornischer Zeit, also ab 9 Uhr deutscher Zeit). Danach war die Fortsetzung erst am Folgetag und nur manuell möglich. Ein einzelner HQ-Serverfehler hielt jeden Abschnitt außer der Löschprüfung an. Das HQ-Abruflimit (HTTP 429) wurde nicht erkannt. Historieneinträge wurden direkt nach dem Senden geprüft und bei verzögerter HQ-Anzeige dauerhaft als „unklar“ gesperrt.

Umsetzung lokal: Minuten-Timer mit Wiederholung desselben Abschnitts (2, 5, 10, 15, 30, 60 Minuten). Pro Abschnitt bis zu 8 Versuche, für Prüfabschnitte 3, bei Firebase-Kontingent 30. Das Warten kostet keine Firebase- oder HQ-Abrufe. Dauerhaft scheiternde Abschnitte werden als offener Punkt übersprungen, wo die übrigen Daten konsistent bleiben. Bei übersprungenen Änderungsabrufen bleibt der alte Änderungsstand erhalten. Unklare Historieneinträge werden nach 5 Minuten bis zu dreimal nur lesend nachgeprüft. Neue Anzeige im „Datenabgleich“. Kennung `2026-11-23-r39`.

**Lokal vorbereitet und geprüft:** alle Prüfdateien einschließlich neuer Worker-, Delta- und Browserfälle bestanden. Noch nicht nach Google veröffentlicht, nicht live getestet. Offen: Ob HQ das Feld `syncId` beim Lesen eines Historieneintrags zuverlässig zurückgibt, zeigt erst der nächste echte Abgleich. Falls nicht, bleiben solche Einträge trotz Nachprüfung offen. Roadmap-Wunsch bleibt: späterer automatischer Nachtlauf und Admin-Benachrichtigung am Folgetag (zurückgestellt am 23.11.2026).


### 23.11.2026 – r38.2: HQ-Serverfehler bei der Löschprüfung

Der gemeldete Lauf steht gespeichert bei 14 von 17 Abschnitten in der zusätzlichen Löschprüfung für Unternehmen. Der Serverfehler HTTP 500 kam vor der ersten gespeicherten Kennungsseite. Lokale Korrektur: Eine fehlerhafte Kennungsseite mit 50 statt 200 Kennungen erneut anfragen. Bleibt die Kennungsliste oder eine ergänzende Mengenprüfung wegen eines HQ-Serverfehlers offen, bearbeitet der Lauf die übrigen Abschnitte und zeigt den offenen Punkt. Lokale Kopien werden nur nach bestätigter Löschung entfernt. Der produktive Lauf wird getrennt vom Release geprüft.

**Veröffentlicht als v0.38.2 und Apps-Script-Version 68.** Alle 27 Prüfdateien in der sauberen Veröffentlichungskopie bestanden. Dieselbe Google-Bereitstellung meldete Version 68 nach kurzer Verzögerung. Feste Version und Editor stimmen mit dem Quellcommit überein. Die öffentliche Loginhülle lieferte HTTP 200 und die Kennung `2026-11-23-r38.2`. Kleinere Kennungsseiten und ein weiterhin ausfallender HQ-Löschabgleich wurden mit synthetischen Daten geprüft. Der bereits pausierte produktive Lauf wurde für diese Veröffentlichung nicht fortgesetzt. Google- und GitHub-Zuordnung lassen sich über `release:verify` nachvollziehen. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r38.1: Wiedervorlage erfassen oder erneut planen

„Erfassen“ bietet „Speichern“ für eine neue Kommunikation und „Wiedervorlage“ für einen neuen Termin. In der normalen Kundenkommunikation ist „Nicht erreicht“ weiterhin verfügbar. Der Server lehnt dieses Ergebnis beim Abschluss einer Wiedervorlage ab. Diese Entscheidung ersetzt den entsprechenden Teil von r38.

**Veröffentlicht als v0.38.1 und Apps-Script-Version 67.** Alle 27 Prüfdateien bestanden. Google-Version, Google-Editor und GitHub-Tag wurden verglichen. Die öffentliche Anmeldeseite lieferte HTTP 200 mit Kennung `2026-11-23-r38.1`. Der Erfassungsdialog wurde aus „Mein Tag“ und der Kundenakte mit synthetischen Daten geprüft. Keine Änderungen an Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r38: Wiedervorlagen in „Mein Tag“ und in der Kundenakte

Persönliche Wiedervorlagen werden in der Kundenkommunikation mit „Wiedervorlage“ angelegt. Der Dialog übernimmt den Text aus „Gespräch / Notiz“ und schlägt in Berliner Zeit heute plus sieben Kalendertage vor. „Mein Tag“ zeigt die offenen Termine in einer eigenen Spalte von früh nach spät. Die Kundenakte zeigt ihre offenen Wiedervorlagen über der normalen Kontakthistorie.

„Verschieben“ ändert den Termin. „Erfassen“ öffnet das bekannte Kommunikationsformular. „Speichern“ und „Nicht erreicht“ speichern die Kommunikation und schließen den Termin. Eine erneute „Wiedervorlage“ setzt den Termin weiter. Die Wiedervorlagen selbst liegen in Firebase. Neue Kontakthistorie nimmt am bestehenden HQ-Abgleich teil. Keine neuen Script Properties oder Bereitstellungseinstellungen erforderlich.

**Veröffentlicht als v0.38.0 und Apps-Script-Version 66.** Alle 27 Prüfdateien bestanden. Feste Google-Version, Google-Editor und GitHub-Tag stimmen überein. Die öffentliche Anmeldeseite lieferte HTTP 200 und die Kennung `2026-11-23-r38`. Der künstliche Firebase-Prüfpfad verweigerte anonymen Zugriff mit HTTP 403. Anlage, Verschieben und Erfassen wurden mit synthetischen Daten geprüft. Für die Veröffentlichung wurde kein produktiver Kontakt oder Termin angelegt. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r37: CRM-Änderungen begründen und Überschreibungen freigeben

Nutzerentscheidung: Firmen, Ansprechpartner und Kontakthistorie bei Neuanlage zwischen Firebase und HQ spiegeln. Ergänzungen an bestehenden Kunden gezielt übertragen. App-Änderungen brauchen einen Grund, auch beim Ausfüllen eines leeren Feldes. Einen vorhandenen Wert erst nach Freigabe durch den Admin überschreiben. Bei einer zwischenzeitlichen Änderung desselben Feldes gilt HQ.

Der zentrale Abgleich verarbeitet weiterhin Neuanlagen und Ergänzungen. Unter „Datenabgleich“ → „Aufträge und Konflikte ansehen“ sieht der Admin bei Änderungsanträgen den bisherigen Wert, den Vorschlag und den Grund. Er kann den neuen Wert freigeben, den alten behalten oder im Antrag nachfragen. Mitarbeitende antworten unter „Meine Änderungen“. Belege und Planumsätze bleiben HQ-Lesedaten. Keine neuen Script Properties oder Bereitstellungseinstellungen erforderlich.

**Veröffentlicht als v0.37.0 und Apps-Script-Version 65.** Alle 27 Prüfdateien in der sauberen Veröffentlichungskopie bestanden. Dieselbe Google-Bereitstellung meldete Version 65 nach kurzer Verzögerung. Feste Version und Editor stimmen mit dem Quellcommit überein. Die öffentliche Loginhülle lieferte HTTP 200 und die Kennung `2026-11-23-r37`. Freigabe, Rückfrage, Antwort, HQ-Vorrang und Löschwarnungen wurden mit synthetischen Daten geprüft. Der produktive Datenabgleich wurde für diese Veröffentlichung nicht gestartet. Google- und GitHub-Zuordnung lassen sich über `release:verify` nachvollziehen. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r36: In HQ gelöschte Firmen und Ansprechpartner auch lokal entfernen

Veröffentlicht und technisch bestätigt: Quellcommit25057ec, Releasecommit6e18fb5, GitHub-Tagv0.36.0, Apps-Script-Version64. Alle27 Prüfdateien in sauberer Veröffentlichungskopie bestanden, darunter34 Deltafälle und der erweiterte Browserfall. Feste Google-Version und Editor entsprechen dem GitHub-Tag; main bestätigt. Öffentliche Loginhülle live HTTP200 mit Kennungr36. Bestehende App-Adresse, Script Properties, Trigger, Ausführung/Zugriff und Kontingent unverändert. Kein produktiver Sync oder Kundenlöschung durch diese Arbeit; echte Löschübernahme und Kennungsabruf im Mandanten erst beim nächsten vorgesehenen zentralen Abgleich. Fremde lokale Dokumentation nicht veröffentlicht.

Lokaler Prüfabschluss:34 Deltafälle, erweiterter Browserablauf und Syntax/Dateiabgleich bestanden; Tabelle zeigt im synthetischen Fall korrekt1 entfernte Firma und1 entfernten Ansprechpartner. Kleinere HQ-Seiten und erneuter Vergleich nach geänderten Mengen geprüft. Veröffentlichungsnachweis folgt; noch kein produktiver Löschabgleich gestartet.

Nutzerentscheidung: Eine in HQ gelöschte Firma soll beim zentralen Abgleich auch aus Firebase entfernt werden; Ansprechpartner im selben Abgleich entsprechend behandeln. Keine automatische HQ-Wiederanlage aus bloßen Mengenunterschieden. Die frühere pauschale Bewahrung fehlender importierter CRM-Datensätze wird für diese beiden Datenarten ersetzt. Belege, Planumsätze und andere Datenarten unverändert.

Lokal umgesetzt: bestehende begrenzte Einzelprüfungen erkennen Löschungen; zusätzlich bei größerem lokalem CRM-Bestand ausschließlich HQ-Kennungen seitenweise vergleichen. Nur vollständige, geordnete, mengenbestätigte Kennungslisten verwenden. Vor jeder lokalen Entfernung HQ404 im Einzelabruf und exakte gefilterte Liste mit bestätigter Anzahl0 verlangen. Rohkopie, Kundenakte/Verzeichnis, Namens-/Filterlisten, zugehörige bestätigte App-Verweise, Zähler und Prüfpunkt gemeinsam aktualisieren. Offene Änderungen am gelöschten Ziel werden mit Begründung beendet und nicht erneut übertragen; Aufträge bleiben als Nachweis gespeichert. Noch unbestätigte App-Neuanlagen werden nicht aus HQ-Listen abgeleitet gelöscht. In HQ verbleibende Kontakte/Historie einer entfernten Firma bleiben erhalten und erscheinen ohne Firmenzuordnung. Keine HQ-Schreiboperation durch diese Spiegelung. „Datenabgleich“ zeigt „In Firebase entfernt“. Gezielte Regression und vollständiger Prüflauf erfolgreich; letzte ergänzte Fälle, Veröffentlichung und GitHub-Nachweis werden separat bestätigt. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r35.1: Belege und Planumsätze ausschließlich aus HQ

Verbindliche Nutzerentscheidung: Belege und Planumsätze werden ausschließlich in HQ gepflegt. Jeder zentrale HQ-Abgleich übernimmt sie nach Firebase. Die App zeigt sie schreibgeschützt an. Der bisherige Roadmap-Wunsch R01 zur Anlage eines HQ-Planumsatzes aus einer App-Buchung bleibt als frühere Idee dokumentiert und ist aus der aktiven Planung genommen.

Der Erst- und Änderungsabgleich behandeln beide Datenarten bereits als HQ-Lesedaten. „Datenabgleich“ zeigt die Richtung jetzt ausdrücklich. Änderungen greifen über den bestehenden Änderungsfilter und die begrenzte Einzelprüfung. Ausgabenmarkierungen betreffen nur die Auswertung in Firebase. Keine neuen Script Properties oder Bereitstellungseinstellungen erforderlich.

**Veröffentlicht als v0.35.1 und Apps-Script-Version 63.** Alle 27 Prüfdateien im Arbeitsordner und in der sauberen Veröffentlichungskopie bestanden. Dieselbe Google-Bereitstellung meldete Version 63 nach kurzer Verzögerung. Feste Version und Editor stimmen mit dem Quellcommit überein. Die öffentliche Loginhülle lieferte HTTP 200 und die Kennung `2026-11-23-r35.1`. Der Datenabgleich wurde mit synthetischen Daten geprüft. Google- und GitHub-Zuordnung lassen sich über `release:verify` nachvollziehen. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 23.11.2026 – r35: Kleine Feldabfragen und Herkunft nur bei Neuanlage

Abgeschlossen und veröffentlicht: Quellcommit5beb663, Releasecommitbc394ab, Tagv0.35.0, Apps-Script-Version62. Bestehende Bereitstellung, feste App-Adresse, Ausführung/Zugriff und Script Properties unverändert. Alle27 Prüfdateien sowohl lokal als auch in sauberer Veröffentlichungskopie bestanden; Google-Version/Editor und GitHub-Tag/main verglichen. Öffentliche App-Loginhülle live mit HTTP200 und neuer Kennungr35 bestätigt. Keine Anmeldung oder produktive Kundenanlage/-bearbeitung und kein neuer Sync durch diese Arbeit. Tatsächlicher neuer HQ-Metadatenabruf einschließlich Verhalten des Namensfilters sowie erste Medienhaus-Übertragung bleiben beim nächsten vorgesehenen zentralen Abgleich zu prüfen. Alte historische Syncwarnungen wurden nicht als bereits verschwunden dargestellt.

Nutzerentscheidung: Kundenherkunft ausschließlich für künftig in der App neu angelegte Kunden auf „Medienhaus“ setzen und mit der ersten HQ-Anlage übertragen. Beim Bearbeiten, für Bestandskunden und für alte Anlageaufträge keine pauschale Änderung. Feld in Formularen, Kundenakte und Auftragsvorschau ausblenden. Gemeinsame Formulare verwenden stattdessen das eigene HQ-Firmenfeld „Grund der Adressanlage“; keine automatische Umdeutung früherer lokaler Adressherkunftswerte.

r35 lokal umgesetzt: Definitionen mit Namensfilter für Erstelldatum, Kundenklassifizierung, Kundenherkunft und Grund der Adressanlage abfragen. Große v1-Abfrage sämtlicher Definitionen samt Optionen entfernt. Nur für ein tatsächlich vorhandenes Auswahlfeld „Grund der Adressanlage“ dessen Optionen mit Kategorie-/Namensfilter, Spaltenauswahl und Grenze abrufen; keine Herkunftsoptionen für den festen Neuanlagewert. Keine zusätzlichen Firmen-/Kontaktimporte für Stammlisten. Formulare weiterhin ausschließlich Firebase; IDs, Änderungsstände und Schutzprüfungen beim zentralen Abgleich erhalten. Gespeicherter Produktivkatalog rein lesend geprüft: Kundenherkunft ist DropdownCheckbox; Grund der Adressanlage noch nicht im bisherigen Katalog. Bis zum nächsten zentralen Import bleibt das neue Feld mit verständlichem Hinweis schreibgeschützt. Kein neuer Gesamtimport, kein Kontingentumbau und keine produktiven Kundendaten geändert. Gezielte Logikprüfungen bestanden; vollständige Prüfung, Veröffentlichung und GitHub-Nachweis folgen. Keine neuen Script Properties oder Bereitstellungseinstellungen.

Alle 27 Prüfdateien einschließlich 40 Produktionslogikfällen, 24 Deltafällen und gemeinsamer Anlage-/Bearbeitungsform im Browser bestanden. Formularansicht zusätzlich visuell geprüft. Veröffentlichung und GitHub-Nachweis werden im Abschluss ergänzt; produktiver neuer HQ-Metadatenabruf und Kundenanlage bleiben getrennte Live-Prüfungen.

### 23.11.2026 – Nutzer meldet abgeschlossenen Sync mit verbleibenden Prüfhinweisen

Vom Nutzer gemeldeter Stand, keine neue Live-Prüfung: Kundenherkunft-Auswahl über /v1/CustomFieldDefinitions mit HTTP500 fehlgeschlagen; Ausgabenprüfung meldet offene Zuordnungen. Firebase/HQ: Unternehmen3208/3207, Ansprechpartner4018/4017, Belege6401/6382, Planumsätze3347/3324 (Differenzen+1/+1/+19/+23). Nach Codeprüfung: Herkunftsoptionen bleiben beim Fehler auf dem bisherigen gespeicherten Stand; die Meldung betrifft diesen Einzelabruf. Ausgabenwarnung kann fehlenden Ausgabenstand, unbekannte Firmenkennungen oder unvollständige Belegprüfung bedeuten. Mengenvergleich identifiziert keine konkreten veralteten/doppelten/fehlenden Datensätze; dafür gezielte Kennungsprüfung nötig. Vorhandene Daten werden bei bloßer Mengenabweichung erhalten, kein Gesamtimport ausgelöst. Nutzer fragt nach Bedeutung; keine zusätzlichen Bereinigungen oder Codeänderungen beauftragt/ausgeführt. Keine neue Google-Version nötig.

### 20.11.2026 – r34.6 veröffentlicht; Vormerkungen produktiv bestätigt

Google61/Editor/GitHub-Tagv0.34.6 bestätigt; Quellcommitc46cb56, Releasecommit8a6e54f. Alle27 Prüfdateien einschließlich20 Lösch-,24 Delta- und erweitertem Browserfall bestanden. Kurz verzögerte Google-Versionsanzeige lesend geklärt und vorhandenen Release per release:recover abgeschlossen; keine zusätzliche Version/Bereitstellung erzeugt. Anschließend im Originalprojekt release:verify erfolgreich.

Produktiv mit bestehender Google-IAM-Anmeldung und getesteter Einzelantragslogik in einer Firebase-Transaktion gespeichert und zurückgelesen: letzter Testkundenantrag im Statusrequested, genau vier eigene Änderungen erst nach Adminfreigabe zu verwerfen; separate Planumsatz108-Klärung für denselben gespeicherten Lauf vorbereitet. Alle neun Testkundenstatus lesend geprüft: acht inzwischen done, einer requested. Die vier Änderungen unverändert uncertain/uncertain/pending/conflict; Planumsatz-Rohdaten weiterhin vorhanden. Lauf unverändert41/47, keine Fortsetzung, keine neue Kundenfreigabe und kein HQ-Aufruf durch diese Vormerkung. Die vier Schreibmeldungen verschwinden nach der separaten Adminfreigabe; tatsächliche Planumsatz-Rückprüfung erst beim morgen manuell fortgesetzten Sync. Script Properties, Bereitstellung, Kontingent und Trigger unverändert. Reiner Abschlussnachweis, keine weitere Google-Veröffentlichung nötig.

### 20.11.2026 – r34.6: Sync-Klärung und letzter Testkundenantrag

Nutzer beauftragt die Behebung aller gemeldeten Syncprobleme außer dem Kontingent; den gespeicherten Lauf erst morgen fortsetzen. Rein lesend bestätigt: alle vier Schreibfehler gehören zu den vier offenen Kontakt-/Kommunikations-/Stammdatenänderungen des letzten zur Löschung beauftragten Testkunden. Sechs weitere neue Löschanträge wurden auf r34.5 live gespeichert, zwei Freigaben bestanden bereits. r34.5/Google60/Tagv0.34.5 und Editor/GitHub per release:verify bestätigt; Live-Anmeldung und Reparatur alter Listenfreigaben geprüft.

r34.6 lokal umgesetzt: ausdrückliche Vormerkung eigener nichtfinanzieller Änderungen zur Verwerfung erst bei Adminfreigabe; feste Auftragsliste, Anzahl im Adminbereich, neue/fremde/finanzielle Aufträge bleiben gesperrt. Zugehörige alte Schreibfehler werden bei Freigabe aus dem bestehenden Syncstatus entfernt, ohne ihn zu starten. Planumsatz108 gehört zu einer anderen Firma und hat keine Projektzuordnung; gesonderte administrative Klärung beim Fortsetzen vorbereiten. Erneuter HQ-Einzelabruf plus gefilterte Liste; nur bei bestätigtem Fehlen die lokale Kopie mit Prüfprotokoll, Zählern und Fehlerstatus atomar bereinigen. Kein HQ-Schreiben und keine Wiederanlage. 20 Lösch- und 24 Deltaprüfungen sowie der erweiterte Browserfall bestanden. Vollständige Releaseprüfung, Veröffentlichung, Vormerkung und Live-Nachweis gesondert ergänzen. Keine neuen Script Properties oder Bereitstellungseinstellungen. Kontingent, Roadmap und fremde Dokumentationsänderungen erhalten.

### 20.11.2026 – r34.5: Testkunden zur Löschung vormerken und Löschablauf reparieren

Auftrag: alle Kunden mit „Test“ im Namen zur Löschung vormerken; der Nutzer bestätigt anschließend selbst in der Verwaltung. Live zunächst neun Treffer und zwei bereits freigegebene Anträge festgestellt, die trotzdem noch in der Kundenliste erscheinen. Umgesetzt: einmalige Reparatur alter Freigaben in den kompakten Listen, korrekte Entwurfszuordnung begonnener App-Anlagen und Sammelvormerkung für höchstens 20 ausdrücklich angezeigte Suchtreffer mit Einzelresultaten. Alle 27 Prüfdateien bestanden, darunter 18 Löschfälle und der Browserfall mit teilweisem Sammelfehler. Keine Freigaben oder HQ-Löschungen durch diese Arbeit auslösen. Veröffentlichung und tatsächliche Vormerkung werden getrennt nachgewiesen. Keine neuen Script Properties oder Bereitstellungseinstellungen. Fremde Dokumentationsänderungen und bestehende Roadmap bleiben erhalten.

### 20.11.2026 – r34.4/v0.34.4: Kunden löschen (R15)

Jeder Nutzer kann in der Kundenakte oben neben „Firmendaten bearbeiten“ über „Kunde löschen“ mit Grund beantragen (auch noch nicht an HQ übertragene App-Kunden; diese werden nach Freigabe sofort nur in der App gelöscht); der Admin gibt unter „Verwaltung“ → „Löschanträge für Kunden“ mit zweiter Bestätigung frei. Nach der Freigabe verschwindet der Kunde sofort aus der Kundenliste; auch App-Kunden mit begonnener Übertragung sind löschbar. In HQ gelöscht wird erst im nächsten zentralen HQ-Abgleich: Kontakthistorie, Ansprechpartner und Firma in HQ, danach alles in der App. Kein Papierkorb. Projekte, Belege, Planumsätze oder offene Aufträge sperren mit Hinweis „erst aufräumen“. Alle 26 Prüfdateien bestanden. Live-Prüfung mit einer eigenen TEST-Firma steht aus. Keine neuen Script Properties oder Bereitstellungseinstellungen.

### 20.11.2026 – Entscheidung: Kunden löschen (Roadmap R15, noch nicht umgesetzt)

Bisher können Kunden in der App nicht gelöscht werden. Nutzer legt fest (Papierkorb am selben Tag verworfen):
- Kunden werden direkt und endgültig gelöscht, in der App und in HQ, damit beide gleich bleiben.
- Alle Nutzer dürfen einen Löschantrag stellen; gelöscht wird immer erst nach Freigabe durch einen Admin.
- Es gibt keinen Papierkorb und keine Wiederherstellung.
- Hat der Kunde Belege, Umsätze oder offene Aufträge, wird nicht gelöscht. Die App zeigt einen Hinweis, dass vorher aufgeräumt werden muss.
- Kunden sollen grundsätzlich möglichst nie gelöscht werden.
- Der Löschabgleich gegen HQ kommt in Paket A/R14 (Klärungsliste).
- Die HQ-Löschung wird zuerst mit einer TEST-Firma geprüft.

Details und offene Punkte stehen im Tagebuch. Paket B/C als Vorschlag in R16. Nur Dokumentation, kein Code, keine Google-Veröffentlichung.

### 18.11.2026 – r33: HQ ausschließlich im zentralen Abgleich

Nutzer stellt verbindlich klar: HQ-Abgleich nur nachts einmal täglich bzw. derzeit nach ausdrücklichem Synchronisieren. Sonstige Appbedienung ausschließlich Firebase. Frühere Entscheidung zum HQ-Nachladen beim Formularöffnen/15-Minuten-Prüfen ausdrücklich ersetzt. Kunden-/Kontakt-/Adresseditor und Formularspeicherung verwenden den gespeicherten Kundenstand; vorhandene Autorisierung und Konfliktprüfung beim späteren HQ-Schreiben erhalten. Separaten HQ-Listenbutton entfernt. Auch inkrementeller zentraler Abgleich aktualisiert Stammlisten; Branchennamen aus bereits importierten Firebase-Daten. Herkunftsoptionen nur im Abgleich, Fehler dort als Hinweis mit Erhalt vorhandener Optionen. Kein zusätzlicher Firmen-Gesamtimport. Gemeinsame Formulardaten erhalten sonstige aktuelle HQ-Felder beim Schreiben. Neue Null-HQ- und verzögerte Konfliktprüfungen; bestehende Tests an gespeicherte Ausgangsdaten angepasst. Nächtlicher automatischer Tagesstart bleibt Roadmap, derzeit manueller zentraler Start mit vorhandenem Fortsetzungsworker. Keine neuen Trigger, Script Properties oder Bereitstellungseinstellungen eingerichtet. Fremde Dokumentationsdateien und Claude-Korrekturen erhalten. Lokal in Prüfung, noch nicht veröffentlicht.

### 18.11.2026 – r32.1: Formulare trotz HQ-Metadatenfehler öffnen

Nutzer meldet HTTP500 bei Anlage und Bearbeitung. Gemeinsamer Katalogabruf blockierte die gesamte Formularöffnung. Neue Rückfallebene verwendet ausschließlich vorhandene vollständige Basislisten und zeigt den fehlgeschlagenen Endpunkt; keine erfolgreiche Aktualisierung vortäuschen, keine Kundenwerte ändern. Ohne verwendbaren Katalog Fehler beibehalten. Ursache des produktiven HQ500 noch nicht live isoliert; insbesondere tatsächliche Herkunftsoptionen weiterhin offen. Computersteuerung wurde wegen nicht sicher erkennbarer Browseradresse beendet; keine weitere UI-Automation. Neuer Regressionstest für beide Öffnungen und fehlende Basislisten. Keine Script Properties oder Bereitstellungseinstellungen geändert. Veröffentlichung und Live-Bedienabnahme getrennt.

**Veröffentlicht und technisch bestätigt am 18.11.2026 – r32/v0.32.0/Google52:** Gemeinsames Kundenformular wie unten beschrieben aktiv. Alle 24 Prüfdateien auch in sauberer Veröffentlichungskopie bestanden, darunter 33 Fachfälle, 36 Auth-/Rechtefälle und 11 Releasefälle. Google-Version52, Google-Editor und GitHub-Tag/main stimmen überein; Quellcommit72a8f06, Releasecommit/Taga40c399. Anonymer Appabruf HTTP200 mit Kennung2026-11-18-r32. Erster Upload wegen Apps-Script-Parser abgelehnt, ohne Version/Bereitstellung zu verändern; kompatibel korrigiert und lokale Vorprüfung erweitert. Keine neuen Script Properties, Scopes oder Zugriffs-/Ausführungseinstellungen. Tatsächliche tenantbezogene Metadaten und produktive Bedien-/Speicherprobe weiterhin separat offen; keine echten Kunden-/Altauftragswerte für Tests geändert. Fremde lokale Dokumentationsdateien unverändert erhalten.

**Lokal vorbereitet am 18.11.2026 – r32/v0.32.0: Gleiche Kundenfelder bei Anlage und Bearbeitung:** Gemeinsame Formularkomponente ausschließlich mit Unternehmensname, Firmenart, Branche, HQ-Unternehmensbereich, Verantwortlicher Benutzer, Homepage, Beschreibung, Adresse, Erstelldatum und Kundenherkunft. Neue Kunden erhalten Markatus und das heutige Datum als Vorgabe; vorhandene Werte bleiben erhalten. Ansprechpartneranlage unverändert. Tatsächliche HQ-Herkunftsoptionen über dokumentierte v1-Definitionen/Options; DropdownCheckbox bleibt Mehrfachauswahl. Branchen aus geänderten HQ-Firmen und Stammlisten beim ausdrücklichen Öffnen prüfen, gemeinsamen Prüfstand 15 Minuten verwenden; manuelle Aktualisierung möglich. Neue Branche im Dialog vormerken und mit dem Kunden nach HQ übertragen (Branche ist in HQ ein Firmenwert, kein eigener Branchen-Endpunkt). Keine Abrufe beim Tippen. Gemeinsame serverseitige Validierung und bestehende Rechte; atomare idempotente Speicherung, nur benötigte Deltas zurück. Mehrteilige HQ-Änderungen geordnet und abhängig; Zuordnungen über dokumentierten v1-Firmenweg mit Erhalt und persistenter Rückprüfung sonstiger Werte. Unklare Ursprungsanlagen/Altaufträge unverändert. 33 Fachfälle und beide Kunden-Browserabläufe bestanden; vollständige Projektprüfung/Veröffentlichung folgen. Keine neuen Script Properties oder Bereitstellungseinstellungen. Echte tenantbezogene Metadaten-/Speicherprobe gesondert; keine echten Kunden für Tests geändert. Fremde Dokumentationsdateien, Claude-Korrekturen und Roadmap erhalten.

**Veröffentlicht am 18.11.2026 – r31/v0.31.0/Google51: Bearbeitung sichtbar, Scrollen und eigene HQ-Felder:** Nutzer meldet fehlenden Bearbeitungsknopf im Adminprofil bei einer App-Firma. Begrenzte Live-Lesediagnose bestätigt aktive Änderungsrechte; vorhandene eigene Firmenanlagen befinden sich bereits nach einem HQ-Schreibversuch in offenen Zuständen. r30 blendete dort die Knöpfe aus. Neuer Zugang: gelber Knopf „Firmendaten bearbeiten“ oben beim Kundennamen, neben „Zur Kundenliste“. Bei einer offenen/unklaren Anlage werden Änderungen getrennt vom unveränderten Ursprungsauftrag atomar in Firebase vorgemerkt. Übertragung ausschließlich nach bestätigtem Abschluss der ursprünglichen Anlage; keine alte Sperre aufgehoben, keine automatische Neuanlage. Typ-, Kontakt-, Adress- und Finanzrechte gelten weiter. Kurze und auf wenige Treffer gefilterte Ansprechpartner-/Projektlisten geben das Mausrad an die linke Kundenansicht weiter; tatsächlich überlaufende Listen scrollen intern. „erstelldatum“ und „Kundenherkunft“ im Anlageformular, Stammdateneditor und Kundendetails; exakte HQ-Feldnamen/-typen erhalten, Mehrfachwerte zeilenweise. Bestehender Katalog wird beim ersten Öffnen von Anlage/Firmendaten einmal begrenzt aktualisiert; keine Hintergrundabfragen oder Abfragen beim Tippen. Alle 23 Prüfdateien auch in sauberer Veröffentlichungskopie bestanden (26 Fachfälle, 35 Auth-/Rechtefälle, erweiterte echte Browser-/Mausradprüfungen); Editor visuell mit synthetischen Daten geprüft. Google51, Editor und GitHub-Tag/main verglichen; anonymer Appabruf HTTP200 mit r31-Kennung. Quellcommit dba7c01, Releasecommit/Tag 00c4ec0. Produktive Bedien-/Speicherprobe weiterhin offen; keine echten Kundeninhalte oder Altaufträge für Tests geändert. Keine neuen Script Properties oder Bereitstellungseinstellungen. Fremde lokale Dokumentationsdateien, Claude-Korrekturen und Roadmap erhalten.

**Veröffentlicht am 17.11.2026 – r30/v0.30.0/Google50: Kunden bearbeiten und ergänzen:** Nutzer präzisiert: vorhandene Felder ändern oder leere Felder ergänzen, keine frei benennbaren Felder. HQ-Kunden verwenden weiterhin den bestehenden Stammdateneditor mit vorgemerkt übertragenen Änderungen. Neu angelegte, noch nicht an HQ gesendete Kunden erhalten dieselben Bearbeitungszugänge für Firma, Firmenart, Standardadresse und ersten Ansprechpartner. Entwurf und ursprünglicher Anlageauftrag werden atomar aktualisiert; Revision und Anfragekennung verhindern veraltete Änderungen und doppelte Speicherung. Begonnene/unklare HQ-Anlagen bleiben gesperrt. Nach vollständigem Abgleich greift der HQ-Editor. Bereits definierte, noch unbelegte HQ-Firmenfelder sind ergänzbar. Bestehende Rechte company.edit/contact.edit und finance.read gelten serverseitig; reine Lese-/Anlagerechte reichen nicht. Rechte der Entwurfsbearbeiter werden vor HQ-Schreiben erneut geprüft. Keine automatische Hintergrundabfrage oder vollständige Listen-/Historienneuladung beim Speichern. Keine neuen Script Properties, Scopes, Provider oder Bereitstellungseinstellungen. Alle 23 Prüfdateien auch in sauberer Veröffentlichungskopie bestanden, darunter 22 Fach- und 35 Auth-/Rechtefälle sowie der erweiterte Browserablauf. Google-Version50, Editor und GitHub-Tag/main per release:verify verglichen. Anonymer Appabruf HTTP200 mit r30-Kennung bestätigt. Quellcommit 9f95778, Releasecommit/Tag 5c60b30; basiert auf dem vollständigen aktuellen r29.1-Stand einschließlich Claude-Korrekturen. Echte Speicherung/Bedienabnahme in der produktiven App steht aus; keine echten Kundendaten für die Prüfung geändert. Bestehende Roadmap und fremde Dokumentationsdateien unverändert.

**Veröffentlicht am 17.11.2026 – r29/v0.29.0/Google48 (Prüfbericht-Korrekturen):** Google-Version, Editor und GitHub-Tag per release:verify bestätigt. Nacharbeiten: Hosting liefert nur noch /auth/ (F-11), localhost entfernt (F-14); TTL-Richtlinien im Spark-Tarif nicht möglich (F-15); stattdessen r29.1/v0.29.1: begrenzte Bereinigung abgelaufener Anmeldedaten nach erfolgreicher Anmeldung. Live-Funktionstest r29 durch den Nutzer offen. Vorbereitung: Unabhängiger Claude-Code-Prüfbericht (nur lokal in der Auditkopie, keine Kundeninhalte) mit 15 Befunden; Nutzer hat am 17.11.2026 die Behebung aller Codebefunde im normalen Projektablauf beauftragt. Umgesetzt: hängende/unklare Aufträge (F-1, F-4), erhaltene offene Änderungen (F-5), idempotente Firmenanlage (F-6), Kontingentschutz gegen anonyme Aufrufe und Login-Sperre (F-2, F-3), Speichern während Abgleich (F-7), Rechte-/Revisionsprüfung (F-8, F-9), Verbrauchsaudit im Testlauf (F-10), Null-Prüfung (F-12), Fehlerprotokollierung (F-13), TTL-Feld (F-15). Alle 23 Prüfdateien bestanden. Offen und gesondert freizugeben: Firebase-Hosting-Deploy für F-11, TTL-Richtlinien und Entfernen von `localhost` (F-14) in der Konsole. Bekannte 21 Hinweise/13 Altaufträge bleiben unverändert; Live-Funktionstest von r29 steht aus.

**Live abgeschlossen am 17.11.2026 – r28.4/v0.28.4/Google47:** Alle22 Prüfsuiten bestanden, darunter25 Bulk-/Worker-,18 Fach- und26 Authfälle. Bestehenden Lauf um09:26 ab162/173 fortgesetzt; um09:29 sind173/173 Abschnitte abgeschlossen, Status completedWithErrors/Mit offenen Punkten beendet. 3.210 Firmen und alle ausgewählten Ausgaben geladen, keine fehlenden Firmenzuordnungen.21 Hinweise bleiben:17 historische Schreibmeldungen für13 unveränderte Altaufträge, drei Bestandsabweichungen und eine offene Belegprüfung bei BAMBERGER #1. Alle13 Altaufträge nur gelesen; keine Bindung, Freigabe oder erneute Übertragung. Login und neue HQ-Rückprüfungen live bestätigt. Quellcommit bced6c3, Releasecommit/Tag7fcb933; Google47/Editor/GitHub-Tag im Originalprojekt verglichen. Keine neuen Script Properties oder Bereitstellungseinstellungen in r28.4; r28.3-Tagesbudgetschutz bleibt aktiv.

**In Arbeit am 17.11.2026 – r28.4:** Echte Anmeldung auf r28.3 nach Tageswechsel erfolgreich; vorhandenen Lauf von154/173 auf162/173 fortgesetzt. Alle13 alten Fehleraufträge über HQ-Stand nur lesen geprüft, kein Auftrag verändert: drei gespeicherte Firmen-IDs HTTP404, drei bisher nicht bestätigte Unternehmensbereiche (zwei Kontakte passend, ein Kontakt ohne bestätigte ID), sechs nicht vollständig bestätigte Historienaufträge und ein E-Mail-Auftrag. Öffentliche HQ-Spezifikation zeigt SubsystemBase ohne ID: neue Bestätigung über höchstens200 frisch gelesene HQ-Unternehmensbereiche, eindeutige ID-/Namensabbildung und vorhandene Attribute; unvollständige oder doppelte Namen bleiben gesperrt. Neue Laufpause betrifft nur Format #04 gegenüber #4 derselben Ausgabe bei identischer Projekt-ID/-nummer. Ausschließlich diese führenden Nullen tolerieren und Label bei erfolgreicher Verknüpfung aktualisieren; andere Magazine, Ausgaben, Projektkennungen/-nummern und Generationen weiter ablehnen. Lesediagnosen für Historie/E-Mail präzisiert, keine Auftragsfreigabe. Gezielte Prüfungen bestanden; vollständige Veröffentlichung und Live-Wiederaufnahme folgen.

**Update am 17.11.2026 – r28.3/v0.28.3/Google46 bestätigt:** Alle 22 Prüfsuiten einschließlich 23 Bulk-/Worker- und 26 Authfällen in sauberer Veröffentlichungskopie bestanden; feste Google-Version, Editor und GitHub-Tag/main im Originalprojekt verglichen. Gegen 09:05 Europe/Berlin ist Firestore wieder lesbar (HTTP200), fehlendes temporäres Rate-Dokument korrekt HTTP404. Gespeicherter Lauf 154/173, angehalten bei Kundenakten-Gruppe38; kein neuer Lauf und keine Fortsetzung am 17.11. ausgelöst. Alle 14 aktuellen anonymen Schutzproben liefern korrekt HTTP403. 17 alte Schreibmeldungen betreffen 13 Aufträge, nur lesend zusammengefasst. Echte Benutzeranmeldung, kontrollierte Wiederaufnahme und konkrete HQ-Rückprüfung dieser Aufträge weiterhin offen; Nutzerlogin angefordert.

**In Arbeit am 16.11.2026 – r28.3:** Weiterer Loginfehler Freigabe momentan nicht prüfbar live eingeordnet: zwei begrenzte autorisierte Firestore-GETs liefern HTTP429/RESOURCE_EXHAUSTED/Quota exceeded. Cloud Monitoring seit Pacific-Tagesbeginn zeigt 49.981 erfolgreiche Dokumentlesevorgänge und 12.588 Schreibvorgänge, keine Löschungen. Tages-Lesekontingent im Spark-Tarif erschöpft, kein weiterer Passwort-/Google-Versuch empfohlen. Keine Abrechnung aktivieren und keine Freigabeprüfung umgehen. Neue Korrektur: verständlicher Kontingenthinweis; Worker stoppt Trigger auch bei Auth-/Erstlesefehler, ohne weiteren Firebase-Checkpoint zu erzwingen. Tagesbudget nur für autorisierte HQ-Worker: 20.000 dokumentbezogene Lese- und 12.000 Schreibvorgänge, Pacific-Tagesgrenze; Journal/Änderungsmarken erhalten und nur manuell fortsetzen. Keine Gesamtimport-Ersatzabfrage. Veröffentlichung und tatsächliche Triggerkontrolle noch offen.

**Veröffentlicht am 16.11.2026 – r28.2/v0.28.2/Google45:** Anmeldung und Tokenverlängerung beanspruchen keine globale Geschäftssperre mehr. Alle 22 Suiten einschließlich 25 Auth-/Rechtefällen und echtem Browserablauf mit blockiertem Geschäftslock bestanden. Nach verzögerter Google-Versionsanzeige Version45/Editor bytegenau verglichen; bestehende Bereitstellung und Zugangseinstellungen erhalten. GitHub-Tag/main bestätigt. Quellcommit bfede8a, Releasecommit c6a6c59. Keine neuen Script Properties oder einzurichtenden Dienste. Erneuter Benutzerlogin nach veröffentlichter Korrektur angefordert; echte Anmeldung, HQ-Abschluss und Legacy-Auftragsprüfung bleiben offen.

**In Arbeit am 16.11.2026 – r28.2:** Nutzer kann sich nach Start des HQ-Hintergrundlaufs nicht anmelden: Ein Speichervorgang läuft. Ursache im Code bestätigt: begin/finish/Tokenrefresh beanspruchen dieselbe globale Script-Sperre wie lange Importabschnitte. Authentifizierung davon entkoppelt; Firestore-Versionsbedingungen schützen Einmalanfragen, Sitzungen und aktuellen ACL-Stand atomar. Globale 30/min-Anmeldebegrenzung nun dauerhaft und atomar in vorhandenen geschützten Auth-Attempts gespeichert; höchstens drei Wiederholungen ausschließlich bei Versionskonflikt. Parallele Tokenverlängerung übernimmt nur eine bereits bestätigte aktive Sitzung, niemals einen Logout. Zusätzliche Lese-/Schreibzugriffe nur bei Loginbegrenzung, kein Idle-Polling. Keine Änderung an Freigaben, Scopes, Script Properties, Zugriffsgruppe, Anmeldeanbietern oder Sitzungsdauer. Gezielte Tests und kompletter Browserlogin mit dauerhaft belegter Geschäftssperre prüfen den Fall; Veröffentlichung und echter erneuter Login noch offen.

**Veröffentlicht am 16.11.2026 – r28.1/v0.28.1/Google44:** HQ-Datumsfilter mit vollen UTC-Sekunden korrigiert, Adressänderungen weiterhin enthalten. Alle 22 Suiten einschließlich 20 Delta-, 15 Firmen-, 20 Auth-/Rechtefälle und erweitertem Browser bestanden. Feste Google-Version, Editor und GitHub-Tag/main auch im Originalprojekt verglichen. Bestehender Live-Lauf um 15:47 Uhr bei gespeichertem Stand 19/32 fortgesetzt; Google-Start bestätigt, keine Wiederholung der vorherigen Schreibabschnitte. Tatsächlicher Abschluss und nur lesende Legacy-Auftragsprüfung noch in Arbeit. Neue Oberfläche nach Reload noch ohne Benutzeranmeldung; Hintergrundlauf davon unabhängig. Keine neuen Script Properties, Scopes, Provider oder Zugriffs-/Ausführungseinstellungen.

**Vorbereitet am 16.11.2026 – r28.1:** Echte begrenzte HQ-Diagnose bestätigt HTTP400 für Filter mit Millisekunden und HTTP200 für den vollständigen Unternehmensfilter ohne Millisekunden. UTC-Abfragegrenze wird auf volle Sekunden abgerundet, auch bei Rückprüfung der Filtertreue; dauerhafte Wasserzeichen, Zwei-Minuten-Überlappung, Adressbedingungen und ID-Fortsetzung bleiben erhalten. Keine ungefilterte Ersatzabfrage. Zusätzlich dokumentierte Firmenart-GET-ID in Rückprüfung/Editor normalisiert; widersprüchliche IDs bleiben gesperrt. Veralteter Funktionsaufruf in Auftragsübersicht entfernt. Neue ownergeschützte Schaltfläche HQ-Stand nur lesen prüft ausschließlich gespeicherte HQ-Ziele ohne Auftrags-/Datenänderung oder Entsperren. Gezielte Delta-/Firmen-/Rechte-/Browserprüfungen bestanden. Vollständige Releaseprüfung, Veröffentlichung und Live-Wiederaufnahme folgen. Keine neuen Script Properties, Scopes, Provider oder Bereitstellungseinstellungen.

**In Arbeit am 16.11.2026 – r28, Diagnosestufe:** Nutzer beauftragt Filterdiagnose, Korrektur, geprüfte Veröffentlichung/Wiederaufnahme und getrennte lesende Klärung unsicherer Aufträge. Administratoranmeldung im IAB durch Nutzer hergestellt; angehaltenen Lauf 19/32 mit Unternehmens-Filterpause live gelesen. Erste Veröffentlichung ergänzt ausschließlich eine begrenzte ownergeschützte Lesediagnose beim ausdrücklichen Aktualisieren genau dieser Filterpause: maximal sieben Companies-GETs mit top=1, gefiltert, ohne Weiterblättern/Schreiben; 30 Minuten zwischengespeichert. Status-/Datenbestand und Änderungsmarken unverändert. Normale Statusabfrage und Nichtadministratoren führen keine Probes aus. HQ-Fehlertext begrenzt und Zugangsdaten entfernt. Abschnittszähler heißt nun bearbeitet statt irreführend erfolgreich. Filterkorrektur und Wiederaufnahme sind in dieser ersten Stufe noch nicht umgesetzt.

**Diagnose am 16.11.2026 – HQ-Abgleich angehalten:** Nutzer meldet nach etwa zwei Stunden 19/32 Abschnitte und 18 Fehler/Hinweise. Übermittelte Meldungen bestätigen abgelehnten Unternehmens-Änderungsfilter (HTTP 400 im Codepfad) als Pausengrund sowie separate unklare Schreibaufträge, HQ-Rückprüfung HTTP404 und abhängige Ansprechpartner ohne bestätigte Firma. Weiteres Warten/Fortsetzen allein behebt den Filter nicht. Keine Wiederholung unsicherer Anlagen und kein Vollimport als Ersatz. UI-Zähler zählt auch mit Fehlern abgeschlossene Schreibabschnitte, daher keine Erfolgsgarantie. Genaue Ursache der Filterablehnung noch nicht nachgewiesen; bisher keine Code-/Konfigurationsänderung. Geöffnete In-App-App zeigte nur Loginseite, Status nicht selbst live eingesehen.

**Veröffentlicht am 27.10.2026 – r27.3/v0.27.3/Google-Version 42:** Nach Sitzungsende erscheint beim nächsten Klick/Absenden die Anmeldung statt technischer AUTH_REQUIRED-Meldung. Automatisches Anmeldefenster mit direkt bedienbarem Erneut-anmelden-Rückfall bei Pop-up-Blockierung. Bekannte Acht-Stunden-Frist lokal geprüft, ohne Geschäftsaufruf und ohne Idle-Polling. Alte Datenansicht/Caches geleert, keine automatische Wiederholung fehlgeschlagener Aktionen. Parallele Fehler öffnen ein Fenster; späte Antworten alter Sitzungen ändern keine neue Anmeldung. Bewusstes Abmelden bleibt ohne Re-Login. Alle 22 Suiten einschließlich 19 Auth-/Rechtefällen und erweitertem synthetischem Browser in sauberer Veröffentlichungskopie bestanden. Google-Version/Editor/GitHub-Tag verglichen, anonyme Erreichbarkeit mit r27.3 bestätigt. Keine neuen Script Properties, Provider, Rechte, Scopes, Bereitstellungseinstellungen, Firebase-Regeln oder Hostingdateien. Echte längere Bedienprobe beim Nutzer noch offen. Acht Stunden/RAM-only und offener Tageswunsch unverändert.

**Veröffentlicht am 23.10.2026 – r27.2/v0.27.2/Google-Version 41:** Wiederanmeldung über bereits aktivierte Einladungslinks korrigiert; aktuelle Benutzerrechte bleiben maßgeblich, gesperrte Konten bleiben abgewiesen. Einladungsparameter nach Login aus Tab-Adresse entfernt. Veraltete Oberflächen erhalten einen Link zur aktuellen Version derselben Bereitstellung; Versionswechsel vor und während Login abgesichert, keine technische Ersetzungsanleitung im normalen Zugang. Alle 22 Prüfsuiten in sauberer Veröffentlichungskopie einschließlich 19 Auth-/Rechtefällen und erweitertem synthetischem Browser bestanden. Google-Version/Editor/GitHub-Tag verglichen; anonymer Abruf zeigt r27.2. Keine neuen/geänderten Script Properties, Provider, Scopes, Bereitstellungseinstellungen, Firebase-Regeln oder Hostingdateien. Fachliche Live-Abnahme mit zweitem Benutzer offen. Tagesanmeldung mit Wiederherstellung nach Neuladen bleibt als separater Wunsch erhalten; derzeit acht Stunden Serverfrist/RAM-only unverändert.

**Veröffentlicht am 23.10.2026 – r27.1/v0.27.1/Google-Version 40:** Nach der Rückkehr von Google erscheint durchgehend ein Ladekreis bis zur Serverbestätigung; kein erneutes sichtbares Formular. Abbruch mit Wiederholung und geschlossene Fehlerfenster geprüft. Nutzer entscheidet ausdrücklich: E-Mail/Passwort zusätzlich behalten, keine Google-only-Umstellung. Beide Anmeldeanbieter unverändert aktiv; Einladungen und Rechte erhalten. Alle 22 Projektsuiten einschließlich 16 Auth-Sicherheitsfällen und erweitertem synthetischem Browsertest auch in sauberer Veröffentlichungskopie erfolgreich. Hosting e45e9acf37e62aaa, veröffentlichte Auth-Dateien bytegenau geprüft; bisherige Geschäftsdateien/Schutzheader erhalten. Bestehende App-Adresse und Ausführung/Zugriffsgruppe unverändert. Keine neuen/geänderten Script Properties, OAuth-Scopes, Firebase-Anbieter, Regeln oder Trigger. Neue echte interaktive Google-Bedienprobe noch offen; bisherige r27-Administratorprüfung bleibt bestätigt.

**Vorheriger Stand r27/v0.27.0/Google-Version 39:** Einladungsbasierter Firebase-Login mit Google oder persönlichem Passwort und serverseitigen Bereichs-/Schreibrechten freigeschaltet. Gleiche Dashboard-Adresse, weiterhin USER_DEPLOYING; öffentliche Loginseite über ANYONE_ANONYMOUS. Firebase ohne Abrechnungskonto. Administrator durch Nutzer und serverseitig bestätigt; alle 22 Suiten, 16 Sicherheitsfälle und erweiterter Browserablauf bestanden. Quellcommit 060586c, Releasecommit/GitHub-Tag d926dba; Codevergleich in sauberer Veröffentlichungskopie erfolgreich. Anonymer Abruf bestätigt r27, erzwungenen Login und exakt erlaubten Ursprung; aktive Datenbankregeln vollständig für Browser gesperrt. Öffentliche Administratoranmeldung und Bereich Benutzer und Rechte anschließend vom Nutzer live bestätigt. Echte Passwort-Einladung/Teamrechte noch nicht live abgenommen; Browsersteuerung in Work bleibt deaktiviert. Neue Login-Script-Properties und Bedienung in [Benutzerzugang](docs/BENUTZERZUGANG-R26.md). Eigene optionale App-MFA und begrenzte Aufbewahrung alter Auth-Dokumente bleiben zurückgestellt.

Die folgenden Einrichtungsvermerke dokumentieren die vorherigen Schritte.

**Freischaltung r27 am 23.10.2026 vorbereitet:** Nutzer bestätigt die erfolgreiche Google-Anmeldung des bisherigen Administrators ausdrücklich. Serverseitig aktive App-Freigabe, eindeutige verifizierte Firebase-Identität und Google-Anbieter geprüft. Privater Korrekturstand r26.1/v0.26.1 als Google-Version 38, Quellcommit 235a220, Releasecommit af4b07e, nach Google/Editor/GitHub verglichen. Neuer öffentlicher Stand erzwingt Firebase im Code; keine Abhängigkeit von optionalem SALES_AUTH_MODE und kein Rückfall auf alte E-Mail-Liste. Konkreter Zugangswechsel MYSELF → ANYONE_ANONYMOUS derselben Bereitstellung in deployment.json vorbereitet; USER_DEPLOYING erhalten. 16 gezielte Sicherheitsfälle und Browser-Rechteänderung erfolgreich. Veröffentlichung/öffentlicher Live-Test folgen. Browsersteuerung ist derzeit in Work deaktiviert; keine Browser-Liveabnahme behauptet. [Bedienung und Grenzen](docs/BENUTZERZUGANG-R26.md).

**Einrichtungsupdate 23.10.2026:** r26/v0.26.0 als private Google-Version 37 veröffentlicht, Quellcommit 30232b9, Releasecommit 6b193f4; Google/Editor/GitHub-Tag geprüft. Firebase-Hosting ergänzt, Passwortanmeldung mit zwölf Zeichen eingerichtet, alle direkten Firestore-Browserzugriffe einschließlich altem Pilot gesperrt (db5ee74). Öffentliche Auth-Konfiguration im privaten Zugang gesetzt; Owner-UID/Modus noch nicht gebunden/aktiviert. Nutzer meldet beim zusätzlichen Google-Pop-up „Anmeldung abgebrochen“; privater Korrekturstand r26.1 mit direkter Weiterleitung und gleicher Firebase-Auth-Domain in Prüfung. Google bleibt MYSELF/USER_DEPLOYING. Freischaltung und echte Benutzer-/Passwortprüfung offen.

**In Arbeit am 23.10.2026: Benutzerlogin und Rechte (r26).** Nutzer beauftragt die Umsetzung ohne Abrechnungskonto: Firebase bleibt Spark, kein Cloud Run. Statisches Firebase-Anmeldefenster und serverseitige Identitäts-/Rechteprüfung auf Apps Script. Basis: Mein Tag/Kunden lesen, weitere Bereiche/Hinzufügen/Ändern einzeln; kein Löschen. Bisheriger Administrator wird im bestehenden privaten Zugang gebunden. Lokale Implementierung und neue Sicherheitstests vorhanden; vollständige Projektprüfung, Einrichtung, Veröffentlichung und Live-Abnahme offen. Aktive Google-Version weiterhin 36/r25. [Details](docs/BENUTZERZUGANG-R26.md).

Stand: 23.10.2026. Einstieg für neue Chats; ausführliche Historie und alle bisherigen Wünsche bleiben im [Projekttagebuch und in der Roadmap](docs/PROJEKTTAGEBUCH-UND-ROADMAP.md) erhalten.

## Auftrag und Produktstand

**Veröffentlicht am 23.10.2026 – r25/v0.25.0/Google-Version 36:** Sofortige Suche oberhalb der rechten Kontakthistorie, mit dem Filter Alle/Kommunikation/Dokumentversand kombinierbar. Vollständige bereits geladene Inhalte einschließlich eingeklappter Texte werden durchsucht; Suchleiste bleibt beim Scrollen stehen. Ansprechpartner-/Projekt-/Historiensuche ohne zusätzliche sichtbare Feldüberschrift, mit zugänglichem Feldnamen und kurzem Platzhalter. Keine zusätzlichen Server-/Datenbankabfragen und kein Neuaufbau der Kundenakte beim Tippen oder Filterwechsel. Kundengetrennter Suchzustand und Notizentwürfe bleiben in der Sitzung erhalten. Alle 20 Prüfsuiten lokal und in sauberer Veröffentlichungskopie erfolgreich, Desktop/Handy/helle Ansicht visuell geprüft. Quellcommit 5d5b0c6, Releasecommit/GitHub-Tag 4d67d46. Bestehende Dashboard-Adresse erhalten; release:verify bestätigt feste Google-Version, Editor und GitHub-Tag/main mit gleichem Code. Originalprojekt auf den Veröffentlichungsnachweis übernommen. Keine neuen Script Properties, Scopes oder Bereitstellungseinstellungen. Fachliche Live-Abnahme offen. Bedienung in [KUNDENANSICHT-R24.md](docs/KUNDENANSICHT-R24.md), Ergänzung r25.

**Veröffentlicht am 23.10.2026 – r24/v0.24.0/Google-Version 35:** Ansprechpartner und Projekte links zeigen bis zu drei Karten ohne zusätzliche Bedienung. Ab vier Einträgen gibt es einen eigenen Scrollbereich für drei Karten und eine sofortige Suche im geladenen Bestand. Firmenadressen stehen unten in Allgemein. Gemeinsamer Listenbaustein, keine zusätzlichen Datenbankabrufe; Suchzustand, Listenpositionen und Kommunikationsentwürfe bleiben während der Sitzung erhalten. Alle 20 Prüfsuiten lokal und in sauberer Veröffentlichungskopie erfolgreich, einschließlich Grenzfällen 0–4, Filterrücknahme beim Schrumpfen und Handybedienung; Darstellung visuell geprüft. Quellcommit a075d91, Releasecommit/GitHub-Tag a7390e9. Bestehende Dashboard-Adresse erhalten; release:verify bestätigt feste Google-Version, Editor und GitHub-Tag/main mit gleichem Code. Originalprojekt auf den Veröffentlichungsnachweis übernommen. Keine neuen Script Properties, Scopes oder Bereitstellungseinstellungen. Fachliche Live-Abnahme offen. Bedienung: [KUNDENANSICHT-R24.md](docs/KUNDENANSICHT-R24.md).

**Veröffentlicht am 22.10.2026 – r23/v0.23.0/Google-Version 34:** Feste Kommunikationserfassung rechts in jeder Kundenakte, links die bisherigen Kundendaten; getrennte Scrollbereiche und mobile Reiter. Gespräch/Notiz mit Firmen-Ansprechpartner, Vorauswahl nach letztem gültigem Teamgespräch, veränderbarer aktueller Zeit und „Nicht erreicht“. Zusätzliche Kontaktanlage im Popup mit Vor-/Nachname als Pflichtangaben; direkt in Firebase nutzbar, kontrollierter HQ-Abgleich mit abhängigen Notizen. Atomare Speicherung, wiederholsichere Aufträge und erhaltene Entwürfe; keine Wiedervorlagen oder E-Mail-Anbindung. Alle 20 Prüfsuiten auch in sauberer Veröffentlichungskopie erfolgreich, darunter elf neue Backendfälle und die neue Browserprüfung; Desktop/Handy/helle Ansicht visuell geprüft. Quellcommit 04fcfb4, Releasecommit/GitHub-Tag 5386e22. Bestehende Dashboard-Adresse erhalten; release:verify bestätigt feste Google-Version, Editor und GitHub-Tag/main auf gleichen Code. Originalprojekt auf den Veröffentlichungsnachweis übernommen. Keine neuen Script Properties, Scopes oder Bereitstellungseinstellungen. Fachliche Live-Abnahme offen. Bedienung: [KUNDENKOMMUNIKATION-R23.md](docs/KUNDENKOMMUNIKATION-R23.md).

**Veröffentlicht am 18.10.2026 – r22/v0.22.0/Google-Version 33:** T01/T02/T03/T04/T06/T09 umgesetzt. Normale Firmennamen, keine fachliche Testkategorie, Kommunikation für Bestandskunden und dokumentierte Firmen-/Adress-/Ansprechpartnerpflege einschließlich Firmenarten. Nutzer hat den HQ-Schreibumfang ausdrücklich auf Firmen, Adressen und Ansprechpartner begrenzt; Projekte/Rechnungen bleiben lesbar. Neue Anlageaufträge ohne Testmarker, sichere Verarbeitung älterer Aufträge und manuelle geprüfte ID-Zuordnung bei verlorener Anlageantwort. Lokale Demo/Vorschau aus aktiver Ablage entfernt; synthetische Tests erhalten. T05 erster Ansprechpartner bleibt Pflicht; zusätzliche Kontaktanlage offen. T07/T08 vorerst erhalten, erklärt in [KUNDENPFLEGE-R22.md](docs/KUNDENPFLEGE-R22.md). Alle 18 Prüfsuiten einschließlich zwölf neuer Produktivprüfungen erfolgreich, auch in sauberer Veröffentlichungskopie. Quellcommit 034c23e, Releasecommit/GitHub-Tag 5e0f656. Bestehende Dashboard-URL erhalten; release:verify bestätigt feste Google-Version, Editor und GitHub-Tag/main mit gleichem Code. Originalprojekt auf den Release-Nachweis übernommen. Keine neuen Script Properties, Scopes oder Bereitstellungseinstellungen. Fachliche Live-Abnahme weiterhin offen.

Die folgenden Bestandsaufnahmen beschreiben den vorangegangenen Stand und bleiben als Entscheidungsverlauf erhalten.

**Bestandsaufnahme vom 18.10.2026:** Testbestandteile T01–T09, fehlende/unbestätigte Produktivbausteine L01–L14 und empfohlene Reihenfolge in [LIVE-BETRIEB-UND-TESTRESTE.md](docs/LIVE-BETRIEB-UND-TESTRESTE.md) sortiert. Echte Lesedaten sind bereits angebunden; produktive Kommunikation/Stammdatenpflege hängen noch an TEST-Firmen, Google-Zugriff steht auf MYSELF, Wiedervorlagen/Buchungserfassung/Redaktionsmeldung fehlen. Unterscheidung zwischen Recherchefreigabe, echter Kundenarbeit und vollständigem Verkaufsablauf. Reine Analyse, keine weitere Funktionsfreigabe oder neue Google-Version; R01–R13/N01–N10 erhalten.

**Aktueller Stand vom 17.10.2026:** Nutzer hat den Vorschlag aus Abschnitt 13 der Verbrauchsanalyse zur Umsetzung freigegeben: D07/D08/D09/D11/D14/D20 optimieren; D17 und D21 zunächst erhalten; D22 als Inventur vorbereiten, keine Löschung oder Nachtplanung. r21 (2026-10-17-r21, Git-Tag v0.21.0) nach allen 16 erfolgreichen Prüfsuiten als Google-Version 32 unter derselben Dashboard-URL veröffentlicht. Feste Google-Version, Google-Editor und GitHub-Tag/main auf gleichen Code geprüft. Quellcommit dc34481, Releasecommit 446750d; Zuordnung in deployment.json. Keine neuen/geänderten Script Properties oder Bereitstellungseinstellungen. Echte Bedienabnahme und Inventurdurchlauf bleiben offen; aktuell kein Browser für eine Liveprüfung verbunden. Frühere Vermerke „zurückgestellt/nicht freigegeben“ sind für den jetzt bestätigten Umfang historisch.

Interne Magazinvertriebs-App mit Google-Anmeldung, helloHQ und Firebase. Nutzer hat am 16.10.2026 die ausgewählten Ladeoptimierungen ausdrücklich beauftragt. r20 (`2026-10-16-r20`, Git-Tag `v0.20.0`) ist nach 15 erfolgreichen Prüfsuiten als Google-Version 31 unter derselben Dashboard-URL veröffentlicht. Feste Google-Version, Editorstand und GitHub-Tag erfolgreich auf Codegleichheit geprüft; Originalprojekt anschließend per Fast-Forward auf denselben Stand gebracht. Die zuvor vom Nutzer bestätigte Ausgabenverknüpfung bleibt erhalten. Echte r20-Bedienabnahme, vollständige fachliche Bestands-/Umsatzabnahme und Zehn-Personen-Test sind weiter offen.

## Neuer dauerhafter Auftrag vom 16.10.2026

- Code, Tests und Dokumentation lokal im Projektordner behalten.
- Diesen Überblick, `CHANGELOG.md` und das ausführliche Projekttagebuch fortführen.
- Vor Veröffentlichungen bauen und passende Syntax-, Logik- und Browserprüfungen ausführen.
- Mit `clasp push` hochladen und ausschließlich die vorhandene Bereitstellung aktualisieren.
- Code und Dokumentation gezielt nach GitHub sichern und veröffentlichte Stände taggen.
- Git-Tag, Apps-Script-Version und Bereitstellungs-ID in `deployment.json` zuordnen und den Codevergleich abschließen.
- API-Schlüssel in Script Properties belassen; Tokens, Anmeldedateien, echte Daten und lokale Ausgaben ausschließen.

Dieser Auftrag ersetzt den früheren manuellen Apps-Script-Upload durch den Nutzer. Reine Dokumentationsänderungen lösen keine Google-Veröffentlichung aus.

## Ablage und Zuständigkeiten

| Ablage | Zweck |
| --- | --- |
| `sales-app/` | Bearbeitbare Appquellen, Build und Appprüfungen |
| `hq-benchmark/` | Genau sieben nach Google übertragbare Dateien; Uploadliste in `.claspignore` |
| `firebase-pilot/` | Bestehender Firebase-Pilot, Regeln und dessen Tests; kein automatischer Firebase-Deploy |
| `scripts/` | Gemeinsame Prüfung, Veröffentlichung, Codevergleich und Tests des Ablaufs |
| `deployment.json` | Nicht geheime Projekt-/Bereitstellungszuordnung und veröffentlichter Codefingerabdruck |
| `CHANGELOG.md` | Änderungen je Git-Version; ältere r-Stände im Tagebuch |
| `docs/` | Anleitung, Fachkonzept, Entscheidungen, vollständige Roadmap |
| `.release/` | Ignorierte lokale Google-Sicherungen und Prüf-/Wiederaufnahmeprotokolle |

## Entscheidungen und Nachweise

- GitHub-Remote: `markatusGit/Sales-Markatus-WebApp`, Branch `main`.
- Nutzer hat die bestehende Dashboard-URL am 16.10.2026 bestätigt; feste Zuordnung in `deployment.json`.
- Bestehende Google-Version 30 und Google-Editor wurden lesend heruntergeladen. Alle sieben lokalen Apps-Script-Dateien stimmen überein. Zeilenenden und JSON-Formatierung werden beim Vergleich vereinheitlicht; tatsächliche Codeänderungen werden erkannt.
- Vorhandene Ausführung: `USER_DEPLOYING`; Zugriff: `MYSELF` (Nur ich). Das belegt keinen Teamzugang. App-Administrator, Bereitsteller und weitere Nutzer sind getrennte Rollen.
- Der bereits bei Google veröffentlichte Stand wird als erste nachvollziehbare Git-Basis `v0.19.1` erfasst. Die Nummer greift die bisherige Kennung r19.1 auf. Dabei entsteht keine neue Google-Version.
- Neue Releases benötigen einen vorbereiteten Changelog-Eintrag und einen eindeutigen Tag, beispielsweise anschließend `v0.19.2`. Automatisches Hochzählen gibt es nicht.
- Kein automatischer Nachtlauf und keine neue Hintergrundautomation eingerichtet.

## Erledigt in diesem Arbeitsschritt

Lokalen Veröffentlichungsablauf, feste Bereitstellungszuordnung, Prüfskript und Zugangsdaten-Ausschlüsse angelegt. Syntax, generierte Dateien und alle 13 Prüfsuiten einschließlich drei Browserdateien bestanden; neun Vergleichs-/Schutzprüfungen decken unter anderem nachträgliche Google-Änderungen ab. Die beiden bereits lokal vorhandenen Änderungen an `Code.gs` und `appsscript.json` sind separat mit der bestehenden Google-Version abgeglichen; sie bilden deren tatsächlichen Stand ab und wurden als Quellbasis im Commit `8ad78e7` gesichert. Weitere fremde lokale Änderungen bleiben getrennt.

Der neue schreibende Veröffentlichungsablauf wird bei der ersten tatsächlichen Appänderung zum ersten Mal gegen Google ausgeführt. Seine Schutz-/Vergleichsfunktionen werden lokal getestet; eine erfolgreiche Einrichtung ist keine Live-Abnahme der App.

**Abschluss bestätigt:** Einrichtung im Commit `9db8886` einschließlich Git-Tag `v0.19.1` erfolgreich nach GitHub übertragen. `release:verify` hat danach die feste Google-Version 30, den Google-Editor und den GitHub-Tag vollständig gleichgesetzt und die Zugehörigkeit zu `origin/main` bestätigt. Alle neun Vergleichs-/Schutzprüfungen bestanden. Google-Code/Bereitstellung unverändert; keine weitere Einrichtung durch den Nutzer nötig. Dieser Abschlussvermerk wird zusätzlich nach GitHub gesichert.

## Offene Punkte und spätere Wünsche

**Priorität vom 16.10.2026:** Nutzer meldet wiederkehrende Wartezeiten auf „Mein Tag“, 5–10 Sekunden beim Öffnen von Kunden und schnelle Überschreitung der Firebase-Tageslimits. Die detaillierte [Firebase-Verbrauchs- und Performanceanalyse](docs/FIREBASE-VERBRAUCH-UND-PERFORMANCE.md) ordnet sämtliche wesentlichen Bedien-/Timer-/Syncwege zu. Offline-Modell mit 3.189 Firmen/23 Ausgaben: Vollabruf 3.221 Reads, Kundenöffnung 3.193 Reads; „Mein Tag“ ruft alle 60 Sekunden vollständig ab. Weitere Befunde: Vollabrufe nach Speichern, Job-/Entwurfs-Gesamtlisten, wiederholte Verzeichnisprüfung, viele Sync-Statuswrites und keine Bereinigung alter App-Teilpakete/Importjournale. Alles mit künstlichen Daten nachgezählt; keine heutige Live-Abrechnung oder bestätigte Laufzeitmessung. Der verbindliche Wunsch ist bessere Grundperformance und geringerer Verbrauch. Vorgeschlagene erste Umsetzung: Minuten-Vollabruf beseitigen, Kundenakte gezielt lesen, nach Speichern nur Betroffenes nachladen; noch keine Appänderung umgesetzt.

- Ergebnis des nächsten HQ-Änderungsabgleichs und verbliebene Bestandsdifferenzen klären.
- Umsatz-/Kundenbestand anhand begrenzter Stichproben fachlich abnehmen.
- Firestore-Zugriffe für Start, Minutenabruf und Kundenöffnung reduzieren; zehn Personen einschließlich Schreibkonflikten prüfen.
- Danach persönlichen Google-Zugang, Wiedervorlagen/Stammdatenbearbeitung, Buchungen/Redaktionsübergabe und Teamtest fortsetzen.
- Alle Wünsche R01–R13 und N01–N10 sowie spätere Ergänzungen im Tagebuch erhalten; Gmail, awork, weitere Leistungen und Nachtlauf bleiben zurückgestellt.
- Sonstige vorgefundene lokale Änderungen und unversionierte Demos gehören nicht ungeprüft in eine Veröffentlichung. Sie bleiben lokal erhalten und müssen vor dem nächsten Apprelease getrennt eingeordnet werden.

## Nächster Schritt für den Nutzer

- Für r21 nach bestätigter Veröffentlichung die Bedienprüfung aus Abschnitt „r21 prüfen“ in docs/VEROEFFENTLICHEN.md verwenden; keine manuelle Dateiersetzung. Die folgenden r20-Schritte beschreiben die vorherige Veröffentlichung.
- Nach bestätigter Veröffentlichung die bestehende Dashboard-URL neu öffnen; Kennung 2026-10-16-r20 erwarten. Bei Abweichung die Kennung mitteilen.
- Kunden einmal öffnen; der erste Namensindex-Aufbau kann einmalig länger dauern und ungefähr einen Verzeichnisabruf kosten. Bei einem Kontingentfehler den Fehlertext melden, nicht wiederholt starten.
- Eine Kundenakte öffnen und über Zur Kundenliste dieselbe Akte erneut öffnen; Wiederöffnung ohne erneuten Ladeaufruf erwarten.
- Die Akte über Aus Firebase neu laden ausdrücklich aktualisieren; nur diese Akte wird neu gelesen.
- Über die zurückgestellten Punkte D08/D09/D11/D14/D17/D20–D22 nach der Erklärung im aktuellen Chat entscheiden; sie sind nicht pauschal mitoptimiert.

### Bestätigte Auswahl und Umsetzung vom 16.10.2026

Freigegeben: D01–D06, D10, D12, D13, D15, D16, D18, D19. D02 ausdrücklich ohne jeden Timer oder Änderungsstand für Arbeitsdaten; D05 ohne automatische Gültigkeits-/Versionsprüfung. Daten ändern sich durch bewusste Aktionen. Zurückgestellt: D07 in der Bedienung, D08/D09/D11/D14/D17/D20/D21/D22. D08 bleibt als ausdrückliche Ausnahme der Fortschritt eines manuell gestarteten Syncs; D09 bleibt dessen vollständiger Abschlussabruf. Namen/IDs reichen für die einfache Kundensuche, nicht für die bestehenden vollständigen Magazinfilter. Details und aktuelle Modellmengen stehen in Abschnitt 11 der Verbrauchsanalyse. Alle alten Aussagen „noch nicht ausgewählt/umgesetzt“ weiter oben bzw. im Tagebuch sind historische Zwischenstände, durch diese Auswahl abgelöst.

**Konzeptfrage vom 17.10.2026:** Eine gemeinsame Liste aus Kundennamen und IDs ist in r20 bereits vorhanden; rund 3.193 Modellreads betreffen den einmaligen Aufbau, danach normalerweise ein Read je Serverabruf. Vorschlag des Nutzers: Pflege beim künftigen nächtlichen HQ-Abgleich. Ein regelmäßiger Nachtlauf der Haupt-App ist weiterhin nicht eingerichtet oder mit dieser Frage beauftragt. Vor-/Nachteile und Abgrenzung zu D07/D20 in Abschnitt 12 der Verbrauchsanalyse festgehalten; keine Appänderung oder Live-Nutzdatenprüfung.

Bedienfolge, Fehlerfälle und Login-Hilfe: [Veröffentlichungsanleitung](docs/VEROEFFENTLICHEN.md).

**Lösungsvorschlag vom 17.10.2026:** Abschnitt 13 der Verbrauchsanalyse konkretisiert D07/D08/D09/D11/D14/D17/D20/D21/D22. Empfehlung: kompakte Magazinfilter, manuelle kleine Sync-Statusabfrage, keine Vollabrufe nach Sync/Freigaben; danach gezielter Historienimport und interne Sync-Optimierung mit sicherer Wiederaufnahme. Rotierende stille HQ-Prüfungen zunächst behalten; unzugeordnete Inhalte nur bei großer Menge aufteilen und technische Altbestände erst nach Inventur/Aufbewahrungsregel bereinigen. Vorschläge zur Auswahl, noch keine Umsetzung oder zusätzliche Freigabe; keine neuen Trigger.

Veröffentlichung v0.20.0: Apps-Script-Version 31, bestehende Bereitstellung beibehalten. Quellcommit d7c2ec5959f82bccbc832aeb45a3871898d4b0bb. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-16T15:26:15.416Z.

Veröffentlichung v0.21.0: Apps-Script-Version 32, bestehende Bereitstellung beibehalten. Quellcommit dc344812e003d8d8a5f0a08e2a3550b813beabc0. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-17T21:25:58.165Z.

Veröffentlichung v0.22.0: Apps-Script-Version 33, bestehende Bereitstellung beibehalten. Quellcommit 034c23e1e3e62e644a45810897699eb1c9ac1ddd. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-18T13:07:26.832Z.

Veröffentlichung v0.23.0: Apps-Script-Version 34, bestehende Bereitstellung beibehalten. Quellcommit 04fcfb4d882904eed0229cafafc628b241ade4a7. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-22T20:18:08.329Z.

Veröffentlichung v0.24.0: Apps-Script-Version 35, bestehende Bereitstellung beibehalten. Quellcommit a075d91637f2bdbab986ae0cf422058cd3ee740f. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. Die unmittelbare Bereitstellungskontrolle zeigte noch Version 34; eine spätere lesende Abfrage bestätigt Version 35. Wiederaufnahme nach erneutem Vergleich von fester Version, Editor, Quellen und Einstellungen; kein weiterer Upload und keine weitere Version. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-23T07:48:41.309Z.

Veröffentlichung v0.25.0: Apps-Script-Version 36, bestehende Bereitstellung beibehalten. Quellcommit 5d5b0c60e22104bc3c68644a6f889d6a83fbf1a1. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-23T08:14:48.233Z.

Veröffentlichung v0.26.0: Apps-Script-Version 37, bestehende Bereitstellung beibehalten. Quellcommit 30232b9a9e7be1007f4ca705fc0deba8d7fe745c. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen verändert. Live-Funktionstest offen. Zeitpunkt: 2026-10-23T13:28:48.310Z.

Veröffentlichung v0.26.1: Apps-Script-Version 38, bestehende Bereitstellung beibehalten. Quellcommit 235a220b8bb56aa3b04c767b6a12f7da44112fdf. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-10-23T13:54:32.486Z.

Veröffentlichung v0.27.0: Apps-Script-Version 39, bestehende Bereitstellung beibehalten. Quellcommit 060586c4c461bc82add10910b7ee4532bd901c6b. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Ausführung USER_DEPLOYING erhalten; ausdrücklich beauftragter Zugang ANYONE_ANONYMOUS für die Firebase-Loginseite. Script Properties separat eingerichtet; Upload ändert keine Eigenschaften. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-10-23T14:13:03.162Z.

Veröffentlichung v0.27.1: Apps-Script-Version 40, bestehende Bereitstellung beibehalten. Quellcommit 65210bfc84133bd1e05df835d6720e59844cc4cd. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-10-23T14:57:36.280Z.

Veröffentlichung v0.27.2: Apps-Script-Version 41, bestehende Bereitstellung beibehalten. Quellcommit fef91e3534f242f577e7ef21d120b0fd049a89e1. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-10-23T16:42:58.552Z.

Veröffentlichung v0.27.3: Apps-Script-Version 42, bestehende Bereitstellung beibehalten. Quellcommit 9eb4b2890f912935f23cad01773283c17462a12c. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-10-27T09:10:54.273Z.

Veröffentlichung v0.28.0: Apps-Script-Version 43, bestehende Bereitstellung beibehalten. Quellcommit f8b4bfd12edfe6baf8ef53b267a2fb394c3040db. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-16T11:21:30.610Z.

Veröffentlichung v0.28.1: Apps-Script-Version 44, bestehende Bereitstellung beibehalten. Quellcommit 6b40869481c638b3497271c3893d1d8816ced36a. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-16T14:47:08.109Z.


Veröffentlichung v0.28.2: Apps-Script-Version 45, bestehende Bereitstellung beibehalten. Quellcommit bfede8abf29d01a7c37b8b6212d45d1b8b7c9b44. Alle 22 Prüfsuiten einschließlich 25 Auth-/Rechtefällen und Browserlogin mit blockiertem Geschäftslock bestanden. Nach verzögerter Google-Versionsanzeige feste Version45 und Editor lesend mit denselben Quelldateien verglichen; kein erneuter Upload und keine weitere Version erzeugt. Keine neuen Script Properties oder Zugriffs-/Ausführungseinstellungen. Echte erneute Benutzeranmeldung und HQ-Laufabschluss weiterhin offen. Zeitpunkt: 2026-11-16T15:09:51.599Z.

Veröffentlichung v0.28.3: Apps-Script-Version 46, bestehende Bereitstellung beibehalten. Quellcommit 6168b9d4c08810fc6a1dd2ad638686d4cd01ba19. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-16T15:27:06.964Z.

Veröffentlichung v0.28.4: Apps-Script-Version 47, bestehende Bereitstellung beibehalten. Quellcommit bced6c32487e6b58e4c0d4492496a9979131d703. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-17T08:25:03.328Z.

Veröffentlichung v0.29.0: Apps-Script-Version 48, bestehende Bereitstellung beibehalten. Quellcommit 6e799b2c135d0c916329b2ec2f893ab93921a732. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-17T11:59:13.272Z.

Veröffentlichung v0.29.1: Apps-Script-Version 49, bestehende Bereitstellung beibehalten. Quellcommit c9bedb8f6ea94c0e2742a5c49050a28df5eea73e. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-17T12:47:15.779Z.

Veröffentlichung v0.30.0: Apps-Script-Version 50, bestehende Bereitstellung beibehalten. Quellcommit 9f957780ad7bc8d7ea9f9966c7e969c8cf01ec48. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-17T16:37:52.717Z.

Veröffentlichung v0.31.0: Apps-Script-Version 51, bestehende Bereitstellung beibehalten. Quellcommit dba7c01869d6743334368a029d6d40a5417ef804. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-18T12:01:54.888Z.

Veröffentlichung v0.32.0: Apps-Script-Version 52, bestehende Bereitstellung beibehalten. Quellcommit 72a8f06cd3eb0c91ec4b8fe3564419fb850858ce. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-18T14:22:14.560Z.

Veröffentlichung v0.32.1: Apps-Script-Version 53, bestehende Bereitstellung beibehalten. Quellcommit 11dd289f4af9a93d2ae57edc32c7c7117a1cda82. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-18T14:55:23.112Z.

### r32.1 technisch veröffentlicht – 18.11.2026

Google53, Editor und GitHub-Tag/main v0.32.1 verglichen; alle24 Prüfdateien bestanden (34 Fachfälle). Anonymer Abruf HTTP200 mit r32.1. Keine neuen Script Properties oder Bereitstellungseinstellungen. Beide Formulare bei synthetischem HQ500 geprüft; echte Bedienprobe und genaue produktive HQ-Fehlerursache noch offen. Letzter gültiger Katalog bleibt unverändert, Warnung nennt betroffenen Endpunkt. Fremde Dokumentationsdateien erhalten.

### Veröffentlichung v0.33.0

Veröffentlichung v0.33.0: Apps-Script-Version54, bestehende Bereitstellung und Einstellungen erhalten. Quellcommit 0ec81caf082d393716a7ea0eae2309bb514a78de. Alle24 Prüfdateien bestanden; Google-Version und Editor bytegenau geprüft. Verzögerte Versionsanzeige nach lesendem Vergleich bestätigt, kein erneuter Upload und keine zusätzliche Version. Keine Script Properties geändert. Live-Funktionstest gesondert. Zeitpunkt: 2026-11-18T20:05:53.007Z.

### r33 technisch veröffentlicht – 18.11.2026

Google54, Editor und GitHub-Tag/main v0.33.0 bestätigt. Alle24 Prüfdateien bestanden, darunter37 Fachfälle und36 Auth-/Rechtefälle. Null HQ-Aufrufe beim Öffnen, Anlegen und Speichern sowie Konfliktprüfung erst beim Abgleich geprüft. Zentraler Katalog auch bei Delta-Abgleich; Herkunftsfehler als Abgleichhinweis, bisherige Optionen erhalten. Verbrauchsmodell unveränderter Lauf:138 Reads/147 Writes bei60 Einzelproben inklusive Metadaten. Anonymer Appabruf HTTP200 mit r33. Produktive Bedien-/HQ-Speicherprobe gesondert offen. Kein nächtlicher Tagesstart eingerichtet, weiterhin ausdrücklicher zentraler Start mit Fortsetzungsworker; täglicher Nachtlauf bleibt Roadmap. Keine neuen Script Properties oder Bereitstellungseinstellungen. Fremde lokale Dokumentationsdateien erhalten.

Veröffentlichung v0.34.0: Apps-Script-Version 55, bestehende Bereitstellung beibehalten. Quellcommit 059e156d16870cbe2fa6a71c0e07801a842cbb21. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T10:53:51.398Z.

Veröffentlichung v0.34.1: Apps-Script-Version 56, bestehende Bereitstellung beibehalten. Quellcommit 4273c04473b5cc44f03f79346bec6fc5b9dc3651. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T12:00:23.865Z.

Veröffentlichung v0.34.2: Apps-Script-Version 57, bestehende Bereitstellung beibehalten. Quellcommit de6fd464026f49524c319b9ad5ae477c66dff657. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T12:23:52.532Z.

Veröffentlichung v0.34.3: Apps-Script-Version 58, bestehende Bereitstellung beibehalten. Quellcommit 2ddafaf1593e7aa035efa999879271f4fcb337f0. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T12:49:21.346Z.

Veröffentlichung v0.34.4: Apps-Script-Version 59, bestehende Bereitstellung beibehalten. Quellcommit dc691d99aa3696ff97cd0c8b36c4e54b1163c388. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T13:07:19.043Z.

Veröffentlichung v0.34.5: Apps-Script-Version 60, bestehende Bereitstellung beibehalten. Quellcommit 30542449949eb97438a7d26a0d33305c9df05bdd. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T14:51:17.834Z.

Veröffentlichung v0.34.6: Apps-Script-Version 61, bestehende Bereitstellung beibehalten. Quellcommit c46cb56e28077d063a8396a0113e0641d895fb9b. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-20T15:57:52.290Z.

Veröffentlichung v0.35.0: Apps-Script-Version 62, bestehende Bereitstellung beibehalten. Quellcommit 5beb6630b0b6bc617fc6a583c392fe8d42765550. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-23T08:02:56.769Z.

Veröffentlichung v0.36.0: Apps-Script-Version 64, bestehende Bereitstellung beibehalten. Quellcommit 25057ec13440e810bcec4d623019a474910dc00c. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-23T09:14:32.498Z.

Veröffentlichung v0.38.0: Apps-Script-Version 66, bestehende Bereitstellung beibehalten. Quellcommit 234e25e413f0d9b4463804170679b6f28b4221e0. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-23T14:37:37.564Z.

Veröffentlichung v0.38.1: Apps-Script-Version 67, bestehende Bereitstellung beibehalten. Quellcommit 4e21719d77ed405cb856799d97c3a2a2fc1b8225. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-23T15:02:24.278Z.

Veröffentlichung v0.39.0: Apps-Script-Version 69, bestehende Bereitstellung beibehalten. Quellcommit 7844e3e8f4bf8acc05e16f1b4681d45654c26dbe. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-23T21:24:14.261Z.

Veröffentlichung v0.42.0: Apps-Script-Version 70, bestehende Bereitstellung beibehalten. Quellcommit 3d37d3b33eb4bf6f24b9f2d894beecb43808cace. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-24T10:03:08.349Z.

Veröffentlichung v0.42.1: Apps-Script-Version 71, bestehende Bereitstellung beibehalten. Quellcommit b8250ced5e38ddcc813d3faa2014e374c37e8152. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-24T12:15:27.821Z.

Veröffentlichung v0.42.2: Apps-Script-Version 72, bestehende Bereitstellung beibehalten. Quellcommit 0072a31ca61712808a033ffca368a2a93ac94df7. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-25T11:40:56.514Z.

Veröffentlichung v0.42.3: Apps-Script-Version 73, bestehende Bereitstellung beibehalten. Quellcommit 84f705d7d22d997a0b7478e5372105b04a5206c9. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-26T11:08:03.506Z.

Veröffentlichung v0.43.0: Apps-Script-Version 74, bestehende Bereitstellung beibehalten. Quellcommit 1b8ce396141c92d920a4a3b65d710565d045fc29. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-26T13:27:31.901Z.

Veröffentlichung v0.43.1: Apps-Script-Version 75, bestehende Bereitstellung beibehalten. Quellcommit 280d5cb18d23724c8ac92751d8709775130c4665. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-11-26T14:23:28.166Z.

Veröffentlichung v0.44.0: Apps-Script-Version 76, bestehende Bereitstellung beibehalten. Quellcommit d8ee88a99d25dcdf193f96fd58cfe47b496b58c4. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T08:15:27.486Z.

Veröffentlichung v0.44.1: Apps-Script-Version 77, bestehende Bereitstellung beibehalten. Quellcommit 1bfd63cbd0ed073ba8f3f9ffdb9d014ab561e1ba. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T08:44:39.469Z.

Veröffentlichung v0.45.0: Apps-Script-Version 78, bestehende Bereitstellung beibehalten. Quellcommit dc823b9f57644456aa280eb13f61309cde31b033. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T09:41:27.377Z.

Veröffentlichung v0.46.0: Apps-Script-Version 79, bestehende Bereitstellung beibehalten. Quellcommit e7aef44183ab5c94d7cf326ade6218692d6cc49d. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T11:37:35.585Z.

Veröffentlichung v0.46.1: Apps-Script-Version 80, bestehende Bereitstellung beibehalten. Quellcommit f7c7ec18b9bc8cb91a03c2002d8bb955dc2fcff8. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T12:22:08.184Z.

Veröffentlichung v0.47.0: Apps-Script-Version 81, bestehende Bereitstellung beibehalten. Quellcommit b59f3619d8a9c39820ebd5a63b586326335710a6. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T13:29:50.625Z.

Veröffentlichung v0.48.0: Apps-Script-Version 82, bestehende Bereitstellung beibehalten. Quellcommit 936fb121bc2290b15f42a0cea4d9b50d9096fd74. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-01T19:25:03.817Z.

Veröffentlichung v0.49.0: Apps-Script-Version 83, bestehende Bereitstellung beibehalten. Quellcommit b4a7858d5e56a5563f33d3f4318ad9806b03a28e. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-11T14:39:26.708Z.

Veröffentlichung v0.50.0: Apps-Script-Version 84, bestehende Bereitstellung beibehalten. Quellcommit 0de12a04531969e77a53f0b06d13fc41122d9407. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-11T15:34:21.331Z.

Veröffentlichung v0.51.0: Apps-Script-Version 85, bestehende Bereitstellung beibehalten. Quellcommit f5b87e1b150c48f413e5dc862b1ea9425a168b7f. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-11T16:06:16.549Z.

Veröffentlichung v0.52.0: Apps-Script-Version 86, bestehende Bereitstellung beibehalten. Quellcommit 7828c92acd25af7ae78539bd38f7e1f958791b06. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-16T08:40:42.631Z.

Veröffentlichung v0.53.0: Apps-Script-Version 87, bestehende Bereitstellung beibehalten. Quellcommit b75837f47be8f9213955c90acd86c96a6499c193. Syntax-, Logik- und Browserprüfungen bestanden; Google-Codevergleich bestanden. GitHub-Sicherung/Tag werden anschließend ausgeführt und durch release:verify geprüft. Keine Skripteigenschaften oder Zugriffs-/Ausführungseinstellungen durch diese Veröffentlichung verändert. Live-Funktionstest gesondert dokumentieren. Zeitpunkt: 2026-12-16T09:55:42.073Z.

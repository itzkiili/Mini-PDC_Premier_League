# 🎯 Dartliga – Tabelle & Spieltage

Website für unsere Dartliga: Gesamttabelle, alle Spieltage mit Turnierbaum, Spielerstatistiken und das Saisonfinale. Die Seite läuft kostenlos über **GitHub Pages**. Ergebnisse lassen sich direkt auf der Website eintragen, die Tabelle rechnet sich automatisch.

**➡️ Zur Liga:** https://itzkiili.github.io/Mini-PDC_Premier_League/

---

## Funktionen

- **Gesamttabelle** mit Punkten, Spieltagsiegen, Legs, Differenz, Average, Checkout-Quote, Bonuspunkten und Tipp-Punkten, dazu Trendpfeilen (▲ ▼) seit dem letzten Spieltag
- **Tippspiele** (z. B. zum Grand Slam): im Bearbeiten-Modus über „🔮 Tippspiele“ die Punkte jedes Spielers im Tippspiel eintragen. Wer die meisten hat, gewinnt (bei Gleichstand alle) und bekommt 5 Punkte in der Tabelle (Spalte „Tipp“, kein Bonus; pro Tippspiel änderbar) sowie den Erfolg „Tippkönig“ für 1, 3 und 5 gewonnene Tippspiele. Der Abschnitt **Tippspiele** unter dem Saisonfinale zeigt die Wertung der Saison und – über eine Leiste wie bei den Spieltagen – die Ergebnisse eines Tippspiels
- **Spieltage** mit Turnierbaum (8 Spieler), Turnierbaum plus Verlierergruppe (7 Spieler) oder Dreiergruppen (5–6 Spieler) und der Platzierung des Tages
- **Spielerkarte:** Klick auf einen Namen zeigt Statistiken, den Platzierungsverlauf, die Bilanz gegen jeden Gegner, Lieblings- und Angstgegner
- **Direktvergleich** zweier Spieler: direkte Duelle, Saisonwerte als Balken, gemeinsamer Verlauf
- **Live Scoring:** Während jemand mit dem Live-Zähler zählt, sehen alle anderen das Spiel live – über die Leiste „● LIVE“ über den Spieltagen oder am Spiel im Turnierbaum. Die Live-Ansicht zeigt Rest, Legs, Average, letzte Aufnahmen und Checkout-Weg, auf Wunsch mit Caller-Ansagen und als Vollbild-Tafel (Tablet/Fernseher). Übertragen wird über Firebase (siehe unten)
- **Saisonrückblick:** In der Spielerkarte „🎞 Saisonrückblick“ – Karten zum Durchwischen im Liga-Design (Platz und Punkte, Bilanz, Scoring, Highlights, bester Abend, Lieblings- und Angstgegner, Erfolge der Saison) und „Als Bild teilen“ (1080 × 1350, z. B. für WhatsApp). Bei archivierten Saisons zeigt eine Leiste über der Tabelle alle Rückblicke
- **Spielbericht:** Klick auf ein gespieltes Spiel (im Turnierbaum oder bei den direkten Duellen) zeigt dessen Statistik im Nachhinein – Average, First 9, Checkout-Quote, 100+/140+ und bei Spielen aus dem Live-Zähler auch High Finish, kürzestes Leg, 180er und den Legverlauf
- **Saisonfinale:** vorläufiges Bracket der Top 8 nach aktuellem Tabellenstand
- **Bearbeiten-Modus:** Spieler, Legs, Average, Missed Doubles und Bonuswerte direkt auf der Seite eintragen, mit Passwort geschützt und automatisch auf GitHub gespeichert
- **Regelwerk** als PDF verlinkt
- **Als App** auf Android und iPhone installierbar, auch ohne Internet nutzbar

---

## Spielmodus

| Teilnehmer | Format |
|---|---|
| 8 Spieler | Viertelfinale → Halbfinale (Plätze 1–4) und Platzierungsrunde (Plätze 5–8); jeder Platz wird ausgespielt |
| 7 Spieler | Viertelfinale (eins kampflos) → Halbfinale (Plätze 1–4); die drei Verlierer spielen als Verlierergruppe jeder gegen jeden (Plätze 5–7), bei Gleichstand Stechen |
| 5–6 Spieler | 3 Viertelfinals → Gewinnergruppe (Plätze 1–3) und Verlierergruppe (Plätze 4–6), jeweils jeder gegen jeden; bei Gleichstand Stechen |

Der Ablauf je Spielerzahl steht an einer Stelle: `ABLAEUFE` in `skripte/auswertung/spieltag.js`. Jeder Spieltag besteht aus den Viertelfinals und zwei Bausteinen – oben für die Sieger, unten für die Verlierer –, jeweils **Baum** (Halbfinals, dann Spiel um die Plätze) oder **Tabelle** (jeder gegen jeden).

**Spielformat:** standardmäßig 501 Double Out, Best of 3, großes Finale Best of 5. Für die ganze Saison lässt sich das in `daten/ergebnisse.js` bei `LIGA` ändern, z. B. `modus: { legs: 3, legsFinale: 4 }` für Best of 5 und im Finale Best of 7. Für Spezial-Spieltage wählt man im Bearbeiten-Modus beim Spieltag einen eigenen Modus (siehe unten).

**Punkte pro Spieltag:**

| Platz | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| 7–8 Spieler | 15 | 13 | 11 | 9 | 9 | 7 | 6 | 5 |
| 5–6 Spieler | 15 | 13 | 11 | 9 | 7 | 6 | | |

**Bonuspunkte pro Spieltag:** höchstes Checkout +1, kürzestes Leg +1, jede 180 +1. Bei gleichem Bestwert bekommen alle den Bonus.

**Bei Punktgleichheit in der Gesamttabelle:**
1. Direkter Vergleich (sofern jeder gegen jeden gespielt hat)
2. Legdifferenz über die Saison
3. Gewonnene Spieltage
4. Entscheidungsleg oder Stechen

**Saisonfinale:** 1–8, 4–5, 2–7, 3–6 → Halbfinale → Finale

Das vollständige Regelwerk steht im PDF im Repository.


---

## Ergebnisse eintragen

### Auf der Website (empfohlen)

1. Ganz unten auf **Ergebnisse bearbeiten** klicken und das Passwort eingeben.
2. **+ Neuer Spieltag** anlegen und die Spieler in die Felder A–H eintragen.
   - VF1: A gegen B · VF2: C gegen D · VF3: E gegen F · VF4: G gegen H
   - Bei 5 oder 6 Spielern nur die ersten Felder ausfüllen.
3. Im Turnierbaum die **Legs** mit − / + eintragen. Der Sieger wird automatisch gesetzt. Alternativ einfach auf den Namen des Siegers klicken.
4. Bei einem Spezial-Spieltag unter **Spielmodus an diesem Spieltag** den Modus wählen: Double In, 170er-Legs, Master Out oder einen eigenen Modus mit Startpunkten, Checkout und Gewinnlegs.
5. Optional unter **▾ Average & Doppel** Average und Missed Doubles eintragen und unter **Bonuspunkte** High Finish, kürzestes Leg und 180er.
6. Unten auf **Speichern** klicken. Nach etwa einer Minute sehen alle den neuen Stand.

### Mit dem Live-Zähler

1. Im Turnierbaum bei einem offenen Spiel auf **▶ Live zählen** tippen. Das Format (z. B. Best of 3, 170er-Legs) kommt aus dem Spielmodus des Spieltags und lässt sich vor dem ersten Leg für dieses Spiel ändern.
2. Auswählen, wer das Ausbullen gewonnen hat. Danach wechselt der Anwurf jedes Leg automatisch.
3. Pro Aufnahme die Punkte eintippen (oder Schnellwahl, am Computer auch per Tastatur). Rechts im Feld steht schon, was danach übrig bleibt. **Check** checkt den ganzen Rest aus, **Bust** bei Überworfen, **⌫** löscht eine Ziffer, **↶** macht die letzte Aufnahme rückgängig.
4. Der Zähler fragt nach den **Darts aufs Doppel**, wenn in der Aufnahme ein Doppel-Versuch möglich war: wenn der Spieler vorher auf 50 oder weniger stand (Master Out: 60), nachher auf 50 oder weniger steht (z. B. 60 → 20 geworfen → 40) oder aus einem Zwei-Dart-Finish überworfen hat. Beim Checkout fragt er, mit dem wievielten Dart gecheckt wurde, und wenn es mehrere Möglichkeiten gibt, wie viele Darts aufs Doppel gingen.
   Bei **Double In** fragt er, mit dem wievielten Dart ein Spieler reinkam. 0 Punkte, solange er noch nicht drin ist, zählen ohne Rückfrage als 3 Darts aufs Doppel. Daraus entsteht die **Double-In-Quote** (Endbildschirm, Spielbericht, Spielerkarte).
5. Am Ende **Anmelden & speichern** tippen: Nach der Anmeldung wird das Ergebnis sofort eingetragen und bei GitHub gespeichert. Wer schon angemeldet ist, tippt **Übernehmen & speichern**.

Übernommen werden Legs, Sieger, Checkout-Quote, High Finish, 180er sowie die Aufnahmen 100+ (100–139) und 140+ (140–170). Aufnahmen von 171 bis 179 zählen in der Statistik zu den 180ern (eigene Zahl `n171`), Bonuspunkte gibt es aber nur für echte 180er. Der Average wird immer beim Spiel gespeichert und im Turnierbaum angezeigt; für die Saisonstatistik (Spielerkarte, Vergleich, Erfolge) zählen aber nur Spiele im normalen Modus (501 Double Out). Das kürzeste Leg wird immer übernommen und gibt auch bei Spezial-Spieltagen (z. B. 170er-Legs) den Bonuspunkt; in der Statistik (Spielerkarte, Vergleich, Erfolg „Kurzer Prozess“) zählt es nur im normalen Modus. First-9-Average gibt es nur im normalen Modus, weil er bei Spezial-Modi nicht vergleichbar ist. First 9, 100+ und 140+ gibt es nur für gezählte Spiele; sie erscheinen in der Spielerkarte und im Direktvergleich. Für den Spielbericht speichert der Zähler zusätzlich pro Spiel High Finish, kürzestes Leg und 180er (in `statistik`) sowie den Legverlauf (in `verlauf`: Sieger, Darts und Checkout je Leg).

**Caller-Ansagen:** Mit 🔇/🔊 oben im Zähler lassen sich Ansagen wie im Fernsehen einschalten („One hundred and eighty!“, „No score“, „Kilian, you require 81“, „Game shot, and the match“). Die Einstellung gilt pro Gerät.

**Eigene Ansagen aufnehmen:** Im Bearbeiten-Modus unten auf **🎙 Caller**. Clip für Clip aufnehmen (Sätze, eure Namen, die Zahlen 1–180), anhören, behalten. Die Seite schneidet Stille ab und gleicht die Lautstärke an. Behaltene Aufnahmen funktionieren sofort im Zähler auf diesem Gerät; **Hochladen** schickt alle neuen in einem Commit zu GitHub (`daten/caller/`, Verzeichnis in `daten/caller.js`), danach hören sie alle. Wo ein Clip fehlt, spricht die Handy-Stimme (im Menü „⋯“ Englisch oder Deutsch). Tipp: mit „180“, „No score“, euren Namen und den häufigsten Zahlen anfangen.

Wird der Spielmodus eines Spieltags geändert, übernimmt der Zähler ihn beim nächsten Öffnen. Läuft das Spiel schon, fragt er, ob es mit dem neuen Modus von vorn beginnen soll. Das laufende Spiel bleibt auf dem Handy gespeichert, auch wenn die Seite neu lädt.

### Von Hand

Alle Daten stehen in `ergebnisse.js`. Oben in der Datei steht eine Anleitung zum Aufbau. Wichtig: Namen immer genau gleich schreiben (`"Max"`, nie `"max"`).

---

### Saisonwechsel

1. Im Bearbeiten-Modus (mit GitHub verbunden) auf **Saison abschließen** klicken.
2. Namen der alten Saison, Kürzel (z. B. `2026-27`) und Namen der neuen Saison prüfen und bestätigen.
3. Die Seite archiviert die Saison nach `daten/archiv/2026-27.js`, trägt sie in `daten/saisons.js` ein und beginnt eine leere neue Saison mit denselben Punkte- und Bonusregeln.

Alte Saisons sind oben über die **Saisonauswahl** abrufbar, direkt verlinkbar mit `?saison=2026-27`, und lassen sich nicht mehr bearbeiten.

---

## Dateien

```
index.html          Aufbau der Seite
service-worker.js   startet die App-Funktion (muss im Hauptordner liegen)
daten/
  ergebnisse.js       alle Ergebnisse und Einstellungen der Liga (Daten)
  saisons.js          Liste der archivierten Saisons
  archiv/             abgeschlossene Saisons (eine Datei pro Saison)
  spieler.js          Spielerprofile: Spitzname, Bild, Walk-on-Song
  caller.js           Verzeichnis der eigenen Caller-Aufnahmen
  caller/             die Aufnahmen (WAV)
  bilder/             Profilbilder
  zugang.js           verschlüsselter Zugang für den Bearbeiten-Modus (nicht von Hand ändern)
dokumente/
  Regelwerk.pdf       Regelwerk
app/
  manifest.webmanifest  App-Name, Farben, Icons
  service-worker.js     Offline-Speicher der App (Liste aller Dateien)
  icons/                App-Icons und Favicon
css/
  style.css         Aussehen (Farben, Schrift, Layout)
werkzeuge/
  pruefen.mjs       Prüfung vor dem Hochladen (siehe unten)
  zaehler-test.mjs  Tests für die Logik des Live-Zählers
skripte/
  main.js           Start: einziger Einstiegspunkt, ruft alles in der richtigen Reihenfolge auf
  kern/             Grundlagen, von allen genutzt
    zustand.js        Zustand der Seite (state) und render()
    konstanten.js     Dateipfade, Punkte, Elo-Einstellungen, Namen der Spiele
    daten.js          liest die Dateien aus daten/
    dom.js            Bausteine für Elemente und Fenster
    hilfen.js         kleine Hilfsfunktionen (Zahlen, Base64, Gerätespeicher)
  auswertung/       Berechnungen, ohne etwas anzuzeigen
    spieltag.js       Bauplan je Spielerzahl (ABLAEUFE) aus Baum und Tabelle, Platzierungen, Bonuspunkte
    tabelle.js        Gesamttabelle und Gleichstandsregeln
    elo.js            Elo-Wertung über alle Saisons, Siegchance
    statistik.js      Spielerstatistik, direkte Duelle
    modus.js          Spielmodus: Startpunkte, Double In/Out, Gewinnlegs
    erfolge.js        Erfolge und ihre Stufen (Grenzwerte hier anpassen)
    tippspiel.js      Tippspiele: Gewinner und Punkte für die Tabelle
  anzeige/          alles, was gezeichnet wird
    seite.js          render(): baut die ganze Seite neu auf
    tabelle.js        Gesamttabelle mit Trendpfeilen
    spieltag.js       ein Spieltag mit Turnierbaum oder Gruppen
    saisonfinale.js   vorläufiges Bracket der Top 8
    spielerkarte.js   Spielerkarte
    vergleich.js      Direktvergleich zweier Spieler
    tippspiele.js     Abschnitt „Tippspiele“: Wertung und Ergebnisse
    rueckblick.js     Saisonrückblick (Karten, Bild zum Teilen)
    spielbericht.js   Statistik eines gespielten Spiels (Spielbericht)
    weltrangliste.js  ewige Elo-Rangliste
    naechstes-spiel.js  „Nächstes Spiel“ oben auf der Seite
    erfolge.js        Abzeichen in der Spielerkarte, „🎉 Neu“ am Spieltag
    profil.js         Bild, Spitzname, Walk-on-Song
    saisonauswahl.js  Saisonauswahl und Archiv
    navigation.js     Links auf Spieltage (#spieltag-3)
    fusszeile.js      Fußzeile
  bearbeiten/       Bearbeiten-Modus
    eingabe.js        Eingabefelder: Spieler, Legs, Average, Bonus, Stechen
    leiste.js         Leiste unten: Status, Speichern, Fertig
    anmeldung.js      Passwort, Zugang einrichten, Verbindung zu GitHub
    verschluesselung.js  Token mit dem Passwort ver- und entschlüsseln
    github.js         Dateien bei GitHub lesen und schreiben
    datei.js          ergebnisse.js erzeugen
    speichern.js      Speichern bei GitHub oder als Datei
    zusammenfuehren.js  gleichzeitige Änderungen zusammenführen
    saisonwechsel.js  Saison abschließen
    tippspiele.js     Tippspiele eintragen (Fenster „🔮 Tippspiele“)
    profil-editor.js  Spielerprofil bearbeiten
  zaehler/          Live-Zähler
    spiel.js          Aufnahmen, Bust, Legs, Statistik (reine Berechnung)
    checkout.js       mögliche Finishes und Checkout-Vorschläge
    anzeige.js        Bildschirm des Zählers
    uebernehmen.js    Ergebnis in den Spieltag schreiben
    caller.js         Caller-Ansagen: eigene Aufnahme oder Sprachausgabe
    clips.js          Liste der Clips und woraus eine Ansage besteht
    audio.js          Aufnahmen abspielen, aufbereiten (WAV), auf dem Gerät speichern
    aufnahme.js       Aufnahme-Modus und Hochladen
  app/              Installation als App
    installieren.js   Service Worker, „Als App installieren“
    regelwerk.js      PDF-Ansicht in der App
    aktualisieren.js  Ziehen zum Aktualisieren
    design.js         Hell-/Dunkel-Modus
```

### Am Code arbeiten

- Die Skripte sind **ES-Module** (`import`/`export`). Deshalb funktioniert die Seite nur über einen Webserver, nicht per Doppelklick auf `index.html`. Zum Testen auf dem eigenen Rechner im Ordner `python3 -m http.server` starten und `http://localhost:8000` öffnen.
- Alles, was sich ändert (Daten, Bearbeiten-Modus, Saison), steht in `state` in `skripte/kern/zustand.js`. Nach einer Änderung `render()` aufrufen, im Bearbeiten-Modus `changed()`.
- **Neue Datei in `skripte/`?** In `app/service-worker.js` in die Liste `CORE` eintragen und `CACHE_VERSION` hochzählen. `node werkzeuge/pruefen.mjs` meldet vergessene Einträge, falsche Importe und Tippfehler.
- Änderungen am Zähler: `node werkzeuge/zaehler-test.mjs` prüft Checkouts, Bust, Legs, Statistik und das Übernehmen.

## Automatische Tests

Bei jeder Pull Request und jedem Push auf `main` laufen die Tests als GitHub Action („Tests“, `.github/workflows/tests.yml`): Prüfskript (`werkzeuge/pruefen.mjs`), Zähler und Auswertung (`werkzeuge/zaehler-test.mjs`) und Kicktipp (`werkzeuge/kicktipp-test.mjs`). In der PR erscheint ein grüner Haken oder ein rotes Kreuz; ein Klick darauf zeigt, welcher Test fehlschlägt.

## Aktualität in der App

- Oben unter dem Liga-Namen steht, wann zuletzt gespeichert wurde („Stand: heute 21:43“). Gesetzt beim Speichern in der App und beim Kicktipp-Abruf.
- Der Service Worker fragt alle eigenen Dateien und auch die Seite selbst beim Server nach (GitHub Pages würde Browsern sonst erlauben, sie bis zu 10 Minuten aus dem Zwischenspeicher zu nehmen); ohne Internet zeigt er die gespeicherte Fassung.
- Nach dem Speichern braucht GitHub Pages meist etwa eine Minute. In der installierten App oben nach unten ziehen lädt neu; nach mehr als 10 Minuten im Hintergrund lädt sie von selbst neu.

## Live Scoring (Firebase)

Der Zähler schreibt nach jeder Aufnahme das laufende Spiel (nur die Liste der Aufnahmen) in die **Firebase Realtime Database**; alle Zuschauer hören über die Web-Schnittstelle mit (Server-Sent Events) und rechnen den Stand selbst aus. Es wird keine Firebase-Bibliothek geladen.

- Adresse der Datenbank: `skripte/live/konfig.js` (`LIVE_DB`, leer = Live aus)
- Sicherheitsregeln: `werkzeuge/firebase-regeln.json` – in der Firebase-Konsole unter *Realtime Database → Regeln* einfügen und veröffentlichen. Lesen darf jeder, schreiben nur unter `live/` im Format des Zählers.
- Nach dem Übernehmen oder Verwerfen wird das Spiel gelöscht; alte Einträge (älter als 3 Stunden, beendete nach 15 Minuten) werden nicht mehr angezeigt.
- Im Zähler-Menü lässt sich die Übertragung pro Gerät ausschalten. Die offiziellen Ergebnisse laufen weiter über GitHub.
- **Immer nur ein Handy pro Spiel:** Jedes Gerät überträgt eine zufällige Kennung (`geraet`). Zählt schon ein anderes Handy, wird aus „▶ Live zählen“ ein „● Live ansehen“; kam seit 5 Minuten nichts mehr (z. B. Akku leer), darf ein anderes Handy übernehmen und beim selben Stand weiterzählen. Das alte Handy überträgt dann nicht mehr („⚠ Nicht live“).
- Läuft ein Spiel live, zeigt der Kasten „Nächstes Spiel“ oben dieses Spiel mit Legstand und einem Knopf „● Live ansehen“.
- **Reaktionen:** In der Live-Ansicht tippen Zuschauer 🔥 🎯 👏 😱 😂 – das Emoji fliegt bei allen, die zuschauen, über die Tafel (höchstens eine Reaktion pro Sekunde und Handy; im Zähler selbst nicht). Gespeichert unter `reaktionen/<spiel>` in Firebase; ältere als eine Minute räumt der nächste Absender weg, am Spielende löscht der Zähler alle.
- Die Live-Ansicht ist eine Anzeigetafel im Stil einer TV-Grafik (Format und Leg, je Spieler Bild, Average, Legs und Rest, Checkout-Weg beim Spieler am Wurf) in den Farben der Seite; ⛶ schaltet sie auf Tablet oder Fernseher in den Vollbildmodus.

## Kicktipp abrufen

Die Tipprunde läuft auf [Kicktipp](https://www.kicktipp.de/mini-pdc-premier-league/gesamtuebersicht). Im Bearbeiten-Modus (mit GitHub-Verbindung) holt der Knopf **„⟳ Kicktipp abrufen“** im Abschnitt *Tippspiele* den aktuellen Stand:

1. Die App startet die GitHub Action **„Kicktipp abrufen“** (`.github/workflows/kicktipp.yml`).
2. Die Action liest die Kicktipp-Gesamtübersicht (`werkzeuge/kicktipp.mjs`) und trägt **jeden Kicktipp-Spieltag als Tippspiel** ein („Kicktipp Spieltag 1“ … „Kicktipp Finale“). Die Kicktipp-Punkte sind die Tipp-Punkte; der Beste bekommt **3 Punkte** für die Tabelle (bei Gleichstand jeder Beste).
3. Die App lädt den neuen Stand und meldet, was übernommen wurde.

Tippspiele aus Kicktipp tragen `kicktipp: <Spalte>` und werden bei jedem Abrufen ersetzt; selbst angelegte Tippspiele bleiben unberührt. Ein Kicktipp-Spieltag, der noch läuft, hat vorläufige Werte.

Einstellungen in `werkzeuge/kicktipp.json`: Kicktipp-Gruppe, Punkte für den Besten und `namen` für Kicktipp-Namen, die anders heißen als in der Liga (z. B. `"Kili": "Kilian"`). Nicht zugeordnete Namen meldet die App nach dem Abrufen.

**Der GitHub-Token braucht dafür zusätzlich „Actions: Read and write“.** Ohne diese Berechtigung lässt sich die Action auf GitHub unter *Actions → Kicktipp abrufen → Run workflow* auch von Hand starten.

Tests: `node werkzeuge/kicktipp-test.mjs` (mit einer echten Kicktipp-Seite als Beispiel in `werkzeuge/testdaten/`).

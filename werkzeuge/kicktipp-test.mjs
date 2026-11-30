// Tests für „Kicktipp abrufen“:  node werkzeuge/kicktipp-test.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseRanking, applyKicktipp, rundenName } from "./kicktipp.mjs";
import { parseDataFile } from "../skripte/kern/daten.js";
import { serialize } from "../skripte/bearbeiten/datei.js";
import { tippList, tippPoints } from "../skripte/auswertung/tippspiel.js";

const here = dirname(fileURLToPath(import.meta.url));
const fails = [];
let count = 0;
function eq(name, got, want) {
  count++;
  if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(name + "\n    erwartet: " + JSON.stringify(want) + "\n    erhalten: " + JSON.stringify(got));
}

// Echte Seite (Stand: Tipprunde gerade gestartet, noch keine Punkte)
const echt = readFileSync(join(here, "testdaten/kicktipp-gesamtuebersicht.html"), "utf8");
const r0 = parseRanking(echt);
eq("Echte Seite: Spalten", r0.spalten.map(function (s) { return s.label; }),
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17", "Vi", "Ha", "Fi"]);
eq("Echte Seite: Teilnehmer", r0.teilnehmer, [{ name: "Kilian", punkte: {} }]);

// Gefüllte Tabelle im selben Aufbau wie die echte Seite
const vorlage = echt.match(/<tr class="clickable[^"]*teilnehmer[\s\S]*?<\/tr>/)[0];
function zeile(name, werte) {
  return vorlage.replace(">Kilian<", ">" + name + "<").replace(/(<td class="spieltag spieltag(\d+)" data-index="\d+">)(<\/td>)/g, function (_, a, idx, b) {
    return a + (werte[idx] !== undefined ? '<span class="p">' + werte[idx] + "</span>" : "") + b;
  });
}
const gefuellt = echt.replace(vorlage,
  zeile("Kilian", { 1: 5, 2: 3 }) + zeile("Leon", { 1: 7, 2: 3 }) + zeile("PHILIPP", { 1: 0 }) +
  zeile("Kili Kicker", { 1: 9 }) + zeile("Tommy", { 18: 4 }) + zeile("Ben &amp; Co", {}));
const r1 = parseRanking(gefuellt);
eq("Gefüllt: Punkte gelesen", r1.teilnehmer.map(function (t) { return [t.name, t.punkte]; }),
  [["Kilian", { 1: 5, 2: 3 }], ["Leon", { 1: 7, 2: 3 }], ["PHILIPP", { 1: 0 }], ["Kili Kicker", { 1: 9 }], ["Tommy", { 18: 4 }], ["Ben & Co", {}]]);

const konfig = { punkte: 3, namen: { Tommy: "Tom" } };
const bekannt = ["Kilian", "Leon", "Philipp", "Tom", "Ben"];
const handTipp = { name: "Tippspiel Grand Slam", datum: "15.11.2026", tipps: { Philipp: 16 }, punkte: 5 };
const res = applyKicktipp({ tippspiele: [handTipp] }, r1, konfig, bekannt, "30.11.2026");
eq("Neu angelegt", [res.neu, res.geaendert, res.entfernt], [3, 0, 0]);
eq("Unbekannt gemeldet", res.unbekannt, ["Kili Kicker"]);
eq("Selbst angelegtes Tippspiel bleibt", res.tippspiele[0], handTipp);
eq("Spieltag 1", res.tippspiele[1], { name: "Kicktipp Spieltag 1", datum: "30.11.2026", tipps: { Kilian: 5, Leon: 7, Philipp: 0 }, punkte: 3, kicktipp: 1 });
eq("Viertelfinale über Namens-Zuordnung", res.tippspiele[3], { name: "Kicktipp Viertelfinale", datum: "30.11.2026", tipps: { Tom: 4 }, punkte: 3, kicktipp: 18 });
const pts = tippPoints(tippList({ tippspiele: res.tippspiele }));
eq("Tabellenpunkte: Bester 3, Gleichstand beide 3, Hand-Tippspiel 5", pts, { Philipp: 5, Leon: 6, Kilian: 3, Tom: 3 });
eq("Namen der Runden", ["1", "Vi", "Ha", "Fi"].map(rundenName), ["Kicktipp Spieltag 1", "Kicktipp Viertelfinale", "Kicktipp Halbfinale", "Kicktipp Finale"]);

// Erneut abrufen: Datum bleibt, Änderungen werden ersetzt, leere Spalten entfernt
const r2 = parseRanking(echt.replace(vorlage, zeile("Kilian", { 1: 8, 2: 3 }) + zeile("Leon", { 1: 7, 2: 3 }) + zeile("PHILIPP", { 1: 0 })));
const res2 = applyKicktipp({ tippspiele: res.tippspiele.map(function (t, i) { return i === 1 ? Object.assign({}, t, { datum: "01.12.2026" }) : t; }) }, r2, konfig, bekannt, "05.12.2026");
eq("Zweiter Abruf: Zählung", [res2.neu, res2.geaendert, res2.entfernt], [0, 1, 1]);
eq("Zweiter Abruf: Datum bleibt, Werte neu", [res2.tippspiele[1].datum, res2.tippspiele[1].tipps.Kilian, res2.tippspiele.length], ["01.12.2026", 8, 3]);
eq("Gleicher Stand: keine Änderung", (function () { const x = applyKicktipp({ tippspiele: res2.tippspiele }, r2, konfig, bekannt, "06.12.2026"); return [x.neu, x.geaendert, x.entfernt]; })(), [0, 0, 0]);

// Datei hin und zurück: „kicktipp“ bleibt erhalten
const back = parseDataFile(serialize({ name: "Test", tippspiele: res.tippspiele }, [])).liga.tippspiele;
eq("Datei: kicktipp-Spalte bleibt", back.map(function (t) { return t.kicktipp; }), [undefined, 1, 2, 18]);

// Kaputte Seite: verständlicher Fehler
let msg = "";
try { parseRanking("<html><body>Bitte einloggen</body></html>"); } catch (e) { msg = e.message; }
eq("Fehler ohne Tabelle", /nicht gefunden/.test(msg), true);

if (fails.length) {
  console.log("✗ " + fails.length + " von " + count + " Tests fehlgeschlagen:\n  " + fails.join("\n  "));
  process.exit(1);
}
console.log("✓ " + count + " Tests bestanden.");

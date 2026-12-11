// =====================================================================
//  Tests für die Logik des Live-Zählers (braucht Node.js 18 oder neuer):
//      node werkzeuge/zaehler-test.mjs
// =====================================================================
import { minDarts, checkoutWeg, isPossibleVisit } from "../skripte/zaehler/checkout.js";
import { applyToDay } from "../skripte/zaehler/uebernehmen.js";
import { callsAtStart, callsAfterVisit } from "../skripte/zaehler/caller.js";
import { numberWords, clipCatalog, slug } from "../skripte/zaehler/clips.js";
import { encodeWav } from "../skripte/zaehler/audio.js";
import { serialize } from "../skripte/bearbeiten/datei.js";
import { parseDataFile } from "../skripte/kern/daten.js";
import { resolveDay, cleanupDay } from "../skripte/auswertung/spieltag.js";
import { computeStandings } from "../skripte/auswertung/tabelle.js";
import { doubleOptionsFor, bustDoubles, newMatch, replay, checkVisit, checkoutDoubles, addVisit, undo, summary, isStandard, waitingForIn, visitClass } from "../skripte/zaehler/spiel.js";

let ok = 0;
const fails = [];
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) ok++; else fails.push(name + ": erwartet " + w + ", bekommen " + g);
}

// ---------- Checkouts ----------
eq("170 in 3", minDarts(170, "double"), 3);
eq("169 geht nicht", minDarts(169, "double"), null);
eq("159 geht nicht", minDarts(159, "double"), null);
eq("160 in 3", minDarts(160, "double"), 3);
eq("100 in 2", minDarts(100, "double"), 2);
eq("99 in 3", minDarts(99, "double"), 3);
eq("50 in 1", minDarts(50, "double"), 1);
eq("41 in 2", minDarts(41, "double"), 2);
eq("2 in 1", minDarts(2, "double"), 1);
eq("1 geht nicht", minDarts(1, "double"), null);
eq("Master 180", minDarts(180, "master"), 3);
eq("Master 3", minDarts(3, "master"), 1);
eq("Master 1", minDarts(1, "master"), null);
eq("Single 1", minDarts(1, "single"), 1);
eq("Weg 170", checkoutWeg(170, "double"), ["T20", "T20", "Bull"]);
eq("Weg 100", checkoutWeg(100, "double"), ["T20", "D20"]);
eq("Weg 40", checkoutWeg(40, "double"), ["D20"]);
eq("Weg 32", checkoutWeg(32, "double"), ["D16"]);
eq("179 unmöglich", isPossibleVisit(179), false);
eq("180 möglich", isPossibleVisit(180), true);

// ---------- Ein Spiel: Best of 3, 501 Double Out ----------
const fmt = { start: 501, ein: "single", aus: "double", legsToWin: 2 };
eq("Standard", isStandard(fmt), true);
eq("170 ist kein Standard", isStandard(Object.assign({}, fmt, { start: 170 })), false);
const m = newMatch(["Anna", "Ben"], 0, fmt);

// Leg 1: Anna wirft einen Neun-Darter, Ben dazwischen 60, 60
addVisit(m, 180); addVisit(m, 60); addVisit(m, 180); addVisit(m, 60);
let s = replay(m);
eq("Rest nach 2 Runden", s.rest, [141, 381]);
let c = checkVisit(m, s, 141);
eq("141 ist Checkout", [c.checkout, c.dartOptions, checkoutDoubles(c, 3)], [true, [3], [1]]);
addVisit(m, 141, false, 3, 1);
s = replay(m);
eq("Leg 1 an Anna", s.legs, [1, 0]);
eq("Leg 2 beginnt Ben", [s.legStarter, s.turn], [1, 1]);
eq("Rest zurückgesetzt", s.rest, [501, 501]);

// Leg 2: Ben 100 ×4 = 400, Anna 100 ×4, dann Ben auf 101 -> 61 (Finish möglich, 1 Dart aufs Doppel)
for (let i = 0; i < 4; i++) { addVisit(m, 100); addVisit(m, 100); }
s = replay(m);
eq("Rest Leg 2", s.rest, [101, 101]);
c = checkVisit(m, s, 60);
eq("101 → 41: Doppel-Rückfrage (Rest danach ≤ 50)", [c.bust, c.doubleOptions], [false, [0, 1, 2]]);
addVisit(m, 60, false, 3, 1);         // Ben: 41 Rest, ein Dart aufs Doppel daneben
s = replay(m);
c = checkVisit(m, s, 100);
eq("Bust bei 1 Rest", c.bust, true);
c = checkVisit(m, s, 102);
eq("Bust über 0", c.bust, true);
addVisit(m, 100, true, 3, 0);         // Anna überworfen
s = replay(m);
eq("Bust zählt nicht", s.rest, [101, 41]);
c = checkVisit(m, s, 41);
eq("41 ist Checkout mit 2 oder 3 Darts", c.dartOptions, [2, 3]);
eq("41 mit dem 3. Dart: 1–2 aufs Doppel", checkoutDoubles(c, 3), [1, 2]);
eq("40 mit dem 3. Dart: 1–3 aufs Doppel", checkoutDoubles(checkVisit(m, Object.assign({}, s, { rest: [40, 40] }), 40), 3), [1, 2, 3]);
c = checkVisit(m, s, 179);
eq("179 abgelehnt", !!c.error, true);
addVisit(m, 41, false, 2, 1);         // Ben checkt mit dem 2. Dart
s = replay(m);
eq("1:1", s.legs, [1, 1]);
eq("Leg 3 beginnt Anna", s.turn, 0);

// Rückgängig
const before = JSON.stringify(replay(m));
addVisit(m, 140);
undo(m);
eq("Rückgängig", JSON.stringify(replay(m)), before);

// Leg 3: Anna 501 in 15 Darts
[180, 0, 140, 0, 100, 0, 41, 0].forEach(function (v) { addVisit(m, v); });
s = replay(m);
eq("Anna auf 40", s.rest[0], 40);
addVisit(m, 40, false, 3, 2);
s = replay(m);
eq("Spiel vorbei", [s.done, s.winner, s.legs], [true, 0, [2, 1]]);
eq("Nach dem Ende keine Eingabe", !!checkVisit(m, s, 60).error, true);

const sum = summary(m);
eq("Anna Darts", sum[0].darts, 9 + 15 + 15);
eq("Anna Punkte/Average", Math.round(sum[0].avg * 100) / 100, Math.round((501 * 2 + 400) / 39 * 3 * 100) / 100);
eq("Anna 180er", sum[0].n180, 3);
eq("Anna High Finish", sum[0].hiCo, 141);
eq("Anna kürzestes Leg", sum[0].bestLeg, 9);
eq("Anna Missed", sum[0].miss, (1 + 0 + 2) - 2);
eq("Ben Legs/Darts", [sum[1].legs, sum[1].darts, sum[1].bestLeg], [1, 6 + 17 + 12, 17]);
eq("Ben Missed", sum[1].miss, 2 - 1);

// ---------- First 9, 100+, 140+ ----------
eq("Anna First 9", Math.round(sum[0].f9 * 100) / 100, Math.round((501 + 300 + 420) / 27 * 3 * 100) / 100);
eq("Ben First 9", sum[1].f9, (120 + 300 + 0) / 24 * 3);
eq("Anna 100+/140+ (141 zählt als 140+, Bust nicht)", [sum[0].t100, sum[0].t140], [5, 2]);
eq("Ben 100+/140+", [sum[1].t100, sum[1].t140], [4, 0]);

// ---------- Doppel-Rückfrage: nur wenn ein Versuch möglich war ----------
eq("Rest vorher ≤ 50", [doubleOptionsFor(50, 30, false, "double"), doubleOptionsFor(41, 21, false, "double")], [[0, 1, 2, 3], [0, 1, 2]]);
eq("Rest nachher ≤ 50", [doubleOptionsFor(60, 40, false, "double"), doubleOptionsFor(140, 40, false, "double")], [[0, 1, 2], [0, 1]]);
eq("Nachher > 50: keine Frage", [doubleOptionsFor(60, 60, false, "double"), doubleOptionsFor(140, 80, false, "double"), doubleOptionsFor(180, 120, false, "double")], [null, null, null]);
eq("Kein Finish (169): keine Frage", doubleOptionsFor(169, 40, false, "double"), null);
eq("Master Out bis 60", [doubleOptionsFor(60, 60, false, "master"), doubleOptionsFor(61, 61, false, "master")], [[0, 1, 2, 3], null]);
eq("Single Out nie", doubleOptionsFor(20, 10, false, "single"), null);
{
  const g = newMatch(["A", "B"], 0, { start: 501, ein: "single", aus: "double", legsToWin: 1 });
  const at = function (r) { return Object.assign(replay(g), { rest: [r, r] }); };
  eq("Rest 60, 20 geworfen: 0–2 aufs Doppel", checkVisit(g, at(60), 20).doubleOptions, [0, 1, 2]);
  eq("Rest 60, 0 geworfen: keine Frage (ohne Punkte kein Doppel)", checkVisit(g, at(60), 0).doubleOptions, null);
  eq("Rest 60, Bust: 0–2", [checkVisit(g, at(60), 61).bust, checkVisit(g, at(60), 61).doubleOptions, bustDoubles(g, at(60))], [true, [0, 1, 2], [0, 1, 2]]);
  eq("Rest 140, Bust-Knopf: keine Frage", bustDoubles(g, at(140)), null);
  eq("Rest 40, 20 geworfen: 0–3", checkVisit(g, at(40), 20).doubleOptions, [0, 1, 2, 3]);
  eq("Rest 41, Bust: 0–2 (zwei Darts nötig)", checkVisit(g, at(41), 60).doubleOptions, [0, 1, 2]);
  eq("Checkout 60 mit 3. Dart: 1–2", checkoutDoubles(checkVisit(g, at(60), 60), 3), [1, 2]);
  eq("Checkout 60 mit 2. Dart: genau 1", checkoutDoubles(checkVisit(g, at(60), 60), 2), [1]);
  eq("Checkout 100 mit 3. Dart: 1–2", checkoutDoubles(checkVisit(g, at(100), 100), 3), [1, 2]);
  eq("Checkout 141 mit 3. Dart: genau 1", checkoutDoubles(checkVisit(g, at(141), 141), 3), [1]);
  eq("Checkout 40 mit 2. Dart: 1–2", checkoutDoubles(checkVisit(g, at(40), 40), 2), [1, 2]);
}
eq("Legverlauf", replay(m).legList.map(function (l) { return [l.winner, l.starter, l.darts, l.checkout]; }), [[0, 0, 9, 141], [1, 1, 17, 41], [0, 0, 15, 40]]);

// ---------- Caller-Ansagen ----------
eq("Zahlen in Worten", [0, 7, 19, 26, 40, 41, 100, 101, 140, 171].map(numberWords),
  ["zero", "seven", "nineteen", "twenty-six", "forty", "forty-one", "one hundred", "one hundred and one", "one hundred and forty", "one hundred and seventy-one"]);
{
  // Ansagen nach jeder Aufnahme des ganzen Spiels mitschreiben
  const calls = function (lang) {
    const out = [callsAtStart(m, lang).map(function (c) { return c.text; }).join(" | ")];
    for (let i = 1; i <= m.events.length; i++) {
      const part = Object.assign({}, m, { events: m.events.slice(0, i) });
      const prev = Object.assign({}, m, { events: m.events.slice(0, i - 1) });
      out.push(callsAfterVisit(part, replay(prev), replay(part), lang).map(function (c) { return (c.big ? "!" : "") + c.text; }).join(" | "));
    }
    return out;
  };
  const en = calls("en");
  eq("Start", en[0], "Anna to throw first. Game on!");
  eq("180 betont", en[1], "!One hundred and eighty!");
  eq("Score", en[2], "Sixty");
  eq("You require", en[4], "Sixty | Anna, you require one hundred and forty-one");
  eq("Game shot Leg 1", en[5], "Game shot, and the first leg, Anna! | Ben to throw first.");
  eq("No score bei Bust", en.indexOf("No score | Ben, you require forty-one") > 0, true);
  eq("Game shot Leg 2", en.some(function (t) { return t === "Game shot, and the second leg, Ben! | Anna to throw first."; }), true);
  eq("Game shot Match", en[en.length - 1], "Game shot, and the match, Anna!");
  const de = calls("de");
  eq("Deutsch", [de[0], de[1], de[4], de[5], de[de.length - 1]], [
    "Anna beginnt. Game on!", "!Hundertachtzig!", "60 | Anna, noch 141",
    "Game shot, und das erste Leg: Anna! | Ben beginnt.", "Game shot, und das Match: Anna!"]);
}

// ---------- Clips für eigene Aufnahmen ----------
{
  const cat = clipCatalog(["Kilian", "Jörg Müller"]);
  const ids = cat.map(function (c) { return c.id; });
  eq("Katalog ohne Doppelte", new Set(ids).size, ids.length);
  eq("Zahlen: alle möglichen Aufnahmen 1–180", ids.filter(function (i) { return /^n\d+$/.test(i); }).length, 171);
  eq("Unmögliche fehlen", [ids.indexOf("n179"), ids.indexOf("n163")], [-1, -1]);
  eq("Namen", [ids.indexOf("name_kilian") >= 0, ids.indexOf("name_joerg-mueller") >= 0, slug("Jörg Müller")], [true, true, "joerg-mueller"]);
  eq("Größe", cat.length, 14 + 7 + 2 + 171);
  eq("180 zuerst bei den Zahlen", cat.filter(function (c) { return c.group === "Zahlen"; })[0].id, "n180");
  // Jede Ansage eines ganzen Spiels besteht nur aus Clips des Katalogs
  const all = clipCatalog(m.players).map(function (c) { return c.id; });
  const missing = [];
  for (let i = 0; i <= m.events.length; i++) {
    const part = Object.assign({}, m, { events: m.events.slice(0, i) });
    const calls = i === 0 ? callsAtStart(m, "en")
      : callsAfterVisit(part, replay(Object.assign({}, m, { events: m.events.slice(0, i - 1) })), replay(part), "en");
    calls.forEach(function (c) { (c.parts || []).forEach(function (p) { if (all.indexOf(p) < 0) missing.push(p); }); });
  }
  eq("Alle Clips einer Partie im Katalog", missing, []);
  const g = callsAfterVisit(Object.assign({}, m, { events: m.events.slice(0, 5) }),
    replay(Object.assign({}, m, { events: m.events.slice(0, 4) })), replay(Object.assign({}, m, { events: m.events.slice(0, 5) })), "de");
  eq("Clip-Folge Game shot (auch bei Deutsch)", g.map(function (c) { return c.parts; }), [["gs_leg1", "name_anna"], ["name_ben", "throwfirst"]]);
}
{
  // WAV: Kopf und Länge
  const wav = new DataView(encodeWav(new Float32Array([0, 0.5, -0.5, 1]), 24000));
  const tag = function (o) { return String.fromCharCode(wav.getUint8(o), wav.getUint8(o + 1), wav.getUint8(o + 2), wav.getUint8(o + 3)); };
  eq("WAV-Kopf", [tag(0), tag(8), tag(36), wav.getUint32(24, true), wav.getUint32(40, true), wav.byteLength], ["RIFF", "WAVE", "data", 24000, 8, 52]);
  eq("WAV-Werte", [wav.getInt16(46, true), wav.getInt16(48, true), wav.getInt16(50, true)], [16383, -16384, 32767]);
}

// ---------- Übernehmen ----------
function dayWith(extra) {
  return Object.assign({ nr: 1, spieler: ["Anna", "Ben", "Carl", "Dora", "Emil", "Fritz", "Gabi", "Hans"], sieger: {} }, extra || {});
}
let day = dayWith({ bonus: { "Anna": { co: 150, n180: 1 }, "Ben": { leg: 12 } } });
eq("Übernehmen 501", applyToDay(day, "VF1", m), null);
eq("Legs", day.ergebnisse.VF1, { Anna: 2, Ben: 1 });
eq("Sieger", day.sieger.VF1, "Anna");
eq("Statistik", day.statistik.VF1, {
  Anna: { avg: 107.85, miss: 1, f9: 135.67, t100: 5, t140: 2, co: 141, leg: 9, n180: 3 },
  Ben: { avg: Math.round((120 + 501) / 35 * 3 * 100) / 100, miss: 1, f9: 52.5, t100: 4, t140: 0, co: 41, leg: 17 },
});
{
  // Speichern und wieder einlesen: neue Felder bleiben erhalten, Tabelle summiert sie
  const text = serialize({ name: "Test" }, [day]);
  const back = parseDataFile(text).tage[0];
  eq("Gespeichert", back.statistik.VF1.Anna, { avg: 107.85, miss: 1, f9: 135.67, t100: 5, t140: 2, co: 141, leg: 9, n180: 3 });
  eq("Legverlauf gespeichert", back.verlauf.VF1, day.verlauf.VF1);
  const mt = resolveDay(back, []).matches.VF1;
  eq("Legverlauf ausgewertet", mt.verlauf.map(function (x) { return x.winner; }), day.verlauf.VF1.map(function (x) { return x[0]; }));
  const bad = JSON.parse(JSON.stringify(back)); bad.verlauf.VF1[0][0] = "Zoe";
  cleanupDay(bad);
  eq("Falscher Legverlauf wird entfernt", bad.verlauf, undefined);
  const rows = computeStandings([resolveDay(back, [])]).rows;
  const anna = rows.filter(function (r) { return r.name === "Anna"; })[0];
  eq("Summiert", [anna.f9N, anna.f9Sum, anna.t100, anna.t140, anna.tN], [1, 135.67, 5, 2, 1]);
}
eq("Bonus: höheres Finish bleibt, 180er addiert, kürzestes Leg", day.bonus.Anna, { co: 150, n180: 4, leg: 9 });
eq("Bonus: kürzeres Leg bleibt", day.bonus.Ben, { leg: 12, co: 41 });
eq("Zweimal übernehmen geht nicht", typeof applyToDay(day, "VF1", m), "string");

// Spezial-Modus: 170er-Legs, First to 1 – nur Legs, Checkout-Quote, High Finish, 180er
const sp = newMatch(["Anna", "Ben"], 0, { start: 170, ein: "single", aus: "double", legsToWin: 1 });
addVisit(sp, 60); addVisit(sp, 100); addVisit(sp, 110, false, 3, 2);
day = dayWith();
eq("Übernehmen Spezial", applyToDay(day, "VF1", sp), null);
eq("Spezial: Legs", day.ergebnisse.VF1, { Anna: 1, Ben: 0 });
eq("Spezial: Average gespeichert, kein First 9", day.statistik.VF1, { Anna: { avg: 85, miss: 1, t100: 1, t140: 0, co: 110, leg: 6 }, Ben: { avg: 100, miss: 0, t100: 1, t140: 0 } });
{
  // Spezial-Spieltag: Average steht beim Spiel, zählt aber nicht für die Saison
  day.modus = { start: 170, legsPlus: 1 };
  const r = resolveDay(day, []);
  eq("Spezial-Spieltag erkannt", [r.standard, r.matches.VF1.stats.Anna.avg], [false, 85]);
  const anna = computeStandings([r]).rows.filter(function (x) { return x.name === "Anna"; })[0];
  eq("Saison ohne Spezial-Average, Checkout zählt", [anna.avgN, anna.coHit, anna.coMiss, anna.t100], [0, 1, 1, 1]);
  delete day.modus;
  const a2 = computeStandings([resolveDay(day, [])]).rows.filter(function (x) { return x.name === "Anna"; })[0];
  eq("Normaler Spieltag zählt Average", [resolveDay(day, []).standard, a2.avgN, a2.avgSum], [true, 1, 85]);
}
eq("Spezial: High Finish und kürzestes Leg (nur Bonus)", day.bonus, { Anna: { co: 110, leg: 6 } });

// ---------- Double In ----------
{
  const f = { start: 101, ein: "double", aus: "double", legsToWin: 1 };
  const m = newMatch(["Anna", "Ben"], 0, f);
  eq("Double In: am Anfang nicht drin", waitingForIn(m, replay(m)), true);
  addVisit(m, 0, false, 3, 0, 3);    // Anna: 3 Darts aufs Doppel, nicht rein
  addVisit(m, 40, false, 3, 0, 1);   // Ben: mit dem 1. Dart rein
  eq("Double In: Anna noch nicht drin", waitingForIn(m, replay(m)), true);
  addVisit(m, 61, false, 3, 0, 2);   // Anna: mit dem 2. Dart rein, Rest 40
  eq("Double In: Ben schon drin", waitingForIn(m, replay(m)), false);
  addVisit(m, 0, false, 3, 0);       // Ben: drin, keine Rückfrage
  addVisit(m, 40, false, 1, 1);      // Anna checkt
  const sum = summary(m);
  eq("Double In: Anna", [sum[0].inTry, sum[0].inHit], [5, 1]);
  eq("Double In: Ben", [sum[1].inTry, sum[1].inHit], [1, 1]);
  eq("Normaler Beginn: nie warten", waitingForIn(newMatch(["A", "B"], 0, { start: 501, ein: "single", aus: "double", legsToWin: 1 }), replay(newMatch(["A", "B"], 0, { start: 501, ein: "single", aus: "double", legsToWin: 1 }))), false);
  const day = { nr: 1, spieler: ["Anna", "Ben", "", "", "", "", "", ""], modus: { start: 101, ein: "double" } };
  eq("Double In: übernehmen", applyToDay(day, "VF1", m), null);
  eq("Double In: gespeichert", [day.statistik.VF1.Anna.inTry, day.statistik.VF1.Anna.inHit, day.statistik.VF1.Anna.inDarts, day.statistik.VF1.Ben.inTry], [5, 1, undefined, 1]);
  const back = parseDataFile(serialize({ name: "Test" }, [day])).tage[0];
  eq("Double In: Datei hin und zurück", back.statistik.VF1.Anna, day.statistik.VF1.Anna);
  const row = computeStandings([resolveDay(back, [])]).rows.filter(function (x) { return x.name === "Anna"; })[0];
  eq("Double In: Saisonwerte", [row.inTry, row.inHit], [5, 1]);
}

// ---------- 171–179 zählen zu den 180ern (Statistik), Bonus nur für 180 ----------
{
  eq("visitClass", [170, 171, 177, 179, 180, 140, 100].map(visitClass), ["t140", "t171", "t171", "t171", "t180", "t140", "t100"]);
  const m = newMatch(["Anna", "Ben"], 0, { start: 501, ein: "single", aus: "double", legsToWin: 1 });
  [[177, 0], [180, 0], [104, 0], [40, 1]].forEach(function (v, i) {
    addVisit(m, v[0], false, v[1] ? 1 : 3, v[1]);
    if (i < 3) addVisit(m, 0, false, 3, 0);
  });
  const p = summary(m)[0];
  eq("171+: getrennt gezählt", [p.n180, p.n171, p.t140, p.t100], [1, 1, 0, 1]);
  const day = { nr: 1, spieler: ["Anna", "Ben", "", "", "", "", "", ""] };
  applyToDay(day, "VF1", m);
  eq("171+: Statistik n171, Bonus nur 180", [day.statistik.VF1.Anna.n180, day.statistik.VF1.Anna.n171, day.bonus.Anna.n180], [1, 1, 1]);
  const back = parseDataFile(serialize({ name: "Test" }, [day])).tage[0];
  eq("171+: Datei hin und zurück", back.statistik.VF1.Anna.n171, 1);
  const row = computeStandings([resolveDay(back, [])]).rows.filter(function (x) { return x.name === "Anna"; })[0];
  eq("171+: Saisonwert", row.n171, 1);
}

// ---------- „Stand: …“ oben auf der Seite ----------
{
  const { standText } = await import("../skripte/anzeige/seite.js");
  const now = new Date(2026, 11, 6, 22, 15);
  eq("Stand heute", standText(new Date(2026, 11, 6, 21, 43).toISOString(), now), "heute 21:43");
  eq("Stand gestern", standText(new Date(2026, 11, 5, 23, 59).toISOString(), now), "gestern 23:59");
  eq("Stand älter", standText(new Date(2026, 10, 28, 21, 5).toISOString(), now), "28.11. 21:05");
  eq("Stand letztes Jahr", standText(new Date(2025, 11, 30, 20, 0).toISOString(), now), "30.12.2025 20:00");
  eq("Ohne Stand", [standText(null, now), standText("kaputt", now)], ["", ""]);
}

// ---------- Sets (Finals) ----------
{
  const F = { start: 101, ein: "single", aus: "double", legsToWin: 2, setsToWin: 2 };
  const m = newMatch(["Anna", "Ben"], 0, F);
  const winLeg = function (p) {
    if (replay(m).turn !== p) addVisit(m, 0, false, 3, 0);
    addVisit(m, 61, false, 3, 0);
    addVisit(m, 0, false, 3, 0);
    addVisit(m, 40, false, 1, 1);
  };
  const starters = [];
  const plan = [0, 1, 0, 1, 1, 0, 0];   // Set 1: 2:1 Anna, Set 2: 0:2, Set 3: 2:0
  plan.forEach(function (p, k) {
    const before = replay(m);
    starters.push(before.legStarter);
    winLeg(p);
    if (k === 2) {
      const calls = callsAfterVisit(m, replay(Object.assign({}, m, { events: m.events.slice(0, -1) })), replay(m), "en");
      eq("Sets: Ansage nach Set 1", calls[0].text, "Game shot, and the first set, Anna!");
    }
    if (k === 3) {
      const calls = callsAfterVisit(m, replay(Object.assign({}, m, { events: m.events.slice(0, -1) })), replay(m), "en");
      eq("Sets: erstes Leg im Set 2", calls[0].text, "Game shot, and the first leg, Ben!");
    }
  });
  const s = replay(m);
  eq("Sets: Ergebnis", [s.done, s.winner, s.sets], [true, 0, [2, 1]]);
  eq("Sets: Legs je Set", s.setList.map(function (x) { return x.legs; }), [[2, 1], [0, 2], [2, 0]]);
  eq("Sets: Anwurf wechselt je Leg und je Set", starters, [0, 1, 0, 1, 0, 0, 1]);
  eq("Sets: Set-Nummer im Legverlauf", s.legList.map(function (l) { return l.set; }), [1, 1, 1, 2, 2, 3, 3]);
  const sum = summary(m);
  eq("Sets: Summary", [sum[0].sets, sum[1].sets, sum[0].setAvg.length, sum[0].setMiss], [2, 1, 3, [0, 0, 0]]);
  eq("Sets: Average je Set", sum[0].setAvg.map(function (v) { return Math.round(v); }), [55, 0, 76]);
  // Ohne Sets: Legverlauf wie bisher ohne Set-Nummer
  const m2 = newMatch(["Anna", "Ben"], 0, { start: 101, ein: "single", aus: "double", legsToWin: 1 });
  addVisit(m2, 61, false, 3, 0); addVisit(m2, 0, false, 3, 0); addVisit(m2, 40, false, 1, 1);
  eq("Ohne Sets: kein set im Leg", "set" in replay(m2).legList[0], false);

  // Übernehmen in die Finals
  const day = { nr: 8, finals: true, modus: { sets: 2, setsFinale: 3, legsSet: 2 },
    spieler: ["Anna", "Ben", "Carl", "Dora", "Emil", "Fritz", "Gabi", "Hans"], sieger: {} };
  eq("Finals: übernehmen", applyToDay(day, "VF1", m), null);
  eq("Finals: Sets als Ergebnis", day.ergebnisse.VF1, { Anna: 2, Ben: 1 });
  eq("Finals: Verlauf mit Set", day.verlauf.VF1[3], ["Ben", 4, 40, 2]);
  eq("Finals: Average je Set", day.statistik.VF1.Anna.sa.length, 3);
  const r = resolveDay(day, []);
  const mt = r.matches.VF1;
  eq("Finals: Auswertung", [r.finals, mt.isSets, mt.score, mt.legScore, mt.saetze.length, mt.winner], [true, true, { a: 2, b: 1 }, { a: 4, b: 3 }, 3, "Anna"]);
  eq("Finals: keine Tabellenpunkte", computeStandings([r]).rows.length, 0);
  // Speichern und wieder laden
  const back = parseDataFile(serialize({ name: "T" }, [day])).tage[0];
  eq("Finals: Datei", [back.finals, back.modus, back.verlauf.VF1[3], back.statistik.VF1.Anna.sa.length],
    [true, { sets: 2, setsFinale: 3, legsSet: 2 }, ["Ben", 4, 40, 2], 3]);
  // Rahmen ums Profilbild: erst mit entschiedenem Finale
  const z2 = await import("../skripte/kern/zustand.js");
  const { finalsPodium } = await import("../skripte/auswertung/statistik.js");
  const altRes = z2.state.resolved;
  z2.state.resolved = [resolveDay(day, [])];
  eq("Rahmen: Finals laufen noch", finalsPodium(), {});
  Object.assign(day.sieger, { VF2: "Carl", VF3: "Emil", VF4: "Gabi", HF1: "Anna", HF2: "Emil", Finale: "Emil", P3: "Carl" });
  z2.state.resolved = [resolveDay(day, [])];
  const pod = finalsPodium();
  eq("Rahmen: Platz 1–3", [pod.Emil.place, pod.Anna.place, pod.Carl.place, Object.keys(pod).length], [1, 2, 3, 3]);
  z2.state.resolved = altRes;
  // Modus: Sets für Finale länger
  const mod = await import("../skripte/auswertung/modus.js");
  const dm = mod.dayModus(day, {});
  eq("Finals: Format VF/Finale", [mod.matchFormat(day, {}, "VF1"), mod.matchFormat(day, {}, "Finale").setsToWin],
    [{ start: 501, ein: "single", aus: "double", legsToWin: 2, setsToWin: 2 }, 3]);
  eq("Finals: Text", mod.lengthText(dm, "Finale"), "Best of 5 Sets (je Best of 3 Legs)");
  eq("Ohne Sets: Format unverändert", mod.matchFormat({}, {}, "VF1"), { start: 501, ein: "single", aus: "double", legsToWin: 2 });
}

// ---------- Streichergebnisse ----------
{
  const z = await import("../skripte/kern/zustand.js");
  const { streichAnzahl } = await import("../skripte/auswertung/tabelle.js");
  const altLiga = z.state.liga;
  const tag = function (nr, spieler, sieger, bonus) { return { nr: nr, spieler: spieler, sieger: sieger, bonus: bonus || {} }; };
  // 5 Spieler: Dreiergruppen; Platz 1 = 15, Platz 2 = 13 … (Standard-Punkte)
  const P5 = ["Anna", "Ben", "Carl", "Dora", "Emil"];
  const voll = function (nr, order, bonus) {
    // VF1: A-B, VF2: C-D, VF3: E-frei; order = Sieger der Spiele, damit die Plätze eindeutig sind
    return tag(nr, order.spieler, order.sieger, bonus);
  };
  const s1 = { spieler: P5, sieger: { VF1: "Anna", VF2: "Carl", G1: "Anna", G2: "Carl", G3: "Anna", V1: "Ben", V2: "Dora", V3: "Ben" } };
  const s2 = { spieler: ["Ben", "Anna", "Carl", "Dora", "Emil"], sieger: { VF1: "Ben", VF2: "Carl", G1: "Ben", G2: "Carl", G3: "Ben", V1: "Anna", V2: "Dora", V3: "Anna" } };
  const s3 = { spieler: ["Ben", "Carl", "Dora", "Emil", "Finn"], sieger: { VF1: "Ben", VF2: "Dora", G1: "Ben", G2: "Dora", G3: "Ben", V1: "Carl" } };
  const days = [voll(1, s1, { Anna: { n180: 2 } }), voll(2, s2), voll(3, s3)];
  z.state.liga = { name: "T", punkte: [15, 13, 11, 9, 9, 7, 6, 5], punkteKlein: [15, 13, 11, 9, 7, 6] };
  const ohne = computeStandings(days.map(function (d) { return resolveDay(d, []); })).rows;
  z.state.liga.streichen = 1;
  const res = days.map(function (d) { return resolveDay(d, []); });
  eq("Streichen: Testtage abgeschlossen", res.map(function (d) { return d.complete; }), [true, true, true]);
  const mit = computeStandings(res).rows;
  const row = function (rows, n) { return rows.filter(function (r) { return r.name === n; })[0]; };
  eq("Streichen: Anzahl", [streichAnzahl({}), streichAnzahl({ streichen: 2 }), streichAnzahl({ streichen: "x" })], [0, 2, 0]);
  eq("Streichen: Anna fehlt an ST 3 → Fehltag gestrichen, Bonus bleibt",
    [row(mit, "Anna").points, row(ohne, "Anna").points, row(mit, "Anna").struck], [row(ohne, "Anna").points, row(ohne, "Anna").points, [{ nr: 3, points: 0, absent: true }]]);
  const ben = row(mit, "Ben");
  eq("Streichen: Ben schlechtester Tag", [ben.struck.length, ben.struck[0].nr, ben.rawPoints - ben.points], [1, 1, ben.struck[0].points]);
  eq("Streichen: Summe", mit.every(function (r) { return r.rawPoints - r.points === r.struck.reduce(function (s, x) { return s + x.points; }, 0); }), true);
  // Nicht mehr abgeschlossene Spieltage als Streicher: nichts streichen
  z.state.liga.streichen = 3;
  eq("Streichen: zu wenige Spieltage", computeStandings(res).rows.every(function (r) { return !r.struck.length; }), true);
  // Datei
  z.state.liga.streichen = 1;
  eq("Streichen: Datei", parseDataFile(serialize(z.state.liga, [])).liga.streichen, 1);
  z.state.liga = altLiga;
}

// ---------- Saisonrückblick (mit den echten Daten) ----------
{
  const fs = await import("node:fs");
  const z = await import("../skripte/kern/zustand.js");
  const { parseDataFile } = await import("../skripte/kern/daten.js");
  const { resolveAll } = await import("../skripte/auswertung/spieltag.js");
  const { computeStandings } = await import("../skripte/auswertung/tabelle.js");
  const { playerStats } = await import("../skripte/auswertung/statistik.js");
  const { recapFor } = await import("../skripte/auswertung/rueckblick.js");
  // Laufende Saison; ist sie noch leer (neue Saison), die letzte archivierte
  let d = parseDataFile(fs.readFileSync(new URL("../daten/ergebnisse.js", import.meta.url), "utf8"));
  if (!d.tage.some(function (x) { return (x.spieler || []).some(Boolean) && Object.keys(x.sieger || {}).length; })) {
    const dir = new URL("../daten/archiv/", import.meta.url);
    const last = fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f); }).sort().pop();
    d = parseDataFile(fs.readFileSync(new URL(last, dir), "utf8"));
  }
  const alt = { liga: z.state.liga, days: z.state.days, resolved: z.state.resolved, rows: z.state.rows };
  z.state.liga = d.liga; z.state.days = d.tage; z.state.resolved = resolveAll(d.tage);
  z.state.rows = computeStandings(z.state.resolved).rows;
  const top = z.state.rows[0];
  const r = recapFor(top.name), st = playerStats(top.name);
  eq("Rückblick: Platz und Punkte wie Tabelle", [r.rank, r.points], [top.rank, top.points]);
  eq("Rückblick: Bilanz wie Spielerkarte", [r.matches.w, r.matches.l, r.n180 >= st.n180], [st.w, st.l, true]);
  const siege = z.state.resolved.filter(function (x) { return !x.finals && x.places.some(function (p) { return p.place === 1 && p.name === top.name; }); }).length;
  eq("Rückblick: Spieltagsiege", r.dayWins, siege);
  // Saisonübergreifend: dieselbe Saison als Archiv + laufend → Zähler doppelt, Bestwerte gleich
  {
    const { careerStats } = await import("../skripte/auswertung/statistik.js");
    const altS = { seasons: z.state.seasons, archives: z.state.archives, view: z.state.archiveView };
    const one = careerStats(top.name);
    eq("Karriere: eine Saison wie Spielerkarte", [one.n180, one.hiCo, one.bestLeg, one.dec, one.seasons], [st.n180, st.hiCo, st.bestLeg, st.dec, 1]);
    z.state.seasons = [{ id: "x1", name: "Vorher" }]; z.state.archives = { x1: d.tage }; z.state.archiveView = null;
    const two = careerStats(top.name);
    eq("Karriere: zwei Saisons", [two.n180, two.t140, two.dec, two.hiCo, two.bestLeg, two.seasons], [2 * st.n180, 2 * st.t140, 2 * st.dec, st.hiCo, st.bestLeg, 2]);
    z.state.seasons = altS.seasons; z.state.archives = altS.archives; z.state.archiveView = altS.view;
  }
  eq("Rückblick: bester Abend ist ein Spieltag des Spielers", z.state.resolved.some(function (x) { return x.nr === r.bestDay.nr && x.players.indexOf(top.name) >= 0; }), true);
  eq("Rückblick: bester Average ≥ Saison-Average", !r.bestAvg || r.avg === null || r.bestAvg.value >= r.avg, true);
  eq("Rückblick: Unbekannter Spieler", recapFor("Niemand"), null);
  Object.assign(z.state, alt);
}

if (fails.length) {
  console.log("✗ " + fails.length + " von " + (ok + fails.length) + " Tests fehlgeschlagen:\n  " + fails.join("\n  "));
  process.exit(1);
}
console.log("✓ " + ok + " Tests bestanden.");

// =====================================================================
//  Kicktipp abrufen: liest die Gesamtübersicht der Kicktipp-Gruppe und
//  trägt jeden Kicktipp-Spieltag als Tippspiel in daten/ergebnisse.js ein.
//  Läuft in der GitHub Action „Kicktipp abrufen“ (.github/workflows/kicktipp.yml),
//  gestartet über den Knopf in der App. Einstellungen: werkzeuge/kicktipp.json
//
//    node werkzeuge/kicktipp.mjs                      Kicktipp laden, Datei ändern
//    node werkzeuge/kicktipp.mjs --html beispiel.html  statt Kicktipp eine Datei lesen
//    node werkzeuge/kicktipp.mjs --nachricht datei     Commit-Text in datei schreiben
//
//  Regeln: Jede Spalte (1–17, Vi, Ha, Fi) mit mindestens einem Wert wird ein
//  Tippspiel „Kicktipp …“; die Kicktipp-Punkte sind die Tipp-Punkte, der Beste
//  bekommt die Punkte aus der Konfiguration (bei Gleichstand jeder Beste).
//  Tippspiele aus Kicktipp tragen „kicktipp: Spalte“ und werden beim nächsten
//  Abrufen ersetzt; selbst angelegte Tippspiele bleiben unberührt.
// =====================================================================
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const RUNDEN = { Vi: "Viertelfinale", Ha: "Halbfinale", Fi: "Finale" };

function decode(s) {
  return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(Number(n)); })
    .replace(/&#x([0-9a-f]+);/gi, function (_, n) { return String.fromCharCode(parseInt(n, 16)); });
}
function text(html) { return decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim(); }

// ---------------------------------------------------------------------
//  HTML der Gesamtübersicht auswerten
//  Ergebnis: { spalten: [{ index, label }], teilnehmer: [{ name, punkte: { index: zahl } }] }
// ---------------------------------------------------------------------
export function parseRanking(html) {
  const start = html.search(/<table[^>]*id="ranking"/);
  if (start < 0) throw new Error("Tabelle „ranking“ nicht gefunden – hat Kicktipp die Seite umgebaut, oder ist die Übersicht nicht öffentlich?");
  const table = html.slice(start, html.indexOf("</table>", start));
  const head = (table.match(/<thead[\s\S]*?<\/thead>/) || [""])[0];
  const spalten = [];
  head.replace(/<th[^>]*data-index="(\d+)"[^>]*>([\s\S]*?)<\/th>/g, function (_, idx, inner) {
    spalten.push({ index: Number(idx), label: text(inner) });
    return "";
  });
  if (!spalten.length) throw new Error("Keine Spieltag-Spalten in der Kicktipp-Tabelle gefunden.");
  const teilnehmer = [];
  const rows = table.match(/<tr[^>]*class="[^"]*\bteilnehmer\b[^"]*"[^>]*>[\s\S]*?<\/tr>/g) || [];
  rows.forEach(function (row) {
    const nm = row.match(/class="mg_name"[^>]*>([\s\S]*?)<\/div>/) || row.match(/<td[^>]*class="[^"]*\bname\b[^"]*"[^>]*>([\s\S]*?)<\/td>/);
    const name = nm ? text(nm[1]) : "";
    if (!name) return;
    const punkte = {};
    row.replace(/<td[^>]*data-index="(\d+)"[^>]*>([\s\S]*?)<\/td>/g, function (_, idx, inner) {
      const m = text(inner).match(/-?\d+/);
      if (m) punkte[Number(idx)] = Number(m[0]);
      return "";
    });
    teilnehmer.push({ name: name, punkte: punkte });
  });
  return { spalten: spalten, teilnehmer: teilnehmer };
}

// Name des Tippspiels zu einer Kicktipp-Spalte
export function rundenName(label) {
  return "Kicktipp " + (RUNDEN[label] || (/^\d+$/.test(label) ? "Spieltag " + label : label));
}

// ---------------------------------------------------------------------
//  Tippspiele in LIGA einrechnen
//  bekannt: alle Namen der Liga; heute: „TT.MM.JJJJ“ für neue Tippspiele
//  Ergebnis: { tippspiele, neu, geaendert, entfernt, unbekannt }
// ---------------------------------------------------------------------
export function applyKicktipp(liga, ranking, konfig, bekannt, heute) {
  const alt = Array.isArray(liga.tippspiele) ? liga.tippspiele : [];
  const zuordnung = {};
  Object.keys(konfig.namen || {}).forEach(function (k) { zuordnung[k.toLowerCase()] = konfig.namen[k]; });
  const byLower = {};
  bekannt.forEach(function (n) { byLower[n.toLowerCase()] = n; });
  const unbekannt = [];
  const ligaName = function (kt) {
    const l = kt.toLowerCase();
    if (zuordnung[l]) return zuordnung[l];
    if (byLower[l]) return byLower[l];
    if (unbekannt.indexOf(kt) < 0) unbekannt.push(kt);
    return null;
  };
  const punkte = Number(konfig.punkte) || 3;
  const neueListe = alt.filter(function (t) { return t.kicktipp === undefined || t.kicktipp === null; });
  let neu = 0, geaendert = 0;
  const gesehen = {};
  ranking.spalten.forEach(function (sp) {
    const tipps = {};
    ranking.teilnehmer.forEach(function (tn) {
      if (tn.punkte[sp.index] === undefined) return;
      const n = ligaName(tn.name);
      if (n) tipps[n] = tn.punkte[sp.index];
    });
    if (!Object.keys(tipps).length) return;          // noch nicht gespielt
    gesehen[sp.index] = true;
    const vorher = alt.filter(function (t) { return Number(t.kicktipp) === sp.index; })[0];
    const eintrag = { name: rundenName(sp.label), datum: vorher && vorher.datum ? vorher.datum : heute,
      tipps: tipps, punkte: punkte, kicktipp: sp.index };
    if (!vorher) neu++;
    else if (JSON.stringify(vorher.tipps || {}) !== JSON.stringify(tipps) || Number(vorher.punkte) !== punkte || vorher.name !== eintrag.name) geaendert++;
    neueListe.push(eintrag);
  });
  const entfernt = alt.filter(function (t) { return t.kicktipp !== undefined && t.kicktipp !== null && !gesehen[Number(t.kicktipp)]; }).length;
  return { tippspiele: neueListe, neu: neu, geaendert: geaendert, entfernt: entfernt, unbekannt: unbekannt };
}

function heuteText() {
  return new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" });
}

// ---------------------------------------------------------------------
//  Ausführen
// ---------------------------------------------------------------------
async function main(argv) {
  const arg = function (name) { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
  const konfig = JSON.parse(readFileSync(join(root, "werkzeuge/kicktipp.json"), "utf8"));
  let html;
  if (arg("--html")) html = readFileSync(arg("--html"), "utf8");
  else {
    const url = "https://www.kicktipp.de/" + konfig.gruppe + "/gesamtuebersicht" + (konfig.tippsaisonId ? "?tippsaisonId=" + konfig.tippsaisonId : "");
    const r = await fetch(url, { headers: { "User-Agent": "Mini-PDC-Liga (GitHub Action Kicktipp abrufen)" } });
    if (!r.ok) throw new Error("Kicktipp antwortet mit Fehler " + r.status + " (" + url + ").");
    html = await r.text();
  }
  const ranking = parseRanking(html);

  const { parseDataFile, parseProfilesFile } = await import("../skripte/kern/daten.js");
  const { serialize } = await import("../skripte/bearbeiten/datei.js");
  const file = join(root, "daten/ergebnisse.js");
  const before = readFileSync(file, "utf8");
  const data = parseDataFile(before);
  let profile = {};
  try { profile = parseProfilesFile(readFileSync(join(root, "daten/spieler.js"), "utf8")); } catch (e) { profile = {}; }
  const bekannt = {};
  (data.tage || []).forEach(function (d) { (d.spieler || []).forEach(function (n) { if (n) bekannt[String(n).trim()] = true; }); });
  Object.keys(profile).forEach(function (n) { bekannt[n] = true; });

  const res = applyKicktipp(data.liga, ranking, konfig, Object.keys(bekannt), heuteText());
  const liga = Object.assign({}, data.liga);
  if (res.tippspiele.length) liga.tippspiele = res.tippspiele; else delete liga.tippspiele;
  liga.stand = new Date().toISOString();   // „Stand: …“ oben auf der Seite
  // Nur schreiben, wenn sich an den Kicktipp-Tippspielen etwas geändert hat
  const changed = !!(res.neu || res.geaendert || res.entfernt);
  if (changed) writeFileSync(file, serialize(liga, data.tage));

  const teile = [];
  if (res.neu) teile.push(res.neu + " neu");
  if (res.geaendert) teile.push(res.geaendert + " aktualisiert");
  if (res.entfernt) teile.push(res.entfernt + " entfernt");
  let nachricht = teile.length ? "Kicktipp übernommen: " + teile.join(", ") : "Kicktipp: keine Änderung";
  if (res.unbekannt.length) nachricht += "\n\nNicht zugeordnet (werkzeuge/kicktipp.json, „namen“): " + res.unbekannt.join(", ");
  console.log(nachricht);
  console.log("Spalten: " + ranking.spalten.length + ", Teilnehmer: " + ranking.teilnehmer.map(function (t) { return t.name; }).join(", "));
  if (arg("--nachricht")) writeFileSync(arg("--nachricht"), nachricht + "\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).catch(function (e) { console.error("Fehler: " + (e && e.message ? e.message : e)); process.exit(1); });
}

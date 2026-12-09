// =====================================================================
//  Saison beenden (Bearbeiten-Modus)
//  Friert die Tabelle ein und legt die Finals an: ein Spieltag mit
//  finals: true und den 8 Besten der Abschlusstabelle,
//  Viertelfinale 1–8, 4–5, 2–7, 3–6 (danach Halbfinale, Finale, Platz 3
//  und die Platzierungsrunde wie an einem Spieltag mit 8 Spielern).
//  Gespielt wird mit Sets (MODUS_FINALS, im Modus der Finals änderbar).
// =====================================================================
import { el, getDialog, openDialog, closeButton } from "../kern/dom.js";
import { clone } from "../kern/hilfen.js";
import { state, changed, finalsDay, viewingArchive } from "../kern/zustand.js";
import { MODUS_FINALS, dayModus, lengthText } from "../auswertung/modus.js";
import { computeStandings } from "../auswertung/tabelle.js";

// Reihenfolge der Tabellenplätze für Spieler A–H
export const SETZUNG = [1, 8, 4, 5, 2, 7, 3, 6];

// Kann die Saison jetzt beendet werden?
export function canEndSeason() {
  return !viewingArchive() && !finalsDay() && state.days.some(function (d) { return !d.finals; });
}

// Spieler A–H aus der Tabelle (fehlende Plätze = null)
export function finalsPlayers(rows) {
  return SETZUNG.map(function (place) {
    const r = rows[place - 1];
    return r && r.points > 0 ? r.name : null;
  });
}

function today() {
  const now = new Date();
  const pad = function (n) { return (n < 10 ? "0" : "") + n; };
  return pad(now.getDate()) + "." + pad(now.getMonth() + 1) + "." + now.getFullYear();
}

export function createFinals() {
  const st = computeStandings(state.resolved.filter(function (d) { return !d.finals; }));
  const nr = state.days.reduce(function (mx, d) { return Math.max(mx, Number(d.nr) || 0); }, 0) + 1;
  state.days.push({
    nr: nr,
    finals: true,
    datum: today(),
    modus: clone(MODUS_FINALS),
    spieler: finalsPlayers(st.rows),
    sieger: {},
  });
  state.currentIdx = state.days.length - 1;
  if (state.liga.aktuell != null) state.liga.aktuell = nr;
  changed();
}

export function openEndSeason() {
  if (!canEndSeason()) return;
  const st = computeStandings(state.resolved.filter(function (d) { return !d.finals; }));
  const players = finalsPlayers(st.rows);
  const dlg = getDialog("season-end-dialog");
  dlg.innerHTML = "";
  const m = dayModus({ modus: MODUS_FINALS }, state.liga);
  const pair = function (i, label) {
    const a = players[2 * i], b = players[2 * i + 1];
    const name = function (n, place) { return n ? place + ". " + n : place + ". (frei)"; };
    return el("tr", null, [
      el("td", { class: "dash", text: label }),
      el("td", { text: name(a, SETZUNG[2 * i]) }),
      el("td", { class: "dash", text: "–" }),
      el("td", { text: name(b, SETZUNG[2 * i + 1]) }),
    ]);
  };
  const ties = st.openTies.filter(function (t) {
    // Nur Gleichstände, die die Setzung der Top 8 betreffen
    return t.some(function (n) { const r = st.rows.filter(function (x) { return x.name === n; })[0]; return r && r.rank <= 8; });
  });
  dlg.appendChild(el("div", { class: "pc admin" }, [
    el("div", { class: "pc-head" }, [el("h2", { text: "🏁 Saison beenden" }), closeButton(dlg)]),
    el("p", { text: "Die Tabelle wird damit eingefroren. Neben den Spieltagen erscheint der Reiter „Finals“ mit diesen Paarungen:" }),
    el("table", { class: "mini" }, [el("tbody", null, [pair(0, "VF1"), pair(1, "VF2"), pair(2, "VF3"), pair(3, "VF4")])]),
    ties.length ? el("p", { class: "warn", text: "Achtung: Gleichstand in der Tabelle (" + ties.map(function (t) { return t.join(", "); }).join("; ") +
      "). Trag vorher das Stechen ein, sonst steht die Reihenfolge alphabetisch." }) : null,
    el("p", { class: "hint", text: "Gespielt wird wie an einem Spieltag mit 8 Spielern, inklusive Spiel um Platz 3 und Platzierungsrunde. Format: " +
      lengthText(m, "VF1") + ", Finale " + lengthText(m, "Finale") + ". Format und Spieler (falls jemand nicht kann) lassen sich danach in den Finals noch ändern. " +
      "Die Finals zählen für Elo und Spielerstatistik, aber nicht für die Tabelle." }),
    el("div", { class: "row" }, [
      el("button", { class: "btn primary", type: "button", text: "Saison beenden", onclick: function () { dlg.close(); createFinals(); } }),
      el("button", { class: "btn", type: "button", text: "Abbrechen", onclick: function () { dlg.close(); } }),
    ]),
  ]));
  openDialog(dlg);
}

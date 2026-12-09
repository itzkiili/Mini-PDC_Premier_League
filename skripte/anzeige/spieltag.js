// =====================================================================
//  Ein Spieltag: Kopf, Platzierung, Bausteine (Baum, Tabelle), Bonus
//  Im Bearbeiten-Modus kommen die Eingabefelder aus bearbeiten/eingabe.js dazu.
// =====================================================================
import { LABELS } from "../kern/konstanten.js";
import { el } from "../kern/dom.js";
import { toNum, fmtAvg } from "../kern/hilfen.js";
import { state, bonusCfg, viewingArchive } from "../kern/zustand.js";
import { scoreButton } from "../zaehler/anzeige.js";
import { shareDayLink } from "./navigation.js";
import { nameBtn } from "./spielerkarte.js";
import { openCompare } from "./vergleich.js";
import { openMatchReport } from "./spielbericht.js";
import { liveFor, openLive } from "../live/anzeige.js";
import { achievementsOfDay } from "./erfolge.js";
import { cleanModus, dayModus, vorlageOf, modusText, lengthText } from "../auswertung/modus.js";
import { SETZUNG } from "../bearbeiten/saisonende.js";
import {
  dateInput, pinDayButton, modusEditor, deleteDayButton, playerEditor, bonusEditor,
  scoreInput, pickWinner, statsPanel, groupStechenEl, finalsModusEditor,
} from "../bearbeiten/eingabe.js";

export function dayView(day, d) {
  const editing = state.editing;
  const nr = d.nr != null ? d.nr : state.currentIdx + 1;
  const wrap = el("div");

  // ---------- Kopf ----------
  let shareBtn = null;
  if (!editing) {
    shareBtn = el("button", { class: "linkbtn day-share", type: "button", text: "🔗 Link", title: "Link zu diesem Spieltag teilen",
      onclick: function () { shareDayLink(nr, shareBtn); } });
  }
  wrap.appendChild(el("div", { class: "day-head" }, [
    el("h3", { text: (d.finals ? "🏆 Finals" : "Spieltag " + nr) + (!editing && d.datum ? " · " + d.datum : "") }),
    editing ? dateInput(day) : null,
    el("span", { class: "badge" + (d.complete ? " done" : ""), text: d.complete ? "abgeschlossen" : "läuft" }),
    d.count && !d.finals ? el("span", { class: "badge", text: d.count + " Spieler · " + ablaufText(d) }) : null,
    modusBadge(day),
    editing ? pinDayButton(day) : shareBtn,
    editing ? deleteDayButton(day) : null,
  ]));
  if (!editing) {
    const newAch = achievementsOfDay(d);
    if (newAch) wrap.appendChild(newAch);
  }
  if (d.finals && !editing) wrap.appendChild(el("p", { class: "note finals-note", text:
    "Die Finals am Saisonende: Paarungen aus der Abschlusstabelle, gespielt wird " + finalsFormat(day) +
    ". Sie zählen für Elo und Spielerstatistik, die Tabelle bleibt eingefroren." }));
  if (editing) wrap.appendChild(playerEditor(day));
  if (editing) wrap.appendChild(d.finals ? finalsModusEditor(day) : modusEditor(day));

  // ---------- Platzierung und Turnierbaum ----------
  const treeBox = el("div", null, [el("h3", { text: "Turnierbaum" }), el("div", { class: "card" }, treeOf(day, d))]);
  if (editing && d.count) treeBox.appendChild(el("p", { class: "hint", text: "Trag in die Felder die Legs ein, der Sieger ergibt sich dann automatisch. Ohne Legs kannst du auch einfach auf den Namen des Siegers klicken; ein zweiter Klick entfernt das Ergebnis wieder." }));
  wrap.appendChild(el("div", { class: "day-grid" }, [placesBox(d), treeBox]));

  // ---------- Bonus ----------
  if (editing && d.count) wrap.appendChild(bonusEditor(day, d));
  else if (d.bonus.any) wrap.appendChild(bonusView(d));
  return wrap;
}

// „Best of 3 Sets (je Best of 3 Legs), Finale Best of 5 Sets (…)“
function finalsFormat(day) {
  const m = dayModus(day, state.liga);
  return lengthText(m, "VF1") + ", Finale " + lengthText(m, "Finale");
}

// Abweichender Spielmodus, z. B. „170er-Legs · 170 Double Out · Best of 5“
function modusBadge(day) {
  if (!cleanModus(day.modus) || day.finals) return null;
  const vorlage = vorlageOf(day.modus);
  const m = dayModus(day, state.liga);
  return el("span", { class: "badge modus", text: (vorlage ? vorlage.name : "Eigener Modus") + " · " + modusText(m),
    title: "Spielmodus an diesem Spieltag. Finale: " + modusText(m, true) });
}

// Platzierung erst zeigen, wenn alle Spiele gespielt sind (im Bearbeiten-Modus immer)
function placesBox(d) {
  const placeRows = d.places.filter(function (p) { return p.name !== null; }).map(function (p) {
    const bonus = p.name ? d.bonus.pointsOf(p.name) : 0;
    return el("tr", null, [
      el("td", { class: "rank", text: (d.finals && p.place === 1 && p.name ? "🏆 " : "") + p.place + "." }),
      p.name === undefined ? el("td", { class: "dash", text: "–" }) : el("td", null, [nameBtn(p.name)]),
      d.finals ? null : el("td", { class: "num" + (p.name ? " pts" : " dash") }, p.name ? [
        document.createTextNode((p.points + bonus) + " P."),
        bonus ? el("span", { class: "bonus-tag", text: "inkl. +" + bonus }) : null,
      ] : []),
    ]);
  });
  const hidePlaces = !state.editing && !d.complete && placeRows.length;
  return el("div", null, [
    el("h3", { text: "Platzierung" }),
    hidePlaces
      ? el("div", { class: "card places" }, [el("p", { class: "note places-wait", text: "Die Platzierung erscheint, sobald alle Spiele gespielt sind." })])
      : el("div", { class: "card places" }, [el("table", null, [el("tbody", null,
          placeRows.length ? placeRows : [el("tr", null, [el("td", { class: "dash", text: "Noch keine Spieler eingetragen." })])])])]),
  ]);
}

function treeOf(day, d) {
  if (d.count === 0) {
    return [el("div", { class: "bracket" }, [el("p", { class: "note", text: state.editing ? "Trag oben die Spieler ein, dann erscheint hier der Turnierbaum." : "Noch keine Spieler eingetragen." })])];
  }
  // Oben ein Baum: Viertelfinals gehören mit in den Baum, sonst stehen sie für sich
  const first = d.bloecke[0];
  const out = [];
  if (first.art !== "baum") {
    out.push(el("div", { class: "bracket" }, [
      el("h3", { text: "Viertelfinale" }),
      el("div", { class: "rounds" }, d.vorrunde.map(function (mt) {
        return el("div", { class: "round" }, [matchEl(day, mt)]);
      })),
    ]));
  }
  d.bloecke.forEach(function (b, i) {
    if (b.art === "tabelle") { out.push(groupEl(day, b)); return; }
    const vor = i === 0 ? [roundEl(day, "Viertelfinale", d.vorrunde)] : [];
    out.push(el("div", { class: "bracket" }, [
      el("h3", { text: b.titel + " · Plätze " + (b.offset + 1) + "–" + (b.offset + b.size) }),
      swipeHint(),
      el("div", { class: "rounds" + (vor.length ? "" : " two") }, vor.concat([
        roundEl(day, i === 0 ? "Halbfinale" : "Platzierungsrunde", b.runden[0]),
        roundEl(day, "Platzierung", b.runden[1], b.finale),
      ])),
    ]));
  });
  return out;
}

// Kurzbeschreibung des Ablaufs, z. B. „Turnierbaum + Tabelle“
function ablaufText(d) {
  const arten = d.bloecke.map(function (b) { return b.art; });
  if (arten[0] === "tabelle" && arten[1] === "tabelle") return "Dreiergruppen";
  if (arten[0] === "baum" && arten[1] === "baum") return "Turnierbaum";
  return "Turnierbaum + Verlierergruppe";
}

// ---------- Bonuspunkte (Anzeige) ----------
function bonusLines(d) {
  const b = d.bonus, cfg = bonusCfg();
  const lines = [];
  if (b.bestCo !== null) lines.push(["Höchstes Checkout", b.coNames.join(", ") + " (" + b.bestCo + ")", "+" + cfg.checkout]);
  if (b.bestLeg !== null) lines.push(["Kürzestes Leg", b.legNames.join(", ") + " (" + b.bestLeg + " Darts)", "+" + cfg.leg]);
  Object.keys(b.per).filter(function (n) { return b.per[n].n180; }).forEach(function (n) {
    lines.push(["180er", n + " (" + b.per[n].n180 + "×)", "+" + b.per[n].n180 * cfg.je180]);
  });
  return lines;
}

function bonusView(d) {
  // Finals: Bestwerte ohne Punkte
  return el("div", { class: "bonus-box" }, [
    el("h3", { text: d.finals ? "Bestwerte" : "Bonuspunkte" }),
    el("div", { class: "card" }, [el("table", null, [el("tbody", null, bonusLines(d).map(function (l) {
      return el("tr", null, [el("td", { class: "dash", text: l[0] }), el("td", { text: l[1] }), d.finals ? null : el("td", { class: "num pts", text: l[2] })]);
    }))])]),
  ]);
}

// Hinweis am Handy, dass man seitlich wischen kann (nur bei schmalem Bildschirm sichtbar)
export function swipeHint() {
  return el("p", { class: "swipe-hint", text: "← Seitlich wischen für die nächste Runde →" });
}

// ---------- Spiele ----------
function isPickable(match) {
  return state.editing && (match.state === "offen" || match.state === "gespielt");
}

// Klick und Enter/Leertaste lösen dieselbe Aktion aus
function clickable(action) {
  return {
    role: "button",
    tabindex: "0",
    onclick: action,
    onkeydown: function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); action(); } },
  };
}

// Ein Spieler in einem Spiel (Name, Legs, Average)
function slotEl(day, match, side, tagText) {
  const s = side === "a" ? match.a : match.b;
  if (s.pending) return el("div", { class: "slot tbd" }, [el("span", { text: s.from })]);
  if (s.name === null) return el("div", { class: "slot bye" }, [el("span", { text: "Freilos" })]);
  let cls = "slot";
  if (match.winner) cls += match.winner === s.name ? " win" : " lose";
  const pickable = isPickable(match);
  if (pickable) cls += " pick";
  const right = el("span", { class: "right" });
  if (tagText) right.appendChild(el("span", { class: "tag", text: tagText }));
  if (pickable) right.appendChild(scoreInput(day, match, side));
  else {
    const ps = match.stats && match.stats[s.name];
    if (ps && toNum(ps.avg) !== null) right.appendChild(el("span", { class: "avg", text: "Ø " + fmtAvg(toNum(ps.avg)) }));
    if (match.score) right.appendChild(el("span", { class: "score", text: String(side === "a" ? match.score.a : match.score.b) }));
  }
  const attrs = { class: cls };
  if (pickable) {
    Object.assign(attrs, clickable(function () { pickWinner(day, match.id, s.name); }));
    attrs.title = "Als Sieger eintragen";
  }
  return el("div", attrs, [el("span", { class: "nm", text: s.name }), right]);
}

function matchEl(day, match, isFinal) {
  const pl = match.places;
  function tagFor(side) {
    // Finals: Setzung (Tabellenplatz) in den Viertelfinals
    const vf = day.finals && /^VF[1-4]$/.test(match.id);
    if (vf) return "#" + SETZUNG[(Number(match.id.slice(2)) - 1) * 2 + (side === "a" ? 0 : 1)];
    if (!pl || !match.winner) return null;
    const s = side === "a" ? match.a : match.b;
    if (!s.name) return null;
    return "Platz " + (s.name === match.winner ? pl[0] : pl[1]);
  }
  let stateText = "";
  if (match.state === "freilos") stateText = "kampflos";
  else if (match.state === "offen") stateText = "offen";
  // Noch nicht gespielt und beide Spieler bekannt: Klick öffnet den Vergleich
  // Läuft gerade live: Klick öffnet die Live-Ansicht
  const live = !state.editing && match.state === "offen" ? liveFor(day.nr, match.id) : null;
  if (live) stateText = live.done ? "Beendet ›" : "● LIVE ›";
  const preview = !live && !state.editing && match.state === "offen" && match.a.name && match.b.name;
  if (preview) stateText = "Vorschau ›";
  // Gespielt: Klick öffnet den Spielbericht
  const report = !state.editing && match.state === "gespielt";
  if (report) stateText = "Statistik ›";
  const attrs = { class: "match" + (isFinal ? " final" : "") + (preview || report || live ? " preview" : "") + (live && !live.done ? " live" : "") };
  if (live) {
    const key = live.key;
    Object.assign(attrs, clickable(function () { openLive(key); }));
    attrs.title = "Live ansehen";
  }
  if (preview) {
    Object.assign(attrs, clickable(function () { openCompare(match.a.name, match.b.name); }));
    attrs.title = match.a.name + " und " + match.b.name + " vergleichen";
  }
  if (report) {
    Object.assign(attrs, clickable(function () {
      const mod = dayModus(day, state.liga);
      openMatchReport({ mt: match, nr: day.nr, finals: !!day.finals, datum: day.datum, modus: mod,
        standard: mod.start === 501 && mod.ein === "single" && mod.aus === "double" });
    }));
    attrs.title = "Statistik zu diesem Spiel";
  }
  // Offenes Spiel mit beiden Spielern: Live-Zähler
  const scorable = match.state === "offen" && match.a.name && match.b.name && !viewingArchive();
  return el("div", attrs, [
    el("div", { class: "match-head" }, [el("span", { text: LABELS[match.id] }), el("span", { text: stateText })]),
    slotEl(day, match, "a", tagFor("a")),
    slotEl(day, match, "b", tagFor("b")),
    scorable ? el("div", { class: "match-foot" }, [scoreButton(day, match)]) : null,
  ].concat(isPickable(match) ? statsPanel(day, match) : []));
}

function roundEl(day, title, matches, finalId) {
  return el("div", { class: "round" }, [
    el("div", { class: "round-title", text: title }),
    el("div", { class: "round-body" }, matches.map(function (mt) {
      return (!mt || mt.state === "leer") ? null : matchEl(day, mt, mt.id === finalId);
    })),
  ]);
}

// ---------- Tabelle: Dreiergruppe (5–6 Spieler, Verlierer bei 7) ----------
function groupEl(day, g) {
  const size = g.members.length || 3;
  const range = "Plätze " + (g.offset + 1) + "–" + (g.offset + size);
  let rows;
  if (!g.members.length) {
    rows = [el("tr", null, [el("td", { class: "dash", text: "Wartet auf die Viertelfinals" })])];
  } else {
    const list = g.order || g.members.slice().sort(function (a, b) { return g.wins[b] - g.wins[a]; });
    rows = list.map(function (n, i) {
      return el("tr", null, [
        el("td", { class: "rank", text: g.order ? (g.offset + i + 1) + "." : "–" }),
        el("td", { text: n }),
        el("td", { class: "num", text: g.wins[n] + (g.wins[n] === 1 ? " Sieg" : " Siege") }),
        el("td", { class: "num dash", text: g.legs && g.legs[n] && g.legs[n].any ? g.legs[n].w + ":" + g.legs[n].l : "" }),
      ]);
    });
  }
  let note = null;
  if (g.tie && !g.order) note = el("p", { class: "note", text: "Gleichstand: Jeder hat ein Spiel gewonnen. Die Reihenfolge wird per Stechen ermittelt." });
  else if (g.tie) note = el("p", { class: "note", text: "Reihenfolge nach Stechen." });

  const games = g.matches.filter(function (mt) {
    return mt.state !== "leer" && mt.state !== "freilos";
  }).map(function (mt) { return matchEl(day, mt); });
  return el("div", { class: "bracket" }, [
    el("h3", { text: g.title + " · " + range }),
    el("div", { class: "group-grid" }, [
      el("table", { class: "mini" }, [el("tbody", null, rows)]),
      el("div", { class: "games" }, games),
    ]),
    note,
    state.editing && g.tie ? groupStechenEl(day, g) : null,
  ]);
}

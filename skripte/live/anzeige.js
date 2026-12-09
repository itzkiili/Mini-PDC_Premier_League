// =====================================================================
//  Live Scoring: Zuschauen
//  - Leiste „Live“ über den Spieltagen mit allen laufenden Spielen
//  - „● LIVE“ am Spiel im Turnierbaum
//  - Live-Ansicht (Fenster, auf Tablet/Fernseher auch als Vollbild-Tafel),
//    auf Wunsch mit Caller-Ansagen
//  Jedes Handy rechnet den Spielstand selbst aus den Aufnahmen aus.
// =====================================================================
import { LABELS } from "../kern/konstanten.js";
import { el, getDialog, openDialog } from "../kern/dom.js";
import { state, render, dayName } from "../kern/zustand.js";
import { replay, summary, hasSets } from "../zaehler/spiel.js";
import { formatText, scoreShort, legBanner, legTiles } from "../zaehler/anzeige.js";
import { minDarts, checkoutWeg } from "../zaehler/checkout.js";
import { profileAvatar } from "../anzeige/profil.js";
import { callerAvailable, callerSettings, callsAfterVisit, speak, silence, warmUp } from "../zaehler/caller.js";
import { watchLive, liveEnabled, deviceId, postReaction, removeReactions, watchReactions } from "./verbindung.js";

const MAX_ALT = 3 * 60 * 60 * 1000;      // älter: nicht mehr anzeigen
const ENDE_ALT = 15 * 60 * 1000;         // beendete Spiele noch so lange zeigen
const STILL = 5 * 60 * 1000;             // so lange ohne neue Aufnahme: ein anderes Handy darf übernehmen

let games = {};        // Schlüssel -> { key, nr, id, players, match, done, updated }
let openKey = null;    // gerade geöffnete Live-Ansicht
let sound = false;     // Ansagen in der Live-Ansicht

// Firebase speichert Listen manchmal als Objekt { "0": …, "1": … }
function list(v) {
  if (Array.isArray(v)) return v.filter(function (x) { return x != null; });
  if (v && typeof v === "object") return Object.keys(v).sort(function (a, b) { return a - b; }).map(function (k) { return v[k]; });
  return [];
}

function normalize(key, v) {
  if (!v || typeof v !== "object" || !v.format || !v.players) return null;
  const players = list(v.players);
  if (players.length !== 2) return null;
  const match = { v: 1, players: players, starter: Number(v.starter) || 0, format: v.format, events: list(v.events) };
  let s;
  try { s = replay(match); } catch (e) { return null; }
  return { key: key, liga: v.liga || "", nr: Number(v.nr), id: String(v.id), players: players, match: match,
    done: s.done, updated: Number(v.updated) || 0, geraet: v.geraet || "" };
}

function visible(g) {
  if ((g.liga || "") !== (state.liga.name || "")) return false;   // andere Saison
  if (state.archiveView) return false;
  const age = Date.now() - g.updated;
  return age < (g.done ? ENDE_ALT : MAX_ALT);
}

// Was die Seite außerhalb der Live-Ansicht zeigt: welche Spiele live sind, beendet,
// von welchem Handy gezählt und ob es still geworden ist (dann darf ein anderes übernehmen)
function signature(map) {
  return Object.keys(map).sort().map(function (k) {
    const g = map[k];
    return k + (g.done ? "!" : "") + "@" + g.geraet + (Date.now() - g.updated > STILL ? "~" : "");
  }).join(",");
}

function onTree(tree) {
  const nextMap = {};
  Object.keys(tree || {}).forEach(function (k) {
    const g = normalize(k, tree[k]);
    if (g) nextMap[k] = g;
  });
  const before = games;
  games = nextMap;
  if (openKey) {
    announce(before[openKey], games[openKey]);
    drawLive();
  }
  // Leiste und Hinweise im Turnierbaum nur neu zeichnen, wenn sich etwas Sichtbares ändert
  if (signature(before) !== signature(games) || Object.keys(games).some(function (k) { return liveScore(before[k]) !== liveScore(games[k]); })) render();
}

export function initLive() {
  if (!liveEnabled()) return;
  watchLive(onTree);
  // Ohne neue Aufnahmen kommen keine Daten: „still geworden“ selbst bemerken
  let last = "";
  setInterval(function () {
    const sig = signature(games);
    if (sig !== last) { last = sig; render(); }
  }, 30000);
}

// Wird das Spiel gerade von einem ANDEREN Handy gezählt?
// Ergebnis: null, oder { g, still } (still = seit 5 Minuten nichts mehr gekommen)
export function countedElsewhere(nr, id) {
  const g = liveFor(nr, id);
  if (!g || g.done || !g.geraet || g.geraet === deviceId()) return null;
  return { g: g, still: Date.now() - g.updated > STILL };
}

// Alle sichtbaren Live-Spiele (laufende zuerst)
export function liveList() {
  return Object.keys(games).map(function (k) { return games[k]; }).filter(visible)
    .sort(function (a, b) { return (a.done - b.done) || a.nr - b.nr || a.id.localeCompare(b.id); });
}

// Laufendes Live-Spiel zu einem Spiel im Turnierbaum (oder null)
export function liveFor(nr, id) {
  const g = Object.keys(games).map(function (k) { return games[k]; })
    .filter(function (x) { return x.nr === nr && x.id === id && visible(x); })[0];
  return g || null;
}

function liveScore(g) {
  if (!g) return "";
  const s = replay(g.match);
  return scoreShort(g.match, s);
}

// ---------------------------------------------------------------------
//  Leiste über den Spieltagen
// ---------------------------------------------------------------------
export function renderLiveBar() {
  const box = document.getElementById("live-bar");
  if (!box) return;
  box.innerHTML = "";
  const shown = Object.keys(games).map(function (k) { return games[k]; }).filter(visible)
    .sort(function (a, b) { return a.nr - b.nr || a.id.localeCompare(b.id); });
  box.hidden = !shown.length;
  shown.forEach(function (g) {
    const s = replay(g.match);
    box.appendChild(el("button", { type: "button", class: "live-chip" + (g.done ? " done" : ""), onclick: function () { openLive(g.key); },
      title: "Live ansehen" }, [
      el("span", { class: "live-dot", text: g.done ? "Beendet" : "● LIVE" }),
      el("span", { class: "live-what", text: (LABELS[g.id] || g.id) + " · " + dayName(g.nr, true) }),
      el("b", { text: g.players[0] + " " + scoreShort(g.match, s) + " " + g.players[1] }),
    ]));
  });
}

// ---------------------------------------------------------------------
//  Live-Ansicht
// ---------------------------------------------------------------------
export function openLive(key) {
  openKey = key;
  const dlg = getDialog("live-dialog");
  dlg.setAttribute("aria-label", "Live-Spiel");
  if (!dlg.dataset.ready) {
    dlg.dataset.ready = "1";
    dlg.addEventListener("close", function () {
      openKey = null; silence();
      watchReactionsFor(null);
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    });
  }
  drawLive();
  openDialog(dlg);
}

// Ansage für die neueste Aufnahme (nur wenn genau eine dazukam)
function announce(prev, g) {
  if (!sound || !prev || !g) return;
  const a = prev.match.events.length, b = g.match.events.length;
  if (b !== a + 1) return;
  const m = g.match;
  const before = replay({ players: m.players, starter: m.starter, format: m.format, events: m.events.slice(0, -1) });
  speak(callsAfterVisit(m, before, replay(m), callerSettings().lang), callerSettings().lang);
}

function iconBtn(text, title, onclick, on) {
  return el("button", { type: "button", class: "zl-btn zl-icon" + (on ? " on" : ""), text: text, title: title, "aria-label": title, onclick: onclick });
}

// ---------------------------------------------------------------------
//  Anzeigetafel (wie eine TV-Grafik): Kopfstreifen mit Format und Leg,
//  je Spieler eine Zeile mit Bild, Name, Average, Legs und Rest; beim
//  Spieler am Wurf der Checkout-Weg als Fähnchen.
// ---------------------------------------------------------------------
function dec1(v) { return v.toFixed(1).replace(".", ","); }

function tafel(g, m, s, sum) {
  const f = m.format;
  const sets = hasSets(f);
  const legNr = s.done ? (sets ? s.legs[0] + s.legs[1] : s.legList.length) : s.legs[0] + s.legs[1] + 1;
  const stand = s.done ? "Spielende" : (sets ? "Set " + (s.set + 1) + " · " : "") + "Leg " + legNr;
  const formatTeile = [String(f.start), f.ein === "double" ? "DI" : "SI",
    f.aus === "double" ? "DO" : f.aus === "master" ? "MO" : "SO"].join("-");
  const head = el("div", { class: "lt-head" }, [
    el("img", { class: "lt-logo", src: "app/icons/icon-192.png", alt: "" }),
    el("div", { class: "lt-title" }, [
      // Mit Sets ist der Stand länger: Format in die zweite Zeile
      el("b", { text: sets ? stand : formatTeile + " · " + stand }),
      el("span", { text: (LABELS[g.id] || g.id) + " · " + (sets ? formatTeile : dayName(g.nr) + " · " + formatText(f).split(" · ").pop()) }),
    ]),
    sets ? el("span", { class: "lt-col", text: "Sets" }) : null,
    el("span", { class: "lt-col", text: "Legs" }),
    el("span", { class: "lt-col", text: "Rest" }),
  ]);
  const rows = [0, 1].map(function (i) {
    const p = sum[i];
    const atThrow = !s.done && s.turn === i;
    const rest = s.rest[i];
    const waiting = f.ein === "double" && rest === f.start;
    const weg = atThrow && !waiting && rest <= 170 && minDarts(rest, f.aus) !== null ? checkoutWeg(rest, f.aus) : null;
    const visits = s.stats[i].visits;
    const last = visits.length ? visits[visits.length - 1] : null;
    const avgText = p.avg !== null ? "Ø " + dec1(p.avg) : "";
    return el("div", { class: "lt-row" + (atThrow ? " at" : "") + (s.done && s.winner === i ? " won" : "") }, [
      weg ? el("div", { class: "lt-co", title: "Checkout-Weg" }, [el("span", { text: weg.join(" → ") })]) : null,
      el("div", { class: "lt-who" }, [
        profileAvatar(m.players[i]),
        el("div", { class: "lt-name" }, [
          el("b", { text: m.players[i] }),
          el("span", { class: "lt-info" }, [
            document.createTextNode(avgText || "\u00a0"),
            last !== null ? el("span", { class: "lt-last", text: (avgText ? " · " : "") + "zuletzt " + last }) : null,
          ]),
          weg ? el("span", { class: "lt-co-inline", text: weg.join(" → ") }) : null,
        ]),
        atThrow ? el("span", { class: "lt-dot", title: "am Wurf", "aria-label": "am Wurf" }) : null,
      ]),
      sets ? el("div", { class: "lt-box sets", text: String(s.sets[i]) }) : null,
      el("div", { class: "lt-box legs", text: String(s.legs[i]) }),
      el("div", { class: "lt-box rest", text: String(rest) }),
    ]);
  });
  return el("div", { class: "lt" + (sets ? " with-sets" : "") }, [head].concat(rows));
}

// Fester Rahmen im Fenster: Vollbild geht nur für ihn (nicht für <dialog>),
// und bei neuen Aufnahmen wird nur sein Inhalt ersetzt, damit Vollbild bleibt
function frameOf(dlg) {
  let f = dlg.querySelector(":scope > .live-frame");
  if (!f) { dlg.innerHTML = ""; f = el("div", { class: "live-frame" }); dlg.appendChild(f); }
  // Inhalt ersetzen, die Ebene für fliegende Reaktionen bleibt (Animationen laufen weiter)
  Array.prototype.slice.call(f.children).forEach(function (c) { if (!c.classList.contains("lt-fly")) c.remove(); });
  if (!f.querySelector(":scope > .lt-fly")) f.appendChild(el("div", { class: "lt-fly", "aria-hidden": "true" }));
  return f;
}

// ---------------------------------------------------------------------
//  Reaktionen: Zuschauer tippen ein Emoji, es fliegt bei allen über die Tafel
// ---------------------------------------------------------------------
export const REAKTIONEN = [["feuer", "🔥"], ["ziel", "🎯"], ["klatsch", "👏"], ["schock", "😱"], ["lachen", "😂"]];
const EMOJI = REAKTIONEN.reduce(function (o, r) { o[r[0]] = r[1]; return o; }, {});
const PAUSE = 1000;          // pro Handy höchstens eine Reaktion pro Sekunde
const AUFRAEUMEN = 60000;    // älter: beim nächsten Absenden löschen
let stopReactions = null, reactionKey = null, seen = {}, reactionTree = {}, lastSent = 0;

function fly(code) {
  const layer = document.querySelector("#live-dialog .lt-fly");
  if (!layer || !EMOJI[code]) return;
  const e = el("span", { class: "lt-emoji", text: EMOJI[code] });
  e.style.left = (8 + Math.random() * 84) + "%";
  e.style.setProperty("--drift", Math.round(Math.random() * 80 - 40) + "px");
  layer.appendChild(e);
  setTimeout(function () { e.remove(); }, 2600);
}

function watchReactionsFor(key) {
  if (reactionKey === key) return;
  if (stopReactions) stopReactions();
  reactionKey = key; seen = {}; reactionTree = {};
  const me = deviceId();
  stopReactions = key ? watchReactions(key, function (tree, first) {
    reactionTree = tree || {};
    Object.keys(reactionTree).forEach(function (id) {
      if (seen[id]) return;
      seen[id] = true;
      const r = reactionTree[id];
      // Nichts nachträglich: was beim Öffnen schon da war, fliegt nicht mehr.
      // Eigene Reaktionen sind beim Tippen schon geflogen (kommen sonst doppelt zurück).
      if (r && !first && r.g !== me) fly(r.e);
    });
  }) : null;
}

function react(code) {
  const now = Date.now();
  if (!openKey || now - lastSent < PAUSE) return;
  lastSent = now;
  fly(code);   // sofort beim eigenen Tipp
  const key = openKey;
  postReaction(key, code);
  // Alte Reaktionen wegräumen
  const old = Object.keys(reactionTree).filter(function (id) { return now - Number(reactionTree[id].t) > AUFRAEUMEN; });
  if (old.length) removeReactions(key, old);
}

function reactionBar() {
  return el("div", { class: "lt-react", role: "group", "aria-label": "Reagieren" }, REAKTIONEN.map(function (r) {
    return el("button", { type: "button", class: "lt-react-btn", text: r[1], "aria-label": "Reaktion " + r[1], onclick: function () { react(r[0]); } });
  }));
}

function drawLive() {
  const dlg = getDialog("live-dialog");
  const frame = frameOf(dlg);
  const g = games[openKey];
  const close = iconBtn("✕", "Schließen", function () { dlg.close(); });
  if (!g) {
    frame.appendChild(el("div", { class: "zl-bar" }, [close, el("div", { class: "zl-bar-text" }, [el("span", { class: "zl-title", text: "Live" })]), el("span", { class: "zl-icon-space" })]));
    frame.appendChild(el("div", { class: "zl-body" }, [el("p", { class: "live-empty", text: "Dieses Spiel wird gerade nicht mehr live übertragen. Das Ergebnis erscheint im Turnierbaum, sobald es gespeichert ist." })]));
    return;
  }
  const m = g.match;
  const s = replay(m);
  const sum = summary(m);
  watchReactionsFor(openKey);
  const bar = el("div", { class: "zl-bar" }, [
    close,
    el("div", { class: "zl-bar-text" }, [
      el("span", { class: "zl-title" }, [el("span", { class: "live-dot", text: g.done ? "Beendet" : "● LIVE" }), document.createTextNode(" " + (LABELS[g.id] || g.id) + " · " + dayName(g.nr))]),
      el("span", { class: "zl-format", text: formatText(m.format) }),
    ]),
    callerAvailable() ? iconBtn(sound ? "🔊" : "🔇", sound ? "Ansagen ausschalten" : "Ansagen einschalten", function () {
      sound = !sound;
      if (sound) warmUp(); else silence();
      drawLive();
    }, sound) : null,
    document.fullscreenEnabled ? iconBtn("⛶", "Vollbild (Anzeigetafel)", function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      else frame.requestFullscreen().catch(function () {});
    }) : null,
  ]);
  const kids = [];
  if (!m.events.length) {
    kids.push(el("div", { class: "zl-banner" }, [el("b", { text: "Gleich geht's los" }), el("span", { text: m.players[m.starter] + " beginnt" })]));
  }
  kids.push(tafel(g, m, s, sum));
  if (s.done) {
    kids.push(el("div", { class: "zl-banner" }, [
      el("b", { text: m.players[s.winner] + " gewinnt " + (hasSets(m.format)
        ? Math.max(s.sets[0], s.sets[1]) + ":" + Math.min(s.sets[0], s.sets[1]) + " Sets"
        : Math.max(s.legs[0], s.legs[1]) + ":" + Math.min(s.legs[0], s.legs[1])) }),
      el("span", { text: "Das Ergebnis erscheint im Turnierbaum, sobald es gespeichert ist." }),
    ]));
  } else {
    const banner = legBanner(m, s);
    if (banner) kids.push(el("div", { class: "zl-banner" }, [el("b", { text: banner.title }), el("span", { text: banner.text })]));
  }
  if (s.legList.length) kids.push(legTiles(m, s, null));
  frame.appendChild(bar);
  kids.push(reactionBar());
  frame.appendChild(el("div", { class: "zl-body live-body" }, [el("div", { class: "lt-wrap" }, kids)]));
}

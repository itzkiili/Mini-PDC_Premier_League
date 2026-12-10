// =====================================================================
//  Live-Zähler: Vollbild-Fenster für ein Spiel
//  Ablauf: Ausbullen → Aufnahmen eintippen → Endbildschirm → übernehmen
//  Ein laufendes Spiel wird bei jeder Eingabe auf dem Gerät gespeichert
//  und beim nächsten „Live zählen“ fortgesetzt.
// =====================================================================
import { LABELS } from "../kern/konstanten.js";
import { el, getDialog, openDialog } from "../kern/dom.js";
import { store, load } from "../kern/hilfen.js";
import { state, gh, render, dayName } from "../kern/zustand.js";
import { matchFormat, bestOf, AUS_NAMEN } from "../auswertung/modus.js";
import { dayIdxByNr } from "../anzeige/navigation.js";
import { profileAvatar } from "../anzeige/profil.js";
import { openAdmin } from "../bearbeiten/anmeldung.js";
import { saveToGitHub } from "../bearbeiten/speichern.js";
import { minDarts, checkoutWeg } from "./checkout.js";
import { newMatch, replay, checkVisit, checkoutDoubles, bustDoubles, addVisit, undo, summary, isStandard, waitingForIn, hasSets } from "./spiel.js";
import { applyToDay, hasResult, resultText } from "./uebernehmen.js";
import {
  callerSettings, saveCallerSettings, speechAvailable, callerAvailable, callsAtStart, callsAfterVisit, speak, silence, initCaller, warmUp,
} from "./caller.js";

import { syncLive, liveSendOn, setLiveSend, liveStatus, onLiveStatus, takeOverLive } from "../live/sender.js";
import { countedElsewhere, openLive } from "../live/anzeige.js";
import { liveEnabled } from "../live/verbindung.js";

const STORE_KEY = "liga.zaehler";
const QUICK = [0, 26, 41, 45, 60, 81, 85, 100, 140, 180];

// Laufendes Spiel: { liga, nr, id, players, format, match } – match ist null bis zum Ausbullen
let cur = null;
// Zustand des Bildschirms (wird nicht gespeichert)
const ui = { input: "", error: "", ask: null, editFormat: false, menu: false, msg: null };

// Speichern und (wenn eingeschaltet) live übertragen
function saveCur() { store(STORE_KEY, cur ? JSON.stringify(cur) : null); syncLive(cur); }
function loadCur() {
  try { return JSON.parse(load(STORE_KEY) || "null"); } catch (e) { return null; }
}

function matchLabel(c) { return LABELS[c.id] + " · " + dayName(c.nr); }
function fmtAvg(v) { return v === null ? "–" : v.toFixed(1).replace(".", ","); }
function isFinish(rest, aus) { return rest <= 180 && minDarts(rest, aus) !== null; }

function sameFormat(a, b) {
  return a.start === b.start && a.ein === b.ein && a.aus === b.aus && a.legsToWin === b.legsToWin &&
    (a.setsToWin || 0) === (b.setsToWin || 0);
}

export function formatText(f) {
  const len = hasSets(f) ? bestOf(f.setsToWin) + " Sets (je " + bestOf(f.legsToWin) + " Legs)" : bestOf(f.legsToWin);
  return f.start + (f.ein === "double" ? " Double In" : "") + " " + AUS_NAMEN[f.aus] + " · " + len;
}

// Spielstand kurz: Legs, mit Sets die Sets (z. B. für die Live-Leiste)
export function scoreShort(m, s) {
  return hasSets(m.format) ? s.sets[0] + ":" + s.sets[1] : s.legs[0] + ":" + s.legs[1];
}

// Hinweis nach einem Leg (oder Set): { title, text } oder null
export function legBanner(m, s) {
  if (s.done || !m.events.length || !s.lastLeg || s.rest[0] !== m.format.start || s.rest[1] !== m.format.start) return null;
  const leg = s.lastLeg;
  const info = leg.checkout + " Checkout · " + leg.darts + " Darts";
  if (hasSets(m.format) && s.lastSet && s.lastSet.nr === leg.set) {
    return { title: "Set " + s.lastSet.nr + " an " + m.players[s.lastSet.winner],
      text: info + " · Set " + s.lastSet.legs[0] + ":" + s.lastSet.legs[1] + " · Sets " + s.sets[0] + ":" + s.sets[1] };
  }
  return { title: "Leg an " + m.players[leg.winner], text: info + " · " + s.legs[0] + ":" + s.legs[1] + (hasSets(m.format) ? " im Set " + (s.set + 1) : "") };
}

// Satzverlauf: je Set Legs, Average und Missed Doubles beider Spieler
// names: [links, rechts]; sets: [{ a, b, avgA, avgB, missA, missB }] (Werte aus Sicht links/rechts)
export function setTable(names, sets) {
  const f = function (v) { return v === null || v === undefined ? "–" : Number(v).toFixed(1).replace(".", ","); };
  const n = function (v) { return v === null || v === undefined ? "–" : String(v); };
  return el("div", { class: "zl-sets" }, [
    el("div", { class: "zl-set head" }, [el("span", { text: "Set" }), el("b", { text: names[0] }), el("span"), el("b", { text: names[1] })]),
  ].concat(sets.map(function (x, k) {
    const winA = x.a > x.b, winB = x.b > x.a;
    return el("div", { class: "zl-set" }, [
      el("span", { class: "zl-set-nr", text: String(k + 1) }),
      el("span", { class: "zl-set-side" + (winA ? " win" : "") }, [
        el("b", { text: n(x.a) }), el("span", { text: "Ø " + f(x.avgA) + (x.missA !== null && x.missA !== undefined ? " · " + x.missA + " miss" : "") }),
      ]),
      el("span", { class: "sep", text: ":" }),
      el("span", { class: "zl-set-side" + (winB ? " win" : "") }, [
        el("b", { text: n(x.b) }), el("span", { text: "Ø " + f(x.avgB) + (x.missB !== null && x.missB !== undefined ? " · " + x.missB + " miss" : "") }),
      ]),
    ]);
  })));
}

// Legs der Reihe nach, mit Sets je Set eine Überschrift; w = Sieger (hervorheben) oder null
export function legTiles(m, s, w) {
  const out = [];
  const setsMode = hasSets(m.format);
  let legInSet = 0;
  s.legList.forEach(function (leg, k) {
    if (setsMode && (k === 0 || s.legList[k - 1].set !== leg.set)) {
      legInSet = 0;
      const done = s.setList[leg.set - 1];
      out.push(el("div", { class: "zl-setlabel" }, [
        el("b", { text: "Set " + leg.set }),
        done ? el("span", { text: done.legs[0] + ":" + done.legs[1] + " · " + m.players[done.winner] }) : el("span", { text: "läuft" }),
      ]));
    }
    legInSet++;
    out.push(el("div", { class: "zl-leg" + (w !== null && leg.winner === w ? " win" : "") }, [
      el("span", { class: "zl-leg-nr", text: "Leg " + (setsMode ? legInSet : k + 1) }),
      el("b", { text: m.players[leg.winner] }),
      el("span", { text: leg.darts + " Darts" }),
      el("span", { text: "Checkout " + leg.checkout }),
    ]));
  });
  return el("div", { class: "zl-legs" }, out);
}

function btn(text, cls, onclick, attrs) {
  return el("button", Object.assign({ type: "button", class: "zl-btn" + (cls ? " " + cls : ""), text: text, onclick: onclick }, attrs || {}));
}

// ---------------------------------------------------------------------
//  Einstieg: Knopf „Live zählen“ an einem offenen Spiel
// ---------------------------------------------------------------------
export function scoreButton(day, match) {
  // Zählt schon ein anderes Handy? Dann hier nur zuschauen (außer es kommt seit 5 Minuten nichts mehr)
  const other = countedElsewhere(day.nr, match.id);
  if (other && !other.still) {
    return el("button", { type: "button", class: "zaehlen live", text: "● Live ansehen", title: "Dieses Spiel zählt gerade ein anderes Handy",
      onclick: function (e) { e.stopPropagation(); openLive(other.g.key); } });
  }
  return el("button", { type: "button", class: "zaehlen", text: "▶ Live zählen", title: "Live-Zähler für dieses Spiel öffnen",
    onclick: function (e) { e.stopPropagation(); openScorer(day, match); } });
}

onLiveStatus(function () {
  const dlg = document.getElementById("zaehler-dialog");
  if (dlg && dlg.open && cur && !ui.ask && !ui.input) draw();
});

export function openScorer(day, match) {
  const key = { liga: state.liga.name || "", nr: day.nr, id: match.id, players: [match.a.name, match.b.name] };
  // Immer nur ein Handy pro Spiel
  const other = countedElsewhere(day.nr, match.id);
  let takeFrom = null;
  if (other) {
    if (!other.still) {
      if (confirm("Dieses Spiel zählt gerade ein anderes Handy live. Es darf immer nur einer zählen.\n\nLive ansehen?")) openLive(other.g.key);
      return;
    }
    const min = Math.round((Date.now() - other.g.updated) / 60000);
    if (!confirm("Dieses Spiel wurde auf einem anderen Handy gezählt, aber seit " + min + " Minuten kam nichts mehr.\n\nÜbernehmen und hier weiterzählen? Das andere Handy überträgt dann nicht mehr.")) return;
    takeFrom = other.g.match;
  }
  const saved = loadCur();
  const same = saved && saved.liga === key.liga && saved.nr === key.nr && saved.id === key.id &&
    JSON.stringify(saved.players) === JSON.stringify(key.players);
  if (saved && !same && saved.match && saved.match.events.length) {
    if (!confirm("Es ist noch ein anderes Spiel gespeichert (" + matchLabel(saved) + ": " + saved.players.join(" gegen ") +
      "). Verwerfen und dieses Spiel zählen?")) return;
  }
  const format = matchFormat(day, state.liga, match.id);
  cur = same ? saved : Object.assign(key, { match: null, format: format });
  // Spielmodus seit dem letzten Öffnen geändert? (Ein von Hand geändertes Format bleibt.)
  if (same && !cur.customFormat && !sameFormat(cur.format, format)) {
    const started = cur.match && cur.match.events.length;
    if (!started) {
      cur.format = format;
      if (cur.match) cur.match.format = Object.assign({}, format);
    } else if (confirm("Der Spielmodus wurde geändert: jetzt " + formatText(format) + " statt " + formatText(cur.format) +
        ".\n\nOK = Spiel mit dem neuen Modus von vorn beginnen\nAbbrechen = im bisherigen Modus weiterzählen")) {
      cur.format = format;
      cur.match = null;
    } else {
      cur.customFormat = true;   // nicht bei jedem Öffnen wieder fragen
    }
  }
  if (takeFrom) {
    // Beim Stand des anderen Handys weitermachen
    cur = Object.assign({}, key, { format: Object.assign({}, takeFrom.format), customFormat: true,
      match: JSON.parse(JSON.stringify(takeFrom)) });
    takeOverLive(day.nr, match.id);
  }
  Object.assign(ui, { input: "", error: "", ask: null, editFormat: false, menu: false, msg: null });
  saveCur();
  const dlg = getDialog("zaehler-dialog");
  dlg.setAttribute("aria-label", "Live-Zähler");
  if (callerSettings().on) warmUp();
  draw();
  openDialog(dlg);
}

// ---------------------------------------------------------------------
//  Zeichnen
// ---------------------------------------------------------------------
function draw() {
  const dlg = getDialog("zaehler-dialog");
  dlg.innerHTML = "";
  const s = cur.match ? replay(cur.match) : null;
  dlg.appendChild(topBar(s));
  let body;
  if (!s) body = setupView();
  else if (s.done) body = doneView(s);
  else body = playView(s);
  dlg.appendChild(el("div", { class: "zl-body" }, [body]));
}

function topBar(s) {
  const dlg = getDialog("zaehler-dialog");
  const f = cur.match ? cur.match.format : cur.format;
  const bar = el("div", { class: "zl-bar" }, [
    btn("✕", "zl-icon", function () { dlg.close(); }, { "aria-label": "Zähler schließen (das Spiel bleibt gespeichert)", title: "Schließen – das Spiel bleibt gespeichert" }),
    el("div", { class: "zl-bar-text" }, [
      el("span", { class: "zl-title", text: matchLabel(cur) }),
      el("span", { class: "zl-format", text: formatText(f) }),
    ]),
    liveBadge(),
    speakerButton(),
    btn("⋯", "zl-icon", function () { ui.menu = !ui.menu; draw(); }, { "aria-label": "Mehr", "aria-expanded": ui.menu ? "true" : "false" }),
  ]);
  if (!ui.menu) return bar;
  const cs = callerSettings();
  const items = [];
  if (speechAvailable()) {
    items.push(btn("Handy-Stimme: " + (cs.lang === "de" ? "Deutsch" : "Englisch"), "", function () {
      cs.lang = cs.lang === "de" ? "en" : "de";
      cs.on = true;
      saveCallerSettings(cs);
      speak([{ text: cs.lang === "de" ? "Ansagen auf Deutsch" : "Game on!" }], cs.lang);
      draw();
    }, { title: "Sprache der Ansagen wechseln" }));
  }
  if (liveEnabled()) {
    items.push(btn("Live-Übertragung: " + (liveSendOn() ? "an" : "aus"), "", function () {
      setLiveSend(!liveSendOn());
      ui.menu = false;
      saveCur();
      draw();
    }, { title: "Zuschauer sehen das Spiel live auf ihren Handys" }));
  }
  if (s) {
    items.push(btn("Letzte Aufnahme rückgängig", "", function () { ui.menu = false; undoLast(); }, { disabled: cur.match.events.length ? null : "disabled" }));
    items.push(btn("Spiel verwerfen", "danger", function () { ui.menu = false; discard(); }));
  }
  return el("div", null, [bar, el("div", { class: "zl-menu" }, items)]);
}

// Live-Übertragung: ● LIVE (angekommen), ● (wird gesendet), ⚠ (keine Verbindung)
function liveBadge() {
  if (!liveEnabled() || !liveSendOn() || !cur || !cur.match) return null;
  const st = liveStatus();
  const text = st === "fehler" ? "⚠ Live" : st === "fremd" ? "⚠ Nicht live" : "● LIVE";
  const title = st === "fehler" ? "Live-Übertragung: keine Verbindung (es wird weiter versucht)"
    : st === "fremd" ? "Dieses Spiel zählt ein anderes Handy – von hier wird nicht übertragen"
    : st === "ok" ? "Wird live übertragen" : "Verbinde …";
  return el("span", { class: "zl-live " + st, text: text, title: title, "aria-label": title });
}

// Lautsprecher: Ansagen an/aus (pro Gerät gespeichert)
function speakerButton() {
  if (!callerAvailable()) return el("span", { class: "zl-icon-space" });
  const cs = callerSettings();
  return btn(cs.on ? "🔊" : "🔇", "zl-icon" + (cs.on ? " on" : ""), function () {
    cs.on = !cs.on;
    saveCallerSettings(cs);
    if (cs.on) { warmUp(); speak([{ text: cs.lang === "de" ? "Ansagen an" : "Game on!", parts: ["gameon"] }], cs.lang); }
    else silence();
    draw();
  }, { "aria-label": cs.on ? "Ansagen ausschalten" : "Ansagen einschalten", "aria-pressed": cs.on ? "true" : "false",
    title: cs.on ? "Ansagen ausschalten" : "Ansagen einschalten" });
}

// Ansagen, wenn eingeschaltet
function call(calls) {
  const cs = callerSettings();
  if (cs.on) speak(calls, cs.lang);
}

// ---------------------------------------------------------------------
//  Ausbullen
// ---------------------------------------------------------------------
function setupView() {
  const f = cur.format;
  const kids = [
    el("p", { class: "zl-kicker", text: "Ausbullen" }),
    el("h2", { class: "zl-h", text: "Wer beginnt das erste Leg?" }),
    el("div", { class: "zl-start" }, cur.players.map(function (n, i) {
      return el("button", { type: "button", class: "zl-starter", onclick: function () {
        cur.match = newMatch(cur.players, i, cur.format);
        saveCur(); draw();
        call(callsAtStart(cur.match, callerSettings().lang));
      } }, [profileAvatar(n), el("b", { text: n }), el("span", { text: "beginnt" })]);
    })),
    el("p", { class: "zl-hint", text: hasSets(f) ? "Danach wechselt der Anwurf jedes Leg, und jedes Set beginnt der andere." : "Danach wechselt der Anwurf jedes Leg." }),
  ];
  // Format nur für dieses Spiel ändern (z. B. spontan First to 1)
  const fmt = el("div", { class: "zl-fmtbox" }, [
    el("div", null, [el("span", { class: "zl-label", text: "Format" }), el("b", { text: formatText(f) })]),
    ui.editFormat ? null : btn("Ändern", "small", function () { ui.editFormat = true; draw(); }),
  ]);
  kids.push(fmt);
  if (ui.editFormat) {
    const startIn = el("input", { type: "text", inputmode: "numeric", value: String(f.start), "aria-label": "Startpunkte" });
    const legsIn = el("input", { type: "text", inputmode: "numeric", value: String(f.legsToWin), "aria-label": hasSets(f) ? "Gewinnlegs je Set" : "Gewinnlegs" });
    const setsIn = hasSets(f) ? el("input", { type: "text", inputmode: "numeric", value: String(f.setsToWin), "aria-label": "Gewinnsets" }) : null;
    const msg = el("p", { class: "zl-error" });
    kids.push(el("div", { class: "zl-fmtedit" }, [
      el("label", null, [el("span", { text: "Startpunkte" }), startIn]),
      setsIn ? el("label", null, [el("span", { text: "Gewinnsets" }), setsIn]) : null,
      el("label", null, [el("span", { text: setsIn ? "Legs je Set" : "Gewinnlegs" }), legsIn]),
      btn("Übernehmen", "primary", function () {
        const st = parseInt(startIn.value, 10), lg = parseInt(legsIn.value, 10);
        const se = setsIn ? parseInt(setsIn.value, 10) : 0;
        if (!(st >= 2 && st <= 1001)) { msg.textContent = "Startpunkte zwischen 2 und 1001 eintragen."; return; }
        if (setsIn && !(se >= 1 && se <= 7)) { msg.textContent = "Gewinnsets zwischen 1 und 7 eintragen."; return; }
        if (!(lg >= 1 && lg <= 9)) { msg.textContent = "Gewinnlegs zwischen 1 und 9 eintragen."; return; }
        cur.format = Object.assign({}, f, { start: st, legsToWin: lg });
        if (setsIn) cur.format.setsToWin = se;
        cur.customFormat = true;
        ui.editFormat = false; saveCur(); draw();
      }),
    ]), msg);
  }
  return el("div", { class: "zl-setup" }, kids);
}

// ---------------------------------------------------------------------
//  Spielen
// ---------------------------------------------------------------------
function playView(s) {
  const m = cur.match;
  const sum = summary(m);
  const board = el("div", { class: "zl-board" }, [0, 1].map(function (i) { return playerPanel(m, s, sum, i, true); }));
  const kids = [board];
  const banner = legBanner(m, s);
  if (banner) kids.push(el("div", { class: "zl-banner" }, [el("b", { text: banner.title }), el("span", { text: banner.text })]));
  kids.push(inputArea(s));
  return el("div", { class: "zl-play" }, kids);
}

// Anzeige eines Spielers (auch für die Live-Ansicht); markTurn = wer am Wurf ist hervorheben
export function playerPanel(m, s, sum, i, markTurn) {
  const active = markTurn && s.turn === i;
  const rest = s.rest[i];
  const weg = isFinish(rest, m.format.aus) ? checkoutWeg(rest, m.format.aus) : null;
  const st = s.stats[i];
  const pips = m.format.legsToWin <= 5
    ? el("span", { class: "zl-pips", "aria-label": s.legs[i] + " Legs" }, Array.from({ length: m.format.legsToWin }, function (_, k) {
        return el("i", { class: k < s.legs[i] ? "on" : "" });
      }))
    : el("span", { class: "zl-legnum", text: s.legs[i] + " / " + m.format.legsToWin });
  return el("div", { class: "zl-panel" + (active ? " active" : ""), "aria-current": active ? "true" : null }, [
    el("div", { class: "zl-panel-head" }, [
      el("span", { class: "zl-pname", text: m.players[i] }),
      s.legStarter === i ? el("span", { class: "zl-throw", text: "Anwurf", title: "Hat in diesem Leg angeworfen" }) : null,
    ]),
    hasSets(m.format) ? el("div", { class: "zl-legline" }, [
      pips, el("span", { class: "zl-setnum", text: "Sets " + s.sets[i], title: s.sets[i] + " von " + m.format.setsToWin + " Sets" }),
    ]) : pips,
    el("div", { class: "zl-rest", text: String(rest) }),
    el("div", { class: "zl-way", text: weg ? weg.join(" · ") : " " }),
    el("div", { class: "zl-pstats" }, [
      el("span", { text: "Ø " + fmtAvg(sum[i].avg) }),
      el("span", { text: s.legDarts[i] + " Darts" }),
    ]),
    el("div", { class: "zl-visits" }, st.visits.slice(-4).map(function (v) {
      return el("span", { class: v === "Bust" ? "bust" : v === "180" ? "max" : "", text: v });
    })),
  ]);
}

// ---------- Eingabe ----------
function preview(s) {
  if (ui.error) return { text: ui.error, cls: "err" };
  if (!ui.input) return { text: cur.match.players[s.turn] + " ist dran", cls: "muted" };
  const score = parseInt(ui.input, 10);
  const c = checkVisit(cur.match, s, score);
  if (c.error) return { text: c.error, cls: "err" };
  if (c.checkout) return { text: "Checkout!", cls: "good" };
  if (c.bust) return { text: "Bust", cls: "err" };
  return { text: "Rest " + (s.rest[s.turn] - score), cls: "" };
}

function inputArea(s) {
  const m = cur.match;
  const rest = s.rest[s.turn];
  const canCheck = isFinish(rest, m.format.aus);
  const pv = preview(s);
  const hint = m.format.ein === "double" && rest === m.format.start ? "Double In: nur die zählenden Punkte eintragen (0 = nicht reingekommen, zählt als 3 Darts aufs Doppel)" : null;

  const key = function (label, cls, fn, aria) {
    return el("button", { type: "button", class: "zl-key" + (cls ? " " + cls : ""), text: label, "aria-label": aria || null, onclick: fn });
  };
  const digit = function (d) { return key(String(d), "", function () { typeDigit(String(d)); }); };

  const area = el("div", { class: "zl-input" }, [
    el("div", { class: "zl-display" }, [
      el("span", { class: "zl-typed" + (ui.input ? "" : " empty"), text: ui.input || "0" }),
      el("span", { class: "zl-preview " + pv.cls, text: pv.text }),
    ]),
    hint ? el("p", { class: "zl-hint", text: hint }) : null,
    el("div", { class: "zl-quick" }, QUICK.map(function (q) {
      return el("button", { type: "button", class: "zl-chip" + (q === 180 ? " max" : ""), text: String(q), onclick: function () { submit(q, false); } });
    })),
    el("div", { class: "zl-keys" }, [
      digit(1), digit(2), digit(3), key("⌫", "fn", backspace, "Ziffer löschen"),
      digit(4), digit(5), digit(6), key("↶", "fn", undoLast, "Letzte Aufnahme rückgängig"),
      digit(7), digit(8), digit(9), key("Bust", "fn bust", function () { submit(null, true); }, "Überworfen"),
      el("button", { type: "button", class: "zl-key fn check", disabled: canCheck ? null : "disabled",
        "aria-label": canCheck ? rest + " auschecken" : "Kein Checkout möglich", onclick: function () { submit(rest, false); } },
        [el("small", { text: "Check" }), document.createTextNode(canCheck ? String(rest) : "–")]),
      digit(0),
      key("OK", "ok", function () { submit(null, false); }),
    ]),
  ]);
  if (ui.ask) area.appendChild(askView(s));
  return area;
}

function typeDigit(d) {
  ui.error = "";
  if (ui.input.length < 3) ui.input = (ui.input === "0" ? "" : ui.input) + d;
  draw();
}

function backspace() {
  ui.error = "";
  ui.input = ui.input.slice(0, -1);
  draw();
}

function undoLast() {
  silence();
  ui.error = ""; ui.input = ""; ui.ask = null;
  if (cur.match.events.length) { undo(cur.match); saveCur(); }
  draw();
}

// Aufnahme abschicken; bust = Knopf „Bust“
function submit(quick, bust) {
  const m = cur.match, s = replay(m);
  if (!bust && quick === null && ui.input === "") { ui.error = "Erst die Punkte eintippen."; draw(); return; }
  const score = quick !== null ? quick : parseInt(ui.input || "0", 10);
  const c = checkVisit(m, s, score);
  if (c.error && !bust) { ui.error = c.error; ui.input = ""; draw(); return; }
  if (bust) {
    // Überworfen: Punkte zählen nicht; Darts aufs Doppel, wenn ein Versuch möglich war
    const opts = bustDoubles(m, s);
    return opts ? askFor({ score: score || 0, bust: true, doubleOptions: opts }) : commit(score || 0, true, 3, 0);
  }
  // Double In, noch nicht drin: ohne Punkte 3 Fehlwürfe aufs Doppel,
  // sonst nachfragen, mit welchem Dart man reinkam
  if (waitingForIn(m, s) && !c.checkout) {
    if (score === 0) return commit(0, false, 3, 0, 3);
    return askFor({ score: score, inAsk: true, options: [1, 2, 3] });
  }
  if (c.checkout) {
    if (c.dartOptions.length === 1) {
      const d = checkoutDoubles(c, c.dartOptions[0]);
      return d && d.length > 1 ? askFor({ score: score, checkout: c, darts: c.dartOptions[0], doubleOptions: d }) : commit(score, false, c.dartOptions[0], d ? d[0] : 0);
    }
    return askFor({ score: score, checkout: c, darts: null });
  }
  if (c.doubleOptions) return askFor({ score: score, bust: c.bust, doubleOptions: c.doubleOptions });
  commit(score, c.bust, 3, 0);
}

function askFor(a) { ui.ask = a; ui.input = ""; ui.error = ""; draw(); }

function commit(score, bust, darts, doubles, inDarts) {
  const before = replay(cur.match);
  // Checkout direkt aus dem Startwert (Double In und Out in einer Aufnahme): rein mit dem 1. Dart
  if (inDarts === undefined && waitingForIn(cur.match, before) && !bust && score > 0) inDarts = 1;
  addVisit(cur.match, score, bust, darts, doubles, inDarts);
  ui.ask = null; ui.input = ""; ui.error = "";
  saveCur(); draw();
  call(callsAfterVisit(cur.match, before, replay(cur.match), callerSettings().lang));
}

// ---------- Rückfragen: Checkout-Dart, Darts aufs Doppel (über der Tastatur) ----------
function askView(s) {
  const a = ui.ask, m = cur.match;
  const name = m.players[s.turn];
  const dbl = m.format.aus === "master" ? "Darts aufs Finish" : "Darts aufs Doppel";
  let title, sub, values, label, pick;
  if (a.inAsk) {
    // Double In: mit welchem Dart rein?
    title = a.score + " geworfen – drin!";
    sub = "Mit dem wievielten Dart rein? – " + name;
    values = a.options;
    label = function (d) { return d + ". Dart"; };
    pick = function (d) { commit(a.score, false, 3, 0, d); };
  } else if (a.checkout && a.darts === null) {
    title = "Checkout " + a.score + "!";
    sub = "Mit dem wievielten Dart?";
    values = a.checkout.dartOptions;
    label = function (d) { return d + ". Dart"; };
    pick = function (d) {
      const opts = checkoutDoubles(a.checkout, d);
      if (!opts || opts.length === 1) commit(a.score, false, d, opts ? opts[0] : 0);
      else { a.darts = d; a.doubleOptions = opts; draw(); }
    };
  } else {
    title = a.checkout ? "Checkout " + a.score + " mit dem " + a.darts + ". Dart" : a.bust ? "Bust" : a.score + " geworfen";
    sub = dbl + " – " + name;
    values = a.doubleOptions;
    label = String;
    pick = function (d) { commit(a.score, !!a.bust, a.checkout ? a.darts : 3, d); };
  }
  return el("div", { class: "zl-ask", role: "dialog", "aria-label": title }, [
    el("div", { class: "zl-ask-title" + (a.checkout || (a.inAsk && a.score > 0) ? " good" : a.bust ? " bad" : "") }, [el("b", { text: title }), el("span", { text: sub })]),
    el("div", { class: "zl-choices" }, values.map(function (v) {
      return el("button", { type: "button", class: "zl-key", text: label(v), onclick: function () { pick(v); } });
    })),
    btn("Abbrechen", "ghost", function () { ui.ask = null; draw(); }),
  ]);
}

function discard() {
  if (!confirm("Das gezählte Spiel wirklich verwerfen?")) return;
  cur = null; saveCur(); getDialog("zaehler-dialog").close();
}

// ---------------------------------------------------------------------
//  Ergebnis in den Spieltag schreiben und (mit GitHub) gleich speichern.
//  Läuft auch direkt nach der Anmeldung; dann ist state.days frisch von GitHub.
// ---------------------------------------------------------------------
async function uploadResult() {
  if (!cur || !cur.match) return;
  const idx = dayIdxByNr(cur.nr);
  const day = idx >= 0 ? state.days[idx] : null;
  const err = !day ? "Spieltag " + cur.nr + " gibt es nicht mehr." : applyToDay(day, cur.id, cur.match);
  if (err) {
    // Zähler wieder zeigen, damit man den Fehler sieht und das Ergebnis kopieren kann
    ui.msg = { kind: "err", text: err };
    const dlg = getDialog("zaehler-dialog");
    draw();
    if (!dlg.open) openDialog(dlg);
    return;
  }
  cur = null; saveCur();
  getDialog("zaehler-dialog").close();
  state.currentIdx = idx;
  state.dirty = true;
  if (gh.connected) {
    render();
    await saveToGitHub();
  } else {
    state.statusText = "Ergebnis übernommen. Zum Sichern unten „Datei herunterladen“.";
    state.statusKind = "ok";
    render();
  }
}

// ---------------------------------------------------------------------
//  Endbildschirm
// ---------------------------------------------------------------------
function doneView(s) {
  const m = cur.match;
  const sum = summary(m);
  const w = s.winner, l = 1 - w;
  const idx = dayIdxByNr(cur.nr);
  const day = idx >= 0 ? state.days[idx] : null;
  const setsMode = hasSets(m.format);

  // Kopf: Sieger und Ergebnis
  const hero = el("div", { class: "zl-hero" }, [
    el("p", { class: "zl-kicker", text: setsMode ? "Sieg · Sets" : "Sieg" }),
    el("div", { class: "zl-hero-row" }, [
      el("div", { class: "zl-hero-side win" }, [profileAvatar(m.players[w]), el("b", { text: m.players[w] })]),
      el("div", { class: "zl-hero-score" }, [
        el("span", { class: "win", text: String(setsMode ? s.sets[w] : s.legs[w]) }),
        el("span", { class: "sep", text: ":" }),
        el("span", { text: String(setsMode ? s.sets[l] : s.legs[l]) }),
      ]),
      el("div", { class: "zl-hero-side" }, [profileAvatar(m.players[l]), el("b", { text: m.players[l] })]),
    ]),
  ]);

  // Legs der Reihe nach (mit Sets je Set)
  const legs = legTiles(m, s, w);

  // Mit Sets: Legs über alle Sets
  const legsTotal = {};
  m.players.forEach(function (n, i) { legsTotal[n] = s.legList.filter(function (x) { return x.winner === i; }).length; });

  // Statistik nebeneinander, besserer Wert hervorgehoben
  const quote = function (p) { return p.doubles ? p.checkouts / p.doubles : null; };
  const stats = [
    ["Average", function (p) { return p.avg; }, function (v) { return v.toFixed(2).replace(".", ","); }, true],
    ["Legs gesamt", function (p) { return legsTotal[p.name]; }, String, true, "sets"],
    ["First 9", function (p) { return p.f9; }, function (v) { return v.toFixed(2).replace(".", ","); }, true],
    ["Checkout", quote, function (v, p) { return Math.round(v * 100) + " %" + " (" + p.checkouts + "/" + p.doubles + ")"; }, true],
    ["Double In", function (p) { return p.inTry ? p.inHit / p.inTry : null; }, function (v, p) { return Math.round(v * 100) + " % (" + p.inHit + "/" + p.inTry + ")"; }, true, "in"],
    ["High Finish", function (p) { return p.hiCo; }, String, true],
    ["Kürzestes Leg", function (p) { return p.bestLeg; }, function (v) { return v + " Darts"; }, false],
    ["100+", function (p) { return p.t100; }, String, true],
    ["140+", function (p) { return p.t140; }, String, true],
    ["180er", function (p) { return p.n180 + p.n171; }, function (v, p) { return v + (p.n171 ? " (" + p.n171 + "× 171+)" : ""); }, true],
  ];
  // Sieger links, wie oben
  const pa = sum[w], pb = sum[l];
  const table = el("div", { class: "zl-stats" }, [
    el("div", { class: "zl-stat head" }, [el("b", { text: pa.name }), el("span"), el("b", { text: pb.name })]),
  ].concat(stats.filter(function (row) {
    return (row[4] !== "in" || m.format.ein === "double") && (row[4] !== "sets" || setsMode);
  }).map(function (row) {
    const va = row[1](pa), vb = row[1](pb);
    const has = function (v) { return v !== null && v !== undefined; };
    let better = -1;
    if (row[3] !== null && has(va) && has(vb) && va !== vb) better = (row[3] ? va > vb : va < vb) ? 0 : 1;
    else if (row[3] !== null && has(va) !== has(vb) && (va || vb)) better = has(va) ? 0 : 1;
    const cell = function (v, p, i) { return el("span", { class: "zl-val" + (better === i ? " better" : ""), text: has(v) ? row[2](v, p) : "–" }); };
    return el("div", { class: "zl-stat" }, [cell(va, pa, 0), el("span", { class: "zl-stat-label", text: row[0] }), cell(vb, pb, 1)]);
  })));

  // Hinweise
  const notes = [];
  if (!isStandard(m.format)) notes.push("Spezial-Modus: Der Average steht beim Spiel, das kürzeste Leg zählt für die Bonuspunkte. Für die Saisonstatistik zählt beides nicht, First 9 wird nicht übernommen.");
  if (day && hasResult(day, cur.id)) notes.push("Für dieses Spiel ist schon ein Ergebnis eingetragen.");
  if (!state.editing) notes.push("Nach der Anmeldung wird das Ergebnis sofort eingetragen und gespeichert. Bis dahin bleibt das Spiel auf diesem Gerät.");

  // Aktionen
  const msgEl = ui.msg ? el("p", { class: ui.msg.kind === "err" ? "zl-error" : "zl-ok", text: ui.msg.text }) : null;
  const primary = state.editing
    ? btn(gh.connected ? "Übernehmen & speichern" : "Ins Ergebnis übernehmen", "primary big", uploadResult)
    : btn("Anmelden & speichern", "primary big", function () {
        getDialog("zaehler-dialog").close();
        openAdmin(false, uploadResult);
      });

  return el("div", { class: "zl-done" }, [
    hero,
    legs,
    setsMode ? setTable([pa.name, pb.name], s.setList.map(function (x, k) {
      return { a: x.legs[w], b: x.legs[l], avgA: pa.setAvg[k], avgB: pb.setAvg[k],
        missA: m.format.aus !== "single" ? pa.setMiss[k] : null, missB: m.format.aus !== "single" ? pb.setMiss[k] : null };
    })) : null,
    table,
    notes.length ? el("p", { class: "zl-hint", text: notes.join(" ") }) : null,
    msgEl,
    primary,
    el("div", { class: "zl-actions" }, [
      btn("Ergebnis kopieren", "", function () {
        const text = resultText(matchLabel(cur), m);
        const done = function () { ui.msg = { kind: "ok", text: "Ergebnis kopiert." }; draw(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { prompt("Zum Kopieren:", text); });
        else prompt("Zum Kopieren:", text);
      }),
      btn("↶ Letzte Aufnahme", "", function () { ui.msg = null; undoLast(); }),
    ]),
    btn("Spiel verwerfen", "ghost danger", discard),
  ]);
}

// ---------------------------------------------------------------------
//  Tastatur (Computer): Ziffern, Enter, Rücktaste, Esc bei Rückfragen
// ---------------------------------------------------------------------
export function initScorer() {
  initCaller();
  getDialog("zaehler-dialog").addEventListener("close", silence);
  // Auf dem ganzen Dokument, weil beim Neuzeichnen der Fokus verloren geht
  document.addEventListener("keydown", function (e) {
    const dlg = document.getElementById("zaehler-dialog");
    if (!dlg || !dlg.open || !cur || !cur.match || replay(cur.match).done) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (ui.ask) {
      if (e.key === "Escape") { e.preventDefault(); ui.ask = null; draw(); }
      else if (/^[1-3]$/.test(e.key) && ui.ask.inAsk && ui.ask.options.indexOf(Number(e.key)) >= 0) { e.preventDefault(); commit(ui.ask.score, false, 3, 0, Number(e.key)); }
      return;
    }
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); typeDigit(e.key); }
    else if (e.key === "Backspace") { e.preventDefault(); backspace(); }
    else if (e.key === "Enter") { e.preventDefault(); submit(null, false); }
  });
}

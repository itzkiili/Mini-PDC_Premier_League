// =====================================================================
//  Spielbericht: Statistik eines gespielten Spiels im Nachhinein
//  Geöffnet aus dem Turnierbaum (Klick auf ein gespieltes Spiel) und aus
//  den direkten Duellen im Vergleich. Zeigt nur, was gespeichert ist:
//  von Hand eingetragene Spiele haben oft nur Legs, Average und Doppel,
//  Spiele aus dem Live-Zähler zusätzlich First 9, 100+/140+, High Finish,
//  kürzestes Leg, 180er und den Legverlauf.
// =====================================================================
import { LABELS } from "../kern/konstanten.js";
import { el, getDialog, openDialog, closeButton } from "../kern/dom.js";
import { toNum } from "../kern/hilfen.js";
import { modusText } from "../auswertung/modus.js";
import { profileAvatar } from "./profil.js";
import { openCompare } from "./vergleich.js";
import { setTable } from "../zaehler/anzeige.js";

function dec(v) { return v.toFixed(2).replace(".", ","); }

// Zeilen: [Bezeichnung, Wert aus den Daten, Format, mehr ist besser?]
// p = { name, legs, ps (gespeicherte Statistik) }
const ROWS = [
  ["Average", function (p) { return toNum(p.ps.avg); }, dec, true],
  ["First 9", function (p) { return toNum(p.ps.f9); }, dec, true],
  ["Checkout-Quote", function (p) {
    const miss = toNum(p.ps.miss);
    if (miss === null || p.legs === null) return null;
    return p.legs + miss ? p.legs / (p.legs + miss) : null;   // nie aufs Doppel geworfen: –
  }, function (v, p) { return Math.round(v * 100) + " % (" + p.legs + "/" + (p.legs + toNum(p.ps.miss)) + ")"; }, true],
  ["High Finish", function (p) { return toNum(p.ps.co); }, String, true],
  ["Kürzestes Leg", function (p) { return toNum(p.ps.leg); }, function (v) { return v + " Darts"; }, false],
  ["100+", function (p) { return toNum(p.ps.t100); }, String, true],
  ["140+", function (p) { return toNum(p.ps.t140); }, String, true],
  ["180er", function (p) {   // inkl. 171–179
    const n = toNum(p.ps.n180), k = toNum(p.ps.n171); return n === null && k === null ? null : (n || 0) + (k || 0);
  }, function (v, p) { return v + (toNum(p.ps.n171) ? " (" + toNum(p.ps.n171) + "× 171+)" : ""); }, true],
  ["Double In", function (p) {
    const t = toNum(p.ps.inTry); return t ? (toNum(p.ps.inHit) || 0) / t : null;
  }, function (v, p) { return Math.round(v * 100) + " % (" + (toNum(p.ps.inHit) || 0) + "/" + toNum(p.ps.inTry) + ")"; }, true],
];

// Welche Seite ist besser? -1 = keine
function betterSide(va, vb, more) {
  const has = function (v) { return v !== null && v !== undefined; };
  if (has(va) && has(vb) && va !== vb) return (more ? va > vb : va < vb) ? 0 : 1;
  if (has(va) !== has(vb) && (va || vb)) return has(va) ? 0 : 1;   // nur einer hat einen Wert, z. B. High Finish
  return -1;
}

// info: { mt (ausgewertetes Spiel), nr, datum, season?, modus?, standard? }
export function openMatchReport(info) {
  const mt = info.mt;
  const dlg = getDialog("match-dialog");
  dlg.setAttribute("aria-label", "Spielbericht");
  dlg.innerHTML = "";

  // Sieger links
  const aWon = mt.winner === mt.a.name;
  const names = aWon ? [mt.a.name, mt.b.name] : [mt.b.name, mt.a.name];
  // Mit Sets (Finals): score = Sets, die Legs kommen aus dem Verlauf
  const legScore = mt.isSets ? mt.legScore : mt.score;
  const legsOf = function (n) {
    if (!legScore) return null;
    return n === mt.a.name ? legScore.a : legScore.b;
  };
  const setsOf = function (n) {
    if (!mt.isSets || !mt.score) return null;
    return n === mt.a.name ? mt.score.a : mt.score.b;
  };
  const side = function (n) { return { name: n, legs: legsOf(n), sets: setsOf(n), ps: (mt.stats && mt.stats[n]) || {} }; };
  const pa = side(names[0]), pb = side(names[1]);

  // Kopf
  const where = [info.season, info.finals ? "Finals" : "Spieltag " + info.nr, info.datum].filter(Boolean).join(" · ");
  const head = el("div", { class: "pc-head" }, [
    el("div", { class: "pc-title" }, [
      el("h2", { text: LABELS[mt.id] || mt.id }),
      el("p", { class: "sub dash", text: where }),
    ]),
    closeButton(dlg),
  ]);
  const hero = el("div", { class: "zl-hero" }, [
    mt.isSets && mt.score ? el("p", { class: "zl-kicker", text: "Sets" + (legScore ? " · Legs " + pa.legs + ":" + pb.legs : "") }) : null,
    el("div", { class: "zl-hero-row" }, [
      el("div", { class: "zl-hero-side win" }, [profileAvatar(pa.name), el("b", { text: pa.name })]),
      mt.score
        ? el("div", { class: "zl-hero-score" }, [
            el("span", { class: "win", text: String(mt.isSets ? pa.sets : pa.legs) }),
            el("span", { class: "sep", text: ":" }),
            el("span", { text: String(mt.isSets ? pb.sets : pb.legs) }),
          ])
        : el("div", { class: "mr-won", text: "Sieg" }),
      el("div", { class: "zl-hero-side" }, [profileAvatar(pb.name), el("b", { text: pb.name })]),
    ]),
  ]);

  // Legverlauf (mit Sets je Set eine Überschrift)
  let legInSet = 0;
  const legTiles = [];
  (mt.verlauf || []).forEach(function (leg, k) {
    if (leg.set && (k === 0 || mt.verlauf[k - 1].set !== leg.set)) {
      legInSet = 0;
      const st = mt.saetze && mt.saetze[leg.set - 1];
      const aFirst = pa.name === mt.a.name;
      legTiles.push(el("div", { class: "zl-setlabel" }, [
        el("b", { text: "Set " + leg.set }),
        st ? el("span", { text: (aFirst ? st.a + ":" + st.b : st.b + ":" + st.a) }) : null,
      ]));
    }
    legInSet++;
    legTiles.push(el("div", { class: "zl-leg" + (leg.winner === pa.name ? " win" : "") }, [
      el("span", { class: "zl-leg-nr", text: "Leg " + (leg.set ? legInSet : k + 1) }),
      el("b", { text: leg.winner }),
      leg.darts !== null ? el("span", { text: leg.darts + " Darts" }) : null,
      leg.checkout !== null ? el("span", { text: "Checkout " + leg.checkout }) : null,
    ]));
  });
  const legs = legTiles.length ? el("div", { class: "zl-legs" }, legTiles) : null;

  // Satzverlauf: Legs, Average und Missed Doubles je Set
  let sets = null;
  if (mt.isSets && mt.saetze) {
    const aFirst = pa.name === mt.a.name;
    const arr = function (p, k) { return Array.isArray(p.ps[k]) ? p.ps[k] : []; };
    sets = setTable([pa.name, pb.name], mt.saetze.map(function (x, k) {
      return { a: aFirst ? x.a : x.b, b: aFirst ? x.b : x.a,
        avgA: toNum(arr(pa, "sa")[k]), avgB: toNum(arr(pb, "sa")[k]),
        missA: toNum(arr(pa, "sm")[k]), missB: toNum(arr(pb, "sm")[k]) };
    }));
  }

  // Werte nebeneinander; Zeilen ohne Werte fallen weg
  const rows = ROWS.map(function (row) {
    const va = row[1](pa), vb = row[1](pb);
    if (va === null && vb === null) return null;
    const better = betterSide(va, vb, row[3]);
    const cell = function (v, p, i) {
      return el("span", { class: "zl-val" + (better === i ? " better" : ""), text: v !== null ? row[2](v, p) : "–" });
    };
    return el("div", { class: "zl-stat" }, [cell(va, pa, 0), el("span", { class: "zl-stat-label", text: row[0] }), cell(vb, pb, 1)]);
  }).filter(Boolean);
  const table = rows.length ? el("div", { class: "zl-stats" }, [
    el("div", { class: "zl-stat head" }, [el("b", { text: pa.name }), el("span"), el("b", { text: pb.name })]),
  ].concat(rows)) : null;

  // Hinweise
  const notes = [];
  if (!rows.length) notes.push(mt.score ? "Für dieses Spiel wurden nur die " + (mt.isSets ? "Sets" : "Legs") + " eingetragen." : "Für dieses Spiel wurde nur der Sieger eingetragen.");
  else if (!legs) notes.push("Legverlauf, High Finish und 180er pro Spiel werden erst für neue Spiele aus dem Live-Zähler gespeichert.");
  if (info.standard === false && info.modus) notes.push("Spezial-Modus (" + modusText(info.modus) + "): Average und kürzestes Leg zählen nicht für die Saisonstatistik.");

  dlg.appendChild(el("div", { class: "pc match-report" }, [
    head,
    hero,
    legs,
    sets,
    table,
    notes.length ? el("p", { class: "note mr-note", text: notes.join(" ") }) : null,
    el("div", { class: "mr-actions" }, [
      el("button", { type: "button", class: "btn", text: "Direktvergleich ›", title: pa.name + " und " + pb.name + " vergleichen",
        onclick: function () { dlg.close(); openCompare(pa.name, pb.name); } }),
    ]),
  ]));
  openDialog(dlg);
}

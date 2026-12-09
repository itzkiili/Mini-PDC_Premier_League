// =====================================================================
//  Saisonrückblick eines Spielers (angezeigte Saison)
//  Sammelt aus der Auswertung, was für den Rückblick zählt: Platz und
//  Punkte, Bilanz, beste Einzelwerte mit Gegner und Spieltag, bester
//  Abend, Lieblings- und Angstgegner, neue Erfolge, Tippspiel-Siege.
//  Werte, die es nicht gibt, sind null – die Anzeige lässt sie weg.
// =====================================================================
import { PLAY_ORDER, LABELS } from "../kern/konstanten.js";
import { toNum } from "../kern/hilfen.js";
import { state, currentSeasonLabel } from "../kern/zustand.js";
import { playerStats } from "./statistik.js";
import { computeAchievements, ERFOLGE } from "./erfolge.js";

// Bester Einzelwert aus den Spielen: { value, opp, nr, label } oder null
function bestMatchValue(name, key, lowerIsBetter) {
  let best = null;
  state.resolved.forEach(function (d, idx) {
    if (d.standard === false && key !== "co") return;   // Spezial-Modi nicht vergleichbar
    PLAY_ORDER.forEach(function (id) {
      const mt = d.matches[id];
      if (!mt || !mt.stats || !mt.stats[name]) return;
      const v = toNum(mt.stats[name][key]);
      if (v === null || v <= 0) return;
      if (!best || (lowerIsBetter ? v < best.value : v > best.value)) {
        best = { value: v, opp: mt.a.name === name ? mt.b.name : mt.a.name, nr: d.nr != null ? d.nr : idx + 1, label: LABELS[id] || id };
      }
    });
  });
  return best;
}

export function recapFor(name) {
  const st = playerStats(name);
  if (!st.days) return null;
  const row = (state.rows || []).filter(function (r) { return r.name === name; })[0] || null;

  // Platzierungen der Spieltage
  let wins = 0, podium = 0, bestDay = null;
  state.resolved.forEach(function (d, idx) {
    if (d.finals) return;
    const pl = d.places.filter(function (p) { return p.name === name; })[0];
    if (!pl) return;
    if (pl.place === 1) wins++;
    if (pl.place <= 3) podium++;
    const pts = pl.points + d.bonus.pointsOf(name);
    if (!bestDay || pl.place < bestDay.place || (pl.place === bestDay.place && pts > bestDay.points)) {
      bestDay = { nr: d.nr != null ? d.nr : idx + 1, datum: d.datum || "", place: pl.place, points: pts };
    }
  });

  // In dieser Saison freigeschaltete Erfolge (höchste Stufe je Erfolg)
  const got = (computeAchievements().got[name]) || {};
  const erfolge = [];
  ERFOLGE.forEach(function (e) {
    const stufen = got[e.id] || [];
    let lvl = -1;
    stufen.forEach(function (g, i) { if (g && g.current) lvl = i; });
    if (lvl >= 0) erfolge.push({ id: e.id, icon: e.icon, name: e.name, stufe: lvl });
  });

  const n180 = (st.n180 || 0) + (st.n171 || 0);
  return {
    name: name,
    season: currentSeasonLabel(),
    rank: row ? row.rank : null,
    players: (state.rows || []).length,
    points: row ? row.points : st.points,
    tipp: row ? row.tipp || 0 : st.tipp || 0,
    bonus: st.bonus || 0,
    days: st.days,
    dayWins: wins,
    podium: podium,
    bestPlace: st.best,
    matches: { w: st.w, l: st.l },
    legs: st.legGames ? { w: st.lw, l: st.ll } : null,
    deciders: st.dec ? { w: st.decW, n: st.dec } : null,
    nil: st.nil || 0,
    avg: st.avgN ? st.avgSum / st.avgN : null,
    f9: st.f9N ? st.f9Sum / st.f9N : null,
    bestAvg: bestMatchValue(name, "avg"),
    bestF9: bestMatchValue(name, "f9"),
    hiCo: st.hiCo,
    bestLeg: st.bestLeg,
    n180: n180,
    n171: st.n171 || 0,
    t140: st.t140 || 0,
    coQuote: st.coHit + st.coMiss ? st.coHit / (st.coHit + st.coMiss) : null,
    bestDay: bestDay,
    fav: st.fav,
    nem: st.nem,
    erfolge: erfolge,
    tippWins: st.tippWins || 0,
  };
}

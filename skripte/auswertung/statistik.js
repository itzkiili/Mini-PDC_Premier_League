// =====================================================================
//  Statistik eines Spielers und direkte Duelle
// =====================================================================
import { PLAY_ORDER, LABELS } from "../kern/konstanten.js";
import { toNum } from "../kern/hilfen.js";
import { state, currentSeasonLabel } from "../kern/zustand.js";
import { addMatchStats, newAcc } from "./tabelle.js";
import { resolveAll, legsOf } from "./spieltag.js";
import { tippList, tippWinners } from "./tippspiel.js";

// Ausgewertete Spieltage aller archivierten Saisons vor der angezeigten, älteste zuerst
export function earlierSeasons() {
  const list = [];
  for (let i = 0; i < state.seasons.length; i++) {
    const s = state.seasons[i];
    if (state.archiveView && state.archiveView.id === s.id) break;
    const days = state.archives[s.id];
    if (!days) continue;
    list.push({ season: s, resolved: resolveAll(days), tipps: state.archiveTipps[s.id] || [] });
  }
  return list;
}

// ---------------------------------------------------------------------
//  Platz 1–3 der letzten gespielten Finals (bis zur angezeigten Saison):
//  { Name: { place, season } } – für den Rahmen ums Profilbild.
//  Gilt, sobald das Finale entschieden ist, bis zu den nächsten Finals.
// ---------------------------------------------------------------------
let podiumCache = null, podiumKey = null, podiumArch = -1;
export function finalsPodium() {
  const arch = Object.keys(state.archives).length;
  if (podiumKey === state.resolved && podiumArch === arch && podiumCache) return podiumCache;
  const fromDays = function (resolved, season) {
    const f = resolved.filter(function (d) { return d.finals; })[0];
    if (!f) return null;
    const out = {};
    f.places.forEach(function (p) { if (p.name && p.place <= 3) out[p.name] = { place: p.place, season: season }; });
    // erst gültig, wenn der Sieger feststeht
    return Object.keys(out).some(function (n) { return out[n].place === 1; }) ? out : null;
  };
  let res = fromDays(state.resolved || [], currentSeasonLabel());
  if (!res) {
    const earlier = earlierSeasons();
    for (let i = earlier.length - 1; i >= 0 && !res; i--) res = fromDays(earlier[i].resolved, earlier[i].season.name);
  }
  podiumCache = res || {}; podiumKey = state.resolved; podiumArch = arch;
  return podiumCache;
}

// ---------------------------------------------------------------------
//  Alles für die Spielerkarte aus der angezeigten Saison
// ---------------------------------------------------------------------
// resolved: Spieltage einer Saison (Standard: die angezeigte Saison)
export function playerStats(name, resolved) {
  const st = newAcc({
    name: name, days: 0, doneDays: 0, points: 0, best: null, bestCount: 0,
    w: 0, l: 0, lw: 0, ll: 0, legGames: 0, dec: 0, decW: 0, nil: 0,
    bonus: 0, donePoints: 0, n180: 0, hiCo: null, bestLeg: null, coTops: 0, legTops: 0, days180: 0,
    history: [], results: [], opp: {}, tipp: 0, tippGames: 0, tippWins: 0,
  });
  // Tippspiele
  tippList(state.liga).forEach(function (t) {
    if (name in t.tipps) st.tippGames++;
    if (tippWinners(t).indexOf(name) < 0) return;
    st.tipp += t.punkte; st.points += t.punkte; st.tippWins++;
  });
  (resolved || state.resolved).forEach(function (d, idx) {
    if (d.players.indexOf(name) < 0) return;
    const fin = !!d.finals;   // Finals: keine Punkte, kein Spieltag, aber Spiele und Bestwerte zählen
    const pl = d.places.filter(function (p) { return p.name === name; })[0];
    if (!fin) {
      st.days++;
      st.history.push({ nr: d.nr != null ? d.nr : idx + 1, place: pl ? pl.place : null });
    }

    // Bonus
    const bp = d.bonus.per[name];
    const bpts = d.bonus.pointsOf(name);
    st.bonus += bpts; st.points += bpts;
    if (bp) {
      st.n180 += bp.n180 || 0;
      if (bp.n180 && !fin) st.days180++;
      if (bp.gotCo && !fin) st.coTops++;
      if (bp.co && (st.hiCo === null || bp.co > st.hiCo)) st.hiCo = bp.co;
      // Kürzestes Leg: Bonuspunkte immer, Statistik nur im normalen Modus
      if (d.standard !== false) {
        if (bp.gotLeg && !fin) st.legTops++;
        if (bp.leg && (st.bestLeg === null || bp.leg < st.bestLeg)) st.bestLeg = bp.leg;
      }
    }
    // Platzierung
    if (pl && !fin) {
      st.doneDays++;
      st.points += pl.points;
      st.donePoints += pl.points + bpts;
      if (st.best === null || pl.place < st.best) { st.best = pl.place; st.bestCount = 1; }
      else if (pl.place === st.best) st.bestCount++;
    }
    // Spiele
    PLAY_ORDER.forEach(function (id) {
      const mt = d.matches[id];
      if (mt && mt.stats && (mt.a.name === name || mt.b.name === name)) addMatchStats(st, mt, name, d.standard);
      if (!mt || mt.state !== "gespielt") return;
      const an = mt.a.name, bn = mt.b.name;
      if (an !== name && bn !== name) return;
      const opp = an === name ? bn : an;
      const won = mt.winner === name;
      st.results.push(won);
      if (won) st.w++; else st.l++;
      const o = st.opp[opp] || (st.opp[opp] = { name: opp, w: 0, l: 0, lw: 0, ll: 0, legs: false });
      if (won) o.w++; else o.l++;
      const legs = legsOf(mt);
      if (legs) {
        const mine = an === name ? legs.a : legs.b;
        const theirs = an === name ? legs.b : legs.a;
        st.lw += mine; st.ll += theirs; st.legGames++;
        o.lw += mine; o.ll += theirs; o.legs = true;
        if (!mt.isSets && Math.abs(mine - theirs) === 1 && Math.min(mine, theirs) > 0) { st.dec++; if (mine > theirs) st.decW++; }
        if (won && theirs === 0) st.nil++;
      }
    });
  });

  // Aktuelle Serie
  let streak = 0, streakWin = null;
  for (let i = st.results.length - 1; i >= 0; i--) {
    if (streakWin === null) streakWin = st.results[i];
    if (st.results[i] !== streakWin) break;
    streak++;
  }
  st.streak = streak; st.streakWin = streakWin;

  // Lieblings- und Angstgegner
  // Reihenfolge: Spielbilanz, bei Gleichstand Legdifferenz, dann mehr Spiele
  const opps = Object.keys(st.opp).map(function (k) { return st.opp[k]; });
  const legDiff = function (o) { return o.lw - o.ll; };
  opps.sort(function (a, b) {
    return (b.w - b.l) - (a.w - a.l) || legDiff(b) - legDiff(a) || (b.w + b.l) - (a.w + a.l) || a.name.localeCompare(b.name, "de");
  });
  st.opps = opps;
  // Ausgeglichene Spielbilanz (z. B. 1–1): die Legs entscheiden
  const fav = opps.filter(function (o) { return o.w > o.l || (o.w === o.l && legDiff(o) > 0); })[0];
  const nem = opps.filter(function (o) { return o.l > o.w || (o.w === o.l && legDiff(o) < 0); })
    .sort(function (a, b) { return (a.w - a.l) - (b.w - b.l) || legDiff(a) - legDiff(b) || (b.w + b.l) - (a.w + a.l); })[0];
  st.fav = fav || null; st.nem = nem || null;
  return st;
}

// ---------------------------------------------------------------------
//  Bestwerte und Zähler über alle Saisons bis zur angezeigten (inkl. Finals):
//  hiCo, bestLeg, t100, t140, tN, n180, n171, dec, decW
// ---------------------------------------------------------------------
const CAREER_SUM = ["t100", "t140", "tN", "n180", "n171", "dec", "decW"];
export function careerStats(name) {
  const earlier = earlierSeasons().map(function (s) { return s.resolved; });
  const lists = earlier.concat([state.resolved]);
  // archived: Anzahl früherer Saisons, in denen der Spieler dabei war
  const out = { hiCo: null, bestLeg: null, seasons: 0, archived: 0 };
  CAREER_SUM.forEach(function (k) { out[k] = 0; });
  lists.forEach(function (resolved) {
    if (!resolved.some(function (d) { return d.players.indexOf(name) >= 0; })) return;
    const st = playerStats(name, resolved);
    out.seasons++;
    if (resolved !== state.resolved) out.archived++;
    CAREER_SUM.forEach(function (k) { out[k] += st[k] || 0; });
    if (st.hiCo !== null && (out.hiCo === null || st.hiCo > out.hiCo)) out.hiCo = st.hiCo;
    if (st.bestLeg !== null && (out.bestLeg === null || st.bestLeg < out.bestLeg)) out.bestLeg = st.bestLeg;
  });
  return out;
}

// ---------------------------------------------------------------------
//  Direkte Duelle zwischen a und b, aus Sicht von a
// ---------------------------------------------------------------------
export function headToHead(a, b, resolvedList, season) {
  const list = [];
  resolvedList.forEach(function (d, idx) {
    PLAY_ORDER.forEach(function (id) {
      const mt = d.matches[id];
      if (!mt || mt.state !== "gespielt") return;
      const an = mt.a.name, bn = mt.b.name;
      if (!((an === a && bn === b) || (an === b && bn === a))) return;
      const aFirst = an === a;
      const legs = legsOf(mt);
      const sa = legs ? (aFirst ? legs.a : legs.b) : null;
      const sb = legs ? (aFirst ? legs.b : legs.a) : null;
      // Sets (Finals): werden statt der Legs angezeigt
      const sets = mt.isSets && mt.score ? { a: aFirst ? mt.score.a : mt.score.b, b: aFirst ? mt.score.b : mt.score.a } : null;
      const avgOf = function (n) { const ps = mt.stats && mt.stats[n]; return ps ? toNum(ps.avg) : null; };
      list.push({
        nr: d.nr != null ? d.nr : idx + 1, label: LABELS[id], aWon: mt.winner === a, season: season || null,
        finals: !!d.finals, sets: sets,
        sa: sa, sb: sb, avgA: avgOf(a), avgB: avgOf(b),
        mt: mt, datum: d.datum || "", modus: d.modus, standard: d.standard,   // für den Spielbericht
      });
    });
  });
  return list;
}

// Nur die angezeigte Saison
export function headToHeadSeason(a, b) {
  return headToHead(a, b, state.resolved, currentSeasonLabel());
}

// Über alle Saisons bis zur angezeigten
export function headToHeadAll(a, b) {
  const list = [];
  earlierSeasons().forEach(function (x) {
    Array.prototype.push.apply(list, headToHead(a, b, x.resolved, x.season.name));
  });
  return list.concat(headToHeadSeason(a, b));
}

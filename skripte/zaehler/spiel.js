// =====================================================================
//  Ein Spiel im Live-Zähler
//  Das Spiel ist nur eine Liste von Aufnahmen (events). Der Spielstand
//  wird daraus jedes Mal neu berechnet (replay). Rückgängig = letzte
//  Aufnahme entfernen. So kann nichts aus dem Tritt geraten.
//  Reine Berechnung, ohne Zugriff auf die Seite.
//
//  Eine Aufnahme: { score, bust, darts, doubles }
//    score    eingetippte Punkte (bei Bust die geworfenen, zählen nicht)
//    bust     überworfen
//    darts    geworfene Darts (3, beim Checkout 1–3)
//    doubles  Darts aufs Doppel (bzw. aufs Finish bei Master Out)
// =====================================================================
import { isPossibleVisit, minDarts } from "./checkout.js";

// Höchster Rest, den man mit einem Dart auschecken kann (Double Out: Bull)
export const DOPPEL_GRENZE = { double: 50, master: 60 };

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

// ---------------------------------------------------------------------
//  Darts aufs Doppel: nur fragen, wenn in dieser Aufnahme ein Versuch
//  möglich war. Ergebnis: mögliche Anzahl (z. B. [0, 1, 2]) oder null.
//    - Rest vorher ≤ 50 (Master Out: 60): man stand schon auf einem Doppel
//    - Rest nachher ≤ 50: z. B. 60 → erst 20, dann zwei Darts auf D20
//    - Bust aus einem Rest, der mit zwei Darts zu checken ist
//  Wie viele es höchstens sein können, hängt davon ab, wie viele Darts man
//  mindestens bis zum Doppel braucht (60: einer → bis zu 2 aufs Doppel).
// ---------------------------------------------------------------------
export function doubleOptionsFor(rest, after, bust, aus) {
  if (aus === "single") return null;
  const needed = minDarts(rest, aus);
  if (needed === null) return null;
  const grenze = DOPPEL_GRENZE[aus];
  const possible = rest <= grenze || (bust ? needed <= 2 : after <= grenze);
  return possible ? range(0, 4 - needed) : null;
}

// Für Bust-Knopf: Darts aufs Doppel beim aktuellen Spieler
export function bustDoubles(m, s) {
  return doubleOptionsFor(s.rest[s.turn], null, true, m.format.aus);
}

// format: { start, ein, aus, legsToWin, setsToWin? }; starter: 0 oder 1 (wer das erste Leg beginnt)
// Mit setsToWin wird in Sets gespielt: legsToWin gilt dann je Set.
export function newMatch(players, starter, format) {
  return { v: 1, players: players.slice(0, 2), starter: starter, format: Object.assign({}, format), events: [] };
}

// Normaler Ligamodus? Nur dann zählen Average, High Finish, kürzestes Leg und 180er.
export function isStandard(format) {
  return format.start === 501 && format.ein === "single" && format.aus === "double";
}

function emptyStats() {
  return { points: 0, darts: 0, n180: 0, n171: 0, t100: 0, t140: 0, f9Points: 0, f9Darts: 0,
    hiCo: null, bestLeg: null, doubles: 0, checkouts: 0, visits: [],
    inTry: 0, inHit: 0,   // Double In: Darts aufs Doppel, reingekommen
    sets: [] };           // je Set: { points, darts, doubles, checkouts }
}

// Mit Sets? (setsToWin >= 1)
export function hasSets(format) { return !!(format && format.setsToWin >= 1); }

// Aufnahmen zählen: 100+ = 100–139, 140+ = 140–170, 171–179 zählen in der Statistik
// zu den 180ern (eigene Zahl n171, damit es Bonuspunkte nur für echte 180 gibt)
export function visitClass(score) {
  if (score === 180) return "t180";
  if (score >= 171) return "t171";
  if (score >= 140) return "t140";
  if (score >= 100) return "t100";
  return null;
}

// Double In: ist der Spieler am Zug in diesem Leg noch nicht drin?
export function waitingForIn(m, s) {
  return m.format.ein === "double" && !s.done && s.rest[s.turn] === m.format.start;
}

// ---------------------------------------------------------------------
//  Spielstand aus den Aufnahmen berechnen
// ---------------------------------------------------------------------
export function replay(m) {
  const f = m.format;
  const sets = hasSets(f);
  const s = {
    legs: [0, 0], leg: 0, legStarter: m.starter, turn: m.starter,
    rest: [f.start, f.start], legDarts: [0, 0],
    stats: [emptyStats(), emptyStats()],
    done: false, winner: null, lastLeg: null,
    legList: [],   // gespielte Legs: { winner, starter, darts, checkout, set? }
    // Sets: legs = Legs im laufenden Set, set = Nummer des Sets (ab 0)
    sets: [0, 0], set: 0, legInSet: 0, setList: [], lastSet: null,
  };
  m.events.forEach(function (e) {
    const p = s.turn;
    const st = s.stats[p];
    // Werte je Set (für den Spielbericht)
    const ss = sets ? (st.sets[s.set] || (st.sets[s.set] = { points: 0, darts: 0, doubles: 0, checkouts: 0 })) : null;
    if (sets && !s.stats[1 - p].sets[s.set]) s.stats[1 - p].sets[s.set] = { points: 0, darts: 0, doubles: 0, checkouts: 0 };
    if (ss) { ss.darts += e.darts; ss.doubles += e.doubles || 0; if (!e.bust) ss.points += e.score; }
    // First 9: Punkte und Darts der ersten neun Darts jedes Legs
    const before = s.legDarts[p];
    if (before < 9) {
      st.f9Darts += Math.min(e.darts, 9 - before);
      if (!e.bust) st.f9Points += e.score;
    }
    // Double In: inDarts = Darts aufs Doppel (ohne Treffer 3) bzw. der Dart, mit
    // dem man reinkam; fehlt bei Aufnahmen, die schon drin waren
    if (f.ein === "double" && s.rest[p] === f.start && typeof e.inDarts === "number") {
      st.inTry += e.inDarts;
      if (!e.bust && e.score > 0) st.inHit++;
    }
    st.darts += e.darts;
    s.legDarts[p] += e.darts;
    st.doubles += e.doubles || 0;
    if (!e.bust) {
      st.points += e.score;
      s.rest[p] -= e.score;
      const cls = visitClass(e.score);
      if (cls === "t180") st.n180++;
      else if (cls === "t171") st.n171++;
      else if (cls) st[cls]++;
    }
    st.visits.push(e.bust ? "Bust" : String(e.score));
    if (!e.bust && s.rest[p] === 0) {
      // Leg gewonnen
      st.checkouts++;
      if (ss) ss.checkouts++;
      if (st.hiCo === null || e.score > st.hiCo) st.hiCo = e.score;
      if (st.bestLeg === null || s.legDarts[p] < st.bestLeg) st.bestLeg = s.legDarts[p];
      s.legs[p]++;
      s.lastLeg = { winner: p, starter: s.legStarter, darts: s.legDarts[p], checkout: e.score };
      if (sets) s.lastLeg.set = s.set + 1;
      s.legList.push(s.lastLeg);
      s.leg++;
      if (sets) {
        s.legInSet++;
        if (s.legs[p] >= f.legsToWin) {
          // Set gewonnen
          s.sets[p]++;
          s.lastSet = { winner: p, legs: s.legs.slice(), nr: s.set + 1 };
          s.setList.push(s.lastSet);
          if (s.sets[p] >= f.setsToWin) { s.done = true; s.winner = p; return; }
          s.set++;
          s.legs = [0, 0];
          s.legInSet = 0;
        }
        // Anwurf: wechselt jedes Set, innerhalb des Sets jedes Leg
        const setStarter = s.set % 2 === 0 ? m.starter : 1 - m.starter;
        s.legStarter = s.legInSet % 2 === 0 ? setStarter : 1 - setStarter;
      } else {
        if (s.legs[p] >= f.legsToWin) { s.done = true; s.winner = p; return; }
        s.legStarter = s.leg % 2 === 0 ? m.starter : 1 - m.starter;   // Anwurf wechselt jedes Leg
      }
      s.turn = s.legStarter;
      s.rest = [f.start, f.start];
      s.legDarts = [0, 0];
      s.stats[0].visits = []; s.stats[1].visits = [];
      return;
    }
    s.turn = 1 - p;
  });
  return s;
}

// ---------------------------------------------------------------------
//  Eingetippte Aufnahme prüfen, bevor sie gespeichert wird
//  Ergebnis: { error } oder { bust, checkout, dartOptions, doubleOptions }
//    dartOptions    mögliche Anzahl Darts beim Checkout (null = immer 3)
//    doubleOptions  mögliche Darts aufs Doppel (null = keine Rückfrage)
// ---------------------------------------------------------------------
export function checkVisit(m, s, score) {
  if (s.done) return { error: "Das Spiel ist schon vorbei." };
  if (!isPossibleVisit(score)) return { error: score > 180 ? "Mehr als 180 geht nicht." : score + " kann man mit drei Darts nicht werfen." };
  const aus = m.format.aus;
  const rest = s.rest[s.turn];
  const needed = minDarts(rest, aus);   // null = mit dieser Aufnahme nicht auscheckbar
  const after = rest - score;

  if (after === 0) {
    if (needed === null) return { error: rest + " kann man nicht auschecken" + (aus === "double" ? " (Double Out)." : ".") };
    return { bust: false, checkout: true, needed: needed, single: aus === "single",
      dartOptions: range(needed, 3), doubleOptions: null };
  }
  const bust = after < 0 || (after === 1 && aus !== "single");
  return { bust: bust, checkout: false, dartOptions: null, doubleOptions: doubleOptionsFor(rest, after, bust, aus) };
}

// Beim Checkout mit `darts` Darts: mögliche Darts aufs Doppel (null = keine Rückfrage)
// Wer z. B. 40 mit dem 3. Dart checkt, kann 1 bis 3 Darts aufs Doppel geworfen haben;
// bei 60 oder 100 (zwei Darts nötig) mit dem 3. Dart 1 oder 2, mit dem 2. Dart genau 1.
// Nur eine Möglichkeit: wird ohne Rückfrage übernommen.
export function checkoutDoubles(c, darts) {
  if (c.single) return null;
  return range(1, darts - c.needed + 1);
}

// Aufnahme speichern; darts = Anzahl Darts beim Checkout, sonst 3
// inDarts (nur Double In, solange man nicht drin ist): 3 ohne Treffer,
// sonst mit dem wievielten Dart man reinkam
export function addVisit(m, score, bust, darts, doubles, inDarts) {
  const e = { score: score, bust: !!bust, darts: darts || 3, doubles: doubles || 0 };
  if (typeof inDarts === "number") e.inDarts = inDarts;
  m.events.push(e);
}

export function undo(m) {
  return m.events.pop() || null;
}

// ---------------------------------------------------------------------
//  Zusammenfassung je Spieler
// ---------------------------------------------------------------------
export function summary(m) {
  const s = replay(m);
  return s.stats.map(function (st, i) {
    return {
      name: m.players[i],
      legs: s.legs[i],
      avg: st.darts ? st.points / st.darts * 3 : null,
      f9: st.f9Darts ? st.f9Points / st.f9Darts * 3 : null,
      t100: st.t100,
      t140: st.t140,
      darts: st.darts,
      n180: st.n180,
      n171: st.n171,   // 171–179, zählen in der Statistik als 180er
      hiCo: st.hiCo,
      bestLeg: st.bestLeg,
      doubles: st.doubles,
      checkouts: st.checkouts,
      miss: Math.max(0, st.doubles - st.checkouts),
      // Double In: Darts aufs Doppel, Treffer
      inTry: st.inTry,
      inHit: st.inHit,
      // Sets: gewonnene Sets, Average und Missed Doubles je Set
      sets: s.sets[i],
      setAvg: st.sets.map(function (x) { return x && x.darts ? x.points / x.darts * 3 : null; }),
      setMiss: st.sets.map(function (x) { return x ? Math.max(0, x.doubles - x.checkouts) : null; }),
    };
  });
}

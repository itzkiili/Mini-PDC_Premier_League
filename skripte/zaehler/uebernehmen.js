// =====================================================================
//  Ergebnis des Zählers in den Spieltag schreiben
//
//  Mit Sets (Finals):  in ergebnisse die Sets, im Verlauf die Nummer des Sets,
//                      je Set Average (sa) und Missed Doubles (sm)
//  Immer:              Legs, Sieger, Average (wird beim Spiel angezeigt),
//                      Missed Doubles (Checkout-Quote), 100+ und 140+ (t100, t140),
//                      High Finish, kürzestes Leg und 180er (Bonuswerte des Tages
//                      und je Spiel in statistik), Legverlauf (verlauf),
//                      171–179 als n171 (Statistik wie 180, kein Bonus),
//                      bei Double In: inTry, inHit (siehe spiel.js)
//  Nur im Ligamodus    First-9-Average (f9)
//  (501 Double Out):   (bei Spezial-Modi nicht vergleichbar)
//  Average und kürzestes Leg von Spezial-Spieltagen zählen nicht für die
//  Saisonstatistik (siehe addMatchStats und playerStats).
// =====================================================================
import { clean } from "../kern/hilfen.js";
import { cleanupDay } from "../auswertung/spieltag.js";
import { replay, summary, isStandard, hasSets } from "./spiel.js";

// Hat das Spiel im Spieltag schon ein Ergebnis?
export function hasResult(day, matchId) {
  return !!((day.ergebnisse && day.ergebnisse[matchId]) || (day.sieger && clean(day.sieger[matchId])));
}

// Ergebnis: null (ok) oder Fehlertext
export function applyToDay(day, matchId, m) {
  const s = replay(m);
  if (!s.done) return "Das Spiel ist noch nicht zu Ende.";
  if (hasResult(day, matchId)) return "Dieses Spiel hat schon ein Ergebnis. Lösch es zuerst im Turnierbaum, dann kannst du übernehmen.";
  const players = (day.spieler || []).map(clean);
  if (m.players.some(function (n) { return players.indexOf(n) < 0; })) return "Die Spieler passen nicht mehr zu diesem Spieltag.";

  const standard = isStandard(m.format);
  const sets = hasSets(m.format);
  const sum = summary(m);
  const res = {};
  sum.forEach(function (p) { res[p.name] = sets ? p.sets : p.legs; });
  day.ergebnisse = day.ergebnisse || {};
  day.sieger = day.sieger || {};
  day.ergebnisse[matchId] = res;
  day.sieger[matchId] = m.players[s.winner];

  // Average und Missed Doubles je Spieler in diesem Spiel
  const stats = {};
  sum.forEach(function (p) {
    const st = {};
    if (p.avg !== null) st.avg = Math.round(p.avg * 100) / 100;
    if (m.format.aus !== "single") st.miss = p.miss;
    if (standard && p.f9 !== null) st.f9 = Math.round(p.f9 * 100) / 100;
    st.t100 = p.t100;
    st.t140 = p.t140;
    // Für den Spielbericht: Bestwerte dieses Spiels
    if (p.hiCo !== null) st.co = p.hiCo;
    if (p.bestLeg !== null) st.leg = p.bestLeg;
    if (p.n180) st.n180 = p.n180;
    if (p.n171) st.n171 = p.n171;   // 171–179: Statistik wie 180, aber kein Bonus
    // Double In: Darts aufs Doppel (inTry), reingekommen (inHit)
    if (m.format.ein === "double" && p.inTry) { st.inTry = p.inTry; st.inHit = p.inHit; }
    if (sets) {
      st.sa = p.setAvg.map(function (v) { return v === null ? null : Math.round(v * 100) / 100; });
      if (m.format.aus !== "single") st.sm = p.setMiss;
    }
    if (Object.keys(st).length) stats[p.name] = st;
  });
  if (Object.keys(stats).length) {
    day.statistik = day.statistik || {};
    day.statistik[matchId] = stats;
  }

  // Legverlauf: [Sieger, Darts, Checkout] je Leg
  day.verlauf = day.verlauf || {};
  day.verlauf[matchId] = s.legList.map(function (leg) {
    const x = [m.players[leg.winner], leg.darts, leg.checkout];
    if (leg.set) x.push(leg.set);
    return x;
  });

  // Bonuswerte des Spieltags: Bestwerte behalten, 180er dazuzählen
  sum.forEach(function (p) {
    const b = {};
    if (p.hiCo !== null) b.co = p.hiCo;
    if (p.bestLeg !== null) b.leg = p.bestLeg;
    if (p.n180) b.n180 = p.n180;
    if (!Object.keys(b).length) return;
    day.bonus = day.bonus || {};
    const cur = day.bonus[p.name] = day.bonus[p.name] || {};
    if (b.co !== undefined && !(Number(cur.co) >= b.co)) cur.co = b.co;
    if (b.leg !== undefined && !(Number(cur.leg) > 0 && Number(cur.leg) <= b.leg)) cur.leg = b.leg;
    if (b.n180) cur.n180 = (Number(cur.n180) || 0) + b.n180;
  });

  cleanupDay(day);
  return null;
}

// Ergebnis als Text zum Kopieren, z. B. für jemanden mit Bearbeiten-Zugang
export function resultText(label, m) {
  const s = replay(m);
  const sum = summary(m);
  const standard = isStandard(m.format);
  const sets = hasSets(m.format);
  const lines = [label + ": " + sum[0].name + " " + (sets ? sum[0].sets + ":" + sum[1].sets + " Sets (" +
    s.setList.map(function (x) { return x.legs[0] + ":" + x.legs[1]; }).join(", ") + ") " : sum[0].legs + ":" + sum[1].legs + " ") + sum[1].name];
  sum.forEach(function (p) {
    const parts = [];
    if (p.avg !== null) parts.push("Ø " + p.avg.toFixed(2).replace(".", ","));
    if (standard && p.f9 !== null) parts.push("First 9 " + p.f9.toFixed(2).replace(".", ","));
    if (p.t100 || p.t140) parts.push(p.t100 + "× 100+, " + p.t140 + "× 140+");
    if (m.format.aus !== "single") parts.push("Missed " + p.miss);
    if (p.hiCo !== null) parts.push("High Finish " + p.hiCo);
    if (p.bestLeg !== null) parts.push("kürzestes Leg " + p.bestLeg);
    if (p.n180) parts.push(p.n180 + "× 180");
    if (p.n171) parts.push(p.n171 + "× 171+");
    if (m.format.ein === "double" && p.inTry) parts.push("Double In " + p.inHit + "/" + p.inTry);
    lines.push(p.name + ": " + (parts.join(", ") || "–"));
  });
  if (!s.done) lines.push("(Spiel noch nicht beendet)");
  return lines.join("\n");
}

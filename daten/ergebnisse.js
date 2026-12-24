// =====================================================================
//  ERGEBNISSE
// =====================================================================
//
//  Diese Datei kannst du auf der Seite über „Ergebnisse bearbeiten“
//  ändern oder weiterhin hier von Hand bearbeiten.
//
//  Tippspiele (optional, bei LIGA): tipps = Punkte jedes Spielers im Tippspiel;
//  wer die meisten hat, gewinnt (bei Gleichstand alle) und bekommt punkte (Standard 5)
//  in der Tabelle (Spalte „Tipp“, kein Bonus)
//  - tippspiele: [{ name: "Tippspiel Grand Slam", datum: "22.11.2026", tipps: { "Kilian": 7, "Leon": 4 }, punkte: 5 }]
//    kicktipp: N = aus Spalte N der Kicktipp-Gesamtübersicht (wird beim Abrufen ersetzt)
//
//  Spielmodus (optional, bei LIGA für die Saison oder bei einem Spieltag):
//  - modus: { start: 501, ein: "single", aus: "double", legs: 2, legsFinale: 3 }
//        start: Startpunkte   ein: "double" = Double In
//        aus: "double", "master" (Doppel oder Triple) oder "single"
//        legs: Gewinnlegs (2 = Best of 3)   legsFinale: Gewinnlegs im Finale
//        legsPlus: zusätzliche Gewinnlegs an einem Spieltag (170er-Legs: 1)
//        sets: Gewinnsets (0 = ohne Sets)   setsFinale: Gewinnsets im Finale
//        legsSet: Gewinnlegs je Set (nur mit Sets)
//
//  Aufbau eines Spieltags:
//  - spieler: bis zu 8 Namen in der Reihenfolge A bis H, freie Plätze = null
//        VF1: A gegen B   VF2: C gegen D   VF3: E gegen F   VF4: G gegen H
//  - sieger:  Name des Siegers je Spiel; noch nicht gespielte Spiele weglassen
//        8 Spieler:   VF1–VF4, PR1, PR2, HF1, HF2, P7, P5, P3, Finale
//        7 Spieler:   VF1–VF4 (VF4 kampflos), HF1, HF2, P3, Finale, Verlierergruppe V1–V3
//        5–6 Spieler: VF1–VF3, Gewinnergruppe G1–G3, Verlierergruppe V1–V3
//          G1: Sieger VF1 – VF2   G2: Sieger VF2 – VF3   G3: Sieger VF1 – VF3
//          (V1–V3 genauso mit den Verlierern)
//  - ergebnisse: Legs je Spiel, z. B. VF1: { "Anna": 3, "Ben": 1 }
//        (optional; der Sieger ergibt sich dann aus den Legs)
//  - bonus: optional je Spieler und Spieltag: höchstes Checkout (co),
//        kürzestes Leg in Darts (leg) und Anzahl 180er (n180),
//        z. B. bonus: { "Anna": { co: 121, n180: 2 }, "Ben": { leg: 15 } }
//  - statistik: optional je Spiel und Spieler Average (avg) und Missed
//        Doubles (miss), z. B. VF1: { "Anna": { avg: 54.3, miss: 4 } }
//        vom Live-Zähler zusätzlich: First-9-Average (f9), Anzahl der
//        Aufnahmen 100–139 (t100) und 140–170 (t140), High Finish (co),
//        kürzestes Leg in Darts (leg), Anzahl 180er (n180) und 171–179 (n171,
//        zählen in der Statistik als 180er, geben aber keinen Bonus) in diesem Spiel;
//        bei Double In: Darts aufs Doppel zum Reinkommen (inTry), wie oft
//        reingekommen (inHit)
//        Checkout-Quote = gewonnene Legs / (gewonnene Legs + Missed Doubles)
//  - verlauf: optional je Spiel die Legs der Reihe nach (vom Live-Zähler):
//        [Sieger, Darts, Checkout], z. B. VF1: [["Anna", 15, 40], ["Ben", 18, 32]]
//  - stechen: nur bei Gleichstand in einer Dreiergruppe, Reihenfolge ab Platz 1
//
//  Finals am Saisonende (finals: true, entsteht über „Saison beenden“):
//  wie ein Spieltag mit 8 Spielern, Paarungen aus der Abschlusstabelle
//  (A–H = Platz 1, 8, 4, 5, 2, 7, 3, 6), meist mit Sets. Zählen für Elo und
//  Spielerstatistik, aber nicht für die Tabelle. Mit Sets stehen in ergebnisse
//  die Sets, im verlauf zusätzlich die Nummer des Sets [Sieger, Darts,
//  Checkout, Set] und in statistik je Set Average (sa) und Missed Doubles (sm).
//
//  Namen immer genau gleich schreiben (z. B. immer "Max", nie "max").
// =====================================================================

const LIGA = {
  name: "Saison 2",
  // Punkte für Platz 1 bis 8 bei 7–8 Spielern
  punkte: [15, 13, 11, 9, 9, 7, 6, 5],
  // Punkte für Platz 1 bis 6 bei 5–6 Spielern
  punkteKlein: [15, 13, 11, 9, 7, 6],
  // Bonuspunkte: höchstes Checkout und kürzestes Leg je Spieltag, jede 180
  bonus: { checkout: 1, leg: 1, je180: 1 },
  // Streichergebnisse: so viele schlechteste Spieltage (Platzierungspunkte, Fehltag = 0) zählen nicht
  streichen: 1,
  // Tippspiele: tipps = Punkte im Tippspiel, punkte = bekommt nur der Gewinner (Spalte „Tipp“)
  tippspiele: [
    { name: "Kicktipp Spieltag 1", datum: "11.12.2026", tipps: { "Kilian": 12, "Andres": 12, "Johannes": 8, "Ben": 8, "Leon": 8, "Philipp": 12, "Tom": 12 }, punkte: 3, kicktipp: 1 },
    { name: "Kicktipp Spieltag 2", datum: "13.12.2026", tipps: { "Kilian": 12, "Andres": 16, "Johannes": 10, "Ben": 18, "Leon": 14, "Philipp": 16, "Tom": 6 }, punkte: 3, kicktipp: 2 },
    { name: "Kicktipp Spieltag 3", datum: "14.12.2026", tipps: { "Kilian": 20, "Andres": 20, "Johannes": 22, "Ben": 18, "Leon": 18, "Philipp": 22, "Tom": 20 }, punkte: 3, kicktipp: 3 },
    { name: "Kicktipp Spieltag 4", datum: "17.12.2026", tipps: { "Kilian": 6, "Andres": 10, "Johannes": 10, "Ben": 10, "Leon": 8, "Philipp": 10, "Tom": 0 }, punkte: 3, kicktipp: 4 },
    { name: "Kicktipp Spieltag 5", datum: "17.12.2026", tipps: { "Kilian": 16, "Andres": 16, "Johannes": 16, "Ben": 14, "Leon": 14, "Philipp": 14, "Tom": 0 }, punkte: 3, kicktipp: 5 },
    { name: "Kicktipp Spieltag 6", datum: "17.12.2026", tipps: { "Kilian": 22, "Andres": 16, "Johannes": 18, "Ben": 16, "Leon": 14, "Philipp": 16, "Tom": 18 }, punkte: 3, kicktipp: 6 },
    { name: "Kicktipp Spieltag 7", datum: "18.12.2026", tipps: { "Kilian": 20, "Andres": 16, "Johannes": 18, "Ben": 20, "Leon": 16, "Philipp": 12, "Tom": 0 }, punkte: 3, kicktipp: 7 },
    { name: "Kicktipp Spieltag 8", datum: "18.12.2026", tipps: { "Kilian": 22, "Andres": 22, "Johannes": 18, "Ben": 16, "Leon": 20, "Philipp": 14, "Tom": 0 }, punkte: 3, kicktipp: 8 },
    { name: "Kicktipp Spieltag 9", datum: "24.12.2026", tipps: { "Kilian": 20, "Andres": 12, "Johannes": 16, "Ben": 14, "Leon": 16, "Philipp": 12, "Tom": 0 }, punkte: 3, kicktipp: 9 },
    { name: "Kicktipp Spieltag 10", datum: "24.12.2026", tipps: { "Kilian": 20, "Andres": 18, "Johannes": 18, "Ben": 16, "Leon": 14, "Philipp": 16, "Tom": 0 }, punkte: 3, kicktipp: 10 },
    { name: "Kicktipp Spieltag 11", datum: "24.12.2026", tipps: { "Kilian": 16, "Andres": 8, "Johannes": 18, "Ben": 12, "Leon": 10, "Philipp": 14, "Tom": 0 }, punkte: 3, kicktipp: 11 },
    { name: "Kicktipp Spieltag 12", datum: "24.12.2026", tipps: { "Kilian": 6, "Andres": 12, "Johannes": 12, "Ben": 14, "Leon": 14, "Philipp": 10, "Tom": 0 }, punkte: 3, kicktipp: 12 },
    { name: "Kicktipp Spieltag 13", datum: "24.12.2026", tipps: { "Kilian": 10, "Andres": 12, "Johannes": 6, "Ben": 10, "Leon": 10, "Philipp": 6, "Tom": 0 }, punkte: 3, kicktipp: 13 },
  ],
  // Zeitpunkt der letzten Speicherung (wird automatisch gesetzt)
  stand: "2026-12-24T21:38:50.676Z",
};

const SPIELTAGE = [
  {
    nr: 1,
    datum: "21.12.2026",
    spieler: ["Kilian", "Johannes", "Andres", "Philipp"],
    sieger: {},
  },
];

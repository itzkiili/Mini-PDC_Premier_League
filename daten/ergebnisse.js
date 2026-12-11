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
  name: "Liga 2026/27",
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
    { name: "Tippspiel Grand Slam", datum: "16.11.2026", tipps: { "Philipp": 16, "Kilian": 8, "Johannes": 14, "Leon": 14, "Ben": 12, "Andres": 12, "Tom": 12 }, punkte: 5 },
  ],
  // Dieser Spieltag wird beim Öffnen der Seite angezeigt (weglassen = neuester)
  aktuell: 8,
  // Zeitpunkt der letzten Speicherung (wird automatisch gesetzt)
  stand: "2026-12-11T20:46:27.678Z",
};

const SPIELTAGE = [
  {
    nr: 1,
    datum: "19.10.2026",
    spieler: ["Tom", "Johannes", "Andres", "Ben", "Kilian"],
    sieger: {
      VF1: "Johannes",
      VF2: "Andres",
      VF3: "Kilian",
      G1: "Johannes",
      G2: "Kilian",
      G3: "Kilian",
      V1: "Ben",
    },
    ergebnisse: {
      VF1: { "Tom": 0, "Johannes": 2 },
      VF2: { "Andres": 2, "Ben": 1 },
      G1: { "Johannes": 3, "Andres": 0 },
      G2: { "Andres": 0, "Kilian": 3 },
      G3: { "Johannes": 2, "Kilian": 3 },
      V1: { "Tom": 0, "Ben": 3 },
    },
    bonus: {
      "Kilian": { co: 24, leg: 22 },
      "Andres": { co: 5, leg: 32 },
      "Johannes": { co: 35, leg: 32 },
      "Ben": { co: 4, leg: 39 },
    },
    statistik: {
      VF2: { "Andres": { avg: 36.41, miss: 39 }, "Ben": { avg: 35.53, miss: 13 } },
      G2: { "Andres": { avg: 45.6, miss: 5 }, "Kilian": { avg: 50.66, miss: 8 } },
      G3: { "Johannes": { avg: 41.05, miss: 24 }, "Kilian": { avg: 43.18, miss: 29 } },
    },
  },
  {
    nr: 2,
    datum: "26.10.2026",
    spieler: ["Johannes", "Philipp", "Leon", "Ben", "Andres", "Moritz", "Kilian", "SchoeSchoe"],
    sieger: {
      VF1: "Johannes",
      VF2: "Leon",
      VF3: "Moritz",
      VF4: "Kilian",
      PR1: "Ben",
      PR2: "Andres",
      HF1: "Leon",
      HF2: "Kilian",
      P7: "Philipp",
      P5: "Ben",
      P3: "Johannes",
      Finale: "Leon",
    },
    ergebnisse: {
      VF1: { "Johannes": 2, "Philipp": 1 },
      VF2: { "Leon": 2, "Ben": 1 },
      VF3: { "Andres": 1, "Moritz": 2 },
      VF4: { "Kilian": 2, "SchoeSchoe": 0 },
      PR1: { "Philipp": 0, "Ben": 2 },
      PR2: { "Andres": 2, "SchoeSchoe": 0 },
      HF1: { "Johannes": 1, "Leon": 2 },
      HF2: { "Moritz": 0, "Kilian": 2 },
      P7: { "Philipp": 2, "SchoeSchoe": 1 },
      P5: { "Ben": 2, "Andres": 1 },
      P3: { "Johannes": 2, "Moritz": 0 },
      Finale: { "Leon": 3, "Kilian": 0 },
    },
    bonus: {
      "Ben": { co: 60, leg: 32 },
      "Leon": { co: 26, leg: 28 },
      "Johannes": { co: 78, leg: 30 },
      "Philipp": { co: 16, leg: 35 },
      "Andres": { co: 66, leg: 29 },
      "Moritz": { co: 30, leg: 31 },
      "Kilian": { co: 16, leg: 30 },
      "SchoeSchoe": { co: 4, leg: 64 },
    },
    statistik: {
      VF1: { "Johannes": { avg: 43.66, miss: 11 }, "Philipp": { avg: 43.22, miss: 7 } },
      VF2: { "Leon": { avg: 44.5, miss: 18 }, "Ben": { avg: 43.01, miss: 1 } },
      VF3: { "Andres": { avg: 39.11, miss: 7 }, "Moritz": { avg: 40.24, miss: 10 } },
      VF4: { "Kilian": { avg: 39.55, miss: 6 }, "SchoeSchoe": { avg: 31.76, miss: 2 } },
      PR1: { "Philipp": { avg: 35.04, miss: 22 }, "Ben": { avg: 39.55, miss: 13 } },
      PR2: { "Andres": { avg: 50.95, miss: 2 }, "SchoeSchoe": { avg: 45.32, miss: 0 } },
      HF1: { "Johannes": { avg: 40.06, miss: 4 }, "Leon": { avg: 46.2, miss: 9 } },
      HF2: { "Moritz": { avg: 21.5, miss: 15 }, "Kilian": { avg: 25.26, miss: 37 } },
      P7: { "Philipp": { avg: 27.29, miss: 32 }, "SchoeSchoe": { avg: 27.6, miss: 17 } },
      P5: { "Ben": { avg: 37.18, miss: 14 }, "Andres": { avg: 35.62, miss: 21 } },
      P3: { "Johannes": { avg: 28.63, miss: 18 }, "Moritz": { avg: 28.29, miss: 19 } },
      Finale: { "Leon": { avg: 49.55, miss: 8 }, "Kilian": { avg: 47.42, miss: 13 } },
    },
  },
  {
    nr: 3,
    datum: "02.11.2026",
    modus: { start: 170, legsPlus: 1 },
    spieler: ["Kilian", "Andres", "Philipp", "Tom", "Ben", "Johannes", "Leon", "Max"],
    sieger: {
      VF1: "Andres",
      VF2: "Tom",
      VF3: "Johannes",
      VF4: "Leon",
      PR1: "Kilian",
      PR2: "Max",
      HF1: "Andres",
      HF2: "Johannes",
      P7: "Ben",
      P5: "Kilian",
      P3: "Leon",
      Finale: "Andres",
    },
    ergebnisse: {
      VF1: { "Kilian": 0, "Andres": 3 },
      VF2: { "Philipp": 1, "Tom": 3 },
      VF3: { "Ben": 1, "Johannes": 3 },
      VF4: { "Leon": 3, "Max": 1 },
      PR1: { "Kilian": 3, "Philipp": 1 },
      PR2: { "Ben": 2, "Max": 3 },
      HF1: { "Andres": 3, "Tom": 0 },
      HF2: { "Johannes": 3, "Leon": 1 },
      P7: { "Philipp": 1, "Ben": 3 },
      P5: { "Kilian": 3, "Max": 2 },
      P3: { "Tom": 0, "Leon": 3 },
      Finale: { "Andres": 4, "Johannes": 3 },
    },
    bonus: {
      "Andres": { co: 50, leg: 6 },
      "Philipp": { co: 57, leg: 56 },
      "Tom": { co: 20 },
      "Ben": { co: 68, leg: 8 },
      "Johannes": { co: 42, leg: 7 },
      "Leon": { co: 89, leg: 8 },
      "Max": { co: 48, leg: 14 },
      "Kilian": { co: 40, leg: 8 },
    },
    statistik: {
      VF1: { "Kilian": { miss: 4, t100: 0, t140: 0 }, "Andres": { miss: 12, t100: 1, t140: 0 } },
      VF2: { "Philipp": { avg: 19.11, miss: 29, t100: 0, t140: 0 }, "Tom": { avg: 21.32, miss: 37, t100: 0, t140: 0 } },
      VF3: { "Ben": { avg: 21.3, miss: 41, t100: 0, t140: 0 }, "Johannes": { avg: 21.83, miss: 34, t100: 1, t140: 0 } },
      VF4: { "Leon": { avg: 23.28, miss: 20, t100: 1, t140: 0 }, "Max": { avg: 19.27, miss: 21, t100: 1, t140: 0 } },
      PR1: { "Kilian": { avg: 32.95, miss: 20, t100: 0, t140: 0 }, "Philipp": { avg: 34.34, miss: 11, t100: 0, t140: 0 } },
      PR2: { "Ben": { avg: 20.82, miss: 40, t100: 0, t140: 0 }, "Max": { avg: 19.87, miss: 38, t100: 0, t140: 0 } },
      HF1: { "Andres": { avg: 27.82, miss: 23, t100: 0, t140: 1 }, "Tom": { avg: 19.94, miss: 15, t100: 0, t140: 0 } },
      HF2: { "Johannes": { avg: 41.22, miss: 7, t100: 1, t140: 0 }, "Leon": { avg: 40.7, miss: 5, t100: 0, t140: 0 } },
      P7: { "Philipp": { avg: 20.17, miss: 28, t100: 1, t140: 0 }, "Ben": { avg: 20.97, miss: 38, t100: 0, t140: 0 } },
      P5: { "Kilian": { avg: 25.41, miss: 37, t100: 0, t140: 0 }, "Max": { avg: 23.16, miss: 22, t100: 0, t140: 0 } },
      P3: { "Tom": { avg: 24.83, miss: 5, t100: 0, t140: 0 }, "Leon": { avg: 27.82, miss: 14, t100: 0, t140: 0 } },
      Finale: { "Andres": { avg: 18.8, miss: 61, t100: 0, t140: 0 }, "Johannes": { avg: 21.74, miss: 56, t100: 1, t140: 0 } },
    },
  },
  {
    nr: 4,
    datum: "09.11.2026",
    spieler: ["Tom", "Leon", "Kilian", "Ben", "Philipp", "Andres", "Johannes", "Jonas"],
    sieger: {
      VF1: "Leon",
      VF2: "Kilian",
      VF3: "Andres",
      VF4: "Johannes",
      PR1: "Tom",
      PR2: "Jonas",
      HF1: "Kilian",
      HF2: "Andres",
      P7: "Philipp",
      P5: "Jonas",
      P3: "Leon",
      Finale: "Kilian",
    },
    ergebnisse: {
      VF1: { "Tom": 1, "Leon": 2 },
      VF2: { "Kilian": 2, "Ben": 0 },
      VF3: { "Philipp": 1, "Andres": 2 },
      VF4: { "Johannes": 2, "Jonas": 0 },
      PR1: { "Tom": 2, "Ben": 1 },
      PR2: { "Philipp": 0, "Jonas": 2 },
      HF1: { "Leon": 0, "Kilian": 2 },
      HF2: { "Andres": 2, "Johannes": 0 },
      P7: { "Ben": 1, "Philipp": 2 },
      P5: { "Tom": 0, "Jonas": 2 },
      P3: { "Leon": 3, "Johannes": 2 },
      Finale: { "Kilian": 3, "Andres": 0 },
    },
    bonus: {
      "Kilian": { co: 32, leg: 22 },
      "Tom": { co: 40, leg: 41 },
      "Leon": { co: 51, leg: 31 },
      "Philipp": { co: 12, leg: 37 },
      "Andres": { co: 80, leg: 29 },
      "Johannes": { co: 49, leg: 30 },
      "Ben": { co: 18, leg: 41 },
      "Jonas": { co: 58, leg: 34 },
    },
    statistik: {
      VF1: { "Tom": { avg: 32.58, miss: 17, f9: 32, t100: 1, t140: 0 }, "Leon": { avg: 37.84, miss: 19, f9: 55.33, t100: 2, t140: 1 } },
      VF2: { "Kilian": { avg: 42.94, miss: 14, f9: 47.67, t100: 2, t140: 0 }, "Ben": { avg: 39.52, miss: 4, f9: 52.83, t100: 0, t140: 0 } },
      VF3: { "Philipp": { avg: 37.5, miss: 13, f9: 38.11, t100: 0, t140: 0 }, "Andres": { avg: 39.1, miss: 14, f9: 41.67, t100: 0, t140: 0 } },
      VF4: { "Johannes": { avg: 46.25, miss: 9, f9: 51.5, t100: 0, t140: 0 }, "Jonas": { avg: 40.48, miss: 1, f9: 39, t100: 0, t140: 0 } },
      PR1: { "Tom": { avg: 32.02, miss: 13, f9: 32, t100: 0, t140: 0 }, "Ben": { avg: 33.32, miss: 35, f9: 60.89, t100: 2, t140: 0 } },
      PR2: { "Philipp": { avg: 31.29, miss: 3, f9: 37.83, t100: 0, t140: 0 }, "Jonas": { avg: 36.22, miss: 24, f9: 58.67, t100: 1, t140: 1 } },
      HF1: { "Leon": { avg: 44, miss: 5, f9: 55.5, t100: 1, t140: 1 }, "Kilian": { avg: 44.21, miss: 8, f9: 45.67, t100: 0, t140: 0 } },
      HF2: { "Andres": { avg: 49.28, miss: 9, f9: 72, t100: 1, t140: 0 }, "Johannes": { avg: 49.3, miss: 9, f9: 69.83, t100: 1, t140: 0 } },
      P7: { "Ben": { avg: 31.75, miss: 17, f9: 26, t100: 1, t140: 0 }, "Philipp": { avg: 33.53, miss: 9, f9: 33, t100: 0, t140: 0 } },
      P5: { "Tom": { avg: 36.81, miss: 6, f9: 51.33, t100: 0, t140: 0 }, "Jonas": { avg: 38.05, miss: 10, f9: 39.33, t100: 0, t140: 0 } },
      P3: { "Leon": { avg: 40.18, miss: 14, f9: 48.27, t100: 2, t140: 0 }, "Johannes": { avg: 40.45, miss: 35, f9: 50.8, t100: 0, t140: 1 } },
      Finale: { "Kilian": { avg: 53.05, miss: 12, f9: 65.67, t100: 3, t140: 0 }, "Andres": { avg: 45.86, miss: 0, f9: 51.67, t100: 0, t140: 0 } },
    },
  },
  {
    nr: 5,
    datum: "16.11.2026",
    spieler: ["Philipp", "Ben", "Andres", "Leon", "Johannes", "Kilian", "Tom"],
    sieger: {
      VF1: "Ben",
      VF2: "Andres",
      VF3: "Kilian",
      HF1: "Andres",
      HF2: "Tom",
      P3: "Kilian",
      Finale: "Andres",
      V1: "Leon",
      V2: "Johannes",
    },
    ergebnisse: {
      VF1: { "Philipp": 0, "Ben": 2 },
      VF2: { "Andres": 2, "Leon": 1 },
      VF3: { "Johannes": 0, "Kilian": 2 },
      HF1: { "Ben": 1, "Andres": 2 },
      HF2: { "Kilian": 0, "Tom": 2 },
      P3: { "Ben": 0, "Kilian": 2 },
      Finale: { "Andres": 3, "Tom": 1 },
      V1: { "Philipp": 0, "Leon": 2 },
      V2: { "Leon": 0, "Johannes": 2 },
      V3: { "Philipp": 0, "Johannes": 2 },
    },
    bonus: {
      "Ben": { co: 32, leg: 32 },
      "Andres": { co: 75, leg: 30 },
      "Leon": { co: 60, leg: 29 },
      "Kilian": { co: 40, leg: 26 },
      "Johannes": { co: 64, leg: 27 },
      "Tom": { co: 40, leg: 28 },
    },
    statistik: {
      VF1: { "Philipp": { avg: 38.42, miss: 2, f9: 49.67, t100: 1, t140: 0 }, "Ben": { avg: 41.75, miss: 1, f9: 36.83, t100: 0, t140: 0 } },
      VF2: { "Andres": { avg: 35.39, miss: 8, f9: 42.67, t100: 0, t140: 0 }, "Leon": { avg: 39.64, miss: 20, f9: 42.78, t100: 2, t140: 0 } },
      VF3: { "Johannes": { avg: 44.43, miss: 11, f9: 57.5, t100: 0, t140: 0 }, "Kilian": { avg: 46.25, miss: 5, f9: 63.5, t100: 1, t140: 0 } },
      HF1: { "Ben": { avg: 40.56, miss: 9, f9: 39, t100: 1, t140: 0 }, "Andres": { avg: 40.92, miss: 13, f9: 38.22, t100: 2, t140: 0 } },
      HF2: { "Kilian": { avg: 29.88, miss: 37, f9: 55, t100: 1, t140: 2 }, "Tom": { avg: 30.67, miss: 11, f9: 45.83, t100: 0, t140: 0 } },
      P3: { "Ben": { avg: 35.35, miss: 0, f9: 33.5, t100: 0, t140: 0 }, "Kilian": { avg: 49.28, miss: 4, f9: 52.33, t100: 0, t140: 0 } },
      Finale: { "Andres": { avg: 37.93, miss: 29, f9: 44.67, t100: 2, t140: 0 }, "Tom": { avg: 35.61, miss: 14, f9: 42.42, t100: 2, t140: 0 } },
      V1: { "Philipp": { avg: 36.08, miss: 0, f9: 50, t100: 0, t140: 0 }, "Leon": { avg: 40.08, miss: 14, f9: 48.33, t100: 0, t140: 0 } },
      V2: { "Leon": { avg: 49.78, miss: 0, f9: 54, t100: 1, t140: 0 }, "Johannes": { avg: 52.74, miss: 5, f9: 56.33, t100: 0, t140: 0 } },
      V3: { "Philipp": { avg: 39.59, miss: 1, f9: 33.33, t100: 1, t140: 0 }, "Johannes": { avg: 43.57, miss: 1, f9: 48.5, t100: 2, t140: 0 } },
    },
  },
  {
    nr: 6,
    datum: "23.11.2026",
    modus: { ein: "double" },
    spieler: ["Leon", "Johannes", "Kilian", "Philipp", "Ben", "Tom", "Andres", "Marius"],
    sieger: {
      VF1: "Leon",
      VF2: "Kilian",
      VF3: "Ben",
      VF4: "Andres",
      PR1: "Johannes",
      PR2: "Marius",
      HF1: "Kilian",
      HF2: "Andres",
      P7: "Tom",
      P5: "Johannes",
      P3: "Leon",
      Finale: "Kilian",
    },
    ergebnisse: {
      VF1: { "Leon": 2, "Johannes": 0 },
      VF2: { "Kilian": 2, "Philipp": 0 },
      VF3: { "Ben": 2, "Tom": 1 },
      VF4: { "Andres": 2, "Marius": 1 },
      PR1: { "Johannes": 2, "Philipp": 0 },
      PR2: { "Tom": 0, "Marius": 2 },
      HF1: { "Leon": 0, "Kilian": 2 },
      HF2: { "Ben": 0, "Andres": 2 },
      P7: { "Philipp": 1, "Tom": 2 },
      P5: { "Johannes": 2, "Marius": 1 },
      P3: { "Leon": 2, "Ben": 0 },
      Finale: { "Kilian": 3, "Andres": 1 },
    },
    bonus: {
      "Leon": { co: 26, leg: 35 },
      "Kilian": { co: 100, leg: 29 },
      "Ben": { co: 40, leg: 43 },
      "Tom": { co: 4, leg: 56 },
      "Andres": { co: 32, leg: 37 },
      "Marius": { co: 32, leg: 31 },
      "Johannes": { co: 26, leg: 30 },
      "Philipp": { co: 18, leg: 40 },
    },
    statistik: {
      VF1: { "Leon": { avg: 38.05, miss: 9, t100: 2, t140: 0, co: 26, leg: 35 }, "Johannes": { avg: 36.27, miss: 8, t100: 1, t140: 0 } },
      VF2: { "Kilian": { avg: 32.67, miss: 20, t100: 1, t140: 1, co: 10, leg: 42 }, "Philipp": { avg: 30.33, miss: 4, t100: 0, t140: 0 } },
      VF3: { "Ben": { avg: 25.16, miss: 42, t100: 0, t140: 0, co: 40, leg: 43 }, "Tom": { avg: 22.81, miss: 26, t100: 0, t140: 0, co: 4, leg: 70 } },
      VF4: { "Andres": { avg: 35.18, miss: 16, t100: 1, t140: 0, co: 32, leg: 37 }, "Marius": { avg: 35.27, miss: 27, t100: 1, t140: 0, co: 20, leg: 37 } },
      PR1: { "Johannes": { avg: 34.16, miss: 11, t100: 1, t140: 0, co: 26, leg: 30 }, "Philipp": { avg: 28.62, miss: 4, t100: 0, t140: 0 } },
      PR2: { "Tom": { avg: 31.26, miss: 5, t100: 0, t140: 0 }, "Marius": { avg: 37.11, miss: 13, t100: 0, t140: 0, co: 16, leg: 40 } },
      HF1: { "Leon": { avg: 39, miss: 0, t100: 0, t140: 0 }, "Kilian": { avg: 50.95, miss: 0, t100: 1, t140: 1, co: 100, leg: 29 } },
      HF2: { "Ben": { avg: 27.72, miss: 32, t100: 1, t140: 0, inTry: 5, inHit: 2 }, "Andres": { avg: 27.83, miss: 19, t100: 2, t140: 0, co: 20, leg: 50, inTry: 3, inHit: 2 } },
      P7: { "Philipp": { avg: 25.48, miss: 33, t100: 0, t140: 0, co: 18, leg: 40, inTry: 29, inHit: 3 }, "Tom": { avg: 24.54, miss: 29, t100: 1, t140: 0, co: 4, leg: 56, inTry: 19, inHit: 3 } },
      P5: { "Johannes": { avg: 32.63, miss: 19, t100: 0, t140: 0, co: 20, leg: 39, inTry: 6, inHit: 3 }, "Marius": { avg: 38.11, miss: 23, t100: 1, t140: 1, co: 32, leg: 31, inTry: 9, inHit: 3 } },
      P3: { "Leon": { avg: 37.58, miss: 5, t100: 0, t140: 0, co: 18, leg: 37, inTry: 6, inHit: 2 }, "Ben": { avg: 32.37, miss: 6, t100: 0, t140: 0, inTry: 17, inHit: 2 } },
      Finale: { "Kilian": { avg: 42.9, miss: 19, t100: 2, t140: 0, co: 40, leg: 31, inTry: 11, inHit: 4 }, "Andres": { avg: 31.09, miss: 11, t100: 1, t140: 0, co: 30, leg: 44, inTry: 38, inHit: 4 } },
    },
    verlauf: {
      VF1: [["Leon", 35, 26], ["Leon", 44, 12]],
      VF2: [["Kilian", 50, 10], ["Kilian", 42, 10]],
      VF3: [["Ben", 43, 40], ["Tom", 70, 4], ["Ben", 64, 2]],
      VF4: [["Marius", 37, 20], ["Andres", 37, 32], ["Andres", 52, 20]],
      PR1: [["Johannes", 58, 4], ["Johannes", 30, 26]],
      PR2: [["Marius", 41, 16], ["Marius", 40, 8]],
      HF1: [["Kilian", 29, 55], ["Kilian", 30, 100]],
      HF2: [["Andres", 58, 2], ["Andres", 50, 20]],
      P7: [["Philipp", 40, 18], ["Tom", 56, 4], ["Tom", 78, 4]],
      P5: [["Johannes", 48, 20], ["Marius", 31, 32], ["Johannes", 39, 12]],
      P3: [["Leon", 43, 6], ["Leon", 37, 18]],
      Finale: [["Kilian", 33, 10], ["Kilian", 31, 24], ["Andres", 44, 30], ["Kilian", 34, 40]],
    },
  },
  {
    nr: 7,
    datum: "07.12.2026",
    spieler: ["Philipp", "Leon", "Ben", "Tommie", "Johannes", "Andres", null, "Kilian"],
    sieger: {
      VF1: "Philipp",
      VF2: "Ben",
      VF3: "Andres",
      HF1: "Ben",
      HF2: "Kilian",
      P3: "Andres",
      Finale: "Kilian",
      V1: "Leon",
      V2: "Johannes",
      V3: "Johannes",
    },
    ergebnisse: {
      VF1: { "Philipp": 2, "Leon": 0 },
      VF2: { "Ben": 2, "Tommie": 0 },
      VF3: { "Johannes": 0, "Andres": 2 },
      HF1: { "Philipp": 0, "Ben": 2 },
      HF2: { "Andres": 0, "Kilian": 2 },
      P3: { "Philipp": 0, "Andres": 2 },
      Finale: { "Ben": 0, "Kilian": 3 },
      V1: { "Leon": 2, "Tommie": 0 },
      V2: { "Tommie": 0, "Johannes": 2 },
      V3: { "Leon": 1, "Johannes": 2 },
    },
    bonus: {
      "Andres": { co: 60, leg: 27 },
      "Philipp": { co: 60, leg: 38 },
      "Ben": { co: 16, leg: 40 },
      "Kilian": { co: 50, leg: 17, n180: 1 },
      "Leon": { co: 32, leg: 30 },
      "Johannes": { co: 55, leg: 27 },
    },
    statistik: {
      VF1: { "Philipp": { avg: 28.09, miss: 22, f9: 36, t100: 0, t140: 0, co: 60, leg: 38 }, "Leon": { avg: 28, miss: 33, f9: 47.83, t100: 1, t140: 1 } },
      VF2: { "Ben": { avg: 26.37, miss: 22, f9: 48.67, t100: 0, t140: 0, co: 2, leg: 40 }, "Tommie": { avg: 26.11, miss: 32, f9: 53.17, t100: 1, t140: 0 } },
      VF3: { "Johannes": { avg: 35.08, miss: 14, f9: 45.17, t100: 0, t140: 0 }, "Andres": { avg: 40.08, miss: 10, f9: 44.83, t100: 0, t140: 0, co: 40, leg: 31 } },
      HF1: { "Philipp": { avg: 24.85, miss: 32, f9: 36.5, t100: 1, t140: 0 }, "Ben": { avg: 25.26, miss: 23, f9: 33.5, t100: 0, t140: 0, co: 16, leg: 52 } },
      HF2: { "Andres": { avg: 39.1, miss: 0, f9: 28.17, t100: 1, t140: 0 }, "Kilian": { avg: 48.48, miss: 15, f9: 74.67, t100: 2, t140: 0, co: 40, leg: 27, n180: 1 } },
      P3: { "Philipp": { avg: 36.9, miss: 3, f9: 41.17, t100: 0, t140: 0 }, "Andres": { avg: 45.55, miss: 8, f9: 39, t100: 0, t140: 0, co: 60, leg: 27 } },
      Finale: { "Ben": { avg: 36.5, miss: 0, f9: 38.89, t100: 0, t140: 0 }, "Kilian": { avg: 64.41, miss: 3, f9: 72.11, t100: 1, t140: 3, co: 50, leg: 17 } },
      V1: { "Leon": { avg: 43.57, miss: 10, f9: 53.17, t100: 1, t140: 0, co: 32, leg: 30 }, "Tommie": { avg: 30.86, miss: 6, f9: 37, t100: 0, t140: 0 } },
      V2: { "Tommie": { avg: 33.14, miss: 0, f9: 29.17, t100: 0, t140: 0 }, "Johannes": { avg: 48.48, miss: 7, f9: 49.67, t100: 1, t140: 0, co: 32, leg: 28 } },
      V3: { "Leon": { avg: 44.91, miss: 13, f9: 49.78, t100: 3, t140: 0, co: 2, leg: 34 }, "Johannes": { avg: 45.58, miss: 15, f9: 60.56, t100: 2, t140: 0, co: 55, leg: 27 } },
    },
    verlauf: {
      VF1: [["Philipp", 69, 12], ["Philipp", 38, 60]],
      VF2: [["Ben", 74, 2], ["Ben", 40, 2]],
      VF3: [["Andres", 44, 2], ["Andres", 31, 40]],
      HF1: [["Ben", 67, 2], ["Ben", 52, 16]],
      HF2: [["Kilian", 35, 4], ["Kilian", 27, 40]],
      P3: [["Andres", 27, 60], ["Andres", 39, 8]],
      Finale: [["Kilian", 17, 50], ["Kilian", 28, 40], ["Kilian", 25, 16]],
      V1: [["Leon", 30, 32], ["Leon", 39, 2]],
      V2: [["Johannes", 34, 6], ["Johannes", 28, 32]],
      V3: [["Leon", 34, 2], ["Johannes", 38, 2], ["Johannes", 27, 55]],
    },
  },
  {
    nr: 8,
    finals: true,   // Finals am Saisonende (zählen nicht für die Tabelle)
    datum: "10.12.2026",
    modus: { sets: 2, setsFinale: 3, legsSet: 2 },
    spieler: ["Kilian", "Jonas", "Leon", "Ben", "Andres", "Tom", "Johannes", "Philipp"],
    sieger: {
      VF1: "Kilian",
      VF2: "Leon",
      VF3: "Andres",
      VF4: "Johannes",
      PR1: "Ben",
      PR2: "Philipp",
      HF1: "Kilian",
      HF2: "Johannes",
      P7: "Jonas",
      P5: "Ben",
      P3: "Leon",
      Finale: "Kilian",
    },
    ergebnisse: {
      VF1: { "Kilian": 2, "Jonas": 0 },
      VF2: { "Leon": 2, "Ben": 0 },
      VF3: { "Andres": 2, "Tom": 0 },
      VF4: { "Johannes": 2, "Philipp": 0 },
      PR1: { "Jonas": 0, "Ben": 2 },
      PR2: { "Tom": 1, "Philipp": 2 },
      HF1: { "Kilian": 2, "Leon": 1 },
      HF2: { "Andres": 0, "Johannes": 2 },
      P7: { "Jonas": 2, "Tom": 0 },
      P5: { "Ben": 2, "Philipp": 1 },
      P3: { "Leon": 2, "Andres": 0 },
      Finale: { "Kilian": 3, "Johannes": 1 },
    },
    bonus: {
      "Kilian": { co: 130, leg: 21, n180: 1 },
      "Jonas": { co: 64, leg: 34 },
      "Leon": { co: 100, leg: 26 },
      "Andres": { co: 97, leg: 23 },
      "Johannes": { co: 50, leg: 27 },
      "Philipp": { co: 20, leg: 35 },
      "Ben": { co: 40, leg: 31 },
      "Tom": { co: 16, leg: 43 },
    },
    statistik: {
      VF1: { "Kilian": { avg: 53.85, miss: 9, f9: 50.6, t100: 6, t140: 0, co: 130, leg: 21, sa: [57.81, 51.48], sm: [4, 5] }, "Jonas": { avg: 36.57, miss: 0, f9: 36.67, t100: 0, t140: 0, co: 40, leg: 37, sa: [33.06, 38.68], sm: [0, 0] } },
      VF2: { "Leon": { avg: 41.18, miss: 16, f9: 37.67, t100: 2, t140: 0, co: 100, leg: 27, sa: [46.97, 36.66], sm: [7, 9] }, "Ben": { avg: 40.35, miss: 10, f9: 47.58, t100: 1, t140: 0, sa: [45.43, 36.41], sm: [9, 1] } },
      VF3: { "Andres": { avg: 34.95, miss: 20, f9: 33.33, t100: 1, t140: 0, co: 97, leg: 23, sa: [50.1, 26.84], sm: [0, 20] }, "Tom": { avg: 33.21, miss: 40, f9: 60.25, t100: 0, t140: 1, sa: [44.8, 26.95], sm: [9, 31] } },
      VF4: { "Johannes": { avg: 36.24, miss: 44, f9: 42.39, t100: 1, t140: 0, co: 32, leg: 28, sa: [33.86, 39], sm: [26, 18] }, "Philipp": { avg: 33.64, miss: 29, f9: 41.5, t100: 0, t140: 1, co: 12, leg: 46, sa: [30.74, 37.07], sm: [21, 8] } },
      PR1: { "Jonas": { avg: 36.21, miss: 43, f9: 55.89, t100: 1, t140: 0, co: 12, leg: 34, sa: [35.34, 37.13], sm: [23, 20] }, "Ben": { avg: 35.99, miss: 33, f9: 40.17, t100: 0, t140: 0, co: 40, leg: 31, sa: [34.84, 37.21], sm: [21, 12] } },
      PR2: { "Tom": { avg: 30.41, miss: 62, f9: 41.43, t100: 3, t140: 0, co: 16, leg: 44, sa: [33.4, 27.34, 32.97], sm: [18, 30, 14] }, "Philipp": { avg: 31.04, miss: 55, f9: 33.05, t100: 2, t140: 0, co: 20, leg: 43, sa: [33.13, 28.14, 34.16], sm: [10, 30, 15] } },
      HF1: { "Kilian": { avg: 44.76, miss: 23, f9: 58.67, t100: 3, t140: 0, co: 52, leg: 26, sa: [51.83, 38.3, 45.13], sm: [0, 5, 18] }, "Leon": { avg: 45.9, miss: 25, f9: 45.19, t100: 4, t140: 0, co: 47, leg: 26, sa: [51.26, 42.94, 44.84], sm: [5, 7, 13] } },
      HF2: { "Andres": { avg: 39.23, miss: 12, f9: 46.42, t100: 3, t140: 0, sa: [40.25, 38], sm: [11, 1] }, "Johannes": { avg: 45.89, miss: 17, f9: 56.58, t100: 0, t140: 0, co: 32, leg: 29, sa: [42.34, 50.1], sm: [7, 10] } },
      P7: { "Jonas": { avg: 35.9, miss: 19, f9: 33.67, t100: 1, t140: 0, co: 64, leg: 35, sa: [36.86, 34.55], sm: [8, 11] }, "Tom": { avg: 34.26, miss: 15, f9: 33.33, t100: 1, t140: 0, co: 2, leg: 43, sa: [34.86, 33.39], sm: [12, 3] } },
      P5: { "Ben": { avg: 28.62, miss: 69, f9: 45.46, t100: 2, t140: 0, co: 40, leg: 33, sa: [30.67, 26.96, 29.01], sm: [13, 31, 25] }, "Philipp": { avg: 27.44, miss: 71, f9: 42.17, t100: 2, t140: 0, co: 16, leg: 35, sa: [26.47, 28.83, 26.65], sm: [6, 30, 35] } },
      P3: { "Leon": { avg: 37.65, miss: 33, f9: 50.07, t100: 1, t140: 1, co: 24, leg: 34, sa: [42.94, 34.76], sm: [8, 25] }, "Andres": { avg: 36.29, miss: 33, f9: 41.33, t100: 2, t140: 0, co: 20, leg: 35, sa: [40.22, 34.21], sm: [1, 32] } },
      Finale: { "Kilian": { avg: 46.17, miss: 54, f9: 54.42, t100: 9, t140: 1, co: 112, leg: 22, n180: 1, sa: [47.26, 49.74, 37.58, 49.42], sm: [10, 5, 16, 23] }, "Johannes": { avg: 43.32, miss: 37, f9: 49.73, t100: 4, t140: 1, co: 50, leg: 27, sa: [47.58, 49.19, 32.96, 42.88], sm: [10, 4, 20, 3] } },
    },
    verlauf: {
      VF1: [["Kilian", 23, 14, 1], ["Kilian", 29, 80, 1], ["Kilian", 27, 130, 2], ["Jonas", 37, 40, 2], ["Kilian", 21, 100, 2]],
      VF2: [["Leon", 27, 100, 1], ["Leon", 37, 4, 1], ["Leon", 46, 8, 2], ["Leon", 36, 67, 2]],
      VF3: [["Andres", 37, 24, 1], ["Andres", 23, 97, 1], ["Andres", 75, 4, 2], ["Andres", 37, 40, 2]],
      VF4: [["Johannes", 28, 2, 1], ["Philipp", 61, 2, 1], ["Johannes", 42, 32, 1], ["Johannes", 36, 20, 2], ["Philipp", 46, 12, 2], ["Johannes", 34, 26, 2]],
      PR1: [["Ben", 48, 18, 1], ["Jonas", 34, 12, 1], ["Ben", 45, 40, 1], ["Jonas", 48, 3, 2], ["Ben", 31, 24, 2], ["Ben", 42, 25, 2]],
      PR2: [["Tom", 46, 16, 1], ["Tom", 44, 4, 1], ["Tom", 70, 2, 2], ["Philipp", 46, 20, 2], ["Philipp", 45, 15, 2], ["Philipp", 43, 12, 3], ["Philipp", 45, 8, 3]],
      HF1: [["Kilian", 26, 52, 1], ["Kilian", 32, 9, 1], ["Leon", 36, 47, 2], ["Leon", 34, 20, 2], ["Kilian", 44, 4, 3], ["Leon", 26, 20, 3], ["Kilian", 27, 18, 3]],
      HF2: [["Johannes", 37, 2, 1], ["Johannes", 34, 32, 1], ["Johannes", 31, 4, 2], ["Johannes", 29, 20, 2]],
      P7: [["Jonas", 42, 60, 1], ["Tom", 43, 2, 1], ["Jonas", 35, 24, 1], ["Jonas", 42, 64, 2], ["Jonas", 45, 20, 2]],
      P5: [["Ben", 62, 16, 1], ["Ben", 36, 18, 1], ["Philipp", 70, 2, 2], ["Ben", 49, 2, 2], ["Philipp", 35, 16, 2], ["Ben", 53, 24, 3], ["Philipp", 68, 4, 3], ["Ben", 33, 40, 3]],
      P3: [["Leon", 36, 24, 1], ["Leon", 34, 4, 1], ["Leon", 43, 4, 2], ["Andres", 35, 20, 2], ["Leon", 49, 4, 2]],
      Finale: [["Kilian", 29, 16, 1], ["Johannes", 32, 18, 1], ["Kilian", 34, 8, 1], ["Johannes", 27, 32, 2], ["Kilian", 27, 40, 2], ["Johannes", 32, 50, 2], ["Kilian", 28, 14, 3], ["Kilian", 52, 2, 3], ["Johannes", 44, 16, 4], ["Kilian", 22, 40, 4], ["Kilian", 27, 112, 4]],
    },
  },
];

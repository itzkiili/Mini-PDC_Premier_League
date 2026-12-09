// =====================================================================
//  Saisonrückblick (Fenster mit Karten zum Durchwischen, Liga-Design)
//  Geöffnet aus der Spielerkarte; bei archivierten Saisons zusätzlich über
//  die Leiste „Saisonrückblicke“ über der Tabelle. Auf der letzten Karte
//  „Als Bild teilen“: ein Bild (1080 × 1350) im Liga-Design.
// =====================================================================
import { el, getDialog, openDialog } from "../kern/dom.js";
import { state, dayName } from "../kern/zustand.js";
import { STUFEN_ICON } from "../auswertung/erfolge.js";
import { recapFor } from "../auswertung/rueckblick.js";
import { profileAvatar, profileOf, safeImg } from "./profil.js";

function dec(v, n) { return v.toFixed(n === undefined ? 2 : n).replace(".", ","); }
function pct(v) { return Math.round(v * 100) + " %"; }
function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

// ---------------------------------------------------------------------
//  Karten
// ---------------------------------------------------------------------
function slide(kicker, big, text, extra) {
  return el("section", { class: "rc-slide" }, [
    el("span", { class: "rc-kicker", text: kicker }),
    big !== null && big !== undefined ? el("b", { class: "rc-big", text: String(big) }) : null,
    text ? el("p", { class: "rc-text", text: text }) : null,
    extra || null,
  ]);
}

function facts(list) {
  const items = list.filter(Boolean);
  if (!items.length) return null;
  return el("div", { class: "rc-facts" }, items.map(function (f) {
    return el("div", { class: "rc-fact" }, [el("b", { text: f[1] }), el("span", { text: f[0] })]);
  }));
}

function slidesFor(r) {
  const out = [];
  // 1. Start
  out.push(el("section", { class: "rc-slide rc-intro" }, [
    el("span", { class: "rc-kicker", text: r.season }),
    profileAvatar(r.name),
    el("b", { class: "rc-name", text: r.name }),
    el("p", { class: "rc-text", text: "Dein Saisonrückblick. " + plural(r.days, "Spieltag", "Spieltage") + " dabei – das war deine Saison." }),
  ]));
  // 2. Platz und Punkte
  out.push(slide("Gesamttabelle", r.rank ? r.rank + "." : "–",
    r.rank ? "Platz von " + r.players + " mit " + r.points + " Punkten" : r.points + " Punkte",
    facts([
      ["Spieltagsiege", String(r.dayWins)],
      ["Podestplätze", String(r.podium)],
      r.bestPlace ? ["beste Platzierung", r.bestPlace + "."] : null,
      r.bonus ? ["Bonuspunkte", "+" + r.bonus] : null,
      r.tipp ? ["aus Tippspielen", "+" + r.tipp] : null,
    ])));
  // 3. Bilanz
  if (r.matches.w + r.matches.l) {
    out.push(slide("Bilanz", r.matches.w + "–" + r.matches.l,
      plural(r.matches.w, "Spiel", "Spiele") + " gewonnen, " + plural(r.matches.l, "Spiel", "Spiele") + " verloren",
      facts([
        r.legs ? ["Legs", r.legs.w + ":" + r.legs.l] : null,
        r.deciders ? ["Entscheidungslegs", r.deciders.w + " von " + r.deciders.n] : null,
        r.nil ? ["zu null gewonnen", String(r.nil)] : null,
      ])));
  }
  // 4. Scoring
  if (r.avg !== null || r.bestAvg) {
    out.push(slide("Scoring", r.avg !== null ? dec(r.avg) : dec(r.bestAvg.value),
      r.avg !== null ? "Average über die Saison" : "bester Average",
      facts([
        r.bestAvg ? ["bester Average · gegen " + r.bestAvg.opp + ", " + dayName(r.bestAvg.nr, true), dec(r.bestAvg.value)] : null,
        r.f9 !== null ? ["First 9", dec(r.f9)] : null,
        r.coQuote !== null ? ["Checkout-Quote", pct(r.coQuote)] : null,
      ])));
  }
  // 5. Highlights
  if (r.hiCo || r.bestLeg || r.n180 || r.t140) {
    const main = r.hiCo ? ["High Finish", r.hiCo] : r.n180 ? ["180er", r.n180] : r.bestLeg ? ["Kürzestes Leg", r.bestLeg + " Darts"] : ["140+", r.t140];
    out.push(slide("Highlights · " + main[0], main[1], null, facts([
      r.hiCo && main[0] !== "High Finish" ? ["High Finish", String(r.hiCo)] : null,
      r.bestLeg && main[0] !== "Kürzestes Leg" ? ["kürzestes Leg", r.bestLeg + " Darts"] : null,
      r.n180 && main[0] !== "180er" ? ["180er" + (r.n171 ? " (inkl. 171+)" : ""), String(r.n180)] : null,
      r.t140 ? ["140+", String(r.t140)] : null,
    ])));
  }
  // 6. Bester Abend
  if (r.bestDay) {
    out.push(slide("Dein bester Abend", "Spieltag " + r.bestDay.nr,
      (r.bestDay.datum ? r.bestDay.datum + ": " : "") + r.bestDay.place + ". Platz und " + plural(r.bestDay.points, "Punkt", "Punkte")));
  }
  // 7. Gegner
  if (r.fav || r.nem) {
    out.push(slide("Gegner", null, null, el("div", { class: "rc-opps" }, [
      r.fav ? el("div", { class: "rc-opp good" }, [el("span", { text: "Lieblingsgegner" }), profileAvatar(r.fav.name), el("b", { text: r.fav.name }), el("span", { text: r.fav.w + "–" + r.fav.l + " in Spielen" })]) : null,
      r.nem ? el("div", { class: "rc-opp bad" }, [el("span", { text: "Angstgegner" }), profileAvatar(r.nem.name), el("b", { text: r.nem.name }), el("span", { text: r.nem.w + "–" + r.nem.l + " in Spielen" })]) : null,
    ])));
  }
  // 8. Erfolge und Tippspiele
  if (r.erfolge.length || r.tippWins) {
    out.push(slide("Erfolge dieser Saison", r.erfolge.length ? r.erfolge.length : null,
      r.erfolge.length ? plural(r.erfolge.length, "Erfolg", "Erfolge") + " freigeschaltet" : null,
      el("div", { class: "rc-badges" }, r.erfolge.map(function (e) {
        return el("span", { class: "rc-badge", text: e.icon + " " + e.name + " " + STUFEN_ICON[e.stufe] });
      }).concat(r.tippWins ? [el("span", { class: "rc-badge", text: "🔮 " + plural(r.tippWins, "Tippspiel", "Tippspiele") + " gewonnen" })] : []))));
  }
  return out;
}

// ---------------------------------------------------------------------
//  Bild zum Teilen (Liga-Design, 1080 × 1350)
// ---------------------------------------------------------------------
function cssVar(n, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  return v || fallback;
}

function loadImage(src) {
  return new Promise(function (resolve) {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = function () { resolve(img); };
    img.onerror = function () { resolve(null); };
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export async function recapImage(r) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const bg = cssVar("--bg", "#0d1117"), surface = cssVar("--surface", "#161b22"), accent = cssVar("--accent", "#c8f135");
  const text = cssVar("--text", "#e6edf3"), muted = cssVar("--muted", "#8b949e");
  const disp = "Oswald, 'Arial Narrow', sans-serif";
  try { await Promise.all([document.fonts.load("700 80px Oswald"), document.fonts.load("500 40px Oswald")]); } catch (e) { /* Ersatzschrift */ }

  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // Kopfstreifen
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, accent); g.addColorStop(0.55, "#e9ffa0"); g.addColorStop(1, accent);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 170);
  const logo = await loadImage("app/icons/icon-192.png");
  if (logo) { ctx.save(); roundRect(ctx, 50, 35, 100, 100, 20); ctx.clip(); ctx.drawImage(logo, 50, 35, 100, 100); ctx.restore(); }
  ctx.fillStyle = bg; ctx.textBaseline = "alphabetic";
  ctx.font = "700 58px " + disp; ctx.fillText("SAISONRÜCKBLICK", 180, 98);
  ctx.font = "500 32px " + disp; ctx.fillText(String(r.season || state.liga.name || "").toUpperCase(), 182, 140);

  // Spieler
  const avatarSrc = state.profilePreview[r.name] || safeImg(profileOf(r.name).bild);
  const av = await loadImage(avatarSrc);
  ctx.save(); ctx.beginPath(); ctx.arc(170, 330, 110, 0, Math.PI * 2); ctx.closePath();
  ctx.fillStyle = surface; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = accent; ctx.stroke(); ctx.clip();
  if (av) ctx.drawImage(av, 60, 220, 220, 220);
  else { ctx.fillStyle = accent; ctx.font = "700 110px " + disp; ctx.textAlign = "center"; ctx.fillText(r.name.slice(0, 1).toUpperCase(), 170, 370); ctx.textAlign = "left"; }
  ctx.restore();
  ctx.fillStyle = text; ctx.font = "700 92px " + disp; ctx.fillText(r.name.toUpperCase(), 320, 330);
  ctx.fillStyle = accent; ctx.font = "500 44px " + disp;
  ctx.fillText((r.rank ? r.rank + ". PLATZ · " : "") + r.points + " PUNKTE", 322, 395);

  // Kacheln
  const tiles = [
    ["Spieltagsiege", String(r.dayWins)],
    ["Bilanz", r.matches.w + "–" + r.matches.l],
    r.avg !== null ? ["Average", dec(r.avg)] : ["Spieltage", String(r.days)],
    r.bestAvg ? ["Bester Average", dec(r.bestAvg.value)] : ["Podestplätze", String(r.podium)],
    ["High Finish", r.hiCo ? String(r.hiCo) : "–"],
    ["180er", String(r.n180)],
    ["Kürzestes Leg", r.bestLeg ? r.bestLeg + " Darts" : "–"],
    r.coQuote !== null ? ["Checkout-Quote", pct(r.coQuote)] : ["140+", String(r.t140)],
  ];
  const cols = 2, tw = 460, th = 150, gx = 60, gy = 24, x0 = 60, y0 = 480;
  tiles.forEach(function (t, i) {
    const x = x0 + (i % cols) * (tw + gx), y = y0 + Math.floor(i / cols) * (th + gy);
    ctx.fillStyle = surface; roundRect(ctx, x, y, tw, th, 22); ctx.fill();
    ctx.fillStyle = muted; ctx.font = "500 30px " + disp; ctx.fillText(t[0].toUpperCase(), x + 30, y + 50);
    ctx.fillStyle = text; ctx.font = "700 66px " + disp; ctx.fillText(t[1], x + 30, y + 122);
  });

  // Fußzeile
  const foot = [];
  if (r.fav) foot.push("Lieblingsgegner: " + r.fav.name);
  if (r.erfolge.length) foot.push(r.erfolge.slice(0, 6).map(function (e) { return e.icon; }).join(" "));
  ctx.fillStyle = muted; ctx.font = "500 34px " + disp;
  ctx.fillText(foot.join("   ·   "), 60, 1220);
  ctx.fillStyle = accent; ctx.fillRect(60, 1265, W - 120, 6);
  ctx.fillStyle = text; ctx.font = "500 30px " + disp;
  ctx.fillText(String(state.liga.name || "").toUpperCase(), 60, 1315);

  return new Promise(function (resolve) { c.toBlob(function (b) { resolve(b); }, "image/png"); });
}

async function shareRecap(r, btn) {
  btn.disabled = true;
  const old = btn.textContent;
  btn.textContent = "Bild wird erstellt …";
  try {
    const blob = await recapImage(r);
    if (!blob) throw new Error("kein Bild");
    const file = new File([blob], "Saisonrueckblick-" + r.name + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Saisonrückblick " + r.name });
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
  } catch (e) {
    if (!e || e.name !== "AbortError") alert("Das Bild konnte nicht erstellt werden.");
  } finally {
    btn.disabled = false; btn.textContent = old;
  }
}

// ---------------------------------------------------------------------
//  Fenster
// ---------------------------------------------------------------------
export function openRecap(name) {
  const r = recapFor(name);
  if (!r) return;
  const dlg = getDialog("recap-dialog");
  dlg.setAttribute("aria-label", "Saisonrückblick " + name);
  dlg.innerHTML = "";
  const slides = slidesFor(r);
  const shareBtn = el("button", { type: "button", class: "btn primary rc-share", text: "Als Bild teilen" });
  shareBtn.addEventListener("click", function () { shareRecap(r, shareBtn); });
  slides.push(el("section", { class: "rc-slide rc-outro" }, [
    el("span", { class: "rc-kicker", text: "Das war " + r.season }),
    profileAvatar(r.name),
    el("b", { class: "rc-name", text: r.name }),
    el("p", { class: "rc-text", text: (r.rank ? r.rank + ". Platz · " : "") + r.points + " Punkte · " + plural(r.dayWins, "Spieltagsieg", "Spieltagsiege") }),
    shareBtn,
  ]));

  const track = el("div", { class: "rc-track" }, slides);
  const dots = el("div", { class: "rc-dots" }, slides.map(function () { return el("span"); }));
  const go = function (d) {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    track.scrollTo({ left: Math.max(0, Math.min(slides.length - 1, i + d)) * track.clientWidth, behavior: "smooth" });
  };
  const prev = el("button", { type: "button", class: "rc-nav prev", text: "‹", "aria-label": "Zurück", onclick: function () { go(-1); } });
  const next = el("button", { type: "button", class: "rc-nav next", text: "›", "aria-label": "Weiter", onclick: function () { go(1); } });
  const update = function () {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle("on", k === i); });
    prev.disabled = i === 0; next.disabled = i === slides.length - 1;
  };
  track.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });

  dlg.appendChild(el("div", { class: "rc" }, [
    el("div", { class: "rc-bar" }, [
      el("span", { class: "rc-title", text: "Saisonrückblick" }),
      dots,
      el("button", { type: "button", class: "rc-close", text: "✕", "aria-label": "Schließen", onclick: function () { dlg.close(); } }),
    ]),
    el("div", { class: "rc-stage" }, [prev, track, next]),
  ]));
  openDialog(dlg);
  update();
}

// Leiste „Saisonrückblicke“ (nur bei archivierten Saisons, über der Tabelle)
export function renderRecapBar() {
  let bar = document.getElementById("recap-bar");
  const section = document.getElementById("tabelle");
  if (!section) return;
  if (!bar) {
    bar = el("div", { id: "recap-bar", class: "recap-bar" });
    section.insertBefore(bar, section.querySelector(".card") || null);
  }
  bar.innerHTML = "";
  const show = !!state.archiveView && (state.rows || []).length > 0;
  bar.hidden = !show;
  if (!show) return;
  bar.appendChild(el("span", { class: "recap-bar-title", text: "🎞 Saisonrückblicke" }));
  state.rows.forEach(function (r) {
    bar.appendChild(el("button", { type: "button", class: "recap-chip", title: "Saisonrückblick " + r.name,
      onclick: function () { openRecap(r.name); } }, [profileAvatar(r.name), el("span", { text: r.name })]));
  });
}

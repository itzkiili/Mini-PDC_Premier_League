// =====================================================================
//  Knopf „Kicktipp abrufen“ (Bearbeiten-Modus, mit GitHub-Verbindung)
//  Startet die GitHub Action „Kicktipp abrufen“ (.github/workflows/kicktipp.yml),
//  wartet, bis sie fertig ist, und lädt dann den neuen Stand.
//  Der Token braucht dafür zusätzlich die Berechtigung „Actions: Read and write“.
// =====================================================================
import { state, gh, render } from "../kern/zustand.js";
import { apiHeaders } from "./github.js";
import { saveToGitHub, reloadFromGitHub } from "./speichern.js";
import { setStatus } from "./leiste.js";

const WORKFLOW = "kicktipp.yml";
const MAX_WARTEN = 4 * 60 * 1000;

function repoUrl(path) { return "https://api.github.com/repos/" + gh.repo + "/" + path; }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function latestRun() {
  const r = await fetch(repoUrl("actions/workflows/" + WORKFLOW + "/runs?event=workflow_dispatch&per_page=5"), { headers: apiHeaders(), cache: "no-store" });
  if (!r.ok) throw permissionError(r.status);
  const j = await r.json();
  return (j.workflow_runs || [])[0] || null;
}

function permissionError(status) {
  if (status === 401) return new Error("Der Token ist ungültig oder abgelaufen.");
  if (status === 403 || status === 404) return new Error("Dein GitHub-Token darf keine Actions starten. Ergänze beim Token die Berechtigung „Actions: Read and write“ (GitHub → Settings → Developer settings → Fine-grained tokens) oder starte „Kicktipp abrufen“ auf GitHub unter Actions.");
  if (status === 422) return new Error("Die Action „Kicktipp abrufen“ wurde nicht gefunden. Ist sie schon auf dem Branch " + gh.branch + "?");
  return new Error("GitHub antwortet mit Fehler " + status + ".");
}

// Letzte Änderung an der Ergebnis-Datei (für die Meldung)
async function lastDataCommit() {
  const r = await fetch(repoUrl("commits?path=daten/ergebnisse.js&per_page=1&sha=" + encodeURIComponent(gh.branch)), { headers: apiHeaders(), cache: "no-store" });
  if (!r.ok) return null;
  const j = await r.json();
  return j && j[0] ? { sha: j[0].sha, message: j[0].commit && j[0].commit.message || "" } : null;
}

export async function fetchKicktipp() {
  if (!gh.connected) { setStatus("„Kicktipp abrufen“ geht nur mit GitHub-Verbindung.", "err"); return; }
  if (state.kicktippBusy || state.saving) return;
  if (state.dirty) {
    if (!confirm("Du hast ungespeicherte Änderungen. Zuerst speichern und dann Kicktipp abrufen?")) return;
    await saveToGitHub();
    if (state.dirty) return;
  }
  state.kicktippBusy = true;
  render();
  try {
    setStatus("Kicktipp wird abgerufen … (dauert meist eine halbe Minute)", "");
    const before = await latestRun();
    const beforeCommit = await lastDataCommit();
    const d = await fetch(repoUrl("actions/workflows/" + WORKFLOW + "/dispatches"), {
      method: "POST", headers: apiHeaders(), body: JSON.stringify({ ref: gh.branch }),
    });
    if (d.status !== 204 && !d.ok) throw permissionError(d.status);

    // Warten, bis der neue Lauf fertig ist
    const start = Date.now();
    let run = null;
    while (Date.now() - start < MAX_WARTEN) {
      await wait(4000);
      const r = await latestRun();
      if (r && (!before || r.id !== before.id)) {
        run = r;
        if (r.status === "completed") break;
        setStatus("Kicktipp wird abgerufen … (" + (r.status === "in_progress" ? "läuft" : "wartet auf GitHub") + ")", "");
      }
    }
    if (!run || run.status !== "completed") throw new Error("Kicktipp abrufen dauert ungewöhnlich lange. Schau auf GitHub unter Actions nach oder versuch es gleich noch einmal.");
    if (run.conclusion !== "success") throw new Error("Kicktipp abrufen ist fehlgeschlagen. Details auf GitHub unter Actions → „Kicktipp abrufen“.");

    const after = await lastDataCommit();
    if (after && (!beforeCommit || after.sha !== beforeCommit.sha) && /^Kicktipp/.test(after.message)) {
      await reloadFromGitHub();
      const lines = after.message.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
      setStatus(lines.join(" – ") + ". In etwa einer Minute sehen alle den neuen Stand.", "ok");
    } else {
      setStatus("Kicktipp abgerufen: nichts Neues.", "ok");
    }
  } catch (e) {
    setStatus((e && e.message) ? e.message : "Kicktipp abrufen fehlgeschlagen.", "err");
  } finally {
    state.kicktippBusy = false;
    render();
  }
}

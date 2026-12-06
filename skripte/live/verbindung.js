// =====================================================================
//  Live Scoring: Lesen und Schreiben über die Web-Schnittstelle (REST)
//  der Firebase Realtime Database – ohne Firebase-Bibliothek.
//    schreiben  PUT/DELETE  <db>/live/<schlüssel>.json
//    mithören   EventSource <db>/live.json  (Server-Sent Events)
//  Firebase schickt beim Verbinden den ganzen Stand („put“ auf „/“), danach
//  jede Änderung („put“ = ersetzen, „patch“ = Felder ergänzen). Bricht die
//  Verbindung ab, verbindet EventSource sich von selbst neu.
// =====================================================================
import { LIVE_DB } from "./konfig.js";

// Zuletzt empfangener Stand aller Live-Spiele (füllt die Live-Ansicht);
// der Sender prüft damit, ob ein anderes Handy das Spiel zählt
export const liveSeen = { tree: {} };

// Zufällige Kennung dieses Geräts (bleibt gespeichert): wer zählt welches Spiel
export function deviceId() {
  let id = null;
  try { id = localStorage.getItem("liga.geraet"); } catch (e) { id = null; }
  if (!id) {
    id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    try { localStorage.setItem("liga.geraet", id); } catch (e) { /* privat: nur für diese Sitzung */ }
  }
  return id;
}

export function liveEnabled() {
  return !!LIVE_DB && typeof fetch === "function";
}

// Schlüssel eines Spiels, z. B. „s7-HF1“ (Firebase erlaubt kein . # $ [ ] /)
export function liveKey(nr, id) {
  return "s" + nr + "-" + String(id).replace(/[^A-Za-z0-9]/g, "");
}

function url(path) { return LIVE_DB.replace(/\/+$/, "") + "/" + path + ".json"; }

// Ergebnis: Promise<boolean> (true = angekommen)
export function putLive(key, value) {
  return fetch(url("live/" + key), { method: "PUT", body: JSON.stringify(value), keepalive: true })
    .then(function (r) { return r.ok; }, function () { return false; });
}

export function deleteLive(key) {
  return fetch(url("live/" + key), { method: "DELETE", keepalive: true })
    .then(function (r) { return r.ok; }, function () { return false; });
}

// ---------- Reaktionen (🔥 🎯 …) beim Zuschauen ----------
//  reaktionen/<spiel>/<id> = { e: "feuer", t: Serverzeit, g: Gerät }
//  Sie werden nicht dauerhaft gebraucht: ältere als eine Minute räumt der
//  nächste Absender weg, beim Ende des Live-Spiels löscht der Zähler alle.
export function postReaction(key, code) {
  return fetch(url("reaktionen/" + key), { method: "POST",
    body: JSON.stringify({ e: code, t: { ".sv": "timestamp" }, g: deviceId() }) })
    .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
    .then(function (j) { return j && j.name ? j.name : null; });
}

export function removeReactions(key, ids) {
  if (ids && !ids.length) return Promise.resolve(true);
  const req = ids
    ? fetch(url("reaktionen/" + key), { method: "PATCH", body: JSON.stringify(ids.reduce(function (o, id) { o[id] = null; return o; }, {})) })
    : fetch(url("reaktionen/" + key), { method: "DELETE", keepalive: true });
  return req.then(function (r) { return r.ok; }, function () { return false; });
}

// Wert an einem Pfad wie „/s7-HF1/events“ im Baum setzen (null = löschen)
function setAt(tree, path, data, merge) {
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) {
    if (merge) return Object.assign({}, tree || {}, data || {});
    return data;
  }
  const root = tree && typeof tree === "object" ? Object.assign({}, tree) : {};
  let node = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = node[parts[i]];
    node[parts[i]] = next && typeof next === "object" ? (Array.isArray(next) ? next.slice() : Object.assign({}, next)) : {};
    node = node[parts[i]];
  }
  const last = parts[parts.length - 1];
  if (merge) {
    const base = node[last] && typeof node[last] === "object" ? node[last] : {};
    node[last] = Object.assign({}, base);
    Object.keys(data || {}).forEach(function (k) {
      if (data[k] === null) delete node[last][k]; else node[last][k] = data[k];
    });
  } else if (data === null) delete node[last];
  else node[last] = data;
  return root;
}

// Mithören: onChange(alleLiveSpiele) bei jeder Änderung; Ergebnis: stop()
export function watchLive(onChange, onState) {
  return watchPath("live", function (tree) { liveSeen.tree = tree; onChange(tree); }, onState);
}

// Reaktionen eines Spiels mithören: onChange(alleReaktionen, ersterStand)
export function watchReactions(key, onChange) {
  let first = true;
  return watchPath("reaktionen/" + key, function (tree) { onChange(tree, first); first = false; });
}

function watchPath(path, onChange, onState) {
  if (!liveEnabled() || typeof EventSource === "undefined") return function () {};
  let tree = {};
  const es = new EventSource(url(path));
  const handle = function (merge) {
    return function (ev) {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (!msg || typeof msg.path !== "string") return;
      tree = setAt(tree, msg.path, msg.data, merge) || {};
      onChange(tree);
    };
  };
  es.addEventListener("put", handle(false));
  es.addEventListener("patch", handle(true));
  es.addEventListener("open", function () { if (onState) onState(true); });
  es.addEventListener("error", function () { if (onState) onState(false); });
  return function () { es.close(); };
}

// v474: per-device open prefs next to the roster toggle (Rules tab,
// OBR block) — "Открывать трекер на весь экран" (localStorage,
// default ON) and "Автоматически открывать трекер при входе"
// (default OFF); the popover reads them. The sync status line is gone
// (removed at the user's word) and the close button is full width.
// v427: Owlbear Rodeo sync (prototype) — HP + statuses <-> room metadata.
// Runs ONLY when the page is embedded in Owlbear (OBR.isAvailable). In a
// standalone tab this module does nothing and the tracker works as before.
// The module script is deferred, so the tracker's classic script (S, get,
// set, save, renderCounters, renderLists, STATUS_INFO) is already loaded
// and shares the global scope with this module.
//
// Protocol (room metadata is the transport, Owlbear syncs it — no server):
//   key: 'lancer-tracker/p/<player id>/<pilot|callsign|mech>' — one key
//   per CHARACTER (v441), so the same player can play two characters at
//   once and each gets its own roster card; the same character on two
//   devices computes the same key and keeps mirroring (v435). The token
//   binding is per character too
//   ('lancer-tracker/bind/<player id>/<character>'), with the old
//   per-player binding as a fallback. Renames hide the old key and move
//   the binding; the legacy flat key is hidden on open.
//   payload: { hp, maxHp, pilotHp, pilotMaxHp, structure, maxStructure,
//              stress, maxStress, heat, heatMax, overshield, evasion,
//              edefense, armor, statuses[], pilot, mech, playerName,
//              updatedAt, updatedBy, writer } — the party roster in
//              action.html reads the same payload, so it grows with the tracker.
//   writer: a random token per tracker tab. The player id is SHARED by
//   all devices of one player, so it cannot tell my own write apart from
//   another device's — the writer token can (v435). The loop guard
//   ignores only writes carrying my own token.
//   local -> room: save() is wrapped — every mutation (HP tap, status
//   toggle, ...) pushes, debounced 300ms for hold-to-repeat.
//   room -> local: onMetadataChange applies a payload for my key when it
//   is newer and not my own write; while applying, the push is suppressed
//   (applyingRemote), so no echo loop. Last writer wins.
//   Reverse sync applies COMBAT TRACKERS ONLY (hp, pilot HP, structure,
//   stress, heat, overshield, statuses). Derived stats (evasion,
//   edefense, armor) and maxima are display-only in the payload — the
//   build that computes them lives in this sheet and is never overwritten.
//   on open the tracker pulls the room state if it is newer than this
//   sheet (another device of mine may hold the freshest numbers) and
//   pushes local only otherwise; a plain push-on-open used to clobber
//   the other device's newer numbers (v435).
//   updatedAt is a Lamport-style stamp (max(wall clock, last seen + 1))
//   so device clock skew cannot shadow a genuinely newer write.
//   v442: Owl Trackers — the bound token's HP / Heat / Pilot HP /
//   Overshield trackers sync with this sheet, both ways, while the token
//   is bound. Only trackers that already exist on the token are touched
//   (nothing is created or deleted — the DM decides what is tracked).
//   The tracker is the source of truth on bind and on open; while the
//   tracker is open, edits on the token flow back into the sheet
//   (clamped to local maxima; maxima are never taken from the token).
//   The sync does not depend on the roster opt-in — binding is its own
//   explicit act. Owl Trackers itself need not be installed for this to
//   run: without it the writes are just data nobody renders.
//   while the "Показывать меня в ростере" toggle is on (Rules tab, OBR
//   block; state in localStorage, default OFF). Turning it off writes a
//   hidden stub { visible: false } under my key; the roster skips it.
//   First open after the update migrates the toggle: a room key holding
//   a real character keeps me visible, a default blank sheet (the DM's
//   phantom "Алёша Попович") is hidden. A blank payload never overwrites
//   a real sheet (applyRemote guard).
import OBR from 'https://esm.sh/@owlbear-rodeo/sdk';

const OBR_META_PREFIX = 'lancer-tracker/p/';
// localStorage key for the last-local-mutation timestamp (written by the
// tracker's save() in index.html, read here to decide the open-time pull).
const LS_UPDATED_AT = 'lancer-tracker/updatedAt';
// v440: roster opt-in state (localStorage, per device) + the default
// blank sheet's pilot name (a blank payload must never overwrite a real one).
const LS_ROSTER_OPTIN = 'lancer-tracker/rosterOptIn';
// v474: per-device tracker-open prefs (localStorage) — fullscreen
// defaults ON, auto-open defaults OFF.
const LS_FULLSCREEN = 'lancer-tracker/fullScreen';
const LS_AUTOOPEN = 'lancer-tracker/autoOpen';
const LS_ANIMATIONS = 'lancer-tracker/animations';
const BLANK_PILOT = 'Алёша Попович';
// The modal id must match action.html (MODAL_ID) — the close button on the
// Rules tab calls OBR.modal.close with it.
const OBR_MODAL_ID = 'lancer-tracker/modal';

if (OBR.isAvailable) {
  OBR.onReady(() => { initObrSync().catch(() => { showObrBlock(); }); });
}

// No-op outside Owlbear; initObrSync replaces it with the real closer.
window.obrCloseTracker = function(){};
// v474: the sync status line is gone (removed at the user's word) —
// this only unhides the OBR block on the Rules tab now.
function showObrBlock(){
  try {
    const block = document.getElementById('obrBlock');
    if (!block) return;
    block.style.display = '';
  } catch (e){ /* the block must never break the tracker */ }
}
// v444: token sync status — the Owlbear block shows what the Owl Trackers
// sync is doing, so a silent failure is visible without devtools. Every
// change is also logged to the console as [lancer-ot].
let lastOtStatus = '';
function setObrTokenStatus(text){
  if (text === lastOtStatus) return;
  lastOtStatus = text;
  try {
    const line = document.getElementById('obrTokenLine');
    if (line) line.textContent = text;
  } catch (e){}
  try { console.log('[lancer-ot] ' + text); } catch (e){}
}

async function initObrSync(){
  const me = await OBR.player.getId();
  const myName = await OBR.player.getName();
  // v441: one room key per CHARACTER, not per player — the same player
  // can play two characters at once (phone + browser) and each gets its
  // own roster card. The suffix is the character's display identity
  // (pilot + callsign + mech); the same character on two devices
  // computes the same key and keeps mirroring (v435). The legacy flat
  // key (one per player, v434-v440) is hidden on open, see below.
  const LEGACY_KEY = OBR_META_PREFIX + me;
  const BIND_PREFIX = 'lancer-tracker/bind/';
  function charSuffix(pilot, callsign, mech){
    const parts = [pilot || '', callsign || '', mech || ''];
    if (!parts.some(p => p)) return '';
    return parts.map(s => encodeURIComponent(String(s))).join('|');
  }
  function myCharSuffix(){
    return charSuffix((S.pilot && S.pilot.name) || '', (S.pilot && S.pilot.callsign) || '', (S.mech && S.mech.name) || '');
  }
  function myKey(){
    return OBR_META_PREFIX + me + '/' + myCharSuffix();
  }
  let lastRosterKey = null; // the key the tracker last published under
  // v435: one random token per tracker tab. The OBR player id is shared by
  // ALL devices of one player, so it cannot tell my own write apart from
  // another device's write — the old `updatedBy === me` guard made every
  // device ignore every other device's numbers. The writer token can.
  const myWriter = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  let lastAppliedAt = 0;
  let lastSeenAt = 0;
  let applyingRemote = false;
  let pushTimer = null;

  // v440: roster opt-in. The tracker publishes my sheet only while the
  // toggle is on — opening the tracker must not create a phantom pilot
  // for the DM. State lives in localStorage (per device), default OFF.
  let rosterOptIn = false;
  // v513: is this a phone? Same logic as the popover's isPhoneDevice —
  // userAgentData.mobile (Chromium / Android WebView) or the classic UA
  // tokens. pointer:coarse is deliberately NOT used (true for tablets
  // too); an iPad reads as a desktop here.
  function isPhoneDevice(){
    try {
      if (navigator.userAgentData && navigator.userAgentData.mobile === true) return true;
    } catch (e){}
    try {
      if (/Mobi|iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)) return true;
    } catch (e){}
    return false;
  }
  // v474: tracker-open prefs — fullscreen ON by default, auto-open OFF.
  // v513: auto-open defaults ON on phones (isPhoneDevice).
  let fullScreenOpt = true;
  let autoOpenOpt = isPhoneDevice();
  // v574: animations — ON by default, except on phones (OFF there, as before).
  let animationsOpt = !isPhoneDevice();
  function isBlankSheet(){
    const pilot = (S.pilot && S.pilot.name) || '';
    const mech = (S.mech && S.mech.name) || '';
    return pilot === BLANK_PILOT && !mech;
  }
  function isRealRosterEntry(data){
    if (!data || typeof data !== 'object' || data.visible === false) return false;
    if (typeof data.pilot !== 'string' || !data.pilot) return false;
    return data.pilot !== BLANK_PILOT || (typeof data.mech === 'string' && !!data.mech);
  }
  function applyRosterToggle(){
    try {
      const box = document.getElementById('obrRosterToggle');
      if (box) box.checked = rosterOptIn;
    } catch (e){}
  }
  // v474: reflect the fullscreen / auto-open prefs in their checkboxes.
  // v548: the animations toggle too (off by default).
  function applyOpenToggles(){
    try {
      const fs = document.getElementById('obrFullScreenToggle');
      if (fs) fs.checked = fullScreenOpt;
      const ao = document.getElementById('obrAutoOpenToggle');
      if (ao) ao.checked = autoOpenOpt;
      const an = document.getElementById('obrAnimationsToggle');
      if (an) an.checked = animationsOpt;
    } catch (e){}
  }
  async function setRosterOptIn(on){
    rosterOptIn = !!on;
    try { localStorage.setItem(LS_ROSTER_OPTIN, rosterOptIn ? '1' : '0'); } catch (e){}
    applyRosterToggle();
    if (rosterOptIn){
      pushNow();
    } else {
      // Hide: write a hidden stub — the roster skips visible === false.
      clearTimeout(pushTimer);
      try { await OBR.room.setMetadata({ [myKey()]: { visible: false } }); } catch (e){}
    }
  }

  // Lamport-style stamp: never below the newest timestamp seen, so a
  // device whose clock runs behind cannot shadow a genuinely newer write.
  function stamp(){
    const t = Math.max(Date.now(), lastSeenAt + 1);
    lastSeenAt = t;
    return t;
  }

  function payload(){
    return {
      hp: get('mech.hp'), maxHp: get('mech.hpMax'),
      pilotHp: get('pilot.hp'), pilotMaxHp: get('pilot.hpMax'),
      structure: get('mech.structure'), maxStructure: get('mech.structureMax'),
      // v434: mech Stress is reactor stress (how much stress damage the
      // mech can take before reactor meltdown) — NOT the KTB bonds stress.
      stress: get('mech.stress'), maxStress: get('mech.stressMax'),
      heat: get('mech.heat'), heatMax: get('mech.heatMax'),
      overshield: get('mech.overshield') || 0,
      evasion: get('mech.evasion'), edefense: get('mech.edef'), armor: get('mech.armor'),
      statuses: [...(S.statuses || [])],
      pilot: (S.pilot && S.pilot.name) || '', callsign: (S.pilot && S.pilot.callsign) || '', mech: (S.mech && S.mech.name) || '',
      playerName: myName, updatedAt: stamp(), updatedBy: me, writer: myWriter, visible: true,
      charKey: myCharSuffix()
    };
  }
  function pushSoon(){
    if (applyingRemote || !rosterOptIn) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushNow, 300);
  }
  async function pushNow(){
    if (!rosterOptIn) return;
    // v441: the room key follows the character — if the pilot, callsign
    // or mech changed, hide the old key and move the token binding.
    const key = myKey();
    if (lastRosterKey && lastRosterKey !== key){
      try { await OBR.room.setMetadata({ [lastRosterKey]: { visible: false } }); } catch (e){}
      await moveTokenBinding(lastRosterKey, key);
    }
    lastRosterKey = key;
    try {
      const data = payload();
      await OBR.room.setMetadata({ [key]: data });
      try { localStorage.setItem(LS_UPDATED_AT, String(data.updatedAt)); } catch (e){}
      showObrBlock();
    } catch (e){ showObrBlock(); }
  }
  // v441: carry the token binding along when the character key changes
  // (rename) — the new card keeps the token avatar.
  function keySuffix(key){
    const p = OBR_META_PREFIX + me + '/';
    return (typeof key === 'string' && key.startsWith(p)) ? key.slice(p.length) : '';
  }
  async function moveTokenBinding(oldKey, newKey){
    try {
      const roomMeta = await OBR.room.getMetadata();
      const oldSuffix = keySuffix(oldKey);
      const newSuffix = keySuffix(newKey);
      if (!oldSuffix || !newSuffix || oldSuffix === newSuffix) return;
      const oldBind = roomMeta && roomMeta[BIND_PREFIX + me + '/' + oldSuffix];
      if (!oldBind || typeof oldBind !== 'object') return;
      await OBR.room.setMetadata({
        [BIND_PREFIX + me + '/' + newSuffix]: oldBind,
        [BIND_PREFIX + me + '/' + oldSuffix]: { tokenId: '', tokenName: '' }
      });
    } catch (e){ /* the avatar can always be re-bound by hand */ }
  }
  // Reverse sync applies COMBAT TRACKERS ONLY — the numbers that change
  // mid-fight. Derived stats (evasion, edefense, armor) and maxima are
  // display-only in the payload (the roster reads them); the build that
  // computes them lives in this sheet and is never overwritten.
  function applyRemote(data){
    if (!data || data.writer === myWriter || data.visible === false) return false;
    // v440: a default blank sheet must never overwrite a real sheet.
    if (data.pilot === BLANK_PILOT && !data.mech && !isBlankSheet()) return false;
    if (typeof data.updatedAt === 'number' && data.updatedAt <= lastAppliedAt) return false;
    lastAppliedAt = data.updatedAt || Date.now();
    lastSeenAt = Math.max(lastSeenAt, data.updatedAt || 0);
    applyingRemote = true;
    try {
      if (typeof data.hp === 'number') set('mech.hp', Math.max(0, data.hp));
      if (typeof data.pilotHp === 'number') set('pilot.hp', Math.max(0, data.pilotHp));
      if (typeof data.structure === 'number') set('mech.structure', data.structure);
      if (typeof data.stress === 'number') set('mech.stress', data.stress);
      if (typeof data.heat === 'number') set('mech.heat', Math.max(0, data.heat));
      if (typeof data.overshield === 'number') set('mech.overshield', Math.max(0, data.overshield));
      if (Array.isArray(data.statuses)) S.statuses = data.statuses.filter(n => STATUS_INFO[n]);
      save(); renderCounters(); renderLists();
      // The sheet now holds the remote numbers — its timestamp is the
      // remote one, not "now" (save() just stamped now; overwrite it).
      try { localStorage.setItem(LS_UPDATED_AT, String(data.updatedAt || Date.now())); } catch (e){}
      showObrBlock();
      return true;
    } finally { applyingRemote = false; }
  }

  // v442/v451: Owl Trackers — sync the bound token's HP / Heat /
  // Overshield / Structure / Stress trackers with this sheet, both
  // ways, while the token is bound. v451: the tracker OWNS the format
  // for character tokens (the DM agreed) — on bind it creates the
  // trackers in our format (HP and Heat as value-max bars, the rest
  // as plain values — v537) with the sheet's values, and deletes
  // every other tracker on the token (Pilot HP, ...). No passive
  // "only update what exists" logic: a
  // new-scene token has no trackers, and Insert Default fills them
  // with zeros that would clobber the real HP.
  // The tracker is the source of truth on bind (live) and while it is
  // open; on open it was asleep, so it adopts from the room/token
  // instead of pushing its stale sheet over them (v447 — see
  // adoptTokenValues). While the tracker is open, edits on the token
  // flow back into the sheet (clamped to local maxima; maxima are never
  // taken from the token).
  // The sync does not depend on the roster opt-in — binding is its own
  // explicit act. (Owl Trackers itself need not be installed for this
  // to run: without it the writes are just data nobody renders.)
  // v446: when no tracker window is open anywhere, the background page
  // (background.js, manifest background_url) bridges token -> room, so
  // a tracker opened later pulls the fresh numbers instead of pushing
  // the old sheet over the token.
  const OT_KEY = 'com.owl-trackers/trackers';
  // v503: Evasion and E-Def join the trackers (they left the roster,
  // but the numbers still need to live somewhere). The names are the
  // roster labels — "Evasion" and "E-Def" (plus "E-Defense" as an
  // alias, in case one was created by hand under the long name).
  // v531: Structure and Stress join the format — they had only the
  // room-payload channel, and a stale payload re-stamp (bridge,
  // second tab) could clobber a fresh edit with no token to repair
  // it from; HP never had that problem because the token holds it
  // too. v537: they are plain values now, not value-max bars, and
  // Armor and Sensors join the format (plain values, like
  // Evasion and E-Def — derived stats, one way only).
  const OT_NAME_MAP = { 'hp': 'hp', 'heat': 'heat', 'overshield': 'overshield', 'structure': 'structure', 'stress': 'stress', 'evasion': 'evasion', 'e-def': 'edefense', 'e-defense': 'edefense', 'armor': 'armor', 'sensors': 'sensors' };
  let currentBinding = null; // {tokenId, tokenName} of my character's token
  let lastTokenValues = null; // the values as last written/read on the token
  let applyingToken = false; // applying token values — suppress the token echo push
  let tokenTimer = null;
  let sceneTimer = null;

  // v449: Lancer statuses — two-way sync with the DM's "Lancer
  // statuses" extension (github.com/ruslan-sh/owlbear-lancer-statuses),
  // matching the standard statuses by NAME. That extension does NOT
  // store statuses on the token: each status is a separate IMAGE marker
  // item on the scene (layer ATTACHMENT, attachedTo the token), with
  // the identity in its metadata. Only the 13 statuses shared with the
  // tracker sync; the tracker's Danger Zone / Down and Out / Burn stay
  // local-only (no marker for them), and the DM's custom statuses
  // (+CORE, Cursed) are never created, deleted or repositioned here.
  const LS_EXT_ID = 'com.ruslan-sh.lancer-statuses';
  const LS_MARKER_NS = LS_EXT_ID + '/marker';
  const LS_CUSTOM_NS = LS_EXT_ID + '/custom-statuses';
  const LS_ICON_BASE = 'https://ruslan-sh.github.io/owlbear-lancer-statuses/icons/';
  // The extension's catalog order (its layout sorts by this).
  const LS_STATUS_ORDER = ['Lock On','Impaired','Shredded','Prone','Engaged','Exposed','Hidden','Invisible','Immobilized','Jammed','Slowed','Stunned','Shut Down'];
  const LS_STATUS_BY_NAME = { 'Lock On':'lock-on','Impaired':'impaired','Shredded':'shredded','Prone':'prone','Engaged':'engaged','Exposed':'exposed','Hidden':'hidden','Invisible':'invisible','Immobilized':'immobilized','Jammed':'jammed','Slowed':'slowed','Stunned':'stunned','Shut Down':'shut-down' };
  const LS_STATUS_BY_ID = {};
  for (const _lsn of Object.keys(LS_STATUS_BY_NAME)) LS_STATUS_BY_ID[LS_STATUS_BY_NAME[_lsn]] = _lsn;
  const LS_CUSTOM_ID_RE = /^custom:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let lastStatusSet = ''; // sorted shared ids as of the last token sync
  let statusTimer = null;
  let lsBuildImage = null; // lazily imported (a missing export must not break the whole sync module)

  // The marker identity the extension reads (its readMarkerIdentity):
  // metadata[MARKER_NS] = {statusId, tokenId}, statusId a builtin id
  // or custom:<uuid>. Returns the token's marker status ids.
  function tokenStatusIds(items, tokenId){
    const out = [];
    if (!items || !tokenId) return out;
    for (const it of items){
      if (!it || it.type !== 'IMAGE' || it.layer !== 'ATTACHMENT' || it.attachedTo !== tokenId) continue;
      const m = it.metadata && it.metadata[LS_MARKER_NS];
      if (!m || typeof m !== 'object' || typeof m.statusId !== 'string' || typeof m.tokenId !== 'string' || !m.tokenId) continue;
      if (!(LS_STATUS_BY_ID[m.statusId] || LS_CUSTOM_ID_RE.test(m.statusId))) continue;
      if (!out.includes(m.statusId)) out.push(m.statusId);
    }
    return out;
  }
  // The shared statuses this sheet wants on the token, as ids, in
  // catalog order.
  function sharedStatusIdsFromSheet(){
    const names = (typeof S !== 'undefined' && S.statuses) || [];
    const ids = [];
    for (const n of names){ const id = LS_STATUS_BY_NAME[n]; if (id && !ids.includes(id)) ids.push(id); }
    return ids.sort((a, b) => LS_STATUS_ORDER.indexOf(LS_STATUS_BY_ID[a]) - LS_STATUS_ORDER.indexOf(LS_STATUS_BY_ID[b]));
  }
  // The glyph URL for a status: prefer the URL an existing marker for
  // the same status already uses (the DM's install, revision included),
  // else the extension's default GitHub Pages host (verified 200).
  function markerGlyphUrl(statusId, items){
    if (items){
      for (const it of items){
        const m = it && it.metadata && it.metadata[LS_MARKER_NS];
        if (m && m.statusId === statusId && it.image && typeof it.image.url === 'string' && it.image.url) return it.image.url;
      }
    }
    return LS_ICON_BASE + statusId + '.svg';
  }
  // The extension's layout (markers.ts / marker-planning.ts): markers
  // in catalog order on clock slots from 12:00, alternating 12:30 /
  // 11:30 outward (24 deg steps), inside the token bounds.
  function planStatusMarkerTransforms(statusIds, bounds, gridDpi){
    const markerSize = Math.max(12, Math.min(bounds.width, bounds.height) * 0.3) * 0.6;
    const radiusX = Math.max(0, (bounds.width - markerSize) / 2);
    const radiusY = Math.max(0, (bounds.height - markerSize) / 2);
    const step = (24 * Math.PI) / 180;
    const out = [];
    for (let i = 0; i < statusIds.length; i++){
      const ring = Math.ceil(i / 2);
      const slot = i === 0 ? 0 : (i % 2 === 1 ? ring : -ring);
      const angle = -Math.PI / 2 + slot * step;
      out.push({
        statusId: statusIds[i],
        position: { x: bounds.center.x + radiusX * Math.cos(angle), y: bounds.center.y + radiusY * Math.sin(angle) },
        scale: { x: markerSize / 64, y: markerSize / 64 },
        grid: { dpi: gridDpi, offset: { x: 32, y: 32 } },
      });
    }
    return out;
  }
  function syncStatusMarkersSoon(){
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { syncStatusMarkersNow().catch(() => {}); }, 300);
  }
  // Tracker -> token: make the token's markers match the sheet's shared
  // statuses (add / delete / relayout). Customs are only counted for
  // the slots — never moved or deleted. No-op when nothing differs.
  async function syncStatusMarkersNow(){
    if (!currentBinding || !currentBinding.tokenId) return;
    const want = sharedStatusIdsFromSheet();
    let items;
    try { items = await OBR.scene.items.getItems(); } catch (e){ return; }
    const token = resolveToken(items);
    if (!token) return;
    const current = tokenStatusIds(items, token.id);
    const wantSet = new Set(want);
    const curShared = current.filter(id => LS_STATUS_BY_ID[id]);
    const curCustom = current.filter(id => !LS_STATUS_BY_ID[id]);
    // v450: the token's last known set is the baseline. A marker is only
    // deleted when the token HAD it last time and the sheet no longer
    // wants it — a marker the DM just added (not in the baseline, not
    // wanted yet) is left alone for the onChange apply to pick up.
    // With no baseline yet (first sync), the current set is the baseline.
    const lastSet = lastStatusSet ? new Set(lastStatusSet.split(',').filter(Boolean)) : new Set(curShared);
    const toAdd = want.filter(id => !curShared.includes(id));
    const toRemove = curShared.filter(id => lastSet.has(id) && !wantSet.has(id));
    const extAdded = curShared.filter(id => !lastSet.has(id) && !wantSet.has(id));
    const newLastSet = [...new Set([...want, ...extAdded])].sort().join(',');
    // Duplicates of a shared status (two markers, same id) — keep one.
    const seen = new Set();
    const dupIds = [];
    for (const it of items){
      if (!it || it.type !== 'IMAGE' || it.layer !== 'ATTACHMENT' || it.attachedTo !== token.id) continue;
      const m = it.metadata && it.metadata[LS_MARKER_NS];
      if (!m || typeof m.statusId !== 'string' || !LS_STATUS_BY_ID[m.statusId]) continue;
      if (seen.has(m.statusId)) dupIds.push(it.id); else seen.add(m.statusId);
    }
    // The full ordered list for the layout: shared (catalog order) +
    // customs (scene-metadata order, else id order).
    let customOrder = curCustom.slice().sort();
    try {
      const sceneMeta = await OBR.scene.getMetadata();
      const defs = sceneMeta && Array.isArray(sceneMeta[LS_CUSTOM_NS]) ? sceneMeta[LS_CUSTOM_NS] : [];
      const order = defs.map(d => d && d.id).filter(id => typeof id === 'string');
      customOrder = curCustom.slice().sort((a, b) => {
        const ia = order.indexOf(a), ib = order.indexOf(b);
        return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
      });
    } catch (e){}
    const layoutShared = [...new Set([...want, ...extAdded])].sort((a, b) => LS_STATUS_ORDER.indexOf(LS_STATUS_BY_ID[a]) - LS_STATUS_ORDER.indexOf(LS_STATUS_BY_ID[b]));
    const allIds = layoutShared.concat(customOrder);
    let bounds, gridDpi;
    try {
      bounds = await OBR.scene.items.getItemBounds([token.id]);
      gridDpi = await OBR.scene.grid.getDpi();
    } catch (e){ return; }
    const planned = planStatusMarkerTransforms(allIds, bounds, gridDpi);
    const plannedById = new Map(planned.map(p => [p.statusId, p]));
    const toUpdate = [];
    for (const it of items){
      if (!it || it.type !== 'IMAGE' || it.layer !== 'ATTACHMENT' || it.attachedTo !== token.id) continue;
      const m = it.metadata && it.metadata[LS_MARKER_NS];
      if (!m || typeof m.statusId !== 'string' || !LS_STATUS_BY_ID[m.statusId]) continue;
      if (toRemove.includes(m.statusId) || dupIds.includes(it.id)) continue;
      const p = plannedById.get(m.statusId);
      if (!p) continue;
      const moved = !it.position || it.position.x !== p.position.x || it.position.y !== p.position.y || !it.scale || it.scale.x !== p.scale.x || it.scale.y !== p.scale.y || !it.grid || it.grid.dpi !== p.grid.dpi;
      if (moved) toUpdate.push({ id: it.id, transform: p });
    }
    if (!toAdd.length && !toRemove.length && !dupIds.length && !toUpdate.length){
      lastStatusSet = newLastSet;
      return;
    }
    let ok = true;
    const delIds = [...new Set([...toRemove.map(id => {
      const it = items.find(x => x && x.type === 'IMAGE' && x.layer === 'ATTACHMENT' && x.attachedTo === token.id && x.metadata && x.metadata[LS_MARKER_NS] && x.metadata[LS_MARKER_NS].statusId === id);
      return it && it.id;
    }).filter(Boolean), ...dupIds])];
    if (delIds.length){
      try { await OBR.scene.items.deleteItems(delIds); } catch (e){ ok = false; console.log('[lancer-ot] не удалось убрать маркеры статусов: ' + (e && e.message ? e.message : e)); }
    }
    if (toUpdate.length){
      try {
        const updById = new Map(toUpdate.map(u => [u.id, u.transform]));
        await OBR.scene.items.updateItems(toUpdate.map(u => u.id), (drafts) => {
          for (const d of drafts){
            const t = updById.get(d.id);
            if (!t) continue;
            d.position = t.position;
            d.scale = t.scale;
            d.grid = t.grid;
          }
        });
      } catch (e){ ok = false; }
    }
    if (toAdd.length){
      if (!lsBuildImage){
        try {
          const sdk = await import('https://esm.sh/@owlbear-rodeo/sdk');
          lsBuildImage = sdk && sdk.buildImage;
        } catch (e){}
      }
      if (!lsBuildImage){ console.log('[lancer-ot] не удалось создать маркеры статусов: buildImage недоступен'); return; }
      const additions = [];
      for (const id of toAdd){
        const p = plannedById.get(id);
        if (!p) continue;
        try {
          additions.push(lsBuildImage({ url: markerGlyphUrl(id, items), width: 64, height: 64, mime: 'image/svg+xml' }, p.grid)
            .id(LS_EXT_ID + ':' + encodeURIComponent(token.id) + ':' + id)
            .name(LS_STATUS_BY_ID[id])
            .layer('ATTACHMENT')
            .attachedTo(token.id)
            .disableAttachmentBehavior(['ROTATION'])
            .disableHit(true)
            .locked(true)
            .visible(token.visible)
            .position(p.position)
            .scale(p.scale)
            .metadata({ [LS_MARKER_NS]: { statusId: id, tokenId: token.id } })
            .build());
        } catch (e){ ok = false; }
      }
      if (additions.length){
        try { await OBR.scene.items.addItems(additions); } catch (e){ ok = false; console.log('[lancer-ot] не удалось добавить маркеры статусов: ' + (e && e.message ? e.message : e)); }
      }
    }
    if (ok) lastStatusSet = newLastSet;
    if (toAdd.length || toRemove.length) console.log('[lancer-ot] статусы на токене: ' + (want.map(id => LS_STATUS_BY_ID[id]).join(', ') || 'нет'));
  }
  // Token -> tracker: the DM's picker changed the token's markers.
  // v450: merge PER STATUS, not whole-set. The old whole-set take
  // clobbered the sheet with a stale onChange snapshot: a status the
  // player had just toggled (not synced to the token yet) was dropped
  // because the token did not have it yet. Now a status the sheet
  // changed since the token was last seen (a pending local change)
  // keeps the sheet's state; every other status takes the token's.
  // The tracker's own extras (Danger Zone, Down and Out, Burn) are
  // kept; the token's customs are ignored.
  function applyTokenStatuses(items, token){
    if (!token) return;
    const ids = tokenStatusIds(items, token.id).filter(id => LS_STATUS_BY_ID[id]);
    const tokenIds = ids.slice().sort().join(',');
    if (tokenIds === lastStatusSet) return; // no external change (echo or nothing)
    const sheetStatuses = (S.statuses || []).slice();
    const lastSet = lastStatusSet ? new Set(lastStatusSet.split(',').filter(Boolean)) : new Set();
    const nextShared = [];
    for (const name of LS_STATUS_ORDER){
      const id = LS_STATUS_BY_NAME[name];
      const sheetHas = sheetStatuses.includes(name);
      const lastHas = lastSet.has(id);
      const tokenHas = ids.includes(id);
      // The sheet changed this status since the token was last seen —
      // a pending local change: keep the sheet's state.
      if (sheetHas !== lastHas){
        if (sheetHas) nextShared.push(name);
      } else if (tokenHas){
        nextShared.push(name);
      }
    }
    const extras = sheetStatuses.filter(n => !LS_STATUS_BY_NAME[n]);
    const curShared = sheetStatuses.filter(n => LS_STATUS_BY_NAME[n]).sort().join(',');
    if (nextShared.slice().sort().join(',') === curShared){
      // The sheet's set is unchanged — but the token moved, so update
      // the baseline to the token's current set.
      lastStatusSet = tokenIds;
      return;
    }
    applyingToken = true;
    try {
      S.statuses = extras.concat(nextShared);
      save();
      try { renderLists(); } catch (e){}
      lastStatusSet = tokenIds;
      console.log('[lancer-ot] принял с токена статусы: ' + (nextShared.join(', ') || 'нет'));
    } finally { applyingToken = false; }
  }

  function myBindKey(){
    return BIND_PREFIX + me + '/' + myCharSuffix();
  }
  function legacyBindKey(){
    return BIND_PREFIX + me;
  }
  // The binding for my character: the per-character key first (v441),
  // the old per-player key as a fallback (bound before v441).
  function bindingFrom(meta){
    if (!meta) return null;
    const b = meta[myBindKey()];
    if (b && typeof b === 'object' && b.tokenId) return b;
    const lb = meta[legacyBindKey()];
    if (lb && typeof lb === 'object' && lb.tokenId) return lb;
    return null;
  }
  function sheetTokenValues(){
    return {
      hp: Math.max(0, Math.floor(get('mech.hp') || 0)),
      heat: Math.max(0, Math.floor(get('mech.heat') || 0)),
      overshield: Math.max(0, Math.floor(get('mech.overshield') || 0)),
      // v531: Structure and Stress are combat trackers like HP/Heat —
      // they sync both ways (unlike Evasion/E-Def below).
      structure: Math.max(0, Math.floor(get('mech.structure') || 0)),
      stress: Math.max(0, Math.floor(get('mech.stress') || 0)),
      // v503: Evasion and E-Def are derived stats (frame + systems),
      // pushed one way only — the token never writes them back.
      evasion: Math.max(0, Math.floor(get('mech.evasion') || 0)),
      edefense: Math.max(0, Math.floor(get('mech.edef') || 0)),
      // v537: Armor and Sensors join them — derived stats too, plain
      // numbers in the menu, never on the map.
      armor: Math.max(0, Math.floor(get('mech.armor') || 0)),
      sensors: Math.max(0, Math.floor(get('mech.sensors') || 0))
    };
  }
  // Read the named trackers off a token item (only the ones that
  // exist). The variant is FLAT on the tracker object (v445 — the v442
  // code read a nested variant object that does not exist, so no tracker
  // ever matched): variant is a string, value/max are top-level fields.
  // Numeric variants sync — value, value-max and counter (a counter is
  // just a plain number); a checkbox named "HP" is a misconfiguration
  // and is left alone.
  function otValuesFrom(item){
    const out = {};
    const meta = item && item.metadata;
    const trackers = meta && Array.isArray(meta[OT_KEY]) ? meta[OT_KEY] : null;
    if (!trackers) return out;
    for (const t of trackers){
      if (!t || typeof t.name !== 'string') continue;
      const k = OT_NAME_MAP[t.name.trim().toLowerCase()];
      if (!k || out[k] !== undefined) continue;
      if ((t.variant !== 'value' && t.variant !== 'value-max' && t.variant !== 'counter') || typeof t.value !== 'number') continue;
      out[k] = t.value;
    }
    return out;
  }
  // Resolve my token among the scene items: by the bound id first, then
  // by a unique name match (the id dies with the scene). Returns the item
  // or null; heals the binding when the name match finds a new id.
  function resolveToken(items){
    if (!currentBinding) return null;
    const list = items || [];
    if (currentBinding.tokenId){
      const byId = list.find(it => it && it.id === currentBinding.tokenId);
      if (byId) return byId;
    }
    if (currentBinding.tokenName){
      const byName = list.filter(it => it && it.type === 'IMAGE' && it.name === currentBinding.tokenName);
      if (byName.length === 1){
        const found = byName[0];
        if (found.id !== currentBinding.tokenId){
          currentBinding = { tokenId: found.id, tokenName: currentBinding.tokenName };
          OBR.room.setMetadata({ [myBindKey()]: currentBinding }).catch(() => {});
        }
        return found;
      }
    }
    return null;
  }
  function pushTokenSoon(){
    if (applyingToken || !currentBinding) return;
    clearTimeout(tokenTimer);
    tokenTimer = setTimeout(pushTokenNow, 300);
  }
  // v451: the tracker OWNS the Owl Trackers format on the bound token.
  // Push the sheet's Evasion / E-Def / Armor / Sensors / HP /
  // Structure / Overshield / Heat / Stress, creating any missing
  // tracker in our format (HP and Heat as value-max bars, the rest
  // as plain values — the extension's own createBar/createCounter
  // shapes, with its id (Date.now()-random)) and deleting every
  // other tracker on the token (Pilot HP, ...). v453: the
  // colors are fixed too — HP emerald (6), Heat orange (3),
  // Structure emerald (6, same as HP), Stress orange (3, same as
  // Heat), Overshield blue (8), Evasion, E-Def, Armor and Sensors
  // cyan (7), the Owl Trackers palette indices; existing trackers
  // are recolored on every push. v454: the trackers are always
  // ordered Evasion, E-Def, Armor, Sensors, HP, Structure,
  // Overshield, Heat, Stress (the menu renders the array in order).
  // v455: Overshield is back — instead of deleting its tracker at 0,
  // the tracker stays and only its map display turns off (showOnMap
  // false at 0, true above 0); HP and Heat always show on the map.
  // v503: Evasion and E-Def NEVER show on the map (showOnMap false
  // always) — they are reference numbers in the menu, not map
  // clutter. v532: Structure and Stress neither. v537: Armor and
  // Sensors join the reference numbers; Structure, Stress and
  // Overshield are plain values now, not bars/counter. Runs on bind,
  // on open/resume (via the adopt) and on every local change
  // (debounced) — so a new-scene token gets its trackers at once,
  // and the DM never needs Insert Default.
  async function pushTokenNow(){
    if (applyingToken) return;
    if (!currentBinding || !currentBinding.tokenId) return;
    const otName = (currentBinding.tokenName || '—');
    let items;
    try { items = await OBR.scene.items.getItems([currentBinding.tokenId]); } catch (e){ return; }
    let token = (items || [])[0] || null;
    if (!token){
      // The id died with the scene — try a unique name match.
      try {
        const all = await OBR.scene.items.getItems();
        token = resolveToken(all);
      } catch (e){ token = null; }
      if (!token){ setObrTokenStatus('Токен: ' + otName + ' — не найден на сцене'); return; }
    }
    const trackers = token.metadata && Array.isArray(token.metadata[OT_KEY]) ? token.metadata[OT_KEY] : [];
    const vals = sheetTokenValues();
    const maxima = { hp: get('mech.hpMax'), heat: get('mech.heatMax') };
    const otLabel = { hp: 'HP', heat: 'Heat', overshield: 'Overshield', structure: 'Structure', stress: 'Stress', evasion: 'Evasion', edefense: 'E-Def', armor: 'Armor', sensors: 'Sensors' };
    // v453/v454/v455: fixed colors — the Owl Trackers palette is a
    // number 0-8 (colorHelpers.tsx: 0 fuchsia, 1 pink, 2 red, 3 orange,
    // 4 yellow, 5 lime, 6 emerald, 7 cyan, 8 blue). HP emerald, Heat
    // orange, Overshield blue. v455: HP was red (2), but red and
    // orange are too close on the token — emerald (6) is the green
    // from the extension's own color picker. v454: Heat was yellow (4),
    // but the palette yellow is a muddy olive in both themes
    // (dark rgb(131,110,52), light rgb(197,173,120) — index.css) and
    // there is no bright yellow in the nine; orange (3) is the
    // cleanest warm color available. v503: Evasion cyan (7), E-Def
    // was pink (1). v532: E-Def is cyan (7) like Evasion — the user
    // recolored it in the menu himself (fewer colors, and the tracker
    // would have recolored it back to pink on the next push);
    // Structure is emerald (6) like HP and Stress orange (3) like
    // Heat, so the second row repeats the first row's colors.
    // v537: Armor and Sensors are cyan (7) like Evasion and E-Def —
    // the whole first group is reference numbers in cyan.
    const OT_VARIANT = { evasion: 'value', edefense: 'value', armor: 'value', sensors: 'value', hp: 'value-max', structure: 'value', overshield: 'value', heat: 'value-max', stress: 'value' };
    const OT_COLOR = { hp: 6, heat: 3, overshield: 8, structure: 6, stress: 3, evasion: 7, edefense: 7, armor: 7, sensors: 7 };
    // v503: Evasion and E-Def never show on the map — they are
    // reference numbers in the menu only. v532: Structure and Stress
    // neither — the user wants them in the menu only, not on the map.
    // v537: Armor and Sensors neither.
    const otShowOnMap = (k) => (k === 'evasion' || k === 'edefense' || k === 'armor' || k === 'sensors' || k === 'structure' || k === 'stress') ? false : (k === 'overshield' ? vals.overshield > 0 : true);
    // The extension's own id formula (trackerHelpersBasic.ts):
    // id is Date.now()-random.
    const otCreateId = () => Date.now() + '-' + Math.floor(Math.random() * 10000);
    const created = [];
    const deleted = [];
    const kept = {};
    const oldOrder = [];
    let valueChanged = false;
    for (const t of trackers){
      if (!t || typeof t !== 'object') continue;
      const k = typeof t.name === 'string' ? OT_NAME_MAP[t.name.trim().toLowerCase()] : undefined;
      if (!k){
        // Not one of ours — the tracker owns the format: delete it.
        deleted.push(typeof t.name === 'string' && t.name ? t.name : '(без имени)');
        continue;
      }
      if (kept[k]){ deleted.push(otLabel[k] + ' (дубль)'); continue; } // duplicate — keep the first
      if (t.variant !== 'value' && t.variant !== 'value-max' && t.variant !== 'counter'){ deleted.push(otLabel[k] + ' (чекбокс)'); continue; } // a checkbox named "HP" is a misconfiguration — drop it
      // v455: Overshield stays — its map display turns off at 0
      // (showOnMap), instead of deleting the tracker (v454).
      // v503: Evasion and E-Def never show on the map at all.
      // v537: the format changed — Structure, Stress and Overshield
      // are plain values now, not bars/counter. Migrate the variant
      // (and drop the max / inlineMath a plain value does not have).
      const wantVariant = OT_VARIANT[k];
      const nv = { ...t, value: vals[k], color: OT_COLOR[k], showOnMap: otShowOnMap(k) };
      if (t.variant !== wantVariant){
        nv.variant = wantVariant;
        if (wantVariant !== 'value-max') delete nv.max;
        if (wantVariant !== 'counter') delete nv.inlineMath;
      }
      if (wantVariant === 'value-max' && typeof maxima[k] === 'number') nv.max = maxima[k];
      if (nv.value !== t.value || nv.max !== t.max || nv.color !== t.color || nv.showOnMap !== t.showOnMap || nv.variant !== t.variant) valueChanged = true;
      kept[k] = nv;
      oldOrder.push(k);
    }
    // v454: the trackers are always ordered Evasion, E-Def, Armor,
    // Sensors, HP, Structure, Overshield, Heat, Stress — the
    // extension menu renders the array in order, so the reference
    // numbers come first (v537).
    const next = [];
    for (const k of ['evasion', 'edefense', 'armor', 'sensors', 'hp', 'structure', 'overshield', 'heat', 'stress']){
      if (kept[k]){ next.push(kept[k]); continue; }
      // Missing — create it in our format (Overshield too, even at 0 —
      // v455: it stays, with its map display off until it is above 0).
      // v503/v537: Evasion, E-Def, Armor and Sensors are plain values
      // (no max, no map display) — they are reference numbers, not bars.
      const variant = OT_VARIANT[k];
      const nt = {
        id: otCreateId(),
        variant: variant,
        color: OT_COLOR[k],
        name: otLabel[k],
        value: vals[k],
        showOnMap: otShowOnMap(k),
      };
      if (variant === 'value-max' && typeof maxima[k] === 'number') nt.max = maxima[k];
      next.push(nt);
      created.push(otLabel[k]);
    }
    const labelOf = (t) => otLabel[OT_NAME_MAP[String(t.name || '').trim().toLowerCase()]];
    const newOrder = next.map(t => OT_NAME_MAP[String(t.name || '').trim().toLowerCase()]);
    const reordered = oldOrder.length !== newOrder.length || oldOrder.some((k, i) => k !== newOrder[i]);
    const changed = created.length > 0 || deleted.length > 0 || valueChanged || reordered;
    if (!changed){
      lastTokenValues = { ...vals };
      setObrTokenStatus('Токен: ' + otName + ' — синк включён (' + next.map(labelOf).join(', ') + ')');
      return;
    }
    try {
      await OBR.scene.items.updateItems([token.id], (draft) => {
        const item = draft[0];
        if (!item) return;
        if (!item.metadata) item.metadata = {};
        item.metadata[OT_KEY] = next;
      });
      lastTokenValues = { ...vals };
      if (created.length || deleted.length) console.log('[lancer-ot] формат трекеров на токене: создал ' + (created.join(', ') || '—') + '; удалил ' + (deleted.join(', ') || '—'));
      setObrTokenStatus('Токен: ' + otName + ' — записал ' + next.map(t => labelOf(t) + ' ' + t.value).join(', '));
    } catch (e){ /* the token may be gone; the next change retries */ }
  }
  // Token -> tracker: the DM (or anyone) edited a tracker on the map.
  // Apply only values that differ from the last ones I wrote — my own
  // writes echo back through onChange and are ignored here.
  function applyTokenValues(values){
    if (!values || !lastTokenValues) return;
    const next = {};
    let any = false;
    // v531: Structure and Stress sync back from the token too — a DM
    // edit on the map lands in the sheet like an HP edit does.
    for (const k of ['hp', 'heat', 'overshield', 'structure', 'stress']){
      if (typeof values[k] !== 'number' || values[k] === lastTokenValues[k]) continue;
      next[k] = values[k];
      any = true;
    }
    if (!any) return;
    // v451: Insert Default creates the trackers with zeros — two or
    // more values dropping to 0 in one batch is a reset, not a real
    // change (a real edit touches one tracker at a time). Do not adopt
    // it; push the sheet's values back instead.
    const zeroed = Object.keys(next).filter(k => next[k] === 0);
    if (zeroed.length >= 2 && (get('mech.hp') !== 0 || get('mech.heat') !== 0 || get('mech.overshield') !== 0 || get('mech.structure') !== 0 || get('mech.stress') !== 0)){
      console.log('[lancer-ot] токен сброшен в нули (Insert Default?) — восстанавливаю значения листа');
      pushTokenSoon();
      return;
    }
    applyingToken = true;
    try {
      if (typeof next.hp === 'number') set('mech.hp', Math.max(0, Math.min(next.hp, get('mech.hpMax') || next.hp)));
      if (typeof next.heat === 'number') set('mech.heat', Math.max(0, Math.min(next.heat, get('mech.heatMax') || next.heat)));
      if (typeof next.overshield === 'number') set('mech.overshield', Math.max(0, next.overshield));
      if (typeof next.structure === 'number') set('mech.structure', Math.max(0, Math.min(next.structure, get('mech.structureMax') || next.structure)));
      if (typeof next.stress === 'number') set('mech.stress', Math.max(0, Math.min(next.stress, get('mech.stressMax') || next.stress)));
      save(); renderCounters(); renderLists();
      lastTokenValues = { ...lastTokenValues, ...next };
      const otLabel = { hp: 'HP', heat: 'Heat', overshield: 'Overshield', structure: 'Structure', stress: 'Stress' };
      const otName = (currentBinding && currentBinding.tokenName) || '—';
      setObrTokenStatus('Токен: ' + otName + ' — принял с токена ' + Object.keys(next).map(k => otLabel[k] + ' ' + next[k]).join(', '));
    } finally { applyingToken = false; }
  }
  function onSceneItems(items){
    if (!currentBinding) return;
    clearTimeout(sceneTimer);
    sceneTimer = setTimeout(() => {
      const token = resolveToken(items);
      if (!token){ setObrTokenStatus('Токен: ' + ((currentBinding && currentBinding.tokenName) || '—') + ' — не найден на сцене'); return; }
      const values = otValuesFrom(token);
      if (lastTokenValues === null) lastTokenValues = values;
      applyTokenValues(values);
      applyTokenStatuses(items, token);
    }, 300);
  }
  // v449: adopt the token's statuses into the sheet — same arbitration
  // as the numbers, per shared status (room == token -> adopt the
  // token; room == sheet -> leave the sheet, the sync below pushes it
  // to the token; else -> adopt the token). The tracker's extras are
  // kept, the token's customs are ignored.
  async function adoptTokenStatuses(token, roomData){
    if (!token) return;
    let allItems;
    try { allItems = await OBR.scene.items.getItems(); } catch (e){ return; }
    const tokenIds = tokenStatusIds(allItems, token.id).filter(id => LS_STATUS_BY_ID[id]);
    // v450: establish the baseline even when nothing is adopted, so the
    // first onChange after open does not clobber a fresh local toggle.
    lastStatusSet = tokenIds.slice().sort().join(',');
    const roomStatuses = roomData && Array.isArray(roomData.statuses) ? roomData.statuses : null;
    const sheetStatuses = (S.statuses || []).slice();
    const toSet = {};
    let any = false;
    for (const name of LS_STATUS_ORDER){
      const id = LS_STATUS_BY_NAME[name];
      const tokenHas = tokenIds.includes(id);
      const sheetHas = sheetStatuses.includes(name);
      if (tokenHas === sheetHas) continue;
      const roomHas = roomStatuses ? roomStatuses.includes(name) : undefined;
      if (roomHas !== undefined && roomHas === sheetHas) continue;
      toSet[name] = tokenHas;
      any = true;
    }
    if (!any) return;
    const extras = sheetStatuses.filter(n => !LS_STATUS_BY_NAME[n]);
    const sharedNames = LS_STATUS_ORDER.filter(n => (n in toSet) ? toSet[n] : sheetStatuses.includes(n));
    const adopted = LS_STATUS_ORDER.filter(n => (n in toSet));
    applyingToken = true;
    try {
      S.statuses = extras.concat(sharedNames);
      save();
      try { renderLists(); } catch (e){}
      const otName = (currentBinding && currentBinding.tokenName) || '—';
      setObrTokenStatus('Токен: ' + otName + ' — принял с токена статусы: ' + adopted.join(', '));
    } finally { applyingToken = false; }
  }
  // v447: on open the tracker was asleep — the room/token were live.
  // A sleeping tracker must TAKE the numbers from the roster (room) or
  // the token, not push its stale sheet over them. Per value, the two
  // that agree win: room == token -> adopt the token (the sheet is
  // stale); room == sheet -> push the sheet (the token is stale);
  // otherwise (or no room payload) -> adopt the token (it is live).
  // Runs on open (isInit) and on tab resume (v448) — a live rebind
  // still pushes the sheet. waitMs lets the background bridge land
  // (its debounce is 300 ms) so the room reflects the token before we
  // arbitrate.
  async function adoptTokenValues(waitMs){
    if (!currentBinding || !currentBinding.tokenId) return;
    if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
    let items;
    try { items = await OBR.scene.items.getItems([currentBinding.tokenId]); } catch (e){ return; }
    let token = (items || [])[0] || null;
    if (!token){
      try {
        const all = await OBR.scene.items.getItems();
        token = resolveToken(all);
      } catch (e){ token = null; }
      if (!token){ setObrTokenStatus('Токен: ' + ((currentBinding && currentBinding.tokenName) || '—') + ' — не найден на сцене'); return; }
    }
    const vals = otValuesFrom(token);
    let meta;
    try { meta = await OBR.room.getMetadata(); } catch (e){ meta = null; }
    const roomData = meta && meta[myKey()];
    if (!Object.keys(vals).length){
      // No trackers — the push reports the state; statuses still adopt.
      await adoptTokenStatuses(token, roomData);
      await pushTokenNow();
      await syncStatusMarkersNow();
      return;
    }
    const sheet = sheetTokenValues();
    const toAdopt = {};
    let anyAdopt = false;
    // v531: Structure and Stress arbitrate like HP/Heat — the room
    // payload carries them too (roomData.structure / .stress), so the
    // same per-value two-agree rule applies.
    for (const k of ['hp', 'heat', 'overshield', 'structure', 'stress']){
      if (typeof vals[k] !== 'number' || vals[k] === sheet[k]) continue;
      const roomV = roomData && typeof roomData[k] === 'number' ? roomData[k] : undefined;
      // Room == sheet -> the sheet is the published state, the token is
      // stale: leave the sheet (the push below writes it to the token).
      // Otherwise (room == token, room missing, or three-way) -> the
      // token is live: adopt it.
      if (roomV !== undefined && roomV === sheet[k]) continue;
      toAdopt[k] = vals[k];
      anyAdopt = true;
    }
    if (anyAdopt){
      applyingToken = true;
      try {
        if (typeof toAdopt.hp === 'number') set('mech.hp', Math.max(0, Math.min(toAdopt.hp, get('mech.hpMax') || toAdopt.hp)));
        if (typeof toAdopt.heat === 'number') set('mech.heat', Math.max(0, Math.min(toAdopt.heat, get('mech.heatMax') || toAdopt.heat)));
        if (typeof toAdopt.overshield === 'number') set('mech.overshield', Math.max(0, toAdopt.overshield));
        if (typeof toAdopt.structure === 'number') set('mech.structure', Math.max(0, Math.min(toAdopt.structure, get('mech.structureMax') || toAdopt.structure)));
        if (typeof toAdopt.stress === 'number') set('mech.stress', Math.max(0, Math.min(toAdopt.stress, get('mech.stressMax') || toAdopt.stress)));
        save(); renderCounters(); renderLists();
        const otLabel = { hp: 'HP', heat: 'Heat', overshield: 'Overshield', structure: 'Structure', stress: 'Stress' };
        const otName = (currentBinding && currentBinding.tokenName) || '—';
        setObrTokenStatus('Токен: ' + otName + ' — принял с токена ' + Object.keys(toAdopt).map(k => otLabel[k] + ' ' + toAdopt[k]).join(', '));
      } finally { applyingToken = false; }
    }
    await adoptTokenStatuses(token, roomData);
    // Push the sheet for the values the token is stale on (room == sheet),
    // and confirm the adopted ones (a no-op for those).
    await pushTokenNow();
    await syncStatusMarkersNow();
  }
  // The binding changed (bound, unbound, or healed by the roster): start
  // or stop the token sync. On bind the tracker is the source of truth.
  async function onBindingMeta(metadata, isInit){
    const b = bindingFrom(metadata);
    const same = b && currentBinding && b.tokenId === currentBinding.tokenId;
    if (!b){
      if (currentBinding){ currentBinding = null; lastTokenValues = null; clearTimeout(tokenTimer); }
      setObrTokenStatus('Токен: не привязан');
      return;
    }
    if (!same || isInit){
      currentBinding = { tokenId: b.tokenId, tokenName: b.tokenName || '' };
      lastTokenValues = null;
      if (isInit){
        await adoptTokenValues(500);
      } else {
        await pushTokenNow();
      }
    }
  }

  // v448: a phone tab that was backgrounded (another tab, minimised
  // browser, locked phone) may have missed room/token changes — the
  // subscriptions do not replay them on resume, and the page is not
  // reloaded, so init does not re-run. Re-sync when the tab becomes
  // visible again, with the same arbitration as on open.
  let lastResyncAt = 0;
  async function resyncOnResume(){
    if (document.hidden) return;
    const now = Date.now();
    if (now - lastResyncAt < 2000) return;
    lastResyncAt = now;
    try {
      const meta = await OBR.room.getMetadata();
      const roomData = meta && meta[myKey()];
      if (roomData && typeof roomData.updatedAt === 'number'){
        const localTs = +(localStorage.getItem(LS_UPDATED_AT) || 0);
        if (roomData.updatedAt > localTs) applyRemote(roomData);
      }
      await adoptTokenValues(300);
    } catch (e){}
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resyncOnResume().catch(() => {});
  });
  window.addEventListener('focus', () => { resyncOnResume().catch(() => {}); });

  // Hook every local mutation through save() — HP taps, status toggles,
  // rest/repair, everything that calls save() pushes to the room.
  const origSave = window.save;
  window.save = function(){
    origSave();
    pushSoon();
    pushTokenSoon();
    // v449: statuses — only schedule the token sync when the shared
    // set the sheet wants changed (the diff inside the sync is the
    // second line of defence; this check avoids an OBR read per save).
    try {
      const want = sharedStatusIdsFromSheet().join(',');
      if (want !== lastStatusSet) syncStatusMarkersSoon();
    } catch (e){}
  };

  // v440: the roster opt-in toggle in the OBR block (Rules tab).
  try {
    const box = document.getElementById('obrRosterToggle');
    if (box) box.addEventListener('change', () => { setRosterOptIn(box.checked).catch(() => {}); });
  } catch (e){}
  // v474: the fullscreen / auto-open toggles in the OBR block (Rules
  // tab) — per-device prefs in localStorage, read by the popover.
  // v548: the animations toggle — same storage, read by background.js.
  try {
    const fs = document.getElementById('obrFullScreenToggle');
    if (fs) fs.addEventListener('change', () => { fullScreenOpt = fs.checked; try { localStorage.setItem(LS_FULLSCREEN, fullScreenOpt ? '1' : '0'); } catch (e){} });
    const ao = document.getElementById('obrAutoOpenToggle');
    if (ao) ao.addEventListener('change', () => { autoOpenOpt = ao.checked; try { localStorage.setItem(LS_AUTOOPEN, autoOpenOpt ? '1' : '0'); } catch (e){} });
    const an = document.getElementById('obrAnimationsToggle');
    if (an) an.addEventListener('change', () => { animationsOpt = an.checked; try { localStorage.setItem(LS_ANIMATIONS, animationsOpt ? '1' : '0'); } catch (e){} });
  } catch (e){}

  OBR.room.onMetadataChange((metadata) => { applyRemote(metadata[myKey()]); onBindingMeta(metadata, false).catch(() => {}); });
  // The Rules tab close button ("← Вернуться в Owlbear") — fullscreen
  // modals have no native close affordance, so the tracker closes itself.
  window.obrCloseTracker = function(){ OBR.modal.close(OBR_MODAL_ID).catch(() => {}); };
  // v441: one room key per CHARACTER (see myKey). The legacy flat key
  // (one per player, v434-v440) is hidden on every open until it is a
  // stub — the tracker now publishes under the character key. First
  // open after the update also migrates the toggle: a room key holding
  // a real character keeps me visible (toggle ON); a default blank
  // sheet (the DM's phantom) is hidden, and a missing key stays hidden
  // until I opt in. A hidden blank is never pulled from.
  let myRoomData = null;
  let legacyData = null;
  try {
    const roomMeta = await OBR.room.getMetadata();
    myRoomData = roomMeta && roomMeta[myKey()];
    legacyData = roomMeta && roomMeta[LEGACY_KEY];
  } catch (e){}
  if (legacyData && typeof legacyData === 'object' && legacyData.visible !== false){
    try { await OBR.room.setMetadata({ [LEGACY_KEY]: { visible: false } }); } catch (e){}
  }
  let storedOptIn = null;
  try { storedOptIn = localStorage.getItem(LS_ROSTER_OPTIN); } catch (e){}
  if (storedOptIn === null){
    rosterOptIn = isRealRosterEntry(myRoomData) || isRealRosterEntry(legacyData);
    try { localStorage.setItem(LS_ROSTER_OPTIN, rosterOptIn ? '1' : '0'); } catch (e){}
    if (!rosterOptIn && myRoomData && typeof myRoomData === 'object' && myRoomData.visible !== false){
      try { await OBR.room.setMetadata({ [myKey()]: { visible: false } }); } catch (e){}
      myRoomData = null;
    }
  } else {
    rosterOptIn = storedOptIn === '1';
  }
  lastRosterKey = myKey();
  applyRosterToggle();
  // v474: read the per-device open prefs (fullscreen ON unless '0',
  // auto-open ON only when '1') and reflect them in the checkboxes.
  // v513: with no stored auto-open value yet, a phone defaults ON.
  try { fullScreenOpt = localStorage.getItem(LS_FULLSCREEN) !== '0'; } catch (e){}
  try {
    const v = localStorage.getItem(LS_AUTOOPEN);
    autoOpenOpt = v !== null ? v === '1' : isPhoneDevice();
  } catch (e){}
  // v574: animations — a stored value wins; with none yet, ON
  // except on phones (OFF there, as before).
  try {
    const v = localStorage.getItem(LS_ANIMATIONS);
    animationsOpt = v !== null ? v === '1' : !isPhoneDevice();
  } catch (e){}
  applyOpenToggles();
  showObrBlock();
  // On open, pull the room state if it is newer than this sheet (another
  // device of mine may hold the freshest numbers); otherwise push local.
  // A plain push-on-open used to clobber the other device's newer numbers.
  // The legacy key counts only when it holds this same character.
  let pulled = false;
  try {
    const localTs = +(localStorage.getItem(LS_UPDATED_AT) || 0);
    let roomData = myRoomData;
    if (legacyData && typeof legacyData.updatedAt === 'number'
        && legacyData.pilot === ((S.pilot && S.pilot.name) || '')
        && legacyData.mech === ((S.mech && S.mech.name) || '')
        && (!roomData || typeof roomData.updatedAt !== 'number' || legacyData.updatedAt > roomData.updatedAt)){
      roomData = legacyData;
    }
    if (roomData && typeof roomData.updatedAt === 'number' && roomData.updatedAt > localTs) {
      pulled = applyRemote(roomData);
    }
  } catch (e){ /* fall through to pushing local */ }
  if (!pulled) setTimeout(pushNow, 1000);
  // v442: Owl Trackers — subscribe to scene changes and start the token
  // sync if this character already has a token bound.
  try { OBR.scene.items.onChange((items) => { onSceneItems(items); }); } catch (e){}
  try {
    const meta = await OBR.room.getMetadata();
    await onBindingMeta(meta, true);
  } catch (e){}
}

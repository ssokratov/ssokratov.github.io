// v427: Owlbear Rodeo sync (prototype) — HP + statuses <-> room metadata.
// Runs ONLY when the page is embedded in Owlbear (OBR.isAvailable). In a
// standalone tab this module does nothing and the tracker works as before.
// The module script is deferred, so the tracker's classic script (S, get,
// set, save, renderCounters, renderLists, STATUS_INFO) is already loaded
// and shares the global scope with this module.
//
// Protocol (room metadata is the transport, Owlbear syncs it — no server):
//   key: 'lancer-tracker/p/<OBR player id>' — one key per player, so two
//   players writing at once cannot wipe each other (same pattern as the
//   Grindstone OBR extension). setMetadata merges keys, it does not
//   replace the whole room metadata.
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
//   v440: the roster is OPT-IN — the tracker publishes my sheet only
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
const BLANK_PILOT = 'Алёша Попович';
// The modal id must match action.html (MODAL_ID) — the close button on the
// Rules tab calls OBR.modal.close with it.
const OBR_MODAL_ID = 'lancer-tracker/modal';

if (OBR.isAvailable) {
  OBR.onReady(() => { initObrSync().catch(() => { setObrStatus(false); }); });
}

// No-op outside Owlbear; initObrSync replaces it with the real closer.
window.obrCloseTracker = function(){};
// v431: no floating badge anymore (it got in the way on phones) — the sync
// status lives in the Owlbear block on the Rules tab (#obrBlock), unhidden
// by the sync module only when embedded in Owlbear.
function setObrStatus(ok, name){
  try {
    const block = document.getElementById('obrBlock');
    const line = document.getElementById('obrStatusLine');
    if (!block || !line) return;
    block.style.display = '';
    line.innerHTML = ok
      ? '<span class="ok">●</span> Owlbear: синк включён' + (name ? ' · ' + escapeHtml(name) : '')
      : '<span class="bad">●</span> Owlbear: нет связи';
  } catch (e){ /* status must never break the tracker */ }
}
function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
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
      setObrStatus(true, myName);
    } catch (e){ setObrStatus(false, myName); }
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
      setObrStatus(true, myName);
      return true;
    } finally { applyingRemote = false; }
  }

  // Hook every local mutation through save() — HP taps, status toggles,
  // rest/repair, everything that calls save() pushes to the room.
  const origSave = window.save;
  window.save = function(){ origSave(); pushSoon(); };

  // v440: the roster opt-in toggle in the OBR block (Rules tab).
  try {
    const box = document.getElementById('obrRosterToggle');
    if (box) box.addEventListener('change', () => { setRosterOptIn(box.checked).catch(() => {}); });
  } catch (e){}

  OBR.room.onMetadataChange((metadata) => { applyRemote(metadata[myKey()]); });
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
  setObrStatus(true, myName);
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
}

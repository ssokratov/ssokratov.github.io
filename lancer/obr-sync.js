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
//              updatedAt, updatedBy } — the party roster in action.html
//              reads the same payload, so it grows with the tracker.
//   local -> room: save() is wrapped — every mutation (HP tap, status
//   toggle, ...) pushes, debounced 300ms for hold-to-repeat.
//   room -> local: onMetadataChange applies a payload for my key when it
//   is newer and not my own write; while applying, the push is suppressed
//   (applyingRemote), so no echo loop. Last writer wins.
//   on open the phone pushes its local sheet (the sheet in front of the
//   player is the truth at open); live edits after that sync both ways.
import OBR from 'https://esm.sh/@owlbear-rodeo/sdk';

const OBR_META_PREFIX = 'lancer-tracker/p/';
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
  const myKey = OBR_META_PREFIX + me;
  let lastAppliedAt = 0;
  let applyingRemote = false;
  let pushTimer = null;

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
      pilot: (S.pilot && S.pilot.name) || '', mech: (S.mech && S.mech.name) || '',
      playerName: myName, updatedAt: Date.now(), updatedBy: me
    };
  }
  function pushSoon(){
    if (applyingRemote) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(pushNow, 300);
  }
  async function pushNow(){
    try {
      await OBR.room.setMetadata({ [myKey]: payload() });
      setObrStatus(true, myName);
    } catch (e){ setObrStatus(false, myName); }
  }
  function applyRemote(data){
    if (!data || data.updatedBy === me) return;
    if (typeof data.updatedAt === 'number' && data.updatedAt <= lastAppliedAt) return;
    lastAppliedAt = data.updatedAt || Date.now();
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
      setObrStatus(true, myName);
    } finally { applyingRemote = false; }
  }

  // Hook every local mutation through save() — HP taps, status toggles,
  // rest/repair, everything that calls save() pushes to the room.
  const origSave = window.save;
  window.save = function(){ origSave(); pushSoon(); };

  OBR.room.onMetadataChange((metadata) => { applyRemote(metadata[myKey]); });
  // The Rules tab close button ("← Вернуться в Owlbear") — fullscreen
  // modals have no native close affordance, so the tracker closes itself.
  window.obrCloseTracker = function(){ OBR.modal.close(OBR_MODAL_ID).catch(() => {}); };
  setObrStatus(true, myName);
  // The sheet in front of the player is the truth at open.
  setTimeout(pushNow, 1000);
}

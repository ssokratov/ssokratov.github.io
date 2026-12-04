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
//   payload: { hp, maxHp, structure, overshield, statuses[], pilot, mech,
//              playerName, updatedAt, updatedBy }
//   local -> room: save() is wrapped — every mutation (HP tap, status
//   toggle, ...) pushes, debounced 300ms for hold-to-repeat.
//   room -> local: onMetadataChange applies a payload for my key when it
//   is newer and not my own write; while applying, the push is suppressed
//   (applyingRemote), so no echo loop. Last writer wins.
//   on open the phone pushes its local sheet (the sheet in front of the
//   player is the truth at open); live edits after that sync both ways.
import OBR from 'https://esm.sh/@owlbear-rodeo/sdk';

const OBR_META_PREFIX = 'lancer-tracker/p/';

if (OBR.isAvailable) {
  OBR.onReady(() => { initObrSync().catch(() => { setBadge(false); }); });
}

let obrBadge = null;
function setBadge(ok, name){
  try {
    if (!obrBadge){
      obrBadge = document.createElement('div');
      obrBadge.id = 'obrSyncBadge';
      obrBadge.style.cssText = 'position:fixed;right:8px;bottom:72px;z-index:9999;font:700 11px Roboto,sans-serif;padding:4px 8px;border-radius:20px;background:rgba(23,28,36,.85);border:1px solid #2c3542;pointer-events:none;';
      document.body.appendChild(obrBadge);
    }
    obrBadge.innerHTML = ok
      ? '<span style="color:#51cf66">●</span> OBR synced' + (name ? ' · ' + escapeHtml(name) : '')
      : '<span style="color:#ff6b6b">●</span> OBR offline';
  } catch (e){ /* badge must never break the tracker */ }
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
      structure: get('mech.structure'), overshield: get('mech.overshield') || 0,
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
      setBadge(true, myName);
    } catch (e){ setBadge(false, myName); }
  }
  function applyRemote(data){
    if (!data || data.updatedBy === me) return;
    if (typeof data.updatedAt === 'number' && data.updatedAt <= lastAppliedAt) return;
    lastAppliedAt = data.updatedAt || Date.now();
    applyingRemote = true;
    try {
      if (typeof data.hp === 'number') set('mech.hp', Math.max(0, data.hp));
      if (typeof data.structure === 'number') set('mech.structure', data.structure);
      if (typeof data.overshield === 'number') set('mech.overshield', Math.max(0, data.overshield));
      if (Array.isArray(data.statuses)) S.statuses = data.statuses.filter(n => STATUS_INFO[n]);
      save(); renderCounters(); renderLists();
      setBadge(true, myName);
    } finally { applyingRemote = false; }
  }

  // Hook every local mutation through save() — HP taps, status toggles,
  // rest/repair, everything that calls save() pushes to the room.
  const origSave = window.save;
  window.save = function(){ origSave(); pushSoon(); };

  OBR.room.onMetadataChange((metadata) => { applyRemote(metadata[myKey]); });
  setBadge(true, myName);
  // The sheet in front of the player is the truth at open.
  setTimeout(pushNow, 1000);
}

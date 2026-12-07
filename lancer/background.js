// v446: room-level bridge — token -> room metadata, so the Owl Trackers
// sync works even when no tracker window is open anywhere.
//
// The problem: the token->tracker bridge lives in the tracker page
// (obr-sync.js). When the tracker is closed on every device, a DM edit
// on a token lands in the token metadata only — the room payload (and
// the roster, and any tracker opened later) still holds the old numbers,
// and the tracker on open then overwrites the token with those old
// numbers (it is the source of truth on open). This background page runs
// as long as the room is open (manifest background_url) and keeps the
// room payloads in step with the bound tokens, so a tracker opened later
// pulls the fresh numbers instead of overwriting them.
//
// One-way only: token -> room. The tracker still owns the other
// direction (sheet -> token) and the room -> sheet pull. This page never
// writes the token and never creates or revives a payload: a binding
// without a visible payload is skipped, and only the five combat
// numbers (HP, Heat, Overshield, Structure, Stress — v531, so the
// token repairs the payload for Structure/Stress too) and the 13
// shared statuses are merged, clamped to the payload's own maxima. Every client in the room
// runs its own copy; each pass compares before writing, so the first
// write makes the others no-ops.
import OBR from 'https://esm.sh/@owlbear-rodeo/sdk';

const OT_KEY = 'com.owl-trackers/trackers';
const OT_NAME_MAP = { 'hp': 'hp', 'heat': 'heat', 'overshield': 'overshield', 'structure': 'structure', 'stress': 'stress' };
const PAYLOAD_PREFIX = 'lancer-tracker/p/';
const BIND_PREFIX = 'lancer-tracker/bind/';
// v449: Lancer statuses — the same marker read as obr-sync.js. A status
// is a marker item (layer ATTACHMENT, attachedTo the token), not token
// metadata; only the 13 shared statuses bridge, by name.
const LS_MARKER_NS = 'com.ruslan-sh.lancer-statuses/marker';
const LS_STATUS_ORDER = ['Lock On','Impaired','Shredded','Prone','Engaged','Exposed','Hidden','Invisible','Immobilized','Jammed','Slowed','Stunned','Shut Down'];
const LS_STATUS_BY_NAME = { 'Lock On':'lock-on','Impaired':'impaired','Shredded':'shredded','Prone':'prone','Engaged':'engaged','Exposed':'exposed','Hidden':'hidden','Invisible':'invisible','Immobilized':'immobilized','Jammed':'jammed','Slowed':'slowed','Stunned':'stunned','Shut Down':'shut-down' };
const LS_STATUS_BY_ID = {};
for (const _lsn of Object.keys(LS_STATUS_BY_NAME)) LS_STATUS_BY_ID[LS_STATUS_BY_NAME[_lsn]] = _lsn;
const LS_CUSTOM_ID_RE = /^custom:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function lsStatusIdsFrom(items, tokenId){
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

let lastSeenAt = 0;
let syncTimer = null;
const bgLastMarkerSet = new Map(); // v450: per-token marker baseline for the status bridge
const myWriter = 'bg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

function stamp(){
  const t = Math.max(Date.now(), lastSeenAt + 1);
  lastSeenAt = t;
  return t;
}
function log(msg){
  try { console.log('[lancer-bg] ' + msg); } catch (e){}
}

// Same flat read as obr-sync.js (v445): the variant is a string on the
// tracker object, value/max are top-level fields.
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

// One bridge pass: read the room bindings + payloads and the scene
// items, and write any token values that differ into their payloads.
async function bridgeOnce(){
  let meta;
  let items;
  try {
    meta = await OBR.room.getMetadata();
    items = await OBR.scene.items.getItems();
  } catch (e){ return; }
  if (!meta) return;
  // Seed the Lamport clock from the newest payload seen, so a bridge
  // write is never older than the payload it replaces.
  for (const key of Object.keys(meta)){
    const d = meta[key];
    if (key.startsWith(PAYLOAD_PREFIX) && d && typeof d.updatedAt === 'number') lastSeenAt = Math.max(lastSeenAt, d.updatedAt);
  }
  const updates = {};
  const statusLogs = {};
  for (const key of Object.keys(meta)){
    if (!key.startsWith(BIND_PREFIX)) continue;
    const b = meta[key];
    if (!b || typeof b !== 'object' || !b.tokenId) continue;
    // The payload key is the binding key with bind/ swapped for p/.
    const pkey = PAYLOAD_PREFIX + key.slice(BIND_PREFIX.length);
    const data = meta[pkey];
    if (!data || typeof data !== 'object' || data.visible === false) continue;
    let token = null;
    if (b.tokenId) token = (items || []).find(it => it && it.id === b.tokenId) || null;
    if (!token && b.tokenName){
      const byName = (items || []).filter(it => it && it.type === 'IMAGE' && it.name === b.tokenName);
      if (byName.length === 1) token = byName[0];
    }
    if (!token) continue;
    const vals = otValuesFrom(token);
    // Clamp to the payload's own maxima (the sheet owns them).
    const next = {};
    let any = false;
    if (typeof vals.hp === 'number' && vals.hp !== data.hp){
      next.hp = typeof data.maxHp === 'number' ? Math.max(0, Math.min(vals.hp, data.maxHp)) : Math.max(0, vals.hp);
      any = true;
    }
    if (typeof vals.heat === 'number' && vals.heat !== data.heat){
      next.heat = typeof data.heatMax === 'number' ? Math.max(0, Math.min(vals.heat, data.heatMax)) : Math.max(0, vals.heat);
      any = true;
    }
    if (typeof vals.overshield === 'number' && vals.overshield !== data.overshield){
      next.overshield = Math.max(0, vals.overshield);
      any = true;
    }
    // v531: Structure and Stress bridge like HP/Heat — the token is
    // now their second source of truth, so a stale payload re-stamp
    // cannot keep the roster showing old numbers.
    if (typeof vals.structure === 'number' && vals.structure !== data.structure){
      next.structure = typeof data.maxStructure === 'number' ? Math.max(0, Math.min(vals.structure, data.maxStructure)) : Math.max(0, vals.structure);
      any = true;
    }
    if (typeof vals.stress === 'number' && vals.stress !== data.stress){
      next.stress = typeof data.maxStress === 'number' ? Math.max(0, Math.min(vals.stress, data.maxStress)) : Math.max(0, vals.stress);
      any = true;
    }
    // v449/v450: statuses — the token's marker statuses (shared only)
    // into the payload's statuses array; the payload's extras (Danger
    // Zone, Down and Out, Burn) are kept, the token's customs are
    // ignored. v450: bridge only CHANGES against a per-token baseline.
    // The old absolute take wiped the payload's statuses whenever the
    // token had no markers — e.g. the marker sync had not run yet —
    // which is why the roster lost its statuses. A missing marker only
    // means "removed" when the token HAD it last time; on first sight
    // of a token only additions are bridged, never removals.
    const tokenShared = lsStatusIdsFrom(items, token.id).filter(id => LS_STATUS_BY_ID[id]).map(id => LS_STATUS_BY_ID[id]);
    const payloadStatuses = Array.isArray(data.statuses) ? data.statuses : [];
    const payloadExtras = payloadStatuses.filter(n => !LS_STATUS_BY_NAME[n]);
    const payloadShared = payloadStatuses.filter(n => LS_STATUS_BY_NAME[n]);
    const baselineStr = bgLastMarkerSet.get(pkey);
    const baseline = baselineStr ? new Set(baselineStr.split(',').filter(Boolean)) : null;
    const current = new Set(tokenShared);
    let added, removed;
    if (!baseline){
      added = tokenShared.filter(n => !payloadShared.includes(n));
      removed = [];
    } else {
      added = tokenShared.filter(n => !baseline.has(n));
      removed = [...baseline].filter(n => !current.has(n));
    }
    bgLastMarkerSet.set(pkey, tokenShared.slice().sort().join(','));
    const newShared = LS_STATUS_ORDER.filter(n => (payloadShared.includes(n) || added.includes(n)) && !removed.includes(n));
    const nextStatuses = payloadExtras.concat(newShared);
    if (payloadStatuses.slice().sort().join(',') !== nextStatuses.slice().sort().join(',')){
      next.statuses = nextStatuses;
      any = true;
      statusLogs[pkey] = newShared.join(', ') || 'нет';
    }
    if (!any) continue;
    updates[pkey] = { ...data, ...next, updatedAt: stamp(), writer: myWriter };
  }
  const keys = Object.keys(updates);
  if (!keys.length) return;
  try {
    await OBR.room.setMetadata(updates);
    log('bridged ' + keys.map(k => {
      const u = updates[k];
      return (u.pilot || u.callsign || '?') + ' HP ' + u.hp + ' / Heat ' + u.heat + ' / Overshield ' + u.overshield + ' / Structure ' + u.structure + ' / Stress ' + u.stress + (statusLogs[k] ? ' / статусы: ' + statusLogs[k] : '');
    }).join('; '));
  } catch (e){}
}

function bridgeSoon(){
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => { bridgeOnce().catch(() => {}); }, 300);
}

OBR.onReady(async () => {
  try {
    OBR.scene.items.onChange(() => { bridgeSoon(); });
    OBR.room.onMetadataChange(() => { bridgeSoon(); });
    await bridgeOnce(); // the token may already be ahead of the room
    // A slow scene load may leave the first pass with no items yet.
    setTimeout(() => { bridgeOnce().catch(() => {}); }, 5000);
    log('background bridge running, writer ' + myWriter);
  } catch (e){ log('failed to start'); }
});

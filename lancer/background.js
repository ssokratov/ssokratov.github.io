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
  // v548/v556: status animations — watch for tokens that newly gained
  // a lock-on or shredded marker (this pass already fetched the scene
  // items).
  watchStatusMarkers(items);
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

// v548: Lock On animation (local items — OBR.scene.local).
//
// When a token newly gains a lock-on, shredded or exposed marker,
// draw the effect on THIS player's screen only. Lock On: 4 lines
// converge on the token from the four sides, a 4-corner frame and a
// big LOCK ON appear above it. Shredded (v556): 3 parallel tapered
// claw slashes rake diagonally across the token from one side, then 3
// more from the other side, crossing the first set, and a big SHREDDED
// appears above it. Exposed (v559, reworked v560/v561): a whole
// 8-point shield over the token takes two hits — it swells, cracks
// appear, then it shatters into 8 irregular shards that fly outward
// and rotate counter-clockwise — and a big EXPOSED appears above it.
// Everything fades out after ~3.0s. Local items are
// temporary and visible only to the current user, so there are no
// scene writes, no duplicates across clients, no network sync — and
// the update loop runs at local speed.
//
// Trigger: the bridge pass already fetches the scene items; the watcher
// compares the lock-on markers against the set from the last pass.
// Markers already present when the room loads are seeded without
// animating; a marker removed and re-applied animates again. Works no
// matter who applied the status (tracker, the DM's extension, re-apply).
//
// The loop is setInterval, not requestAnimationFrame: the background
// page may be hidden, and rAF does not fire for hidden pages, while
// timers still run (throttled at worst). The animation is driven by
// elapsed time, so a throttled loop only makes it choppier, never stuck;
// a hard timeout deletes the items regardless. Bright green, greener
// and brighter than the Lock On status teal (#0b7285).
//
// v549: the text never appeared — two causes, both in the Text item
// shape (read from the SDK 3.1.0 sources, not the docs): (1) the
// TextBuilder defaults TextContent.type to "RICH", and Owlbear renders
// richText when type is RICH — plainText('LOCK ON') alone left the
// default EMPTY rich paragraph on screen, so the text must be built
// with .textType('PLAIN'); (2) the text style lives at item.text.style,
// not item.style, so the fade wrote opacity into a field that does not
// exist. The text role now writes d.text.style directly. The text sits
// right of the top line, just above the top-right corner, appearing
// together with the corners.
// v550: the viewport edges were wrong on his phone — the left line
// came from the edge, the top one from far away but not the edge, and
// the bottom/right ones started almost at the token (so they were
// nearly invisible). The viewport math (position + width/height) does
// not line up with scene coordinates the way I assumed — most likely
// getWidth/getHeight are not in scene units. Dropped entirely: the
// lines now start at the edges of the SCENE itself (the map image
// bounds on the MAP layer), which are unambiguous scene coordinates
// and the same for every player regardless of zoom or pan.
// v556: Shredded animation — 6 tapered claw slashes (Path triangles,
// wide at the entry, pointed at the exit) in two crossing sets of 3,
// drawn in with a 0.08s stagger, 0.15s per slash; the second set
// starts at 0.45s; SHREDDED pops in at 0.45s with the 2nd set (v562); fade 2.3–3.0s, total
// 3.0s. Same trigger pattern as Lock On — the watcher tracks both
// statuses and fires each effect when its marker newly appears.
// v557: Shredded is bright steel gray #c8d2dc now (was red #ff453a),
// the same colour as the Shredded status badge; the 3 slashes in a
// set draw together (no stagger); the first set starts at the
// top-right corner, the second at the top-left. Lock On's badge is
// bright green #00ff88, matching its animation (was teal #0b7285).
const LOCKON_FX_COLOR = '#00ff88';
const LOCKON_FX_TEXT_STROKE = '#063b22';
const SHREDDED_FX_COLOR = '#c8d2dc';
const SHREDDED_FX_TEXT_STROKE = '#39424e';
// v559: Exposed animation — a shield over the token that shatters
// into shards, then a big EXPOSED above it. v561: the colour is a
// solid burnt orange #c2410c now (the flame orange #ff7a00 was too
// garish), the same colour as the Exposed status badge.
const EXPOSED_FX_COLOR = '#c2410c';
const EXPOSED_FX_TEXT_STROKE = '#7c2d12';
const LS_ANIMATIONS = 'lancer-tracker/animations';
const bgLockOnSet = new Set(); // tokenIds with a lock-on marker, last pass
const bgShreddedSet = new Set(); // tokenIds with a shredded marker, last pass
const bgExposedSet = new Set(); // tokenIds with an exposed marker, last pass
let bgMarkersSeeded = false;
const activeLockOnFx = new Map(); // tokenId -> { ids, timer, kill }
const activeShreddedFx = new Map(); // tokenId -> { ids, timer, kill }
const activeExposedFx = new Map(); // tokenId -> { ids, timer, kill }
let fxSdkPromise = null;

function animationsEnabled(){
  try { return localStorage.getItem(LS_ANIMATIONS) === '1'; } catch (e){ return false; }
}
function getFxSdk(){
  if (!fxSdkPromise){
    fxSdkPromise = import('https://esm.sh/@owlbear-rodeo/sdk').then(
      m => (m && m.buildLine && m.buildText && m.buildPath ? m : null),
      () => null
    );
  }
  return fxSdkPromise;
}
function watchStatusMarkers(items){
  try {
    const nowLockOn = new Set(), nowShredded = new Set(), nowExposed = new Set();
    for (const it of items || []){
      if (!it || it.type !== 'IMAGE' || it.layer !== 'ATTACHMENT' || !it.attachedTo) continue;
      const m = it.metadata && it.metadata[LS_MARKER_NS];
      if (!m || typeof m !== 'object') continue;
      if (m.statusId === 'lock-on') nowLockOn.add(it.attachedTo);
      else if (m.statusId === 'shredded') nowShredded.add(it.attachedTo);
      else if (m.statusId === 'exposed') nowExposed.add(it.attachedTo);
    }
    if (!bgMarkersSeeded){
      bgMarkersSeeded = true;
      for (const id of nowLockOn) bgLockOnSet.add(id);
      for (const id of nowShredded) bgShreddedSet.add(id);
      for (const id of nowExposed) bgExposedSet.add(id);
      return;
    }
    for (const id of nowLockOn){
      if (!bgLockOnSet.has(id)){ bgLockOnSet.add(id); playLockOnFx(id); }
    }
    for (const id of nowShredded){
      if (!bgShreddedSet.has(id)){ bgShreddedSet.add(id); playShreddedFx(id); }
    }
    for (const id of nowExposed){
      if (!bgExposedSet.has(id)){ bgExposedSet.add(id); playExposedFx(id); }
    }
    for (const id of [...bgLockOnSet]) if (!nowLockOn.has(id)) bgLockOnSet.delete(id);
    for (const id of [...bgShreddedSet]) if (!nowShredded.has(id)) bgShreddedSet.delete(id);
    for (const id of [...bgExposedSet]) if (!nowExposed.has(id)) bgExposedSet.delete(id);
  } catch (e){}
}
function stopLockOnFx(tokenId){
  const cur = activeLockOnFx.get(tokenId);
  if (!cur) return;
  activeLockOnFx.delete(tokenId);
  try { if (cur.timer) clearInterval(cur.timer); } catch (e){}
  try { if (cur.kill) clearTimeout(cur.kill); } catch (e){}
  try {
    if (cur.ids && cur.ids.length && OBR.scene && OBR.scene.local) OBR.scene.local.deleteItems(cur.ids).catch(() => {});
  } catch (e){}
}
async function playLockOnFx(tokenId){
  stopLockOnFx(tokenId);
  // v561 (race fix, same in all three effects): register a pending
  // state BEFORE the async setup, so a second invocation's stop can
  // find us and we can detect being superseded instead of orphaning
  // our items (the v560 Exposed bug: a whole shield stayed behind).
  const pending = { ids: [], timer: 0, kill: 0 };
  activeLockOnFx.set(tokenId, pending);
  try {
    if (!animationsEnabled()) return;
    if (!OBR.scene || !OBR.scene.local || !OBR.scene.local.addItems) return;
    const sdk = await getFxSdk();
    if (!sdk) return;
    const rb = await OBR.scene.items.getItemBounds([tokenId]);
    const b = Array.isArray(rb) ? rb[0] : rb;
    if (!b || !b.center || typeof b.width !== 'number' || typeof b.height !== 'number' || !b.min || !b.max) return;
    const cx = b.center.x, cy = b.center.y;
    const size = Math.min(b.width, b.height);
    if (!(size > 0)) return;
    const minX = b.min.x, minY = b.min.y, maxX = b.max.x, maxY = b.max.y;
    const lw = Math.max(3, size * 0.035); // line width, scales with the token
    const reach = size * 1.8; // fallback if the scene has no map image
    const gap = size * 0.07; // corners sit this far outside the token
    const arm = size * 0.22; // corner bracket arm length
    // v550: the lines start at the edges of the SCENE (the map image
    // bounds on the MAP layer) — unambiguous scene coordinates, the same
    // for every player regardless of zoom or pan. All four share the
    // same 0.5s + easing, so they arrive at the token simultaneously
    // even though the distances differ. A scene with no map image falls
    // back to 1.8 token sizes out.
    let mapBounds = null;
    try {
      const mapItems = await OBR.scene.items.getItems((item) => item && item.layer === 'MAP' && item.type === 'IMAGE');
      if (mapItems && mapItems.length){
        const mb = await OBR.scene.items.getItemBounds(mapItems.map(it => it.id));
        const m = Array.isArray(mb) ? mb[0] : mb;
        if (m && m.min && m.max && typeof m.width === 'number' && typeof m.height === 'number' && m.width > 0 && m.height > 0) mapBounds = m;
      }
    } catch (e){}
    const items = [];
    const roleById = new Map();
    const addRole = (item, role) => { items.push(item); roleById.set(item.id, role); };
    // 4 converging lines: outer end on the map edge, inner end travels
    // to the token edge.
    // v552: while the line rotates, its outer end stays ON the map edge
    // — it is the intersection of the ray from the token centre (in the
    // line's current direction) with the map rectangle, so the end
    // slides along the boundary ("гладит край карты"), around corners
    // included. Returns null when there is no map or the ray cannot hit
    // it (token outside the map); the caller then falls back to the
    // fixed outer point.
    const rayMapEdge = (dx, dy) => {
      if (!mapBounds) return null;
      let t = Infinity;
      if (dx > 0) t = Math.min(t, (mapBounds.max.x - cx) / dx);
      else if (dx < 0) t = Math.min(t, (mapBounds.min.x - cx) / dx);
      if (dy > 0) t = Math.min(t, (mapBounds.max.y - cy) / dy);
      else if (dy < 0) t = Math.min(t, (mapBounds.min.y - cy) / dy);
      if (!isFinite(t) || t <= 0) return null;
      return { x: cx + t * dx, y: cy + t * dy };
    };
    const dirs = mapBounds ? [
      { sx: cx, sy: mapBounds.min.y, ex: cx, ey: minY },
      { sx: cx, sy: mapBounds.max.y, ex: cx, ey: maxY },
      { sx: mapBounds.min.x, sy: cy, ex: minX, ey: cy },
      { sx: mapBounds.max.x, sy: cy, ex: maxX, ey: cy },
    ] : [
      { sx: cx, sy: minY - reach, ex: cx, ey: minY },
      { sx: cx, sy: maxY + reach, ex: cx, ey: maxY },
      { sx: minX - reach, sy: cy, ex: minX, ey: cy },
      { sx: maxX + reach, sy: cy, ex: maxX, ey: cy },
    ];
    // v555: the effect lives on the ATTACHMENT layer, not DRAWING.
    // DRAWING sits above the map and grid but BELOW all images by
    // design (the docs call it a marker on a physical table — tokens
    // sit on top of it), which is why the lines and text rendered
    // under the tokens. ATTACHMENT is the effects layer directly
    // above CHARACTER, so the effect now draws over the tokens — and
    // still under the fog, like the tokens themselves.
    for (const d of dirs){
      addRole(sdk.buildLine().startPosition({ x: d.sx, y: d.sy }).endPosition({ x: d.sx, y: d.sy }).strokeColor(LOCKON_FX_COLOR).strokeWidth(lw).strokeOpacity(1).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'line', sx: d.sx, sy: d.sy, ex: d.ex, ey: d.ey });
    }
    // 4 corner brackets, 2 line segments each.
    const segs = [
      [{ x: minX - gap - arm, y: minY - gap }, { x: minX - gap, y: minY - gap }],
      [{ x: minX - gap, y: minY - gap - arm }, { x: minX - gap, y: minY - gap }],
      [{ x: maxX + gap, y: minY - gap }, { x: maxX + gap + arm, y: minY - gap }],
      [{ x: maxX + gap, y: minY - gap - arm }, { x: maxX + gap, y: minY - gap }],
      [{ x: minX - gap - arm, y: maxY + gap }, { x: minX - gap, y: maxY + gap }],
      [{ x: minX - gap, y: maxY + gap }, { x: minX - gap, y: maxY + gap + arm }],
      [{ x: maxX + gap, y: maxY + gap }, { x: maxX + gap + arm, y: maxY + gap }],
      [{ x: maxX + gap, y: maxY + gap }, { x: maxX + gap, y: maxY + gap + arm }],
    ];
    for (const [a, c] of segs){
      addRole(sdk.buildLine().startPosition({ x: a.x, y: a.y }).endPosition({ x: c.x, y: c.y }).strokeColor(LOCKON_FX_COLOR).strokeWidth(lw).strokeOpacity(0).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'fade' });
    }
    // Big LOCK ON above the token, right of the top line and just above
    // the top-right corner (v549). textType('PLAIN') is required — the
    // builder defaults the content type to RICH, and plainText alone
    // renders the default empty rich paragraph (v549).
    const fs = Math.max(28, Math.round(size * 0.32));
    const tw = fs * 4.6, th = fs * 1.5;
    addRole(sdk.buildText().plainText('LOCK ON').textType('PLAIN').fontSize(fs).fontWeight(700).textAlign('LEFT').textAlignVertical('MIDDLE').width(tw).height(th).fillColor(LOCKON_FX_COLOR).fillOpacity(0).strokeColor(LOCKON_FX_TEXT_STROKE).strokeWidth(Math.max(2, fs * 0.06)).strokeOpacity(0).position({ x: cx + size * 0.06, y: minY - gap - arm - size * 0.06 - th }).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'text' });
    await OBR.scene.local.addItems(items);
    if (activeLockOnFx.get(tokenId) !== pending){
      // Superseded while setting up — delete our items, don't leave an orphan.
      OBR.scene.local.deleteItems(items.map(it => it.id)).catch(() => {});
      return;
    }
    const state = { ids: items.map(it => it.id), timer: 0, kill: 0 };
    activeLockOnFx.set(tokenId, state);
    const start = performance.now();
    const easeOut = u => 1 - Math.pow(1 - u, 3);
    // v554: the tail was only a touch slower than the tip (-10°/s vs
    // -12.5°/s), so the skew stayed invisible and the lines still
    // looked perpendicular. The tail is now much slower (-5°/s): it
    // lags 3° at convergence and 22.5° by the end (3.0s), so the four
    // lines form a clear pinwheel around the token (they miss the
    // centre by ~29 units at the end for a 150-unit token).
    const LOCKON_FX_START = Math.PI / 36; // +5°
    const LOCKON_FX_CONVERGE = 0.4; // seconds to converge
    const LOCKON_FX_RATE_IN = -LOCKON_FX_START / LOCKON_FX_CONVERGE; // -12.5°/s, 0° exactly at convergence
    const LOCKON_FX_RATE_OUT = -Math.PI / 36; // -5°/s, much slower than the tip
    const fadeOut = t => t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.7);
    const pop = t => t < LOCKON_FX_CONVERGE ? 0 : fadeOut(t);
    const rotX = (x, y, a) => cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a);
    const rotY = (x, y, a) => cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a);
    const setOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (!s) continue; if (typeof s.strokeOpacity === 'number') s.strokeOpacity = o; if (typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object'){ if (typeof st.strokeOpacity === 'number') st.strokeOpacity = o; if (typeof st.fillOpacity === 'number') st.fillOpacity = o; }
    };
    const tick = () => {
      if (activeLockOnFx.get(tokenId) !== state) return;
      const t = (performance.now() - start) / 1000;
      if (t >= 3.0){ stopLockOnFx(tokenId); return; }
      const k = easeOut(Math.min(1, t / LOCKON_FX_CONVERGE));
      const angIn = LOCKON_FX_START + LOCKON_FX_RATE_IN * t;
      const angOut = LOCKON_FX_START + LOCKON_FX_RATE_OUT * t;
      const fo = pop(t);
      OBR.scene.local.updateItems(items, (drafts) => {
        for (const d of drafts){
          const r = roleById.get(d.id);
          if (!r) continue;
          if (r.kind === 'line'){
            // v553: the inner end is the token-edge point rotated by the
            // faster tip angle; the outer end is where the slower tail
            // ray meets the map edge.
            const ex0 = rotX(r.ex, r.ey, angIn), ey0 = rotY(r.ex, r.ey, angIn);
            const bdx = r.sx - cx, bdy = r.sy - cy;
            const blen = Math.hypot(bdx, bdy) || 1;
            const ux = bdx / blen, uy = bdy / blen;
            const rdx = ux * Math.cos(angOut) - uy * Math.sin(angOut);
            const rdy = ux * Math.sin(angOut) + uy * Math.cos(angOut);
            const edge = rayMapEdge(rdx, rdy);
            const ox = edge ? edge.x : rotX(r.sx, r.sy, angOut);
            const oy = edge ? edge.y : rotY(r.sx, r.sy, angOut);
            d.startPosition = { x: ox, y: oy };
            d.endPosition = { x: ox + (ex0 - ox) * k, y: oy + (ey0 - oy) * k };
            setOp(d, fadeOut(t));
          } else if (r.kind === 'text'){
            // v549: a TEXT item's style lives at item.text.style, not item.style.
            if (d.text && d.text.style){ d.text.style.fillOpacity = fo; d.text.style.strokeOpacity = fo; }
          } else {
            setOp(d, fo);
          }
        }
      }).catch(() => {});
    };
    state.timer = setInterval(tick, 50);
    state.kill = setTimeout(() => stopLockOnFx(tokenId), 3200);
    tick();
  } catch (e){ log('lock-on fx failed: ' + (e && e.message ? e.message : e)); }
}

// v556: Shredded animation — 6 tapered claw slashes in two crossing
// sets of 3, then a big SHREDDED above the token. Each slash is a Path
// triangle: wide at the entry edge, pointed at the exit — it draws in
// from the entry to the exit in 0.15s; the second set (the other
// diagonal) starts at 0.45s. The text pops in instantly at 0.45s with the 2nd set (v562),
// like LOCK ON. Fade 2.3–3.0s, total 3.0s. Same local-items pattern
// as Lock On: no scene writes, per-user, setInterval 50ms, hard
// delete at 3.2s.
// v557: the 3 slashes in a set draw together now (no 0.08s stagger);
// the first set starts at the top-right corner, the second at the
// top-left; colour is bright steel gray #c8d2dc.
// v558: the SHREDDED text is centred above the token (textAlign
// CENTER, box centred on cx) instead of sitting top-right like LOCK ON.
function stopShreddedFx(tokenId){
  const cur = activeShreddedFx.get(tokenId);
  if (!cur) return;
  activeShreddedFx.delete(tokenId);
  try { if (cur.timer) clearInterval(cur.timer); } catch (e){}
  try { if (cur.kill) clearTimeout(cur.kill); } catch (e){}
  try {
    if (cur.ids && cur.ids.length && OBR.scene && OBR.scene.local) OBR.scene.local.deleteItems(cur.ids).catch(() => {});
  } catch (e){}
}
async function playShreddedFx(tokenId){
  stopShreddedFx(tokenId);
  // v561 (race fix, same in all three effects): register a pending
  // state BEFORE the async setup — see playLockOnFx.
  const pending = { ids: [], timer: 0, kill: 0 };
  activeShreddedFx.set(tokenId, pending);
  try {
    if (!animationsEnabled()) return;
    if (!OBR.scene || !OBR.scene.local || !OBR.scene.local.addItems) return;
    const sdk = await getFxSdk();
    if (!sdk) return;
    const rb = await OBR.scene.items.getItemBounds([tokenId]);
    const b = Array.isArray(rb) ? rb[0] : rb;
    if (!b || !b.center || typeof b.width !== 'number' || typeof b.height !== 'number' || !b.min || !b.max) return;
    const cx = b.center.x, cy = b.center.y;
    const size = Math.min(b.width, b.height);
    if (!(size > 0)) return;
    const minY = b.min.y;
    const gap = size * 0.07, arm = size * 0.22; // text sits where LOCK ON sits
    // Two crossing diagonals (v557): d1 top-right -> bottom-left, d2
    // top-left -> bottom-right (scene y grows downward). Each slash is
    // 1.5 token sizes long, centred on the token, offset perpendicular
    // by -0.17/0/+0.17 of the token size. All three slashes in a set
    // draw together.
    const SQ = Math.SQRT1_2;
    const dirs = [
      { dx: -SQ, dy: SQ, px: -SQ, py: -SQ, t0: 0 },
      { dx: SQ, dy: SQ, px: -SQ, py: SQ, t0: 0.45 },
    ];
    const L = size * 1.5, halfW = size * 0.04;
    const items = [];
    const roleById = new Map();
    const addRole = (item, role) => { items.push(item); roleById.set(item.id, role); };
    for (const d of dirs){
      for (let i = -1; i <= 1; i++){
        const o = i * size * 0.17;
        const ax = cx - d.dx * L / 2 + d.px * o, ay = cy - d.dy * L / 2 + d.py * o;
        const bx = cx + d.dx * L / 2 + d.px * o, by = cy + d.dy * L / 2 + d.py * o;
        const t0 = d.t0; // v557: the 3 slashes in a set draw together
        // Path commands are [MOVE, x, y] / [LINE, x, y] / [CLOSE] —
        // raw numbers (0/1/5) rather than the SDK Command enum.
        addRole(sdk.buildPath().commands([[0, ax + d.px * halfW, ay + d.py * halfW], [1, ax - d.px * halfW, ay - d.py * halfW], [1, ax, ay], [5]]).fillRule('nonzero').fillColor(SHREDDED_FX_COLOR).fillOpacity(1).strokeColor(SHREDDED_FX_COLOR).strokeOpacity(0).strokeWidth(0).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'slash', ax, ay, bx, by, px: d.px, py: d.py, t0 });
      }
    }
    const fs = Math.max(28, Math.round(size * 0.32));
    const tw = fs * 5.3, th = fs * 1.5;
    addRole(sdk.buildText().plainText('SHREDDED').textType('PLAIN').fontSize(fs).fontWeight(700).textAlign('CENTER').textAlignVertical('MIDDLE').width(tw).height(th).fillColor(SHREDDED_FX_COLOR).fillOpacity(0).strokeColor(SHREDDED_FX_TEXT_STROKE).strokeWidth(Math.max(2, fs * 0.06)).strokeOpacity(0).position({ x: cx - tw / 2, y: minY - gap - arm - size * 0.06 - th }).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'text' });
    await OBR.scene.local.addItems(items);
    if (activeShreddedFx.get(tokenId) !== pending){
      // Superseded while setting up — delete our items, don't leave an orphan.
      OBR.scene.local.deleteItems(items.map(it => it.id)).catch(() => {});
      return;
    }
    const state = { ids: items.map(it => it.id), timer: 0, kill: 0 };
    activeShreddedFx.set(tokenId, state);
    const start = performance.now();
    const easeOut = u => 1 - Math.pow(1 - u, 3);
    const fadeOut = t => t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.7);
    const pop = t => t < 0.45 ? 0 : fadeOut(t); // v562: the text appears with the 2nd slash set, not after it
    const setOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (!s) continue; if (typeof s.strokeOpacity === 'number') s.strokeOpacity = o; if (typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object'){ if (typeof st.strokeOpacity === 'number') st.strokeOpacity = o; if (typeof st.fillOpacity === 'number') st.fillOpacity = o; }
    };
    const tick = () => {
      if (activeShreddedFx.get(tokenId) !== state) return;
      const t = (performance.now() - start) / 1000;
      if (t >= 3.0){ stopShreddedFx(tokenId); return; }
      const fo = fadeOut(t);
      OBR.scene.local.updateItems(items, (drafts) => {
        for (const d of drafts){
          const r = roleById.get(d.id);
          if (!r) continue;
          if (r.kind === 'slash'){
            // The slash draws in from its entry edge: the tip advances
            // from A to B over 0.15s; the triangle is wide at A and
            // pointed at the moving tip.
            const p = easeOut(Math.min(1, Math.max(0, (t - r.t0) / 0.15)));
            const tx = r.ax + (r.bx - r.ax) * p, ty = r.ay + (r.by - r.ay) * p;
            d.commands = [[0, r.ax + r.px * halfW, r.ay + r.py * halfW], [1, r.ax - r.px * halfW, r.ay - r.py * halfW], [1, tx, ty], [5]];
            setOp(d, fo);
          } else if (r.kind === 'text'){
            if (d.text && d.text.style){ d.text.style.fillOpacity = pop(t); d.text.style.strokeOpacity = pop(t); }
          }
        }
      }).catch(() => {});
    };
    state.timer = setInterval(tick, 50);
    state.kill = setTimeout(() => stopShreddedFx(tokenId), 3200);
    tick();
  } catch (e){ log('shredded fx failed: ' + (e && e.message ? e.message : e)); }
}

// v559: Exposed animation — a shield drawn over the token shatters
// into shards that fly apart, spin and dissolve, then a big EXPOSED
// appears centred above the token. Timing: shield fades in 0–0.3s,
// EXPOSED pops in after the shatter, fade 2.3–3.0s, total 3.0s.
// Same local-items pattern as the other effects: no scene writes,
// per-user, setInterval 50ms, hard delete at 3.2s.
// v560: the shield is ONE whole path until the shatter (no cracks at
// first), then it swaps for 5 irregular shards — jagged cracks from
// an off-centre point to the 5 vertices, uneven sizes (30/23/14/18/
// 15%) — and all of them rotate counter-clockwise while flying
// outward from the centre. The v559 4-equal-quarters version looked
// flat and showed its seams from the start.
// v561: two hits and a rounder shield. The shield is an 8-point
// heater shape now (peaked top, bulging sides, bottom point); hit 1
// (0.35s) swells it briefly and the cracks appear; hit 2 (0.9s)
// swells it again and it shatters at the peak (1.0s) into 8 uneven
// shards (5–25% of the shield) that drift longer (until 2.0s).
// EXPOSED pops in at 1.2s. The colour is a solid burnt orange
// #c2410c now (the flame orange was too garish). Also fixed the
// v560 orphan bug: two overlapping invocations could leave a whole
// shield frozen behind the shards — the state is now registered
// before the async setup, and a superseded invocation deletes its
// own items instead of orphaning them (same fix in Lock On/Shredded).
function stopExposedFx(tokenId){
  const cur = activeExposedFx.get(tokenId);
  if (!cur) return;
  activeExposedFx.delete(tokenId);
  try { if (cur.timer) clearInterval(cur.timer); } catch (e){}
  try { if (cur.kill) clearTimeout(cur.kill); } catch (e){}
  try {
    if (cur.ids && cur.ids.length && OBR.scene && OBR.scene.local) OBR.scene.local.deleteItems(cur.ids).catch(() => {});
  } catch (e){}
}
async function playExposedFx(tokenId){
  stopExposedFx(tokenId);
  // v561: register a pending state BEFORE the async setup (see the
  // function comment — this is the orphan-shield fix).
  const pending = { ids: [], timer: 0, kill: 0 };
  activeExposedFx.set(tokenId, pending);
  try {
    if (!animationsEnabled()) return;
    if (!OBR.scene || !OBR.scene.local || !OBR.scene.local.addItems) return;
    const sdk = await getFxSdk();
    if (!sdk) return;
    const rb = await OBR.scene.items.getItemBounds([tokenId]);
    const b = Array.isArray(rb) ? rb[0] : rb;
    if (!b || !b.center || typeof b.width !== 'number' || typeof b.height !== 'number' || !b.min || !b.max) return;
    const cx = b.center.x, cy = b.center.y;
    const size = Math.min(b.width, b.height);
    if (!(size > 0)) return;
    const minY = b.min.y;
    const gap = size * 0.07, arm = size * 0.22; // text sits where LOCK ON sits
    // Shield: an 8-point heater shield, rounder and more interesting
    // than the v560 pentagon — a peaked top edge, sides bulging out
    // then tapering to a bottom point. Slightly larger than the token.
    // At first it is drawn as ONE whole path, so there are no cracks
    // at all. At the shatter (1.0s) it is swapped for 8 irregular
    // shards: the shield is split by jagged cracks from a shifted
    // centre point to its 8 vertices, each crack kinking sideways, so
    // the pieces have uneven angles and sizes (5–25% of the shield,
    // verified numerically — the smallest is a real chip, not a sliver).
    const P = (x, y) => ({ x: cx + x, y: cy + y });
    const V = [
      P(-0.55 * size, -0.45 * size), P(0, -0.58 * size),
      P(0.55 * size, -0.45 * size), P(0.58 * size, -0.08 * size),
      P(0.40 * size, 0.28 * size), P(0, 0.62 * size),
      P(-0.40 * size, 0.28 * size), P(-0.58 * size, -0.08 * size),
    ];
    const C = { x: cx - size * 0.08, y: cy + size * 0.08 }; // crack centre, shifted so some shards are smaller
    // Kinked cracks: each crack runs from C to a vertex, kinking
    // sideways part-way (fraction f, perpendicular offset o, in token
    // sizes). The same kink point is shared by both neighbouring
    // shards, so the pieces tile the shield exactly.
    const kinks = V.map((v, i) => {
      const f = [0.55, 0.62, 0.50, 0.58, 0.65, 0.52, 0.60, 0.56][i], o = [0.06, -0.08, 0.05, -0.07, 0.04, -0.06, 0.08, -0.05][i] * size;
      const dx = v.x - C.x, dy = v.y - C.y, L = Math.hypot(dx, dy) || 1;
      return { x: C.x + f * dx - (dy / L) * o, y: C.y + f * dy + (dx / L) * o };
    });
    const shards = V.map((v, i) => ({
      pts: [v, V[(i + 1) % 8], kinks[(i + 1) % 8], C, kinks[i]],
      spin: [-0.3, -0.45, -0.25, -0.4, -0.35, -0.5, -0.28, -0.42][i], // all negative: counter-clockwise on screen (y grows down)
    }));
    // The crack lines: one stroke-only path holding all 8 kinked
    // polylines (vertex -> kink -> centre). It fades in after the
    // first hit and vanishes at the shatter.
    const crackLines = V.map((v, i) => [v, kinks[i], C]);
    const items = [];
    const roleById = new Map();
    const addRole = (item, role) => { items.push(item); roleById.set(item.id, role); };
    const scalePt = (p, s) => ({ x: cx + (p.x - cx) * s, y: cy + (p.y - cy) * s });
    const pathCmds = pts => {
      const cmds = [[0, pts[0].x, pts[0].y]];
      for (let i = 1; i < pts.length; i++) cmds.push([1, pts[i].x, pts[i].y]);
      cmds.push([5]);
      return cmds;
    };
    const crackCmds = (sc) => {
      const cmds = [];
      for (const line of crackLines) line.forEach((p, j) => { const s = scalePt(p, sc); cmds.push([j === 0 ? 0 : 1, s.x, s.y]); });
      return cmds;
    };
    // The whole shield first (bottom), cracks above it, shards above that.
    // v562: keep their ids — at the shatter they are hard-deleted, not
    // just hidden by opacity (in v561 they stayed visible after the break).
    const shieldItem = sdk.buildPath().commands(pathCmds(V)).fillRule('nonzero').fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_TEXT_STROKE).strokeOpacity(0).strokeWidth(Math.max(2, size * 0.02)).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build();
    const cracksItem = sdk.buildPath().commands(crackCmds(1)).fillRule('nonzero').fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_TEXT_STROKE).strokeOpacity(0).strokeWidth(Math.max(2, size * 0.015)).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build();
    const shieldIds = [shieldItem.id, cracksItem.id];
    addRole(shieldItem, { kind: 'shield' });
    addRole(cracksItem, { kind: 'cracks' });
    for (const s of shards){
      const ccx = s.pts.reduce((a, p) => a + p.x, 0) / s.pts.length;
      const ccy = s.pts.reduce((a, p) => a + p.y, 0) / s.pts.length;
      const dl = Math.hypot(ccx - cx, ccy - cy) || 1;
      addRole(sdk.buildPath().commands(pathCmds(s.pts)).fillRule('nonzero').fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_TEXT_STROKE).strokeOpacity(0).strokeWidth(Math.max(2, size * 0.02)).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'shard', pts: s.pts, ccx, ccy, dx: (ccx - cx) / dl, dy: (ccy - cy) / dl, spin: s.spin });
    }
    const fs = Math.max(28, Math.round(size * 0.32));
    const tw = fs * 4.6, th = fs * 1.5;
    addRole(sdk.buildText().plainText('EXPOSED').textType('PLAIN').fontSize(fs).fontWeight(700).textAlign('CENTER').textAlignVertical('MIDDLE').width(tw).height(th).fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_TEXT_STROKE).strokeWidth(Math.max(2, fs * 0.06)).strokeOpacity(0).position({ x: cx - tw / 2, y: minY - gap - arm - size * 0.06 - th }).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'text' });
    await OBR.scene.local.addItems(items);
    if (activeExposedFx.get(tokenId) !== pending){
      // Superseded while setting up — delete our items, don't leave an orphan.
      OBR.scene.local.deleteItems(items.map(it => it.id)).catch(() => {});
      return;
    }
    const state = { ids: items.map(it => it.id), timer: 0, kill: 0 };
    activeExposedFx.set(tokenId, state);
    let shieldRemoved = false; // v562: the shield+cracks are deleted at the shatter, not just hidden
    const start = performance.now();
    const easeOut = u => 1 - Math.pow(1 - u, 3);
    const fadeOut = t => t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.7);
    const pop = t => t < 1.2 ? 0 : fadeOut(t);
    const setOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (!s) continue; if (typeof s.strokeOpacity === 'number') s.strokeOpacity = o; if (typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object'){ if (typeof st.strokeOpacity === 'number') st.strokeOpacity = o; if (typeof st.fillOpacity === 'number') st.fillOpacity = o; }
    };
    // Stroke-only opacity (the cracks path must keep fillOpacity 0).
    const setStrokeOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (s && typeof s.strokeOpacity === 'number') s.strokeOpacity = o; } }
      else if (st && typeof st === 'object' && typeof st.strokeOpacity === 'number') st.strokeOpacity = o;
    };
    // Impact pulse: a quick swell and back. Hit 1 at 0.35s (full
    // up-down over 0.25s); hit 2 rises from 0.9s to the shatter at 1.0s.
    const pulse = (t, t0, dur) => { const u = (t - t0) / dur; if (u <= 0 || u >= 1) return 0; return Math.sin(Math.PI * u); };
    const tick = () => {
      if (activeExposedFx.get(tokenId) !== state) return;
      const t = (performance.now() - start) / 1000;
      if (t >= 3.0){ stopExposedFx(tokenId); return; }
      const appear = easeOut(Math.min(1, t / 0.3));
      const sc = 1 + 0.08 * pulse(t, 0.35, 0.25) + 0.08 * pulse(t, 0.9, 0.2);
      const q = easeOut(Math.min(1, Math.max(0, (t - 1.0) / 1.0)));
      const fo = fadeOut(t);
      const crackOp = t < 0.5 ? 0 : t < 1.0 ? Math.min(1, (t - 0.5) / 0.1) : 0;
      if (t >= 1.0 && !shieldRemoved){
        shieldRemoved = true;
        // v562: hard-delete the whole shield and the cracks at the
        // shatter. Hiding them by opacity alone left them visible
        // after the break in v561 — deletion does not depend on the
        // opacity path at all. Drop them from the update list too,
        // so later ticks don't touch deleted items.
        OBR.scene.local.deleteItems(shieldIds).catch(() => {});
        for (let i = items.length - 1; i >= 0; i--) if (shieldIds.includes(items[i].id)) items.splice(i, 1);
        for (const id of shieldIds) roleById.delete(id);
      }
      OBR.scene.local.updateItems(items, (drafts) => {
        for (const d of drafts){
          const r = roleById.get(d.id);
          if (!r) continue;
          if (r.kind === 'shield'){
            // Whole until the shatter, swelling with each hit.
            d.commands = pathCmds(V.map(p => scalePt(p, sc)));
            setOp(d, appear * (t < 1.0 ? 1 : 0));
          } else if (r.kind === 'cracks'){
            // Appear after the first hit, gone at the shatter.
            d.commands = crackCmds(sc);
            setStrokeOp(d, crackOp);
          } else if (r.kind === 'shard'){
            // Invisible until the shatter; then rotate around the own
            // centroid (all spins negative = counter-clockwise on
            // screen) and drift outward from the centre, dissolving.
            // Scaled by the hit pulse too, so the swap at 1.0s is seamless.
            const a = r.spin * q, co = Math.cos(a), si = Math.sin(a);
            const ox = r.dx * q * size * 0.45, oy = r.dy * q * size * 0.45;
            const scx = cx + (r.ccx - cx) * sc, scy = cy + (r.ccy - cy) * sc;
            const cmds = [];
            r.pts.forEach((p, i) => {
              const sp = scalePt(p, sc);
              const rx = scx + (sp.x - scx) * co - (sp.y - scy) * si + ox;
              const ry = scy + (sp.x - scx) * si + (sp.y - scy) * co + oy;
              cmds.push([i === 0 ? 0 : 1, rx, ry]);
            });
            cmds.push([5]);
            d.commands = cmds;
            setOp(d, (t < 1.0 ? 0 : (1 - q)) * fo);
          } else if (r.kind === 'text'){
            if (d.text && d.text.style){ d.text.style.fillOpacity = pop(t); d.text.style.strokeOpacity = pop(t); }
          }
        }
      }).catch(() => {});
    };
    state.timer = setInterval(tick, 50);
    state.kill = setTimeout(() => stopExposedFx(tokenId), 3200);
    tick();
  } catch (e){ log('exposed fx failed: ' + (e && e.message ? e.message : e)); }
}

OBR.onReady(async () => {
  try {
    OBR.scene.items.onChange(() => { bridgeSoon(); });
    OBR.room.onMetadataChange(() => { bridgeSoon(); });
    await bridgeOnce(); // the token may already be ahead of the room
    // A slow scene load may leave the first pass with no items yet.
    setTimeout(() => { bridgeOnce().catch(() => {}); }, 5000);
    // v557: poll the marker watcher — the scene onChange path can miss
    // a marker application (animations were seen firing only when the
    // roster popover was open, i.e. only when something else triggered
    // a bridge pass), so re-run the watcher every 2s on a light
    // filtered read. The watcher is idempotent: it only fires for
    // markers that newly appeared since the last pass.
    setInterval(() => {
      try {
        OBR.scene.items.getItems((item) => item && item.type === 'IMAGE' && item.layer === 'ATTACHMENT').then((items) => { watchStatusMarkers(items); }).catch(() => {});
      } catch (e){}
    }, 2000);
    log('background bridge running, writer ' + myWriter);
  } catch (e){ log('failed to start'); }
});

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
// appears above it. Exposed (v563): a round yellow shield over the
// token, cut into 8 triangular wedges by sun-ray cracks (as in the
// icon); the rays rotate and the centre aperture opens, exposing the
// token — and a big EXPOSED appears above it.
// v565: the rays are a pinwheel, as in the icon — they meet the
// centre at an angle (inner wedge edges skewed -45°), not radially.
// v566: the rotation is an iris — the outer ends stay put, only
// the inner ends rotate, clockwise (+30°), as the aperture opens.
// v568: the outer ends move too, counter-clockwise (-30°), while
// the inner ends rotate clockwise — the two ends scissor apart.
// v569: INVERTED — the yellow is the centre disc now, and the
// triangles have no fill (only the ray strokes show, and the token
// shows through them). The centre disc opens to 0.30, not 0.45.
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
// v563: the effect is the Shredded icon come alive — a heater shield
// (the icon's own shape) fades in; on the 1st hit a zigzag crack
// appears in it, on the 2nd hit (0.45s) it breaks in half along the
// crack and the two halves fall down and fade by 1.2s.
// v565: the 4 stages are distinct now — shield sits alone until
// 0.6s, 1st hit at 0.6s (crack 0.75s), 2nd hit at 1.2s, break and
// fall at 1.35s.
// v567: each hit has a visible impact — the shield swells +7% and
// jolts in the slash direction (down-left on hit 1, down-right on
// hit 2), peaking when the slashes land.
// v568: the crack pops in instantly at the 1st hit (0.75s), thick
// and near-black, so it reads as the 1st hit's mark.
// v569: the shield is the icon's own shape now — its curved sides
// are real cubic curves (not a straight-line polygon through the
// control points) and it is slightly narrowed (x*0.92). The crack
// is a filled lightning bolt that widens toward the top, as in the
// icon, not a parallel-sided stroked line. The halves are command
// lists (curved side + crack) so they match the shield exactly.
const LOCKON_FX_COLOR = '#00ff88';
const LOCKON_FX_TEXT_STROKE = '#063b22';
const SHREDDED_FX_COLOR = '#c8d2dc';
const SHREDDED_FX_TEXT_STROKE = '#39424e';
// v559: Exposed animation — a round shield over the token that
// opens like a camera lens, then a big EXPOSED above it. v563: the
// colour is yellow #ffd43b now (the burnt orange #c2410c is gone),
// the same colour as the Exposed status badge.
const EXPOSED_FX_COLOR = '#ffd43b';
const EXPOSED_FX_TEXT_STROKE = '#92400e';
const LS_ANIMATIONS = 'lancer-tracker/animations';
// v574: is this a phone? Same logic as obr-sync.js isPhoneDevice —
// userAgentData.mobile (Chromium / Android WebView) or the classic
// UA tokens. pointer:coarse is deliberately NOT used (true for
// tablets too); an iPad reads as a desktop here.
function isPhoneDevice(){
  try {
    if (navigator.userAgentData && navigator.userAgentData.mobile === true) return true;
  } catch (e){}
  try {
    if (/Mobi|iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)) return true;
  } catch (e){}
  return false;
}
const bgLockOnSet = new Set(); // tokenIds with a lock-on marker, last pass
const bgShreddedSet = new Set(); // tokenIds with a shredded marker, last pass
const bgExposedSet = new Set(); // tokenIds with an exposed marker, last pass
let bgMarkersSeeded = false;
const activeLockOnFx = new Map(); // tokenId -> { ids, timer, kill }
const activeShreddedFx = new Map(); // tokenId -> { ids, timer, kill }
const activeExposedFx = new Map(); // tokenId -> { ids, timer, kill }
let fxSdkPromise = null;

// v574: animations are ON by default, except on phones (OFF there,
// as before). A stored value ('1'/'0') wins over the default.
function animationsEnabled(){
  try {
    const v = localStorage.getItem(LS_ANIMATIONS);
    return v !== null ? v === '1' : !isPhoneDevice();
  } catch (e){ return false; }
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
// v563: the effect is the Shredded icon come alive. A heater shield
// (the icon's own shape) fades in over the token; the claws stay.
// On the 1st hit a zigzag crack appears in the shield, as on the
// icon; on the 2nd hit (0.45s) the shield breaks in half along the
// crack and the two halves fall down, drift apart, tip outward and
// fade away by 1.2s. The text pops at 0.45s with the break.
// v565: the 4 stages are now distinct, with the shield sitting
// alone between them — shield fades in 0–0.3s and sits until 0.6s,
// 1st hit at 0.6s (slashes 0.6–0.75s, crack 0.75–0.85s), cracked
// shield sits until 1.2s, 2nd hit at 1.2s (slashes 1.2–1.35s),
// break at 1.35s (shield+crack hard-deleted, halves fall 1.35–
// 2.1s, text pops at 1.35s). In v563/v564 the shield and the 1st
// hit overlapped, so the first three stages blurred together.
// v567: each hit has a visible IMPACT — the shield swells briefly
// (+7%) and jolts in the direction of the slash (down-left on the
// 1st hit, down-right on the 2nd), peaking when the slashes land,
// so the claws are visibly breaking it. The halves inherit the
// impact at the break, so the swap is seamless.
// v569: the shield's sides are the icon's own cubic curves (not a
// straight-line polygon) and it is slightly narrowed (x*0.92); the
// crack is a filled lightning bolt widening toward the top, as in
// the icon. The halves are command lists so they match the shield.
// v568: the crack now pops in INSTANTLY at the 1st hit (0.75s) and
// is thick and near-black, so it unmistakably reads as the 1st
// hit's mark — in v567 it faded in slowly and thin, and the user
// only noticed it at the 2nd hit, right before the break.
// v571: NO crack item anymore — the user saw it render sometimes
// in front of the shield and sometimes behind it, and asked why
// draw it at all: at the 1st hit (0.75s) the shield REALLY splits
// into its two halves, offset apart by a real gap, and the gap IS
// the crack (the token shows through it). The whole shield is
// hard-deleted at the split (0.75s, not at the break), the halves
// appear with the gap and inherit the impact, the gap widens
// slightly until the 2nd hit, and at 1.35s the halves fall as
// before. The bolt constant is gone entirely.
// v573: the fall is longer and farther now (1.45s, 1.2 token sizes
// down) and the halves are hard-deleted when it ends — in v571
// they stopped at 0.5 sizes after 0.75s and sat frozen at the
// bottom while fading, so they must keep falling the whole time
// until they disappear. The SHREDDED and EXPOSED texts sit lower
// now, just above the token — the 0.22 arm that matched LOCK ON's
// height is gone.
// v564: the whole shield stayed visible after the break in v563 —
// hiding it by opacity alone did not work (the same unexplained
// opacity failure as the v561 Exposed shield). At the split the
// shield is now HARD-DELETED via deleteItems and dropped from the
// update list, like the v562 Exposed fix; the opacity hide is kept
// as a belt-and-braces.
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
    const gap = size * 0.07; // v573: the text sits lower now, just above the token (the 0.22 arm that matched LOCK ON is gone)
    // Two crossing diagonals (v557): d1 top-right -> bottom-left, d2
    // top-left -> bottom-right (scene y grows downward). Each slash is
    // 1.5 token sizes long, centred on the token, offset perpendicular
    // by -0.17/0/+0.17 of the token size. All three slashes in a set
    // draw together.
    const SQ = Math.SQRT1_2;
    // v565: the 4 stages must be distinct — the shield sits alone
    // first, then the 1st hit, then the 2nd hit, then the fall.
    // 1st set at 0.6s (after the shield has sat for 0.3s), 2nd set
    // at 1.2s (after the split shield has sat for 0.35s).
    const dirs = [
      { dx: -SQ, dy: SQ, px: -SQ, py: -SQ, t0: 0.6 },
      { dx: SQ, dy: SQ, px: -SQ, py: SQ, t0: 1.2 },
    ];
    const L = size * 1.5, halfW = size * 0.04;
    const items = [];
    const roleById = new Map();
    const addRole = (item, role) => { items.push(item); roleById.set(item.id, role); };
    // v569: the shield as on the Shredded icon — a heater shield with
    // a peaked top and CURVED sides (the icon's own cubic curves, not
    // a straight-line polygon), slightly narrowed (x*0.92). The icon's
    // 64 units map to 2.2 token sizes, so the shield is a touch
    // larger than the token.
    const S = (x, y) => ({ x: cx + x * size, y: cy + y * size });
    const NARROW = 0.92;
    const P = (x, y) => S(x * NARROW, y);
    const SH_TL = P(-0.55, -0.52), SH_PEAK = P(0, -0.65), SH_TR = P(0.55, -0.52);
    const SH_RC1 = P(0.58, 0.07), SH_RC2 = P(0.41, 0.41), SH_BOT = P(0, 0.69);
    const SH_LC1 = P(-0.41, 0.41), SH_LC2 = P(-0.58, 0.07);
    // The shield outline: peaked top (two straight lines), then the
    // icon's cubic curves down each side to the bottom point.
    const shieldCmds = () => [
      [0, SH_TL.x, SH_TL.y],
      [1, SH_PEAK.x, SH_PEAK.y],
      [1, SH_TR.x, SH_TR.y],
      [4, SH_RC1.x, SH_RC1.y, SH_RC2.x, SH_RC2.y, SH_BOT.x, SH_BOT.y],
      [4, SH_LC1.x, SH_LC1.y, SH_LC2.x, SH_LC2.y, SH_TL.x, SH_TL.y],
      [5],
    ];
    // The crack's centreline, as on the icon: a zigzag from near the
    // top peak down to the bottom point. The shield breaks along it.
    // v571: there is no visible crack item anymore — the two halves
    // split along this line and the GAP between them is the crack.
    const CRACK = [P(-0.07, -0.65), P(0.14, -0.34), P(-0.14, -0.07), P(0.17, 0.21), P(-0.07, 0.48), P(0, 0.69)];
    // The two halves the shield breaks into, split along the crack's
    // centreline. Each half is a command list (the curved side is a
    // cubic, the crack is straight lines).
    const halfLCmds = () => {
      const cmds = [[0, SH_TL.x, SH_TL.y], [1, SH_PEAK.x, SH_PEAK.y]];
      for (const p of CRACK) cmds.push([1, p.x, p.y]);
      cmds.push([4, SH_LC1.x, SH_LC1.y, SH_LC2.x, SH_LC2.y, SH_TL.x, SH_TL.y]);
      cmds.push([5]);
      return cmds;
    };
    const halfRCmds = () => {
      const cmds = [[0, SH_PEAK.x, SH_PEAK.y], [1, SH_TR.x, SH_TR.y]];
      cmds.push([4, SH_RC1.x, SH_RC1.y, SH_RC2.x, SH_RC2.y, SH_BOT.x, SH_BOT.y]);
      for (let j = CRACK.length - 2; j >= 0; j--) cmds.push([1, CRACK[j].x, CRACK[j].y]);
      cmds.push([5]);
      return cmds;
    };
    // Centroid of a command list (average of its endpoints) — the
    // pivot a half tips around as it falls.
    const cmdsCentroid = (cmds) => {
      let sx = 0, sy = 0, n = 0;
      for (const c of cmds){
        if (c[0] === 5) continue;
        sx += c[c.length - 2]; sy += c[c.length - 1]; n++;
      }
      return { x: sx / n, y: sy / n };
    };
    // v571: pathCmds is gone with the crack — nothing in this
    // function builds a path from a point list anymore.
    // The shield first (bottom), the halves above it (invisible
    // until the split at 0.75s), then the slashes.
    // v564: keep its id — at the split it is hard-deleted, not just
    // hidden by opacity (in v563 it stayed visible after the break).
    // v571: there is no crack item at all — the split halves ARE the
    // crack, the gap between them.
    const shieldItem = sdk.buildPath().commands(shieldCmds()).fillRule('nonzero').fillColor(SHREDDED_FX_COLOR).fillOpacity(0).strokeColor(SHREDDED_FX_TEXT_STROKE).strokeOpacity(0).strokeWidth(Math.max(2, size * 0.02)).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build();
    const shieldOnlyIds = [shieldItem.id];
    addRole(shieldItem, { kind: 'shield' });
    for (const h of [{ cmds: halfLCmds(), side: -1 }, { cmds: halfRCmds(), side: 1 }]){
      const cc = cmdsCentroid(h.cmds);
      addRole(sdk.buildPath().commands(h.cmds).fillRule('nonzero').fillColor(SHREDDED_FX_COLOR).fillOpacity(0).strokeColor(SHREDDED_FX_TEXT_STROKE).strokeOpacity(0).strokeWidth(Math.max(2, size * 0.02)).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: h.side < 0 ? 'halfL' : 'halfR', cmds: h.cmds, ccx: cc.x, ccy: cc.y, side: h.side });
    }
    // v573: keep the halves' ids — when the fall ends they are
    // hard-deleted, so they never sit frozen at the bottom.
    const halfIds = items.filter(it => { const r = roleById.get(it.id); return r && (r.kind === 'halfL' || r.kind === 'halfR'); }).map(it => it.id);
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
    addRole(sdk.buildText().plainText('SHREDDED').textType('PLAIN').fontSize(fs).fontWeight(700).textAlign('CENTER').textAlignVertical('MIDDLE').width(tw).height(th).fillColor(SHREDDED_FX_COLOR).fillOpacity(0).strokeColor(SHREDDED_FX_TEXT_STROKE).strokeWidth(Math.max(2, fs * 0.06)).strokeOpacity(0).position({ x: cx - tw / 2, y: minY - gap - size * 0.06 - th }).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'text' });
    await OBR.scene.local.addItems(items);
    if (activeShreddedFx.get(tokenId) !== pending){
      // Superseded while setting up — delete our items, don't leave an orphan.
      OBR.scene.local.deleteItems(items.map(it => it.id)).catch(() => {});
      return;
    }
    const state = { ids: items.map(it => it.id), timer: 0, kill: 0 };
    activeShreddedFx.set(tokenId, state);
    let shieldRemoved = false; // v564/v571: the shield is deleted at the split (0.75s), not just hidden
    let halvesRemoved = false; // v573: the halves are deleted when the fall ends (2.8s), not just faded
    const start = performance.now();
    const easeOut = u => 1 - Math.pow(1 - u, 3);
    const fadeOut = t => t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.7);
    const pop = t => t < 1.35 ? 0 : fadeOut(t); // v565: the text appears with the break (1.35s), not with the 2nd set
    const setOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (!s) continue; if (typeof s.strokeOpacity === 'number') s.strokeOpacity = o; if (typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object'){ if (typeof st.strokeOpacity === 'number') st.strokeOpacity = o; if (typeof st.fillOpacity === 'number') st.fillOpacity = o; }
    };
    // v571: setStrokeOp is gone with the crack (it was stroke-only
    // for the old stroked crack line; the filled bolt used setOp).
    // v567: impact — on each hit the shield swells briefly and
    // jolts in the direction of the slash, so the claws are visibly
    // breaking it. Hit 1 peaks at 0.75s (when the 1st set lands and
    // the shield splits), hit 2 peaks at 1.35s (when the 2nd set
    // lands and the halves fall). The halves inherit the impact
    // at the split, so the swap is seamless, and it decays as they fall.
    const pulse = (t, t0, dur) => { const u = (t - t0) / dur; if (u <= 0 || u >= 1) return 0; return Math.sin(Math.PI * u); };
    const xformPt = (p, s, jx, jy) => ({ x: cx + (p.x - cx) * s + jx, y: cy + (p.y - cy) * s + jy });
    // Transform a command list by the impact (scale around the token
    // centre + jolt) and optionally a rotation around (ccx,ccy) by
    // ang plus an offset (ox,oy) — the shield takes the impact only,
    // the halves take impact + fall. A command is [type, ...coords]
    // with coords as x,y pairs (MOVE/LINE: 1 pair, CUBIC: 3 pairs).
    const xformCmds = (cmds, s, jx, jy, ang, ccx, ccy, ox, oy) => {
      const co = Math.cos(ang), si = Math.sin(ang);
      const out = [];
      for (const c of cmds){
        if (c[0] === 5){ out.push([5]); continue; }
        const nc = [c[0]];
        for (let k = 1; k < c.length; k += 2){
          const q = xformPt({ x: c[k], y: c[k+1] }, s, jx, jy);
          const rx = ccx + (q.x - ccx) * co - (q.y - ccy) * si + ox;
          const ry = ccy + (q.x - ccx) * si + (q.y - ccy) * co + oy;
          nc.push(rx, ry);
        }
        out.push(nc);
      }
      return out;
    };
    const tick = () => {
      if (activeShreddedFx.get(tokenId) !== state) return;
      const t = (performance.now() - start) / 1000;
      if (t >= 3.0){ stopShreddedFx(tokenId); return; }
      if (t >= 0.75 && !shieldRemoved){
        shieldRemoved = true;
        // v564/v571: hard-delete the whole shield at the SPLIT
        // (0.75s), when the two halves take its place. Hiding it
        // by opacity alone left it visible after the break in
        // v563 — deletion does not depend on the opacity path at
        // all. Drop it from the update list too, so later ticks
        // don't touch a deleted item.
        OBR.scene.local.deleteItems(shieldOnlyIds).catch(() => {});
        for (let i = items.length - 1; i >= 0; i--) if (shieldOnlyIds.includes(items[i].id)) items.splice(i, 1);
        for (const id of shieldOnlyIds) roleById.delete(id);
      }
      if (t >= 2.8 && !halvesRemoved){
        halvesRemoved = true;
        // v573: hard-delete the halves when the fall ends (2.8s).
        // They are already faded out by then, so the deletion is
        // invisible — and it guarantees they never sit frozen at
        // the bottom while the opacity fade lags (v571).
        OBR.scene.local.deleteItems(halfIds).catch(() => {});
        for (let i = items.length - 1; i >= 0; i--) if (halfIds.includes(items[i].id)) items.splice(i, 1);
        for (const id of halfIds) roleById.delete(id);
      }
      const fo = fadeOut(t);
      const appear = easeOut(Math.min(1, t / 0.3));
      // The impact: a +7% swell and a jolt in the slash direction
      // (down-left on hit 1, down-right on hit 2), peaking when the
      // slashes land.
      const sc = 1 + 0.07 * pulse(t, 0.6, 0.3) + 0.07 * pulse(t, 1.2, 0.3);
      const jolt = 0.05 * size;
      const jx = jolt * (-SQ * pulse(t, 0.6, 0.3) + SQ * pulse(t, 1.2, 0.3));
      const jy = jolt * (SQ * pulse(t, 0.6, 0.3) + SQ * pulse(t, 1.2, 0.3));
      OBR.scene.local.updateItems(items, (drafts) => {
        for (const d of drafts){
          const r = roleById.get(d.id);
          if (!r) continue;
          if (r.kind === 'shield'){
            // The icon's shield, whole until the 1st hit splits it
            // at 0.75s; it swells and jolts with each hit.
            d.commands = xformCmds(shieldCmds(), sc, jx, jy, 0, cx, cy, 0, 0);
            setOp(d, appear * (t < 0.75 ? 1 : 0));
          } else if (r.kind === 'halfL' || r.kind === 'halfR'){
            // v571: invisible until the SPLIT at 0.75s (the 1st hit).
            // From 0.75s the two halves ARE the shield, offset apart
            // by a real gap — the gap is the crack, the token shows
            // through it — and the gap widens slightly until the
            // 2nd hit. At 1.35s the halves fall down (accelerating),
            // drift apart, tip outward a little, and fade.
            // v573: the fall is longer and farther now (1.45s, 1.2
            // token sizes down) and the halves are hard-deleted
            // when it ends — in v571 they stopped at 0.5 sizes
            // after 0.75s and sat frozen at the bottom while
            // fading, so they must keep falling the whole time
            // until they disappear.
            const u = Math.min(1, Math.max(0, (t - 1.35) / 1.45));
            const fall = u * u, ang = r.side * 0.15 * u;
            // The split gap: half of it per side, from 0.03 token
            // sizes at the split to 0.05 by the 2nd hit (ease-out),
            // so the whole gap is 0.06–0.10 token sizes.
            const splitU = t < 0.75 ? 0 : easeOut(Math.min(1, (t - 0.75) / 0.6));
            const splitOff = (0.03 + 0.02 * splitU) * size;
            const ox = r.side * splitOff + r.side * 0.12 * size * u, oy = 1.2 * size * fall;
            // The halves inherit the shield's impact at the split
            // (so the swap is seamless); it decays as they fall.
            const iccx = cx + (r.ccx - cx) * sc + jx, iccy = cy + (r.ccy - cy) * sc + jy;
            d.commands = xformCmds(r.cmds, sc, jx, jy, ang, iccx, iccy, ox, oy);
            setOp(d, (t < 0.75 ? 0 : (1 - u)) * fo);
          } else if (r.kind === 'slash'){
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

// v563: the effect is the Exposed icon come alive — a round yellow
// shield (a camera lens) over the token, cut into 8 triangular
// wedges by sun-ray cracks, as in the icon (exposed.svg: 8 rays at
// 45° from the centre). The disc fades in 0–0.3s, the cracks appear
// 0.4–0.6s, then over 0.6–1.8s the rays rotate counter-clockwise
// (-30°) and the centre aperture (the diaphragm — a small transparent
// hole through which the token shows) opens from 0.08 to 0.45 token
// sizes, exposing the token. EXPOSED pops in at 1.0s. Colour is
// yellow #ffd43b now. Fade 2.3–3.0s, total 3.0s. Same local-items
// pattern as the other effects: no scene writes, per-user,
// setInterval 50ms, hard delete at 3.2s.
// v565: the rays are a pinwheel, as in the icon — each ray meets
// the centre at an angle (the inner edge of every wedge is skewed
// -45° against its outer edge), not straight into it.
// v566: the rotation is an iris now, not a rigid spin — the outer
// ends stay put and only the inner ends rotate, clockwise (+30°),
// while the aperture opens. The old whole-disc rotation (-30°
// counter-clockwise) is gone.
// v569: INVERTED — the yellow is the centre disc now (it opens to
// 0.30, not 0.45), and the triangles have no fill: only the ray
// strokes show, and the token shows through them.
// v570: two-tone — the sectors are yellow again and the centre disc
// is orange, like the rays. The v569 inversion is partly reverted
// (the wedges are filled), the disc stays (now orange).
// v572: the centre disc has NO fill anymore and the wedge outlines
// are gone entirely — the user saw the outlines were not drawn at
// the start (the sectors were separated by slits that already
// looked good) and only appeared during the animation. Now the
// effect is 8 yellow sectors with no outline, separated by thin
// slits (the 1.5° gaps) where the token shows through, and the
// aperture in the middle is a real transparent hole (the wedges'
// inner radius) that opens 0.08 → 0.30. The disc item and the
// circlePts helper are gone; the wedge strokes (crackOp,
// setStrokeOp) are gone too.
// v559–v562: the old design was a heater shield that shattered into
// shards (v559 4 equal shards, v560 5 irregular, v561 two hits with
// 8 shards and burnt orange, v562 hard-delete at the shatter).
// Superseded: the user wants the animations to bring the existing
// icons to life, not invent new shapes.
// v564: stopExposedFx was lost in the v563 rewrite (the splice that
// replaced playExposedFx swallowed it, and the smoke test never
// checked for it) — playExposedFx crashed with ReferenceError on
// every Exposed. It is defined again, mirroring stopShreddedFx.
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
    const gap = size * 0.07; // v573: the text sits lower now, just above the token (the 0.22 arm that matched LOCK ON is gone)
    // The effect: 8 yellow triangular sectors around a transparent
    // centre hole (the diaphragm), as in the icon. The sectors have
    // NO outline (v572) — they are separated only by thin slits
    // (the 1.5° gaps) where the token shows through. Outer radius
    // 0.55 token sizes. The inner radius is the aperture: it starts
    // at 0.08 and opens to 0.30 token sizes (v569: not as wide as
    // the old 0.45), and the token shows through the hole.
    const R = size * 0.55, GAP = Math.PI / 180 * 1.5;
    // v565: the rays meet the centre AT AN ANGLE, as in the icon —
    // each ray's line is offset from the centre (a pinwheel), it
    // does not run straight into it. The inner edge of each wedge
    // is rotated by SKEW (-45°) against its outer edge, so the
    // cracks are slanted and tangent-ish to the aperture.
    // v566: the outer ends stay put — only the inner ends rotate
    // (clockwise, innerRot), like an iris: the blades are pinned
    // at the outer rim and their inner ends swing as the aperture
    // opens. The old whole-disc rotation (rot = -30°) is gone.
    // v568: the outer ends move too now, counter-clockwise
    // (outerRot), while the inner ends rotate clockwise — the two
    // ends scissor apart as the aperture opens.
    const SKEW = -Math.PI / 4;
    const wedgePts = (i, rad, innerRot, outerRot) => {
      const b0 = i * Math.PI / 4 + GAP, b1 = (i + 1) * Math.PI / 4 - GAP;
      const pts = [];
      for (let s = 0; s <= 3; s++){ const a = b0 + SKEW + innerRot + (b1 - b0) * s / 3; pts.push({ x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) }); }
      for (let s = 3; s >= 0; s--){ const a = b0 + outerRot + (b1 - b0) * s / 3; pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }); }
      return pts;
    };
    const pathCmds = pts => {
      const cmds = [[0, pts[0].x, pts[0].y]];
      for (let i = 1; i < pts.length; i++) cmds.push([1, pts[i].x, pts[i].y]);
      cmds.push([5]);
      return cmds;
    };
    // v572: circlePts is gone with the centre disc — the aperture
    // is the hole inside the wedges' inner radius now.
    const items = [];
    const roleById = new Map();
    const addRole = (item, role) => { items.push(item); roleById.set(item.id, role); };
    // The 8 wedges only (v572: no centre disc, no outlines) — the
    // sectors are yellow fill with no stroke, separated by slits.
    for (let i = 0; i < 8; i++){
      addRole(sdk.buildPath().commands(pathCmds(wedgePts(i, size * 0.08, 0, 0))).fillRule('nonzero').fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_COLOR).strokeOpacity(0).strokeWidth(0).strokeDash([]).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'wedge', i });
    }
    const fs = Math.max(28, Math.round(size * 0.32));
    const tw = fs * 4.6, th = fs * 1.5;
    addRole(sdk.buildText().plainText('EXPOSED').textType('PLAIN').fontSize(fs).fontWeight(700).textAlign('CENTER').textAlignVertical('MIDDLE').width(tw).height(th).fillColor(EXPOSED_FX_COLOR).fillOpacity(0).strokeColor(EXPOSED_FX_TEXT_STROKE).strokeWidth(Math.max(2, fs * 0.06)).strokeOpacity(0).position({ x: cx - tw / 2, y: minY - gap - size * 0.06 - th }).layer('ATTACHMENT').locked(true).disableHit(true).build(), { kind: 'text' });
    await OBR.scene.local.addItems(items);
    if (activeExposedFx.get(tokenId) !== pending){
      // Superseded while setting up — delete our items, don't leave an orphan.
      OBR.scene.local.deleteItems(items.map(it => it.id)).catch(() => {});
      return;
    }
    const state = { ids: items.map(it => it.id), timer: 0, kill: 0 };
    activeExposedFx.set(tokenId, state);
    const start = performance.now();
    const easeOut = u => 1 - Math.pow(1 - u, 3);
    const fadeOut = t => t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.7);
    const pop = t => t < 1.0 ? 0 : fadeOut(t);
    const setOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (!s) continue; if (typeof s.strokeOpacity === 'number') s.strokeOpacity = o; if (typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object'){ if (typeof st.strokeOpacity === 'number') st.strokeOpacity = o; if (typeof st.fillOpacity === 'number') st.fillOpacity = o; }
    };
    // Fill-only opacity (v572: the wedge strokes are gone, so
    // there is no stroke-only helper anymore).
    const setFillOp = (draft, o) => {
      const st = draft.style;
      if (Array.isArray(st)){ for (const s of st){ if (s && typeof s.fillOpacity === 'number') s.fillOpacity = o; } }
      else if (st && typeof st === 'object' && typeof st.fillOpacity === 'number') st.fillOpacity = o;
    };
    const tick = () => {
      if (activeExposedFx.get(tokenId) !== state) return;
      const t = (performance.now() - start) / 1000;
      if (t >= 3.0){ stopExposedFx(tokenId); return; }
      const appear = easeOut(Math.min(1, t / 0.3));
      // The inner ends rotate clockwise and the outer ends
      // counter-clockwise, and the aperture (the transparent hole
      // inside the wedges) opens over 0.6–1.8s.
      const open = easeOut(Math.min(1, Math.max(0, (t - 0.6) / 1.2)));
      const innerRot = Math.PI / 6 * open; // +30°, clockwise (y grows down, so a growing angle turns clockwise)
      const outerRot = -Math.PI / 6 * open; // -30°, counter-clockwise — the two ends scissor apart
      const ap = size * (0.08 + (0.30 - 0.08) * open); // v569: the aperture opens to 0.30, not 0.45
      const fo = fadeOut(t);
      OBR.scene.local.updateItems(items, (drafts) => {
        for (const d of drafts){
          const r = roleById.get(d.id);
          if (!r) continue;
          if (r.kind === 'wedge'){
            d.commands = pathCmds(wedgePts(r.i, ap, innerRot, outerRot));
            // v572: yellow fill only, no outline — the sectors are
            // separated by the slits between them.
            setFillOp(d, appear * fo);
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

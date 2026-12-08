// Smoke test for the Lancer tracker. Run: node smoke_test.js
// Extracts the <script> block from index.html, evals it against a DOM stub
// and checks the core flows (defaults, search, frame apply, licenses,
// migration, Limited charges). No browser needed.
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf-8');
const src = html.match(/<script>(.*?)<\/script>/s)[1];
if (!src) throw new Error('no <script> block found in index.html');

function makeEl(id){
  // textContent coerces to string, like a real DOM node
  let _text = '';
  const el = {
    id, value: '', innerHTML: '', style: { setProperty(k, v){ this[k] = v; }, getPropertyValue(k){ return this[k] || ''; } },
    checked: false, dataset: {},
    classList: { _s: new Set(),
      toggle(c, f){ if (f === undefined) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } else if (f) this._s.add(c); else this._s.delete(c); },
      add(c){ this._s.add(c); }, remove(c){ this._s.delete(c); }, contains(c){ return this._s.has(c); } },
    setAttribute(){}, getAttribute(){ return null; }, removeAttribute(){},
    addEventListener(){}, appendChild(){},
    showModal(){ this._open = true; }, close(){ this._open = false; },
    querySelector(){ return null; }, querySelectorAll(){ return []; },
  };
  Object.defineProperty(el, 'textContent', {
    get(){ return _text; },
    set(v){ _text = (v === null || v === undefined) ? '' : String(v); },
  });
  // v212: настоящий <dialog> имеет .open — без него код, проверяющий «диалог уже открыт»,
  // в тесте всегда шёл по ветке «свежее открытие».
  Object.defineProperty(el, 'open', {
    get(){ return !!this._open; },
  });
  return el;
}
function makeStub(store){
  const elements = {};
  const g = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    document: {
      getElementById: id => { if (!elements[id]) elements[id] = makeEl(id); return elements[id]; },
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => makeEl('x'),
      addEventListener(){}, removeEventListener(){},
      visibilityState: 'visible',
      documentElement: { scrollTop: 0 },
      activeElement: null,
    },
    window: {
      addEventListener(){}, removeEventListener(){},
      scrollTo(){}, scrollY: 0,
      confirm: m => { g.confirmCalls.push(m); return true; },
    },
    // v261: история браузера — чтобы проверить присваивание scrollRestoration
    // при старте; pushState/back — no-op, popstate не триггерят
    history: { scrollRestoration: 'auto', pushState(){}, back(){} },
    requestAnimationFrame: () => 0,
    confirmCalls: [],
    confirm: m => { g.confirmCalls.push(m); return true; },
    alert: m => { throw new Error('alert: ' + m); },
  };
  return { elements, g };
}
const EXPOSE = '\n;global.__x={getS:function(){return S;},DB:DB,MOUNT_ALLOWED:MOUNT_ALLOWED,'
  + 'weaponMatches:weaponMatches,systemMatches:systemMatches,'
  + 'showWeaponResults:showWeaponResults,showSystemResults:showSystemResults,sd:sd,'
  + 'addWeaponByIndex:addWeaponByIndex,addSystemByIndex:addSystemByIndex,'
  + 'toggleEdit:toggleEdit,editOn:editOn,EDIT_KEYS:EDIT_KEYS,DEFAULTS:DEFAULTS,migrate:migrate,'
  + 'openSearch:openSearch,closeSearchDlg:closeSearchDlg,searchDlgBack:searchDlgBack,renderSearchResults:renderSearchResults,searchViewOpen:searchViewOpen,searchFrameAll:function(){return searchFrameAll;},fullscreenViewShow:fullscreenViewShow,fullscreenViewHide:fullscreenViewHide,fullscreenViewOpen:fullscreenViewOpen,cbViewOpen:cbViewOpen,pilotGearViewOpen:pilotGearViewOpen,'
  + 'refDlgClosed:refDlgClosed,onDlgPopstate:onDlgPopstate,'
  + 'openSearchDesc:openSearchDesc,closeSearchDesc:closeSearchDesc,rerenderSearch:rerenderSearch,'
  + 'showLicenseResults:showLicenseResults,licenseMatches:licenseMatches,addLicenseByName:addLicenseByName,'
  + 'openCustomWeaponDlg:openCustomWeaponDlg,addCustomWeapon:addCustomWeapon,'
  + 'openCustomSystemDlg:openCustomSystemDlg,addCustomSystem:addCustomSystem,'
  + 'applyFrame:applyFrame,recalcDerived:recalcDerived,toggleLicenseFilter:toggleLicenseFilter,'
  + 'itemAvailable:itemAvailable,frameAvailable:frameAvailable,'
  + 'sysLim:sysLim,sysLeft:sysLeft,weapLim:weapLim,weapLeft:weapLeft,sysSp:sysSp,weapSp:weapSp,'
  + 'sysLimUnknown:sysLimUnknown,weapLimUnknown:weapLimUnknown,limUnknown:limUnknown,'
  + 'weapLoading:weapLoading,weapLoaded:weapLoaded,toggleWeapLoaded:toggleWeapLoaded,'
  + 'WEAPON_PROFILES:WEAPON_PROFILES,weapProfDef:weapProfDef,weapProfIdx:weapProfIdx,weapProfOpt:weapProfOpt,setWeaponProfile:setWeaponProfile,'
  + 'traitsHtml:traitsHtml,'
  + 'delMount:delMount,delWeapon:delWeapon,toggleLang:toggleLang,calcLL:calcLL,delLicense:delLicense,luOpen:function(){return luOpen;},luStepId:function(){return luStepId;},openLevelUp:openLevelUp,closeLevelUp:closeLevelUp,luNext:luNext,luBack:luBack,luVisibleSteps:luVisibleSteps,luBaseLL:function(){return luBaseLL;},luRenderStep:luRenderStep,luSetLicenseRank:luSetLicenseRank,luSetTriggerBonus:luSetTriggerBonus,luSetHase:luSetHase,setTalentRank:setTalentRank,removeCoreBonus:removeCoreBonus,luViewOpen:luViewOpen,'
  + 'weapTags:weapTags,sysTags:sysTags,tagLabel:tagLabel,tagChips:tagChips,showTag:showTag,linkTagTerms:linkTagTerms,tagWordStem:tagWordStem,'
  + 'STATUS_INFO:STATUS_INFO,STATUSES:STATUSES,statusLabel:statusLabel,statusDesc:statusDesc,toggleStatus:toggleStatus,removeStatus:removeStatus,showStatus:showStatus,renderStatusTags:renderStatusTags,renderStatusRef:renderStatusRef,toggleStatusRef:toggleStatusRef,toggleRulesSec:toggleRulesSec,autoGrowNotes:autoGrowNotes,'
  + 'talentRankDesc:talentRankDesc,talentRankDisplay:talentRankDisplay,talentMatches:talentMatches,showTalentResults:showTalentResults,diceFor:diceFor,stepTalentDice:stepTalentDice,talentDiceText:talentDiceText,showDiceDlg:showDiceDlg,showDiceDlgFor:showDiceDlgFor,showDiceDlgByIndex:showDiceDlgByIndex,mechAi:mechAi,'
  + 'addTalentByIndex:addTalentByIndex,fillTalentFromDb:fillTalentFromDb,setTalentRank:setTalentRank,syncNuclearCavalier:syncNuclearCavalier,delRow:delRow,'
  + 'MOUNT_TYPES:MOUNT_TYPES,MOUNT_STYLE:MOUNT_STYLE,'
  + 'step:step,stepSysCharges:stepSysCharges,stepWeapCharges:stepWeapCharges,holdStart:holdStart,holdStop:holdStop,HOLD_INITIAL_MS:HOLD_INITIAL_MS,HOLD_REPEAT_MS:HOLD_REPEAT_MS,'
  + 'fullRepair:fullRepair,applyRest:applyRest,toggleCore:toggleCore,showTab:showTab,swipeTab:swipeTab,swipeOwnsHorizontal:swipeOwnsHorizontal,curTab:function(){return curTab;},tabHist:function(){return tabHist;},renderLists:renderLists,renderCounters:renderCounters,save:save,get:get,set:set,'
  + 'lang:lang,setLang:setLang,applyLang:applyLang,wd:wd,sd:sd,td:td,tagd:tagd,fd:fd,'
  + 'findWeapon:findWeapon,findSystem:findSystem,findTalent:findTalent,frameKey:frameKey,'
  + 'dispVal:dispVal,dispField:dispField,mountCap:mountCap,STR:STR,L:L,'
  + 'frameMatches:frameMatches,showFrameResults:showFrameResults,pickFrame:pickFrame,'
  + 'showFrameDetail:showFrameDetail,frameDetailHtml:frameDetailHtml,frameDetailBack:frameDetailBack,openCurrentFrameDetail:openCurrentFrameDetail,'
  + 'licenseData:licenseData,licenseFrameKey:licenseFrameKey,LICENSE_VIBE:LICENSE_VIBE,FRAME_VIBE:FRAME_VIBE,LICENSE_SOURCE:LICENSE_SOURCE,WALLFLOWER_SRC:WALLFLOWER_SRC,SOLSTICE_SRC:SOLSTICE_SRC,LONG_RIM_SRC:LONG_RIM_SRC,ITEM_SOURCE:ITEM_SOURCE,itemSource:itemSource,licenseVibeFullHtml:licenseVibeFullHtml,licenseRowInfoHtml:licenseRowInfoHtml,frameRowSub:frameRowSub,frameRowFull:frameRowFull,capFirst:capFirst,capRole:capRole,capList:capList,vibeDistRank:vibeDistRank,sortLicenses:sortLicenses,sortFrameKeys:sortFrameKeys,GMS_FRAME_ROLE:GMS_FRAME_ROLE,frameRoleLine:frameRoleLine,frameDispName:frameDispName,'
  + 'showLicenseDetail:showLicenseDetail,licenseDetailHtml:licenseDetailHtml,licenseDetailBack:licenseDetailBack,'
  + 'showRef:showRef,refChip:refChip,grantLabel:grantLabel,MECHANICS_REF:MECHANICS_REF,plural:plural,'
  + 'PILOT_GEAR_DB:PILOT_GEAR_DB,findPilotGear:findPilotGear,openPilotGearPicker:openPilotGearPicker,closePilotGearPicker:closePilotGearPicker,renderPilotGearResults:renderPilotGearResults,addPilotGear:addPilotGear,removePilotEquipment:removePilotEquipment,selectPilotEquipmentLoadout:selectPilotEquipmentLoadout,renderPilotEquipment:renderPilotEquipment,pilotDamageType:pilotDamageType,pilotGearBonusText:pilotGearBonusText,pilotArmorHpBonus:pilotArmorHpBonus,pilotEquipLoading:pilotEquipLoading,pilotEquipLoaded:pilotEquipLoaded,togglePilotEquipLoaded:togglePilotEquipLoaded,'
  + 'highlightNums:highlightNums,setTagDlgDesc:setTagDlgDesc,grantKindLabel:grantKindLabel,'
  + 'grantsOf:grantsOf,grantsChipsHtml:grantsChipsHtml,grantItemLabel:grantItemLabel,actionLabel:actionLabel,actionSource:actionSource,licenseDispName:licenseDispName,itemDispName:itemDispName,TALENT_GRANTS:TALENT_GRANTS,labWithUnique:labWithUnique,actionTypeLabel:actionTypeLabel,isFreeAction:isFreeAction,isQuickTech:isQuickTech,isInvadeOption:isInvadeOption,actionTypeIcon:actionTypeIcon,isFullAction:isFullAction,isFullTech:isFullTech,profStopTag:profStopTag,profDescSection:profDescSection,noUnique:noUnique,isUniqueTags:isUniqueTags,'
  + 'frameLabel:frameLabel,'
  + 'descBox:descBox,editDesc:editDesc,openDesc:openDesc,closeDesc:closeDesc,renderDescBoxes:renderDescBoxes,toggleSysCard:toggleSysCard,toggleWeapCard:toggleWeapCard,togglePilotEquipCard:togglePilotEquipCard,'
  + 'openSys:function(){return [...openSys];},openWeap:function(){return [...openWeap];},openPilotEquip:function(){return [...openPilotEquip];},'
  + 'loadOpenState:loadOpenState,persistOpenState:persistOpenState,UI_STATE_KEY:UI_STATE_KEY,seenDmg:function(){return {...seenDmg};},KEY:KEY,addPilotGear:addPilotGear,renderPilotEquipment:renderPilotEquipment,'
  + 'frameAvailable:frameAvailable,toggleLicenseFilter:toggleLicenseFilter,'
  + 'showDamageRoll:showDamageRoll,closeDamageRollDlg:closeDamageRollDlg,dmgRollRows:dmgRollRows,toggleDmgRow:toggleDmgRow,toggleDmgStatus:toggleDmgStatus,showDestroyedRepair:showDestroyedRepair,repairDestroyed:repairDestroyed,openDestroyDlg:openDestroyDlg,closeDestroyDlg:closeDestroyDlg,destroyListHtml:destroyListHtml,destroyMountWeapons:destroyMountWeapons,destroySystem:destroySystem,showStatRef:showStatRef,'
  + 'TRIGGERS:TRIGGERS,findTrigger:findTrigger,trigDisp:trigDisp,trigDesc:trigDesc,showTriggerHelp:showTriggerHelp,showTriggerHelpByIdx:showTriggerHelpByIdx,triggerMatches:triggerMatches,'
  + 'showTriggerResults:showTriggerResults,addTriggerByName:addTriggerByName,'
  + 'CORE_BONUSES:CORE_BONUSES,CORP_NAMES:CORP_NAMES,findCoreBonus:findCoreBonus,corpRanks:corpRanks,coreBonusSlots:coreBonusSlots,coreBonusAllowed:coreBonusAllowed,addCoreBonusByIdx:addCoreBonusByIdx,removeCoreBonus:removeCoreBonus,renderCoreBonuses:renderCoreBonuses,openCoreBonusPicker:openCoreBonusPicker,closeCoreBonusPicker:closeCoreBonusPicker,ACTIONS_REF:ACTIONS_REF,actionGranted:actionGranted,renderMyActions:renderMyActions,STANDARD_ACTIONS:STANDARD_ACTIONS,renderStdActions:renderStdActions,showStdAction:showStdAction,toggleRef:toggleRef,renderProfileList:renderProfileList,deleteLocalProfile:deleteLocalProfile,deleteDriveProfile:deleteDriveProfile,profileCatalog:function(){return profileCatalog;},persistProfileCatalog:persistProfileCatalog,setDriveStatus:setDriveStatus,shake:shake,cpFlash:cpFlash,PRESETS:PRESETS,isFreshPilot:isFreshPilot,maybeOpenStart:maybeOpenStart,openStart:openStart,closeStart:closeStart,startViewOpen:startViewOpen,renderStart:renderStart,applyPreset:applyPreset,applyBlank:applyBlank,weapRow:weapRow,completeness:completeness,updateCompleteness:updateCompleteness,readyMsgText:readyMsgText,startConfirmReplace:startConfirmReplace};';
const dbSrc = fs.readFileSync(path.join(__dirname, 'db.js'), 'utf-8');
const pgSrc = fs.readFileSync(path.join(__dirname, 'pilot_gear_db.js'), 'utf-8');
function runEval(store){
  const stub = makeStub(store);
  Object.assign(global, stub.g);
  eval('var navigator = {}; // shadows Node 21+ getter-only global navigator\n' + dbSrc + '\n' + pgSrc + '\n' + src + EXPOSE);
  return { elements: stub.elements, g: stub.g, X: global.__x, S: global.__x.getS(), DB: global.__x.DB };
}

// PHASE 0: Heat before Stress in the resources card
const resIdx = html.indexOf('class="res-top"');
const heatIdx = html.indexOf('🔥', resIdx);
const stressIdx = html.indexOf('⚡', resIdx);
if (!(heatIdx > 0 && stressIdx > 0 && heatIdx < stressIdx)) throw new Error('0: Heat must come before Stress in the resources card');

// PHASE A: fresh-load defaults
let r = runEval({});
let elA = r.elements, gA = r.g, X = r.X, S = r.S, DB = r.DB;
if (X.calcLL() !== 0) throw new Error('A: fresh LL should be 0 (no licenses)');
if (S.mech.frame !== 'Everest') throw new Error('A: fresh frame should be Everest');
if (S.mounts.length !== 3 || S.mounts[0].type !== 'Main' || S.mounts[1].type !== 'Flex' || S.mounts[2].type !== 'Heavy') throw new Error('A: default mounts should be Main/Flex/Heavy');
if (S.systems.length !== 0) throw new Error('A: the blank sheet must have no systems (v328)');
if (S.mech.repairsMax !== 5) throw new Error('A: Everest Repair Cap is 5');
if (!S.mech.coreDesc.includes('Power Up')) throw new Error('A: Everest core desc missing');
if (!S.mech.traits.includes('Initiative')) throw new Error('A: Everest traits missing');
if (S.settings.licenseFilter !== true) throw new Error('A: license filter should default ON');
if (S.pilot.licenses.length !== 0) throw new Error('A: fresh pilot should have no licenses');
if (S.talents.length !== 0 || S.triggers.length !== 0) throw new Error('A: fresh save must not create empty talents/triggers (v52)');

// PHASE F: multi-field search - mount, corp, license level (filter OFF = full DB)
X.toggleLicenseFilter(false);
if (DB.weapons.filter(w => X.weaponMatches(w, 'ips-n ll1')).length !== 9) throw new Error('F: "ips-n ll1" should match 9 weapons');
if (DB.weapons.filter(w => X.weaponMatches(w, 'horus ll3')).length !== 5) throw new Error('F: "horus ll3" should match 5 weapons');
if (DB.weapons.filter(w => X.weaponMatches(w, 'smith-shimano ll2')).length !== 6) throw new Error('F: "smith-shimano ll2" should match 6 weapons');
if (DB.systems.filter(s => X.systemMatches(s, 'horus ll2')).length !== 13) throw new Error('F: "horus ll2" should match 13 systems');
if (DB.weapons.filter(w => X.weaponMatches(w, 'gms ll1')).length !== 0) throw new Error('F: "gms ll1" should match nothing (all GMS gear is LL0)');
X.showWeaponResults(1, 'ips-n ll1');
let box = elA['mountResults-1'].innerHTML;
if ((box.match(/class="dbrow/g) || []).length !== 8) throw new Error('F: "ips-n ll1" should show 8 rows in Flex'); // v414: weapon rows are now class="dbrow dbrow-link" (clickable), so count by the class="dbrow prefix
X.showWeaponResults(1, 'main');
box = elA['mountResults-1'].innerHTML;
const nMain = DB.weapons.filter(w => ['Main', 'Aux'].includes(w.m) && X.weaponMatches(w, 'main')).length;
if ((box.match(/class=\"dbrow/g) || []).length !== nMain) throw new Error('F: \"main\" must show all matching weapons in Flex (no paging)'); // v414: see above
X.toggleLicenseFilter(true); // back ON for the license tests

// PHASE B: applyFrame Blackbeard with HASE 2/1/2/1 - derived stats
S.mech.frame = 'Blackbeard';
S.pilot.hull = 2; S.pilot.agility = 1; S.pilot.systems = 2; S.pilot.engineering = 1;
X.applyFrame('Blackbeard');
const FB = DB.frames['Blackbeard'];
if (S.mech.hpMax !== FB.s.hp + 4) throw new Error('B: hpMax should be frame hp + Hull*2');
if (S.mech.speed !== FB.s.speed + 0) throw new Error('B: speed should be frame speed + floor(Agi/2)');
if (S.mech.evasion !== FB.s.evasion + 1) throw new Error('B: evasion should be frame evasion + Agi');
if (S.mech.edef !== FB.s.edef + 2) throw new Error('B: edef should be frame edef + Systems');
if (S.mech.sp !== FB.s.sp + 1) throw new Error('B: sp should be frame sp + floor(Sys/2)');
if (S.mech.tech !== (FB.s.tech_attack || 0) + 2) throw new Error('B: tech should be frame tech + Systems');
if (S.mech.heatMax !== FB.s.heatcap + 1) throw new Error('B: heatMax should be frame heatcap + Eng');
if (S.mech.repairsMax !== FB.s.repcap + 1) throw new Error('B: repairsMax should be frame repcap + floor(Hull/2)');
if (S.mech.structureMax !== FB.s.structure || S.mech.stressMax !== FB.s.stress) throw new Error('B: structure/stress max should be the frame base');
if (S.mech.coreSystem !== FB.c || S.mech.coreDesc !== FB.cd || S.mech.traits !== FB.t) throw new Error('B: core system/traits should come from the frame');
if (S.mounts.map(m => m.type).join(',') !== FB.m.join(',')) throw new Error('B: mounts should come from the frame');

// PHASE C: Lancaster -> Integrated mount + Latch Drone
S.mech.frame = 'Lancaster';
X.applyFrame('Lancaster');
const im = S.mounts.find(m => m.type === 'Integrated');
if (!im) throw new Error('C: Lancaster must add an Integrated mount');
const latch = im.weapons.find(w => w.name === 'Latch Drone');
if (!latch) throw new Error('C: Integrated mount must hold the Latch Drone');
if (latch.dmg !== '') throw new Error('C: Latch Drone has no damage by design');
if (!latch.desc || !latch.range) throw new Error('C: Latch Drone must have desc and range');

// PHASE D: systems search + SP counter
// v328: чистый лист без стартовых систем — добавляем их явно для теста поиска/SP
X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
if (S.systems.reduce((a, s) => a + (+s.sp || 0), 0) !== 6) throw new Error('D: starter systems should cost 6 SP total');
if (!elA['spCounter'].textContent.includes('6')) throw new Error('D: SP counter should show 6 used');
X.showSystemResults('ll2');
let sbox = elA['systemResults'].innerHTML;
const nLL2 = DB.systems.filter(s => X.itemAvailable(s) && X.systemMatches(s, 'll2')).length;
if ((sbox.match(/class="dbrow"/g) || []).length !== nLL2) throw new Error('D: "ll2" systems must show all matching systems (no paging)');
const shieldIdx = DB.systems.findIndex(s => s.n === 'Type-3 Projected Shield');
X.addSystemByIndex(shieldIdx);
if (S.systems.length !== 4) throw new Error('D: adding a system should grow the list');
if (S.systems.reduce((a, s) => a + (+s.sp || 0), 0) !== 8) throw new Error('D: SP used should be 8 after adding the 2-SP shield');

// PHASE G: licenses filter
const axeG = DB.weapons.find(w => w.n === 'Chain Axe');
const bristleG = DB.weapons.find(w => w.n === 'Bristlecrown Flechette Launcher');
const railgunG = DB.weapons.find(w => w.n === 'Railgun');
const latchG = DB.weapons.find(w => w.n === 'Latch Drone');
if (axeG.lic !== 'Blackbeard' || axeG.ll !== 1) throw new Error('G: Chain Axe lic/ll wrong');
if (railgunG.lic !== 'Death’s Head' || railgunG.ll !== 3) throw new Error('G: Railgun lic/ll wrong');
if (latchG.lic !== '' || latchG.ll !== null) throw new Error('G: Latch Drone should have no license');
if (DB.frames['Blackbeard'].ll !== 2) throw new Error('G: Blackbeard frame needs rank 2');
if (DB.frames['Everest'].ll !== 0) throw new Error('G: Everest frame needs no license');
if (!S.settings.licenseFilter) throw new Error('G: license filter should be ON');
if (S.pilot.licenses.length !== 0) throw new Error('G: pilot should have no licenses yet');
// no licenses: only GMS + no integrated weapons
if (!X.itemAvailable(DB.weapons.find(w => w.n === 'Assault Rifle'))) throw new Error('G: GMS weapons must be available');
if (X.itemAvailable(axeG)) throw new Error('G: Chain Axe must NOT be available without a license');
if (X.itemAvailable(latchG)) throw new Error('G: integrated weapons must NOT be searchable with filter ON');
if (!X.frameAvailable('Everest')) throw new Error('G: Everest must always be available');
if (X.frameAvailable('Blackbeard')) throw new Error('G: Blackbeard frame must NOT be available without a license');
X.showWeaponResults(0, '');
box = elA['mountResults-0'].innerHTML;
const allowed0 = X.MOUNT_ALLOWED[S.mounts[0].type] || X.MOUNT_ALLOWED['Main'];
const gmsOnly = DB.weapons.filter(w => allowed0.includes(w.m) && X.itemAvailable(w));
if (!gmsOnly.every(w => w.lic === 'GMS')) throw new Error('G: with no licenses, search must show GMS only');
if ((box.match(/class="dbrow/g) || []).length !== gmsOnly.length) throw new Error('G: must show all GMS-only results (no paging)');
// Blackbeard rank 1: LL1 gear yes, LL2 gear no, frame no
S.pilot.licenses.push({ name: 'Blackbeard', rank: 1 }); X.save(); X.renderLists();
if (!X.itemAvailable(axeG)) throw new Error('G: Chain Axe must be available with Blackbeard I');
if (X.itemAvailable(bristleG)) throw new Error('G: Bristlecrown (LL2) must NOT be available with Blackbeard I');
if (X.frameAvailable('Blackbeard')) throw new Error('G: Blackbeard frame needs rank II, not I');
X.showFrameResults('');
if (!elA['frameResults'].innerHTML.includes('Эверест')) throw new Error('G: frame picker must include Everest (Эверест in RU)');
if (elA['frameResults'].innerHTML.includes('Чёрная Борода')) throw new Error('G: frame picker must NOT include Blackbeard at rank I');
if (elA['licenseLL'].textContent !== '1' && elA['licenseLL'].textContent !== 1) throw new Error('G: LL display should be 1 (sum of license ranks)');
// rank 2: frame + LL2 gear yes, LL3 other licenses no
S.pilot.licenses[0].rank = 2; X.save(); X.renderLists();
if (!X.frameAvailable('Blackbeard')) throw new Error('G: Blackbeard frame must be available at rank II');
if (!X.itemAvailable(bristleG)) throw new Error('G: Bristlecrown must be available at rank II');
if (X.itemAvailable(railgunG)) throw new Error('G: Railgun (Deaths Head LL3) must NOT be available');
X.showFrameResults('');
if (!elA['frameResults'].innerHTML.includes('Чёрная Борода')) throw new Error('G: frame picker must include Blackbeard at rank II');
// unlicensed weapons must not appear in search results at all
X.showWeaponResults(0, 'vijaya');
box = elA['mountResults-0'].innerHTML;
if ((box.match(/class="dbrow/g) || []).length !== 0) throw new Error('G: unlicensed Vijaya Rockets must not appear in search results');
// applyFrame with unlicensed frame must warn in the confirm text
gA.confirmCalls.length = 0;
X.applyFrame('Tokugawa');
if (!gA.confirmCalls.some(m => /нет лицензии/.test(m))) throw new Error('G: applyFrame must warn about missing license');
// filter OFF: everything available, frames datalist full
X.toggleLicenseFilter(false);
if (!X.itemAvailable(railgunG)) throw new Error('G: with filter OFF, Railgun must be available');
if (!X.frameAvailable('Tokugawa')) throw new Error('G: with filter OFF, Tokugawa must be available');
// пикер с выключенным фильтром находит все 30 фреймов
X.showFrameResults('');
if ((elA['frameResults'].innerHTML.match(/class=\"dbrow/g) || []).length !== 55) throw new Error('G: with filter OFF, frame picker must show all 55 frames (no paging)');
if (!elA['frameResults'].innerHTML.includes('Эверест')) throw new Error('G: frame picker must show Everest with filter OFF');
if (elA['licNoteW'].textContent !== '') throw new Error('G: filter note must be empty when filter is OFF');
X.showWeaponResults(0, 'vijaya');
if ((elA['mountResults-0'].innerHTML.match(/class="dbrow/g) || []).length !== 1) throw new Error('G: with filter OFF, Vijaya Rockets must appear in search results');
X.toggleLicenseFilter(true);
if (elA['licNoteW'].textContent === '') throw new Error('G: filter note must show when filter is ON');

// PHASE E: TDZ regression - v3 save with flat weapons must migrate, not reset
const storeE = {};
storeE['lancer-tracker-v1'] = JSON.stringify({
  pilot: { name: 'Test' }, mech: { frame: 'Everest' },
  weapons: [
    { name: 'Combat Knife', mount: 'Aux', dmg: '1d3 Kinetic', range: 'Threat 1', desc: '' },
    { name: 'Assault Rifle', mount: 'Main', dmg: '1d6 Kinetic', range: 'Range 15', desc: 'Reliable 2' },
    { name: 'Anti-Materiel Rifle', mount: 'Heavy', dmg: '1d6+2 Kinetic', range: 'Range 20', desc: '' },
  ],
  statuses: [],
});
let rE = runEval(storeE);
let SE = rE.S;
if (SE.mounts.length !== 3) throw new Error('E: migration should create 3 mounts');
if (SE.mounts[1].weapons[0].name !== 'Assault Rifle' || SE.mounts[1].weapons[0].desc !== 'Reliable 2') throw new Error('E: migrated weapon must survive (not silently reset to defaults)');
if (!SE.mech.traits.includes('Initiative')) throw new Error('E: Everest traits must be filled by migration');
if (!SE.mech.coreDesc.includes('Power Up')) throw new Error('E: Everest core desc must be filled by migration');

// PHASE H: migration of old string licenses
const storeH = {};
storeH['lancer-tracker-v1'] = JSON.stringify({ pilot: { name: 'Test', licenses: 'Blackbeard II, Goblin I' }, mech: { frame: 'Everest' }, weapons: [], statuses: [] });
let rH = runEval(storeH);
let SH = rH.S;
if (SH.pilot.licenses.length !== 2 || SH.pilot.licenses[0].name !== 'Blackbeard' || SH.pilot.licenses[0].rank !== 2 || SH.pilot.licenses[1].name !== 'Goblin' || SH.pilot.licenses[1].rank !== 1) throw new Error('H: string licenses should parse to [{Blackbeard,2},{Goblin,1}], got ' + JSON.stringify(SH.pilot.licenses));
if (SH.settings.licenseFilter !== true) throw new Error('H: settings.licenseFilter should default true');
const storeH2 = {};
storeH2['lancer-tracker-v1'] = JSON.stringify({ pilot: { licenses: 'some nonsense' }, mech: {}, weapons: [], statuses: [] });
let rH2 = runEval(storeH2);
let SH2 = rH2.S;
if (SH2.pilot.licenses.length !== 0) throw new Error('H: unparsable licenses should become []');
if (SH2.pilot.licensesNote !== 'some nonsense') throw new Error('H: unparsable licenses text should be kept in licensesNote');

// PHASE I: Limited charges + SP label (fresh eval)
let rI = runEval({});
let elI = rI.elements, XI = rI.X, SI = rI.S, DBI = rI.DB;
const pb = DBI.systems.find(x => x.n === 'Pattern-B HEX Charges');
const t3 = DBI.systems.find(x => x.n === 'Type-3 Projected Shield');
const daisy = DBI.weapons.find(w => w.n === 'Daisy Cutter');
const ar = DBI.weapons.find(w => w.n === 'Assault Rifle');
if (pb.lim !== 3) throw new Error('I: Pattern-B HEX Charges lim should be 3');
if (t3.lim !== 0) throw new Error('I: Type-3 Projected Shield lim should be 0');
if (daisy.lim !== 2) throw new Error('I: Daisy Cutter lim should be 2');
if (ar.lim !== 0) throw new Error('I: Assault Rifle lim should be 0');
if (DBI.weapons.find(w => w.n === 'Prototype Weapon I').lim !== 0) throw new Error('I: Prototype Weapon lim should be 0 (dice val, not charges)');
// v328: чистый лист без стартовых систем — добавляем HEX Charges явно для теста зарядов
XI.addSystemByIndex(DBI.systems.findIndex(x => x.n === 'Pattern-B HEX Charges'));
if (XI.sysLim(SI.systems[0]) !== 3) throw new Error('I: sysLim should derive 3 from DB by name');
if (XI.sysLeft(SI.systems[0]) !== 3) throw new Error('I: sysLeft should default to full (3)');
let sysHtml = elI['systems'].innerHTML;
if ((sysHtml.match(/Заряды:/g) || []).length !== 1) throw new Error('I: exactly one charges row should render for the starter systems');
if (!sysHtml.includes('3 <small>/ 3</small>')) throw new Error('I: the HEX Charges stepper must show 3 / 3');
if (!sysHtml.includes('2 SP')) throw new Error('I: SP must show in the system meta line (2 SP) for book systems');
// stepper clamps
XI.stepSysCharges(0, -1); if (XI.sysLeft(SI.systems[0]) !== 2) throw new Error('I: stepSysCharges -1 should give 2');
XI.stepSysCharges(0, -1); XI.stepSysCharges(0, -1); XI.stepSysCharges(0, -1);
if (XI.sysLeft(SI.systems[0]) !== 0) throw new Error('I: charges must clamp at 0');
XI.stepSysCharges(0, 1); XI.stepSysCharges(0, 1); XI.stepSysCharges(0, 1); XI.stepSysCharges(0, 1);
if (XI.sysLeft(SI.systems[0]) !== 3) throw new Error('I: charges must clamp at max (3)');
// full repair restores charges
XI.stepSysCharges(0, -2);
XI.fullRepair();
if (XI.sysLeft(SI.systems[0]) !== 3) throw new Error('I: fullRepair must restore Limited charges');
// weapons: Daisy Cutter gets a charges row, Assault Rifle does not
const daisyIdx = DBI.weapons.findIndex(w => w.n === 'Daisy Cutter');
XI.addWeaponByIndex(0, daisyIdx);
const arIdx = DBI.weapons.findIndex(w => w.n === 'Assault Rifle');
XI.addWeaponByIndex(0, arIdx);
let mountsHtml = elI['mounts'].innerHTML;
if (!mountsHtml.includes('2 <small>/ 2</small>')) throw new Error('I: Daisy Cutter row must show a Limited-2 charges stepper (2 / 2)');
if ((mountsHtml.match(/Заряды:/g) || []).length !== 1) throw new Error('I: only the Daisy Cutter row should have a charges row');
const mi0 = SI.mounts[0].weapons.findIndex(w => w.name === 'Daisy Cutter');
XI.stepWeapCharges(0, mi0, -1);
if (XI.weapLeft(SI.mounts[0].weapons[mi0]) !== 1) throw new Error('I: stepWeapCharges -1 should give 1');
XI.stepWeapCharges(0, mi0, -1); XI.stepWeapCharges(0, mi0, -1);
if (XI.weapLeft(SI.mounts[0].weapons[mi0]) !== 0) throw new Error('I: weapon charges must clamp at 0');
XI.fullRepair();
if (XI.weapLeft(SI.mounts[0].weapons[mi0]) !== 2) throw new Error('I: fullRepair must restore weapon charges');
// addSystemByIndex sets left for Limited systems
const aegisIdx = DBI.systems.findIndex(x => x.n === 'Aegis Shield Generator');
XI.addSystemByIndex(aegisIdx);
const addedSys = SI.systems[SI.systems.length - 1];
if (addedSys.left !== 1) throw new Error('I: adding a Limited-1 system must set left=1');

// PHASE J (v219): combat-reference blocks now live in the ref panel on the
// Mech tab (v375) — they used to live in the Combat resources card on the Mech
// tab, then in Rules. v372: the Reactions and Pilot actions sections were
// deleted; v375: the remaining four (My Actions, Standard Actions, Statuses,
// Rest) moved into the panel.
// (count in the static HTML only: the STR dict in <script> repeats the same RU strings)
const staticHtml = html.split('<script>')[0];
// v269: the two damage tables (Structure Loss, Reactor Overheat) left Rules —
// they live only in the damage roll dialog now.
// v375: the Rest block is the rest pane of the ref panel on the Mech tab
const restPaneIdx = staticHtml.indexOf('id="refPane-rest"');
if (restPaneIdx < 0) throw new Error('J: the Rest pane must exist in the ref panel');
const coreIdx = staticHtml.indexOf('id="corePanel"');
const statsIdx = staticHtml.indexOf('id="statsCard"');
if (!(restPaneIdx < coreIdx && coreIdx < statsIdx)) throw new Error('J: the Rest pane must live on the Mech tab, before Core Power and before Stats (v375, v397: ref panel moved to the top)');
const restPane = staticHtml.slice(restPaneIdx, statsIdx);
if (!restPane.includes('onclick="applyRest()"') || !restPane.includes('onclick="fullRepair()"')) throw new Error('J: the Rest pane must carry the Apply Rest and Full Repair buttons (v279)');
if (!restPane.includes('data-i18n="u054"')) throw new Error('J: the Rest pane must carry the rest rules (u054)');
// v191-204: Overcharge is no longer a <details> block — it opens as a dialog via showOverchargeRef()
if (!staticHtml.includes('onclick="showOverchargeRef()"')) throw new Error('J: the Overcharge help button must call showOverchargeRef()');
if (staticHtml.includes('>Оверчардж</summary>')) throw new Error('J: the old Overcharge <details> block must be gone');

// PHASE K: talents — DB, search, add, rank description, name-input bug fix
const { X: XK, S: SK, DB: DBK, elements: elK } = runEval({});
if (DBK.talents.length !== 40) throw new Error('K: DB must hold 40 talents');
const ace = DBK.talents.find(t=>t.n==='Ace');
if (!ace || ace.r.length !== 3 || !ace.t) throw new Error('K: Ace must have terse + 3 ranks');
if (ace.d.some(d=>d.includes('<'))) throw new Error('K: talent rank descs must be plain text');
if (!XK.talentMatches(ace, 'ace supersonic')) throw new Error('K: multi-word talent search must match name+rank');
if (XK.talentMatches(ace, 'ace crack')) throw new Error('K: talent search must AND the words');
XK.addTalentByIndex(DBK.talents.findIndex(t=>t.n==='Ace'));
const lastT = SK.talents[SK.talents.length - 1];
if (lastT.name !== 'Ace' || lastT.rank !== 1) throw new Error('K: adding Ace must append {name:Ace, rank:1}');
const rd = XK.talentRankDesc(lastT);
if (!rd || rd.length !== 1 || rd[0].n !== 'Акробатика' || !rd[0].d.includes('ловкости')) throw new Error('K: rank I desc of Ace must be Acrobatics (Акробатика in RU)');
XK.showTalentResults('ace');
if ((elK['talentResults'].innerHTML.match(/class="dbrow"/g) || []).length < 1) throw new Error('K: search for ace must show results');
// the name input must not clobber the rank (old bug: its onchange set rank=+name)
XK.fillTalentFromDb(0, 'Crack Shot');
if (SK.talents[0].name !== 'Crack Shot' || SK.talents[0].rank !== 1) throw new Error('K: filling a talent name must keep the rank');
// v222: ранги талантов меняются только через setTalentRank — один раз в списке
// талантов (v339: второй вызов был в шаге мастера, удалён вместе с ним).
if ((html.match(/setTalentRank\(\$\{i\},this\.value\)/g) || []).length !== 2) throw new Error('K: only the rank selects may call setTalentRank — one in the talents section, one in the wizard talent step (v351)');

// PHASE L: weapon tag chips + tag reference dialog
if (Object.keys(DBK.tags).length !== 67) throw new Error('L: DB must hold 67 tag definitions');
const rel = DBK.tags['tg_reliable'];
if (!rel || !rel.d.includes('{VAL}')) throw new Error('L: Reliable tag must carry a {VAL} description');
if (XK.tagLabel('tg_reliable', 2) !== 'Надёжное 2') throw new Error('L: tagLabel must substitute {VAL} (Надёжное 2 in RU)');
if (XK.tagLabel('tg_accurate', null) !== 'Точное') throw new Error('L: tagLabel without val must drop {VAL} (Точное in RU)');
const arW = DBK.weapons.find(w=>w.n==='Assault Rifle');
if (JSON.stringify(arW.tg) !== JSON.stringify([['tg_reliable', 2]])) throw new Error('L: Assault Rifle tg must be [[tg_reliable, 2]]');
if (arW.x.startsWith('Reliable')) throw new Error('L: weapon desc must not start with the tags line anymore');
XK.addWeaponByIndex(0, DBK.weapons.findIndex(w=>w.n==='Assault Rifle'));
let mountsHtmlL = elK['mounts'].innerHTML;
if (!mountsHtmlL.includes('class="tag"') || !mountsHtmlL.includes('Надёжное 2')) throw new Error('L: Assault Rifle row must show a Reliable 2 tag chip (Надёжное 2 in RU)');
SK.mounts[0].weapons.push({name:'My Custom Gun', dmg:'1d6', range:'10', desc:''});
XK.renderLists();
mountsHtmlL = elK['mounts'].innerHTML;
if ((mountsHtmlL.match(/class="tag"/g) || []).length !== 1) throw new Error('L: a custom weapon must show no tag chips');
XK.showTag('tg_reliable', '2');
if (elK['tagDlgName'].textContent !== 'Надёжное 2') throw new Error('L: tag dialog must show the tag name (Надёжное 2 in RU)');
if (!elK['tagDlgDesc'].innerHTML.includes('скользящим ударом')) throw new Error('L: tag dialog must show the tag description with {VAL} substituted');
if (!elK['tagDialog']._open) throw new Error('L: showTag must open the tag dialog');

// PHASE M: mount badges — icon + color per mount type
const { X: XM, S: SM, DB: DBM, elements: elM } = runEval({});
for (const t of XM.MOUNT_TYPES) {
  if (!XM.MOUNT_STYLE[t] || !XM.MOUNT_STYLE[t].icon || !XM.MOUNT_STYLE[t].color) throw new Error('M: MOUNT_STYLE must cover ' + t);
}
XM.applyFrame('Blackbeard');
let mountsM = elM['mounts'].innerHTML;
for (const [type, icon, color] of [['Flex', '⇄', '#9B59B6'], ['Main', '▶', '#5B9BD5'], ['Heavy', '■', '#ED7D31']]) {
  if (!mountsM.includes(icon) || !mountsM.includes(color)) throw new Error('M: ' + type + ' mount must show its badge icon and color');
}
SM.mounts[0].type = 'Superheavy'; XM.renderLists();
mountsM = elM['mounts'].innerHTML;
if (!mountsM.includes('⬢') || !mountsM.includes('#C0392B')) throw new Error('M: changing the mount type must re-render its badge');

// PHASE N: SP is fixed text for book systems, editable only for custom ones;
// Limited charges render as a stepper only where the system has them
const { X: XN, S: SN, DB: DBN, elements: elN } = runEval({});
// v328: чистый лист без стартовых систем — добавляем их явно
XN.addSystemByIndex(DBN.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
XN.addSystemByIndex(DBN.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
XN.addSystemByIndex(DBN.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
const sysHtmlN = elN['systems'].innerHTML;
if ((sysHtmlN.match(/type="number"/g) || []).length !== 0) throw new Error('N: book systems must not show an editable SP input');
if ((sysHtmlN.match(/2 SP/g) || []).length !== 3) throw new Error('N: the 3 starter systems must show their SP in the meta line (2 SP each)');
if ((sysHtmlN.match(/Заряды:/g) || []).length !== 1) throw new Error('N: only Pattern-B (Limited 3) must show a charges stepper');
SN.systems[0].sp = 99; // tampered save must not change a book system's SP
if (XN.sysSp(SN.systems[0]) !== 2) throw new Error('N: sysSp must take the book value for a DB system');
XN.renderLists();
if (!elN['spCounter'].textContent.includes('использовано 6 из 6')) throw new Error('N: the SP counter must use book values, not the tampered save');
SN.systems.push({ name: 'My Custom System', sp: 3, desc: '' });
XN.renderLists();
const sysHtmlN2 = elN['systems'].innerHTML;
if ((sysHtmlN2.match(/type="number"/g) || []).length !== 0) throw new Error('N: no SP input must appear — even for a custom system (display-only)');
if (!sysHtmlN2.includes('SP 3')) throw new Error('N: the custom system must show its SP as text (SP 3)');
if (!sysHtmlN2.includes('Кастомная система')) throw new Error('N: the custom system must be labelled as custom');
if (XN.sysSp(SN.systems[SN.systems.length - 1]) !== 3) throw new Error('N: sysSp must take the save value for a custom system');

// PHASE O: RUS/ENG toggle — RU fields, bilingual search, display switching
const { X: XO, S: SO, DB: DBO, elements: elO } = runEval({});
// RU-поля есть у каждой позиции базы
for (const w of DBO.weapons) if (!w.nr || !w.xr) throw new Error('O: every weapon must have RU fields');
for (const s of DBO.systems) if (!s.nr || !s.xr) throw new Error('O: every system must have RU fields');
for (const t of DBO.talents) if (!t.nr || !t.rr || !t.dr || t.rr.length !== 3) throw new Error('O: every talent must have RU fields');
for (const id of Object.keys(DBO.tags)) if (!DBO.tags[id].nr || !DBO.tags[id].dr) throw new Error('O: every tag must have RU fields');
for (const k of Object.keys(DBO.frames)) if (!DBO.frames[k].nr || !DBO.frames[k].cr) throw new Error('O: every frame must have RU fields');
if (XO.lang() !== 'ru') throw new Error('O: default language must be ru');
if (XO.L('not_found') !== 'Ничего не найдено') throw new Error('O: L() must return RU by default');
// поиск на любом языке независимо от отображения: RU-запрос в RU-режиме
if (!XO.weaponMatches(DBO.weapons.find(w=>w.n==='Assault Rifle'), 'штурмовая')) throw new Error('O: RU query must match the RU weapon name');
if (!XO.weaponMatches(DBO.weapons.find(w=>w.n==='Assault Rifle'), 'assault')) throw new Error('O: EN query must match the EN weapon name');
if (!XO.talentMatches(DBO.talents.find(t=>t.n==='Ace'), 'ас')) throw new Error('O: RU query must match the RU talent name');
if (!XO.talentMatches(DBO.talents.find(t=>t.n==='Ace'), 'ace')) throw new Error('O: EN query must match the EN talent name');
if (!XO.systemMatches(DBO.systems.find(s=>s.n==='Pattern-B HEX Charges'), 'заряды')) throw new Error('O: RU query must match the RU system name');
// переключение на EN: отображение меняется, сохранение — нет
XO.setLang('en');
if (XO.lang() !== 'en') throw new Error('O: setLang must switch the language');
if (XO.L('not_found') !== 'Nothing found') throw new Error('O: L() must return EN after the switch');
if (XO.td(DBO.talents.find(t=>t.n==='Ace')).n !== 'Ace') throw new Error('O: td() must show EN names in EN mode');
if (XO.tagLabel('tg_reliable', 2) !== 'Reliable 2') throw new Error('O: tagLabel must show EN in EN mode');
// поиск на русском продолжает работать в EN-режиме
if (!XO.weaponMatches(DBO.weapons.find(w=>w.n==='Assault Rifle'), 'штурмовая')) throw new Error('O: RU query must still match in EN mode');
if (!XO.talentMatches(DBO.talents.find(t=>t.n==='Ace'), 'ас')) throw new Error('O: RU talent query must still match in EN mode');
// имя, сохранённое по-русски, разрешается при отображении (поиск и пикер хранят EN-ключ)
SO.mounts[0].weapons.push({name:'Штурмовая винтовка', dmg:'', range:'', desc:''});
XO.renderLists();
if (!elO['mounts'].innerHTML.includes('Assault Rifle')) throw new Error('O: a RU-stored weapon name must resolve to EN in EN mode');
XO.setLang('ru');
if (!elO['mounts'].innerHTML.includes('Штурмовая винтовка')) throw new Error('O: a RU-stored weapon name must display in RU mode');
SO.talents.push({name:'',rank:1}); XO.fillTalentFromDb(0, 'Ас');
if (SO.talents[0].name !== 'Ace') throw new Error('O: filling a RU talent name must store the EN key');
// frameKey разрешает оба языка; переключение обратно
if (XO.frameKey('Чёрная Борода') !== 'Blackbeard') throw new Error('O: frameKey must resolve RU frame names');
if (XO.frameKey('Blackbeard') !== 'Blackbeard') throw new Error('O: frameKey must keep EN frame names');
XO.setLang('ru');
if (XO.lang() !== 'ru' || XO.td(DBO.talents.find(t=>t.n==='Ace')).n !== 'Ас') throw new Error('O: switching back to RU must restore RU names');
// термины: Skirmish — Скирмиш, трейт Nelson Skirmisher — Скирмишер
if (!DBO.systems.find(s=>s.n==='SCYLLA-Class NHP').xr.includes('Скирмиш')) throw new Error('O: SCYLLA RU text must use Скирмиш');
if (!DBO.frames['Nelson'].tr.includes('Скирмишер')) throw new Error('O: Nelson RU trait must be Скирмишер');
if (DBO.systems.find(s=>s.n==='SCYLLA-Class NHP').xr.includes('стычк')) throw new Error('O: no стычка must remain in the RU text');
// mountCap на обоих языках
if (XO.mountCap('Flex') !== '1 Main или 2 Aux') throw new Error('O: mountCap must be RU in RU mode');
XO.setLang('en');
if (XO.mountCap('Flex') !== '1 Main or 2 Aux') throw new Error('O: mountCap must be EN in EN mode');

// PHASE P: v17 — корпорация и роль фреймов, двуязычные datalist'ы, компонент описания, фикс dispField
const { X: XP, S: SP2, DB: DBP, elements: elP, g: gP } = runEval({});
// корпорация и роль в базе фреймов
if (DBP.frames['Blackbeard'].src !== 'IPS-N' || DBP.frames['Blackbeard'].role[0] !== 'Striker' || DBP.frames['Blackbeard'].roler[0] !== 'Штурмовик') throw new Error('P: Blackbeard must carry IPS-N / Striker / Штурмовик');
if (DBP.frames['Tortuga'].role.join() !== 'Defender,Striker' || DBP.frames['Tortuga'].roler.join() !== 'Защитник,Штурмовик') throw new Error('P: Tortuga must carry two roles');
if (DBP.frames['Everest'].role[0] !== 'Balanced' || DBP.frames['Everest'].roler[0] !== 'Универсал') throw new Error('P: Everest must be Balanced / Универсал');
if (DBP.frames['Death’s Head'].src !== 'SSC' || DBP.frames['Death’s Head'].sf !== 'Smith-Shimano') throw new Error('P: Death’s Head must carry SSC / Smith-Shimano');
// поиск фреймов: корпорация, роль, оба языка
if (!XP.frameMatches('Blackbeard', 'ips-n')) throw new Error('P: frame search must match the corporation code');
if (!XP.frameMatches('Death’s Head', 'smith-shimano')) throw new Error('P: frame search must match the full corporation name');
if (!XP.frameMatches('Blackbeard', 'штурмовик')) throw new Error('P: frame search must match the RU role');
if (!XP.frameMatches('Blackbeard', 'striker')) throw new Error('P: frame search must match the EN role');
if (!XP.frameMatches('Death’s Head', 'артиллерия')) throw new Error('P: frame search must match the RU role Artillery');
if (!XP.frameMatches('Blackbeard', 'чёрная борода')) throw new Error('P: frame search must match the RU name');
if (!XP.frameMatches('Blackbeard', 'll2')) throw new Error('P: frame search must match LL');
if (XP.frameMatches('Blackbeard', 'артиллерия')) throw new Error('P: frame search must not match a wrong role');
if (XP.frameLabel(DBP.frames['Blackbeard']) !== 'IPS-N · Штурмовик') throw new Error('P: frame label must be corp and RU role, no LL suffix (v231)');
// результаты поиска фреймов: фильтр лицензий + корпорация и роль в строке
XP.toggleLicenseFilter(false);
XP.showFrameResults('штурмовик');
let frBox = elP['frameResults'].innerHTML;
if (!frBox.includes('Чёрная Борода') || !frBox.includes('Гарпун')) throw new Error('P: frame results must show the RU name and the frame description (v231, capitalized in v232)');
if (!frBox.includes('Нельсон') || !frBox.includes('Тортуга')) throw new Error('P: frame results for штурмовик must include Nelson and Tortuga');
XP.showFrameResults('xyz-no-such-frame');
if (!elP['frameResults'].innerHTML.includes('Ничего не найдено')) throw new Error('P: frame results must show not-found for an unknown query');
// pickFrame: ставит фрейм и применяет его (confirm в стабе = true)
XP.pickFrame('Blackbeard');
if (SP2.mech.frame !== 'Blackbeard') throw new Error('P: pickFrame must set mech.frame');
if (SP2.mounts.map(m=>m.type).join() !== DBP.frames['Blackbeard'].m.join()) throw new Error('P: pickFrame must apply the frame mounts');
// поиск лицензий — в модалке (v25): двуязычный, без Эвереста, с корпорацией
XP.showLicenseResults('', null, 20);
let licBox = elP['licenseResults'].innerHTML;
if (!licBox.includes('Blackbeard') || !licBox.includes('Чёрная Борода')) throw new Error('P: license search must offer EN and RU names in RU mode');
if (!licBox.includes('IPS-N')) throw new Error('P: license search must show the corporation');
if (licBox.includes('Эверест') || licBox.includes('Everest')) throw new Error('P: license search must not offer Everest (no license needed)');
XP.showLicenseResults('штурмовик', null, 20);
if (!elP['licenseResults'].innerHTML.includes('Чёрная Борода')) throw new Error('P: license search must match the RU role');
XP.setLang('en');
XP.showLicenseResults('чёрная борода', null, 20);
licBox = elP['licenseResults'].innerHTML;
if (!licBox.includes('Blackbeard')) throw new Error('P: license search must find Blackbeard by its RU name in EN mode');
XP.setLang('ru');
// выбор лицензии в модалке добавляет строку с рангом I
const nLicBefore = SP2.pilot.licenses.length;
XP.addLicenseByName('Blackbeard');
if (SP2.pilot.licenses.length !== nLicBefore + 1 || SP2.pilot.licenses[SP2.pilot.licenses.length-1].name !== 'Blackbeard' || SP2.pilot.licenses[SP2.pilot.licenses.length-1].rank !== 1) throw new Error('P: addLicenseByName must add the license with rank I');
// поиск талантов двуязычный: по EN-имени находится, показывается RU
XP.showTalentResults('ace');
if (!elP['talentResults'].innerHTML.includes('Ас')) throw new Error('P: talent search must find Ace by its EN name');
// фикс dispField (v15): Core System / описание / трейты переводятся в RU-режиме
// (фрейм сейчас Blackbeard — после pickFrame выше)
if (XP.dispField('mech.coreSystem') !== DBP.frames['Blackbeard'].cr) throw new Error('P: dispField coreSystem must be RU in RU mode');
if (XP.dispField('mech.traits') !== DBP.frames['Blackbeard'].tr) throw new Error('P: dispField traits must be RU in RU mode');
if (XP.dispField('mech.coreDesc') !== DBP.frames['Blackbeard'].cdr) throw new Error('P: dispField coreDesc must be RU in RU mode');
XP.setLang('en');
if (XP.dispField('mech.coreSystem') !== DBP.frames['Blackbeard'].c) throw new Error('P: dispField coreSystem must be EN in EN mode');
if (XP.dispField('mech.traits') !== DBP.frames['Blackbeard'].t) throw new Error('P: dispField traits must be EN in EN mode');
XP.setLang('ru');
// компонент описания: текст абзацем вместо textarea, правка по кнопке
// (v240: описание оружия показывается только при включённом редактировании —
// по умолчанию выкл, поэтому включаем маунты перед проверкой)
XP.toggleEdit('mounts');
XP.addWeaponByIndex(0, DBP.weapons.findIndex(w=>w.n==='Assault Rifle'));
const mountsHtmlP = elP['mounts'].innerHTML;
if (!mountsHtmlP.includes('<div class="desc-text">')) throw new Error('P: weapon rows must render the description as a paragraph');
if (!mountsHtmlP.includes('Штурмовая винтовка')) throw new Error('P: weapon rows must keep the RU weapon name');
if (!mountsHtmlP.includes('<span class="wnum">1d6</span> кинетический')) throw new Error('P: weapon rows must keep the RU damage text (numbers in .wnum, v154)');
// v328: чистый лист без стартовых систем — добавляем систему явно для проверки описания
XP.addSystemByIndex(DBP.systems.findIndex(s=>s.n==='Pattern-B HEX Charges'));
const sysHtmlP = elP['systems'].innerHTML;
if (!sysHtmlP.includes('<div class="desc-text">')) throw new Error('P: system rows must render the description as a paragraph');
if (!sysHtmlP.includes('2 SP')) throw new Error('P: system rows must keep the SP text in the meta line');
if (!elP['coreDescBox'].innerHTML.includes('<div class="desc-text">')) throw new Error('P: coreDesc must render as a paragraph');
if (!elP['coreDescBox'].innerHTML.includes('Штурмовая гарпунная система')) throw new Error('P: coreDesc box must show the RU core description');
if (!elP['traitsBox'].innerHTML.includes('Гарпунный трос')) throw new Error('P: traits box must show the RU traits');
// v66: Core System — только для чтения (идёт от фрейма): editDesc не открывает редактор, кнопки правки нет
XP.editDesc('coreDesc');
if (elP['coreDescBox'].innerHTML.includes('id="editingDesc"')) throw new Error('P: Core System must be read-only — editDesc must not open an editor for it');
if (elP['coreDescBox'].innerHTML.includes('Редактировать')) throw new Error('P: Core System description must have no edit button');
// (v76) подпись под заголовком убрана вместе с шапкой — проверок u146 больше нет

// PHASE Q: v18 — поиск триггеров + фикс переполнения описания на телефоне
const { X: XQ, S: SQ, DB: DBQ, elements: elQ, g: gQ } = runEval({});
if (XQ.TRIGGERS.length !== 22) throw new Error('Q: TRIGGERS must have 22 core-book triggers');
if (!XQ.TRIGGERS.every(t=>t.en && t.ru)) throw new Error('Q: every trigger must have EN and RU names');
const gsw = XQ.TRIGGERS.find(t=>t.en==='Get Somewhere Quickly');
if (!gsw || gsw.alt !== 'Get Somewhere Fast' || gsw.ru !== 'Быстро добраться') throw new Error('Q: Get Somewhere Quickly must carry the Fast alias and RU name');
if (!XQ.triggerMatches(gsw, 'быстро')) throw new Error('Q: trigger search must match the RU name');
if (!XQ.triggerMatches(gsw, 'fast')) throw new Error('Q: trigger search must match the Fast alias');
if (!XQ.triggerMatches(XQ.TRIGGERS.find(t=>t.en==='Apply Fists to Faces'), 'морды')) throw new Error('Q: trigger search must match the RU name');
if (!XQ.triggerMatches(XQ.TRIGGERS.find(t=>t.en==='Charm'), 'charm')) throw new Error('Q: trigger search must match the EN name in RU mode');
if (XQ.triggerMatches(XQ.TRIGGERS.find(t=>t.en==='Charm'), 'угрожать')) throw new Error('Q: trigger search must not match a wrong trigger');
if (XQ.trigDisp('Бить морды') !== 'Бить морды') throw new Error('Q: trigDisp must show the RU name in RU mode');
XQ.setLang('en');
if (XQ.trigDisp('Бить морды') !== 'Apply Fists to Faces') throw new Error('Q: trigDisp must resolve the RU name to EN in EN mode');
if (XQ.trigDisp('Apply Fists to Faces') !== 'Apply Fists to Faces') throw new Error('Q: trigDisp must show the EN name in EN mode');
if (XQ.trigDisp('My Custom Trigger') !== 'My Custom Trigger') throw new Error('Q: trigDisp must pass custom triggers through');
XQ.setLang('ru');
XQ.showTriggerResults('угр');
if (!elQ['triggerResults'].innerHTML.includes('Угрожать')) throw new Error('Q: trigger results must show the RU name for угр');
if (!elQ['triggerResults'].innerHTML.includes('Threaten')) throw new Error('Q: trigger results must show the EN name as a hint');
const nTrigBefore = SQ.triggers.length;
XQ.addTriggerByName('Spot');
if (SQ.triggers.length !== nTrigBefore + 1) throw new Error('Q: addTriggerByName must add a trigger');
if (SQ.triggers[SQ.triggers.length-1].name !== 'Spot' || SQ.triggers[SQ.triggers.length-1].bonus !== 2) throw new Error('Q: added trigger must store the EN name with +2');
if (!elQ['triggers'].innerHTML.includes('Замечать')) throw new Error('Q: added trigger must display in RU');
// v359: описания триггеров из корбука (стр. 26-27) — d EN, dr RU; тап по имени
// открывает справку в диалоге тегов, в поиске описание видно под именем.
if (!XQ.TRIGGERS.every(t=>t.d && t.dr)) throw new Error('Q: every trigger must have EN (d) and RU (dr) descriptions (v359)');
if (!XQ.trigDesc(XQ.TRIGGERS.find(t=>t.en==='Assault')).includes('прямом открытом бою')) throw new Error('Q: trigDesc must return the RU description in RU mode (v359)');
XQ.setLang('en');
if (!XQ.trigDesc(XQ.TRIGGERS.find(t=>t.en==='Assault')).includes('direct and overt combat')) throw new Error('Q: trigDesc must return the EN description in EN mode (v359)');
XQ.setLang('ru');
XQ.showTriggerHelp('Assault');
if (elQ['tagDlgName'].textContent !== 'Штурм') throw new Error('Q: trigger help must show the trigger name (v359)');
// setTagDlgDesc пишет в innerHTML (стаб не синхронизирует textContent с innerHTML)
if (!elQ['tagDlgDesc'].innerHTML.includes('прямом открытом бою')) throw new Error('Q: trigger help must show the RU description (v359)');
if (!elQ['tagDialog']._open) throw new Error('Q: showTriggerHelp must open the tag dialog (v359)');
elQ['tagDialog'].close();
XQ.showTriggerResults('штурм');
if (!elQ['triggerResults'].innerHTML.includes('прямом открытом бою')) throw new Error('Q: trigger search results must show the description (v359)');
// CSS: описание не должно раздувать карточку на телефоне (v18, баг с телефона;
// с v31 описание — переносимый абзац, а не nowrap-превью, так что переполнения нет по построению)
// v66: core-grid удалён вместе с отдельной карточкой Core System — переполнения там больше негде взяться
if (!staticHtml.includes('.desc-text { white-space:pre-line;')) throw new Error('Q: descriptions must wrap (pre-line), not overflow');
if (!staticHtml.includes('overflow-wrap:break-word;')) throw new Error('Q: descriptions must break long words instead of overflowing');

// PHASE R: v20 — фрейм переехал на вкладку пилота, на вкладке меха — только текст
const mechIdx = staticHtml.indexOf('id="tab-mech"');
const pilotIdx = staticHtml.indexOf('id="tab-pilot"');
if (mechIdx < 0 || pilotIdx < 0 || pilotIdx < mechIdx) throw new Error('R: tabs must be present in order');
if (staticHtml.includes('data-f="mech.frame"')) throw new Error('R: mech.frame must not be an editable input anymore');
if (staticHtml.includes('id="frames"')) throw new Error('R: frames datalist must be gone');
if (!staticHtml.includes('id="mechFrameName"')) throw new Error('R: Mech tab must show the frame name read-only');
if (staticHtml.includes('id="framePick"')) throw new Error('R: the frame picker input must be gone (search is in the modal now)');
if (staticHtml.includes('applyFrame()')) throw new Error('R: the Apply Frame button must be gone');
if (!staticHtml.includes("openSearch('frame')")) throw new Error('R: the frame section must have a search icon opening the modal');
const { X: XR, S: SR, elements: elR, g: gR } = runEval({});
SR.pilot.licenses.push({name:'Blackbeard', rank:2}); XR.save(); XR.renderLists();
XR.pickFrame('Blackbeard');
if (SR.mech.frame !== 'Blackbeard') throw new Error('R: pickFrame must set mech.frame');
if (elR['mechFrameName'].textContent !== 'Чёрная Борода') throw new Error('R: Mech tab must show the frame name in RU');
// applyFrame — только с явным аргументом (из модалки через pickFrame)
gR.confirmCalls.length = 0;
XR.applyFrame('Swallowtail');
if (!gR.confirmCalls.some(m => /нет лицензии/.test(m))) throw new Error('R: applyFrame must warn about missing license');
if (SR.mech.frame !== 'Swallowtail') throw new Error('R: applyFrame must apply the frame');
if (elR['mechFrameName'].textContent !== 'Махаон') throw new Error('R: Mech tab must show the new frame name in RU');
// пустой аргумент — ничего не делает
gR.confirmCalls.length = 0;
XR.applyFrame('');
if (gR.confirmCalls.length !== 0) throw new Error('R: applyFrame with an empty name must do nothing');
if (SR.mech.frame !== 'Swallowtail') throw new Error('R: empty applyFrame must not change the frame');

// PHASE S: v21 — оружие и системы только для просмотра; кастомные — через модалку
const { X: XS, S: SS, DB: DBS, elements: elS, g: gS } = runEval({});
// v328: чистый лист без стартовых систем — добавляем их явно
XS.addSystemByIndex(DBS.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
XS.addSystemByIndex(DBS.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
XS.addSystemByIndex(DBS.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
// в карточках систем нет input'ов — только текст, SP, мета и описание
let sysHtmlS = elS['systems'].innerHTML;
if (sysHtmlS.includes('<input')) throw new Error('S: system rows must not contain inputs');
if (!sysHtmlS.includes('Заряды HEX образца Б')) throw new Error('S: system rows must show the RU name');
if (!sysHtmlS.includes('Развёртываемое')) throw new Error('S: system rows must show the system type (meta info)');
if (!sysHtmlS.includes('GMS · LL0 · Уникальное · 2 SP')) throw new Error('S: system rows must show the corporation/license/SP (meta info) — v288: «Уникальное» sits right before SP');
if (!sysHtmlS.includes('2 SP')) throw new Error('S: system rows must show the SP in the meta line');
if (!sysHtmlS.includes('<div class="desc-text">')) throw new Error('S: system rows must render the description as a paragraph');
if (sysHtmlS.includes('✎')) throw new Error('S: system descriptions must not offer editing');
// в карточках оружия нет input'ов — урон, дальность и теги только текстом
// (v240: описание оружия показывается только при включённом редактировании —
// по умолчанию выкл, поэтому включаем маунты перед проверкой)
XS.toggleEdit('mounts');
XS.addWeaponByIndex(0, DBS.weapons.findIndex(w=>w.n==='Assault Rifle'));
let mountsHtmlS = elS['mounts'].innerHTML;
if ((mountsHtmlS.match(/<input/g) || []).length !== 0) throw new Error('S: weapon rows must not contain inputs (the search is in the modal now)');
if (!mountsHtmlS.includes('Штурмовая винтовка')) throw new Error('S: weapon rows must show the RU name');
if (!mountsHtmlS.includes('<span class="wnum">1d6</span> кинетический')) throw new Error('S: weapon rows must show the damage as text (numbers in .wnum, v154)');
if (!mountsHtmlS.includes('Дальность <span class="wnum">10</span>')) throw new Error('S: weapon rows must show the range as text (numbers in .wnum, v154)');
if (!mountsHtmlS.includes('GMS · LL0 · Main')) throw new Error('S: weapon rows must show the corporation/license (meta info)');
if (!mountsHtmlS.includes('Надёжное 2')) throw new Error('S: weapon rows must keep the tag chips');
if (!mountsHtmlS.includes('<div class="desc-text">')) throw new Error('S: weapon rows must render the description as a paragraph');
if (mountsHtmlS.includes('✎')) throw new Error('S: weapon descriptions must not offer editing');
// модалка кастомного оружия
XS.openCustomWeaponDlg(0);
if (!elS['customWeaponDlg']._open) throw new Error('S: openCustomWeaponDlg must open the dialog');
elS['cwName'].value = 'My Custom Gun'; elS['cwDmg'].value = '2d6'; elS['cwRange'].value = '15'; elS['cwDesc'].value = 'Custom effect';
XS.addCustomWeapon();
if (SS.mounts[0].weapons[SS.mounts[0].weapons.length-1].name !== 'My Custom Gun') throw new Error('S: addCustomWeapon must add the entered weapon');
if (!elS['mounts'].innerHTML.includes('My Custom Gun')) throw new Error('S: the custom weapon must display');
if (!elS['mounts'].innerHTML.includes('Кастомное оружие')) throw new Error('S: the custom weapon must be labelled as custom');
if (elS['customWeaponDlg']._open) throw new Error('S: addCustomWeapon must close the dialog');
// без названия — не добавляется (в стабе alert бросает)
XS.openCustomWeaponDlg(0);
elS['cwName'].value = '';
const nWBefore = SS.mounts[0].weapons.length;
let alerted = false;
try { XS.addCustomWeapon(); } catch (e) { alerted = /Введите название/.test(e.message); }
if (!alerted) throw new Error('S: addCustomWeapon without a name must alert');
if (SS.mounts[0].weapons.length !== nWBefore) throw new Error('S: addCustomWeapon without a name must not add');
// модалка кастомной системы (с Limited)
XS.openCustomSystemDlg();
if (!elS['customSystemDlg']._open) throw new Error('S: openCustomSystemDlg must open the dialog');
elS['csName'].value = 'My Custom System'; elS['csSp'].value = 3; elS['csLim'].value = 2; elS['csDesc'].value = 'Custom system effect';
XS.addCustomSystem();
const cs = SS.systems[SS.systems.length-1];
if (cs.name !== 'My Custom System' || cs.sp !== 3 || cs.lim !== 2 || cs.left !== 2) throw new Error('S: addCustomSystem must store name, SP and Limited charges');
if (!elS['systems'].innerHTML.includes('My Custom System')) throw new Error('S: the custom system must display');
if (!elS['systems'].innerHTML.includes('Кастомная система')) throw new Error('S: the custom system must be labelled as custom');
if (!elS['systems'].innerHTML.includes('Заряды:')) throw new Error('S: the custom Limited system must show a charges stepper');

// PHASE T: v22 — отклонённый диалог применения фрейма ничего не меняет
const { X: XT, S: ST, DB: DBT, elements: elT, g: gT } = runEval({});
const realConfirm = global.confirm;
global.confirm = () => false;
XT.pickFrame('Blackbeard');
if (ST.mech.frame !== 'Everest') throw new Error('T: dismissing the apply confirm must not change the frame name');
if (ST.mech.coreSystem !== DBT.frames['Everest'].c) throw new Error('T: dismissing the apply confirm must not change the Core System');
if (ST.mech.traits !== DBT.frames['Everest'].t) throw new Error('T: dismissing the apply confirm must not change the traits');
if (ST.mounts.map(m=>m.type).join() !== DBT.frames['Everest'].m.join()) throw new Error('T: dismissing the apply confirm must not change the mounts');
global.confirm = realConfirm;
XT.pickFrame('Blackbeard');
if (ST.mech.frame !== 'Blackbeard') throw new Error('T: accepting the confirm must set the frame');
if (ST.mech.coreSystem !== DBT.frames['Blackbeard'].c) throw new Error('T: accepting the confirm must set the Core System');
if (ST.mech.traits !== DBT.frames['Blackbeard'].t) throw new Error('T: accepting the confirm must set the traits');
if (ST.mounts.map(m=>m.type).join() !== DBT.frames['Blackbeard'].m.join()) throw new Error('T: accepting the confirm must set the mounts');
if (elT['mechFrameName'].textContent !== 'Чёрная Борода') throw new Error('T: the Mech tab must show the new frame name after applying');

// PHASE U: v23 — тоггл редактирования маунтов, талантов и триггеров
// (v240: по умолчанию редактирование ВЫКЛЮЧЕНО — чистый вид)
const { X: XU, S: SU, DB: DBU, elements: elU, g: gU } = runEval({});
// по умолчанию редактирование выключено
if (XU.editOn('mounts') || XU.editOn('talents') || XU.editOn('triggers')) throw new Error('U: editing must be OFF by default for all three blocks');
if (elU['editToggleMounts'].classList.contains('on') || elU['editToggleTalents'].classList.contains('on') || elU['editToggleTriggers'].classList.contains('on')) throw new Error('U: edit toggles must be OFF by default');
// маунты: по умолчанию — чистый вид: нет поиска, удаления, добавления и подсказки
if (elU['addMountBtn'].style.display !== 'none') throw new Error('U: the + Mount button must hide when mounts editing is OFF');
let mountsHtmlU = elU['mounts'].innerHTML;
if (mountsHtmlU.includes("openSearch('weapon'")) throw new Error('U: the weapon search must hide when mounts editing is OFF');
if (mountsHtmlU.includes('Кастомное Оружие')) throw new Error('U: the + Custom Weapon button must hide when mounts editing is OFF');
if (mountsHtmlU.includes('delWeapon') || mountsHtmlU.includes('delMount')) throw new Error('U: delete buttons must hide when mounts editing is OFF');
if (mountsHtmlU.includes('<select')) throw new Error('U: the mount type select must hide when mounts editing is OFF');
if (!mountsHtmlU.includes('<span class="mb-name">Main</span>')) throw new Error('U: the mount type must show as text when mounts editing is OFF');
// оружие остаётся карточкой, степпер Limited — на месте
XU.addWeaponByIndex(0, DBU.weapons.findIndex(w=>w.n==='Assault Rifle'));
mountsHtmlU = elU['mounts'].innerHTML;
if (!mountsHtmlU.includes('Штурмовая винтовка')) throw new Error('U: the weapon card must stay visible in view mode');
if (mountsHtmlU.includes('delWeapon')) throw new Error('U: the weapon delete button must hide in view mode');
// таланты: по умолчанию — строки текстом, без полей и удаления
SU.talents.push({name:'',rank:1}); SU.talents[0].name = 'Ace'; XU.renderLists();
if (elU['talentsHint'].style.display !== 'none') throw new Error('U: the talents hint must hide when talents editing is OFF');
if (elU['talentAddRow'].style.display !== 'none') throw new Error('U: the talent search and + Talent button must hide when talents editing is OFF');
let talHtmlU = elU['talents'].innerHTML;
if (talHtmlU.includes('<input') || talHtmlU.includes('<select') || talHtmlU.includes('delRow')) throw new Error('U: talent rows must not contain inputs, selects or delete buttons in view mode');
if (!talHtmlU.includes('Ас I')) throw new Error('U: talent rows must show the name and rank as one text in view mode');
if (talHtmlU.includes('<span class="dim">I</span>')) throw new Error('U: the talent rank must not hang in a separate column in view mode');
// триггеры: по умолчанию — строки текстом; подсказка про правила скрыта (v262: edit-only)
SU.triggers.push({name:'',bonus:2}); SU.triggers[0].name = 'Act Unseen or Unheard'; XU.renderLists();
if (elU['triggerAddRow'].style.display !== 'none') throw new Error('U: the trigger search and + Trigger button must hide when triggers editing is OFF');
let trigHtmlU = elU['triggers'].innerHTML;
if (trigHtmlU.includes('<input') || trigHtmlU.includes('delRow')) throw new Error('U: trigger rows must not contain inputs or delete buttons in view mode');
if (!trigHtmlU.includes('Действовать незаметно') || !trigHtmlU.includes('+2')) throw new Error('U: trigger rows must show the name and bonus as text in view mode');
// включить — контролы возвращаются
XU.toggleEdit('mounts'); XU.toggleEdit('talents'); XU.toggleEdit('triggers');
if (!XU.editOn('mounts') || !XU.editOn('talents') || !XU.editOn('triggers')) throw new Error('U: toggling must turn editing ON');
if (!elU['mounts'].innerHTML.includes('<select')) throw new Error('U: the mount type select must return when mounts editing is ON');
if (!elU['talents'].innerHTML.includes('<input')) throw new Error('U: talent inputs must return when talents editing is ON');

// PHASE V: v24 — тоггл редактирования в остальных блоках
// (v240: по умолчанию редактирование ВЫКЛЮЧЕНО — чистый вид)
const { X: XV, S: SV, DB: DBV, elements: elV, g: gV } = runEval({});
// v328: чистый лист без стартовых систем — добавляем их явно
XV.addSystemByIndex(DBV.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
XV.addSystemByIndex(DBV.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
XV.addSystemByIndex(DBV.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
['systems','mech','pilot','core'].forEach(b=>{ if (XV.editOn(b)) throw new Error('V: editing must be OFF by default for ' + b); }); // v330: licenses — отдельный блок убран, лицензии в карте пилота
if (!elV['statsCard'].classList.contains('view') || !elV['pilotCard'].classList.contains('view')) throw new Error('V: static cards must have the view class by default'); // v66: coreCard удалена, осталась только пара stats/pilot
// системы: по умолчанию — поиск, добавление и ✕ скрыты, карточки остаются
if (elV['systemsHint'].style.display !== 'none' || elV['systemAddRow'].style.display !== 'none') throw new Error('V: the systems search, hint and add button must hide when systems editing is OFF');
let sysHtmlV = elV['systems'].innerHTML;
if (sysHtmlV.includes('delRow')) throw new Error('V: system delete buttons must hide when systems editing is OFF');
if (!sysHtmlV.includes('Заряды HEX образца Б')) throw new Error('V: the system cards must stay visible in view mode');
// лицензии: по умолчанию — строки текстом, фильтр и секция фрейма скрыты (v330: по тогглу пилота)
SV.pilot.licenses.push({name:'Blackbeard', rank:2}); XV.renderLists();
if (elV['licenseFilterRow'].style.display !== 'none' || elV['licensesHint'].style.display !== 'none' || elV['licenseAddRow'].style.display !== 'none') throw new Error('V: the license filter, hint and add button must hide when pilot editing is OFF');
let licHtmlV = elV['licenses'].innerHTML;
if (licHtmlV.includes('<input') || licHtmlV.includes('<select') || licHtmlV.includes('delLicense')) throw new Error('V: license rows must not contain inputs, selects or delete buttons in view mode');
if (!licHtmlV.includes('Чёрная Борода II')) throw new Error('V: license rows must show the name and rank as one text in view mode');
if (licHtmlV.includes('<span class="dim">II</span>')) throw new Error('V: the license rank must not hang in a separate column in view mode');
// статичные карточки: по умолчанию — класс view, поля как текст
if (!elV['statsCard'].classList.contains('view')) throw new Error('V: the Stats card must have the view class when mech editing is OFF');
if (!elV['pilotCard'].classList.contains('view')) throw new Error('V: the Pilot card must have the view class when pilot editing is OFF');

// v66: coreCard удалена — view-класс у неё больше не проверяется
if (elV['editToggleMech'].classList.contains('on')) throw new Error('V: the mech toggle must be OFF by default');
if (elV['coreDescBox'].innerHTML.includes('✎') || elV['traitsBox'].innerHTML.includes('✎')) throw new Error('V: the Core System edit buttons must hide when core editing is OFF');
// включить — всё возвращается (v330: лицензии — по тогглу пилота)
XV.toggleEdit('systems'); XV.toggleEdit('mech'); XV.toggleEdit('pilot'); XV.toggleEdit('core');
if (elV['statsCard'].classList.contains('view')) throw new Error('V: the view class must be removed when editing is back ON');
if (!elV['systems'].innerHTML.includes('delRow')) throw new Error('V: system delete buttons must return when systems editing is ON');
if (elV['coreDescBox'].innerHTML.includes('✎')) throw new Error('V: the Core System must stay read-only even when core editing is ON (v66)');
// v191-204: traits are read-only too now (renderDescBoxes passes editable=false —
// traits always come from the frame, like the Core System description)
if (elV['traitsBox'].innerHTML.includes('✎')) throw new Error('V: traits must stay read-only even when core editing is ON');

// PHASE W: v25 — слайдер-тогглы, удаление кнопки «Применить фрейм», «Описание» лишнее, единая модалка поиска
const { X: XW, S: SW, DB: DBW, elements: elW, g: gW } = runEval({});
// в статике не должно остаться встроенных полей поиска и их результатов
['mountPick-','systemPick','talentPick','triggerPick','framePick','mountResults-','systemResults','talentResults','triggerResults','frameResults','licenseDb','talentDb'].forEach(id=>{
  if (staticHtml.includes('id="'+id)) throw new Error('W: inline search ' + id + ' must be gone from the static HTML');
});
if (staticHtml.includes('applyFrame()')) throw new Error('W: the Apply Frame button must be gone');
// v191-204: "Редактирование" is allowed in aria-labels (accessibility, e.g. the pilot
// equipment toggle), but not as visible text
const noAria = staticHtml.replace(/aria-label="[^"]*"/g, '');
if (noAria.includes('Редактирование')) throw new Error('W: the word Редактирование must be gone from the visible static HTML');
if (!staticHtml.includes('id="searchView"')) throw new Error('W: the search view must exist');
if (staticHtml.includes('id="searchDlg"')) throw new Error('W: the search dialog must be gone (v258: fullscreen view, not a dialog)');
if (!staticHtml.includes("openSearch('system'") || !staticHtml.includes("openSearch('talent'") || !staticHtml.includes("openSearch('trigger'") || !staticHtml.includes("openSearch('license'") || !staticHtml.includes("openSearch('frame'")) throw new Error('W: every static block must have a search icon opening the search view');
// строки: удалённые ключи ушли, новые динамические — на месте
if (XW.STR.u009 || XW.STR.u157 || XW.STR.u069 || XW.STR.u005 || XW.STR.u059) throw new Error('W: removed strings u009/u157/u069/u005/u059 must not be in STR');
if (!XW.STR.edit_toggle || !XW.STR.search_ph_license) throw new Error('W: the new dynamic strings must be in STR');
if (!XW.STR.p002 || !XW.STR.p003 || !XW.STR.p009 || !XW.STR.p010) throw new Error('W: the moved search placeholders must stay in STR');
// тогглы — кнопки-слайдеры без текста (в статике — button.toggle, без чекбокса и слова;
// v240: по умолчанию выключены)
['editToggleMounts','editToggleTalents','editToggleTriggers','editToggleSystems','editToggleMech','editTogglePilot','editToggleCoreBonuses'].forEach(id=>{ // v66: editToggleCore удалён — у Core System больше нет редактирования; v330: editToggleLicenses удалён — лицензии в карте пилота
  if (!staticHtml.includes('<button type="button" class="toggle" id="' + id + '"')) throw new Error('W: toggle ' + id + ' must be a slider button in the static HTML');
  if (elW[id].classList.contains('on')) throw new Error('W: toggle ' + id + ' must be OFF by default');
});
if (staticHtml.includes('edit-toggle')) throw new Error('W: no checkbox toggles must remain in the static HTML');
if (!staticHtml.includes('id="licenseFilterToggle"')) throw new Error('W: the license filter checkbox must stay (it is not an edit toggle)');
// поиск оружия в маунтах — только при включённом редактировании (v240: по умолчанию выкл)
XW.toggleEdit('mounts');
if (!elW['mounts'].innerHTML.includes("openSearch('weapon'")) throw new Error('W: the mounts must have a search icon opening the search view');
XW.toggleEdit('mounts');
if (elW['editToggleMounts'].classList.contains('on')) throw new Error('W: the mounts slider must switch OFF');
// вид: открывается, показывает результаты, плейсхолдер — по виду поиска
// v339: на свежем сейве экран «Начало» открыт сам — закрываем его, чтобы
// тестировать поиск с главной (иначе закрытие поиска возвращало бы в «Начало»)
if (XW.startViewOpen()) XW.closeStart();
XW.openSearch('weapon', 0);
if (!XW.searchViewOpen()) throw new Error('W: openSearch must open the search view');
if (elW['mainContent'].style.display !== 'none' || elW['mainNav'].style.display !== 'none') throw new Error('W: openSearch must hide the main content and the navbar');
if (!elW['searchDlgResults'].innerHTML.includes('Штурмовая винтовка')) throw new Error('W: the weapon search view must show results');
if (!elW['searchDlgResults'].innerHTML.includes('closeSearchDlg()')) throw new Error('W: picking a result must close the view');
if (elW['searchDlgInput'].placeholder !== XW.L('ph_weapsearch')) throw new Error('W: the weapon search placeholder must be set');
XW.renderSearchResults('assault');
if (!elW['searchDlgResults'].innerHTML.includes('Штурмовая винтовка')) throw new Error('W: the view search must filter by query');
XW.renderSearchResults('xyz-no-such-weapon');
if (!elW['searchDlgResults'].innerHTML.includes('Ничего не найдено')) throw new Error('W: the view must show not-found');
XW.closeSearchDlg();
if (XW.searchViewOpen()) throw new Error('W: closeSearchDlg must close the search view');
if (elW['mainContent'].style.display !== '' || elW['mainNav'].style.display !== '') throw new Error('W: closeSearchDlg must restore the main content and the navbar');
XW.openSearch('system');
if (!elW['searchDlgResults'].innerHTML.includes('Заряды HEX образца Б')) throw new Error('W: the system search view must show results');
XW.openSearch('talent');
if (!elW['searchDlgResults'].innerHTML.includes('Ас')) throw new Error('W: the talent search view must show results');
XW.openSearch('trigger');
XW.renderSearchResults('угр');
if (!elW['searchDlgResults'].innerHTML.includes('Угрожать')) throw new Error('W: the trigger search view must find Угрожать by query');
XW.openSearch('frame');
if (!elW['searchDlgResults'].innerHTML.includes('Эверест')) throw new Error('W: the frame search view must show results');
XW.openSearch('license');
if (!elW['searchDlgResults'].innerHTML.includes('Чёрная Борода')) throw new Error('W: the license search view must show results');
if (elW['searchDlgResults'].innerHTML.includes('Эверест')) throw new Error('W: the license search view must not offer Everest');
// v361: переключение языка перерисовывает открытый поиск — список лицензий
// должен перейти на английский (и обратно), а не остаться на старом языке.
XW.setLang('en');
if (!elW['searchDlgResults'].innerHTML.includes('Blackbeard')) throw new Error('W: the license search must re-render in EN after a language switch (v361)');
if (elW['searchDlgResults'].innerHTML.includes('Чёрная Борода')) throw new Error('W: the license search must not keep RU names after a language switch (v361)');
XW.setLang('ru');
if (!elW['searchDlgResults'].innerHTML.includes('Чёрная Борода')) throw new Error('W: the license search must re-render back in RU after a language switch (v361)');
XW.closeSearchDlg();
// выбор в модалке добавляет, а «Описание» в карточках больше не пишется
// (v240: описание оружия показывается только при включённом редактировании —
// по умолчанию выкл, поэтому включаем маунты перед проверкой)
XW.toggleEdit('mounts');
XW.openSearch('weapon', 0);
const wIdx = DBW.weapons.findIndex(w=>w.n==='Assault Rifle');
XW.addWeaponByIndex(0, wIdx); XW.closeSearchDlg();
let mountsHtmlW = elW['mounts'].innerHTML;
if (!mountsHtmlW.includes('Штурмовая винтовка')) throw new Error('W: the picked weapon must be added');
if (mountsHtmlW.includes('Описание')) throw new Error('W: the word Описание must be gone from the weapon cards');
if (!mountsHtmlW.includes('Как и мехи GMS')) throw new Error('W: the description preview must stay as the summary');
if (!elW['coreDescBox'].innerHTML.includes('Активное — Разгон Реактора')) throw new Error('W: the Core System description must stay (v395: Power Up renamed to Разгон Реактора)');
if (elW['coreDescBox'].innerHTML.includes('Описание')) throw new Error('W: the word Описание must be gone from the Core System description');


// PHASE X: v26 — иконка поиска в ряду добавления; v170: порядок обратный — кнопка + КАСТОМ слева, поиск справа, без уточнения, что именно кастом
// v338: + КАСТОМ убран у талантов, триггеров и лицензий — там одна большая кнопка «+ Талант / + Триггер / + Лицензия» (как «+ Core Bonus»), открывающая поиск; + КАСТОМ остался только у систем
['talentSearchRow','triggerSearchRow','systemSearchRow'].forEach(id=>{
  if (staticHtml.includes('id="'+id+'"')) throw new Error('X: the standalone search row ' + id + ' must be gone');
});
['talentAddRow','triggerAddRow','systemAddRow','licenseAddRow'].forEach(id=>{
  if (!staticHtml.includes('id="'+id+'"')) throw new Error('X: the add row ' + id + ' must exist');
});
// системы: + КАСТОМ слева, поиск справа (как раньше)
{
  const rowIdx = staticHtml.indexOf('openSearch(\'system\')');
  const btnIdx = staticHtml.indexOf('id="addSystemBtn"');
  if (rowIdx < 0 || btnIdx < 0 || btnIdx > rowIdx) throw new Error('X: the system add button must be left of its search button');
}
if (!staticHtml.includes('>+ КАСТОМ<')) throw new Error('X: the systems add button must be the generic + КАСТОМ');
// таланты/триггеры/лицензии: одна большая кнопка вместо пары; + КАСТОМ там нет
for (const [btnId, kind, strKey, labelRu, labelEn] of [['searchTalentBtn','talent','u268','+ Талант','+ Talent'],['searchTriggerBtn','trigger','u269','+ Триггер','+ Trigger'],['searchLicenseBtn','license','u270','+ Лицензия','+ License']]) {
  const iId = staticHtml.indexOf('id="' + btnId + '"');
  if (iId < 0) throw new Error('X: the big ' + kind + ' button ' + btnId + ' must exist');
  if (staticHtml.includes('id="add' + kind[0].toUpperCase() + kind.slice(1) + 'Btn"')) throw new Error('X: the old ' + kind + ' + КАСТОМ button must be gone');
  const btnHtml = staticHtml.slice(staticHtml.lastIndexOf('<button', iId), staticHtml.indexOf('</button>', iId) + '</button>'.length);
  if (!btnHtml.includes('class="btn add"')) throw new Error('X: the big ' + kind + ' button must be a full-width .btn.add like + Core Bonus');
  if (!btnHtml.includes('openSearch(\'' + kind + '\')')) throw new Error('X: the big ' + kind + ' button must open search');
  if (!btnHtml.includes('data-i18n="' + strKey + '"')) throw new Error('X: the big ' + kind + ' button must use ' + strKey);
  if (!btnHtml.includes('>' + labelRu + '<')) throw new Error('X: the big ' + kind + ' button must say ' + labelRu);
  if (!XW.STR[strKey] || XW.STR[strKey].ru !== labelRu || XW.STR[strKey].en !== labelEn) throw new Error('X: STR ' + strKey + ' must be ' + labelRu + ' / ' + labelEn);
}
if (staticHtml.includes('>+ Система<')) throw new Error('X: the old button label + Система must be gone');
if (!XW.STR.u064 || XW.STR.u064.ru !== '+ Кастом Талант' || XW.STR.u088.ru !== '+ Кастом Триггер') throw new Error('X: the renamed button strings must be in STR');
// тоггл скрывает весь ряд добавления целиком (v240: по умолчанию выкл)
const { X: XX, S: SX, elements: elX } = runEval({});
if (elX['talentAddRow'].style.display !== 'none') throw new Error('X: the talent add row must hide when talents editing is OFF');
XX.toggleEdit('talents');
if (elX['talentAddRow'].style.display === 'none') throw new Error('X: the talent add row must show when talents editing is ON');
XX.toggleEdit('talents');
if (elX['triggerAddRow'].style.display !== 'none') throw new Error('X: the trigger add row must hide when triggers editing is OFF');
XX.toggleEdit('triggers');
if (elX['triggerAddRow'].style.display === 'none') throw new Error('X: the trigger add row must show when triggers editing is ON');
XX.toggleEdit('triggers');
if (elX['systemAddRow'].style.display !== 'none') throw new Error('X: the system add row must hide when systems editing is OFF');
XX.toggleEdit('systems');
if (elX['systemAddRow'].style.display === 'none') throw new Error('X: the system add row must show when systems editing is ON');
XX.toggleEdit('systems');


// PHASE Y: v27 — гаечный ключ на бегунке слайдера
// v191-204: the wrench SVG viewBox is now "8 1 15 14" (was "0 0 24 24"), and there are
// 8 edit toggles (CoreBonuses + PilotEquipment added; v330: Licenses toggle removed — licenses live in the Pilot card);
// the 9th knob is the language slider, which has no icon
const knobCount = (staticHtml.match(/<span class="knob"><svg viewBox="8 1 15 14"/g) || []).length;
if (knobCount !== 8) throw new Error('Y: all 8 toggle knobs must carry the wrench icon (found ' + knobCount + ')'); // v66: 9-й тоггл (Core System) удалён; v144: эмодзи заменён на оранжевый SVG-ключ
if (!staticHtml.includes('.toggle .knob') || !staticHtml.includes('display:flex')) throw new Error('Y: the knob must be a flex container centering the icon');


// PHASE Z: v28 — игровой режим: пояснения маунтов, SP-счётчик и предупреждение о лицензиях прячутся; ранги в один текст с именем
// (v240: по умолчанию редактирование выкл — сначала чистый вид, потом включаем)
const { X: XZ, S: SZ, DB: DBZ, elements: elZ, g: gZ } = runEval({});
// маунты: пояснение ёмкости есть при редактировании, нет в просмотре; тип маунта остаётся текстом
if (elZ['mounts'].innerHTML.includes('mount-cap')) throw new Error('Z: the mount capacity note must hide when mounts editing is OFF');
if (elZ['mounts'].innerHTML.includes('занимает ещё один маунт')) throw new Error('Z: the mount capacity explanation must hide when mounts editing is OFF');
if (!elZ['mounts'].innerHTML.includes('<span class="mb-name">Main</span>')) throw new Error('Z: the mount type must stay visible as text in view mode');
XZ.toggleEdit('mounts');
if (!elZ['mounts'].innerHTML.includes('mount-cap')) throw new Error('Z: the mount capacity note must show when mounts editing is ON');
XZ.toggleEdit('mounts');
if (elZ['mounts'].innerHTML.includes('mount-cap')) throw new Error('Z: the mount capacity note must hide again when mounts editing is OFF');
// системы: SP-счётчик — как сообщение готовности: зелёный только в редакторе, перерасход виден всегда (v294);
// v328: при 0 SP («ничего не выбрано») счётчик виден и без редактирования
if (elZ['spCounterRow'].style.display === 'none') throw new Error('Z: the 0-SP counter must stay visible when systems editing is OFF (v328)');
if (!elZ['spCounter'].textContent.includes('ничего не выбрано')) throw new Error('Z: the 0-SP counter must say nothing selected (v328)');
// v329: частичное использование — «свободно N», тоже видно без редактирования
XZ.addSystemByIndex(DBZ.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
if (!elZ['spCounter'].textContent.includes('свободно 4')) throw new Error('Z: partial SP must show the free SP (v329)');
if (elZ['spCounterRow'].style.display === 'none') throw new Error('Z: the partial-SP counter must stay visible when systems editing is OFF (v329)');
// после полного использования — зелёный счётчик прячется без редактирования
XZ.addSystemByIndex(DBZ.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
XZ.addSystemByIndex(DBZ.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
if (elZ['spCounterRow'].style.display !== 'none') throw new Error('Z: the SP counter must hide when systems editing is OFF and SP is fully used (v294)');
XZ.toggleEdit('systems');
if (elZ['spCounterRow'].style.display === 'none') throw new Error('Z: the SP counter must show when systems editing is ON (v294)');
XZ.toggleEdit('systems');
// таланты: ранг II в один текст с именем в просмотре
SZ.talents.push({name:'',rank:1}); SZ.talents[0].name = 'Ace'; SZ.talents[0].rank = 2; XZ.renderLists();
let talHtmlZ = elZ['talents'].innerHTML;
if (!talHtmlZ.includes('Ас II')) throw new Error('Z: the talent name and rank must be one text in view mode');
if (talHtmlZ.includes('<span class="dim">II</span>')) throw new Error('Z: the talent rank must not be a separate column in view mode');
// лицензии: ранг в один текст; предупреждение о нераспознанных лицензиях — только при редактировании (v330: по тогглу пилота)
SZ.pilot.licenses.push({name:'Blackbeard', rank:2}); SZ.pilot.licensesNote = 'Foo'; XZ.renderLists();
if (elZ['licensesNote'].style.display !== 'none') throw new Error('Z: the unrecognized-license note must hide when pilot editing is OFF');
XZ.toggleEdit('pilot');
if (elZ['licensesNote'].style.display === 'none') throw new Error('Z: the unrecognized-license note must show when pilot editing is ON and a note exists');
XZ.toggleEdit('pilot');
let licHtmlZ = elZ['licenses'].innerHTML;
if (!licHtmlZ.includes('Чёрная Борода II')) throw new Error('Z: the license name and rank must be one text in view mode');
if (licHtmlZ.includes('<span class="dim">II</span>')) throw new Error('Z: the license rank must not be a separate column in view mode');
if (elZ['licensesNote'].style.display !== 'none') throw new Error('Z: the unrecognized-license note must hide when pilot editing is OFF');
// без предупреждения — строка не показывается даже при редактировании
XZ.toggleEdit('pilot');
SZ.pilot.licensesNote = ''; XZ.renderLists();
if (elZ['licensesNote'].style.display !== 'none') throw new Error('Z: an empty unrecognized-license note must stay hidden');


// PHASE AA: v29 — описания (короткое целиком, длинное с «подробнее»/«свернуть»), без «SP N» в шапке систем, описание оружия — в теле карточки в обоих режимах (v262), версия в подвале
const { X: XAA, S: SAA, DB: DBAA, elements: elAA, g: gAA } = runEval({});
// v328: чистый лист без стартовых систем — добавляем систему явно для теста описаний
XAA.addSystemByIndex(DBAA.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
// версия трекера в подвале страницы
if (!staticHtml.includes('>v538</span>')) throw new Error('AA: the footer must show the tracker version');
// descBox: короткое описание — целиком, без <details>
const shortHtml = XAA.descBox('t-short', '', 'Короткое описание в одно предложение.', '', '', false);
if (shortHtml.includes('<details')) throw new Error('AA: a short description must not collapse into <details>');
if (!shortHtml.includes('Короткое описание в одно предложение.')) throw new Error('AA: a short description must show in full');
// descBox: длинное описание — абзац + «подробнее» в конце; хвост текста скрыт до раскрытия
const longText = 'Длинное описание. '.repeat(15) + 'ХВОСТ-ОПИСАНИЯ';
const longHtml = XAA.descBox('t-long', '', longText, '', '', false);
if (longHtml.includes('<details')) throw new Error('AA: a long description must not use <details> anymore');
if (!longHtml.includes('подробнее')) throw new Error('AA: a long description must offer «подробнее»');
if (longHtml.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: the truncated paragraph must not show the tail of the text');
if (!longHtml.includes('Длинное описание.')) throw new Error('AA: the truncated paragraph must show the start of the text');
XAA.openDesc('t-long');
const longOpenHtml = XAA.descBox('t-long', '', longText, '', '', false);
if (!longOpenHtml.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: an open description must show the full text');
if (!longOpenHtml.includes('свернуть')) throw new Error('AA: an open description must offer «свернуть»');
XAA.closeDesc('t-long');
if (XAA.descBox('t-long', '', longText, '', '', false).includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: closeDesc must collapse the description back to the paragraph');
// v279: descBox с коротким лимитом — для описания Core Power на главной
// (cut=120, ~3 строки); дефолт 240 для остальных описаний не меняется.
const coreCutHtml = XAA.descBox('t-core', '', longText, '', '', false, false, 120);
if (!coreCutHtml.includes('подробнее')) throw new Error('AA: a core description must offer «подробнее»');
if (coreCutHtml.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: the core cut must not show the tail of the text');
const coreCutText = coreCutHtml.replace(/<[^>]*>/g, '');
if (coreCutText.length > 140) throw new Error('AA: the core cut must be about 3 lines (120 chars + «подробнее»)');
const defaultCutText = XAA.descBox('t-def', '', longText, '', '', false).replace(/<[^>]*>/g, '');
if (defaultCutText.length < 200) throw new Error('AA: the default cut must still be ~240 chars for other descriptions');
// closeDesc: раскрытое описание системы сворачивается обратно в абзац
SAA.systems[0].desc = longText; XAA.renderLists();
let sysHtmlAA = elAA['systems'].innerHTML;
if (!sysHtmlAA.includes('подробнее')) throw new Error('AA: the long system description must offer «подробнее»');
if (sysHtmlAA.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: the system paragraph must not show the tail before opening');
XAA.openDesc('s-0');
if (!elAA['systems'].innerHTML.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: openDesc must expand the system description');
if (!elAA['systems'].innerHTML.includes('свернуть')) throw new Error('AA: the open system description must offer «свернуть»');
XAA.closeDesc('s-0');
if (elAA['systems'].innerHTML.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AA: closeDesc must collapse the system description');
// системы: «SP N» справа из шапки убрано, в мета-строке SP остался
sysHtmlAA = elAA['systems'].innerHTML;
if (sysHtmlAA.includes('<span class="dim" style="flex:0 0 auto">SP ')) throw new Error('AA: the system row header must not carry a separate SP label');
if (!sysHtmlAA.includes('2 SP')) throw new Error('AA: the system meta line must still show the SP cost');
// кастомная система: SP в мета-строке
SAA.systems.push({name:'Моя система', sp:3, desc:'Короткое.', lim:0});
XAA.renderLists();
sysHtmlAA = elAA['systems'].innerHTML;
if (!sysHtmlAA.includes('Моя система')) throw new Error('AA: the custom system must render');
if (!sysHtmlAA.includes('Кастомная система · SP 3')) throw new Error('AA: a custom system meta line must show its SP');
// оружие: описание — в теле карточки, в обоих режимах (v262: как системы;
// раньше — только при редактировании). Кнопка удаления — только при редактировании.
XAA.addWeaponByIndex(0, DBAA.weapons.findIndex(w=>w.n==='Assault Rifle'));
const wLast = SAA.mounts[0].weapons[SAA.mounts[0].weapons.length-1];
wLast.desc = 'Тестовое описание оружия для проверки.';
XAA.renderLists();
if (!elAA['mounts'].innerHTML.includes('Тестовое описание оружия')) throw new Error('AA: the weapon description must be in the card body in view mode (v262)');
if (elAA['mounts'].innerHTML.includes('delWeapon')) throw new Error('AA: in view mode the weapon delete button must be hidden');
XAA.toggleEdit('mounts');
if (!elAA['mounts'].innerHTML.includes('Тестовое описание оружия')) throw new Error('AA: the weapon description must stay in the card body when mounts editing is ON (v262)');
if (!elAA['mounts'].innerHTML.includes('delWeapon')) throw new Error('AA: in edit mode the weapon delete button must be present');
XAA.toggleEdit('mounts');
if (!elAA['mounts'].innerHTML.includes('Тестовое описание оружия')) throw new Error('AA: the weapon description must stay in the card body after leaving edit mode (v262)');


// PHASE AB: v30 — выбор фрейма вернулся на Мех: кнопка поиска справа от названия; подтверждение рассказывает про встроенное оружие
const { X: XAB, S: SAB, DB: DBAB, elements: elAB, g: gAB } = runEval({});
// секция фрейма в Пилоте ушла совсем, вместе с подсказкой и её строками
if (staticHtml.includes('id="frameSection"')) throw new Error('AB: the frame section must be gone from the Pilot tab');
if (staticHtml.includes('u010') || staticHtml.includes('u148')) throw new Error('AB: the frame hint and heading strings must be gone');
if (!('frame_iw_note' in XAB.STR)) throw new Error('AB: the integrated-weapon confirm note must exist in STR');
// кнопка поиска фрейма — справа от названия на вкладке Мех, только при редактировании
// (v240: по умолчанию выкл — сначала скрыта, потом включаем)
if (!staticHtml.includes('id="frameSearchBtn"')) throw new Error('AB: the frame search button must exist');
if (!staticHtml.includes("openSearch('frame')")) throw new Error('AB: the frame search button must open the frame search');
if (elAB['frameSearchBtn'].style.display !== 'none') throw new Error('AB: the frame search button must hide when mech editing is OFF');
if (elAB['mechFrameName'].textContent !== 'Эверест') throw new Error('AB: the frame name must stay visible as text in view mode');
XAB.toggleEdit('mech');
if (elAB['frameSearchBtn'].style.display === 'none') throw new Error('AB: the frame search button must show when mech editing is ON');
XAB.toggleEdit('mech');
// подтверждение смены фрейма: Ланкастер несёт встроенное оружие — про это сказано
gAB.confirmCalls.length = 0;
XAB.applyFrame('Lancaster');
if (!gAB.confirmCalls.some(m => /встроенное оружие фрейма/.test(m))) throw new Error('AB: the apply confirm must mention the integrated weapon for Lancaster');
if (SAB.mech.frame !== 'Lancaster') throw new Error('AB: accepting the confirm must set the frame to Lancaster');
if (elAB['mechFrameName'].textContent !== 'Ланкастер') throw new Error('AB: the Mech tab must show the new frame name');
// Чёрная Борода без встроенного оружия — про него в подтверждении ничего нет
gAB.confirmCalls.length = 0;
XAB.applyFrame('Blackbeard');
if (gAB.confirmCalls.some(m => /встроенное оружие фрейма/.test(m))) throw new Error('AB: the apply confirm must not mention an integrated weapon for Blackbeard');


// PHASE AC: v32 — «свернуть» как синяя ссылка в конце текста; трейты фрейма отдельной карточкой целиком; Core Bonuses/Gear убраны; Stress ☢️, Overcharge ⚡
const { X: XAC, S: SAC, DB: DBAC, elements: elAC, g: gAC } = runEval({});
// «свернуть» — синяя ссылка в конце полного текста, а не кнопка под ним
const longTextAC = 'Длинное описание. '.repeat(15) + 'ХВОСТ-ОПИСАНИЯ';
XAC.openDesc('t-long');
const longOpenHtmlAC = XAC.descBox('t-long', '', longTextAC, '', '', false);
if (!longOpenHtmlAC.includes('<button class="desc-more" onclick="closeDesc')) throw new Error('AC: «свернуть» must be an inline link (desc-more) at the end of the text');
if (longOpenHtmlAC.includes('<button class="btn"')) throw new Error('AC: the expanded description must not have a bordered button below the text');
if (!longOpenHtmlAC.includes('ХВОСТ-ОПИСАНИЯ')) throw new Error('AC: the open description must show the full text');
// трейты фрейма — отдельная карточка, всегда целиком, без «подробнее»
if (!staticHtml.includes('id="traitsCard"')) throw new Error('AC: frame traits must live in their own card');
if (!(staticHtml.indexOf('id="traitsCard"') < staticHtml.indexOf('id="traitsBox"'))) throw new Error('AC: the traits box must sit inside the traits card');
// v375: the status reference moved into the ref panel on the Mech tab
// (it was in Rules in v219–v374); it lives in the status pane, after
// Core Power and before Stats.
const statusPaneIdx = staticHtml.indexOf('id="refPane-status"');
if (statusPaneIdx < 0) throw new Error('AC: the status pane must exist in the ref panel');
if (!(statusPaneIdx < staticHtml.indexOf('id="corePanel"') && statusPaneIdx < staticHtml.indexOf('id="statsCard"'))) throw new Error('AC: the status reference (u233) must live in the ref panel on the Mech tab (v375, v397: ref panel moved to the top)');
if (!staticHtml.slice(statusPaneIdx, staticHtml.indexOf('id="statsCard"')).includes('id="statusRef"')) throw new Error('AC: the status pane must hold the #statusRef list');
SAC.mech.traits = 'Трейт один: длинный текст трейта. '.repeat(12);
XAC.renderLists();
if (!elAC['traitsBox'].innerHTML.includes('Трейт один: длинный текст трейта.')) throw new Error('AC: the traits card must show the traits text');
if (elAC['traitsBox'].innerHTML.includes('подробнее')) throw new Error('AC: traits must never collapse into «подробнее»');
if (!elAC['traitsBox'].innerHTML.includes('Трейт один: длинный текст трейта. Трейт один: длинный текст трейта. Трейт один: длинный текст трейта. Трейт один: длинный текст трейта.')) throw new Error('AC: the traits card must show the whole long text, not a truncated paragraph');
// Старая карточка «Core Bonuses и снаряжение» пилота убрана с вкладки Пилота.
// v330: Заметки переехали вниз вкладки Пилота, а Core Bonuses — вниз вкладки Меха.
// v39: Core Bonuses вернулись как полноценный пикер (фаза AK) — поле pilot.coreBonuses снова в сейве, запрещён только gear.
if (staticHtml.includes('Core Bonuses и снаряжение') || staticHtml.includes('pilot.gear')) throw new Error('AC: the old Core Bonuses / pilot Gear card must be gone');
if ('gear' in SAC.pilot) throw new Error('AC: the Gear field must be gone from the save');
if (!staticHtml.includes('Заметки')) throw new Error('AC: the notes must stay');
// v191-204: the resource icons are gone — Stress/Overcharge are plain help buttons
// opening the stat reference (the emoji icons were removed as ugly, v113)
if (!staticHtml.includes(`onclick="showStatRef('stress')">Stress</button>`)) throw new Error('AC: Stress must be a help button opening its reference');
if (!staticHtml.includes('onclick="showOverchargeRef()">Overcharge</button>')) throw new Error('AC: Overcharge must be a help button opening its reference');
if (staticHtml.includes('class="ico"')) throw new Error('AC: the resource icons must be gone');


// PHASE AD: v33 — System Points переехал из HASE в Системы; счётчик виден всегда (v255)
const { X: XAD, S: SAD, DB: DBAD, elements: elAD, g: gAD } = runEval({});
// v191-204: the SP capacity field (spCapRow) is gone — SP is fully derived now
// (frame SP + Grit + floor(Systems/2)), so the separate readonly field was removed;
// SP shows only as the spCounter button in the Systems card
if (!staticHtml.includes('id="spCounterRow"')) throw new Error('AD: the SP counter must live in the Systems card');
if (!staticHtml.includes(`onclick="showStatRef('sp')"`)) throw new Error('AD: the SP counter must open the SP reference');
if (staticHtml.includes('id="spCapRow"')) throw new Error('AD: the old SP capacity field must be gone');
// SP-счётчик — как сообщение готовности: зелёный только в редакторе систем (v294);
// v328: при 0 SP («ничего не выбрано») счётчик виден и без редактирования
if (elAD['spCounterRow'].style.display === 'none') throw new Error('AD: the 0-SP counter must stay visible when systems editing is OFF (v328)');
XAD.addSystemByIndex(DBAD.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
XAD.addSystemByIndex(DBAD.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
XAD.addSystemByIndex(DBAD.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
if (elAD['spCounterRow'].style.display !== 'none') throw new Error('AD: the SP counter must hide when systems editing is OFF and SP is fully used (v294)');
XAD.toggleEdit('systems');
if (elAD['spCounterRow'].style.display === 'none') throw new Error('AD: the SP counter must show when systems editing is ON (v294)');
XAD.toggleEdit('systems');
// подсказка HASE видна только при редактировании Статов (тоггл mech)
if (!staticHtml.includes('id="haseHint"')) throw new Error('AD: the HASE explanation must have an id to hide in view mode');
if (elAD['haseHint'].style.display !== 'none') throw new Error('AD: the HASE explanation must hide when Stats editing is OFF');
XAD.toggleEdit('mech');
if (elAD['haseHint'].style.display === 'none') throw new Error('AD: the HASE explanation must show when HASE editing is ON');
XAD.toggleEdit('mech');
// в сетке HASE осталось 9 полей (3×3 на телефоне), без System Points
const statsHtmlAD = staticHtml.split('id="statsCard"')[1].split('u065')[0];
if ((statsHtmlAD.match(/<input/g) || []).length !== 13) throw new Error('AD: the Stats card must have 13 inputs (name + 12 stats incl. Grit), found ' + ((statsHtmlAD.match(/<input/g) || []).length));
const statTableHtmlAD = statsHtmlAD.split('class="stat-table"')[1];
if ((statTableHtmlAD.match(/<input/g) || []).length !== 12) throw new Error('AD: the stats table must have 12 fields (HASE 4 + Size/Speed/Sensors/Tech 4 + Armor/Grit/Evasion/EDef 4), found ' + ((statTableHtmlAD.match(/<input/g) || []).length));
if (statsHtmlAD.includes('data-f="mech.sp"')) throw new Error('AD: the Stats card must not reference mech.sp anymore');


// PHASE AE: v34 — фичи таланта аддитивные: на ранге III видны фичи I, II и III
const { X: XAE, S: SAE, DB: DBAE, elements: elAE, g: gAE } = runEval({});
XAE.addTalentByIndex(DBAE.talents.findIndex(t=>t.n==='Ace'));
const aceT = SAE.talents[SAE.talents.length - 1];
aceT.rank = 3;
XAE.renderLists();
const talentsHtml = elAE['talents'].innerHTML;
if (!talentsHtml.includes('Акробатика') || !talentsHtml.includes('Форсаж') || !talentsHtml.includes('Сверхзвук')) throw new Error('AE: a rank III talent must show the features of ranks I, II and III');
if (!talentsHtml.includes('I. Акробатика:') || !talentsHtml.includes('II. Форсаж:') || !talentsHtml.includes('III. Сверхзвук:')) throw new Error('AE: each shown feature must carry its rank numeral');
aceT.rank = 2;
XAE.renderLists();
const talentsHtml2 = elAE['talents'].innerHTML;
if (!talentsHtml2.includes('Акробатика') || !talentsHtml2.includes('Форсаж')) throw new Error('AE: a rank II talent must show the features of ranks I and II');
if (talentsHtml2.includes('Сверхзвук')) throw new Error('AE: a rank II talent must not show the rank III feature');
aceT.rank = 1;
XAE.renderLists();
const talentsHtml1 = elAE['talents'].innerHTML;
if (!talentsHtml1.includes('Акробатика')) throw new Error('AE: a rank I talent must show its rank I feature');
if (talentsHtml1.includes('Форсаж') || talentsHtml1.includes('Сверхзвук')) throw new Error('AE: a rank I talent must not show higher-rank features');


// PHASE AF: v35 — карточка «Лицензии и фрейм» переименована просто в «Лицензии»
const { X: XAF, S: SAF, DB: DBAF, elements: elAF, g: gAF } = runEval({});
if (XAF.STR.u089.ru !== 'Лицензии') throw new Error('AF: the licenses card heading must be just «Лицензии» in RU');
if (XAF.STR.u089.en !== 'Licenses') throw new Error('AF: the licenses card heading must be just «Licenses» in EN');
if (staticHtml.includes('Лицензии и фрейм') || staticHtml.includes('Licenses & Frame')) throw new Error('AF: no «Лицензии и фрейм» heading must remain anywhere');
// подсказка про фильтр по-прежнему объясняет правило про фреймы (это не заголовок)
if (!XAF.STR.u091.ru.includes('фрейм доступен со II ранга')) throw new Error('AF: the license filter hint must still explain the frame rank rule');


// PHASE AG: v36 — максимумы ресурсов по правилам (фрейм + HASE) + кнопка ремонта в блоке правил
const { X: XAG, S: SAG, DB: DBAG, elements: elAG, g: gAG } = runEval({});
// Everest: hp 10, heatcap 6, repcap 5, structure 4, stress 4 (база фрейма)
XAG.set('mech.frame', 'Everest');
XAG.set('pilot.hull', 2); XAG.set('pilot.engineering', 1);
XAG.recalcDerived();
if (XAG.get('mech.hpMax') !== 14) throw new Error('AG: HP max must be frame HP 10 + Hull 2x2 = 14');
if (XAG.get('mech.heatMax') !== 7) throw new Error('AG: Heat max must be frame heatcap 6 + Engineering 1 = 7');
if (XAG.get('mech.repairsMax') !== 6) throw new Error('AG: Repairs max must be frame repcap 5 + floor(Hull 2/2) = 6');
if (XAG.get('mech.structureMax') !== 4) throw new Error('AG: Structure max must be the frame structure (4)');
if (XAG.get('mech.stressMax') !== 4) throw new Error('AG: Stress max must be the frame stress (4)');
// обрезка текущего значения до нового максимума
XAG.set('mech.hp', 20); XAG.recalcDerived();
if (XAG.get('mech.hp') !== 14) throw new Error('AG: current HP above the new max must be clamped to 14');
// Hull 0 → максимумы возвращаются к базовым значениям фрейма
XAG.set('pilot.hull', 0); XAG.set('pilot.engineering', 0); XAG.recalcDerived();
if (XAG.get('mech.hpMax') !== 10 || XAG.get('mech.heatMax') !== 6 || XAG.get('mech.repairsMax') !== 5) throw new Error('AG: at HASE 0 the maxes must be the frame base values');
// v279: кнопка «Полный ремонт (отдых)» убрана с вкладки Меха — функционал
// переехал в блок «Отдых и полный ремонт» (v375: в панель справок на главной):
// две жёлтые кнопки без рамок — «Применить 1 час отдыха» после списка отдыха и
// «Применить Полный Ремонт» после списка полного ремонта.
const restIdx = staticHtml.indexOf('id="refPane-rest"');
const restCloseIdx = staticHtml.indexOf('id="statsCard"', restIdx);
const restBlock = staticHtml.slice(restIdx, restCloseIdx);
const restBtnIdx = restBlock.indexOf('onclick="applyRest()"');
const fullBtnIdx = restBlock.indexOf('onclick="fullRepair()"');
const restListIdx = restBlock.indexOf('data-i18n="u054"');
const fullListIdx = restBlock.indexOf('data-i18n="u058"');
if (restBtnIdx < 0 || fullBtnIdx < 0) throw new Error('AG: the Rest & Full Repair block must carry both apply buttons');
if (!(restListIdx > 0 && restListIdx < restBtnIdx && restBtnIdx < fullListIdx && fullListIdx < fullBtnIdx)) throw new Error('AG: the rest button must sit after the rest list, the full repair button after the full repair list');
const restBtnTag = (restBlock.match(/<button[^>]*onclick="applyRest\(\)"[^>]*>/) || [])[0];
if (!restBtnTag || !restBtnTag.includes('primary')) throw new Error('AG: the rest button must be primary (v377)');
const fullBtnTagAG = (restBlock.match(/<button[^>]*onclick="fullRepair\(\)"[^>]*>/) || [])[0];
if (!fullBtnTagAG || !fullBtnTagAG.includes('primary')) throw new Error('AG: the full repair button must be primary (v377)');
if (!/#refPane-rest\s+\.btn\s*\{[^}]*width:100%/.test(staticHtml)) throw new Error('AG: the rest pane buttons must be full-width (v377)');
if (staticHtml.includes('data-i18n="u014"') || XAG.STR.u014) throw new Error('AG: the old full-repair button label (u014) must be gone');
if (XAG.STR.apply_rest.ru !== 'Применить 1 час отдыха') throw new Error('AG: the rest button label must be «Применить 1 час отдыха»');
if (XAG.STR.apply_full_repair.ru !== 'Применить Полный Ремонт') throw new Error('AG: the full repair button label must be «Применить Полный Ремонт»');
if (staticHtml.includes('data-i18n="u015"') || XAG.STR.u015) throw new Error('AG: the redundant full-repair explanation (u015) must be gone');
// v375: the Full Repair button lives in the ref panel's rest pane on the Mech
// tab now (removed from the Mech tab in v279, then moved with the Rest block
// from Rules into the panel). It must appear exactly once, inside the panel.
const mechIdxAG = staticHtml.indexOf('id="tab-mech"');
const rulesIdxAG = staticHtml.indexOf('id="tab-rules"');
const mechHtmlAG = staticHtml.slice(mechIdxAG, rulesIdxAG);
if ((mechHtmlAG.split('onclick="fullRepair()"').length - 1) !== 1) throw new Error('AG: the Full Repair button must appear exactly once on the Mech tab (v375)');
const panelIdxAG = mechHtmlAG.indexOf('id="refPanel"');
if (panelIdxAG < 0 || !mechHtmlAG.slice(panelIdxAG).includes('onclick="fullRepair()"')) throw new Error('AG: the Full Repair button must live inside the ref panel (v375)');
// HASE-инпуты по-прежнему есть и привязаны к данным
if (!staticHtml.includes('data-f="pilot.hull"') || !staticHtml.includes('data-f="pilot.engineering"')) throw new Error('AG: the HASE inputs must still be bound');


// PHASE AH: v37 — загрузка пересчитывает максимумы (лечит устаревший сейв)
// Сейв тестового браузера: имя фрейма «Blackbeard», а максимумы от Эвереста (HP 10, Heat 6).
// У Чёрной Бороды HP 12, Heat Cap 4 — загрузка должна их исправить.
const staleAH = JSON.parse(JSON.stringify(S));
staleAH.mech.frame = 'Blackbeard';
staleAH.mech.hpMax = 10;
staleAH.mech.heatMax = 6;
staleAH.mech.repairsMax = 5;
staleAH.pilot.hull = 0; staleAH.pilot.agility = 0; staleAH.pilot.systems = 0; staleAH.pilot.engineering = 0;
staleAH.pilot.licenses = []; // v191-204: Grit (from licenses) feeds hpMax now, so a clean
// stale save must have no licenses — otherwise the leftover Blackbeard II (LL 2,
// Grit 1) from the earlier phases would raise the expected hpMax to 13
const storeAH = { 'lancer-tracker-v1': JSON.stringify(staleAH) };
const rAH = runEval(storeAH);
const SAH = rAH.S;
if (SAH.mech.frame !== 'Blackbeard') throw new Error('AH: the stale save frame must stay Blackbeard');
if (SAH.mech.hpMax !== 12) throw new Error('AH: on load, a stale HP max (10, Everest) for Blackbeard must be corrected to 12');
if (SAH.mech.heatMax !== 4) throw new Error('AH: on load, a stale Heat max (6, Everest) for Blackbeard must be corrected to 4');
if (SAH.mech.repairsMax !== 5) throw new Error('AH: Repairs max must stay 5 (both frames have repcap 5)');
// свежий сейв (Everest) загрузкой не портится
const rAH2 = runEval({});
if (rAH2.S.mech.hpMax !== 10 || rAH2.S.mech.heatMax !== 6) throw new Error('AH: a fresh Everest save must keep its maxes');


// PHASE AI: v38 — Personalizations (+2 HP); раскладка счётчиков — v39 (откат к 2 колонкам)
// Personalizations — единственная система в данных, дающая +2 к максимуму HP
const { X: XAI, S: SAI, DB: DBAI, elements: elAI, g: gAI } = runEval({});
XAI.set('mech.frame', 'Everest');
XAI.set('pilot.hull', 0); XAI.set('pilot.engineering', 0);
XAI.recalcDerived();
if (XAI.get('mech.hpMax') !== 10) throw new Error('AI: Everest HP max must be 10 without Personalizations');
SAI.systems.push({name:'Personalizations', sp:0, desc:''});
XAI.recalcDerived();
if (XAI.get('mech.hpMax') !== 12) throw new Error('AI: with Personalizations equipped, HP max must be 10 + 2 = 12');
XAI.set('pilot.hull', 2); XAI.recalcDerived();
if (XAI.get('mech.hpMax') !== 16) throw new Error('AI: with Hull 2 and Personalizations, HP max must be 10 + 4 + 2 = 16');
SAI.systems = SAI.systems.filter(s => s.name !== 'Personalizations');
XAI.recalcDerived();
if (XAI.get('mech.hpMax') !== 14) throw new Error('AI: after removing Personalizations, HP max must return to 10 + 4 = 14');
// счётчики ресурсов — v191-204: одна колонка (stat bars), каждый ресурс на своей строке
if (!staticHtml.includes('class="grid res-grid single-col"')) throw new Error('AI: the resources grid must carry the res-grid single-col classes');
if (!/\.res-grid\.single-col\s*\{[^}]*grid-template-columns:\s*1fr/.test(staticHtml)) throw new Error('AI: the single-col resources grid must be one column');
const nowrapUses = (staticHtml.match(/white-space:nowrap/g) || []).length;
// шесть разрешённых nowrap: ellipsis имени фрейма, индикатор шага мастера (v57),
// тег статуса (v114 — двуязычное имя не рвётся; тег в flex-wrap, страница не разъезжается),
// подпись фрейма (v191-204 — «Фрейм (Size 1)» не рвётся), однострочная дельта
// (v275 — .delta-container: без nowrap текст «−19 hp · −1 Structure» переносился,
// потому что ширина ограничена 150px .ring-wrap, и дельта вылезала за полосу .res-top)
// и кнопки панели справок (v380 — 5 глифов типов действий не должны рваться на строки)
if (nowrapUses !== 6 || !staticHtml.includes('.frame-ro { font-size:16px; font-weight:600; padding:9px 0; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;') || !staticHtml.includes('.wizard-progress{') || !staticHtml.includes('.frame-label {') || !staticHtml.includes('.ref-btn {')) throw new Error('AI: the counter value must wrap (no nowrap); the only allowed nowrap uses are the frame-name ellipsis, the wizard progress, the status tag, the frame label, the one-line delta container and the ref panel buttons (found ' + nowrapUses + ')');
if (!/\.res-grid\s*\{\s*margin-bottom:16px;\s*\}/.test(staticHtml)) throw new Error('AI: the resources grid must have a 16px bottom margin (gap before the rules buttons)');


// PHASE AJ: v39 — счётчики в 2 колонки, кнопки правил сдвинуты ниже (версия — фаза AA)
if (!staticHtml.includes('class="grid res-grid single-col"')) throw new Error('AJ: the resources grid must carry the res-grid single-col classes');
if (!/\.res-grid\s*\{\s*margin-bottom:16px;\s*\}/.test(staticHtml)) throw new Error('AJ: the resources grid must have a 16px bottom margin');
// v191-204: Overcharge is a help button ("Overcharge"), not a <details> block ("Оверчардж")
// v375: the Rest block moved from Rules into the ref panel on the Mech tab
// (v376: the button is the 🛏️ icon; «Отдых и ремонт» lives in its aria-label)
for (const t of ['Overcharge', 'Отдых и ремонт']) {
  if (!staticHtml.includes(t)) throw new Error('AJ: rules block missing: ' + t);
}

// PHASE AK: v39 — Core Bonuses (30 шт., корбук стр. 35/118/127/158/191/225)
const { X: XAK, S: SAK } = runEval({});
// данные: 6 у каждого из 5 производителей
if (!Array.isArray(XAK.CORE_BONUSES)) throw new Error('AK: CORE_BONUSES data must exist');
const CB = XAK.CORE_BONUSES;
if (CB.length !== 30) throw new Error('AK: there must be 30 core bonuses, got ' + CB.length);
const CB_CORPS = {};
CB.forEach(cb=>{ CB_CORPS[cb.corp] = (CB_CORPS[cb.corp]||0)+1; });
['GMS','IPS-N','SSC','HORUS','HA'].forEach(c=>{ if (CB_CORPS[c] !== 6) throw new Error('AK: ' + c + ' must have 6 core bonuses, got ' + (CB_CORPS[c]||0)); });
if (!CB.some(cb=>cb.n==='Reinforced Frame' && cb.corp==='IPS-N')) throw new Error('AK: Reinforced Frame must be IPS-N');
if (!CB.some(cb=>cb.n==='Superior By Design' && cb.corp==='HA')) throw new Error('AK: Superior By Design must be HA');
if (!CB.some(cb=>cb.n==='The Lesson of the Open Door' && cb.corp==='HORUS')) throw new Error('AK: Lesson of the Open Door must be HORUS');
// слоты: LL3 -> 1, LL6 -> 2, LL9 -> 3 (LL — сумма рангов лицензий, v55)
SAK.pilot.licenses = [{name:'Blackbeard', rank:2}];
if (XAK.coreBonusSlots() !== 0) throw new Error('AK: LL2 must give 0 core bonus slots');
SAK.pilot.licenses = [{name:'Blackbeard', rank:3}];
if (XAK.coreBonusSlots() !== 1) throw new Error('AK: LL3 must give 1 core bonus slot');
SAK.pilot.licenses = [{name:'Blackbeard', rank:3}, {name:'Lancaster', rank:3}];
if (XAK.coreBonusSlots() !== 2) throw new Error('AK: LL6 must give 2 core bonus slots');
SAK.pilot.licenses = [{name:'Blackbeard', rank:3}, {name:'Lancaster', rank:3}, {name:'Vlad', rank:3}];
if (XAK.coreBonusSlots() !== 3) throw new Error('AK: LL9 must give 3 core bonus slots');
// требования: GMS — всегда; IPS-N — 3 ранга за бонус (+3 за следующий)
// пилот: Blackbeard II + Lancaster I = 3 ранга IPS-N, LL3
SAK.pilot.licenses = [{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}];
const gms = XAK.findCoreBonus('Improved Armament');
if (!XAK.coreBonusAllowed(gms).ok) throw new Error('AK: a GMS core bonus must always be allowed');
const rf = XAK.findCoreBonus('Reinforced Frame');
const alRF = XAK.coreBonusAllowed(rf);
if (!alRF.ok || alRF.need !== 3 || alRF.have !== 3) throw new Error('AK: Reinforced Frame needs 3 IPS-N ranks; pilot has 3, got need=' + alRF.need + ' have=' + alRF.have);
const sbd = XAK.findCoreBonus('Superior By Design');
const alSBD = XAK.coreBonusAllowed(sbd);
if (alSBD.ok) throw new Error('AK: Superior By Design must be blocked without HA ranks (have=' + alSBD.have + ')');
// второй бонус IPS-N требует уже 6 рангов
SAK.pilot.coreBonuses = ['Reinforced Frame'];
const alRF2 = XAK.coreBonusAllowed(XAK.findCoreBonus('Sloped Plating'));
if (alRF2.ok || alRF2.need !== 6) throw new Error('AK: a second IPS-N bonus needs 6 ranks, got need=' + alRF2.need + ' ok=' + alRF2.ok);
// бонусы к максимумам: Reinforced Frame +5 HP, Superior By Design +2 Heat Cap
XAK.set('mech.frame', 'Everest');
XAK.set('pilot.hull', 0); XAK.set('pilot.engineering', 0);
SAK.pilot.coreBonuses = [];
XAK.recalcDerived();
// v191-204: Grit feeds HP now — the pilot here is LL3 (Blackbeard II + Lancaster I),
// so Grit is 2 and Everest HP max is 10 + 2 = 12, not 10
if (XAK.get('mech.hpMax') !== 12) throw new Error('AK: Everest HP max must be 10 + Grit 2 = 12 without Reinforced Frame, got ' + XAK.get('mech.hpMax'));
if (XAK.get('mech.heatMax') !== 6) throw new Error('AK: Everest Heat max must be 6 without Superior By Design');
SAK.pilot.coreBonuses = ['Reinforced Frame', 'Superior By Design'];
XAK.recalcDerived();
if (XAK.get('mech.hpMax') !== 17) throw new Error('AK: with Reinforced Frame, HP max must be 10 + 5 + Grit 2 = 17, got ' + XAK.get('mech.hpMax'));
if (XAK.get('mech.heatMax') !== 8) throw new Error('AK: with Superior By Design, Heat max must be 6 + 2 = 8, got ' + XAK.get('mech.heatMax'));
// добавление/удаление через API
SAK.pilot.coreBonuses = [];
XAK.addCoreBonusByIdx(CB.findIndex(cb=>cb.n==='Reinforced Frame'));
if (SAK.pilot.coreBonuses.length !== 1 || SAK.pilot.coreBonuses[0] !== 'Reinforced Frame') throw new Error('AK: addCoreBonusByIdx must add Reinforced Frame');
XAK.addCoreBonusByIdx(CB.findIndex(cb=>cb.n==='Reinforced Frame'));
if (SAK.pilot.coreBonuses.length !== 1) throw new Error('AK: adding the same core bonus twice must not duplicate it');
XAK.removeCoreBonus(0);
if (SAK.pilot.coreBonuses.length !== 0) throw new Error('AK: removeCoreBonus must remove the bonus');
// карточка и диалог — в статике
if (!staticHtml.includes('id="coreBonuses"')) throw new Error('AK: the Core Bonuses card container must exist');
if (!staticHtml.includes('id="cbView"')) throw new Error('AK: the Core Bonuses picker view must exist');
if (!staticHtml.includes('Core Bonuses')) throw new Error('AK: the Core Bonuses card title must exist');

// PHASE AL: v40 — максимум ресурсов как в Оверчарже: одно число в счётчике, «max: N» мелким внизу; Repairs без русского слова
const { X: XAL, S: SAL, elements: elAL } = runEval({});
XAL.set('mech.frame', 'Everest');
XAL.set('pilot.hull', 2); XAL.set('pilot.engineering', 1);
XAL.recalcDerived();
XAL.renderCounters();
const resVals = {hp:['10','14'], structure:['4','4'], heat:['0','7'], stress:['4','4'], repairs:['5','6']};
for (const [k, pair] of Object.entries(resVals)) {
  const [cur, mxv] = pair;
  const el = elAL['v-mech.' + k];
  if (!el) throw new Error('AL: counter element missing: v-mech.' + k);
  if (el.textContent.trim() !== cur) throw new Error('AL: v-mech.' + k + ' must show just the current value ' + cur + ', got ' + JSON.stringify(el.textContent));
  if (el.innerHTML.includes('/')) throw new Error('AL: v-mech.' + k + ' must not contain a slash/max');
  const mx = elAL['max-mech.' + k];
  if (!mx) throw new Error('AL: max line missing: max-mech.' + k);
  if (mx.textContent.trim() !== 'max: ' + mxv) throw new Error('AL: max-mech.' + k + ' must say "max: ' + mxv + '", got ' + JSON.stringify(mx.textContent));
}
// пилотский HP — как раньше, «v / max» в самом значении
const ph = elAL['v-pilot.hp'];
if (!ph || !ph.innerHTML.includes('/')) throw new Error('AL: pilot HP must still show "v / max"');
// статика: строки max-* есть, подпись Repairs — без «Ремонты»
['max-mech.hp','max-mech.structure','max-mech.heat','max-mech.stress','max-mech.repairs'].forEach(id=>{
  if (!staticHtml.includes('id="' + id + '"')) throw new Error('AL: static max line missing: ' + id);
});
if (staticHtml.includes('Repairs / Ремонты')) throw new Error('AL: the Repairs label must not contain the Russian word');
// v191-204: the Repairs label is a help button now, not a <label>
if (!staticHtml.includes(`onclick="showStatRef('repairs')">Repairs</button>`)) throw new Error('AL: the Repairs label must be just "Repairs"');

// PHASE AM: v41 — таблицы (Structure / Stress) переделаны в строки: на телефоне ничего не обрезается
// v269: the static rows are gone from Rules — the tables live only in the damage roll
// dialog now (result names, row counts and rolls are checked there, phase HK);
// the row CSS stays (the dialog rows use it).
if (staticHtml.includes('<table')) throw new Error('AM: no <table> must remain in the static HTML');
if ((staticHtml.match(/class="tbl-row"/g) || []).length !== 0) throw new Error('AM: no static table rows must remain (v269, rows live in the dialog)');
if (!staticHtml.includes('.tbl-row') || !staticHtml.includes('.tbl-roll')) throw new Error('AM: the row CSS must exist');
const { X: XAM } = runEval({});
for (const k of ['u023','u024','u025','u037','u038','u039']) {
  if (XAM.STR[k]) throw new Error('AM: removed table-header string ' + k + ' must not be in STR');
}
if (!XAM.STR.u026 || !XAM.STR.u041) throw new Error('AM: the row strings must stay in STR');

// PHASE AN: v42 — кнопка Core Power, вариант Б из макета: красная плашка, когда не использована; серая вдавленная, когда использована; отдельного индикатора нет
if (!staticHtml.includes('#coreBtn.cp-ready') || !staticHtml.includes('#coreBtn.cp-used')) throw new Error('AN: the Core Power button state CSS must exist');
if (staticHtml.includes('cp-indicator') || staticHtml.includes('coreIndicator')) throw new Error('AN: no separate Core Power indicator must exist');
const { X: XAN, S: SAN, elements: elAN } = runEval({});
const cbEl = elAN['coreBtn'];
if (!cbEl) throw new Error('AN: coreBtn element missing');
XAN.set('mech.coreUsed', 0);
XAN.renderCounters();
if (!cbEl.classList.contains('cp-ready') || cbEl.classList.contains('cp-used')) throw new Error('AN: unused Core Power must have cp-ready and not cp-used');
XAN.set('mech.coreUsed', 1);
XAN.renderCounters();
if (!cbEl.classList.contains('cp-used') || cbEl.classList.contains('cp-ready')) throw new Error('AN: used Core Power must have cp-used and not cp-ready');

// PHASE AO: v43 — плотные тексты переделаны в списки: System Trauma, Direct Hit, Destabilized Power Plant, Meltdown, подсказка HASE
const { X: XAO } = runEval({});
for (const k of ['u029','u031','u043','u045','u061']) {
  if (!XAO.STR[k] || !XAO.STR[k].ru || !XAO.STR[k].ru.includes('<ul>') || !XAO.STR[k].ru.includes('<li>')) throw new Error('AO: ' + k + ' ru must contain a list');
  if (!XAO.STR[k].en || !XAO.STR[k].en.includes('<ul>') || !XAO.STR[k].en.includes('<li>')) throw new Error('AO: ' + k + ' en must contain a list');
}
// статика: списки в теле страницы, HASE — <div> (в <p> список не влезает), CSS для списков есть
// v269: the 4 table lists left the static body with the tables — they render in the
// dialog from STR now (checked in HK); the static body keeps only the HASE list.
const bodyLists = (staticHtml.match(/<ul><li>/g) || []).length;
if (bodyLists !== 1) throw new Error('AO: the static body must contain exactly 1 list (HASE), found ' + bodyLists);
if (!staticHtml.includes('<div class="hint" id="haseHint"')) throw new Error('AO: haseHint must be a div, not a p');
if (staticHtml.includes('<p class="hint" id="haseHint"')) throw new Error('AO: haseHint must not be a p');
if (!staticHtml.includes('.tbl-row ul') || !staticHtml.includes('#haseHint ul')) throw new Error('AO: the list CSS must exist');
// факты не потеряны: ключевые числа и термины на месте (табличные — в диалоге, фаза HK)
for (const frag of ['Hull: +2 HP/очко', 'Engineering: +1 Heat Cap/очко']) {
  if (!staticHtml.includes(frag)) throw new Error('AO: list content missing: ' + frag);
}

// PHASE AP: v44 — кнопка Core Power одной высоты в обоих состояниях; панель — «прикрученная металлическая» с чёрно-жёлтыми полосами
const css = staticHtml.slice(0, staticHtml.indexOf('</style>'));
const readyRule = (css.match(/#coreBtn\.cp-ready \{[^}]*\}/) || [])[0] || '';
const usedRule = (css.match(/#coreBtn\.cp-used \{[^}]*\}/) || [])[0] || '';
if (!readyRule || !usedRule) throw new Error('AP: the Core Power button state rules must exist');
// v117: кнопка круглая, 60px; высота задана общим правилом .cp-round, а не совпадающими padding в состояниях
const roundRule = (css.match(/#coreBtn\.cp-round \{[^}]*\}/) || [])[0] || '';
if (!roundRule.includes('width:120px') || !roundRule.includes('height:120px') || !roundRule.includes('border-radius:50%')) throw new Error('AP: the Core Power button must be a 120px circle (same height in both states)');
if (readyRule.includes('height:') || usedRule.includes('height:')) throw new Error('AP: the button states must not override the height (it comes from the shared round rule)');
const panelRule = (css.match(/\.core-power \{[^}]*\}/) || [])[0] || '';
if (!panelRule.includes('repeating-linear-gradient(45deg, #ffd43b 0 10px, #10131a 10px 20px)')) throw new Error('AP: the Core Power panel must have black-and-yellow hazard stripes');
if (!panelRule.includes('border:3px solid transparent')) throw new Error('AP: the hazard stripes must be the panel border');

// PHASE AQ: v45 — в пикере Core Bonus нет кнопки «Добавить»: доступный бонус добавляется тапом по всей строке
const { X: XAQ, S: SAQ } = runEval({});
if (XAQ.STR.cb_add) throw new Error('AQ: the removed cb_add string must not be in STR');
const { X: XAQ2, S: SAQ2, elements: elAQ2 } = runEval({});
SAQ2.pilot.licenses = [{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}];
XAQ2.openCoreBonusPicker();
const listHtml = elAQ2['cbList'].innerHTML;
if (listHtml.includes('cb_add') || listHtml.includes('Добавить</button>')) throw new Error('AQ: the picker must not contain an Add button');
if (!listHtml.includes('cb-row')) throw new Error('AQ: the picker rows must carry the cb-row class');
// доступный бонус (GMS, слот есть) — строка кликабельна; недоступный (HA без лицензий) — нет
const gmsRow = (listHtml.match(/<div class="row cb-row" onclick="addCoreBonusByIdx\(\d+\)"/g) || []).length;
if (gmsRow < 6) throw new Error('AQ: all 6 GMS bonuses must be tappable rows, found ' + gmsRow);
if (!listHtml.includes('onclick="addCoreBonusByIdx(')) throw new Error('AQ: tappable rows must call addCoreBonusByIdx');
if (!staticHtml.includes('.cb-row')) throw new Error('AQ: the cb-row CSS must exist');
// тап по строке реально добавляет бонус и закрывает диалог
const before = (SAQ2.pilot.coreBonuses||[]).length;
XAQ2.addCoreBonusByIdx(0);
if ((SAQ2.pilot.coreBonuses||[]).length !== before + 1) throw new Error('AQ: tapping a row must add the bonus');

// PHASE AR: v46 — Grit «Grit (½ LL)»; ранг лицензии — дропдаун с римскими цифрами (широкий, заметный)
const { X: XAR } = runEval({});
if (XAR.STR.u084.ru !== 'Grit (½ LL)' || XAR.STR.u084.en !== 'Grit (½ LL)') throw new Error('AR: Grit label must be just "Grit (½ LL)"');
if (staticHtml.includes('Grit (авто:')) throw new Error('AR: the old Grit label must be gone');
if (!staticHtml.includes('lic-rank')) throw new Error('AR: the license rank select must carry the lic-rank class');
if (!staticHtml.includes('.row select.lic-rank')) throw new Error('AR: the lic-rank CSS must exist');
// опции ранга — римские цифры I/II/III
if (!html.includes("['I','II','III']")) throw new Error('AR: the license rank options must be Roman numerals');

// PHASE AS: v47 — «МЕХ» и HASE объединены в одну карточку «Статы» (вторая после ресурсов); иконки; компактный просмотр
const { X: XAS } = runEval({});
if (XAS.STR.u005 || XAS.STR.u059) throw new Error('AS: the removed u005/u059 strings must not be in STR');
if (XAS.STR.u165.ru !== 'Статы' || XAS.STR.u165.en !== 'Stats') throw new Error('AS: u165 must be "Статы"/"Stats"');
if (staticHtml.includes('id="mechCard"') || staticHtml.includes('id="haseCard"') || staticHtml.includes('id="editToggleHase"')) throw new Error('AS: the old Mech/HASE cards and the HASE toggle must be gone');
if (!staticHtml.includes('id="statsCard"')) throw new Error('AS: the merged Stats card must exist');
// порядок: ресурсы — первые, Статы — вторые (до Талантов)
const resPos = staticHtml.indexOf('class="res-top"');
const statsPos = staticHtml.indexOf('id="statsCard"');
const talPos = staticHtml.indexOf('u062');
if (!(resPos < statsPos && statsPos < talPos)) throw new Error('AS: Resources must come first, Stats second, Talents after');
// в карточке Статов: поля меха (имя/фрейм/размер/скорость) + 9 статов
const statsHtml = staticHtml.split('id="statsCard"')[1].split('u062')[0];
// v191-204: Size is no longer an input (mech.size) — it shows as text next to the frame name (mechSizeValue)
if (!statsHtml.includes('mech.name') || !statsHtml.includes('mechFrameName') || !statsHtml.includes('mechSizeValue') || !statsHtml.includes('mech.speed')) throw new Error('AS: the Stats card must hold the mech identity fields');
if (statsHtml.includes('mech.size')) throw new Error('AS: the old Size input must be gone');
['pilot.hull','pilot.agility','pilot.systems','pilot.engineering','mech.armor','mech.evasion','mech.edef','mech.sensors','mech.tech'].forEach(f=>{ if (!statsHtml.includes(f)) throw new Error('AS: the Stats card must hold ' + f); });
// v113: эмодзи-иконки убраны из статов (некрасивые, решение об иконках отложено)
['❤️','💨','💻','⚙️','🛡️','🌀','📡','🔭','🎯','📏','🏃'].forEach(ic=>{ if (statsHtml.includes(ic)) throw new Error('AS: stat emoji icon ' + ic + ' must be gone from the Stats card'); });
// компактный просмотр: подпись и значение в одну строку
if (!staticHtml.includes('#statsCard.view')) throw new Error('AS: the compact view-mode CSS for the Stats card must exist');
if (!staticHtml.includes('#statsCard.view .grid input[type="number"]')) throw new Error('AS: the compact number width must be set in view mode');

// PHASE AT: v48 — статы в 2 колонки в просмотре на телефоне; сетки не выталкивают контент за экран
if (!staticHtml.includes('.stat-row.cols-4 { grid-template-columns:repeat(4, minmax(0,1fr));')) throw new Error('AT: the 4-column stat rows must use minmax(0,1fr) so columns can shrink');
if (!staticHtml.includes('.grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr));')) throw new Error('AT: grids must use minmax(0,1fr) so columns can shrink');

if (!staticHtml.includes('.frame-ro { font-size:16px; font-weight:600; padding:9px 0; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;')) throw new Error('AT: the frame name must truncate with an ellipsis instead of pushing the column off-screen');

// PHASE AU: v49 — фрейм под именем (оба на всю ширину), без иконки 🤖; разделители до и после HASE
const statsHtmlAU = staticHtml.split('id="statsCard"')[1].split('u062')[0];
if (!statsHtmlAU.includes('grid-column:1 / -1')) throw new Error('AU: the name row must span the full width');
// v191-204: the frame row spans full width via CSS now (#statsCard .frame-field),
// not an inline style — so only one inline full-width row (name) remains
if ((statsHtmlAU.match(/grid-column:1 \/ -1/g) || []).length !== 1) throw new Error('AU: exactly one inline full-width row (name) must remain');
if (!staticHtml.includes('#statsCard .frame-field { grid-column:1 / -1;')) throw new Error('AU: the frame row must span the full width via CSS');
if (html.includes('🤖')) throw new Error('AU: the robot icon must be removed from the Frame label');
// v113: разделителей .stat-div больше нет — HASE выделена первой строкой таблицы, защита — третьей
const rowsAU = statsHtmlAU.split('class="stat-row');
['pilot.hull','pilot.agility','pilot.systems','pilot.engineering'].forEach(f=>{ if (!rowsAU[1].includes(f)) throw new Error('AU: HASE stat ' + f + ' must sit in the first stat row'); });
if (rowsAU[1].includes('mech.armor')) throw new Error('AU: the defense stats must come in a later row, not with HASE');

// PHASE AV: v50 — в поиске систем «подробнее» раскрывает полное описание, «свернуть» возвращает обрезку
const { X: XAV, DB: DBAV, elements: elAV } = runEval({});
XAV.openSearch('system');
let htmlAV = elAV['searchDlgResults'].innerHTML;
const mAV = htmlAV.match(/openSearchDesc\('(sys:\d+)'\)/);
if (!mAV) throw new Error('AV: a long system description must offer a подробнее button in the search');
const keyAV = mAV[1];
const idxAV = +keyAV.split(':')[1];
if (!htmlAV.includes('…')) throw new Error('AV: the long description must be truncated with an ellipsis');
const fullAV = (XAV.sd(DBAV.systems[idxAV]).x || '').split('\n\n')[0].replace(/\n/g,' ');
if (fullAV.length <= 140) throw new Error('AV: the test system must have a long description');
if (htmlAV.includes(fullAV.slice(100, 160))) throw new Error('AV: the tail of the full description must be hidden before expanding');
// раскрыть
XAV.openSearchDesc(keyAV);
htmlAV = elAV['searchDlgResults'].innerHTML;
if (htmlAV.includes("openSearchDesc('" + keyAV + "')")) throw new Error('AV: after expanding, the подробнее button must be gone');
if (!htmlAV.includes("closeSearchDesc('" + keyAV + "')")) throw new Error('AV: after expanding, a свернуть button must appear');
if (!htmlAV.includes(fullAV.slice(100, 160))) throw new Error('AV: after expanding, the full description must be shown');
// свернуть обратно
XAV.closeSearchDesc(keyAV);
htmlAV = elAV['searchDlgResults'].innerHTML;
if (!htmlAV.includes("openSearchDesc('" + keyAV + "')")) throw new Error('AV: after collapsing, the подробнее button must return');

// PHASE AW: v51 — удаление маунта спрашивает подтверждение; отмена оставляет маунт на месте
const { X: XAW, S: SAW, elements: elAW, g: gAW } = runEval({});
const mountsBefore = SAW.mounts.length;
if (mountsBefore < 1) throw new Error('AW: there must be at least one mount to delete');
gAW.confirmCalls.length = 0;
XAW.delMount(0);
if (!gAW.confirmCalls.some(m => /маунт/i.test(m) || /mount/i.test(m))) throw new Error('AW: delMount must ask for confirmation mentioning the mount');
if (SAW.mounts.length !== mountsBefore - 1) throw new Error('AW: confirming must delete the mount');
// отмена: confirm возвращает false — маунт остаётся
const savedConfirm = global.confirm;
global.confirm = m => { gAW.confirmCalls.push(m); return false; };
const mountsBeforeCancel = SAW.mounts.length;
XAW.delMount(0);
if (SAW.mounts.length !== mountsBeforeCancel) throw new Error('AW: cancelling the confirm must keep the mount');
global.confirm = savedConfirm;

// PHASE AX: v52 — поиск талантов показывает описания рангов с «подробнее»; миграция чистит пустые
// сначала миграция старого сейва с пустыми строками
const oldStore = {};
oldStore['lancer-tracker-v1'] = JSON.stringify({ pilot:{ll:0}, mech:{frame:'Everest'}, talents:[{name:'',rank:1},{name:'Ace',rank:1}], triggers:[{name:'',bonus:2},{name:'Spot',bonus:2}], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
const rOld = runEval(oldStore);
if (rOld.S.talents.length !== 1 || rOld.S.talents[0].name !== 'Ace') throw new Error('AX: migrate must strip empty talents but keep named ones');
if (rOld.S.triggers.length !== 1 || rOld.S.triggers[0].name !== 'Spot') throw new Error('AX: migrate must strip empty triggers but keep named ones');
// поиск талантов — отдельным runEval (глобальный document принадлежит последнему runEval)
const { X: XAX, S: SAX, DB: DBAX, elements: elAX, g: gAX } = runEval({});
XAX.openSearch('talent');
let htmlAX = elAX['searchDlgResults'].innerHTML;
const mAX = htmlAX.match(/openSearchDesc\('(tal:\d+)'\)/);
if (!mAX) throw new Error('AX: a long talent description must offer a подробнее button in the search');
const keyAX = mAX[1];
const idxAX = +keyAX.split(':')[1];
const dAX = XAX.td(DBAX.talents[idxAX]);
const fullAX = (dAX.r||[]).map((rn,k)=>['I','II','III'][k]+'. '+rn+': '+(dAX.d[k]||'')).join('\n\n');
if (fullAX.length <= 140) throw new Error('AX: the test talent must have a long full description');
if (htmlAX.includes(fullAX.slice(100, 160))) throw new Error('AX: the tail of the full talent description must be hidden before expanding');
// раскрыть
XAX.openSearchDesc(keyAX);
htmlAX = elAX['searchDlgResults'].innerHTML;
if (htmlAX.includes("openSearchDesc('" + keyAX + "')")) throw new Error('AX: after expanding, the подробнее button must be gone');
if (!htmlAX.includes("closeSearchDesc('" + keyAX + "')")) throw new Error('AX: after expanding, a свернуть button must appear');
if (!htmlAX.includes(fullAX.slice(100, 160))) throw new Error('AX: after expanding, the full talent description must be shown');
// свернуть обратно
XAX.closeSearchDesc(keyAX);
htmlAX = elAX['searchDlgResults'].innerHTML;
if (!htmlAX.includes("openSearchDesc('" + keyAX + "')")) throw new Error('AX: after collapsing, the подробнее button must return');

// PHASE AY: v52 — имя лицензии — дропдаун; футер без текста u144; язык — слайдер
if (html.includes('Полный ремонт — кнопка в карточке')) throw new Error('AY: the footer disclaimer text (u144) must be gone');
if (!staticHtml.includes('id="langToggle"')) throw new Error('AY: the language slider must exist in the Rules tab');
if (staticHtml.includes('data-lang-btn')) throw new Error('AY: the old RUS/ENG buttons must be gone');
if (!staticHtml.includes('>v538</span>')) throw new Error('AY: the footer must still show the tracker version');
// слайдер переключает язык и отражает состояние
const { X: XAY, S: SAY, elements: elAY } = runEval({});
if (XAY.lang() !== 'ru') throw new Error('AY: default language must be ru');
XAY.toggleLang();
if (XAY.lang() !== 'en') throw new Error('AY: toggleLang must switch ru -> en');
if (!elAY['langToggle'].classList.contains('on')) throw new Error('AY: the slider must be ON (knob right) in EN mode');
XAY.toggleLang();
if (XAY.lang() !== 'ru') throw new Error('AY: toggleLang must switch en -> ru');
if (elAY['langToggle'].classList.contains('on')) throw new Error('AY: the slider must be OFF (knob left) in RU mode');
// имя лицензии — статичный текст, а не дропдаун и не текстовое поле
// (v345: дропдаун убран — лицензия меняется только через поиск по кнопке «+ Лицензия»;
// v330: лицензии — по тогглу пилота)
XAY.toggleEdit('pilot');
SAY.pilot.licenses.push({name:'Blackbeard', rank:2});
XAY.renderLists();
const licHtmlAY = elAY['licenses'].innerHTML;
if (licHtmlAY.includes('<input')) throw new Error('AY: the license name must not be a text input');
if (licHtmlAY.includes('class="fld lic-name"')) throw new Error('AY: the license name must not be a dropdown select');
if (!licHtmlAY.includes('<span class="lic-name"')) throw new Error('AY: the license name must be a static span');
if (!licHtmlAY.includes('Чёрная Борода')) throw new Error('AY: the license name must show the localized frame name as static text');
// кастомная лицензия (не из базы) — показывается как есть, а не теряется
SAY.pilot.licenses.push({name:'My Homebrew Frame', rank:1});
XAY.renderLists();
const licHtmlAY2 = elAY['licenses'].innerHTML;
if (!licHtmlAY2.includes('My Homebrew Frame')) throw new Error('AY: a custom license name must be kept as text, not dropped');

// PHASE AZ: v53 — секция «Левел ап» в правилах: чеклист, перераспределение, итоги по LL
if (!staticHtml.includes('Левел ап (повышение LL)')) throw new Error('AZ: the level-up section must exist in the Rules tab');
for (const t of ['+2 к триггеру', '+1 к навыку меха', '+1 ранг таланта', '+1 ранг лицензии', 'GRIT растёт сам', 'На каждом 3-м LL', 'Перераспределение', 'Итого по LL']) {
  if (!staticHtml.includes(t)) throw new Error('AZ: level-up section must contain: ' + t);
}
for (const t of ['LL0:</b> GRIT 0', 'LL3:</b> GRIT 2', 'LL6:</b> GRIT 3', 'LL12:</b> GRIT 6']) {
  if (!staticHtml.includes(t)) throw new Error('AZ: level chart must contain: ' + t);
}
// EN: заголовок и пункты переводятся (через STR — в стабе секции правил статичны)
const { X: XAZ } = runEval({});
if (XAZ.STR.u166.en !== 'Level Up (gaining LL)') throw new Error('AZ: the level-up heading must translate to EN');
if (!XAZ.STR.u170.en.includes('+1 talent rank')) throw new Error('AZ: the talent-rank item must translate to EN');
if (XAZ.STR.u179.en !== 'Totals by LL (sheet check)') throw new Error('AZ: the level chart heading must translate to EN');

// PHASE AZ2: v538 — секция «NHP, ИИ и каскад» в правилах
if (!staticHtml.includes('NHP, ИИ и каскад')) throw new Error('AZ2: the NHP/AI/cascade section must exist in the Rules tab');
for (const t of ['comp/con', 'раззаковыванию', '1d20', 'SHUT DOWN', 'BOOT UP', 'SEKHMET Protocol', 'Урок формовки', 'Technophile']) {
  if (!staticHtml.includes(t)) throw new Error('AZ2: NHP/AI/cascade section must contain: ' + t);
}
if (XAZ.STR.u960.en !== 'NHPs, AI and Cascade') throw new Error('AZ2: the cascade heading must translate to EN');
if (!XAZ.STR.u971.en.includes('natural <b>1</b>')) throw new Error('AZ2: the cascade trigger must translate to EN');
if (!XAZ.STR.u984.en.includes('no documented consensus')) throw new Error('AZ2: the dismount ambiguity must translate to EN');

// PHASE BA: v55 — LL считается сам как сумма рангов лицензий; выбирать его не надо
if (staticHtml.includes('stepLL(')) throw new Error('BA: stepLL must be gone');
if (staticHtml.includes('id="v-pilot.ll"')) throw new Error('BA: the LL stepper display must be gone');
if (staticHtml.includes('data-f="pilot.ll"')) throw new Error('BA: LL must not be an editable field');
if (!staticHtml.includes('id="licenseLL"') || !staticHtml.includes('id="licenseGrit"')) throw new Error('BA: LL and Grit must show as computed values in the pilot card line (v330)');
const { X: XBA, S: SBA, elements: elBA } = runEval({});
if (XBA.calcLL() !== 0) throw new Error('BA: fresh LL must be 0 (no licenses)');
SBA.pilot.licenses = [{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}];
if (XBA.calcLL() !== 3) throw new Error('BA: LL must be the sum of license ranks (2+1=3)');
if (XBA.coreBonusSlots() !== 1) throw new Error('BA: LL3 must give 1 core bonus slot');
XBA.renderCounters();
if (elBA['licenseLL'].textContent !== '3' && elBA['licenseLL'].textContent !== 3) throw new Error('BA: the LL display must show 3 after adding licenses');
if (elBA['licenseGrit'].textContent !== '2' && elBA['licenseGrit'].textContent !== 2) throw new Error('BA: the Grit display must show 2 at LL3 (ceil(3/2))');
// старый сейв с полем ll — миграция его удаляет, LL считается из лицензий
const oldStoreBA = {};
oldStoreBA['lancer-tracker-v1'] = JSON.stringify({ pilot:{ll:5, licenses:[{name:'Blackbeard', rank:2}]}, mech:{frame:'Everest'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
const rOldBA = runEval(oldStoreBA);
if ('ll' in rOldBA.S.pilot) throw new Error('BA: migrate must drop the stored ll field');
if (rOldBA.X.calcLL() !== 2) throw new Error('BA: an old save must compute LL from its licenses (2), not from the stored ll (5)');

// PHASE BB: v56 — LL и Grit обновляются сразу при смене лицензий, без перезагрузки страницы (v330: строка в карте пилота)
const { X: XBB, S: SBB, elements: elBB } = runEval({});
if (XBB.calcLL() !== 0) throw new Error('BB: fresh LL must be 0');
SBB.pilot.licenses.push({name:'Blackbeard', rank:1});
XBB.renderLists();
if (elBB['licenseLL'].textContent !== '1' && elBB['licenseLL'].textContent !== 1) throw new Error('BB: adding a rank I license must update the LL display to 1 without a reload');
if (elBB['licenseGrit'].textContent !== '1' && elBB['licenseGrit'].textContent !== 1) throw new Error('BB: adding a rank I license must update Grit to 1 without a reload');
// ранг II: LL 2, Grit 1
SBB.pilot.licenses[0].rank = 2;
XBB.renderLists();
if (elBB['licenseLL'].textContent !== '2' && elBB['licenseLL'].textContent !== 2) throw new Error('BB: raising the rank to II must update the LL display to 2 without a reload');
if (elBB['licenseGrit'].textContent !== '1' && elBB['licenseGrit'].textContent !== 1) throw new Error('BB: raising the rank to II must keep Grit at 1');
// удаление лицензии: LL 0
XBB.delLicense(0);
if (elBB['licenseLL'].textContent !== '0' && elBB['licenseLL'].textContent !== 0) throw new Error('BB: removing the license must update the LL display back to 0 without a reload');
if (elBB['licenseGrit'].textContent !== '0' && elBB['licenseGrit'].textContent !== 0) throw new Error('BB: removing the license must update Grit back to 0 without a reload');

// PHASE BC (v339): мастер создания персонажа УДАЛЁН — его заменяет экран «Начало»
// (пресеты/пустой лист); автопоказа мастера нет, кнопки «Мастер сборки» нет.
if (staticHtml.includes('id="wizardOverlay"')) throw new Error('BC: the wizard overlay must be gone');
if (staticHtml.includes('openWizard()')) throw new Error('BC: the wizard button must be gone');
if (staticHtml.includes('wizardOpen') || staticHtml.includes('wizardStepId') || staticHtml.includes('WIZARD_STEPS')) throw new Error('BC: the wizard code must be gone');
if (staticHtml.includes('maybeOpenWizard')) throw new Error('BC: maybeOpenWizard must be gone');
// свежий сейв -> экран «Начало» открывается сам (как раньше, v291)
const { X: XBC, S: SBC, elements: elBC } = runEval({});
if (!XBC.startViewOpen()) throw new Error('BC: the start screen must auto-open on a fresh save (v291)');
// существующий персонаж -> автопоказа нет
const storeBC2 = {};
storeBC2['lancer-tracker-v1'] = JSON.stringify({ pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}]}, mech:{frame:'Blackbeard'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
const rBC2 = runEval(storeBC2);
if (rBC2.X.startViewOpen()) throw new Error('BC: the start screen must not auto-open for an existing character');

// PHASE BD: v59 — мастер левел апа переписан (прямые записи, знакомый UI, без шага замены и без Apply)
// v339: левел ап — полноэкранный вид (#luView), а не модальный оверлей: поиск,
// открытый из левел апа, больше не прячется позади него.
if (!staticHtml.includes('id="luView"')) throw new Error('BD: the level-up view must exist');
if (staticHtml.includes('id="luOverlay"')) throw new Error('BD: the level-up overlay must be gone');
if (!staticHtml.includes('#searchView, #cbView, #pilotGearView, #startView, #luView { display:none;')) throw new Error('BD: luView must be a fullscreen view like the other views');
if (!staticHtml.includes('openLevelUp()')) throw new Error('BD: the Rules tab must have a level-up button');
// v191-204: the level-up button lives in the global footer grid at the bottom of the
// Rules tab, with Reset and export/import — not at the top anymore
// (v339: the Build Wizard button is gone with the creation wizard)
const rulesTab = staticHtml.split('id="tab-rules"')[1].split('id="tab-')[0];
if (!rulesTab.includes('class="global-action-grid"')) throw new Error('BD: the Rules tab must have a global action grid');
if (rulesTab.indexOf('openLevelUp()') < rulesTab.indexOf('class="global-action-grid"')) throw new Error('BD: the level-up button must live in the global action grid');
if (rulesTab.indexOf('openLevelUp()') < rulesTab.indexOf('Ход и структура боя')) throw new Error('BD: the level-up button must be after the rules sections, in the footer');
if (staticHtml.includes("id:'realloc'")) throw new Error('BD: the reallocation step must be gone (rules as text instead)');
if (staticHtml.includes('luApply')) throw new Error('BD: there must be no Apply step — the wizard writes directly to S');
const storeBD = {};
storeBD['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}], coreBonuses:[], hull:2, agility:0, systems:0, engineering:0},
  mech:{frame:'Blackbeard'},
  talents:[{name:'Ace', rank:3}, {name:'Brutal', rank:1}],
  triggers:[{name:'Assault', bonus:2}, {name:'Get Somewhere Fast', bonus:2}],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const { X: XBD, S: SBD, elements: elBD } = runEval(storeBD);
if (XBD.luOpen()) throw new Error('BD: the level-up wizard must start closed');
if (XBD.luViewOpen()) throw new Error('BD: the level-up view must start hidden');
XBD.openLevelUp();
if (!XBD.luOpen()) throw new Error('BD: openLevelUp must open the wizard');
if (!XBD.luViewOpen()) throw new Error('BD: openLevelUp must show the fullscreen view');
// v339: поиск из левел апа открывается ПОВЕРХ него (вид поиска раньше в DOM),
// а закрытие поиска возвращает в левел ап, а не на главную
XBD.openSearch('talent');
if (!XBD.searchViewOpen()) throw new Error('BD: search must open from the level-up view');
XBD.closeSearchDlg();
if (!XBD.luViewOpen()) throw new Error('BD: closing search must return to the level-up view, not the main screen');
if (XBD.searchViewOpen()) throw new Error('BD: the search view must be closed after picking/closing');
XBD.closeLevelUp();
if (XBD.luOpen() || XBD.luViewOpen()) throw new Error('BD: closeLevelUp must close the view');
if (XBD.luStepId() !== 'overview') throw new Error('BD: the level-up wizard must start on the overview step');
if (XBD.luBaseLL() !== 3) throw new Error('BD: base LL must be 3 (Blackbeard II + Lancaster I)');
// обзор: правила перераспределения — текстом (u228), шага замены нет
if (!elBD['luBody'].innerHTML.includes('Перераспределение')) throw new Error('BD: the overview must show the reallocation rules as text');
// v346: шаг кор-бонуса виден всегда (на LL0–2 сообщение показывает, что выбирать пока нечего);
// порядок шагов — обзор, лицензия, триггер, HASE, талант, кор-бонус; шага подтверждения нет
const bdStepIds = XBD.luVisibleSteps().map(s=>s.id);
if (bdStepIds.join(',') !== 'overview,license,trigger,hase,talent,core') throw new Error('BD: step order must be overview,license,trigger,hase,talent,core, got ' + bdStepIds.join(','));
// v346: шаг лицензии — знакомая секция + сообщение готовности «Лицензии: LL 3 из 4 — не хватает 1»
XBD.openLevelUp();
XBD.luNext(); // overview -> license
if (XBD.luStepId() !== 'license') throw new Error('BD: the second step must be the license step');
const licBodyBD = elBD['luBody'].innerHTML;
if (licBodyBD.includes('Лицензии: LL')) throw new Error('BD: the license step must not show an under/over message (v347)');
if (!licBodyBD.includes('<span class="lic-name"')) throw new Error('BD: the license step must show the license name as static text');
if (!licBodyBD.includes('class="lic-rank fld"')) throw new Error('BD: the license step must keep the rank dropdown');
if (!licBodyBD.includes("openSearch('license')")) throw new Error('BD: the license step must offer adding a license via search');
XBD.luBack(); // license -> overview
// триггер +2 — СРАЗУ в S, без Apply и без перезагрузки; v347: бонус — числовое поле, без тоггла
XBD.luSetTriggerBonus(0, 4);
if (SBD.triggers[0].bonus !== 4) throw new Error('BD: setting a trigger bonus must apply to S immediately');
// несколько триггеров — без ограничений (прыжок на несколько уровней сразу)
XBD.luSetTriggerBonus(1, 4);
if (SBD.triggers[1].bonus !== 4) throw new Error('BD: a second trigger bonus must apply too (no one-pick cap)');
// v347: шаг триггеров — знакомая секция + сообщение готовности (LL3: +8 из +14 — не хватает 6)
XBD.luNext(); XBD.luNext(); // overview -> license -> trigger
if (XBD.luStepId() !== 'trigger') throw new Error('BD: the third step must be the trigger step');
const trigBodyBD = elBD['luBody'].innerHTML;
if (!trigBodyBD.includes('Триггеры: бонус +8 из +14 — не хватает 6')) throw new Error('BD: the trigger step must show the readiness message');
if (!trigBodyBD.includes('class="trig-name"') || !trigBodyBD.includes('class="trig-val"')) throw new Error('BD: the trigger step must show the familiar trigger rows');
if (trigBodyBD.includes('<input class="trig-name"')) throw new Error('BD: the trigger name must be static text, not a text input (v348)');
if (!trigBodyBD.includes('<span class="trig-name"')) throw new Error('BD: the trigger name must be a span like in view mode (v348; v359: clickable for help)');
if (!trigBodyBD.includes("openSearch('trigger')")) throw new Error('BD: the trigger step must offer adding a trigger via search');
// навык меха +1 — сразу в S и в data-f инпуте (фикс «не применяется до перезагрузки»); v350: HASE — числовое поле, без тоггла
XBD.luSetHase('hull', 3);
if (SBD.pilot.hull !== 3) throw new Error('BD: setting a HASE stat must apply to S immediately');
// несколько статов — без ограничений (прыжок на несколько уровней сразу)
XBD.luSetHase('systems', 3);
if (SBD.pilot.systems !== 3) throw new Error('BD: a second HASE stat must apply too (no one-pick cap)');
// v350: шаг HASE — строки как у триггеров + сообщение готовности (LL3: 2+2+0+2=6 из 5 — перебор 1)
XBD.luNext(); // trigger -> hase
if (XBD.luStepId() !== 'hase') throw new Error('BD: the fourth step must be the HASE step');
const haseBodyBD = elBD['luBody'].innerHTML;
if (!haseBodyBD.includes('HASE: распределено 6 из 5 — перебор 1')) throw new Error('BD: the HASE step must show the readiness message');
if (!haseBodyBD.includes('class="trig-row"')) throw new Error('BD: the HASE step must use trigger-style rows');
// v353: рыжий убрали обратно — цвета как у триггеров; правило .hase-row удалено
if (staticHtml.includes('.hase-row .trig-name')) throw new Error('BD: the .hase-row rule must be gone (v353)');
if (haseBodyBD.includes('hase-row')) throw new Error('BD: the HASE rows must not carry the hase-row class (v353)');
// v353: подсказка о том, что даёт каждый поинт (u061), как при редактировании на главном экране
if (!haseBodyBD.includes('На старте: 2 очка')) throw new Error('BD: the HASE step must show the u271 top hint (v356)');
if (!haseBodyBD.includes('Hull: +2 HP')) throw new Error('BD: the HASE hint must list what Hull gives (v353)');
// v356: «На старте…» (u271) — наверху, а расшифровка (u272) — ПОД статами,
// простыми строками без точек-маркеров и отступов списка
if (haseBodyBD.indexOf('На старте: 2 очка') > haseBodyBD.indexOf('class="trig-row"')) throw new Error('BD: the u271 top hint must sit ABOVE the stat rows (v356)');
if (haseBodyBD.indexOf('Hull: +2 HP') < haseBodyBD.indexOf('class="trig-row"')) throw new Error('BD: the u272 list must sit BELOW the stat rows (v356)');
if (haseBodyBD.includes('<ul>') || haseBodyBD.includes('<li>')) throw new Error('BD: the HASE list must have no bullets/indents — plain lines (v356)');
if (!haseBodyBD.includes('font-size:12px')) throw new Error('BD: the HASE hint must be smaller (12px, v355)');
if (!staticHtml.includes('#luView .hint { padding-bottom:6px; }')) throw new Error('BD: the wizard hint must have a smaller bottom padding (v355)');
if (!haseBodyBD.includes('<span class="trig-name">Hull</span>')) throw new Error('BD: the HASE step must show the stat names as static text');
// талант +1 (Brutal I -> II) — сразу в S; v351: ранг — дропдаун секции, без тоггла
XBD.setTalentRank(1, 2);
if (SBD.talents[1].rank !== 2) throw new Error('BD: setting a talent rank must apply to S immediately');
// несколько талантов — без ограничений (прыжок на несколько уровней сразу)
XBD.setTalentRank(1, 3);
if (SBD.talents[1].rank !== 3) throw new Error('BD: a talent rank must apply up to III (no one-pick cap)');
// v351: шаг талантов — знакомая секция + сообщение готовности (LL3: 3+3=6 из 6 — готово)
XBD.luNext(); // hase -> talent
if (XBD.luStepId() !== 'talent') throw new Error('BD: the fifth step must be the talent step');
const talBodyBD = elBD['luBody'].innerHTML;
if (!talBodyBD.includes('Таланты: выбрано 6 из 6 — готово ✓')) throw new Error('BD: the talent step must show the readiness message');
if (!talBodyBD.includes('class="fld talent-name"')) throw new Error('BD: the talent step must show the familiar talent rows');
// v354: подсказка талантов — просто сколько на LL0 и сколько за уровень (u063), а не про базу/поиск
if (!talBodyBD.includes('На LL0: три таланта ранга I, потом +1 ранг за уровень.')) throw new Error('BD: the talent step must show the simple u063 hint (v354)');
if (talBodyBD.includes('Massif Press')) throw new Error('BD: the talent hint must not mention the database/search anymore (v354)');
// v352: таланты в мастере — как в обычной секции: описания рангов под каждым талантом
if (!talBodyBD.includes('class="talent-item"')) throw new Error('BD: the talent step must show the full talent items (v352)');
if (!talBodyBD.includes('Пока вы летите')) throw new Error('BD: the talent step must show the rank descriptions (v352)');
if (!talBodyBD.includes("openSearch('talent')")) throw new Error('BD: the talent step must offer adding a talent via search');
// лицензия +1 (Lancaster I -> II) — LL 3 -> 4, сразу; v346: ранг — дропдаун секции, а не кнопка +1
XBD.luSetLicenseRank(1, 2);
if (SBD.pilot.licenses[1].rank !== 2) throw new Error('BD: +1 license rank must apply to S immediately');
if (XBD.calcLL() !== 4) throw new Error('BD: LL must be 4 right after the license raise (no reload)');
// LL5 -> LL6: шаг кор-бонуса виден всегда; до поднятия лицензии сообщение «готово», после — «не хватает 1»
const storeBD2 = {};
storeBD2['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:3}, {name:'Lancaster', rank:2}], coreBonuses:['Improved Armament'], hull:2, agility:0, systems:0, engineering:0},
  mech:{frame:'Blackbeard'},
  talents:[], triggers:[{name:'Assault', bonus:2}],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const rBD2 = runEval(storeBD2);
rBD2.X.openLevelUp();
if (!rBD2.X.luVisibleSteps().some(s=>s.id==='core')) throw new Error('BD: the core step must always be shown (v346)');
for (let k = 0; k < 5; k++) rBD2.X.luNext(); // overview -> core
if (rBD2.X.luStepId() !== 'core') throw new Error('BD: the last step must be the core step');
if (!rBD2.elements['luBody'].innerHTML.includes('Core бонусы: выбрано 1 из 1 — готово ✓')) throw new Error('BD: at LL5 with 1 core bonus the core message must say complete');
// v351: шаг кор-бонусов — знакомая секция (имя + описание + удаление), а не только имя
const coreBodyBD2 = rBD2.elements['luBody'].innerHTML;
if (!coreBodyBD2.includes('class="row cb-item"')) throw new Error('BD: the core step must show the familiar core bonus rows');
if (!coreBodyBD2.includes('onclick="removeCoreBonus(0)"')) throw new Error('BD: the core step must offer removing a core bonus');
if (!coreBodyBD2.includes("openCoreBonusPicker()")) throw new Error('BD: the core step must offer adding a core bonus');
rBD2.X.luSetLicenseRank(1, 3); // Lancaster II -> III, LL 5 -> 6
if (rBD2.X.calcLL() !== 6) throw new Error('BD: LL must be 6 after the license raise');
if (!rBD2.elements['luBody'].innerHTML.includes('Core бонусы: выбрано 1 из 2 — не хватает 1')) throw new Error('BD: at LL6 with 1 core bonus the core message must say missing 1');


// PHASE BE (v64): справочник действий — свои реакции и протоколы, только те, что даёт сборка
if (!html.includes('id="myActions"')) throw new Error('BE: the ref panel must have a #myActions container (v375)');
if (!html.includes('>v538</span>')) throw new Error('BE: footer must say version 424');
// v360: строка футера (версия, язык, Privacy/Terms) — вне <main>, чтобы была
// внизу каждого экрана, включая полноэкранные виды, которые прячут main и навбар.
if (html.indexOf('class="footer-links"') < html.indexOf('</main>')) throw new Error('BE: the footer-links row must be outside #mainContent (v360)');
if (!html.includes('id="langToggle"')) throw new Error('BE: the language toggle must exist (v360)');
const ABE = global.__x.ACTIONS_REF;
if (!ABE || ABE.reactions.length !== 35) throw new Error('BE: ACTIONS_REF must have 35 reactions, got ' + (ABE && ABE.reactions.length));
if (ABE.protocols.length !== 50) throw new Error('BE: ACTIONS_REF must have 50 protocols, got ' + ABE.protocols.length);
if (!ABE.quick || ABE.quick.length !== 193) throw new Error('BE: ACTIONS_REF must have 193 quick actions, got ' + (ABE.quick && ABE.quick.length));
if (!ABE.reactions.some(r=>r.key==='turretattack' && r.grant.system==='Turret Drones')) throw new Error('BE: Turret Attack must be granted by Turret Drones');
if (!ABE.reactions.some(r=>r.key==='areadenial' && r.grant.system==='Assassin Drone')) throw new Error('BE: Area Denial must be granted by Assassin Drone');
if (!ABE.quick.some(q=>q.key==='activaterestockdrone' && q.grant.system==='Restock Drone')) throw new Error('BE: Activate Restock Drone must be granted by Restock Drone');
if (!ABE.quick.some(q=>q.key==='balancecontrollockout' && q.grant.frame==='Chomolungma')) throw new Error('BE: Balance Control Lockout must be granted by the Chomolungma frame');
if (!ABE.quick.some(q=>q.key==='systemcrusher' && q.grant.frame==='Chomolungma')) throw new Error('BE: System Crusher must be granted by the Chomolungma frame');
if (!ABE.quick.some(q=>q.key==='detonatebreachingcharge' && q.grant.system==='BB Breach/Blast Charges')) throw new Error('BE: Detonate must be granted by BB Breach/Blast Charges');
if (!ABE.quick.some(q=>q.key==='moveiceoutdrone' && q.grant.system==='ICEOUT Drone')) throw new Error('BE: Move ICEOUT Drone must be granted by ICEOUT Drone');
if (!ABE.quick.some(q=>q.key==='detonategroundingmine' && q.grant.system==='Grounding Charges')) throw new Error('BE: Detonate Grounding Mine must be granted by Grounding Charges');
if (!ABE.quick.some(q=>q.key==='invigorate' && q.grant.talent==='Drone Commander' && q.grant.rank===3)) throw new Error('BE: Invigorate must be granted by Drone Commander rank 3');
if (!ABE.quick.some(q=>q.key==='coveringfire' && q.grant.talent==='Heavy Gunner' && q.grant.rank===1)) throw new Error('BE: Covering Fire must be granted by Heavy Gunner rank 1');
if (ABE.reactions.filter(r=>r.def).length !== 2) throw new Error('BE: exactly 2 default reactions');
if (!ABE.reactions.some(r=>r.key==='intercede' && r.grant.talent==='Bonded' && r.grant.rank===2)) throw new Error('BE: Intercede must be Bonded II (Sundance is the rank-II feature name, not a talent)');
if (!ABE.reactions.some(r=>r.key==='supersonic' && r.grant.talent==='Ace' && r.grant.rank===3)) throw new Error('BE: Supersonic must be Ace III');
if (!ABE.reactions.some(r=>r.key==='returnfire' && r.grant.talent==='Gunslinger' && r.grant.rank===2)) throw new Error('BE: Return Fire must be Gunslinger II');
if (!ABE.reactions.some(r=>r.key==='valiantaid' && r.grant.talent==='Exemplar' && r.grant.rank===1)) throw new Error('BE: Valiant Aid must be Exemplar I');
if (!ABE.reactions.some(r=>r.key==='flank' && r.grant.talent==='Tactician' && r.grant.rank===3)) throw new Error('BE: Flank must be Tactician III');
if (!ABE.protocols.some(p=>p.grant.system==='Active Camouflage')) throw new Error('BE: Active Camouflage protocol missing');
// сборка с Сандэнсом II и Активным камуфляжем: показываются только их действия
const storeBE = {};
storeBE['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}], coreBonuses:[], hull:2, agility:0, systems:0, engineering:0},
  mech:{frame:'Blackbeard'},
  talents:[{name:'Bonded', rank:2}], triggers:[{name:'Assault', bonus:2}],
  mounts:[{type:'Main',weapons:[]}], systems:[{name:'Active Camouflage', desc:'', charges:0}], statuses:[], settings:{}
});
const rBE = runEval(storeBE);
const myHtml = rBE.elements['myActions'].innerHTML;
if (!myHtml.includes('Вмешательство') && !myHtml.includes('Intercede')) throw new Error('BE: Bonded II must show Intercede in My actions');
if (!myHtml.includes('Активный камуфляж') && !myHtml.includes('Active Camouflage')) throw new Error('BE: Active Camouflage must show its protocol in My actions');
if (myHtml.includes('Ответный огонь') || myHtml.includes('Return Fire')) throw new Error('BE: Return Fire must NOT show without Gunslinger');
if (myHtml.includes('Сверхзвук') || myHtml.includes('Supersonic')) throw new Error('BE: Supersonic must NOT show with Bonded II (it needs Ace III)');
if (myHtml.includes('Протокол «Сехмет»') || myHtml.includes('SEKHMET Protocol')) throw new Error('BE: SEKHMET protocol must NOT show without the system');
// пустая сборка: показывается примечание «нет действий»
// (единственный фрейм без чипов действий с v336 — Тагетес: его ядро — триггер на стабилизацию, не действие)
const storeBE2 = {};
storeBE2['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Tagetes'},
  talents:[], triggers:[],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const rBE2 = runEval(storeBE2);
if (!rBE2.elements['myActions'].innerHTML.includes('Дополнительных действий пока нет') && !rBE2.elements['myActions'].innerHTML.includes('No extra actions yet')) throw new Error('BE: empty build must show the no-actions note');


// PHASE BF (v65): Cockpit — нижняя навигация иконками (робот в полный рост, человек, книга),
// HP-кольцо и термометр Heat вместо отдельных счётчиков; Structure/Stress/Repairs/OC — как раньше
if (!/nav[^{]*\{[^}]*position:fixed[^}]*bottom:0/.test(staticHtml)) throw new Error('BF: nav must be a fixed bottom bar');
if (!staticHtml.includes('id="tabMechBtn"') || !staticHtml.includes('id="tabPilotBtn"') || !staticHtml.includes('id="tabRulesBtn"')) throw new Error('BF: nav buttons must keep their ids');
if (staticHtml.includes('data-i18n="u002"') || staticHtml.includes('data-i18n="u003"') || staticHtml.includes('data-i18n="u004"')) throw new Error('BF: nav buttons must be icon-only, no text i18n');
const navIdx = staticHtml.indexOf('<nav id="mainNav">');
const navHtml = staticHtml.slice(navIdx, staticHtml.indexOf('</nav>', navIdx));
if ((navHtml.match(/<svg/g) || []).length !== 3) throw new Error('BF: nav must have exactly 3 SVG icons (robot, person, book)');
if (!navHtml.includes('aria-label="Мех"') || !navHtml.includes('aria-label="Пилот"') || !navHtml.includes('aria-label="Правила"')) throw new Error('BF: nav icons need aria-labels');
// v191-204: the nav is shorter now, so the footer bottom padding is 72px (was 92px)
// v382: the fixed nav is cleared by the footer itself (padding-bottom:72px), not by
// main (main padding-bottom is 10px now)
// v383: 100dvh + margin-top:auto did NOT work (the footer fell behind the nav on
// the phone) — classic sticky footer instead: html height:100%, body min-height:100%,
// main flex:1 pushes the footer down; the footer has a plain 10px top margin
if (!/\.footer-links\s*\{[^}]*padding:0 16px 72px;/.test(staticHtml)) throw new Error('BF: the footer needs 72px bottom padding so the fixed nav does not cover it');
if (!/html\s*\{\s*height:100%;/.test(staticHtml)) throw new Error('BF: html must be height:100% (v383)');
if (!/body\s*\{[^}]*display:flex;[^}]*flex-direction:column;[^}]*min-height:100%;/.test(staticHtml)) throw new Error('BF: body must be a flex column with min-height 100% (v383)');
if (!/main\s*\{[^}]*flex:1;/.test(staticHtml)) throw new Error('BF: main must be flex:1 to push the footer down (v383)');
if (!/\.footer-links\s*\{[^}]*margin:10px auto 0;/.test(staticHtml)) throw new Error('BF: the footer must have a 10px top margin (v383)');
if (!/main\s*\{[^}]*padding-bottom:10px;/.test(staticHtml)) throw new Error('BF: main bottom padding must be 10px (v382)');
if (!staticHtml.includes('id="hpRingFill"') || !staticHtml.includes('id="heatThermoFill"')) throw new Error('BF: HP ring and Heat thermometer must exist');
// v191-204: the "hp" unit is a help button now (stat-label ring-hp), opening the HP reference
if (!staticHtml.includes('ring-hp')) throw new Error('BF: ring centre needs the hp unit next to the HP value');
if (!staticHtml.includes('>hp</button>')) throw new Error('BF: the hp unit must be a button opening the HP reference');
// кольцо и термометр — живые: renderCounters обновляет дугу и высоту заполнения
const rBF = runEval({});
const elBF = rBF.elements, XBF = rBF.X;
XBF.renderCounters();
const C = 2 * Math.PI * 58;
if (Math.abs(Number(elBF['hpRingFill'].style.strokeDashoffset) - 0) > 0.01) throw new Error('BF: full HP (10/10) must leave the ring offset at 0, got ' + elBF['hpRingFill'].style.strokeDashoffset);
if (elBF['hpRingFill'].style.stroke !== '#51cf66') throw new Error('BF: full HP ring must be green, got ' + elBF['hpRingFill'].style.stroke);
if (elBF['heatThermoFill'].style.height !== '0%') throw new Error('BF: Heat 0/6 must leave the thermometer at 0%, got ' + elBF['heatThermoFill'].style.height);
XBF.set('mech.hp', 5); XBF.set('mech.heat', 3); XBF.renderCounters();
if (Math.abs(Number(elBF['hpRingFill'].style.strokeDashoffset) - C / 2) > 0.01) throw new Error('BF: HP 5/10 must leave the ring half empty (offset C/2), got ' + elBF['hpRingFill'].style.strokeDashoffset);
if (elBF['hpRingFill'].style.stroke !== '#ffd43b') throw new Error('BF: HP at half must turn the ring yellow, got ' + elBF['hpRingFill'].style.stroke);
if (elBF['heatThermoFill'].style.height !== '50%') throw new Error('BF: Heat 3/6 must fill the thermometer to 50%, got ' + elBF['heatThermoFill'].style.height);
if (!staticHtml.includes('class="ring-minus"') || !staticHtml.includes('class="ring-plus"')) throw new Error('BF: +/- must live inside the HP ring (left/right)');
XBF.set('mech.hp', 0); XBF.set('mech.heat', 6); XBF.renderCounters();
if (Math.abs(Number(elBF['hpRingFill'].style.strokeDashoffset) - C) > 0.01) throw new Error('BF: HP 0 must empty the ring (offset C), got ' + elBF['hpRingFill'].style.strokeDashoffset);
if (elBF['hpRingFill'].style.stroke !== '#ff6b6b') throw new Error('BF: HP 0 must turn the ring red, got ' + elBF['hpRingFill'].style.stroke);
if (elBF['heatThermoFill'].style.height !== '100%') throw new Error('BF: Heat at cap must fill the thermometer to 100%, got ' + elBF['heatThermoFill'].style.height);
if (!elBF['heatThermoFill'].classList.contains('hot')) throw new Error('BF: Heat at cap must mark the thermometer hot');
// переключение вкладок иконками работает
XBF.showTab('pilot');
if (!elBF['tab-pilot'].classList.contains('active')) throw new Error('BF: showTab(pilot) must activate the Pilot section');
if (!elBF['tabPilotBtn'].classList.contains('active')) throw new Error('BF: showTab(pilot) must mark the person icon active');
if (elBF['tabMechBtn'].classList.contains('active')) throw new Error('BF: showTab(pilot) must deactivate the robot icon');
// v419: Overshield — blue round + button in the res-top gap, thin blue outer arc, over: N label; HP minus drains Overshield first
if (!staticHtml.includes('id="hpRingOs"')) throw new Error('BF: the Overshield outer arc (hpRingOs) must exist');
if (!staticHtml.includes('class="os-plus"')) throw new Error('BF: the Overshield shield button must exist');
if (!staticHtml.includes("holdStart('mech.overshield',1,event)")) throw new Error('BF: the Overshield + button must step mech.overshield (v419)');
if (!staticHtml.includes('id="ringTemp"')) throw new Error('BF: the over: N label inside the HP ring must exist');
if (!/\.ring-os\s*\{[^}]*stroke:#4dabf7;[^}]*stroke-width:4;/.test(staticHtml)) throw new Error('BF: the Overshield arc must be thin (4px) and blue (#4dabf7) (v419)');
if (!/\.os-plus\s*\{[^}]*border-radius:50%;/.test(staticHtml)) throw new Error('BF: the Overshield button must be round (v419)');
if (!staticHtml.includes('id="osShieldGrad"')) throw new Error('BF: the Overshield button must show the shield icon (v420)');
if (!staticHtml.includes('stop-color="#a5d8ff"')) throw new Error('BF: the shield gradient must be blue (v421)');
if (!/\.delta-val\.overshield\s*\{[^}]*font-size:13px;[^}]*text-transform:uppercase;/.test(staticHtml)) throw new Error('BF: the Overshield delta must read like the Structure sub (13px, caps) (v421)');
if (!/\.os-plus\s*\{[^}]*top:calc\(88% - 6px\);/.test(staticHtml)) throw new Error('BF: the Overshield button must sit at the foot of the HP ring, 6px up (top calc(88% - 6px)) (v422)');
if (!/\.os-plus\s*\{[^}]*left:calc\(50% \+ 6px\);/.test(staticHtml)) throw new Error('BF: the Overshield button must sit 6px right of the gap center (left calc(50% + 6px)) (v422)');
const Co = 2 * Math.PI * 67;
XBF.set('mech.hp', 10); XBF.set('mech.overshield', 5); XBF.renderCounters();
if (elBF['ringTemp'].textContent !== 'over: 5') throw new Error('BF: over label must read over: 5, got ' + elBF['ringTemp'].textContent);
if (elBF['ringTemp'].style.display === 'none') throw new Error('BF: over label must show while Overshield > 0');
if (Math.abs(Number(elBF['hpRingOs'].style.strokeDashoffset) - Co / 2) > 0.01) throw new Error('BF: Overshield 5/10 must fill half the outer arc, got ' + elBF['hpRingOs'].style.strokeDashoffset);
XBF.step('mech.overshield', 1);
if (XBF.get('mech.overshield') !== 6) throw new Error('BF: Overshield + must add 1, got ' + XBF.get('mech.overshield'));
if (elBF['deltaOsVal'].textContent !== '+1 overshield') throw new Error('BF: Overshield delta must read +1 overshield, got ' + elBF['deltaOsVal'].textContent);
XBF.step('mech.hp', -1);
if (XBF.get('mech.overshield') !== 5 || XBF.get('mech.hp') !== 10) throw new Error('BF: HP minus must drain Overshield first (HP must stay 10), got OS ' + XBF.get('mech.overshield') + ' HP ' + XBF.get('mech.hp'));
// v425: урон, поглощённый овершилдом, считается в дельту HP как damage,
// отдельного «− overshield» больше нет; текст «+1 overshield» от кнопки не меняется
if (elBF['deltaHpVal'].textContent.replace(/\u2212/g, '-') !== '-1 damage') throw new Error('BF: HP minus into Overshield must show "-1 damage" in the HP delta, got ' + elBF['deltaHpVal'].textContent);
if (elBF['deltaOsVal'].textContent !== '+1 overshield') throw new Error('BF: HP minus into Overshield must not rewrite the Overshield delta, got ' + elBF['deltaOsVal'].textContent);
XBF.set('mech.overshield', 0); XBF.step('mech.hp', -1);
if (XBF.get('mech.hp') !== 9) throw new Error('BF: with no Overshield, HP minus must lower HP to 9, got ' + XBF.get('mech.hp'));
XBF.set('mech.hp', 10); XBF.set('mech.overshield', 0); XBF.renderCounters();
if (elBF['ringTemp'].style.display !== 'none') throw new Error('BF: over label must hide while Overshield is 0');
if (Math.abs(Number(elBF['hpRingOs'].style.strokeDashoffset) - Co) > 0.01) throw new Error('BF: Overshield 0 must empty the outer arc, got ' + elBF['hpRingOs'].style.strokeDashoffset);


// PHASE BG (v66): Core System — в карточке ресурсов (кнопка под индикаторами, описание под кнопкой),
// редактирования нет; термометр шире, цифра как в кольце HP, +/- внутри термометра, огонёк под числом, лейблов нет
if (staticHtml.includes('id="coreCard"')) throw new Error('BG: the separate Core System card must be gone');
if (staticHtml.includes('id="editToggleCore"')) throw new Error('BG: the Core System edit toggle must be gone');
if (staticHtml.includes('data-f="mech.coreSystem"')) throw new Error('BG: the Core System name must not be an editable input');
const resCardIdx = staticHtml.indexOf('class="res-top"');
const coreBtnIdx = staticHtml.indexOf('id="coreBtn"', resCardIdx);
const ocDetailsIdx = staticHtml.indexOf('class="sec rules-sec"', resCardIdx); // v405: секции Правил — div, не <details>
if (!(coreBtnIdx > 0 && ocDetailsIdx > 0 && coreBtnIdx < ocDetailsIdx)) throw new Error('BG: the Core Power button must live inside the resources card, before the rules blocks');
if (!staticHtml.includes('id="coreNameBox"') || !staticHtml.includes('id="coreDescBox"')) throw new Error('BG: Core System name and description must live in the resources card');
const coreDescIdx = staticHtml.indexOf('id="coreDescBox"', resCardIdx);
const coreUsedIdx = staticHtml.indexOf('data-f="mech.coreUsed"', resCardIdx);
if (!(coreDescIdx > coreBtnIdx && coreDescIdx < coreUsedIdx && coreUsedIdx < ocDetailsIdx)) throw new Error('BG: the Core System description must sit inside the Core Power panel (below the button, before the panel closes) and above the rules blocks');
if (staticHtml.includes('data-i18n="u012"')) throw new Error('BG: the Heat label above the thermometer must be gone');
if (staticHtml.includes('>HP</label>')) throw new Error('BG: the HP label above the ring must be gone');
if (!staticHtml.includes('class="thermo-plus"') || !staticHtml.includes('class="thermo-minus"')) throw new Error('BG: +/- must live inside the thermometer');
if (!/\.thermo\s*\{[^}]*width:58px/.test(staticHtml)) throw new Error('BG: the thermometer must be 58px wide'); // v191-204: narrowed from 64px
if (!/\.thermo-val\s+\.val\s*\{[^}]*font-size:36px/.test(staticHtml)) throw new Error('BG: the thermometer digit must be 36px, same as the HP ring');
if (!staticHtml.includes('class="thermo-ico"')) throw new Error('BG: the flame must sit under the number inside the thermometer');
// имя Core System показывается из фрейма, описание — только для чтения
const rBG = runEval({});
const elBG = rBG.elements, XBG = rBG.X;
XBG.renderLists();
if (!elBG['coreNameBox']) throw new Error('BG: coreNameBox must exist');
if (elBG['coreNameBox'].textContent.trim() !== XBG.dispField('mech.coreSystem')) throw new Error('BG: coreNameBox must show the frame Core System name, got ' + JSON.stringify(elBG['coreNameBox'].textContent));
if (!elBG['coreDescBox'].innerHTML.includes(XBG.dispField('mech.coreDesc').slice(0, 30))) throw new Error('BG: coreDescBox must still show the Core System description');
if (elBG['coreDescBox'].innerHTML.includes('Редактировать')) throw new Error('BG: coreDescBox must have no edit button');


// PHASE BH (v67): +/- HP встроены в кольцо (слева/справа), в центре "10 ❤️" (max уже внизу),
// описание Core System — внутри оранжевой рамки Core Power
if (staticHtml.includes('id="hpRingMax"')) throw new Error('BH: the /max label inside the ring must be gone (max is already below the ring)');
if (staticHtml.includes('class="ring-btns"')) throw new Error('BH: the +/- buttons below the ring must be gone');
const ringWrapIdx = staticHtml.indexOf('class="ring-wrap"');
const ringMinusIdx = staticHtml.indexOf('class="ring-minus"', ringWrapIdx);
const ringPlusIdx = staticHtml.indexOf('class="ring-plus"', ringWrapIdx);
if (!(ringMinusIdx > ringWrapIdx && ringPlusIdx > ringMinusIdx)) throw new Error('BH: +/- must be inside the ring-wrap, minus on the left, plus on the right');
if (!staticHtml.includes("onpointerdown=\"holdStart('mech.hp',-1,event)\"") || !staticHtml.includes("onpointerdown=\"holdStart('mech.hp',1,event)\"")) throw new Error('BH: the in-ring +/- must still step HP (v274: holdStart on pointerdown)');
const ringValIdx = staticHtml.indexOf('class="ring-val"', ringWrapIdx);
if (!(ringValIdx > ringMinusIdx && ringValIdx < ringPlusIdx)) throw new Error('BH: the HP value + heart must sit between the in-ring - and +');
if (!/\.ring-val\s+\.val\.low\s*\{[^}]*color:var\(--bad\)/.test(staticHtml)) throw new Error('BH: the HP number must turn red at 0 HP');
// renderCounters: число 0 красит цифру в красный (класс low)
const rBH = runEval({});
const elBH = rBH.elements, XBH = rBH.X;
XBH.set('mech.hp', 0); XBH.renderCounters();
if (!elBH['v-mech.hp'].classList.contains('low')) throw new Error('BH: HP 0 must mark the ring number low (red)');


// PHASE BI (v68): короткие заголовки таблиц (в 1 строку на телефоне) + металлический фон навигации
const rBI = runEval({});
if (rBI.X.STR.u021.ru !== 'Потеря структуры' || rBI.X.STR.u021.en !== 'Structure Damage') throw new Error('BI: u021 must be the short title in both languages');
if (rBI.X.STR.u035.ru !== 'Перегрев реактора' || rBI.X.STR.u035.en !== 'Reactor Overheat') throw new Error('BI: u035 must be the short title in both languages');
if (rBI.X.STR.u002 || rBI.X.STR.u012) throw new Error('BI: orphaned units u002/u012 (removed nav text, removed Heat label) must be gone from STR');
if (staticHtml.includes('>Потеря структуры</summary>') || staticHtml.includes('>Перегрев реактора</summary>')) throw new Error('BI: the short table titles must be gone from the static HTML (v269, tables live in the dialog)');
if (rBI.X.STR.u022 || rBI.X.STR.u036) throw new Error('BI: orphaned intros u022/u036 must be gone from STR (v269)');
if (staticHtml.includes('Таблица потери структуры') || staticHtml.includes('Таблица перегрева реактора')) throw new Error('BI: the long table titles must be gone');
// фон навигации — металлическая пластина: слоистый градиент + текстура, а не плоский цвет
if (/nav[^{]*\{[^}]*repeating-linear-gradient\(115deg/.test(staticHtml)) throw new Error('BI: the brushed texture stripes on the nav background must be gone (v150)');
if (!/nav[^{]*\{[^}]*linear-gradient\(180deg,\s*#2b333f/.test(staticHtml)) throw new Error('BI: nav background must have the metal gradient layer');
if (!/nav[^{]*\{[^}]*box-shadow:0 -6px 20px/.test(staticHtml)) throw new Error('BI: nav must cast a shadow above the content');
if (staticHtml.includes('nav::before')) throw new Error('BI: the hazard stripe above the nav must be gone (it merged with the Core Power panel frame)');


if (!/\.res-top\s*\{[^}]*display:grid;[^}]*grid-template-columns:1fr 1fr/.test(staticHtml)) throw new Error('BJ: res-top must be two equal columns so the ring and the thermometer sit balanced');
// max — внутри контролов (экономия места по вертикали): в кольце второй строкой, в термометре под огоньком
if (!staticHtml.includes('class="ring-max" id="max-mech.hp"')) throw new Error('BJ: max must live inside the ring (second line under the value), not below it');
if (!staticHtml.includes('class="thermo-max" id="max-mech.heat"')) throw new Error('BJ: max must live inside the thermometer (under the flame), not below it');
if (staticHtml.includes('class="oc-next" id="max-mech.hp"') || staticHtml.includes('class="oc-next" id="max-mech.heat"')) throw new Error('BJ: no separate max line may remain below the ring or the thermometer');
// PHASE BJ (v69): в центре кольца "N hp" (без сердечка), у +/- вертикальные разделители и свой фон
if (staticHtml.includes('class="ring-heart"')) throw new Error('BJ: the heart in the ring centre must be gone');
// v191-204: the "hp" unit is a help button now (stat-label ring-hp), not a plain div
if (!staticHtml.includes('ring-hp') || !staticHtml.includes('>hp</button>')) throw new Error('BJ: the ring centre must show the hp unit next to the value');
if (/\.ring-minus,\s*\.ring-plus\s*\{[^}]*background:rgba\(255,255,255,\.07\)/.test(staticHtml)) throw new Error('BJ: the rectangular background behind the in-ring +/- must be gone (it did not fit the circle)');
if (!/\.ring-minus\s*\{[^}]*border-right:1px solid/.test(staticHtml)) throw new Error('BJ: the minus zone needs a vertical divider on its inner edge');
if (!/\.ring-plus\s*\{[^}]*border-left:1px solid/.test(staticHtml)) throw new Error('BJ: the plus zone needs a vertical divider on its inner edge');
if (!/\.ring-hp\s*\{[^}]*font-size:18px/.test(staticHtml)) throw new Error('BJ: the hp unit must be smaller than the number (18px)');


// PHASE BK (v70): у +/- в кольце нет прямоугольного фона (только разделители), у навигации — сплошная янтарная линия вместо аварийной полосы
if (/\.ring-minus,\s*\.ring-plus\s*\{[^}]*border-radius/.test(staticHtml)) throw new Error('BK: the in-ring +/- zones must have no rounded-rectangle background at all');
if (!/\.ring-minus\s*\{[^}]*border-right:1px solid/.test(staticHtml)) throw new Error('BK: the minus zone must keep its vertical divider');
if (!/\.ring-plus\s*\{[^}]*border-left:1px solid/.test(staticHtml)) throw new Error('BK: the plus zone must keep its vertical divider');
if (/nav[^{]*\{[^}]*border-top/.test(staticHtml)) throw new Error('BK: the nav must have no top border at all (v81)');
if (!/nav[^{]*\{[^}]*0 -2px 16px rgb\(0 0 0 \/ 18%\)/.test(staticHtml)) throw new Error('BK: the nav must cast a black shadow above it (v81)');


// PHASE BL (v71): разделители в кольце доходят до самого круга, +/- не мигают при нажатии
if (!/\.ring-minus,\s*\.ring-plus\s*\{[^}]*height:88px/.test(staticHtml)) throw new Error('BL: the in-ring +/- zones must be 88px tall so the dividers stop short of the ring edge');
if (!/\.ring-minus,\s*\.ring-plus\s*\{[^}]*-webkit-tap-highlight-color:transparent/.test(staticHtml)) throw new Error('BL: the in-ring +/- must not show a tap highlight (it reveals the rectangular zone)');
if (!/\.thermo-plus,\s*\.thermo-minus\s*\{[^}]*-webkit-tap-highlight-color:transparent/.test(staticHtml)) throw new Error('BL: the thermometer +/- must not show a tap highlight either');


// PHASE BM (v73): гранты реакций по корбуку + «Ход и структура боя» не раскрыт по умолчанию
const rBM = runEval({});
const ABM = rBM.X.ACTIONS_REF;
if (!ABM.reactions.some(r=>r.key==='intercede' && r.grant.talent==='Bonded' && r.grant.rank===2)) throw new Error('BM: Intercede must be granted by Bonded II');
if (!ABM.reactions.some(r=>r.key==='supersonic' && r.grant.talent==='Ace' && r.grant.rank===3)) throw new Error('BM: Supersonic must be granted by Ace III');
// сборка со Связанными III (как у пользователя): Вмешательство есть, Сверхзвука нет
const storeBM = {};
storeBM['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest'},
  talents:[{name:'Bonded', rank:3}], triggers:[{name:'Assault', bonus:2}],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const rBM2 = runEval(storeBM);
const myHtmlBM = rBM2.elements['myActions'].innerHTML;
if (!myHtmlBM.includes('Вмешательство') && !myHtmlBM.includes('Intercede')) throw new Error('BM: Bonded III must show Intercede in My actions');
if (myHtmlBM.includes('Сверхзвук') || myHtmlBM.includes('Supersonic')) throw new Error('BM: Supersonic must NOT show without Ace III');
// сборка с Асом III: Сверхзвук есть, Вмешательства нет
const storeBM3 = {};
storeBM3['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest'},
  talents:[{name:'Ace', rank:3}], triggers:[{name:'Assault', bonus:2}],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const myHtmlBM3 = runEval(storeBM3).elements['myActions'].innerHTML;
if (!myHtmlBM3.includes('Сверхзвук') && !myHtmlBM3.includes('Supersonic')) throw new Error('BM: Ace III must show Supersonic in My actions');
if (myHtmlBM3.includes('Вмешательство') || myHtmlBM3.includes('Intercede')) throw new Error('BM: Intercede must NOT show without Bonded II');
// v375: «Твои действия» теперь в панели справок на главной — панель стартует
// свёрнутой (тело hidden); «Ход и структура боя» — тоже нет
const rulesIdx = staticHtml.indexOf('id="tab-rules"');
const rulesHtml = staticHtml.slice(rulesIdx);
if (!staticHtml.includes('<div class="ref-body" id="refBody">')) throw new Error('BM: the ref body must exist (v375)');
if (!/\.ref-body\s*\{[^}]*grid-template-rows:0fr;/.test(staticHtml)) throw new Error('BM: the ref body must start collapsed via grid 0fr (v399, was hidden)');
if (/class="sec rules-sec open"/.test(rulesHtml)) throw new Error('BM: Turn structure must NOT open by default (v405: div.rules-sec, not <details>)');
if (!staticHtml.includes('class="sec rules-sec"')) throw new Error('BM: the Rules sections must be div.rules-sec (v405)');
if (!staticHtml.includes('rules-sec-body')) throw new Error('BM: the Rules sections must have a sliding body (v405)');
if (!/\.rules-sec-body\s*\{[^}]*grid-template-rows:minmax\(0, 0fr\)/.test(staticHtml)) throw new Error('BM: the Rules section body must start collapsed via grid minmax(0,0fr) (v405)');
if (!staticHtml.includes('toggleRulesSec')) throw new Error('BM: toggleRulesSec must exist (v405)');
if (!staticHtml.includes('class="rules-sec-inner"')) throw new Error('BM: the rules section body must wrap its content in a single .rules-sec-inner, so the grid collapse hides everything (v406)');
if (!/main\s*\{[^}]*width:100%/.test(staticHtml)) throw new Error('BM: main must be width:100% so the Rules tab spans the full screen width (v405)');


// PHASE BN (v74): футер переехал вниз вкладки Правил; свайпы переключают вкладки
if (staticHtml.includes('<footer>') || staticHtml.includes('</footer>')) throw new Error('BN: the <footer> element must be gone');
const rulesIdxBN = staticHtml.indexOf('id="tab-rules"');
const rulesHtmlBN = staticHtml.slice(rulesIdxBN);
// v191-204: the footer block is .global-footer now (was .rules-foot), and it has no
// divider line — it is a plain flex column
if (!rulesHtmlBN.includes('class="global-footer"')) throw new Error('BN: the Rules tab must have the .global-footer block at the bottom');
if (rulesHtmlBN.includes('class="rules-foot"')) throw new Error('BN: the old .rules-foot block must be gone');
// v383: .global-footer живёт ВНУТРИ #tabRules, а не после секций в main (только в Правилах)
const mainCloseBN = staticHtml.indexOf('</main>');
const lastSecCloseBN = staticHtml.lastIndexOf('</section>', mainCloseBN);
if (staticHtml.slice(lastSecCloseBN, mainCloseBN).includes('global-footer')) throw new Error('BN: the .global-footer must live inside the Rules tab, not after the sections (v383)');
for (const id of ['exportJSON()', 'importFile', 'openStart()', 'id="langToggle"', '>v538</span>', 'class="footer-links"', 'https://ssokratov.github.io/lancer/privacy.html', 'https://ssokratov.github.io/lancer/terms.html', 'id="startView"']) {
  if (!rulesHtmlBN.includes(id)) throw new Error('BN: Rules tab must contain ' + id);
}
if (!/\.global-footer\s*\{[^}]*display:flex/.test(staticHtml)) throw new Error('BN: .global-footer must be a flex column');
// свайпы: mech -> pilot -> rules -> (стоп), обратно rules -> pilot -> mech -> (стоп)
const XBN = runEval({}).X;
if (XBN.curTab() !== 'mech') throw new Error('BN: curTab must start at mech');
XBN.swipeTab(1);
if (XBN.curTab() !== 'pilot') throw new Error('BN: swipe left from mech must go to pilot');
XBN.swipeTab(1);
if (XBN.curTab() !== 'rules') throw new Error('BN: swipe left from pilot must go to rules');
XBN.swipeTab(1);
if (XBN.curTab() !== 'rules') throw new Error('BN: swipe left on rules must stay (no wrap)');
XBN.swipeTab(-1);
if (XBN.curTab() !== 'pilot') throw new Error('BN: swipe right from rules must go to pilot');
XBN.swipeTab(-1);
if (XBN.curTab() !== 'mech') throw new Error('BN: swipe right from pilot must go to mech');
XBN.swipeTab(-1);
if (XBN.curTab() !== 'mech') throw new Error('BN: swipe right on mech must stay (no wrap)');


// PHASE BO (v75): новый порядок Правил; v372: старые текстовые разделы
// (Быстрые/Полные/Реакции/Пилот) удалены — их заменяют чипы Стандартных действий;
// v375: четыре активные секции (Твои действия / Стандартные / Статусы / Отдых)
// переехали из Правил в панель справок на главной; в Правилах остались только
// Ход боя и Левел ап; v538: добавилась секция NHP, ИИ и каскад. Слайдер языка с буквами внутри; анимация смены вкладок;
// линза в навигации
(function(){
  const order = ['u097','u166','u960'];
  let prev = -1;
  for (const u of order) {
    const i = staticHtml.indexOf('<span data-i18n="' + u + '">'); // v405: заголовок секции — span в rules-sec-head, не <summary>
    if (i < 0) throw new Error('BO: Rules tab must have section ' + u);
    if (i <= prev) throw new Error('BO: Rules tab order is wrong at ' + u);
    prev = i;
  }
  // v375: четыре активные секции больше не в Правилах — они в панели на главной
  for (const u of ['u229','u273','u233','u050']) {
    if (staticHtml.includes('<summary data-i18n="' + u + '">')) throw new Error('BO: the section ' + u + ' must have moved to the ref panel (v375)');
  }
  // v375: панель справок — на главной; v397: на самом верху главной — в
  // карточке ресурсов, над кольцом HP (в пустом месте цифр урона)
  const panelIdx = staticHtml.indexOf('id="refPanel"');
  if (panelIdx < 0) throw new Error('BO: the ref panel must exist on the Mech tab (v375)');
  if (!(panelIdx < staticHtml.indexOf('class="res-top"') && staticHtml.indexOf('id="corePanel"') > panelIdx)) throw new Error('BO: the ref panel must sit above the HP ring and Core Power (v397, v398: above the resources card frame)');
  // v398: панель — НАД рамкой карточки трекеров (не внутри неё); верхний
  // паддинг карточки ресурсов сжат, чтобы кольцо HP сидело ближе к панели
  if (!staticHtml.includes('class="card res-card"')) throw new Error('BO: the resources card must carry the res-card class (v398)');
  if (!/\.res-card\s*\{\s*padding-top:6px;/.test(staticHtml)) throw new Error('BO: the resources card must have a reduced top padding of 6px (v398)');
  for (const r of ['my','std','status','rest']) {
    if (!staticHtml.includes('data-ref="' + r + '"')) throw new Error('BO: the ref panel must have a button for ' + r + ' (v375)');
  }
  if (!staticHtml.includes('id="refBody"') || !staticHtml.includes('id="refPane-my"') || !staticHtml.includes('id="refPane-std"') || !staticHtml.includes('id="refPane-status"') || !staticHtml.includes('id="refPane-rest"')) throw new Error('BO: the ref panel must have a body with four panes (v375)');
  // v376: стиль панели — квадратные кнопки без зазора, тело присоединено
  if (!/\.ref-btns\s*\{\s*display:flex;\s*gap:0;/.test(staticHtml)) throw new Error('BO: the ref buttons must sit with no gap (v376)');
  if (!/\.ref-btn\s*\{[^}]*border-radius:0;/.test(staticHtml)) throw new Error('BO: the ref buttons must be square (v376)');
  if (!/\.ref-body\s*\{[^}]*border-top:none;/.test(staticHtml)) throw new Error('BO: the ref body must attach to the buttons with no top border (v376)');
  // v378: панель приклеена к соседним секциям (margin 0) и сверху — стандартная
  // жёлтая рамка 2px, как у карточек
  if (!/\.ref-panel\s*\{\s*margin:0;/.test(staticHtml)) throw new Error('BO: the ref panel must have no margin (v378)');
  // v401: жёлтые рамки перед и после панели убраны — у кнопок панели больше
  // нет жёлтого верха (был с v378), а у карточки трекеров — обычный тонкий
  // верх вместо жёлтого из .card
  if (/\.ref-btn\s*\{[^}]*border-top:2px solid var\(--hud-amber\);/.test(staticHtml)) throw new Error('BO: the ref buttons must NOT have a yellow top border anymore (v401)');
  if (!/\.res-card\s*\{[^}]*border-top:none;/.test(staticHtml)) throw new Error('BO: the resources card must have NO top border at all — the panel buttons\' bottom border is the divider; a card top border makes a double frame (v403)');
  // v377: заголовки внутри панели — поменьше (16px, тусклые); v380: 16px
  if (!/\.ref-body h3\s*\{[^}]*font-size:16px;/.test(staticHtml)) throw new Error('BO: the ref panel headers must be 16px (v377, v380)');
  // v400: порядок кнопок — наоборот, справа налево (Отдых, Статусы,
  // Стандартные, Твои действия); цифры анимации ниже на половину высоты;
  // кнопкам сверху добавлен объём; выезд панели медленнее (.45s), а
  // исчезновение плавное — панели прячутся только после съезжания тела
  const btnOrder = ['refBtn-rest','refBtn-status','refBtn-std','refBtn-my'];
  let prevBtn = -1;
  for (const b of btnOrder){
    const i = staticHtml.indexOf('id="' + b + '"');
    if (i < 0) throw new Error('BO: the ref panel must have button ' + b + ' (v400)');
    if (i <= prevBtn) throw new Error('BO: the ref buttons must run right-to-left: Rest, Statuses, Standard, My Actions (v400)');
    prevBtn = i;
  }
  if (!staticHtml.includes('bottom:calc(100% - 2px)')) throw new Error('BO: the damage numbers must sit a touch higher than v400 (v402)');
  // v408: свет на кнопках панели — СНИЗУ: градиент-блик 0deg (свет внизу),
  // стальная база кор павера перевёрнутая (тёмная сталь вверху, светлая внизу).
  // v409: верх кнопок НЕ уходит в чёрное (сталь #2b323e вверху, не #1a1f28);
  // рамок и теней у кнопок нет вовсе — только тонкая линия между кнопками.
  // v410: градиент светлый и сверху, и снизу, середина чуть темнее
  // (сталь #454e5e по краям, #2b323e в середине; янтарь — #ffd34d / #ffb000).
  // v411: тёмная середина — сильно шире: плато 30%–70% вместо точки на 50%.
  // v412: низ как есть, верх чуть тоньше (тёмное с 20%); линия между
  // кнопками — светлая (#aab2bd).
  if (staticHtml.includes('linear-gradient(180deg, #454e5e 0%, #2b323e 20%, #2b323e 70%, #454e5e 100%)')) throw new Error('BO: the old ref button steel gradient must be gone — the panel now uses the navbar background (v416)');
  if (!/\.ref-btn\s*\{[^}]*border:none;/.test(staticHtml)) throw new Error('BO: the ref buttons must have no borders (v409)');
  if (/\.ref-btn\s*\{[^}]*box-shadow/.test(staticHtml)) throw new Error('BO: the ref buttons must have no shadows (v409)');
  if (/\.ref-btn \+ \.ref-btn\s*\{/.test(staticHtml)) throw new Error('BO: the divider between the ref buttons must be gone — the navbar has no dividers (v416)');
  if (/\.ref-btn\.on\s*\{[^}]*linear-gradient/.test(staticHtml)) throw new Error('BO: the active ref button must have no lens glow background anymore (v418)');
  if (!/\.ref-btn\.on\s*\{[^}]*color:var\(--hud-amber\)/.test(staticHtml)) throw new Error('BO: the active ref button must be amber text on the dark steel, like the navbar (v416)');
  if (!staticHtml.includes('.ref-btn.on svg, .ref-btn.on .act-ico { filter:drop-shadow(0 3px 2px rgba(0,0,0,1)); transform:scale(1.1); }')) throw new Error('BO: the active ref icon must scale to 1.1 with a drop shadow (v418)');
  if (!/\.ref-btns\s*\{[^}]*background:#1e2530;/.test(staticHtml)) throw new Error('BO: the ref button strip must be flat #1e2530, no navbar gradient (v418)');
  if (/\.ref-btns\s*\{[^}]*linear-gradient/.test(staticHtml)) throw new Error('BO: the ref button strip must have no gradient (v418)');
  if (/\.ref-btns\s*\{[^}]*box-shadow/.test(staticHtml)) throw new Error('BO: the ref button strip must have no inset shadow (v418)');
  if (!/\.ref-btn\s*\{[^}]*color:var\(--text\)/.test(staticHtml)) throw new Error('BO: the ref buttons must use the bright text color, not dim (v418)');
  if (!/\.ref-body\s*\{[^}]*background:#1e2530;/.test(staticHtml)) throw new Error('BO: the ref body must be flat #1e2530 (v418)');
  if (!/\.ref-body\s*\{[^}]*border-bottom:1px solid transparent;/.test(staticHtml)) throw new Error('BO: the ref body must keep only a bottom border (v418)');
  if (!/\.ref-btn\s*\{[^}]*background:none;/.test(staticHtml)) throw new Error('BO: the ref buttons must be transparent, like navbar buttons (v416)');
  if (/\.ref-btn\.on\s*\{[^}]*box-shadow/.test(staticHtml)) throw new Error('BO: the active ref button must have no shadow (v409)');
  if (!/\.ref-body\s*\{[^}]*grid-template-rows \.45s ease/.test(staticHtml)) throw new Error('BO: the ref body slide must take .45s (v400: slower than .28s)');
  if (!/setTimeout\(function\(\)\s*\{\s*if \(!refSel\)/.test(html)) throw new Error('BO: closing the ref panel must hide the panes only after the slide-up (v400)');
  // v377: у статусов — свой заголовок (на кнопке теперь только иконка)
  if (!staticHtml.includes('<h3 data-i18n="u233">Статусы</h3>')) throw new Error('BO: the status pane must have a «Статусы» header (v377)');
  // v375: поведение панели — выбор, переключение, повторный тап скрывает
  const rRef = runEval({});
  const XRef = rRef.X, elRef = rRef.elements;
  // изначально ничего не выбрано: тело и все панели скрыты
  XRef.toggleRef('my');
  if (!elRef['refBtn-my'].classList.contains('on')) throw new Error('BO: the tapped ref button must get the on class (v375)');
  if (!elRef['refBody'].classList.contains('open')) throw new Error('BO: the ref body must get the open class after tapping a button (v375, v399: slide via grid)');
  if (elRef['refPane-my'].hidden !== false || elRef['refPane-std'].hidden !== true) throw new Error('BO: only the selected ref pane must show (v375)');
  XRef.toggleRef('std');
  if (elRef['refBtn-my'].classList.contains('on') || !elRef['refBtn-std'].classList.contains('on')) throw new Error('BO: tapping another ref button must switch the selection (v375)');
  if (elRef['refPane-my'].hidden !== true || elRef['refPane-std'].hidden !== false) throw new Error('BO: switching ref buttons must switch the pane (v375)');
  XRef.toggleRef('std');
  if (elRef['refBtn-std'].classList.contains('on') || elRef['refBody'].classList.contains('open')) throw new Error('BO: tapping the active ref button again must hide the reference (v375, v399: open class removed)');
  // v372: старых текстовых разделов больше нет
  for (const u of ['u103','u116','u130','u136']) {
    if (staticHtml.includes('<summary data-i18n="' + u + '">')) throw new Error('BO: the old text section ' + u + ' must be gone (v372)');
  }
  // v287: Mount/Dismount — полное действие, а не «быстрое или полное»
  // (в книге «MOUNT, DISMOUNT, AND EJECT (QUICK OR FULL)» — заголовок группы:
  // Mount/Dismount — full, а Eject — quick; Eject уже отдельно в u126)
  if (html.includes('быстрое или полное') || html.includes('quick or full')) throw new Error('BO: Mount/Dismount must be a full action, not «quick or full» (v287)');
  if (!html.includes('Сесть / Слезть)</b> — полное;')) throw new Error('BO: the RU Mount/Dismount must say «полное» (v287)');
  if (!html.includes('Mount / Dismount</b> — full;')) throw new Error('BO: the EN Mount/Dismount must say «full» (v287)');
  if (staticHtml.includes('data-i18n="u134"') || staticHtml.includes('data-i18n="u135"')) throw new Error('BO: Reactions must not contain the Free actions explanation');
  if (staticHtml.includes('<span class="dim">RUS</span>') || staticHtml.includes('<span class="dim">ENG</span>')) throw new Error('BO: RUS/ENG labels must not sit outside the slider');
  if (!staticHtml.includes('data-lang="ru">RUS</span>') || !staticHtml.includes('data-lang="en">ENG</span>')) throw new Error('BO: RUS/ENG letters must live inside the language slider');
  if (!staticHtml.includes('@keyframes tabFadeIn')) throw new Error('BO: tab fade-in keyframes must exist');
  if (!staticHtml.includes('id="navLens"')) throw new Error('BO: the nav lens element must exist');
  if (!staticHtml.includes('.nav-lens')) throw new Error('BO: the .nav-lens rule must exist');
  const rBO = runEval({});
  const elBO = rBO.elements, XBO = rBO.X;
  XBO.showTab('pilot');
  if (!elBO['tab-pilot'].classList.contains('fade-in')) throw new Error('BO: showTab(pilot) must fade the new tab in');
  if (!elBO['tabPilotBtn'].classList.contains('active')) throw new Error('BO: showTab(pilot) must mark the person icon active');
  XBO.showTab('mech');
  if (!elBO['tab-mech'].classList.contains('fade-in')) throw new Error('BO: showTab(mech) must fade the new tab in');
  XBO.showTab('mech');
  if (elBO['tab-mech'].classList.contains('fade-in')) throw new Error('BO: showTab to the same tab must not animate');
})();


// PHASE BP (v76): шапка убрана полностью; свайп не роняет навигацию и не накладывает вкладки
if (staticHtml.includes('<header>') || staticHtml.includes('</header>')) throw new Error('BP: the <header> element must be gone');
if (staticHtml.includes('data-i18n="u001"') || staticHtml.includes('data-i18n="u146"')) throw new Error('BP: header i18n units u001/u146 must be gone');
if (!staticHtml.includes('will-change:transform')) throw new Error('BP: the nav must keep its own compositing layer (will-change:transform)');
// v191-204: showTab no longer always scrolls to the top — it saves each tab's scroll
// position and restores it on switch (a fresh tab starts at 0)
if (!html.includes('tabScrollPositions')) throw new Error('BP: showTab must save/restore per-tab scroll positions');
if (!html.includes('window.scrollTo(0,y)')) throw new Error('BP: showTab must restore the saved scroll position on tab switch');
if (!staticHtml.includes('@keyframes tabFadeIn { from { opacity:.35; }')) throw new Error('BP: tabFadeIn must fade the incoming tab in');
const rBP = runEval({});
const XBP = rBP.X;
XBP.save(); // save() must not throw now that #saved is gone
XBP.showTab('rules');
if (!rBP.elements['tab-rules'].classList.contains('fade-in')) throw new Error('BP: showTab(rules) must fade the new tab in');


// PHASE BQ (v77): свайп вправо больше не роняет навигацию —
// вкладка, въезжающая слева, не должна создавать горизонтальный оверфлоу
if (!staticHtml.includes('overflow-x:hidden')) throw new Error('BQ: body must forbid horizontal overflow (overflow-x:hidden)');
if (staticHtml.includes('tabInLeft') || staticHtml.includes('tabInRight')) throw new Error('BQ: the transform slide keyframes must be gone (v78)');


// PHASE BR (v78): transform-слайд убран совсем — он ронял навигацию на Android;
// вкладки просто мягко проявляются, движение осталось только в линзе навигации
if (staticHtml.includes('slide-in-right') || staticHtml.includes('slide-in-left')) throw new Error('BR: no slide-in classes must remain');
if (!staticHtml.includes('@keyframes tabFadeIn')) throw new Error('BR: tabFadeIn keyframes must exist');
const rBR = runEval({});
const elBR = rBR.elements, XBR = rBR.X;
XBR.showTab('pilot');
if (!elBR['tab-pilot'].classList.contains('fade-in')) throw new Error('BR: showTab(pilot) must fade in');
XBR.showTab('rules');
if (!elBR['tab-rules'].classList.contains('fade-in')) throw new Error('BR: showTab(rules) must fade in');
if (elBR['tab-pilot'].classList.contains('fade-in')) throw new Error('BR: the old tab must lose the fade class on switch');


// PHASE BS (v79): линза — прямоугольник на всю кнопку и на всю высоту навбара,
// один элемент, честно скользит между кнопками (transform + transition), а не телепортируется
if (staticHtml.includes('nav button.active::before') || staticHtml.includes('@keyframes lensIn')) throw new Error('BS: the old circular lens must be gone');
if (!staticHtml.includes('.nav-lens { position:absolute; top:0; bottom:0; left:8px; width:calc((100% - 16px) / 3);')) throw new Error('BS: the lens must span one button width and the full nav height');
if (!staticHtml.includes('transition:transform .25s ease')) throw new Error('BS: the lens must slide (transition on transform)');
const navIdxBS = staticHtml.indexOf('<nav id="mainNav">');
const lensIdxBS = staticHtml.indexOf('id="navLens"');
const btnIdxBS = staticHtml.indexOf('id="tabMechBtn"');
if (!(navIdxBS < lensIdxBS && lensIdxBS < btnIdxBS)) throw new Error('BS: the lens must be the first child of the nav (behind the buttons)');
const rBS = runEval({});
const elBS = rBS.elements, XBS = rBS.X;
XBS.showTab('pilot');
if (elBS['navLens'].style.transform !== 'translateX(100%)') throw new Error('BS: showTab(pilot) must slide the lens to 100%, got ' + elBS['navLens'].style.transform);
XBS.showTab('rules');
if (elBS['navLens'].style.transform !== 'translateX(200%)') throw new Error('BS: showTab(rules) must slide the lens to 200%, got ' + elBS['navLens'].style.transform);
XBS.showTab('mech');
if (elBS['navLens'].style.transform !== 'translateX(0%)') throw new Error('BS: showTab(mech) must slide the lens back to 0%, got ' + elBS['navLens'].style.transform);


// PHASE BT (v80): линза без закругления и с фоном поярче; чёрточка под иконкой убрана;
// зум активной иконки сильнее; полоса над навбаром тоньше и темнее
if (staticHtml.includes('.nav-lens { position:absolute; top:0; bottom:0; left:8px; width:calc((100% - 16px) / 3); border-radius:')) throw new Error('BT: the lens must have no border-radius (sharp corners)');
if (!staticHtml.includes('background:linear-gradient(180deg, rgb(255 176 0 / 21%) 0%, transparent 45%)')) throw new Error('BT: the lens background must be amber and fade to transparent by the middle (v150)');
if (staticHtml.includes('nav button.active::after')) throw new Error('BT: the yellow dash under the active icon must be gone');
if (!staticHtml.includes('transform:scale(1.3)')) throw new Error('BT: the active icon must zoom to 1.3');
if (/nav[^{]*\{[^}]*border-top/.test(staticHtml)) throw new Error('BT: the nav must have no top border at all (v81)');
// BT (v80, кольцо HP): зоны +/- уже (25px) и дальше от центра (15px), знаки ближе к центру (padding 3px)
if (!/\.ring-minus,\s*\.ring-plus\s*\{[^}]*width:25px/.test(staticHtml)) throw new Error('BT: the HP ring +/- zones must be 25px wide');
if (!/\.ring-minus\s*\{[^}]*left:15px/.test(staticHtml)) throw new Error('BT: the minus zone must sit 15px from the left edge');
if (!/\.ring-plus\s*\{[^}]*right:15px/.test(staticHtml)) throw new Error('BT: the plus zone must sit 15px from the right edge');
if (!/\.ring-minus\s*\{[^}]*padding-left:3px/.test(staticHtml)) throw new Error('BT: the minus glyph must be nudged toward the center (padding-left 3px)');
if (!/\.ring-plus\s*\{[^}]*padding-right:3px/.test(staticHtml)) throw new Error('BT: the plus glyph must be nudged toward the center (padding-right 3px)');


// PHASE BU (v82): иконки меха и пилота возвращены к исходным (откат v81 — нарисованные Harvester/гарнитура не читались); градиент линзы уходит в прозрачность к середине кнопки
if (!staticHtml.includes('nav button.active { background:none; color:var(--hud-amber); }')) throw new Error('BU: the active nav icon must be amber var(--hud-amber) (v150)');
if (!staticHtml.includes('filter:drop-shadow(0 3px 2px rgba(0,0,0,1))')) throw new Error('BU: the active icon must have a black directional drop-shadow, not an all-round glow');
if (staticHtml.includes('drop-shadow(0 0 6px rgba(255,212,59,.55))')) throw new Error('BU: the old amber all-round glow must be gone');
if (!staticHtml.includes('background:linear-gradient(180deg, rgb(255 176 0 / 21%) 0%, transparent 45%)')) throw new Error('BU: the lens background must be amber and fade to transparent by the middle (v150)');
if (!staticHtml.includes('box-shadow:0 0 18px rgb(0 0 0 / 39%), inset 0 1px 0 0 rgb(255 176 0 / 45%)')) throw new Error('BU: the lens must have a black outer glow and a thin amber top-only border (v151, no side borders)');
if (/id="tabMechBtn"[^>]*>[^<]*<svg[^>]*>.*stroke-width="2.8"/.test(staticHtml)) throw new Error('BU: the v81 cannon barrel must be gone (icons reverted)');
if (!staticHtml.includes('<line x1="12" y1="7" x2="12" y2="4.5"/>')) throw new Error('BU: the Block mech icon antenna must be in place (v148: the original robot icon is replaced)');
if (staticHtml.includes('M7.8 9a4.2 4.2 0 0 1 8.4 0')) throw new Error('BU: the v81 headset band must be gone (icons reverted)');
if (staticHtml.includes('M8 11.5c0 2 1.2 3 3 3.2')) throw new Error('BU: the v81 boom mic must be gone (icons reverted)');
if (staticHtml.includes('<circle cx="11.6" cy="14.9" r="0.9"')) throw new Error('BU: the v81 mic dot must be gone (icons reverted)');
if (!staticHtml.includes('<circle cx="12" cy="7" r="3.4"/>')) throw new Error('BU: the original pilot person head must be back');


// PHASE BV (v84): тряска экрана при уроне — только main (навигатор не потомок, его fixed цел);
// маленькая при уроне по HP, большая при потере структуры; триггер только на реальное уменьшение
if (!staticHtml.includes('@keyframes shakeSmall')) throw new Error('BV: shakeSmall keyframes must exist');
if (!staticHtml.includes('@keyframes shakeBig')) throw new Error('BV: shakeBig keyframes must exist');
if (!staticHtml.includes('main.shake-small { animation:shakeSmall .3s ease; }')) throw new Error('BV: the small shake must animate main for .3s');
if (!staticHtml.includes('main.shake-big { animation:shakeBig .45s ease; }')) throw new Error('BV: the big shake must animate main for .45s');
if (!/html\s*\{\s*height:100%; overflow-x:clip;/.test(staticHtml)) throw new Error('BV: html must clip horizontal overflow, or the shake flashes a horizontal scrollbar (body overflow-x:hidden alone does not hold the viewport)');
if (!/\@keyframes shakeSmall \{[\s\S]*?transform:translateX\(-4px\)/.test(staticHtml)) throw new Error('BV: the small shake must be horizontal-only (translateX) so it never moves the vertical scrollbar');
if (!/\@keyframes shakeBig \{[\s\S]*?transform:translateX\(-7px\)/.test(staticHtml)) throw new Error('BV: the big shake must be horizontal-only (translateX) so it never moves the vertical scrollbar');
if (/transform:translate\(-?\d+px,\s*-?\d+px\)/.test(staticHtml)) throw new Error('BV: the shake must not have a vertical component (a two-arg translate made the vertical scrollbar flash)');
if (staticHtml.includes('body.shake-') || staticHtml.includes('nav.shake-')) throw new Error('BV: the shake must target main only, never body or nav');
if (!/function shake\(kind\)\{[^}]*querySelector\('main'\)/.test(html)) throw new Error('BV: shake() must query main');
if (!/function step\(path, d\)\{[\s\S]*?else if \(v < old\) shake\('shake-small'\);/.test(html)) throw new Error('BV: step() must shake small when HP actually decreases (v271: restructured — big shake first when structure is lost or HP hits 0 at 0 structure)');
if (!/else if \(path === 'mech\.structure' && v < old\) shake\('shake-big'\);/.test(html)) throw new Error('BV: step() must shake big when Structure actually decreases (v271)');
X.shake('shake-small');
X.shake('shake-big');


// PHASE BW (v86): вибрация удалена; вспышка Core Power — на всю панель и дольше (1.6с); пламя в термометре растёт с нагревом и пульсирует при heat >= max-1
if (html.includes('navigator.vibrate') || html.includes('buzz(')) throw new Error('BW: vibration must be fully removed (it did not work on the user phone)');
if (!staticHtml.includes('@keyframes critPulse')) throw new Error('BW: critPulse keyframes must exist');
if (!staticHtml.includes('.ring-wrap.crit { animation:critPulse 1.2s ease-in-out infinite; }')) throw new Error('BW: the critical HP pulse must be an infinite 1.2s animation on .ring-wrap.crit');
if (!staticHtml.includes('id="hpRingWrap"')) throw new Error('BW: the ring wrapper must have id hpRingWrap');
if (!/rw\.classList\.toggle\('crit', m \? v \/ m <= 0\.25 : v <= 0\)/.test(html)) throw new Error('BW: renderCounters must toggle crit when HP is at or below 25%');
if (!staticHtml.includes('@keyframes cpFlash')) throw new Error('BW: cpFlash keyframes must exist');
if (!staticHtml.includes('#corePanel.cp-flash { animation:cpFlash 1.6s ease; }')) throw new Error('BW: the Core Power flash must be a 1.6s animation on the whole panel');
if (!staticHtml.includes('id="corePanel"')) throw new Error('BW: the Core Power panel must have id corePanel');
if (!/if \(!wasUsed\) cpFlash\(\);/.test(html)) throw new Error('BW: toggleCore() must flash only on activation, not on undo');
if (!staticHtml.includes('id="heatFlame"')) throw new Error('BW: the flame must be its own element with id heatFlame');
if (staticHtml.includes('<div class="thermo-ico">')) throw new Error('BW: the flame must not live inside the .thermo-val flow anymore');
if (!staticHtml.includes('@keyframes fillPulse')) throw new Error('BW: fillPulse keyframes must exist');
if (!/\.thermo-fill \{[^}]*transform-origin:bottom/.test(staticHtml)) throw new Error('BW: the fill must scale from its bottom edge (origin bottom)');
X.cpFlash();


// PHASE BX (v87): панель Core Power — металлический фон и бегущий диагональный отблеск;
// пламя стартует ниже и меньше, растёт сильнее; термометр обрезает пламя (overflow:hidden)
if (/\.core-power \{[^}]*repeating-linear-gradient\(115deg/.test(staticHtml)) throw new Error('BX: the Core Power panel must NOT have the brushed texture (v89 removed the hairs)');
if (!/\.core-power \{[^}]*linear-gradient\(180deg, #454e5e/.test(staticHtml)) throw new Error('BX: the Core Power panel must have a solid metal gradient');
if (!staticHtml.includes('.core-power::after')) throw new Error('BX: the sheen pseudo-element must exist on the panel');
if (!staticHtml.includes('@keyframes coreSheen')) throw new Error('BX: coreSheen keyframes must exist');
if (!/\.core-power::after \{[^}]*animation:coreSheen 6\.5s/.test(staticHtml)) throw new Error('BX: the sheen must sweep every 6.5s');
if (!staticHtml.includes('@keyframes coreSheen { 0%, 60% { left:-90%; }')) throw new Error('BX: during the pause the sheen must sit fully off-screen left (-90%), so the skewed band never shows in the top-left corner');
if (!/\.thermo \{[^}]*overflow:hidden/.test(staticHtml)) throw new Error('BX: the thermometer must clip the flame (overflow:hidden)');


// PHASE BY (v88): у кнопок навигации не должно быть синей вспышки при тапе (tap highlight)
if (!/nav button[^{]*\{[^}]*-webkit-tap-highlight-color:transparent/.test(staticHtml)) throw new Error('BY: nav buttons must disable the tap highlight (no blue flash on tap)');


// PHASE BZ (v89): фон панели подсвечивается при нажатии вместе с золотой тенью
// (проверки пламени убраны в v166 — большое пульсирующее пламя заменено пульсацией заполнения)
if (!staticHtml.includes('filter:brightness(1.6)')) throw new Error('BZ: the Core Power flash must brighten the panel background in parallel with the shadow');


// PHASE CA (v89): кнопки +/- в кольце HP короче, чтобы разделители не пересекались с краем кольца
if (!/\.ring-minus, \.ring-plus \{[^}]*height:88px/.test(staticHtml)) throw new Error('CA: the ring +/- zones must be 88px tall (dividers must not touch the ring edge)');


// PHASE CB (v90): отблеск останавливается, пока Core Power использован, и возвращается после отката
if (!/\.core-power\.cp-used::after \{ display:none;/.test(staticHtml)) throw new Error('CB: the sheen must be hidden while Core Power is used');
if (!html.includes("if (cp) cp.classList.toggle('cp-used', !!get('mech.coreUsed'))")) throw new Error('CB: renderCounters must put cp-used on the panel when the ability is used');


// PHASE CC (v91, порог v108, v166: пламя теперь всегда маленькая статичная иконка; в Danger Zone пульсирует заполнение, см. fillPulse) — маленькая статичная иконка, большое пульсирующее пламя в Danger Zone (тепло >= половины Heat Cap)ше
if (!/\.thermo-ico \{[^}]*bottom:25px/.test(staticHtml)) throw new Error('CC: the flame below crit must be a small static icon (bottom 25px, between the minus and the max)');
if (!/\.thermo-ico \{[^}]*font-size:16px/.test(staticHtml)) throw new Error('CC: the flame below crit must be a small static icon (16px)');
if (!/@keyframes fillPulse \{ 0%,100% \{ transform:scaleY\(1\); filter:hue-rotate\(0deg\); \} 50% \{ transform:scaleY\(1\.06\); filter:hue-rotate\(12deg\); \} \}/.test(staticHtml)) throw new Error('CC: fillPulse must bob the fill level and shimmer the colour'); // v191-204: pulse strengthened (1/1.06, was 0.97/1.03)
if (html.includes("flame.style.setProperty('--fs'")) throw new Error('CC: the flame must not grow smoothly anymore (no --fs)');


// PHASE CD (v92): карточка «Таланты» должна стоять ниже карточки «Трейты фрейма» во вкладке «Мех»
if (staticHtml.indexOf('id="traitsCard"') > staticHtml.indexOf('id="talents"')) throw new Error('CD: the Talents card must come after the frame traits card in the Mech tab');


// PHASE CE (v93): удалена в v166 — большое крит-пламя заменено пульсацией заполнения (fillPulse).


// PHASE CF (v94): удалена в v166 — пульс пламени заменён пульсацией заполнения (fillPulse).


// PHASE CG (v95): маленькая иконка пламени в обычном состоянии — между минусом и «max: N»
if (!/\.thermo-ico \{[^}]*bottom:25px/.test(staticHtml)) throw new Error('CG: the small flame icon must sit between the minus and the max (bottom 25px)');


// PHASE CH (v96) — УДАЛЁН в v339 вместе с мастером создания персонажа.
// (Проверки «Мастер сборки» / кнопки в футере / шага HASE мастера — в Phase BC.)

// PHASE CI (v97): объяснение Статов — краткий текст пользователя, и в мастере, и в карточке Статов при редактировании
if (!html.includes('На старте: 2 очка, потом +1 очко за уровень.')) throw new Error('CI: u061 must start with the concise intro');
if (html.includes('Значения по умолчанию')) throw new Error('CI: the concise HASE text must not have the defaults suffix');
if (html.includes('HASE на LL0: 2 очка (одно +2')) throw new Error('CI: the concise HASE text must not have the old preamble');
if (!staticHtml.includes('id="haseHint" data-i18n="u061"')) throw new Error('CI: the Stats card hint must still use u061 (same concise text when editing)');
// v131: HASE icons removed from the level-up wizard luHase — plain English names only
// (v339: the Build Wizard wizHase is gone with the creation wizard)
if (!/function luHase\(\)\{[\s\S]*?const hase = \[\['hull','Hull'\], \['agility','Agility'\], \['systems','Systems'\], \['engineering','Engineering'\]\];/.test(html)) throw new Error('CI: luHase must list HASE as plain [key, label] pairs, no emoji icons');
if (html.includes("'❤️'") || html.includes("'💨'") || html.includes("'💻'") || html.includes("'⚙️'")) throw new Error('CI: the HASE emoji icons must be gone from the wizards');
// PHASE CJ (v98): Engineering даёт +1 к максимуму использований Limited-снаряжения за каждые 2 очка
if (!/function limBonus\(\)\{ return Math\.floor\(\(\+get\('pilot\.engineering'\)\|\|0\) \/ 2\); \}/.test(html)) throw new Error('CJ: limBonus must be floor(engineering/2)');
if (!html.includes('base + limBonus()')) throw new Error('CJ: sysLim/weapLim must add the Engineering bonus to the base Limited');
if (!html.includes('const lim = sysLim(row);')) throw new Error('CJ: adding a system must start it full (base + bonus)');
if (!html.includes('const lim = weapLim(row);')) throw new Error('CJ: adding a weapon must start it full (base + bonus)');
if (!html.includes('row.left = lim + limBonus();')) throw new Error('CJ: a custom system must start full (base + bonus)');
if (!html.includes('S.systems.forEach(s=>{ s.destroyed = false; const lim = sysLim(s); if (lim > 0) s.left = lim; else if (sysLimUnknown(s)) s.left = 0; });')) throw new Error('CJ: full repair must refill Limited charges to the new max');
if (!html.includes('else if (weapLimUnknown(w)) w.left = 0;')) throw new Error('CJ: full repair must reset dice-max charges to 0 (v215)');
// PHASE CK (v99): карточки систем показывают чипы тегов (как оружие) — цена в тепле видна
if (!html.includes('function sysTags(s){')) throw new Error('CK: sysTags() must exist');
if (!html.includes('const stg = sysTags(s);')) throw new Error('CK: the system card must compute its tags');
if (!html.includes('${tagChips(stgVis)}</span>')) throw new Error('CK: the system card must render tag chips in its header (v189)'); // v265: the Destroyed chip now precedes tagChips inside the same span
// v191-204: db.js is formatted now (whitespace/newlines), so raw-file regexes break —
// check the data through the eval'd DB instead
const { DB: DBCK } = runEval({});
const shSys = DBCK.systems.find(s => s.n === 'Type-3 Projected Shield');
if (!shSys || !shSys.tg || !shSys.tg.some(([id, v]) => id === 'tg_heat_self' && v === 1)) throw new Error('CK: Type-3 Projected Shield must carry tg_heat_self 1 in the DB');
if (!DBCK.tags['tg_heat_self'] || DBCK.tags['tg_heat_self'].n !== 'Heat {VAL} (Self)') throw new Error('CK: the tg_heat_self tag must be in DB.tags');
// PHASE CL (v100): цена в тепле не теряется в экшенах и в поиске систем
if (!html.includes('function actionHeatBadge(a){')) throw new Error('CL: actionHeatBadge() must exist');
if (!html.includes("if (!a.grant || !a.grant.system) return '';")) throw new Error('CL: the heat badge must only apply to system-granted actions');
if (!html.includes("const h = d.tg.find(([id]) => id === 'tg_heat_self');")) throw new Error('CL: the badge must read tg_heat_self from the granting system');
if (!html.includes("return ' ' + tagChips([['tg_heat_self', h[1]]]);")) throw new Error('CL: the badge must be a tappable tag chip');
if (!html.includes("hb = actionHeatBadge(a);")) throw new Error('CL: the action dialog must show the heat badge (v290: My Actions is chips only, the badge moved to the dialog)');
if (!html.includes('${(s.tg && noUnique(s.tg).length) ? `<div class="tags">${tagChips(noUnique(s.tg))}</div>` : \'\'}')) throw new Error('CL: system search results must show tag chips');
// PHASE CM (v101): бонус Engineering не делает нелимитное снаряжение лимитным
if (!html.includes('return base > 0 ? base + limBonus() : 0;')) throw new Error('CM: sysLim/weapLim must only add the Engineering bonus when base Limited > 0');
// Регрессия v98: при Engineering 2 нелимитное оружие (Дробовик, Циклон) показывало «Limited 1: заряды».
// Бонус +1 к максимуму — только для снаряжения, которое уже Limited; база 0 остаётся 0.
const guardCount = (html.match(/return base > 0 \? base \+ limBonus\(\) : 0;/g) || []).length;
if (guardCount !== 2) throw new Error('CM: both sysLim and weapLim must guard the bonus with base > 0');
// PHASE CN (v102): подпись зарядов — просто «Заряды:», максимум уже виден в степпере
if (!html.includes('"charges": {"ru": "Заряды:", "en": "Charges:"}')) throw new Error('CN: the charges label must be just Заряды: / Charges:');
if (html.includes('Limited {N}: заряды')) throw new Error('CN: the old Limited {N} label must be gone');
// PHASE CO (v103): термины-теги в тексте описаний кликабельны (ДУГОВОЕ, ОТБРОС 1)
if (!html.includes('function linkTagTerms(html){')) throw new Error('CO: linkTagTerms() must exist');
if (!html.includes('function tagWordStem(name){')) throw new Error('CO: tagWordStem() must exist');
if (!html.includes('linkTagTerms(esc(t))')) throw new Error('CO: descBox must link tag terms');
if (!html.includes('bodyEl.innerHTML = linkTagTerms(esc(body));')) throw new Error('CO: the action dialog must link tag terms (v290: My Actions is chips only, descriptions live in the dialog)');
// Функционально: ДУГОВОЕ -> tg_arcing, ОТБРОС 1 -> tg_knockback с val 1.
// Линкуются только термины в ВЕРХНЕМ РЕГИСТРЕ (механики) и точное имя тега;
// обычные прилагательные в прозе («надёжный», «бронебойного») — НЕ линкуются.
const linked = XK.linkTagTerms('атака получает ДУГОВОЕ и наносит урон. ОТБРОС 1 и бронебойного урона. Надёжный стандарт.');
if (!linked.includes("showTag('tg_arcing'")) throw new Error('CO: ДУГОВОЕ must link to tg_arcing');
if (!linked.includes('>Дуговое<')) throw new Error('CO: the chip must show the canonical tag name (Дуговое), not the ALL-CAPS text');
if (!linked.includes("showTag('tg_knockback','1')")) throw new Error('CO: ОТБРОС 1 must link to tg_knockback with val 1');
if (!linked.includes('>Отброс <span class="wnum">1</span><')) throw new Error('CO: ОТБРОС 1 chip must show «Отброс 1» (number highlighted)');
if (linked.includes("showTag('tg_ap'")) throw new Error('CO: бронебойного (lowercase genitive) must NOT link');
if (linked.includes('Надёжный <span') || linked.includes('надёжный <span')) throw new Error('CO: ordinary надёжный in prose must NOT link');
if ((linked.match(/class="tag"/g) || []).length !== 2) throw new Error('CO: exactly two terms must link (ДУГОВОЕ and ОТБРОС 1), nothing else');
// PHASE CP (v104): теги линкуются и в талантах, и в поиске систем (а не только в descBox)
// Регрессия v103: талант «Ходячий арсенал I» рендерится не через descBox, поэтому ДУГОВОЕ там не кликалось.
if (!html.includes('${linkTagTerms(esc(r.d))}')) throw new Error('CP: talent feature descriptions must link tag terms');
if (!html.includes('descHtml = linkTagTerms(esc(excerpt(d.x, 140)));')) throw new Error('CP: system search results must link tag terms');
if (!html.includes('descHtml = linkTagTerms(esc(d.x))')) throw new Error('CP: expanded system search descriptions must link tag terms');
// PHASE CQ (v105): БРОНЕБОЙНОСТЬ линкуется — отвлечённое существительное на -ость
// (регрессия со скрина пользователя: САБО в «Ходячем арсенале» не кликалось —
// основа «бронебойн» от «Бронебойное» и «бронебойность» не сходились).
const linkedAp = XK.linkTagTerms('атака получает БРОНЕБОЙНОСТЬ и наносит кинетический урон.');
if (!linkedAp.includes("showTag('tg_ap'")) throw new Error('CQ: БРОНЕБОЙНОСТЬ must link to tg_ap');
if (!linkedAp.includes('>Бронебойное<')) throw new Error('CQ: БРОНЕБОЙНОСТЬ chip must show the canonical name without the bracketed abbreviation');
if (XK.linkTagTerms('надёжный стандарт, reliable weapon.').includes('class="tag"')) throw new Error('CQ: ordinary prose must stay unlinked');
// PHASE CR (v106): английское AP линкуется в tg_ap; скобочная аббревиатура из подписи убрана
// (регрессия со скрина пользователя: SABOT «gains AP» не кликалось; русская подпись «Бронебойное (AP)» непонятна).
const linkedEnAp = XK.linkTagTerms('The attack gains AP and deals Kinetic damage.');
if (!linkedEnAp.includes("showTag('tg_ap'")) throw new Error('CR: English AP must link to tg_ap');
if (linkedEnAp.includes('(AP)')) throw new Error('CR: the chip label must not carry the bracketed abbreviation');
// PHASE CS (v107): протоколы талантов в справочнике действий — Пастух и Прицелиться
// (регрессия: «Твои действия» показывали только протоколы систем; протоколы,
// которые дают таланты — Drone Commander I и Crack Shot I — отсутствовали).
if (!ABE.protocols.some(p=>p.key==='shepherd' && p.grant.talent==='Drone Commander' && p.grant.rank===1)) throw new Error('CS: Shepherd must be a Drone Commander I protocol');
if (!ABE.protocols.some(p=>p.key==='steadyaim' && p.grant.talent==='Crack Shot' && p.grant.rank===1)) throw new Error('CS: Steady Aim must be a Crack Shot I protocol');
// сборка с Командиром дронов I: Пастух виден в «Твоих действиях», Прицелиться — нет
const storeCS = {};
storeCS['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest'},
  talents:[{name:'Drone Commander', rank:1}], triggers:[],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const rCS = runEval(storeCS);
const myHtmlCS = rCS.elements['myActions'].innerHTML;
if (!myHtmlCS.includes('Пастух') && !myHtmlCS.includes('Shepherd')) throw new Error('CS: Drone Commander I must show Shepherd in My actions');
if (myHtmlCS.includes('Прицелиться') || myHtmlCS.includes('Steady Aim')) throw new Error('CS: Steady Aim must NOT show without Crack Shot');
// Жестокий I: оба урона максимизируются — «максимально возможные урон и бонусный урон»
const brutal = global.__x.DB.talents.find(t=>t.n==='Brutal');
if (!brutal || !(brutal.dr||[])[0].includes('максимально возможные урон и бонусный урон')) throw new Error('CS: Brutal I must say both damage and bonus damage are maximized');
// PHASE CT (v108): пламя и галочка Danger Zone привязаны к механике Danger Zone
// (тепло >= половины Heat Cap); вокруг термометра вертикально DANGER (слева) и ZONE (справа),
// капс, всегда английский, переливаются между красным и оранжевым.
if (!staticHtml.includes('class="dz-label">DANGER</span>')) throw new Error('CT: DANGER label must flank the thermometer on the left');
if (!staticHtml.includes('class="dz-label">ZONE</span>')) throw new Error('CT: ZONE label must flank the thermometer on the right');
if (!/\.dz-label \{[^}]*writing-mode:vertical-rl/.test(staticHtml)) throw new Error('CT: the labels must be vertical');
if (!/\.dz-label \{[^}]*text-orientation:upright/.test(staticHtml)) throw new Error('CT: the letters must stand upright, one under another (D/A/N/G/E/R), not sideways');
if (!/\.dz-label \{[^}]*display:none/.test(staticHtml)) throw new Error('CT: the labels must be hidden outside Danger Zone');
if (!staticHtml.includes('.heat-thermo.dz-active .dz-label')) throw new Error('CT: the labels must appear when .heat-thermo gets dz-active');
if (!/@keyframes dzGlow/.test(staticHtml)) throw new Error('CT: dzGlow animation must exist (red-orange shimmer)');
if (!html.includes('function isDangerZone()')) throw new Error('CT: isDangerZone() must exist');
if (!html.includes('function syncDangerZone()')) throw new Error('CT: syncDangerZone() must exist');
// функционально: тепло 3/6 — Danger Zone, пламя большое, галочка стоит; тепло 2/6 — нет
const storeCT = {};
storeCT['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest', heat:3},
  talents:[], triggers:[],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
});
const rCT = runEval(storeCT);
if (!rCT.S.statuses.includes('Danger Zone')) throw new Error('CT: heat 3/6 must auto-check Danger Zone');
const storeCT2 = {};
storeCT2['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest', heat:2},
  talents:[], triggers:[],
  mounts:[{type:'Main',weapons:[]}], systems:[], statuses:['Danger Zone'], settings:{}
});
const rCT2 = runEval(storeCT2);
if (rCT2.S.statuses.includes('Danger Zone')) throw new Error('CT: heat 2/6 must auto-uncheck Danger Zone');
// PHASE CU (v109): подписи DANGER/ZONE видны только в Danger Zone
// (регрессия: надпись висела всегда, даже при нулевом тепле).
if (!html.includes("ht.classList.toggle('dz-active', on)")) throw new Error('CU: syncDangerZone must toggle dz-active on .heat-thermo');
// PHASE CV (v110, v166: пламя заменено заполнением): анимации заполнения и подписей синхронизированы (одна длина — 1.2s)
if (!/\.heat-thermo\.dz-active \.thermo-fill \{[^}]*animation:fillPulse 1\.2s/.test(staticHtml)) throw new Error('CV: fillPulse must run at 1.2s');
if (!/\.dz-label \{[^}]*animation:dzGlow 1\.2s/.test(staticHtml)) throw new Error('CV: dzGlow must run at 1.2s, same as fillPulse');
// PHASE CW (v111): рамки зон +/− кольца HP — тот же цвет, что и пустая часть кольца
// (разделители должны сливаться с треком кольца, а не выделяться белым).
if (!staticHtml.includes('.ring-minus { left:15px; padding-left:3px; border-right:1px solid var(--line); }')) throw new Error('CW: the minus divider must use var(--line)');
if (!staticHtml.includes('.ring-plus { right:15px; padding-right:3px; border-left:1px solid var(--line); }')) throw new Error('CW: the plus divider must use var(--line)');
if (!staticHtml.includes('.ring-track { fill:none; stroke:var(--line);')) throw new Error('CW: the ring track must use var(--line) too');
// PHASE CX (v112): статусы — теги вместо чекбоксов (Danger Zone не кликабелен, Burn — статус)
if (staticHtml.includes('id="statuses"')) throw new Error('CX: the old status checkboxes must be gone');
if (!staticHtml.includes('id="statusTags"')) throw new Error('CX: the status tags container must exist');
if (!staticHtml.includes('id="statusRef"')) throw new Error('CX: the status reference must exist');
if (!(staticHtml.indexOf('id="statusTags"') < staticHtml.indexOf('<div class="grid res-grid single-col">'))) throw new Error('CX: status tags must sit between the HP ring and the Structure grid'); // v191-204: single-col grid
if (!(staticHtml.indexOf('data-i18n="u016"') < staticHtml.indexOf('id="statusRef"'))) throw new Error('CX: the status reference must sit after the Overcharge collapsible (u016)');
if (!(staticHtml.indexOf('id="statusRef"') < staticHtml.indexOf('id="refPane-rest"'))) throw new Error('CX: the status reference must sit before the Rest pane (v375: the damage tables it used to precede live in the dialog now)');
if (!staticHtml.includes('id="refBtn-status"')) throw new Error('CX: the status reference must have its button in the ref panel (v376: icon 🏷️)');
if (!/STATUS_INFO\s*=\s*\{/.test(html)) throw new Error('CX: STATUS_INFO must exist');
if (!/STATUS_INFO = \{[\s\S]*?'Burn'/.test(html)) throw new Error('CX: Burn must be a status in STATUS_INFO');
if (!/function toggleStatus\(name\)/.test(html)) throw new Error('CX: toggleStatus must exist');
if (!/function removeStatus\(name\)/.test(html)) throw new Error('CX: removeStatus must exist');
if (!/function showStatus\(name\)/.test(html)) throw new Error('CX: showStatus must exist');
if (!/function renderStatusTags\(\)/.test(html)) throw new Error('CX: renderStatusTags must exist');
if (!/function renderStatusRef\(\)/.test(html)) throw new Error('CX: renderStatusRef must exist');
if (!/\.status-tag \{[^}]*background:var\(--sc/.test(staticHtml)) throw new Error('CX: status tags must use their own colour (--sc)');
// теги: добавить два статуса, один снять, Danger Zone не попадает в теги
const rCX = runEval({});
const XCX = rCX.X, SCX = rCX.S, elCX = rCX.elements;
XCX.toggleStatus('Exposed'); XCX.toggleStatus('Burn');
if (SCX.statuses.length !== 2) throw new Error('CX: toggleStatus must add statuses');
const tagsHtmlCX = elCX['statusTags'].innerHTML;
if (!tagsHtmlCX.includes('Exposed') || !tagsHtmlCX.includes('Burn')) throw new Error('CX: status tags must show the status names');
if (tagsHtmlCX.includes('Уязвим') || tagsHtmlCX.includes('Горение')) throw new Error('CX: status tags must be English-only since v121 (no Russian in the tag — it saves space)');
if (tagsHtmlCX.includes('Danger Zone') || tagsHtmlCX.includes('Опасная зона')) throw new Error('CX: Danger Zone must never appear as a tag');
XCX.removeStatus('Exposed');
if (SCX.statuses.includes('Exposed')) throw new Error('CX: removeStatus must remove the status');
// Danger Zone по-прежнему авто (тепло) и не попадает в референс
SCX.statuses = ['Danger Zone'];
XCX.renderStatusRef();
if (elCX['statusRef'].innerHTML.includes('Danger Zone') || elCX['statusRef'].innerHTML.includes('Опасная зона')) throw new Error('CX: Danger Zone must not be in the clickable reference');
if (!elCX['statusRef'].innerHTML.includes('Burn — Горение')) throw new Error('CX: Burn must be in the clickable reference (both languages)');
// showStatus показывает описание в том же диалоге, что и теги
XCX.showStatus('Burn');
if (!elCX['tagDlgName'].textContent.includes('Burn — Горение')) throw new Error('CX: showStatus must show the bilingual status name in the dialog');
if (!elCX['tagDlgDesc'].innerHTML.includes('Engineering')) throw new Error('CX: showStatus must show the Burn description');
// PHASE CY (v113): таблица статов — название сверху, значение снизу; 3 строки равной ширины
if (staticHtml.includes('class="grid5"')) throw new Error('CY: grid5 must be gone');
if (!staticHtml.includes('class="stat-table"')) throw new Error('CY: the stat table must exist');
if (!staticHtml.includes('class="stat-row cols-4 ')) throw new Error('CY: the 4-column stat rows must exist');
const statTableHtml = staticHtml.split('class="stat-table"')[1].split('haseHint')[0];
// v191-204: row 2 is Sensors/Save Target/Attack/T.Attack (Size moved to the frame name),
// row 3 is Armor/Speed/Evasion/E-Defense (Grit moved to the Pilot tab, Speed took its place)
const rowsCY = statTableHtml.split('class="stat-row');
if (!rowsCY[1].includes('pilot.hull') || !rowsCY[1].includes('pilot.agility') || !rowsCY[1].includes('pilot.systems') || !rowsCY[1].includes('pilot.engineering')) throw new Error('CY: row 1 must be HASE');
if (!rowsCY[2].includes('mech.sensors') || !rowsCY[2].includes('mech.saveTarget') || !rowsCY[2].includes('mech.attack') || !rowsCY[2].includes('mech.tech')) throw new Error('CY: row 2 must be Sensors/Save Target/Attack/T.Attack');
if (!rowsCY[3].includes('mech.armor') || !rowsCY[3].includes('mech.speed') || !rowsCY[3].includes('mech.evasion') || !rowsCY[3].includes('mech.edef')) throw new Error('CY: row 3 must be Armor/Speed/Evasion/E-Defense');
if (rowsCY[2].includes('mech.size') || rowsCY[3].includes('pilot.grit')) throw new Error('CY: Size and Grit must be gone from the stats table');
// имена статов — только по-английски, без «макс. 4» у Armor
if (statTableHtml.includes('Размер') || statTableHtml.includes('Скорость') || statTableHtml.includes('макс.')) throw new Error('CY: stat names must be English only, no «макс. 4» on Armor');
if (statTableHtml.includes('Armor (макс.') || statTableHtml.includes('Armor (max')) throw new Error('CY: the «max 4» note must be gone from Armor');
// ячейка: название сверху, значение снизу (flex column), равная ширина в строке
if (!staticHtml.includes('.stat-cell { display:flex; flex-direction:column;')) throw new Error('CY: a stat cell must stack the name above the value');
if (!staticHtml.includes('.stat-row.cols-4 { grid-template-columns:repeat(4, minmax(0,1fr));')) throw new Error('CY: the 4-column rows must have equal widths');
// PHASE CZ (v114, v220): референс статусов — в панели справок (v375: раньше
// был коллапсаблом в Правилах); имя на двух языках; компактный список.
// v390: тап по строке одновременно раскрывает описание и накладывает/снимает
// статус (кнопки ＋/✓ нет); открыто может быть несколько статусов сразу.
if (!staticHtml.includes('id="refPane-status"')) throw new Error('CZ: the status reference must live in the status pane of the ref panel (v375)');
if (!staticHtml.includes('id="refBtn-status"')) throw new Error('CZ: the status pane button must exist (v376: icon 🏷️)');
if (!staticHtml.includes('.status-ref-list { display:flex; flex-direction:column;')) throw new Error('CZ: the reference must be a vertical list (one status per line)');
if (!/function toggleStatus\(name\)/.test(html)) throw new Error('CZ: toggleStatus must exist');
if (/function addStatus\(name\)/.test(html)) throw new Error('CZ: addStatus must be gone (replaced by toggleStatus)');
// имя — на обоих языках сразу
const rCZ = runEval({});
const XCZ = rCZ.X, SCZ = rCZ.S, elCZ = rCZ.elements;
if (XCZ.statusLabel('Exposed') !== 'Exposed — Уязвим') throw new Error('CZ: statusLabel must return both languages (Exposed — Уязвим)');
if (XCZ.statusLabel('Burn') !== 'Burn — Горение') throw new Error('CZ: statusLabel must return both languages for Burn');
// v220: референс компактный — описаний не видно, пока не тапнешь статус.
// v390: тап по строке одновременно раскрывает описание И накладывает/снимает
// статус (кнопки ＋/✓ больше нет); открыто может быть несколько статусов сразу.
XCZ.renderStatusRef();
const refHtmlCZ = elCZ['statusRef'].innerHTML;
if (refHtmlCZ.includes('status-ref-desc')) throw new Error('CZ: no status description may show before tapping a status');
if (refHtmlCZ.includes('status-ref-toggle')) throw new Error('CZ: the apply/remove toggle button must be gone (v390)');
if (refHtmlCZ.includes('status-ref-caret')) throw new Error('CZ: the caret must be gone, replaced by a checkmark (v393)');
if (!refHtmlCZ.includes('status-ref-check')) throw new Error('CZ: each status row must have a checkmark showing it is active (v393)');
XCZ.toggleStatusRef('Exposed');
if (!elCZ['statusRef'].innerHTML.includes('status-ref-desc')) throw new Error('CZ: tapping a status must show its description');
if (!elCZ['statusRef'].innerHTML.includes('удваивается')) throw new Error('CZ: the Exposed description must be visible once expanded');
if (!SCZ.statuses.includes('Exposed')) throw new Error('CZ: tapping a status must also apply it (v390)');
XCZ.toggleStatusRef('Burn');
if (!elCZ['statusRef'].innerHTML.includes('удваивается')) throw new Error('CZ: opening another status must not close the first one (v390)');
if (!SCZ.statuses.includes('Burn')) throw new Error('CZ: tapping Burn must also apply it (v390)');
// 2й тап снимает тег и закрывает описание
XCZ.toggleStatusRef('Exposed');
if (SCZ.statuses.includes('Exposed')) throw new Error('CZ: 2nd tap must remove the tag');
if (elCZ['statusRef'].innerHTML.includes('удваивается')) throw new Error('CZ: 2nd tap must collapse the description');
// прямое наложение/снятие (toggleStatus) — тоже раскрывает/сворачивает
// (v404: раскрытие = наложение, каким бы путём статус ни наложили).
XCZ.toggleStatus('Slowed');
if (!SCZ.statuses.includes('Slowed')) throw new Error('CZ: toggleStatus must add the tag');
XCZ.toggleStatus('Slowed');
if (SCZ.statuses.includes('Slowed')) throw new Error('CZ: toggleStatus again must remove the tag');
// активный статус помечен классом on в референсе (не галочкой на кнопке)
XCZ.renderStatusRef();
if ((elCZ['statusRef'].innerHTML.match(/status-ref-item on/g) || []).length !== 1) throw new Error('CZ: exactly one status row must be marked active (v390)');
// PHASE DA (v115): таблица статов — сетка без зазоров и скруглений; T.Attack; Grit; стиль
// T.Attack вместо Tech Attack (в строку входит)
if (staticHtml.includes('>Tech Attack<')) throw new Error('DA: the label must be T.Attack, not Tech Attack');
if (!staticHtml.includes('>T.Attack<')) throw new Error('DA: the T.Attack label must exist');
// сетка без зазоров и скруглений: gap 0, общий бордер, ячейки вплотную
if (!staticHtml.includes('.stat-table { display:flex; flex-direction:column; gap:0;')) throw new Error('DA: the stat table must have no gaps between rows');
if (!staticHtml.includes('.stat-row { display:grid; gap:0;')) throw new Error('DA: the stat rows must have no gaps between cells');
if (!staticHtml.includes('.stat-row + .stat-row { border-top:1px solid var(--line);')) throw new Error('DA: rows must be separated by a shared border');
if (!staticHtml.includes('.stat-cell + .stat-cell { border-left:1px solid var(--line);')) throw new Error('DA: cells must be separated by a shared border');
if (staticHtml.includes('.stat-cell { display:flex; flex-direction:column; align-items:center; background:var(--panel2); border:1px solid var(--line); border-radius:8px;')) throw new Error('DA: the rounded cell boxes must be gone');
// v191-204: Grit lives only on the Pilot tab now (readonly, derived) — the stats-table
// Grit field is gone; v330: Grit — не поле, а спан в строке «LL пилота» карты пилота;
// recalcDerived и renderCounters по-прежнему хранят его в сейве
if (!staticHtml.includes('id="licenseGrit"')) throw new Error('DA: a Grit display must exist in the pilot card LL line');
const gritSpansDA = (staticHtml.match(/id="licenseGrit"/g) || []).length;
if (gritSpansDA !== 1) throw new Error('DA: exactly one Grit display must exist, found ' + gritSpansDA);
if (!/const gritVal = Math\.ceil\(calcLL\(\)\/2\);[\s\S]*?S\.pilot\.grit = gritVal;/.test(html)) throw new Error('DA: recalcDerived must store Grit in the save');
if (!/getElementById\('licenseGrit'\)/.test(html)) throw new Error('DA: updateLicenseSummary must update the Grit display');
const rDA = runEval({});
const XDA = rDA.X;
XDA.addLicenseByName('Blackbeard', 2);
if (rDA.S.pilot.grit !== 1) throw new Error('DA: Grit must be 1 at LL2 (ceil(2/2))');
// поле заметок — само растягивается по высоте текста (без ручного resize и внутреннего скролла)
if (!staticHtml.includes('class="autogrow" data-f="mech.notes"')) throw new Error('DA: the notes textarea must carry the autogrow class');
if (!staticHtml.includes('oninput="autoGrowNotes()"')) throw new Error('DA: the notes textarea must auto-grow on input');
if (!staticHtml.includes('textarea.autogrow { resize:none; overflow:hidden;')) throw new Error('DA: the autogrow textarea must have no manual resize and no internal scroll');
if (!/function autoGrowNotes\(\)/.test(html)) throw new Error('DA: autoGrowNotes must exist');
if (!/el\.style\.height = el\.scrollHeight/.test(html)) throw new Error('DA: autoGrowNotes must set the height to scrollHeight');
// стиль: заголовки капсом с разрядкой, HASE с тёплой подложкой
if (!staticHtml.includes('.stat-cell label, .stat-cell .stat-label { font-size:10px;')) throw new Error('DA: stat labels must be small caps (10px, so ENGINEERING fits with side padding)'); // v191-204: labels are .stat-label buttons now, selector covers both
if (!staticHtml.includes('text-transform:uppercase; letter-spacing:.04em;')) throw new Error('DA: stat labels must be uppercase with letter-spacing');
if (!staticHtml.includes('.stat-row.hase { background:linear-gradient(180deg, rgba(232,89,12,.48), rgba(232,89,12,.24));')) throw new Error('DA: the HASE row must be the theme orange gradient (v152)');
// референс статусов — .sec-блок после Оверчарджа, а не внутри Ресурсов боя
if (staticHtml.includes('<details class="status-ref">')) throw new Error('DA: the old .status-ref details must be gone');
if (!(staticHtml.indexOf('id="statusRef"') < staticHtml.indexOf('id="corePanel"'))) throw new Error('DA: the status reference must live in the ref panel at the top of the Mech tab, before Core Power (v375, v397)');
// PHASE DB (v116): строки таблицы — разные цвета; Grit не красный; ENGINEERING с паддингом
// верхняя строка жёлтая, средняя неоново-зелёная, нижняя стальная (v117 — градиенты, свет сверху)
if (!staticHtml.includes('.stat-row.hase { background:linear-gradient(180deg, rgba(232,89,12,.48), rgba(232,89,12,.24));')) throw new Error('DB: the top (HASE) row must be the theme orange gradient (v152)');
if (!staticHtml.includes('.stat-row.mid { background:linear-gradient(180deg, rgba(92,223,51,.40), rgba(92,223,51,.20));')) throw new Error('DB: the middle row must be a saturated neon green gradient (v147)');
if (!staticHtml.includes('.stat-row.bot { background:linear-gradient(180deg, rgba(140,160,180,.48), rgba(140,160,180,.24));')) throw new Error('DB: the bottom row must be a saturated steel gradient (v147)');
if (!staticHtml.includes('class="stat-row cols-4 mid"')) throw new Error('DB: the middle row must carry the .mid class');
if (!staticHtml.includes('class="stat-row cols-4 bot"')) throw new Error('DB: the bottom row must carry the .bot class');
// Grit — обычным белым, без акцентного (красного) цвета
if (staticHtml.includes('.stat-cell.grit input[type="number"] { color:var(--accent);')) throw new Error('DB: the Grit value must not be in the accent colour');
// все колонки равной ширины — ENGINEERING влезает за счёт мелкого шрифта, а не широкой колонки
if (!staticHtml.includes('.stat-row.cols-4 { grid-template-columns:repeat(4, minmax(0,1fr));')) throw new Error('DB: all stat rows must be 4 equal columns');
if (staticHtml.includes('.stat-row.cols-4 { grid-template-columns:repeat(4, 1fr 1fr 1fr 1.2fr);')) throw new Error('DB: no wider Engineering column allowed');
// PHASE DC (v117): объём квадратикам статов (градиент + фаска); Core Power — текст слева, круглая кнопка справа
// фаска ячейки: светлая кромка сверху, тень снизу
if (!staticHtml.includes('box-shadow:inset 0 1px 0 rgba(255,255,255,.12), inset 0 -2px 4px rgba(0,0,0,.30);')) throw new Error('DC: a stat cell must have an inset bevel (top highlight + bottom shadow)');
// v191-204: the Core Power panel was refactored — no cp-top row or cp-info block anymore;
// the round button floats right and the description (core-name + coreDescBox) flows on the left
if (staticHtml.includes('class="cp-top"') || staticHtml.includes('class="cp-info"')) throw new Error('DC: the old cp-top/cp-info layout must be gone');
if (!staticHtml.includes('class="cp-round" id="coreBtn"')) throw new Error('DC: the Core Power button must be round (cp-round)');
if (staticHtml.includes('cp-bolt')) throw new Error('DC: the bolt must be gone (removed in v119)');
if (!staticHtml.includes('#coreBtn.cp-round { float: right; margin-left: 5px; flex-shrink:0; width:120px; height:120px; border-radius:50%;')) throw new Error('DC: the Core Power button must float right and be a 120px circle');
if (!staticHtml.includes('class="core-desc"')) throw new Error('DC: the Core System name and description must live in a core-desc block on the left');
if (!staticHtml.includes('<radialGradient id="cpRed" cx="35%" cy="30%" r="75%"')) throw new Error('DC: the ready core must be a red radial (lit from above, in the SVG)');
// кнопка больше не широкая полоса и не несёт текст «Не использовано»
if (staticHtml.includes('.core-power .btn { width:100%;')) throw new Error('DC: the wide full-width Core Power button must be gone');
if (staticHtml.includes('data-i18n="u074"')) throw new Error('DC: the button must not carry the u074 text anymore (it is a round button now)');
// u075 — текст-подсказка убран в v125 (и так понятно); в статичном HTML его быть не должно
if (staticHtml.includes('1 раз за миссию. Восстанавливается при полном ремонте')) throw new Error('DC: the u075 hint text must be gone from the panel');
// v191-204: the restoration note (u234) is gone from the panel entirely (the text stays
// in STR as an orphan); the panel shows only the Core System name and description
if (staticHtml.includes('data-i18n="u234"')) throw new Error('DC: the restoration note must be gone from the panel');
if (staticHtml.includes('cp-restore')) throw new Error('DC: the centred cp-restore line must be gone');
// состояние кнопки по-прежнему переключается классами cp-ready/cp-used
const rDC = runEval({});
const XDC = rDC.X;
if (!rDC.elements['coreBtn']) throw new Error('DC: coreBtn must exist');
XDC.toggleCore();
if (!rDC.elements['coreBtn'].classList.contains('cp-used')) throw new Error('DC: after toggleCore the round button must be cp-used');
XDC.toggleCore();
if (!rDC.elements['coreBtn'].classList.contains('cp-ready')) throw new Error('DC: after a second toggleCore the round button must be cp-ready again');
// PHASE DD (v124): кнопка Core Power — красная обводка (уже, 12px), текст центрирован в ней; CORE POWER сверху, ENGAGE/USED снизу
// renderCounters больше не пишет textContent кнопки (это затирало молнию и ломало круглую кнопку)
if (/cb\.textContent = get\('mech\.coreUsed'\)/.test(html)) throw new Error('DD: renderCounters must not overwrite the button textContent anymore');
// обводка — красное кольцо вокруг красного ядра (тёмно-красный градиент, не металл); всё рисуется в SVG, фон кнопки прозрачный
if (!staticHtml.includes('<circle class="cp-rim"')) throw new Error('DD: the button must have a red rim ring (cp-rim)');
if (!staticHtml.includes('stroke="url(#cpRim)"')) throw new Error('DD: the rim must use the dark-red gradient (cpRim), not metal');
if (staticHtml.includes('cpMetal')) throw new Error('DD: the metal rim gradient must be gone (the rim is red since v124)');
if (!staticHtml.includes('<circle class="cp-core"')) throw new Error('DD: the button must have a red core circle (cp-core)');
if (!staticHtml.includes('fill="url(#cpRed)"')) throw new Error('DD: the core must use the red radial gradient');
if (!staticHtml.includes('<circle class="cp-rim" cx="60" cy="60" r="54"')) throw new Error('DD: the rim must be narrow (12px: midline r=54, core r=48)');
if (!staticHtml.includes('stroke-width="12"')) throw new Error('DD: the rim stroke must be 12px wide');
if (!staticHtml.includes('background:transparent; border:none;')) throw new Error('DD: the button background must be transparent (the SVG draws the rim and core)');
// верхняя дуга — CORE POWER (статичная), нижняя — ENGAGE/USED (динамическая); обе золотые, всегда по-английски; текст центрирован в обводке (базовые линии r=49 и r=59 при середине обводки r=54)
if (!staticHtml.includes('<textPath id="cpTopText" href="#cpArcTop" startOffset="50%" text-anchor="middle">CORE POWER</textPath>')) throw new Error('DD: the top arc must carry a curved CORE POWER label on a textPath');
if (!staticHtml.includes('<path id="cpArcTop" d="M 25,25 A 49,49 0 0,1 95,25"')) throw new Error('DD: the top arc must curve over the top (sweep 1, rainbow), radius 49');
if (!staticHtml.includes('<textPath id="cpBottomText" href="#cpArcBottom" startOffset="50%" text-anchor="middle">ENGAGE</textPath>')) throw new Error('DD: the bottom arc must carry a curved ENGAGE label on a textPath');
if (!staticHtml.includes('<path id="cpArcBottom" d="M 31.5,109.4 A 57,57 0 0,0 88.5,109.4"')) throw new Error('DD: the bottom arc must be the smile (sweep 0), radius 57 (v164: raised 2px so ENGAGE sits in the middle of the rim)');
if (!staticHtml.includes('#coreBtn .cp-label { font-size:10px; letter-spacing:1px;')) throw new Error('DD: the rim labels must be 10px with 1px letter-spacing');
if (!staticHtml.includes('fill:url(#cpGold)')) throw new Error('DD: the rim labels must be gold (cpGold gradient)');
// тот же интервал — атрибутом на SVG <text> (v120: CSS letter-spacing не дал видимого эффекта в WebView пользователя)
if (!staticHtml.includes('<text class="cp-label" letter-spacing="1">')) throw new Error('DD: the rim labels must also carry letter-spacing as an SVG attribute');
// молнии больше нет (v119 — пользователь попросил попробовать без неё)
if (staticHtml.includes('cp-bolt')) throw new Error('DD: the bolt must be gone (removed in v119)');
// состояние переключает текст НИЖНЕЙ дуги ENGAGE <-> USED; верхняя (CORE POWER) не меняется
const rDD = runEval({});
const XDD = rDD.X;
if (rDD.elements['cpBottomText'].textContent !== 'ENGAGE') throw new Error('DD: the bottom arc must read ENGAGE when Core Power is unused');
if (html.includes("getElementById('cpTopText')")) throw new Error('DD: renderCounters must never touch the static CORE POWER label');
XDD.toggleCore();
if (rDD.elements['cpBottomText'].textContent !== 'USED') throw new Error('DD: the bottom arc must read USED after toggleCore');
if (!rDD.elements['coreBtn'].classList.contains('cp-used')) throw new Error('DD: the button must be cp-used after toggleCore');
// PHASE DE (v119): кнопка Core Power — без голубой вспышки при тапе; «1 раз» с новой строки
// тап не даёт голубую вспышку (как в навигации, v88)
if (!staticHtml.includes('cursor:pointer; -webkit-tap-highlight-color:transparent; -webkit-touch-callout:none; user-select:none;')) throw new Error('DE: the Core Power button must not flash blue on tap');
// (проверка «1 раз с новой строки» убрана в v125 вместе с самим текстом-подсказкой)
// PHASE DF (v122): PWA — трекер устанавливается как приложение (манифест + service worker, network-first)
// манифест подключён, тема и иконка для iOS — в head
if (!staticHtml.includes('<link rel="manifest" href="manifest.webmanifest">')) throw new Error('DF: the page must link its web app manifest');
// v343: iOS берёт иконку для «На экран Домой» не из манифеста, а из apple-touch-icon
if (!staticHtml.includes('<link rel="apple-touch-icon" href="./app-icon.png">')) throw new Error('DF: the page must link an apple-touch-icon PNG for iOS');
if (!staticHtml.includes('<meta name="theme-color" content="#0e1116">')) throw new Error('DF: the page must declare the theme colour');
// service worker зарегистрирован
if (!html.includes("navigator.serviceWorker.register('sw.js')")) throw new Error('DF: the page must register its service worker');
// манифест: валидный JSON, имя, standalone, иконки 192 и 512
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.webmanifest'), 'utf-8'));
if (manifest.name !== 'Lancer — Трекер персонажа') throw new Error('DF: the manifest name must be the tracker name');
if (manifest.short_name !== 'Lancer') throw new Error('DF: the manifest short_name must be Lancer');
if (manifest.display !== 'standalone') throw new Error('DF: the manifest display must be standalone');
if (!manifest.icons || !manifest.icons.some(i => i.sizes === '192x192') || !manifest.icons.some(i => i.sizes === '512x512')) throw new Error('DF: the manifest must list 192 and 512 icons');
if (!manifest.icons.every(i => i.type === 'image/svg+xml' && i.src === 'icon.svg')) throw new Error('DF: the manifest icons must be the SVG icon');
// иконка — SVG (красная кнопка Core Power с молнией); PNG коннектор не пушит, поэтому вектор
const iconSvg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf-8');
if (!iconSvg.includes('<svg') || !iconSvg.includes('viewBox="0 0 512 512"')) throw new Error('DF: icon.svg must be a 512 viewBox SVG');
if (!iconSvg.includes('<circle') || !iconSvg.includes('ffe135')) throw new Error('DF: icon.svg must draw the red Core Power button with a yellow bolt');
// service worker: network-first — сначала сеть (свежая версия), кэш только офлайн
const sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf-8');
if (!sw.includes('fetch(e.request)')) throw new Error('DF: the service worker must try the network first');
if (!sw.includes('caches.match(e.request)')) throw new Error('DF: the service worker must fall back to the cache when offline');
if (!sw.includes("addEventListener('fetch'")) throw new Error('DF: the service worker must handle fetch events');
// PHASE DG (v124): иконка приложения — та же красная кнопка с красной обводкой: LANCER сверху, ENGAGE снизу (золотым)
// v191-204: фона больше нет (прозрачный) — кнопка выросла на весь холст (r=230/214,
// текст 48px); паттерн hazard остался в defs, но не используется
// v343: фон ВЕРНУЛСЯ (сплошной красный квадрат на весь холст, тем же градиентом
// обводки rimRed) — прозрачные углы давали белые края в лаунчере Android и чёрный
// фон на iOS; иконка теперь full-bleed и переживёт любую маску лаунчера
if (!iconSvg.includes('<rect width="512" height="512" fill="url(#rimRed)"')) throw new Error('DG: the icon must have a full-bleed red background rect (rimRed)');
if (!iconSvg.includes('<circle cx="256" cy="256" r="230" fill="none" stroke="url(#rimRed)"')) throw new Error('DG: icon.svg must have the big red rim ring (r=230)');
if (!iconSvg.includes('<circle cx="256" cy="256" r="214" fill="url(#btn)"')) throw new Error('DG: icon.svg must have the big red button (r=214)');
if (iconSvg.includes('#metal')) throw new Error('DG: the icon rim must be red, not metal');
if (!iconSvg.includes('LANCER</textPath>')) throw new Error('DG: the icon rim must read LANCER on the top arc');
if (!iconSvg.includes('d="M 160,123 A 164,164 0 0,1 352,123"')) throw new Error('DG: the top arc must be wide enough (72 deg) for LANCER to fit — the old 60-deg arc clipped the R');
if (!iconSvg.includes('ENGAGE</textPath>')) throw new Error('DG: the icon rim must read ENGAGE on the bottom arc');
if (!iconSvg.includes('fill="url(#gold)"')) throw new Error('DG: the icon rim text must be gold');
// PHASE DH (v132): триггеры пилота — таблица в стиле карточки Статов (рамка, фон panel2, фаска, разделители),
// но имя и число — в ОДНОЙ строке (имя слева, бонус справа, 20px), а не друг над другом: длинные названия сверху не влезли бы.
// v164: оранжевый фон строки убран — цвета теперь несут сами ячейки (серое название, зелёное значение), как в таблице статов
// v338: рамка и фон .trig-table убраны прямым коммитом пользователя (6938de5e) — таблица без коробки, строки вплотную (padding 2px 0), без разделителей
if (!staticHtml.includes('.trig-table { display:flex; flex-direction:column; gap:0; margin-top:10px; }')) throw new Error('DH: .trig-table must be borderless with no background (user refactor 6938de5e)');
if (staticHtml.includes('.trig-table { display:flex; flex-direction:column; gap:0; margin-top:10px; border:1px solid var(--line); background:var(--panel2); }')) throw new Error('DH: the old boxed .trig-table must be gone');
if (!staticHtml.includes('.trig-row { display:flex; align-items:stretch; gap:0; padding:2px 0px; }')) throw new Error('DH: .trig-row must be tight (padding 2px 0, user refactor 6938de5e)');
if (staticHtml.includes('.trig-row + .trig-row { border-top:1px solid var(--line); }')) throw new Error('DH: the trigger row divider must be gone (user refactor 6938de5e)');
if (!staticHtml.includes('box-shadow:inset 0 1px 0 rgba(255,255,255,.12), inset 0 -2px 4px rgba(0,0,0,.30); }')) throw new Error('DH: .trig-row must have the same inset bevel as the stat cells');
if (!staticHtml.includes('.trig-val { flex:0 0 auto; width:44px; min-width:44px; font-size:20px; font-weight:700;')) throw new Error('DH: the trigger bonus must be 20px bold, like a stat value');
if (!staticHtml.includes('<div id="triggers" class="trig-table"></div>')) throw new Error('DH: the triggers container must be .trig-table');
if (!html.includes('<div class="trig-row"><span class="trig-name"')) throw new Error('DH: read-mode trigger rows must be .trig-row with the name on the left and the bonus on the right (v359: name is a clickable span)');
// v348: the trigger name is static text (span, like in view mode) in BOTH modes — the input is only on the bonus number
if (html.includes('<input class="trig-name" type="text"')) throw new Error('DH: the trigger name must not be a text input anymore (v348)');
if (!html.includes('<input class="trig-val" type="number"')) throw new Error('DH: edit-mode trigger rows must keep the bonus input (class trig-val, 20px)');
if (html.includes('<div class="row"><input type="text" placeholder="${L(\'ph_trigger\')}"')) throw new Error('DH: the old plain edit-mode trigger row must be gone (the level-up luTriggers keeps its own plain rows)');
// PHASE DI (v133): пояснение ёмкости маунта (mount-cap) — на своей строке под шапкой маунта, а не вжато
// в flex-ряд между селектом и крестиком, где ему не хватало ширины и текст рвался в узкую колонку
if (!staticHtml.includes('.mount-head select { flex:1 1 auto; min-width:0; }')) throw new Error('DI: the mount type select must fill the header now that the cap is out of it');
if (!staticHtml.includes('.mount-cap { color:var(--dim); font-size:12px; margin-bottom:8px; }')) throw new Error('DI: .mount-cap must be a block below the header (no flex:1), with a margin under it');
if (!html.includes('`<div class="mount-cap"')) throw new Error('DI: the mount-cap must be a block div on its own line below the mount header');
if (html.includes('<span class="mount-cap"')) throw new Error('DI: the mount-cap must not be an inline span inside the mount-head row anymore');
// PHASE DJ (v134): подсказка про базу оружия (u066) — весь текст лишний, абзац weaponsHint убран целиком;
// подсказка систем (u070) и талантов (u063) не трогались — убирали только то, что процитировал пользователь
if (staticHtml.includes('id="weaponsHint"')) throw new Error('DJ: the weaponsHint paragraph must be gone');
if (html.includes("show('weaponsHint'")) throw new Error('DJ: the dead show(weaponsHint) call must be gone');
// v191-204: the systems hint is gone too (like the weapons hint in v134) —
// only the talents hint remains
if (staticHtml.includes('id="systemsHint"')) throw new Error('DJ: the systems hint must be gone');
if (!staticHtml.includes('id="talentsHint"')) throw new Error('DJ: the talents hint must stay (only the weapons hint was removed)');
if (!html.includes("if (el) el.textContent = licNote")) throw new Error('DJ: the licNote writer must stay guarded (licNoteW is gone with the paragraph)');
if (!html.includes("const wc = document.getElementById('dbWeaponCount'); if (wc)")) throw new Error('DJ: the dbWeaponCount writer must stay guarded (the span is gone with the paragraph)');
// PHASE DK (v135): голубое мигание при тапе — раньше убирали точечно (навигация, кольцо, термометр, Core Power),
// но оно осталось на слайдерах и разворачиваемых блоках правил; теперь убрано глобально одним правилом на *
if (!staticHtml.includes('* { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }')) throw new Error('DK: the global * rule must disable the tap highlight, so no element (slider, rule accordion, or anything else) flashes blue on tap');
if (!staticHtml.includes('#langToggle')) throw new Error('DK: the language slider must still exist (it is covered by the global tap-highlight rule)');
if (!staticHtml.includes('rules-sec-head')) throw new Error('DK: the rule accordions must still exist (v405: div.rules-sec, covered by the global tap-highlight rule)');
// PHASE DL (v136): HUD — фундамент (CSS-переменные) + оболочка (фон-сетка, квадратные карточки с янтарной кромкой,
// янтарные заголовки, квадратные кнопки, янтарная главная кнопка, квадратные тоглы). Разметка и логика не тронуты — только CSS.
if (!staticHtml.includes('--hud-amber:#ffb000')) throw new Error('DL: :root must define --hud-amber');
if (!staticHtml.includes('--hud-grid:rgba(255,255,255,.028)')) throw new Error('DL: :root must define --hud-grid');
if (!staticHtml.includes('background-image:linear-gradient(var(--hud-grid) 1px, transparent 1px), linear-gradient(90deg, var(--hud-grid) 1px, transparent 1px); background-size:28px 28px;')) throw new Error('DL: body must have the subtle HUD grid texture');
if (!staticHtml.includes('.card { background:var(--panel); border-top:2px solid var(--hud-amber); border-radius:0;')) throw new Error('DL: .card must be square with an amber top edge and no side border (v418)');
if (!staticHtml.includes('.card h2 { margin:0 0 10px; font-size:15px; letter-spacing:.08em; text-transform:uppercase; color:var(--hud-amber); }')) throw new Error('DL: .card h2 must be amber with .08em letter-spacing');
if (!staticHtml.includes('div.sec.rules-sec, div.sec-link { background:var(--panel); border:1px solid var(--line); border-top:2px solid var(--hud-amber); border-radius:0;')) throw new Error('DL: the rules sections must be square with an amber top edge (v405: was details.sec, v284: the rule is shared with the div.sec-link rows)');
if (!staticHtml.includes('.rules-sec-head { cursor:pointer; display:flex; align-items:center; gap:8px; font-weight:700; font-size:15px; color:var(--hud-amber); text-transform:uppercase; letter-spacing:.08em; }')) throw new Error('DL: the rules section head must be amber with .08em letter-spacing (v405: was details.sec summary, v284)');
if (!staticHtml.includes('.btn { padding:10px 14px; font-size:13px; border-radius:0;')) throw new Error('DL: .btn must be square');
if (!staticHtml.includes('.btn.primary { background:var(--hud-amber); border-color:var(--hud-amber); color:#0e1116; font-weight:700; }')) throw new Error('DL: .btn.primary must be amber with dark text');
if (!staticHtml.includes('.toggle { width:40px; height:24px; border-radius:0;')) throw new Error('DL: .toggle must be square');
if (!staticHtml.includes('.toggle.on { background:var(--hud-amber); border-color:var(--hud-amber); }')) throw new Error('DL: .toggle.on must be amber');
// PHASE DM (v137): слайдерам — глубина (дорожка утоплена, бегунок объёмный); кнопке Core Power — чёткие края (без blur-тени)
if (!staticHtml.includes('.toggle { width:40px; height:24px; border-radius:0; background:#3a4350; border:1px solid var(--line); box-shadow:inset 0 1px 1px rgba(0,0,0,.65);')) throw new Error('DM: .toggle track must have a short, aggressive inset shadow (v139)');
if (!staticHtml.includes('background:linear-gradient(180deg, #232830, #05070a); box-shadow:inset 0 -2px 3px rgba(0,0,0,.5);')) throw new Error('DM: .toggle knob must be black with only a bottom shadow (v145: no gray top stripe)');
if (!staticHtml.includes('#langToggle .knob { width:42px; height:26px; border-radius:0; background:linear-gradient(180deg, #7be495, #51cf66 55%, #3f9e50);')) throw new Error('DM: #langToggle knob must be square (HUD) with a gradient for depth (v141: 42x26)');
// v191-204: the ready-state gold ring is gone — the ready state is drawn in the SVG
// (red core + red rim); the used state is a pressed grey button with an inset shadow
if (!staticHtml.includes('#coreBtn.cp-ready { }')) throw new Error('DM: #coreBtn.cp-ready must have no box-shadow (the ring lives in the SVG now)');
if (!staticHtml.includes('#coreBtn.cp-used { box-shadow:inset 0 3px 8px rgba(0,0,0,.5);')) throw new Error('DM: #coreBtn.cp-used must be pressed in with an inset shadow');
if (staticHtml.includes('0 4px 14px rgba(214,48,48,.45)')) throw new Error('DM: the blurred 14px drop shadow on the Core Power button must be gone');
// PHASE DN (v138): розовое кольцо и жёсткая тень снизу убраны — кнопка сидит плоско, кромка янтарная
if (staticHtml.includes('rgba(255,107,107,.55)')) throw new Error('DN: the pink outer ring on the Core Power button must be gone (it read as a shadow)');
if (staticHtml.includes('0 4px 0 rgba(0,0,0,.5)')) throw new Error('DN: the hard bottom shadow that lifted the Core Power button must be gone');
// PHASE DP (v140): кольцо кнопки — золото текста, тонкое (1px)
if (staticHtml.includes('0 0 0 2px var(--hud-amber)')) throw new Error('DP: the 2px amber ring on the Core Power button must be gone (replaced by a thin gold ring)');
// PHASE DQ (v141): бегунок слайдера языка — больше (заполняет половину дорожки, перекрывает тень);
// кольцо кнопки — тоньше (золото .6); винты с прямым шлицем на кнопке, шлицы в разных положениях
if (!staticHtml.includes('#langToggle .knob { width:42px; height:26px;')) throw new Error('DQ: #langToggle knob must be bigger (42x26) so it fills half the track and covers the top shadow');
if (!staticHtml.includes('#langToggle.on .knob { left:42px; }')) throw new Error('DQ: #langToggle.on knob must sit at left:42px (right half)');
if (!staticHtml.includes('id="cpSteel"')) throw new Error('DQ: the cpSteel gradient for the button screws must exist');
if (!staticHtml.includes('transform="rotate(-12 6 60)"')) throw new Error('DQ: the left screw slot must be rotated -12 (random, not mirrored)');
if (!staticHtml.includes('transform="rotate(68 114 60)"')) throw new Error('DQ: the right screw slot must be rotated +68 (random, not mirrored)');
if (staticHtml.includes('0 0 0 1px #f5c518')) throw new Error('DQ: the full-opacity 1px gold ring must be gone (replaced by the finer .6 version)');
// PHASE DR (v142): головка тогла редактирования — больше (заполняет половину дорожки и всю её высоту)
if (!staticHtml.includes('.toggle .knob { position:absolute; top:0; left:0; width:19px; height:22px;')) throw new Error('DR: .toggle knob must be bigger (19x22, fills half the track and the full height)');
// PHASE DS (v143): теги и «подробнее» — в стиле HUD (квадратные, янтарь, капс)
if (!staticHtml.includes('.tag { display:inline-block; background:var(--panel2); border:1px solid var(--hud-amber-dim); color:var(--hud-amber); border-radius:0;')) throw new Error('DS: .tag must be square with an amber border and amber text');
if (!staticHtml.includes('text-transform:uppercase; letter-spacing:.04em; cursor:pointer; }')) throw new Error('DS: .tag must be uppercase with letter-spacing');
if (!staticHtml.includes('.tag:hover { border-color:var(--hud-amber); }')) throw new Error('DS: .tag:hover must use the amber border');
if (!staticHtml.includes('.status-tag { display:inline-flex; align-items:center; gap:6px; background:var(--sc,#2c3542); color:#fff; border-radius:0;')) throw new Error('DS: .status-tag must be square (status colour kept)');
if (!staticHtml.includes('.status-x { display:flex; align-items:center; justify-content:center; width:18px; height:18px; border:none; border-radius:0;')) throw new Error('DS: .status-x must be square');
if (!staticHtml.includes('.desc-more { color:var(--hud-amber); background:none; border:none; padding:0; font:inherit; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.06em; cursor:pointer; }')) throw new Error('DS: .desc-more must be amber, uppercase, letter-spaced and bold');
// PHASE DT (v144): головка тогла — чёрная, ключ в ней — оранжевый SVG (эмодзи перекрасить нельзя)
if (!staticHtml.includes('.toggle .knob { position:absolute; top:0; left:0; width:19px; height:22px; border-radius:0; background:linear-gradient(180deg, #232830, #05070a);')) throw new Error('DT: .toggle knob must be black (dark gradient)');
if (!staticHtml.includes('stroke="#e8590c"')) throw new Error('DT: the wrench in the toggle knobs must be an orange SVG (theme orange #e8590c)');
if (staticHtml.includes('<span class="knob">🔧</span>')) throw new Error('DT: the wrench emoji must be gone from the toggle knobs (it cannot be recoloured)');
// PHASE DU (v145): кнопки удаления/закрытия — в цвет ключа (оранжевый) и меньше; серая полоска на головке убрана
if (!staticHtml.includes('.btn.danger { border-color:var(--accent); color:var(--accent); text-wrap: nowrap; }')) throw new Error('DU: .btn.danger must be wrench-orange');
if (staticHtml.includes('.btn.danger { border-color:var(--bad);')) throw new Error('DU: the red delete buttons must be gone (replaced by orange)');
if (staticHtml.includes('inset 0 1px 0 rgba(255,255,255,.28)')) throw new Error('DU: the gray top stripe on the toggle knob must be gone');
// PHASE DW (v148): иконка меха «Блок» с антенной; HASE красный; триггеры зелёные
if (!staticHtml.includes('id="tabMechBtn"')) throw new Error('DW: the mech nav button must exist');
const dwMechIdx = staticHtml.indexOf('id="tabMechBtn"');
const dwMechSvg = staticHtml.slice(dwMechIdx, staticHtml.indexOf('</button>', dwMechIdx));
if (!dwMechSvg.includes('<rect x="3" y="7" width="18" height="13" rx="1"/>')) throw new Error('DW: the mech icon must be the wide Block (18x13)');
if (!dwMechSvg.includes('<rect x="7" y="11" width="2.6" height="2.6"')) throw new Error('DW: the Block icon must have square eyes');
if (!dwMechSvg.includes('<line x1="9" y1="16.5" x2="15" y2="16.5"/>')) throw new Error('DW: the Block icon must have a mouth line');
if (dwMechSvg.includes('y="2.5" x2="12" y2="4"')) throw new Error('DW: the old tall robot icon must be gone');
if (!staticHtml.includes('.stat-row.hase { background:linear-gradient(180deg, rgba(232,89,12,.48), rgba(232,89,12,.24));')) throw new Error('DW: the HASE row must be theme orange (v152)');
if (!staticHtml.includes('.stat-row.mid { background:linear-gradient(180deg, rgba(92,223,51,.40), rgba(92,223,51,.20));')) throw new Error('DW: the middle row must stay saturated green');
// PHASE DX (v150): навбар приведён к общей HUD-схеме (янтарь), полоски убраны; линза сохранена
if (staticHtml.includes('repeating-linear-gradient(115deg, rgba(255,255,255,.03) 0 2px, transparent 2px 8px)')) throw new Error('DX: the striped nav background must be gone');
if (!staticHtml.includes('linear-gradient(180deg, rgba(255,176,0,.10), rgba(255,176,0,0) 30%)')) throw new Error('DX: the nav top tint must be amber');
if (staticHtml.includes('color:#5cdf33')) throw new Error('DX: the green nav icon color must be gone');
if (!staticHtml.includes('.nav-lens { position:absolute; top:0; bottom:0; left:8px;')) throw new Error('DX: the sliding lens must stay');
if (staticHtml.includes('rgb(59 217 30')) throw new Error('DX: the green lens color must be gone');
// PHASE DY (v153): 4 трекера ресурсов квадратные, без отдельных цветов
// v191-204: the resource cards are plain rows now (single-col bar layout) — the .res
// rule is empty, no border/background of their own; the segmented bar carries the visual
if (!staticHtml.includes('.res {  }')) throw new Error('DY: the resource cards must be plain rows (empty .res rule, single-col bar layout)');
if (!staticHtml.includes('.res-grid.single-col')) throw new Error('DY: the resources must stack in a single-column grid');
if (!staticHtml.includes('.counter button { width:44px; height:44px; font-size:22px; background:var(--panel2); color:var(--text); border:1px solid var(--line); border-radius:0; cursor:pointer; flex:none; }')) throw new Error('DY: the counter +/- buttons must be square (border-radius 0)');
if (staticHtml.includes('style="--rc:')) throw new Error('DY: the per-tracker colors (--rc) must be gone');
if ((staticHtml.match(/<div class="res"[^>]*>/g) || []).length !== 4) throw new Error('DY: there must be exactly 4 resource trackers'); // v191-204: res divs carry data-bar/data-ico attributes now
// PHASE DZ (v154): числа урона, дальности и угрозы в карточках оружия — оранжевые и жирные
if (!staticHtml.includes('.wmeta .wnum { color:var(--accent); font-weight:700; }')) throw new Error('DZ: the weapon numbers must be orange and bold (.wmeta .wnum)');
if (!html.includes('<span class="wnum">$1</span>')) throw new Error('DZ: the weapon meta must wrap numbers in .wnum spans');
// PHASE EA (v156): номера бросков в таблицах структуры/реактора — жёлтые (янтарь HUD), не голубые
if (!staticHtml.includes('.tbl-roll { display:inline-block; font-weight:700; color:var(--hud-amber); margin-right:8px; }')) throw new Error('EA: the table roll numbers must be HUD amber');
if (staticHtml.includes('.tbl-roll { display:inline-block; font-weight:700; color:var(--accent2);')) throw new Error('EA: the blue table roll numbers must be gone');
if (!staticHtml.includes('.sub-h { margin:18px 0 8px; font-size:13px; letter-spacing:.06em; text-transform:uppercase; color:var(--hud-amber); }')) throw new Error('EA: the sub-headings must be HUD amber too');
// PHASE EB (v157): справка статусов (с описаниями) — квадратная
if (!staticHtml.includes('.status-ref-item { display:block; width:100%; text-align:left; background:var(--panel2); border:1px solid var(--line); border-left:3px solid var(--sc,#2c3542); border-radius:0; padding:8px 10px; cursor:pointer; }')) throw new Error('EB: the status reference items must be square (border-radius 0)');
// PHASE EC (v158): строки вертикально отцентрованы; крестики в строках списков — без рамок
if (!staticHtml.includes('.row { display:flex; gap:8px; align-items:center; margin-bottom:8px; }')) throw new Error('EC: the .row items must be vertically centered (align-items:center)');
if (!staticHtml.includes('.btn.x { border-color:transparent; background:transparent; color:var(--accent); padding:6px 10px; font-size:13px; }')) throw new Error('EC: the frameless .btn.x class must exist');
if ((html.match(/class=\"btn x\"/g) || []).length !== 11) throw new Error('EC: exactly 11 list-row X buttons must be frameless (.btn.x)'); // v191-204: the pilot gear remove button joined; v339: 4 wizard X buttons gone with the creation wizard
const dangerBtnsEC = (html.match(/class=\"btn danger\"/g) || []).length + (html.match(/class=\"btn danger link\"/g) || []).length;
if (dangerBtnsEC !== 8) throw new Error('EC: exactly 8 framed danger buttons must remain (.btn.danger: 4 dialog closes + 1 mount removal + 2 Drive text buttons + 1 destroy button in the damage roll dialog, now with the link class)'); // v266: destroy view close removed (dropdown instead); v339: the wizard close is gone with the creation wizard
if (!html.includes('onclick=\"closeLevelUp()\">✕</button>')) throw new Error('EC: the level-up close X button must keep its frame');
// v413: в мастере левелапа — нижняя панель «Закрыть», как у остальных вьюх
if (!html.includes('onclick=\"closeLevelUp()\" data-i18n=\"u145\"')) throw new Error('EC: the level-up wizard must have a bottom Close bar that fully closes it (v413)');
// v415: стек полноэкранных видов — панель «Закрыть» только у верхнего вида
if (!staticHtml.includes('.view-close-hidden .view-close-bar { display:none; }')) throw new Error('EC: the Close bar must be hidden on non-top fullscreen views (v415)');
if (!html.includes('function updateViewCloseBars()')) throw new Error('EC: updateViewCloseBars must exist (v415)');
if (!html.includes('viewStack.indexOf(viewId)')) throw new Error('EC: fullscreenViewShow/Hide must track the view stack (v415)');
if (!html.includes('onclick=\"delMount(')) throw new Error('EC: the mount removal X must keep its frame');
// PHASE ED (v159): горизонтальное выравнивание в мастере — колонка значений и кнопки повышения не растянуты
// (v339: проверка колонки .val у триггеров мастера убрана — wizTriggers удалён с мастером;
// luTriggers показывает бонус прямо в строке)
if (!staticHtml.includes('.row .val { flex:0 0 48px; text-align:center; }')) throw new Error('ED: the .row .val fixed-width centered value column must exist');
// v351: кнопок luRaise в мастере больше нет — все шаги используют контролы своих секций
if (html.includes('onclick="luRaise')) throw new Error('ED: no luRaise buttons must remain in the wizard (v351)');
// PHASE EE (v160): Speed/Evasion/E-Defense/Tech/SP пересчитываются от Agility/Systems в recalcDerived
const { X: XEE, S: SEE, DB: DBEE, elements: elEE, g: gEE } = runEval({});
// Everest: speed 4, evasion 8, edef 8, sensor 10, tech 0, sp 6 (база фрейма)
XEE.set('mech.frame', 'Everest');
XEE.set('pilot.agility', 2); XEE.set('pilot.systems', 1);
XEE.recalcDerived();
if (XEE.get('mech.speed') !== 5) throw new Error('EE: Speed must be frame speed 4 + floor(Agility 2/2) = 5');
if (XEE.get('mech.evasion') !== 10) throw new Error('EE: Evasion must be frame evasion 8 + Agility 2 = 10');
if (XEE.get('mech.edef') !== 9) throw new Error('EE: E-Defense must be frame edef 8 + Systems 1 = 9');
if (XEE.get('mech.tech') !== 1) throw new Error('EE: Tech Attack must be frame tech 0 + Systems 1 = 1');
if (XEE.get('mech.sp') !== 6) throw new Error('EE: SP must be frame SP 6 + floor(Systems 1/2) = 6');
// Agility 0 / Systems 0 → базовые значения фрейма
XEE.set('pilot.agility', 0); XEE.set('pilot.systems', 0); XEE.recalcDerived();
if (XEE.get('mech.speed') !== 4 || XEE.get('mech.evasion') !== 8 || XEE.get('mech.edef') !== 8 || XEE.get('mech.tech') !== 0 || XEE.get('mech.sp') !== 6) throw new Error('EE: at Agility 0 / Systems 0 the stats must be the frame base values');
// PHASE EF (v161): кор-бонусы в производных статах + производные статы readonly (кроме HASE)
const { X: XEF, S: SEF, DB: DBEF, elements: elEF, g: gEF } = runEval({});
XEF.set('mech.frame', 'Everest');
XEF.set('pilot.agility', 0); XEF.set('pilot.systems', 0);
// Everest: armor 0, evasion 8, edef 8, size 1
SEF.pilot.coreBonuses = ['Sloped Plating', 'Full Subjectivity Sync', 'Fomorian Frame Reinforcement', 'The Lesson of Disbelief'];
XEF.recalcDerived();
if (XEF.get('mech.armor') !== 1) throw new Error('EF: Sloped Plating must give +1 Armor (Everest 0 -> 1)');
if (XEF.get('mech.evasion') !== 10) throw new Error('EF: Full Subjectivity Sync must give +2 Evasion (Everest 8 -> 10)');
if (XEF.get('mech.size') !== 2) throw new Error('EF: Fomorian Frame Reinforcement must give +1 Size (Everest 1 -> 2)');
if (XEF.get('mech.edef') !== 10) throw new Error('EF: Lesson of Disbelief must give +2 E-Defense (Everest 8 -> 10)');
// Капы: Armor макс. 4, Size макс. 3
SEF.pilot.coreBonuses = ['Sloped Plating'];
XEF.set('mech.frame', 'Balor'); // Balor: armor 0? проверить через базу — берём фрейм с броней 4? используем Drake (armor 2)? Просто проверим кап на Everest с ручной бронёй
XEF.set('mech.frame', 'Everest');
XEF.recalcDerived();
// Симулируем фрейм с высокой бронёй через прямую установку st: вместо этого проверяем кап логикой —
// ставим фрейм, у которого armor 4 (если такой есть), иначе проверяем только что Armor не превышает 4 при бонусе
const arm = XEF.get('mech.armor');
if (arm > 4) throw new Error('EF: Armor must never exceed 4');
// Производные статы — readonly в разметке (кроме HASE)
// v191-204: mech.size is gone from the inputs — Size shows as text (mechSizeValue);
// mech.sp has no input either — SP shows only as the spCounter button (spCapRow removed)
for (const f of ['mech.speed','mech.sensors','mech.tech','mech.armor','mech.evasion','mech.edef']) {
  const re = new RegExp('data-f="' + f.replace('.', '\.') + '"[^>]*readonly');
  if (!re.test(staticHtml)) throw new Error('EF: derived stat ' + f + ' must be readonly');
}
if (!staticHtml.includes('id="mechSizeValue"')) throw new Error('EF: Size must show as text next to the frame name');
if (staticHtml.includes('data-f="mech.size"')) throw new Error('EF: the old Size input must be gone');
if (staticHtml.includes('data-f="mech.sp"')) throw new Error('EF: the old SP input must be gone (SP shows as the spCounter button)');
for (const f of ['pilot.hull','pilot.agility','pilot.systems','pilot.engineering']) {
  const re = new RegExp('data-f="' + f.replace('.', '\.') + '"[^>]*readonly');
  if (re.test(staticHtml)) throw new Error('EF: HASE stat ' + f + ' must stay editable');
}
// HASE: при смене Agility поля производных статов синхронизируются (syncInputs в bind)
if (!/recalcDerived\(\);\s+syncInputs\(\);\s+renderCounters\(/.test(html)) throw new Error('EF: the HASE input handler must call syncInputs after recalcDerived');
// PHASE EG (v162): Точное/Неточное — плоские теги +1, без {VAL} (в Lancer у них нет числа)
// v191-204: db.js is formatted now, so the compact one-line tag strings are gone —
// check the tags through the eval'd DB instead
const { DB: DBEG } = runEval({});
if (!DBEG.tags['tg_accurate'] || DBEG.tags['tg_accurate'].n !== 'Accurate' || DBEG.tags['tg_accurate'].d !== 'Attacks made with this weapon receive +1 Accuracy.' || DBEG.tags['tg_accurate'].nr !== 'Точное' || DBEG.tags['tg_accurate'].dr !== 'Атаки этим оружием получают +1 точности.') throw new Error('EG: the Accurate tag must be a flat +1 with no {VAL}');
if (!DBEG.tags['tg_inaccurate'] || DBEG.tags['tg_inaccurate'].n !== 'Inaccurate' || DBEG.tags['tg_inaccurate'].d !== 'Attacks made with this weapon receive +1 Difficulty.' || DBEG.tags['tg_inaccurate'].nr !== 'Неточное' || DBEG.tags['tg_inaccurate'].dr !== 'Атаки этим оружием получают +1 сложности.') throw new Error('EG: the Inaccurate tag must be a flat +1 with no {VAL}');
if (html.includes('Неточное {VAL}') || html.includes('Точное {VAL}')) throw new Error('EG: no {VAL} must remain in the Accurate/Inaccurate tags');
// PHASE EH (v163): триггеры — вертикальная полоса между названием и значением;
// название — светло-серое из статов (.bot #b8c6d4), значение — зелёное (.mid #7be495)
if (!staticHtml.includes('.trig-name { flex:1 1 auto; min-width:0; padding:8px 12px; font-size:15px; font-weight:600; color:#b8c6d4; background:linear-gradient(180deg, rgba(140,160,180,.48), rgba(140,160,180,.24));')) throw new Error('EH: the trigger name must be light grey #b8c6d4 on the steel gradient (stats .bot)');
if (!staticHtml.includes('.trig-val { flex:0 0 auto; width:44px; min-width:44px; font-size:20px; font-weight:700; text-align:center; color:#fff; background:linear-gradient(180deg, rgba(92,223,51,.40), rgba(92,223,51,.20));')) throw new Error('EH: the trigger value must be a green square with a white number (v164: green text replaced by a green cell)');
if (!staticHtml.includes('input.trig-val { background:linear-gradient(180deg, rgba(92,223,51,.40), rgba(92,223,51,.20)); border-color:transparent; border-radius:0; padding:2px 4px; width:56px; border-left-color:var(--line); }')) throw new Error('EH: the edit-mode trigger value input must keep the green gradient and square corners (v349)');
// PHASE EI (v164): триггеры как таблица статов — серый прямоугольник с объёмом для названия,
// зелёный квадрат с объёмом для значения, оранжевый фон строки убран; ENGAGE поднят на 2px (дуга r=57)
if (staticHtml.includes('.trig-row { display:flex; align-items:center; gap:10px; padding:10px 12px; background:linear-gradient(180deg, rgba(232,89,12,.48), rgba(232,89,12,.24))')) throw new Error('EI: the orange trigger-row background must be gone');
if (!staticHtml.includes('.trig-row { display:flex; align-items:stretch; gap:0; padding:2px 0px; }')) throw new Error('EI: the trigger row must be a plain flex container (stretch, no gap, no background; v338: tight padding 2px 0)');
if (!staticHtml.includes('background:linear-gradient(180deg, rgba(140,160,180,.48), rgba(140,160,180,.24))')) throw new Error('EI: the trigger name must use the steel gradient from the stats .bot row');
if (!staticHtml.includes('background:linear-gradient(180deg, rgba(92,223,51,.40), rgba(92,223,51,.20))')) throw new Error('EI: the trigger value must use the green gradient from the stats .mid row');
if (!staticHtml.includes('.trig-val { flex:0 0 auto; width:44px; min-width:44px; font-size:20px; font-weight:700; text-align:center; color:#fff;')) throw new Error('EI: the trigger value must be a 44px square with a white number');
if (!staticHtml.includes('cpArcBottom" d="M 31.5,109.4 A 57,57 0 0,0 88.5,109.4"')) throw new Error('EI: the ENGAGE bottom arc must be at r=57 (2px higher, centred in the rim)');
// PHASE EJ (v165): название маунта — внутри рамки бейджа, в цвет иконки, капсом;
// бейдж прямоугольный (без скругления), между иконкой и названием — вертикальный разделитель
if (!staticHtml.includes('.mount-badge { display:inline-flex; align-items:stretch; height:28px; border:1px solid; border-radius:0;')) throw new Error('EJ: the mount badge must be a rectangular frame (no rounding, stretch)');
if (!staticHtml.includes('.mb-ico { display:inline-flex; align-items:center; justify-content:center; min-width:30px; padding:0 8px; }')) throw new Error('EJ: the mount icon must sit in its own cell inside the badge');
if (!staticHtml.includes('.mb-name { display:inline-flex; align-items:center; padding:0 10px; font-size:13px; font-weight:700; text-transform:uppercase; letter-spacing:.04em; border-left:1px solid; }')) throw new Error('EJ: the mount name must be caps, bold, in the mount colour, with a vertical divider on its left');
if (!html.includes('<span class="mb-name">${esc(mt.type)}</span>')) throw new Error('EJ: the mount name must render inside the badge (view mode)');
if (html.includes('<b>${esc(mt.type)}</b>')) throw new Error('EJ: the mount name must not be a standalone bold element outside the badge anymore');
// PHASE EK (v166): вместо пульсирующего пламени — пульсация заполнения термометра в Danger Zone:
// уровень слегка ходит вверх-вниз (scaleY), цвет немного переливается (hue-rotate); пламя — маленькая статичная иконка
if (!staticHtml.includes('.thermo-fill { position:absolute; left:0; right:0; bottom:0; height:0%; background:linear-gradient(to top,#e8590c,#ffd43b); transition:height .25s ease; transform-origin:bottom; }')) throw new Error('EK: the fill must scale from its bottom edge');
if (!staticHtml.includes('.heat-thermo.dz-active .thermo-fill { animation:fillPulse 1.2s ease-in-out infinite; }')) throw new Error('EK: the fill must pulse only in Danger Zone (dz-active), at 1.2s like dzGlow');
if (!staticHtml.includes('@keyframes fillPulse { 0%,100% { transform:scaleY(1); filter:hue-rotate(0deg); } 50% { transform:scaleY(1.06); filter:hue-rotate(12deg); } }')) throw new Error('EK: fillPulse must bob the level by 6 percent and shimmer the hue by 12deg'); // v191-204: pulse strengthened (1/1.06, was 0.97/1.03)
if (staticHtml.includes('flamePulse')) throw new Error('EK: flamePulse must be gone (no more pulsing flame)');
if (staticHtml.includes('.thermo-ico.crit')) throw new Error('EK: the crit flame rule must be gone (the flame stays a small static icon)');
if (!staticHtml.includes('id="heatFlame"')) throw new Error('EK: the small static flame element must stay');
// PHASE EL (v167, обновлена в v168: правило .res label изменилось — теперь display:block, center, 12px; EL проверяет только капс)
if (!/\.res label \{[^}]*text-transform:uppercase/.test(staticHtml)) throw new Error('EL: the resource tracker labels must be uppercase');
// PHASE EM (v168): подписи трекеров ресурсов — по центру горизонтально, шрифт чуть меньше (12px вместо 14px)
if (!staticHtml.includes('.res label { display:block; text-align:center; color:var(--text); font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.04em; }')) throw new Error('EM: the resource tracker labels must be centered and 12px');
// PHASE EN (v169): действия развёртываемых объектов — в «Твои действия»: реакции дронов (Turret Attack, Area Denial)
// и быстрые действия дронов/зарядов (Restock, Detonate, Move ICEOUT, Detonate Grounding Mine); секция «Твои быстрые действия» (u235)
if (!html.includes('u235')) throw new Error('EN: the quick-actions heading needs the u235 string');
if (!html.includes("L('u235')")) throw new Error('EN: renderMyActions must use u235 for the quick-actions heading');
if (!html.includes('ACTIONS_REF.quick')) throw new Error('EN: renderMyActions must read ACTIONS_REF.quick');
if (!html.includes('const myQk')) throw new Error('EN: renderMyActions must filter the quick actions into myQk');
if (!html.includes('Твои быстрые действия')) throw new Error('EN: STR must have the u235 Russian text');
if (!html.includes('Your quick actions')) throw new Error('EN: STR must have the u235 English text');
// сборка с дронами-турелями, дроном-убийцей и дроном снабжения: все их действия видны в «Твои действия»
const storeEN = {};
storeEN['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest'},
  talents:[], triggers:[],
  mounts:[{type:'Main',weapons:[]}],
  systems:[{name:'Turret Drones', desc:'', charges:0},{name:'Assassin Drone', desc:'', charges:0},{name:'Restock Drone', desc:'', charges:0}],
  statuses:[], settings:{}
});
const rEN = runEval(storeEN);
const myHtmlEN = rEN.elements['myActions'].innerHTML;
if (!myHtmlEN.includes('Атака турели') && !myHtmlEN.includes('Turret Attack')) throw new Error('EN: Turret Drones must show Turret Attack in My actions');
if (!myHtmlEN.includes('Запрет зоны') && !myHtmlEN.includes('Area Denial')) throw new Error('EN: Assassin Drone must show Area Denial in My actions');
if (!myHtmlEN.includes('Активировать дрон снабжения') && !myHtmlEN.includes('Activate Restock Drone')) throw new Error('EN: Restock Drone must show its quick action in My actions');
if (!myHtmlEN.includes('Твои быстрые действия') && !myHtmlEN.includes('Your quick actions')) throw new Error('EN: the quick-actions heading must show in My actions');
// пустая сборка: действия дронов не видны
const storeEN2 = {};
storeEN2['lancer-tracker-v1'] = JSON.stringify({
  pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
  mech:{frame:'Everest'},
  talents:[], triggers:[],
  mounts:[{type:'Main',weapons:[]}],
  systems:[], statuses:[], settings:{}
});
const myHtmlEN2 = runEval(storeEN2).elements['myActions'].innerHTML;
if (myHtmlEN2.includes('Атака турели') || myHtmlEN2.includes('Turret Attack')) throw new Error('EN: Turret Attack must NOT show without Turret Drones');
if (myHtmlEN2.includes('Активировать дрон снабжения') || myHtmlEN2.includes('Activate Restock Drone')) throw new Error('EN: Activate Restock Drone must NOT show without Restock Drone');
// PHASE EO (v170): пары «поиск + кастом» — одинаковая высота (обе кнопки .btn, не .btn.icon),
// + КАСТОМ слева, 🔍ПОИСК справа; без уточнения, что именно кастом (и так ясно из раздела)
// v338: пара осталась только у систем; у талантов/триггеров/лицензий — одна большая кнопка «+ Талант / + Триггер / + Лицензия» (проверяется в фазе X)
if (!html.includes('+ КАСТОМ')) throw new Error('EO: STR must have the u236 Russian text');
if (!html.includes('🔍ПОИСК')) throw new Error('EO: STR must have the u237 Russian text');
if (!html.includes('+ CUSTOM')) throw new Error('EO: STR must have the u236 English text');
if (!html.includes('🔍SEARCH')) throw new Error('EO: STR must have the u237 English text');
if ((staticHtml.match(/data-i18n="u236"/g) || []).length !== 1) throw new Error('EO: exactly 1 custom button must use u236 (systems only)');
if ((staticHtml.match(/data-i18n="u237"/g) || []).length !== 1) throw new Error('EO: exactly 1 search button must use u237 (systems only)');
if (staticHtml.includes('class="btn icon" style="flex:0 0 auto" onclick="openSearch(')) throw new Error('EO: the search button must not be a .btn.icon anymore (different height)');
{
  const iBtn = staticHtml.indexOf('id="addSystemBtn"');
  const iSearch = staticHtml.indexOf("openSearch('system')");
  if (iBtn < 0) throw new Error('EO: addSystemBtn missing');
  if (iSearch < 0) throw new Error('EO: openSearch system missing');
  if (iBtn > iSearch) throw new Error('EO: the custom button must come before the search button (system)');
}
if (!html.includes("esc(L('u236'))")) throw new Error('EO: the mount weapon custom button must use u236');
if (!html.includes("esc(L('u237'))")) throw new Error('EO: the mount weapon search button must use u237');
if (html.indexOf("esc(L('u236'))") > html.indexOf("esc(L('u237'))")) throw new Error('EO: the mount custom button must come before the search button too');
// PHASE EP (v171): кнопки в парах «поиск + кастом» — одинаковой ширины: обе flex:1 из .row > *,
// у кнопки поиска больше нет flex:0 0 auto
if (!staticHtml.includes('.row > * { flex:1; }')) throw new Error('EP: .row children must share the width equally (flex:1)');
for (const kind of ['system','talent','trigger','license']) {
  if (staticHtml.includes('style="flex:0 0 auto" onclick="openSearch(\'' + kind + '\')')) throw new Error('EP: the ' + kind + ' search button must not pin its width (flex:0 0 auto)');
}
if (html.includes("style=\"flex:0 0 auto\" onclick=\"openSearch('weapon'")) throw new Error('EP: the mount search button must not pin its width either');
// PHASE EQ (v172): плюсы в кнопках добавления внутри поисков — жёлтые, шрифт крупнее (22px),
// а размер кнопок тот же, что у обычной .btn (40px: line-height 1 + padding 8px)
// (v285: кнопок добавления в поиске лицензий и фреймов больше нет —
// взять лицензию/фрейм можно только из окна детали, поэтому их 5, а не 7)
if (!staticHtml.includes('.btn.search-add { color:var(--hud-amber); font-size:22px; line-height:1; padding:8px 10px; border-color:var(--hud-amber-dim); }')) throw new Error('EQ: .btn.search-add must be amber, 22px, line-height 1, padding 8px 10px, dim-amber border');
if (!staticHtml.includes('.btn.search-add:hover { border-color:var(--hud-amber); }')) throw new Error('EQ: .btn.search-add must go full amber on hover, like the tags');
if ((html.match(/class="btn search-add"/g) || []).length !== 4) throw new Error('EQ: exactly 4 search add buttons must use .btn.search-add'); // v285: license/frame add buttons removed (take from the detail); v414: the weapon add button is gone too (a click anywhere on the row selects the weapon)
for (const fn of ['addTriggerByName','addSystemByIndex','addTalentByIndex','addPilotGear']) {
  if (!html.includes('class="btn search-add" style="flex:0 0 auto" onclick="' + fn)) throw new Error('EQ: the ' + fn + ' search button must use .btn.search-add');
}
// v414: в поиске оружия кнопки «＋» нет — клик в любом месте строки выбирает оружие
if (!html.includes('class="dbrow dbrow-link" role="button" onclick="addWeaponByIndex(${mi},${i});closeSearchDlg()"')) throw new Error('EQ: the weapon search row itself must be clickable to select the weapon (v414)');
// PHASE ER (v173): рамка кнопок добавления — как у тегов: dim-янтарь, при наведении полный янтарь
if (!staticHtml.includes('.tag { display:inline-block; background:var(--panel2); border:1px solid var(--hud-amber-dim);')) throw new Error('ER: the tags must keep the dim-amber border (reference)');
if (!staticHtml.includes('.tag:hover { border-color:var(--hud-amber); }')) throw new Error('ER: the tags must go full amber on hover (reference)');
if (!staticHtml.includes('.btn.search-add { color:var(--hud-amber); font-size:22px; line-height:1; padding:8px 10px; border-color:var(--hud-amber-dim); }')) throw new Error('ER: the search add buttons must use the tag border (dim amber)');
if (!staticHtml.includes('.btn.search-add:hover { border-color:var(--hud-amber); }')) throw new Error('ER: the search add buttons must go full amber on hover, like the tags');
// PHASE ES (v174): заголовки развёртываемых объектов — полные статы (HP, Evasion, E-Defense), а не только тип и размер
// Источник правды — lancer-data deployables[]. Мины и прочие без статов (hp/evasion/edef null) не трогаются.
// v191-204: тексты описаний переехали в db.js — проверяем по dbSrc, а не по index.html
if (!dbSrc.includes('Turret Drone (Drone, Size 0.5, HP 5, Evasion 10, E-Defense 10):')) throw new Error('ES: the Turret Drone (EN) must show HP 5, Evasion 10, E-Defense 10');
if (!dbSrc.includes('Дрон-турель (дрон, размер 0,5, HP 5, уклонение 10, E-Defense 10):')) throw new Error('ES: the Turret Drone (RU) must show HP 5, уклонение 10, E-Defense 10');
if (!dbSrc.includes('Restock Drone (Drone, Quick, Size 0.5, HP 5, Evasion 10, E-Defense 10):')) throw new Error('ES: the Restock Drone (EN) must show HP 5, Evasion 10, E-Defense 10');
if (!dbSrc.includes('Дрон снабжения (дрон, быстрое действие, размер 0,5, HP 5, уклонение 10, E-Defense 10):')) throw new Error('ES: the Restock Drone (RU) must show HP 5, уклонение 10, E-Defense 10');
if (!dbSrc.includes('Assassin Drone (Drone, Size 0.5, HP 5, Evasion 10, E-Defense 10):')) throw new Error('ES: the Assassin Drone must show its stats');
if (!dbSrc.includes('Perimeter Command Plate (Deployable, Size 2, HP 20, Evasion 5):')) throw new Error('ES: the Perimeter Command Plate must show HP 20, Evasion 5 (no E-Defense in the data)');
if (!dbSrc.includes('Периметральная командная плита (развёртываемое, размер 2, HP 20, уклонение 5):')) throw new Error('ES: the Perimeter Command Plate (RU) must show HP 20, уклонение 5');
if (!dbSrc.includes('Portable Bunker (Deployable, Quick, Size 4, HP 40, Evasion 5):')) throw new Error('ES: the Portable Bunker must show HP 40, Evasion 5');
if (!dbSrc.includes('Construct Other: False Idol (Decoy, Quick Tech, Size 2, HP 1, Evasion 10, E-Defense 10):')) throw new Error('ES: the False Idol must show HP 1, Evasion 10, E-Defense 10');
if (dbSrc.includes('Turret Drone (Drone, Size 0.5):')) throw new Error('ES: the old Turret Drone header without stats must be gone');
if (dbSrc.includes('Дрон-турель (дрон, размер 0,5):')) throw new Error('ES: the old Turret Drone header without stats (RU) must be gone');
// PHASE ET (v175): быстрые действия талантов — «Воодушевление» (Drone Commander III) и «Прикрывающий огонь» (Heavy Gunner I)
// Причина: генератор не видел talent-granted quick actions — только deployable. Теперь в ACTIONS_REF.quick их 34 (8 прежних + 26 из v210: 16 опций Вторжения, Hacker II/III, таланты, фреймы).
const AET = global.__x.ACTIONS_REF;
if (!AET.quick || AET.quick.length !== 193) throw new Error('ET: ACTIONS_REF.quick must have 193 entries (8 + 26 from v210 + 29 from v224 + 28 from v225 + 10 from v229 + 29 from v241 + 14 from v243 + 1 from v309 + 1 from v313 + 9 from v314 + 17 from v316 + 2 from v333 + 18 from v336 + 1 from v395), got ' + (AET.quick && AET.quick.length));
const inv = AET.quick.find(a=>a.key==='invigorate');
if (!inv) throw new Error('ET: Invigorate must be in ACTIONS_REF.quick');
if (inv.name !== 'Invigorate' || inv.ru !== 'Воодушевление') throw new Error('ET: Invigorate must be named Invigorate / Воодушевление');
if (!inv.grant || inv.grant.talent !== 'Drone Commander' || inv.grant.rank !== 3) throw new Error('ET: Invigorate must be granted by Drone Commander rank 3');
if (!inv.tx_en || !inv.tx_en.includes('send a pulse of energy')) throw new Error('ET: Invigorate must have the core-book text (pulse of energy)');
if (!inv.tx_ru || !inv.tx_ru.includes('импульс энергии')) throw new Error('ET: Invigorate must have the Russian text (импульс энергии)');
const cf = AET.quick.find(a=>a.key==='coveringfire');
if (!cf) throw new Error('ET: Covering Fire must be in ACTIONS_REF.quick');
if (cf.name !== 'Covering Fire' || cf.ru !== 'Прикрывающий огонь') throw new Error('ET: Covering Fire must be named Covering Fire / Прикрывающий огонь');
if (!cf.grant || cf.grant.talent !== 'Heavy Gunner' || cf.grant.rank !== 1) throw new Error('ET: Covering Fire must be granted by Heavy Gunner rank 1');
if (!cf.tx_en || !cf.tx_en.includes('Impaired until the start of your next turn')) throw new Error('ET: Covering Fire must have the core-book text (Impaired)');
if (!cf.tx_ru || !cf.tx_ru.includes('Ослабление')) throw new Error('ET: Covering Fire must have the Russian text (Ослабление)');
// Runtime (паттерн EN): сборка с Drone Commander III показывает «Воодушевление» в «Твои действия»; ранг II — нет; Heavy Gunner I — «Прикрывающий огонь»; пустая — ничего
function etMyActions(talents){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:talents, triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  return runEval(store).elements['myActions'].innerHTML;
}
const etHtml3 = etMyActions([{name:'Drone Commander', rank:3}]);
if (!etHtml3.includes('Воодушевление') && !etHtml3.includes('Invigorate')) throw new Error('ET: a build with Drone Commander III must show Invigorate in My Actions');
const etHtml2 = etMyActions([{name:'Drone Commander', rank:2}]);
if (etHtml2.includes('Воодушевление') || etHtml2.includes('Invigorate')) throw new Error('ET: a build with Drone Commander II must NOT show Invigorate yet');
const etHtmlHg = etMyActions([{name:'Heavy Gunner', rank:1}]);
if (!etHtmlHg.includes('Прикрывающий огонь') && !etHtmlHg.includes('Covering Fire')) throw new Error('ET: a build with Heavy Gunner I must show Covering Fire in My Actions');
const etHtml0 = etMyActions([]);
if (etHtml0.includes('Воодушевление') || etHtml0.includes('Invigorate') || etHtml0.includes('Прикрывающий огонь') || etHtml0.includes('Covering Fire')) throw new Error('ET: an empty build must NOT show the talent quick actions');
// PHASE EU (v176): карточка фрейма — полный обзор из поиска (статы, трейты, Core Power, маунты).
// Раньше в поиске были только имя, лейбл и название Core Power; полные данные (s/t/c/cd/m) в DB есть, но не показывались.
if (!html.includes('showFrameDetail(')) throw new Error('EU: the frame search rows must have a details button (showFrameDetail)');
if (!html.includes('function frameDetailHtml(key)')) throw new Error('EU: frameDetailHtml must exist');
if (!html.includes('function showFrameDetail(key, from)')) throw new Error('EU: showFrameDetail must exist (with the origin parameter)');
if (!html.includes('function frameDetailBack()')) throw new Error('EU: frameDetailBack must exist');
if (!html.includes('.stat-cell .stat-val')) throw new Error('EU: the frame detail stats need a .stat-val (same 20px bold value as the Mech stats table)');
if (!html.includes('u238') || !html.includes('u239') || !html.includes('u240') || !html.includes('u241') || !html.includes('u242')) throw new Error('EU: STR must have u238-u242 for the frame detail (back, pick, stats, traits, mounts)');
if (!html.includes('← Назад') || !html.includes('Выбрать этот фрейм')) throw new Error('EU: STR must have the back and pick texts');
// v261: «← Назад» — в верхней строке вида (#searchDlgTop), а не в карточке детали
if (!staticHtml.includes('id="searchDlgBackBtn"')) throw new Error('EU: the search top row must have a back button (v261)');
// Runtime: карточка Эвереста — статы, трейты, Core Power, маунты; карточка Токугавы — её трейты и Core Power; «Назад» возвращает к списку
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  const evHtml = X.frameDetailHtml('Everest');
  if (!evHtml.includes('Эверест') && !evHtml.includes('Everest')) throw new Error('EU: the Everest detail must show the frame name');
  if (!evHtml.includes('Hyperspec Fuel Injector') && !evHtml.includes('Гиперспектральный инжектор топлива')) throw new Error('EU: the Everest detail must show its Core Power');
  if (!evHtml.includes('Initiative') && !evHtml.includes('Инициатива')) throw new Error('EU: the Everest detail must show its traits');
  if (!evHtml.includes('Main') || !evHtml.includes('Flex') || !evHtml.includes('Heavy')) throw new Error('EU: the Everest detail must show its mounts (Main, Flex, Heavy)');
  // статы: HP 10, Heat Cap 6, Speed 4 — должны быть в сетке
  if (!evHtml.includes('>10<') && !evHtml.includes('10')) throw new Error('EU: the Everest detail must show HP 10');
  if (!evHtml.includes('Heat Cap')) throw new Error('EU: the Everest detail must label the Heat Cap stat');
  const tkHtml = X.frameDetailHtml('Tokugawa');
  if (!tkHtml.includes('Токугава') && !tkHtml.includes('Tokugawa')) throw new Error('EU: the Tokugawa detail must show the frame name');
  if (!tkHtml.includes('Limit Break') && !tkHtml.includes('Предел прочности')) throw new Error('EU: the Tokugawa detail must show Limit Break');
  if (!tkHtml.includes('Plasma Sheath') && !tkHtml.includes('Плазменная оболочка')) throw new Error('EU: the Tokugawa detail must show Plasma Sheath');
  if (!tkHtml.includes('Superheated Reactor Feed') && !tkHtml.includes('Перегретая подача реактора')) throw new Error('EU: the Tokugawa detail must show its Core Power');
  if (!tkHtml.includes('>8<') && !tkHtml.includes('8')) throw new Error('EU: the Tokugawa detail must show Heat Cap 8');
  if (!tkHtml.includes('Выбрать этот фрейм') && !tkHtml.includes('Pick this frame')) throw new Error('EU: the frame detail must have a pick button');
  // v261: «← Назад» в карточке больше нет — она в верхней строке вида
  // showFrameDetail пишет карточку в #searchDlgResults; frameDetailBack возвращает к списку
  X.showFrameDetail('Everest');
  const detHtml = r.elements['searchDlgResults'].innerHTML;
  if (!detHtml.includes('Эверест') && !detHtml.includes('Everest')) throw new Error('EU: showFrameDetail must render the detail into #searchDlgResults');
  X.frameDetailBack();
  const backHtml = r.elements['searchDlgResults'].innerHTML;
  if (!backHtml.includes('Эверест') && !backHtml.includes('Everest')) throw new Error('EU: frameDetailBack must return to the frame search list');
})();
// PHASE EV (v177, v284): Список мехов в Правилах — теперь не раскрывающийся список,
// а строка-ссылка (тот же стиль секции, каретка заменена на 🔍), открывающая обычный
// поиск фреймов. Поиск фреймов оттуда — БЕЗ фильтра по лицензиям (все 55 фреймов);
// обычный поиск фреймов (с вкладки Мех) по-прежнему фильтруется.
// Статы карточки фрейма — как таблица статов на вкладке Мех (.stat-table/.stat-row/.stat-cell).
if (html.includes('id="rulesFrameList"')) throw new Error('EV: the Rules tab must NOT have a #rulesFrameList container anymore (v284 — the list is a search link)');
if (html.includes('function renderRulesFrameList()')) throw new Error('EV: renderRulesFrameList must be gone (v284)');
if (html.includes('<summary data-i18n="u243">')) throw new Error('EV: the frames row must NOT be a collapsible details section anymore (v284)');
if (!staticHtml.includes('class="sec sec-link"')) throw new Error('EV: the Rules tab must have sec-link rows (v284)');
if (!staticHtml.includes('onclick="openSearch(\'frame\', null, true)"')) throw new Error('EV: the frames row must open the unfiltered frame search (v284)');
if (!staticHtml.includes('sec-link-title"><span aria-hidden="true">🔍</span>')) throw new Error('EV: the Rules link rows must show a magnifier instead of the caret (v284)');
if (!html.includes('Список мехов (фреймов)')) throw new Error('EV: the frames row must be titled "Список мехов (фреймов)" (Lancers are pilots, not mechs)');
if (html.includes('Список Лансеров')) throw new Error('EV: the frames row must NOT be called "Список Лансеров" (Lancers are pilots)');
if (!html.includes('searchFrameAll')) throw new Error('EV: the frame search must track the unfiltered Rules mode (searchFrameAll, v284)');
// v414: под списками лицензий и мехов — списки оружия и систем (тоже поиск,
// режим просмотра: без фильтра по лицензиям и без кнопки «＋»)
if (!staticHtml.includes('onclick="openSearch(\'weapon\', null, true)"')) throw new Error('EV: the Rules tab must have a weapons list link opening the browse search (v414)');
if (!staticHtml.includes('onclick="openSearch(\'system\', null, true)"')) throw new Error('EV: the Rules tab must have a systems list link opening the browse search (v414)');
if (!html.includes('Список оружия') || !html.includes('Список систем')) throw new Error('EV: the Rules weapon/system links must be titled "Список оружия" and "Список систем" (v414)');
if (!html.includes('searchBrowse')) throw new Error('EV: the weapon/system search must track the Rules browse mode (searchBrowse, v414)');
if (!html.includes('frameDetailFrom')) throw new Error('EV: the frame detail must track its origin (search vs mech) for the back button');
if (!html.includes('stat-row cols-4 mid') || !html.includes('stat-row cols-4 bot') || !html.includes('stat-row cols-4 hase')) throw new Error('EV: the frame detail stats must use the Mech stats table rows (mid/bot/hase)');
if (!html.includes('.stat-grid')) { /* v177: the separate .stat-grid is gone, stats use .stat-table */ }
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // Пилот без лицензий, фильтр по лицензиям включён (по умолчанию):
  // обычный поиск фреймов — только доступные (Эверест LL0 есть, Токугавы LL2 нет),
  // поиск из Правил — все 55 фреймов без фильтра.
  X.toggleLicenseFilter(true);
  X.openSearch('frame');
  if (X.searchFrameAll()) throw new Error('EV: the regular frame search must be filtered (searchFrameAll false)');
  const frHtml = r.elements['searchDlgResults'].innerHTML;
  if (!frHtml.includes('Эверест') && !frHtml.includes('Everest')) throw new Error('EV: the filtered frame search must include Everest (LL0)');
  if (frHtml.includes('Токугава') || frHtml.includes('Tokugawa')) throw new Error('EV: the filtered frame search must NOT include Tokugawa (LL2, no license)');
  X.openSearch('frame', null, true);
  if (!X.searchFrameAll()) throw new Error('EV: the Rules frame search must be unfiltered (searchFrameAll true)');
  const allHtml = r.elements['searchDlgResults'].innerHTML;
  if ((allHtml.match(/class="dbrow/g) || []).length !== 55) throw new Error('EV: the unfiltered frame search must show all 55 frames');
  if (!allHtml.includes('Токугава') && !allHtml.includes('Tokugawa')) throw new Error('EV: the unfiltered frame search must include Tokugawa');
  if (!allHtml.includes('Эверест') && !allHtml.includes('Everest')) throw new Error('EV: the unfiltered frame search must include Everest');
  const evIdx = allHtml.indexOf('Эверест') >= 0 ? allHtml.indexOf('Эверест') : allHtml.indexOf('Everest');
  const tkIdx = allHtml.indexOf('Токугава') >= 0 ? allHtml.indexOf('Токугава') : allHtml.indexOf('Tokugawa');
  if (!(evIdx >= 0 && tkIdx >= 0 && evIdx < tkIdx)) throw new Error('EV: the unfiltered frame search must sort by LL (Everest LL0 before Tokugawa LL2)');
  // v231: производитель в строках больше не показывается — только описание фрейма
  if (!allHtml.includes('Обездвиживание')) throw new Error('EV: the frame search must show the frame description (v231)');
  if (allHtml.includes('IPS-N ·')) throw new Error('EV: the frame search must not show the old corp/role line (v231)');
  if (allHtml.includes('Hyperspec Fuel Injector') || allHtml.includes('Гиперспектральный инжектор топлива') || allHtml.includes('Advanced Intrusion Package') || allHtml.includes('Продвинутый пакет вторжения') || allHtml.includes('Rallying Cry') || allHtml.includes('Боевой клич')) throw new Error('EV: the frame search rows must not show GMS core names (v248 — the second line is removed, core name stays in the detail only)');
  // v285: кнопок в строке нет — тап по строке открывает окно фрейма
  if (allHtml.includes('<button')) throw new Error('EV: the frame search rows must have no buttons (v285)');
  if (!allHtml.includes('role="button"') || !allHtml.includes("onclick=\"showFrameDetail('")) throw new Error('EV: tapping a frame search row must open its detail (v285)');
  X.closeSearchDlg();
  if (X.searchFrameAll()) throw new Error('EV: closing the search must reset the unfiltered mode');
  // Статы карточки — таблица как на вкладке Мех: .stat-table, ряды mid/bot/hase, .stat-val
  const detHtml = X.frameDetailHtml('Everest');
  if (!detHtml.includes('stat-table')) throw new Error('EV: the frame detail stats must use .stat-table');
  if (!detHtml.includes('stat-row cols-4 mid') || !detHtml.includes('stat-row cols-4 bot') || !detHtml.includes('stat-row cols-4 hase')) throw new Error('EV: the frame detail stats must use the mid/bot/hase rows');
  if (!detHtml.includes('stat-val')) throw new Error('EV: the frame detail stats must use .stat-val for values');
  if (detHtml.includes('stat-grid')) throw new Error('EV: the frame detail must NOT use the old .stat-grid');
  if (!detHtml.includes('Heat Cap')) throw new Error('EV: the frame detail must still label the Heat Cap stat');
  // Последняя строка (Repair Cap/SP): синяя .res, 2 широкие клетки на всю ширину (cols-2),
  // фон на строке как у остальных рядов — без пустых тёмных колонок и «рандомного паддинга»
  if (!detHtml.includes('stat-row cols-2 res')) throw new Error('EV: the last stats row (Repair Cap/SP) must be a 2-column blue res row');
  if (!html.includes('.stat-row.res {')) throw new Error('EV: the res row background must be on the row (like the other rows), not on the cells');
  if (html.includes('.stat-row.res .stat-cell { background')) throw new Error('EV: the res row must NOT put its background on the cells (that left empty dark columns)');
  // Маунты — как на вкладке Мех (.mount-badge с иконкой/цветом/рамкой), не кликабельный .tag
  if (!detHtml.includes('mount-badge')) throw new Error('EV: the frame detail mounts must use .mount-badge like the Mech tab');
  if (!detHtml.includes('mb-ico') || !detHtml.includes('mb-name')) throw new Error('EV: the frame detail mount badges must have the icon and name parts');
  if (!detHtml.includes('#5B9BD5') || !detHtml.includes('#ED7D31') || !detHtml.includes('#9B59B6')) throw new Error('EV: the frame detail mount badges must use the mount colors (Main blue, Heavy orange, Flex purple)');
  // Иконка Main/Aux: два треугольника ▶ одинакового размера, второй фиолетовый (было: маленький корявый ▸ зелёный)
  const maIcon = X.MOUNT_STYLE['Main/Aux'].icon;
  if (!maIcon.includes('#9B59B6') || (maIcon.match(/▶/g) || []).length !== 2) throw new Error('EV: the Main/Aux mount icon must be two same-size triangles, the second purple');
  if (maIcon.includes('▸')) throw new Error('EV: the Main/Aux mount icon must NOT use the small crooked triangle');
  const mountsSec = detHtml.split('Маунты')[1] || detHtml.split('Mounts')[1] || '';
  if (mountsSec.includes('class="tag"')) throw new Error('EV: the frame detail mounts must NOT use the clickable .tag chips');
  // Поле поиска на карточке фрейма прячется (оно там сбивает с толку); «Назад» возвращает его
  if (!html.includes('id="searchDlgTop"')) throw new Error('EV: the search view top row needs an id to hide the input on the frame detail');
if (html.includes('.res { border-top:1px solid var(--rc,#2c3542); border-radius:0; padding:10px;')) throw new Error('EV: the .res rule must NOT have padding:10px (removed in v182)');
  X.showFrameDetail('Everest', 'search');
  if (r.elements['searchDlgInput'].style.display !== 'none') throw new Error('EV: showFrameDetail must hide the search input on the frame detail screen');
  X.frameDetailBack();
  if (r.elements['searchDlgInput'].style.display !== '') throw new Error('EV: going back from the frame detail must restore the search input');
})();
// PHASE EX (v283): тап по имени фрейма на главной (вкладка Мех) открывает его статы.
// То же окно, что и тап по строке в поиске/Правилах; «Назад» закрывает вид; кнопка «＋» не показывается
// (свой фрейм переприменять незачем — applyFrame сбросил бы маунты и оружие на них).
if (!staticHtml.includes('id="mechFrameName"')) throw new Error('EX: the Mech tab must have a #mechFrameName element');
if (!staticHtml.includes('onclick="openCurrentFrameDetail()"')) throw new Error('EX: tapping the frame name must open its stats (openCurrentFrameDetail)');
if (!html.includes('function openCurrentFrameDetail()')) throw new Error('EX: openCurrentFrameDetail must exist');
if (!html.includes("showFrameDetail(get('mech.frame'), 'mech')")) throw new Error('EX: openCurrentFrameDetail must open the current frame with the mech origin');
if (!html.includes("from === 'mech'")) throw new Error('EX: dlgEnsureBase must treat the mech origin like rules (empty stack base)');
if (!html.includes("frameDetailFrom === 'mech'")) throw new Error('EX: the frame detail must hide the pick button when opened from the Mech tab');
if (!html.includes('#mechFrameName { cursor:pointer; }')) throw new Error('EX: the frame name must look clickable (cursor:pointer)');
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // Имя фрейма на главной — Эверест; тап открывает его карточку без кнопки «＋»; «Назад» закрывает вид
  X.renderLists();
  const mfn = r.elements['mechFrameName'];
  if (!mfn || (!mfn.textContent.includes('Эверест') && !mfn.textContent.includes('Everest'))) throw new Error('EX: the Mech tab must show the current frame name (Everest)');
  X.openCurrentFrameDetail();
  const detHtml = r.elements['searchDlgResults'].innerHTML;
  if (!detHtml.includes('Эверест') && !detHtml.includes('Everest')) throw new Error('EX: opening the frame from the Mech tab must render its detail');
  if (!detHtml.includes('Heat Cap')) throw new Error('EX: the frame detail from the Mech tab must show the stats');
  if (detHtml.includes('Выбрать этот фрейм') || detHtml.includes('Pick this frame')) throw new Error('EX: the frame detail from the Mech tab must NOT have the pick button');
  X.frameDetailBack();
  if (X.searchViewOpen()) throw new Error('EX: frameDetailBack from the Mech tab must close the view');
  // Состояние чистое: из поиска кнопка «＋» на месте
  X.showFrameDetail('Everest', 'search');
  const sHtml = r.elements['searchDlgResults'].innerHTML;
  if (!sHtml.includes('Выбрать этот фрейм') && !sHtml.includes('Pick this frame')) throw new Error('EX: the frame detail from search must still have the pick button');
  X.frameDetailBack();
})();
// PHASE EW (v185): реакция Reactive Code — её даёт трейт фрейма Гоблин, а не талант/система.
// Генератор раньше видел только таланты и системы, поэтому реакция пропадала из ACTIONS_REF.
// Гоблин — единственный фрейм с трейтом, дающим действие.
if (!html.includes("key:'reactivecode'") && !html.includes('reactivecode')) throw new Error('EW: ACTIONS_REF must have the Reactive Code reaction');
if (!html.includes("grant:{frame:'Goblin'}")) throw new Error('EW: Reactive Code must be granted by the Goblin frame');
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Goblin'},
    talents:[], triggers:[],
    mounts:[{type:'Flex',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // actionGranted: грант фрейма — Гоблин даёт реакцию, Эверест нет
  const rc = (X.ACTIONS_REF ? X.ACTIONS_REF.reactions : []).find(a=>a.key==='reactivecode');
  if (!rc) throw new Error('EW: the Reactive Code reaction must exist in ACTIONS_REF');
  if (!X.actionGranted(rc)) throw new Error('EW: a Goblin build must be granted the Reactive Code reaction');
  // С Гоблином реакция есть в «Твоих действиях», с Эверестом — нет
  X.renderMyActions();
  const gobHtml = r.elements['myActions'].innerHTML;
  if (!gobHtml.includes('Реактивный код') && !gobHtml.includes('Reactive Code')) throw new Error('EW: a Goblin build must show Reactive Code in My Actions');
  const store2 = {};
  store2['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r2 = runEval(store2);
  const rc2 = (r2.X.ACTIONS_REF ? r2.X.ACTIONS_REF.reactions : []).find(a=>a.key==='reactivecode');
  if (r2.X.actionGranted(rc2)) throw new Error('EW: an Everest build must NOT be granted the Reactive Code reaction');
  r2.X.renderMyActions();
  const evHtml = r2.elements['myActions'].innerHTML;
  if (evHtml.includes('Реактивный код') || evHtml.includes('Reactive Code')) throw new Error('EW: an Everest build must NOT show Reactive Code in My Actions');
  // v362: Стандартные действия — новая секция чипами, как «Твои действия»,
  // но белыми; старые текстовые разделы справки не тронуты.
  // (свежий runEval: global.document указывает на его стаб — иначе
  // getElementById внутри функций пишет в элементы другого прогона.)
  const rV = runEval({});
  const XV = rV.X;
  if (XV.STANDARD_ACTIONS.length !== 28) throw new Error('EW: STANDARD_ACTIONS must have 28 standard actions (v362)');
  XV.renderStdActions();
  const stdHtml = rV.elements['stdActions'].innerHTML;
  if (!stdHtml.includes('tag std')) throw new Error('EW: standard action chips must use the white .tag.std style (v362)');
  if (!stdHtml.includes('Рывок') || !stdHtml.includes('Залп') || !stdHtml.includes('Дозор')) throw new Error('EW: the standard actions section must show Boost, Barrage and Overwatch (v362)');
  // v363: в русском чипы показывают оба имени — «Рывок (Boost)»
  // v384: Boost теперь «Рывок», не «Ускорение»
  if (!stdHtml.includes('Рывок (Boost)') || !stdHtml.includes('Залп (Barrage)')) throw new Error('EW: in RU the standard action chips must show both the Russian and the English name (v363)');
  // v364: тех-действия — жёлтые чипы .tag.tech, в конце списков быстрых/полных
  if (!staticHtml.includes('.tag.tech') || !staticHtml.includes('#ffe14d')) throw new Error('EW: the tech chips must use the light lightning-yellow .tag.tech style (v364)');
  if ((stdHtml.split('tag tech').length - 1) !== 5) throw new Error('EW: exactly 5 tech chips (Bolster, Lock On, Scan, Invade, Full Tech) must use .tag.tech (v364)');
  if (stdHtml.indexOf('Поддержка (Bolster)') < stdHtml.indexOf('Отключение (Shut Down)')) throw new Error('EW: Quick Tech actions must come after the plain quick actions (v364)');
  if (stdHtml.indexOf('Полный тех (Full Tech)') < stdHtml.indexOf('Сесть / Слезть (Mount / Dismount)')) throw new Error('EW: Full Tech must come after the plain full actions (v364)');
  // v384: короткие действия — парами по 2 в строке: первые 6 быстрых (3 пары),
  // первые 2 полных, реакций и пилота (по 1 паре) — всего 6 пар
  // v386: чипы в паре — естественной ширины, не 50/50 (короткий не отбирает место у длинного)
  // v388: вертикальный маржин пар — как у одиночных (у пары margin:5px 0,
  // у чипов внутри неё margin:0, иначе пары «слипаются»)
  if ((stdHtml.split('myact-pair').length - 1) !== 6) throw new Error('EW: the short standard actions must be paired 2 per row (6 pairs: 3 quick + 1 full + 1 reaction + 1 pilot) (v384)');
  if (!/\.myact-pair \.myact-chip\s*\{\s*flex:0 0 auto;/.test(staticHtml)) throw new Error('EW: the paired chips must take only the width they need, not 50/50 (v386)');
  if (staticHtml.includes('.myact-pair .myact-chip .tag')) throw new Error('EW: the paired chip tags must not stretch to fill half the row (v386)');
  if (!/\.myact-pair\s*\{[^}]*margin:5px 0;/.test(staticHtml)) throw new Error('EW: the pair rows must have the same vertical margin as the single rows (v388)');
  if (!/\.myact-pair \.myact-chip\s*\{[^}]*margin:0;/.test(staticHtml)) throw new Error('EW: the chips inside a pair must not add their own vertical margin (v388)');
  const pair1 = stdHtml.indexOf('myact-pair');
  // v388: первая пара — Схватка + Рывок (Схватка первая)
  if (stdHtml.indexOf('Схватка (Skirmish)', pair1) < 0 || stdHtml.indexOf('Рывок (Boost)', pair1) < 0) throw new Error('EW: the first quick pair must be Skirmish + Boost (v384, v388)');
  if (stdHtml.indexOf('Схватка (Skirmish)', pair1) > stdHtml.indexOf('Рывок (Boost)', pair1)) throw new Error('EW: Skirmish must come before Boost in the first pair (v388)');
  // v388: Импровизированная атака → Импров. Атака
  if (!stdHtml.includes('Импров. Атака (Improvised Attack)')) throw new Error('EW: Improvised Attack must be shortened to Импров. Атака (v388)');
  if (stdHtml.includes('Импровизированная атака')) throw new Error('EW: the long Improvised Attack name must be gone (v388)');
  if (stdHtml.indexOf('Залп (Barrage)') < 0 || stdHtml.indexOf('Отход (Disengage)') < 0) throw new Error('EW: the full pair must be Barrage + Disengage (v384)');
  if (stdHtml.indexOf('Дозор (Overwatch)') < 0 || stdHtml.indexOf('Укрытие (Brace)') < 0) throw new Error('EW: the reaction pair must be Overwatch + Brace (v384)');
  if (stdHtml.indexOf('Бой (Fight)') < 0 || stdHtml.indexOf('Оседлать (Jockey)') < 0) throw new Error('EW: the pilot pair must be Fight + Jockey (v384)');
  if (!stdHtml.includes('Быстрые действия') || !stdHtml.includes('Полные действия') || !stdHtml.includes('Реакции')) throw new Error('EW: the standard actions section must group by quick/full/reactions (v362)');
  // v372: старые текстовые разделы удалены, но STR u103–u140 остались —
  // чипы Стандартных действий берут из них заголовки групп и описания
  XV.showStdAction('boost');
  if (rV.elements['refDlgName'].textContent !== 'Рывок (Boost)') throw new Error('EW: showStdAction must show the action name (v363, v384)');
  if (!rV.elements['refDlgBody'].innerHTML.includes('дополнительное движение')) throw new Error('EW: showStdAction must show the reference description (v362)');
  // v407: Стабилизация — опции списком (переносы + •), а не одной стеной текста
  XV.showStdAction('stabilize');
  if (!rV.elements['refDlgBody'].innerHTML.includes('• (а)')) throw new Error('EW: Stabilize must list its two options as bullets (v407)');
  if (!rV.elements['refDlgBody'].innerHTML.includes('Плюс одно из:')) throw new Error('EW: Stabilize must have the second option group (v407)');
  // v407: во вкладке Отдыха шрифт описаний поменьше
  if (!/#refPane-rest li\s*\{[^}]*font-size:13px/.test(staticHtml)) throw new Error('EW: the Rest pane descriptions must use a smaller font (13px, v407)');
  if (!rV.elements['refDialog']._open) throw new Error('EW: showStdAction must open the reference dialog (v362)');
  rV.elements['refDialog'].close();
  XV.setLang('en');
  XV.renderStdActions();
  if (!rV.elements['stdActions'].innerHTML.includes('Boost')) throw new Error('EW: the standard actions must re-render in EN (v362)');
  // v363: в английском — только английское имя, без русского
  if (rV.elements['stdActions'].innerHTML.includes('Рывок') || rV.elements['stdActions'].innerHTML.includes('Залп')) throw new Error('EW: in EN the standard action chips must not show Russian names (v363)');
  XV.showStdAction('boost');
  if (rV.elements['refDlgName'].textContent !== 'Boost') throw new Error('EW: showStdAction in EN must show only the English name (v363)');
  rV.elements['refDialog'].close();
  // v364: тех-чипы остаются жёлтыми и последними и в английском
  const stdEn = rV.elements['stdActions'].innerHTML;
  if ((stdEn.split('tag tech').length - 1) !== 5) throw new Error('EW: the tech chips must stay yellow in EN (v364)');
  if (stdEn.indexOf('Bolster') < stdEn.indexOf('Shut Down')) throw new Error('EW: Quick Tech actions must stay last in EN too (v364)');
  // v365: опции Вторжения в «Твоих действиях» — жёлтые чипы .tag.tech, а не синие
  // (Chomolungma даёт 2 опции: Balance Control Lockout и System Crusher)
  // v368: жёлтые — все тех-действия, не только опции Вторжения: третье действие
  // фрейма — Широкозонный кодовый импульс (Full Tech с v367), итого 3 жёлтых;
  // Дымовая граната (Pattern-A Smoke Charges) — обычное быстрое действие,
  // синий чип, чтобы было что проверять на «осталось синим»
  const storeCh = {};
  storeCh['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Chomolungma'},
    talents:[], triggers:[],
    mounts:[{type:'Flex',weapons:[]}],
    systems:[{name:'Pattern-A Smoke Charges', desc:'', charges:0}], statuses:[], settings:{}
  });
  const rCh = runEval(storeCh);
  const XCh = rCh.X;
  const bcl = (XCh.ACTIONS_REF ? XCh.ACTIONS_REF.quick : []).find(a=>a.key==='balancecontrollockout');
  if (!bcl || !XCh.actionGranted(bcl)) throw new Error('EW: a Chomolungma build must be granted Balance Control Lockout (v365)');
  if (typeof XCh.isInvadeOption !== 'function' || !XCh.isInvadeOption(bcl)) throw new Error('EW: Balance Control Lockout must be detected as an Invade option (v365)');
  XCh.renderMyActions();
  const chHtml = rCh.elements['myActions'].innerHTML;
  if (!chHtml.includes('Блокировка контроля равновесия') || !chHtml.includes('Крушитель систем')) throw new Error('EW: a Chomolungma build must show both Invade options in My Actions (v365)');
  // v377: опции Вторжения — отдельная категория под своим заголовком (u276),
  // а не внутри быстрых действий
  const invHdrIdx = chHtml.indexOf('Твои опции Вторжения') >= 0 ? chHtml.indexOf('Твои опции Вторжения') : chHtml.indexOf('Your Invade options');
  if (invHdrIdx < 0) throw new Error('EW: My Actions must have an Invade options category (v377)');
  if (!(invHdrIdx < chHtml.indexOf('Блокировка контроля равновесия') && invHdrIdx < chHtml.indexOf('Крушитель систем'))) throw new Error('EW: the Invade options must sit under their own header (v377)');
  if (!chHtml.includes('Широкозонный кодовый импульс')) throw new Error('EW: a Chomolungma build must show Wide-Area Code Pulse in My Actions (v367)');
  if (!chHtml.includes('Дымовая граната')) throw new Error('EW: a Chomolungma build with Pattern-A Smoke Charges must show Smoke Grenade in My Actions (v368)');
  if ((chHtml.split('tag tech').length - 1) !== 3) throw new Error('EW: all 3 tech actions of the Chomolungma frame (2 Invade options + Wide-Area Code Pulse) must use the yellow .tag.tech chips in My Actions (v368)');
  if (!chHtml.includes('tag grant')) throw new Error('EW: the non-tech My Actions chips (Smoke Grenade) must stay blue .tag.grant (v368)');
  // v366: опции Вторжения — жёлтые и на остальных экранах (карточки систем/талантов),
  // не только в «Твоих действиях»; refChip сам красит их в .tag.tech
  const neuroHtml = XCh.grantsChipsHtml('system', 'Neurospike');
  if (!neuroHtml.includes('Сорокопут') || !neuroHtml.includes('Мираж')) throw new Error('EW: Neurospike must grant Shrike Code and Mirage (v366)');
  if ((neuroHtml.split('tag tech').length - 1) !== 2) throw new Error('EW: Invade options on system cards must use the yellow .tag.tech chips (v366)');
  const droneHtml = XCh.grantsChipsHtml('talent', 'Drone Commander', 3);
  if (!droneHtml.includes('tag grant') || droneHtml.includes('tag tech')) throw new Error('EW: non-Invade grants must stay blue .tag.grant on other screens (v366)');
  XV.setLang('ru');
})();
// PHASE EX (v186): Operation: Solstice Rain — Chomolungma (GMS, LL0) + Demolitionist + Sysop.
// Chomolungma — LL0-фрейм как Everest: доступен без лицензии; frameAvailable теперь
// возвращает true для любого фрейма с ll===0, а не только для Everest.
(function(){
  const { X, S, DB, elements } = runEval({});
  if (Object.keys(DB.frames).length !== 55) throw new Error('EX: DB must hold 55 frames');
  const ch = DB.frames['Chomolungma'];
  if (!ch) throw new Error('EX: Chomolungma must be in the DB');
  if (ch.ll !== 0 || ch.src !== 'GMS') throw new Error('EX: Chomolungma must be a GMS LL0 frame');
  if (ch.s.hp !== 10 || ch.s.sensor_range !== 15 || ch.s.tech_attack !== 1 || ch.s.sp !== 7) throw new Error('EX: Chomolungma stats must be HP 10, Sensors 15, Tech +1, SP 7');
  if (ch.s.save !== 11 || ch.s.edef !== 10) throw new Error('EX: Chomolungma must have Save 11, E-Defense 10');
  if (!ch.m.includes('Main/Aux') || !ch.m.includes('Flex')) throw new Error('EX: Chomolungma mounts must be Main/Aux + Flex');
  if (ch.c !== 'Advanced Intrusion Package') throw new Error('EX: Chomolungma Core Power must be Advanced Intrusion Package');
  if (!ch.t.includes('Brilliance') || !ch.t.includes('Data Siphon') || !ch.t.includes('Replaceable Parts')) throw new Error('EX: Chomolungma traits must be Brilliance, Data Siphon, Replaceable Parts');
  if (!ch.cd.includes('Wide-Area Code Pulse') || !ch.cd.includes('Balance Control Lockout') || !ch.cd.includes('System Crusher')) throw new Error('EX: Chomolungma Core Power must list Wide-Area Code Pulse and both Invade options');
  if (ch.nr !== 'Чомолунгма' || ch.cr !== 'Продвинутый пакет вторжения') throw new Error('EX: Chomolungma Russian name/Core Power must be set');
  // LL0: доступен без лицензии, даже с включённым фильтром
  if (!X.frameAvailable('Chomolungma')) throw new Error('EX: Chomolungma must be available with the license filter ON');
  // Применить фрейм: маунты Main/Aux + Flex, Core Power и трейты ставятся
  X.applyFrame('Chomolungma');
  if (S.mech.frame !== 'Chomolungma') throw new Error('EX: applying Chomolungma must set the frame');
  if (S.mech.coreSystem !== 'Advanced Intrusion Package') throw new Error('EX: applying Chomolungma must set its Core Power');
  if (!S.mounts.some(m=>m.type==='Main/Aux') || !S.mounts.some(m=>m.type==='Flex')) throw new Error('EX: applying Chomolungma must set Main/Aux + Flex mounts');
  // Таланты Solstice Rain
  const dem = DB.talents.find(x=>x.n==='Demolitionist');
  const sys = DB.talents.find(x=>x.n==='Sysop');
  if (!dem || !sys) throw new Error('EX: Demolitionist and Sysop must be in the DB');
  if (dem.r.length !== 3 || dem.r[0] !== 'Frag and Clear' || dem.r[2] !== 'Fire in the Hole') throw new Error('EX: Demolitionist must have 3 ranks (Frag and Clear / Quarterback / Fire in the Hole)');
  if (sys.r.length !== 3 || sys.r[0] !== 'Inoculation' || sys.r[2] !== 'Aggressive Countermeasures') throw new Error('EX: Sysop must have 3 ranks (Inoculation / Firewall / Aggressive Countermeasures)');
  if (dem.nr !== 'Подрывник' || sys.nr !== 'Сисоп') throw new Error('EX: Demolitionist/Sysop Russian names must be set');
  if (!X.talentMatches(dem, 'demolitionist fire')) throw new Error('EX: talent search must find Demolitionist by name+rank');
})();
// PHASE EY (v187): Chomolungma — две дополнительные опции Вторжения
// (Balance Control Lockout, System Crusher) добавлены как отдельные быстрые
// действия с grant.frame и видны в «Твоих действиях» только на Chomolungma.
(function(){
  const { X, S, DB, elements } = runEval({});
  X.applyFrame('Chomolungma');
  const qk = X.renderMyActions ? null : null;
  // renderMyActions пишет в #myActions; вызываем и читаем html
  X.renderMyActions();
  const html = elements['myActions'].innerHTML;
  if (!html.includes('Блокировка контроля равновесия') && !html.includes('Balance Control Lockout')) throw new Error('EY: Chomolungma must show Balance Control Lockout in My Actions');
  if (!html.includes('Крушитель систем') && !html.includes('System Crusher')) throw new Error('EY: Chomolungma must show System Crusher in My Actions');
  // Эверест их не видит
  const r2 = runEval({});
  r2.X.applyFrame('Everest');
  r2.X.renderMyActions();
  const html2 = r2.elements['myActions'].innerHTML;
  if (html2.includes('Блокировка контроля равновесия') || html2.includes('Balance Control Lockout')) throw new Error('EY: an Everest build must NOT show Balance Control Lockout in My Actions');
  if (html2.includes('Крушитель систем') || html2.includes('System Crusher')) throw new Error('EY: an Everest build must NOT show System Crusher in My Actions');
})();
// PHASE EZ (v188/v189): системы — сворачиваемые карточки, как блоки правил.
// v189: div-based (не <details> — маркер и имя не должны разъезжаться по строкам),
// заголовок обычный белый (не жёлтый), заряды и теги видны и в свёрнутом виде
// (в шапке), описание — только в развёрнутом теле, одинаково в обоих режимах.
(function(){
  const { X, S, DB, elements } = runEval({});
  // Добавить три системы: одну из базы (с описанием и тегами), одну кастомную,
  // и HEX Charges (заряды — для sys-head-sub в шапке; v328: стартовых систем больше нет)
  const idx = DB.systems.findIndex(s=>s.n==='Personalizations');
  if (idx < 0) throw new Error('EZ: Personalizations must exist in the DB');
  X.addSystemByIndex(idx);
  X.addSystemByIndex(DB.systems.findIndex(s=>s.n==='Pattern-B HEX Charges'));
  S.systems.push({name:'Custom Sys', sp:1, desc:'Custom description text'});
  X.renderLists();
  const html = elements['systems'].innerHTML;
  if (!html.includes('<div class="sec sys')) throw new Error('EZ: each system must render as <div class="sec sys">');
  if (html.includes('<details')) throw new Error('EZ: systems must not use <details> (the marker/name line-break, v189)');
  if (!html.includes('data-sys="Personalizations"')) throw new Error('EZ: system card must carry data-sys');
  if (!html.includes('<span class="sys-name">')) throw new Error('EZ: system header must have a .sys-name');
  if (!html.includes('<span class="sys-arrow">')) throw new Error('EZ: system header must have a .sys-arrow');
  // По умолчанию свёрнуты (нет класса open)
  if (html.includes(' open')) throw new Error('EZ: systems must be collapsed by default');
  // Описание в теле (в DOM), теги и заряды — в шапке (видны и свёрнутыми)
  if (!html.includes('Custom description text')) throw new Error('EZ: the system description must be in the card body');
  if (!html.includes('sys-head-sub')) throw new Error('EZ: tags/charges must render in the card header (sys-head-sub)');
  // В режиме просмотра (по умолчанию, v240) — кнопка удаления скрыта, описание в теле
  if (html.includes('delRow')) throw new Error('EZ: in view mode the delete button must be hidden');
  if (!html.includes('Custom description text')) throw new Error('EZ: in view mode the system description must be in the card body');
  // В режиме редактирования — кнопка удаления есть, описание в теле (одинаково в обоих режимах, v189)
  X.toggleEdit('systems'); // войти в редактирование
  X.renderLists();
  const htmlEdit = elements['systems'].innerHTML;
  if (!htmlEdit.includes('delRow')) throw new Error('EZ: in edit mode the delete button must be present');
  if (!htmlEdit.includes('Custom description text')) throw new Error('EZ: in edit mode the system description must be in the card body');
  // toggleSysCard: состояние переживает перерисовку
  const { X: X2, S: S2, elements: el2 } = runEval({});
  X2.addSystemByIndex(idx);
  X2.renderLists();
  // симулировать клик по шапке: вызвать toggleSysCard на фиктивном элементе
  const fakeHead = { closest: () => ({ getAttribute: () => 'Personalizations', classList: { toggle: (c) => true } }) };
  X2.toggleSysCard(fakeHead);
  X2.renderLists();
  const html2 = el2['systems'].innerHTML;
  if (!html2.includes('data-sys="Personalizations"')) throw new Error('EZ: the system card must survive a re-render');
  if (!html2.includes('<div class="sec sys open" data-sys="Personalizations"')) throw new Error('EZ: an opened system must stay open after re-render');
})();
// live check: render a weapon card and confirm the dice/range/threat numbers are wrapped
const wDZ = { name:'Shotgun', dmg:'1d6 Kinetic', range:'Range 5, Threat 3', desc:'', tags:[], lim:0 };
const cardDZ = X.weapCard ? X.weapCard(wDZ, 0, 0) : null;
if (cardDZ && (!cardDZ.includes('<span class="wnum">1d6</span>') || !cardDZ.includes('<span class="wnum">5</span>') || !cardDZ.includes('<span class="wnum">3</span>'))) throw new Error('DZ: the rendered weapon card must wrap 1d6, 5 and 3 in .wnum spans');
// PHASE DV (v147): насыщенная палитра статов (вариант 1, выбран пользователем) и триггеров
if (!staticHtml.includes('.stat-row.hase .stat-cell label, .stat-row.hase .stat-cell .stat-label { color:#ffa26b; }')) throw new Error('DV: the HASE row labels must be light orange #ffa26b (v152)'); // v191-204: selectors also cover .stat-label buttons
if (!staticHtml.includes('.stat-row.mid .stat-cell label, .stat-row.mid .stat-cell .stat-label { color:#7be495; }')) throw new Error('DV: the middle row labels must be bright green #7be495');
if (!staticHtml.includes('.stat-row.bot .stat-cell label, .stat-row.bot .stat-cell .stat-label { color:#b8c6d4; }')) throw new Error('DV: the bottom row labels must be bright steel #b8c6d4');
if (!staticHtml.includes('.stat-row.hase { background:linear-gradient(180deg, rgba(232,89,12,.48), rgba(232,89,12,.24)); }')) throw new Error('DV: the HASE row must keep the theme orange gradient (v164: the orange left the trigger rows, not the HASE row)');
if (staticHtml.includes('rgba(255,212,59,.48), rgba(255,212,59,.24)')) throw new Error('DV: the old dull yellow tint must be gone');
if (staticHtml.includes('rgba(255,80,60,.48), rgba(255,80,60,.24)')) throw new Error('DV: the red HASE tint must be gone');
if (staticHtml.includes('rgba(255,213,0,.65), rgba(255,213,0,.35)')) throw new Error('DV: the bright yellow tint must be gone (replaced by theme orange, v152)');
// PHASE DO (v139): внутренняя тень слайдера — короткая и агрессивная, без размытия
if (staticHtml.includes('inset 0 2px 4px rgba(0,0,0,.45)')) throw new Error('DO: the blurry inset shadow on the slider track must be gone');
// PHASE FA (v205, v284): лицензии — отдельные сущности, а не фреймы; список лицензий
// в Правилах — теперь строка-ссылка (🔍), открывающая обычный поиск лицензий;
// стандартный диалог-референс showRef для чипов.
if (!staticHtml.includes('onclick="openSearch(\'license\')"')) throw new Error('FA: the Rules tab must have a licenses link row opening the license search (v284)');
if (html.includes('id="rulesLicenseList"')) throw new Error('FA: the Rules tab must NOT have a #rulesLicenseList container anymore (v284)');
if (html.includes('function renderRulesLicenseList()')) throw new Error('FA: renderRulesLicenseList must be gone (v284)');
if (!staticHtml.includes('id="refDialog"')) throw new Error('FA: the generic reference dialog must exist');
if (!staticHtml.includes('id="refDlgName"') || !staticHtml.includes('id="refDlgBody"')) throw new Error('FA: the reference dialog must have name and body elements');
if (!html.includes('function licenseData()')) throw new Error('FA: licenseData() must derive licenses from the DB');
if (!html.includes('function showRef(')) throw new Error('FA: showRef() must exist');
if (!html.includes('function showLicenseDetail(')) throw new Error('FA: showLicenseDetail() must exist');
if (!html.includes('MECHANICS_REF')) throw new Error('FA: MECHANICS_REF must exist');
if (!html.includes("licenseData().some(l=>l.name === key)")) throw new Error('FA: addLicenseByName must validate against licenseData, not frames');
const licsFA = X.licenseData();
if (licsFA.length !== 38) throw new Error('FA: licenseData() must return 38 licenses, got ' + licsFA.length);
if (licsFA.some(l=>l.name === 'GMS' || l.name === 'Everest' || l.name === 'Chomolungma')) throw new Error('FA: GMS/Everest/Chomolungma must not be licenses');
const minoFA = licsFA.find(l=>l.name === 'Minotaur');
if (!minoFA) throw new Error('FA: the Minotaur license must exist');
if ((minoFA.ranks[2] || []).filter(g=>g.kind === 'frame').length !== 2) throw new Error('FA: the Minotaur license must grant exactly 2 frames at rank II (Minotaur + Calendula, v243)');
if (((minoFA.ranks[1] || []).length + (minoFA.ranks[2] || []).length + (minoFA.ranks[3] || []).length) !== 8) throw new Error('FA: the Minotaur license must grant 8 items in total (2 frames + 6 systems)');
if (!X.LICENSE_VIBE['Minotaur'] || X.LICENSE_VIBE['Minotaur'].role !== 'контролер-танк, ближний бой') throw new Error('FA: the Minotaur role must be «контролер-танк, ближний бой» (v250 — «живой лабиринт» removed, the «Стена» tag says it)');
// лицензионный поиск — все 38 лицензий (v284: список в Правилах заменён поиском,
// поэтому содержимое проверяется поиском; свежий runEval, т.к. showLicenseResults
// трогает document, а глобальный document принадлежит последнему runEval).
const rFA2 = runEval({});
rFA2.X.showLicenseResults('', rFA2.elements['licenseResults']);
const licFAHtml = rFA2.elements['licenseResults'].innerHTML;
if ((licFAHtml.match(/class="dbrow/g) || []).length !== 38) throw new Error('FA: the license search must show all 38 licenses');
if (!licFAHtml.includes('Minotaur')) throw new Error('FA: the license search must include Minotaur');
if (licFAHtml.includes('Живой лабиринт')) throw new Error('FA: «Живой лабиринт» must be gone from the license search (v250)');
if (!licFAHtml.includes('<b>Фрейм 1:</b> Минотавр — Контролер-Танк, Ближний бой, Стена')) throw new Error('FA: the license search must show the Minotaur frame line with role + tags (v253)');
if (licFAHtml.includes('Ранг II:')) throw new Error('FA: the license search must not show the old rank summary');
// поиск лицензий больше не показывает фреймы: Chomolungma не должна добавляться,
// а повторное добавление той же лицензии не должно дублировать её
const rFA = runEval({});
rFA.X.addLicenseByName('Chomolungma');
if (rFA.S.pilot.licenses.length !== 0) throw new Error('FA: Chomolungma must not be addable as a license');
rFA.X.addLicenseByName('Minotaur'); rFA.X.addLicenseByName('Minotaur');
if (rFA.S.pilot.licenses.length !== 1 || rFA.S.pilot.licenses[0].rank !== 1) throw new Error('FA: adding a license twice must not duplicate it');
// PHASE FB (v206): обратный индекс «Даёт:» — чипы на карточках систем/
// талантов/фреймов и подпись источника в «Твоих действиях»; лицензии
// готовы к нескольким фреймам (второй фрейм Минотавра — из дополнений).
if (!html.includes('function grantsOf(')) throw new Error('FB: grantsOf() must exist');
if (!html.includes('function grantsChipsHtml(')) throw new Error('FB: grantsChipsHtml() must exist');
if (!html.includes('TALENT_GRANTS')) throw new Error('FB: TALENT_GRANTS must exist');
if (!html.includes('function actionSource(')) throw new Error('FB: actionSource() must exist');
if (!html.includes("grantsChipsHtml('talent'")) throw new Error('FB: talent cards must show «Даёт:» chips');
if (!html.includes("grantsChipsHtml('system'")) throw new Error('FB: system cards must show «Даёт:» chips');
if (!html.includes("grantsChipsHtml('frame'")) throw new Error('FB: frame cards must show «Даёт:» chips');
// лицензионные гранты теперь ключами-именами (v205 клал индексы массива):
// чипы оружия/систем в деталях лицензии должны ссылаться по имени
if (!X.licenseDetailHtml('Blackbeard').includes(X.itemDispName('weapon', 'Chain Axe'))) throw new Error('FB: the Blackbeard license detail must show its LL1 weapon (Chain Axe)');
if (X.grantLabel({system:'Restock Drone'}) !== 'Дрон снабжения') throw new Error('FB: grantLabel must localize the granting system, got ' + X.grantLabel({system:'Restock Drone'}));
if (!X.grantsOf('system', 'Restock Drone').some(g=>g.kind === 'action' && g.key === 'activaterestockdrone')) throw new Error('FB: Restock Drone must grant Activate Restock Drone');
if (!X.grantsOf('talent', 'Bonded', 2).some(g=>g.key === 'intercede')) throw new Error('FB: Bonded II must grant Intercede');
if (X.grantsOf('talent', 'Bonded', 1).some(g=>g.key === 'intercede')) throw new Error('FB: Bonded I must not grant Intercede yet (rank-aware chips)');
if (!X.grantsOf('frame', 'Goblin').some(g=>g.kind === 'action' && g.key === 'reactivecode')) throw new Error('FB: Goblin must grant Reactive Code');
if (!X.grantsOf('frame', 'Lancaster').some(g=>g.kind === 'weapon' && g.key === 'Latch Drone')) throw new Error('FB: Lancaster must grant its integrated weapon Latch Drone');
if (!X.grantsOf('talent', 'Leader', 1).some(g=>g.kind === 'mechanic' && g.key === 'leadership')) throw new Error('FB: Leader I must grant Leadership Dice (mechanic chip)');
if (!X.grantsOf('talent', 'Nuclear Cavalier', 3).some(g=>g.kind === 'weapon' && g.key === 'Fuel Rod Gun')) throw new Error('FB: Nuclear Cavalier III must grant the Fuel Rod Gun');
if (X.grantsOf('talent', 'Nuclear Cavalier', 2).some(g=>g.key === 'Fuel Rod Gun')) throw new Error('FB: Nuclear Cavalier II must not grant the Fuel Rod Gun yet');
if (!X.grantsOf('talent', 'Technophile', 1).some(g=>g.kind === 'system' && g.key === 'Servant-Class NHP')) throw new Error('FB: Technophile I must grant the Servant-Class NHP');
if (!X.grantsOf('talent', 'Technophile', 2).some(g=>g.kind === 'system' && g.key === 'Student-Class NHP')) throw new Error('FB: Technophile II must grant the Student-Class NHP');
// Ammo Case нет в базе (жёсткий пробел Б3) — чипу пока не на что ссылаться
if (X.grantsOf('talent', 'Walking Armory', 1).length !== 0) throw new Error('FB: Walking Armory I must grant nothing yet (Ammo Case is not in the DB)');
// готовность к нескольким фреймам в одной лицензии — v243: Calendula is the
// second Minotaur frame, so Minotaur is a two-frame license now; v253: a
// two-frame license shows the base frame's Russian name («КОРП: Минотавр»),
// a one-frame license (Vlad) still shows «КОРП: frame name»;
// v251: Blackbeard is a two-frame license now (Empakaai is its variant)
if (X.licenseDispName(minoFA) !== 'HORUS: Минотавр') throw new Error('FB: a two-frame license must show «КОРП: base frame Russian name» (v253: Minotaur + Calendula)');
const bbFA = licsFA.find(l=>l.name === 'Blackbeard');
if (X.licenseDispName(bbFA) !== 'IPS-N: Чёрная Борода') throw new Error('FB: a two-frame license must show «КОРП: base frame Russian name» (v253: Blackbeard + Empakaai)');
const vladFA = licsFA.find(l=>l.name === 'Vlad');
if (X.licenseDispName(vladFA) !== 'IPS-N: ' + X.itemDispName('frame', 'Vlad')) throw new Error('FB: a one-frame license must show «КОРП: frame name» (v231)');
if (X.licenseDispName({name:'Minotaur', ranks:{1:[], 2:[{kind:'frame', key:'Minotaur'}, {kind:'frame', key:'Blackbeard'}], 3:[]}}) !== 'Минотавр') throw new Error('FB: a two-frame license must show the base frame Russian name, not the license name (v253)');
  if (X.licenseDispName({name:'Minotaur', ranks:{1:[], 2:[{kind:'frame', key:'Blackbeard'}, {kind:'frame', key:'Vlad'}], 3:[]}}) !== 'Minotaur') throw new Error('FB: a license with no base frame must fall back to the license name (v253)');
// showRef по имени (а не по индексу массива): оружие, система, механика
// (свежий runEval — showRef пишет в document текущего eval)
const rFB = runEval({});
rFB.X.showRef('weapon', 'Fuel Rod Gun');
if (rFB.elements['refDlgName'].textContent !== 'Пушка топливных стержней') throw new Error('FB: showRef(weapon) must resolve by name, got ' + rFB.elements['refDlgName'].textContent);
rFB.X.showRef('system', 'Servant-Class NHP');
if (rFB.elements['refDlgName'].textContent !== 'NHP класса «Слуга»') throw new Error('FB: showRef(system) must resolve by name, got ' + rFB.elements['refDlgName'].textContent);
rFB.X.showRef('mechanic', 'leadership');
if (rFB.elements['refDlgName'].textContent !== 'Кости лидерства') throw new Error('FB: showRef(mechanic) must show Leadership Dice');
// подпись источника — в модалке действия (v290: в «Твоих действиях» теперь
// только синие чипы, источник — по тапу на чип)
rFB.S.systems.push({name:'Restock Drone'});
rFB.X.renderMyActions();
if (!rFB.elements['myActions'].innerHTML.includes('class="tag grant"')) throw new Error('FB: My Actions must show blue chips for granted actions (v290)');
rFB.X.showRef('action', 'activaterestockdrone');
if (!rFB.elements['refDlgBody'].innerHTML.includes('Получено от: Дрон снабжения')) throw new Error('FB: the action dialog must name the granting system (v290)');
rFB.X.renderLists();
if (!rFB.elements['systems'].innerHTML.includes('Даёт:')) throw new Error('FB: the system card must show «Даёт:» chips');
// PHASE FC (v207): подсветка чисел (.wnum) везде — кубики и числа
// в описаниях, как в карточках пушек.
if (!html.includes('function highlightNums(')) throw new Error('FC: highlightNums() must exist');
if (!html.includes('highlightNums(html.replace')) throw new Error('FC: linkTagTerms must apply highlightNums');
if (!html.includes('.wnum { color:var(--accent)')) throw new Error('FC: the global .wnum rule must exist');
if (!html.includes('function setTagDlgDesc(')) throw new Error('FC: setTagDlgDesc() must exist');
if (X.highlightNums('1d3+2 энергетический, Дальность 3, Угроза 3') !== '<span class="wnum">1d3+2</span> энергетический, Дальность <span class="wnum">3</span>, Угроза <span class="wnum">3</span>') throw new Error('FC: dice and numbers must be highlighted, got ' + X.highlightNums('1d3+2 энергетический, Дальность 3, Угроза 3'));
if (!X.highlightNums('наносит +2 тепла').includes('<span class="wnum">+2</span>')) throw new Error('FC: signed numbers must be highlighted');
if (X.highlightNums('GMS · LL0 · Main').includes('wnum')) throw new Error('FC: the 0 in LL0 must not be highlighted');
const chipFC = X.highlightNums('<span class="tag" onclick="showTag(\'tg_knockback\',\'1\')">ОТБРОС 1</span>');
if (!chipFC.includes("showTag('tg_knockback','1')")) throw new Error('FC: highlightNums must not touch HTML attributes');
if (!chipFC.includes('ОТБРОС <span class="wnum">1</span>')) throw new Error('FC: the number in a tag chip label must be highlighted');
const ltFC = X.linkTagTerms('ОТБРОС 1 и 2d6 урона');
if (!ltFC.includes("showTag('tg_knockback'")) throw new Error('FC: linkTagTerms must still make tag chips');
if (!ltFC.includes('<span class="wnum">2d6</span>')) throw new Error('FC: linkTagTerms output must highlight dice');
const rFC = runEval({});
rFC.X.showRef('weapon', 'Fuel Rod Gun');
if (!rFC.elements['refDlgBody'].innerHTML.includes('<span class="wnum">1d3+2</span>')) throw new Error('FC: the weapon reference dialog must highlight damage dice');
rFC.X.showTag('tg_heat_self', '1');
if (!rFC.elements['tagDlgDesc'].innerHTML.includes('<span class="wnum">1</span>')) throw new Error('FC: the tag dialog description must highlight numbers');
// PHASE FD (v208): в деталях лицензии каждый грант — своей строкой
// с подписью вида (Фрейм:/Система:/Оружие:).
if (!html.includes('function grantKindLabel(')) throw new Error('FD: grantKindLabel() must exist');
if (!html.includes('class="grant-row"')) throw new Error('FD: license detail must use grant-row');
if (!html.includes('"u251"') || !html.includes('"u252"') || !html.includes('"u253"')) throw new Error('FD: u251-u253 (Фрейм/Система/Оружие) must be in STR');
if (X.grantKindLabel('frame') !== 'Фрейм') throw new Error('FD: grantKindLabel(frame) must be Фрейм');
if (X.grantKindLabel('system') !== 'Система') throw new Error('FD: grantKindLabel(system) must be Система');
if (X.grantKindLabel('weapon') !== 'Оружие') throw new Error('FD: grantKindLabel(weapon) must be Оружие');
const balorFD = X.licenseDetailHtml('Balor');
if ((balorFD.match(/grant-row/g) || []).length !== 7) throw new Error('FD: the Balor license detail must show 7 grant rows (v251: + Hecatoncheires frame), got ' + (balorFD.match(/grant-row/g) || []).length);
if (!balorFD.includes('<span class="dim">Фрейм:</span>')) throw new Error('FD: the Balor frame grant must be labelled Фрейм:');
if (!balorFD.includes('<span class="dim">Система:</span>')) throw new Error('FD: the Balor system grants must be labelled Система:');
if (!balorFD.includes('Балор')) throw new Error('FD: the Balor frame chip must be present');
// PHASE FE (v209, v284): строка лицензий — перед строкой мехов в Правилах.
if (staticHtml.indexOf('onclick="openSearch(\'license\')"') === -1 || staticHtml.indexOf('onclick="openSearch(\'frame\', null, true)"') === -1) throw new Error('FE: both Rules link rows must exist (v284)');
if (staticHtml.indexOf('onclick="openSearch(\'license\')"') > staticHtml.indexOf('onclick="openSearch(\'frame\', null, true)"')) throw new Error('FE: the licenses link row must come before the frames link row in Rules');
// PHASE FF (v210): Б1 — 26 новых быстрых действий + 8 реакций в ACTIONS_REF.
const AFF = global.__x.ACTIONS_REF;
function ffQuick(key){ const a = AFF.quick.find(x=>x.key===key); if (!a) throw new Error('FF: quick action ' + key + ' must exist'); return a; }
function ffReact(key){ const a = AFF.reactions.find(x=>x.key===key); if (!a) throw new Error('FF: reaction ' + key + ' must exist'); return a; }
if (ffQuick('shrikecode').grant.system !== 'Neurospike') throw new Error('FF: Shrike Code must be granted by Neurospike');
if (ffQuick('mirage').grant.system !== 'Neurospike') throw new Error('FF: Mirage must be granted by Neurospike');
if (ffQuick('stalkprey').grant.system !== 'Hunter Logic Suite') throw new Error('FF: Stalk Prey must be granted by Hunter Logic Suite');
if (ffQuick('logicbomb').grant.system !== 'Viral Logic Suite') throw new Error('FF: Logic Bomb must be granted by Viral Logic Suite');
if (ffQuick('foldspace').grant.system !== 'Metafold Carver') throw new Error('FF: Fold Space must be granted by Metafold Carver');
if (ffQuick('jamcockpit').grant.talent !== 'Hacker' || ffQuick('jamcockpit').grant.rank !== 2) throw new Error('FF: Jam Cockpit must be granted by Hacker rank 2');
if (ffQuick('hackslash').grant.talent !== 'Hacker' || ffQuick('hackslash').grant.rank !== 2) throw new Error('FF: Hack./Slash must be granted by Hacker rank 2');
if (ffQuick('lastargumentofkings').grant.talent !== 'Hacker' || ffQuick('lastargumentofkings').grant.rank !== 3) throw new Error('FF: Last Argument of Kings must be granted by Hacker rank 3');
if (!ffQuick('lastargumentofkings').tx_en.startsWith('Full Tech: ')) throw new Error('FF: Last Argument of Kings must carry the Full Tech: prefix (no fulltech list yet)');
if (!ffQuick('issueorder').tx_en.startsWith('Free Action: ')) throw new Error('FF: Issue Order must carry the Free Action: prefix');
if (!ffQuick('issueorder').tx_en.includes('At rank II, you may also issue a command as a reaction')) throw new Error('FF: Issue Order must mention the rank II reaction use');
if (ffQuick('blinkspacejump').grant.frame !== 'Mourning Cloak' || !ffQuick('blinkspacejump').tx_en.startsWith('Full Action: ')) throw new Error('FF: Blinkspace Jump must be a Mourning Cloak full action');
if (ffQuick('hologramteleport').grant.frame !== 'Dusk Wing') throw new Error('FF: Hologram Teleport must be granted by Dusk Wing');
if (ffQuick('fulldeployment').grant.frame !== 'Hydra' || !ffQuick('fulldeployment').tx_en.startsWith('Active (1 CP): ')) throw new Error('FF: Full Deployment must be a Hydra active (1 CP) action');
if (ffQuick('jackhammer').grant.talent !== 'Siege Specialist' || ffQuick('jackhammer').grant.rank !== 1) throw new Error('FF: Jackhammer must be granted by Siege Specialist rank 1');
if (ffQuick('benthamfoucault').grant.talent !== 'Spotter' || ffQuick('benthamfoucault').grant.rank !== 3) throw new Error('FF: Bentham/Foucault must be granted by Spotter rank 3');
if (ffReact('defensivepulse').grant.frame !== 'Saladin') throw new Error('FF: Defensive Pulse must be granted by Saladin');
if (!ffReact('defensivepulse').ef_en.includes('Only while Tachyon Shield is active.')) throw new Error('FF: Defensive Pulse must note the Tachyon Shield condition');
if (ffReact('tacticalsimulation').grant.frame !== 'Swallowtail') throw new Error('FF: Tactical Simulation must be granted by Swallowtail');
if (ffReact('autonomousassault').grant.weapon !== 'Autopod') throw new Error('FF: Autonomous Assault must be granted by the Autopod weapon');
if (ffReact('snickersnack').grant.weapon !== 'Vorpal Gun') throw new Error('FF: Snicker-Snack must be granted by the Vorpal Gun weapon');
if (ffReact('heldimage').grant.coreBonus !== 'The Lesson of the Held Image') throw new Error('FF: Held Image must be granted by the Held Image core bonus');
if (ffReact('orochisnare').grant.frame !== 'Hydra' || ffReact('orochisnare').per !== '1/раунд на персонажа') throw new Error('FF: Snare Drone must be a Hydra reaction, 1/round per character');
if (ffReact('orochishredder').grant.frame !== 'Hydra' || ffReact('orochihunted').grant.frame !== 'Hydra') throw new Error('FF: Shredder/Hunted drones must be Hydra reactions');
// actionGranted: weapon/coreBonus branches (fresh save has neither).
let rFF = runEval({});
X = rFF.X; S = rFF.S;
if (X.actionGranted(ffReact('autonomousassault'))) throw new Error('FF: Autonomous Assault must be hidden without an Autopod mounted');
if (X.actionGranted(ffReact('heldimage'))) throw new Error('FF: Held Image must be hidden without the core bonus');
S.mounts[0].weapons.push({name:'Autopod'});
if (!X.actionGranted(ffReact('autonomousassault'))) throw new Error('FF: Autonomous Assault must show with an Autopod mounted');
S.pilot.coreBonuses.push('The Lesson of the Held Image');
if (!X.actionGranted(ffReact('heldimage'))) throw new Error('FF: Held Image must show with the core bonus taken');
// Reverse index: the new actions must feed the «Даёт:» chips.
const neuroGrants = X.grantsOf('system', 'Neurospike').map(g=>g.key);
if (neuroGrants.length !== 2 || !neuroGrants.includes('shrikecode') || !neuroGrants.includes('mirage')) throw new Error('FF: Neurospike must grant exactly Shrike Code and Mirage');
if (!X.grantsOf('talent', 'Hacker', 2).some(g=>g.key === 'jamcockpit')) throw new Error('FF: Hacker II must grant Jam Cockpit');
if (!X.grantsOf('frame', 'Hydra').some(g=>g.key === 'fulldeployment')) throw new Error('FF: Hydra must grant Full Deployment');
// My Actions: with Neurospike + Hacker II, the new quick actions must render.
S.systems.push({name:'Neurospike'});
S.talents.push({name:'Hacker', rank:2});
X.renderMyActions();
const myFF = rFF.elements['myActions'].innerHTML;
if (!myFF.includes('Код «Сорокопут»') || !myFF.includes('Заклинить кабину')) throw new Error('FF: My Actions must list Shrike Code and Jam Cockpit for this build');
// PHASE FG (v211): Б1 — заполнения в db.js: списки боеприпасов Ammo Case + профили дронов OROCHI.
if (!dbSrc.includes('THUMPER: The attack gains KNOCKBACK 1')) throw new Error('FG: Ammo Case I must list THUMPER');
if (!dbSrc.includes('HELLFIRE (2 charges): The attack deals Energy damage')) throw new Error('FG: Ammo Case II must list HELLFIRE');
if (!dbSrc.includes('АДСКИЙ ОГОНЬ (2 заряда): атака наносит энергетический урон')) throw new Error('FG: Ammo Case II must list HELLFIRE in Russian');
if (!dbSrc.includes('Guardian Drone: This drone projects a shield')) throw new Error('FG: Hydra must list the Guardian Drone');
if (!dbSrc.includes('Дрон-страж: Этот дрон проецирует щит')) throw new Error('FG: Hydra must list the Guardian Drone in Russian');
const hydraFG = global.__x.DB.frames['Hydra'];
if (!hydraFG.cd.includes('Snare Drone: As a reaction')) throw new Error('FG: Hydra cd must include the Snare Drone profile');
if (!hydraFG.cdr.includes('Дрон-ловушка: Реакцией')) throw new Error('FG: Hydra cdr must include the Snare Drone profile in Russian');
const acFG = global.__x.DB.systems.find(s=>s.n==='Ammo Case I');
if (!acFG || !acFG.xr.includes('ГРОХОТ: атака получает ОТБРОС 1')) throw new Error('FG: Ammo Case I (RU) must list ГРОХОТ');
// PHASE FH (v212): стек навигации диалога поиска — лицензия → фрейм → «Назад»
// возвращает к лицензии, а не в результаты поиска (было: поиск вверху и тупик).
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  const hasRank = h => h.includes('Ранг I') || h.includes('Rank I');
  // Правила → лицензия → фрейм → Назад → лицензия → Назад → закрытие.
  X.showLicenseDetail('Balor', 'rules');
  let box = r.elements['searchDlgResults'].innerHTML;
  if (!hasRank(box)) throw new Error('FH: the license detail must show ranks');
  X.showFrameDetail('Balor');
  box = r.elements['searchDlgResults'].innerHTML;
  if (!box.includes('Core Power')) throw new Error('FH: the frame detail must show Core Power');
  X.frameDetailBack();
  box = r.elements['searchDlgResults'].innerHTML;
  if (!hasRank(box)) throw new Error('FH: back from the frame must return to the license detail, not to search');
  X.licenseDetailBack();
  if (X.searchViewOpen()) throw new Error('FH: back from a rules-opened license must close the view');
  // Поиск → лицензия → фрейм → Назад → лицензия → Назад → результаты поиска.
  X.openSearch('license', null);
  X.showLicenseDetail('Balor', 'search');
  X.showFrameDetail('Balor');
  X.frameDetailBack();
  box = r.elements['searchDlgResults'].innerHTML;
  if (!hasRank(box)) throw new Error('FH: back from the frame must return to the license detail (search flow)');
  X.licenseDetailBack();
  box = r.elements['searchDlgResults'].innerHTML;
  if (!box.includes('Балор') && !box.includes('Balor')) throw new Error('FH: back from the license must return to the license search list');
  if (r.elements['searchDlgInput'].style.display !== '') throw new Error('FH: back to search must restore the search input');
  // Поиск → фрейм → Назад → результаты поиска (старое поведение EU/EV сохраняется).
  X.openSearch('frame', null);
  X.showFrameDetail('Everest', 'search');
  X.frameDetailBack();
  if (r.elements['searchDlgInput'].style.display !== '') throw new Error('FH: back from the frame detail must restore the search input');
  // v286: скролл списка сохраняется при уходе в деталь и возвращается при «Назад»;
  // «Закрыть» внизу — как «Назад», а не закрытие вида.
  // rAF в стабе — no-op, как в HB: заменяем на очередь колбэков, чтобы прогнать их вручную
  const prevRaf = global.requestAnimationFrame;
  const rafQ = [];
  global.requestAnimationFrame = cb => { rafQ.push(cb); return 0; };
  const flushRaf = () => { while (rafQ.length) rafQ.shift()(); };
  // window.scrollTo в стабе — no-op: записываем вызовы
  const scrolls = [];
  r.g.window.scrollTo = (x, y) => { scrolls.push(y); };
  // Поиск фреймов: скролл списка 700 → открыть фрейм → Назад → скролл 700
  X.openSearch('frame', null);
  r.g.window.scrollY = 700;
  scrolls.length = 0;
  X.showFrameDetail('Everest', 'search');
  // деталь открывается сверху
  if (scrolls.length !== 1 || scrolls[0] !== 0) throw new Error('FH: opening a detail must scroll to the top once (v286), got ' + JSON.stringify(scrolls));
  scrolls.length = 0;
  X.frameDetailBack();
  if (scrolls.length) throw new Error('FH: the list scroll must NOT be restored synchronously on back (v286)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 700) throw new Error('FH: back from the detail must restore the list scroll to 700 (v286), got ' + JSON.stringify(scrolls));
  // «Закрыть» внизу — как «Назад»: из детали — в список, а не закрытие вида
  X.showFrameDetail('Everest', 'search');
  X.searchDlgBack();
  if (!X.searchViewOpen()) throw new Error('FH: the bottom Close must go back to the list, not close the view (v286)');
  box = r.elements['searchDlgResults'].innerHTML;
  if (!box.includes('Эверест') && !box.includes('Everest')) throw new Error('FH: after the bottom Close the list must be shown (v286)');
  // а из списка «Закрыть» (searchDlgBack на верхнем виде) — закрывает вид
  X.searchDlgBack();
  if (X.searchViewOpen()) throw new Error('FH: the bottom Close from the list must close the view (v286)');
  global.requestAnimationFrame = prevRaf;
})();
// PHASE FI (v213): закрытие чипа НЕ должно закрывать лицензию под ним.
// Регрессия v212: refDlgClosed делал history.back(), а прилетающий popstate
// обработчик трактовал как нажатие Назад и закрывал вид поиска (стек глубины 1).
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  const hasRank = h => h.includes('Ранг I') || h.includes('Rank I');
  X.openSearch('license', null);
  X.showLicenseDetail('Balor', 'search');
  if (!hasRank(r.elements['searchDlgResults'].innerHTML)) throw new Error('FI: the license detail must show ranks');
  X.showRef('system', 'Neurospike');
  if (!r.elements['refDialog']._open) throw new Error('FI: showRef must open the reference dialog');
  // Закрытие чипа по кнопке: сам диалог закрывается, лицензия под ним — нет.
  r.elements['refDialog'].close();
  X.refDlgClosed();
  if (!X.searchViewOpen()) throw new Error('FI: closing the chip must NOT close the search view');
  if (!hasRank(r.elements['searchDlgResults'].innerHTML)) throw new Error('FI: closing the chip must leave the license detail in place');
  // Эхо-popstate от history.back() после закрытия чипа — игнорируется.
  X.onDlgPopstate();
  if (!X.searchViewOpen()) throw new Error('FI: the echo popstate after closing the chip must NOT close the search view');
  if (!hasRank(r.elements['searchDlgResults'].innerHTML)) throw new Error('FI: the echo popstate must leave the license detail in place');
  // А вот настоящее браузерное Назад — работает: лицензия → результаты поиска → закрытие.
  X.onDlgPopstate();
  const box = r.elements['searchDlgResults'].innerHTML;
  if (!box.includes('Балор') && !box.includes('Balor')) throw new Error('FI: a real Back press must return from the license to the search list');
  X.onDlgPopstate();
  if (X.searchViewOpen()) throw new Error('FI: a real Back press on the search view must close the view');
})();
// PHASE FJ (v214): тег «Мина» (tg_mine) — на всех гранатах с профилем мины.
// Само определение тега с правилами было в базе, но ни одна система его не несла:
// на карточках гранат чипа «Мина» не было, и правила из текста не открывались.
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  const grenades = ['Pattern-A Smoke Charges','Pattern-B HEX Charges','BB Breach/Blast Charges','Flash Charges','Mesmer Charges','\u201cRoller\u201d Directed Payload Charges','HAVOK Charges','Grounding Charges'];
  for (const name of grenades){
    const tags = X.sysTags({name});
    if (!tags.some(t=>t[0] === 'tg_mine')) throw new Error('FJ: ' + name + ' must carry the Mine tag');
    const chips = X.tagChips(tags);
    if (!chips.includes('Мина') && !chips.includes('Mine')) throw new Error('FJ: ' + name + ' must render a Mine chip');
  }
  // Webjaw Snare — ловушка (Deployable), а не мина: тег не положен.
  if (X.sysTags({name:'Webjaw Snare'}).some(t=>t[0] === 'tg_mine')) throw new Error('FJ: Webjaw Snare must NOT carry the Mine tag');
  // Диалог тега: имя + правила из глоссария корбука.
  X.showTag('tg_mine');
  const nm = r.elements['tagDlgName'].textContent;
  if (!nm.includes('Мина') && !nm.includes('Mine')) throw new Error('FJ: the Mine tag dialog must show the tag name');
  const ds = r.elements['tagDlgDesc'].innerHTML;
  if (!ds.includes('planted') && !ds.includes('установить')) throw new Error('FJ: the Mine tag dialog must show the planting rules');
  if (!r.elements['tagDialog']._open) throw new Error('FJ: showTag must open the tag dialog');
})();
// PHASE FK (v215): Limited с максимумом-кубиком («1d6+2», «2d6» — прототип-оружие).
// Раньше у такого оружия счётчика зарядов не было вовсе: weapLim возвращал 0,
// и строка зарядов не рендерилась. Теперь — счётчик только текущего значения,
// без максимума и без верхней границы; полный ремонт сбрасывает его в 0
// (новый бросок максимума — за пользователем).
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[{name:'Prototype Weapon I', dmg:'1d6 Kinetic', range:'Range 10', desc:''}]}, {type:'Flex',weapons:[{name:'Fuel Rod Gun', dmg:'1d6 Energy', range:'Range 10', desc:''}]}],
    systems:[{name:'Custom Dice Sys', tg:[['tg_limited','2d6']], sp:0, desc:''}],
    statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  if (!X.weapLimUnknown({name:'Prototype Weapon I'})) throw new Error('FK: Prototype Weapon I must have an unknown Limited max');
  if (!X.weapLimUnknown({name:'Prototype Weapon III'})) throw new Error('FK: Prototype Weapon III must have an unknown Limited max (2d6)');
  if (X.weapLimUnknown({name:'Fuel Rod Gun'})) throw new Error('FK: Fuel Rod Gun must have a known Limited max (3)');
  if (X.weapLimUnknown({name:'Assault Rifle'})) throw new Error('FK: Assault Rifle is not Limited at all');
  if (!X.sysLimUnknown(X.getS().systems[0])) throw new Error('FK: a system with a dice Limited tag must have an unknown max');
  if (X.sysLimUnknown({name:'Pattern-B HEX Charges'})) throw new Error('FK: HEX Charges must have a known Limited max (3)');
  // Рендер: у прототипа есть строка зарядов — только значение, без «/ максимум».
  X.renderLists();
  const mHtml = r.elements['mounts'].innerHTML;
  if (!mHtml.includes('Заряды:') && !mHtml.includes('Charges:')) throw new Error('FK: the prototype weapon card must show a charges counter');
  if (!mHtml.includes('<div class="val">0</div>')) throw new Error('FK: the unknown-max counter must show the value without "/ max"');
  // Степпер: без верхней границы, пол — 0.
  X.stepWeapCharges(0, 0, 5);
  if (X.getS().mounts[0].weapons[0].left !== 5) throw new Error('FK: stepping an unknown-max counter up must not clamp');
  X.stepWeapCharges(0, 0, 10);
  if (X.getS().mounts[0].weapons[0].left !== 15) throw new Error('FK: an unknown-max counter must keep growing');
  X.stepWeapCharges(0, 0, -20);
  if (X.getS().mounts[0].weapons[0].left !== 0) throw new Error('FK: an unknown-max counter must floor at 0');
  // Числовой максимум по-прежнему клампится.
  X.stepWeapCharges(1, 0, 10);
  if (X.getS().mounts[1].weapons[0].left !== 3) throw new Error('FK: a known-max counter must still clamp at its max (Fuel Rod Gun 3)');
  // Системный путь: кастомная система с кубиком — тоже без клампа.
  const sIdx = X.getS().systems.findIndex(s=>s.name==='Custom Dice Sys');
  X.stepSysCharges(sIdx, 4);
  if (X.getS().systems[sIdx].left !== 4) throw new Error('FK: stepping an unknown-max system counter must not clamp');
  // Полный ремонт: неизвестный максимум — в 0 (свежий бросок), числовой — в максимум.
  X.fullRepair();
  if (X.getS().mounts[0].weapons[0].left !== 0) throw new Error('FK: full repair must reset an unknown-max counter to 0');
  if (X.getS().mounts[1].weapons[0].left !== 3) throw new Error('FK: full repair must reset a known-max counter to its max');
})();
// PHASE FL (v216): перезаряжаемое оружие (Loading) — переключатель Заряжено/Разряжено.
// Решение: именно чекбокс, а не счётчик — все 9 пушек с Loading однозарядные
// (после каждого выстрела — перезарядка, корбук: «must be reloaded after each
// use»), ни одна не Limited и ни у одной нет магазина на несколько выстрелов.
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[{name:'Anti-Materiel Rifle', dmg:'2d6 Kinetic', range:'Range 20', desc:''}, {name:'Assault Rifle', dmg:'1d6 Kinetic', range:'Range 15', desc:''}]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // В базе ровно 13 пушек с Loading, все однозарядные и ни одна не Limited.
  const loading = r.DB.weapons.filter(w=>(w.tg||[]).some(t=>t[0]==='tg_loading'));
  if (loading.length !== 13) throw new Error('FL: the DB must have exactly 13 Loading weapons, found ' + loading.length);
  for (const w of loading){
    if ((w.tg||[]).some(t=>t[0]==='tg_limited')) throw new Error('FL: ' + w.n + ' is Loading and Limited — the checkbox alone would not be enough');
    if (typeof w.lim === 'number' && w.lim > 0) throw new Error('FL: ' + w.n + ' is Loading with a numeric Limited max');
  }
  if (!X.weapLoading({name:'Anti-Materiel Rifle'})) throw new Error('FL: Anti-Materiel Rifle must be Loading');
  if (X.weapLoading({name:'Assault Rifle'})) throw new Error('FL: Assault Rifle must not be Loading');
  // Рендер: чип Loading только у заряжаемой пушки, по умолчанию — заряжена.
  // v265: большая кнопка заменена чипом в ряду тегов (зелёный/красный).
  X.renderLists();
  const mHtml = r.elements['mounts'].innerHTML;
  if (mHtml.includes('load-toggle')) throw new Error('FL: the big Loading button must be gone (v265)');
  if ((mHtml.match(/load-on/g) || []).length !== 1) throw new Error('FL: exactly one loaded chip must render (Anti-Materiel Rifle only)');
  if (!mHtml.includes('Заряжено') && !mHtml.includes('Loaded')) throw new Error('FL: the toggle must show the loaded state');
  if (!X.weapLoaded({name:'Anti-Materiel Rifle'})) throw new Error('FL: a Loading weapon with no stored state must default to loaded');
  // Переключение: выстрел — разряжено, перезарядка — заряжено.
  X.toggleWeapLoaded(0, 0);
  if (X.getS().mounts[0].weapons[0].loaded !== false) throw new Error('FL: toggling once must mark the weapon unloaded');
  X.renderLists();
  const h2 = r.elements['mounts'].innerHTML;
  if (!h2.includes('Разряжено') && !h2.includes('Unloaded')) throw new Error('FL: the toggle must show the unloaded state after firing');
  X.toggleWeapLoaded(0, 0);
  if (X.weapLoaded(X.getS().mounts[0].weapons[0]) !== true) throw new Error('FL: toggling again must mark the weapon loaded');
  // Полный ремонт перезаряжает.
  X.toggleWeapLoaded(0, 0);
  X.fullRepair();
  if (X.getS().mounts[0].weapons[0].loaded !== true) throw new Error('FL: full repair must reload Loading weapons');
  // Добавление из поиска ставит заряженной.
  const idx = r.DB.weapons.findIndex(w=>w.n==='Missile Rack');
  X.addWeaponByIndex(0, idx);
  const added = X.getS().mounts[0].weapons[X.getS().mounts[0].weapons.length - 1];
  if (added.loaded !== true) throw new Error('FL: a Loading weapon added from search must start loaded');
})();
// PHASE FM (v217): «выпавшие на ,» — у тега Перебор (Overkill) в базе не было
// значения: все 7 пушек несли ["tg_overkill", null], и {VAL} в описании
// подменялся пустотой. По книге у Перебора нет параметра — срабатывает всегда
// на 1, поэтому значение 1 вписано в базу (Segment Knife, Combat Drill,
// Vulture DMR, Torch, Prototype Weapon I/II/III; v229: + Plasma Maul). Заодно страж: ни у одного
// тега с {VAL} в описании больше не должно быть использований без значения.
(function(){
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[{name:'Segment Knife', dmg:'1d3+1 Energy', range:'Threat 1', desc:''}]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // Все использования Перебора — со значением 1.
  const overkills = r.DB.weapons.filter(w=>(w.tg||[]).some(t=>t[0]==='tg_overkill'));
  if (overkills.length !== 11) throw new Error('FM: the DB must have exactly 11 Overkill weapons (8 + 3 from v243: Reaper Assault Cannon, Electrohydraulic Claw, Fusion Torch), found ' + overkills.length);
  for (const w of overkills){
    const t = w.tg.find(t=>t[0]==='tg_overkill');
    if (t[1] !== 1) throw new Error('FM: ' + w.n + ' must carry Overkill 1 (the book triggers on 1s)');
  }
  // Ни один тег с {VAL} в описании не используется без значения.
  for (const id in r.DB.tags){
    const t = r.DB.tags[id];
    if (!/\{VAL\}/.test(t.d || '') && !/\{VAL\}/.test(t.dr || '')) continue;
    for (const it of [...r.DB.weapons, ...r.DB.systems]){
      const u = (it.tg || []).find(x=>x[0] === id);
      if (u && (u[1] === null || u[1] === undefined || u[1] === '')) throw new Error('FM: ' + it.n + ' uses ' + id + ' without a value — the tag dialog would show a hole');
    }
  }
  // Чип и диалог: «Перебор 1», в тексте — «на 1», без дыры «на ,».
  const chips = X.tagChips(X.weapTags({name:'Segment Knife'}));
  if (!chips.includes('Перебор 1') && !chips.includes('Overkill 1')) throw new Error('FM: the Segment Knife chip must read Overkill 1');
  X.showTag('tg_overkill', '1');
  const nm = r.elements['tagDlgName'].textContent;
  if (!nm.includes('1')) throw new Error('FM: the Overkill dialog title must show the value 1');
  const ds = r.elements['tagDlgDesc'].innerHTML;
  const dsText = ds.replace(/<[^>]*>/g, '');
  if (dsText.includes('на ,') || dsText.includes('on a ,')) throw new Error('FM: the Overkill description must not have an empty hole where the value goes');
  if (!dsText.includes('на 1') && !dsText.includes('on a 1')) throw new Error('FM: the Overkill description must say the dice land on a 1');
})();
// PHASE FN (v218): тонкие разделители между элементами списков — как у снаряжения
// пилота (1px var(--line), без акцента); трейты фрейма — отдельными блоками
// с жирным именем и такой же линией между ними. База не меняется: tr/t —
// строки, разбор — по абзацам на рендере.
(function(){
  // CSS: волосная линия между соседями, ничего лишнего.
  if (!/\.wcard \+ \.wcard \{[^}]*border-top:1px solid var\(--line\)/.test(html)) throw new Error('FN: weapons need a hairline separator between cards');
  if (!/\.sec\.sys \+ \.sec\.sys \{[^}]*border-top:1px solid var\(--line\)/.test(html)) throw new Error('FN: systems need a hairline separator between cards');
  if (!/\.talent-item \{[^}]*border-top:1px solid var\(--line\)/.test(html)) throw new Error('FN: talents need a hairline separator');
  if (!/\.cb-item \{[^}]*border-top:1px solid var\(--line\)/.test(html)) throw new Error('FN: core bonuses need a hairline separator');
  if (!/\.trait-item \{[^}]*border-top:1px solid var\(--line\)/.test(html)) throw new Error('FN: frame traits need a hairline separator');
  if (/\.talent-item \{[^}]*hud-amber/.test(html) || /\.trait-item \{[^}]*hud-amber/.test(html)) throw new Error('FN: separators must not use the amber accent');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:['The Lesson of the Open Door'], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest', traits:'Initiative: 1/scene the Everest may take any quick action as a free action.\n\nReplaceable Parts: While resting, the Everest can be repaired at a rate of 1 Repair per 1 structure damage, instead of 2 Repairs.'},
    talents:[{name:'Leader', rank:1}, {name:'Ace', rank:2}],
    triggers:[],
    mounts:[{type:'Main',weapons:[{name:'Assault Rifle', dmg:'1d6 Kinetic', range:'Range 15', desc:''}, {name:'Segment Knife', dmg:'1d3+1 Energy', range:'Threat 1', desc:''}]}],
    systems:[{name:'Pattern-B HEX Charges', sp:2, desc:''}, {name:'Type-3 Projected Shield', sp:1, desc:''}],
    statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // Трейты: имя жирным, каждый трейт — свой блок.
  const th = X.traitsHtml('Initiative: 1/scene test.\n\nReplaceable Parts: rest test.');
  if (!th.includes('<b>Initiative:</b>')) throw new Error('FN: the trait name must be bold');
  if ((th.match(/trait-item/g) || []).length !== 2) throw new Error('FN: two traits must render as two trait-item blocks');
  // Карточка трейтов на вкладке Мех: те же блоки.
  X.renderLists();
  const tb = r.elements['traitsBox'].innerHTML;
  if (!tb.includes('trait-item')) throw new Error('FN: the Mech tab traits card must use trait-item blocks');
  if (!tb.includes('<b>Инициатива:</b>') && !tb.includes('<b>Initiative:</b>')) throw new Error('FN: the Mech tab must bold the trait names');
  // Оружие: две пушки в одном маунте — две карточки, линия между ними по CSS.
  const mHtml = r.elements['mounts'].innerHTML;
  if ((mHtml.match(/class="wcard"/g) || []).length !== 2) throw new Error('FN: the mount must render two weapon cards');
  // Системы: две карточки — разделитель между ними по CSS (+ .sec.sys).
  const sHtml = r.elements['systems'].innerHTML;
  if ((sHtml.match(/class="sec sys/g) || []).length !== 2) throw new Error('FN: two system cards must render');
  // Таланты: два таланта — оба с классом talent-item.
  const tHtml = r.elements['talents'].innerHTML;
  if ((tHtml.match(/talent-item/g) || []).length !== 2) throw new Error('FN: two talents must render as talent-item blocks');
  // Кор бонусы: выбранный бонус — строка cb-item.
  const cbHtml = r.elements['coreBonuses'].innerHTML;
  if (!cbHtml.includes('cb-item')) throw new Error('FN: the chosen core bonus must render as a cb-item row');
  // Деталь фрейма: трейты — те же блоки.
  const fdHtml = X.frameDetailHtml('Everest');
  if (!fdHtml.includes('trait-item')) throw new Error('FN: the frame detail must use trait-item blocks');
  if (!fdHtml.includes('<b>Инициатива:</b>') && !fdHtml.includes('<b>Initiative:</b>')) throw new Error('FN: the frame detail must bold the trait names');
})();
// PHASE FO (v219): правила с вкладки Меха (Статусы, Потеря структуры,
// Перегрев реактора, Отдых и полный ремонт) переехали в Правила, а в v375 —
// в панель справок на главной. Кнопка «Полный ремонт» живёт в панели.
// Первый блок Правил больше не открывается сам. Назад без открытых диалогов
// с не-главной вкладки ведёт на главную (Мех).
(function(){
  // Статика: порядок блоков в исходнике.
  const rulesIdx = html.indexOf('id="tab-rules"');
  const mechIdx = html.indexOf('id="tab-mech"');
  if (rulesIdx < 0 || mechIdx < 0) throw new Error('FO: tab sections must exist');
  if (html.includes('<details class="sec" open>')) throw new Error('FO: no details block may auto-open in Rules');
  // v375: Статусы и Отдых теперь в панели справок на главной, а не в Правилах
  const mechHtml = html.slice(mechIdx, rulesIdx);
  const panelIdx = mechHtml.indexOf('id="refPanel"');
  if (panelIdx < 0) throw new Error('FO: the ref panel must exist on the Mech tab (v375)');
  if (!mechHtml.slice(panelIdx).includes('id="refBtn-status"')) throw new Error('FO: the Statuses button must live in the ref panel (v375)');
  if (!mechHtml.slice(panelIdx).includes('id="refBtn-rest"')) throw new Error('FO: the Rest button must live in the ref panel (v375)');
  // v378: кнопки панели — SVG (не эмодзи): звезда (Мои), глифы типов действий
  // в ряд (Стандартные), тег (Статусы), кровать (Отдых)
  // v381: полное действие (●) убрано из кнопки Стандартных — 4 глифа (≡ ◐ ◐ ↪);
  // глифы 22px, чтобы совпадать с 18px SVG (круги Noto Sans Math — 0.734em)
  // v385: иконка кнопки — «●/◐◐» (полное действие ИЛИ два быстрых); круги 24px
  const panelBtns = mechHtml.slice(panelIdx);
  if (!panelBtns.includes('M12 17.27L18.18 21')) throw new Error('FO: the My Actions button must be an SVG star (v378)');
  const stdBtn = panelBtns.slice(panelBtns.indexOf('id="refBtn-std"'), panelBtns.indexOf('</button>', panelBtns.indexOf('id="refBtn-std"')));
  if (!stdBtn.includes('>●<') || !stdBtn.includes('>/<') || !stdBtn.includes('>◐<')) throw new Error('FO: the Standard Actions button must show ●/◐◐ (v385)');
  if (stdBtn.includes('>≡<') || stdBtn.includes('>↪<')) throw new Error('FO: the Standard Actions button must not show the protocol or reaction glyphs anymore (v385)');
  if (!panelBtns.includes('M21.41 11.58')) throw new Error('FO: the Statuses button must be an SVG tag (v378)');
  if (!panelBtns.includes('M7 13c1.66 0 3-1.34 3-3')) throw new Error('FO: the Rest button must be an SVG bed (v378)');
  // v380: все иконки панели одного размера (18px): SVG 18px, глифы Стандартных —
  // обычный .act-ico 18px (без уменьшающего оверрайда), паддинги убраны
  // v381: глифы 22px (круги 0.734em — при 18px выглядели меньше SVG)
  // v385: глифы 24px (чуть меньше 26px из v383)
  // v387: глифы 18px
  // v389: звезда и кровать — 20px (чуть больше остальных 18px)
  // v389: заголовки панели справок — без жирности
  if (!/\.ref-btn svg\s*\{\s*width:18px; height:18px;/.test(staticHtml)) throw new Error('FO: the ref panel SVG icons must be 18px (v380)');
  if (!/#refBtn-my svg, #refBtn-rest svg\s*\{\s*width:20px; height:20px;/.test(staticHtml)) throw new Error('FO: the star and bed icons must be 20px (v389)');
  if (!/\.ref-body h3\s*\{[^}]*font-weight:400;/.test(staticHtml)) throw new Error('FO: the ref panel headings must not be bold (v389)');
  if (!/\.ref-btn \.act-ico\s*\{[^}]*font-size:18px;/.test(staticHtml)) throw new Error('FO: the Standard Actions icons must be 18px (v381, v383, v385, v387)');
  // v383: в кнопке панели протокол на 1px вниз, реакция на 1px вверх
  // v385: сдвиги убраны — они были под ≡ и ↪, которых в иконке «●/◐◐» нет
  if (staticHtml.includes('.ref-btn .act-ico:first-child') || staticHtml.includes('.ref-btn .act-ico:last-child')) throw new Error('FO: the per-glyph shifts in the panel button must be gone (v385)');
  // v269: u021/u035 survive only as the dialog title (STR), not as static blocks.
  if (html.includes('data-i18n="u021"') || html.includes('data-i18n="u035"')) throw new Error('FO: u021/u035 must not appear as static blocks anymore (v269)');
  // v375: порядок панелей в панели справок — Твои действия, Стандартные, Статусы, Отдых
  const iMy = html.indexOf('id="refPane-my"');
  const iStd = html.indexOf('id="refPane-std"');
  const iStat = html.indexOf('id="refPane-status"');
  const iRest = html.indexOf('id="refPane-rest"');
  if (!(mechIdx < iMy && iMy < iStd && iStd < iStat && iStat < iRest && iRest < rulesIdx)) throw new Error('FO: the ref panes must sit on the Mech tab in order my/std/status/rest (v375)');
  if (!html.slice(iRest, rulesIdx).includes('onclick="fullRepair()"')) throw new Error('FO: the rest pane must carry the Full Repair button (v279)');
  if (!html.slice(iRest, rulesIdx).includes('onclick="applyRest()"')) throw new Error('FO: the rest pane must carry the Apply Rest button (v279)');
  if (!html.includes('id="statusRef"')) throw new Error('FO: the statuses list must survive the move');
  // Поведение: Назад без диалогов — на главную.
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  if (X.curTab() !== 'mech') throw new Error('FO: curTab must start at mech');
  X.showTab('rules');
  if (X.curTab() !== 'rules') throw new Error('FO: showTab(rules) must switch to rules');
  if (!X.tabHist()) throw new Error('FO: leaving the main tab must arm the tab history entry');
  X.onDlgPopstate();
  if (X.curTab() !== 'mech') throw new Error('FO: Back with no dialog open must return to the main tab');
  if (X.tabHist()) throw new Error('FO: the Back press must consume the tab history entry');
  // Назад на главной — никуда не ведёт и не падает.
  X.onDlgPopstate();
  if (X.curTab() !== 'mech') throw new Error('FO: Back on the main tab must stay on the main tab');
  // Ручной возврат на главную тоже снимает запись.
  X.showTab('pilot');
  if (!X.tabHist()) throw new Error('FO: leaving the main tab for Pilot must arm the tab history entry');
  X.showTab('mech');
  if (X.tabHist()) throw new Error('FO: returning to the main tab by hand must consume the tab history entry');
  if (X.curTab() !== 'mech') throw new Error('FO: manual return must land on the main tab');
  // Диалог важнее вкладки: Назад при открытом поиске не переключает вкладку.
  X.showTab('rules');
  X.openSearch('license', null);
  X.onDlgPopstate();
  if (X.curTab() !== 'rules') throw new Error('FO: Back with the search dialog open must NOT switch tabs');
})();
// PHASE FP (v220): статусы в Правилах — компактный список: только имена + кнопка
// ＋/✓, описание только у раскрытого (один за раз); полный ремонт —
// с подтверждением и тихой кнопкой-аутлайном.
(function(){
  // Статика: кнопка полного ремонта — теперь primary (янтарная, с рамкой)
  // на всю ширину (v377; раньше была жёлтая ссылка без рамки, v279).
  const btnTag = (html.match(/<button[^>]*onclick="fullRepair\(\)"[^>]*>/) || [])[0];
  if (!btnTag) throw new Error('FP: the Full Repair button must exist');
  if (!btnTag.includes('primary')) throw new Error('FP: the Full Repair button must be primary (v377)');
  if (btnTag.includes('link-amber')) throw new Error('FP: the Full Repair button must not be the borderless link style anymore (v377)');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest', hp:2},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:['Impaired'], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  // v404: ОДИН глаз состояния — раскрыта та строка, чей статус наложен.
  // Наложенный заранее Impaired сразу раскрыт (описание видно), остальные
  // свёрнуты. v390: кнопки ＋/✓ нет — тап по строке накладывает/снимает
  // статус, а раскрытие следует за наложением; открыто может быть несколько.
  X.renderLists();
  let refHtml = r.elements['statusRef'].innerHTML;
  if (!refHtml.includes('Impaired')) throw new Error('FP: the status list must show the status names');
  if (!refHtml.includes(X.statusDesc('Impaired'))) throw new Error('FP: the pre-applied status must show its description (v404: expanded = applied)');
  if (refHtml.includes('status-ref-toggle')) throw new Error('FP: the apply/remove toggle button must be gone (v390)');
  if ((refHtml.match(/status-ref-item on/g) || []).length !== 1) throw new Error('FP: the pre-applied status must show exactly one active row (v390)');
  // Тап по наложенному статусу СНИМАЕТ его — и строка сворачивается.
  X.toggleStatusRef('Impaired');
  refHtml = r.elements['statusRef'].innerHTML;
  if (refHtml.includes('status-ref-desc')) throw new Error('FP: tapping an applied status must remove it and collapse its description (v404)');
  if (r.S.statuses.includes('Impaired')) throw new Error('FP: tapping an applied status must remove it');
  // Тап по неназначенному накладывает его — и строка раскрывается.
  X.toggleStatusRef('Slowed');
  refHtml = r.elements['statusRef'].innerHTML;
  if (!refHtml.includes(X.statusDesc('Slowed'))) throw new Error('FP: tapping Slowed must apply it and show its description');
  // Раскрытие другого НЕ закрывает первое (несколько открытых за раз).
  X.toggleStatusRef('Impaired');
  refHtml = r.elements['statusRef'].innerHTML;
  if (!refHtml.includes(X.statusDesc('Slowed'))) throw new Error('FP: opening another status must not close the first one (v390)');
  if (!refHtml.includes(X.statusDesc('Impaired'))) throw new Error('FP: tapping Impaired must apply it and show its description');
  // Повторный тап закрывает и снимает.
  X.toggleStatusRef('Slowed');
  refHtml = r.elements['statusRef'].innerHTML;
  if (refHtml.includes(X.statusDesc('Slowed'))) throw new Error('FP: tapping the open status must collapse it');
  if (!refHtml.includes(X.statusDesc('Impaired'))) throw new Error('FP: collapsing Slowed must not close Impaired (v390)');
  // Закрываем и Impaired (снимаем его).
  X.toggleStatusRef('Impaired');
  if (r.elements['statusRef'].innerHTML.includes('status-ref-desc')) throw new Error('FP: closing all statuses must hide all descriptions');
  // Прямое наложение (toggleStatus) — тоже раскрывает описание (v404:
  // раскрытие = наложение, каким бы путём статус ни наложили).
  X.toggleStatus('Slowed');
  refHtml = r.elements['statusRef'].innerHTML;
  if (!refHtml.includes('status-ref-item on')) throw new Error('FP: applying a status must mark its row active');
  if (!refHtml.includes(X.statusDesc('Slowed'))) throw new Error('FP: applying a status must also expand its description (v404)');
  // Полный ремонт: спрашивает подтверждение и чинит; отмена — не чинит.
  if (X.get('mech.hp') !== 2) throw new Error('FP: the test mech must start damaged');
  r.g.confirmCalls.length = 0;
  X.fullRepair();
  if (!r.g.confirmCalls.some(m => m === X.L('u256'))) throw new Error('FP: full repair must ask for confirmation');
  if (X.get('mech.hp') !== X.get('mech.hpMax')) throw new Error('FP: confirming full repair must restore HP');
  X.set('mech.hp', 2);
  const savedConfirm = global.confirm;
  global.confirm = () => false;
  X.fullRepair();
  global.confirm = savedConfirm;
  if (X.get('mech.hp') !== 2) throw new Error('FP: cancelling full repair must not repair');
  // Отдых (1 час, v279): сбрасывает нагрев, снимает статусы, пилот
  // восстанавливает половину HP (вверх), Down and Out снят; оверчардж
  // и Core Power не трогает; отмена — ничего не делает.
  const SFP = r.S;
  X.set('mech.heat', 4);
  X.set('mech.overcharge', 2);
  X.set('mech.coreUsed', 1);
  X.set('pilot.hp', 2);
  SFP.statuses = ['Impaired', 'Down and Out', 'Stunned'];
  r.g.confirmCalls.length = 0;
  X.applyRest();
  if (!r.g.confirmCalls.some(m => m === X.L('rest_confirm'))) throw new Error('FP: applying rest must ask for confirmation');
  if (X.get('mech.heat') !== 0) throw new Error('FP: rest must reset heat to 0');
  if ((SFP.statuses || []).length !== 0) throw new Error('FP: rest must clear all statuses');
  if (X.get('pilot.hp') !== 5) throw new Error('FP: rest must heal the pilot by half max HP (2 + ceil(6/2) = 5)');
  if (X.get('mech.overcharge') !== 2) throw new Error('FP: rest must not reset the overcharge counter');
  if (X.get('mech.coreUsed') !== 1) throw new Error('FP: rest must not restore Core Power');
  X.set('mech.heat', 4);
  SFP.statuses = ['Impaired'];
  X.set('pilot.hp', 2);
  global.confirm = () => false;
  X.applyRest();
  global.confirm = savedConfirm;
  if (X.get('mech.heat') !== 4 || (SFP.statuses || []).length !== 1 || X.get('pilot.hp') !== 2) throw new Error('FP: cancelling rest must change nothing');
})();
// PHASE FQ (v221): Назад и история вкладок — слушатель popstate привязан
// при запуске (а не при первом открытии диалога), а одно Назад делает
// ровно один шаг: закрытие диалога вкладку не трогает.
// (Урок из FO: в стабе ручной возврат на Мех оставляет suppressNextPopstate
// взведённым — в браузере его съедает эхо-popstate, а в стабе нет, —
// поэтому диалоговая проверка FO проходила впустую. FQ идёт на свежем
// runEval и без ручного возврата на Мех перед диалогом.)
(function(){
  // Статика: обработчик привязан в строке инициализации приложения.
  if (!html.includes('bind(); bindDlgHistory(); recalcDerived();')) throw new Error('FQ: the popstate listener must be bound at startup');
  if (!html.includes('одно Назад — один шаг')) throw new Error('FQ: onDlgPopstate must return after closing a view');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  X.showTab('rules');
  X.openSearch('license', null);
  if (!X.searchViewOpen()) throw new Error('FQ: the search view must be open');
  // Первое Назад: вид закрывается, вкладка остаётся Правилами,
  // запись истории вкладок не снимается (съедена запись вида).
  X.onDlgPopstate();
  if (X.searchViewOpen()) throw new Error('FQ: Back must close the search view');
  if (X.curTab() !== 'rules') throw new Error('FQ: Back that closes a view must NOT also switch tabs');
  if (!X.tabHist()) throw new Error('FQ: closing a view by Back must not consume the tab history entry');
  // Второе Назад: видов нет — возврат на главную.
  X.onDlgPopstate();
  if (X.curTab() !== 'mech') throw new Error('FQ: the next Back must return to the main tab');
  if (X.tabHist()) throw new Error('FQ: the second Back must consume the tab history entry');
})();
// PHASE FR (v222, v223): Nuclear Cavalier III — «Gain the Fuel Rod Gun
// integrated weapon». По книге встроенный маунт строится вокруг конкретной
// пушки: у каждой встроенной пушки СВОЙ отдельный Integrated-маунт. v223:
// маунт помечается src 'nuc-cav' (provenance): снятие таланта или падение
// ранга ниже III убирает пушку и пустой маунт; трогаются ТОЛЬКО помеченные
// маунты, вручную добавленная Fuel Rod Gun не трогается. Повторный синк
// дубликата не даёт; удалённое вручную не возвращается само (синк только
// по событию смены таланта).
(function(){
  // Статика: ранги талантов меняются только через setTalentRank.
  if (!/function setTalentRank\(i, v\)/.test(html)) throw new Error('FR: setTalentRank must exist');
  if (!/function syncNuclearCavalier\(\)/.test(html)) throw new Error('FR: syncNuclearCavalier must exist');
  if (html.includes('S.talents[${i}].rank=+this.value')) throw new Error('FR: no inline talent-rank assignment may remain');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[{name:'Nuclear Cavalier', rank:2}], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  const S = X.getS();
  const guns = () => S.mounts.flatMap(m=>m.weapons||[]).filter(w=>w.name==='Fuel Rod Gun');
  const intMounts = () => S.mounts.filter(m=>m.type==='Integrated');
  const srcMounts = () => S.mounts.filter(m=>m.src==='nuc-cav');
  // Поднятие ранга до III добавляет Fuel Rod Gun на СВОЁМ помеченном маунте.
  X.setTalentRank(0, 3);
  if (guns().length !== 1) throw new Error('FR: reaching Nuclear Cavalier III must add exactly one Fuel Rod Gun');
  if (intMounts().length !== 1) throw new Error('FR: the Fuel Rod Gun must sit on its own Integrated mount');
  if (srcMounts().length !== 1) throw new Error('FR: the granted mount must carry the nuc-cav source mark');
  if (intMounts()[0].weapons.length !== 1) throw new Error('FR: the new Integrated mount must hold only the Fuel Rod Gun');
  const gun = guns()[0];
  if (gun.dmg !== '1d3+2 Energy') throw new Error('FR: the Fuel Rod Gun row must carry its DB damage');
  if (gun.left !== 3) throw new Error('FR: the Fuel Rod Gun must start with 3 charges (Limited 3), got ' + gun.left);
  // Повторный синк дубликата не даёт.
  X.syncNuclearCavalier();
  if (guns().length !== 1) throw new Error('FR: re-syncing must not duplicate the Fuel Rod Gun');
  // Вручную добавленная Fuel Rod Gun не трогается при снятии ранга.
  S.mounts.find(m=>m.type==='Main').weapons.push({name:'Fuel Rod Gun', dmg:'1d3+2 Energy', range:'Range 3, Threat 3', desc:''});
  X.setTalentRank(0, 2);
  if (guns().length !== 1) throw new Error('FR: lowering the rank must leave only the manually added Fuel Rod Gun');
  if (srcMounts().length !== 0) throw new Error('FR: lowering the rank must remove the granted mount');
  if (S.mounts.length !== 1) throw new Error('FR: lowering the rank must leave only the Main mount');
  // Повторное поднятие возвращает пушку на новом помеченном маунте.
  X.setTalentRank(0, 3);
  if (guns().length !== 2) throw new Error('FR: re-raising to III must restore the granted gun alongside the manual one');
  if (srcMounts().length !== 1) throw new Error('FR: re-raising must restore exactly one marked mount');
  // Снятие ранга снова убирает только выданную пушку.
  X.setTalentRank(0, 2);
  if (guns().length !== 1) throw new Error('FR: the second lowering must again leave only the manual gun');
  // Удаление таланта (delRow) убирает пушку и маунт.
  X.setTalentRank(0, 3);
  if (guns().length !== 2) throw new Error('FR: setup for delRow must have two Fuel Rod Guns');
  X.delRow('talents', 0);
  if (S.talents.length !== 0) throw new Error('FR: delRow must remove the talent');
  if (guns().length !== 1) throw new Error('FR: deleting the talent must remove the granted gun');
  if (srcMounts().length !== 0) throw new Error('FR: deleting the talent must remove the granted mount');
  // Удаление таланта из мастера повышения уровня — то же (v351: мастер использует delRow, как обычная секция).
  const store3 = {};
  store3['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[{name:'Nuclear Cavalier', rank:2}], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r3 = runEval(store3);
  const X3 = r3.X;
  const S3 = X3.getS();
  X3.setTalentRank(0, 3);
  if (S3.mounts.flatMap(m=>m.weapons||[]).filter(w=>w.name==='Fuel Rod Gun').length !== 1) throw new Error('FR: setup for delRow in the wizard must have one Fuel Rod Gun');
  X3.delRow('talents', 0);
  if (S3.mounts.flatMap(m=>m.weapons||[]).filter(w=>w.name==='Fuel Rod Gun').length !== 0) throw new Error('FR: delRow in the wizard must remove the granted gun');
  if (S3.mounts.filter(m=>m.src==='nuc-cav').length !== 0) throw new Error('FR: delRow in the wizard must remove the granted mount');
  // Маунт от фрейма не трогается: у каждой встроенной пушки свой маунт.
  const store2 = {};
  store2['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Sherman'},
    talents:[{name:'Nuclear Cavalier', rank:2}], triggers:[],
    mounts:[{type:'Integrated',weapons:[{name:'ZF4 SOLIDCORE',dmg:'',range:'',desc:''}]},{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r2 = runEval(store2);
  const X2 = r2.X;
  const S2 = X2.getS();
  X2.setTalentRank(0, 3);
  const im2 = S2.mounts.filter(m=>m.type==='Integrated');
  if (im2.length !== 2) throw new Error('FR: with a frame Integrated mount present, the Fuel Rod Gun must get a second Integrated mount, got ' + im2.length);
  if (!im2.some(m=>m.weapons.some(w=>w.name==='ZF4 SOLIDCORE'))) throw new Error('FR: the frame Integrated mount must keep its weapon');
  if (!im2.some(m=>m.src==='nuc-cav' && m.weapons.some(w=>w.name==='Fuel Rod Gun'))) throw new Error('FR: the second Integrated mount must hold the Fuel Rod Gun');
  X2.setTalentRank(0, 2);
  const im2b = S2.mounts.filter(m=>m.type==='Integrated');
  if (im2b.length !== 1) throw new Error('FR: lowering the rank must leave only the frame Integrated mount');
  if (!im2b[0].weapons.some(w=>w.name==='ZF4 SOLIDCORE')) throw new Error('FR: lowering the rank must keep the frame weapon');
  if (S2.mounts.flatMap(m=>m.weapons||[]).some(w=>w.name==='Fuel Rod Gun')) throw new Error('FR: lowering the rank must remove the granted gun');
})();
// PHASE FS (v224): B2 records — 30 named system actions in ACTIONS_REF
// (29 quick + 1 reaction). RU texts come from the established RU system
// translation (not draft). Grenades with no activation in lancer-data are
// Quick (siblings Pattern-A/B are Quick); //SCORPION is a Reaction (it
// has a trigger); Grapple Swing / Roland Chamber / Repulse-Attract are
// NOT actions (movement rider / passive rider / deploy mode) and stay
// text-only on the card.
(function(){
  const A = global.__x.ACTIONS_REF;
  const all = [...A.quick, ...A.reactions, ...A.protocols];
  const keys = all.map(a=>a.key);
  if (keys.length !== new Set(keys).size) throw new Error('FS: ACTIONS_REF keys must be unique');
  if (all.length !== 278) throw new Error('FS: ACTIONS_REF must hold 278 entries, got ' + all.length);
  const NEW_Q = ['smokegrenade','fraggrenade','dragdown','simulacrum','mesmerbeacon','diluvianark','chargestasisbolt','deactivatehyperdensearmor','deactivateretractableprofile','deactivatelboccloakingfield','activatemimicmesh','hurlintotheduat','guidetheflock','electropulse','spreadfocus','pinpointfocus','chainsofprometheus','excommunicate','predatorpreyconcepts','slavesystems','bendprobability','chargedstake','blinkshield','hardlightdefensesystem','thermalgrenade','flashgrenade','napalmgrenade','gravitygrenade','rollergrenade'];
  for (const k of NEW_Q) {
    const e = A.quick.find(q=>q.key===k);
    if (!e) throw new Error('FS: quick entry missing: ' + k);
    if (!e.ru || !e.grant || !e.grant.system) throw new Error('FS: entry must have a RU name and a system grant: ' + k);
    if (!e.tx_en || !e.tx_ru) throw new Error('FS: entry must have EN and RU text: ' + k);
  }
  for (const k of ['hurlintotheduat','guidetheflock','electropulse','spreadfocus','pinpointfocus']) {
    const e = A.quick.find(q=>q.key===k);
    if (!e.tx_en.startsWith('Quick Tech: ')) throw new Error('FS: ' + k + ' must carry the Quick Tech prefix (EN)');
    if (!e.tx_ru.startsWith('Быстрая техника: ')) throw new Error('FS: ' + k + ' must carry the Quick Tech prefix (RU)');
  }
  for (const k of ['chainsofprometheus','excommunicate','predatorpreyconcepts','slavesystems','bendprobability']) {
    const e = A.quick.find(q=>q.key===k);
    if (!e.tx_en.startsWith('Full Tech: ')) throw new Error('FS: ' + k + ' must carry the Full Tech prefix (EN)');
    if (!e.tx_ru.startsWith('Полная техника: ')) throw new Error('FS: ' + k + ' must carry the Full Tech prefix (RU)');
  }
  for (const k of ['chargedstake','blinkshield','hardlightdefensesystem']) {
    const e = A.quick.find(q=>q.key===k);
    if (!e.tx_en.startsWith('Full Action: ')) throw new Error('FS: ' + k + ' must carry the Full Action prefix (EN)');
    if (!e.tx_ru.startsWith('Полное действие: ')) throw new Error('FS: ' + k + ' must carry the Full Action prefix (RU)');
  }
  const sc = A.reactions.find(r=>r.key==='activatescorpion');
  if (!sc || sc.grant.system !== '//SCORPION V70.1') throw new Error('FS: Activate //SCORPION must be a reaction granted by //SCORPION V70.1');
  if (!sc.tr_ru || !sc.ef_ru || !sc.tr_en || !sc.ef_en) throw new Error('FS: //SCORPION must have trigger and effect in both languages');
  if (A.quick.some(q=>q.key==='activatescorpion')) throw new Error('FS: //SCORPION must not sit in the quick list');
  // A build holding all 26 granting systems shows all 30 entries.
  const sysNames = ['Pattern-A Smoke Charges','Pattern-B HEX Charges','Reinforced Cabling','ATHENA-Class NHP','Mesmer Charges','NOAH-Class NHP','Stasis Bolt','HyperDense Armor','Retractable Profile','LB/OC Cloaking Field','Mimic Mesh','OSIRIS-Class NHP','PUPPETMASTER','Tesseract','Aggressive System Sync','Law of Blades','SISYPHUS-Class NHP','Charged Stake','Blinkshield','Hardlight Defense System','BB Breach/Blast Charges','Flash Charges','HAVOK Charges','Grounding Charges','“Roller” Directed Payload Charges','//SCORPION V70.1'];
  const storeFS = {};
  storeFS['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems: sysNames.map(n=>({name:n, desc:'', charges:0})),
    statuses:[], settings:{}
  });
  const rFS = runEval(storeFS);
  const XFS = rFS.X;
  const myFS = rFS.elements['myActions'].innerHTML;
  const ruNames = ['Дымовая граната','Осколочная граната','Опрокинуть','Симулякр','Маяк-месмер','Потопный ковчег','Зарядить стазис-болт','Деактивировать сверхуплотнённую броню','Деактивировать складной профиль','Деактивировать маскировочное поле LB/OC','Активировать мимик-сеть','Низвергнуть в Дуат','Вести стаю','Электроимпульс','Рассеянный фокус','Точечный фокус','Цепи Прометея','Отлучение','Концепции хищника и добычи','Подчинённые системы','Искривление вероятности','Заряженный кол','Блинк-щит','Защитная система твёрдого света','Термограната','Вспышечная граната','Напалмовая граната','Гравитационная граната','Граната «Роллер»','Активация //SCORPION'];
  for (const nm of ruNames) {
    if (!myFS.includes(nm)) throw new Error('FS: My Actions must show ' + nm);
  }
  for (const k of [...NEW_Q, 'activatescorpion']) {
    const e = all.find(a=>a.key===k);
    if (!XFS.actionGranted(e)) throw new Error('FS: actionGranted must grant ' + k + ' to this build');
  }
  if (myFS.includes('Ответный огонь') || myFS.includes('Return Fire')) throw new Error('FS: Return Fire must NOT show without Gunslinger');
})();
// PHASE FT (v225): B2 unnamed activations — 28 system actions in ACTIONS_REF
// (all quick; entry name = system name, RU name from db.js nr). Explosive
// Vents is NOT an action: it triggers automatically whenever you clear all
// heat or take stress (book) — text stays on the card only.
(function(){
  const A = global.__x.ACTIONS_REF;
  const NEW_U = ['argonautshield','cablewinchsystem','whitewashsealantspray','acesostabilizer','hyperdensearmor','ferrouslash','magneticshield','trackingbug','stuncrown','javelinrockets','fadecloak','markerlight','lboccloakingfield','swarmbody','metahook','monitormodule','emppulse','interdictionfield','hunterlock','eyeofhorus','siegestabilizers','flaklauncher','externalammofeed','repulserfield','stasisgenerator','enclavepatternsupportshield','redundantsystemsupgrade','plasmagauntlet'];
  for (const k of NEW_U) {
    const e = A.quick.find(q=>q.key===k);
    if (!e) throw new Error('FT: quick entry missing: ' + k);
    if (!e.ru || !e.grant || !e.grant.system) throw new Error('FT: entry must have a RU name and a system grant: ' + k);
    if (!e.tx_en || !e.tx_ru) throw new Error('FT: entry must have EN and RU text: ' + k);
    if (e.name !== e.grant.system) throw new Error('FT: unnamed entry name must equal its system: ' + k);
  }
  for (const k of ['trackingbug','metahook']) {
    const e = A.quick.find(q=>q.key===k);
    if (!e.tx_en.startsWith('Quick Tech: ')) throw new Error('FT: ' + k + ' must carry the Quick Tech prefix (EN)');
    if (!e.tx_ru.startsWith('Быстрая техника: ')) throw new Error('FT: ' + k + ' must carry the Quick Tech prefix (RU)');
  }
  const ml = A.quick.find(q=>q.key==='markerlight');
  if (!ml.tx_en.startsWith('Full Tech: ')) throw new Error('FT: markerlight must carry the Full Tech prefix (EN)');
  if (!ml.tx_ru.startsWith('Полная техника: ')) throw new Error('FT: markerlight must carry the Full Tech prefix (RU)');
  if (A.quick.some(q=>q.key==='explosivevents')) throw new Error('FT: Explosive Vents must NOT be an action (it triggers automatically)');
  // A build holding all 28 granting systems shows all 28 entries.
  const sysNames = ['Argonaut Shield','Cable Winch System','Whitewash Sealant Spray','Aceso Stabilizer','HyperDense Armor','Ferrous Lash','Magnetic Shield','Tracking Bug','StunCrown','Javelin Rockets','FADE Cloak','Markerlight','LB/OC Cloaking Field','Swarm Body','Metahook','Monitor Module','EMP Pulse','Interdiction Field','Hunter Lock','Eye of HORUS','Siege Stabilizers','Flak Launcher','External Ammo Feed','Repulser Field','Stasis Generator','ENCLAVE-Pattern Support Shield','Redundant Systems Upgrade','Plasma Gauntlet'];
  const storeFT = {};
  storeFT['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}],
    systems: sysNames.map(n=>({name:n, desc:'', charges:0})),
    statuses:[], settings:{}
  });
  const rFT = runEval(storeFT);
  const XFT = rFT.X;
  const myFT = rFT.elements['myActions'].innerHTML;
  const ruNames = ['Щит «Аргонавт»','Система кабельной лебёдки','Герметик-спрей «Побелка»','Стабилизатор Ацесо','Сверхуплотнённая броня','Ферроплеть','Магнитный щит','Жучок слежения','Оглушающая корона','Ракеты «Дротик»','Плащ FADE','Целеуказатель','Маскировочное поле LB/OC','Роевое тело','Метахук','Модуль «Монитор»','ЭМИ-импульс','Поле перехвата','Охотничий захват','Око HORUS','Осадные стабилизаторы','Зенитная установка','Внешняя подача боеприпасов','Поле отталкивания','Стазис-генератор','Щит поддержки образца ENCLAVE','Улучшение резервных систем','Плазменная перчатка'];
  for (const nm of ruNames) {
    if (!myFT.includes(nm)) throw new Error('FT: My Actions must show ' + nm);
  }
  const all = [...A.quick, ...A.reactions, ...A.protocols];
  for (const k of NEW_U) {
    const e = all.find(a=>a.key===k);
    if (!XFT.actionGranted(e)) throw new Error('FT: actionGranted must grant ' + k + ' to this build');
  }
})();
// PHASE FU (v226): talent dice as chips, AI tag on the mech card.
// The die's rule text leaves the talent card (only the chip stays); the full
// text lives in the chip dialog. Leader II keeps its reaction sentence.
(function(){
  if (html.indexOf('"u259": {"ru": "Кости лидерства"') < 0 || html.indexOf('"u263": {"ru": "Кость потока"') < 0) throw new Error('FU: i18n u259-u263 (die names) must be in STR');
  const storeFU = {};
  storeFU['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[{name:'Leader', rank:3},{name:'Brawler', rank:3},{name:'Gunslinger', rank:3},{name:'Duelist', rank:3},{name:'Stormbringer', rank:3}],
    triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
  });
  const rFU = runEval(storeFU);
  const XFU = rFU.X;
  const talFU = rFU.elements['talents'].innerHTML;
  for (const nm of ['Кости лидерства','Кость драчуна','Кость стрелка','Кости мастера клинка','Кость потока']) {
    if (!talFU.includes(nm)) throw new Error('FU: talent list must show the ' + nm + ' chip');
  }
  if (!talFU.includes('6 <small>/ 6</small>')) throw new Error('FU: Leader III chip must read 6 / 6');
  if (!talFU.includes('0 <small>/ 3</small>')) throw new Error('FU: Duelist chip must read 0 / 3');
  if ((talFU.split('<span class="val">6</span>').length - 1) !== 3) throw new Error('FU: Brawler, Gunslinger and Stormbringer chips must read 6');
  for (const gone of ['нокаутирующий удар','массивную атаку','Парирование','бронебойность','Союзники, у которых есть ваши кости лидерства','Получить 6 костей лидерства']) {
    if (talFU.includes(gone)) throw new Error('FU: die rule text must leave the talent card: ' + gone);
  }
  if (!talFU.includes('отдавать приказ реакцией')) throw new Error('FU: Leader II must keep its reaction sentence on the card');
  const rdsL = XFU.talentRankDesc({name:'Leader', rank:3});
  if (rdsL.length !== 1 || rdsL[0].k !== 1) throw new Error('FU: Leader III must show only the rank-II entry (numeral II), got ' + JSON.stringify(rdsL.map(r=>r.k)));
  // Stepper: pools clamp 0..max, value dice clamp 1..6.
  const SFU = XFU.getS();
  XFU.stepTalentDice(0,-1);
  if (XFU.diceFor(SFU.talents[0]).val !== 5) throw new Error('FU: Leader step -1 must give 5');
  for (let k=0;k<7;k++) XFU.stepTalentDice(0,-1);
  if (XFU.diceFor(SFU.talents[0]).val !== 0) throw new Error('FU: Leader pool must clamp at 0');
  XFU.stepTalentDice(0,1);
  if (XFU.diceFor(SFU.talents[0]).val !== 1) throw new Error('FU: Leader step +1 from 0 must give 1');
  XFU.stepTalentDice(1,-1);
  if (XFU.diceFor(SFU.talents[1]).val !== 5) throw new Error('FU: Brawler step -1 must give 5');
  for (let k=0;k<7;k++) XFU.stepTalentDice(1,-1);
  if (XFU.diceFor(SFU.talents[1]).val !== 1) throw new Error('FU: Brawler value must clamp at 1');
  XFU.stepTalentDice(3,1); XFU.stepTalentDice(3,1); XFU.stepTalentDice(3,1); XFU.stepTalentDice(3,1);
  if (XFU.diceFor(SFU.talents[3]).val !== 3) throw new Error('FU: Duelist pool must clamp at 3');
  // Full repair resets the dice: Leader to max, value dice to 6, Duelist to 0.
  XFU.fullRepair();
  if (XFU.diceFor(SFU.talents[0]).val !== 6) throw new Error('FU: fullRepair must restore Leader dice to 6');
  if (XFU.diceFor(SFU.talents[1]).val !== 6) throw new Error('FU: fullRepair must reset the Brawler die to 6');
  if (XFU.diceFor(SFU.talents[2]).val !== 6) throw new Error('FU: fullRepair must reset the Gunslinger die to 6');
  if (XFU.diceFor(SFU.talents[3]).val !== 0) throw new Error('FU: fullRepair must clear Blademaster dice to 0');
  if (XFU.diceFor(SFU.talents[4]).val !== 6) throw new Error('FU: fullRepair must reset the Torrent die to 6');
  // The chip dialog carries the full die rules.
  const rFU2 = runEval(storeFU);
  rFU2.X.showDiceDlg(1);
  if (!rFU2.elements['refDlgBody'].innerHTML.includes('нокаутирующий удар')) throw new Error('FU: the Brawler chip dialog must hold the full die rules');
  if (!rFU2.elements['refDlgName'].textContent.includes('Кость драчуна')) throw new Error('FU: the Brawler chip dialog must be titled Кость драчуна');
  // Lower ranks: Leader I shows 3 / 3 and no rank-I text; Brawler II has no chip.
  const storeFU2 = {};
  storeFU2['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[{name:'Leader', rank:1},{name:'Duelist', rank:2},{name:'Brawler', rank:2}],
    triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
  });
  const rFU3 = runEval(storeFU2);
  const talFU3 = rFU3.elements['talents'].innerHTML;
  if (!talFU3.includes('3 <small>/ 3</small>')) throw new Error('FU: Leader I chip must read 3 / 3');
  if (talFU3.includes('Получить 3 кости лидерства, d6')) throw new Error('FU: Leader I rule text must leave the card');
  if (talFU3.includes('Парирование')) throw new Error('FU: Duelist II rule text must leave the card');
  if ((talFU3.split('onclick="showDiceDlg(').length - 1) !== 2) throw new Error('FU: only Leader I and Duelist II must show dice chips');
  if (rFU3.X.diceFor({name:'Brawler', rank:2}) !== null) throw new Error('FU: Brawler below rank III must have no die');
  // AI tag on the mech card: shown when an AI system is installed, red with a
  // count when more than one AI counts; Enlightenment does not count.
  function aiStore(sysNames){
    const st = {};
    st['lancer-tracker-v1'] = JSON.stringify({ pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
      mech:{frame:'Everest'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}],
      systems: sysNames.map(n=>({name:n, desc:'', charges:0})), statuses:[], settings:{} });
    return st;
  }
  const ai0 = runEval(aiStore([]));
  if (ai0.elements['mechAiTag'].innerHTML !== '') throw new Error('FU: no AI system must mean no AI chip');
  const ai1 = runEval(aiStore(['ATHENA-Class NHP']));
  if (!ai1.elements['mechAiTag'].innerHTML.includes('ИИ')) throw new Error('FU: one AI system must show the AI chip');
  if (ai1.elements['mechAiTag'].innerHTML.includes('warn')) throw new Error('FU: one AI system must not warn');
  if (ai1.X.mechAi().count !== 1) throw new Error('FU: mechAi count must be 1 for ATHENA');
  const ai2 = runEval(aiStore(['ATHENA-Class NHP','OSIRIS-Class NHP']));
  if (!ai2.elements['mechAiTag'].innerHTML.includes('×2')) throw new Error('FU: two AI systems must show ×2');
  if (!ai2.elements['mechAiTag'].innerHTML.includes('warn')) throw new Error('FU: two AI systems must warn (one AI at a time)');
  const ai3 = runEval(aiStore(['ATHENA-Class NHP','Enlightenment-Class NHP']));
  if (ai3.elements['mechAiTag'].innerHTML.includes('warn')) throw new Error('FU: Enlightenment must not count towards the AI limit');
  if (ai3.X.mechAi().count !== 1 || ai3.X.mechAi().list.length !== 2) throw new Error('FU: ATHENA + Enlightenment must count 1 of 2 AI systems');
  const ai4 = runEval(aiStore(['COMP/CON-Class Assistant Unit']));
  if (!ai4.elements['mechAiTag'].innerHTML.includes('ИИ')) throw new Error('FU: the COMP/CON assistant must show the AI chip');
})();
// PHASE FV (v227, reworked in v228): dice chips in the talent search. The die
// rule text leaves the search result; the chip sits on its own rank's line
// (all ranks stay visible) and opens the full rules.
(function(){
  if (!html.includes('talentRankDisplay({ name: t.n, rank: (d.r||[]).length })')) throw new Error('FV: showTalentResults must reuse the talentRankDisplay filter');
  const rFV = runEval({});
  const XFV = rFV.X;
  const leaderIdx = rFV.DB.talents.findIndex(t=>t.n==='Leader');
  XFV.showTalentResults('leader');
  const resFV = rFV.elements['talentResults'].innerHTML;
  if (!resFV.includes('Кости лидерства')) throw new Error('FV: the Leader search result must show the dice chip');
  if (resFV.includes('Получить 3 кости лидерства')) throw new Error('FV: the Leader rank-I die text must leave the search result');
  if (resFV.includes('Получить 6 костей лидерства')) throw new Error('FV: the Leader rank-III die text must leave the search result');
  XFV.openSearchDesc('tal:' + leaderIdx);
  XFV.showTalentResults('leader');
  const resFV2 = rFV.elements['talentResults'].innerHTML;
  if (!resFV2.includes('showDiceDlgByIndex(')) throw new Error('FV: the expanded Leader result must show the dice chip button');
  if (resFV2.includes('Получить 3 кости лидерства')) throw new Error('FV: the expanded Leader result must not show the rank-I die text');
  if (!resFV2.includes('отдавать приказ реакцией')) throw new Error('FV: the expanded Leader result must show the rank-II sentence');
  XFV.showDiceDlgByIndex(leaderIdx);
  if (!rFV.elements['refDlgBody'].innerHTML.includes('кости лидерства, d6')) throw new Error('FV: the search chip dialog must hold the full die rules');
  if (rFV.elements['refDlgName'].textContent !== 'Кости лидерства') throw new Error('FV: the search chip dialog must be titled Кости лидерства');
  const brawlerIdx = rFV.DB.talents.findIndex(t=>t.n==='Brawler');
  XFV.showTalentResults('brawler');
  XFV.openSearchDesc('tal:' + brawlerIdx);
  XFV.showTalentResults('brawler');
  const resB = rFV.elements['talentResults'].innerHTML;
  if (!resB.includes('Кость драчуна')) throw new Error('FV: the Brawler search result must show the dice chip');
  if (resB.includes('нокаутирующий удар')) throw new Error('FV: the Brawler die text must leave the search result');
  XFV.showTalentResults('technophile');
  const resT = rFV.elements['talentResults'].innerHTML;
  if (resT.includes('showDiceDlgByIndex(')) throw new Error('FV: a talent without a die must not show a dice chip');
})();
// PHASE FW (v228): every rank stays visible in the search result, with the
// dice chip on its own rank's line — so it is clear what each level adds.
(function(){
  const rFW = runEval({});
  const XFW = rFW.X;
  function expandRow(query, idx){
    XFW.showTalentResults(query);
    XFW.openSearchDesc('tal:' + idx);
    XFW.showTalentResults(query);
  }
  function rowHtml(name){
    const parts = rFW.elements['talentResults'].innerHTML.split('class="dbrow"');
    const row = parts.find(p=>p.includes('<b>' + name + '</b>'));
    if (!row) throw new Error('FW: no ' + name + ' row in the search results');
    return row;
  }
  const leaderIdx = rFW.DB.talents.findIndex(t=>t.n==='Leader');
  expandRow('leader', leaderIdx);
  const lead = rowHtml('Лидер');
  for (const rn of ['I. Полевой командир', 'II. Открытые каналы', 'III. Вдохновляющее присутствие']) {
    if (!lead.includes(rn)) throw new Error('FW: the Leader result must show ' + rn);
  }
  if ((lead.split('showDiceDlgByIndex(').length - 1) !== 3) throw new Error('FW: the Leader result must show the dice chip on all three ranks');
  const duelistIdx = rFW.DB.talents.findIndex(t=>t.n==='Duelist');
  expandRow('duelist', duelistIdx);
  const duel = rowHtml('Дуэлянт');
  for (const rn of ['I. Партизан', 'II. Мастер клинка', 'III. Неудержимый']) {
    if (!duel.includes(rn)) throw new Error('FW: the Duelist result must show ' + rn);
  }
  if ((duel.split('showDiceDlgByIndex(').length - 1) !== 2) throw new Error('FW: the Duelist result must show the dice chip on ranks II and III');
  if (duel.includes('Парирование')) throw new Error('FW: the Duelist die text must leave the search result');
  const brawlerIdx = rFW.DB.talents.findIndex(t=>t.n==='Brawler');
  expandRow('brawler', brawlerIdx);
  const brawl = rowHtml('Драчун');
  for (const rn of ['I. Захват и удержание', 'II. Кувалда', 'III. Нокаутирующий удар']) {
    if (!brawl.includes(rn)) throw new Error('FW: the Brawler result must show ' + rn);
  }
  if ((brawl.split('showDiceDlgByIndex(').length - 1) !== 1) throw new Error('FW: the Brawler result must show the dice chip on rank III only');
  if (brawl.includes('начиная с 6')) throw new Error('FW: the Brawler die text must leave the search result');
})();
// PHASE FX (v229): No Room for a Wallflower Act 1 — 5 frames, Empath, 11 systems,
// 6 weapons, 11 new actions in My Actions; variant frames share their base
// frame's license; exotics are available without a license; Plasma Talons is
// the Enkidu's integrated weapon (lic '', like Latch Drone); Plasma Maul
// Overkill is 1 (v217 rule: every {VAL} tag needs a value).
(function(){
  const { X, S, DB, elements } = runEval({});
  if (Object.keys(DB.frames).length !== 55) throw new Error('FX: DB must hold 55 frames');
  if (DB.systems.length !== 183) throw new Error('FX: DB must hold 183 systems');
  if (DB.weapons.length !== 121) throw new Error('FX: DB must hold 121 weapons');
  if (DB.talents.length !== 40) throw new Error('FX: DB must hold 40 talents');
  // Sagarmatha — GMS LL0, HP 8 (the .lcp corrects the earlier COMP/CON figure of 10)
  const sag = DB.frames['Sagarmatha'];
  if (!sag) throw new Error('FX: Sagarmatha must be in the DB');
  if (sag.ll !== 0 || sag.lic !== 'GMS') throw new Error('FX: Sagarmatha must be a GMS LL0 frame');
  if (sag.s.hp !== 8 || sag.s.sensor_range !== 10 || sag.s.sp !== 6) throw new Error('FX: Sagarmatha stats must be HP 8, Sensors 10, SP 6');
  if (sag.m.join(',') !== 'Main,Flex,Heavy') throw new Error('FX: Sagarmatha mounts must be Main + Flex + Heavy');
  if (sag.c !== 'Rallying Cry') throw new Error('FX: Sagarmatha Core Power must be Rallying Cry');
  if (!sag.t.includes('Guardian') || !sag.t.includes('Heroism')) throw new Error('FX: Sagarmatha traits must include Guardian and Heroism');
  if (!X.frameAvailable('Sagarmatha')) throw new Error('FX: Sagarmatha must be available with the license filter ON');
  // Kidd — own license, LL2
  const kid = DB.frames['Kidd'];
  if (!kid || kid.lic !== 'Kidd' || kid.ll !== 2) throw new Error('FX: Kidd must be an IPS-N LL2 frame on its own license');
  if (kid.s.hp !== 6 || kid.s.edef !== 12) throw new Error('FX: Kidd stats must be HP 6, E-Defense 12');
  if (!kid.cd.includes('Skull and Bones') || !kid.cd.includes('Jolly Roger')) throw new Error('FX: Kidd Core Power must have the Skull and Bones active and the Jolly Roger passive');
  if (X.frameAvailable('Kidd')) throw new Error('FX: Kidd must NOT be available without its license');
  // variant frames — gated by the BASE license (frameAvailable fix, v229)
  const enk = DB.frames['Enkidu'];
  if (!enk || enk.lic !== 'Tokugawa' || enk.ll !== 2) throw new Error('FX: Enkidu must be a Tokugawa LL2 variant');
  if (X.frameAvailable('Enkidu')) throw new Error('FX: Enkidu must NOT be available without the Tokugawa license');
  const wk = DB.frames['“Worldkiller” Genghis Mk I'];
  if (!wk || wk.lic !== 'Genghis') throw new Error('FX: Worldkiller must be a Genghis variant');
  const rg = DB.frames['Swallowtail (Ranger Variant)'];
  if (!rg || rg.lic !== 'Swallowtail') throw new Error('FX: Ranger Variant must be a Swallowtail variant');
  S.pilot.licenses = [{name:'Tokugawa', rank:2}];
  if (!X.frameAvailable('Enkidu')) throw new Error('FX: Enkidu must be available with Tokugawa II');
  if (!X.frameAvailable('Tokugawa')) throw new Error('FX: Tokugawa itself must stay available with Tokugawa II');
  S.pilot.licenses = [{name:'Kidd', rank:2}];
  if (!X.frameAvailable('Kidd')) throw new Error('FX: Kidd must be available with its own license at II');
  S.pilot.licenses = [];
  // exotics — available without any license, labelled Exotic
  const cyn = DB.systems.find(s=>s.n==='Cynosure');
  if (!cyn || cyn.lic !== 'GMS' || cyn.lab !== 'Exotic · 2 SP') throw new Error('FX: Cynosure must be exotic (lic GMS, label Exotic)');
  if (!X.itemAvailable(cyn)) throw new Error('FX: Cynosure must be available with the license filter ON');
  const pm = DB.weapons.find(w=>w.n==='Plasma Maul');
  if (!pm || pm.lic !== 'GMS') throw new Error('FX: Plasma Maul must be exotic');
  if (JSON.stringify(pm.tg.find(t=>t[0]==='tg_overkill')) !== '["tg_overkill",1]') throw new Error('FX: Plasma Maul Overkill must be 1 (v217 rule)');
  if (!X.itemAvailable(pm)) throw new Error('FX: Plasma Maul must be available with the license filter ON');
  // Enkidu — Plasma Talons is its integrated weapon (lic '', like Latch Drone)
  if (!enk.iw || !enk.iw.includes('Plasma Talons')) throw new Error('FX: Enkidu must have Plasma Talons as its integrated weapon');
  const pt = DB.weapons.find(w=>w.n==='Plasma Talons');
  if (!pt || pt.lic !== '') throw new Error('FX: Plasma Talons must be an integrated weapon (lic empty)');
  S.mech.frame = 'Enkidu';
  X.applyFrame('Enkidu');
  const im = S.mounts.find(m=>m.type==='Integrated');
  if (!im || !im.weapons.some(w=>w.name==='Plasma Talons')) throw new Error('FX: applying Enkidu must add Plasma Talons on an Integrated mount');
  // Kidd license content
  const peb = DB.systems.find(s=>s.n==='PEBCAC');
  if (!peb || peb.lic !== 'Kidd' || peb.ll !== 1) throw new Error('FX: PEBCAC must be Kidd LL1');
  const bl = DB.weapons.find(w=>w.n==='Blackspot Targeting Laser');
  if (!bl || bl.lic !== 'Kidd' || bl.ll !== 1) throw new Error('FX: Blackspot Targeting Laser must be Kidd LL1');
  // Empath + its actions in My Actions
  const emp = DB.talents.find(t=>t.n==='Empath');
  if (!emp || emp.r.length !== 3 || emp.r[0] !== 'Sympathetic Precognition') throw new Error('FX: Empath must have 3 ranks starting with Sympathetic Precognition');
  const AR = X.ACTIONS_REF;
  for (const k of ['pebcac','fabi','snapdragon','cynosurecelestialordering','cynosureunblinkingpursuit','opportunityknock','carapacecladding','fragmentwhisperofcascade','fragmentrazorcalledqualia','empathsharedsubjectivity']) {
    if (!AR.quick.some(a=>a.key===k)) throw new Error('FX: ACTIONS_REF.quick must have ' + k);
  }
  if (!AR.reactions.some(a=>a.key==='sympatheticprecognition')) throw new Error('FX: ACTIONS_REF.reactions must have sympatheticprecognition');
  // grants: PEBCAC only with the system, Empath reaction only with the talent at rank I
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0}, mech:{frame:'Everest'}, talents:[{name:'Empath', rank:1}], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[{name:'PEBCAC'}], statuses:[], settings:{}});
  const r2 = runEval(store);
  const sp = r2.X.ACTIONS_REF.reactions.find(a=>a.key==='sympatheticprecognition');
  if (!r2.X.actionGranted(sp)) throw new Error('FX: Empath rank I must grant Sympathetic Precognition');
  const pb = r2.X.ACTIONS_REF.quick.find(a=>a.key==='pebcac');
  if (!r2.X.actionGranted(pb)) throw new Error('FX: owning PEBCAC must grant its quick action');
  const store2 = {};
  store2['lancer-tracker-v1'] = JSON.stringify({pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0}, mech:{frame:'Everest'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}});
  const r3 = runEval(store2);
  if (r3.X.actionGranted(r3.X.ACTIONS_REF.reactions.find(a=>a.key==='sympatheticprecognition'))) throw new Error('FX: without Empath the reaction must NOT be granted');
  if (r3.X.actionGranted(r3.X.ACTIONS_REF.quick.find(a=>a.key==='pebcac'))) throw new Error('FX: without PEBCAC the action must NOT be granted');
})();
// PHASE FZ (v230): вайб-описания лицензий — вместо считалки рангов;
// поиск лицензий и фреймов ищет по вайб-тексту; в поиске фреймов вместо
// названия ядра — описание фрейма из вайба его лицензии.
// (Поля поиска в списках Правил — ОТЛОЖЕНО 16.11: не делать пока;
// вместо этого позже подумать над глобальным поиском.)
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  if (Object.keys(X.LICENSE_VIBE).length !== 38) throw new Error('FZ: LICENSE_VIBE must hold 38 licenses');
  for (const l of lics){
    const v = X.LICENSE_VIBE[l.name];
    // v245: frame may be empty (Genghis, Hydra, Raleigh — the role already says it)
    // v246: weapons/systems are short tag lists; the 7 licenses with no weapon/system
    // grants have empty weapons/systems (their row shows only the role + frame line)
    const hasW = [1, 2, 3].some(r=>(l.ranks[r] || []).some(g=>g.kind === 'weapon'));
    const hasS = [1, 2, 3].some(r=>(l.ranks[r] || []).some(g=>g.kind === 'system'));
    if (!v || !v.role) throw new Error('FZ: license ' + l.name + ' must have a vibe role');
    if (hasW && !v.weapons) throw new Error('FZ: license ' + l.name + ' must have weapon tags');
    if (hasS && !v.systems) throw new Error('FZ: license ' + l.name + ' must have system tags');
    if (!hasW && v.weapons) throw new Error('FZ: license ' + l.name + ' has no weapon grants, its weapon tags must be empty');
    if (!hasS && v.systems) throw new Error('FZ: license ' + l.name + ' has no system grants, its system tags must be empty');
  }
  // v245: ровно три лицензии без тега фрейма (роль уже говорит)
  for (const n of ['Genghis','Hydra','Raleigh']) if (X.LICENSE_VIBE[n].frame !== '') throw new Error('FZ: ' + n + ' must have an empty frame tag (v245)');
  // поиск «дрон» — по вайб-тексту
  const droneLics = lics.filter(l=>X.licenseMatches(l, 'дрон')).map(l=>l.name);
  for (const n of ['Kidd','Hydra','Lancaster','Balor']) if (!droneLics.includes(n)) throw new Error('FZ: searching «дрон» must find ' + n);
  for (const n of ['Death’s Head','Napoleon','Sherman']) if (droneLics.includes(n)) throw new Error('FZ: searching «дрон» must not find ' + n);
  // список лицензий в поиске показывает вайб, а не считалку рангов
  X.showLicenseResults('дрон', elements['licenseResults']);
  const licHtml = elements['licenseResults'].innerHTML;
  if (!licHtml.includes('HORUS: Гидра')) throw new Error('FZ: license search for «дрон» must find the Hydra license (v245 — via its role in the data)');
  if (!licHtml.includes('<b>Фрейм:</b> Гидра — Штурмовик-Контролер, Дроны, Средняя дистанция')) throw new Error('FZ: license search must show the Hydra frame line with its role (v253 — tagless frame shows its role)');
  if (licHtml.includes('Ранг II:')) throw new Error('FZ: license search must not show the old rank summary');
  if (licHtml.includes('Death’s Head')) throw new Error('FZ: license search for «дрон» must not list Death’s Head');
  // поиск фреймов: «дрон» находит Гидру по вайбу её лицензии
  if (!X.frameMatches('Hydra', 'дрон')) throw new Error('FZ: frame search for «дрон» must match Hydra via its license vibe');
  if (X.frameMatches('Death’s Head', 'дрон')) throw new Error('FZ: frame search for «дрон» must not match Death’s Head');
  // в результатах поиска фреймов — описание фрейма, а не название ядра
  // (фильтр лицензий выключен — иначе Гидра без лицензии не показывается)
  X.toggleLicenseFilter(false);
  X.showFrameResults('гидра', elements['frameResults']);
  const frHtml = elements['frameResults'].innerHTML;
  if (!frHtml.includes('Штурмовик-Контролер, Дроны, Средняя дистанция')) throw new Error('FZ: frame search must show the Hydra role (v245 — frame tag is empty, role carries «дроны»)');
  if (frHtml.includes('Дезартикуляция OROCHI')) throw new Error('FZ: frame search must not show the Core Power name');
  // GMS-фрейм без лицензии — только роль, название ядра из строки убрано (v248)
  X.showFrameResults('эверест', elements['frameResults']);
  const evFrHtml = elements['frameResults'].innerHTML;
  if (!evFrHtml.includes('LL0 Универсал')) throw new Error('FZ: a GMS frame search row must show its role label (v248)');
  if (evFrHtml.includes('Гиперспектральный инжектор топлива') || evFrHtml.includes('Hyperspec Fuel Injector')) throw new Error('FZ: a GMS frame search row must not show its Core Power name (v248 — second line removed)');
  // строка лицензии — полный вайб (Фрейм/Оружие/Системы)
  // (v238: из карточки полный вайб убран, он живёт только в строке)
  const minRow = X.licenseRowInfoHtml(X.licenseData().find(l=>l.name === 'Minotaur'));
  if (!minRow.includes('Фрейм 1:') || !minRow.includes('Фрейм 2:') || !minRow.includes('Оружие и системы:')) throw new Error('FZ: the license row must show the new format (v246: Фрейм 1/2, Оружие и системы)');
  if (!minRow.includes('Стена')) throw new Error('FZ: the license row must show the Minotaur short tag (v245)');
})();
// PHASE GA (v231): « · LL2» убран везде; «страйкер» → «штурмовик»;
// имя лицензии — «КОРП: Имя»; строка лицензии — полный вайб-текст
// (v250: роль лицензии из отображения убрана полностью — в строках
// лицензий роли нет вообще, только теги фреймов);
// строки фреймов — только имя + описание фрейма.
(function(){
  const { X, S, DB, elements } = runEval({});
  // frameLabel без LL
  if (X.frameLabel(DB.frames['Blackbeard']) !== 'IPS-N · Штурмовик') throw new Error('GA: frameLabel must not include the LL suffix');
  if (X.frameLabel(DB.frames['Everest']) !== 'GMS · Универсал') throw new Error('GA: frameLabel of a GMS frame must be corp + role, no LL suffix');
  // «страйкер» нигде в вайбе
  for (const [k, v] of Object.entries(X.LICENSE_VIBE)){
    if (/страйкер/i.test(v.role + v.frame + v.weapons + v.systems)) throw new Error('GA: LICENSE_VIBE must not contain «страйкер» (' + k + ')');
  }
  if (!X.LICENSE_VIBE['Vlad'].role.includes('штурмовик')) throw new Error('GA: the Vlad role must say «штурмовик»');
  // имя лицензии — «КОРП: Имя»
  const lics = X.licenseData();
  const vlad = lics.find(l=>l.name === 'Vlad');
  if (X.licenseDispName(vlad) !== 'IPS-N: Влад') throw new Error('GA: the license display name must be «IPS-N: Влад»');
  const geng = lics.find(l=>l.name === 'Genghis');
  if (X.licenseDispName(geng) !== 'HA: Чингис') throw new Error('GA: a two-frame license must show «HA: Чингис» (v253 — base frame Russian name)');
  // поиск лицензий: полный текст в строке
  X.showLicenseResults('влад', elements['licenseResults']);
  const licHtml = elements['licenseResults'].innerHTML;
  if (!licHtml.includes('IPS-N: Влад')) throw new Error('GA: license search must show «IPS-N: Влад»');
  if (licHtml.includes('<span>Контролер-Штурмовик, Ловчий, Ближний бой</span>') || licHtml.includes('<p>Контролер-Штурмовик, Ловчий, Ближний бой')) throw new Error('GA: license search must not show the role as a separate line (v253 — the role lives inside the frame line only)');
  if (!licHtml.includes('<b>Фрейм:</b> Влад — Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GA: license search must show the frame line with role + tags (v253)');
  if (!licHtml.includes('Фрейм:') || !licHtml.includes('Оружие и системы:')) throw new Error('GA: license search must show the new format (v246: Фрейм, Оружие и системы)');
  if (!licHtml.includes('гвоздемёт')) throw new Error('GA: license search must show the Vlad weapons tag (v246)');
  if (licHtml.includes('LL2') || licHtml.includes('IPS-N · Контролёр')) throw new Error('GA: license search must not show the old corp/role/LL line');
  // поиск фреймов: только имя + описание фрейма
  X.toggleLicenseFilter(false);
  X.showFrameResults('влад', elements['frameResults']);
  const frHtml = elements['frameResults'].innerHTML;
  if (!frHtml.includes('Влад')) throw new Error('GA: frame search must show the frame name');
  if (!frHtml.includes('Обездвиживание')) throw new Error('GA: frame search must show the frame description');
  if (frHtml.includes('IPS-N ·')) throw new Error('GA: frame search must not show the corp/role line');
  if (frHtml.includes('гвоздомёт')) throw new Error('GA: frame search must show ONLY the frame description, not weapons/systems');
})();
// PHASE GB (v232, v284): поиск показывает: лицензии — имя + полный текст
// (v253: в строках фреймов роль+теги), фреймы — одна строка роль + теги (v248);
// карточки — лицензия без строки роли (v250), фрейм — та же строка, что в списке (v248).
// (v284: списки в Правилах заменены поиском, поэтому «поиск и Правила — одинаково»
// теперь проверяется только поиском.)
(function(){
  const { X, S, DB, elements } = runEval({});
  // заглавные: роль и описание
  if (X.capRole('контролер-штурмовик, ловчий, ближний бой') !== 'Контролер-Штурмовик, Ловчий, Ближний бой') throw new Error('GB: capRole must capitalize each role part');
  if (X.capRole('штурмовик/танк, ближний бой') !== 'Штурмовик/Танк, Ближний бой') throw new Error('GB: capRole must capitalize after the slash too');
  if (X.capFirst('когда ты обездвиживаешь врага') !== 'Когда ты обездвиживаешь врага') throw new Error('GB: capFirst must capitalize the first letter');
  // лицензии: поиск — полный текст
  X.showLicenseResults('влад', elements['licenseResults']);
  const licSearch = elements['licenseResults'].innerHTML;
  for (const [html, where] of [[licSearch, 'license search']]){
    if (!html.includes('IPS-N: Влад')) throw new Error('GB: the ' + where + ' must show «IPS-N: Влад»');
    if (html.includes('<span>Контролер-Штурмовик, Ловчий, Ближний бой</span>') || html.includes('<p>Контролер-Штурмовик, Ловчий, Ближний бой')) throw new Error('GB: the ' + where + ' must not show the role as a separate line (v253 — the role lives inside the frame line only)');
    if (!html.includes('<b>Фрейм:</b> Влад — Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GB: the ' + where + ' must show the frame line with role + tags (v253)');
    if (!html.includes('Фрейм:') || !html.includes('Оружие и системы:')) throw new Error('GB: the ' + where + ' must show the new format (v246: Фрейм, Оружие и системы)');
    if (!html.includes('гвоздемёт')) throw new Error('GB: the ' + where + ' must show the Vlad weapons tag (v246)');
    if (!html.includes('Обездвиживание')) throw new Error('GB: the ' + where + ' must show the capitalized frame text');
  }
  // фреймы: поиск — только описание фрейма
  X.toggleLicenseFilter(false);
  X.showFrameResults('влад', elements['frameResults']);
  const frSearch = elements['frameResults'].innerHTML;
  for (const [html, where] of [[frSearch, 'frame search']]){
    if (!html.includes('Влад')) throw new Error('GB: the ' + where + ' must show the frame name');
    if (!html.includes('Обездвиживание')) throw new Error('GB: the ' + where + ' must show the frame description');
    if (html.includes('Гвоздомёт')) throw new Error('GB: the ' + where + ' must show ONLY the frame description, not weapons/systems');
  }
  // карточки — у лицензии строки роли больше нет (v250), у фрейма — та же
  // строка, что в списке (v248); полный вайб из карточек убран (v238/v244)
  const licDet = X.licenseDetailHtml('Vlad');
  if (licDet.includes('Контролер-Штурмовик, Ловчий, Ближний бой')) throw new Error('GB: the license detail must not show the role (v250 — role removed from license display)');
  if (licDet.includes('Оружие и системы:')) throw new Error('GB: the license detail must not show the license row format (v238 — vibe lives only in the row)');
  if (licDet.includes('IPS-N · Контролёр')) throw new Error('GB: the license detail must not show the old corp/role line');
  const frDet = X.frameDetailHtml('Vlad');
  if (!frDet.includes('Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GB: the frame detail must show the same merged line as the row (v248 — role + tags)');
  if (frDet.includes('IPS-N · Контролёр')) throw new Error('GB: the frame detail must not show the old corp/role line');
  if (frDet.includes('Гвоздомёт')) throw new Error('GB: the frame detail must not show weapons/systems text');
})();
// PHASE GC (v233): лейблы вайба — инлайн (не своей строкой), волосяные
// разделители между блоками; сортировка списков — Корпорация → Дистанция
// боя → Название. (v285: в строках лицензий/фреймов кнопок больше нет.)
(function(){
  const { X, S, DB, elements } = runEval({});
  // CSS: только имя — блок (.dbinfo > b), разделители .vibe-lines
  if (!html.includes('.dbinfo > b { display:block;')) throw new Error('GC: only the direct-child name <b> may be block-level (vibe labels must stay inline)');
  if (!html.includes('.dbrow { display:flex; gap:8px; align-items:flex-start;')) throw new Error('GC: .dbrow must align buttons to the top');
  // v247: волосяные линии в строке лицензии убраны — строка использует
  // .lic-vibe (без border-top); класс .vibe-lines оставлен в CSS, не удалять.
  if (!html.includes('.lic-vibe p {')) throw new Error('GC: the license row must use .lic-vibe (v247 — no hairlines)');
  if (html.includes('.lic-vibe p { margin:6px 0 0; border-top')) throw new Error('GC: .lic-vibe must not have hairline dividers (v247)');
  // v249: dim перенесён со строки роли (удалена) на описание лицензии
  if (!html.includes('.lic-vibe { margin:10px 0 0; font-size:12px; color:var(--dim); }')) throw new Error('GC: .lic-vibe must be dim (v249)');
  // лейбл инлайн с текстом: «Фрейм: Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант» в одной строке (v253 — роль+теги)
  // (v238: вайб-текст живёт только в строке, из карточки он убран)
  const balorLic = X.licenseData().find(l=>l.name === 'Balor');
  const balorRow = X.licenseRowInfoHtml(balorLic);
  // v251: Balor is a two-frame license now (Hecatoncheires is its variant)
  if (!balorRow.includes('<b>Фрейм 1:</b> Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант') || !balorRow.includes('<b>Фрейм 2:</b> Гекатонхейр — Штурмовик, Контролер, Средняя дистанция, Дроны, Маленький')) throw new Error('GC: the vibe label must be inline with its text (v253 — Balor + Hecatoncheires, role+tags)');
  if (balorRow.includes('class="vibe-lines"')) throw new Error('GC: the license row must not use .vibe-lines (v247 — hairlines removed)');
  // ранги дистанции
  if (X.vibeDistRank('штурмовик/танк, ближний бой') !== 0) throw new Error('GC: «ближний бой» must rank 0');
  if (X.vibeDistRank('саппорт-разведчик, дебафер, дальняя дистанция') !== 3) throw new Error('GC: «дальняя дистанция» must rank 3');
  if (X.vibeDistRank('штурмовик-артиллерия, лазерщик, средняя-дальняя дистанция') !== 2) throw new Error('GC: «средняя-дальняя дистанция» must rank 2');
  if (X.vibeDistRank('саппорт') !== 4) throw new Error('GC: a role without a distance must rank last');
  // сортировка лицензий: сначала корпорация
  const lics = X.licenseData();
  const corps = lics.map(l=>l.src);
  const sortedCorps = [...corps].sort((a,b)=>a.localeCompare(b));
  if (corps.join() !== sortedCorps.join()) throw new Error('GC: licenses must be sorted by corporation first');
  // внутри корпорации — по дистанции
  const horus = lics.filter(l=>l.src === 'HORUS');
  const dists = horus.map(l=>X.vibeDistRank((X.LICENSE_VIBE[l.name]||{}).role));
  const sortedDists = [...dists].sort((a,b)=>a-b);
  if (dists.join() !== sortedDists.join()) throw new Error('GC: licenses within a corporation must be sorted by combat distance');
  // внутри корпорации + дистанции — по названию
  const horusClose = horus.filter(l=>X.vibeDistRank((X.LICENSE_VIBE[l.name]||{}).role) === 0);
  const names = horusClose.map(l=>X.licenseDispName(l));
  const sortedNames = [...names].sort((a,b)=>a.localeCompare(b));
  if (names.join() !== sortedNames.join()) throw new Error('GC: licenses within a corporation+distance must be sorted by name, got ' + names.join(' | '));
  // сортировка фреймов: GMS первым; внутри GMS — по названию (Сагарматха, Чомолунгма, Эверест)
  const keys = X.sortFrameKeys(Object.keys(DB.frames));
  if (DB.frames[keys[0]].src !== 'GMS') throw new Error('GC: GMS frames must come first in the frames list');
  const gmsNames = keys.filter(k=>DB.frames[k].src === 'GMS').map(k=>X.fd(k).n);
  if (gmsNames.join() !== [...gmsNames].sort((a,b)=>a.localeCompare(b)).join()) throw new Error('GC: GMS frames must be sorted by name, got ' + gmsNames.join(' | '));
  // поиск фреймов — тот же порядок (сортировка sortFrameKeys)
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const frHtml = elements['frameResults'].innerHTML;
  const chIdx = frHtml.indexOf('Чомолунгма'), evIdx = frHtml.indexOf('Эверест');
  if (chIdx < 0 || evIdx < 0 || chIdx > evIdx) throw new Error('GC: frame search must use the same sort (Chomolungma before Everest by name)');
})();
// PHASE GD (v234, кнопки убраны в v285): строки лицензий/фреймов —
// float-раскладка (текст занимает всю ширину); вайб-текст — обычным
// цветом (не dim); у подсказки GMS меньше отступа сверху.
(function(){
  const { X, S, DB, elements } = runEval({});
  if (!html.includes('.dbrow-float { display:block;')) throw new Error('GD: the license/frame rows must use the float layout');
  if (html.includes('.dbrow-float .btn {')) throw new Error('GD: the row-button CSS must be gone (v285 — no buttons in the rows)');
  if (!html.includes('.dbrow-link { cursor:pointer;')) throw new Error('GD: the clickable rows must show a pointer cursor');
  if (!html.includes('.vibe-lines { margin:10px 0 0; font-size:12px; color:var(--text);')) throw new Error('GD: the vibe text must use the normal color, not dim');
  if (html.includes('details.sec > .hint { margin-top:4px;')) throw new Error('GD: the GMS hint CSS must be gone (v284 — the license hint is gone with the Rules list)');
  // v285: в строке нет кнопок — тап по строке открывает окно лицензии
  X.showLicenseResults('', elements['licenseResults']);
  const sh = elements['licenseResults'].innerHTML;
  if (sh.includes('<button')) throw new Error('GD: the license search rows must have no buttons (v285)');
  if (!sh.includes('dbrow-float')) throw new Error('GD: the license search rows must use dbrow-float');
  if (!sh.includes('role="button"') || !sh.includes('onclick="showLicenseDetail(')) throw new Error('GD: tapping a license search row must open its detail (v285)');
  // описание фрейма в строке — обычным цветом (без class="dim")
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const fr = elements['frameResults'].innerHTML;
  if (fr.includes('<span class="dim">')) throw new Error('GD: the frame description must use the normal color, not dim');
  if (!fr.includes('dbrow-float')) throw new Error('GD: the frame search rows must use dbrow-float');
  if (fr.includes('<button')) throw new Error('GD: the frame search rows must have no buttons (v285)');
  if (!fr.includes('role="button"') || !fr.includes('onclick="showFrameDetail(')) throw new Error('GD: tapping a frame search row must open its detail (v285)');
})();
// PHASE GE (v235, поправлена в v236): вайб-блок — margin-top 10px, текст 12px;
// абзацы в секциях Правил — обычным цветом (без dim); строка роли и описание
// фрейма (.dbinfo > span) — приглушённые (dim).
(function(){
  if (!html.includes('.vibe-lines { margin:10px 0 0; font-size:12px; color:var(--text);')) throw new Error('GE: the vibe block must have a 10px top margin and 12px text');
  if (html.includes('details.sec p { font-size:14px; line-height:1.5; color:var(--dim);')) throw new Error('GE: details.sec p must not force the dim color');
  if (!html.includes('.rules-sec-body p { font-size:14px; line-height:1.5; }')) throw new Error('GE: the rules section paragraphs must keep their font-size and line-height (v405: was details.sec p)');
  if (!html.includes('.dbinfo > span { display:block; font-size:13px; color:var(--dim);')) throw new Error('GE: the .dbinfo span (role line, frame description) must use the dim color');
})();
// PHASE GF (v237): строки фреймов — как у лицензий: имя «КОРП: Имя»,
// строка роли (у GMS — заданная пользователем подпись «LL0 …»),
// сортировка Корпорация → Дистанция → Название, GMS первыми.
(function(){
  const { X, S, DB, elements } = runEval({});
  // GMS-подписи (заданы пользователем 16.11, сверены с ролями в db.js)
  if (X.GMS_FRAME_ROLE['Sagarmatha'] !== 'LL0 Танк') throw new Error('GF: Sagarmatha must be «LL0 Танк»');
  if (X.GMS_FRAME_ROLE['Chomolungma'] !== 'LL0 Контролер-Хакер') throw new Error('GF: Chomolungma must be «LL0 Контролер-Хакер»');
  if (X.GMS_FRAME_ROLE['Everest'] !== 'LL0 Универсал') throw new Error('GF: Everest must be «LL0 Универсал»');
  // имя с префиксом корпа
  if (X.frameDispName('Everest') !== 'GMS: Эверест') throw new Error('GF: the frame name must carry the corporation prefix');
  if (X.frameDispName('Tokugawa') !== 'HA: Токугава') throw new Error('GF: the frame name must carry the corporation prefix');
  // строка роли: у GMS — подпись, у остальных — роль из вайба лицензии
  if (X.frameRoleLine('Everest') !== 'LL0 Универсал') throw new Error('GF: the GMS frame role line must be the user-supplied label');
  if (!X.frameRoleLine('Balor').includes('Ближний бой')) throw new Error('GF: the frame role line must come from its license vibe');
  // поиск находит GMS-фрейм по подписи («танк» → Сагарматха)
  if (!X.frameMatches('Sagarmatha', 'танк')) throw new Error('GF: frame search must match the GMS role label');
  // строка в поиске фреймов: имя с префиксом + роль + описание
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const fr = elements['frameResults'].innerHTML;
  if (!fr.includes('GMS: Эверест')) throw new Error('GF: the frame search must show the corporation prefix');
  if (!fr.includes('LL0 Универсал')) throw new Error('GF: the frame search must show the GMS role label');
  // GMS первыми, внутри GMS — по названию (Сагарматха, Чомолунгма, Эверест)
  const gmsIdx = fr.indexOf('GMS: Сагарматха'), evIdx = fr.indexOf('GMS: Эверест'), haIdx = fr.indexOf('HA: Токугава');
  if (gmsIdx < 0 || evIdx < 0 || haIdx < 0 || gmsIdx > evIdx || evIdx > haIdx) throw new Error('GF: GMS frames must come first, sorted by name within GMS');
  // карточка фрейма — то же, что и строка
  const det = X.frameDetailHtml('Everest');
  if (!det.includes('GMS: Эверест')) throw new Error('GF: the frame detail must show the corporation prefix');
  if (!det.includes('LL0 Универсал')) throw new Error('GF: the frame detail must show the GMS role label');
})();
// PHASE GG (v238): в карточке лицензии нет полного вайб-текста
// (v250: строки роли тоже нет — только имя, гранты и источник внизу,
// если лицензия не из корбука).
(function(){
  const { X, S, DB, elements } = runEval({});
  if (!X.LICENSE_SOURCE || X.LICENSE_SOURCE['Kidd'] !== 'No Room for a Wallflower, Act 1') throw new Error('GG: LICENSE_SOURCE must map Kidd to Wallflower Act 1');
  const det = X.licenseDetailHtml('Balor');
  if (det.includes('class="vibe-lines"')) throw new Error('GG: the license detail must not show the full vibe text');
  if (det.includes('Штурмовик/Танк, Ближний бой')) throw new Error('GG: the license detail must not show the role (v250 — role removed from license display)');
  if (det.includes('Источник') || det.includes('Source:')) throw new Error('GG: a core license must not show a source');
  const kidd = X.licenseDetailHtml('Kidd');
  if (!kidd.includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GG: a non-core license must show its source at the bottom');
  // источник — после грантов (в самом низу карточки)
  const srcIdx = kidd.indexOf('Источник:'), grantIdx = kidd.lastIndexOf('grant-row');
  if (srcIdx < 0 || grantIdx < 0 || srcIdx < grantIdx) throw new Error('GG: the source line must come after the grants');
})();
// PHASE GH (v239): источник на карточках айтемов не из корбука
// (карточка фрейма + диалог-референс для систем, оружия, талантов).
(function(){
  const { X, S, DB, elements } = runEval({});
  if (X.itemSource('frame', 'Kidd') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Kidd must come from Wallflower');
  if (X.itemSource('frame', 'Chomolungma') !== 'Operation: Solstice Rain') throw new Error('GH: Chomolungma must come from Solstice Rain');
  if (X.itemSource('frame', '“Worldkiller” Genghis Mk I') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Worldkiller must come from Wallflower');
  if (X.itemSource('system', 'Snapdragon Anti-Chassis Guided Missile Launcher') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Snapdragon must come from Wallflower');
  if (X.itemSource('system', 'Field-Approved, Brass Ignorant Modifications') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: FABI must come from Wallflower');
  if (X.itemSource('weapon', '“Sting” Heavy Anti-Armor Rifle') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Sting must come from Wallflower');
  if (X.itemSource('weapon', 'Brood-Sibling’s Molt') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Brood-Sibling’s Molt must come from Wallflower');
  if (X.itemSource('talent', 'Empath') !== 'No Room for a Wallflower, Act 1') throw new Error('GH: Empath must come from Wallflower');
  if (X.itemSource('frame', 'Everest')) throw new Error('GH: a core frame must have no source');
  if (X.itemSource('system', 'Pattern-A Smoke Charges')) throw new Error('GH: a core system must have no source');
  if (X.itemSource('weapon', 'Assault Rifle')) throw new Error('GH: a core weapon must have no source');
  // карточка фрейма: источник внизу, кор — без подписи
  if (!X.frameDetailHtml('Enkidu').includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GH: the Enkidu frame detail must show its source');
  if (!X.frameDetailHtml('Chomolungma').includes('Источник: Operation: Solstice Rain')) throw new Error('GH: the Chomolungma frame detail must show its source');
  if (X.frameDetailHtml('Everest').includes('Источник')) throw new Error('GH: a core frame detail must not show a source');
  // диалог-референс: система, оружие, талант — и коровая система без подписи
  X.showRef('system', 'Snapdragon Anti-Chassis Guided Missile Launcher');
  if (!elements['refDlgBody'].innerHTML.includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GH: the Snapdragon ref dialog must show its source');
  X.showRef('weapon', '“Sting” Heavy Anti-Armor Rifle');
  if (!elements['refDlgBody'].innerHTML.includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GH: the Sting ref dialog must show its source');
  X.showRef('talent', 'Empath');
  if (!elements['refDlgBody'].innerHTML.includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GH: the Empath ref dialog must show its source');
  X.showRef('system', 'Pattern-A Smoke Charges');
  if (elements['refDlgBody'].innerHTML.includes('Источник')) throw new Error('GH: a core system ref dialog must not show a source');
})();
// PHASE GI (v240): редактирование по умолчанию ВЫКЛЮЧЕНО везде
// (новый персонаж / сброс — чистый вид; включается тоглом-гаечным ключом).
(function(){
  const { X, S, DB, elements } = runEval({});
  for (const k of Object.values(X.EDIT_KEYS)) {
    if (X.DEFAULTS.settings[k] !== false) throw new Error('GI: DEFAULTS.settings.' + k + ' must be false');
  }
  // свежий персонаж — редактирование выключено
  if (X.editOn('mech') || X.editOn('systems') || X.editOn('mounts') || X.editOn('talents') || X.editOn('pilot')) throw new Error('GI: a fresh character must start with editing off');
  // migrate: сейв без флагов получает false, а не true
  const d = JSON.parse(JSON.stringify(X.DEFAULTS));
  for (const k of Object.values(X.EDIT_KEYS)) delete d.settings[k];
  X.migrate(d);
  for (const k of Object.values(X.EDIT_KEYS)) {
    if (d.settings[k] !== false) throw new Error('GI: migrate() must default missing ' + k + ' to false');
  }
  // статичные кнопки-тогла в HTML — без 'on' (дефолт выкл)
  if (html.includes('class="toggle on" id="editToggle')) throw new Error('GI: the static edit toggles must default to off');
  const offToggles = (html.match(/class="toggle" id="editToggle/g) || []).length;
  if (offToggles !== 8) throw new Error('GI: expected 8 static edit toggles, got ' + offToggles); // v330: Licenses toggle removed — licenses live in the Pilot card
  // но включить редактирование по-прежнему можно
  X.toggleEdit('mech');
  if (!X.editOn('mech')) throw new Error('GI: toggleEdit must still turn editing on');
})();
// PHASE GJ (v241): The Long Rim — 6 frames, 25 systems, 11 weapons,
// 2 talents (Spaceborn, Black Thumb); 36 new ACTIONS_REF entries
// (29 quick + 2 reactions + 5 protocols); LICENSE_VIBE for the 6 new
// licenses; ITEM_SOURCE / LICENSE_SOURCE → 'The Long Rim'.
(function(){
  const { X, S, DB, elements } = runEval({});
  // DB: все шесть фреймов + системы/оружие/таланты
  for (const f of ['Atlas', 'Caliban', 'Kobold', 'Lich', 'Sunzi', 'Zheng']) {
    if (!DB.frames[f]) throw new Error('GJ: frame ' + f + ' must be in the DB');
    if (DB.frames[f].lic !== f || DB.frames[f].ll !== 2) throw new Error('GJ: frame ' + f + ' must have its own license at LL2');
  }
  if (DB.frames['Atlas'].s.size !== 0.5 || DB.frames['Atlas'].nr !== 'Атлас') throw new Error('GJ: Atlas must be size 0.5, RU «Атлас»');
  if (DB.frames['Caliban'].s.size !== 0.5) throw new Error('GJ: Caliban must be size 0.5');
  if (JSON.stringify(DB.frames['Caliban'].iw) !== '["HHS-075 “Flayer” Shotgun"]') throw new Error('GJ: Caliban must carry the Flayer Shotgun as its integrated weapon');
  const flayer = DB.weapons.find(w=>w.n === 'HHS-075 “Flayer” Shotgun');
  if (!flayer || flayer.lic !== '' || flayer.ll !== null || flayer.lab !== 'Main') throw new Error('GJ: the Flayer must be an integrated weapon (lic "", lab Main), not exotic');
  if (DB.weapons.find(w=>w.n === 'Fusion Rifle').d !== '1-6 Energy') throw new Error('GJ: the Fusion Rifle damage must be the 1-6 range, not a die');
  if (DB.weapons.find(w=>w.n === 'Terashima Blade').dr !== '1d6 кинетический') throw new Error('GJ: the Terashima Blade RU damage must fall back to the computed value');
  const eva = DB.systems.find(s=>s.n === 'Spaceborn EVA');
  if (!eva || eva.lic !== 'GMS' || eva.lab !== 'Exotic · 0 SP') throw new Error('GJ: Spaceborn EVA must be exotic (lic GMS, lab Exotic · 0 SP)');
  if (!DB.talents.find(t=>t.n === 'Spaceborn') || !DB.talents.find(t=>t.n === 'Black Thumb')) throw new Error('GJ: both Long Rim talents must be in the DB');
  if (DB.talents.find(t=>t.n === 'Black Thumb').nr !== 'Чёрный палец') throw new Error('GJ: Black Thumb RU name must be «Чёрный палец»');
  // источники
  if (X.itemSource('frame', 'Atlas') !== 'The Long Rim') throw new Error('GJ: Atlas must come from The Long Rim');
  if (X.itemSource('frame', 'Caliban') !== 'The Long Rim') throw new Error('GJ: Caliban must come from The Long Rim');
  if (X.itemSource('system', 'Spaceborn EVA') !== 'The Long Rim') throw new Error('GJ: Spaceborn EVA must come from The Long Rim');
  if (X.itemSource('weapon', 'HHS-075 “Flayer” Shotgun') !== 'The Long Rim') throw new Error('GJ: the Flayer must come from The Long Rim');
  if (X.itemSource('weapon', 'D/D 288') !== 'The Long Rim') throw new Error('GJ: D/D 288 must come from The Long Rim');
  if (X.itemSource('talent', 'Spaceborn') !== 'The Long Rim') throw new Error('GJ: Spaceborn must come from The Long Rim');
  if (X.itemSource('talent', 'Black Thumb') !== 'The Long Rim') throw new Error('GJ: Black Thumb must come from The Long Rim');
  if (X.itemSource('frame', 'Everest')) throw new Error('GJ: a core frame must still have no source');
  if (X.LICENSE_SOURCE['Atlas'] !== 'The Long Rim' || X.LICENSE_SOURCE['Zheng'] !== 'The Long Rim') throw new Error('GJ: LICENSE_SOURCE must map the Long Rim licenses to The Long Rim');
  // карточка лицензии Long Rim — источник внизу (как у Kidd в GG)
  const atlasDet = X.licenseDetailHtml('Atlas');
  if (!atlasDet.includes('Источник: The Long Rim')) throw new Error('GJ: the Atlas license detail must show its source');
  if (atlasDet.includes('class="vibe-lines"')) throw new Error('GJ: the license detail must not show the full vibe text');
  // вайб: строка лицензии показывает полный текст, строка фрейма — описание
  const atlasRow = X.licenseRowInfoHtml(X.licenseData().find(l=>l.name === 'Atlas'));
  if (!atlasRow.includes('гигантов')) throw new Error('GJ: the Atlas license row must show its vibe text');
  if (!atlasRow.includes('Фрейм:') || !atlasRow.includes('Оружие и системы:')) throw new Error('GJ: the Atlas license row must show the new format (v246: Фрейм, Оружие и системы)');
  if (!X.licenseMatches(X.licenseData().find(l=>l.name === 'Atlas'), 'гигантов')) throw new Error('GJ: license search must match Atlas via its vibe');
  if (!X.frameMatches('Atlas', 'гигантов')) throw new Error('GJ: frame search must match Atlas via its license vibe');
  const atlasFrameRow = X.frameRowSub('Atlas');
  if (atlasFrameRow !== 'Убийца гигантов, Маленький') throw new Error('GJ: the Atlas frame row must show the short tags with each tag capitalized (v248)');
  if (X.frameRoleLine('Atlas') !== 'Штурмовик, Ближний бой') throw new Error('GJ: the Atlas frame role line must come from its license vibe');
  if (X.frameDispName('Atlas') !== 'SSC: Атлас') throw new Error('GJ: the Atlas frame name must carry the corporation prefix');
  // ACTIONS_REF: новые записи Long Rim
  const A = global.__x.ACTIONS_REF;
  for (const k of ['firezipline', 'fatalclash', 'stormstancereaction', 'jgerkunsti', 'blackthumbrodeo', 'spaceborneva', 'chargedd288', 'flawplus', 'flawminus', 'ejectslag', 'moltenpuncture']) {
    if (![...A.quick, ...A.reactions, ...A.protocols].some(a=>a.key === k)) throw new Error('GJ: ACTIONS_REF must hold the Long Rim entry ' + k);
  }
  if (!A.quick.find(a=>a.key === 'firezipline' && a.grant.system === 'Multi-Gear Maneuver System')) throw new Error('GJ: Fire Zip Line must be granted by Multi-Gear Maneuver System');
  if (!A.reactions.find(a=>a.key === 'fatalclash' && a.per === '1/round')) throw new Error('GJ: Fatal Clash must be a 1/round reaction');
  if (!A.protocols.find(a=>a.key === 'blackthumbrodeo' && a.grant.talent === 'Black Thumb' && a.grant.rank === 2)) throw new Error('GJ: Black Thumb Rodeo must be granted by Black Thumb rank 2');
  // карточка фрейма Long Rim — источник внизу
  if (!X.frameDetailHtml('Atlas').includes('Источник: The Long Rim')) throw new Error('GJ: the Atlas frame detail must show its source');
  if (X.frameDetailHtml('Everest').includes('Источник')) throw new Error('GJ: a core frame detail must still not show a source');
})();
// PHASE GK (v242): Wallflower pilot gear — 7 items (ms_exo_*), draft RU;
// PILOT_GEAR_DB 37 -> 44; 'Variable' damage type fix in pilotDamageType.
(function(){
  const { X, S, DB, elements } = runEval({});
  const PG = global.__x.PILOT_GEAR_DB;
  if (!PG || PG.length !== 61) throw new Error('GK: PILOT_GEAR_DB must have 61 items (44 + 17 five-books in v243), got ' + (PG && PG.length));
  const ids = ['ms_exo_anti_armor_signature_weapon', 'ms_exo_bahadurs_reserve', 'ms_exo_hercynian_rations', 'ms_exo_locus', 'ms_exo_light_carapace_armor', 'ms_exo_assault_carapace_armor', 'ms_exo_heavy_carapace_armor'];
  for (const id of ids) {
    const g = PG.find(x=>x.id === id);
    if (!g) throw new Error('GK: pilot gear ' + id + ' must be in PILOT_GEAR_DB');
    if (!g.ru || !g.ru.name) throw new Error('GK: pilot gear ' + id + ' must have a RU name');
  }
  if (PG.find(x=>x.id === 'ms_exo_bahadurs_reserve').ru.name !== 'Запас Бахадура') throw new Error("GK: Bahadur's Reserve must have the draft RU name");
  if (PG.find(x=>x.id === 'ms_exo_locus').ru.name !== 'Локус') throw new Error('GK: Locus must have the draft RU name');
  if (PG.find(x=>x.id === 'ms_exo_heavy_carapace_armor').ru.name !== 'Тяжёлый карапасный хардсьют') throw new Error('GK: Heavy Carapace Hardsuit must have the draft RU name');
  // Anti-Armor: no description in the .lcp (only effect) — left empty, not invented
  const aa = PG.find(x=>x.id === 'ms_exo_anti_armor_signature_weapon');
  if (!aa || (aa.description || '') !== '' || !aa.effect) throw new Error('GK: Anti-Armor must have no description and an effect');
  if (aa.damage[0].type !== 'Variable' || aa.damage[0].val !== 5) throw new Error('GK: Anti-Armor damage must be Variable 5');
  // 'Variable' (capital V) must map to 'выбранный' in RU mode
  if (X.pilotDamageType('Variable') !== 'выбранный') throw new Error("GK: pilotDamageType must map capital-V Variable to 'выбранный'");
  if (X.pilotDamageType('variable') !== 'выбранный') throw new Error("GK: pilotDamageType must still map lowercase variable");
  // all 9 Wallflower tags exist in DB.tags (tag chips + reference work)
  for (const t of ['tg_exotic', 'tg_ap', 'tg_limited', 'tg_loading', 'tg_ordnance', 'tg_reliable', 'tg_pilot_weapon', 'tg_gear', 'tg_personal_armor']) {
    if (!DB.tags[t]) throw new Error('GK: tag ' + t + ' must exist in DB.tags');
  }
  // charges: Anti-Armor Limited 2, Bahadur's Reserve Limited 1
  if (aa.tags.find(t=>t.id === 'tg_limited').val !== 2) throw new Error('GK: Anti-Armor must be Limited 2');
  if (PG.find(x=>x.id === 'ms_exo_bahadurs_reserve').tags.find(t=>t.id === 'tg_limited').val !== 1) throw new Error("GK: Bahadur's Reserve must be Limited 1");
  // search: picker finds Wallflower items by EN name (EN mode) and by RU name (RU mode)
  X.toggleLang(); // en
  if (X.lang() !== 'en') throw new Error('GK: toggleLang must switch to en');
  X.openPilotGearPicker('Gear');
  X.renderPilotGearResults('Bahadur');
  if (!elements['pilotGearResults'].innerHTML.includes("Bahadur's Reserve")) throw new Error("GK: the pilot gear search must find Bahadur's Reserve by EN name");
  X.renderPilotGearResults('Locus');
  if (!elements['pilotGearResults'].innerHTML.includes('Locus')) throw new Error('GK: the pilot gear search must find Locus by EN name');
  X.toggleLang(); // back to ru
  if (X.lang() !== 'ru') throw new Error('GK: toggleLang must switch back to ru');
  X.openPilotGearPicker('Gear');
  X.renderPilotGearResults('Запас Бахадура');
  if (!elements['pilotGearResults'].innerHTML.includes('Запас Бахадура')) throw new Error("GK: the pilot gear search must find Bahadur's Reserve by RU name");
  X.renderPilotGearResults('Локус');
  if (!elements['pilotGearResults'].innerHTML.includes('Локус')) throw new Error('GK: the pilot gear search must find Locus by RU name');
  X.openPilotGearPicker('Armor');
  X.renderPilotGearResults('карапасный');
  if (!elements['pilotGearResults'].innerHTML.includes('карапасный')) throw new Error('GK: the pilot gear search must find the hardsuits by RU name');
  // findPilotGear by id and by RU name
  if (!X.findPilotGear({id: 'ms_exo_locus'})) throw new Error('GK: findPilotGear must find Locus by id');
  if (X.findPilotGear({name: 'Локус'}).id !== 'ms_exo_locus') throw new Error('GK: findPilotGear must find Locus by RU name');
  // core items untouched; pilot gear carries no source field
  if (PG.find(x=>x.id === 'pg_archaic_melee').ru.name !== 'Архаичное оружие ближнего боя') throw new Error('GK: a core pilot gear item must keep its RU name');
  if (PG.some(x=>x.source !== undefined || x.src !== undefined)) throw new Error('GK: pilot gear must not carry a source field');
  // v458: the armor stats are visible in the search, and the pilot's
  // max HP grows by the equipped armor's pilot_hp bonus.
  if (X.lang() !== 'ru') throw new Error('GK: the v458 checks run in ru mode');
  const light = PG.find(x=>x.id === 'pg_light_hardsuit');
  if (X.pilotGearBonusText(light) !== '+3 HP · +10 Уклонение · +10 Э-защита · +4 Скорость') throw new Error('GK: the armor bonus line must list HP, evasion, E-def and speed (v458), got ' + X.pilotGearBonusText(light));
  if (X.pilotGearBonusText(PG.find(x=>x.id === 'pg_personal_shielding')) !== '+10 Уклонение · +10 Э-защита · +4 Скорость') throw new Error('GK: a zero HP bonus must not show (v458)');
  X.openPilotGearPicker('Armor');
  X.renderPilotGearResults('Лёгкий хардсьют');
  if (!elements['pilotGearResults'].innerHTML.includes('+3 HP')) throw new Error('GK: the armor search must show the HP bonus (v458)');
  if (!elements['pilotGearResults'].innerHTML.includes('+10 Уклонение')) throw new Error('GK: the armor search must show the evasion bonus (v458)');
  // the pilot's max HP: 6 + grit (0 at LL0) + the armor bonus
  if (X.pilotArmorHpBonus() !== 0) throw new Error('GK: no armor means no HP bonus (v458)');
  X.addPilotGear('pg_light_hardsuit');
  if (X.pilotArmorHpBonus() !== 3) throw new Error('GK: the Light Hardsuit must give +3 pilot HP (v458)');
  if (S.pilot.hpMax !== 9) throw new Error('GK: the pilot max HP must be 6 + grit + 3 armor (v458), got ' + S.pilot.hpMax);
  X.removePilotEquipment('armor', 0);
  if (X.pilotArmorHpBonus() !== 0 || S.pilot.hpMax !== 6) throw new Error('GK: removing the armor must drop the pilot max HP back (v458)');
})();
// PHASE GL (v243): five books — Karrakin, Dustgrave, Siren's Song,
// Winter Scar, Shadow of the Wolf — 14 frames, 23 systems, 19 weapons,
// 6 talents; 26 new ACTIONS_REF entries (14 quick + 6 reactions +
// 6 protocols); LICENSE_VIBE for the 3 new licenses (White Witch, Emperor,
// Gilgamesh — the other 7 frames are variants sharing base licenses, v251); ITEM_SOURCE /
// LICENSE_SOURCE → the five books; pilot gear 44 -> 61 (17 new items);
// pilotDamageType is now case-insensitive.
(function(){
  const { X, S, DB, elements } = runEval({});
  // DB: all fourteen frames + their licenses
  for (const f of ['White Witch', 'Emperor', 'Orchis', 'Calendula', 'Störtebeker', 'Viceroy', 'Empakaai', 'Gilgamesh', 'Amber Phantom', 'Lycan', 'Kutuzov', 'Taraxacum', 'Hecatoncheires', 'Tagetes']) {
    if (!DB.frames[f]) throw new Error('GL: frame ' + f + ' must be in the DB');
    if (DB.frames[f].ll !== 2) throw new Error('GL: frame ' + f + ' must be LL2');
  }
  // variant frames share their base license (the Minotaur second frame)
  if (DB.frames['Orchis'].lic !== 'Black Witch') throw new Error('GL: Orchis must share the Black Witch license');
  if (DB.frames['Calendula'].lic !== 'Minotaur') throw new Error('GL: Calendula must share the Minotaur license');
  if (DB.frames['Störtebeker'].lic !== 'Raleigh') throw new Error('GL: Störtebeker must share the Raleigh license');
  if (DB.frames['Viceroy'].lic !== 'Monarch') throw new Error('GL: Viceroy must share the Monarch license');
  // v251: the other seven frames of the five books are also variants — their
  // .lcp 'variant' field was missed by the v243 import, which gave each its
  // own empty license; they share the base license like Orchis/Calendula.
  if (DB.frames['Empakaai'].lic !== 'Blackbeard') throw new Error('GL: Empakaai must share the Blackbeard license (v251)');
  if (DB.frames['Amber Phantom'].lic !== 'Metalmark') throw new Error('GL: Amber Phantom must share the Metalmark license (v251)');
  if (DB.frames['Lycan'].lic !== 'Manticore') throw new Error('GL: Lycan must share the Manticore license (v251)');
  if (DB.frames['Kutuzov'].lic !== 'Napoleon') throw new Error('GL: Kutuzov must share the Napoleon license (v251)');
  if (DB.frames['Taraxacum'].lic !== 'Lancaster') throw new Error('GL: Taraxacum must share the Lancaster license (v251)');
  if (DB.frames['Hecatoncheires'].lic !== 'Balor') throw new Error('GL: Hecatoncheires must share the Balor license (v251)');
  if (DB.frames['Tagetes'].lic !== 'Sherman') throw new Error('GL: Tagetes must share the Sherman license (v251)');
  // own licenses (only White Witch, Emperor, Gilgamesh have one in the five books)
  for (const f of ['White Witch', 'Emperor', 'Gilgamesh']) {
    if (DB.frames[f].lic !== f) throw new Error('GL: frame ' + f + ' must have its own license');
  }
  if (DB.frames['White Witch'].nr !== 'Белая ведьма') throw new Error('GL: White Witch RU name must be «Белая ведьма»');
  if (DB.frames['Störtebeker'].nr !== 'Штёртебекер') throw new Error('GL: Störtebeker RU name must be «Штёртебекер»');
  // integrated weapons (Plasma Talons / Flayer precedent)
  if (JSON.stringify(DB.frames['Emperor'].iw) !== '["Marathon Arc Bow"]') throw new Error('GL: Emperor must carry the Marathon Arc Bow as its integrated weapon');
  if (JSON.stringify(DB.frames['Empakaai'].iw) !== '["Colossus Termo-Unguis"]') throw new Error('GL: Empakaai must carry the Colossus Termo-Unguis as its integrated weapon');
  if (JSON.stringify(DB.frames['Lycan'].iw) !== '["Shock Claws"]') throw new Error('GL: Lycan must carry the Shock Claws as its integrated weapon');
  const bow = DB.weapons.find(w=>w.n === 'Marathon Arc Bow');
  if (!bow || bow.lic !== '' || bow.ll !== null || bow.lab !== 'Main') throw new Error('GL: the Marathon Arc Bow must be an integrated weapon (lic "", lab Main), not exotic');
  // exotic (lic GMS ll 0)
  const nhp = DB.systems.find(s=>s.n === 'Unstable NHP');
  if (!nhp || nhp.lic !== 'GMS' || nhp.ll !== 0 || nhp.lab !== 'GMS · LL0 · 0 SP') throw new Error('GL: Unstable NHP must be exotic (lic GMS, lab GMS · LL0 · 0 SP)');
  if (DB.systems.find(s=>s.n === 'Emi Theater').lic !== 'GMS') throw new Error('GL: Emi Theater must be exotic (lic GMS)');
  if (DB.systems.find(s=>s.n === "Champion's Favor").lic !== 'GMS') throw new Error("GL: Champion's Favor must be exotic (lic GMS)");
  // system effect is kept (v241 dropped it — 4 Long Rim systems lost theirs)
  if (!DB.systems.find(s=>s.n === 'Emi Theater').x.includes('Choose a destroyed mech')) throw new Error('GL: Emi Theater must keep its effect in the EN description');
  if (!DB.systems.find(s=>s.n === 'Emi Theater').xr.includes('Выберите уничтоженного меха')) throw new Error('GL: Emi Theater must keep its effect in the RU description');
  if (!DB.systems.find(s=>s.n === "Champion's Favor").x.includes('At the start of your turn, gain 1 Overshield')) throw new Error("GL: Champion's Favor must keep its effect in the EN description");
  // core: Hecatoncheires / Tagetes (empty activation, no empty parens)
  if (DB.frames['Hecatoncheires'].cd.includes('()')) throw new Error('GL: Hecatoncheires core must not have empty parens');
  if (!DB.frames['Hecatoncheires'].cd.includes('Enrage Swarm')) throw new Error('GL: Hecatoncheires core must include Enrage Swarm');
  if (DB.frames['Tagetes'].cd.includes('()')) throw new Error('GL: Tagetes core must not have empty parens');
  if (!DB.frames['White Witch'].cd.includes('Passive')) throw new Error('GL: White Witch core must include its passive');
  // Nexus weapon type (new)
  if (DB.weapons.find(w=>w.n === 'Bolt Nexus').tr !== 'Нексус') throw new Error('GL: Bolt Nexus RU type must be «Нексус»');
  // talents
  for (const t of ['House Guard', 'Pankrati', 'Prospector', 'Iconoclast', 'Field Analyst', 'Orator']) {
    if (!DB.talents.find(x=>x.n === t)) throw new Error('GL: talent ' + t + ' must be in the DB');
  }
  if (DB.talents.find(t=>t.n === 'Prospector').nr !== 'Старатель') throw new Error('GL: Prospector RU name must be «Старатель»');
  if (!DB.talents.find(t=>t.n === 'Prospector').tr) throw new Error('GL: Prospector must have a RU tagline (its EN terse is empty)');
  // источники — one item per book
  if (X.itemSource('frame', 'White Witch') !== 'Field Guide to the Karrakin Trade Baronies') throw new Error('GL: White Witch must come from the Karrakin book');
  if (X.itemSource('system', 'Unstable NHP') !== 'Dustgrave') throw new Error('GL: Unstable NHP must come from Dustgrave');
  if (X.itemSource('weapon', 'Brutus’s Shield') !== 'Dustgrave') throw new Error('GL: Brutus’s Shield must come from Dustgrave');
  if (X.itemSource('talent', 'Prospector') !== 'Dustgrave') throw new Error('GL: Prospector must come from Dustgrave');
  if (X.itemSource('frame', 'Empakaai') !== "Siren's Song: A Mountain's Remorse") throw new Error("GL: Empakaai must come from Siren's Song");
  if (X.itemSource('system', 'Emi Theater') !== "Siren's Song: A Mountain's Remorse") throw new Error("GL: Emi Theater must come from Siren's Song");
  if (X.itemSource('frame', 'Gilgamesh') !== 'Operation Winter Scar') throw new Error('GL: Gilgamesh must come from Operation Winter Scar');
  if (X.itemSource('weapon', 'Legion Nexus') !== 'Operation Winter Scar') throw new Error('GL: Legion Nexus must come from Operation Winter Scar');
  if (X.itemSource('frame', 'Taraxacum') !== 'Shadow of the Wolf') throw new Error('GL: Taraxacum must come from Shadow of the Wolf');
  if (X.itemSource('system', "Champion's Favor") !== 'Shadow of the Wolf') throw new Error("GL: Champion's Favor must come from Shadow of the Wolf");
  if (X.itemSource('frame', 'Atlas') !== 'The Long Rim') throw new Error('GL: a Long Rim frame must still come from The Long Rim');
  if (X.itemSource('frame', 'Everest')) throw new Error('GL: a core frame must still have no source');
  if (X.LICENSE_SOURCE['White Witch'] !== 'Field Guide to the Karrakin Trade Baronies') throw new Error('GL: LICENSE_SOURCE must map White Witch to the Karrakin book');
  if (X.LICENSE_SOURCE['Gilgamesh'] !== 'Operation Winter Scar') throw new Error('GL: LICENSE_SOURCE must map Gilgamesh to Operation Winter Scar');
  if (X.LICENSE_SOURCE['Atlas'] !== 'The Long Rim') throw new Error('GL: LICENSE_SOURCE must still map Atlas to The Long Rim');
  // карточка лицензии — источник внизу (как у Kidd в GG)
  const wwDet = X.licenseDetailHtml('White Witch');
  if (!wwDet.includes('Источник: Field Guide to the Karrakin Trade Baronies')) throw new Error('GL: the White Witch license detail must show its source');
  if (wwDet.includes('class="vibe-lines"')) throw new Error('GL: the license detail must not show the full vibe text');
  // вайб: строка лицензии показывает полный текст, строка фрейма — описание
  const wwRow = X.licenseRowInfoHtml(X.licenseData().find(l=>l.name === 'White Witch'));
  if (!wwRow.includes('пушка возмездия')) throw new Error('GL: the White Witch license row must show its weapons tag (v246)');
  if (!wwRow.includes('Фрейм:') || !wwRow.includes('Оружие и системы:')) throw new Error('GL: the White Witch license row must show the new format (v246: Фрейм, Оружие и системы)');
  if (!X.licenseMatches(X.licenseData().find(l=>l.name === 'White Witch'), 'возмездия')) throw new Error('GL: license search must match White Witch via its weapons tag (v246)');
  if (!X.frameMatches('White Witch', 'броня')) throw new Error('GL: frame search must match White Witch via its short tag (v245)');
  const wwFrameRow = X.frameRowSub('White Witch');
  if (wwFrameRow !== 'Броня, Гигант') throw new Error('GL: the White Witch frame row must show the short tags with each tag capitalized (v248)');
  if (X.frameRoleLine('White Witch') !== 'Защитник, Ближний бой') throw new Error('GL: the White Witch frame role line must come from its license vibe');
  if (X.frameDispName('White Witch') !== 'SSC: Белая ведьма') throw new Error('GL: the White Witch frame name must carry the corporation prefix');
  // ACTIONS_REF: новые записи пяти книг
  const A = global.__x.ACTIONS_REF;
  for (const k of ['pinningspire', 'memeticspark', 'valiantcharge', 'createentrance', 'transmutingspark', 'championsguidemyhands', 'spatialawareness', 'superiorintelligence', 'convincingrhetoric', 'agitron', 'edge', 'ferrofluidlancefling', 'brutussshield']) {
    if (![...A.quick, ...A.reactions, ...A.protocols].some(a=>a.key === k)) throw new Error('GL: ACTIONS_REF must hold the five-books entry ' + k);
  }
  if (!A.reactions.find(a=>a.key === 'championsguidemyhands' && a.per === '1/scene')) throw new Error('GL: Champions, Guide My Hands must be a 1/scene reaction (Other activation)');
  if (!A.protocols.find(a=>a.key === 'agitron' && a.grant.system === 'Cockpit-Integrated Stim Pump')) throw new Error('GL: Agitron must be granted by the Cockpit-Integrated Stim Pump');
  if (!A.protocols.find(a=>a.key === 'ferrofluidlancefling' && a.grant.weapon === 'Ferrofluid Lance')) throw new Error('GL: Ferrofluid Lance Fling must be granted by the Ferrofluid Lance');
  // карточка фрейма — источник внизу
  if (!X.frameDetailHtml('White Witch').includes('Источник: Field Guide to the Karrakin Trade Baronies')) throw new Error('GL: the White Witch frame detail must show its source');
  if (X.frameDetailHtml('Everest').includes('Источник')) throw new Error('GL: a core frame detail must still not show a source');
  // пилотское снаряжение: 44 -> 61 (17 новых)
  const PG = global.__x.PILOT_GEAR_DB;
  if (!PG || PG.length !== 61) throw new Error('GL: PILOT_GEAR_DB must have 61 items (44 + 17 five-books), got ' + (PG && PG.length));
  const pgIds = ['ms_madrigal_precision_rifle', 'ms_madrigal_shoulder_launcher', 'ms_madrigal_boarding_shotgun', 'ms_madrigal_power_crusher', 'ms_madrigal_railgun', 'ms_madrigal_disruptor_grenades', 'ms_madrigal_jump_system', 'ms_madrigal_thermal_visor', 'ms_madrigal_active_camo', 'ms_madrigal_personal_shield', 'ms_madrigal_shock_field', 'ms_madrigal_boarding_carapace_armor', 'pg_Psionic_Piston', 'pg_personal_shielding', 'pg_monofilament_rapier', 'pg_hardlight_knives', 'pg_blue_blood'];
  for (const id of pgIds) {
    const g = PG.find(x=>x.id === id);
    if (!g) throw new Error('GL: pilot gear ' + id + ' must be in PILOT_GEAR_DB');
    if (!g.ru || !g.ru.name) throw new Error('GL: pilot gear ' + id + ' must have a RU name');
  }
  if (PG.find(x=>x.id === 'ms_madrigal_boarding_carapace_armor').ru.name !== 'Абордажный карапас „Мадригал“') throw new Error('GL: Madrigal Boarding Carapace must have the draft RU name');
  if (PG.find(x=>x.id === 'pg_Psionic_Piston').ru.name !== 'Псионический поршень') throw new Error('GL: Psionic Piston must have the draft RU name');
  if (PG.find(x=>x.id === 'pg_blue_blood').ru.name !== 'Синяя кровь Панглосса') throw new Error('GL: Blue Blood must have the draft RU name');
  if (PG.find(x=>x.id === 'ms_exo_locus').ru.name !== 'Локус') throw new Error('GL: a Wallflower pilot gear item must keep its RU name');
  if (PG.some(x=>x.source !== undefined || x.src !== undefined)) throw new Error('GL: pilot gear must not carry a source field');
  // pilotDamageType is case-insensitive now (sotw .lcp uses lowercase kinetic/burn)
  if (X.pilotDamageType('kinetic') !== 'кинетический') throw new Error("GL: pilotDamageType must map lowercase kinetic to 'кинетический'");
  if (X.pilotDamageType('Kinetic') !== 'кинетический') throw new Error("GL: pilotDamageType must still map Kinetic");
  if (X.pilotDamageType('burn') !== 'ожог') throw new Error("GL: pilotDamageType must map lowercase burn to 'ожог'");
  if (X.pilotDamageType('Burn') !== 'ожог') throw new Error("GL: pilotDamageType must still map Burn");
  if (X.pilotDamageType('Variable') !== 'выбранный') throw new Error("GL: pilotDamageType must still map capital-V Variable to 'выбранный'");
  // поиск снаряжения находит новые предметы по RU-имени (Psionic Piston — Gear, не Weapon)
  X.toggleLang(); // en
  X.openPilotGearPicker('Gear');
  X.renderPilotGearResults('Psionic');
  if (!elements['pilotGearResults'].innerHTML.includes('Psionic Piston')) throw new Error('GL: the pilot gear search must find Psionic Piston by EN name');
  X.toggleLang(); // back to ru
  X.openPilotGearPicker('Gear');
  X.renderPilotGearResults('Псионический');
  if (!elements['pilotGearResults'].innerHTML.includes('Псионический поршень')) throw new Error('GL: the pilot gear search must find Psionic Piston by RU name');
  X.openPilotGearPicker('Weapon');
  X.renderPilotGearResults('Мадригал');
  if (!elements['pilotGearResults'].innerHTML.includes('Мадригал')) throw new Error('GL: the pilot gear search must find Madrigal weapons by RU name');
})();
// PHASE GM (v244, обновлена в v248): вайб-описание фрейма убрано из карточки фрейма
// (осталось только в строках списков — поиск и Правила); v248: в карточке — та же
// объединённая строка, что в списке (роль + теги), а не только роль.
(function(){
  const { X, S, DB, elements } = runEval({});
  // лицензионный фрейм (Влад): в карточке — та же строка, что в списке (роль + теги)
  const vladDet = X.frameDetailHtml('Vlad');
  if (!vladDet.includes('Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GM: the frame detail must show the same merged line as the row (v248 — role + tags)');
  // в строках списков — та же строка
  X.toggleLicenseFilter(false);
  X.showFrameResults('влад', elements['frameResults']);
  if (!elements['frameResults'].innerHTML.includes('Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GM: the frame search row must show the merged line (v248)');
  // Long Rim (Атлас): в карточке — та же строка, что в списке
  const atDet = X.frameDetailHtml('Atlas');
  if (!atDet.includes('Штурмовик, Ближний бой, Убийца гигантов, Маленький')) throw new Error('GM: the Atlas frame detail must show the merged line (v248)');
  if (X.frameRowSub('Atlas') !== 'Убийца гигантов, Маленький') throw new Error('GM: the Atlas frame row must show the short tags with each tag capitalized (v248)');
  // GMS-фрейм (Эверест): строка роли и секция Core Power на месте
  const evDet = X.frameDetailHtml('Everest');
  if (!evDet.includes('LL0 Универсал')) throw new Error('GM: the Everest detail must keep the GMS role label');
  if (!evDet.includes('Core Power:')) throw new Error('GM: the Everest detail must keep the Core Power heading');
  if (!evDet.includes('Hyperspec Fuel Injector') && !evDet.includes('Гиперспектральный инжектор топлива')) throw new Error('GM: the Everest detail must keep the Core Power name');
})();
// PHASE GN (v245): короткие теги фреймов — вместо длинных вайбов;
// правило размера (size < 1 → «маленький», > 1 → «гигант»);
// «регенерация» только у Балора; «дроны» у фреймов с механикой дронов;
// фрейм без тега — без пустого блока описания в строке.
// v248: каждый тег с заглавной (capList).
(function(){
  const { X, S, DB, elements } = runEval({});
  // размер: size 1/2 → «маленький», size 2/3 → «гигант», size 1 — без тега размера
  if (X.frameRowSub('Napoleon') !== 'Маленький') throw new Error('GN: the Napoleon frame row must show the «маленький» size tag (v245)');
  if (X.frameRowSub('Balor') !== 'Регенерация, Гигант') throw new Error('GN: the Balor frame row must show «Регенерация, Гигант» (v248 — каждый тег с заглавной)');
  if (X.frameRowSub('Barbarossa') !== 'Рельсотрон, Гигант') throw new Error('GN: the Barbarossa frame row must show the «Гигант» size tag (v248, size 3)');
  if (X.frameRowSub('Vlad') !== 'Обездвиживание') throw new Error('GN: a size-1 frame must have no size tag (v245)');
  // регенерация — только Балор (проверено по db.js: трейт Regeneration)
  if (!X.frameRowSub('Balor').includes('Регенерация')) throw new Error('GN: Balor must carry the «регенерация» tag (v245)');
  // дроны — у фреймов с механикой дронов
  // v252: Hecatoncheires is a Balor variant — it shows its OWN tag
  // «Дроны, Маленький» now (FRAME_VIBE), not the base «Регенерация, Гигант».
  if (X.frameRowSub('Hecatoncheires') !== 'Дроны, Маленький') throw new Error('GN: Hecatoncheires must show its own «Дроны, Маленький» tag (v252 — variant frames show their own tags)');
  if (!X.frameRowSub('Lancaster').includes('Дроны')) throw new Error('GN: Lancaster must carry the «дроны» tag (v245)');
  if (!X.frameRowSub('Kidd').includes('Дроны')) throw new Error('GN: Kidd must carry the «Дроны» tag (v248 — каждый тег с заглавной)');
  // поиск «дрон» находит Гидру (роль) и Гекатонхейра (свой тег — v252)
  if (!X.frameMatches('Hydra', 'дрон')) throw new Error('GN: frame search for «дрон» must match Hydra via its role (v245)');
  if (!X.frameMatches('Hecatoncheires', 'дрон')) throw new Error('GN: frame search for «дрон» must match Hecatoncheires via its own tag (v252)');
  // фрейм без тега (Гидра): в строке нет пустого блока описания
  X.toggleLicenseFilter(false);
  X.showFrameResults('гидра', elements['frameResults']);
  const hydraRow = elements['frameResults'].innerHTML;
  if (!hydraRow.includes('Штурмовик-Контролер, Дроны, Средняя дистанция')) throw new Error('GN: the Hydra frame row must show the role line (v245)');
  if (hydraRow.includes('<span></span>')) throw new Error('GN: a tagless frame row must not have an empty description span (v245)');
  // и в поиске фреймов (все фреймы) тоже
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const rulesHtml = elements['frameResults'].innerHTML;
  if (rulesHtml.includes('<span></span>')) throw new Error('GN: the frame search must not have empty description spans (v245)');
  // лицензия без тега фрейма (Гидра): в строке лицензии нет пустой строки «Фрейм:»
  const hydraLicRow = X.licenseRowInfoHtml(X.licenseData().find(l=>l.name === 'Hydra'));
  if (hydraLicRow.includes('<p><b>Фрейм:</b> </p>')) throw new Error('GN: a tagless license row must not show an empty «Фрейм:» line (v245)');
  if (!hydraLicRow.includes('<b>Фрейм:</b> Гидра')) throw new Error('GN: a tagless license row must show the frame name instead of a tag (v246)');
  if (!hydraLicRow.includes('Оружие и системы:')) throw new Error('GN: a tagless license row must still show weapons/systems (v245, v246 — combined line)');
})();
// PHASE GO (v246): новый формат строки лицензии — вместо прозы «Фрейм/Оружие/Системы»:
// «Оружие и системы: [короткие теги]» + «Фрейм: [теги]» (или «Фрейм 1:/Фрейм 2:»
// при двух фреймах). Системы — «система (чего)» из контролируемого словаря;
// сложную систему заменяет счётчик «N системы». Лицензия без оружия/систем —
// без строки «Оружие и системы:». Лицензия без тега фрейма — с именем фрейма.
// v247: строка фрейма — имя + ровно та же строка тегов, что в списке фреймов
// (frameRowSub); без тега — только имя, без тире; волосяные линии убраны.
// v248: строка фрейма — та же объединённая строка, что в списке фреймов
// (frameRowFull: роль + теги); роль в однофреймовой лицензии дублируется.
// v249: отдельная строка роли удалена — дублирование закрыто, роль только
// внутри строк фреймов; описание (.lic-vibe) dim.
// v253: строки фреймов снова роль+теги (frameRowFull), как в списке фреймов;
// роль лицензии по-прежнему не показывается — это роль ФРЕЙМА.
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // Vlad: одна строка оружия/систем + один фрейм с тегом
  const vladRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Vlad'));
  if (!vladRow.includes('<b>Оружие и системы:</b> Копьё, гвоздемёт, бур, система ловушки, система контроля')) throw new Error('GO: the Vlad license row must show the new format (v246)');
  if (!vladRow.includes('<b>Фрейм:</b> Влад — Контролер-Штурмовик, Ловчий, Ближний бой, Обездвиживание')) throw new Error('GO: the Vlad license row must show the frame name + role + tags (v253)');
  if (vladRow.includes('Оружие:</b>') || vladRow.includes('Системы:</b>')) throw new Error('GO: the license row must not show the old separate labels (v246)');
  // Minotaur: нет оружия, две строки фреймов
  const minRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Minotaur'));
  if (!minRow.includes('<b>Оружие и системы:</b> Система ловушки, система взлома, система перегрева, система телепортации, система контроля')) throw new Error('GO: the Minotaur license row must show only system tags (v246)');
  if (!minRow.includes('<b>Фрейм 1:</b> Минотавр — Контролер-Танк, Ближний бой, Стена') || !minRow.includes('<b>Фрейм 2:</b> Календула — Контролер-Танк, Ближний бой, Пустота')) throw new Error('GO: a two-frame license must show Фрейм 1 and Фрейм 2 with names + role + tags (v253)');
  // Tokugawa: два фрейма, каждый со своим тегом — имена различают (v252)
  const tokRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Tokugawa'));
  if (!tokRow.includes('<b>Фрейм 1:</b> Токугава — Штурмовик, Перегрев, Ближний бой, Энергия') || !tokRow.includes('<b>Фрейм 2:</b> Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант')) throw new Error('GO: Tokugawa must show both frames with names + their own role + tags (v253)');
  // счётчик: Lich (3 системы), Atlas (2 системы)
  const lichRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Lich'));
  if (!lichRow.includes('3 системы')) throw new Error('GO: Lich must show the «3 системы» counter (v246)');
  const atlasRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Atlas'));
  if (!atlasRow.includes('2 системы')) throw new Error('GO: Atlas must show the «2 системы» counter (v246)');
  // v251: лицензий без оружия/систем больше нет — все 7 «пустых» лицензий
  // (Amber Phantom, Empakaai, Lycan, Kutuzov, Taraxacum, Hecatoncheires,
  // Tagetes) оказались вариантами фреймов и влиты в базовые лицензии;
  // у каждой из 38 лицензий теперь есть оружие и/или системы.
  for (const l of lics){
    const hasAny = [1, 2, 3].some(r=>(l.ranks[r] || []).some(g=>g.kind === 'weapon' || g.kind === 'system'));
    if (!hasAny) throw new Error('GO: license ' + l.name + ' must have weapons or systems (v251 — no empty licenses left)');
    if (!X.licenseRowInfoHtml(l).includes('Оружие и системы:')) throw new Error('GO: license ' + l.name + ' must show the weapons/systems line (v251)');
  }
  // фрейм без тега: роль вместо тегов (v253)
  const gengRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Genghis'));
  if (!gengRow.includes('<b>Фрейм 1:</b> Чингис — Штурмовик-Поджигатель, Ближний бой</p>')) throw new Error('GO: a tagless frame must show its role in the license row (v253)');
  if (!gengRow.includes('<b>Фрейм 2:</b> “Убийца миров” Чингис Mk I — Штурмовик-Поджигатель, Ближний бой, Джаггернаут, Гигант')) throw new Error('GO: a two-frame license must show the variant frame name + role + tags (v253)');
  // поиск лицензии по тегу оружия/системы
  if (!X.licenseMatches(lics.find(l=>l.name === 'Vlad'), 'гвоздемёт')) throw new Error('GO: license search must match Vlad via its weapons tag (v246)');
  if (!X.licenseMatches(lics.find(l=>l.name === 'Minotaur'), 'телепортации')) throw new Error('GO: license search must match Minotaur via its systems tag (v246)');
  if (!X.licenseMatches(lics.find(l=>l.name === 'Lich'), 'системы')) throw new Error('GO: license search must match Lich via the counter word (v246)');
  // все 38 лицензий: оружия/системы — только теги, без прозы (нет предложений с точками)
  for (const l of lics){
    const v = X.LICENSE_VIBE[l.name];
    if (!v) continue;
    if (/\.\s/.test(v.weapons) || /\.\s/.test(v.systems)) throw new Error('GO: license ' + l.name + ' must not have prose in weapons/systems (v246)');
  }
})();
// PHASE GP (v247, обновлена в v253): единый формат строк фреймов в лицензиях — имя + ровно
// та же строка, что в списке фреймов (frameRowFull: роль+теги; v250 временно показывала
// только теги frameRowSub); фрейм без тегов показывает свою роль; Gilgamesh «Больше зарядов».
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // один фрейм с тегами: имя + та же строка, что frameRowFull
  const vladRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Vlad'));
  if (!vladRow.includes('<b>Фрейм:</b> Влад — ' + X.frameRowFull('Vlad'))) throw new Error('GP: the license frame line must show the name + the exact role+tags from the frame list (v253 — frameRowFull)');
  if (vladRow.includes('class="vibe-lines"')) throw new Error('GP: the license row must not use .vibe-lines (v247 — hairlines removed)');
  if (!vladRow.includes('class="lic-vibe"')) throw new Error('GP: the license row must use .lic-vibe (v247)');
  // два фрейма: имена различают, теги — те же, что в списке фреймов
  const tokRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Tokugawa'));
  if (!tokRow.includes('<b>Фрейм 1:</b> Токугава — ' + X.frameRowFull('Tokugawa'))) throw new Error('GP: Tokugawa Фрейм 1 must show the name + the exact role+tags (v253 — frameRowFull)');
  if (!tokRow.includes('<b>Фрейм 2:</b> Энкиду — ' + X.frameRowFull('Enkidu'))) throw new Error('GP: Tokugawa Фрейм 2 must show the variant name + its own role+tags (v253 — frameRowFull)');
  // фрейм без тега: роль вместо тегов (v253), без висячего тире
  const gengRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Genghis'));
  if (!gengRow.includes('<b>Фрейм 1:</b> Чингис — ' + X.frameRowFull('Genghis') + '</p>')) throw new Error('GP: a tagless frame must show its role in licenses (v253 — frameRowFull)');
  if (gengRow.includes(' —</p>') || gengRow.includes(', </p>')) throw new Error('GP: a tagless frame line must not end with a dangling dash or comma (v248)');
  // Gilgamesh: «больше зарядов» — и в списке фреймов, и в строке лицензии
  if (X.frameRowSub('Gilgamesh') !== 'Больше зарядов') throw new Error('GP: Gilgamesh must show «Больше зарядов» (v247)');
  const gilRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Gilgamesh'));
  if (!gilRow.includes('<b>Фрейм:</b> Гильгамеш — ' + X.frameRowFull('Gilgamesh'))) throw new Error('GP: the Gilgamesh license row must show role + the new tag (v253)');
  if (gilRow.includes('Заряды')) throw new Error('GP: the old «Заряды» tag must be gone (v247)');
})();
// PHASE GQ (v248): одна строка фрейма — роль + теги (каждый с заглавной);
// у GMS — только роль (название ядра из строки убрано); Наполеон —
// «Уменьшение урона».
// v249: отдельная строка роли из строки лицензии удалена — дублирование v248 закрыто.
// v253: в строках лицензий снова роль+теги (frameRowFull), как в списке фреймов;
// роль лицензии по-прежнему не показывается отдельно — это роль ФРЕЙМА.
(function(){
  const { X, S, DB, elements } = runEval({});
  // capList: каждый тег с заглавной
  if (X.capList('регенерация, гигант') !== 'Регенерация, Гигант') throw new Error('GQ: capList must capitalize each tag');
  if (X.capList('убийца гигантов, маленький') !== 'Убийца гигантов, Маленький') throw new Error('GQ: capList must capitalize each tag');
  if (X.capList('') !== '') throw new Error('GQ: capList of an empty string must be empty');
  if (X.capList('жертва, дроны') !== 'Жертва, Дроны') throw new Error('GQ: capList must capitalize the second tag too');
  // frameRowFull: роль + теги одной строкой
  if (X.frameRowFull('Saladin') !== 'Танк-Защитник, Бафер защиты, Гигант') throw new Error('GQ: Saladin must show role + tag in one line');
  if (X.frameRowFull('Balor') !== 'Штурмовик/Танк, Ближний бой, Регенерация, Гигант') throw new Error('GQ: Balor must show role + tags in one line');
  if (X.frameRowFull('Barbarossa') !== 'Артиллерия/Танк, Дальняя дистанция, Рельсотрон, Гигант') throw new Error('GQ: Barbarossa must show role + tags in one line');
  if (X.frameRowFull('Iskander') !== 'Контролер, Минное поле, Средняя дистанция, Гигант') throw new Error('GQ: Iskander must show role + tag in one line');
  if (X.frameRowFull('Sunzi') !== 'Поддержка-Контролер, Средняя дистанция, Телепортация') throw new Error('GQ: Sunzi must show role + tag in one line');
  if (X.frameRowFull('Sherman') !== 'Штурмовик-Артиллерия, Лазерщик, Средняя-Дальняя дистанция, Опасная зона') throw new Error('GQ: Sherman must show role + tag in one line');
  // v252: Tagetes is a Sherman variant — it shows its OWN role + tag
  // («Артиллерия, Дальняя дистанция, Винтовки», FRAME_VIBE).
  if (X.frameRowFull('Tagetes') !== 'Артиллерия, Дальняя дистанция, Винтовки') throw new Error('GQ: Tagetes must show its own role + tag (v252 — variant frame)');
  if (X.frameRowFull('Gorgon') !== 'Танк-Защитник, Наказание, Ближний бой, Оглушение, Гигант') throw new Error('GQ: Gorgon must show role + tags in one line');
  // Наполеон: роль «Время как броня» → «Уменьшение урона» (v248).
  // NB: capRole капитализирует только первое слово каждой части через запятую
  // («Уменьшение урона», как «Минное поле», «Бафер защиты») — так и задумано.
  if (X.LICENSE_VIBE['Napoleon'].role !== 'танк-контролер, уменьшение урона') throw new Error('GQ: the Napoleon role must be «уменьшение урона» (v248)');
  if (X.frameRowFull('Napoleon') !== 'Танк-Контролер, Уменьшение урона, Маленький') throw new Error('GQ: Napoleon must show «Уменьшение урона» (v248)');
  if (JSON.stringify(X.LICENSE_VIBE).includes('Время как броня')) throw new Error('GQ: the old Napoleon role «Время как броня» must be gone (v248)');
  // фрейм без тега — только роль, без висячей запятой
  if (X.frameRowFull('Genghis') !== 'Штурмовик-Поджигатель, Ближний бой') throw new Error('GQ: a tagless frame must show only its role (v248)');
  if (X.frameRowFull('Hydra') !== 'Штурмовик-Контролер, Дроны, Средняя дистанция') throw new Error('GQ: Hydra must show only its role (v248)');
  if (X.frameRowFull('Raleigh') !== 'Штурмовик, Старый солдат, Дальний бой с перезарядкой') throw new Error('GQ: Raleigh must show only its role (v248)');
  // инвариант: теги в frameRowFull — те же, что в frameRowSub (побайтово)
  if (X.frameRowFull('Vlad') !== X.frameRoleLine('Vlad') + ', ' + X.frameRowSub('Vlad')) throw new Error('GQ: frameRowFull must be role + frameRowSub (v248)');
  if (X.frameRowFull('Balor') !== X.frameRoleLine('Balor') + ', ' + X.frameRowSub('Balor')) throw new Error('GQ: frameRowFull must be role + frameRowSub (v248)');
  if (X.frameRowFull('Genghis') !== X.frameRoleLine('Genghis')) throw new Error('GQ: a tagless frameRowFull must equal its role line (v248)');
  // GMS: только роль — название ядра из строки убрано (v248)
  if (X.frameRowFull('Everest') !== 'LL0 Универсал') throw new Error('GQ: the Everest frame row must show only its role (v248 — core name removed)');
  if (X.frameRowFull('Chomolungma') !== 'LL0 Контролер-Хакер') throw new Error('GQ: the Chomolungma frame row must show only its role (v248)');
  if (X.frameRowFull('Sagarmatha') !== 'LL0 Танк') throw new Error('GQ: the Sagarmatha frame row must show only its role (v248)');
  if (X.frameRowSub('Everest') !== '') throw new Error('GQ: a GMS frame has no tags (v248)');
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const frSearch = elements['frameResults'].innerHTML;
  const gmsCore = ['Hyperspec Fuel Injector', 'Гиперспектральный инжектор топлива', 'Advanced Intrusion Package', 'Продвинутый пакет вторжения', 'Rallying Cry', 'Боевой клич'];
  if (gmsCore.some(n=>frSearch.includes(n))) throw new Error('GQ: the frame search rows must not show GMS core names (v248)');
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  const frRules = elements['frameResults'].innerHTML;
  if (gmsCore.some(n=>frRules.includes(n))) throw new Error('GQ: the frame search (all frames) must not show GMS core names (v248)');
  // одна строка в списке: роль + теги в одном <span>
  if (!frRules.includes('<span>Штурмовик/Танк, Ближний бой, Регенерация, Гигант</span>')) throw new Error('GQ: the Balor frame row must show role + tags in one span (v248)');
  if (!frRules.includes('<span>Танк-Защитник, Бафер защиты, Гигант</span>')) throw new Error('GQ: the Saladin frame row must show role + tag in one span (v248)');
  if (!frRules.includes('<span>LL0 Универсал</span>')) throw new Error('GQ: the Everest frame row must show only its role in one span (v248)');
  // карточка фрейма — та же строка, что в списке; Core Power на месте
  const evDet = X.frameDetailHtml('Everest');
  if (!evDet.includes('LL0 Универсал')) throw new Error('GQ: the Everest detail must keep its role line (v248)');
  if (!evDet.includes('Core Power: Hyperspec Fuel Injector') && !evDet.includes('Core Power: Гиперспектральный инжектор топлива')) throw new Error('GQ: the Everest detail must keep its Core Power section (v248)');
  // лицензии: только теги (v250 — роль лицензии убрана полностью;
  // в списке фреймов роль+теги остаются).
  const lics = X.licenseData();
  const balorRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Balor'));
  // v251: Balor is a two-frame license now (Hecatoncheires is its variant)
  if (!balorRow.includes('<b>Фрейм 1:</b> Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант') || !balorRow.includes('<b>Фрейм 2:</b> Гекатонхейр — Штурмовик, Контролер, Средняя дистанция, Дроны, Маленький')) throw new Error('GQ: the Balor license row must show both frames with role + tags (v253)');
  const tokRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Tokugawa'));
  if (!tokRow.includes('<b>Фрейм 1:</b> Токугава — Штурмовик, Перегрев, Ближний бой, Энергия')) throw new Error('GQ: Tokugawa Фрейм 1 must show role + tags (v253)');
  if (!tokRow.includes('<b>Фрейм 2:</b> Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант')) throw new Error('GQ: Tokugawa Фрейм 2 must show its own role + tags (v253)');
  const gengRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Genghis'));
  if (!gengRow.includes('<b>Фрейм 1:</b> Чингис — Штурмовик-Поджигатель, Ближний бой</p>')) throw new Error('GQ: a tagless license frame line must show its role (v253)');
  if (gengRow.includes(' —</p>') || gengRow.includes(', </p>')) throw new Error('GQ: a tagless license frame line must not end with a dangling dash or comma (v248)');
  // v253: роль ФРЕЙМА в строке лицензии есть (внутри строки фрейма — ровно
  // один раз); отдельной строки роли лицензии по-прежнему нет.
  const roleCount = (balorRow.match(/Штурмовик\/Танк, Ближний бой/g) || []).length;
  if (roleCount !== 1) throw new Error('GQ: the Balor frame role must appear exactly once, inside its frame line (v253)');
  if (!balorRow.includes('<b>Фрейм 1:</b> Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант')) throw new Error('GQ: the Balor frame line must show role + tags (v253)');
  if (balorRow.includes('<span>Штурмовик/Танк, Ближний бой</span>')) throw new Error('GQ: the license row must not have a separate role span (v250)');
})();
// PHASE GR (v250, обновлена в v253): роль ЛИЦЕНЗИИ убрана полностью из отображения —
// в строках лицензий роль+теги ФРЕЙМА (frameRowFull), в карточке лицензии строки
// роли нет; описание лицензии (.lic-vibe) dim, имя яркое; поиск по роли
// работает (ищет по данным); в списке фреймов роль+теги на месте.
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // Balor: роль фрейма — внутри строки фрейма (v253); отдельной строки роли нет
  const balorRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Balor'));
  if (balorRow.includes('<span>Штурмовик/Танк, Ближний бой</span>')) throw new Error('GR: the license row must not have a separate role span (v250)');
  const balorRoles = (balorRow.match(/Штурмовик\/Танк, Ближний бой/g) || []).length;
  if (balorRoles !== 1) throw new Error('GR: the Balor frame role must appear exactly once, inside its frame line (v253)');
  // v251: Balor is a two-frame license now (Hecatoncheires is its variant)
  if (!balorRow.includes('<b>Фрейм 1:</b> Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант') || !balorRow.includes('<b>Фрейм 2:</b> Гекатонхейр — Штурмовик, Контролер, Средняя дистанция, Дроны, Маленький')) throw new Error('GR: the Balor frame lines must show role + tags (v253)');
  // Tokugawa: роль — внутри строк фреймов (у обоих фреймов она одна и та же — v253)
  const tokRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Tokugawa'));
  const tokRoles = (tokRow.match(/Штурмовик, Перегрев, Ближний бой/g) || []).length;
  if (tokRoles !== 2) throw new Error('GR: the Tokugawa/Enkidu role must appear once per frame line (v253)');
  if (tokRow.includes('<span>Штурмовик, Перегрев, Ближний бой</span>')) throw new Error('GR: the Tokugawa license row must not have a separate role span (v250)');
  if (!tokRow.includes('<b>Фрейм 1:</b> Токугава — Штурмовик, Перегрев, Ближний бой, Энергия') || !tokRow.includes('<b>Фрейм 2:</b> Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант')) throw new Error('GR: the Tokugawa frame lines must show role + tags (v253)');
  // все 38 лицензий: нет отдельной строки роли, роли нет в строке вообще
  for (const l of lics){
    const v = X.LICENSE_VIBE[l.name];
    if (!v) continue;
    const row = X.licenseRowInfoHtml(l);
    const role = X.capRole(v.role);
    if (row.includes('<span>' + role + '</span>')) throw new Error('GR: license ' + l.name + ' must not have a separate role span (v250)');
    // v253: the FRAME role lives inside frame lines — every <p> must be a
    // weapons/systems line or a frame line, never a standalone role line.
    const ps = row.match(/<p>/g) || [];
    const framePs = row.match(/<p><b>(Оружие и системы|Фрейм)/g) || [];
    if (ps.length !== framePs.length) throw new Error('GR: license ' + l.name + ' must not have a standalone role line (v253)');
  }
  // описание dim, имя — вне dim-блока (яркое)
  if (!html.includes('.lic-vibe { margin:10px 0 0; font-size:12px; color:var(--dim); }')) throw new Error('GR: .lic-vibe must be dim (v249)');
  // v251: Balor is a two-frame license now — the row name is the license name
  if (!(balorRow.indexOf('<b>HORUS: Балор</b>') < balorRow.indexOf('class="lic-vibe"'))) throw new Error('GR: the license name must stay outside the dim description block (v253 — two-frame name is the base frame Russian name)');
  // поиск по роли работает (ищет по данным, а не по отображению)
  if (!X.licenseMatches(lics.find(l=>l.name === 'Balor'), 'ближний бой')) throw new Error('GR: license search by role must still work (v250)');
  if (!X.licenseMatches(lics.find(l=>l.name === 'Vlad'), 'ловчий')) throw new Error('GR: license search by role must still work (v250)');
  X.showLicenseResults('ближний бой', elements['licenseResults']);
  if (!elements['licenseResults'].innerHTML.includes('HORUS: Балор')) throw new Error('GR: license search for «ближний бой» must find Balor (v253 — two-frame name)');
  // карточка лицензии — строки роли нет (v250)
  const vladDet = X.licenseDetailHtml('Vlad');
  if (vladDet.includes('Контролер-Штурмовик, Ловчий, Ближний бой')) throw new Error('GR: the license detail must not show the role (v250)');
})();
// PHASE GS (v250, обновлена в v253): роль ЛИЦЕНЗИИ убрана полностью — строки фреймов
// в лицензиях теперь роль+теги (frameRowFull); карточка лицензии без строки роли;
// список фреймов не тронут (роль+теги, frameRowFull); Minotaur — роль без «живой лабиринт».
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // Balor: «Фрейм: Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант» (роль+теги)
  const balorRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Balor'));
  // v251: Balor is a two-frame license now (Hecatoncheires is its variant)
  if (!balorRow.includes('<b>Фрейм 1:</b> Балор — Штурмовик/Танк, Ближний бой, Регенерация, Гигант') || !balorRow.includes('<b>Фрейм 2:</b> Гекатонхейр — Штурмовик, Контролер, Средняя дистанция, Дроны, Маленький')) throw new Error('GS: the Balor license row must show both frames with role + tags (v253)');
  // Tokugawa: «Фрейм 1: Токугава — Штурмовик, Перегрев, Ближний бой, Энергия» / «Фрейм 2: Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант»
  const tokRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Tokugawa'));
  if (!tokRow.includes('<b>Фрейм 1:</b> Токугава — Штурмовик, Перегрев, Ближний бой, Энергия') || !tokRow.includes('<b>Фрейм 2:</b> Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант')) throw new Error('GS: the Tokugawa license row must show role + tags (v253)');
  // Minotaur: роль без «живой лабиринт», строки фреймов — роль+теги
  if (X.LICENSE_VIBE['Minotaur'].role !== 'контролер-танк, ближний бой') throw new Error('GS: the Minotaur role must be «контролер-танк, ближний бой» (v250)');
  if (JSON.stringify(X.LICENSE_VIBE).includes('живой лабиринт')) throw new Error('GS: «живой лабиринт» must be gone from LICENSE_VIBE (v250)');
  const minRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Minotaur'));
  if (!minRow.includes('<b>Фрейм 1:</b> Минотавр — Контролер-Танк, Ближний бой, Стена') || !minRow.includes('<b>Фрейм 2:</b> Календула — Контролер-Танк, Ближний бой, Пустота')) throw new Error('GS: the Minotaur license row must show role + tags (v253)');
  if (X.frameRowFull('Minotaur') !== 'Контролер-Танк, Ближний бой, Стена') throw new Error('GS: the Minotaur frame row must show the new role + tag (v250)');
  if (X.frameRowFull('Calendula') !== 'Контролер-Танк, Ближний бой, Пустота') throw new Error('GS: the Calendula frame row must show its own tag «Пустота» (v252 — variant frames show their own tags)');
  // поиск «живой лабиринт» больше не находит Минотавра (задумано)
  if (X.licenseMatches(lics.find(l=>l.name === 'Minotaur'), 'живой лабиринт')) throw new Error('GS: license search for «живой лабиринт» must not find Minotaur (v250)');
  if (X.frameMatches('Minotaur', 'живой лабиринт')) throw new Error('GS: frame search for «живой лабиринт» must not match Minotaur (v250)');
  if (X.frameMatches('Calendula', 'живой лабиринт')) throw new Error('GS: frame search for «живой лабиринт» must not match Calendula (v250)');
  // карточка лицензии — строки роли нет, гранты и источник на месте
  const vladDet = X.licenseDetailHtml('Vlad');
  if (vladDet.includes('Контролер-Штурмовик, Ловчий, Ближний бой')) throw new Error('GS: the license detail must not show the role (v250)');
  if (!vladDet.includes('grant-row')) throw new Error('GS: the license detail must keep its grants (v250)');
  const kiddDet = X.licenseDetailHtml('Kidd');
  if (!kiddDet.includes('Источник: No Room for a Wallflower, Act 1')) throw new Error('GS: the license detail must keep its source (v250)');
  // список фреймов не тронут — роль+теги на месте
  if (X.frameRowFull('Balor') !== 'Штурмовик/Танк, Ближний бой, Регенерация, Гигант') throw new Error('GS: the frame list must keep role + tags (v250)');
  if (X.frameRowFull('Saladin') !== 'Танк-Защитник, Бафер защиты, Гигант') throw new Error('GS: the frame list must keep role + tags (v250)');
  X.toggleLicenseFilter(false);
  X.showFrameResults('', elements['frameResults']);
  if (!elements['frameResults'].innerHTML.includes('Штурмовик/Танк, Ближний бой, Регенерация, Гигант')) throw new Error('GS: the frame search must keep role + tags (v250)');
})();
// PHASE GT (v251): 7 фреймов из пяти книг — варианты базовых фреймов
// (поле variant в .lcp), пропущенные импортом v243; их пустые лицензии
// влиты в базовые, лицензий стало 38. Вариантные фреймы показывают тег
// базовой лицензии (известное ограничение v245 — закрыто в v252, см. фазу GU).
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  if (lics.length !== 38) throw new Error('GT: licenseData() must return 38 licenses, got ' + lics.length);
  for (const n of ['Empakaai','Amber Phantom','Lycan','Kutuzov','Taraxacum','Hecatoncheires','Tagetes']) {
    if (lics.some(l=>l.name === n)) throw new Error('GT: there must be no ' + n + ' license (v251 — variant frame)');
    if (X.LICENSE_VIBE[n]) throw new Error('GT: LICENSE_VIBE must not hold ' + n + ' (v251)');
    if (X.LICENSE_SOURCE[n]) throw new Error('GT: LICENSE_SOURCE must not hold ' + n + ' (v251)');
  }
  if (Object.keys(X.LICENSE_VIBE).length !== 38) throw new Error('GT: LICENSE_VIBE must hold 38 licenses (v251)');
  // variant frames share the base license
  const shares = [['Empakaai','Blackbeard'],['Amber Phantom','Metalmark'],['Lycan','Manticore'],['Kutuzov','Napoleon'],['Taraxacum','Lancaster'],['Hecatoncheires','Balor'],['Tagetes','Sherman']];
  for (const [f, base] of shares) {
    if (DB.frames[f].lic !== base) throw new Error('GT: frame ' + f + ' must share the ' + base + ' license (v251)');
    if (DB.frames[f].ll !== 2) throw new Error('GT: frame ' + f + ' must stay LL2 (v251)');
  }
  // base licenses now grant 2 frames at rank II
  for (const base of ['Blackbeard','Metalmark','Manticore','Napoleon','Lancaster','Balor','Sherman']) {
    const lic = lics.find(l=>l.name === base);
    if (!lic) throw new Error('GT: the ' + base + ' license must exist (v251)');
    if ((lic.ranks[2] || []).filter(g=>g.kind === 'frame').length !== 2) throw new Error('GT: the ' + base + ' license must grant exactly 2 frames at rank II (v251)');
  }
  // Napoleon row: both frames, each with its own tag (v252)
  const napRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Napoleon'));
  if (!napRow.includes('<b>Фрейм 1:</b> Наполеон — Танк-Контролер, Уменьшение урона, Маленький') || !napRow.includes('<b>Фрейм 2:</b> Кутузов — Защитник, Поддержка, Ближний бой, Щиты, Маленький')) throw new Error('GT: the Napoleon license row must show both frames with their own role + tags (v253)');
  const bbRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Blackbeard'));
  if (!bbRow.includes('<b>Фрейм 1:</b> Чёрная Борода — Гладиатор-Убийца, Ближний бой, Гарпун') || !bbRow.includes('<b>Фрейм 2:</b> Эмпакааи — Штурмовик, Ближний бой, Захват')) throw new Error('GT: the Blackbeard license row must show both frames with their own role + tags (v253)');
  // frame sources stay (frames still exist, only their license changed)
  if (X.itemSource('frame', 'Kutuzov') !== 'Operation Winter Scar') throw new Error('GT: the Kutuzov frame must keep its Winter Scar source (v251)');
  if (X.itemSource('frame', 'Empakaai') !== "Siren's Song: A Mountain's Remorse") throw new Error('GT: the Empakaai frame must keep its Siren\'s Song source (v251)');
  if (X.itemSource('frame', 'Tagetes') !== 'Shadow of the Wolf') throw new Error('GT: the Tagetes frame must keep its Shadow of the Wolf source (v251)');
  // v252: variant frames show their OWN tags in the frame list (FRAME_VIBE) —
  // the known v245 limitation is closed by the user's decision.
  if (X.frameRowSub('Kutuzov') !== 'Щиты, Маленький') throw new Error('GT: Kutuzov must show its own tag (v252 — variant frame)');
  if (X.frameRowSub('Empakaai') !== 'Захват') throw new Error('GT: Empakaai must show its own tag (v252 — variant frame)');
  if (X.frameRowSub('Amber Phantom') !== 'Предвидение') throw new Error('GT: Amber Phantom must show its own tag (v252 — variant frame)');
  if (X.frameRowSub('Lycan') !== 'Помехи') throw new Error('GT: Lycan must show its own tag (v252 — variant frame)');
  if (X.frameRowSub('Taraxacum') !== 'Сканирование, Гигант') throw new Error('GT: Taraxacum must show its own tags (v252 — variant frame)');
  // Sagarmatha stays GMS (variant of the GMS frame Everest — no license to share)
  if (DB.frames['Sagarmatha'].lic !== 'GMS' || DB.frames['Sagarmatha'].ll !== 0) throw new Error('GT: Sagarmatha must stay a GMS frame (v251 — its base Everest has no license)');
  if (lics.some(l=>l.name === 'Sagarmatha')) throw new Error('GT: Sagarmatha must not become a license (v251)');
})();
// PHASE GU (v252): вариантные фреймы показывают СВОИ роль+теги (FRAME_VIBE
// по фреймам, решение пользователя 17.11: у лицензии ролей и тегов больше
// нет, только у фреймов). Поиск фрейма — по своему тегу (по базовому — нет,
// где различается); поиск лицензии — по тегу любого её фрейма.
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // FRAME_VIBE: 52 записи — все не-GMS фреймы; GMS здесь нет
  const fvKeys = Object.keys(X.FRAME_VIBE);
  if (fvKeys.length !== 52) throw new Error('GU: FRAME_VIBE must hold 52 frames, got ' + fvKeys.length);
  for (const k of ['Everest', 'Chomolungma', 'Sagarmatha']) if (X.FRAME_VIBE[k]) throw new Error('GU: FRAME_VIBE must not hold the GMS frame ' + k + ' (v252 — GMS stays on GMS_FRAME_ROLE)');
  for (const k of Object.keys(DB.frames)) {
    if (DB.frames[k].src === 'GMS') continue;
    const v = X.FRAME_VIBE[k];
    if (!v || typeof v.role !== 'string' || typeof v.frame !== 'string') throw new Error('GU: FRAME_VIBE must hold role+tags for frame ' + k);
  }
  // все 14 вариантов: своя строка роль+теги (frameRowFull)
  const own = [
    ['Orchis', 'Контролер/Поддержка, Средняя дистанция, Щит'],
    ['Calendula', 'Контролер-Танк, Ближний бой, Пустота'],
    ['Störtebeker', 'Штурмовик, Старый солдат, Дальний бой с перезарядкой, Криты'],
    ['Viceroy', 'Артиллерия, Ракеты, Дальняя дистанция, Залп'],
    ['Enkidu', 'Штурмовик, Перегрев, Ближний бой, Когти, Гигант'],
    ['“Worldkiller” Genghis Mk I', 'Штурмовик-Поджигатель, Ближний бой, Джаггернаут, Гигант'],
    ['Swallowtail (Ranger Variant)', 'Саппорт-Разведчик, Дебафер, Дальняя дистанция, Местность'],
    ['Kutuzov', 'Защитник, Поддержка, Ближний бой, Щиты, Маленький'],
    ['Empakaai', 'Штурмовик, Ближний бой, Захват'],
    ['Amber Phantom', 'Штурмовик, Ближний бой, Предвидение'],
    ['Lycan', 'Защитник, Штурмовик, Ближний бой, Помехи'],
    ['Taraxacum', 'Поддержка, Средняя дистанция, Сканирование, Гигант'],
    ['Hecatoncheires', 'Штурмовик, Контролер, Средняя дистанция, Дроны, Маленький'],
    ['Tagetes', 'Артиллерия, Дальняя дистанция, Винтовки'],
  ];
  for (const [k, want] of own) {
    if (X.frameRowFull(k) !== want) throw new Error('GU: ' + k + ' must show its own role + tags «' + want + '», got «' + X.frameRowFull(k) + '» (v252)');
  }
  // базовые фреймы не изменились; GMS — только подпись роли
  if (X.frameRowFull('Napoleon') !== 'Танк-Контролер, Уменьшение урона, Маленький') throw new Error('GU: Napoleon must keep its role + tag (v252)');
  if (X.frameRowFull('Balor') !== 'Штурмовик/Танк, Ближний бой, Регенерация, Гигант') throw new Error('GU: Balor must keep its role + tags (v252)');
  if (X.frameRowFull('Genghis') !== 'Штурмовик-Поджигатель, Ближний бой') throw new Error('GU: tagless Genghis must keep only its role (v252)');
  if (X.frameRowFull('Everest') !== 'LL0 Универсал') throw new Error('GU: GMS Everest must keep its role label (v252)');
  // поиск фреймов: свой тег находит вариант, базовый — нет (где различается)
  const frameYes = [['Kutuzov', 'щиты'], ['Empakaai', 'захват'], ['Amber Phantom', 'предвидение'], ['Lycan', 'помехи'], ['Taraxacum', 'сканирование'], ['Hecatoncheires', 'дрон'], ['Tagetes', 'винтовки'], ['Orchis', 'щит'], ['Calendula', 'пустота'], ['Störtebeker', 'криты'], ['Viceroy', 'залп'], ['Enkidu', 'когти'], ['“Worldkiller” Genghis Mk I', 'джаггернаут'], ['Swallowtail (Ranger Variant)', 'местность']];
  for (const [k, q] of frameYes) if (!X.frameMatches(k, q)) throw new Error('GU: frame search for «' + q + '» must match ' + k + ' via its own tag (v252)');
  const frameNo = [['Kutuzov', 'уменьшение'], ['Empakaai', 'гарпун'], ['Empakaai', 'гладиатор'], ['Amber Phantom', 'невидимость'], ['Lycan', 'взрыв'], ['Taraxacum', 'дроны'], ['Hecatoncheires', 'регенерация'], ['Tagetes', 'опасная зона'], ['Orchis', 'парирование'], ['Calendula', 'стена'], ['Viceroy', 'самонаведение'], ['Enkidu', 'энергия'], ['Swallowtail (Ranger Variant)', 'изорванность']];
  for (const [k, q] of frameNo) if (X.frameMatches(k, q)) throw new Error('GU: frame search for «' + q + '» must NOT match ' + k + ' anymore (v252 — the base tag is gone from this frame)');
  // поиск лицензий: по тегу любого её фрейма, включая варианты
  const licBy = (name)=>lics.find(l=>l.name === name);
  const licYes = [['Blackbeard', 'захват'], ['Blackbeard', 'гарпун'], ['Balor', 'дрон'], ['Napoleon', 'щиты'], ['Napoleon', 'уменьшение'], ['Metalmark', 'предвидение'], ['Metalmark', 'невидимость'], ['Lancaster', 'сканирование'], ['Minotaur', 'пустота'], ['Minotaur', 'стена'], ['Sherman', 'винтовки'], ['Manticore', 'помехи'], ['Tokugawa', 'когти'], ['Monarch', 'залп'], ['Swallowtail', 'местность'], ['Genghis', 'джаггернаут'], ['Raleigh', 'криты'], ['Black Witch', 'щит']];
  for (const [n, q] of licYes) if (!X.licenseMatches(licBy(n), q)) throw new Error('GU: license search for «' + q + '» must find ' + n + ' (v252 — via a frame tag)');
  if (X.licenseMatches(licBy('Sherman'), 'захват')) throw new Error('GU: license search for «захват» must not find Sherman (v252)');
  if (X.licenseMatches(licBy('Balor'), 'захват')) throw new Error('GU: license search for «захват» must not find Balor (v252)');
  // строки лицензий: каждый фрейм со своим тегом
  const napRow = X.licenseRowInfoHtml(licBy('Napoleon'));
  if (!napRow.includes('<b>Фрейм 2:</b> Кутузов — Защитник, Поддержка, Ближний бой, Щиты, Маленький')) throw new Error('GU: the Napoleon license row must show Kutuzov with its own role + tags (v253)');
  const minRow = X.licenseRowInfoHtml(licBy('Minotaur'));
  if (!minRow.includes('<b>Фрейм 2:</b> Календула — Контролер-Танк, Ближний бой, Пустота')) throw new Error('GU: the Minotaur license row must show Calendula with its own role + tag (v253)');
  const tokRow = X.licenseRowInfoHtml(licBy('Tokugawa'));
  if (!tokRow.includes('<b>Фрейм 2:</b> Энкиду — Штурмовик, Перегрев, Ближний бой, Когти, Гигант')) throw new Error('GU: the Tokugawa license row must show Enkidu with its own role + tags (v253)');
})();

// PHASE GV (v253): строки лицензий — роль+теги фрейма (frameRowFull), а не
// только теги; имя лицензии — русское имя базового фрейма; «Генгис» → «Чингис»;
// заголовки действий систем — на русском (nr).
(function(){
  const { X, S, DB, elements } = runEval({});
  const lics = X.licenseData();
  // имя лицензии — русское имя базового фрейма (все 14 двухфреймовых)
  const want = [['Genghis','HA: Чингис'],['Tokugawa','HA: Токугава'],['Minotaur','HORUS: Минотавр'],['Napoleon','HA: Наполеон'],['Blackbeard','IPS-N: Чёрная Борода'],['Balor','HORUS: Балор'],['Sherman','HA: Шерман'],['Manticore','HORUS: Мантикора'],['Metalmark','SSC: Металлмарк'],['Lancaster','IPS-N: Ланкастер'],['Raleigh','IPS-N: Роли'],['Monarch','SSC: Монарх'],['Black Witch','SSC: Чёрная Ведьма'],['Swallowtail','SSC: Махаон']];
  for (const [name, disp] of want) {
    const lic = lics.find(l=>l.name === name);
    if (X.licenseDispName(lic) !== disp) throw new Error('GV: license ' + name + ' must show «' + disp + '» (v253 — base frame Russian name), got «' + X.licenseDispName(lic) + '»');
  }
  // каждая строка лицензии: каждый фрейм — с ролью+тегами (frameRowFull),
  // фрейм без тегов — со своей ролью; отдельной строки роли лицензии нет
  for (const l of lics){
    const row = X.licenseRowInfoHtml(l);
    for (const r of [1,2,3]) for (const g of (l.ranks[r] || [])) {
      if (g.kind !== 'frame') continue;
      const full = X.frameRowFull(g.key);
      if (!row.includes(full)) throw new Error('GV: license ' + l.name + ' must show frame ' + g.key + ' with role+tags «' + full + '» (v253)');
    }
    const ps = row.match(/<p>/g) || [];
    const framePs = row.match(/<p><b>(Оружие и системы|Фрейм)/g) || [];
    if (ps.length !== framePs.length) throw new Error('GV: license ' + l.name + ' must not have a standalone role line (v253)');
  }
  // Чингис: имя базового фрейма в заголовке лицензии и в описаниях варианта
  const gengRow = X.licenseRowInfoHtml(lics.find(l=>l.name === 'Genghis'));
  if (!gengRow.includes('<b>HA: Чингис</b>')) throw new Error('GV: the Genghis license row must be titled «HA: Чингис» (v253)');
  if (!gengRow.includes('<b>Фрейм 1:</b> Чингис — Штурмовик-Поджигатель, Ближний бой</p>')) throw new Error('GV: the Genghis frame line must show its role (v253 — tagless frame)');
  if (!gengRow.includes('“Убийца миров” Чингис Mk I — Штурмовик-Поджигатель, Ближний бой, Джаггернаут, Гигант')) throw new Error('GV: the Worldkiller frame line must show role + tags (v253)');
  if (JSON.stringify(DB).includes('Генгис')) throw new Error('GV: «Генгис» must be gone from db.js (v253 — Чингис everywhere)');
  if (!DB.frames['“Worldkiller” Genghis Mk I'].tr.includes('Чингис')) throw new Error('GV: the Worldkiller traits must say «Чингис» (v253)');
  // заголовки действий систем — русские имена (nr), а не английские
  const hdr = [['Antilinear Time','Антилинейное время (Быстрая техника):'],['Accelerate','Разгон (Быстрая техника):'],['Total Strength Suite II','Комплект полной силы II (Протокол):'],['Blinkspace Tunneler','Туннелер блинк-пространства (Протокол):'],['Shahnameh','Шахнаме (Быстрая техника):']];
  for (const [n, h] of hdr) {
    const sys = DB.systems.find(x=>x.n === n);
    if (!sys.xr.includes(h)) throw new Error('GV: the ' + n + ' action header must be «' + h + '» (v253)');
    if (sys.xr.includes(n + ' (')) throw new Error('GV: the ' + n + ' action header must not use the English name (v253)');
  }
  // перекрёстные упоминания — русские имена
  const kCheck = DB.systems.find(x=>x.n === 'Forge Clamps');
  if (!kCheck.xr.includes('КОБОЛЬД') || kCheck.xr.includes('KOBOLD')) throw new Error('GV: Forge Clamps must say «КОБОЛЬД», not KOBOLD (v253)');
  // подтверждение сброса — «Эверест» по-русски
  if (!html.includes('Сбросить все поля к пустому листу LL0 (Эверест)?')) throw new Error('GV: reset_confirm must say «Эверест» in Russian (v253)');
})();
// PHASE GW (v254): номера моделей не подсвечиваются — число после «Мк»/«Mk»,
// «D/D», «Weapon»/«Shotgun»/«дробовик», а также склеенное дефисом/слешем
// с буквами («SSC-30», «T-1», «HHS-075», «Тип-3», «obj/00001»).
// Игровые значения подсвечиваются как раньше: кубики, диапазоны («1-6»),
// знаковые числа, значения («Дальность 3», «HP 10», «Взрыв 3»).
(function(){
  const { X, S, DB, elements } = runEval({});
  // негативные: номера моделей — без подсветки
  const noHi = ['Мк 3', 'Mk 3', 'Шит Мк 3', 'D/D 288', 'Devastator/Demolition Weapon 288', 'Heavy Howitzer-Shotgun 155 “Cannibal”', 'тяжёлый гаубичный дробовик 075', 'SSC-30', 'HHS-075', 'HHS-155', 'FORGE-2', 'LGC-04', 'FS-90', 'T-1', 'T-2', 'T-3', 'Линейка Type-II (T-2)', 'Тип-3', 'Type-3', 'obj/00001', 'Hades Mk3', '«Аид Mk3»', 'SOLIDCORE Mk IV', 'Genghis Mk I'];
  for (const s of noHi) {
    if (X.highlightNums(s).includes('wnum')) throw new Error('GW: model number must not be highlighted in «' + s + '» (v254)');
  }
  // реальные тексты из базы: описание D/D 288 и линейки Type-I/II/III
  const dd = DB.weapons.find(w=>w.n === 'D/D 288');
  if (X.highlightNums(dd.xr).includes('<span class="wnum">288</span>')) throw new Error('GW: the D/D 288 RU description must not highlight 288 (v254)');
  if (X.highlightNums(dd.x).includes('<span class="wnum">288</span>')) throw new Error('GW: the D/D 288 EN description must not highlight 288 (v254)');
  for (const w of DB.weapons) {
    if (!/T-[123]/.test(w.xr)) continue;
    if (X.highlightNums(w.xr).includes('T-<span class="wnum">')) throw new Error('GW: the Type line (T-1/T-2/T-3) must not be highlighted (v254)');
  }
  // позитивные: кубики, диапазоны, знаковые числа и значения — подсвечиваются
  if (X.highlightNums('1d3+2 энергетический, Дальность 3, Угроза 3') !== '<span class="wnum">1d3+2</span> энергетический, Дальность <span class="wnum">3</span>, Угроза <span class="wnum">3</span>') throw new Error('GW: dice and values must still be highlighted (v254)');
  if (X.highlightNums('урон 1-6') !== 'урон <span class="wnum">1</span>-<span class="wnum">6</span>') throw new Error('GW: the 1-6 range must highlight both numbers (v254)');
  if (!X.highlightNums('наносит +2 тепла').includes('<span class="wnum">+2</span>')) throw new Error('GW: signed numbers must still be highlighted (v254)');
  if (!X.highlightNums('Defense 10, HP 10').includes('<span class="wnum">10</span>')) throw new Error('GW: stat values must still be highlighted (v254)');
  if (!X.highlightNums('Взрыв 3').includes('<span class="wnum">3</span>')) throw new Error('GW: a tag value (Blast 3) must still be highlighted (v254)');
  // диалог справки по оружию D/D 288 — без подсветки 288
  const rGW = runEval({});
  rGW.X.showRef('weapon', 'D/D 288');
  if (rGW.elements['refDlgBody'].innerHTML.includes('<span class="wnum">288</span>')) throw new Error('GW: the D/D 288 reference dialog must not highlight 288 (v254)');
})();
// PHASE GX (v255): «N SP» не подсвечивается (lab систем, описания, «SP: N»);
// SP-счётчик всегда виден; SP пушек считается в счётчике.
(function(){
  const { X, S, DB, elements } = runEval({});
  // негативные: число перед SP и после «SP: » — без подсветки
  const noHiSP = ['3 SP', '2 SP', '1 SP', 'GMS · LL0 · 2 SP', 'GMS · LL0 · 3 SP', 'Exotic · 2 SP', 'SSC · LL3 · 3 SP', 'SP: 1', 'SP: 2'];
  for (const s of noHiSP) {
    if (X.highlightNums(s).includes('wnum')) throw new Error('GX: SP numbers must not be highlighted in «' + s + '» (v255)');
  }
  // «SPs» — не «SP»: число подсвечивается как раньше
  if (!X.highlightNums('3 SPs').includes('<span class="wnum">3</span>')) throw new Error('GX: a number before SPs must still be highlighted (v255)');
  // значение рядом с SP-числом подсвечивается, само SP-число — нет
  if (X.highlightNums('Дальность 15, 3 SP') !== 'Дальность <span class="wnum">15</span>, 3 SP') throw new Error('GX: a value next to an SP number must still be highlighted (v255)');
  // реальные тексты из базы: lab системы и описание Autopod
  const sysGX = DB.systems.find(s=>s.lab && s.lab.includes('2 SP'));
  if (X.highlightNums(sysGX.lab).includes('wnum')) throw new Error('GX: a system lab with SP must not highlight the number (v255)');
  const autoGX = DB.weapons.find(w=>w.n === 'Autopod');
  if (X.highlightNums(autoGX.xr).includes('SP: <span class="wnum">1</span>')) throw new Error('GX: the Autopod RU description must not highlight the SP cost (v255)');
  if (X.highlightNums(autoGX.x).includes('SP: <span class="wnum">1</span>')) throw new Error('GX: the Autopod EN description must not highlight the SP cost (v255)');
  // spCounterRow — как сообщение готовности: зелёная скрыта в просмотре, видна в редакторе (v294);
  // v328: при 0 SP («ничего не выбрано») счётчик виден и без редактирования — добавляем стартовые системы для проверки скрытия
  if (elements['spCounterRow'].style.display === 'none') throw new Error('GX: the 0-SP counter must stay visible with systems editing OFF (v328)');
  X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
  X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
  X.addSystemByIndex(DB.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
  if (elements['spCounterRow'].style.display !== 'none') throw new Error('GX: the SP counter must hide with systems editing OFF when SP is within budget (v294)');
  X.toggleEdit('systems');
  if (elements['spCounterRow'].style.display === 'none') throw new Error('GX: the SP counter must be visible with systems editing ON (v294)');
  X.toggleEdit('systems');
  // weapSp: 13 пушек с SP, остальные — 0, кастом — своё значение, подмена сейва не проходит
  if (X.weapSp({name:'Terashima Blade'}) !== 2) throw new Error('GX: weapSp must be 2 for Terashima Blade (v255)');
  if (X.weapSp({name:'Autopod'}) !== 1) throw new Error('GX: weapSp must be 1 for Autopod (v255)');
  if (X.weapSp({name:'Legion Nexus'}) !== 2) throw new Error('GX: weapSp must be 2 for Legion Nexus (v255)');
  if (X.weapSp({name:'Chain Axe'}) !== 0) throw new Error('GX: weapSp must be 0 for a weapon without SP (v255)');
  if (X.weapSp({name:'My Custom Weapon', sp: 3}) !== 3) throw new Error('GX: weapSp must take the save value for a custom weapon (v255)');
  if (X.weapSp({name:'Terashima Blade', sp: 99}) !== 2) throw new Error('GX: weapSp must take the book value for a DB weapon (v255)');
  // счётчик: Terashima Blade (2 SP) на маунте — used 6 → 8, переполнение красное
  const tbIdx = DB.weapons.findIndex(w=>w.n === 'Terashima Blade');
  X.addWeaponByIndex(0, tbIdx);
  X.renderLists();
  if (!elements['spCounter'].textContent.includes('использовано 8 из 6')) throw new Error('GX: the SP counter must include weapon SP (v255)');
  if (elements['spCounter'].style.color !== '#ff6b6b') throw new Error('GX: the SP counter must be red on overflow (v255)');
  if (!elements['spCounter'].textContent.includes('перерасход 2')) throw new Error('GX: the SP counter must say the overage in the readiness format (v294)');
  if (elements['spCounterRow'].style.display === 'none') throw new Error('GX: the SP counter must show on overflow even with systems editing OFF (v294)');
  // SP пушки видна в строке lab на маунте
  if (!elements['mounts'].innerHTML.includes('2 SP')) throw new Error('GX: the weapon SP must show in the mount lab line (v255)');
  // пушка без SP не меняет used; её lab — без «0 SP»
  const caIdx = DB.weapons.findIndex(w=>w.n === 'Chain Axe');
  X.addWeaponByIndex(1, caIdx);
  X.renderLists();
  if (!elements['spCounter'].textContent.includes('использовано 8 из 6')) throw new Error('GX: a weapon without SP must not change the counter (v255)');
  if (elements['mounts'].innerHTML.includes('0 SP')) throw new Error('GX: a weapon without SP must not show 0 SP (v255)');
  // SP пушки видна в поиске (Brutus’s Shield — Exotic, доступен без лицензии)
  X.showWeaponResults(0, 'Brutus');
  if (!elements['mountResults-0'].innerHTML.includes('1 SP')) throw new Error('GX: the weapon SP must show in weapon search results (v255)');
  // диалог справки по пушке — «2 SP» видна, но без подсветки
  X.showRef('weapon', 'Terashima Blade');
  const wbody = elements['refDlgBody'].innerHTML;
  if (!wbody.includes('2 SP')) throw new Error('GX: the weapon reference dialog must show the SP (v255)');
  if (wbody.includes('<span class="wnum">2</span> SP')) throw new Error('GX: the weapon reference dialog must not highlight the SP number (v255)');
  // диалог справки по системе — lab с «2 SP» без подсветки
  // (отдельный runEval — ПОСЛЕ всех проверок основного, иначе он подменит
  // глобальный document и рендер основного X уйдёт в чужой стаб)
  const rGX = runEval({});
  rGX.X.showRef('system', sysGX.n);
  if (rGX.elements['refDlgBody'].innerHTML.includes('<span class="wnum">2</span> SP')) throw new Error('GX: the system reference dialog must not highlight the SP number (v255)');
  // встроенное оружие без SP (Latch Drone) не меняет счётчик
  const rGX2 = runEval({});
  // v328: стартовых систем нет — добавляем их явно, чтобы счётчик был 6
  rGX2.X.addSystemByIndex(rGX2.DB.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
  rGX2.X.addSystemByIndex(rGX2.DB.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
  rGX2.X.addSystemByIndex(rGX2.DB.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
  rGX2.X.applyFrame('Lancaster');
  rGX2.X.renderLists();
  if (!rGX2.elements['spCounter'].textContent.includes('использовано 6 из')) throw new Error('GX: the integrated Latch Drone (no SP) must not change the counter (v255)');
})();
// PHASE GY (v256): локальный профиль-сирота (без driveFileId, неактивный)
// получает кнопку удаления; deleteLocalProfile удаляет только запись каталога.
(function(){
  const mkCatalog = activeId => JSON.stringify({active: activeId, profiles: [
    {id:'local-main', name:'Пилот без имени', driveFileId:null, localModifiedAt: 1000},
    {id:'drive-jonas', name:'Джонас Джуниор (JJ)', driveFileId:'file-jonas', modifiedTime:'2026-11-16T10:00:00.000Z', localModifiedAt: 2000},
    {id:'drive-boba', name:'Боба (Шуба)', driveFileId:'file-boba', modifiedTime:'2026-11-15T10:00:00.000Z', localModifiedAt: 3000},
  ]});
  // 1. список: локальный неактивный — с кнопкой удаления; Drive-профили и активный — без изменений
  const storeGY = {'lancer-tracker-profiles-v1': mkCatalog('drive-jonas')};
  const rGY = runEval(storeGY);
  const XGY = rGY.X;
  XGY.renderProfileList();
  const listHtml = rGY.elements['profileList'].innerHTML;
  if (!listHtml.includes("deleteLocalProfile('local-main')")) throw new Error('GY: an inactive local profile must have a delete button (v256)');
  if (!listHtml.includes('Удалить локальный профиль')) throw new Error('GY: the local delete button must say so (v256)');
  if (!listHtml.includes("deleteDriveProfile('drive-boba')")) throw new Error('GY: an inactive Drive profile must keep its Drive delete button (v256)');
  if (!listHtml.includes("switchDriveProfile('drive-boba')")) throw new Error('GY: an inactive Drive profile must keep its Activate button (v256)');
  if (listHtml.includes("deleteDriveProfile('drive-jonas')")) throw new Error('GY: the active profile must not have a Drive delete button (v256)');
  if (listHtml.includes("deleteLocalProfile('drive-jonas')")) throw new Error('GY: the active profile must not have a local delete button (v256)');
  if (listHtml.includes("switchDriveProfile('drive-jonas')")) throw new Error('GY: the active profile must not have an Activate button (v256)');
  if (listHtml.includes('class="btn danger"')) throw new Error('GY: the local delete button must not be a danger button (v256)');
  // 2. удаление: только запись каталога; активный профиль и KEY не тронуты
  const keyBefore = storeGY['lancer-tracker-v1'];
  const activeBefore = XGY.profileCatalog().active;
  XGY.deleteLocalProfile('local-main');
  if (rGY.g.confirmCalls.length !== 1) throw new Error('GY: deleteLocalProfile must ask for confirmation once (v256)');
  const catAfter = JSON.parse(storeGY['lancer-tracker-profiles-v1']);
  if (catAfter.profiles.some(p=>p.id==='local-main')) throw new Error('GY: deleteLocalProfile must remove the local profile from the catalog (v256)');
  if (catAfter.profiles.length !== 2) throw new Error('GY: deleteLocalProfile must remove only one profile (v256)');
  if (catAfter.active !== activeBefore) throw new Error('GY: deleteLocalProfile must not change the active profile (v256)');
  if (storeGY['lancer-tracker-v1'] !== keyBefore) throw new Error('GY: deleteLocalProfile must not touch the pilot data slot (v256)');
  const listAfter = rGY.elements['profileList'].innerHTML;
  if (!listAfter.includes('Джонас Джуниор')) throw new Error('GY: the list must re-render after deletion (v256)');
  if (listAfter.includes('Пилот без имени')) throw new Error('GY: the deleted profile must be gone from the list (v256)');
  // 3. отказ от confirm — ничего не удаляется
  // (отдельный runEval — ПОСЛЕ всех проверок основного, иначе он подменит
  // глобальный document и рендер основного X уйдёт в чужой стаб)
  const storeGY2 = {'lancer-tracker-profiles-v1': mkCatalog('drive-jonas')};
  const rGY2 = runEval(storeGY2);
  rGY2.g.window.confirm = m => { rGY2.g.confirmCalls.push(m); return false; };
  const before2 = storeGY2['lancer-tracker-profiles-v1'];
  rGY2.X.deleteLocalProfile('local-main');
  if (storeGY2['lancer-tracker-profiles-v1'] !== before2) throw new Error('GY: declining the confirm must not delete anything (v256)');
  if (rGY2.g.confirmCalls.length !== 1) throw new Error('GY: deleteLocalProfile must ask for confirmation once even when declined (v256)');
  // 4. вызовы для Drive-профиля, активного профиля и несуществующего id — no-op
  const storeGY3 = {'lancer-tracker-profiles-v1': mkCatalog('drive-jonas')};
  const rGY3 = runEval(storeGY3);
  const before3 = storeGY3['lancer-tracker-profiles-v1'];
  rGY3.X.deleteLocalProfile('drive-boba');
  rGY3.X.deleteLocalProfile('drive-jonas');
  rGY3.X.deleteLocalProfile('no-such-id');
  if (storeGY3['lancer-tracker-profiles-v1'] !== before3) throw new Error('GY: deleteLocalProfile must be a no-op for Drive, active and missing profiles (v256)');
  if (rGY3.g.confirmCalls.length !== 0) throw new Error('GY: deleteLocalProfile must not ask for confirmation on a no-op call (v256)');
  // 5. активный локальный профиль — без кнопки удаления, с кнопкой сохранения в Drive
  const storeGY4 = {'lancer-tracker-profiles-v1': mkCatalog('local-main')};
  const rGY4 = runEval(storeGY4);
  rGY4.X.renderProfileList();
  const listHtml4 = rGY4.elements['profileList'].innerHTML;
  if (!listHtml4.includes("saveProfileToDrive('local-main')")) throw new Error('GY: the active local profile must keep its Drive save button (v256)');
  if (listHtml4.includes("deleteLocalProfile('local-main')")) throw new Error('GY: the active local profile must not have a delete button (v256)');
  if (listHtml4.includes("deleteDriveProfile('local-main')")) throw new Error('GY: the active local profile must not have a Drive delete button (v256)');
})();
// PHASE GZ (v257): дроби «1/2»/«1/4» не подсвечиваются; .dbinfo span скоуплен
// до прямых потомков, поэтому вложенные .wnum в описаниях поиска — инлайн.
(function(){
  const rGZ = runEval({});
  const XGZ = rGZ.X;
  // 1. дроби целиком без подсветки (ни числитель, ни знаменатель)
  if (XGZ.highlightNums('размера 1/2, чтобы ехать') !== 'размера 1/2, чтобы ехать') throw new Error('GZ: the 1/2 fraction must not be highlighted at all (v257)');
  if (XGZ.highlightNums('размер 1/4') !== 'размер 1/4') throw new Error('GZ: the 1/4 fraction must not be highlighted at all (v257)');
  if (XGZ.highlightNums('12/34') !== '12/34') throw new Error('GZ: a multi-digit fraction must not be highlighted (v257)');
  // 2. не-дроби подсвечиваются как раньше
  if (XGZ.highlightNums('1/раунд на персонажа') !== '<span class="wnum">1</span>/раунд на персонажа') throw new Error('GZ: 1/round must still be highlighted (v257)');
  if (XGZ.highlightNums('урон 1-6') !== 'урон <span class="wnum">1</span>-<span class="wnum">6</span>') throw new Error('GZ: the 1-6 range must still highlight both numbers (v257)');
  if (XGZ.highlightNums('1d6+2 энергетический') !== '<span class="wnum">1d6+2</span> энергетический') throw new Error('GZ: dice must still be highlighted (v257)');
  if (!XGZ.highlightNums('наносит +2 тепла').includes('<span class="wnum">+2</span>')) throw new Error('GZ: signed numbers must still be highlighted (v257)');
  if (!XGZ.highlightNums('Дальность 3').includes('<span class="wnum">3</span>')) throw new Error('GZ: plain values must still be highlighted (v257)');
  // 3. CSS: только прямые потомки .dbinfo — блочные
  if (!html.includes('.dbinfo > span { display:block; font-size:13px; color:var(--dim);')) throw new Error('GZ: only direct-child .dbinfo spans may be block-level (v257)');
  if (html.includes('.dbinfo span { display:block;')) throw new Error('GZ: the broad .dbinfo span rule must be gone (v257)');
  // 4. строка поиска «Расширенный отсек»: дробь — обычным текстом
  XGZ.showSystemResults('расширенный');
  const boxExp = rGZ.elements['systemResults'].innerHTML;
  if (!boxExp.includes('Расширенный отсек')) throw new Error('GZ: the Expanded Compartment system must be found (v257)');
  if (!boxExp.includes('размера 1/2')) throw new Error('GZ: the 1/2 must stay as plain text in the search row (v257)');
  if (boxExp.includes('<span class="wnum">1</span>/') || boxExp.includes('/<span class="wnum">2</span>')) throw new Error('GZ: the 1/2 in the search row must not be highlighted (v257)');
  // 5. строка поиска «Авторская покраска»: числа — в .wnum ВНУТРИ .dim-описания
  XGZ.showSystemResults('покраска');
  const boxPaint = rGZ.elements['systemResults'].innerHTML;
  if (!boxPaint.includes('Авторская покраска')) throw new Error('GZ: the Custom Paint Job system must be found (v257)');
  const dimIdx = boxPaint.indexOf('<span class="dim"');
  if (dimIdx < 0) throw new Error('GZ: the search row must have a .dim description (v257)');
  const wnumIdx = boxPaint.indexOf('<span class="wnum">', dimIdx);
  if (wnumIdx < 0) throw new Error('GZ: the description must contain a highlighted number (v257)');
  const dimClose = boxPaint.indexOf('</span></div>', dimIdx);
  if (dimClose < 0 || wnumIdx > dimClose) throw new Error('GZ: the highlighted number must sit inside the .dim description, not on its own line (v257)');
  if (!boxPaint.includes('<span class="wnum">6</span>') || !boxPaint.includes('<span class="wnum">1</span>')) throw new Error('GZ: the 6 and the 1 in the paint description must be highlighted (v257)');
})();
// PHASE HA (v258): поиск и детали лицензии/фрейма — полноэкранный вид
// вместо диалога: вид заменяет основной экран (вкладки+навбар скрыты),
// инпут — обычное видимое поле (без автофокуса и blur-хака), внизу вида —
// панель «Закрыть» в стилях навбара; «Назад» идёт по стеку видов.
(function(){
  // 1. статика: диалога поиска нет, есть вид и панель «Закрыть»
  if (staticHtml.includes('id="searchDlg"')) throw new Error('HA: the search dialog must be gone (v258)');
  if (staticHtml.includes('dialog#searchDlg')) throw new Error('HA: the search dialog CSS must be gone (v258)');
  if (!staticHtml.includes('id="searchView"')) throw new Error('HA: the search view must exist (v258)');
  if (!staticHtml.includes('class="view-close-bar"')) throw new Error('HA: the bottom close bar must exist (v258)');
  if (!staticHtml.includes('view-close-bar"><button type="button" onclick="searchDlgBack()"')) throw new Error('HA: the bottom close bar must go back one step like the Back button (v286)');
  if (!staticHtml.includes('view-close-bar"><button type="button" onclick="closePilotGearPicker()"')) throw new Error('HA: the pilot gear close bar must still close its picker (v286)');
  if (!staticHtml.includes('view-close-bar"><button type="button" onclick="closeCoreBonusPicker()"')) throw new Error('HA: the CB close bar must still close its picker (v286)');
  if (!staticHtml.includes('id="mainNav"') || !staticHtml.includes('id="mainContent"')) throw new Error('HA: nav and main must have ids for hiding (v258)');
  // панель «Закрыть» — те же стили, что у навбара (общий селектор)
  if (!html.includes('nav, .view-close-bar { position:fixed;')) throw new Error('HA: the close bar must share the navbar styles (v258)');
  if (!html.includes('.view-close-bar button { color:var(--hud-amber);')) throw new Error('HA: the close button must be amber like the active tab (v258)');
  // blur-хак v61/v62 убран: ни focus(), ни blur() для поиска
  if (/openSearch[\s\S]{0,600}activeElement\.blur/.test(html)) throw new Error('HA: the v61/v62 blur hack must be gone (v258)');
  if (/openSearch[\s\S]{0,600}inp\.focus\(\)/.test(html)) throw new Error('HA: openSearch must not focus the input (v258)');
  const rHA = runEval({});
  const XHA = rHA.X;
  // 2. открытие поиска: вид виден, вкладки+навбар скрыты, инпут не в фокусе
  // v339: на свежем сейве экран «Начало» открыт сам — закрываем его, чтобы
  // тестировать поиск с главной (иначе закрытие поиска возвращало бы в «Начало»)
  if (XHA.startViewOpen()) XHA.closeStart();
  XHA.openSearch('system');
  if (!XHA.searchViewOpen()) throw new Error('HA: openSearch must show the view (v258)');
  if (rHA.elements['mainContent'].style.display !== 'none') throw new Error('HA: the view must hide the main content (v258)');
  if (rHA.elements['mainNav'].style.display !== 'none') throw new Error('HA: the view must hide the navbar (v258)');
  if (rHA.g.document.activeElement) throw new Error('HA: the search input must not be focused on open (v258)');
  if (!rHA.elements['searchDlgResults'].innerHTML.includes('Заряды HEX образца Б')) throw new Error('HA: the search view must show results (v258)');
  // 3. деталь лицензии: тот же вид, вкладки+навбар по-прежнему скрыты
  XHA.showLicenseDetail('Balor', 'search');
  if (!XHA.searchViewOpen()) throw new Error('HA: the license detail must stay in the same view (v258)');
  if (rHA.elements['mainContent'].style.display !== 'none' || rHA.elements['mainNav'].style.display !== 'none') throw new Error('HA: the license detail must keep the main content and navbar hidden (v258)');
  if (!rHA.elements['searchDlgResults'].innerHTML.includes('Ранг I') && !rHA.elements['searchDlgResults'].innerHTML.includes('Rank I')) throw new Error('HA: the license detail must show ranks (v258)');
  // 4. деталь фрейма из лицензии, «Назад» — обратно к лицензии
  XHA.showFrameDetail('Balor');
  if (!rHA.elements['searchDlgResults'].innerHTML.includes('Core Power')) throw new Error('HA: the frame detail must show Core Power (v258)');
  XHA.frameDetailBack();
  if (!rHA.elements['searchDlgResults'].innerHTML.includes('Ранг I') && !rHA.elements['searchDlgResults'].innerHTML.includes('Rank I')) throw new Error('HA: back from the frame must return to the license detail (v258)');
  // 5. закрытие вида: основной экран возвращается, инпута нет на экране
  XHA.closeSearchDlg();
  if (XHA.searchViewOpen()) throw new Error('HA: closeSearchDlg must hide the view (v258)');
  if (rHA.elements['mainContent'].style.display !== '' || rHA.elements['mainNav'].style.display !== '') throw new Error('HA: closing the view must restore the main content and navbar (v258)');
  if (rHA.elements['searchView'].style.display !== 'none') throw new Error('HA: after closing, the search input must not be on screen (v258)');
  // 6. браузерное Назад из вида поиска закрывает вид и возвращает вкладку
  // (эхо-popstate от закрытия в шаге 5 — сначала потребить, как в FI:
  // в стабе history ненастоящая, эхо само не прилетает)
  XHA.onDlgPopstate(); // эхо от closeSearchDlg: подавляется флагом
  XHA.openSearch('license');
  if (!XHA.searchViewOpen()) throw new Error('HA: the view must open again (v258)');
  XHA.onDlgPopstate();
  if (XHA.searchViewOpen()) throw new Error('HA: browser Back from the search view must close the view (v258)');
  if (rHA.elements['mainContent'].style.display !== '' || rHA.elements['mainNav'].style.display !== '') throw new Error('HA: browser Back must restore the main content and navbar (v258)');
})();
// PHASE HB (v259): закрытие вида поиска возвращает скролл главной —
// отложенно, двойным rAF (как в showTab), а не синхронно: синхронный
// scrollTo сразу после display='' не прилипал, и страница открывалась
// в самом верху (регрессия v258).
(function(){
  // 1. статика: в общем fullscreenViewHide (v260) — двойной rAF,
  // синхронного scrollTo нет; searchViewHide делегирует ему
  const hideFn = html.slice(html.indexOf('function fullscreenViewHide('), html.indexOf('function fullscreenViewOpen('));
  if (!hideFn.includes('requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo(0,y)))')) throw new Error('HB: fullscreenViewHide must restore the scroll via double rAF like showTab (v259)');
  if (hideFn.includes('window.scrollTo(0, fullscreenReturnScroll)')) throw new Error('HB: fullscreenViewHide must not scroll synchronously (v259)');
  const searchHideFn = html.slice(html.indexOf('function searchViewHide()'), html.indexOf('function searchViewOpen()'));
  if (!searchHideFn.includes("fullscreenViewHide('searchView')")) throw new Error('HB: searchViewHide must delegate to fullscreenViewHide (v260)');
  const storeHB = {};
  storeHB['lancer-tracker-v1'] = JSON.stringify({ pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}]}, mech:{frame:'Blackbeard'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
  // v339: не свежий сейв — экран «Начало» не открывается сам, иначе закрытие
  // поиска возвращало бы в «Начало» (а не на главную) и ломало бы подсчёт скроллов
  const rHB = runEval(storeHB);
  const XHB = rHB.X;
  // rAF в стабе — no-op: заменяем на очередь колбэков, чтобы прогнать их вручную
  const rafQ = [];
  global.requestAnimationFrame = cb => { rafQ.push(cb); return 0; };
  const flushRaf = () => { while (rafQ.length) rafQ.shift()(); };
  // window.scrollTo в стабе — no-op: записываем вызовы
  const scrolls = [];
  rHB.g.window.scrollTo = (x, y) => { scrolls.push(y); };
  // 2. сценарий (а): просто открыть/закрыть поиск без добавления
  rHB.g.window.scrollY = 500;
  XHB.openSearch('weapon', 0);
  if (!XHB.searchViewOpen()) throw new Error('HB: the view must open (v259)');
  scrolls.length = 0; // scrollTo(0,0) при открытии не считаем
  XHB.closeSearchDlg();
  if (XHB.searchViewOpen()) throw new Error('HB: the view must close (v259)');
  if (scrolls.length) throw new Error('HB: the scroll must NOT be restored synchronously on close (v259)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 500) throw new Error('HB: after the deferred frames the scroll must be restored to 500 (v259), got ' + JSON.stringify(scrolls));
  // 3. сценарий (б): добавить оружие из поиска и закрыть — тот же результат
  rHB.g.window.scrollY = 800;
  XHB.openSearch('weapon', 0);
  XHB.addWeaponByIndex(0, 0);
  scrolls.length = 0;
  XHB.closeSearchDlg();
  if (scrolls.length) throw new Error('HB: after adding a weapon the scroll must NOT be restored synchronously (v259)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 800) throw new Error('HB: after adding a weapon and closing, the scroll must be restored to 800 (v259), got ' + JSON.stringify(scrolls));
  // 4. браузерное Назад из вида — тоже через searchViewHide, скролл возвращается
  XHB.onDlgPopstate(); // эхо от closeSearchDlg: подавляется флагом
  rHB.g.window.scrollY = 300;
  XHB.openSearch('system');
  scrolls.length = 0;
  XHB.onDlgPopstate(); // браузерное Назад закрывает вид
  if (XHB.searchViewOpen()) throw new Error('HB: browser Back must close the view (v259)');
  if (scrolls.length) throw new Error('HB: browser Back must not restore the scroll synchronously (v259)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 300) throw new Error('HB: browser Back must restore the scroll to 300 after the deferred frames (v259), got ' + JSON.stringify(scrolls));
})();
// PHASE HC (v260): пикеры кор-бонусов и снаряжения пилота — полноэкранные
// виды, как поиск (v258): вид заменяет основной экран, внизу — панель
// «Закрыть» в стилях навбара, инпут — обычное видимое поле без blur-хака,
// закрытие возвращает основной экран и скролл (двойной rAF), «Назад»
// закрывает вид. Оба пикера — через общие хелперы fullscreenView*.
(function(){
  // 1. статика: диалогов нет, есть виды и панели «Закрыть»
  if (staticHtml.includes('id="cbDlg"') || staticHtml.includes('id="pilotGearDlg"')) throw new Error('HC: the picker dialogs must be gone (v260)');
  if (staticHtml.includes('dialog#cbDlg') || staticHtml.includes('dialog#pilotGearDlg')) throw new Error('HC: the picker dialog CSS must be gone (v260)');
  if (!staticHtml.includes('id="cbView"') || !staticHtml.includes('id="pilotGearView"')) throw new Error('HC: the picker views must exist (v260)');
  if (!staticHtml.includes('view-close-bar"><button type="button" onclick="closeCoreBonusPicker()"')) throw new Error('HC: the Core Bonus view must have a bottom close bar (v260)');
  if (!staticHtml.includes('view-close-bar"><button type="button" onclick="closePilotGearPicker()"')) throw new Error('HC: the pilot gear view must have a bottom close bar (v260)');
  // оба пикера — через общий механизм видов, а не копии (v260)
  if (!html.includes('function fullscreenViewShow(') || !html.includes('function fullscreenViewHide(') || !html.includes('function fullscreenViewOpen(')) throw new Error('HC: the shared fullscreen view helpers must exist (v260)');
  if (!html.includes("fullscreenViewShow('cbView')") || !html.includes("fullscreenViewShow('pilotGearView')")) throw new Error('HC: both pickers must use the shared view helpers (v260)');
  if (html.includes("document.getElementById('cbDlg')") || html.includes("document.getElementById('pilotGearDlg')")) throw new Error('HC: no code must reference the removed dialogs (v260)');
  // blur-хак в пикере снаряжения убран, автофокуса нет
  if (/openPilotGearPicker[\s\S]{0,1000}activeElement\.blur/.test(html)) throw new Error('HC: the blur hack in openPilotGearPicker must be gone (v260)');
  if (/openPilotGearPicker[\s\S]{0,1000}\.focus\(\)/.test(html)) throw new Error('HC: openPilotGearPicker must not focus the input (v260)');
  const storeHC = {};
  storeHC['lancer-tracker-v1'] = JSON.stringify({ pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}]}, mech:{frame:'Blackbeard'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
  // v339: не свежий сейв — экран «Начало» не открывается сам, иначе закрытие
  // пикера возвращало бы в «Начало» (а не на главную) и ломало бы подсчёт скроллов
  const rHC = runEval(storeHC);
  const XHC = rHC.X;
  rHC.S.pilot.licenses = [{name:'Blackbeard', rank:2}, {name:'Lancaster', rank:1}]; // LL3, 1 слот — как в AQ
  // rAF в стабе — no-op: заменяем на очередь колбэков, чтобы прогнать их вручную
  const rafQ = [];
  global.requestAnimationFrame = cb => { rafQ.push(cb); return 0; };
  const flushRaf = () => { while (rafQ.length) rafQ.shift()(); };
  // window.scrollTo в стабе — no-op: записываем вызовы
  const scrolls = [];
  rHC.g.window.scrollTo = (x, y) => { scrolls.push(y); };
  // 2. пикер кор-бонусов: открытие прячет main+nav, закрытие возвращает их и скролл
  rHC.g.window.scrollY = 400;
  XHC.openCoreBonusPicker();
  if (!XHC.cbViewOpen()) throw new Error('HC: openCoreBonusPicker must show the view (v260)');
  if (rHC.elements['mainContent'].style.display !== 'none' || rHC.elements['mainNav'].style.display !== 'none') throw new Error('HC: the Core Bonus view must hide the main content and navbar (v260)');
  if (!rHC.elements['cbList'].innerHTML.includes('cb-row')) throw new Error('HC: the Core Bonus view must show the bonus rows (v260)');
  scrolls.length = 0; // scrollTo(0,0) при открытии не считаем
  XHC.closeCoreBonusPicker();
  if (XHC.cbViewOpen()) throw new Error('HC: closeCoreBonusPicker must hide the view (v260)');
  if (rHC.elements['mainContent'].style.display !== '' || rHC.elements['mainNav'].style.display !== '') throw new Error('HC: closing the Core Bonus view must restore the main content and navbar (v260)');
  if (scrolls.length) throw new Error('HC: the scroll must NOT be restored synchronously on close (v260)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 400) throw new Error('HC: after the deferred frames the scroll must be restored to 400 (v260), got ' + JSON.stringify(scrolls));
  // 3. добавление бонуса из пикера закрывает вид
  scrolls.length = 0; // остаток от шага 2 не считаем
  XHC.openCoreBonusPicker();
  XHC.addCoreBonusByIdx(0);
  if (XHC.cbViewOpen()) throw new Error('HC: adding a Core Bonus must close the view (v260)');
  flushRaf(); scrolls.length = 0; // отложенный возврат скролла из шага 3 — прогнать, чтобы не выстрелил в шаге 4
  // 4. пикер снаряжения: открытие, поиск, закрытие, скролл
  rHC.g.window.scrollY = 650;
  XHC.openPilotGearPicker('Gear');
  if (!XHC.pilotGearViewOpen()) throw new Error('HC: openPilotGearPicker must show the view (v260)');
  if (rHC.elements['mainContent'].style.display !== 'none' || rHC.elements['mainNav'].style.display !== 'none') throw new Error('HC: the pilot gear view must hide the main content and navbar (v260)');
  if (rHC.g.document.activeElement) throw new Error('HC: the pilot gear input must not be focused on open (v260)');
  XHC.renderPilotGearResults('Запас Бахадура');
  if (!rHC.elements['pilotGearResults'].innerHTML.includes('Запас Бахадура')) throw new Error('HC: the pilot gear view must show search results (v260)');
  scrolls.length = 0;
  XHC.closePilotGearPicker();
  if (XHC.pilotGearViewOpen()) throw new Error('HC: closePilotGearPicker must hide the view (v260)');
  if (scrolls.length) throw new Error('HC: the pilot gear scroll must NOT be restored synchronously on close (v260)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 650) throw new Error('HC: after the deferred frames the pilot gear scroll must be restored to 650 (v260), got ' + JSON.stringify(scrolls));
  // 5. браузерное Назад из вида снаряжения закрывает вид
  XHC.onDlgPopstate(); // эхо от closePilotGearPicker: подавляется флагом
  rHC.g.window.scrollY = 200;
  XHC.openPilotGearPicker('Armor');
  XHC.onDlgPopstate(); // браузерное Назад закрывает вид
  if (XHC.pilotGearViewOpen()) throw new Error('HC: browser Back must close the pilot gear view (v260)');
  if (rHC.elements['mainContent'].style.display !== '' || rHC.elements['mainNav'].style.display !== '') throw new Error('HC: browser Back must restore the main content and navbar (v260)');
})();
// PHASE HD (v261): браузерное восстановление скролла при Назад перебивало
// двойной rAF приложения (v259): запись истории создавалась уже после
// scrollTo(0,0), т.е. с позицией 0, и 'auto' возвращал 0 — в реальном
// браузере страница открывалась вверху, а стаб этого не ловил (историю
// браузера он не симулирует). Теперь приложение ставит
// history.scrollRestoration='manual' при старте, а запись истории пушится
// ДО показа вида — скролл при Назад трогает только приложение.
(function(){
  // 1. статика: 'manual' выставляется в bindDlgHistory (вызывается на старте)
  const bindFn = html.slice(html.indexOf('function bindDlgHistory()'), html.indexOf('// v260: общий механизм полноэкранных видов'));
  if (!bindFn.includes("history.scrollRestoration = 'manual'")) throw new Error('HD: bindDlgHistory must set history.scrollRestoration to manual (v261)');
  // 2. порядок: запись истории — ДО показа вида (все три вида)
  const searchOpenFn = html.slice(html.indexOf('function searchDlgOpen()'), html.indexOf('function searchDlgRenderTop()'));
  if (!(searchOpenFn.indexOf('histPush()') < searchOpenFn.indexOf('searchViewShow()'))) throw new Error('HD: searchDlgOpen must push the history entry before showing the view (v261)');
  const cbOpenFn = html.slice(html.indexOf('function openCoreBonusPicker()'), html.indexOf('function closeCoreBonusPicker()'));
  if (!(cbOpenFn.indexOf('histPush()') < cbOpenFn.indexOf("fullscreenViewShow('cbView')"))) throw new Error('HD: openCoreBonusPicker must push the history entry before showing the view (v261)');
  const gearOpenFn = html.slice(html.indexOf('function openPilotGearPicker('), html.indexOf('function closePilotGearPicker()'));
  if (!(gearOpenFn.indexOf('histPush()') < gearOpenFn.indexOf("fullscreenViewShow('pilotGearView')"))) throw new Error('HD: openPilotGearPicker must push the history entry before showing the view (v261)');
  // 3. рантайм: при старте scrollRestoration становится 'manual'
  const storeHD = {};
  storeHD['lancer-tracker-v1'] = JSON.stringify({ pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}]}, mech:{frame:'Blackbeard'}, talents:[], triggers:[], mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{} });
  // v339: не свежий сейв — экран «Начало» не открывается сам, иначе закрытие
  // поиска возвращало бы в «Начало» (а не на главную) и ломало бы подсчёт скроллов
  const rHD = runEval(storeHD);
  const XHD = rHD.X;
  if (rHD.g.history.scrollRestoration !== 'manual') throw new Error('HD: history.scrollRestoration must be manual after startup (v261), got ' + rHD.g.history.scrollRestoration);
  // rAF в стабе — no-op: заменяем на очередь колбэков, чтобы прогнать их вручную
  const rafQ = [];
  global.requestAnimationFrame = cb => { rafQ.push(cb); return 0; };
  const flushRaf = () => { while (rafQ.length) rafQ.shift()(); };
  // window.scrollTo в стабе — no-op: записываем вызовы
  const scrolls = [];
  rHD.g.window.scrollTo = (x, y) => { scrolls.push(y); };
  // 4. сценарий из жалобы: добавить оружие из поиска и закрыть — скролл возвращается
  rHD.g.window.scrollY = 700;
  XHD.openSearch('weapon', 0);
  XHD.addWeaponByIndex(0, 0);
  scrolls.length = 0;
  XHD.closeSearchDlg();
  if (XHD.searchViewOpen()) throw new Error('HD: the view must close after adding a weapon (v261)');
  if (scrolls.length) throw new Error('HD: the scroll must NOT be restored synchronously on close (v261)');
  flushRaf();
  if (scrolls.length !== 1 || scrolls[0] !== 700) throw new Error('HD: after adding a weapon and closing, the scroll must be restored to 700 (v261), got ' + JSON.stringify(scrolls));
  // v284: «← Назад» скрыта через display:none (а не visibility:hidden) — иначе
  // она занимала ~85px в строке, и поле поиска сжималось (скрин: инпут узкий,
  // плейсхолдер обрезан). С display:none инпут — на всю ширину до ✕.
  if (!staticHtml.includes('id="searchDlgBackBtn" style="flex:0 0 auto;display:none"')) throw new Error('HD: the top-row back button must be display:none when hidden, so the search input spans the full row (v284)');
  if (!staticHtml.includes('id="searchDlgBackBtn"')) throw new Error('HD: the search top row must have a back button (v261)');
  if (!staticHtml.includes('onclick="searchDlgBack()"')) throw new Error('HD: the top-row back button must call searchDlgBack (v261)');
  if (!staticHtml.includes('data-i18n="u238"')) throw new Error('HD: the top-row back button must be localized (v261)');
  if (html.includes('onclick="licenseDetailBack()"') || html.includes('onclick="frameDetailBack()"')) throw new Error('HD: the detail cards must not draw their own back button (v261)');
  // рантайм: на верхнем уровне «← Назад» скрыта, в детали — видна
  rHD.g.window.scrollY = 100;
  XHD.openSearch('license');
  if (rHD.elements['searchDlgBackBtn'].style.display !== 'none') throw new Error('HD: at the top search level the back button must be hidden (v261, v284: display:none)');
  if (rHD.elements['searchDlgInput'].style.display === 'none') throw new Error('HD: at the top search level the input must be visible (v261)');
  XHD.showLicenseDetail('Balor', 'search');
  if (rHD.elements['searchDlgBackBtn'].style.display === 'none') throw new Error('HD: in the license detail the back button must be visible (v261, v284: display)');
  if (rHD.elements['searchDlgInput'].style.display !== 'none') throw new Error('HD: in the license detail the input must be hidden (v261)');
  if (rHD.elements['searchDlgTop'].style.justifyContent !== 'space-between') throw new Error('HD: in the detail the top row must spread Back left and X right (v261)');
  if (rHD.elements['searchDlgResults'].innerHTML.includes('licenseDetailBack()')) throw new Error('HD: the license detail must not draw its own back button (v261)');
  // «← Назад» в верхней строке — обратно к результатам поиска
  XHD.licenseDetailBack();
  if (rHD.elements['searchDlgBackBtn'].style.display !== 'none') throw new Error('HD: back from the detail must hide the back button again (v261, v284: display:none)');
  if (!rHD.elements['searchDlgResults'].innerHTML.includes('Balor')) throw new Error('HD: back from the detail must return to the search results (v261)');
})();
// PHASE HE (v262): оружие — сворачиваемые карточки, как системы; шапки секций
// переключают редактирование кликом в любом месте (v262).
// 1. Статика: CSS шапки/тела оружия, сет openWeap, toggleWeapCard, разметка
//    карточки (data-weap, weap-head, weap-body); шапки секций — onclick на div,
//    у кнопок-слайдеров onclick нет (иначе двойное переключение, вариант A).
if (!staticHtml.includes('.weap-head { cursor:pointer; }')) throw new Error('HE: the weapon card header must be clickable (v262)');
if (!staticHtml.includes('.wcard.open .weap-arrow { transform:rotate(90deg); }')) throw new Error('HE: the weapon arrow must rotate when open (v262)');
if (!staticHtml.includes('.weap-body { display:grid; grid-template-rows:minmax(0, 0fr);')) throw new Error('HE: the weapon card body must be a collapsed grid when closed (v403: slide animation)');
if (!staticHtml.includes('.wcard.open .weap-body { grid-template-rows:minmax(0, 1fr);')) throw new Error('HE: the weapon card body must expand its grid when open (v403)');
  if (!staticHtml.includes('.sys-body { display:grid; grid-template-rows:minmax(0, 0fr);')) throw new Error('HE: the system card body must be a collapsed grid when closed (v403: slide animation)');
  if (!staticHtml.includes('.sys.open .sys-body { grid-template-rows:minmax(0, 1fr);')) throw new Error('HE: the system card body must expand its grid when open (v403)');
if (!html.includes('let openWeap = new Set()')) throw new Error('HE: openWeap must exist (v262)');
if (!html.includes('function toggleWeapCard(')) throw new Error('HE: toggleWeapCard must exist (v262)');
if (!html.includes('data-weap=')) throw new Error('HE: the weapon card must carry data-weap (v262)');
if (!html.includes('class="weap-head" onclick="toggleWeapCard(this)"')) throw new Error('HE: the weapon card header must call toggleWeapCard (v262)');
if (!html.includes('class="weap-body"')) throw new Error('HE: the weapon card must have a body (v262)');
if (!staticHtml.includes('.card-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; cursor:pointer; }')) throw new Error('HE: the section header must show it is clickable (v262)');
for (const b of ['mech','mounts','systems','talents','pilot','triggers','coreBonuses','pilotEquipment']) { // v330: licenses — без своей шапки, в карте пилота
  if (!staticHtml.includes('class="card-head" onclick="toggleEdit(\'' + b + '\')"')) throw new Error('HE: the ' + b + ' section header must toggle editing on click (v262)');
  const cap = b[0].toUpperCase() + b.slice(1);
  if (staticHtml.includes('id="editToggle' + cap + '" onclick=')) throw new Error('HE: the ' + b + ' slider must not keep its own onclick (double toggle, v262)');
}
// 1b. Статика (v262, подсказки): id у подсказок триггеров и кор бонусов,
//    syncEditToggles прячет их при выключенном редактировании; cbSummary
//    (динамическая сводка) на месте; pilot_equip_empty удалён полностью.
if (!staticHtml.includes('id="triggersHint"')) throw new Error('HE: the triggers hint must have an id (v262)');
if (!staticHtml.includes('id="coreBonusesHint"')) throw new Error('HE: the Core Bonuses hint must have an id (v262)');
if (!html.includes("show('triggersHint', eg)")) throw new Error('HE: syncEditToggles must hide the triggers hint when editing is OFF (v262)');
if (!html.includes("show('coreBonusesHint', editOn('coreBonuses'))")) throw new Error('HE: syncEditToggles must hide the Core Bonuses hint when editing is OFF (v262)');
if (!staticHtml.includes('id="cbSummary"')) throw new Error('HE: cbSummary must stay (dynamic summary, not a hint, v262)');
if (html.includes('pilot_equip_empty')) throw new Error('HE: pilot_equip_empty must be gone entirely (v262)');
if (html.includes('Снаряжение пилота не импортировано')) throw new Error('HE: the pilot equipment empty hint text must be gone (v262)');
// 2. Рантайм: карточка оружия — шапка со стрелкой, свёрнута по умолчанию,
//    описание в DOM при выключенном редактировании, переключение переживает
//    перерисовку; то же оружие в двух маунтах — разные ключи.
(function(){
  const { X, S, DB, elements } = runEval({});
  const arIdx = DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  if (arIdx < 0) throw new Error('HE: Assault Rifle must exist in the DB');
  X.addWeaponByIndex(0, arIdx);
  const wLast = S.mounts[0].weapons[S.mounts[0].weapons.length-1];
  wLast.desc = 'Тестовое описание оружия для проверки.';
  // Кастомное оружие с зарядами и Loading — для stopPropagation
  S.mounts[0].weapons.push({name:'Test Grenade', dmg:'1d6', range:'Range 5', desc:'Boom.', lim:3, tg:[['tg_loading','']]});
  X.renderLists();
  const mHtml = elements['mounts'].innerHTML;
  if (!mHtml.includes('<div class="wcard" data-weap="0:Assault Rifle"')) throw new Error('HE: the weapon card must carry data-weap="0:Assault Rifle" (v262)');
  if (!mHtml.includes('<span class="weap-arrow">')) throw new Error('HE: the weapon header must have a .weap-arrow (v262)');
  if (!mHtml.includes('<span class="weap-name">')) throw new Error('HE: the weapon header must have a .weap-name (v262)');
  if (mHtml.includes('wcard open')) throw new Error('HE: weapons must be collapsed by default (v262)');
  if (!mHtml.includes('Тестовое описание оружия')) throw new Error('HE: the weapon description must be in the card body in view mode (v262)');
  if (!mHtml.includes('Boom.')) throw new Error('HE: the custom weapon description must render (v262)');
  if (!mHtml.includes('event.stopPropagation();stepWeapCharges(0,')) throw new Error('HE: charge buttons must stopPropagation (v262)');
  if (!mHtml.includes('event.stopPropagation();toggleWeapLoaded(0,')) throw new Error('HE: the Loading toggle must stopPropagation (v262)');
  // В режиме редактирования — ✕ есть и тоже со stopPropagation
  X.toggleEdit('mounts');
  X.renderLists();
  const mHtmlEdit = elements['mounts'].innerHTML;
  if (!mHtmlEdit.includes('event.stopPropagation();delWeapon(0,')) throw new Error('HE: the weapon delete button must stopPropagation (v262)');
  if (!mHtmlEdit.includes('Тестовое описание оружия')) throw new Error('HE: the weapon description must stay in edit mode (v262)');
  X.toggleEdit('mounts');
  // toggleWeapCard: состояние переживает перерисовку (как EZ у систем)
  const { X: X2, S: S2, elements: el2 } = runEval({});
  X2.addWeaponByIndex(0, arIdx);
  X2.renderLists();
  const fakeHead = { closest: () => ({ getAttribute: () => '0:Assault Rifle', classList: { toggle: (c) => true } }) };
  X2.toggleWeapCard(fakeHead);
  X2.renderLists();
  const html2 = el2['mounts'].innerHTML;
  if (!html2.includes('<div class="wcard open" data-weap="0:Assault Rifle"')) throw new Error('HE: an opened weapon must stay open after re-render (v262)');
  // То же оружие во втором маунте — другой ключ, раскрывается независимо
  X2.addWeaponByIndex(1, arIdx);
  X2.renderLists();
  const html3 = el2['mounts'].innerHTML;
  if (!html3.includes('data-weap="1:Assault Rifle"')) throw new Error('HE: the same weapon in another mount must have its own key (v262)');
  if (!html3.includes('<div class="wcard open" data-weap="0:Assault Rifle"')) throw new Error('HE: the first mount weapon must stay open (v262)');
  if (html3.includes('<div class="wcard open" data-weap="1:Assault Rifle"')) throw new Error('HE: the second mount weapon must stay collapsed (v262)');
  // Системы не изменились: их сворачивание по-прежнему работает
  const sysIdx = DB.systems.findIndex(s=>s.n==='Personalizations');
  X2.addSystemByIndex(sysIdx);
  X2.renderLists();
  if (!el2['systems'].innerHTML.includes('<div class="sec sys" data-sys="Personalizations"')) throw new Error('HE: systems must still render as collapsible cards (v262)');
})();
// 3. Рантайм: шапка секции переключает редактирование ровно один раз,
//    и только своей секции; слайдер синхронизирован.
(function(){
  const { X, S, elements } = runEval({});
  if (X.editOn('mounts') || X.editOn('systems')) throw new Error('HE: editing must be OFF by default');
  X.toggleEdit('mounts'); // клик по шапке (или по слайдеру — один вызов)
  if (!X.editOn('mounts')) throw new Error('HE: one header click must turn mounts editing ON (v262)');
  if (X.editOn('systems')) throw new Error('HE: toggling mounts must not touch systems (v262)');
  if (!elements['editToggleMounts'].classList.contains('on')) throw new Error('HE: the mounts slider must sync ON (v262)');
  if (elements['editToggleSystems'].classList.contains('on')) throw new Error('HE: the systems slider must stay OFF (v262)');
  X.toggleEdit('mounts');
  if (X.editOn('mounts')) throw new Error('HE: a second header click must turn mounts editing OFF (v262)');
  if (elements['editToggleMounts'].classList.contains('on')) throw new Error('HE: the mounts slider must sync OFF (v262)');
  X.toggleEdit('systems');
  if (!X.editOn('systems') || X.editOn('mounts')) throw new Error('HE: the systems header must toggle only systems (v262)');
})();
// 4. Рантайм: подсказки триггеров и кор бонусов видны только при включённом
//    редактировании своей секции; пустое снаряжение пилота — без подсказки (v262).
(function(){
  const { X, S, elements } = runEval({});
  if (X.editOn('triggers') || X.editOn('coreBonuses')) throw new Error('HE: triggers/Core Bonuses editing must be OFF by default');
  if (elements['triggersHint'].style.display !== 'none') throw new Error('HE: the triggers hint must hide when triggers editing is OFF (v262)');
  if (elements['coreBonusesHint'].style.display !== 'none') throw new Error('HE: the Core Bonuses hint must hide when Core Bonuses editing is OFF (v262)');
  X.toggleEdit('triggers');
  if (elements['triggersHint'].style.display === 'none') throw new Error('HE: the triggers hint must show when triggers editing is ON (v262)');
  if (elements['coreBonusesHint'].style.display !== 'none') throw new Error('HE: toggling triggers must not show the Core Bonuses hint (v262)');
  X.toggleEdit('coreBonuses');
  if (elements['coreBonusesHint'].style.display === 'none') throw new Error('HE: the Core Bonuses hint must show when Core Bonuses editing is ON (v262)');
  X.toggleEdit('triggers'); X.toggleEdit('coreBonuses');
  if (elements['triggersHint'].style.display !== 'none' || elements['coreBonusesHint'].style.display !== 'none') throw new Error('HE: both hints must hide again when editing is OFF (v262)');
  // Пустое снаряжение пилота: ни в просмотре, ни в редактировании подсказки нет
  if (elements['pilotEquipment'].innerHTML.includes('Снаряжение пилота не импортировано') || elements['pilotEquipment'].innerHTML.includes('No pilot equipment imported')) throw new Error('HE: the pilot equipment empty hint must not render (v262)');
  X.toggleEdit('pilotEquipment');
  if (elements['pilotEquipment'].innerHTML.includes('Снаряжение пилота не импортировано') || elements['pilotEquipment'].innerHTML.includes('No pilot equipment imported')) throw new Error('HE: the pilot equipment empty hint must not render in edit mode either (v262)');
})();
// PHASE HF (v263): снаряжение пилота — сворачиваемые карточки, как системы
// и оружие; состояние свёрнуто/развёрнуто всех трёх видов карточек персистентно
// (отдельный профиль-независимый ключ localStorage) — переживает перезагрузку
// страницы и смену профиля.
// 1. Статика: CSS шапки/тела снаряжения, сет openPilotEquip, togglePilotEquipCard,
//    разметка карточки (data-pequip, pilot-equip-head, pilot-equip-body);
//    ключ UI_STATE_KEY, loadOpenState/persistOpenState, запись при переключении.
if (!staticHtml.includes('.pilot-equip-head { cursor:pointer; }')) throw new Error('HF: the pilot equipment card header must be clickable (v263)');
if (!staticHtml.includes('.pilot-equip-item.open .pilot-equip-arrow { transform:rotate(90deg); }')) throw new Error('HF: the pilot equipment arrow must rotate when open (v263)');
if (!staticHtml.includes('.pilot-equip-body { display:grid; grid-template-rows:minmax(0, 0fr);')) throw new Error('HF: the pilot equipment card body must be a collapsed grid when closed (v403: slide animation)');
if (!staticHtml.includes('.pilot-equip-item.open .pilot-equip-body { grid-template-rows:minmax(0, 1fr);')) throw new Error('HF: the pilot equipment card body must expand its grid when open (v403)');
if (!html.includes('let openPilotEquip = new Set()')) throw new Error('HF: openPilotEquip must exist (v263)');
if (!html.includes('function togglePilotEquipCard(')) throw new Error('HF: togglePilotEquipCard must exist (v263)');
if (!html.includes('data-pequip=')) throw new Error('HF: the pilot equipment card must carry data-pequip (v263)');
if (!html.includes('class="pilot-equip-head" onclick="togglePilotEquipCard(this)"')) throw new Error('HF: the pilot equipment card header must call togglePilotEquipCard (v263)');
if (!html.includes('class="pilot-equip-body"')) throw new Error('HF: the pilot equipment card must have a body (v263)');
if (!html.includes("const UI_STATE_KEY = 'lancer-tracker-ui-v1'")) throw new Error('HF: the UI state key must exist (v263)');
if (!html.includes('function loadOpenState(')) throw new Error('HF: loadOpenState must exist (v263)');
if (!html.includes('function persistOpenState(')) throw new Error('HF: persistOpenState must exist (v263)');
if (!html.includes('loadOpenState();')) throw new Error('HF: the open state must load at startup (v263)');
if (!html.includes('event.stopPropagation();stepPilotEquipmentCharges(')) throw new Error('HF: pilot equipment charge buttons must stopPropagation (v263)');
if (!html.includes('event.stopPropagation();${remove}')) throw new Error('HF: the pilot equipment delete button must stopPropagation (v263)');
// 2. Рантайм: карточка снаряжения — шапка со стрелкой, свёрнута по умолчанию,
//    описание в теле, переключение переживает перерисовку.
(function(){
  const { X, S, DB, elements } = runEval({});
  X.addPilotGear('pg_archaic_melee');
  X.renderLists();
  const peHtml = elements['pilotEquipment'].innerHTML;
  if (!peHtml.includes('<div class="pilot-equip-item" data-pequip="pg_archaic_melee"')) throw new Error('HF: the pilot equipment card must carry data-pequip="pg_archaic_melee" (v263)');
  if (!peHtml.includes('<span class="pilot-equip-arrow">')) throw new Error('HF: the pilot equipment header must have a .pilot-equip-arrow (v263)');
  if (!peHtml.includes('<span class="pilot-equip-name">')) throw new Error('HF: the pilot equipment header must have a .pilot-equip-name (v263)');
  if (peHtml.includes('pilot-equip-item open')) throw new Error('HF: pilot equipment must be collapsed by default (v263)');
  if (!peHtml.includes('изготовлено из сплавов')) throw new Error('HF: the pilot equipment description must be in the card body (v263)');
  const fakeHead = { closest: () => ({ getAttribute: () => 'pg_archaic_melee', classList: { toggle: (c) => true } }) };
  X.togglePilotEquipCard(fakeHead);
  X.renderLists();
  const peHtml2 = elements['pilotEquipment'].innerHTML;
  if (!peHtml2.includes('<div class="pilot-equip-item open" data-pequip="pg_archaic_melee"')) throw new Error('HF: an opened pilot equipment card must stay open after re-render (v263)');
})();
// 3. Рантайм: персистентность — раскрытое переживает перезагрузку
//    (повторный runEval на том же store) и смену профиля (замена данных
//    пилота под KEY); битое значение в ключе не роняет старт.
(function(){
  const store = {};
  let r = runEval(store);
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  r.X.addPilotGear('pg_archaic_melee');
  r.X.renderLists();
  const fake = key => ({ closest: () => ({ getAttribute: () => key, classList: { toggle: () => true } }) });
  r.X.toggleSysCard(fake('Personalizations'));
  r.X.toggleWeapCard(fake('0:Assault Rifle'));
  r.X.togglePilotEquipCard(fake('pg_archaic_melee'));
  const saved = JSON.parse(store['lancer-tracker-ui-v1']);
  if (!saved.sys.includes('Personalizations')) throw new Error('HF: the open system must be persisted (v263)');
  if (!saved.weap.includes('0:Assault Rifle')) throw new Error('HF: the open weapon must be persisted (v263)');
  if (!saved.pilotEquip.includes('pg_archaic_melee')) throw new Error('HF: the open pilot equipment must be persisted (v263)');
  // перезагрузка страницы: повторный runEval на том же store
  r = runEval(store);
  if (!r.X.openSys().includes('Personalizations')) throw new Error('HF: the open system must survive reload (v263)');
  if (!r.X.openWeap().includes('0:Assault Rifle')) throw new Error('HF: the open weapon must survive reload (v263)');
  if (!r.X.openPilotEquip().includes('pg_archaic_melee')) throw new Error('HF: the open pilot equipment must survive reload (v263)');
  r.X.renderLists();
  if (!r.elements['systems'].innerHTML.includes('<div class="sec sys open" data-sys="Personalizations"')) throw new Error('HF: the system must render open after reload (v263)');
  if (!r.elements['mounts'].innerHTML.includes('<div class="wcard open" data-weap="0:Assault Rifle"')) throw new Error('HF: the weapon must render open after reload (v263)');
  if (!r.elements['pilotEquipment'].innerHTML.includes('<div class="pilot-equip-item open" data-pequip="pg_archaic_melee"')) throw new Error('HF: the pilot equipment must render open after reload (v263)');
  // смена профиля: данные пилота под KEY заменены на другого пилота —
  // снаряжение из старого профиля пропало, а состояние раскрытия осталось
  const other = JSON.parse(JSON.stringify(r.X.DEFAULTS));
  other.pilot.name = 'Other Pilot';
  store[r.X.KEY] = JSON.stringify(other);
  r = runEval(store);
  if (r.S.pilot.name !== 'Other Pilot') throw new Error('HF: the profile switch simulation must load the other pilot (v263)');
  if (r.elements['pilotEquipment'].innerHTML.includes('pg_archaic_melee')) throw new Error('HF: the other profile must not have the old pilot equipment (v263)');
  if (!r.X.openSys().includes('Personalizations') || !r.X.openWeap().includes('0:Assault Rifle') || !r.X.openPilotEquip().includes('pg_archaic_melee')) throw new Error('HF: the open state must survive a profile switch (v263)');
  // закрытие тоже персистентно: закрыть оружие и перезагрузить
  r.X.toggleWeapCard({ closest: () => ({ getAttribute: () => '0:Assault Rifle', classList: { toggle: () => false } }) });
  const saved2 = JSON.parse(store['lancer-tracker-ui-v1']);
  if (saved2.weap.includes('0:Assault Rifle')) throw new Error('HF: closing a weapon must persist the removal (v263)');
  if (!saved2.sys.includes('Personalizations')) throw new Error('HF: closing the weapon must not drop the system state (v263)');
  r = runEval(store);
  if (r.X.openWeap().includes('0:Assault Rifle')) throw new Error('HF: a closed weapon must stay closed after reload (v263)');
  if (!r.X.openSys().includes('Personalizations')) throw new Error('HF: closing the weapon must not touch the system state (v263)');
  // битое значение в ключе — старт не падает, сеты пустые
  store['lancer-tracker-ui-v1'] = 'not json{';
  r = runEval(store);
  if (r.X.openSys().length || r.X.openWeap().length || r.X.openPilotEquip().length) throw new Error('HF: malformed UI state must load as empty sets (v263)');
  store['lancer-tracker-ui-v1'] = JSON.stringify({sys:'oops', weap:[1,2], pilotEquip:null});
  r = runEval(store);
  if (r.X.openSys().length || r.X.openWeap().length || r.X.openPilotEquip().length) throw new Error('HF: non-array UI state must load as empty sets (v263)');
})();
// 4. Рантайм: клик по чипу тега внутри шапки карточки НЕ переключает
//    open-состояние (v263 — баг: чип всплывал до шапки и разворачивал карточку),
//    а диалог тега при этом открывается.
(function(){
  const { X, S, DB, elements } = runEval({});
  const arIdx = DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  X.addWeaponByIndex(0, arIdx);
  S.systems.push({name:'Test Sys', tg:[['tg_reliable',2]], desc:'Тестовая система.'});
  X.addPilotGear('pg_archaic_melee');
  X.renderLists();
  const mHtml = elements['mounts'].innerHTML;
  const sHtml = elements['systems'].innerHTML;
  const peHtml = elements['pilotEquipment'].innerHTML;
  if (!mHtml.includes("event.stopPropagation();showTag('tg_reliable'")) throw new Error('HF: the weapon header tag chip must stopPropagation (v263)');
  if (!sHtml.includes("event.stopPropagation();showTag('tg_reliable'")) throw new Error('HF: the system header tag chip must stopPropagation (v263)');
  if (!peHtml.includes("event.stopPropagation();showTag('tg_archaic'")) throw new Error('HF: the pilot equipment header tag chip must stopPropagation (v263)');
  // linkTagTerms — чипы в тексте описаний тоже не всплывают
  const linked = X.linkTagTerms('ДУГОВОЕ 1 и ОТБРОС 2');
  if (!linked.includes("event.stopPropagation();showTag('tg_arcing'")) throw new Error('HF: linkTagTerms chips must stopPropagation (v263)');
  // открыть все три карточки, позвать showTag — состояние не меняется,
  // диалог открывается, после перерисовки всё по-прежнему развёрнуто
  const fake = key => ({ closest: () => ({ getAttribute: () => key, classList: { toggle: () => true } }) });
  X.toggleWeapCard(fake('0:Assault Rifle'));
  X.toggleSysCard(fake('Test Sys'));
  X.togglePilotEquipCard(fake('pg_archaic_melee'));
  const before = JSON.stringify({sys: X.openSys(), weap: X.openWeap(), pe: X.openPilotEquip()});
  X.showTag('tg_reliable', '2');
  if (!elements['tagDialog']._open) throw new Error('HF: showTag must still open the tag dialog (v263)');
  const after = JSON.stringify({sys: X.openSys(), weap: X.openWeap(), pe: X.openPilotEquip()});
  if (before !== after) throw new Error('HF: showTag must not change the open state (v263)');
  X.renderLists();
  if (!elements['mounts'].innerHTML.includes('<div class="wcard open" data-weap="0:Assault Rifle"')) throw new Error('HF: the weapon must stay open after showTag (v263)');
  if (!elements['systems'].innerHTML.includes('<div class="sec sys open" data-sys="Test Sys"')) throw new Error('HF: the system must stay open after showTag (v263)');
  if (!elements['pilotEquipment'].innerHTML.includes('<div class="pilot-equip-item open" data-pequip="pg_archaic_melee"')) throw new Error('HF: the pilot equipment must stay open after showTag (v263)');
})();
// PHASE HG (v264): диалог броска при потере структуры/стресса (кнопка «отмечено N»),
// уничтожение оружия/систем и их починка. Починка НЕ тратит Repair автоматически:
// кнопка «Починить» лишь снимает флаг destroyed (у пользователя могут быть
// другие способы чинить — таланты, системы, кор-бонусы).
// 1. Статика: диалог dmgRollDlg, функции, STR-ключи, вид уничтожения, чип + перечёркивание.
if (!staticHtml.includes('id="dmgRollDlg"')) throw new Error('HG: the damage roll dialog must exist (v264)');
if (!staticHtml.includes('id="dmgRollName"')) throw new Error('HG: dmgRollName must exist (v264)');
if (!staticHtml.includes('id="dmgRollBody"')) throw new Error('HG: dmgRollBody must exist (v264)');
if (!staticHtml.includes('id="dmgRollActions"')) throw new Error('HG: dmgRollActions must exist (v264)');
// v266: уничтожение — дропдаун внутри диалога (отдельного вида больше нет).
if (staticHtml.includes('id="destroyView"')) throw new Error('HG: the destroy view must be gone (v266)');
if (html.includes('function openDestroyPicker(')) throw new Error('HG: openDestroyPicker must be gone (v266)');
if (html.includes('function closeDestroyPicker(')) throw new Error('HG: closeDestroyPicker must be gone (v266)');
if (html.includes('function destroyViewOpen(')) throw new Error('HG: destroyViewOpen must be gone (v266)');
if (html.includes('let destroyHist = false')) throw new Error('HG: destroyHist must be gone (v266)');
if (html.includes('destroyView')) throw new Error('HG: no destroyView traces must remain (v266)');
if (html.includes('openDestroyPicker()')) throw new Error('HG: no openDestroyPicker calls must remain (v266)');
// v280: уничтожение — отдельный диалог со скроллом (было выпадающее меню,
// v267: длинный список не влезал в диалог броска и не скроллился).
if (html.includes('toggleDestroyDropdown') || html.includes('closeDestroyDropdown') || html.includes('destroyMenuOpen') || html.includes('destroyDropdownHtml') || html.includes('destroyDropdownMenu') || html.includes('destroy-open')) throw new Error('HG: no destroy dropdown traces must remain (v280)');
if (!html.includes('function openDestroyDlg(')) throw new Error('HG: openDestroyDlg must exist (v280)');
if (!html.includes('function closeDestroyDlg(')) throw new Error('HG: closeDestroyDlg must exist (v280)');
if (!html.includes('function destroyListHtml(')) throw new Error('HG: destroyListHtml must exist (v280)');
if (!html.includes('onclick="openDestroyDlg()" aria-haspopup="dialog"')) throw new Error('HG: the destroy button must open the dialog (v280)');
if (!html.includes('id="destroyDlg"')) throw new Error('HG: the destroy dialog must exist (v280)');
if (!html.includes('id="destroyList"')) throw new Error('HG: the destroy list must exist (v280)');
if (!staticHtml.includes('#destroyDlg[open]')) throw new Error('HG: the destroy dialog must lay out as a column (v280)');
if (!staticHtml.includes('#destroyList { flex:1 1 auto; min-height:0; overflow-y:auto; }')) throw new Error('HG: the destroy list must scroll (v280)');
if (!staticHtml.includes('#destroyList .btn + .btn { border-top:1px solid var(--accent); }')) throw new Error('HG: the destroy list rows must be separated by orange lines (v280)');
if (html.includes('oncancel="if(destroyMenuOpen())')) throw new Error('HG: the damage dialog must not special-case Escape for the destroy menu anymore (v280)');
// v281: «max: N» HP и Heat — кликабельная справка: родительские .ring-val /
// .thermo-val — pointer-events:none, поэтому без auto клик проваливается сквозь.
if (!/\.ring-max \{[^}]*pointer-events:auto/.test(staticHtml)) throw new Error('HG: the HP max label must receive pointer events (v281)');
if (!/\.thermo-max \{[^}]*pointer-events:auto/.test(staticHtml)) throw new Error('HG: the Heat max label must receive pointer events (v281)');
if (!html.includes('id="max-mech.hp" onclick="showStatRef(\'hp\')"')) throw new Error('HG: the HP max label must open the HP reference (v281)');
if (!html.includes('id="max-mech.heat" onclick="showStatRef(\'heat\')"')) throw new Error('HG: the Heat max label must open the Heat reference (v281)');
if (!staticHtml.includes("id=\"marked-structure\" type=\"button\" onclick=\"showDamageRoll('structure')\"")) throw new Error('HG: the marked-structure button must open the damage roll dialog (v264)');
if (!staticHtml.includes("id=\"marked-stress\" type=\"button\" onclick=\"showDamageRoll('stress')\"")) throw new Error('HG: the marked-stress button must open the damage roll dialog (v264)');
if (!staticHtml.includes("onclick=\"showStatRef('structure')\">Structure</button>")) throw new Error('HG: the Structure label must still open showStatRef (v264)');
if (!staticHtml.includes("onclick=\"showStatRef('stress')\">Stress</button>")) throw new Error('HG: the Stress label must still open showStatRef (v264)');
if (!html.includes('STR.dmg_roll_dice')) throw new Error('HG: dmg_roll_dice STR must exist (v264)');
if (!html.includes('STR.dmg_roll_none')) throw new Error('HG: dmg_roll_none STR must exist (v264)');
if (!html.includes('STR.dmg_destroy_btn')) throw new Error('HG: dmg_destroy_btn STR must exist (v264)');
if (!html.includes('STR.destroy_none')) throw new Error('HG: destroy_none STR must exist (v264)');
if (!html.includes('STR.repair_howto')) throw new Error('HG: repair_howto STR must exist (v264)');
if (!html.includes('STR.repair_now')) throw new Error('HG: repair_now STR must exist (v264)');
if (!staticHtml.includes('.wcard.destroyed .weap-name')) throw new Error('HG: the destroyed weapon name must be struck through (v264)');
if (!staticHtml.includes('.sec.sys.destroyed .sys-name')) throw new Error('HG: the destroyed system name must be struck through (v264)');
if (!html.includes("showDestroyedRepair('weapon'")) throw new Error('HG: the weapon card must open the repair dialog (v264)');
if (!html.includes("showDestroyedRepair('system'")) throw new Error('HG: the system card must open the repair dialog (v264)');
if (!html.includes("event.stopPropagation();showDestroyedRepair('weapon'")) throw new Error('HG: the weapon destroyed chip must stopPropagation (v264)');
if (!html.includes("event.stopPropagation();showDestroyedRepair('system'")) throw new Error('HG: the system destroyed chip must stopPropagation (v264)');
// 2. Рантайм: диалог структуры — правильное число кубов и таблица + кнопка уничтожения;
//    диалог стресса — та же таблица, без кнопки уничтожения; N=0 — пометка и таблица.
(function(){
  const store = {};
  const { X, S, DB, elements } = runEval(store);
  const arIdx = DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  X.addWeaponByIndex(0, arIdx);
  const sysIdx = DB.systems.findIndex(s=>s.n==='Personalizations');
  X.addSystemByIndex(sysIdx);
  X.set('mech.structure', 2); X.set('mech.stress', 2);
  // структура: отмечено 2 → 2d6, таблица, кнопка уничтожения
  X.showDamageRoll('structure');
  if (!elements['dmgRollDlg']._open) throw new Error('HG: showDamageRoll must open the dialog (v264)');
  const sBody = elements['dmgRollBody'].innerHTML;
  if (!sBody.includes('2d6')) throw new Error('HG: the structure dialog must say 2d6 for 2 marks (v264)');
  for (const t of ['Glancing Blow','System Trauma','Direct Hit','Crushing Hit']) {
    if (!sBody.includes(t)) throw new Error('HG: the structure table must include ' + t + ' (v264)');
  }
  const sAct = elements['dmgRollActions'].innerHTML;
  if (!sAct.includes('Уничтожить оружие/систему')) throw new Error('HG: the structure dialog must have the destroy button (v264)');
  X.closeDamageRollDlg();
  if (elements['dmgRollDlg']._open) throw new Error('HG: closeDamageRollDlg must close the dialog (v264)');
  // стресс: отмечено 2 → 2d6, таблица, БЕЗ кнопки уничтожения
  X.showDamageRoll('stress');
  if (!elements['dmgRollDlg']._open) throw new Error('HG: showDamageRoll must open the stress dialog (v264)');
  const tBody = elements['dmgRollBody'].innerHTML;
  if (!tBody.includes('2d6')) throw new Error('HG: the stress dialog must say 2d6 for 2 marks (v264)');
  for (const t of ['Emergency Shunt','Destabilized Power Plant','Meltdown','Irreversible Meltdown']) {
    if (!tBody.includes(t)) throw new Error('HG: the stress table must include ' + t + ' (v264)');
  }
  if (!tBody.includes('Расплавление реактора')) throw new Error('HG: the stress dialog must include the meltdown description (v264)');
  const tAct = elements['dmgRollActions'].innerHTML;
  if (tAct.includes('Уничтожить оружие/систему')) throw new Error('HG: the stress dialog must NOT have the destroy button (v264)');
  X.closeDamageRollDlg();
  // N=0: отметок нет — пометка, но таблица всё равно показана
  X.set('mech.structure', 4);
  X.showDamageRoll('structure');
  const zBody = elements['dmgRollBody'].innerHTML;
  if (!zBody.includes('Отметок пока нет')) throw new Error('HG: the dialog must note there is nothing to roll at 0 marks (v264)');
  if (!zBody.includes('Glancing Blow')) throw new Error('HG: the table must still show at 0 marks (v264)');
  X.closeDamageRollDlg();
  // лейблы по-прежнему открывают showStatRef (справку), а не диалог броска
  X.showStatRef('structure');
  if (!elements['tagDialog']._open) throw new Error('HG: the Structure label must still open showStatRef (v264)');
  // v281: «max: N» HP и Heat — тоже справка (showStatRef): функция есть,
  // справка есть, дело было только в pointer-events у «max: N».
  X.showStatRef('hp');
  if (!elements['tagDialog']._open) throw new Error('HG: showStatRef(hp) must open the dialog (v281)');
  if (!elements['tagDlgName'].textContent.includes('HP меха')) throw new Error('HG: showStatRef(hp) must show the Mech HP reference (v281)');
  X.showStatRef('heat');
  if (!elements['tagDlgName'].textContent.includes('Heat Cap')) throw new Error('HG: showStatRef(heat) must show the Heat Cap reference (v281)');
})();
// 3. Рантайм: уничтожение — отдельный диалог (v280; выпадающего меню больше
//    нет): открывается поверх диалога броска, маунт — всё оружие,
//    система — одну; после выбора диалог уничтожения закрыт, диалог броска открыт.
//    Строки систем — с префиксом «Система:», разделители — оранжевые.
//    Опция маунта — бейдж + список оружия, без повтора правила (v267, доп.).
(function(){
  const store = {};
  let r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  r.X.addWeaponByIndex(0, arIdx); // второе оружие на том же маунте
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const peIdx = r.S.systems.findIndex(s=>s.name==='Personalizations');
  r.X.set('mech.repairs', 2);
  r.X.renderLists();
  // диалог структуры открыт; диалог уничтожения закрыт по умолчанию
  r.X.showDamageRoll('structure');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: showDamageRoll must open the dialog (v267)');
  // NB: элементы в стабе появляются только после getElementById — материализуем
  // диалог уничтожения до чтения _open.
  const dDlg = r.g.document.getElementById('destroyDlg');
  if (dDlg._open) throw new Error('HG: the destroy dialog must start closed (v280)');
  const sAct0 = r.elements['dmgRollActions'].innerHTML;
  if (sAct0.includes('destroyDropdownMenu')) throw new Error('HG: the destroy menu must be gone from the actions row (v280)');
  if (!sAct0.includes('aria-haspopup="dialog"')) throw new Error('HG: the destroy button must declare a dialog popup (v280)');
  if (sAct0.includes('▴')) throw new Error('HG: the destroy button must not carry the dropdown ▴ indicator anymore (v280)');
  // тап по кнопке открывает отдельный диалог ПОВЕРХ диалога броска
  r.X.openDestroyDlg();
  if (!r.elements['destroyDlg']._open) throw new Error('HG: openDestroyDlg must open the destroy dialog (v280)');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: the damage dialog must stay open under the destroy dialog (v280)');
  const dList = r.elements['destroyList'].innerHTML;
  if (dList.includes('всё оружие маунта')) throw new Error('HG: the mount option must not repeat the System Trauma rule (v267)');
  if (dList.includes('dmg_destroy_mount')) throw new Error('HG: the mount option must not use the removed STR key (v267)');
  if (!dList.includes('mount-badge')) throw new Error('HG: the destroy dialog must list mounts (v280)');
  if (!dList.includes('Персонализация')) throw new Error('HG: the destroy dialog must list systems (v280)');
  if (!dList.includes('Система: Персонализация')) throw new Error('HG: the system rows must carry the «Система:» prefix (v280)');
  if (dList.includes('role="menuitem"')) throw new Error('HG: the destroy list options must not be menu items anymore (v280)');
  // закрытие диалога уничтожения, диалог броска остаётся открытым
  r.X.closeDestroyDlg();
  if (r.elements['destroyDlg']._open) throw new Error('HG: closeDestroyDlg must close the destroy dialog (v280)');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: the damage dialog must stay open after closing the destroy dialog (v280)');
  // маунт: всё его оружие уничтожено; диалог уничтожения закрыт, диалог броска открыт
  r.X.openDestroyDlg();
  r.X.destroyMountWeapons(0);
  if (!r.S.mounts[0].weapons.every(w=>w.destroyed)) throw new Error('HG: destroying a mount must destroy all its weapons (v264)');
  if (r.elements['destroyDlg']._open) throw new Error('HG: destroying must close the destroy dialog (v280)');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: the dialog must stay open after destroying (v267)');
  const mHtml = r.elements['mounts'].innerHTML;
  if (!mHtml.includes('wcard destroyed')) throw new Error('HG: the destroyed weapon card must carry the destroyed class (v264)');
  if (!mHtml.includes('Уничтожено')) throw new Error('HG: the destroyed weapon must show the Destroyed chip (v264)');
  // система: одна уничтожена
  r.X.openDestroyDlg();
  r.X.destroySystem(peIdx);
  if (!r.S.systems[peIdx].destroyed) throw new Error('HG: destroySystem must mark the system destroyed (v264)');
  if (r.elements['destroyDlg']._open) throw new Error('HG: destroying a system must close the destroy dialog (v280)');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: the dialog must stay open after destroying a system (v267)');
  const sHtml = r.elements['systems'].innerHTML;
  if (!sHtml.includes('sys destroyed')) throw new Error('HG: the destroyed system card must carry the destroyed class (v264)');
  if (!sHtml.includes('Уничтожено')) throw new Error('HG: the destroyed system must show the Destroyed chip (v264)');
  // уничтоженное больше не предлагается в диалоге
  r.X.openDestroyDlg();
  const dList2 = r.elements['destroyList'].innerHTML;
  if (dList2.includes('Персонализация')) throw new Error('HG: a destroyed system must not be offered again (v264)');
  r.X.closeDestroyDlg();
  // состояние переживает save/load
  r.X.save();
  r = runEval(store);
  if (!r.S.mounts[0].weapons.every(w=>w.destroyed)) throw new Error('HG: the destroyed weapons must persist across save/load (v264)');
  if (!r.S.systems[peIdx].destroyed) throw new Error('HG: the destroyed system must persist across save/load (v264)');
  // починка оружия: диалог, кнопка НЕ тратит Repair, чип уходит
  r.X.showDestroyedRepair('weapon', 0, 0);
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: showDestroyedRepair must open the dialog (v264)');
  const rBody = r.elements['dmgRollBody'].innerHTML;
  if (!rBody.includes('1 Repair')) throw new Error('HG: the repair dialog must explain the 1 Repair way (v264)');
  if (!rBody.includes('не списывает')) throw new Error('HG: the repair dialog must say the tracker does not spend Repairs (v264)');
  const rAct = r.elements['dmgRollActions'].innerHTML;
  if (!rAct.includes('Починить')) throw new Error('HG: the repair dialog must have the Repair button (v264)');
  if (rAct.includes('disabled')) throw new Error('HG: the repair button must not be disabled (v264)');
  const repsBefore = r.X.get('mech.repairs');
  r.X.repairDestroyed('weapon', 0, 0);
  if (r.S.mounts[0].weapons[0].destroyed) throw new Error('HG: repairDestroyed must clear the destroyed flag (v264)');
  if (r.X.get('mech.repairs') !== repsBefore) throw new Error('HG: repairDestroyed must NOT spend Repairs (v264)');
  // одно из двух уничтоженных оружий починено — чипов «Уничтожено» стало 1 вместо 2
  if ((r.elements['mounts'].innerHTML.match(/Уничтожено/g) || []).length !== 1) throw new Error('HG: the repaired weapon must lose the Destroyed chip (v264)');
  if (r.elements['dmgRollDlg']._open) throw new Error('HG: repairDestroyed must close the dialog (v264)');
  // починка при 0 ремонтов: кнопка всё равно работает (ремонты не тратятся)
  r.X.set('mech.repairs', 0);
  r.X.showDestroyedRepair('system', peIdx);
  const rAct0 = r.elements['dmgRollActions'].innerHTML;
  if (!rAct0.includes('Починить')) throw new Error('HG: the repair button must be present with 0 Repairs (v264)');
  if (rAct0.includes('disabled')) throw new Error('HG: the repair button must not be disabled with 0 Repairs (v264)');
  r.X.repairDestroyed('system', peIdx);
  if (r.S.systems[peIdx].destroyed) throw new Error('HG: repairDestroyed must work with 0 Repairs (v264)');
  if (r.X.get('mech.repairs') !== 0) throw new Error('HG: repairDestroyed must not change Repairs (v264)');
  r.X.closeDamageRollDlg();
  // пустой диалог: нечего уничтожать (всё уничтожено заново)
  r.X.destroyMountWeapons(0);
  r.S.systems.forEach((s, i)=>{ if (!s.destroyed) r.X.destroySystem(i); });
  r.X.showDamageRoll('structure');
  r.X.openDestroyDlg();
  if (!r.elements['destroyList'].innerHTML.includes('Нечего уничтожать')) throw new Error('HG: the destroy dialog must note when nothing is left to destroy (v280)');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HG: the damage dialog must stay open with an empty destroy dialog (v280)');
  r.X.closeDestroyDlg();
  r.X.closeDamageRollDlg();
})();

// PHASE HH (v265): кнопка починки — «Починить» (в 1 строку); строки таблицы в
// диалоге броска свёрнуты по умолчанию; чип «Уничтожено» — в ряду тегов, перед
// стандартными чипами (и когда тегов нет — ряд всё равно есть с одним чипом).
// Доп.: индикатор непрочитанного урона на «отмечено N» — жёлтая кнопка с «!»
// при росте отметок; открытие диалога снимает индикатор (seen в ui-ключе).
// Доп.: Loading — чип в ряду тегов вместо большой кнопки (зелёный/красный),
// сразу после «Уничтожено»; у систем Loading нет, у снаряжения пилота — 3 предмета.
// Доп. (уточнение): у уничтоженного перечёркнуты строки .wmeta, а не теги
// (правка про .tags отменена, следов не оставила).
// 1. Статика: STR, сворачиваемые строки, условия рендера ряда тегов.
if (!html.includes("STR.repair_now = {ru:'Починить', en:'Repair'}")) throw new Error('HH: repair_now must be Починить/Repair (v265)');
if (html.includes('Починить сейчас')) throw new Error('HH: the old Repair now label must be gone (v265)');
if (!html.includes('function toggleDmgRow(')) throw new Error('HH: toggleDmgRow must exist (v265)');
if (!html.includes('class="tbl-row dmg-row"')) throw new Error('HH: the damage roll rows must be collapsible (v265)');
if (!html.includes('dmg-row-head')) throw new Error('HH: the damage roll row header must exist (v265)');
if (!html.includes('dmg-row-desc')) throw new Error('HH: the damage roll row description must exist (v265)');
if (!staticHtml.includes('.dmg-row .dmg-row-desc { display:grid; grid-template-rows:minmax(0, 0fr);')) throw new Error('HH: the row description must be a collapsed grid by default (v403: slide animation)');
if (!staticHtml.includes('.dmg-row.open .dmg-row-desc { grid-template-rows:minmax(0, 1fr);')) throw new Error('HH: the open row must expand its description grid (v403)');
if (!staticHtml.includes('.dmg-row.open .dmg-row-arrow { transform:rotate(90deg); }')) throw new Error('HH: the open row arrow must rotate (v265)');
if (!html.includes('|| w.destroyed || weapLoading(w))')) throw new Error('HH: the weapon tags row must render when destroyed or Loading even without tags (v265)');
if (!html.includes('stgVis.length || lim || limU || s.destroyed')) throw new Error('HH: the system tags row must render when destroyed even without tags/limits (v265)');
// чип убран из строки имени и стоит в ряду тегов перед стандартными чипами
const wHeadLine = html.split('\n').find(l => l.includes('weap-head-row') && l.includes('weap-name'));
if (!wHeadLine || wHeadLine.includes('showDestroyedRepair')) throw new Error('HH: the weapon name row must not carry the Destroyed chip (v265)');
const sHeadLine = html.split('\n').find(l => l.includes('sys-head-row') && l.includes('sys-name'));
if (!sHeadLine || sHeadLine.includes('showDestroyedRepair')) throw new Error('HH: the system name row must not carry the Destroyed chip (v265)');
const wSubLine = html.split('\n').find(l => l.includes('weap-head-sub') && l.includes("showDestroyedRepair('weapon'"));
if (!wSubLine || wSubLine.indexOf('showDestroyedRepair') > wSubLine.indexOf('tagChips(wtgVis)')) throw new Error('HH: the weapon tags row must carry the Destroyed chip before the standard chips (v265)');
const sSubLine = html.split('\n').find(l => l.includes('sys-head-sub') && l.includes("showDestroyedRepair('system'"));
if (!sSubLine || sSubLine.indexOf('showDestroyedRepair') > sSubLine.indexOf('tagChips(stgVis)')) throw new Error('HH: the system tags row must carry the Destroyed chip before the standard chips (v265)');
if (!html.includes("el.classList.toggle('attn', marked > seenDmg[k])")) throw new Error('HH: the attention toggle must live on the marked buttons only (v265)');
if (!html.includes('seen:seenDmg')) throw new Error('HH: persistOpenState must save seen (v265)');
if (!staticHtml.includes('.mark-count.attn {')) throw new Error('HH: the attention style must exist (v265)');
if (!staticHtml.includes('.mark-count.attn::before')) throw new Error('HH: the attention ! circle must exist (v265)');
// Loading-чип (v265 доп.): зелёный/красный, в ряду тегов после «Уничтожено».
if (!staticHtml.includes('.tag.load-on {')) throw new Error('HH: the loaded chip style must exist (v265)');
if (!staticHtml.includes('.tag.load-off {')) throw new Error('HH: the unloaded chip style must exist (v265)');
if (html.includes('load-toggle')) throw new Error('HH: the big Loading button must be gone (v265)');
if (!html.includes('function pilotEquipLoading(')) throw new Error('HH: pilotEquipLoading must exist (v265)');
if (!html.includes('function pilotEquipLoaded(')) throw new Error('HH: pilotEquipLoaded must exist (v265)');
if (!html.includes('function togglePilotEquipLoaded(')) throw new Error('HH: togglePilotEquipLoaded must exist (v265)');
if (!html.includes("event.stopPropagation();toggleWeapLoaded(")) throw new Error('HH: the weapon Loading chip must stopPropagation (v265)');
if (!html.includes("event.stopPropagation();togglePilotEquipLoaded(")) throw new Error('HH: the pilot Loading chip must stopPropagation (v265)');
const wLoadLine = html.split('\n').find(l => l.includes('weap-head-sub') && l.includes('toggleWeapLoaded'));
if (!wLoadLine || wLoadLine.indexOf('toggleWeapLoaded') < wLoadLine.indexOf('showDestroyedRepair') || wLoadLine.indexOf('toggleWeapLoaded') > wLoadLine.indexOf('tagChips(wtgVis)')) throw new Error('HH: the weapon Loading chip must sit after Destroyed and before the standard chips (v265)');
// Перечёркивание мета (v265 доп., уточнение): .wmeta у уничтоженного — да,
// стандартные теги и чипы — нет; правка про .tags отменена и следов не оставила.
if (!staticHtml.includes('.wcard.destroyed .wmeta')) throw new Error('HH: the destroyed weapon meta lines must be struck through (v265)');
if (!staticHtml.includes('.sec.sys.destroyed .wmeta')) throw new Error('HH: the destroyed system meta line must be struck through (v265)');
if ((staticHtml.match(/text-decoration: line-through/g) || []).length !== 2) throw new Error('HH: only the name and meta lines must be struck through (v265)');
if (html.includes('tags-std')) throw new Error('HH: the cancelled tags strikethrough must leave no trace (v265)');
// 2. Рантайм: диалог броска — строки свёрнуты, тоггл работает, повторное
// открытие снова свёрнуто; видимый контент — строка кубов + 4–5 заголовков.
(function(){
  const store = {};
  const { X, S, DB, elements, g } = runEval(store);
  X.set('mech.structure', 2); X.set('mech.stress', 2);
  X.showDamageRoll('structure');
  const sBody = elements['dmgRollBody'].innerHTML;
  if ((sBody.match(/dmg-row"/g) || []).length !== 4) throw new Error('HH: the structure dialog must have 4 collapsed rows (v265)');
  if (sBody.includes('dmg-row open')) throw new Error('HH: the rows must start collapsed (v265)');
  for (const t of ['Glancing Blow','System Trauma','Direct Hit','Crushing Hit']) {
    if (!sBody.includes(t)) throw new Error('HH: the structure row titles must show ' + t + ' (v265)');
  }
  if (!sBody.includes('dmg-row-desc')) throw new Error('HH: the row descriptions must be rendered (hidden) (v265)');
  if ((sBody.match(/dmg-row-head/g) || []).length !== 4) throw new Error('HH: each row must have a clickable header (v265)');
  // тоггл строки: fake-элемент с classList
  const row = g.document.createElement();
  X.toggleDmgRow(row);
  if (!row.classList.contains('open')) throw new Error('HH: toggleDmgRow must open the row (v265)');
  X.toggleDmgRow(row);
  if (row.classList.contains('open')) throw new Error('HH: toggleDmgRow must close the row again (v265)');
  // повторное открытие — строки снова свёрнуты
  X.closeDamageRollDlg();
  X.showDamageRoll('stress');
  const tBody = elements['dmgRollBody'].innerHTML;
  if ((tBody.match(/dmg-row"/g) || []).length !== 5) throw new Error('HH: the stress dialog must have 5 collapsed rows (4 + meltdown) (v265)');
  if (tBody.includes('dmg-row open')) throw new Error('HH: the stress rows must start collapsed (v265)');
  if (!tBody.includes('Расплавление реактора')) throw new Error('HH: the stress dialog must have the meltdown row (v265)');
  X.closeDamageRollDlg();
})();
// 3. Рантайм: чип в ряду тегов — оружие с тегами (перед чипами) и система без
// тегов (ряд с одним чипом); клик по чипу — диалог починки, карточка не
// сворачивается; починка снимает чип из ряда тегов.
(function(){
  const store = {};
  let r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  // система без записи в БД: нет тегов, нет Limited, нет грантов — чистый
  // случай «ряд тегов появляется только из-за уничтожения» (Personalizations
  // не годится: у неё есть тег tg_unique «Уникальное»).
  r.S.systems.push({name:'TestNoTag', sp:0, desc:'x'});
  const ntIdx = r.S.systems.findIndex(s=>s.name==='TestNoTag');
  r.X.renderLists();
  // до уничтожения: у TestNoTag нет ряда тегов
  let sHtml = r.elements['systems'].innerHTML;
  const ntSeg0 = sHtml.split('data-sys="TestNoTag"')[1].split('data-sys="')[0];
  if (ntSeg0.includes('sys-head-sub')) throw new Error('HH: TestNoTag must have no tags row before destroy (v265)');
  // уничтожаем оружие и систему
  r.X.destroyMountWeapons(0);
  r.X.destroySystem(ntIdx);
  // оружие: чип в ряду тегов, перед стандартными чипами; в строке имени чипа нет
  const mHtml = r.elements['mounts'].innerHTML;
  const wSeg = mHtml.split('data-weap="0:Assault Rifle"')[1].split('data-weap="')[0];
  const wSub = wSeg.indexOf('weap-head-sub');
  const wChip = wSeg.indexOf('Уничтожено');
  const wTag = wSeg.indexOf('onclick="event.stopPropagation();showTag');
  if (wSub < 0 || wChip < 0) throw new Error('HH: the destroyed weapon must show the chip in the tags row (v265)');
  if (wChip < wSub) throw new Error('HH: the weapon chip must be inside the tags row (v265)');
  if (wTag < 0 || wChip > wTag) throw new Error('HH: the weapon Destroyed chip must come before the standard tag chips (v265)');
  const wHeadRow = wSeg.slice(wSeg.indexOf('weap-head-row'), wSub);
  if (wHeadRow.includes('Уничтожено')) throw new Error('HH: the weapon name row must not carry the chip (v265)');
  // система без тегов: ряд тегов появился с одним чипом
  sHtml = r.elements['systems'].innerHTML;
  const ntSeg = sHtml.split('data-sys="TestNoTag"')[1].split('data-sys="')[0];
  if (!ntSeg.includes('sys-head-sub')) throw new Error('HH: the destroyed system without tags must still get a tags row (v265)');
  if (!ntSeg.includes('Уничтожено')) throw new Error('HH: the destroyed system must show the chip (v265)');
  if (ntSeg.includes('onclick="event.stopPropagation();showTag')) throw new Error('HH: the tagless system must have only the Destroyed chip (v265)');
  if (!sHtml.includes('destroyed" data-sys="TestNoTag"')) throw new Error('HH: the destroyed system card must carry the destroyed class (v265)');
  // клик по чипу открывает диалог починки, open-состояние карточки не меняется
  const before = r.X.openWeap();
  r.X.showDestroyedRepair('weapon', 0, 0);
  if (!r.elements['dmgRollDlg']._open) throw new Error('HH: clicking the Destroyed chip must open the repair dialog (v265)');
  const rAct = r.elements['dmgRollActions'].innerHTML;
  if (!rAct.includes('>Починить<')) throw new Error('HH: the repair button must say Починить (v265)');
  if (rAct.includes('Починить сейчас')) throw new Error('HH: the repair button must not say Починить сейчас (v265)');
  if (JSON.stringify(r.X.openWeap()) !== JSON.stringify(before)) throw new Error('HH: opening the repair dialog must not toggle the card (v265)');
  r.X.closeDamageRollDlg();
  // починка снимает чип из ряда тегов
  r.X.repairDestroyed('weapon', 0, 0);
  const mHtml2 = r.elements['mounts'].innerHTML;
  const wSeg2 = mHtml2.split('data-weap="0:Assault Rifle"')[1].split('data-weap="')[0];
  if (wSeg2.includes('Уничтожено')) throw new Error('HH: the repaired weapon must lose the Destroyed chip (v265)');
})();
// 4. Рантайм (v265 доп.): индикатор непрочитанного урона на «отмечено N» —
// жёлтая кнопка с «!» при росте отметок; открытие диалога снимает индикатор.
(function(){
  const store = {};
  let r = runEval(store);
  const mk = k => r.elements['marked-'+k];
  // свежий сейв: отметок нет — индикатора нет
  r.X.renderCounters();
  if (mk('structure').classList.contains('attn') || mk('stress').classList.contains('attn')) throw new Error('HH: no attention on fresh save (v265)');
  // урон по структуре: N растёт — индикатор на структуре, на стрессе нет
  r.X.set('mech.structure', 2);
  r.X.renderCounters();
  if (!mk('structure').classList.contains('attn')) throw new Error('HH: structure damage must flag the marked button (v265)');
  if (mk('stress').classList.contains('attn')) throw new Error('HH: the stress button must not flag on structure damage (v265)');
  // клик по кнопке (открытие диалога) — индикатор снят, seen обновлён
  r.X.showDamageRoll('structure');
  if (!r.elements['dmgRollDlg']._open) throw new Error('HH: showDamageRoll must open the dialog (v265)');
  if (mk('structure').classList.contains('attn')) throw new Error('HH: opening the dialog must clear the attention (v265)');
  const seen1 = JSON.parse(store[r.X.UI_STATE_KEY]).seen;
  if (!seen1 || seen1.structure !== 2) throw new Error('HH: seen.structure must be 2 after opening the dialog (v265)');
  if (r.X.seenDmg().structure !== 2) throw new Error('HH: seenDmg().structure must be 2 (v265)');
  r.X.closeDamageRollDlg();
  // повторный урон — индикатор снова появляется
  r.X.set('mech.structure', 1);
  r.X.renderCounters();
  if (!mk('structure').classList.contains('attn')) throw new Error('HH: further damage must flag the button again (v265)');
  // починка (отметок меньше) — индикатор снят, seen опущен
  r.X.set('mech.structure', 4);
  r.X.renderCounters();
  if (mk('structure').classList.contains('attn')) throw new Error('HH: repair must clear the attention (v265)');
  const seen2 = JSON.parse(store[r.X.UI_STATE_KEY]).seen;
  if (!seen2 || seen2.structure !== 0) throw new Error('HH: seen.structure must drop to 0 on repair (v265)');
  // стресс — тот же цикл
  r.X.set('mech.stress', 3);
  r.X.renderCounters();
  if (!mk('stress').classList.contains('attn')) throw new Error('HH: stress damage must flag the marked button (v265)');
  r.X.showDamageRoll('stress');
  if (mk('stress').classList.contains('attn')) throw new Error('HH: opening the stress dialog must clear the attention (v265)');
  r.X.closeDamageRollDlg();
  // состояние переживает перезагрузку (тот же store): сначала save пилота,
  // иначе перезагрузка вернёт структуру к 4 из сейва
  r.X.set('mech.structure', 3);
  r.X.renderCounters();
  if (!mk('structure').classList.contains('attn')) throw new Error('HH: damage before reload must flag (v265)');
  r.X.save();
  r = runEval(store);
  r.X.renderCounters();
  if (!r.elements['marked-structure'].classList.contains('attn')) throw new Error('HH: the attention must survive reload (v265)');
  // после перезагрузки открытие диалога снимает индикатор
  r.X.showDamageRoll('structure');
  if (r.elements['marked-structure'].classList.contains('attn')) throw new Error('HH: opening the dialog after reload must clear the attention (v265)');
  r.X.closeDamageRollDlg();
})();
// 5. Рантайм (v265 доп.): Loading — чип в ряду тегов вместо большой кнопки.
(function(){
  const store = {};
  let r = runEval(store);
  // оружие с Loading (Howitzer) — чип в ряду тегов, зелёный, перед стандартными чипами
  const hwIdx = r.DB.weapons.findIndex(w=>w.n==='Howitzer');
  r.X.addWeaponByIndex(0, hwIdx);
  r.X.renderLists();
  let mHtml = r.elements['mounts'].innerHTML;
  if (mHtml.includes('load-toggle')) throw new Error('HH: the big Loading button must be gone (v265)');
  const wSeg = mHtml.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  if (!wSeg.includes('Заряжено')) throw new Error('HH: the Loading weapon must show the Loaded chip (v265)');
  if (!wSeg.includes('load-on')) throw new Error('HH: the loaded chip must be green (v265)');
  const wChip = wSeg.indexOf('Заряжено');
  const wTag = wSeg.indexOf('onclick="event.stopPropagation();showTag');
  if (wTag < 0 || wChip > wTag) throw new Error('HH: the Loading chip must come before the standard tag chips (v265)');
  if (!wSeg.includes('weap-head-sub')) throw new Error('HH: the tags row must render for the Loading weapon (v265)');
  // клик меняет состояние: заряжен -> разряжен (красный), и наоборот; сохраняется
  r.X.toggleWeapLoaded(0, 0);
  mHtml = r.elements['mounts'].innerHTML;
  const wSeg2 = mHtml.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  if (!wSeg2.includes('Разряжено') || !wSeg2.includes('load-off')) throw new Error('HH: toggling must unload the weapon (red chip) (v265)');
  r.X.save();
  r = runEval(store);
  const mHtml3 = r.elements['mounts'].innerHTML;
  const wSeg3 = mHtml3.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  if (!wSeg3.includes('Разряжено')) throw new Error('HH: the unloaded state must persist across save/load (v265)');
  r.X.toggleWeapLoaded(0, 0);
  const mHtml4 = r.elements['mounts'].innerHTML;
  if (!mHtml4.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0].includes('Заряжено')) throw new Error('HH: toggling again must reload the weapon (v265)');
  // клик по чипу не сворачивает карточку: toggle не трогает openWeap
  const before = r.X.openWeap();
  r.X.toggleWeapLoaded(0, 0);
  if (JSON.stringify(r.X.openWeap()) !== JSON.stringify(before)) throw new Error('HH: toggling Loading must not toggle the card (v265)');
  // чип после «Уничтожено»: уничтожаем Howitzer — порядок [Уничтожено][Loading][теги]
  r.X.destroyMountWeapons(0);
  const mHtml5 = r.elements['mounts'].innerHTML;
  const wSeg5 = mHtml5.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  const dChip = wSeg5.indexOf('Уничтожено');
  const lChip = wSeg5.indexOf('Разряжено');
  const fTag = wSeg5.indexOf('onclick="event.stopPropagation();showTag');
  if (dChip < 0 || lChip < 0 || fTag < 0) throw new Error('HH: the destroyed Loading weapon must show both chips and tags (v265)');
  if (!(dChip < lChip && lChip < fTag)) throw new Error('HH: the order must be Destroyed, Loading, standard tags (v265)');
  // снаряжение пилота с Loading (Heavy Signature) — чип в ряду тегов
  r.X.addPilotGear('pg_heavy_signature');
  r.X.renderPilotEquipment();
  const peHtml = r.elements['pilotEquipment'].innerHTML;
  if (!peHtml.includes('Заряжено')) throw new Error('HH: the Loading pilot weapon must show the Loaded chip (v265)');
  if (!peHtml.includes('load-on')) throw new Error('HH: the pilot Loading chip must be green when loaded (v265)');
  // клик меняет состояние у снаряжения
  r.X.togglePilotEquipLoaded('weapons', 0);
  const peHtml2 = r.elements['pilotEquipment'].innerHTML;
  if (!peHtml2.includes('Разряжено') || !peHtml2.includes('load-off')) throw new Error('HH: toggling must unload the pilot weapon (v265)');
  // у систем Loading нет — проверка данных
  if (r.DB.systems.some(s=>(s.tg||[]).some(t=>t[0]==='tg_loading'))) throw new Error('HH: no system should have tg_loading (v265)');
})();
// 6. Рантайм (v265 доп., уточнение): у уничтоженного перечёркнуты строки
// .wmeta (имя — с v264), а стандартные теги и чипы — нет. Сам line-through —
// CSS (проверен статически: ровно 2 правила — имя и .wmeta); здесь структура:
// карточка destroyed, .wmeta на месте, чип и теги — вне .wmeta.
(function(){
  const store = {};
  let r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const peIdx = r.S.systems.findIndex(s=>s.name==='Personalizations');
  r.X.renderLists();
  // до уничтожения: у карточек нет класса destroyed
  if (r.elements['mounts'].innerHTML.includes('wcard destroyed')) throw new Error('HH: no weapon must be destroyed before destroy (v265)');
  if (r.elements['systems'].innerHTML.includes('sys destroyed')) throw new Error('HH: no system must be destroyed before destroy (v265)');
  // уничтожаем
  r.X.destroyMountWeapons(0);
  r.X.destroySystem(peIdx);
  const mHtml = r.elements['mounts'].innerHTML;
  const wSeg = mHtml.split('data-weap="0:Assault Rifle"')[1].split('data-weap="')[0];
  if (!mHtml.includes('wcard destroyed')) throw new Error('HH: the destroyed weapon card must carry the destroyed class (v265)');
  if (!wSeg.includes('class="wmeta"')) throw new Error('HH: the destroyed weapon must have meta lines (v265)');
  const sHtml = r.elements['systems'].innerHTML;
  const sSeg = sHtml.split('data-sys="Personalizations"')[1].split('data-sys="')[0];
  if (!sHtml.includes('sys destroyed')) throw new Error('HH: the destroyed system card must carry the destroyed class (v265)');
  if (!sSeg.includes('class="wmeta"')) throw new Error('HH: the destroyed system must have a meta line (v265)');
  // чип «Уничтожено» — в ряду тегов, а не в строках мета
  if (wSeg.indexOf('Уничтожено') < wSeg.indexOf('weap-head-sub')) throw new Error('HH: the Destroyed chip must be in the tags row, not the meta lines (v265)');
  if (sSeg.indexOf('Уничтожено') < sSeg.indexOf('sys-head-sub')) throw new Error('HH: the system Destroyed chip must be in the tags row (v265)');
  // стандартные теги — в спане .tags, после строк мета (а не внутри .wmeta)
  if (wSeg.indexOf('class="tags"') < wSeg.indexOf('class="wmeta"')) throw new Error('HH: the weapon tags span must come after the meta lines (v265)');
  // v288: у Personalizations единственный тег — Unique, он теперь текстом в meta
  // перед SP, а не чипом; спана .tags у неё нет
  if (sSeg.indexOf('class="tags"') >= 0) throw new Error('HH: a Unique-only system must not render a tags span (v288)');
  if (!sSeg.includes('Уникальное')) throw new Error('HH: the destroyed Unique system must still show «Уникальное» in its meta (v288)');
})();

// PHASE HI (v267): ✓/✕ вернулись в Loading-чип (v266 их убирал), а высота
// выровнена через CSS (чип inline-flex, символ — в span.load-ico с
// line-height:1), а не удалением символов; Полный ремонт чинит уничтоженное
// оружие и системы меха (снаряжение пилота не трогает).
// 1. Статика: в чипах Loading снова ✓/✕ — в span.load-ico; CSS выравнивания на месте.
if (!html.includes('<span class="load-ico" aria-hidden="true">✓</span>')) throw new Error('HI: the loaded chip must carry a ✓ icon (v267)');
if (!html.includes('<span class="load-ico" aria-hidden="true">✕</span>')) throw new Error('HI: the unloaded chip must carry a ✕ icon (v267)');
if (!staticHtml.includes('.tag.load-on, .tag.load-off { display:inline-flex; align-items:center;')) throw new Error('HI: the Loading chip must be inline-flex (v267)');
if (!staticHtml.includes('.tag .load-ico { line-height:1;')) throw new Error('HI: the Loading icon must not stretch the chip (v267)');
if (!html.includes("esc(L('u254'))")) throw new Error('HI: the Loading chip must still show the loaded label (v267)');
if (!html.includes("esc(L('u255'))")) throw new Error('HI: the Loading chip must still show the unloaded label (v267)');
// 2. Рантайм: чип с ✓/✕ у оружия и снаряжения; символ — в span.load-ico,
//    а не голым текстом (иначе глиф раздувает высоту чипа).
(function(){
  const store = {};
  let r = runEval(store);
  const hwIdx = r.DB.weapons.findIndex(w=>w.n==='Howitzer');
  r.X.addWeaponByIndex(0, hwIdx);
  r.X.renderLists();
  let mHtml = r.elements['mounts'].innerHTML;
  const wSeg = mHtml.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  if (!wSeg.includes('Заряжено')) throw new Error('HI: the Loading weapon must show the Loaded chip (v267)');
  if (!wSeg.includes('<span class="load-ico" aria-hidden="true">✓</span>')) throw new Error('HI: the loaded chip must carry the ✓ icon (v267)');
  if (!wSeg.includes('class="tag load-on"')) throw new Error('HI: the Loading chip must keep the tag class (v267)');
  // разряженное — с ✕
  r.X.toggleWeapLoaded(0, 0);
  mHtml = r.elements['mounts'].innerHTML;
  const wSeg2 = mHtml.split('data-weap="0:Howitzer"')[1].split('data-weap="')[0];
  if (!wSeg2.includes('Разряжено')) throw new Error('HI: the unloaded chip must show Разряжено (v267)');
  if (!wSeg2.includes('<span class="load-ico" aria-hidden="true">✕</span>')) throw new Error('HI: the unloaded chip must carry the ✕ icon (v267)');
  // снаряжение пилота с Loading (Heavy Signature) — чип с ✓
  r.X.addPilotGear('pg_heavy_signature');
  r.X.renderPilotEquipment();
  const peHtml = r.elements['pilotEquipment'].innerHTML;
  if (!peHtml.includes('Заряжено')) throw new Error('HI: the Loading pilot weapon must show the Loaded chip (v267)');
  if (!peHtml.includes('<span class="load-ico" aria-hidden="true">✓</span>')) throw new Error('HI: the pilot Loading chip must carry the ✓ icon (v267)');
  if (!peHtml.includes('class="tag load-on"')) throw new Error('HI: the pilot Loading chip must keep the tag class (v267)');
  // Высота чипов: в стабе нет layout-движка, поэтому пиксельное равенство
  // измерить нельзя — оно проверяется статически (п.1: inline-flex чип +
  // load-ico с line-height:1, один базовый класс .tag у всех чипов ряда)
  // и на телефоне; здесь — что символ именно в span, а не голым текстом.
})();
// 3. Рантайм: Полный ремонт чинит уничтоженное оружие и системы меха.
(function(){
  const store = {};
  let r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  const hwIdx = r.DB.weapons.findIndex(w=>w.n==='Howitzer');
  r.X.addWeaponByIndex(0, hwIdx);
  const daisyIdx = r.DB.weapons.findIndex(w=>w.n==='Daisy Cutter');
  r.X.addWeaponByIndex(0, daisyIdx);
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const peIdx = r.S.systems.findIndex(s=>s.name==='Personalizations');
  const aegisIdx = r.DB.systems.findIndex(s=>s.n==='Aegis Shield Generator');
  r.X.addSystemByIndex(aegisIdx);
  // снаряжение пилота с destroyed — fullRepair его трогать НЕ должен
  r.X.addPilotGear('pg_heavy_signature');
  const loadouts = r.S.pilot.loadouts || [];
  const loadout = loadouts[Math.max(0, Math.min(loadouts.length - 1, +r.S.pilot.activeLoadout || 0))] || {};
  const peItem = (loadout.weapons || []).find(it=>it && it.id === 'pg_heavy_signature');
  if (!peItem) throw new Error('HI: the pilot gear item must exist for the fullRepair check (v266)');
  peItem.destroyed = true;
  // урон и траты до ремонта: HP/структура ниже максимума, заряды потрачены,
  // Howitzer разряжен; всё оружие маунта и система уничтожены
  r.X.set('mech.hp', 3);
  r.X.set('mech.structure', 2);
  const mi0 = r.S.mounts[0].weapons.findIndex(w=>w.name==='Daisy Cutter');
  r.X.stepWeapCharges(0, mi0, -2);
  if (r.X.weapLeft(r.S.mounts[0].weapons[mi0]) !== 0) throw new Error('HI: the Daisy Cutter charges must be spent before fullRepair (v266)');
  r.X.toggleWeapLoaded(0, 1); // Howitzer — второй на маунте
  if (r.X.weapLoaded(r.S.mounts[0].weapons[1]) !== false) throw new Error('HI: the Howitzer must be unloaded before fullRepair (v266)');
  r.X.destroyMountWeapons(0);
  r.X.destroySystem(peIdx);
  if (!r.S.mounts[0].weapons.every(w=>w.destroyed)) throw new Error('HI: the mount weapons must be destroyed before fullRepair (v266)');
  if (!r.S.systems[peIdx].destroyed) throw new Error('HI: the system must be destroyed before fullRepair (v266)');
  if (!r.elements['mounts'].innerHTML.includes('Уничтожено')) throw new Error('HI: the destroyed weapons must show the chip before fullRepair (v266)');
  // Полный ремонт (confirm в стабе возвращает true)
  r.X.fullRepair();
  // уничтоженное починено — у ВСЕГО оружия и ВСЕХ систем
  if (r.S.mounts.some(m=>(m.weapons||[]).some(w=>w.destroyed))) throw new Error('HI: fullRepair must clear destroyed on all weapons (v266)');
  if (r.S.systems.some(s=>s.destroyed)) throw new Error('HI: fullRepair must clear destroyed on all systems (v266)');
  if (r.elements['mounts'].innerHTML.includes('Уничтожено')) throw new Error('HI: no Destroyed chip must remain after fullRepair (v266)');
  if (r.elements['systems'].innerHTML.includes('Уничтожено')) throw new Error('HI: no Destroyed chip must remain on systems after fullRepair (v266)');
  // снаряжение пилота — не тронуто
  if (!peItem.destroyed) throw new Error('HI: fullRepair must NOT repair pilot equipment (v266)');
  // остальные эффекты полного ремонта на месте
  if (r.X.get('mech.hp') !== r.X.get('mech.hpMax')) throw new Error('HI: fullRepair must restore HP (v266)');
  if (r.X.get('mech.structure') !== r.X.get('mech.structureMax')) throw new Error('HI: fullRepair must restore Structure (v266)');
  if (r.X.weapLeft(r.S.mounts[0].weapons[mi0]) !== 2) throw new Error('HI: fullRepair must restore weapon charges (v266)');
  if (r.X.weapLoaded(r.S.mounts[0].weapons[1]) !== true) throw new Error('HI: fullRepair must reload Loading weapons (v266)');
})();

// PHASE HJ (v268): тряска при уничтожении + статусы прямо из таблиц броска.
// 1. Статика: диалог тоже трясётся (те же keyframes), shake() смотрит и на диалог,
// уничтожение вызывает shake-small; карта строк → статусов и кнопки в теле строк.
if (!staticHtml.includes('dialog#dmgRollDlg.shake-small { animation:shakeSmall .3s ease; }')) throw new Error('HJ: the dialog must shake small like main (v268)');
if (!staticHtml.includes('dialog#dmgRollDlg.shake-big { animation:shakeBig .45s ease; }')) throw new Error('HJ: the dialog must shake big like main (v268)');
if (!/function shake\(kind\)\{[\s\S]{0,600}?getElementById\('dmgRollDlg'\)/.test(html)) throw new Error('HJ: shake() must also shake the open dialog (v268)');
if (!/if \(d\.open\)/.test(html)) throw new Error('HJ: shake() must only shake the dialog when it is open (v268)');
if (!/function destroyMountWeapons\(mi\)\{[\s\S]{0,400}?shake\('shake-small'\);/.test(html)) throw new Error('HJ: destroying a mount must shake small (v268)');
if (!/function destroySystem\(i\)\{[\s\S]{0,400}?shake\('shake-small'\);/.test(html)) throw new Error('HJ: destroying a system must shake small (v268)');
if (!html.includes("const DMG_ROW_STATUS = {u027:'Impaired', u031:'Stunned', u041:'Impaired', u043:'Exposed', u045:'Exposed'};")) throw new Error('HJ: the row-to-status map must cover the five status rows (v268)');
if (!html.includes("STR.dmg_apply_status = {ru:'Наложить {S}', en:'Apply {S}'};")) throw new Error('HJ: the Apply status label must exist (v268)');
if (!html.includes("STR.dmg_remove_status = {ru:'Снять {S}', en:'Remove {S}'};")) throw new Error('HJ: the Remove status label must exist (v268)');
if (!html.includes("onclick=\"toggleDmgStatus('")) throw new Error('HJ: the row button must call toggleDmgStatus (v268)');
if (!html.includes('function toggleDmgStatus(status, btn){')) throw new Error('HJ: toggleDmgStatus must exist (v268)');
if (!/function toggleDmgStatus\(status, btn\)\{[\s\S]{0,300}?toggleStatus\(status\);/.test(html)) throw new Error('HJ: toggleDmgStatus must reuse toggleStatus (v268)');
// 2. Рантайм: уничтожение трясёт ОТКРЫТЫЙ диалог (shake-small); без уничтожения тряски нет;
// на закрытом диалоге shake() класс не ставит.
(function(){
  const store = {};
  let r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  r.X.addWeaponByIndex(0, arIdx); // второе оружие на том же маунте
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const peIdx = r.S.systems.findIndex(s=>s.name==='Personalizations');
  r.X.renderLists();
  r.X.showDamageRoll('structure');
  const dlgEl = r.elements['dmgRollDlg'];
  if (!dlgEl._open) throw new Error('HJ: showDamageRoll must open the dialog (v268)');
  if (dlgEl.classList.contains('shake-small')) throw new Error('HJ: the dialog must not shake before destroying (v268)');
  const sBody0 = r.elements['dmgRollBody'].innerHTML;
  if ((sBody0.match(/Наложить/g) || []).length !== 2) throw new Error('HJ: the structure dialog must have 2 status buttons (v268)');
  if (!sBody0.includes('Наложить Impaired') || !sBody0.includes('Наложить Stunned')) throw new Error('HJ: the structure buttons must be Impaired and Stunned (v268)');
  r.X.destroyMountWeapons(0);
  if (!r.S.mounts[0].weapons.every(w=>w.destroyed)) throw new Error('HJ: destroying a mount must destroy its weapons (v268)');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HJ: destroying a mount must shake the dialog (v268)');
  if (!dlgEl._open) throw new Error('HJ: the dialog must stay open after destroying (v268)');
  r.X.destroySystem(peIdx);
  if (!r.S.systems[peIdx].destroyed) throw new Error('HJ: destroySystem must mark the system destroyed (v268)');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HJ: destroying a system must shake the dialog (v268)');
  r.X.closeDamageRollDlg();
  r.X.shake('shake-small');
  if (dlgEl.classList.contains('shake-small')) throw new Error('HJ: shake() must not shake a closed dialog (v268)');
  if (dlgEl.classList.contains('shake-big')) throw new Error('HJ: shake() must clear the old shake class on a closed dialog (v268)');
  r.X.showDamageRoll('stress');
  r.X.shake('shake-big');
  if (!dlgEl.classList.contains('shake-big')) throw new Error('HJ: shake-big must shake the open dialog (v268)');
  if (dlgEl.classList.contains('shake-small')) throw new Error('HJ: shake-big must clear shake-small on the dialog (v268)');
  r.X.shake('shake-small');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HJ: shake-small must shake the open dialog (v268)');
  if (dlgEl.classList.contains('shake-big')) throw new Error('HJ: shake-small must clear shake-big on the dialog (v268)');
  // диалог стресса: 3 кнопки статусов (Impaired ×1, Exposed ×2); остальные строки без кнопки
  const tBody0 = r.elements['dmgRollBody'].innerHTML;
  if ((tBody0.match(/Наложить/g) || []).length !== 3) throw new Error('HJ: the stress dialog must have 3 status buttons (v268)');
  if (!tBody0.includes('Наложить Impaired') || (tBody0.match(/Наложить Exposed/g) || []).length !== 2) throw new Error('HJ: the stress buttons must be Impaired once and Exposed twice (v268)');
  // тап по кнопке: статус наложен, тег в HUD, кнопка подсвечена и говорит «Снять»
  const fakeBtn = makeEl('fakeDmgBtn');
  r.X.toggleDmgStatus('Impaired', fakeBtn);
  if (!r.S.statuses.includes('Impaired')) throw new Error('HJ: toggleDmgStatus must apply Impaired (v268)');
  if (!r.elements['statusTags'].innerHTML.includes('Impaired')) throw new Error('HJ: the Impaired tag must appear in the HUD (v268)');
  if (!fakeBtn.classList.contains('primary')) throw new Error('HJ: the button must highlight when the status is applied (v268)');
  if (fakeBtn.textContent !== 'Снять Impaired') throw new Error('HJ: the button must say Remove when the status is applied (v268)');
  // повторный тап снимает
  r.X.toggleDmgStatus('Impaired', fakeBtn);
  if (r.S.statuses.includes('Impaired')) throw new Error('HJ: toggleDmgStatus must remove Impaired on re-tap (v268)');
  if (r.elements['statusTags'].innerHTML.includes('Impaired')) throw new Error('HJ: the Impaired tag must leave the HUD (v268)');
  if (fakeBtn.classList.contains('primary')) throw new Error('HJ: the button must unhighlight when the status is removed (v268)');
  if (fakeBtn.textContent !== 'Наложить Impaired') throw new Error('HJ: the button must say Apply when the status is removed (v268)');
  // свежий рендер отражает состояние: наложенный статус — кнопка «Снять»
  r.X.toggleDmgStatus('Exposed');
  if (!r.S.statuses.includes('Exposed')) throw new Error('HJ: toggleDmgStatus must apply Exposed without a button (v268)');
  r.X.showDamageRoll('stress');
  const tBody1 = r.elements['dmgRollBody'].innerHTML;
  if ((tBody1.match(/Снять Exposed/g) || []).length !== 2) throw new Error('HJ: the fresh render must show Remove on both Exposed buttons (v268)');
  if ((tBody1.match(/Наложить/g) || []).length !== 1) throw new Error('HJ: the fresh render must keep Apply on the Impaired button (v268)');
  r.X.toggleDmgStatus('Exposed');
  if (r.S.statuses.includes('Exposed')) throw new Error('HJ: toggleDmgStatus must remove Exposed (v268)');
  r.X.closeDamageRollDlg();
})();


// PHASE HK (v269): the two static damage tables are gone from Rules — the dialog
// must still show every row (structure 4, stress 4 + the meltdown note), with the
// title taken from STR (u021/u035), proving the removal broke nothing.
(function(){
  if (staticHtml.includes('data-i18n="u021"') || staticHtml.includes('data-i18n="u035"')) throw new Error('HK: the static damage tables must be gone from Rules (v269)');
  if (staticHtml.includes('>Потеря структуры</summary>') || staticHtml.includes('>Перегрев реактора</summary>')) throw new Error('HK: the static damage summaries must be gone (v269)');
  if (staticHtml.includes('data-i18n="u022"') || staticHtml.includes('data-i18n="u036"')) throw new Error('HK: the orphaned intros must be gone from the static HTML (v269)');
  const store = {};
  const r = runEval(store);
  if (!r.X.STR.u021 || !r.X.STR.u035) throw new Error('HK: u021/u035 must stay in STR (dialog title) (v269)');
  if (r.X.STR.u022 || r.X.STR.u036) throw new Error('HK: orphaned intros u022/u036 must be gone from STR (v269)');
  r.X.showDamageRoll('structure');
  if (r.elements['dmgRollName'].textContent !== 'Потеря структуры') throw new Error('HK: the structure dialog title must come from STR u021 (v269)');
  const sBody = r.elements['dmgRollBody'].innerHTML;
  for (const t of ['Glancing Blow','System Trauma','Direct Hit','Crushing Hit']) {
    if (!sBody.includes(t)) throw new Error('HK: the structure dialog must still show ' + t + ' (v269)');
  }
  if ((sBody.match(/class="tbl-row dmg-row"/g) || []).length !== 4) throw new Error('HK: the structure dialog must have exactly 4 rows (v269)');
  for (const roll of ['5–6','2–4']) {
    if (!sBody.includes('<span class="tbl-roll">' + roll + '</span>')) throw new Error('HK: the structure dialog must show roll ' + roll + ' (v269)');
  }
  if (sBody.includes('Расплавление реактора')) throw new Error('HK: the meltdown note belongs to the stress dialog only (v269)');
  for (const frag of ['1–3 — всё оружие', '4–6 — одна система', '3+ Structure:', '2 Structure:', '1 Structure:']) {
    if (!sBody.includes(frag)) throw new Error('HK: list content missing in the structure dialog: ' + frag + ' (v269)');
  }
  if ((sBody.match(/<ul>/g) || []).length !== 2) throw new Error('HK: the structure dialog must render 2 lists (System Trauma, Direct Hit) (v269)');
  r.X.showDamageRoll('stress');
  if (r.elements['dmgRollName'].textContent !== 'Перегрев реактора') throw new Error('HK: the stress dialog title must come from STR u035 (v269)');
  const tBody = r.elements['dmgRollBody'].innerHTML;
  for (const t of ['Emergency Shunt','Destabilized Power Plant','Irreversible Meltdown','Расплавление реактора']) {
    if (!tBody.includes(t)) throw new Error('HK: the stress dialog must still show ' + t + ' (v269)');
  }
  if (!tBody.includes('<b>Meltdown</b>')) throw new Error('HK: the stress dialog must still show the Meltdown row (v269)');
  for (const frag of ['3+ Stress:', '2 Stress:', '1 Stress:']) {
    if (!tBody.includes(frag)) throw new Error('HK: list content missing in the stress dialog: ' + frag + ' (v269)');
  }
  if ((tBody.match(/<ul>/g) || []).length !== 2) throw new Error('HK: the stress dialog must render 2 lists (Destabilized Power Plant, Meltdown) (v269)');
  if ((tBody.match(/class="tbl-row dmg-row"/g) || []).length !== 5) throw new Error('HK: the stress dialog must have exactly 5 rows (4 + meltdown note) (v269)');
  for (const roll of ['5–6','2–4']) {
    if (!tBody.includes('<span class="tbl-roll">' + roll + '</span>')) throw new Error('HK: the stress dialog must show roll ' + roll + ' (v269)');
  }
  r.X.closeDamageRollDlg();
})();

// PHASE HM (v271): переполнение HP/Heat и сообщения о последней структуре/стрессе.
// HP до 0 забирает структуру и восстанавливает HP в максимум (излишек
// переносится, повторяется); при 0 структуры HP просто 0. Тепло сверх Heat
// Cap забирает стресс и сбрасывает нагрев в 0 (излишек сверх точки
// переполнения переносится); при 0 стресса тепло остаётся на максимуме.
// При 0 структуры/стресса диалог показывает последствия по правилам вместо
// строки броска. Скачок индикаторов идёт через существующий transition
// 0.25s (renderCounters обновляет style существующих элементов —
// визуальную плавность в стабе не померить, проверяет пользователь).
if (!html.includes("STR.dmg_destroyed = {ru:'Мех уничтожен: при 0 Structure он повреждён без возможности ремонта. Выйти из него можно как обычно.', en:'The mech is destroyed: at 0 Structure it is damaged beyond repair. You can exit it as normal.'};")) throw new Error('HM: the destroyed message must exist (v271)');
if (!html.includes("STR.dmg_meltdown = {ru:'При 0 Stress мех получает расплавление реактора в конце своего следующего хода.', en:'At 0 Stress the mech suffers a reactor meltdown at the end of your next turn.'};")) throw new Error('HM: the meltdown message must exist (v271)');
if (!html.includes("path === 'mech.hp' && v <= 0")) throw new Error('HM: step() must handle HP overflow into structure (v271)');
if (!html.includes("path === 'mech.heat' && v > max")) throw new Error('HM: step() must handle heat overflow into stress (v271)');
if (!html.includes("L(isStruct ? 'dmg_destroyed' : 'dmg_meltdown')")) throw new Error('HM: showDamageRoll must show the zero message instead of the dice line (v271)');
if (!/\.ring-fill \{[^}]*transition:stroke-dashoffset \.25s ease/.test(staticHtml)) throw new Error('HM: the HP ring must keep its 0.25s transition (v271)');
if (!/\.thermo-fill \{[^}]*transition:height \.25s ease/.test(staticHtml)) throw new Error('HM: the heat thermometer must keep its 0.25s transition (v271)');
if (!/hpRing\.style\.strokeDashoffset = /.test(html)) throw new Error('HM: renderCounters must update the existing HP ring style (v271)');
if (!/htFill\.style\.height = /.test(html)) throw new Error('HM: renderCounters must update the existing thermometer style (v271)');
(function(){
  const store = {};
  const r = runEval(store);
  // явные значения, чтобы не зависеть от дефолтов фрейма
  r.S.mech.hpMax = 10; r.S.mech.hp = 1;
  r.S.mech.structureMax = 4; r.S.mech.structure = 2;
  r.S.mech.stressMax = 4; r.S.mech.stress = 2;
  r.S.mech.heatMax = 6; r.S.mech.heat = 0;
  r.X.showDamageRoll('structure');
  const dlgEl = r.elements['dmgRollDlg'];
  if (!dlgEl._open) throw new Error('HM: showDamageRoll must open the dialog (v271)');
  const line0 = (r.elements['dmgRollBody'].innerHTML.match(/<div class="dmg-roll-line">(.*?)<\/div>/) || [])[1] || '';
  if (!line0.includes('Брось 2d6')) throw new Error('HM: the structure dialog must show the dice line when structure > 0 (v271)');
  const ringEl = r.elements['hpRingFill'];
  const ringBefore = ringEl.style.strokeDashoffset;
  if (!(ringBefore > 0)) throw new Error('HM: the HP ring must show 1/10 before the overflow (v271)');
  const thermoEl = r.elements['heatThermoFill'];
  // HP 1 -> «-» при Structure 2: структура 1, HP=max, shake-big, «отмечено N» желтеет
  r.X.step('mech.hp', -1);
  if (r.S.mech.structure !== 1) throw new Error('HM: HP overflow must cost 1 structure (v271)');
  if (r.S.mech.hp !== 10) throw new Error('HM: HP overflow must restore HP to max (v271)');
  if (!dlgEl.classList.contains('shake-big')) throw new Error('HM: losing structure must shake big (v271)');
  if (!r.elements['marked-structure'].classList.contains('attn')) throw new Error('HM: the marked button must highlight after structure loss (v271)');
  if (r.elements['hpRingFill'] !== ringEl) throw new Error('HM: the HP ring element must not be recreated on overflow (v271)');
  if (r.elements['hpRingFill'].style.strokeDashoffset !== 0) throw new Error('HM: the HP ring must show full HP after the overflow (v271)');
  r.X.closeDamageRollDlg();
  // HP 1 -> «-» при Structure 0: HP=0, без восстановления
  r.S.mech.hp = 1; r.S.mech.structure = 0;
  r.X.step('mech.hp', -1);
  if (r.S.mech.hp !== 0) throw new Error('HM: HP at 0 structure must stay 0, no restore (v271)');
  if (r.S.mech.structure !== 0) throw new Error('HM: structure must stay 0 (v271)');
  // большой урон за раз: излишек переносится через несколько структур
  r.S.mech.hp = 3; r.S.mech.structure = 2;
  r.X.step('mech.hp', -10);
  if (r.S.mech.structure !== 1 || r.S.mech.hp !== 3) throw new Error('HM: a 10-damage hit on 3 HP must cost 1 structure and leave 3 HP (v271)');
  r.X.step('mech.hp', -25);
  if (r.S.mech.structure !== 0 || r.S.mech.hp !== 0) throw new Error('HM: a 25-damage hit must run out of structure and leave HP 0 (v271)');
  // Heat: ровно на максимуме — ничего не происходит
  r.S.mech.heat = 5; r.S.mech.stress = 3;
  r.X.step('mech.heat', 1);
  if (r.S.mech.heat !== 6) throw new Error('HM: heat must reach exactly the cap without overflow (v271)');
  if (r.S.mech.stress !== 3) throw new Error('HM: reaching the cap must not cost stress (v271)');
  if (r.elements['heatThermoFill'].style.height !== '100%') throw new Error('HM: the thermometer must show 100% at the cap (v271)');
  // Heat=max -> «+» при Stress 3: стресс 2, Heat=0 (тот же элемент, высота 0%)
  r.X.step('mech.heat', 1);
  if (r.S.mech.stress !== 2) throw new Error('HM: heat overflow must cost 1 stress (v271)');
  if (r.S.mech.heat !== 0) throw new Error('HM: heat overflow must reset heat to 0 (v271)');
  if (r.elements['heatThermoFill'] !== thermoEl) throw new Error('HM: the thermometer element must not be recreated on overflow (v271)');
  if (r.elements['heatThermoFill'].style.height !== '0%') throw new Error('HM: the thermometer must show 0% after the overflow (v271)');
  // большой нагрев за раз: излишек сверх точки переполнения переносится
  r.S.mech.heat = 5; r.S.mech.stress = 3;
  r.X.step('mech.heat', 4);
  if (r.S.mech.stress !== 2 || r.S.mech.heat !== 2) throw new Error('HM: +4 heat on 5/6 must cost 1 stress and leave 2 heat (v271)');
  // Heat=max -> «+» при Stress 0: Heat=max, без сброса
  r.S.mech.heat = 6; r.S.mech.stress = 0;
  r.X.step('mech.heat', 1);
  if (r.S.mech.heat !== 6) throw new Error('HM: heat at 0 stress must stay at the cap, no reset (v271)');
  if (r.S.mech.stress !== 0) throw new Error('HM: stress must stay 0 (v271)');
  // Heat ровно на max без нажатия — ничего не происходит
  r.S.mech.heat = 6; r.S.mech.stress = 2;
  r.X.renderCounters();
  if (r.S.mech.heat !== 6 || r.S.mech.stress !== 2) throw new Error('HM: sitting exactly at the heat cap must change nothing (v271)');
  // диалог структуры при Structure 0: сообщение об уничтожении вместо строки броска
  r.S.mech.structure = 0; r.S.mech.hp = 0;
  r.X.showDamageRoll('structure');
  const sBody1 = r.elements['dmgRollBody'].innerHTML;
  const line1 = (sBody1.match(/<div class="dmg-roll-line">(.*?)<\/div>/) || [])[1] || '';
  if (!line1.includes('Мех уничтожен') || !line1.includes('Выйти из него можно как обычно')) throw new Error('HM: the structure dialog at 0 must show the destroyed message (v271)');
  if (line1.includes('Брось')) throw new Error('HM: the structure dialog at 0 must not show a dice line (v271)');
  if (!sBody1.includes('Glancing Blow')) throw new Error('HM: the table rows must stay for reference at 0 structure (v271)');
  r.X.closeDamageRollDlg();
  // диалог стресса при Stress 0: сообщение о расплавлении вместо строки броска
  r.S.mech.stress = 0;
  r.X.showDamageRoll('stress');
  const tBody1 = r.elements['dmgRollBody'].innerHTML;
  const line2 = (tBody1.match(/<div class="dmg-roll-line">(.*?)<\/div>/) || [])[1] || '';
  if (!line2.includes('расплавление реактора в конце своего следующего хода')) throw new Error('HM: the stress dialog at 0 must show the meltdown message (v271)');
  if (line2.includes('Брось')) throw new Error('HM: the stress dialog at 0 must not show a dice line (v271)');
  if (!tBody1.includes('Emergency Shunt')) throw new Error('HM: the table rows must stay for reference at 0 stress (v271)');
  if (!tBody1.includes('4d6 взрывного урона')) throw new Error('HM: the meltdown note (u049) must stay as a table row, not duplicated into the message (v271)');
  r.X.closeDamageRollDlg();
  // диалог при Structure > 0: строка броска как раньше
  r.S.mech.structure = 2;
  r.X.showDamageRoll('structure');
  if (!r.elements['dmgRollBody'].innerHTML.includes('Брось 2d6')) throw new Error('HM: the structure dialog above 0 must show the dice line (v271)');
  r.X.closeDamageRollDlg();
  // обычный шаг HP на 1 без переполнения: shake-small, без потери структуры
  r.S.mech.hp = 5; r.S.mech.structure = 2;
  r.X.showDamageRoll('structure');
  r.X.step('mech.hp', -1);
  if (r.S.mech.hp !== 4 || r.S.mech.structure !== 2) throw new Error('HM: a plain -1 HP must not cost structure (v271)');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HM: a plain HP loss must shake small (v271)');
  if (dlgEl.classList.contains('shake-big')) throw new Error('HM: a plain HP loss must not shake big (v271)');
  r.X.closeDamageRollDlg();
})();

// PHASE HN (v272): losing the LAST Structure/Stress must NOT reset HP/Heat —
// the reset happens only while Structure/Stress remains after the loss.
// HP 1 -> "-" at Structure 1: Structure 0, HP stays 0 (mech destroyed),
// shake-big; HP 1 -> "-" at Structure 2 still resets HP to max. A big hit
// eating both structures leaves HP 0 (no reset on the last one). Heat at
// the cap -> "+" at Stress 1: Stress 0, Heat stays at the cap; at Stress 2
// it still resets Heat to 0. A big heat gain eating both stresses leaves
// Heat at the cap.
if (!/while \(v <= 0 && st > 0\)\{\s*st--;\s*if \(st > 0\) v = max \+ v; else v = 0;/.test(html)) throw new Error('HN: the HP overflow loop must reset HP only while structure remains (v272)');
if (!/while \(v > max && st > 0\)\{\s*st--;\s*if \(st > 0\) v = v - \(max \+ 1\); else v = max;/.test(html)) throw new Error('HN: the heat overflow loop must reset heat only while stress remains (v272)');
(function(){
  const store = {};
  const r = runEval(store);
  r.S.mech.hpMax = 10; r.S.mech.hp = 1;
  r.S.mech.structureMax = 4; r.S.mech.structure = 1;
  r.S.mech.stressMax = 4; r.S.mech.stress = 1;
  r.S.mech.heatMax = 6; r.S.mech.heat = 6;
  r.X.showDamageRoll('structure');
  const dlgEl = r.elements['dmgRollDlg'];
  if (!dlgEl._open) throw new Error('HN: showDamageRoll must open the dialog (v272)');
  // HP 1 -> "-" at Structure 1: last structure lost, HP stays 0, shake-big
  r.X.step('mech.hp', -1);
  if (r.S.mech.structure !== 0) throw new Error('HN: losing the last structure must leave Structure 0 (v272)');
  if (r.S.mech.hp !== 0) throw new Error('HN: losing the last structure must NOT reset HP to max — HP stays 0 (v272)');
  if (!dlgEl.classList.contains('shake-big')) throw new Error('HN: losing the last structure must shake big (v272)');
  if (!r.elements['marked-structure'].classList.contains('attn')) throw new Error('HN: the marked button must highlight after the last structure loss (v272)');
  r.X.closeDamageRollDlg();
  // HP 1 -> "-" at Structure 2: structure remains, HP resets to max
  r.S.mech.hp = 1; r.S.mech.structure = 2;
  r.X.step('mech.hp', -1);
  if (r.S.mech.structure !== 1) throw new Error('HN: HP overflow at Structure 2 must cost 1 structure (v272)');
  if (r.S.mech.hp !== 10) throw new Error('HN: HP overflow while structure remains must still restore HP to max (v272)');
  // big hit eating both structures: no reset on the last one
  r.S.mech.hp = 3; r.S.mech.structure = 2;
  r.X.step('mech.hp', -25);
  if (r.S.mech.structure !== 0 || r.S.mech.hp !== 0) throw new Error('HN: a 25-damage hit must run out of structure and leave HP 0, no reset (v272)');
  r.S.mech.hp = 3; r.S.mech.structure = 2;
  r.X.step('mech.hp', -15);
  if (r.S.mech.structure !== 0 || r.S.mech.hp !== 0) throw new Error('HN: a 15-damage hit must run out of structure and leave HP 0, no reset on the last structure (v272)');
  // Heat at the cap -> "+" at Stress 1: last stress lost, Heat stays at the cap
  r.S.mech.heat = 6; r.S.mech.stress = 1;
  r.X.step('mech.heat', 1);
  if (r.S.mech.stress !== 0) throw new Error('HN: losing the last stress must leave Stress 0 (v272)');
  if (r.S.mech.heat !== 6) throw new Error('HN: losing the last stress must NOT reset heat to 0 — heat stays at the cap (v272)');
  // Heat at the cap -> "+" at Stress 2: stress remains, Heat resets to 0
  r.S.mech.heat = 6; r.S.mech.stress = 2;
  r.X.step('mech.heat', 1);
  if (r.S.mech.stress !== 1) throw new Error('HN: heat overflow at Stress 2 must cost 1 stress (v272)');
  if (r.S.mech.heat !== 0) throw new Error('HN: heat overflow while stress remains must still reset heat to 0 (v272)');
  // big heat gain eating both stresses: no reset on the last one
  r.S.mech.heat = 5; r.S.mech.stress = 2;
  r.X.step('mech.heat', 10);
  if (r.S.mech.stress !== 0 || r.S.mech.heat !== 6) throw new Error('HN: a +10 heat gain must run out of stress and leave heat at the cap, no reset (v272)');
})();

// PHASE HL (v270): the shake class must not linger after the animation ends —
// a lingering class on dmgRollDlg replays the shake on every showModal()
// (false shake when opening the table, and when opening the repair dialog
// from the Destroyed chip — same dialog element); the destroy list rows
// must be separated by orange lines in the destroy button's colour (var(--accent), v280).
const HL = (async function(){
  // статика: оранжевый акцент — у строк списка уничтожения (v280: дропдауна
  // больше нет, его рамка переехала в разделители списка); меню импорта/
  // экспорта по-прежнему без рамки.
  if (!/^  #destroyList \.btn \+ \.btn \{ border-top:1px solid var\(--accent\); \}/m.test(staticHtml)) throw new Error('HL: the destroy list rows must be separated by 1px var(--accent) lines (v280)');
  const sharedMenu = staticHtml.match(/\.import-dropdown-menu, \.export-dropdown-menu \{([^}]*)\}/);
  if (sharedMenu && /border:/.test(sharedMenu[1])) throw new Error('HL: the shared menu rule must not carry a border — import/export menus stay borderless (v270)');
  if (!staticHtml.includes('--accent:#e8590c')) throw new Error('HL: --accent must be #e8590c (v270)');
  if (!/\.btn\.danger \{[^}]*border-color:var\(--accent\)/.test(staticHtml)) throw new Error('HL: the destroy button must use var(--accent) for its border (v270)');
  if (!/setTimeout\(function\(\)\s*\{\s*el\.classList\.remove\(kind\);/.test(html)) throw new Error('HL: shake must clear the shake class on a timeout after the animation (v270)');
  // рантайм: уничтожение трясёт один раз, класс исчезает, повторное открытие не трясётся
  const store = {};
  const r = runEval(store);
  const arIdx = r.DB.weapons.findIndex(w=>w.n==='Assault Rifle');
  r.X.addWeaponByIndex(0, arIdx);
  r.X.addWeaponByIndex(0, arIdx); // второе оружие на том же маунте
  const sysIdx = r.DB.systems.findIndex(s=>s.n==='Personalizations');
  r.X.addSystemByIndex(sysIdx);
  const peIdx = r.S.systems.findIndex(s=>s.name==='Personalizations');
  r.X.renderLists();
  r.X.showDamageRoll('structure');
  const dlgEl = r.elements['dmgRollDlg'];
  if (!dlgEl._open) throw new Error('HL: showDamageRoll must open the dialog (v270)');
  if (dlgEl.classList.contains('shake-small') || dlgEl.classList.contains('shake-big')) throw new Error('HL: the dialog must not shake before destroying (v270)');
  r.X.destroyMountWeapons(0);
  if (!r.S.mounts[0].weapons.every(w=>w.destroyed)) throw new Error('HL: destroying a mount must destroy its weapons (v270)');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HL: destroying a mount must shake the dialog once (v270)');
  await new Promise(res => setTimeout(res, 650));
  if (dlgEl.classList.contains('shake-small') || dlgEl.classList.contains('shake-big')) throw new Error('HL: the shake class must be gone after the animation ends (v270)');
  r.X.closeDamageRollDlg();
  r.X.showDamageRoll('structure');
  if (dlgEl.classList.contains('shake-small') || dlgEl.classList.contains('shake-big')) throw new Error('HL: reopening the table must not shake (v270)');
  r.X.showDestroyedRepair('system', peIdx);
  if (dlgEl.classList.contains('shake-small') || dlgEl.classList.contains('shake-big')) throw new Error('HL: opening the repair dialog from the Destroyed chip must not shake (v270)');
  r.X.destroySystem(peIdx);
  if (!r.S.systems[peIdx].destroyed) throw new Error('HL: destroySystem must mark the system destroyed (v270)');
  if (!dlgEl.classList.contains('shake-small')) throw new Error('HL: destroying a system must still shake once (v270)');
  r.X.closeDamageRollDlg();
})();
// PHASE HO (v273): cumulative delta tracker (click counter) above the HP ring
// and the heat thermometer — like the hp-tracker demo: each +/- click adds
// its d to the cumulative delta (no counting clicks by hand), slam on every
// update, the structure/stress line shows the ACTUAL losses from overflow
// (not derived from the delta), no-effect clicks do not count, the container
// hides 2 s after the last click and the counters reset.
async function phaseHO(){
  const norm = s => String(s).replace(/\u2212/g, '-');
  // статика: контейнеры и стили на месте
  if (!staticHtml.includes('id="deltaHpContainer"')) throw new Error('HO: the HP delta container must exist (v273)');
  if (!staticHtml.includes('id="deltaHeatContainer"')) throw new Error('HO: the heat delta container must exist (v273)');
  if (!/\.delta-container \{[^}]*position:\s*absolute;[^}]*bottom:\s*calc\(100% - 2px\);/.test(staticHtml)) throw new Error('HO: the delta container must sit a touch higher than v400 (v402: bottom calc(100% - 2px), was - 8px)');
  // v426: дельта HP прижата к левому краю кольца (left:0, без translateX(-50%)) —
  // строка «−11 damage · −1 Structure» шире кольца, и по центру она вылезала
  // за левый край экрана (скрин пользователя: видно «1 damage», «−1» отрезано)
  if (!/#deltaHpContainer \{[^}]*left:0;[^}]*transform:translateY\(8px\) scale\(\.85\);/.test(staticHtml)) throw new Error('HO: the HP delta must be left-aligned to the ring (v426)');
  if (!/#deltaHpContainer\.visible \{[^}]*transform:translateY\(0\) scale\(1\);/.test(staticHtml)) throw new Error('HO: the HP delta visible state must not reintroduce translateX(-50%) (v426)');
  if (!/\.heat-thermo \{[^}]*position:\s*relative;/.test(staticHtml)) throw new Error('HO: .heat-thermo must be relative so the heat delta anchors to it (v273)');
  if (!/@keyframes delta-slam/.test(staticHtml) || !/@keyframes delta-pop/.test(staticHtml)) throw new Error('HO: delta slam/pop keyframes must exist (v273)');
  if (!/\.delta-val\.damage \{[^}]*color:\s*var\(--bad\)/.test(staticHtml)) throw new Error('HO: HP damage delta must be --bad (v273)');
  if (!/\.delta-val\.heal \{[^}]*color:\s*var\(--good\)/.test(staticHtml)) throw new Error('HO: HP heal delta must be --good (v273)');
  if (!/\.delta-val\.heat-up \{[^}]*color:\s*var\(--accent\)/.test(staticHtml)) throw new Error('HO: heat-up delta must be --accent (v273)');
  if (!/\.delta-val\.heat-down \{[^}]*color:\s*var\(--good\)/.test(staticHtml)) throw new Error('HO: heat-down delta must be --good (v273)');
  if (!/function bumpDelta\(kind, d, lost\)/.test(html)) throw new Error('HO: bumpDelta(kind, d, lost) must exist (v273)');
  if (!/bumpDelta\(path === 'mech\.hp' \? 'hp' : 'heat', d, lostN\)/.test(html)) throw new Error('HO: step() must feed the delta tracker with the click d and the actual losses (v273)');
  // рантайм
  const store = {};
  const r = runEval(store);
  r.S.mech.hpMax = 10; r.S.mech.hp = 10;
  r.S.mech.structureMax = 4; r.S.mech.structure = 4;
  r.S.mech.stressMax = 4; r.S.mech.stress = 4;
  r.S.mech.heatMax = 6; r.S.mech.heat = 0;
  const hpCont = r.g.document.getElementById('deltaHpContainer');
  const hpVal = r.g.document.getElementById('deltaHpVal');
  const hpSub = r.g.document.getElementById('deltaHpSub');
  const heatCont = r.g.document.getElementById('deltaHeatContainer');
  const heatVal = r.g.document.getElementById('deltaHeatVal');
  const heatSub = r.g.document.getElementById('deltaHeatSub');
  // три клика "-" по HP: дельта "-3 damage", контейнер виден, класс damage, slam
  r.X.step('mech.hp', -1); r.X.step('mech.hp', -1); r.X.step('mech.hp', -1);
  if (r.S.mech.hp !== 7) throw new Error('HO: three HP minus clicks must leave HP 7 (v273)');
  if (!hpCont.classList.contains('visible')) throw new Error('HO: the HP delta container must be visible after clicks (v273)');
  if (norm(hpVal.textContent) !== '-3 damage') throw new Error('HO: three HP minus clicks must show "-3 damage", got "' + hpVal.textContent + '" (v273)');
  if (!hpVal.classList.contains('damage')) throw new Error('HO: a negative HP delta must be damage-coloured (v273)');
  if (!hpVal.classList.contains('delta-slam')) throw new Error('HO: the delta must slam on every update (v273)');
  if (hpSub.classList.contains('active')) throw new Error('HO: no structure lost yet, the sub line must stay hidden (v273)');
  // клик "+" после этого: "-2 damage"
  r.X.step('mech.hp', 1);
  if (norm(hpVal.textContent) !== '-2 damage') throw new Error('HO: a plus click after -3 must show "-2 damage" (v273)');
  // клик без эффекта (HP на максимуме, "+") дельту не меняет
  r.S.mech.hp = 10;
  r.X.step('mech.hp', 1);
  if (norm(hpVal.textContent) !== '-2 damage') throw new Error('HO: a no-op click must not change the delta (v273)');
  // переполнение (HP 1 -> "-" при Structure 1): дельта "-1 damage" от этого клика
  // (итого -3), а НЕ "+max"; строка "-1 Structure" видна с pop
  r.S.mech.hp = 1; r.S.mech.structure = 1;
  r.X.step('mech.hp', -1);
  if (r.S.mech.hp !== 0 || r.S.mech.structure !== 0) throw new Error('HO: overflow at the last structure must leave HP 0, Structure 0 (v273)');
  if (norm(hpVal.textContent) !== '-3 damage') throw new Error('HO: the overflow click must add -1 to the delta ("-3 damage"), not the value jump, got "' + hpVal.textContent + '" (v273)');
  if (!hpSub.classList.contains('active')) throw new Error('HO: the structure line must show after losing structure to overflow (v273)');
  if (!/^[−-]1 Structure$/.test(hpSub.textContent)) throw new Error('HO: the structure line must read "-1 Structure", got "' + hpSub.textContent + '" (v273)');
  if (!hpSub.classList.contains('delta-pop')) throw new Error('HO: the structure line must pop when the counter grows (v273)');
  // три клика "+" по Heat: "+3 heat", класс heat-up
  r.X.step('mech.heat', 1); r.X.step('mech.heat', 1); r.X.step('mech.heat', 1);
  if (r.S.mech.heat !== 3) throw new Error('HO: three heat plus clicks must leave Heat 3 (v273)');
  if (!heatCont.classList.contains('visible')) throw new Error('HO: the heat delta container must be visible after clicks (v273)');
  if (heatVal.textContent !== '+3 heat') throw new Error('HO: three heat plus clicks must show "+3 heat" (v273)');
  if (!heatVal.classList.contains('heat-up')) throw new Error('HO: heating must be heat-up coloured (v273)');
  // Heat=max -> "+" при Stress 1: дельта "+1 heat" (итого +4), "-1 Stress"
  r.S.mech.heat = 6; r.S.mech.stress = 1;
  r.X.step('mech.heat', 1);
  if (r.S.mech.heat !== 6 || r.S.mech.stress !== 0) throw new Error('HO: overflow at the last stress must leave Heat at the cap, Stress 0 (v273)');
  if (heatVal.textContent !== '+4 heat') throw new Error('HO: the heat overflow click must add +1 to the delta ("+4 heat"), got "' + heatVal.textContent + '" (v273)');
  if (!heatSub.classList.contains('active')) throw new Error('HO: the stress line must show after losing stress to overflow (v273)');
  if (!/^[−-]1 Stress$/.test(heatSub.textContent)) throw new Error('HO: the stress line must read "-1 Stress" (v273)');
  // клик без эффекта по Heat (0, "-") дельту не меняет
  r.S.mech.heat = 0;
  r.X.step('mech.heat', -1);
  if (heatVal.textContent !== '+4 heat') throw new Error('HO: a no-op heat click must not change the delta (v273)');
  // через 2 с без кликов контейнер скрыт и счётчики сброшены: следующий клик с "-1"
  await new Promise(res => setTimeout(res, 2400));
  if (hpCont.classList.contains('visible')) throw new Error('HO: the HP delta container must hide 2 s after the last click (v273)');
  if (heatCont.classList.contains('visible')) throw new Error('HO: the heat delta container must hide 2 s after the last click (v273)');
  r.S.mech.hp = 10; r.S.mech.structure = 4;
  r.X.step('mech.hp', -1);
  if (norm(hpVal.textContent) !== '-1 damage') throw new Error('HO: after the hide timeout the next click must start fresh at "-1 damage" (v273)');
  if (hpSub.classList.contains('active')) throw new Error('HO: after the hide timeout the structure line must be reset (v273)');
  // v423: a tap on HP refreshes the Overshield delta timer — the +N
  // OVERSHIELD text must not fade out while the player keeps tapping HP
  const osCont = r.g.document.getElementById('deltaOsContainer');
  const osVal = r.g.document.getElementById('deltaOsVal');
  r.S.mech.hp = 9; r.S.mech.overshield = 3;
  r.X.step('mech.overshield', 1); // OS delta shows, hide scheduled at +2000ms
  await new Promise(res => setTimeout(res, 1500));
  r.X.step('mech.hp', 1); // HP tap must push the OS hide to +2000ms from now
  await new Promise(res => setTimeout(res, 900)); // 2400ms after the OS tap: past the original hide
  if (!osCont.classList.contains('visible')) throw new Error('HO: an HP tap must refresh the Overshield delta timer (v423)');
  if (osVal.textContent !== '+1 overshield') throw new Error('HO: refreshing the Overshield timer must not change its text, got "' + osVal.textContent + '" (v423)');
}

// PHASE HP (v274): the "Ресурсы боя" heading is gone — its place is now a
// reserved one-line strip above the HP/Heat row for the delta indicators;
// the delta is a single line ("-3 damage · -1 Structure"); holding a +/- button
// repeats the step (one at once, then every 150 ms after a 500 ms pause).
// v275: the one-line delta is enforced — white-space:nowrap on .delta-container
// (without it the text wrapped: the width is capped by the 150px .ring-wrap,
// so "-19 damage · -1 Structure" broke into two lines and spilled over the strip),
// flex-shrink:0 on its children, and the .res-top strip is 36px.
async function phaseHP(){
  const norm = s => String(s).replace(/\u2212/g, '-');
  // статика: заголовка нет, ключ u011 — сирота, удалён
  if (staticHtml.includes('Ресурсы боя')) throw new Error('HP: the "Ресурсы боя" heading must be gone (v274)');
  if (staticHtml.includes('u011')) throw new Error('HP: the orphaned u011 key must be deleted from STR (v274)');
  if (!/\.res-top \{[^}]*padding-top:\s*8px/.test(staticHtml)) throw new Error('HP: .res-top must have only an 8px strip above the HP/Heat row (v399: free space reduced; the delta overflows onto the ref panel)');
  // дельта в одну строку
  if (!/\.delta-container \{[^}]*flex-direction:\s*row/.test(staticHtml)) throw new Error('HP: the delta container must be a single row (v274)');
  if (!/\.delta-container \{[^}]*white-space:\s*nowrap/.test(staticHtml)) throw new Error('HP: the delta container must not wrap (white-space:nowrap, v275)');
  if (!/\.delta-val \{[^}]*flex-shrink:\s*0/.test(staticHtml)) throw new Error('HP: the delta value must not shrink (flex-shrink:0, v275)');
  if (!/\.delta-sub \{[^}]*flex-shrink:\s*0/.test(staticHtml)) throw new Error('HP: the delta loss line must not shrink (flex-shrink:0, v275)');
  if (!/\.delta-sub::before \{[^}]*content:'·'/.test(staticHtml)) throw new Error('HP: the loss line needs a "·" separator (v274)');
  // холд
  if (!/const HOLD_INITIAL_MS = 500;/.test(html)) throw new Error('HP: HOLD_INITIAL_MS must be 500 (v274)');
  if (!/const HOLD_REPEAT_MS = 150;/.test(html)) throw new Error('HP: HOLD_REPEAT_MS must be 150 (v274)');
  if (!/function holdStart\(path, d, ev\)/.test(html)) throw new Error('HP: holdStart(path, d, ev) must exist (v274)');
  if (!/function holdStop\(\)/.test(html)) throw new Error('HP: holdStop() must exist (v274)');
  if (staticHtml.includes("onclick=\"step('mech.hp'") || staticHtml.includes("onclick=\"step('mech.heat'")) throw new Error('HP: the HP/Heat +/- must not use onclick step() anymore (v274)');
  ['mech.hp\',-1', 'mech.hp\',1', 'mech.heat\',1', 'mech.heat\',-1'].forEach(a => {
    if (!staticHtml.includes('onpointerdown="holdStart(\'' + a + ',event)"')) throw new Error('HP: missing holdStart pointerdown for ' + a + ' (v274)');
  });
  if (!/\.ring-minus,\s*\.ring-plus\s*\{[^}]*touch-action:\s*none/.test(staticHtml)) throw new Error('HP: the ring +/- must have touch-action:none (v274)');
  if (!/\.thermo-plus,\s*\.thermo-minus\s*\{[^}]*touch-action:\s*none/.test(staticHtml)) throw new Error('HP: the thermometer +/- must have touch-action:none (v274)');
  // рантайм
  const store = {};
  const r = runEval(store);
  r.S.mech.hpMax = 10; r.S.mech.hp = 10;
  r.S.mech.structureMax = 4; r.S.mech.structure = 4;
  r.S.mech.stressMax = 4; r.S.mech.stress = 4;
  r.S.mech.heatMax = 6; r.S.mech.heat = 0;
  const hpCont = r.g.document.getElementById('deltaHpContainer');
  const hpVal = r.g.document.getElementById('deltaHpVal');
  const hpSub = r.g.document.getElementById('deltaHpSub');
  // быстрый тап — ровно один шаг
  r.X.holdStart('mech.hp', -1);
  r.X.holdStop();
  if (r.S.mech.hp !== 9) throw new Error('HP: a quick tap must be exactly one step (v274)');
  if (norm(hpVal.textContent) !== '-1 damage') throw new Error('HP: a quick tap must show "-1 damage" (v274)');
  // холд ~1,2 с — несколько шагов, дельта накопилась
  const hpBefore = r.S.mech.hp;
  r.X.holdStart('mech.hp', -1);
  await new Promise(res => setTimeout(res, 1200));
  r.X.holdStop();
  const drop = hpBefore - r.S.mech.hp;
  if (drop < 4) throw new Error('HP: a 1.2 s hold must step at least 4 times, got ' + drop + ' (v274)');
  if (norm(hpVal.textContent) !== '-' + (1 + drop) + ' damage') throw new Error('HP: the delta must accumulate the hold steps ("-' + (1 + drop) + ' damage"), got "' + hpVal.textContent + '" (v274)');
  // повтор при клампе (HP на максимуме, "+") дельту не растит
  r.S.mech.hp = 10;
  const deltaBefore = hpVal.textContent;
  r.X.holdStart('mech.hp', 1);
  await new Promise(res => setTimeout(res, 800));
  r.X.holdStop();
  if (r.S.mech.hp !== 10) throw new Error('HP: a clamped hold must not move HP past the max (v274)');
  if (hpVal.textContent !== deltaBefore) throw new Error('HP: a clamped hold must not grow the delta (v274)');
  // через 2 с без кликов контейнер скрыт и счётчики сброшены
  await new Promise(res => setTimeout(res, 2500));
  if (hpCont.classList.contains('visible')) throw new Error('HP: the delta container must hide 2 s after the last click (v274)');
  r.S.mech.hp = 10; r.S.mech.structure = 4;
  r.X.step('mech.hp', -1);
  if (norm(hpVal.textContent) !== '-1 damage') throw new Error('HP: after the hide timeout the next click must start fresh at "-1 damage" (v274)');
  if (hpSub.classList.contains('active')) throw new Error('HP: after the hide timeout the structure line must be reset (v274)');
  // длинная дельта (v275): 19 кликов «−» — «−19 damage» + «−1 Structure» целиком;
  // без nowrap текст переносился и обрезался сверху (скрин пользователя)
  await new Promise(res => setTimeout(res, 2500));
  r.S.mech.hpMax = 17; r.S.mech.hp = 17; r.S.mech.structure = 4;
  for (let i = 0; i < 19; i++) r.X.step('mech.hp', -1);
  if (norm(hpVal.textContent) !== '-19 damage') throw new Error('HP: 19 minus clicks must show "-19 damage", got "' + hpVal.textContent + '" (v275)');
  if (!hpSub.classList.contains('active') || norm(hpSub.textContent) !== '-1 Structure') throw new Error('HP: after 19 minus clicks the structure line must show "-1 Structure", got "' + hpSub.textContent + '" (v275)');
  if (!hpCont.classList.contains('visible')) throw new Error('HP: the long delta container must be visible (v275)');
}

// PHASE HQ (v288): «Уникальное» — текст перед SP, а не чип; чипы Даёт: — синие
// с типом действия и «Получено от:»; оружие тоже даёт чипы действий;
// Mount/Dismount — в Полных действиях.
async function phaseHQ(){
  // v372: статические разделы Быстрые/Полные удалены — Mount/Dismount теперь
  // классифицируется только в STANDARD_ACTIONS (группа full)
  if (!html.includes("k:'mountdismount'") || !html.includes("g:'full', t:'full', s:'u125'")) throw new Error('HQ: Mount/Dismount must be a full action in STANDARD_ACTIONS (v288, v372)');
  // статика: синие чипы грантов
  if (!/\.tag\.grant\s*\{[^}]*var\(--accent2\)/.test(staticHtml)) throw new Error('HQ: .tag.grant must use the blue --accent2 (v288)');
  if (!html.includes("refChip(g.kind, g.key, grantItemLabel(g), stop, 'grant')")) throw new Error('HQ: grantsChipsHtml must render grant chips with the grant class (v288)');
  // статика: модалка действия — тип + «Получено от:»
  if (!html.includes("actionTypeLabel(a) + '. ' + L('grant_from')")) throw new Error('HQ: the action dialog must show the action type and «Получено от:» (v288)');
  if (!html.includes('"grant_from": {"ru": "Получено от:", "en": "Received from:"}')) throw new Error('HQ: the grant_from string must exist (v288)');
  // статика: «Уникальное» — не чип, а текст перед SP
  if (!html.includes('noUnique(wtg)') || !html.includes('noUnique(stg)')) throw new Error('HQ: weapon/system cards must filter out the Unique tag chip (v288)');
  if (!html.includes("isUniqueTags(wtg) ? tagd('tg_unique').n : ''")) throw new Error('HQ: the weapon lab must carry «Уникальное» before SP (v288)');
  if (!html.includes('labWithUnique(sd(dbs).lab, isUniqueTags(stg))')) throw new Error('HQ: the system meta must carry «Уникальное» before SP (v288)');
  // статика: grantsOf — ветка оружия; карточка оружия — чипы грантов
  if (!html.includes("if (kind === 'weapon' && g.weapon === key)")) throw new Error('HQ: grantsOf must handle weapon grants (v288)');
  if (!html.includes("grantsChipsHtml('weapon', w.name, 0, true)")) throw new Error('HQ: the weapon card must render its granted-action chips (v288)');
  // рантайм: гранты оружия
  const r = runEval({});
  const X = r.X;
  const ap = X.grantsOf('weapon', 'Autopod');
  if (ap.length !== 1 || ap[0].key !== 'autonomousassault') throw new Error('HQ: Autopod must grant Autonomous Assault, got ' + JSON.stringify(ap) + ' (v288)');
  const tb = X.grantsOf('weapon', 'Terashima Blade');
  if (tb.length !== 3) throw new Error('HQ: Terashima Blade must grant 3 actions, got ' + tb.length + ' (v288)');
  const apChips = X.grantsChipsHtml('weapon', 'Autopod');
  if (!apChips.includes('class="tag grant"') || !apChips.includes('Автономная атака')) throw new Error('HQ: the Autopod grant chip must be blue and say «Автономная атака», got ' + apChips + ' (v288)');
  // рантайм: «Уникальное» перед SP
  const lu = X.labWithUnique('GMS · LL0 · 1 SP', true);
  if (lu !== 'GMS · LL0 · Уникальное · 1 SP') throw new Error('HQ: labWithUnique must insert «Уникальное» before SP, got ' + lu + ' (v288)');
  if (X.labWithUnique('GMS · LL0 · 1 SP', false) !== 'GMS · LL0 · 1 SP') throw new Error('HQ: labWithUnique must leave a non-unique lab alone (v288)');
  if (!X.isUniqueTags([['tg_seeking', null], ['tg_unique', null]])) throw new Error('HQ: isUniqueTags must spot tg_unique (v288)');
  if (X.noUnique([['tg_seeking', null], ['tg_unique', null]]).length !== 1) throw new Error('HQ: noUnique must drop tg_unique (v288)');
  // рантайм: тип действия в модалке
  // (Transfer Control — ПРОТОКОЛ, а не быстрое: так в книге и в описании
  // Expanded Compartment — «as a protocol»; пример пользователя с «Быстрое
  // действие» был неточным, см. отчёт)
  const tc = X.ACTIONS_REF.protocols.find(a=>a.key==='transfercontrol');
  if (X.actionTypeLabel(tc) !== 'Протокол') throw new Error('HQ: Transfer Control must be a protocol, got ' + X.actionTypeLabel(tc) + ' (v288)');
  const aa = X.ACTIONS_REF.reactions.find(a=>a.key==='autonomousassault');
  if (X.actionTypeLabel(aa) !== 'Реакция') throw new Error('HQ: Autonomous Assault must be a reaction, got ' + X.actionTypeLabel(aa) + ' (v288)');
  const ds = X.ACTIONS_REF.quick.find(a=>a.key==='dropstance');
  if (X.actionTypeLabel(ds) !== 'Свободное действие') throw new Error('HQ: Drop Stance must be a free action, got ' + X.actionTypeLabel(ds) + ' (v288)');
  if (X.grantLabel({weapon:'Autopod'}) !== 'Автопод') throw new Error('HQ: grantLabel must resolve a weapon grant to «Автопод» (v288)');
  X.showRef('action', 'transfercontrol');
  const body = r.g.document.getElementById('refDlgBody').innerHTML;
  if (!body.includes('Протокол. Получено от: Расширенный отсек')) throw new Error('HQ: the Transfer Control dialog must start with «Протокол. Получено от: Расширенный отсек», got ' + body.slice(0, 120) + ' (v288)');
}

// PHASE HR (v289): модалка действия — реакции без явного per показывают
// «1/раунд» по умолчанию, как в «Твоих действиях» (иначе теряется лимит).
async function phaseHR(){
  const r = runEval({});
  const X = r.X;
  // Автономная атака автопода: per в базе нет, но это реакция — 1/раунд
  X.showRef('action', 'autonomousassault');
  const nm = r.g.document.getElementById('refDlgName').textContent;
  if (nm !== 'Автономная атака (1/раунд)') throw new Error('HR: the Autonomous Assault dialog name must carry «(1/раунд)», got ' + nm + ' (v289)');
  // реакция с явным per — per из базы, не дефолт
  X.showRef('action', 'stormstancereaction');
  const nm2 = r.g.document.getElementById('refDlgName').textContent;
  if (!nm2.includes('(1/round)')) throw new Error('HR: a reaction with an explicit per must show it, got ' + nm2 + ' (v289)');
  // протокол — без лимита в имени
  X.showRef('action', 'transfercontrol');
  const nm3 = r.g.document.getElementById('refDlgName').textContent;
  if (nm3 !== 'Передать управление') throw new Error('HR: a protocol must not gain a per in its name, got ' + nm3 + ' (v289)');
}

// PHASE HS (v290): «Твои действия» — список синих чипов, каждый с новой строки;
// Core Bonus даёт действие с синим чипом (heldimage).
async function phaseHS(){
  // 1. Статика
  if (!html.includes("refChip('action', a.key, actionLabel(a.key), false, 'grant')")) throw new Error('HS: renderMyActions must render blue grant chips (v290)');
  // v369: единый шрифт Roboto на всех платформах (Google Fonts) — ссылка
  // в head и Roboto первым в font-family body; офлайн — откат к системному
  // (v370: к той же ссылке добавлен Noto Sans Math, поэтому проверка — по
  // family=Roboto, без хвоста &display=swap)
  if (!html.includes('family=Roboto:wght@400;500;700')) throw new Error('HS: the Roboto Google Fonts link must be in the head (v369)');
  if (!html.includes('font-family:Roboto,system-ui,-apple-system,"Segoe UI",sans-serif')) throw new Error('HS: Roboto must be first in the body font-family (v369)');
  // v370: Noto Sans Math — для значков типов действий (.act-ico); Roboto
  // содержит только ○ и ●, а ◐ ◈ ◆ ↪ ≡ в нём нет
  if (!html.includes('family=Noto+Sans+Math')) throw new Error('HS: the Noto Sans Math Google Fonts link must be in the head (v370)');
  if (!html.includes(".tag .act-ico { line-height:1; font-size:18px; margin-right:4px; font-family:'Noto Sans Math',sans-serif; transform:translateY(1px); }")) throw new Error('HS: .act-ico must use Noto Sans Math (v370) and sit 1px down (v372)');
  if (!staticHtml.includes('.myact-chip {')) throw new Error('HS: the myact-chip style must exist (v290)');
  if (!html.includes("if (kind === 'coreBonus' && g.coreBonus === key)")) throw new Error('HS: grantsOf must handle coreBonus grants (v290)');
  if (!html.includes("if (g.coreBonus){ const cb = findCoreBonus(g.coreBonus);")) throw new Error('HS: grantLabel must handle coreBonus grants (v290)');
  if (!html.includes("grantsChipsHtml('coreBonus', n)")) throw new Error('HS: the core bonus card must show its granted action chip (v290)');
  // 2. Рантайм: чипы в «Твоих действиях» — синие, по одному в строке, по группам
  const r = runEval({});
  const X = r.X, S = r.S;
  X.renderMyActions();
  const box = r.g.document.getElementById('myActions');
  const inner = box.innerHTML;
  const expQ = (X.ACTIONS_REF.quick||[]).filter(a=>X.actionGranted(a) && !X.isFreeAction(a) && !X.isFullAction(a));
  const expF = (X.ACTIONS_REF.quick||[]).filter(a=>X.actionGranted(a) && X.isFreeAction(a));
  const expU = (X.ACTIONS_REF.quick||[]).filter(a=>X.actionGranted(a) && X.isFullAction(a));
  const expR = X.ACTIONS_REF.reactions.filter(a=>!a.def && X.actionGranted(a));
  const expP = X.ACTIONS_REF.protocols.filter(a=>X.actionGranted(a));
  const exp = [...expQ, ...expF, ...expU, ...expR, ...expP];
  const chips = (inner.match(/class="tag grant"/g)||[]).length;
  if (chips !== exp.length) throw new Error('HS: My Actions must show ' + exp.length + ' blue chips, got ' + chips + ' (v290)');
  if ((inner.match(/class="myact-chip"/g)||[]).length !== exp.length) throw new Error('HS: every My Actions chip must sit on its own line (v290)');
  for (const a of exp){
    if (!inner.includes("showRef('action','" + a.key + "')")) throw new Error('HS: the My Actions chip for ' + a.key + ' must open its detail (v290)');
  }
  if (expQ.length && !inner.includes(X.L('u235'))) throw new Error('HS: the quick actions heading must be present (v290)');
  if (expF.length && !inner.includes(X.L('u265'))) throw new Error('HS: the free actions heading must be present (v312)');
  if (expU.length && !inner.includes(X.L('u267'))) throw new Error('HS: the full actions heading must be present (v314)');
  if (expR.length && !inner.includes(X.L('u230'))) throw new Error('HS: the reactions heading must be present (v290)');
  if (expP.length && !inner.includes(X.L('u231'))) throw new Error('HS: the protocols heading must be present (v290)');
  // 3. Core Bonus: heldimage — чип и в «Твоих действиях», и на карточке бонуса
  S.pilot.coreBonuses = ['The Lesson of the Held Image'];
  X.renderMyActions();
  const inner2 = r.g.document.getElementById('myActions').innerHTML;
  if (!inner2.includes("showRef('action','heldimage')")) throw new Error('HS: heldimage must appear as a blue chip in My Actions once its core bonus is taken (v290)');
  X.renderCoreBonuses();
  const cbHtml = r.g.document.getElementById('coreBonuses').innerHTML;
  if (!cbHtml.includes('class="tag grant"') || !cbHtml.includes('Урок удерживаемого образа')) throw new Error('HS: the core bonus card must show the heldimage blue chip (v290)');
  X.showRef('action', 'heldimage');
  const body = r.g.document.getElementById('refDlgBody').innerHTML;
  if (!body.includes('Получено от:')) throw new Error('HS: the heldimage dialog must name its source (v290)');
}

async function phaseHT(){
  const r = runEval({});
  const X = r.X, S = r.S;
  X.renderStart();
  const startHtml = r.g.document.getElementById('startList').innerHTML;
  // 1. Статика
  if (!staticHtml.includes('id="startView"')) throw new Error('HT: the start view must exist (v291)');
  if (!staticHtml.includes('id="startList"')) throw new Error('HT: the start list must exist (v291)');
  // v293: сообщения готовности — отдельные строки под заголовками, а не «3/3» в заголовке
  for (const id of ['msg-talents','msg-triggers','msg-hase']) {
    if (!staticHtml.includes('id="' + id + '"')) throw new Error('HT: the ' + id + ' readiness message must exist (v293)');
  }
  if (!staticHtml.includes('class="ready-msg" id="cbSummary"')) throw new Error('HT: the core summary must be a readiness message (v293)');
  if (staticHtml.includes('id="comp-mounts"')) throw new Error('HT: mounts must NOT have a readiness counter (v293)');
  if (staticHtml.includes('id="comp-talents"') || staticHtml.includes('id="comp-triggers"') || staticHtml.includes('id="comp-hase"') || staticHtml.includes('id="comp-core"')) throw new Error('HT: readiness counters must be message lines, not header spans (v293)');
  if (!staticHtml.includes('.ready-msg {')) throw new Error('HT: the ready-msg style must exist (v293)');
  if (!staticHtml.includes('.mount-empty')) throw new Error('HT: the mount-empty style must exist (v293)');
  if (!html.includes('msg_no_weapon')) throw new Error('HT: the no-weapon message must exist (v293)');
  // v294: HASE-сообщение — после статов и перед подсказкой; Core-сообщение — наверх, перед подсказкой
  if (!(staticHtml.indexOf('id="msg-hase"') > staticHtml.indexOf('data-f="pilot.hull"') && staticHtml.indexOf('id="msg-hase"') < staticHtml.indexOf('id="haseHint"'))) throw new Error('HT: the HASE message must sit after the stats and before the HASE hint (v294)');
  if (!(staticHtml.indexOf('id="cbSummary"') < staticHtml.indexOf('id="coreBonusesHint"'))) throw new Error('HT: the core message must sit before the core hint (v294)');
  if (!html.includes('msg_over')) throw new Error('HT: the SP overage message must exist (v294)');
  // v295: сообщение о замене пилота — разное для Drive и локального; «будут стёрты» больше нет
  if (!html.includes('start_replace_drive')) throw new Error('HT: the Drive replace message must exist (v295)');
  if (!html.includes('start_replace_blank_drive')) throw new Error('HT: the Drive blank replace message must exist (v295)');
  if (html.includes('будут стёрты')) throw new Error('HT: the replace message must not say data will be erased (v295)');
  if (!html.includes('Данные «{N}» будут потеряны')) throw new Error('HT: the local replace message must warn about data loss (v295)');
  if (!html.includes('останется в списке профилей')) throw new Error('HT: the Drive replace message must say the pilot stays in the profile list (v295)');
  // v296: LL0 на карточках; снаряжение пилота; два AUX во флексе вместо одного
  if (!html.includes('LL${p.ll')) throw new Error('HT: preset cards must show the preset LL (v296)');
  if (!html.includes("gear:['Assault Hardsuit'") || !html.includes("gear:['Heavy Hardsuit'") || !html.includes("gear:['Stealth Hardsuit'") || !html.includes("gear:['Light Hardsuit'")) throw new Error('HT: every preset must include pilot gear (v296)');
  if (!html.includes("{type:'Flex',weapons:['Tactical Knife','Thermal Pistol']}") || !html.includes("{type:'Flex',weapons:['Thermal Pistol','Tactical Knife']}") || !html.includes("{type:'Flex',weapons:['Thermal Pistol','Segment Knife']}")) throw new Error('HT: tank/sniper/hacker Flex must hold two Aux weapons (v296)');
  // v297: 6 шаблонов LL2; разделитель между шаблонами; подзаголовка нет; чеклист готовности убран
  // v300: роль и кличка меха — разные; фамилии пилотов не повторяются
  X.PRESETS.forEach(p=>{
    if (p.role.ru === p.mech || p.role.en === p.mech) throw new Error('HT: preset ' + p.id + ' role must differ from its mech name (v300)');
  });
  const fams = X.PRESETS.map(p=>p.pilot.name.split(' ').slice(-1)[0]);
  if (new Set(fams).size !== fams.length) throw new Error('HT: pilot surnames must be unique (v300)');
  if (!X.PRESETS.some(p=>p.pilot.name === 'Добрыня Никитич')) throw new Error('HT: one of the presets must be Dobrynya Nikitich (v330)');
  // v304: Наполеон ушёл — Алёша Попович теперь на Дрейке (танк-защитник, размер 2);
  // v330: Дрейк — Добрыня Никитич («Оплот»), танк LL0 — Илья Муромец; Алёша остался только на чистом листе.
  // Атлас — маленький убийца гигантов (мех «Давид», позывной «Праща»);
  // Атлас — маленький убийца гигантов (мех «Давид», позывной «Праща»);
  // Шерман — отдельная артиллерия (мех «Катюша», позывной «Град», Гаубица в Heavy).
  if (X.PRESETS.some(p=>p.id === 'napoleon')) throw new Error('HT: the Napoleon preset must be gone (v304)');
  if (X.PRESETS.filter(p=>p.ll === 2).length !== 10) throw new Error('HT: there must be ten LL2 presets (v304, v333, v334)');
  const drk = X.PRESETS.find(p=>p.id === 'drake');
  if (!drk || drk.pilot.name !== 'Добрыня Никитич') throw new Error('HT: Dobrynya Nikitich must pilot the Drake (v330)');
  if (drk.pilot.callsign !== 'Оплот') throw new Error('HT: Dobrynya Nikitich must be «Оплот», not «Кузнечик» (v304)');
  if (!/маленьк/i.test(drk.pilot.background || '')) throw new Error('HT: Dobrynya Nikitich background must say he is small (v304)');
  if (drk.frame !== 'Drake' || drk.mech !== 'Крепость') throw new Error('HT: the Drake preset must be the «Крепость» mech (v304)');
  const atl = X.PRESETS.find(p=>p.id === 'atlas');
  if (!atl || atl.frame !== 'Atlas' || atl.mech !== 'Давид' || atl.pilot.callsign !== 'Праща') throw new Error('HT: the Atlas preset must be the «Давид» giant-killer with callsign «Праща» (v304)');
  const shr = X.PRESETS.find(p=>p.id === 'sherman');
  if (!shr || shr.frame !== 'Sherman' || shr.mech !== 'Катюша' || shr.pilot.callsign !== 'Град') throw new Error('HT: the Sherman preset must be the «Катюша» artillery with callsign «Град» (v304)');
  if (!JSON.stringify(shr.mounts).includes('Howitzer')) throw new Error('HT: the Sherman preset must carry a Howitzer (v304)');
  if (!JSON.stringify(shr.mounts).includes('Mortar')) throw new Error('HT: the Sherman preset must carry a Mortar (v304)');
  if (!startHtml.includes('Оплот') || !startHtml.includes('Давид') || !startHtml.includes('Катюша') || !startHtml.includes('Гаубица')) throw new Error('HT: the new preset cards must show «Оплот», «Давид», «Катюша» and «Гаубица» (v304)');
  // v305: тип оружия (Пушка/Винтовка/Пусковая установка/Рукопашная/Нексус/...) — это механика:
  // таланты (Siege Specialist — пушки, Crack Shot — винтовки, Stormbringer — лаунчеры) ссылаются на тип,
  // а на карточке оружия тип не показывался вообще (у систем тип есть, у оружия — нет),
  // хотя в описаниях лицензий типы есть (LICENSE_VIBE.weapons: «винтовка, клинок», «кнут, нексус»).
  // Тип теперь первый в строке мета на карточке, в строке поиска и в детальном виде.
  if (!/const typeDisp = dbw \? wd\(dbw\)\.t/.test(html)) throw new Error('HT: the weapon card meta must include the weapon type (v305)');
  if (!html.includes('[d.t, d.d, d.r]')) throw new Error('HT: the weapon search row must show the weapon type first (v305)');
  if (!html.includes('[d.t, d.lab,')) throw new Error('HT: the weapon detail view must show the weapon type first (v305)');
  if (X.DB.weapons.find(w=>w.n === 'Howitzer').tr !== 'Пушка') throw new Error('HT: Howitzer must be a «Пушка» (v305)');
  if (X.DB.weapons.find(w=>w.n === 'Mortar').tr !== 'Пушка') throw new Error('HT: Mortar must be a «Пушка» (v305)');
  if (X.DB.weapons.find(w=>w.n === 'Assault Rifle').tr !== 'Винтовка') throw new Error('HT: Assault Rifle must be a «Винтовка» (v305)');
  // v306: LL0-танк и LL0-хакер больше не на Эвересте — у GMS три фрейма, и каждый на своём месте:
  // танк — Сагарматха (размер 2, броня 1, Guardian прикрывает союзников), хакер — Чомолунгма
  // (Advanced Intrusion Package, Brilliance + Data Siphon). Штурмовик и снайпер остаются на Эвересте.
  const tank0 = X.PRESETS.find(p=>p.id === 'tank');
  const hack0 = X.PRESETS.find(p=>p.id === 'hacker');
  if (!tank0 || tank0.frame !== 'Sagarmatha') throw new Error('HT: the LL0 tank must be on the Sagarmatha, not the Everest (v306)');
  if (!hack0 || hack0.frame !== 'Chomolungma') throw new Error('HT: the LL0 hacker must be on the Chomolungma, not the Everest (v306)');
  if (X.PRESETS.find(p=>p.id === 'assault').frame !== 'Everest' || X.PRESETS.find(p=>p.id === 'sniper').frame !== 'Everest') throw new Error('HT: assault and sniper stay on the Everest (v306)');
  if (JSON.stringify(tank0.mounts.map(m=>m.type)) !== JSON.stringify(['Main','Flex','Heavy'])) throw new Error('HT: the tank mounts must match the Sagarmatha (v306)');
  if (JSON.stringify(hack0.mounts.map(m=>m.type)) !== JSON.stringify(['Main/Aux','Flex'])) throw new Error('HT: the hacker mounts must match the Chomolungma (v306)');
  if (JSON.stringify(hack0.mounts).includes('Heavy Machine Gun')) throw new Error('HT: the hacker has no Heavy mount on the Chomolungma (v306)');
  if (!startHtml.includes('GMS · Сагарматха') || !startHtml.includes('GMS · Чомолунгма')) throw new Error('HT: the preset cards must show the Sagarmatha and Chomolungma (v306)');
  // v307: CQB is no longer translated — the type is 'CQB' in both languages, so it cannot be confused with Melee ('Рукопашная'); Engaged is 'В контакте' (not 'Вовлечённость' and not 'В ближнем бою', which collided with the old CQB translation). Search is by both languages, so 'CQB' finds CQB weapons.
  const cqbW = X.DB.weapons.filter(w=>w.t === 'CQB');
  if (cqbW.length !== 19) throw new Error('HT: there must be 19 CQB weapons (v307)');
  if (cqbW.some(w=>w.tr !== 'CQB')) throw new Error('HT: every CQB weapon must show the type as CQB, not «Ближний бой» (v307)');
  if (X.DB.weapons.some(w=>w.tr === 'Ближний бой')) throw new Error('HT: no weapon type may be «Ближний бой» anymore (v307)');
  if (!X.DB.weapons.some(w=>w.t === 'CQB' && w.tr === 'CQB')) throw new Error('HT: CQB type must be CQB in both languages (v307)');
  if (!html.includes('ru:"В контакте"')) throw new Error('HT: the Engaged status must be «В контакте» (v307)');
  if (html.includes('Вовлечённость') || html.includes('вовлечённость')) throw new Error('HT: «Вовлечённость» must be gone (v307)');
  if (html.includes('При попадании оба Engaged') || html.includes('Требования: не Engaged')) throw new Error('HT: Engaged must not be left untranslated in the Russian rules (v307)');
  if (!X.weaponMatches(X.DB.weapons.find(w=>w.n === 'Thermal Pistol'), 'cqb')) throw new Error('HT: searching «CQB» must find CQB weapons (v307)');
  if (!X.weaponMatches(X.DB.weapons.find(w=>w.n === 'Thermal Pistol'), 'CQB')) throw new Error('HT: searching «CQB» (caps) must find CQB weapons (v307)');
  if (!html.includes("id:'blackbeard'") || !html.includes("id:'tokugawa'") || !html.includes("id:'minotaur'") || !html.includes("id:'metalmark'") || !html.includes("id:'drake'") || !html.includes("id:'lancaster'") || !html.includes("id:'atlas'") || !html.includes("id:'sherman'") || !html.includes("id:'calendula'") || !html.includes("id:'caliban'")) throw new Error('HT: ten LL2 presets must exist (v297, v304, v332, v333, v334)');
  if (!html.includes('preset-sep')) throw new Error('HT: a divider between preset cards must exist (v297)');
  // v299: разделитель должен использовать переменную трекера (--line), а не --hatch-widget-border,
  // которой нет на странице — иначе фон прозрачный и полоски не видно.
  if (!/\.preset-sep \{[^}]*background:var\(--line\)/.test(html)) throw new Error('HT: the preset divider must use the tracker --line variable (v299)');
  if (html.includes('start_sub')) throw new Error('HT: the start subtitle must be removed (v297)');
  if (html.includes('readyChecklist') || html.includes('renderReadiness') || html.includes('ready_title')) throw new Error('HT: the pilot readiness checklist must be removed (v297)');
  // v298: тихий рефреш токена Drive — без кнопки возобновления, пока молча получается
  if (!html.includes('tryRefreshDriveTokenSilently')) throw new Error('HT: a silent Drive token refresh must exist (v298)');
  if (!html.includes("client.requestAccessToken({prompt:''})")) throw new Error('HT: the silent refresh must use an empty prompt (v298)');
  // v292: у лицензий нет счётчика — лицензии и есть уровень, всегда N/N
  if (staticHtml.includes('id="comp-licenses"')) throw new Error('HT: licenses must NOT have a readiness counter (v292)');
  // v292: #startView скрыт по умолчанию (иначе его fixed-кнопка «Закрыть» висит над главной)
  // v339: в правило добавлен #luView (левел ап — тоже полноэкранный вид)
  if (!/#searchView, #cbView, #pilotGearView, #startView, #luView \{ display:none/.test(staticHtml)) throw new Error('HT: startView must be display:none by default (v292)');
  // v292: у карточек пресетов явный цвет текста (button без color берёт тёмный ButtonText)
  if (!/\.preset-card \{[^}]*color:var\(--text\)/.test(staticHtml)) throw new Error('HT: preset cards must set an explicit text color (v292)');
  if (!/\.preset-card \{[^}]*color:var\(--text\)/.test(staticHtml)) throw new Error('HT: preset cards must set an explicit text color (v292)');
  if (!staticHtml.includes('.preset-card {')) throw new Error('HT: the preset-card style must exist (v291)');
  if (!html.includes('onclick="openStart()"')) throw new Error('HT: the footer button must open the start screen (v291)');
  if (!html.includes('data-i18n="new_pilot"')) throw new Error('HT: the footer button must be labelled New pilot (v291)');
  if (!html.includes('maybeOpenStart();')) throw new Error('HT: startup must auto-open the start screen, not the wizard (v291)');
  if (html.includes('maybeOpenWizard();')) throw new Error('HT: the wizard must no longer auto-open (v291)');
  if (!html.includes('const PRESETS = [')) throw new Error('HT: PRESETS must exist (v291)');
  // 2. Рантайм: свежий лист — неполный (r/X/S — из начала фазы)
  if (!X.isFreshPilot()) throw new Error('HT: a fresh save must be a fresh pilot (v291)');
  const c0 = X.completeness();
  const byId = {};
  c0.forEach(it=>{ byId[it.id] = it; });
  if (byId.talents.have !== 0 || byId.talents.need !== 3) throw new Error('HT: fresh talents must be 0/3 (v291)');
  if (byId.triggers.have !== 0 || byId.triggers.need !== 8) throw new Error('HT: fresh triggers must be 0/8 (v291)');
  if (byId.core.have !== 0 || byId.core.need !== 0) throw new Error('HT: fresh core bonuses must be 0/0 (v291)');
  if (byId.licenses) throw new Error('HT: licenses must not be tracked (v292)');
  if (byId.hase.have !== 0 || byId.hase.need !== 2) throw new Error('HT: fresh HASE must be 0/2 (v291)');
  if (byId.mounts) throw new Error('HT: mounts must not be tracked (v293)');
  X.updateCompleteness();
  // v293: сообщения готовности — полный текст, янтарные и всегда видны, пока не выбрано
  const msgT = r.g.document.getElementById('msg-talents');
  if (!msgT || msgT.textContent !== 'Таланты: выбрано 0 из 3 — не хватает 3') throw new Error('HT: fresh talents message must be full text (v293)');
  if (!msgT.classList.contains('low') || msgT.style.display === 'none') throw new Error('HT: an incomplete message must be amber and always visible (v293)');
  if (!r.g.document.getElementById('mounts').innerHTML.includes('оружие не выбрано')) throw new Error('HT: empty mounts must say no weapon selected (v293)');
  // v294: SP — формат как у готовности, зелёный скрыт в просмотре, виден в редакторе систем;
  // v328: свежий лист — 0 SP, «ничего не выбрано», счётчик виден и без редактирования
  const spRow = r.g.document.getElementById('spCounterRow');
  const spBtn = r.g.document.getElementById('spCounter');
  if (!spBtn || spBtn.textContent !== 'SP: использовано 0 из 6 — ничего не выбрано') throw new Error('HT: fresh SP counter must say nothing selected (v328)');
  if (!spRow || spRow.style.display === 'none') throw new Error('HT: the 0-SP counter must stay visible in view mode (v328)');
  X.addSystemByIndex(X.DB.systems.findIndex(s => s.n === 'Pattern-B HEX Charges'));
  X.addSystemByIndex(X.DB.systems.findIndex(s => s.n === 'Rapid Burst Jump Jet System'));
  X.addSystemByIndex(X.DB.systems.findIndex(s => s.n === 'Type-3 Projected Shield'));
  if (spBtn.textContent !== 'SP: использовано 6 из 6 — готово ✓') throw new Error('HT: SP counter must use the readiness format once systems are picked (v294)');
  if (!spRow || spRow.style.display !== 'none') throw new Error('HT: a within-budget SP counter must hide in view mode (v294)');
  X.toggleEdit('systems');
  if (r.g.document.getElementById('spCounterRow').style.display === 'none') throw new Error('HT: a within-budget SP counter must show in systems edit mode (v294)');
  X.toggleEdit('systems');
  // 3. Пресет «Гроза» — полный лист
  X.applyPreset('assault');
  const S2 = X.getS();
  if (S2.pilot.name !== 'Даня Соколов') throw new Error('HT: the assault preset must set the pilot name (v291)');
  if (S2.mech.name !== 'Гроза') throw new Error('HT: the assault preset must set the mech name (v291)');
  if (S2.talents.length !== 3) throw new Error('HT: the assault preset must have 3 talents (v291)');
  if (S2.triggers.reduce((a,t)=>a+(+t.bonus||0),0) !== 8) throw new Error('HT: the assault preset triggers must total +8 (v291)');
  if (S2.mounts.some(m=>m.weapons.length===0)) throw new Error('HT: the assault preset must fill all mounts (v291)');
  // v357: LL2-пресеты — 4 триггера по +3 (= 12), а не 6 по +2: старые прокачаны,
  // новых не добавляется. И без Black Thumb (Minotaur/Calendula — Hacker 3).
  // v358: +3 — ошибка, триггеры бывают только +2/+4/+6 (шаг +2, макс +6):
  // LL2 — это 2x +4 + 2x +2 (= 12), первые два прокачаны.
  X.applyPreset('minotaur');
  const Smin = X.getS();
  if (Smin.triggers.length !== 4) throw new Error('HT: the LL2 preset must have 4 triggers, not 6 (v357)');
  if (Smin.triggers.reduce((a,t)=>a+(+t.bonus||0),0) !== 12) throw new Error('HT: the LL2 preset triggers must total +12 (v357)');
  if (Smin.triggers.some(t=>t.bonus % 2 !== 0)) throw new Error('HT: trigger bonuses must be even (+2/+4/+6), never +3 (v358)');
  if (Smin.triggers.filter(t=>t.bonus === 4).length !== 2 || Smin.triggers.filter(t=>t.bonus === 2).length !== 2) throw new Error('HT: the LL2 preset must be 2x +4 + 2x +2 (v358)');
  if (Smin.talents.some(t=>t.name === 'Black Thumb')) throw new Error('HT: the LL2 preset must not have Black Thumb (v357)');
  if (!Smin.talents.find(t=>t.name === 'Hacker' && t.rank === 3)) throw new Error('HT: the Minotaur preset must have Hacker 3 instead of Black Thumb (v357)');
  X.applyPreset('assault');
  const c1 = X.completeness();
  const missing1 = c1.filter(it=>it.problemOnly ? it.have > it.need : it.have < it.need);
  if (missing1.length) throw new Error('HT: the assault preset must be fully complete, missing: ' + missing1.map(i=>i.id).join(',') + ' (v291)');
  // v293: после пресета сообщения зелёные и скрыты в режиме просмотра, видны в редакторе
  X.updateCompleteness();
  const msgT2 = r.g.document.getElementById('msg-talents');
  if (!msgT2 || msgT2.textContent !== 'Таланты: выбрано 3 из 3 — готово ✓') throw new Error('HT: complete talents message must be full text (v293)');
  if (!msgT2.classList.contains('ok') || msgT2.style.display !== 'none') throw new Error('HT: a complete message must be green and hidden in view mode (v293)');
  X.getS().settings.editTalents = true; X.updateCompleteness();
  if (r.g.document.getElementById('msg-talents').style.display === 'none') throw new Error('HT: a complete message must show in edit mode (v293)');
  // v346: перебор — отдельным суффиксом, а не «готово»
  if (X.readyMsgText('talents', 4, 3) !== 'Таланты: выбрано 4 из 3 — перебор 1') throw new Error('HT: an over-picked message must say over by N (v346)');
  // v346: перебор в updateCompleteness — янтарное и всегда видимое, а не зелёное скрытое
  const t0 = X.getS().talents[0];
  const r0 = t0.rank || 0;
  t0.rank = r0 + 1; X.updateCompleteness();
  const msgOver = r.g.document.getElementById('msg-talents');
  if (!msgOver || !msgOver.textContent.includes('перебор 1')) throw new Error('HT: an over-picked message must show the overage (v346)');
  if (!msgOver.classList.contains('low') || msgOver.style.display === 'none') throw new Error('HT: an over-picked message must be amber and always visible (v346)');
  t0.rank = r0; X.updateCompleteness();
  if (r.g.document.getElementById('mounts').innerHTML.includes('оружие не выбрано')) throw new Error('HT: filled mounts must not say no weapon selected (v293)');
  // v295: сообщение о замене — локальный пилот: предупреждение + Экспорт JSON; пилот в Drive: не пугает
  r.g.confirmCalls.length = 0;
  X.startConfirmReplace('Игла');
  const localMsg = r.g.confirmCalls[r.g.confirmCalls.length - 1];
  if (!localMsg || !localMsg.includes('Данные «Даня Соколов» будут потеряны') || !localMsg.includes('Экспорт JSON')) throw new Error('HT: a local pilot replace must warn about data loss and suggest JSON export (v295)');
  const prof = X.profileCatalog().profiles.find(p=>p.id===X.profileCatalog().active);
  prof.driveFileId = 'drive-test-id';
  r.g.confirmCalls.length = 0;
  X.startConfirmReplace('Игла');
  const driveMsg = r.g.confirmCalls[r.g.confirmCalls.length - 1];
  if (!driveMsg || !driveMsg.includes('останется в списке профилей') || !driveMsg.includes('Активировать')) throw new Error('HT: a Drive-backed pilot replace must say it stays in the profile list (v295)');
  if (driveMsg.includes('будут потеряны') || driveMsg.includes('Экспорт JSON')) throw new Error('HT: a Drive-backed pilot replace must not warn about data loss (v295)');
  prof.driveFileId = null;
  // v296: LL0 на карточках; снаряжение пилота; два AUX во флексе
  // v297: 4 шаблона LL0 + 6 шаблонов LL2
  const ll0 = X.PRESETS.filter(p=>p.ll === 0);
  const ll2 = X.PRESETS.filter(p=>p.ll === 2);
  if (ll0.length !== 4 || ll2.length !== 10) throw new Error('HT: there must be 4 LL0 and 10 LL2 presets (v297/v304, v333, v334)');
  X.PRESETS.forEach(p=>{
    if (p.ll !== 0 && p.ll !== 2) throw new Error('HT: every preset must be LL0 or LL2 (v297)');
    if (!Array.isArray(p.gear) || p.gear.length !== 4) throw new Error('HT: every preset must include 4 pilot gear items (v296)');
  });
  // v297: HASE — по 2 очка в одном стате (снайперу — ловкость, не Systems)
  const haseOf = id => X.PRESETS.find(x=>x.id===id).hase;
  if (haseOf('assault').hull !== 2 || haseOf('assault').agility !== 0) throw new Error('HT: assault HASE must be Hull 2 (v297)');
  if (haseOf('sniper').agility !== 2 || haseOf('sniper').systems !== 0) throw new Error('HT: sniper HASE must be Agility 2, no Systems (v297)');
  const flexOf = id => { const p = X.PRESETS.find(x=>x.id===id); const m = (p.mounts || []).find(x=>x.type==='Flex'); return m ? m.weapons : []; };
  if (flexOf('assault').length !== 1) throw new Error('HT: assault Flex must hold one Main weapon (v296)');
  if (flexOf('tank').length !== 2 || flexOf('sniper').length !== 2 || flexOf('hacker').length !== 2) throw new Error('HT: tank/sniper/hacker Flex must hold two Aux weapons (v296)');
  // startHtml — из начала фазы (renderStart уже вызван)
  if ((startHtml.match(/LL0/g) || []).length < 4) throw new Error('HT: every LL0 preset card must show LL0 (v296)');
  if ((startHtml.match(/LL2/g) || []).length < 6) throw new Error('HT: every LL2 preset card must show LL2 (v297)');
  if (!startHtml.includes('Тактический нож') || !startHtml.includes('Сегментный нож')) throw new Error('HT: preset cards must list both Flex Aux weapons (v296)');
  // v301: на карточке — корпа и фрейм вместо талантов (не кор-система!)
  if (!startHtml.includes('GMS · Эверест')) throw new Error('HT: preset cards must show the corporation and frame (v301)');
  if (!startHtml.includes('IPS-N · Чёрная Борода') || !startHtml.includes('HA · Токугава') || !startHtml.includes('HORUS · Минотавр')) throw new Error('HT: LL2 preset cards must show their corporation and frame (v301)');
  if (startHtml.includes('Гиперспектральный инжектор топлива') || startHtml.includes('Штурмовые гарпуны')) throw new Error('HT: preset cards must show the corporation, not the core system (v301)');
  // v297: пустой лист — первый вариант; между шаблонами — разделитель; подзаголовка нет
  const blankIdx = startHtml.indexOf('Пустой лист');
  const firstPresetIdx = startHtml.indexOf('Гроза');
  if (blankIdx < 0 || firstPresetIdx < 0 || blankIdx > firstPresetIdx) throw new Error('HT: the blank sheet must be the first option (v297)');
  if (!startHtml.includes('preset-sep')) throw new Error('HT: preset cards must be separated by a divider (v297)');
  if (r.g.document.querySelector('[data-i18n="start_sub"]')) throw new Error('HT: the start subtitle must be removed (v297)');
  const lo = S2.pilot.loadouts && S2.pilot.loadouts[0];
  if (!lo) throw new Error('HT: the assault preset must include a pilot loadout (v296)');
  const gearNames = [...(lo.armor||[]), ...(lo.weapons||[]), ...(lo.gear||[])].map(it=>it.data && it.data.name);
  if (!gearNames.includes('Assault Hardsuit') || !gearNames.includes('Medium A/C') || !gearNames.includes('Frag Grenades') || !gearNames.includes('Stims')) throw new Error('HT: the assault preset must include its pilot gear (v296)');
  const flexMount = S2.mounts.find(m=>m.type==='Flex');
  if (!flexMount || flexMount.weapons.length !== 1) throw new Error('HT: assault Flex must hold one weapon (v296)');
  const sp = c1.find(i=>i.id==='sp');
  if (sp.have > sp.need) throw new Error('HT: the assault preset must not overspend SP (v291)');
  // 4. Все пресеты — полные (каждый в своём runEval)
  for (const p of X.PRESETS){
    const rr = runEval({});
    rr.X.applyPreset(p.id);
    const cc = rr.X.completeness();
    const miss = cc.filter(it=>it.problemOnly ? it.have > it.need : it.have < it.need);
    if (miss.length) throw new Error('HT: preset ' + p.id + ' must be fully complete, missing: ' + miss.map(i=>i.id).join(',') + ' (v291)');
    // v296: Flex — два AUX у танка/снайпера/хакера, один Main у штурмовика; снаряжение пилота
    // v297: LL2 — фрейм и лицензия из пресета; все маунты фрейма заполнены
    const ss = rr.X.getS();
    if (p.ll === 2){
      if (ss.mech.frame !== p.frame) throw new Error('HT: preset ' + p.id + ' must set its frame (v297)');
      const lic = ss.pilot.licenses.find(l=>l.name===p.license.name);
      if (!lic || lic.rank !== 2) throw new Error('HT: preset ' + p.id + ' must set its license at rank II (v297)');
      if (ss.mounts.some(m=>m.type !== 'Integrated' && m.weapons.length === 0)) throw new Error('HT: preset ' + p.id + ' must fill all its mounts (v297)');
    }
    const fm = ss.mounts.find(m=>m.type==='Flex');
    if (fm){
      const expectFlex = p.id === 'assault' ? 1 : 2;
      if (fm.weapons.length !== expectFlex) throw new Error('HT: preset ' + p.id + ' Flex must hold ' + expectFlex + ' weapon(s) (v296)');
      if (expectFlex === 2 && !fm.weapons.every(w=>{ const d = rr.X.DB.weapons.find(x=>x.n===w.name); return d && d.m === 'Aux'; })) throw new Error('HT: preset ' + p.id + ' Flex weapons must both be Aux (v296)');
    }
    const llo = ss.pilot.loadouts && ss.pilot.loadouts[0];
    if (!llo) throw new Error('HT: preset ' + p.id + ' must include a pilot loadout (v296)');
    const gn = [...(llo.armor||[]), ...(llo.weapons||[]), ...(llo.gear||[])].map(it=>it.data && it.data.name);
    if (gn.length !== 4) throw new Error('HT: preset ' + p.id + ' must include 4 pilot gear items (v296)');
  }
  // 5. Пустой лист
  const r3 = runEval({});
  r3.X.applyBlank();
  const S3 = r3.X.getS();
  if (S3.pilot.name !== 'Алёша Попович' || S3.pilot.callsign !== '' || S3.mech.name !== '') throw new Error('HT: the blank sheet must have the default pilot name and empty callsign/mech (v328)');
  if (S3.systems.length !== 0) throw new Error('HT: the blank sheet must have no systems (v328)');
  if (!r3.X.isFreshPilot()) throw new Error('HT: the blank sheet must still count as fresh (v291)');
  if (!S3.settings.startChosen) throw new Error('HT: the blank sheet must mark the start as chosen (v291)');
  // 6. Замена не-свежего пилота — подтверждение
  const r4 = runEval({});
  r4.X.applyPreset('tank');
  r4.g.confirmCalls.length = 0;
  r4.X.applyPreset('sniper');
  if (!r4.g.confirmCalls.some(m=>/Заменить/.test(m))) throw new Error('HT: replacing a non-fresh pilot must confirm (v291)');
  if (r4.X.getS().mech.name !== 'Игла') throw new Error('HT: the sniper preset must replace the tank (v291)');
  // 7. Экран «Начало» рендерит 4 пресета + пустой лист
  const r5 = runEval({});
  r5.X.renderStart();
  const sl = r5.g.document.getElementById('startList').innerHTML;
  for (const name of ['Гроза','Стена','Игла','Призрак']) {
    if (!sl.includes(name)) throw new Error('HT: the start screen must list the preset ' + name + ' (v291)');
  }
  if (!sl.includes('Пустой лист')) throw new Error('HT: the start screen must list the blank sheet (v291)');
}

async function phaseHU(){
  // v308: встроенное оружие фрейма нельзя удалить — Integrated-маунт и его оружие прикручены намертво и всегда первые
  const r = runEval({});
  const XU = r.X, SU = r.S, elU = r.elements;
  // 1. Фрейм со встроенным оружием (Sherman → ZF4 SOLIDCORE) создаёт Integrated-маунт
  XU.applyFrame('Sherman');
  const ii0 = SU.mounts.findIndex(m=>m.type==='Integrated');
  if (ii0 < 0) throw new Error('HU: Sherman must create an Integrated mount');
  if (SU.mounts[ii0].weapons.length !== 1 || SU.mounts[ii0].weapons[0].name !== 'ZF4 SOLIDCORE') throw new Error('HU: the Integrated mount must hold the ZF4 SOLIDCORE');
  // 2. В данных Integrated — первый (unshift при создании)
  if (SU.mounts[0].type !== 'Integrated') throw new Error('HU: the Integrated mount must be first in the data');
  // 3. Легаси-сейв: Integrated в конце данных — на экране всё равно первый
  SU.mounts.push(SU.mounts.shift());
  XU.renderLists();
  let mh = elU['mounts'].innerHTML;
  const blocks = mh.split('<div class="mount">');
  if (!blocks[1] || !blocks[1].includes('title="Integrated"')) throw new Error('HU: the Integrated mount must render first even when it is last in the data');
  // 4. В режиме редактирования у Integrated нет кнопок удаления и смены типа
  XU.toggleEdit('mounts');
  mh = elU['mounts'].innerHTML;
  const blocksE = mh.split('<div class="mount">');
  const intBlock = blocksE.find(b=>b.includes('title="Integrated"'));
  if (!intBlock) throw new Error('HU: the Integrated mount block must exist in edit mode');
  if (intBlock.includes('delMount(') || intBlock.includes('delWeapon(')) throw new Error('HU: the Integrated mount must have no delete buttons in edit mode');
  if (intBlock.includes('type=this.value')) throw new Error('HU: the Integrated mount type must not be changeable in edit mode');
  const otherBlock = blocksE.find(b=>b.includes('title="Main"') || b.includes('title="Flex"') || b.includes('title="Heavy"'));
  if (!otherBlock || !otherBlock.includes('delMount(')) throw new Error('HU: a normal mount must still have its delete button in edit mode');
  // 5. Стражи: delMount/delWeapon на Integrated ничего не делают
  const ii = SU.mounts.findIndex(m=>m.type==='Integrated');
  const nMounts = SU.mounts.length, nWeap = SU.mounts[ii].weapons.length;
  XU.delMount(ii);
  if (SU.mounts.length !== nMounts) throw new Error('HU: delMount must refuse the Integrated mount');
  XU.delWeapon(ii, 0);
  if (SU.mounts[ii].weapons.length !== nWeap) throw new Error('HU: delWeapon must refuse a weapon on the Integrated mount');
  // 6. Обычное удаление по-прежнему работает
  const mi = SU.mounts.findIndex(m=>m.type==='Main');
  SU.mounts[mi].weapons.push({name:'Assault Rifle', dmg:'1d6', range:'10', desc:''});
  XU.renderLists();
  XU.delWeapon(mi, 0);
  if (SU.mounts[mi].weapons.length !== 0) throw new Error('HU: delWeapon must still remove a weapon from a normal mount');
  XU.delMount(mi);
  if (SU.mounts.some(m=>m.type==='Main')) throw new Error('HU: delMount must still remove a normal mount');
  if (!SU.mounts.some(m=>m.type==='Integrated')) throw new Error('HU: the Integrated mount must survive deleting other mounts');
}

async function phaseHV(){
  // v309: встроенные пушки с переключаемыми профилями (слайдер), живой урон/дальность; Mjolnir — чип свободного действия
  const cardOf = (html, name) => {
    const parts = html.split('<div class="wcard');
    const b = parts.find(p=>p.includes(name));
    return b || '';
  };
  // 1. ZF4: дефолт — 1 заряд; это не Limited, Engineering максимум не трогает
  const r = runEval({});
  const XV = r.X, SV = r.S, elV = r.elements;
  XV.applyFrame('Sherman');
  const zf = SV.mounts.flatMap(m=>m.weapons).find(w=>w.name==='ZF4 SOLIDCORE');
  if (!zf) throw new Error('HV: Sherman must carry the ZF4 SOLIDCORE');
  if (XV.weapProfIdx(zf) !== 0) throw new Error('HV: the ZF4 must start at 1 charge');
  if (XV.weapLim(zf) !== 0) throw new Error('HV: the ZF4 is not Limited');
  XV.set('pilot.engineering', 4);
  if (XV.weapLim(zf) !== 0) throw new Error('HV: Engineering must not give the ZF4 a Limited max');
  let mh = elV['mounts'].innerHTML;
  const zCard = cardOf(mh, 'ZF4 SOLIDCORE');
  if (!mh.includes('prof-slider')) throw new Error('HV: the ZF4 card must show the profile slider');
  if (!zCard.includes('1d6') || (!zCard.includes('Линия') && !zCard.includes('Line'))) throw new Error('HV: the ZF4 at 1 charge must show 1d6 / Line 4');
  const zmi = SV.mounts.findIndex(m=>m.weapons.some(w=>w.name==='ZF4 SOLIDCORE'));
  const zwi = SV.mounts[zmi].weapons.findIndex(w=>w.name==='ZF4 SOLIDCORE');
  XV.setWeaponProfile(zmi, zwi, 3);
  mh = elV['mounts'].innerHTML;
  const zCard4 = cardOf(mh, 'ZF4 SOLIDCORE');
  if (!zCard4.includes('4d6')) throw new Error('HV: the ZF4 at 4 charges must show 4d6');
  if (!zCard4.includes('>16<')) throw new Error('HV: the ZF4 at 4 charges must show Line 16');
  const dbz = XV.DB.weapons.find(w=>w.n==='ZF4 SOLIDCORE');
  if (!dbz || (dbz.x.match(/Profile —/g)||[]).length > 0) throw new Error('HV: the ZF4 description must be one clean text, not four profiles');
  if ((dbz.xr.match(/Профиль —/g)||[]).length > 0) throw new Error('HV: the ZF4 Russian description must be one clean text');
  XV.fullRepair();
  if (XV.weapProfIdx(SV.mounts[zmi].weapons[zwi]) !== 0) throw new Error('HV: full repair must reset the ZF4 to 1 charge');
  // 2. Apocalypse Rail: дефолт — кубик 4 (стрелять нельзя); кубик 1 → 4d6, Дальность 30
  const r2 = runEval({});
  const X2 = r2.X, S2 = r2.S, el2 = r2.elements;
  X2.applyFrame('Barbarossa');
  const ap = S2.mounts.flatMap(m=>m.weapons).find(w=>w.name==='Apocalypse Rail');
  if (!ap) throw new Error('HV: Barbarossa must carry the Apocalypse Rail');
  if (X2.weapProfIdx(ap) !== 0) throw new Error('HV: the Apocalypse die must start at 4');
  let mh2 = el2['mounts'].innerHTML;
  const aCard = cardOf(mh2, 'Apocalypse Rail');
  if (!aCard.includes('Cannot be fired') && !aCard.includes('Стрелять нельзя')) throw new Error('HV: the Apocalypse Rail at die 4 must say it cannot be fired');
  const ami = S2.mounts.findIndex(m=>m.weapons.some(w=>w.name==='Apocalypse Rail'));
  const awi = S2.mounts[ami].weapons.findIndex(w=>w.name==='Apocalypse Rail');
  X2.setWeaponProfile(ami, awi, 3);
  mh2 = el2['mounts'].innerHTML;
  const aCard1 = cardOf(mh2, 'Apocalypse Rail');
  if (!aCard1.includes('4d6')) throw new Error('HV: the Apocalypse Rail at die 1 must show 4d6');
  if (!aCard1.includes('>30<')) throw new Error('HV: the Apocalypse Rail at die 1 must show Range 30');
  // 3. Flayer: Стандарт → Авто-чок меняет урон и дальность
  const r3 = runEval({});
  const X3 = r3.X, S3 = r3.S, el3 = r3.elements;
  X3.applyFrame('Caliban');
  const fl = S3.mounts.flatMap(m=>m.weapons).find(w=>w.name==='HHS-075 “Flayer” Shotgun');
  if (!fl) throw new Error('HV: Caliban must carry the Flayer Shotgun');
  const fmi = S3.mounts.findIndex(m=>m.weapons.some(w=>w.name==='HHS-075 “Flayer” Shotgun'));
  const fwi = S3.mounts[fmi].weapons.findIndex(w=>w.name==='HHS-075 “Flayer” Shotgun');
  X3.setWeaponProfile(fmi, fwi, 1);
  const mh3 = el3['mounts'].innerHTML;
  const fCard = cardOf(mh3, 'Flayer');
  if (!fCard.includes('1d6+2')) throw new Error('HV: the Flayer with Autochoke must show 1d6+2');
  if (!fCard.includes('Cone') && !fCard.includes('Конус')) throw new Error('HV: the Flayer with Autochoke must show Cone 3');
  // 4. Shock Claws: Обычные → Повреждённые меняет угрозу 1 → 2
  const r4 = runEval({});
  const X4 = r4.X, S4 = r4.S, el4 = r4.elements;
  X4.applyFrame('Lycan');
  const sc = S4.mounts.flatMap(m=>m.weapons).find(w=>w.name==='Shock Claws');
  if (!sc) throw new Error('HV: Lycan must carry the Shock Claws');
  const smi = S4.mounts.findIndex(m=>m.weapons.some(w=>w.name==='Shock Claws'));
  const swi = S4.mounts[smi].weapons.findIndex(w=>w.name==='Shock Claws');
  X4.setWeaponProfile(smi, swi, 1);
  const mh4 = el4['mounts'].innerHTML;
  const sCard = cardOf(mh4, 'Shock Claws');
  if ((!sCard.includes('Угроза') && !sCard.includes('Threat')) || !sCard.includes('>2<')) throw new Error('HV: the Damaged Shock Claws must show Threat 2');
  // 5. Mjolnir: чип свободного действия в «Твоих действиях» и на карточке пушки
  const r0 = runEval({});
  const mj0 = r0.X.ACTIONS_REF.quick.find(a=>a.key==='firemjolnir');
  if (!mj0) throw new Error('HV: the Fire Mjolnir action must exist');
  if (r0.X.actionGranted(mj0)) throw new Error('HV: Fire Mjolnir must not be granted without the weapon');
  const r5 = runEval({});
  const X5 = r5.X, S5 = r5.S, el5 = r5.elements;
  X5.applyFrame('Raleigh');
  const mj = X5.ACTIONS_REF.quick.find(a=>a.key==='firemjolnir');
  if (!X5.actionGranted(mj)) throw new Error('HV: the Fire Mjolnir action must be granted on a Raleigh');
  const freeLbl = X5.lang()==='ru' ? 'Свободное действие' : 'Free action';
  if (X5.actionTypeLabel(mj) !== freeLbl) throw new Error('HV: Fire Mjolnir must be labelled a free action');
  X5.renderMyActions();
  const ma = r5.g.document.getElementById('myActions').innerHTML;
  if (!ma.includes('firemjolnir')) throw new Error('HV: My Actions must show the Fire Mjolnir chip');
  const mh5 = el5['mounts'].innerHTML;
  if (!mh5.includes('firemjolnir')) throw new Error('HV: the Mjolnir weapon card must show its grant chip');
}

async function phaseHW(){
  // v310: свайп вкладок не должен стартовать со слайдера профиля —
  // перетаскивание слайдера переключало вкладку вместо профиля
  const r = runEval({});
  const XW = r.X;
  if (typeof XW.swipeOwnsHorizontal !== 'function') throw new Error('HW: swipeOwnsHorizontal must exist');
  const fakeSlider = { closest: sel => sel === 'input[type=range]' ? fakeSlider : null };
  const fakeChild = { closest: sel => sel === 'input[type=range]' ? fakeSlider : null };
  const fakeDiv = { closest: () => null };
  if (!XW.swipeOwnsHorizontal(fakeSlider)) throw new Error('HW: a range input must own the horizontal gesture');
  if (!XW.swipeOwnsHorizontal(fakeChild)) throw new Error('HW: a child of a range input must own the horizontal gesture');
  if (XW.swipeOwnsHorizontal(fakeDiv)) throw new Error('HW: an ordinary element must not own the horizontal gesture');
  if (XW.swipeOwnsHorizontal(null) || XW.swipeOwnsHorizontal(undefined)) throw new Error('HW: no element must not own the horizontal gesture');
  if (!html.includes('swipeOk = !swipeOwnsHorizontal(e.target)')) throw new Error('HW: the tab-swipe touchstart must ask swipeOwnsHorizontal');
  if (!html.includes('if (!t || !swipeOk) return;')) throw new Error('HW: the tab-swipe touchend must skip when the gesture started on a slider');
  if (!staticHtml.includes('touch-action:pan-y')) throw new Error('HW: the profile slider must set touch-action: pan-y');
}

async function phaseHX(){
  // v311: миграция — у старых сейвов сохранённое описание ZF4 (один и тот же
  // текст 4 раза подряд) сбрасывается к новому чистому тексту базы, иначе
  // dispVal принимает старье за правку пользователя и карточка показывает его
  const r = runEval({});
  const XX = r.X;
  const dbz = XX.DB.weapons.find(x=>x.n==='ZF4 SOLIDCORE');
  const oldDesc = 'Profile — 1 Charge: 1d6 Energy; Line 4; rule text.\n\nProfile — 2 Charges: 2d6 Energy; Line 8; rule text.';
  const d = JSON.parse(JSON.stringify(XX.DEFAULTS));
  d.mounts = [{type:'Integrated', weapons:[{name:'ZF4 SOLIDCORE', dmg:'1d6 Energy', range:'Line 4', desc:oldDesc}]}];
  XX.migrate(d);
  const w = d.mounts[0].weapons[0];
  if (w.desc.includes('Profile —')) throw new Error('HX: migrate must reset the stale ZF4 description');
  if (w.desc !== dbz.x) throw new Error('HX: the migrated ZF4 description must equal the DB text');
  const shown = XX.dispVal(w.desc, dbz.x, dbz.xr);
  if (shown.includes('Profile —')) throw new Error('HX: the migrated ZF4 must display the clean description');
  // настоящая правка пользователя (без «Profile —») не трогается
  const d2 = JSON.parse(JSON.stringify(XX.DEFAULTS));
  d2.mounts = [{type:'Integrated', weapons:[{name:'ZF4 SOLIDCORE', dmg:'1d6 Energy', range:'Line 4', desc:'Моя любимая пушка'}]}];
  XX.migrate(d2);
  if (d2.mounts[0].weapons[0].desc !== 'Моя любимая пушка') throw new Error('HX: migrate must not touch a genuine user-edited ZF4 description');
}

async function phaseHY(){
  // v312: свободные действия — отдельная категория в «Твоих действиях»,
  // а не подраздел быстрых (Мьёльнир лежал в быстрых)
  const r = runEval({});
  const XY = r.X, SY = r.S;
  if (typeof XY.isFreeAction !== 'function') throw new Error('HY: isFreeAction must exist');
  const mj = XY.ACTIONS_REF.quick.find(a=>a.key==='firemjolnir');
  if (!XY.isFreeAction(mj)) throw new Error('HY: Fire Mjolnir must count as a free action');
  const rd = XY.ACTIONS_REF.quick.find(a=>a.key==='activaterestockdrone');
  if (XY.isFreeAction(rd)) throw new Error('HY: Activate Restock Drone must count as a quick action, not free');
  XY.applyFrame('Raleigh');
  SY.systems.push({name:'Restock Drone'});
  XY.renderMyActions();
  const inner = r.g.document.getElementById('myActions').innerHTML;
  const freeH = XY.L('u265'), quickH = XY.L('u235');
  if (!inner.includes(freeH)) throw new Error('HY: My Actions must have a free actions heading');
  if (!inner.includes(quickH)) throw new Error('HY: My Actions must still have a quick actions heading');
  const qi = inner.indexOf(quickH), fi = inner.indexOf(freeH);
  if (!(qi >= 0 && fi > qi)) throw new Error('HY: the free actions heading must come after the quick actions heading');
  const mjI = inner.indexOf("showRef('action','firemjolnir')");
  const rdI = inner.indexOf("showRef('action','activaterestockdrone')");
  if (mjI < 0) throw new Error('HY: the Fire Mjolnir chip must be in My Actions');
  if (rdI < 0) throw new Error('HY: the Restock Drone chip must be in My Actions');
  if (!(mjI > fi)) throw new Error('HY: Fire Mjolnir must sit under the free actions heading');
  if (!(rdI > qi && rdI < fi)) throw new Error('HY: Restock Drone must sit under the quick actions heading');
  // без свободных действий раздел не показывается
  // (фрейм без чипов свободных действий — Everest с v316 даёт чип ускорения от Power Up)
  const r2 = runEval({});
  const X2 = r2.X, S2 = r2.S;
  X2.applyFrame('Blackbeard');
  S2.systems.push({name:'Restock Drone'});
  X2.renderMyActions();
  const inner2 = r2.g.document.getElementById('myActions').innerHTML;
  if (inner2.includes(X2.L('u265'))) throw new Error('HY: the free actions heading must be hidden when no free action is granted');
}

async function phaseHZ(){
  // v313: удар прикладом Флейера — чип «При атаке»
  // v315: раскладка слайдера — [Профиль:] [слайдер] [текущий профиль]; у Шоковых когтей 3 профиля (Разрушенные);
  // описание показывает только текущий профиль, без {VAL}
  const cardOf = (html, name) => {
    const parts = html.split('<div class="wcard');
    const b = parts.find(p=>p.includes(name));
    return b || '';
  };
  const rowOf = (card) => {
    const i = card.indexOf('prof-row');
    if (i < 0) return '';
    return card.slice(i, card.indexOf('</div>', i));
  };
  // 1. Flayer: [Профиль:] [слайдер] [текущий профиль] — без фланкирования и без группы остановок
  const r = runEval({});
  const XZ = r.X, SZ = r.S, elZ = r.elements;
  XZ.applyFrame('Caliban');
  const mh = elZ['mounts'].innerHTML;
  const fCard = cardOf(mh, 'Flayer');
  if (!fCard.includes('prof-slider')) throw new Error('HZ: the Flayer card must show the profile slider');
  const fRow = rowOf(fCard);
  if (!fRow) throw new Error('HZ: the Flayer card must have a prof-row');
  const lb = fRow.indexOf('Профиль:'), sl = fRow.indexOf('prof-slider'), nm = fRow.indexOf('prof-stop on');
  if (!(lb >= 0 && sl > lb && nm > sl)) throw new Error('HZ: the Flayer row must be [Profile:] [slider] [current profile]');
  if (!fRow.includes('Стандарт')) throw new Error('HZ: the Flayer row must show the current profile name (Standard)');
  if (fRow.includes('Авто-чок')) throw new Error('HZ: the Flayer row must not list the other profile');
  if (fRow.includes('prof-stops')) throw new Error('HZ: the stops group must be gone');
  // 2. ZF4 (4 профиля): та же раскладка — [Заряды:] [слайдер] [текущее значение]
  const r2 = runEval({});
  const X2 = r2.X, el2 = r2.elements;
  X2.applyFrame('Sherman');
  const zCard = cardOf(el2['mounts'].innerHTML, 'ZF4 SOLIDCORE');
  const zRow = rowOf(zCard);
  if (!zRow.includes('Заряды:')) throw new Error('HZ: the ZF4 row must keep the Charges label');
  if (!zRow.includes('prof-stop on')) throw new Error('HZ: the ZF4 row must show the current charge');
  if (zRow.includes('prof-stops')) throw new Error('HZ: the ZF4 must not use the stops group');
  // 3. Shock Claws: 3 профиля, Разрушенные — 4d6+6; описание — только текущий профиль, без {VAL}
  const scDef = XZ.WEAPON_PROFILES['Shock Claws'];
  if (!scDef || scDef.opts.length !== 3) throw new Error('HZ: Shock Claws must have 3 profiles, got ' + (scDef && scDef.opts.length));
  const ruined = scDef.opts[2];
  if (ruined.tag !== 'Разрушенные' || ruined.tagEn !== 'Ruined' || ruined.d !== '4d6+6 Energy') throw new Error('HZ: the Ruined profile must be 4d6+6 Energy, got ' + JSON.stringify(ruined));
  const dbSc = XZ.DB.weapons.find(w=>w.n==='Shock Claws');
  if ((dbSc.x.match(/\{VAL\}/g)||[]).length) throw new Error('HZ: the Shock Claws description must not contain {VAL}');
  if ((dbSc.x.match(/Overkill 1/g)||[]).length !== 3) throw new Error('HZ: the Shock Claws description must say Overkill 1 in all three profiles');
  if (!XZ.profDescSection) throw new Error('HZ: profDescSection must exist');
  const full = dbSc.x;
  const sec0 = XZ.profDescSection(full, 0), sec2 = XZ.profDescSection(full, 2);
  if (!sec0.includes('Profile — Shock Claws') || sec0.includes('Profile — Damaged') || sec0.includes('Profile — Ruined')) throw new Error('HZ: profile 0 must show only the Normal section');
  if (!sec2.includes('Profile — Ruined') || sec2.includes('Profile — Damaged') || sec2.includes('Profile — Shock Claws')) throw new Error('HZ: profile 2 must show only the Ruined section');
  if (sec2.includes('{VAL}')) throw new Error('HZ: the Ruined section must not contain {VAL}');
  // рантайм: переключение профиля меняет урон и описание
  const r3 = runEval({});
  const X3 = r3.X, S3 = r3.S, el3 = r3.elements;
  X3.applyFrame('Lycan');
  const sci = S3.mounts.findIndex(m=>m.weapons.some(w=>w.name==='Shock Claws'));
  const swi = S3.mounts[sci].weapons.findIndex(w=>w.name==='Shock Claws');
  if (sci < 0) throw new Error('HZ: Lycan must carry Shock Claws');
  X3.setWeaponProfile(sci, swi, 2);
  const mh3 = el3['mounts'].innerHTML;
  const cCard = cardOf(mh3, 'Shock Claws');
  if (!cCard.includes('4d6')) throw new Error('HZ: Shock Claws at Ruined must show 4d6');
  const cRow = rowOf(cCard);
  if (!cRow.includes('Разрушенные')) throw new Error('HZ: the Shock Claws row must show the Ruined name after switching');
  const body = cCard.split('weap-body')[1] || '';
  if (body.includes('{VAL}')) throw new Error('HZ: the Shock Claws card must not show {VAL}');
  if (!body.includes('Разрушенные') || body.includes('Повреждённые')) throw new Error('HZ: the Shock Claws description must show only the Ruined section');
  // 3b. Теги профиля: у Шоковых когтей — Бронебойное, Точное, Перебор 1 (без {VAL})
  if (!cCard.includes('Бронебойное') || !cCard.includes('Точное') || !cCard.includes('Перебор 1')) throw new Error('HZ: Shock Claws must show AP, Accurate, Overkill 1 chips');
  if (cCard.includes('{VAL}')) throw new Error('HZ: the Shock Claws card must not show {VAL} anywhere');
  // 3c. Флейер: Стандарт — Неточное, Отброс 2; Авто-чок — Точное, Отброс 5 (профиль меняет теги)
  const r5 = runEval({});
  const X5 = r5.X, S5 = r5.S, el5 = r5.elements;
  X5.applyFrame('Caliban');
  const fmi = S5.mounts.findIndex(m=>m.weapons.some(w=>w.name.includes('Flayer')));
  const fwi = S5.mounts[fmi].weapons.findIndex(w=>w.name.includes('Flayer'));
  const fCardStd = cardOf(el5['mounts'].innerHTML, 'Flayer');
  if (!fCardStd.includes('Неточное') || !fCardStd.includes('Отброс 2')) throw new Error('HZ: Flayer Standard must show Inaccurate, Knockback 2 chips');
  X5.setWeaponProfile(fmi, fwi, 1);
  const fCardAuto = cardOf(el5['mounts'].innerHTML, 'Flayer');
  if (!fCardAuto.includes('Точное') || !fCardAuto.includes('Отброс 5')) throw new Error('HZ: Flayer Autochoke must show Accurate, Knockback 5 chips');
  if (fCardAuto.includes('Неточное') || fCardAuto.includes('Отброс 2')) throw new Error('HZ: switching the Flayer profile must change its tags');
  // 3d. Слайдер не растягивается от подписи справа — максимальная длина ограничена
  if (!staticHtml.includes('.prof-slider') || !staticHtml.includes('max-width:120px')) throw new Error('HZ: the profile slider must be capped at 120px');
  // 4. Удар прикладом — свободное действие с триггером «при атаке» (v318: «при атаке» — не отдельный тип, а свободное действие)
  const bs = XZ.ACTIONS_REF.quick.find(a=>a.key==='flayerbuttstrike');
  if (!bs) throw new Error('HZ: the Butt Strike action must exist');
  if (!XZ.isFreeAction(bs)) throw new Error('HZ: Butt Strike must count as a free action');
  if (XZ.actionTypeLabel(bs) !== 'Свободное действие') throw new Error('HZ: Butt Strike must be labelled Free action, got ' + XZ.actionTypeLabel(bs));
  if (!fCard.includes("showRef('action','flayerbuttstrike')")) throw new Error('HZ: the Flayer card must show the Butt Strike chip');
  XZ.renderMyActions();
  const inner = r.g.document.getElementById('myActions').innerHTML;
  const frH = XZ.L('u265');
  if (!inner.includes(frH)) throw new Error('HZ: My Actions must have a free actions heading');
  const fi = inner.indexOf(frH), bi = inner.indexOf("showRef('action','flayerbuttstrike')");
  if (bi < 0) throw new Error('HZ: the Butt Strike chip must be in My Actions');
  if (!(bi > fi)) throw new Error('HZ: Butt Strike must sit under the free actions heading');
  // без Флейера чипа удара прикладом нет
  const r4 = runEval({});
  const X4 = r4.X;
  X4.renderMyActions();
  if (r4.g.document.getElementById('myActions').innerHTML.includes("showRef('action','flayerbuttstrike')")) throw new Error('HZ: the Butt Strike chip must be hidden without the Flayer');
}

async function phaseIA(){
  // v314: полные действия — отдельная категория в «Твоих действиях» (не быстрые);
  // свободные действия — триггер в описании; 8 новых чипов свободных действий
  const r = runEval({});
  const XA = r.X, SA = r.S;
  if (typeof XA.isFullAction !== 'function' || typeof XA.isFullTech !== 'function') throw new Error('IA: isFullAction/isFullTech must exist');
  const fullKeys = ['blinkspacejump','wideareacodepulse','lastargumentofkings','chainsofprometheus','excommunicate','predatorpreyconcepts','slavesystems','bendprobability','chargedstake','blinkshield','hardlightdefensesystem','markerlight','fragmentwhisperofcascade','fragmentrazorcalledqualia','wanderingnightmare'];
  for (const k of fullKeys) {
    const a = XA.ACTIONS_REF.quick.find(x=>x.key===k);
    if (!a) throw new Error('IA: full action ' + k + ' must exist');
    if (!XA.isFullAction(a)) throw new Error('IA: ' + k + ' must count as a full action');
  }
  const ml = XA.ACTIONS_REF.quick.find(x=>x.key==='markerlight');
  if (!XA.isFullTech(ml)) throw new Error('IA: Markerlight must count as Full Tech');
  // v367: Широкозонный кодовый импульс — в тексте «Full Action», но это особая
  // техатака «Вторжение», т.е. Full Tech (◆), а не обычное полное действие (●)
  const wap = XA.ACTIONS_REF.quick.find(x=>x.key==='wideareacodepulse');
  if (!XA.isFullTech(wap)) throw new Error('IA: Wide-Area Code Pulse must count as Full Tech (v367)');
  if (XA.actionTypeIcon(wap) !== '◆') throw new Error('IA: Wide-Area Code Pulse must be ◆, got ' + XA.actionTypeIcon(wap));
  if (XA.actionTypeLabel(wap) !== 'Полная техника') throw new Error('IA: Wide-Area Code Pulse must be labelled Full Tech (v367)');
  if (XA.isFullTech(XA.ACTIONS_REF.quick.find(x=>x.key==='blinkspacejump'))) throw new Error('IA: Blinkspace Jump must count as Full Action, not Full Tech');
  if (XA.actionTypeLabel(XA.ACTIONS_REF.quick.find(x=>x.key==='blinkspacejump')) !== 'Полное действие') throw new Error('IA: Blinkspace Jump must be labelled Full action');
  if (XA.actionTypeLabel(ml) !== 'Полная техника') throw new Error('IA: Markerlight must be labelled Full Tech');
  // триггеры у свободных действий — в описании
  const vc = XA.ACTIONS_REF.quick.find(x=>x.key==='valiantcharge');
  if (!/1\/scene/i.test(vc.tx_en) || !/on your turn/i.test(vc.tx_en)) throw new Error('IA: Valiant Charge must state its trigger (1/scene, on your turn)');
  if (vc.per !== '1/scene') throw new Error('IA: Valiant Charge must carry per 1/scene');
  const ts = XA.ACTIONS_REF.quick.find(x=>x.key==='transmutingspark');
  if (!/after performing any action granted to you by an nhp/i.test(ts.tx_en)) throw new Error('IA: Transmuting Spark must state its trigger (after an NHP-granted action)');
  if (ts.per !== '1/round') throw new Error('IA: Transmuting Spark must carry per 1/round');
  const newFree = ['fireautogun','deployghastnexus','legionnexustask','dispersedd288','executionerfollowup','exemplarsmark','spotterlockon','spacebornmove'];
  for (const k of newFree) {
    const a = XA.ACTIONS_REF.quick.find(x=>x.key===k);
    if (!a) throw new Error('IA: free action ' + k + ' must exist');
    if (!XA.isFreeAction(a)) throw new Error('IA: ' + k + ' must count as a free action');
  }
  // рантайм: полные — под своим заголовком, свободные — под своим
  XA.applyFrame('Mourning Cloak');
  SA.mounts[0].weapons.push({name:'Autogun', dmg:'', range:'', desc:''});
  SA.talents.push({name:'Executioner', rank:1});
  XA.renderMyActions();
  const inner = r.g.document.getElementById('myActions').innerHTML;
  const fuH = XA.L('u267'), frH = XA.L('u265');
  if (!inner.includes(fuH)) throw new Error('IA: My Actions must have a full actions heading');
  if (!inner.includes(frH)) throw new Error('IA: My Actions must have a free actions heading');
  const fui = inner.indexOf(fuH), fri = inner.indexOf(frH);
  const bj = inner.indexOf("showRef('action','blinkspacejump')");
  const fa = inner.indexOf("showRef('action','fireautogun')");
  const ef = inner.indexOf("showRef('action','executionerfollowup')");
  if (bj < 0) throw new Error('IA: the Blinkspace Jump chip must be in My Actions');
  if (fa < 0) throw new Error('IA: the Fire Autogun chip must be in My Actions');
  if (ef < 0) throw new Error('IA: the Executioner Follow-Up chip must be in My Actions');
  if (!(bj > fui)) throw new Error('IA: Blinkspace Jump must sit under the full actions heading');
  if (!(fa > fri && ef > fri)) throw new Error('IA: the new free actions must sit under the free actions heading');
  // Wide-Area Code Pulse — чип Шомолунгмы в полных действиях
  const r2 = runEval({});
  const X2 = r2.X;
  X2.applyFrame('Chomolungma');
  X2.renderMyActions();
  const inner2 = r2.g.document.getElementById('myActions').innerHTML;
  const wac = inner2.indexOf("showRef('action','wideareacodepulse')");
  if (wac < 0) throw new Error('IA: the Wide-Area Code Pulse chip must be in My Actions for Chomolungma');
  if (!(wac > inner2.indexOf(X2.L('u267')))) throw new Error('IA: Wide-Area Code Pulse must sit under the full actions heading');
}

async function phaseIB(){
  // v316: 17 новых чипов свободных действий — все с явным триггером в описании; v395: + Initiative Эвереста (18)
  const newFree = ['duelistfeint','duelistgrappleram','hunterthrow','oratorexpend','exemplarduel','pcpfly','mistfeathersboost','sunjiteleport','raleighreload','ushabtiomnigun','empakaaiigrapple','gilgameshrepair','everestboost','everestinitiative','enkiduboost','minotaurmount','iskandermines','kidddeploy'];
  const r = runEval({});
  const XB = r.X;
  for (const k of newFree) {
    const a = XB.ACTIONS_REF.quick.find(x=>x.key===k);
    if (!a) throw new Error('IB: free action ' + k + ' must exist');
    if (!XB.isFreeAction(a)) throw new Error('IB: ' + k + ' must count as a free action');
    if (!a.grant) throw new Error('IB: ' + k + ' must have a grant');
    if (!/free action/i.test(a.tx_en) || !/свободное действие/i.test(a.tx_ru)) throw new Error('IB: ' + k + ' must mention free action in both languages');
  }
  // рантайм: чипы появляются под заголовком свободных действий
  XB.applyFrame('Sunzi');
  XB.renderMyActions();
  const inner = r.g.document.getElementById('myActions').innerHTML;
  const frH = XB.L('u265');
  if (!inner.includes(frH)) throw new Error('IB: My Actions must have a free actions heading');
  const fri = inner.indexOf(frH);
  const sl = inner.indexOf("showRef('action','sunjiteleport')");
  if (sl < 0) throw new Error('IB: the Sunzi Slip chip must be in My Actions');
  if (!(sl > fri)) throw new Error('IB: Sunzi Slip must sit under the free actions heading');
  const r2 = runEval({});
  const X2 = r2.X, S2 = r2.S;
  S2.talents.push({name:'Duelist', rank:3});
  S2.systems.push({name:'Mist Feathers'});
  X2.renderMyActions();
  const inner2 = r2.g.document.getElementById('myActions').innerHTML;
  const fri2 = inner2.indexOf(X2.L('u265'));
  const fe = inner2.indexOf("showRef('action','duelistfeint')");
  const gr = inner2.indexOf("showRef('action','duelistgrappleram')");
  const mb = inner2.indexOf("showRef('action','mistfeathersboost')");
  if (fe < 0 || gr < 0 || mb < 0) throw new Error('IB: Duelist Feint, Duelist Grapple/Ram and Mist Feathers Boost must be in My Actions');
  if (!(fe > fri2 && gr > fri2 && mb > fri2)) throw new Error('IB: the new free actions must sit under the free actions heading');
}

async function phaseID(){
  // v326: у встроенного маунта нет кнопок добавления оружия — его оружие
  // нельзя удалить (v308), так что добавление туда было бы ловушкой
  const r = runEval({});
  const XD = r.X, SD = r.S, elD = r.elements;
  XD.applyFrame('Caliban'); // встроенное оружие — Flayer, маунт Integrated
  XD.toggleEdit('mounts');
  if (!XD.editOn('mounts')) throw new Error('ID: edit mode for mounts must be on');
  XD.renderLists();
  const mh = elD['mounts'].innerHTML;
  const blocks = mh.split('<div class="mount">').slice(1);
  if (!blocks.length) throw new Error('ID: mounts must render');
  const intBlock = blocks[0]; // Integrated всегда первый (v308)
  if (!intBlock.includes('Flayer')) throw new Error('ID: the first mount must be the Integrated one with the Flayer');
  if (intBlock.includes("openSearch('weapon'")) throw new Error('ID: the Integrated mount must not have the add-weapon search button');
  if (intBlock.includes('openCustomWeaponDlg')) throw new Error('ID: the Integrated mount must not have the add-custom-weapon button');
  // обычный маунт — кнопки есть
  const normBlock = blocks.find(b=>!b.includes('Flayer'));
  if (!normBlock) throw new Error('ID: a non-Integrated mount must exist');
  if (!normBlock.includes("openSearch('weapon'")) throw new Error('ID: a normal mount must still have the add-weapon button');
  if (!normBlock.includes('openCustomWeaponDlg')) throw new Error('ID: a normal mount must still have the add-custom-weapon button');
  // стражи: addWeaponByIndex отказывается добавлять во встроенный маунт
  const intIdx = SD.mounts.findIndex(m=>m.type==='Integrated');
  if (intIdx < 0) throw new Error('ID: an Integrated mount must exist');
  const before = SD.mounts[intIdx].weapons.length;
  XD.addWeaponByIndex(intIdx, 0);
  if (SD.mounts[intIdx].weapons.length !== before) throw new Error('ID: addWeaponByIndex must refuse the Integrated mount');
  const flexIdx = SD.mounts.findIndex(m=>m.type!=='Integrated');
  const beforeF = SD.mounts[flexIdx].weapons.length;
  XD.addWeaponByIndex(flexIdx, 0);
  if (SD.mounts[flexIdx].weapons.length !== beforeF + 1) throw new Error('ID: addWeaponByIndex must still work on a normal mount');
}

async function phaseIC(){
  // v319: иконки типов действий на синих чипах (○ ◐ ● ◈ ◆ ↩ ≡)
  const r = runEval({});
  const XC = r.X;
  if (typeof XC.actionTypeIcon !== 'function') throw new Error('IC: actionTypeIcon must exist');
  if (typeof XC.isQuickTech !== 'function') throw new Error('IC: isQuickTech must exist');
  const findQ = k => XC.ACTIONS_REF.quick.find(a=>a.key===k);
  const findR = () => XC.ACTIONS_REF.reactions[0];
  const findP = () => XC.ACTIONS_REF.protocols[0];
  // по одному представителю каждого типа
  const freeA = findQ('firemjolnir');
  if (XC.actionTypeIcon(freeA) !== '○') throw new Error('IC: Fire Mjolnir must be ○, got ' + XC.actionTypeIcon(freeA));
  const quickA = findQ('activaterestockdrone');
  if (XC.actionTypeIcon(quickA) !== '◐') throw new Error('IC: Restock Drone must be ◐, got ' + XC.actionTypeIcon(quickA));
  const qtA = XC.ACTIONS_REF.quick.find(a=>XC.isQuickTech(a));
  if (!qtA) throw new Error('IC: a Quick Tech must exist');
  if (XC.actionTypeIcon(qtA) !== '◈') throw new Error('IC: a Quick Tech must be ◈, got ' + XC.actionTypeIcon(qtA));
  // v324: опции Вторжения — тоже быстрые техники (ромб), их tx начинается
  // с «Invade option:», а не с «Quick Tech:»
  const invA = XC.ACTIONS_REF.quick.find(a=>a.key==='puppetsystem');
  if (!invA || !XC.isQuickTech(invA)) throw new Error('IC: Puppet System (Invade option) must be a Quick Tech');
  if (XC.actionTypeIcon(invA) !== '◈') throw new Error('IC: an Invade option must be ◈, got ' + XC.actionTypeIcon(invA));
  const fullA = XC.ACTIONS_REF.quick.find(a=>XC.isFullAction(a) && !XC.isFullTech(a));
  if (!fullA) throw new Error('IC: a Full Action must exist');
  if (XC.actionTypeIcon(fullA) !== '●') throw new Error('IC: a Full Action must be ●, got ' + XC.actionTypeIcon(fullA));
  const ftA = XC.ACTIONS_REF.quick.find(a=>XC.isFullTech(a));
  if (!ftA) throw new Error('IC: a Full Tech must exist');
  if (XC.actionTypeIcon(ftA) !== '◆') throw new Error('IC: a Full Tech must be ◆, got ' + XC.actionTypeIcon(ftA));
  const reA = findR();
  if (XC.actionTypeIcon(reA) !== '↪') throw new Error('IC: a reaction must be ↪, got ' + XC.actionTypeIcon(reA));
  const prA = findP();
  if (XC.actionTypeIcon(prA) !== '≡') throw new Error('IC: a protocol must be ≡, got ' + XC.actionTypeIcon(prA));
  // иконка — в чипе, отдельным span с классом act-ico
  // v371: кастомные сдвиги убраны — символы Noto Sans Math и так по центру
  // строки; протокол proto 16px, остальные 18px
  const chip = XC.refChip('action', 'firemjolnir', XC.actionLabel('firemjolnir'), false, 'grant');
  if (!chip.includes('class="act-ico"') || !chip.includes('○')) throw new Error('IC: the action chip must carry the type icon in an act-ico span');
  const chipQ = XC.refChip('action', 'activaterestockdrone', XC.actionLabel('activaterestockdrone'), false, 'grant');
  if (!chipQ.includes('◐')) throw new Error('IC: the quick action chip must carry ◐');
  const chipR = XC.refChip('action', XC.ACTIONS_REF.reactions[0].key, XC.actionLabel(XC.ACTIONS_REF.reactions[0].key), false, 'grant');
  if (!chipR.includes('class="act-ico"') || !chipR.includes('↪')) throw new Error('IC: the reaction chip must carry ↪ in an act-ico span');
  const chipInv = XC.refChip('action', 'puppetsystem', XC.actionLabel('puppetsystem'), false, 'grant');
  if (!chipInv.includes('class="act-ico"') || !chipInv.includes('◈')) throw new Error('IC: the Invade option chip must carry ◈ in an act-ico span');
  // протокол (≡) — 16px: он и так по центру строки
  const chipP = XC.refChip('action', XC.ACTIONS_REF.protocols[0].key, XC.actionLabel(XC.ACTIONS_REF.protocols[0].key), false, 'grant');
  if (!chipP.includes('class="act-ico proto"') || !chipP.includes('≡')) throw new Error('IC: the protocol chip must carry ≡ with the proto class');
  // не-action чипы — без иконки
  const chipS = XC.refChip('system', 'Restock Drone', 'Restock Drone', false, 'grant');
  if (chipS.includes('act-ico')) throw new Error('IC: non-action chips must not carry a type icon');
  // v325: чип оружия — стальной (класс weapon), без иконки
  const chipW = XC.refChip('weapon', 'Tactical Knife', 'Tactical Knife', false, 'grant');
  if (!chipW.includes('weapon') || chipW.includes('act-ico')) throw new Error('IC: the weapon chip must carry the weapon class and no icon');
  if (!staticHtml.includes('.tag.grant.weapon')) throw new Error('IC: the steel weapon chip style must exist');
  // CSS: act-ico не ломает высоту чипа (как load-ico), иконки крупные и по центру строки
  if (!staticHtml.includes('.act-ico')) throw new Error('IC: the act-ico style must exist');
  if (!staticHtml.includes('font-size:18px')) throw new Error('IC: the act-ico must be 18px');
  // v371: кастомных сдвигов shift1/shift2 больше нет
  if (staticHtml.includes('.act-ico.shift1') || staticHtml.includes('.act-ico.shift2')) throw new Error('IC: the custom icon shifts must be gone (v371)');
  // v372: все иконки — на 1px вниз; v374: протокол — без трансформа, но шрифт 18, как все
  // v383: протокол в чипах — на 1px вверх (translateY(-1px))
  if (!staticHtml.includes("font-family:'Noto Sans Math',sans-serif; transform:translateY(1px);")) throw new Error('IC: the act-ico must sit 1px down (v372)');
  if (!staticHtml.includes('.tag .act-ico.proto { transform:translateY(-1px); }')) throw new Error('IC: the protocol chip icon must sit 1px up (v383)');
  if (!staticHtml.includes('.act-ico.proto') || !staticHtml.includes('font-size:16px')) throw new Error('IC: the proto icon must be 16px');
  if (!staticHtml.includes('.tag.grant') || !staticHtml.includes('display:inline-flex; align-items:center')) throw new Error('IC: grant chips must be inline-flex with centered items');
}

async function phaseIE(){
  // v327: трейты фрейма — размер как у кор бонусов, начало яркое, описание dim 13px;
  // глобальное правило .dim (его не было — class="dim" нигде не красился)
  const r = runEval({});
  const XE = r.X;
  if (typeof XE.traitsHtml !== 'function') throw new Error('IE: traitsHtml must exist');
  const th = XE.traitsHtml('Шлаковый панцирь: Описание трейта здесь.');
  if (!th.includes('<b>Шлаковый панцирь:</b>')) throw new Error('IE: the trait name must stay bold and bright');
  if (!th.includes('<span class="dim" style="font-size:13px">Описание трейта здесь.</span>')) throw new Error('IE: the trait description must be dim 13px');
  // глобальное правило .dim — иначе class="dim" нигде не красится
  if (!staticHtml.includes('.dim { color:var(--dim); }')) throw new Error('IE: a global .dim rule must exist');
  // кор бонус: описание уже было dim 13px в разметке — теперь оно реально dim благодаря правилу
  // (разметка в JS, поэтому проверяем полный html, а не staticHtml)
  if (!html.includes('class="dim" style="font-size:13px"')) throw new Error('IE: the core bonus description must be dim 13px');
}

async function phaseIF(){
  // v328: чистый лист — Алёша Попович, пустые позывной/мех, без систем;
  // танк — Добрыня Никитич; 0 SP — «ничего не выбрано», а не «готово»
  const r = runEval({});
  const XF = r.X, SF = r.S, elF = r.elements;
  // 1. Дефолт чистого листа
  if (SF.pilot.name !== 'Алёша Попович') throw new Error('IF: the default pilot name must be Alyosha Popovich');
  if (SF.pilot.callsign !== '' || SF.mech.name !== '') throw new Error('IF: the default callsign and mech name must be empty');
  if (SF.systems.length !== 0) throw new Error('IF: the blank sheet must have no systems');
  if (!XF.isFreshPilot()) throw new Error('IF: the default blank sheet must still count as fresh');
  // 2. Танк — Илья Муромец (v330)
  const tank = XF.PRESETS.find(p=>p.id==='tank');
  if (!tank) throw new Error('IF: the tank preset must exist');
  if (tank.pilot.name !== 'Илья Муромец') throw new Error('IF: the tank pilot must be Ilya Muromets, got ' + tank.pilot.name);
  // 3. Карточка пустого листа — 4 строки
  XF.renderStart();
  const startHtml = elF['startList'].innerHTML;
  if (!startHtml.includes('Пустой лист')) throw new Error('IF: the blank card must say Blank sheet');
  if (!startHtml.includes('Алёша Попович')) throw new Error('IF: the blank card must show Alyosha Popovich');
  if (!startHtml.includes('ничего не выбрано')) throw new Error('IF: the blank card must say nothing selected');
  if (!startHtml.includes('GMS')) throw new Error('IF: the blank card must show the GMS corp');
  if (startHtml.includes('Голый Эверест')) throw new Error('IF: the blank card must not have the Bare Everest line (v329)');
  // 4. SP 0/6 — «ничего не выбрано», а не «готово»; видно и без редактирования
  XF.renderLists();
  const spText = elF['spCounter'].textContent;
  if (!spText.includes('0')) throw new Error('IF: the SP counter must show 0 used');
  if (spText.includes('готово')) throw new Error('IF: 0 SP must not say ready, got: ' + spText);
  if (!spText.includes('ничего не выбрано')) throw new Error('IF: 0 SP must say nothing selected, got: ' + spText);
  const row = elF['spCounterRow'];
  if (row && row.style.display === 'none') throw new Error('IF: the 0-SP counter must stay visible when edit is off');
  // 5. После выбора системы — «свободно N» (v329), а не «готово»
  XF.addSystemByIndex(XF.DB.systems.findIndex(x=>x.n==='Pattern-B HEX Charges'));
  const spText2 = elF['spCounter'].textContent;
  if (!spText2.includes('свободно 4')) throw new Error('IF: partial SP must show the free SP, got: ' + spText2);
  if (spText2.includes('готово')) throw new Error('IF: partial SP must not say ready, got: ' + spText2);
  // 6. Полное использование — «готово» (v329)
  XF.addSystemByIndex(XF.DB.systems.findIndex(x=>x.n==='Rapid Burst Jump Jet System'));
  XF.addSystemByIndex(XF.DB.systems.findIndex(x=>x.n==='Type-3 Projected Shield'));
  const spText3 = elF['spCounter'].textContent;
  if (!spText3.includes('готово')) throw new Error('IF: fully used SP must say ready, got: ' + spText3);
}

async function phaseIJ(){
  // v330: Core Bonuses — вниз вкладки Меха (на место заметок), Заметки — вниз вкладки Пилота;
  // лицензии — в карте пилота (без отдельной секции); LL и Grit — одной строкой;
  // Дрейк — Добрыня Никитич («Оплот»), танк LL0 — Илья Муромец
  const mechIdx = staticHtml.indexOf('id="tab-mech"');
  const pilotIdx = staticHtml.indexOf('id="tab-pilot"');
  const rulesIdx = staticHtml.indexOf('id="tab-rules"');
  const cbIdx = staticHtml.indexOf('id="coreBonuses"');
  const notesIdx = staticHtml.indexOf('data-f="mech.notes"');
  if (!(mechIdx < cbIdx && cbIdx < pilotIdx)) throw new Error('IJ: Core Bonuses must live in the Mech tab (bottom, where Notes was)');
  if (!(pilotIdx < notesIdx && notesIdx < rulesIdx)) throw new Error('IJ: Notes must live in the Pilot tab (bottom)');
  // отдельная секция лицензий убрана
  if (staticHtml.includes("toggleEdit('licenses')")) throw new Error('IJ: the separate Licenses card must be gone');
  if (staticHtml.includes('id="editToggleLicenses"')) throw new Error('IJ: the Licenses edit toggle must be gone');
  if (staticHtml.includes('id="llDisplay"')) throw new Error('IJ: the LL input must be gone from the Pilot card');
  if (staticHtml.includes('data-f="pilot.grit"')) throw new Error('IJ: the Grit input must be gone from the Pilot card');
  // лицензии — внутри карты пилота (после pilotCard, до триггеров)
  const pilotCardIdx = staticHtml.indexOf('id="pilotCard"');
  const licIdx = staticHtml.indexOf('id="licenses"');
  const trigIdx = staticHtml.indexOf('id="triggers"');
  if (!(pilotCardIdx < licIdx && licIdx < trigIdx)) throw new Error('IJ: the licenses list must sit inside the Pilot card');
  if (!(pilotCardIdx < staticHtml.indexOf('id="licenseFilterRow"'))) throw new Error('IJ: the license filter must sit inside the Pilot card');
  // строка LL пилота — с Grit через запятую
  const r = runEval({});
  const XJ = r.X, SJ = r.S, elJ = r.elements;
  if (!XJ.STR.u093.ru.includes('Grit:')) throw new Error('IJ: the LL line must include Grit');
  if (!XJ.STR.u093.ru.includes('licenseGrit')) throw new Error('IJ: the LL line must carry the Grit span');
  SJ.pilot.licenses.push({name:'Blackbeard', rank:2});
  XJ.renderLists();
  if (elJ['licenseLL'].textContent !== '2' && elJ['licenseLL'].textContent !== 2) throw new Error('IJ: the LL line must show 2 at LL2, got ' + elJ['licenseLL'].textContent);
  if (elJ['licenseGrit'].textContent !== '1' && elJ['licenseGrit'].textContent !== 1) throw new Error('IJ: the LL line must show Grit 1 at LL2, got ' + elJ['licenseGrit'].textContent);
  // готовность кор-бонусов — на вкладке Меха
  const coreItem = XJ.completeness().find(it=>it.id==='core');
  if (!coreItem || coreItem.tab !== 'mech') throw new Error('IJ: the core-bonus readiness item must point at the Mech tab');
  // три богатыря — без дублей
  const tank = XJ.PRESETS.find(p=>p.id==='tank');
  const drk = XJ.PRESETS.find(p=>p.id==='drake');
  if (tank.pilot.name !== 'Илья Муромец') throw new Error('IJ: the LL0 tank must be Ilya Muromets');
  if (drk.pilot.name !== 'Добрыня Никитич') throw new Error('IJ: the Drake must be Dobrynya Nikitich');
  if (SJ.pilot.name !== 'Алёша Попович') throw new Error('IJ: the blank sheet must stay Alyosha Popovich');
}

async function phaseIK(){
  // v332: «LL пилота» → «License Level (LL) пилота»; лицензии в просмотре — корпорация + имя + ранг,
  // жёлтым, через запятую, клик открывает карточку; Траурница заменена Металлмарком
  const r = runEval({});
  const XK = r.X, SK = r.S, elK = r.elements;
  // строка LL — полное название
  if (!XK.STR.u093.ru.includes('License Level (LL) пилота')) throw new Error('IK: the RU LL line must say «License Level (LL) пилота»');
  if (!XK.STR.u093.en.includes("Pilot's License Level (LL)")) throw new Error('IK: the EN LL line must say «Pilot\'s License Level (LL)»');
  // лицензии в просмотре: корпорация, жёлтый чип, через запятую, клик — карточка
  SK.pilot.licenses = [{name:'Goblin', rank:2}, {name:'Blackbeard', rank:1}];
  XK.renderLists();
  const licHtml = elK['licenses'].innerHTML;
  if (!licHtml.includes('HORUS: Гоблин II')) throw new Error('IK: the license view must show the corp, e.g. «HORUS: Гоблин II», got ' + licHtml.slice(0,200));
  if (!licHtml.includes('IPS-N: Чёрная Борода I')) throw new Error('IK: the license view must show «IPS-N: Чёрная Борода I», got ' + licHtml.slice(0,200));
  if (!licHtml.includes('lic-chip')) throw new Error('IK: the license view must use lic-chip spans');
  if (!licHtml.includes('showLicenseDetail')) throw new Error('IK: clicking a license must open its card');
  if (licHtml.includes('<b')) throw new Error('IK: the license view must not use bold');
  if (!licHtml.includes(', ')) throw new Error('IK: the licenses must be comma-separated');
  // Траурница ушла, Металлмарк пришёл
  if (XK.PRESETS.some(p=>p.id === 'mourningcloak')) throw new Error('IK: the Mourning Cloak preset must be gone');
  const mtk = XK.PRESETS.find(p=>p.id === 'metalmark');
  if (!mtk || mtk.frame !== 'Metalmark' || mtk.mech !== 'Мираж' || mtk.pilot.callsign !== 'Невидимка') throw new Error('IK: the Metalmark preset must be the «Мираж» invisible assassin with callsign «Невидимка»');
  if (mtk.license.name !== 'Metalmark' || mtk.license.rank !== 2) throw new Error('IK: the Metalmark preset must carry the Metalmark II license');
  if (mtk.role.ru !== 'Ассасин') throw new Error('IK: the Metalmark preset must keep the Assassin role');
}

async function phaseIL(){
  // v333: Календула — чипы её фич (ядро и трейт) и шаблон LL2; вариантные фреймы без чипов — см. отчёт
  const r = runEval({});
  const XL = r.X, SL = r.S, elL = r.elements;
  // три действия Календулы в ACTIONS_REF
  const wh = XL.ACTIONS_REF.quick.find(a=>a.key === 'weighinghearts');
  if (!wh || !wh.grant || wh.grant.frame !== 'Calendula') throw new Error('IL: Weighing of Inequitable Hearts must be a Calendula quick action');
  if (!/^Quick Action:/.test(wh.tx_en) || !/^Быстрое действие:/.test(wh.tx_ru)) throw new Error('IL: Weighing must be a quick action in both languages');
  const ex = XL.ACTIONS_REF.quick.find(a=>a.key === 'execrate');
  if (!ex || !ex.grant || ex.grant.frame !== 'Calendula') throw new Error('IL: Execrate must be a Calendula quick tech');
  if (!/^Quick Tech:/.test(ex.tx_en) || !/^Быстрая техника:/.test(ex.tx_ru)) throw new Error('IL: Execrate must be a quick tech in both languages');
  if (ex.per !== '1/round') throw new Error('IL: Execrate must be 1/round');
  const gm = XL.ACTIONS_REF.protocols.find(a=>a.key === 'grammatonmantle');
  if (!gm || !gm.grant || gm.grant.frame !== 'Calendula') throw new Error('IL: Grammaton Mantle must be a Calendula protocol');
  if (!/^Protocol:/.test(gm.tx_en) || !/^Протокол:/.test(gm.tx_ru)) throw new Error('IL: Grammaton Mantle must be a protocol in both languages');
  // чипы появляются, когда мех — Календула
  SL.mech.frame = 'Calendula';
  XL.renderMyActions();
  const myHtml = elL['myActions'].innerHTML;
  if (!myHtml.includes('weighinghearts') && !myHtml.includes('Взвешивание')) throw new Error('IL: the Calendula quick action must appear in My Actions, got ' + myHtml.slice(0,200));
  if (!myHtml.includes('execrate') && !myHtml.includes('Проклясть')) throw new Error('IL: the Execrate quick tech must appear in My Actions');
  if (!myHtml.includes('grammatonmantle') && !myHtml.includes('Мантия')) throw new Error('IL: the Grammaton Mantle protocol must appear in My Actions');
  // шаблон Календулы
  const cal = XL.PRESETS.find(p=>p.id === 'calendula');
  if (!cal || cal.frame !== 'Calendula' || cal.mech !== 'Проклятие' || cal.pilot.callsign !== 'Ведьма') throw new Error('IL: the Calendula preset must be the «Проклятие» curse controller with callsign «Ведьма»');
  if (cal.license.name !== 'Minotaur' || cal.license.rank !== 2) throw new Error('IL: the Calendula preset must carry the Minotaur II license (Calendula is a Minotaur variant)');
  if (cal.role.ru !== 'Контролёр') throw new Error('IL: the Calendula preset must keep the Controller role');
  // v334: сумасшедший чувак с дробовиком — Калибан
  const cb = XL.PRESETS.find(p=>p.id === 'caliban');
  if (!cb || cb.frame !== 'Caliban' || cb.mech !== 'Грохот' || cb.pilot.callsign !== 'Псих') throw new Error('IL: the Caliban preset must be the «Грохот» shotgun maniac with callsign «Псих»');
  if (cb.license.name !== 'Caliban' || cb.license.rank !== 2) throw new Error('IL: the Caliban preset must carry the Caliban II license');
  if (cb.role.ru !== 'Штурмовик') throw new Error('IL: the Caliban preset must keep the Striker role');
  if (!JSON.stringify(cb.mounts).includes('Hammer U-RPL')) throw new Error('IL: the Caliban preset must carry the Hammer U-RPL in its Heavy mount');
}

async function phaseIM(){
  // v335: лицензии — желчные, а не красные; строка LL вплотную под ними;
  // «Назад» из карточки лицензии, открытой с вкладки Пилота, закрывает вид, а не показывает поиск
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const staticHtml = html.split('<script>')[0];
  if (!staticHtml.includes('.lic-chip { color:#c9c13b;')) throw new Error('IM: the license chips must be bile yellow (#c9c13b), not salmon red');
  if (!html.includes('padding:2px 0 0" data-i18n="u093"')) throw new Error('IM: the LL line must sit close under the licenses (2px top padding)');
  if (!html.includes("showLicenseDetail('${esc(l.name)}','pilot')")) throw new Error('IM: the Pilot-tab license chip must open the license with the pilot origin');
  if (!html.includes("from === 'pilot'")) throw new Error('IM: dlgEnsureBase must treat the pilot origin like rules/mech (empty stack base)');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[{name:'Minotaur', rank:2}], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Minotaur'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[]}], systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  const X = r.X;
  X.showLicenseDetail('Minotaur', 'pilot');
  const box = r.elements['searchDlgResults'].innerHTML;
  if (!box.includes('Ранг I') && !box.includes('Rank I')) throw new Error('IM: the pilot-opened license detail must show ranks');
  X.licenseDetailBack();
  if (X.searchViewOpen()) throw new Error('IM: back from a pilot-opened license must close the view, not reveal a search');
}

async function phaseIN(){
  // v336: недостающие чипы кор-паверов — все 36 фреймов (кроме Тагетеса, у него триггер на стабилизацию);
  // каждый чип несёт цену (1 CP), а у эффективных — и возврат CP
  const r = runEval({});
  const XN = r.X, SN = r.S, elN = r.elements;
  const all = [...(XN.ACTIONS_REF.quick||[]), ...(XN.ACTIONS_REF.reactions||[]), ...(XN.ACTIONS_REF.protocols||[])];
  if (all.length !== 278) throw new Error('IN: ACTIONS_REF must hold 278 entries, got ' + all.length);
  const byFrame = {};
  for (const a of all){ if (a.grant && a.grant.frame){ (byFrame[a.grant.frame] = byFrame[a.grant.frame] || []).push(a); } }
  const frames = Object.keys(XN.DB.frames);
  const missing = frames.filter(f => !byFrame[f]);
  if (missing.length !== 1 || missing[0] !== 'Tagetes') throw new Error('IN: every frame except Tagetes must have a chip, still missing: ' + missing.join(', '));
  const CORE_KEYS = ['omniharpoon','supercharger','magfield','divinepunishment','extrudebasilisk','chargerail','exposepowercells','activateaegis','raisethebanner','finalhunt','terraform','glitchtime','helion','heavensdownpour','goloud','projectedaegis','omnispectrumsensorburst','enrageswarm','fortressprotocol','engagedrive','hyperreflexmode','tormentorspines','neuralshunt','tacticalcloak','hivefrenzy','destructionofthetempleoftheenemiesofra','coreburnprotocol','radiance','apleasuretoburn','guerrillawarfare','equipautochoke','xiaolisingenuity','hyperactivemode','xerxesapex','truesilverarsenal','convergencepoint'];
  for (const k of CORE_KEYS){
    const a = all.find(x=>x.key === k);
    if (!a) throw new Error('IN: missing core chip ' + k);
    if (!a.tx_en.includes('(1 CP)') || !a.tx_ru.includes('(1 CP)')) throw new Error('IN: core chip ' + k + ' must state its (1 CP) cost in both languages');
  }
  const eff = ['helion','goloud','projectedaegis','omnispectrumsensorburst','enrageswarm','convergencepoint'];
  for (const k of eff){
    const a = all.find(x=>x.key === k);
    if (!/Efficient/i.test(a.tx_en) || !/эффектив/i.test(a.tx_ru)) throw new Error('IN: Efficient core chip ' + k + ' must state the CP refund in both languages');
  }
  // чипы реально появляются в «Твоих действиях» при нужном фрейме
  SN.mech.frame = 'Blackbeard';
  XN.renderMyActions();
  let myHtml = elN['myActions'].innerHTML;
  if (!myHtml.includes('omniharpoon') && !myHtml.includes('Омни-гарпун')) throw new Error('IN: Omni-harpoon must appear in My Actions for Blackbeard');
  SN.mech.frame = 'Metalmark';
  XN.renderMyActions();
  myHtml = elN['myActions'].innerHTML;
  if (!myHtml.includes('tacticalcloak') && !myHtml.includes('Тактический плащ')) throw new Error('IN: Tactical Cloak must appear in My Actions for Metalmark');
  SN.mech.frame = 'Tagetes';
  XN.renderMyActions();
  myHtml = elN['myActions'].innerHTML;
  if (myHtml.includes('SANDSTORM') || myHtml.includes('Песчаная буря')) throw new Error('IN: Tagetes must NOT get a chip — its core is a Stabilize trigger, not an action');
}

async function phaseIO(){
  // v337: чип Loading (Заряжено/Разряжено) — первый чип в ряду тегов (внутри .tags),
  // а не отдельная строка до него; чип «Уничтожено» — тоже в ряду, первым
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[], triggers:[],
    mounts:[{type:'Main',weapons:[{name:'Anti-Materiel Rifle', dmg:'2d6 Kinetic', range:'Range 20', desc:'', destroyed:true}, {name:'Assault Rifle', dmg:'1d6 Kinetic', range:'Range 15', desc:''}]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  r.X.renderLists();
  const mHtml = r.elements['mounts'].innerHTML;
  const iTags = mHtml.indexOf('<span class="tags"');
  const iLoad = mHtml.indexOf('load-on');
  const iDest = mHtml.indexOf('tag warn');
  if (iTags === -1 || iLoad === -1 || iDest === -1) throw new Error('IO: the destroyed Loading weapon must render a tags row with both status chips');
  if (iLoad < iTags) throw new Error('IO: the Loading chip must be inside the tags row, not on a separate line before it');
  if (iDest < iTags) throw new Error('IO: the Destroyed chip must be inside the tags row');
  if (iDest > iLoad) throw new Error('IO: the Destroyed chip must come before the Loading chip in the row');
  const iFirstTag = mHtml.indexOf('<span class="tag"', iTags);
  if (iFirstTag !== -1 && iLoad > iFirstTag) throw new Error('IO: the Loading chip must be the first chip in the tags row (after Destroyed)');
}

async function phaseIP(){
  // v338: поля редактирования талантов/лицензий — как в просмотре (.fld: без рамки и фона);
  // триггеры уже были без рамки (input.trig-val); v348: имя триггера — статичный текст (span), инпут только у бонуса
  if (!staticHtml.includes('input.fld, select.fld { border-color:transparent; background:transparent; box-shadow:none; }')) throw new Error('IP: the .fld field rules must exist');
  const store = {};
  store['lancer-tracker-v1'] = JSON.stringify({
    pilot:{name:'Test', licenses:[{name:'Blackbeard', rank:2}], coreBonuses:[], hull:0, agility:0, systems:0, engineering:0},
    mech:{frame:'Everest'},
    talents:[{name:'Ace', rank:2}], triggers:[{name:'Act Unseen or Unheard', bonus:4}],
    mounts:[{type:'Main',weapons:[]}],
    systems:[], statuses:[], settings:{}
  });
  const r = runEval(store);
  r.X.toggleEdit('talents');
  r.X.toggleEdit('pilot');
  r.X.toggleEdit('triggers');
  r.X.renderLists();
  const tHtml = r.elements['talents'].innerHTML;
  if (!tHtml.includes('class="fld talent-name"')) throw new Error('IP: the talent name input must be a .fld field');
  if (!tHtml.includes('class="narrow fld"')) throw new Error('IP: the talent rank select must be a .fld field');
  const lHtml = r.elements['licenses'].innerHTML;
  if (!lHtml.includes('<span class="lic-name"')) throw new Error('IP: the license name must be a static span, not a select');
  if (!lHtml.includes('class="lic-rank fld"')) throw new Error('IP: the license rank select must be a .fld field');
  const trHtml = r.elements['triggers'].innerHTML;
  if (!trHtml.includes('class="trig-name"')) throw new Error('IP: the trigger name input must keep the borderless .trig-name style');
  if (!trHtml.includes('class="trig-val"')) throw new Error('IP: the trigger bonus input must keep the borderless .trig-val style');
}
// v427: Owlbear Rodeo sync prototype — the tracker as an OBR extension:
// manifest + action trampoline (fullscreen modal) + obr-sync.js (HP +
// statuses <-> room metadata). Static checks only; live sync is verified
// in a real room (two clients, phone + laptop).
async function phaseIQ(){
  const obrManifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf-8'));
  if (obrManifest.manifest_version !== 1) throw new Error('IQ: OBR manifest_version must be 1 (v427)');
  // v430: the manifest version mirrors the tracker version, so the Extensions
  // list shows which build is installed (the version is only a label —
  // Owlbear re-fetches the manifest from its URL on every room load).
  const footerVer = html.match(/>v(\d+)<\/span>/);
  if (!footerVer || obrManifest.version !== footerVer[1]) throw new Error('IQ: the OBR manifest version must match the tracker footer version (v430)');
  if (!obrManifest.action || obrManifest.action.popover !== '/lancer/action.html') throw new Error('IQ: the OBR action must point at /lancer/action.html (v427; v428: the field is popover, not url — Owlbear rejected url with "action.popover is required"; v429: absolute path — Owlbear glued the relative "action.html" to the origin with no slash and tried to open ssokratov.github.ioaction.html)');
  if (!obrManifest.action.icon) throw new Error('IQ: the OBR action needs an icon (v427)');
  const actionSrc = fs.readFileSync(path.join(__dirname, 'action.html'), 'utf-8');
  if (!/OBR\.modal\.open\(\{[^}]*fullScreen:\s*true/.test(actionSrc)) throw new Error('IQ: the action must open the tracker as a fullscreen modal (v427)');
  if (!actionSrc.includes("url: '/lancer/index.html'")) throw new Error('IQ: the modal must open the tracker page (v427)');
  const syncSrc = fs.readFileSync(path.join(__dirname, 'obr-sync.js'), 'utf-8');
  if (!syncSrc.includes('OBR.isAvailable')) throw new Error('IQ: the sync module must do nothing outside Owlbear (OBR.isAvailable guard, v427)');
  if (!syncSrc.includes("'lancer-tracker/p/'")) throw new Error('IQ: one room-metadata key per player (v427)');
  if (!syncSrc.includes('OBR.room.setMetadata') || !syncSrc.includes('OBR.room.onMetadataChange')) throw new Error('IQ: the sync module must both write and subscribe to room metadata (v427)');
  if (!syncSrc.includes('applyingRemote')) throw new Error('IQ: remote applies must suppress the echo push (v427)');
  if (!syncSrc.includes('window.save = function')) throw new Error('IQ: every local mutation must push via the save() hook (v427)');
  if (!/src="obr-sync\.js\?v=\d+"/.test(html)) throw new Error('IQ: index.html must load the sync module with a versioned URL (v427, v478)');
  // v431: the floating badge is gone — the close button lives in the
  // Owlbear block on the Rules tab and calls OBR.modal.close with the
  // same modal id action.html opens.
  if (!html.includes('id="obrBlock"')) throw new Error('IQ: the Rules tab needs the OBR block (v431)');
  if (!html.includes('onclick="obrCloseTracker()"')) throw new Error('IQ: the OBR block needs the close button (v431)');
  if (!syncSrc.includes("OBR.modal.close(OBR_MODAL_ID)")) throw new Error('IQ: the sync module must close the tracker modal (v431)');
  if (syncSrc.includes('obrSyncBadge') || syncSrc.includes('position:fixed')) throw new Error('IQ: the floating badge is gone (v431)');
  // v474: the sync status line is gone — the close button fills the
  // row and the block holds the roster toggle plus the two open prefs.
  if (html.includes('obrStatusLine') || syncSrc.includes('obrStatusLine')) throw new Error('IQ: the Owlbear sync status line must be gone (v474)');
  if (!html.includes('class="btn obr-close-btn"') || !html.includes('.obr-close-btn { flex:1;')) throw new Error('IQ: the return-to-Owlbear button must fill the row (v474)');
  if (!html.includes('id="obrFullScreenToggle"') || !html.includes('id="obrAutoOpenToggle"')) throw new Error('IQ: the fullscreen and auto-open toggles must sit next to the roster toggle (v474)');
  if (!syncSrc.includes("'lancer-tracker/fullScreen'") || !syncSrc.includes("'lancer-tracker/autoOpen'")) throw new Error('IQ: the open prefs must live in localStorage, fullscreen ON by default, auto-open phone-aware (v474, v513)');
  // v476: the close button carries the Owlbear logo (inlined as a
  // data URI — the push tool only takes UTF-8 text, no binary files).
  // v503: the square refresh button is gone (the user: it did not
  // work the way he wanted) — the Owlbear logo stays.
  if (!html.includes('data:image/png;base64')) throw new Error('IQ: the close button needs the Owlbear logo (v476)');
  if (html.includes('obr-refresh-btn')) throw new Error('IQ: the tracker refresh button must be gone (v503)');
  if (!actionSrc.includes("MODAL_ID = 'lancer-tracker/modal'") || !syncSrc.includes("OBR_MODAL_ID = 'lancer-tracker/modal'")) throw new Error('IQ: action.html and obr-sync.js must use the same modal id (v431)');
  // v432: Owlbear renders action icons as a CSS mask filled white (colour is
  // discarded) — the Core Power art became a white disc. The manifest icon
  // is a plain bolt silhouette; icon.svg stays the full-colour app icon.
  if (!obrManifest.action || obrManifest.action.icon !== '/lancer/action-icon.svg') throw new Error('IQ: the manifest action icon must be the monochrome bolt (v432)');
  const actionIcon = fs.readFileSync(path.join(__dirname, 'action-icon.svg'), 'utf8');
  if (!actionIcon.includes('<path') || /lancer|engage|#[0-9a-f]{3,6}/i.test(actionIcon.replace('fill="#000"',''))) throw new Error('IQ: the action icon must be a plain bolt silhouette, no text, no colour (v432)');
  // v474: auto-open is opt-in now (v433's blanket ban is superseded) —
  // the popover only auto-opens when the per-device pref is on.
  // Fullscreen off opens a windowed modal. (v502: the manual open
  // button is the list icon in the panel now, not a separate
  // #openBtn at the bottom.)
  if (actionSrc.includes('onReady(() => { openTracker(); })')) throw new Error('IQ: the action popover must not auto-open unconditionally (v474)');
  if (!actionSrc.includes('obrPrefAutoOpen()')) throw new Error('IQ: the auto-open must be gated by the per-device pref (v474)');
  if (!actionSrc.includes('width: 620') || !actionSrc.includes('height: 800')) throw new Error('IQ: fullscreen off must open a windowed modal (v474)');
  if (!actionSrc.includes("data-enc=\"open\"") || !actionSrc.includes('title="Open tracker"')) throw new Error('IQ: the panel needs the OPEN TRACKER button (v502, tooltip normal case since v529)');
  // v513: auto-open defaults ON on phones, OFF on desktops — a stored
  // choice always wins. The same isPhoneDevice logic must live in
  // both the popover (the auto-open decision) and obr-sync.js (the
  // checkbox state), or they would disagree.
  if (!actionSrc.includes('function isPhoneDevice()')) throw new Error('IQ: the popover must detect phones (v513)');
  if (!actionSrc.includes('userAgentData.mobile === true') || !actionSrc.includes("/Mobi|iPhone|iPod|Android.*Mobile/i")) throw new Error('IQ: phone detection must use userAgentData.mobile and the UA tokens (v513)');
  if (!actionSrc.includes("const v = localStorage.getItem('lancer-tracker/autoOpen');") || !actionSrc.includes('if (v !== null) return v === \'1\';') || !actionSrc.includes('return isPhoneDevice();')) throw new Error('IQ: a stored auto-open choice must win; with none, a phone defaults ON (v513)');
  if (!syncSrc.includes('function isPhoneDevice()')) throw new Error('IQ: obr-sync.js must share the phone detection (v513)');
  if (!syncSrc.includes("autoOpenOpt = v !== null ? v === '1' : isPhoneDevice();")) throw new Error('IQ: the tracker checkbox must default auto-open ON on phones (v513)');
  if (actionSrc.includes('pointer: coarse') || syncSrc.includes('pointer: coarse')) throw new Error('IQ: pointer:coarse must not drive phone detection — it is true for tablets too (v513)');
  // Fullscreen still defaults ON everywhere (v474, unchanged by v513).
  if (!actionSrc.includes("localStorage.getItem('lancer-tracker/fullScreen') !== '0'")) throw new Error('IQ: fullscreen must still default ON (v513)');
  // v514: the roster is 300px wide again (was 360 in v488); the
  // badges never expand — no pill on a selected card, no badge-name
  // span, no native title tooltip. The status name lives in the
  // custom tooltip (#badgeTip, data-status on the badge).
  if (!obrManifest.action || obrManifest.action.width !== 300) throw new Error('IQ: the popover width must be 300 (v514)');
  if (actionSrc.includes('.player.selected .badge {') || actionSrc.includes('badge-name {') || actionSrc.includes('class=\\"badge-name\\"')) throw new Error('IQ: the badges must never expand — no selected-card pill, no badge-name (v514)');
  if (actionSrc.includes("title=\"' + tip + '\"") || actionSrc.includes("const tip = info")) throw new Error('IQ: the native title tooltip must be gone (v514)');
  if (!actionSrc.includes('data-status="')) throw new Error('IQ: the badge must carry its status name in data-status (v514)');
  if (!actionSrc.includes('id="badgeTip"') || !actionSrc.includes('#badgeTip { position:fixed')) throw new Error('IQ: the custom tooltip element and style must exist (v514)');
  if (!actionSrc.includes('function showBadgeTip') || !actionSrc.includes('function hideBadgeTip')) throw new Error('IQ: the tooltip show/hide functions must exist (v514)');
  if (!actionSrc.includes("setTimeout(() => showBadgeTip(b), 100)")) throw new Error('IQ: hover must show the tooltip after ~100ms (v514)');
  // v525 supersedes the v523 title format: no space between the glyph
  // and the English name.
  if (!actionSrc.includes("[' + ico + en + ']")) throw new Error('IQ: the tooltip title must be [<icon>ENGLISH] + Russian name (v525, was [<icon> ENGLISH] in v523)');
  if (!actionSrc.includes("hideBadgeTip(); // v514")) throw new Error('IQ: a re-render must hide the tooltip (v514)');
  if (actionSrc.includes("[data-activate], .drag-handle, [data-unbind], [data-untoken], [data-del], [data-bind], .badge")) throw new Error('IQ: a badge tap must select the card now, not be skipped (v516 supersedes v514)');
  // v516: no question-mark cursor on badges, no bold names, the
  // ACTIVATE button reserves its space and shows on hover too, and
  // a tap-opened tooltip survives the re-render the tap triggers.
  if (actionSrc.includes('cursor:help')) throw new Error('IQ: the badge must not change the cursor to a question mark (v516)');
  if (actionSrc.includes('.player-name { font-weight:700; }')) throw new Error('IQ: the roster names must not be bold (v516)');
  if (!actionSrc.includes('.activate-btn { flex:0 0 28px; align-self:stretch; display:flex;')) throw new Error('IQ: the ACTIVATE button must always take its space (v516)');
  if (!actionSrc.includes('visibility:hidden; }')) throw new Error('IQ: the hidden ACTIVATE button must reserve space with visibility, not display:none (v516)');
  if (!actionSrc.includes('.player.selected .activate-btn, .player:hover .activate-btn { visibility:visible; }')) throw new Error('IQ: the ACTIVATE button must show on selection and on hover (v516)');
  if (!actionSrc.includes("const tipKey = badgeTipFor") || !actionSrc.includes("const tipStatus = badgeTipFor") || !actionSrc.includes("if (tipBadge) showBadgeTip(tipBadge);")) throw new Error('IQ: a tap-opened tooltip must be re-anchored after the re-render (v516)');
  // v517: the badge has no background — just the status-colored
  // border and glyph/letter on the card's own background.
  if (actionSrc.includes('.badge { background:')) throw new Error('IQ: the badge must have no background (v517)');
  // v518: the badge is 18px (was 24px), and the stats line sits
  // 5px below the name line (was 2px).
  if (!actionSrc.includes('.stat-line { display:flex; flex-wrap:wrap; align-items:center; gap:4px 10px; margin-top:5px; }')) throw new Error('IQ: the stats line must sit 5px below the name line with a 10px column gap (v518, v519)');
  // v519: the dot separator in the stats line is not bold anymore.
  if (actionSrc.includes('.st-sep { color:#6b7a8d; font-size:13px; font-weight:700; }')) throw new Error('IQ: the stats-line separator must not be bold (v519)');
  // v521: a hidden token's avatar is 60% opaque; the token's Unbind
  // × is normal size (no 12px override) and shows on card hover or
  // selection, like the ACTIVATE button.
  if (!actionSrc.includes('.player.is-token.is-hidden { opacity:40%; }')) throw new Error('IQ: a hidden token card must be 40% opaque (v522, was 60% on the avatar only in v521)');
  // v523: the tooltip title shows the status glyph too, bare (no
  // circle border like the badge) — "[<icon> LOCK ON] Захват цели".
  if (!actionSrc.includes("const ico = STATUS_GLYPH[s] || '';")) throw new Error('IQ: the tooltip must show the status glyph (v523)');
  if (!actionSrc.includes('#badgeTip .badge-ico { width:18px; height:18px; vertical-align:-4px; }')) throw new Error('IQ: the tooltip glyph must be 18px, aligned with the title text (v525, was 15px in v523)');
  if (!actionSrc.includes("const isHidden = !!(sceneItemsLoaded && cachedItems && cachedItems[t.id] && cachedItems[t.id].visible === false);")) throw new Error('IQ: the token card must know when its scene item is hidden (v521)');
  if (!actionSrc.includes("(isHidden ? ' is-hidden' : '')")) throw new Error('IQ: a hidden token card must carry the is-hidden class (v521)');
  if (actionSrc.includes('.player.is-token .avatar-unbind { width:12px;')) throw new Error('IQ: the token Unbind button must be normal size — no 12px override (v521)');
  // v526: the Unbind × is hidden by default on EVERY card (tokens
  // since v521, character cards now too) and shows on hover or
  // selection. The VISIBILITY rules are general, not token-scoped
  // (v527 adds a token-scoped SIZE override on purpose, so this
  // assert only guards the visibility selectors).
  if (!actionSrc.includes('.player .avatar-unbind { visibility:hidden; }')) throw new Error('IQ: the Unbind button must be hidden by default on every card (v526)');
  if (!actionSrc.includes('.player.selected .avatar-unbind, .player:hover .avatar-unbind { visibility:visible; }')) throw new Error('IQ: the Unbind button must show on card hover or selection (v526)');
  if (actionSrc.includes('.player.is-token .avatar-unbind { visibility:hidden; }') || actionSrc.includes('.player.is-token.selected .avatar-unbind') || actionSrc.includes('.player.is-token:hover .avatar-unbind')) throw new Error('IQ: the Unbind visibility rules must not be token-scoped (v526)');
  // v527: for TOKENS only, the remove button covers the whole 28px
  // avatar (top:0 right:0, 28×28). v528: no radius on it anymore —
  // the avatar and the button are square; the character Unbind ×
  // stays a round 50% corner button.
  if (!actionSrc.includes('.player.is-token .avatar-unbind { top:0; right:0; width:28px; height:28px; background:rgba(0,0,0,.68); color:#fff; font:400 18px/28px Roboto, sans-serif; }')) throw new Error('IQ: the token remove button must cover the whole 28px avatar, square (v527, v528)');
  if (actionSrc.includes('.player.is-token .avatar-unbind { top:0; right:0; width:28px; height:28px; border-radius:')) throw new Error('IQ: the token remove button must have no border-radius (v528)');
  if (!actionSrc.includes('.avatar { width:44px; height:44px; object-fit:cover; }')) throw new Error('IQ: the avatar must be square, no border-radius (v528)');
  if (actionSrc.includes('.avatar-btn { width:44px; height:44px; padding:0; border:0; background:none; cursor:pointer; border-radius:')) throw new Error('IQ: the avatar button must have no border-radius (v528)');
  if (actionSrc.includes('.avatar-ph { width:44px; height:44px; border-radius:')) throw new Error('IQ: the avatar placeholder must be square too (v528)');
  if (!actionSrc.includes('border-radius:50%; background:rgba(0,0,0,.65);')) throw new Error('IQ: the character Unbind button must stay a round corner button (v528)');
  if (!actionSrc.includes('.avatar-unbind { position:absolute; top:2px; right:2px; width:14px; height:14px;')) throw new Error('IQ: the character Unbind button must stay a small 14px corner button (v527)');
  // v527: the character delete button is hidden by default, shows on
  // card hover or selection, says "delete", and has no border/padding.
  if (!actionSrc.includes('.avatar-del { width:44px; padding:0; font:600 11px Roboto, sans-serif; color:#ff6b6b; background:none; border:none;')) throw new Error('IQ: the character delete button must have no border and no padding (v527)');
  if (!actionSrc.includes('.player .avatar-del { visibility:hidden; }')) throw new Error('IQ: the character delete button must be hidden by default (v527)');
  if (!actionSrc.includes('.player.selected .avatar-del, .player:hover .avatar-del { visibility:visible; }')) throw new Error('IQ: the character delete button must show on card hover or selection (v527)');
  if (!actionSrc.includes('>delete</button>')) throw new Error('IQ: the character delete button must say "delete" (v527)');
  if (actionSrc.includes('>Удалить</button>')) throw new Error('IQ: the old "Удалить" delete text must be gone (v527)');
  // v515: a token hidden by the DM (its scene item has visible ===
  // false) is not shown in the roster to anyone except the GM. The
  // filter is for rendering only — the panel and the order keep the
  // full entries, and the drag commit re-inserts the hidden keys.
  if (!actionSrc.includes("const visibleEntries = entries.filter(e => {")) throw new Error('IQ: the roster must filter hidden tokens for rendering (v515)');
  if (!actionSrc.includes("if (myRole === 'GM') return true;") || !actionSrc.includes("if (!sceneItemsLoaded) return true;")) throw new Error('IQ: the GM must see everything, and a failed scene fetch must not filter (v515)');
  if (!actionSrc.includes("return it.visible !== false;")) throw new Error('IQ: a hidden token (visible === false) must be skipped for non-GM users (v515)');
  if (!actionSrc.includes("lastFullOrder = entries.map(e => e.key);")) throw new Error('IQ: the full order must be kept for the drag commit (v515)');
  if (!actionSrc.includes("renderEncPanel(enc, entries);")) throw new Error('IQ: the panel must still get the full entries, so Start/Save keep hidden tokens (v515)');
  if (!actionSrc.includes("visibleEntries.map(cardHtml).join('')") || !actionSrc.includes("visibleEntries.filter(p => !fin.has(p.key))")) throw new Error('IQ: the cards must render from the filtered entries (v515)');
  if (!actionSrc.includes("function mergeHiddenKeys(domKeysList){") || !actionSrc.includes("const keys = mergeHiddenKeys(dom);")) throw new Error('IQ: the drag commit must re-insert hidden keys (v515)');
  if (!actionSrc.includes("const hiddenFin = (curEnc.finished || []).filter(k => lastFullOrder.includes(k) && !dom.includes(k));")) throw new Error('IQ: the drag commit must keep hidden finished tokens finished (v515)');
  // v434: the action popover is the party roster — one card per player from
  // room metadata, with the full stat list; the sync payload carries it.
  // v488: the popover is wider — 360px (was 300). v514: back to
  // 300px. The height stays 720 (the pre-JS fallback).
  if (obrManifest.action.width !== 300 || obrManifest.action.height !== 720) throw new Error('IQ: the roster popover must be 300x720 now (v488, v514)');
  if (!actionSrc.includes('OBR.room.onMetadataChange') || !actionSrc.includes('OBR_META_PREFIX')) throw new Error('IQ: the roster must render live from room metadata (v434)');
  // v436/v451: roster rows in the requested order — HP | Overshield |
  // Structure, then Heat | Reactor Stress, then Evasion | E-Def | Armor
  // v459: the stats are two rows, one per stat — HP | current/max |
  // v503: the stat grid is gone — a character card is two lines
  // (name + one stats/statuses line). Structure and Stress show as
  // "4 🛡️" / "2 ☢️" in a .stat-line; HP, Heat, Evasion and E-Def
  // live in Owl Trackers now, not the roster. Tokens show no stats
  // at all. The old HP/Heat/Evasion/E-Def labels must be gone from
  // the render code. (The class names still appear in comments, so
  // the check is for the CSS rules and the rendered HTML.)
  if (actionSrc.includes('.stat-grid {') || actionSrc.includes('class="stat-grid"') || actionSrc.includes('.sg-label {') || actionSrc.includes('.sg-value {') || actionSrc.includes('.sg-icons {') || actionSrc.includes('.sg-ev {') || actionSrc.includes('.sg-ed {')) throw new Error('IQ: the roster stat grid must be gone (v503)');
  if (actionSrc.includes('>HP<') || actionSrc.includes('>Heat<') || actionSrc.includes('>Evasion:<') || actionSrc.includes('>E-Def:<') || actionSrc.includes('>Structure<') || actionSrc.includes('>Reactor Stress<')) throw new Error('IQ: the HP / Heat / Evasion / E-Def labels must be gone from the roster (v503)');
  if (!actionSrc.includes('stat-line') || !actionSrc.includes("🛡️") || !actionSrc.includes("☢️")) throw new Error('IQ: the roster needs a stat-line with Structure 🛡️ and Stress ☢️ (v503)');
  if (!actionSrc.includes("numOrDash(d.structure)") || !actionSrc.includes("numOrDash(d.stress)")) throw new Error('IQ: the stat-line must show Structure and Stress counts (v503)');
  // v503: the status badges live in the stat-line now (same line as
  // the stats), not at the bottom of the card — and shortened: icon
  // only, or the first letter when there is no icon. v514: the full
  // name is NO LONGER in the DOM — it lives in the custom tooltip
  // (data-status on the badge); the first-letter fallback stays.
  if (!actionSrc.includes('statusBadges') || !actionSrc.includes("'Lock On'") || !actionSrc.includes('stat-line')) throw new Error('IQ: the roster needs English status badges in the stat-line (v436, v503)');
  if (!actionSrc.includes('badge-letter')) throw new Error('IQ: the badges need a first-letter fallback (v503)');
  if (actionSrc.includes('.player.selected .badge-name { display:inline; }') || actionSrc.includes('.player.selected .badge-letter { display:none; }')) throw new Error('IQ: a selected card must NOT show the full status names anymore — they live in the tooltip (v514 supersedes v503)');
  // v505: Danger Zone is NOT drawn in the roster at all (the v504
  // "draw it first" rule is superseded) — the filter removes it
  // before the badges are built, and the heat value shimmers with
  // the Danger Zone colors instead.
  if (actionSrc.includes("['Danger Zone', ...list.filter")) throw new Error('IQ: Danger Zone must not be drawn first anymore (v505)');
  if (!actionSrc.includes("list.filter(s => s !== 'Danger Zone')")) throw new Error('IQ: Danger Zone must be filtered out of the roster badges (v505)');
  // v505: the name line is shared by characters and tokens now
  // (renamed from token-line); character cards put their statuses
  // in it, and the stats line below is HP / Structure / dot /
  // Heat / Stress. Values of 2 or less draw red; heat at half of
  // capacity or more shimmers (dzGlow).
  if (!actionSrc.includes('.name-line { display:flex;')) throw new Error('IQ: the name line must be shared by characters and tokens (v505)');
  if (actionSrc.includes('token-line')) throw new Error('IQ: token-line must be renamed to name-line (v505)');
  if (!actionSrc.includes("numOrDash(d.hp) + ICO_HEART") || !actionSrc.includes("numOrDash(d.heat) + ICO_THERMO")) throw new Error('IQ: the stats line needs HP and Heat with SVG icons (v505, v506)');
  // v506: white SVG icons (currentColor) instead of the colored
  // emojis — the card had too many colors. The icon follows the
  // number's color (red when low, shimmering when hot).
  if (!actionSrc.includes('.st-ico { width:13px; height:13px;')) throw new Error('IQ: the stat icons need the st-ico class (v506)');
  if (!actionSrc.includes('ICO_HEART') || !actionSrc.includes('ICO_SHIELD') || !actionSrc.includes('ICO_THERMO') || !actionSrc.includes('ICO_RAD')) throw new Error('IQ: the stats need four white SVG icons (v506)');
  if (!actionSrc.includes('fill="currentColor"')) throw new Error('IQ: the stat icons must use currentColor so they follow the number color (v506)');
  if (actionSrc.includes("numOrDash(d.hp) + ' ❤️") || actionSrc.includes("numOrDash(d.stress) + ' ☢️")) throw new Error('IQ: the colored emojis must be gone from the stats line (v506)');
  if (!actionSrc.includes('<span class="st-sep">•</span>')) throw new Error('IQ: the stats line needs a dot separator (v505)');
  if (!actionSrc.includes('.st-low { color:#ff6b6b; }')) throw new Error('IQ: low values (2 or less) must draw red (v505)');
  if (!actionSrc.includes("d.heat * 2 >= heatMax") || !actionSrc.includes("' dz'")) throw new Error('IQ: heat at half capacity or more must shimmer (v505)');
  // v464: the badges show the same SVG glyph as the map marker (the
  // Lancer statuses extension's icon) and a tooltip with the Russian
  // description — so the marker matches the roster entry.
  // v467: the badge icon is 16px and nudged 1px up, the badge itself
  // keeps its height (same padding and font size — the transform moves
  // the icon visually without touching the layout). v503: the icon
  // has no right margin until the name appears (selected card).
  // v510: the badge is a flex circle now, so the icon is centered
  // by flex — the translateY nudge is gone. v514: there is no name
  // in the badge anymore (it lives in the tooltip), so the gap rule
  // is gone too.
  if (!actionSrc.includes('.badge-ico { width:12px; height:12px; }')) throw new Error('IQ: the badge icon must be 12px (v467, v503, v510, v518: badge is 18px now)');
  if (!actionSrc.includes('.badge { border:1px solid; border-radius:50%; width:18px; height:18px;')) throw new Error('IQ: the badge must be a circle (v467, v503, v510, v517: no background, v518: 18px)');
  if (actionSrc.includes('.player.selected .badge-ico { margin-right:4px; }')) throw new Error('IQ: the badge icon gap rule must be gone — no name in the badge anymore (v514)');
  // v466: the glyph is inlined (no external img, no black disc) and
  // drawn in currentColor — the badge's own status color, no background.
  // v514: the Russian tooltip is custom now (showBadgeTip from STATUS_RU),
  // not a native title attribute.
  if (!actionSrc.includes('STATUS_GLYPH') || !actionSrc.includes('currentColor') || !actionSrc.includes('glyph-lock-on') || actionSrc.includes('<img class="badge-ico"') || !actionSrc.includes('badge-ico') || !actionSrc.includes('STATUS_RU') || !actionSrc.includes('showBadgeTip') || !actionSrc.includes("info.ru") || !actionSrc.includes("info.d")) throw new Error('IQ: the roster badges must show the status glyph in the badge color with no background, and a Russian tooltip (v466, v514)');
// v465: the roster card is transparent now (no border, no background —
// the native Owlbear background shows through the whole card), the
// name has no bottom margin. v503: the compact row and the stat grid
// are gone — the card is name + one stat-line, and the avatar is 44px
// (sized for two lines). The old values are deleted, not commented out.
if (!actionSrc.includes('.player { border-radius:0; padding:5px 10px; padding-right:0; padding-left:6px; margin-bottom:5px; }')) throw new Error('IQ: the roster card must have no border and no background (v465), padding 0 right / 6px left since v534');
if (actionSrc.includes('.player-name { font-weight:700; margin-bottom:')) throw new Error('IQ: the roster name must have no bottom margin (v465)');
if (actionSrc.includes('.row:last-child') || actionSrc.includes('function row(') || actionSrc.includes('function numStat(')) throw new Error('IQ: the compact row helpers must be gone (v503)');
if (!actionSrc.includes('.avatar { width:44px; height:44px;')) throw new Error('IQ: the avatar must be 44px, sized for two lines (v503)');
if (!actionSrc.includes('.stat-line { display:flex; flex-wrap:wrap;')) throw new Error('IQ: the stat-line must wrap when there are many statuses (v503)');
  if (!actionSrc.includes("'Lock On': { ru:") || !actionSrc.includes("'Burn': { ru:") || !actionSrc.includes('Захват цели') || !actionSrc.includes('Горение')) throw new Error('IQ: the roster must carry the Russian status names and descriptions (v464)');
  // v451: Danger Zone is a shimmering tag at the bottom now (badge dz),
  // not inline text after Reactor Stress — but the dzGlow animation stays.
  if (actionSrc.includes('dzText') || !actionSrc.includes('@keyframes dzGlow') || !actionSrc.includes('#ffd43b')) throw new Error('IQ: Danger Zone must be a shimmering badge, not inline text (v451)');
  if (!syncSrc.includes('pilotHp:') || !syncSrc.includes('heat: get(') || !syncSrc.includes('stress: get(') || !syncSrc.includes('evasion: get(') || !syncSrc.includes('edefense: get(') || !syncSrc.includes('armor: get(') || !syncSrc.includes('maxStructure:')) throw new Error('IQ: the roster payload needs pilot HP, heat, stress, evasion, edefense, armor, max structure (v434)');
  // v435: cross-device sync — the loop guard must use a per-tab writer
  // token, not the player id (the id is shared by all devices of one
  // player, so the old guard made devices ignore each other); on open
  // the newer side wins by timestamp; reverse sync is combat trackers
  // only, never derived stats.
  if (syncSrc.includes('data.updatedBy === me')) throw new Error('IQ: the loop guard must use the writer token, not the player id (v435)');
  if (!syncSrc.includes('writer: myWriter') || !syncSrc.includes('data.writer === myWriter')) throw new Error('IQ: the sync needs a per-tab writer token (v435)');
  if (!syncSrc.includes('getMetadata()') || !syncSrc.includes('lancer-tracker/updatedAt')) throw new Error('IQ: on open the tracker must pull newer room state by timestamp (v435)');
  if (!html.includes('lancer-tracker/updatedAt')) throw new Error('IQ: save() must stamp the mutation timestamp (v435)');
  if (/set\('mech\.(evasion|edef|armor)'/.test(syncSrc)) throw new Error('IQ: reverse sync must not overwrite derived stats (v435)');
  if (!syncSrc.includes("set('mech.hp'") || !syncSrc.includes("set('pilot.hp'") || !syncSrc.includes("set('mech.stress'") || !syncSrc.includes("set('mech.heat'")) throw new Error('IQ: reverse sync must apply the combat trackers (v435)');
  // v437: Drive conflicts resolve last-writer-wins by modification time —
  // no prompt ever. The conflict dialog and its functions must be gone.
  if (html.includes('askDriveConflict') || html.includes('driveConflictDlg') || html.includes('resolveDriveConflict')) throw new Error('IQ: the Drive conflict prompt must be gone (v437)');
  if (!html.includes('localTime<remoteTime') || !html.includes('useRemoteConflictVersion(snapshot,fileId)') || !html.includes('baseTime+1')) throw new Error('IQ: Drive conflicts must resolve last-writer-wins by time (v437)');
  // v437: the roster payload carries the pilot callsign.
  if (!syncSrc.includes('callsign:')) throw new Error('IQ: the roster payload needs the pilot callsign (v437)');
  // v452: the roster shows the callsign only — no pilot name, no mech.
  if (!actionSrc.includes('d.callsign') || actionSrc.includes('<span>— ')) throw new Error('IQ: the roster must show the callsign only, no mech name (v451)');
  // v452 (superseded in v502): the bottom "Открыть трекер" button is
  // gone entirely — the tracker opens from the list-icon button in
  // the panel now. The "tracker opens full screen" hint is gone too.
  // v452: the popover height fits the content — no fixed/minimum height,
  // so the roster tab can stay open on the scene without getting in the way.
  // (v501: the height is summed from the parts — roster.scrollHeight
  // plus header, message and button — because the body is a flex
  // column now and body.scrollHeight no longer includes the roster's
  // overflow content.)
  if (!actionSrc.includes('OBR.action.setHeight') || !actionSrc.includes('roster.scrollHeight') || !actionSrc.includes('function fitHeight')) throw new Error('IQ: the roster popover must fit its height to the content (v462, v501)');
  // v463: no own background on the popover — the native Owlbear
  // background shows through, like the other extensions.
  if (actionSrc.includes('body { margin:0; background:')) throw new Error('IQ: the roster popover must not set its own background (v463)');
  // v453: the three trackers have fixed colors — the Owl Trackers
  // palette indices; existing trackers are recolored on every push,
  // not just when created. (The exact values are pinned by v454.)
  if (!syncSrc.includes('const OT_COLOR = {') || !syncSrc.includes('color: OT_COLOR[k]')) throw new Error('IQ: the Owl Trackers must have fixed colors, recolored on every push (v453)');
  // v454: the trackers are always ordered Evasion, E-Def, Armor,
  // Sensors, HP, Structure, Overshield, Heat, Stress (v537).
  if (!syncSrc.includes('const reordered =')) throw new Error('IQ: the trackers must be ordered Evasion, E-Def, Armor, Sensors, HP, Structure, Overshield, Heat, Stress (v454, v503, v531, v532, v537)');
  // v455: HP is emerald (6), not red; Overshield is back, but its map
  // display (showOnMap) turns off at zero instead of deleting it.
  // v503: Evasion cyan (7), E-Def was pink (1), and neither ever
  // shows on the map. v532: E-Def is cyan (7) like Evasion, Structure
  // emerald (6) like HP, Stress orange (3) like Heat.
  if (!syncSrc.includes('const OT_COLOR = { hp: 6, heat: 3, overshield: 8, structure: 6, stress: 3, evasion: 7, edefense: 7, armor: 7, sensors: 7 }')) throw new Error('IQ: HP must be emerald (6), Heat orange (3), Overshield blue (8), Structure emerald (6), Stress orange (3), Evasion, E-Def, Armor and Sensors cyan (7) (v455, v503, v531, v532, v537)');
  if (!syncSrc.includes('showOnMap:') || !syncSrc.includes('vals.overshield > 0')) throw new Error('IQ: Overshield must hide from the map at zero via showOnMap, not be deleted (v455)');
  if (!syncSrc.includes("otShowOnMap") || !syncSrc.includes("'evasion': 'evasion'") || !syncSrc.includes("'e-def': 'edefense'")) throw new Error('IQ: Evasion and E-Def must be Owl Trackers that never show on the map (v503)');
  if (!syncSrc.includes("evasion: get('mech.evasion')") || !syncSrc.includes("edefense: get('mech.edef')")) throw new Error('IQ: the sync must push Evasion and E-Def values (v503)');
  if (!syncSrc.includes("armor: Math.max(0, Math.floor(get('mech.armor')") || !syncSrc.includes("sensors: Math.max(0, Math.floor(get('mech.sensors')")) throw new Error('IQ: the sheet token values must include Armor and Sensors (v537)');
  if (!syncSrc.includes("'evasion', 'edefense'") && !syncSrc.includes("'hp', 'heat', 'overshield', 'evasion', 'edefense'")) throw new Error('IQ: the tracker order must include Evasion and E-Def (v503)');
  // v438: token avatars (fixed 72x72, binding in room metadata), frameless
  // stats separated by dots, Overshield only when present.
  if (!actionSrc.includes('ASSIGN SELECTED TOKEN') || !actionSrc.includes('OBR.player.getSelection') || !actionSrc.includes('lancer-tracker/bind/') || !actionSrc.includes('class="avatar"')) throw new Error('IQ: the roster needs token avatars with a bind placeholder (v438)');
  if (actionSrc.includes('.stat { background:')) throw new Error('IQ: the roster stats must be frameless (v438)');
  // v468/v470/v471 (superseded in v503): Evasion and E-Def are gone
  // from the roster entirely — they live in Owl Trackers now (hidden
  // on the map). Overshield is gone from the roster too (its blue
  // counter stays on the map via Owl Trackers). The stat grid, its
  // third row and the v470 spacing are all gone with it.
  if (actionSrc.includes('d.overshield > 0') || actionSrc.includes("numStat('Overshield'")) throw new Error('IQ: Overshield must be gone from the roster (v503)');
  if (actionSrc.includes('>Evasion:<') || actionSrc.includes('>E-Def:<')) throw new Error('IQ: Evasion and E-Def must be gone from the roster (v503)');
  // v439: the avatar is a button that unbinds the token.
  if (!actionSrc.includes('data-unbind') || !actionSrc.includes("tokenId: '', tokenName: ''")) throw new Error('IQ: the roster avatar must unbind on click (v439)');
  // v440: the roster is opt-in — the tracker publishes only while the
  // "Показывать меня в ростере" toggle is on; a hidden stub hides the entry.
  if (!html.includes('obrRosterToggle') || !html.includes('Показывать меня в ростере')) throw new Error('IQ: the OBR block needs the roster opt-in toggle (v440)');
  if (!syncSrc.includes('lancer-tracker/rosterOptIn') || !syncSrc.includes('if (!rosterOptIn) return') || !syncSrc.includes('visible: false') || !syncSrc.includes('visible: true')) throw new Error('IQ: the sync must gate publishing on the roster toggle (v440)');
  if (!syncSrc.includes('Алёша Попович') || !syncSrc.includes('isRealRosterEntry')) throw new Error('IQ: first-open migration must keep real characters and hide the blank phantom (v440)');
  if (!actionSrc.includes('d.visible !== false')) throw new Error('IQ: the roster must skip hidden entries (v440)');
  // v456: only the GM binds/unbinds tokens and removes players — the
  // role comes from OBR.player.getRole(); the delete button hides the
  // card with a hidden stub on the room key.
  if (!actionSrc.includes('OBR.player.getRole') || !actionSrc.includes("myRole !== 'GM'") || !actionSrc.includes('data-del') || !actionSrc.includes('{ visible: false }')) throw new Error('IQ: only the GM may bind tokens or remove players from the roster (v456)');
  // v472: the GM's delete button only shows when no token is bound —
  // to delete a card the GM must unbind the token first (click the
  // avatar), then the delete button appears under the ASSIGN placeholder.
  if (!actionSrc.includes('isGM && !found') || !actionSrc.includes('avatar-del')) throw new Error('IQ: the delete button must only show to the GM when no token is bound (v472)');
  // v475: unbinding is the GM-only × in the avatar's corner — the
  // avatar itself selects the bound token on the map.
  if (!actionSrc.includes('data-select-token') || !actionSrc.includes('OBR.player.select')) throw new Error('IQ: clicking the avatar must select the bound token (v475)');
  if (!actionSrc.includes('avatar-unbind') || !actionSrc.includes('data-unbind')) throw new Error('IQ: unbinding must be the GM-only × on the avatar (v475)');
  if (actionSrc.includes('avatar-btn::after')) throw new Error('IQ: the unbind cross must be a real button, not a pseudo-element on the avatar (v475)');
  if (!actionSrc.includes('tokenId: binding.tokenId')) throw new Error('IQ: tokenImageFor must return the token id so the avatar can select it (v475)');
  // v477: initiative drag-and-drop — a handle on the right of every
  // roster card reorders the shared activation order in room metadata.
  if (!actionSrc.includes('INIT_ORDER_KEY') || !actionSrc.includes('lancer-tracker/initiative/order')) throw new Error('IQ: the initiative order must live in room metadata (v477)');
  if (!actionSrc.includes('drag-handle')) throw new Error('IQ: every roster card needs a drag handle (v477)');
  if (!actionSrc.includes("addEventListener('pointerdown'") || !actionSrc.includes("addEventListener('pointermove'") || !actionSrc.includes("addEventListener('pointerup'")) throw new Error('IQ: the roster must support pointer-events drag reordering (v482)');
  if (!actionSrc.includes('initOrder.indexOf') || !actionSrc.includes('data-key')) throw new Error('IQ: the roster must sort by the initiative order (v477)');
  // v478: the roster popover stays open when the tracker opens
  // windowed (the initiative must stay visible); it only closes for
  // fullscreen. The local scripts carry the tracker version in their
  // URL so a new version loads at once. v503: the refresh button is
  // gone (it did not work the way the user wanted), so there is no
  // cache-buster reload anymore.
  if ((actionSrc.match(/OBR\.action\.close\(\)/g) || []).length !== 1) throw new Error('IQ: the roster must close only for the fullscreen tracker (v478)');
  if (html.includes("location.href=location.pathname+'?v='+Date.now()")) throw new Error('IQ: the cache-buster reload must be gone with the refresh button (v503)');
  if (!html.includes('db.js?v=') || !html.includes('pilot_gear_db.js?v=') || !html.includes('obr-sync.js?v=')) throw new Error('IQ: local scripts must be versioned so a refresh loads the new version (v478)');
  const scriptVers = [...html.matchAll(/\?v=(\d+)/g)].map(m => m[1]);
  if (!scriptVers.length || !scriptVers.every(v => v === footerVer[1])) throw new Error('IQ: the script versions must match the tracker version (v478)');
  // v479: the encounter panel (NOT IN INITIATIVE / ROUND N — everyone
  // can run it), the FINISHED THEIR TURN divider, and live-reorder
  // drag-and-drop with a FLIP transition (the amber drop line is
  // gone). End Encounter arms on first click (red END ENCOUNTER, 5s
  // to confirm) and is a square (stop) icon, not ">|".
  if (!actionSrc.includes('lancer-tracker/initiative/encounter') || !actionSrc.includes('encState')) throw new Error('IQ: the encounter state must live in room metadata (v479)');
  // v502: "NOT IN INITIATIVE" is gone — the panel shows nothing when
  // no encounter is active. ROUND N stays. (The phrase still appears
  // in comments; the check is for the rendered span.)
  if (actionSrc.includes('<span class="enc-text">NOT IN INITIATIVE</span>')) throw new Error('IQ: the NOT IN INITIATIVE text must be gone (v502)');
  if (!actionSrc.includes('ROUND ')) throw new Error('IQ: the encounter panel must show ROUND N (v479)');
  if (!actionSrc.includes('Start encounter') || !actionSrc.includes('Save order') || !actionSrc.includes('End round') || !actionSrc.includes('End encounter') || !actionSrc.includes('Keep the encounter')) throw new Error('IQ: the encounter buttons need their tooltips, sentence case (v479, v530)');
  // v530: no lowercase native tooltips left — the Next button says
  // "End round" (the user's word), not "Next round".
  if (actionSrc.includes('title="start encounter"') || actionSrc.includes('title="end encounter"') || actionSrc.includes('title="save order"') || actionSrc.includes('title="next round"') || actionSrc.includes('title="keep the encounter"')) throw new Error('IQ: no lowercase native tooltips must remain (v530)');
  if (!actionSrc.includes('FINISHED THEIR TURN:') || !actionSrc.includes('class="divider"')) throw new Error('IQ: the finished-turn divider must be in the roster (v479)');
  if (!actionSrc.includes('baseline') || !actionSrc.includes('finished')) throw new Error('IQ: the encounter must remember the baseline order and the finished set (v479)');
  // v483: End Encounter swaps the whole panel for an END
  // ENCOUNTER? confirm (YES / NO, no timer) instead of the old
  // two-step arm with a 5s timeout.
  if (!actionSrc.includes('END ENCOUNTER?') || !actionSrc.includes('end-yes') || !actionSrc.includes('end-no')) throw new Error('IQ: End Encounter must show an END ENCOUNTER? confirm with YES / NO (v483)');
  if (actionSrc.includes('5000') || actionSrc.includes('endArmTimer')) throw new Error('IQ: the End confirm must have no timer (v483)');
  // v520 supersedes v483: the YES / NO buttons have NO border
  // anymore — plain text buttons, not outlined ones.
  if (!actionSrc.includes('enc-confirm-btn') || actionSrc.includes('.enc-btn.enc-confirm-btn { width:auto; padding:0 12px; border:1px solid')) throw new Error('IQ: the YES / NO buttons must have no border now (v520 supersedes v483)');
  // v520: the panel button hover color is forced with !important.
  if (!actionSrc.includes('.enc-btn:hover { color:#ffb000 !important; }')) throw new Error('IQ: the panel button hover color must be forced with !important (v520)');
  if (actionSrc.includes('">|"')) throw new Error('IQ: the End button must be a square, not ">|" (v479)');
  // v480: Next Round is the proper skip-next icon (triangle + bar),
  // not the ">>" text.
  if (actionSrc.includes('&gt;&gt;')) throw new Error('IQ: Next Round must be the skip-next icon, not ">>" text (v480)');
  if (!actionSrc.includes('ENC_ICON_NEXT') || !actionSrc.includes('M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z')) throw new Error('IQ: Next Round must use the skip-next SVG icon (v480)');
  if (actionSrc.includes('drop-before') || actionSrc.includes('drop-after')) throw new Error('IQ: the amber drop line must be gone — the cards move live (v479)');
  if (!actionSrc.includes('translateY(')) throw new Error('IQ: the drag must FLIP-animate (v479)');
  if (!actionSrc.includes('align-self:stretch')) throw new Error('IQ: the drag handle must stretch the full card height (v479)');
  // v480: the divider slides with the cards (it is part of the FLIP)
  // and is no longer a drop target; the panel and buttons are flat
  // (no background, no border); the drop works anywhere in the
  // popover and dragend commits as a fallback so the card stays put.
  if (actionSrc.includes('drop-on') || actionSrc.includes('isOverDivider')) throw new Error('IQ: the divider must not be a special drop target anymore (v480)');
  if (!actionSrc.includes("querySelectorAll('.player, .divider')")) throw new Error('IQ: the FLIP must animate the divider too (v480)');
  if (actionSrc.includes('.enc-panel { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 10px; margin-bottom:8px; border:1px solid')) throw new Error('IQ: the encounter panel must be flat — no background, no border (v480)');
  if (!actionSrc.includes('.enc-btn { display:flex; align-items:center; justify-content:center; width:32px; height:28px; padding:0; background:none; border:0;')) throw new Error('IQ: the encounter buttons must be flat — no border (v480)');
  if (!actionSrc.includes("document.addEventListener('pointermove'") || !actionSrc.includes("document.addEventListener('pointerup'")) throw new Error('IQ: the drag must track the pointer anywhere (document-level pointermove/pointerup) (v482)');
  if (!actionSrc.includes('setPointerCapture') || !actionSrc.includes('dragOrigKeys')) throw new Error('IQ: the drag must capture the pointer so it tracks outside the popover, and commit only when the order moved (v482)');
  // v481: any map token can be added to the initiative as its own
  // card (red name, hardcoded stats, the × removes it, each token
  // only once, separate from the character cards). End Encounter and
  // Next Round are swapped (End before Next). The divider lines are
  // 2px and lighter so the line is unmistakable.
  if (!actionSrc.includes('lancer-tracker/initiative/tokens') || !actionSrc.includes('tokenEntries') || !actionSrc.includes("token:'")) throw new Error('IQ: the initiative tokens must live in room metadata (v481)');
  if (!actionSrc.includes('Add selected token(s)') || !actionSrc.includes('data-enc="add"') || !actionSrc.includes('addSelectedTokens')) throw new Error('IQ: the panel needs a "+" button to add the selected token(s) (v481, tooltip normal case since v529)');
  // v507: the save button and the "+" are swapped — in the active
  // panel (the ROUND N block), save sits before "+".
  const activePanel = actionSrc.slice(actionSrc.indexOf("ROUND ' + enc.round"));
  if (activePanel.indexOf('data-enc="save"') === -1 || activePanel.indexOf('addBtn') === -1 || activePanel.indexOf('data-enc="save"') > activePanel.indexOf('addBtn')) throw new Error('IQ: the save button must sit before the "+" button (v507)');
  // v508/v509: the token name red matches the red hexagonal frame
  // of the map token (sampled from the user's screenshot, ~#bc1e22)
  // v524 supersedes v508/v509: the token name is NOT red anymore —
  // tokens are told apart by size (28px avatar, one line), not color.
  if (actionSrc.includes('.player.is-token .player-name { color:')) throw new Error('IQ: the token name must not be red (v524 supersedes v508/v509)');
  // v510: the collapsed status tag is a circle (24px) — with the
  // icon it used to stretch into an oval. v514 supersedes the
  // second half: a selected card NO LONGER expands it back to a
  // pill — the badges stay circles forever, the name lives in the
  // custom tooltip.
  if (!actionSrc.includes('.badge { border:1px solid; border-radius:50%; width:18px; height:18px;')) throw new Error('IQ: the collapsed status tag must be a circle (v510, v517: no background, v518: 18px)');
  if (actionSrc.includes('.player.selected .badge { width:auto; height:auto; padding:2px 8px; border-radius:20px; }')) throw new Error('IQ: a selected card must NOT expand the tag to a pill anymore (v514 supersedes v510)');
  // v511: token cards center the row vertically — with flex-start
  // the one-line name sat at the top, not centered with the 28px
  // avatar. Character cards stay flex-start.
  if (!actionSrc.includes('.player.is-token .player-main { align-items:center; }')) throw new Error('IQ: token cards must center the row vertically (v511)');
  if (!actionSrc.includes('.player-main { display:flex; gap:6px; align-items:flex-start; }')) throw new Error('IQ: character cards must stay top-aligned (v511, row gap 6px since v534)');
  // v512: the live drag FLIPs at 180ms (its own inline transition),
  // the re-render FLIP keeps the CSS 360ms.
  if (!actionSrc.includes("card.style.transition = 'transform 180ms ease';")) throw new Error('IQ: the live drag must animate at 180ms (v512)');
  if (!actionSrc.includes('.player { transition:transform 360ms ease; }')) throw new Error('IQ: the shared move transition must stay 360ms (v512)');
  // flipKeyed must still clear the inline transition (so a drag's
  // 180ms never leaks into a re-render FLIP).
  if (!actionSrc.includes("card.style.transition = '';")) throw new Error('IQ: flipKeyed must clear the inline transition (v512)');
  if (actionSrc.includes('Этот токен уже в инициативе')) throw new Error('IQ: adding an already-added token must stay silent, no message (v482)');
  // v482: the selectBtn null crash — a character with no bound
  // token used to read found.url in the else branch, which threw a
  // TypeError and aborted the whole render, so the divider and the
  // token cards never appeared. The null case must return ''.
  // The render generation aborts a stale render after the await so
  // it cannot overwrite a newer one. HTML5 DnD is gone entirely
  // (no draggable, dragstart, dragover, drop, setDragImage) — the
  // drag is pointer events with capture, and the cursor is a steady
  // CSS "grabbing" while dragging.
  if (!actionSrc.includes("found ? '<img class=\"avatar\" src=\"' + esc(found.url) + '\" alt=\"\">' : ''")) throw new Error('IQ: selectBtn must not read found.url when no token is bound (v482)');
  if (!actionSrc.includes('renderGen')) throw new Error('IQ: the render must carry a generation so a stale render cannot overwrite a newer one (v482)');
  if (actionSrc.includes('draggable="') || actionSrc.includes("addEventListener('dragstart'") || actionSrc.includes("addEventListener('dragover'") || actionSrc.includes("addEventListener('drop'") || actionSrc.includes('setDragImage')) throw new Error('IQ: HTML5 drag-and-drop must be gone — the drag is pointer events now (v482)');
  if (!actionSrc.includes('roster-dragging') || !actionSrc.includes('cursor:grabbing')) throw new Error('IQ: the drag cursor must be a steady CSS grabbing, never the native DnD cursor (v482)');
  // v484: the release must not flash the card back to the old
  // place. endDrag only cleans up — no re-render from a getMetadata
  // racing the setMetadata. The catch-up re-render runs after the
  // write lands (chained on the commit promise).
  if (!actionSrc.includes('return OBR.room.setMetadata(update)')) throw new Error('IQ: commitDragOrder must return the write promise so the catch-up can wait for it (v484)');
  if (!actionSrc.includes('.then(() => OBR.room.getMetadata())')) throw new Error('IQ: the drag catch-up must run after the write lands, not before (v484)');
  // v485: no body padding (it wasted space). (The v485 rule that the
  // "Открыть трекер" button carries side margins so its border never
  // touches the window edges was superseded in v498 — the user asked
  // for the button to take the full width instead.)
  if (!actionSrc.includes('body { margin:0; color:#e8ecf1; font:15px/1.4 Roboto, sans-serif; box-sizing:border-box; display:flex; flex-direction:column; height:100vh; overflow:hidden; }')) throw new Error('IQ: the body must have no padding and be a flex column (v485, v501)');
  // v486: no hints in the roster — the "select a token first" and
  // "not a token" messages are gone (silent returns instead), and so
  // is the "player removed" confirmation. Genuine errors still show.
  if (actionSrc.includes('Сначала выбери токен')) throw new Error('IQ: the "select a token first" hint must be gone (v486)');
  if (actionSrc.includes('Выбранное — не токен')) throw new Error('IQ: the "not a token" hint must be gone (v486)');
  if (actionSrc.includes('Игрок убран из ростера')) throw new Error('IQ: the "player removed" confirmation must be gone (v486)');
  if (!actionSrc.includes('Не удалось добавить токен') || !actionSrc.includes('Не удалось привязать токен')) throw new Error('IQ: genuine errors must still show (v486)');
  // v487: a card crossing the divider changes the finished set even
  // when the player order does not change — the release must commit
  // when either the order or the finished set moved, or the crossing
  // silently rolls back.
  if (!actionSrc.includes('dragOrigFinished') || !actionSrc.includes('finChanged')) throw new Error('IQ: the drag must remember the finished set and commit when it moved (v487)');
  if (!actionSrc.includes('.drag-handle:hover { color:#ffb000;')) throw new Error('IQ: the drag handle must highlight amber on hover, like the panel buttons (v487)');
  // v534: the drag handle is wider so it is easy to find by touch —
  // 24px wide plus 8px padding on each side (40px hit area, was
  // 12px). The width comes out of the card: the row gap is 6px
  // (was 10px), the card padding is 6px left / 0 right, the
  // right-side group gap is 2px (was 8px) — the card stays the
  // same width. The grip dots are bigger too.
  if (!actionSrc.includes('.drag-handle { flex:0 0 24px; align-self:stretch; display:flex; align-items:center; justify-content:center; cursor:grab; color:#9aa7b5; touch-action:none; padding:0 8px; }')) throw new Error('IQ: the drag handle must be 24px wide with 8px padding each side (v534)');
  if (!actionSrc.includes('.card-right { flex:0 0 auto; align-self:stretch; display:flex; gap:2px; }')) throw new Error('IQ: the right-side group gap must be 2px (v534)');
  if (!actionSrc.includes('viewBox="0 0 12 20"')) throw new Error('IQ: the grip dots must be bigger (v534)');
  // v488: token cards whose scene token is gone (deleted from the
  // scene, or left behind on a scene change) are pruned from the
  // roster — but only on a successful scene-items fetch, never on
  // a failed one, and character cards are never touched.
  if (!actionSrc.includes('sceneItemsLoaded')) throw new Error('IQ: the token pruning must only run on a successful scene-items fetch (v488)');
  if (!actionSrc.includes('cachedItems[t.id]')) throw new Error('IQ: the pruning must check each token against the current scene items (v488)');
  if (!actionSrc.includes('goneKeys')) throw new Error('IQ: pruned tokens must be dropped from the order, baseline and finished set too (v488)');
  // v489: the token card's name comes from the text ON the token
  // (the label), not from the token item's name, and it updates when
  // the label changes (derived at render time from the fresh scene
  // items). The avatar click pans the viewport to centre the token.
  // Selected tokens get a yellow card background; the avatar image
  // itself is transparent. A selected pending card in an active
  // encounter gets the ACTIVATE power button right of the drag
  // handle, which drops it to the top of the finished section.
  if (!actionSrc.includes('tokenDisplayName')) throw new Error('IQ: the token name must come from the text on the token (v489)');
  if (!actionSrc.includes('textContentToString')) throw new Error('IQ: the label must be read from the token text content, plain or rich (v489)');
  if (!actionSrc.includes('cachedTokenTexts')) throw new Error('IQ: an attached TEXT label must also be read as the token name (v489)');
  if (!actionSrc.includes('panToToken')) throw new Error('IQ: the avatar click must pan the viewport to the token (v489)');
  if (!actionSrc.includes('getItemBounds')) throw new Error('IQ: the pan must centre on the token bounds (v489)');
  if (!actionSrc.includes('scale: viewportScale')) throw new Error('IQ: the pan must keep the current zoom (v489)');
  if (!actionSrc.includes('.player.selected { background-color:color-mix(in srgb, rgb(187, 153, 255) 20%, transparent 80%);')) throw new Error('IQ: a selected token card must get the purple tint (v493)');
  if (!actionSrc.includes('.player { border-radius:0;')) throw new Error('IQ: the cards must be square, no rounded corners (v493)');
  // v493: the move animation is slower now (360ms, was 180ms —
  // about 2x). (The v493 pan diagnostics — the #panDebug line and
  // the [lancer-pan] console log — were removed in v498 at the
  // user's word: the pan works now, the logs are just clutter.)
  if (!actionSrc.includes('.player { transition:transform 360ms ease; }')) throw new Error('IQ: the move animation must be slower (360ms, v493)');
  if (actionSrc.includes('panDebug') || actionSrc.includes('[lancer-pan]')) throw new Error('IQ: the pan diagnostics must be gone (v498)');
  // v498 (superseded in v502): the bottom "Открыть трекер" button is
  // gone entirely — the tracker opens from the list-icon button in
  // the panel now.
  if (actionSrc.includes('id="openBtn"') || actionSrc.includes('#openBtn')) throw new Error('IQ: the bottom open-tracker button must be gone (v502)');
  // v502: the OPEN TRACKER button is a list icon in the panel, first
  // in the buttons group, shown both with and without an encounter.
  if (!actionSrc.includes('ENC_ICON_LIST')) throw new Error('IQ: the panel needs a list icon for OPEN TRACKER (v502)');
  // v503: the icon is a clipboard (outline + clip on top + three
  // lines, bottom one shorter) — the user's screenshot — not the
  // plain three-line list.
  if (!actionSrc.includes('<rect x="8" y="2" width="8" height="4"') || !actionSrc.includes('M9 19h4')) throw new Error('IQ: the OPEN TRACKER icon must be a clipboard (v503)');
  if (!actionSrc.includes("title=\"Open tracker\"")) throw new Error('IQ: the OPEN TRACKER button needs its tooltip (v502, normal case since v529)');
  if (!actionSrc.includes("act === 'open'")) throw new Error('IQ: the panel OPEN TRACKER button must open the tracker (v502)');
  // v499 (superseded in v501): the sticky encounter panel with a
  // solid background is gone — Pretty Sordid keeps its header
  // transparent by putting it OUTSIDE the scroll container, so the
  // popover is a flex column now (header above, roster its own
  // scroll container below) and the header needs no background.
  if (actionSrc.includes('position:sticky')) throw new Error('IQ: the encounter panel must not be sticky anymore (v501)');
  if (!actionSrc.includes('display:flex; flex-direction:column; height:100vh; overflow:hidden;')) throw new Error('IQ: the popover body must be a flex column with its own height (v501)');
  if (!actionSrc.includes('#roster { flex:1 1 auto; overflow-y:auto; min-height:0; }')) throw new Error('IQ: the roster must be its own scroll container (v501)');
  if (!actionSrc.includes('roster.scrollHeight')) throw new Error('IQ: the popover height must be summed from the parts, since body.scrollHeight no longer includes the roster overflow (v501)');
  // v501: no arrow buttons at the ends of the scrollbar — superseded
  // by v535 in the popover (no scrollbar at all there); the main
  // tracker still has no arrow buttons.
  if (!html.includes('::-webkit-scrollbar-button { display:none; }')) throw new Error('IQ: the main tracker scrollbar must have no arrow buttons either (v501)');
  // v501: the panel row keeps symmetric padding and no bottom margin
  // — the gap to the roster lives on #encPanel, so the content sits
  // centred instead of pushed up by a big bottom gap.
  if (!actionSrc.includes('.enc-panel { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 10px; margin-bottom:0; }')) throw new Error('IQ: the encounter panel row must have symmetric padding and no bottom margin (v501)');
  if (!actionSrc.includes('#encPanel { flex:0 0 auto; margin-bottom:4px; }')) throw new Error('IQ: the gap below the encounter panel must be small (4px, v501)');
  // v500: the ACTIVATE button must appear the instant a card is
  // clicked, together with the highlight — so it is rendered on
  // every pending card in an active encounter and hidden by CSS
  // unless the card is selected, instead of only existing after the
  // debounced re-render.
  if (!actionSrc.includes('.player.selected .activate-btn, .player:hover .activate-btn { visibility:visible; }')) throw new Error('IQ: the ACTIVATE button must show when its card is selected (v500, v516: also on hover, with visibility instead of display)');
  if (!actionSrc.includes("const activateBtn = (key) => (enc.active && !finSet.has(key))")) throw new Error('IQ: the ACTIVATE button must be rendered on every pending card, not just the selected one (v500)');
  // v494: the pan, done the way Pretty Sordid Initiative does it
  // (focusItem) — the viewport position is a screen-space offset,
  // not the token's world centre. The token centre goes through
  // transformPoint, minus the screen centre, inverseTransformPoint,
  // then times -scale.
  if (!actionSrc.includes('transformPoint(bounds.center)')) throw new Error('IQ: the pan must convert the token centre to screen-space (v494)');
  if (!actionSrc.includes('inverseTransformPoint(absoluteCenter)')) throw new Error('IQ: the pan must convert the screen offset back to world-space (v494)');
  if (!actionSrc.includes('relativeCenter.x * -viewportScale')) throw new Error('IQ: the pan must invert and scale the world offset into a viewport position (v494)');
  if (!actionSrc.includes('animateTo({ scale: viewportScale, position: viewportPosition })')) throw new Error('IQ: the pan must animateTo the computed viewport position at the current scale (v494)');
  // v495: clicking ANYWHERE on the card selects it (the text, the
  // stats, the empty space), not just the avatar. The card carries
  // data-select-token and the handler lives on the card; a click on
  // a control (ACTIVATE, the drag handle, unbind, delete, ASSIGN) is
  // that control's own action, not a select.
  if (!actionSrc.includes("data-select-token=\"' + esc(t.id) + '\"")) throw new Error('IQ: a token card must carry data-select-token (v495)');
  if (!actionSrc.includes("data-select-token=\"' + esc(found.tokenId) + '\"")) throw new Error('IQ: a character card with a bound token must carry data-select-token (v495)');
  if (!actionSrc.includes("querySelectorAll('.player[data-select-token]')")) throw new Error('IQ: the select handler must live on the card, not just the avatar button (v495)');
  if (!actionSrc.includes("closest('[data-activate], .drag-handle, [data-unbind], [data-untoken], [data-del], [data-bind]')")) throw new Error('IQ: a click on a control must not select the card (v495, v516: a badge tap selects the card, it is not skipped)');
  // v496: the highlight must be painted immediately on click, not
  // after the debounced re-render — the map selection is instant and
  // the roster highlight used to lag it by up to a second.
  if (!actionSrc.includes("c.classList.add('selected')")) throw new Error('IQ: a card click must highlight the selected card immediately (v496)');
  if (!actionSrc.includes("c.classList.remove('selected')")) throw new Error('IQ: a card click must unhighlight the other cards immediately (v496)');
  // v535: no scrollbar at all in the popover — it sat on the right
  // edge next to the drag handle and annoyed. The roster still
  // scrolls by touch/drag, there is just no bar. The main tracker
  // keeps its styled scrollbar (v497).
  if (!actionSrc.includes('* { scrollbar-width:none; }')) throw new Error('IQ: the popover must hide the scrollbar in Firefox (v535)');
  if (!actionSrc.includes('::-webkit-scrollbar { width:0; height:0; display:none; }')) throw new Error('IQ: the popover must hide the scrollbar in WebKit/Blink (v535)');
  if (actionSrc.includes('::-webkit-scrollbar-thumb')) throw new Error('IQ: the popover must not style a scrollbar thumb anymore (v535 supersedes v497)');
  if (actionSrc.includes('::-webkit-scrollbar-button')) throw new Error('IQ: the popover must not have scrollbar arrow buttons (v535 supersedes v501)');
  if (!html.includes('::-webkit-scrollbar-thumb')) throw new Error('IQ: the main tracker must style the scrollbar thumb too (v497)');
  if (actionSrc.includes('.avatar { width:72px; height:72px; border-radius:8px; object-fit:cover; background:')) throw new Error('IQ: the avatar image must be transparent, no background (v489)');
  if (!actionSrc.includes('OBR.player.onChange')) throw new Error('IQ: the highlight must follow the selection (v489)');
  if (!actionSrc.includes('data-activate=')) throw new Error('IQ: the ACTIVATE button must exist (v489)');
  if (!actionSrc.includes('title="Activate"')) throw new Error('IQ: the ACTIVATE button tooltip must be "Activate" (v489, normal case since v529)');
  // v529: all native button tooltips are normal case now — no
  // all-caps title attributes left in the popover.
  if (actionSrc.includes('title="ADD SELECTED TOKEN(S)"') || actionSrc.includes('title="OPEN TRACKER"') || actionSrc.includes('title="ACTIVATE"')) throw new Error('IQ: no all-caps native tooltips must remain (v529)');
  if (!actionSrc.includes('.activate-btn')) throw new Error('IQ: the ACTIVATE button must be styled (v489)');
  if (!actionSrc.includes('activateCard')) throw new Error('IQ: ACTIVATE must move the card to the top of the finished section (v489)');
  if (!actionSrc.includes('order.splice(firstFin, 0, key)')) throw new Error('IQ: ACTIVATE must insert the card before the first finished card (v489)');
  // v533: the panel buttons sit 2px apart now, and a separator
  // after the OPEN TRACKER button splits them into two sections —
  // the left one (view + open tracker) is not about the initiative.
  // The view button (collapse icon) sits first in the section, in
  // both states, and cycles View all data -> Statuses and tokens
  // -> Tokens only. The compact views fold a character card to the
  // exact token layout (one line, 28px avatar, no stats line);
  // Tokens only hides the badges on both card types. The stats are
  // only hidden by CSS, so they keep syncing.
  if (!actionSrc.includes('.enc-btns { display:flex; gap:2px; align-items:center; }')) throw new Error('IQ: the panel buttons must sit 2px apart (v533)');
  if (!actionSrc.includes('<span class="st-sep">|</span>')) throw new Error('IQ: the panel needs a separator after the OPEN TRACKER button (v533)');
  if (!actionSrc.includes('ENC_ICON_VIEW')) throw new Error('IQ: the panel needs a view button with a collapse icon (v533)');
  if (!actionSrc.includes('title="View all data -> Statuses and tokens -> Tokens only"')) throw new Error('IQ: the view button tooltip must show the view cycle (v533)');
  if (!actionSrc.includes("act === 'view'")) throw new Error('IQ: the view button must cycle the roster views (v533)');
  if (!actionSrc.includes("+ viewBtn\n      + openBtn\n      + viewSep")) throw new Error('IQ: the view button must sit BEFORE the open-tracker button so it does not jump when the open button hides in Tokens only (v536)');
  if (!actionSrc.includes("const ROSTER_VIEWS = ['all', 'status', 'tokens']")) throw new Error('IQ: the roster views must be all, status, tokens (v533)');
  if (!actionSrc.includes("localStorage.getItem('lancer-tracker/rosterView')")) throw new Error('IQ: the roster view must persist per device (v533)');
  if (!actionSrc.includes('#roster.view-status .player:not(.is-token) .stat-line')) throw new Error('IQ: the compact views must hide the character stats line (v533)');
  if (!actionSrc.includes('#roster.view-status .player:not(.is-token) .avatar-col')) throw new Error('IQ: the compact views must shrink the character avatar to token size (v533)');
  if (!actionSrc.includes('#roster.view-tokens .player .badge { display:none; }')) throw new Error('IQ: Tokens only must hide the status badges on both card types (v533)');
  // v536: in Tokens only the popover narrows to 250px and the panel
  // loses the open-tracker button and the divider, so the whole
  // panel fits. The view class also lives on <body> because the
  // panel sits before #roster and CSS cannot select a preceding
  // sibling; the width is restored to the manifest 300 in the
  // other views.
  if (!actionSrc.includes("document.body.classList.toggle('view-tokens'")) throw new Error('IQ: the view class must also live on <body> so the panel can react (v536)');
  if (!actionSrc.includes('body.view-tokens #encPanel [data-enc="open"] { display:none; }')) throw new Error('IQ: Tokens only must hide the open-tracker button in the panel (v536)');
  if (!actionSrc.includes('body.view-tokens #encPanel .st-sep { display:none; }')) throw new Error('IQ: Tokens only must hide the panel divider (v536)');
  if (!actionSrc.includes('const POPOVER_WIDTH_TOKENS = 250;')) throw new Error('IQ: Tokens only must narrow the popover to 250px (v536)');
  if (!actionSrc.includes('const POPOVER_WIDTH = 300;')) throw new Error('IQ: the other views must restore the manifest popover width of 300 (v536)');
  if (!actionSrc.includes("OBR.action.setWidth(rosterView === 'tokens' ? POPOVER_WIDTH_TOKENS : POPOVER_WIDTH)")) throw new Error('IQ: the popover width must follow the roster view (v536)');
  // v490: a token card shows the statuses from its map token (the
  // DM's Lancer statuses markers) as badges, like a character card.
  // The markers are IMAGEs on the ATTACHMENT layer with the marker
  // metadata; only the 13 shared statuses have roster names.
  if (!actionSrc.includes('LS_MARKER_NS')) throw new Error('IQ: the token statuses must be read from the Lancer statuses marker metadata (v490)');
  if (!actionSrc.includes('cachedTokenStatuses')) throw new Error('IQ: the token statuses must be cached per token from the scene items (v490)');
  if (!actionSrc.includes('tokenStatusesFor')) throw new Error('IQ: the token card must look up its statuses by token id (v490)');
  if (!actionSrc.includes('statusBadgesFor')) throw new Error('IQ: the token card badges must share the character card badge rendering (v490)');
  if (!actionSrc.includes("statusBadgesFor(tokenStatusesFor(t.id))")) throw new Error('IQ: the token card must render its marker statuses as badges (v490)');
  // v491: the pan is on double-click now: a single click only
  // selects; two clicks on the same avatar within 350 ms pan.
  // (v494 superseded the v491 pan source — it now uses getItemBounds
  // plus the Pretty Sordid transform, not cachedItems/item.position.)
  if (!actionSrc.includes('lastAvatarClick')) throw new Error('IQ: the double-click pan must be tracked in module state so a re-render between the clicks does not lose it (v491)');
  if (!actionSrc.includes('now - lastAvatarClick.at < 350')) throw new Error('IQ: two avatar clicks within 350 ms must pan (v491)');
  // v491: the ACTIVATE button is in an explicit right-side group
  // with the drag handle and bigger (28px wide, 18px icon).
  // v492: the button is to the LEFT of the drag handle (the user
  // corrected v489/v491 — it was on the right, it must be on the
  // left), so in the card-right group the button comes first.
  if (!actionSrc.includes('class="card-right"')) throw new Error('IQ: the drag handle and the ACTIVATE button must be one explicit right-side group (v491)');
  if (!actionSrc.includes('.activate-btn { flex:0 0 28px;')) throw new Error('IQ: the ACTIVATE button must be bigger (28px wide, v491)');
  if (!actionSrc.includes('width="18" height="18"')) throw new Error('IQ: the ACTIVATE icon must be bigger (18px, v491)');
  const cr1 = actionSrc.indexOf('class="card-right"');
  const btn1 = actionSrc.indexOf('activateBtn(entry.key', cr1);
  const h1 = actionSrc.indexOf('drag-handle', cr1);
  if (btn1 < 0 || h1 < 0 || btn1 > h1) throw new Error('IQ: the ACTIVATE button must come before the drag handle in the token card (v492)');
  const cr2 = actionSrc.indexOf('class="card-right"', cr1 + 1);
  const btn2 = actionSrc.indexOf('activateBtn(key)', cr2);
  const h2 = actionSrc.indexOf('drag-handle', cr2);
  if (btn2 < 0 || h2 < 0 || btn2 > h2) throw new Error('IQ: the ACTIVATE button must come before the drag handle in the character card (v492)');
  // v491: a re-render FLIPs the cards that moved — ACTIVATE animates
  // like a manual drag, and a remote reorder (the DM dragging on
  // their screen) animates on this screen instead of jumping. The
  // snapshot is keyed by data-key (the DOM nodes are rebuilt, so
  // node identity does not survive) and relative to the roster.
  if (!actionSrc.includes('snapshotKeyedRects')) throw new Error('IQ: the roster must snapshot card positions keyed by data-key before a re-render (v491)');
  if (!actionSrc.includes('flipKeyed')) throw new Error('IQ: the roster must FLIP the moved cards after a re-render (v491)');
  if (!actionSrc.includes('flipKeyed(el, oldRects)')) throw new Error('IQ: renderRoster must FLIP after rebuilding the roster (v491)');
  if (!actionSrc.includes("const oldRects = snapshotKeyedRects(el)")) throw new Error('IQ: renderRoster must snapshot the card positions before rebuilding (v491)');
  if (!actionSrc.includes('is-token')) throw new Error('IQ: token cards must exist (v481)');
  // v524: token names are NOT red anymore (v508/v509 superseded) —
  // tokens are told apart by size (28px avatar, one line), not color.
  // v503: token cards show NO stats at all — just the name and the
  // status tags. The hardcoded 10/12 HP and 0/8 Heat are gone.
  if (actionSrc.includes('10<span class="sg-max">/12</span>') || actionSrc.includes('0<span class="sg-max">/8</span>')) throw new Error('IQ: token cards must show no stats (v503)');
  if (!actionSrc.includes('data-untoken') || !actionSrc.includes('removeTokenCard')) throw new Error('IQ: the × on a token card must remove the whole card (v481)');
  if (!actionSrc.includes('height:2px; background:#6b7a8d')) throw new Error('IQ: the divider lines must be 2px and lighter (v481)');
  // The End button must come before the Next button in the panel
  // (the innerHTML concatenation order is the rendered order).
  if (actionSrc.indexOf('data-enc="end"') === -1 || actionSrc.indexOf('data-enc="next"') === -1) throw new Error('IQ: the End and Next buttons must exist (v481)');
  if (actionSrc.indexOf('data-enc="end"') > actionSrc.indexOf('data-enc="next"')) throw new Error('IQ: End Encounter must come before Next Round (v481)');
  // v473: no "Токен привязан." message on a successful bind — the
  // bound token avatar is obvious enough, the status line stays for
  // errors only. (Check the showMsg call, not the word itself — the
  // comments mention it.)
  if (actionSrc.includes("showMsg('Токен привязан")) throw new Error('IQ: the "Токен привязан." message must be gone from the roster (v473)');
  // v441: one room key per CHARACTER — the same player can play two
  // characters at once, each with its own roster card.
  if (!syncSrc.includes('charSuffix') || !syncSrc.includes("OBR_META_PREFIX + me + '/'") || !syncSrc.includes('charKey:')) throw new Error('IQ: the room key must be per character (v441)');
  if (!syncSrc.includes('LEGACY_KEY') || !syncSrc.includes('lastRosterKey') || !syncSrc.includes('moveTokenBinding')) throw new Error('IQ: renames and the legacy flat key must be handled (v441)');
  if (!actionSrc.includes('charSuffix') || !actionSrc.includes('charKey')) throw new Error('IQ: the roster binding must be per character (v441)');
  // v442: Owl Trackers — sync the bound token's HP / Heat / Pilot HP /
  // Overshield trackers both ways; only existing trackers are touched.
  if (!syncSrc.includes('com.owl-trackers/trackers') || !syncSrc.includes('OT_NAME_MAP') || !syncSrc.includes('pushTokenSoon') || !syncSrc.includes('applyTokenValues')) throw new Error('IQ: the Owl Trackers sync is missing (v442)');
  if (!syncSrc.includes('updateItems') || !syncSrc.includes('draft[0]')) throw new Error('IQ: the token write must use the Immer draft array (v442)');
  if (!syncSrc.includes('onBindingMeta') || !syncSrc.includes('OBR.scene.items.onChange')) throw new Error('IQ: the binding must be watched and the scene subscribed (v442)');
  // v443: startup Drive gate — no edits before the Drive sync resolves.
  if (!html.includes('id="driveSyncGate"')) throw new Error('IQ: the Drive sync gate overlay is missing (v443)');
  if (!html.includes('awaitDriveGate') || !html.includes('showDriveGate') || !html.includes('window.self === window.top')) throw new Error('IQ: the Drive sync gate must wrap the startup sync, standalone only (v443)');
  // v444: Owl Trackers diagnostics — the token sync state is visible in
  // the Rules tab block, and every change is logged to the console.
  if (!html.includes('id="obrTokenLine"')) throw new Error('IQ: the Rules tab needs a token sync status line (v444)');
  if (!syncSrc.includes('setObrTokenStatus') || !syncSrc.includes('[lancer-ot]')) throw new Error('IQ: the token sync must report its state and log to the console (v444)');
  // v445: Owl Trackers stores the variant FLAT on the tracker object
  // (variant is a string, value/max are top-level fields) — the nested
  // variant object the v442 code assumed does not exist, so no tracker
  // ever matched. Counters are numeric too and sync like plain values.
  if (!syncSrc.includes("t.variant !== 'value'") || !syncSrc.includes("'counter'")) throw new Error('IQ: the Owl Trackers variant must be read flat, counters included (v445)');
  if (syncSrc.includes('v.type') || syncSrc.includes('variant: { ...v')) throw new Error('IQ: no nested variant object in the Owl Trackers sync (v445)');
  // v446: room-level bridge — a background page keeps the room payloads
  // in step with the bound tokens, so the Owl Trackers sync works even
  // when no tracker window is open anywhere. Without it, a DM edit on
  // the token lands only in the token metadata and a tracker opened
  // later overwrites it with the old sheet numbers.
  if (obrManifest.background_url !== '/lancer/background.html') throw new Error('IQ: the manifest needs a background page for the token-to-room bridge (v446)');
  const bgSrc = fs.readFileSync(path.join(__dirname, 'background.js'), 'utf-8');
  const bgHtml = fs.readFileSync(path.join(__dirname, 'background.html'), 'utf-8');
  if (!bgHtml.includes('<script type="module" src="background.js"></script>')) throw new Error('IQ: the background page must load background.js (v446)');
  if (!bgSrc.includes("'com.owl-trackers/trackers'") || !bgSrc.includes('OBR.scene.items.onChange') || !bgSrc.includes('OBR.room.setMetadata')) throw new Error('IQ: the background bridge must read token trackers and write room payloads (v446)');
  if (!bgSrc.includes("'lancer-tracker/p/'") || !bgSrc.includes("'lancer-tracker/bind/'")) throw new Error('IQ: the background bridge must map binding keys to payload keys (v446)');
  if (!bgSrc.includes('[lancer-bg]')) throw new Error('IQ: the background bridge must log to the console (v446)');
  // v447: on open the tracker was asleep — it must TAKE the numbers
  // from the roster (room) or the token, not push its stale sheet over
  // them. Per value, the two that agree win (room == token -> adopt;
  // room == sheet -> push; otherwise -> adopt the live token).
  if (!syncSrc.includes('adoptTokenValues') || !syncSrc.includes('if (isInit)')) throw new Error('IQ: the tracker must adopt the token values on open instead of pushing a stale sheet (v447)');
  if (!syncSrc.includes('roomV !== undefined && roomV === sheet[k]')) throw new Error('IQ: the open-time adopt must arbitrate room vs token vs sheet per value (v447)');
  // v448: a phone tab that was backgrounded may have missed room/token
  // changes — the subscriptions do not replay them on resume, and the
  // page is not reloaded, so init does not re-run. Re-sync when the tab
  // becomes visible again, with the same arbitration as on open.
  if (!syncSrc.includes('visibilitychange') || !syncSrc.includes('resyncOnResume')) throw new Error('IQ: the tracker must re-sync when a backgrounded tab becomes visible again (v448)');
  // v449: two-way status sync with the Lancer statuses extension —
  // statuses live as marker items on the scene (not token metadata),
  // matched by name for the 13 shared statuses.
  if (!syncSrc.includes('com.ruslan-sh.lancer-statuses') || !syncSrc.includes("LS_EXT_ID + '/marker'")) throw new Error('IQ: the status sync must use the Lancer statuses marker namespace (v449)');
  if (!syncSrc.includes('syncStatusMarkersNow') || !syncSrc.includes('applyTokenStatuses')) throw new Error('IQ: the tracker must sync statuses both ways with the token markers (v449)');
  if (!syncSrc.includes('lock-on') || !syncSrc.includes('shut-down')) throw new Error('IQ: the status sync must map the 13 shared status names to the extension ids (v449)');
  if (!syncSrc.includes('Danger Zone') || !syncSrc.includes('custom:')) throw new Error('IQ: the status sync must keep the tracker extras local and never touch the DM custom statuses (v449)');
  if (!syncSrc.includes('buildImage') || !syncSrc.includes('ATTACHMENT')) throw new Error('IQ: the tracker must create status markers as attachments on the token (v449)');
  if (!syncSrc.includes('adoptTokenStatuses')) throw new Error('IQ: the open/resume adopt must also adopt the token statuses (v449)');
  // background bridge (v449)
  if (!bgSrc.includes('com.ruslan-sh.lancer-statuses') || !bgSrc.includes('LS_MARKER_NS') || !bgSrc.includes('nextStatuses')) throw new Error('IQ: the background bridge must also bridge the token marker statuses into the room (v449)');
  // v450: the status sync must not clobber a fresh local toggle, and the
  // background bridge must not wipe the payload statuses when the token
  // has no markers yet. Both use a per-token baseline.
  if (!syncSrc.includes('if (tokenIds === lastStatusSet) return;') || !syncSrc.includes('if (sheetHas !== lastHas)')) throw new Error('IQ: the token->tracker status apply must merge per status against the last known token set (v450)');
  if (!syncSrc.includes('lastSet.has(id) && !wantSet.has(id)')) throw new Error('IQ: the tracker->token status sync must only delete markers the token had last time (v450)');
  if (!bgSrc.includes('bgLastMarkerSet')) throw new Error('IQ: the background bridge must keep a per-token marker baseline for statuses (v450)');
  // v451: the tracker owns the Owl Trackers format — HP, Heat and
  // Overshield only; on bind it creates the three in its own format
  // and deletes every other tracker; a mass zero (Insert Default) is
  // not adopted. v503: Evasion and E-Def join the format (plain
  // values, never on the map) — the roster no longer shows them.
  // v531: Structure and Stress join the format — they had only the
  // room-payload channel, and a stale payload re-stamp could clobber
  // a fresh edit with no token to repair it from; HP never had that
  // problem because the token holds it too. v537: they are plain
  // values now, not value-max bars.
  if (!syncSrc.includes("const OT_NAME_MAP = { 'hp': 'hp', 'heat': 'heat', 'overshield': 'overshield', 'structure': 'structure', 'stress': 'stress', 'evasion': 'evasion', 'e-def': 'edefense', 'e-defense': 'edefense', 'armor': 'armor', 'sensors': 'sensors' }")) throw new Error('IQ: the Owl Trackers sync must track HP, Heat, Overshield, Structure, Stress, Evasion, E-Def, Armor and Sensors (v451, v503, v531, v537)');
  if (!syncSrc.includes("for (const k of ['evasion', 'edefense', 'armor', 'sensors', 'hp', 'structure', 'overshield', 'heat', 'stress'])")) throw new Error('IQ: the token trackers must be ordered Evasion, E-Def, Armor, Sensors, HP, Structure, Overshield, Heat, Stress (v537)');
  if (!syncSrc.includes('structure: 6, stress: 3')) throw new Error('IQ: Structure must be emerald (6) like HP and Stress orange (3) like Heat on the token (v532)');
  if (!syncSrc.includes("(k === 'evasion' || k === 'edefense' || k === 'armor' || k === 'sensors' || k === 'structure' || k === 'stress')")) throw new Error('IQ: Structure, Stress, Armor and Sensors must never show on the map, like Evasion and E-Def (v532, v537)');
  if (!syncSrc.includes("structure: Math.max(0, Math.floor(get('mech.structure')") || !syncSrc.includes("stress: Math.max(0, Math.floor(get('mech.stress')")) throw new Error('IQ: the sheet token values must include Structure and Stress (v531)');
  if (!syncSrc.includes("for (const k of ['hp', 'heat', 'overshield', 'structure', 'stress'])")) throw new Error('IQ: the token-to-sheet apply and the open-time adopt must cover Structure and Stress (v531)');
  if (!bgSrc.includes('next.structure') || !bgSrc.includes('next.stress') || !bgSrc.includes('maxStructure') || !bgSrc.includes('maxStress')) throw new Error('IQ: the background bridge must repair the payload Structure and Stress from the token (v531)');
  if (!syncSrc.includes('otCreateId') || !syncSrc.includes('deleted.push')) throw new Error('IQ: the tracker must create the missing trackers in its own format and delete the others on bind (v451)');
  // v537: the Owl Trackers order is Evasion, E-Def, Armor, Sensors,
  // HP, Structure, Overshield, Heat, Stress — the first four are
  // plain reference numbers, HP and Heat stay value-max bars, and
  // Structure, Stress and Overshield are plain values now (not
  // bars/counter). The format migrates existing trackers on push.
  if (syncSrc.includes("variant === 'counter'")) throw new Error('IQ: no tracker may be a counter anymore — Overshield is a plain value now (v537)');
  if (!syncSrc.includes("const OT_VARIANT = { evasion: 'value', edefense: 'value', armor: 'value', sensors: 'value', hp: 'value-max', structure: 'value', overshield: 'value', heat: 'value-max', stress: 'value' }")) throw new Error('IQ: only HP and Heat must be value-max bars, the rest plain values (v537)');
  if (!syncSrc.includes('nv.variant = wantVariant')) throw new Error('IQ: the push must migrate a tracker whose variant changed (v537)');
  if (!syncSrc.includes('delete nv.max')) throw new Error('IQ: a migrated plain-value tracker must lose its max (v537)');
  if (!syncSrc.includes('zeroed.length >= 2')) throw new Error('IQ: the tracker must not adopt a mass zero from Insert Default (v451)');
  if (!bgSrc.includes("const OT_NAME_MAP = { 'hp': 'hp', 'heat': 'heat', 'overshield': 'overshield', 'structure': 'structure', 'stress': 'stress' }")) throw new Error('IQ: the background bridge must track HP, Heat, Overshield, Structure and Stress (v451, v531)');
  // v451: the roster shows the callsign only, no Pilot HP, and Danger
  // Zone is a shimmering tag at the bottom with the status badges.
  if (!actionSrc.includes("const name = esc(callsign ||") || actionSrc.includes("pairStat('Pilot HP'") || actionSrc.includes('dzText(d)')) throw new Error('IQ: the roster must show the callsign only, no Pilot HP, no inline Danger Zone text (v451)');
  // v505: the Danger Zone badge is gone from the roster entirely —
  // the v464 "shimmering badge" rule is superseded; the heat value
  // shimmers with the Danger Zone colors instead.
  if (actionSrc.includes("if (s === 'Danger Zone') return '<span class=\"badge dz\"'")) throw new Error('IQ: the Danger Zone badge must be gone from the roster (v505)');
}

HL.then(() => phaseHO()).then(() => phaseHP()).then(() => phaseHQ()).then(() => phaseHR()).then(() => phaseHS()).then(() => phaseHT()).then(() => phaseHU()).then(() => phaseHV()).then(() => phaseHW()).then(() => phaseHX()).then(() => phaseHY()).then(() => phaseHZ()).then(() => phaseIA()).then(() => phaseIB()).then(() => phaseIC()).then(() => phaseID()).then(() => phaseIE()).then(() => phaseIF()).then(() => phaseIJ()).then(() => phaseIK()).then(() => phaseIL()).then(() => phaseIM()).then(() => phaseIN()).then(() => phaseIO()).then(() => phaseIP()).then(() => phaseIQ()).then(() => { console.log('SMOKE TEST PASSED: Heat/Stress order, defaults, multi-field search, frame apply (mounts/core/traits/derived stats/integrated weapon), SP counter, systems search, license filter, TDZ regression, license migration, Limited charges, combat-reference blocks, talent search, weapon tag chips, mount badges, fixed SP, RUS/ENG toggle, frame corporation/roles, bilingual datalists, description component, dispField fix, trigger search, description overflow fix, frame moved to Pilot tab, display-only weapons/systems, custom modals, apply confirm dismiss is atomic, edit toggles, edit toggles in the remaining blocks, slider toggles, search modal, no Apply Frame button, no Описание label, search icon left of the + Кастом … button, wrench icon in the slider knob, game mode hides edit-only notes, ranks inline with names, short descriptions shown in full, long ones show a paragraph with подробнее at the end, no separate SP label on systems, weapon descriptions in the card body in both modes (v262: collapsible weapon cards like systems), version in the footer, frame picker back on the Mech tab with the integrated-weapon note in the confirm, collapse is a blue link at the end of the text, traits in their own always-full card, Core Bonuses/Gear removed, Stress is radiation and Overcharge is lightning, System Points moved to the Systems card (always visible since v255), HASE explanation is edit-only too, talent features are cumulative up to the chosen rank, licenses card renamed to just «Лицензии», resource maxes auto-calculated from frame+HASE, Full Repair button moved into the rules block, loading recomputes resource maxes from frame+HASE, resource counters spread to one column on phones, Personalizations adds +2 HP, v39: counters back to 2 columns, rules buttons moved down with a 16px gap, Core Bonuses (30, with slots, license-rank requirements and HP/Heat max bonuses), v40: resource max as in Overcharge (value alone, max: N below), Repairs label without the Russian word, v41: structure/stress tables rebuilt as rows, v42: Core Power button variant B (red bar when unused, gray pressed when used), no separate indicator, v43: dense table/HASE texts rebuilt as lists, v44: Core Power button same height in both states, hazard-stripe metal panel, v45: Core Bonus picker rows are tappable, no Add button, v46: Grit label shortened, license rank dropdown widened with Roman numerals, v47: Mech and HASE merged into one Stats card (2nd after Resources), icons, compact view mode, v48: stats in 2 columns in view mode on phones, grids shrink (minmax), frame name truncates with an ellipsis, v49: frame under the name (full width), robot icon removed, dividers around HASE, v50: systems search gets a подробнее button to expand long descriptions, v51: deleting a mount asks for confirmation, v52: talent search shows rank descriptions with подробнее, no empty talents/triggers on fresh load or reset, footer disclaimer removed, language is a RUS/ENG slider, license name is a dropdown, v53: level-up section in the Rules tab (checklist, reallocation, totals by LL), v54: License Level is a stepper, no text field, v55: LL is derived from license ranks, no LL field to set, v56: LL and Grit update live when licenses change (renderLists calls renderCounters), v57: character creation wizard (10 steps, auto-opens on a fresh save, core step only at LL3+), v58: weapons and systems removed from the creation wizard (normal experience), level-up wizard (draft + apply, core step only when a new slot opens), v59: level-up wizard rewritten (direct writes, familiar UI with current items + search pickers, no reallocation step — rules as text, no Apply, button at the top of the Rules tab, renderLists syncs data-f inputs), v60: search pickers show all matching results, no paging (the «Показано 8 из N» footer lied — it said 8 while 20 were rendered), v61: the search modal no longer auto-focuses the input (no keyboard popping up on open — tap the field to search), v62: v61 was not enough — showModal() itself focuses the first focusable element, so the modal now blurs whatever got focused right after opening, v63: talent search cards no longer show the redundant rank-names enumeration (it merged with the first rank description) — a line break separates the tagline from the rank descriptions, v64: actions reference — «Your actions» at the top of the Rules tab shows only the reactions and protocols your talents and systems grant (Intercede, Supersonic, Return Fire, Valiant Aid, Flank + 7 system reactions + 17 system protocols, verified against the core book and lancer-data), protocols live under free actions, defaults stay below, v65: Cockpit navigation — bottom bar, icon-only (full-body robot, person, book, 56px tap targets, hazard-stripe top edge, yellow active state), HP is a ring (the ring IS the counter, colour shifts green/yellow/orange/red) and Heat is a vertical thermometer beside it, Structure/Stress/Repairs/Overcharge stay as counters below, v66: Core System moved into the resources card (Core Power button under the indicators, name + description below it, then the rules blocks), Core System is read-only (no edit toggle, no name input, description has no edit button — it always comes from the frame), HP/Heat labels removed, thermometer is 64px wide with the digit at 36px like the HP ring, +/- live inside the thermometer (top/bottom, not button-styled), flame under the number inside it, v67: HP +/- are built into the ring (minus left, plus right, plain text, not buttons), the ring centre shows just the value + a heart ("10 ❤️" — max is already below the ring), the HP number turns red at 0, the Core System description moved inside the orange Core Power panel (below the red button, above the 1 CP hint), v68: table titles shortened to one line ("Потеря структуры", "Перегрев реактора" in RU; "Structure Damage", "Reactor Overheat" in EN), orphaned i18n units u002/u003/u004/u012 removed (nav is icon-only, Heat label gone), bottom nav background rebuilt as a metal plate (amber glow from the top, brushed diagonal texture, metal gradient, amber edge line, shadow) with the hazard stripe kept, v69: ring centre shows "N hp" (heart removed — it looked off), the in-ring +/- zones got a subtle background and a vertical divider on the inner edge so the minus no longer reads as part of the number ("-6"), res-top is two equal columns so the ring and the thermometer sit balanced (ring no longer drifts to the centre, thermometer no longer pinned to the far right), max lives inside the controls (second line in the ring centre, under the flame in the thermometer) so the rows below the controls are gone and the block is shorter, v70: the rectangular background behind the in-ring +/- is gone (it did not fit the circle — only the vertical dividers remain), the nav hazard stripe is gone (it merged with the Core Power panel frame) and the nav top edge is now a solid 2px amber line with a soft glow, v71: the in-ring dividers are taller (zones 84px) so they reach the ring, and the +/- zones no longer flash on tap (no tap highlight, no text selection — the rectangular zone stays invisible); same no-flash treatment for the thermometer +/-, v72: the in-ring dividers are a few pixels longer (zones 92px) so they exactly touch the ring, v73: Intercede is granted by Bonded II (not a fake talent Sundance) and Supersonic by Ace III (not Sundance III) — both verified against the core book; the Turn structure block on the Rules tab no longer opens by default (My actions stays open), v74: the page footer (export/import/reset/wizard buttons, language slider, version) moved to the bottom of the Rules tab as .rules-foot; tabs switch by swipe on mobile (swipe left = next tab, swipe right = previous, no wrap at the ends, vertical swipe still scrolls), v75: Rules tab reordered (My actions, Quick actions, Full actions, Reactions, Pilot actions, Turn structure, Level up); «Other actions» merged into Quick actions as a subsection; the Free actions explanation removed from Reactions; the RUS/ENG slider now has the letters inside it (segmented pill, sliding highlight); switching tabs animates (new screen slides in from the swipe/tap direction); the nav highlight switches smoothly and the active tab gets a lens glow (amber radial-gradient circle + scale), v76: the page header (title + tagline + saved indicator) is gone completely; the swipe glitch is fixed — the incoming tab slides in fully opaque (no opacity in the keyframes, so the old tab cannot ghost through), the nav keeps its own compositing layer (will-change:transform), and showTab scrolls to the top on every switch, v77: the nav still dropped, but only when switching right — the left slide-in (translateX(-28px)) pushed the tab 12px past the left viewport edge, creating horizontal overflow that shifts the viewport on Android and drops the fixed nav (the right slide-in only overflows right, which browsers ignore); fixed by forbidding horizontal scroll on the body (overflow-x:hidden), v78: the user said it is still not right — the transform slide itself kept dropping the nav on this Android browser through v76 and v77, so the slide is gone entirely; tabs now just fade in softly (tabFadeIn, opacity only, no transform), movement stays only in the nav lens, v79: the lens is now a rectangle covering the whole button (a third of the nav width) and the full nav height, and it genuinely slides between the buttons (one .nav-lens element, transform 0/100/200% with a .25s transition) instead of teleporting, v80: the lens lost its rounded corners (sharp rectangle) and got a brighter background; the yellow dash under the active icon is gone; the active icon zooms to 1.3; the nav top stripe is thinner (1px) and darker (dark bronze #8a6d1f) for a sharper edge; the HP ring +/- zones are narrower (25px) and sit further from the center (15px) while their glyphs are nudged toward the center (padding 3px), v81: the selected tab went green (icon #5cdf33, black directional drop-shadow, green lens gradient/glow/border) and the nav lost its top border entirely; the mech icon is now a bulky Harvester with a big shoulder cannon in a 3/4 view and the pilot icon is an operator head with a headset and boom mic, v82: the v81 icons are reverted to the originals (the drawn Harvester and headset did not read at 30px) and the lens gradient now fades to transparent by 45% (near the middle of the button) instead of running to the bottom, v83: the lens box-shadow is black outside (0 0 18px rgb(0 0 0 / 39%)) with a dark-olive inset border offset 1px down (inset 0px 1px 0 1px rgb(55 83 1 / 45%)), v84: the screen shakes when damage lands — small shake (.3s, +/-4px) when HP drops, big shake (.45s, +/-7px) when Structure drops; only main shakes (the nav is a sibling, not a descendant, so its fixed position is safe) and the shake fires only when the value actually decreases, v85: vibration on damage (30ms buzz for HP, [50,30,90] pattern for a Structure break, guarded so it silently does nothing where the Vibration API is missing, e.g. iOS); the HP ring pulses red while HP is at or below 25%; activating Core Power plays a golden .8s flash on the button, v86: vibration removed entirely (it did not work on the user phone either); the Core Power flash now covers the whole panel and lasts 1.6s; the thermometer flame grows with the heat level (scale via --fs, no layout shift), sits behind the number, and pulses growing upward when heat is at max-1 or above, v87: the Core Power panel got a metal background (brushed texture + metal gradient, same metal as the nav) with a diagonal sheen sweeping across every 6.5s; the flame starts lower and smaller (bottom 18px, 16px) and grows stronger (up to ~3.2x at max heat), clipped by the thermometer frame (overflow:hidden) so it never sticks out, v88: nav buttons no longer flash blue on tap (tap highlight disabled, like the ring and thermometer zones already had), v89: the flame starts lower and bigger (bottom -16px, 28px) so only its top shows at the very bottom, and rises as it grows; the Core Power panel lost the brushed hairs and is now solid metal (no transparency); pressing the button brightens the panel background (brightness 1.35) in parallel with the golden shadow; the ring +/- zones are 88px tall (was 92px) so the dividers no longer touch the ring edge, v90: the activation flash is even brighter (brightness 1.6); the metal sheen stops while Core Power is used and resumes after the ability is reset; the flame sits 5px higher (bottom -11px), v91: the flame is binary — a small static icon below 75% of max heat, and the big pulsing flame from below at 75% and above; the smooth growth is gone, v92: the Talents card moved below the frame traits card in the Mech tab, v93: the crit flame is much bigger (56px, pulses to ~73px) to match the big flame in the user screenshot, v94: the flame pulse grows less (1.15 instead of 1.3) and leans left (-3deg) at the peak, v95: the small flame icon in the normal state sits lower (bottom 25px), between the minus and the max text, v96: the wizard is renamed Мастер сборки (Build Wizard), its button moved to the top of the Rules tab right of Level Up, and the HASE step now explains what each stat adds (u061), v97: the HASE explanation is the concise user text only (no preamble, no defaults suffix), in the wizard and in the Stats card when editing, v98: Engineering adds +1 to the maximum uses of Limited gear per 2 points (HEX Charges 3 becomes 4 at Engineering 2); new gear starts full, full repair refills to the new max, v99: system cards show tag chips like weapons do, so heat costs are visible (Type-3 Projected Shield shows Тепло 1 (себе)); DB.systems now carry tg, and build_db.py keeps it on rebuild, v100: the heat cost is no longer lost in the Actions reference (system-granted reactions/protocols show a tappable Тепло N chip from the granting system) and in system search results (tag chips shown when picking a system), v101: the Engineering bonus no longer makes non-Limited gear Limited — sysLim/weapLim add the bonus only when base Limited > 0, so the Shotgun, Cyclone Pulse Rifle and custom weapons no longer show a phantom Limited 1 charges stepper, v102: the charges label is just «Заряды:» / «Charges:» instead of «Limited {N}: заряды» — the max is already visible in the stepper, v103: tag terms in description text are clickable chips (ДУГОВОЕ, ОТБРОС 1 — only ALL-CAPS terms link, so ordinary надёжный/reliable in prose stays plain) — linkTagTerms() in descBox and the Actions reference, opening the tag dialog; navbar is ~12px shorter (buttons 48px, nav padding 4px, main bottom padding 92px), v104: the linking also covers talent feature descriptions and system search results (v103 missed them — talents do not render through descBox), v105: БРОНЕБОЙНОСТЬ links too (tagWordStem strips -ость; the text word is stemmed the same way as the tag name) and chips show the canonical tag name in normal case (tagLabel), like the old chips — not the ALL-CAPS text, v106: the English abbreviation AP links to tg_ap (bracketed abbreviations are match keys) and the chip label drops the bracketed abbreviation («Бронебойное», not «Бронебойное (AP)»); qualifiers like (цель)/(себе) stay, v107: talent-granted protocols are in the Actions reference — Shepherd (Drone Commander I) and Steady Aim (Crack Shot I), both verified against the core book; Brutal I now reads «максимально возможные урон и бонусный урон» so both damages are clearly maximized, v108: the thermometer flame and the Danger Zone checkbox are tied to the Danger Zone mechanic (heat >= half Heat Cap, per the core book) — the big flame appears at 50%, not 75%; the checkbox auto-checks/unchecks with heat; DANGER (left) and ZONE (right) flank the thermometer vertically, in caps, always English, shimmering red-orange, v109: the DANGER/ZONE labels show only in Danger Zone (hidden at zero heat) and the letters stand upright, one under another (text-orientation:upright), both reading top-to-bottom, v110: flamePulse and dzGlow run at the same 1.2s so the flame movement and the label colour shimmer stay in sync; the flame peak tilt is -5deg (was -3deg), v111: the HP ring +/- dividers use var(--line), exactly the ring track colour, so they blend into the empty part of the ring, v112: statuses are tags, not checkboxes — the old card is gone; tapping a status name in the «Статусы» reference (in Combat Resources, after Overcharge) adds a coloured tag between the HP ring and the Structure grid; the tag shows the description on tap and has a × to remove it; Burn is a status too; Danger Zone is not clickable and never appears as a tag (it has the thermometer indicator), v113: the Stats card is a table — name above, value below, equal-width cells; 3 rows: HASE (4), Size/Speed/Sensors/Tech Attack (4), Armor/Evasion/E-Defense (3); stat names English only, no «max 4» on Armor; the emoji icons are removed (ugly, icons to be revisited), v114: status names are bilingual everywhere (Exposed — Уязвим); the reference is a collapsible <details> under Overcharge; each status is one line with its description visible inline (no 2nd tap to read it); tapping a status toggles its tag (2nd tap removes it, like the ×), active ones show a ✓, v115: the status reference moved to the right Overcharge — it is now a .sec block right after the Overcharge collapsible in the Mech tab (not inside Combat Resources); the stats table is a flush grid (no gaps, no radius, shared borders); Tech Attack is now T.Attack; row 3 is 4 columns with Grit after Armor (Grit synced to both fields via S.pilot.grit); style: uppercase letter-spaced labels, warm HASE tint, Grit value in accent; the notes field auto-grows to fit its text (resize:none, overflow:hidden, height=scrollHeight on input and on render), v116: stat labels are 10px with .04em letter-spacing so ENGINEERING fits with side padding while all columns stay equal; Grit is back to normal white (no accent/red); the rows are colour-coded — top (HASE) yellow, middle neon green, bottom steel, v117: the stat cells have volume — each row is a vertical gradient (lighter on top) and each cell has an inset bevel (top highlight + bottom shadow); Core Power is a new layout — the text «Core Power (CP): 1 раз за миссию…» on the left and a round 60px red button with a bolt on the right at the same height (u075 reworded, no «1 CP»); the wide bar button is gone, v118: BUGFIX for v117 — renderCounters overwrote the button textContent with «Не использовано» on every render, so the round button showed the old text overflowing (the user caught it on his phone); the button is now 120px with an inline SVG — a 44px bolt in the centre and the label curved along the bottom arc via textPath (ENGAGE/USED, always English, 11px with 2px letter-spacing like the DANGER/ZONE labels); renderCounters updates only the textPath now, v119: the bolt is gone (the user asked to try without it); the tap no longer flashes blue (-webkit-tap-highlight-color:transparent, like the nav buttons in v88); the curved label has more letter-spacing (3px) and a stronger bend (arc radius 45→40, midpoint y 101.4→104); «1 раз» starts on a new line after «Core Power (CP):» (<br> in the cp-info), v120: BUGFIX for v119 — the user reported the letter-spacing did not change (3px via CSS was not visible in his WebView, or 1px was too subtle); the spacing is now 4px (double the original 2px) and is set BOTH in CSS and as a letter-spacing="4" presentation attribute directly on the SVG <text>, so it applies even if the WebView ignores CSS letter-spacing on textPath, v121: status tags are English-only now (renderStatusTags uses the bare English name, not the bilingual statusLabel) so they take less space; the reference list and the tag dialog keep the bilingual name (Exposed — Уязвим) and the description in the current language, so the Russian translation is still there when you need it, v122: PWA — the tracker installs as a standalone app (user picked the red Core Power button icon): manifest.webmanifest (name «Lancer — Трекер персонажа», short_name Lancer, display standalone, theme/background #0e1116, icons 192+512 as SVG), sw.js network-first (fetch first, cache only when offline, so swipe-down still loads the latest version from GitHub Pages), manifest + theme-color in head, service worker registered. The icon is icon.svg — a clean vector redrawing of the chosen red Core Power button (red radial circle + yellow bolt on the dark #0e1116 background), because the GitHub connector only pushes UTF-8 text and cannot push binary PNG files; the generated PNGs were dropped. Chrome accepts SVG manifest icons (sizes 192/512 declared, purpose any + maskable), v123: the Core Power button in the UI now has the same metal rim as the app icon — a metal ring around the red core, with gold curved text on the rim: ENGAGE (top arc, becomes USED when used) and CORE POWER (bottom arc); the icon rim reads ENGAGE (top) and LANCER (bottom), also gold; the rim was widened to fit the text (red core 38px, rim to the button edge); the button background is transparent now (the SVG draws rim + core, states switch the SVG fills), v124: the rim is red now (dark-red gradient, not metal) and narrower (12px, red core 48px), the gold text is centred in the rim (baselines r=49 top / r=59 bottom, rim midline r=54); the labels are swapped — CORE POWER on the top arc, ENGAGE/USED on the bottom arc; the icon mirrors it (red rim, LANCER on top, ENGAGE below), v125: the «Core Power (CP): 1 раз за миссию…» hint text beside the button is gone (the button speaks for itself now); the button stands alone, centred in the panel, v126: the button sits above the panel sheen — the diagonal light band now sweeps behind the button and only lights up the panel background (cp-top has position:relative + z-index:1 over the ::after sheen), v127: the restoration note is back — «Восстанавливается при полном ремонте или в начале миссии.» (u234, without the «1 раз за миссию» part) as a small centred line below the button; the button still stands alone, centred, v128: the layout is back to how it was — the restoration note (u234) sits on the left of the button in cp-info, the button on the right (no more centring); and the sheen no longer freezes as a sliver in the top-left corner during its pause — its rest position moved from -65% to -90% so the -14deg-skewed band is fully off-screen until the sweep, v129: the app icon background is yellow-black diagonal hazard stripes now (SVG pattern, same #ffd43b/#10131a as the panel hazard) instead of solid dark; and the horizontal scrollbar no longer flashes during the damage shake — html has overflow-x:clip (body overflow-x:hidden alone did not hold the viewport scrollbar when main is translated), v130: the damage shake is horizontal-only now (translateX, no vertical component) — the vertical shift was nudging the scroll height and flashing the vertical scrollbar; horizontal is already clipped by overflow-x:clip, so the shake touches no scrollbar at all. Safe fix: scrolling and layout untouched, v131: the HASE emoji icons (heart, wind, laptop, gear) are removed from both wizards — Build Wizard (wizHase) and Level-up wizard (luHase) now show plain English HASE names only; the resource icons (Structure/Stress/Repairs/Overcharge) are not HASE and stay, v132: the pilot triggers are a table in the Mech Stats card style now — bordered panel2 table, yellow HASE gradient, inset bevel, dividers between rows — but the name and the bonus stay on ONE row (name left, bonus right, 20px bold like a stat value), never stacked, since long trigger names would not fit above the number, v133: the mount capacity note (mount-cap, e.g. «1 Main или 2 Aux») moved to its own line below the mount header — it was squeezed inside the header flex row between the type select and the delete button, so it wrapped into a narrow column; the type select now fills the header width, v134: the whole weapons database/search hint paragraph (u066 — Massif Press, search fields, multi-word example, license-filter note) is removed as redundant; the systems and talents hints stay (only the quoted weapons text was removed); u066 stays an orphan in STR/JSON like u075, and the JS writers for dbWeaponCount/licNoteW stay guarded so nothing breaks, v135: the blue tap flash is removed globally — one -webkit-tap-highlight-color:transparent on the * rule, so the language slider, the rule accordions, and every other element no longer flash blue on tap (earlier it was removed piecemeal from the nav, the ring, the thermometer, and the Core Power button only), v136: HUD foundation + shell — the Cockpit style starts landing on the real tracker (CSS only, no layout or logic changes): HUD variables in :root (amber #ffb000, grid), a subtle 28px grid texture on the page background, square cards and rule blocks with a 2px amber top edge, amber section headers with .08em letter-spacing, square buttons with an amber primary button (dark text), and square edit toggles that turn amber when on, v137: sliders get depth — the toggle track is recessed (inset shadow) and both knobs are 3D (vertical gradient + inset bevel); the language slider knob is square now (HUD); and the Core Power button gets crisp edges — the blurred 14px drop shadow is replaced by a sharp 2px ring and a hard drop shadow with no blur, v138: the Core Power button sits flat — the pink outer ring (it read as a shadow) is now a crisp amber HUD ring, and the hard bottom shadow that made the button look lifted is removed entirely, v139: the slider inner shadow is shorter and more aggressive — the blurry 2px/4px inset shadow becomes a tight 1px/1px shadow at .65 opacity, so the recessed track reads as a crisp dark line instead of a soft smudge, v140: the Core Power button ring is now the same gold as the label text (#f5c518, the mid stop of the cpGold gradient) and thinner — 1px instead of 2px, v141: the language slider knob is bigger (42x26, it fills exactly half the track so it no longer wobbles and covers the top inset shadow); the Core Power ring is finer still (same 1px but gold at .6 opacity); and the button gets two flathead screws on its rim at the 9 and 3 oclock positions, their slots at different angles (left -30, right +35), v142: the edit toggle knob is bigger too (19x22 instead of 18x18 — it fills half the track width and the full track height, so it no longer looks small and loose inside the track), v143: tags and the more link get the HUD treatment — tag chips are square with an amber border and amber uppercase text, status tags are square and uppercase (their per-status colour is kept), the status X is square, and the more link is amber, uppercase, letter-spaced and bold instead of a plain blue link, v144: the edit toggle knob is black now (dark gradient with a bevel tuned for black) and the wrench inside it is orange — the emoji is replaced by an orange SVG wrench (theme orange #e8590c), since an emoji cannot be recoloured; the Repairs label wrench is untouched, v145: the gray top stripe on the toggle knob is gone (no more inset highlight); and all delete/close buttons are now the wrench orange (#e8590c) instead of red, and smaller (6px 10px padding, 13px font), v146: the Core Power button screw slots are rotated more randomly — left -12 (shallow) and right +68 (steep) instead of the mirrored -30/+35 pair, v147: the Stats table uses the saturated palette (variant 1, user-picked) — HASE yellow .48/.24 with #ffd43b labels, middle green .40/.20 with #7be495 labels, bottom steel .48/.24 with #b8c6d4 labels — and the trigger rows use the same saturated yellow, v148: the mech nav icon is back to the Block with antenna (one wide 18x13 block, two square eyes, mouth line) after the full-body attempts did not work out; the HASE row is now saturated red (.48/.24, labels #ff9a8a) and the trigger rows are saturated green (.40/.20, same as the stats middle row), v149: the red HASE did not land — the HASE row and the trigger rows are now bright yellow (#ffd500, .65/.35, labels #ffe600), brighter than the dull v147 yellow, v150: the navbar is brought into the overall HUD scheme — the striped background is gone, the top tint is amber, the active icon and the sliding lens are amber (the lens slide effect is kept), v151: the lens keeps only a thin top border (1px, no spread) — the side borders are gone, v152: the HASE row and the trigger rows now use the main theme orange #e8590c (var(--accent), .48/.24, HASE labels #ffa26b) instead of bright yellow, v153: the 4 resource trackers (Structure, Stress, Repairs, Overcharge) are square now (border-radius 0 on the cards and the +/- buttons) and have no separate colors — the per-tracker --rc colors (blue, yellow, green, purple) are removed, all use the uniform neutral top border, v154: the damage, range and threat numbers in weapon cards are orange and bold (.wmeta .wnum, theme orange var(--accent)) so they read better during play, v155: the top borders of the 4 resource trackers are thinner now (1px instead of 3px), v156: the table roll numbers (structure damage and reactor overheat — 5-6, 2-4, 1, several 1) are HUD amber now instead of blue; the blue accent2 is no longer used for them (the .sub-h rule was also switched to amber for consistency, though it is currently unused), v157: the status reference items (with descriptions) are square now (border-radius 0 instead of 8px); the per-status left border color is kept, v158: the .row items are vertically centered now (align-items:center instead of flex-end) so the wizard step text is centered, and the list-row X buttons are frameless now (.btn.x, transparent border and background, orange X) — 14 of them; the frames stay only on the 4 dialog close X buttons and the mount removal X (5 .btn.danger in total), v159: horizontal alignment in the wizard — the creation wizard trigger bonus is a fixed 48px centered column (.row .val) so all +2 values line up, and the four level-up raise buttons (+2 trigger, +1 talent, +1 license, +1 HASE) are flex:0 0 auto so they no longer stretch across the row, v160: BUGFIX — recalcDerived now recalculates Speed, Evasion, E-Defense, Tech Attack and SP from Agility and Systems (they were only set in applyFrame, so raising Agility left Speed and Evasion at the frame base values; e.g. Everest with Agility 2 is now Speed 5 and Evasion 10), v161: all derived stats (everything except HASE) are now fully auto-calculated and readonly — audit found 4 missing core-bonus modifiers, now applied in recalcDerived: Sloped Plating +1 Armor (capped at 4), Full Subjectivity Sync +2 Evasion, Fomorian Frame Reinforcement +1 Size (capped at 3), Lesson of Disbelief +2 E-Defense; talents give no permanent mech stat bonuses and systems only Personalizations (+2 HP), both already handled; the HASE input handler now syncs the derived-stat fields live, v162: Accurate and Inaccurate are flat +1 tags with no number (in Lancer there is no Inaccurate 1) — the {VAL} placeholder is removed from both tags (EN and RU, in ru_tags.json and the embedded DB), so the dialog now reads +1 Accuracy / +1 Difficulty instead of a dangling + with no number, v163: trigger rows get a vertical bar between the name and the value — the name is light grey #b8c6d4 (from the stats .bot labels) and the value is green #7be495 (from the stats .mid labels), with a 2px vertical divider on the left edge of the value (kept in edit mode too), v164: trigger rows now look like the stats table — the name is a grey rectangular block with volume (steel gradient from the stats .bot row) and the value is a green square with volume (green gradient from the stats .mid row, white number), the orange row background is gone; the ENGAGE label on the Core Power button is raised 2px (bottom arc r=57) so it sits in the middle of the rim, v165: the mount name lives inside the badge frame now — one rectangular chip with the icon on the left, a vertical divider, and the name in caps in the mount colour on the right (edit mode keeps the icon-only badge plus the type select), v166: the pulsing flame is gone — in Danger Zone the thermometer fill itself pulses instead (scaleY 0.97 to 1.03, so the level bobs up and down) and its colour shimmers (hue-rotate 0 to 12deg), at the same 1.2s as the DANGER/ZONE labels; the flame stays as a small static icon, v167: the resource tracker labels (Structure, Stress, Repairs, Overcharge) are uppercase now (CSS text-transform, same letter-spacing as the other caps labels), v168: the resource tracker labels are centered horizontally and a bit smaller (12px instead of 14px), v169: the deployable actions are in My actions now — Turret Attack and Area Denial as reactions, plus a new Your quick actions section with Activate Restock Drone, Detonate, Move ICEOUT Drone and Detonate Grounding Mine; the generator scans deployables too, so they cannot go missing again, v170: the search and custom buttons are a matching pair now — same height (both plain .btn), + CUSTOM on the left and SEARCH on the right, with no suffix on the custom button since the section already says what it is, v171: the two buttons in each pair are equal width now (both flex:1 from .row > *, the search button no longer pins its width), v172: the plus in the search add buttons is amber and bigger (22px) while the button stays the same size (40px, via line-height 1 and 8px padding), v173: the search add buttons got the tag border too — dim amber, full amber on hover, just like the tag chips, v174: deployable headers now show the full stats (HP, Evasion, E-Defense) — the Turret Drone shows HP 5, Evasion 10, E-Defense 10 in both languages, and the same fix covers all 15 deployables that have stats, v175: the talent quick actions Invigorate (Drone Commander III) and Covering Fire (Heavy Gunner I) now show in My Actions — the generator used to miss talent-granted quick actions entirely, v176: the frame search now has a full frame detail card (stats, traits, Core Power, mounts) — tap the info button on any frame to see everything before picking it, v177: the Rules Level Up section now has a Lancer List with all 29 frames (manufacturer and short info visible, details button per frame) for researching frames before you have the license, and the frame detail stats now use the same table layout as the Mech stats card, v178: the frame detail last stats row (Repair Cap/SP) is now a blue cell-only row instead of an orange row with an empty half, and the mounts now use the same mount-badge (icon, color, frame) as the Mech tab instead of clickable tag chips, v179: the Lancer List is now its own collapsible section in the Rules tab, on par with the other sections, instead of living inside the Level Up section, v180: the frame detail last stats row (Repair Cap/SP) is now 2 wide cells across the full width with the blue background on the row — the old 4-column layout with a cell-only background left empty dark columns that looked like random padding, v181: the search field is hidden on the frame detail screen (the close button stays), and the Lancer List has a top margin so it no longer sits right under its heading, v182: removed padding:10px from the .res resource card rule, v183: the Main/Aux mount icon is now two same-size triangles with the second one purple (the small green triangle looked crooked), v184: the Rules list is renamed to "Список мехов (фреймов)" — Lancers are pilots, not mechs, v185: the Goblin frame trait now grants the Reactive Code reaction (1/round, any Quick Tech when hit by a tech attack) — the action generator used to miss frame-trait-granted actions entirely, v186: Operation: Solstice Rain — Chomolungma (GMS LL0 frame, Advanced Intrusion Package) + Demolitionist and Sysop talents; frameAvailable now covers any LL0 frame, not just Everest, v187: the Chomolungma Core Power extra Invade options (Balance Control Lockout, System Crusher) are now separate quick actions in My Actions, granted by the Chomolungma frame, v188: each system is now a collapsible block like the Rules sections (collapsed by default, open state survives re-renders); in edit mode the full description is hidden, v189: systems are div-based collapsible cards (no <details> marker/name line-break), white header, tags and charges visible even when collapsed, description only in the expanded body, same in both modes, v190: layout fix — white caret, more margin between systems, Charges label grouped with the stepper (centered), meta line (SP/type) visible even when collapsed, v191–v204: Google Drive profile sync (OAuth, conflict resolution, profile deletion/sorting, coalesced saves), pilot gear database (import, stats/charges, edit toggle), database extracted to db.js (index.html loads db.js and pilot_gear_db.js), COMP/CON export, Grit drives derived stats (pilot/mech HP, SP, attack bonus, Save Target), Size moved to the frame name, Attack and Save Target in the stats table, stat bars/thermometer visuals, scroll preserved between tabs, resource tooltips, Core Power button refactor, icon fixes, v205: licenses are separate entities (not frames) — a licenses list in Rules with per-rank grant chips, a generic reference dialog showRef (action/system/weapon/frame/talent/mechanic, e.g. Leadership Dice), and the license search now lists licenses instead of frames (Chomolungma is no longer offered as a license; adding the same license twice does not duplicate it), v206: reverse index «Даёт:» — chips on system/talent/frame cards (rank-aware) and the grant source in My Actions; license grants are keyed by name (not array indices); licenses ready for several frames (the second Minotaur frame from a supplement shows the license name), v207: number highlighting (.wnum) everywhere — dice and numbers in all descriptions via linkTagTerms and in the reference dialog), v208: license detail grants are one per row with a kind label (Фрейм:/Система:/Оружие:), v209: the licenses list comes before the frames list in Rules, v210: B1 hard gaps — 26 new quick actions (16 Invade options, Hacker II/III, talent and frame actions) and 8 reactions (Saladin, Swallowtail, Autopod, Vorpal Gun, Held Image, 3 OROCHI drones) with weapon/coreBonus grant checks, v211: B1 data fills — Ammo Case I/II/III ammo lists and the four OROCHI drone profiles in the Hydra frame text, v212: search-dialog navigation stack (search → license → frame) with in-dialog and browser Back, plus dialog history entries, v213: closing a reference chip no longer closes the license underneath (echo popstate suppressed), v214: the Mine tag (tg_mine) is now on all 8 grenade systems with a mine profile, v215: Limited with a dice max (1d6+2, 2d6) now shows a current-value-only counter with no max and no upper clamp, v216: Loading weapons get a Loaded/Unloaded toggle (checkbox, not a counter — all 9 are single-shot), v217: Overkill tag value fixed to 1 (was null — the dialog read "выпавшие на ,"), plus a guard against any valued tag used without a value, v218: hairline separators between weapons, systems, talents, core bonuses and frame traits (same 1px line as pilot gear, no accent), trait names bold, v219: the rules blocks (Statuses, Structure Loss, Reactor Overheat, Rest and Full Repair) moved from the Mech tab to Rules below Reactions; the Full Repair button stays on the Mech tab, now always visible under the Core Power panel; no details block auto-opens in Rules; Back with no dialog open returns to the main tab from a non-main tab, v220: the status reference in Rules is a compact name-only list — the description opens on tap (one at a time) and applying/removing is a separate ＋/✓ button per row; the Full Repair button asks for confirmation and is now the quiet outline style instead of primary, v221: the popstate listener is bound at startup (not on the first dialog open) and one Back press does exactly one step — closing a dialog no longer also switches tabs, v222: Nuclear Cavalier III adds the Fuel Rod Gun on its own Integrated mount (one mount per specific weapon, per the book); no provenance is kept and lowering the rank does not remove the gun, v223: the granted mount is marked with a source (nuc-cav) — removing the talent or lowering it below III now removes the gun and the empty mount, touching only marked mounts; a manually added Fuel Rod Gun is never touched, v224: B2 named records closed — 30 system actions in My Actions (29 quick incl. 5 grenades as Quick and //SCORPION as a reaction; Grapple Swing, Roland Chamber and Repulse/Attract are not actions and stay text-only), v225: B2 unnamed activations closed — 28 system actions in My Actions (all quick; entry name = system name); Explosive Vents is not an action (it triggers automatically) and stays text-only; My Actions now holds 136 entries, v226: talent dice are chips with a counter on the talent card (Leader pool 3/5/6 by rank, Duelist pool 0-3, Brawler/Gunslinger/Torrent value 6 down to 1); the die rule text leaves the card (Leader II keeps its reaction sentence) and lives in the chip dialog; full repair resets the dice; the AI tag shows on the mech card when an AI system is installed, red with a count when more than one AI counts (Enlightenment does not count towards the one-AI limit), v227: the same dice chips in the talent search — the die rule text leaves the search result too, the chip (name only, the talent is not owned yet) opens the full rules, v228: in the search, every rank stays visible and the dice chip sits on its own rank line (Leader: chip on I, II and III; Duelist: II and III; Brawler/Gunslinger/Stormbringer: III), so it is clear what each level adds; the standalone chip above the description is gone, v229: Wallflower Act 1 imported — Kidd (own license, 5 systems + Blackspot laser), Sagarmatha (GMS LL0, HP 8), Enkidu (Tokugawa variant, Plasma Talons as its integrated weapon), Worldkiller Genghis Mk I (Genghis variant) and the Swallowtail Ranger Variant (Swallowtail variant), Empath, 6 exotic weapons/systems available without a license, 11 new actions in My Actions (10 quick + the Empath reaction); variant frames are gated by their base license in the search (frameAvailable fix); Plasma Maul Overkill is 1, v230: license vibe descriptions replace the rank summary; license and frame search match the vibe text (e.g. «дрон» finds drone licenses); frame search shows the license frame description instead of the Core Power name, v231: no « · LL2» anywhere; «страйкер» → «штурмовик»; license name is «КОРП: Имя» (e.g. «IPS-N: Влад»); the license row shows the role on its own line, the full vibe text in license search, the frame description only in the Rules list; frame rows show only the name and the frame description, v232: search and the Rules lists show the SAME rows (licenses — role + full vibe text, frames — frame description only); the license and frame detail cards match their rows (no compact/full versions); the vibe text is capitalized at render time (role parts and the first letter of each description), v233: vibe labels are inline with their text (only the name <b> is block-level), hairline dividers between the vibe blocks, row buttons aligned to the top; licenses and frames are sorted by Corporation → Combat distance → Name; v234: the license/frame row buttons float right so the text fills the full card width (4px radius), the vibe text and the frame description use the normal color (not dim), the GMS hint has a smaller top margin; v235: the vibe block has a 10px top margin, the Rules sections’ paragraphs use the normal color (no dim); v236 (correction of the v235 misread): the vibe text is back to 12px, and the .dbinfo span (role line, frame description) uses the dim color; v237: frame rows match the license rows — «КОРП: Имя» (e.g. «GMS: Эверест»), a role line (from the license vibe; GMS frames get the user-supplied «LL0 Танк» / «LL0 Контролер-Хакер» / «LL0 Универсал»), the frame detail matches its row, and frame search matches the GMS role label; v238: the full vibe text is removed from the license detail (the role line stays; the grants already list everything), and a non-core license shows its source at the bottom (Kidd — No Room for a Wallflower, Act 1; i18n u264); v239: sources continue to the item detail pages — the frame detail and the ref dialog (systems, weapons, talents) show the source at the bottom for non-core items (ITEM_SOURCE map: 5 Wallflower frames, 11 Wallflower systems, 6 Wallflower weapons, Empath, and Chomolungma from Operation: Solstice Rain; core items show no source); v240: editing is OFF by default everywhere for a new character (DEFAULTS and migrate() default all ten edit flags to false; the static toggle buttons render off; an imported profile already did this) — the sheet opens clean, editing is turned on with the wrench toggle; existing saves keep their recorded setting; v241: The Long Rim imported — Atlas, Caliban, Kobold, Lich, Sunzi, Zheng (each its own LL2 license), 25 systems, 11 weapons, Spaceborn and Black Thumb talents; 36 new actions in My Actions (29 quick + 2 reactions + 5 protocols); LICENSE_VIBE for the 6 new licenses (DRAFT until the user reviews them); ITEM_SOURCE / LICENSE_SOURCE → The Long Rim (44 items + 6 licenses); Caliban carries the Flayer Shotgun as its integrated weapon (Plasma Talons precedent); Spaceborn EVA is exotic (lic GMS, lab Exotic · 0 SP); the Fusion Rifle damage is the 1-6 range, not a die; frame-trait actions (Atlas Jäger Dodge, Sunzi Slip) stay text-only, like the Kidd Reroute Power precedent; downtime actions (Go Diving, Gunfight) and weapon mods (Supermassive Mod, Molten Wreathe) are not imported — the tracker has no downtime or weapon-mods section; v242: Wallflower pilot gear imported — 7 items (Anti-Armor Signature Weapon, Bahadur\'s Reserve, Hercynian Rations, Locus, 3 Carapace Hardsuits; draft RU, user to verify); PILOT_GEAR_DB 37 → 44; pilotDamageType maps capital-V «Variable» to «выбранный» (Anti-Armor damage Variable 5); the Molotov Cocktail action and hardsuit energy resistance stay data-only — the tracker does not render pilot-gear actions; v243: five books imported — Karrakin, Dustgrave, Siren\'s Song, Winter Scar, Shadow of the Wolf (14 frames, 23 systems, 19 weapons, 6 talents; draft RU, user to verify); 26 new actions in My Actions (14 quick + 6 reactions + 6 protocols); LICENSE_VIBE for the 10 new licenses (DRAFT until the user reviews them); ITEM_SOURCE / LICENSE_SOURCE → the five books (62 items + 10 licenses); variant frames share their base license (Orchis → Black Witch, Calendula → Minotaur, Störtebeker → Raleigh, Viceroy → Monarch); 3 integrated weapons (Marathon Arc Bow, Colossus Termo-Unguis, Shock Claws); system effects are now kept (v241 dropped them — 4 Long Rim systems lost theirs); the Other-activation action (Champions, Guide My Hands) is a 1/scene reaction; pilot gear 44 → 61 (17 new: 12 Madrigal, Psionic Piston, 4 Shadow of the Wolf); pilotDamageType is now case-insensitive (sotw .lcp uses lowercase kinetic/burn); v244: the frame vibe description is removed from the frame detail (stays in the list rows only — search and Rules); the detail keeps the role line, like the license detail since v238; v245: frame vibes are short tags (1-2 words) — size rule (size < 1 «маленький», > 1 «гигант»), «регенерация» only on Balor, «дроны» on frames with drone mechanics (Hydra keeps it in the role only); frame search also matches the license role; tagless frames (Genghis, Hydra, Raleigh) render no empty description block; v246: license rows use short tags — «Оружие и системы: [tags]» + «Фрейм: [tags]» (Фрейм 1/2 for two-frame licenses); systems are «система (чего)» from a controlled vocabulary, hard systems become an «N системы» counter; licenses with no weapons/systems show no line; tagless licenses show the frame name; v247: the license frame line shows the frame name + the exact tag line from the frame list (frameRowSub), tagless frames show only the name; hairline dividers removed from license rows; Gilgamesh «Больше зарядов»; v248: one frame line — role + tags (each tag capitalized, capList), GMS rows show only the role (core name removed from the list); Napoleon role «Время как броня» → «Уменьшение урона»; license frame lines use the same full line (frameRowFull), so the role duplicates in single-frame licenses (user to decide); v249: the separate role line is removed from license rows (the role stays inside the frame lines); the license description (.lic-vibe) is dim, the name stays bright; the license detail keeps its role line; v250: the license role is removed from license display entirely (rows + detail) — frame lines in licenses show tags only (frameRowSub), the role stays in the frame list/detail (frameRowFull); Minotaur role «живой лабиринт» removed (the «Стена» tag says it); v251: 7 variant frames share base licenses (Empakaai → Blackbeard, Amber Phantom → Metalmark, Lycan → Manticore, Kutuzov → Napoleon, Taraxacum → Lancaster, Hecatoncheires → Balor, Tagetes → Sherman) — their empty licenses are gone, licenses 45 → 38; variant frames show the base license tag (known v245 limitation); v252: variant frames show their OWN role + tags (FRAME_VIBE per frame, 52 entries; GMS stays on GMS_FRAME_ROLE) — the license has no role/tags anymore, each frame has its own; v253: license rows show role+tags per frame (frameRowFull); license names use the base frame Russian name (HA: Чингис); «Генгис» → «Чингис», system action headers use the Russian name; v254: model numbers are not highlighted (Мк 3, D/D 288, SSC-30, T-1, HHS-075, Тип-3, obj/00001) — dice, ranges and values still are; v255: «N SP» is not highlighted (and «SP: N» in weapon descriptions); the SP counter is always visible; weapon SP counts in the counter (13 weapons: 7 core from «SP: N» in descriptions + 6 from .lcp sp fields); v256: orphaned local profiles (no Drive file, inactive) get a delete button; deleteLocalProfile removes only the catalog entry (active profile and KEY untouched), confirm decline and Drive/active calls are no-ops); v257: fractions (1/2, 1/4) are not highlighted (1/round, 1-6, dice and values still are); .dbinfo span scoped to direct children, so highlighted numbers in search descriptions stay inline; v258: search and license/frame details are a fullscreen view (not a dialog) replacing the main content and navbar (single scroll, no backdrop), the search input is a plain visible field (no autofocus, v61/v62 blur hack removed), a navbar-styled «Закрыть» bar sits at the bottom of the view; v259: closing the search view restores the main page scroll deferred via double rAF (like showTab), so it no longer opens at the top after adding an item; v260: Core Bonus and pilot gear pickers are fullscreen views too (shared fullscreenView helpers, navbar-styled «Закрыть» bar, no autofocus/blur hack, Back closes the view); v261: history.scrollRestoration is manual at startup, so the browser no longer restores the scroll to 0 on Back after closing a view (the v259 double rAF is now the only scroll restore); the history entry is pushed before the view opens (search, Core Bonus, pilot gear); v262: weapon cards collapse/expand on click like systems (openWeap set keyed by mount:name, description always in the card body in both modes, charges/Loading/delete stopPropagation); section headers toggle editing on click anywhere in the header (slider onclick removed, no double toggle); v263: pilot equipment cards collapse/expand on click like systems/weapons (openPilotEquip set keyed by gear id, description in the card body); the open/collapsed state of systems, weapons and pilot equipment persists in a profile-independent localStorage key (lancer-tracker-ui-v1) across page reloads and profile switches; v264: the «marked N» buttons open a damage roll dialog (number of d6 = marks, take the lowest, full result table from the rules) instead of the stat reference (labels still open the reference); the structure dialog has a Destroy weapon/system button opening a picker (a mount destroys all its weapons, a system destroys one); destroyed weapons/systems show a Destroyed chip and a struck-through name; the chip dialog explains the 1 Repair Rest way but notes other ways exist, so Repair now only marks the item repaired and never spends Repairs; v265: the Repair button is now just «Починить»/«Repair» (one line); the damage roll dialog table rows are collapsed by default (header with roll + result name visible, description hidden, tap to expand, fresh render on each open — the dialog fits one screen); the Destroyed chip moved from the name row into the tags row, before the standard tag chips (the tags row renders even with no tags when the item is destroyed), the name stays struck through; the «marked N» button turns yellow with a «!» circle when marks grow since the damage roll dialog was last opened (seen in the UI key), opening the dialog clears it; the big Loading button is now a chip in the tags row (green when loaded, red when unloaded, right after Destroyed; pilot gear has 3 Loading items with the same chip, systems have none); a destroyed weapon/system also strikes through its meta lines (.wmeta), while the standard tags and all chips stay readable (the tags strikethrough was cancelled); v266: the Loading chips no longer carry a ✓/✕ prefix (just «Заряжено»/«Разряжено», so all chips in the tags row are the same height); the Destroy weapon/system button now opens an inline dropdown inside the damage roll dialog instead of a separate fullscreen view (tap a mount to destroy all its weapons, tap a system to destroy one; the dialog stays open after destroying, tapping the button again collapses the dropdown); Full Repair also repairs all destroyed weapons and systems (pilot equipment untouched); v267: the destroy menu is now a real upward-opening dropdown like import/export (full dialog width, separators between options, hover highlight, ▴ indicator; closes on re-tap, outside click, or Escape); the mount option no longer repeats «всё оружие маунта» (already in the System Trauma table); the ✓/✕ icons are back in the Loading chips, aligned by CSS (inline-flex chip, icon span with line-height:1), so all chips in the tags row are the same height; v268: destroying a weapon mount or a system shakes the damage roll dialog (shake-small, same horizontal keyframes; the dialog is in the top layer so shaking main alone would be invisible); the table rows that grant a status have an Apply/Remove status button in the expanded body (Glancing Blow/Direct Hit/Emergency Shunt/Destabilized Power Plant/Meltdown), toggling the status via toggleStatus; v269: the two static damage tables (Structure Loss, Reactor Overheat) are gone from the Rules tab — they live only in the damage roll dialog now (dialog title still comes from STR u021/u035, rows from STR u026-u049); orphaned intros u022/u036 deleted from STR; v270: the shake class is cleared on a 500 ms timeout after the animation ends, so reopening the damage table or the repair dialog from the Destroyed chip no longer replays the shake; the destroy dropdown has a 1px var(--accent) border matching the destroy button (import/export menus untouched); v271: HP reaching 0 costs 1 Structure and restores HP to max (excess damage carries over, repeating while HP stays <= 0; at 0 Structure HP just stays 0, mech destroyed); heat over the Heat Cap costs 1 Stress and resets heat to 0 (excess over the overflow point carries over; at 0 Stress heat stays at the cap); sitting exactly at the cap is fine; at 0 Structure/Stress the damage dialog shows the rules consequences instead of the dice line (mech destroyed / reactor meltdown at the end of your next turn), tables stay for reference; the HP ring and heat thermometer keep their 0.25s transition — the overflow jump animates through it, visual smoothness checked on the phone; v272: losing the LAST Structure/Stress no longer resets HP/Heat — HP stays 0 when the mech is destroyed, Heat stays at the cap when the reactor melts down; the reset happens only while Structure/Stress remains; v273: cumulative delta tracker (click counter) above the HP ring and the heat thermometer — each +/- click adds to the cumulative delta (overflow clicks count the click, not the value jump; no-op clicks do not count), the structure/stress line shows the actual losses from overflow with a pop, the container hides 2 s after the last click and the counters reset; v274: the "Ресурсы боя" heading is gone — its place is now a reserved 32px strip above the HP/Heat row for the delta indicators; the delta is a single line ("-3 hp · -1 Structure"); holding a +/- button repeats the step (one at once, then every 150 ms after a 500 ms pause, ~7 steps/s); a tap is exactly one step; no-op repeats at the clamp do not grow the delta; v275: the one-line delta is enforced — white-space:nowrap is back on .delta-container (without it the text wrapped: the width is capped by the 150px .ring-wrap, so "-19 hp · -1 Structure" broke into two lines and spilled over the strip), flex-shrink:0 on its children, and the .res-top strip is 36px; phase AI now allows 5 nowrap uses (the fifth is the delta container); v276: footer links to the Privacy Policy and Terms of Service pages (Google OAuth consent screen requires the home page to link to the privacy policy); v277: footer version shortened to just v277 (was the long Russian label); footer policy/terms links restyled as small dim centered links with a dot separator (no blue underline); v278: footer is one row — Privacy Policy, Terms of Service, version and language toggle in .footer-links (space-evenly, 10px top margin); the old version row is gone with its CSS; v279: the Full Repair button is gone from the Mech tab — its place is two yellow borderless text buttons in the Rules Rest and Full Repair block: Apply 1 Hour of Rest (heat 0, statuses cleared, pilot heals half max HP rounded up, Down and Out cleared; overcharge and Core Power untouched) and Apply Full Repair; u014 removed; the Core Power description on the main tab now cuts at 120 chars (about 3 lines) instead of 240; v280: destroying a weapon/system is a separate dialog with its own scroll (was an upward dropdown inside the damage dialog, v267: a long list did not fit and did not scroll); system rows carry the «Система:»/«System:» prefix; the list rows are separated by orange lines (var(--accent)); v281: the «max: N» labels of HP and Heat open their references again — the parent .ring-val/.thermo-val containers are pointer-events:none, so the max labels needed pointer-events:auto (the click fell through to the ring/thermometer behind); the onclick was already on the max labels since before v279, only the CSS was missing; v282: in the Quick actions reference, the Quick Tech options now come before «Другие действия»; v283: tapping the frame name on the Mech tab opens its stats window (same detail as the ⓘ button in search/Rules); Back closes the view, and the pick button is hidden there (re-applying your own frame would reset the mounts); v284: the search «← Назад» button is display:none when hidden (was visibility:hidden, which kept ~85px of layout space and squeezed the search input — the input now spans the full row to the ✕ button); the Rules license and frame lists are gone, replaced by link rows in the same section style with a 🔍 instead of the caret, opening the regular license/frame search; the frame search from Rules shows all 55 frames without the license filter (searchFrameAll); renderRulesFrameList/renderRulesLicenseList removed; v285: the license and frame search rows have no buttons — tapping a row opens its detail (the take button lives in the detail: «＋ Взять лицензию» / «＋ Выбрать этот фрейм»); the row-button CSS (.dbrow-float .btn) is gone, clickable rows are .dbrow-link with cursor:pointer; v286: the search list scroll is saved when opening a detail and restored on Back (searchDlgPopOne, double rAF); the bottom Close button now works like Back (searchDlgBack — one step back, closes only at the top level); fullscreenViewShow no longer clobbers the main return scroll when pushing a detail (already-open guard), the detail opens at the top via an explicit scrollTo in searchDlgPush; v287: Mount/Dismount is a full action, not «quick or full» (u125, RU+EN) — the book heading «MOUNT, DISMOUNT, AND EJECT (QUICK OR FULL)» covers the group: Mount/Dismount is full, Eject is quick (already its own entry, u126); v288: «Уникальное» is no longer a chip — it is plain text in the lab/meta line right before SP (weapons, systems, search results, detail dialogs); granted-action chips are blue (.tag.grant, --accent2) and the action dialog shows the action type first, e.g. «Протокол. Получено от: Расширенный отсек» (grant_from — Transfer Control is a PROTOCOL, not a quick action); weapons grant action chips like systems do — Autopod now shows its «Автономная атака» reaction chip on the weapon card (grantsOf weapon branch, grantLabel weapon branch); Mount/Dismount moved from Quick actions to Full actions; v289: the action dialog shows the default 1/round for reactions without an explicit per (e.g. Autonomous Assault), like My Actions does; v290: My Actions is now just a list of blue grant chips, one per line, grouped by quick/reaction/protocol (trigger/effect/per live in the chip detail dialog); coreBonus grants get a blue chip on the core bonus card (heldimage — The Lesson of the Held Image) via new grantsOf/grantLabel coreBonus branches; v291: a Start screen replaces the auto-opening wizard for new users — four ready LL0 presets (assault/tank/sniper/hacker, funny pilot names) plus a blank sheet; the scary «Сбросить всё» button is now «Новый пилот» and opens the Start screen (replacing a non-fresh pilot confirms); every block shows a readiness counter like SP (talents 3+LL, triggers 8+2·LL bonus, core floor(LL/3), HASE 2+LL, mounts filled) and the Rules tab has a readiness checklist of what is still missing, tappable to jump to the block; v292: preset cards and readiness items set an explicit text color (a bare button takes the dark UA ButtonText and was invisible on the dark surface); #startView is display:none by default (its fixed Close bar floated over the main screen on every open); licenses have no readiness counter — licenses ARE the level, always N/N; v293: readiness is a full message on its own line under the block header, not a bare «3/3» in the header (e.g. «Таланты: выбрано 3 из 3 — готово ✓»); a green message shows only in that block’s edit mode, a non-green one always — so raising LL makes every unpicked block visible at once; mounts have no counter, empty mounts say «оружие не выбрано» in amber; the Core Bonuses summary line is now coloured the same way; v294: the HASE message sits after the stats and before the HASE hint; the SP counter uses the same readiness format («SP: использовано X из Y — готово ✓» / «— перерасход N») and the same hiding rule (green only in systems edit mode, overage always visible); the Core Bonuses message moved to the top of its card, before the hint about which level unlocks what; v295: the replace-pilot confirm no longer says data will be erased — a Drive-backed pilot is told it stays in the profile list and can be brought back with «Activate», a local pilot is warned the data will be lost and pointed to «Export JSON» in the menu first; v296: every preset card shows its LL (LL0 for now, LL2 presets coming); every preset includes pilot gear (4 items, not shown on the card) — assault: Assault Hardsuit, Medium A/C, Frag Grenades, Stims; tank: Heavy Hardsuit, Light A/C, Patch, Nanite Spray; sniper: Stealth Hardsuit, Light Signature, Smart Scope, Camo Cloth; hacker: Light Hardsuit, Light A/C, Dataplating, Handheld Printer; Flex no longer holds a single Aux — tank/sniper/hacker Flex now hold two Aux weapons (knife + pistol), assault keeps its Main Shotgun in Flex; v297: HASE is 2 points in one stat per preset (assault Hull 2, sniper Agility 2, no Systems on the sniper); the start subtitle is removed, the blank sheet is the first option, preset cards are separated by a thin divider; the «Готовность пилота» checklist is removed from the Rules tab (per-block readiness messages stay); 6 LL2 presets added — Blackbeard «Мясник», Tokugawa «Ронин», Minotaur «Лабиринт», Mourning Cloak «Тень», Napoleon «Бастион», Lancaster «Обоз» — each with its license at rank II, its frame, 4 HASE, 5 talent ranks, 12 trigger bonus and pilot gear; v298: Google Drive access tokens live only 1 hour and cannot be made longer, but the tracker now refreshes them silently — on startup and on a 401 it calls requestAccessToken({prompt:\'\'}) first, and the resume button only appears when the silent refresh genuinely fails (signed out of Google or consent revoked); v299: the preset divider used the undefined --hatch-widget-border variable, so its background was transparent and the lines were invisible — it now uses the tracker --line variable; v300: LL2 preset roles no longer repeat their mech names (role and nickname are separate now), pilot surnames are all unique, and one of the tanks is Alyosha Popovich (Napoleon «Бастион»); v301: preset cards show the frame and core system on the last line instead of the talents; v302: correction — the user meant the corporation, not the core system: the last line now shows the corporation and frame (e.g. «GMS · Эверест», «IPS-N · Чёрная Борода»); v303: Alyosha Popovich is small and that is an important trait — his callsign is now «Кузнечик» (not «Титан») and his background says «маленький, юркий бывший охранник»; the giant tank (Napoleon «Бастион») gets real artillery — a Mortar instead of the Shotgun in its Main/Aux mount (Napoleon has no Heavy mount, so a Howitzer cannot fit); v304: artillery is a separate preset, not a Mortar on the tank — Napoleon is replaced by Drake (IPS-N, size 2, Main/Main/Heavy, core Fortress) for Alyosha Popovich «Оплот» (mech «Крепость», callsign changed from «Кузнечик» at the user\'s word — a grasshopper no longer fits the big fortress tank); two new LL2 presets — Atlas (SSC, size 0.5, giant-killer, mech «Давид», pilot Petya Sinitsyn «Праща») and Sherman (HA, artillery, mech «Катюша», pilot Misha Gromov «Град», Howitzer in Heavy + Mortar in Main); eight LL2 presets now; v305: weapon type is now shown — the type (Cannon/Rifle/Launcher/Melee/Nexus/CQB/...) was in the DB (w.t/w.tr) and in license descriptions (LICENSE_VIBE.weapons: «винтовка, клинок», «кнут, нексус»), but never displayed on the weapon card, search row or detail view, while talents (Siege Specialist — Cannons, Crack Shot — Rifles, Stormbringer — Launchers) key off the type; the type is now first in the weapon meta line, search row and detail view (systems already showed theirs); v306: the LL0 tank and hacker are no longer on the Everest — GMS has three frames: tank moves to Sagarmatha (size 2, armor 1, Guardian covers allies, Rallying Cry core; mounts Main/Flex/Heavy match, systems SP 5/6), hacker moves to Chomolungma (Advanced Intrusion Package core, Brilliance + Data Siphon; mounts Main/Aux + Flex — the Heavy Machine Gun is dropped, no Heavy mount, Tactical Knife joins the Nexus in Main/Aux; systems SP 2/8); assault and sniper stay on the Everest; v307: CQB is no longer translated — the weapon type is \'CQB\' in both languages (19 weapons in db.js, 15 in ru_weapons.json; Mimic Gun example text and the Viceroy trait now say CQB too), so it cannot be confused with Melee (\'Рукопашная\'); Engaged is \'В контакте\' — the status chip, the Grapple/Hide rules and every talent/system/frame/action that says \'ignores engagement\' now say \'контакт\' (\'Вовлечённость\', \'в ближнем бою\' as the status, \'зацеплены\' and \'в сцеплении\' are all gone; \'атака/оружие ближнего боя\' for melee and \'в ближнем бою\' for close-range battles stay); weapon search already matches both languages, so \'CQB\' finds CQB weapons. v308: the integrated weapon of a frame and its mount are locked — the Integrated mount is always first, and it and its weapon cannot be deleted or retyped even in edit mode. v309: integrated weapons have switchable profiles on a slider — ZF4 SOLIDCORE charges 1-4 (not Limited, Engineering does not touch the max), Apocalypse Rail die 1-4, Flayer and Shock Claws profiles; the card shows the live damage and range; the ZF4 description is rewritten as one clean text; full repair resets the ZF4 to 1 charge and the Apocalypse die to 4; M35 Mjolnir fires as a free action chip in My Actions. v310: dragging the profile slider no longer switches tabs — the tab swipe ignores gestures that start on a range input, and the slider sets touch-action: pan-y. v311: old saves kept showing the stale ZF4 description (the same text four times) because dispVal treats a stored value that differs from the DB as a user edit — migrate() now resets the stale ZF4 text to the clean DB text, while a genuine user edit is left alone. v312: free actions are a separate category in My Actions (after quick actions), not a subsection of quick — isFreeAction splits them out of ACTIONS_REF.quick, with their own heading (u265). v313: for 2-profile weapons the profile names flank the slider (no Profile label, no stops group), so the slider is shorter; the Flayer butt strike is a chip — a new On attack type (isOnAttack, heading u266) in My Actions. v314: full actions are a separate category in My Actions (after free actions), not a subsection of quick — isFullAction/isFullTech split them out of ACTIONS_REF.quick, with their own heading (u267); Wide-Area Code Pulse (Chomolungma) added as a chip; free-action trigger clarity — Valiant Charge now states 1/scene on your turn, Transmuting Spark now states its NHP trigger; 8 new free-action chips (Autogun, Ghast Nexus deploy, Legion Nexus, D/D 288 disperse, Executioner, Exemplar Mark, Spotter Lock On, Spaceborn move). v315: Shock Claws have 3 profiles (Ruined 4d6+6 added); the profile slider layout is now [Profile:] [slider] [current profile name] for every profile weapon (no flanking, no stops group); the weapon description shows only the current profile section (profDescSection), and the Shock Claws Overkill {VAL} is fixed to Overkill 1 in db.js, with a migrate() reset for old saves. v316: 17 more free-action chips with explicit triggers (Duelist Feint + Grapple/Ram, Hunter Throw, Orator Dice, Exemplar Duel, Perimeter Command Plate Flight, Mist Feathers Boost, Sunzi Slip, Raleigh Reload, Ushabti Omnigun, Iku Hand Grapple, Gilgamesh Field Repair, Everest Power Up Boost, Enkidu Crush Boost, Minotaur Mount/Dismount, Iskander Extra Mines, Kidd Rapid Deployment) — free actions in My Actions now 30. v317: profile slider capped at 120px max-width so the right-side label cannot resize it; per-profile tag chips — Shock Claws show AP, Accurate, Overkill 1 and Flayer profiles change tags (Standard: Inaccurate, Knockback 2; Autochoke: Accurate, Knockback 5). v318: On attack is not a separate type — the Flayer Butt Strike is a free action (trigger: on attack), the On attack category and heading are gone; Butt Strike now sits under the free actions heading. v319: blue action chips carry a type icon (○ free, ◐ quick, ● full action, ◈ quick tech, ◆ full tech, ↪ reaction, ≡ protocol) in an act-ico span, like the reload chip icons. v320: the type icon is bigger (14px) and vertically centered (vertical-align:middle) — the 11px icons sat below the chip center. v321: the icon is bigger still (16px) and the grant chip is inline-flex with centered items — vertical-align:middle did not center the glyphs on the phone. v322: the reaction icon is mirrored (↪, hook points at the text). v323: the type icon is 18px and the low-sitting glyphs (all but ≡) are nudged up 2px — the font places them low, so honest centering does not center them. v324: Invade options are Quick Techs too (their tx starts with Invade option:, not Quick Tech:) — they get ◈; per-glyph nudge: circles/diamonds -1px (at -2px they sat too high), reaction -2px (was great), protocol ≡ back to 16px. v325: the weapon grant chip is steel-colored (var(--dim)), not blue, and carries no icon. v326: the Integrated mount has no add-weapon buttons (its weapons cannot be deleted, so adding there was a trap); addWeaponByIndex/addCustomWeapon refuse Integrated mounts. v327: frame traits match core bonuses (bright bold name, dim 13px description); a global .dim rule was missing, so class="dim" never actually dimmed anything. v328: the blank sheet is honestly empty — pilot Alyosha Popovich, empty callsign/mech, no systems; the tank is Dobrynya Nikitich; 0 SP says nothing selected, not ready (and stays visible with edit off). v329: the blank card drops the Bare Everest line; the SP counter tracks to the end — partial SP shows free SP (amber, always visible), only fully used SP says ready. v330: Core Bonuses to the bottom of the Mech tab (Notes to the bottom of the Pilot tab); licenses embedded in the Pilot card (no separate section); LL and Grit in one line — LL пилота: N, Grit: M (½ LL); Drake is Dobrynya Nikitich (Оплот), the LL0 tank is Ilya Muromets; v332: the LL line says License Level (LL), licenses show their corporation in yellow, comma-separated, and open on click, Mourning Cloak replaced by Metalmark (the «Мираж» invisible assassin); v333: Calendula gets its three action chips (Weighing of Inequitable Hearts quick, Execrate quick tech, Grammaton Mantle protocol) and a new LL2 preset «Проклятие» (Olga Smirnova «Ведьма», Minotaur II license); v334: the crazy guy with the shotgun joins — new LL2 preset Caliban «Грохот» (Vanya Tikhonov «Псих», Caliban II license, Hammer U-RPL in the Heavy mount); v335: license chips are bile yellow (#c9c13b) instead of salmon red, the LL line sits close under the licenses, and Back from a license opened on the Pilot tab closes the view instead of revealing a stray search; v336: all 36 missing core-power chips added (every frame except Tagetes, whose core is a Stabilize trigger) — each states its (1 CP) cost, and the 6 Efficient ones state the CP refund. ACTIONS_REF is now 276 (quick 192, protocols 49); v337: the Loading chip (Loaded/Unloaded) is the first chip in the tags row, not a separate line above it — the Destroyed chip sits first in the same row. v338: +КАСТОМ removed from talents, triggers and licenses — a single big + Талант / + Триггер / + Лицензия button (like + Core Bonus) opens search; edit-mode inputs are borderless fields matching view mode (.fld). v339: the creation wizard is gone (the Start screen with presets/blank sheet replaces it); the level-up is a fullscreen view (#luView) instead of a modal overlay, so search opened from it no longer hides behind the overlay, and closing search returns to the level-up instead of the main screen. v340: the site moved to the repo root (ssokratov.github.io) — footer Privacy/Terms links and the LICENSE link in Terms now point at the root URL, no more /map_planner in the path. v341: the Google Drive button and the Export JSON dropdown swapped places in the footer action grid (Drive now comes before Import/Export). v342: the Export JSON dropdown is back inside the footer action grid (the v341 swap had left it outside the grid, so it rendered full-width on its own row). v343: the app icon is now a full-bleed red square (the icon.svg background is filled with the rim red, no more transparent/white corners) and an apple-touch-icon.png (180x180) was added for iOS home-screen installs; the top arc was widened (72 deg) so the word LANCER fits — the old 60-deg arc clipped the final R. v344: the apple-touch-icon link now points at ./app-icon.png (the filename the user pushed the PNG as). v345: the license name in edit mode is static text, not a dropdown — a license is changed only via the search picker (+ Лицензия button); the licenseNameOptions function is gone. v346: the level-up wizard is being rebuilt on familiar sections + readiness messages (no hard caps, over-picking shows as «перебор N»); the license step is now second (after the overview) and shows the licenses section; the done/summary step is gone; luRaiseLicense is replaced by the rank dropdown (luSetLicenseRank); the core step is always shown (at LL0–2 its message says nothing is due yet). v347: the license step has no under/over message — the user sets as many licenses as they want and later steps compute from the resulting LL (works for a multi-level jump, e.g. LL0 → LL3); the trigger step is now the familiar triggers section + readiness message (bonus is a number field, no +2 toggle, no one-pick cap; luRaiseTrigger is gone). v348: the trigger name is static text (span, like in view mode) on BOTH screens — the wizard trigger step and the regular Triggers section; the input is only on the bonus number (luSetTriggerName is gone). v349: the bonus number input keeps the green gradient and square corners like the view-mode span — the global input[type=number] rule (higher specificity than .trig-val) had covered the green with dark panel2 and added a round border-radius:6px; the input now re-asserts the green gradient and border-radius:0, integrated into the cell like the HASE stat inputs. v350: the HASE step is now trigger-style rows + readiness message (stat name in amber --hud-amber like the «СТАТЫ» heading, value on the green .trig-val background, number field, no +1 toggle, no one-pick cap; luRaiseHase is gone); the regular stats card is unchanged. v351: the HASE stat name background is orange too (the HASE row gradient, not steel grey); the talent step is now the familiar talents section + readiness message (name field, rank dropdown I/II/III, delete, + Талант via search; luRaiseTalent/luRemoveTalent are gone); the core step is now the familiar core bonuses section (name + description + grant chips + delete) + readiness message (luRemoveCore is gone; the + Core Bonus button is never disabled); the one-pick state (luPicked) and the new-item markers (luBase/luIsNew/luNewAdded) are gone — every wizard step is now a familiar section with no hard caps. v352: u220 now reads «Новый Core Bonus каждые 3 уровня лицензии» (was «Новый слот Core Bonus.»); the wizard talent step shows the full talent items like the regular section — rank descriptions, dice buttons and grant chips under each talent, not just the compact row. v353: the HASE step is back to trigger colours (grey name on steel, green number) — the orange .hase-row rule is gone; the HASE step now shows the u061 hint about what each point gives, like the main stats screen when editing. v354: u063 (talents hint) is now just «На LL0: три таланта ранга I, потом +1 ранг за уровень.» — the database/search paragraph is gone, on both the regular talents section and the wizard talent step (which now uses u063 instead of u218). v355: wizard hints have a smaller bottom padding (#luView .hint padding-bottom 6px instead of 16px — the gap after the hint was too big, talents and HASE); the HASE u061 hint now sits BELOW the stat rows and is smaller (12px). v356: the HASE hint is split — «На старте: 2 очка, потом +1 очко за уровень.» (u271) stays at the top like the other steps, and the breakdown (u272 — what each point gives) sits below the stats as plain lines with no bullets or list indents, 12px. v357: LL2 presets now have 4 triggers at +3 (= 12) instead of 6 at +2 — the old triggers are upgraded, no new ones added per level; Black Thumb is gone from all 3 hacker presets (LL0 «Призрак» Hacker 1->2, LL2 Minotaur/Calendula Hacker 2->3, talent totals unchanged). v358: +3 was wrong — triggers are only +2/+4/+6 (steps of +2, max +6, core rulebook + COMP/CON): LL2 presets are now 2x +4 + 2x +2 (= 12), the first two triggers upgraded. v359: trigger descriptions from the core rulebook (p. 26-27, Example Triggers) — d EN, dr RU for all 22 triggers; tap a trigger name to open its help in the tag dialog, and the picker shows the description under each name. v360: the footer row (version, language toggle, Privacy/Terms) moved out of <main> — it now sits at the bottom of every screen, including fullscreen views (search, start, level-up) that hide the main content and navbar. v361: switching the language now re-renders the open fullscreen view too (search results/details, start, level-up, core bonus and pilot gear pickers) — the license list no longer stays in the old language. v362: new Standard Actions section in Rules — all 28 standard actions from the reference as chips, structured like My Actions but white (.tag.std); the old reference text sections are untouched; tap a chip to open its reference description. v363: in RU the standard action chips (and the reference dialog title) show both names — Russian + English in brackets, e.g. Ускорение (Boost); in EN only the English name. v364: tech actions (Quick Tech: Bolster, Lock On, Scan, Invade; Full Tech) are light lightning-yellow chips (.tag.tech #ffe14d) instead of white, and moved to the end of the quick/full lists. v365: Invade options granted by anything (frame/system/talent) and shown in My Actions are the same light lightning-yellow .tag.tech chips instead of blue; the other My Actions chips stay blue. v366: the yellow Invade-option color now lives in refChip itself, so the options are yellow on every screen (My Actions, system/talent cards, license details), not just in Rules; non-Invade grants stay blue. v367: Wide-Area Code Pulse (Chomolungma) is a Full Tech (diamond icon) — its text says Full Action, but it is a special Invade tech attack, not a plain full action like Barrage. v368: the yellow .tag.tech chips are now for ALL tech actions (Quick Tech and Full Tech), not just Invade options — Full Tech is yellow in Standard Actions too, and tech attacks are close enough to Invade options; non-tech grants stay blue. v369: one font everywhere — Roboto from Google Fonts (400/500/700, display=swap); the old system-ui stack rendered Roboto on Android but Segoe UI on Windows. v370: Noto Sans Math for the action-type icons (.act-ico) — Roboto has only the empty and solid circles, the other five icons fell back to the platform symbol font (Segoe UI Symbol on Windows, Noto on Android); Noto Sans Math has all seven. v371: the custom icon shifts (shift1 -1px, shift2 -2px) are gone — they were tuned for the old glyphs, and the Noto Sans Math symbols sit centered on their own; icon size unchanged (18px, protocol 16px). v372: all action icons sit 1px down (the Noto Sans Math symbols sit a touch high), the protocol icon stays as before (16px, no shift); the old text reference sections (Quick/Full/Reactions/Pilot actions) are deleted — the Standard Actions chips replace them, STR u103-u140 stay for the chips and the reference dialog. v373 was prepared but not pushed (protocol also 1px down, 16px). v374: the protocol icon is 18px like all the others, with no shift (transform:none). v375: the four active-play reference sections (My Actions, Standard Actions, Statuses, Rest) moved from the Rules tab into a low ref panel on the Mech tab (after Core Power, before Stats) — four tab-like buttons, tapping the active one hides the reference; the Rules tab keeps only Turn structure and Level up. v376: the ref panel is a proper tab bar — square buttons with no gap (shared borders), the body attached directly below with no top border, the active button\'s bottom border blends into the body; the buttons are icons only (My Actions ⚡, Standard 📖, Statuses 🏷️, Rest 🛏️) with aria-labels. v377: Invade options are their own category in My Actions (header u276 «Твои опции Вторжения»), the ref panel headers are small (12px, dim), the status pane has its own «Статусы» header, and the Rest apply buttons are full-width primary (amber, bordered) instead of borderless links. v378: the ref panel is glued to the neighbouring sections (margin 0) with the standard 2px amber top border like the cards; the buttons are SVG icons (My Actions is a star, Statuses a tag, Rest a bed) and the Standard Actions button shows the action-type icons in a row (≡ ◐ ◐ ● ↪ — protocol, 2 quick, full, reaction, a reminder of the standard turn). v379: the ref panel headers are a touch bigger (13px instead of 12px). v380: the ref panel headers are 16px; all the panel icons are the same size (18px, normal font) — the SVG icons are 18px, the Standard Actions glyphs are the ordinary 18px .act-ico with no shrinking override, and the button horizontal padding and glyph gaps are removed so all 5 glyphs fit. v381: the full action is removed from the Standard Actions button (4 glyphs now: ≡ ◐ ◐ ↪); the glyphs are 22px so the Noto Sans Math circles (0.734em ink) match the 18px SVG icons; the buttons are flex with a fixed 36px height so all four are the same height. v382: the footer sticks to the bottom on short screens (body is a flex column, min-height 100dvh, footer margin-top:auto); the big gap before the footer on long screens is gone (main and fullscreen views padding-bottom 72px -> 10px — the fixed nav is now cleared by the footer\'s own 72px padding). v383: the 100dvh + margin-top:auto footer did NOT work (the footer fell behind the navbar on the phone) — classic sticky footer instead (html height:100%, body min-height:100%, main flex:1); the action buttons (New pilot, Level up, Drive, Import/Export) live only in the Rules tab now (the .global-footer moved inside #tabRules); the Standard Actions glyphs are 26px, protocol 1px down and reaction 1px up in the panel button, and the protocol chip icon is 1px up. v384: Boost is now «Рывок», not «Ускорение» (standard action only — Haste and the frame/system Boost grants keep «Ускорение»); the short standard actions are paired 2 per row (first 6 quick in 3 rows, first 2 full/reactions/pilot in 1 row each). v385: the Standard Actions tab icon is now «●/◐◐» (a full action OR two quick actions — the heart of a Lancer turn) instead of «≡◐◐↪»; the circles are 24px, a touch smaller than the 26px of v383; the per-glyph shifts are gone (they were tuned for ≡ and ↪). v386: the paired standard-action chips take only the width they need, not 50/50 — a short chip no longer squeezes a long one. v387: the Standard Actions tab icon circles are 18px (down from 24px). v388: the pair rows have the same vertical margin as the single rows (the pair carries margin:5px 0, the chips inside carry none — before, pairs had 0px between them and singles 10px); Skirmish and Boost swapped (Skirmish first); Improvised Attack shortened to «Импров. Атака» (chip + u120 reference). v389: the star (My Actions) and bed (Rest) icons are 20px, a touch bigger than the 18px tag and Standard Actions glyphs; the ref panel headings are not bold anymore (font-weight:400). v390: tapping a status row both expands its description AND applies/removes the status (the ＋/✓ button is gone); several statuses can be open at once (the one-open-at-a-time rule is removed). v391: the app is wider on wide phones (layout max-width 450px -> 600px for main, fullscreen views, footer, nav) so the license screen and footer are not squeezed into a narrow column; fullscreen views get flex:1 so the footer sits at the bottom of the screen instead of floating mid-screen when the view content is short. v392: Boost is Рывок everywhere now — no more Ускорение for the Boost action: the Everest Core Power (Hyperspectral Fuel Injector) reads «можете сделать Рывок», the three Boost grants are Рывок «Усиление» (Everest — the old «Усиления» genitive was nonsense), Рывок «Туманных перьев» (Mist Feathers) and Рывок «Энкиду» (Enkidu), and every Boost-action mention in action/system/frame descriptions says Рывок (the Haste talent keeps its name Ускорение — that is Haste, not Boost). v393: the status caret ▸ is replaced by a checkmark ✓ — it shows the status is active (applied); the expanded description itself shows the row is open. v394: the fullscreen views and .search-dlg get width:100% — with margin:0 auto alone they shrink-wrapped to the longest chip, so the license screen stayed as narrow as its longest tag despite max-width:600px. v395: the Everest Core Power active ability is «Разгон Реактора» (was «Усиление»/Power Up) and its Boost grant is «Свободный Рывок» (was «Рывок «Усиление»»); the Everest Initiative trait also gets a free-action chip in My Actions (ACTIONS_REF 276 -> 277). v396: «Разгон Реактора» is a protocol chip in My Actions too (new ACTIONS_REF.protocols entry everestpowerup, grant frame Everest, 1/scene; ACTIONS_REF 277 -> 278, protocols 49 -> 50). v397: the ref panel moves to the very top of the main screen — inside the resources card, above the HP ring, into the empty space the damage numbers use; the damage numbers (delta, z-index:5) draw right on top of the panel. v398: the ref panel sits ABOVE the resources card frame (not inside the card) — the resources card gets the res-card class with a reduced top padding of 6px, so the HP ring sits closer to the panel. v399: the free space above the trackers is reduced (.res-top padding-top 36px -> 8px), and the ref panel sections slide down smoothly when tapped (grid-template-rows 0fr -> 1fr, .28s, plus padding/border transitions; toggleRef now toggles the open class instead of hidden). v400: the ref buttons run right-to-left (Rest, Statuses, Standard, My Actions); the damage numbers sit lower by about half their height (delta bottom calc(100% - 8px)); the top buttons get volume (gradient + inset shadows); the panel slides out slower (.45s) and slides back smoothly too (panes hide only after the slide-up, via a 450ms timeout). v401: the yellow frames before and after the ref panel are gone — the panel buttons no longer have a yellow top border (was 2px amber since v378) and the resources card has a plain thin top border instead of the yellow one from .card. v402: the hit animation numbers sit a touch higher (delta bottom calc(100% - 8px) -> calc(100% - 2px), up 6px — the ring sits higher since v399, so the numbers follow it). v403: the double frame under the ref panel is gone — the resources card has NO top border at all (the panel buttons\' bottom border is the divider); and the same slide animation as the ref panel now applies to the collapsible card bodies (systems, weapons, pilot equipment) and the damage-row descriptions (grid minmax(0,0fr) -> minmax(0,1fr), .35s; margin-top animates too so no gap stays when closed). v404: one source of truth for statuses — the separate statusRefOpen Set is gone; a status row is expanded iff the status is applied (open = S.statuses.has). Removing a status by the chip X (or any path) collapses its row; tapping a row toggles the status and the expansion follows. v405: the Rules tab is full width (main now has width:100% — without it main was shrink-to-fit under margin:0 auto, so its width followed the active tab and the Rules tab with its short headings came out narrow); and the two Rules sections (Turn structure, Level up) are no longer native <details> (which do not animate) but div.rules-sec with a rotating caret and the same slide animation (grid minmax(0,0fr) -> minmax(0,1fr), .35s). v406: a grid collapse must have exactly ONE child — extra children land in implicit auto rows and do not collapse. The Level Up section had 6 children (p, ul, h3, ul, h3, ul), so collapsing hid only the first paragraph and the lists stayed visible; the content is now wrapped in a single .rules-sec-inner (same for .dmg-row-desc, which had text + a button as two grid items). v407: the Standard Action descriptions are formatted, not walls of text — Stabilize (u121), Scan (u114) and Jockey (u138) list their options as bullets (newline + •; the dialog body has white-space:pre-line, so no HTML list tags that esc() would break), and Invade (u115), Brace (u132) and Grapple (u107) break into separate lines per part; and the Rest pane descriptions use a smaller font (13px, h3 14px). v408: the light on the reference panel buttons now comes from BELOW, not above — the overlay gradient is 0deg (highlight at the bottom, shadow at the top), the inset shadows are flipped (dark line on top, light line at the bottom), and the button base colour is the core-power panel steel (#454e5e → #2b323e → #1a1f28), flipped for the same light direction (dark steel on top, light steel at the bottom); the active button stays amber but its gradient and shadows are flipped too. v409: the button tops no longer go to black — the steel base starts at mid steel #2b323e (not #1a1f28) and the overlay has no black in it; and all borders and shadows are gone from the buttons — only a thin line separates them (.ref-btn + .ref-btn border-left), no outer frame and no amber divider next to the active button. v410: the button gradient is now light at BOTH ends and a bit darker in the middle — steel #454e5e at top and bottom with #2b323e in the middle (the active amber button matches: #ffd34d at the ends, #ffb000 in the middle), so the light comes from both sides. v411: the darker middle of the gradient is much wider — a 30%–70% plateau instead of a single point at 50%, so the light edges are thin and the dark centre band is broad (same for the active amber button). v412: the bottom of the gradient is unchanged, the top light edge is a bit thinner (the dark middle now starts at 20% instead of 30%), and the line between the buttons is light (#aab2bd, light steel) instead of the dark var(--line). v413: the divider between the buttons is not silver #aab2bd but the gradient steel itself (#454e5e, the colour of the buttons light edges); and the level-up wizard now has a bottom Close bar (.view-close-bar, like the other fullscreen views) whose button fully closes the wizard via closeLevelUp(). v414: the Rules tab now also has weapon and system lists (u277/u278) under the license and frame lists — they open the search in browse mode (searchBrowse: all 121 weapons / 183 systems, no license filter, no add button, nothing can be taken from there). The weapon search no longer has a + button anywhere: a click anywhere on the row selects the weapon (there are no other clickable elements in a weapon row). The systems search keeps its + button, because a system row has chips and a more button, so a row click cannot select it. v415: the Close bar stacking bug is fixed — when a search is opened on top of the level-up wizard, only the top view shows its Close bar (viewStack tracks the show order; the other views get .view-close-hidden). Before, the wizard close bar (later in the DOM) lay on top of the search close bar, so the first tap closed the wizard invisibly underneath while the search stayed, and the second tap closed everything. v416: the reference panel colors are redone to match the navbar — the button strip uses the navbar background (amber glow on top + dark steel #2b333f → #1d232d → #14181f, inset light line), the buttons are transparent and dim, there is no divider between them, and the active button is amber with the navbar lens glow (rgb(255 176 0 / 21%) → transparent 45%) and its icon scaled 1.3x with a drop shadow, like the navbar active tab. The old steel gradient #454e5e/#2b323e and the amber gradient on the active button are gone. v417: vertical inversion — the light now comes from below, like v408: the strip and active-button gradients are 0deg instead of 180deg (amber glow and light steel at the bottom, dark at the top) and the inset light line is at the bottom. v418: the reference panel is flattened — the button strip and body are flat #1e2530 with no gradients or inset shadows, the buttons use the bright text color instead of dim, the active button has no lens glow (amber color only) and its icon scales to 1.1, the body keeps only a bottom border, and .card has no side border (amber top edge only). v419: Overshield in the Cockpit — a blue round + button in the gap between the HP ring and the Heat thermometer adds Overshield 1 at a time (hold to repeat), the HP minus drains Overshield first, current Overshield shows as a thin blue outer arc on the HP ring (fraction of max HP) and as a temp: N label inside the ring above the HP value; Rest and Full Repair clear it. v420: the Overshield button is restyled to match the shield reference — a dark disc with an amber-gradient shield and plus inside (inline SVG, gradient #ffd43b to #ffb000 to #e8590c) — and moved down to the foot of the HP ring (top 88% of the row); the floating delta now reads +1 overshield and -1 overshield instead of a bare number. v421: the shield gradient is blue now (#a5d8ff to #4dabf7 to #1971c2, only the gradient changed); the floating Overshield delta reads like the Structure sub — 13px, uppercase, letterspaced, so it shows as +1 OVERSHIELD. v422: the ring label reads over: N instead of temp: N; the shield button sits 6px higher and 6px further right (left calc(50% + 6px), top calc(88% - 6px)). v423: a tap on HP also refreshes the Overshield delta hide timer (shared refreshDeltaTimer helper; only the timer moves, the +N OVERSHIELD text and its slam stay untouched), so the Overshield text does not fade out while the player keeps tapping HP. v424: the Overshield shield icon is simpler — thinner strokes (shield 2, plus 2 with shorter arms) and a smaller button (36px disc, 28px icon). v425: damage always reads as damage — the HP delta shows -N damage (never -N hp), and damage absorbed by Overshield counts into the same HP delta instead of a separate -N overshield line; pluses stay as before (+N hp for healing, +N overshield for the shield button). v426: the HP delta is left-aligned to the ring edge instead of centered — a two-digit damage line (-11 damage · -1 Structure, ~250px) is wider than the 150px ring and used to spill off the left edge of the screen (user screenshot: only "1 damage" visible, the "-1" cut off); the line now grows rightward into free space. v427: Owlbear Rodeo sync prototype — the tracker is an OBR extension (manifest.json + action.html trampoline opening the tracker as a fullscreen modal) and obr-sync.js syncs HP + statuses to room metadata (one key per player, last writer wins, own writes ignored, push suppressed while applying remote data); the module does nothing outside Owlbear. v428: manifest fix — the action popover field is popover, not url (Owlbear rejected the v427 manifest with "action.popover is required"). v429: manifest paths are absolute (/lancer/action.html, /lancer/icon.svg) — Owlbear glued the relative "action.html" to the origin with no slash and tried to open ssokratov.github.ioaction.html (DNS error in the popover). v430: the manifest version mirrors the tracker version (now "430") — the version is only a label, Owlbear re-fetches the manifest from its URL on every room load, but now the Extensions list shows which build is installed. v431: the floating OBR badge is gone — sync status lives in an Owlbear block on the Rules tab (with the other action buttons), and the block has a "← Вернуться в Owlbear" button that closes the fullscreen modal (fullscreen modals have no native close affordance). v432: Owlbear renders action icons as a CSS mask filled white, so the Core Power art showed as a white disc — the manifest icon is now a plain black lightning-bolt silhouette (lancer/action-icon.svg); icon.svg stays the full-colour app icon. v433: the action popover no longer auto-opens the tracker — its page loads on every room load while the extension is enabled, so the onReady openTracker() fired the fullscreen modal on every reload. The popover is now a small menu (320x200) with a manual "Открыть трекер" button. v434: the action popover is the party roster — one card per player, read live from room metadata, with HP, pilot HP, Overshield, Heat, Structure, Stress (mech reactor stress, NOT the KTB bonds stress), Evasion, E-Def, Armor; the sync payload carries the same fields. The "Открыть трекер" button stays on top so it is always within reach, including on phones. v435: cross-device sync fixed — the loop guard used the OBR player id, which is shared by all devices of one player, so each device ignored the other devices numbers; it now uses a per-tab writer token, and on open the tracker pulls the room state when it is newer than the local sheet (a plain push-on-open used to clobber the other device newer numbers). Reverse sync applies combat trackers only (HP, pilot HP, structure, stress, heat, overshield, statuses) — derived stats (evasion, edefense, armor) are display-only and never overwritten. v436: roster rows in the requested order (HP | Overshield | Structure | Pilot HP / Heat | Reactor Stress / Evasion | E-Def | Armor); current numbers bigger than maxima; Evasion green, E-Def blue, Armor gray; English status badges at the bottom of each card; Danger Zone shows yellow after Reactor Stress in the Heat row. v437: Drive conflicts resolve last-writer-wins by modification time, no prompt ever; the losing remote version stays in Drive revision history; the roster shows Name (callsign) — Mech like the Drive file names. v438: token avatars on the left (fixed 72x72, ASSIGN SELECTED TOKEN placeholder binds the selected token), frameless stats separated by dots, Overshield only when present, Danger Zone as shimmering text; popover 560x720 so 6 players fit. v439: the avatar is a button that unbinds the token (small X in the corner). v440: the roster is opt-in — the tracker publishes only while the roster toggle is on; turning it off writes a hidden stub; first open migrates the toggle (real characters stay, the blank phantom is hidden). v441: one room key per character — the same player can play two characters at once, each with its own roster card; renames hide the old key and move the token binding; the legacy flat key is hidden on open. v442: Owl Trackers — the bound token HP / Heat / Pilot HP / Overshield trackers sync with the sheet both ways; only existing trackers are touched, nothing is created or deleted; the tracker is the source of truth on bind and on open. v443: startup Drive gate — the tracker covers the screen until the Drive sync resolves, so no edit can land before the session numbers are pulled in; 15s cap, standalone only. v444: Owl Trackers diagnostics — the token sync state shows in the Rules tab Owlbear block and every change is logged to the console. v445: Owl Trackers variant is flat, not nested — the v442 code read a variant object that does not exist, so no tracker ever matched; counters sync like plain values. v446: background page bridges token to room, so the Owl Trackers sync works even when no tracker window is open anywhere. v447: on open the sleeping tracker adopts the room/token numbers instead of pushing its stale sheet over the token. v448: a backgrounded phone tab re-syncs on resume, so the tracker picks up the current HP before the player applies damage. v449: two-way status sync with the Lancer statuses extension — the 13 shared statuses match by name; the tracker extras stay local, the DM custom statuses are never touched. v450: the status sync no longer drops a fresh local toggle (per-status merge against the last known token set) and the background bridge no longer wipes the roster statuses when the token has no markers yet. v451: the tracker owns the Owl Trackers format — HP, Heat and Overshield only; on bind it creates the three in its own format and deletes every other tracker; a mass zero (Insert Default) is not adopted. The roster is narrow now (popover 400x720): the name is the callsign only, Pilot HP is gone, and Danger Zone is a shimmering tag at the bottom with the status badges. v452: the open button is an orange outline at the bottom of the roster, and the full-screen hint text is gone the error line stays hidden and only shows if opening fails. The popover height now fits the content (OBR.action.setHeight on every render), so the roster tab can stay open on the scene without getting in the way. v453: the three Owl Trackers have fixed colors — HP red (2), Heat yellow (4), Overshield blue (8), the extension palette indices; existing trackers are recolored on every push. v454: Heat is orange (3) — the palette yellow (4) is a muddy olive in both themes and there is no bright yellow in the nine; the trackers are always ordered HP, Heat, Overshield; an Overshield of 0 deletes its tracker instead of showing a circle with a 0 (no indicator type hides at zero). v455: HP is emerald (6) — red and orange were too close; Overshield is back, with its map display (showOnMap) off at zero instead of deleting it. v456: only the GM binds/unbinds tokens and removes players from the roster (OBR.player.getRole); the GM gets a delete button under each avatar that hides the card with a hidden stub. v457: the roster stats are a table (HP | Heat, Structure | Stress as icons, one per current point, no maximum), smaller digits, and only HP (red) and Heat (orange) keep a color on the current value. v458: the pilot gear search shows the armor bonuses (HP, evasion, E-def, speed), and the pilot max HP is 6 + grit + the equipped armor pilot_hp bonus. v459: the roster stats are two rows (HP | current/max | shields, Heat | current/max | nuclear), the Structure and Reactor Stress labels are gone, the three columns line up like a table. v460: Armor is gone from the roster and the popover is 300px wide now. v461: the HP current value in the roster is green now, like the HP on the map, not red. v462: the popover height is measured on the body, not the document element — the root scrollHeight is the viewport height, so the popover never shrank from its 720px manifest height. v463: the popover has no own background anymore — the native Owlbear background shows through, like the other extensions. v464: the roster status badges show the same SVG glyph as the map marker and a tooltip with the Russian description. v465: the roster card is transparent (no border, no background), the name has no bottom margin, the compact row is pulled up 4px, and the stat grid has no row gap and no bottom margin. v466: the status glyphs are inlined with no black disc — the glyph is currentColor, the badge status color, no background. v467: the badge icon is 16px and nudged 1px up, the badge height is unchanged. v468: Evasion and E-Def are the third row of the stat grid (Evasion spans columns 1-2, E-Def under the icons), the dot separator is gone, Overshield stays in the compact row only when above zero. v469: the Evasion value sits right after the label with a gap, not pushed to the right edge of the span. v470: stat grid column gap 5px, Evasion gap 6px, E-Def padded 2px left, colon after both labels. v471: Evasion left-aligned and its value right-aligned via space-between on the spanning cell, table does not get wider. v472: the delete button only shows to the GM when no token is bound, unbind first to delete. v473: no Token bound message on a successful bind, the avatar is obvious enough. v474: fullscreen and auto-open toggles next to the roster toggle, status line gone, close button full width, windowed modal when fullscreen is off. v475: unbind is the GM-only cross on the avatar, the avatar click selects the bound token. v476: Owlbear logo at the end of the close button, square refresh button to its left that reloads the tracker. v477: the roster is also the initiative tracker, drag handle on the right of every card reorders the shared activation order. v478: the roster stays open when the tracker opens windowed, refresh reloads with a cache-buster and local scripts are versioned so new versions load at once. v479: the encounter panel (NOT IN INITIATIVE / ROUND N, everyone can run it), the FINISHED THEIR TURN divider, live-reorder drag with a FLIP transition, and the drag handle stretches the full card height. v480: the divider slides with the cards (FLIP, no drop-on logic, more room), the panel and buttons are flat, the drop works anywhere in the popover with a dragend fallback commit, and Next Round is the skip-next icon. v490: a token card shows the statuses from its map token (the DM Lancer statuses markers) as badges, like a character card. v491: the pan uses the token item position (not getItemBounds, which landed near the scene origin), the pan is on double-click (a single click only selects), the ACTIVATE button is in an explicit right-side group to the right of the drag handle and bigger (28px, 18px icon), and a re-render FLIPs the moved cards so ACTIVATE and a remote drag by the DM animate like a manual drag. v492: the ACTIVATE button is to the LEFT of the drag handle (the user corrected v489/v491 — it was on the right, it must be on the left), so in the card-right group the button comes first. v493: the selection highlight is the purple color-mix (rgb(187, 153, 255) 20%) and the cards are square (border-radius 0, no rounded corners). The pan still flies off, so panToToken logs the token position, the bounds centre, and the viewport position and scale before and after, to the console and to a #panDebug line in the popover. The move animation is slower now (360ms, was 180ms). v494: the pan is done the way Pretty Sordid Initiative does it (focusItem) — the viewport position is a screen-space offset (transformPoint, minus the screen centre, inverseTransformPoint, times -scale), not the token world centre. v495: clicking anywhere on the card selects it (the text, the stats, the empty space), not just the avatar — the handler lives on the card and skips clicks on controls (ACTIVATE, the drag handle, unbind, delete, ASSIGN). v496: the highlight is painted immediately on click, not after the debounced re-render — the map selection is instant and the roster highlight used to lag it by up to a second. v497: a thin rounded scrollbar like Pretty Sordid Initiative (their index.css) in the popover and the main tracker — the browser default is a thick light bar. v498: the pan diagnostics are gone (the #panDebug line and the [lancer-pan] console log — the pan works, the logs were clutter), and the open-tracker button takes the full popover width. v499: the encounter panel (ROUND N / NOT IN INITIATIVE + buttons) is sticky — it stays on screen while the roster scrolls, with a solid background and a bottom border so the cards do not show through. v500: the ACTIVATE button appears the instant a card is clicked, together with the highlight — it is rendered on every pending card in an active encounter and hidden by CSS unless the card is selected, instead of only existing after the debounced re-render. v501: the popover is a flex column like Pretty Sordid (header above, roster its own scroll container below) so the header stays transparent with nothing sliding under it; no scrollbar arrow buttons; the panel row has symmetric padding and no bottom margin so the content sits centred. v502: no NOT IN INITIATIVE text (the panel shows nothing when no encounter is active); the bottom open-tracker button is gone, replaced by a list-icon OPEN TRACKER button first in the panel buttons group, shown both with and without an encounter. v503: the roster is two lines per card — name plus one stats/statuses line (Structure and Stress as 4 shield 2 radiation for characters, no stats for tokens); HP, Heat, Evasion and E-Def live in Owl Trackers now (Evasion cyan, E-Def pink, never on the map); status tags are icon-only or first-letter, full name on a selected card; avatar 44px. The tracker refresh button is gone (it did not work the way the user wanted); the OPEN TRACKER icon is a clipboard (outline + clip + three lines, bottom shorter), per the users screenshot. v504: Danger Zone always draws first; token cards are one line (name and statuses share a row) with a 28px avatar. v505: Danger Zone is gone from the roster entirely; character statuses sit in the name line; the stats line is HP / Structure / dot / Heat / Stress, values of 2 or less draw red, heat at half capacity or more shimmers with the Danger Zone colors. v506: the stats use white SVG icons (currentColor) instead of the colored emojis; the icon follows the number color (red when low, shimmering when hot). v507: the save button and the "+" button are swapped in the active panel — save sits before "+" now. v508: the token name red matches the red hexagonal frame of the map token (sampled from the screenshot, ~#bc1e22) — a deep saturated red #c62828, not the pale salmon #ff6b6b. v509: the token name red is one step brighter (#c62828 -> #d32f2f). v510: the collapsed status tag is a circle (24px), not an oval; a selected card expands it back to a pill with the full name. v511: token cards center the row vertically, so the one-line name sits centered with the 28px avatar (character cards stay top-aligned). v512: the live drag FLIPs at 180ms (its own inline transition) — the shared CSS 360ms felt sluggish while dragging; the re-render FLIP (ACTIVATE, remote reorder) keeps 360ms. v513: auto-open defaults ON on phones (isPhoneDevice in the popover and obr-sync.js) — a phone opens the tracker immediately, fullscreen, on first room entry; desktops stay opt-in; a stored choice always wins. v514: the roster is 300px wide again; the status badges never expand (no pill on a selected card) — the name lives in a custom tooltip ([LOCK ON] Захват цели + description), ~100ms on hover, instant on tap. v515: a token hidden by the DM (visible === false) is not shown in the roster to anyone except the GM; the drag commit re-inserts the hidden keys, so a player reorder cannot drop a hidden token. v516: no question-mark cursor on badges, no bold names; a badge tap selects the card too, and the tap tooltip survives the re-render (re-anchored); the ACTIVATE button reserves its space (visibility, not display) and shows on hover as well as on selection. v517: the status badges have no background — just the status-colored border and glyph/letter. v518: the badge is 18px (was 24px, icon 12px, letter 10px), and the stats line sits 5px below the name line (was 2px). v519: the stats-line column gap is 10px (was 8px), and the dot separator is not bold anymore. v520: the panel button hover color is forced with !important, and the YES / NO confirm buttons have no border anymore (plain text, not outlined). v521: a hidden token avatar is 60% opaque; the token Unbind button is normal size (no 12px override) and shows on card hover or selection. v522: the hidden token is 40% opaque on the whole card now (was 60% on the avatar only). v523: the tooltip title shows the status glyph too, bare (no circle border) — [<icon> LOCK ON] ... . v524: the token name is not red anymore (v508/v509 superseded) — tokens are told apart by size, not color. v525: the tooltip glyph is 18px (vertical-align -4px) and there is no space between the glyph and the English name — [<icon>LOCK ON] ... . v526: the Unbind button is hidden by default on every card now (character cards too, not just tokens) and shows on hover or selection. v527: the token remove button covers the whole 28px avatar (8px radius, like the avatar); the character delete button shows on hover/selection only, says delete, and has no border/padding. v528: the avatar and the token remove button are square now — no border-radius; the character Unbind button stays round. v529: all native button tooltips are normal case now (Add selected token(s), Open tracker, Activate) — no all-caps titles left. v530: the lowercase tooltips are sentence case too (Start encounter, End encounter, Save order, Keep the encounter) — and the Next button says End round, not Next round. v531: Structure and Stress are Owl Trackers now (value-max bars, yellow 4 and red 2, after Overshield in the menu order) — they had only the room-payload channel, and a stale payload re-stamp could clobber a fresh edit with no token to repair it from; the bridge repairs the payload from the token too. v532: Structure goes 3rd and Stress 4th, before Overshield, repeating the first row colors — Structure emerald like HP, Stress orange like Heat; E-Def is cyan like Evasion now, pink is gone (the user had already recolored it in the menu, and the tracker would have painted it pink again on the next push). Structure and Stress never show on the map, like Evasion and E-Def. v533: the panel buttons sit 2px apart and split into two sections with a separator after the open-tracker button; the new collapse button at the end of the first section cycles View all data, Statuses and tokens, Tokens only — in the compact views a character card takes the exact token one-line layout with a 28px avatar and no stats line, and Tokens only hides the status badges on both card types; the stats keep tracking and syncing, they are only hidden by CSS; the view choice persists per device. v534: the drag handle is wider so it is easy to find by touch — 24px wide plus 8px padding on each side, a 40px hit area (was 12px); the width comes out of the card, the row gap is 6px (was 10px), the card padding is 6px left and 0 right, the right-side group gap is 2px (was 8px), so the card stays the same width; the grip dots are bigger too. v535: no scrollbar at all in the popover — it sat on the right edge next to the drag handle and annoyed; the roster still scrolls by touch and drag, there is just no bar; Firefox hides it with scrollbar-width none, WebKit and Blink with a zero-size scrollbar; the main tracker keeps its styled scrollbar. v536: in Tokens only the popover narrows to 250px and the panel loses the open-tracker button and the divider so it fits; the view button sits first now, before the open button, so it does not jump when the open button hides. v537: the Owl Trackers order is Evasion, E-Def, Armor, Sensors, HP, Structure, Overshield, Heat, Stress — the first four are plain numbers, HP and Heat stay value-max bars, and Structure, Stress and Overshield are plain numbers now, not bars or a counter; the format migrates existing trackers on the next push. v538: a new Rules tab section on NHPs, AI and Cascade — no separate AI activation, cascade is 1d20 on a structure or overheating check with a natural 1, Shut Down is the only way out, and the book gaps (dismount mid-cascade, the cascaded mech turn slot) are flagged as having no documented consensus.'); process.exit(0); }).catch(e => { console.error(e && e.stack || e); process.exit(1); });

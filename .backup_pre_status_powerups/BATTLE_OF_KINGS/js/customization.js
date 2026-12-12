/**
 * BATTLE OF KINGS — Player Customization Persistence, Loadouts & Server Sync
 */
window.BOK = window.BOK || {};

window.BOK.Customization = (function () {
  var Data = window.BOK.CustomizationData;
  var HEROES = window.BOK.HEROES || [];

  var STORAGE_KEY = 'bok_customization_v1';
  var state = null;
  var gameProfileRef = null;
  var saveProfileFn = null;
  var serverSyncedProfile = null;

  function canUseServerApi() {
    return (
      typeof window !== 'undefined' &&
      window.location &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:')
    );
  }

  function generatePlayerId() {
    var rnd = Math.random().toString(36).slice(2, 10);
    return 'bok_' + Date.now().toString(36) + '_' + rnd;
  }

  function createEmptyUpgrades() {
    return {
      maxHp: 0,
      attackPower: 0,
      moveSpeed: 0,
      energyCap: 0,
      energyRegen: 0,
      cooldownReduction: 0,
    };
  }

  function createDefaultHeroLoadoutBucket(heroId) {
    var loadouts = {};
    for (var i = 0; i < Data.DEFAULT_LOADOUT_NAMES.length; i += 1) {
      var nm = Data.DEFAULT_LOADOUT_NAMES[i];
      loadouts[nm] = Data.createPresetLoadout(heroId, nm);
    }
    return {
      active_loadout: 'Balanced',
      loadouts: loadouts,
    };
  }

  function getStarterIds(list) {
    var ids = [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].starter) ids.push(list[i].id);
    }
    return ids;
  }

  function createDefaultState() {
    var starterItems = getStarterIds(Data.EQUIPMENT_DEFS).concat(getStarterIds(Data.BUILD_ITEM_DEFS));
    var starterSkins = getStarterIds(Data.SKIN_DEFS);
    var starterEmblems = getStarterIds(Data.EMBLEM_DEFS);

    var heroUpgrades = {};
    var heroLoadouts = {};
    for (var h = 0; h < HEROES.length; h += 1) {
      var hid = HEROES[h].id;
      heroUpgrades[hid] = createEmptyUpgrades();
      heroLoadouts[hid] = createDefaultHeroLoadoutBucket(hid);
    }

    return {
      player_id: generatePlayerId(),
      owned_items: starterItems,
      owned_skins: starterSkins,
      owned_emblems: starterEmblems,
      hero_upgrades: heroUpgrades,
      hero_loadouts: heroLoadouts,
    };
  }

  function mergeUnique(baseList, extraList) {
    var set = {};
    var out = [];
    var all = (baseList || []).concat(extraList || []);
    for (var i = 0; i < all.length; i += 1) {
      var id = all[i];
      if (id && !set[id]) {
        set[id] = true;
        out.push(id);
      }
    }
    return out;
  }

  function normalizeState(raw) {
    var def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;

    var next = {
      player_id: typeof raw.player_id === 'string' && raw.player_id ? raw.player_id : def.player_id,
      owned_items: mergeUnique(def.owned_items, raw.owned_items),
      owned_skins: mergeUnique(def.owned_skins, raw.owned_skins),
      owned_emblems: mergeUnique(def.owned_emblems, raw.owned_emblems),
      hero_upgrades: {},
      hero_loadouts: {},
    };

    for (var h = 0; h < HEROES.length; h += 1) {
      var hid = HEROES[h].id;
      var srcUpg = (raw.hero_upgrades && raw.hero_upgrades[hid]) || {};
      next.hero_upgrades[hid] = Object.assign(createEmptyUpgrades(), srcUpg);

      var srcBucket = raw.hero_loadouts && raw.hero_loadouts[hid];
      var defBucket = createDefaultHeroLoadoutBucket(hid);
      if (srcBucket && srcBucket.loadouts && Object.keys(srcBucket.loadouts).length > 0) {
        var cleanedLoadouts = {};
        var names = Object.keys(srcBucket.loadouts);
        for (var n = 0; n < names.length; n += 1) {
          var lName = names[n];
          cleanedLoadouts[lName] = cloneLoadout(srcBucket.loadouts[lName], hid, lName);
        }
        var active =
          srcBucket.active_loadout && cleanedLoadouts[srcBucket.active_loadout]
            ? srcBucket.active_loadout
            : names[0];
        next.hero_loadouts[hid] = {
          active_loadout: active,
          loadouts: cleanedLoadouts,
        };
      } else {
        next.hero_loadouts[hid] = defBucket;
      }
    }

    return next;
  }

  function cloneLoadout(raw, heroId, name) {
    var base = Data.createPresetLoadout(heroId, 'Balanced');
    if (!raw || typeof raw !== 'object') {
      base.name = name || 'Balanced';
      return base;
    }
    var eq = raw.equipment && typeof raw.equipment === 'object' ? raw.equipment : {};
    var em = Array.isArray(raw.emblems) ? raw.emblems : ['crown', null];
    var bi = Array.isArray(raw.build_items) ? raw.build_items.slice(0, 4) : [];
    return {
      hero_id: heroId,
      name: name || raw.name || 'Custom',
      equipment: {
        weapon_acc: eq.weapon_acc || null,
        armor: eq.armor || null,
        boots: eq.boots || null,
        acc1: eq.acc1 || null,
        acc2: eq.acc2 || null,
      },
      emblems: [em[0] || 'crown', em[1] && em[1] !== em[0] ? em[1] : null],
      skin_id: raw.skin_id || 'default',
      build_items: bi,
    };
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state = normalizeState(JSON.parse(raw));
        return state;
      }
    } catch {
      // Ignore storage error
    }
    state = createDefaultState();
    saveToStorage();
    return state;
  }

  function saveToStorage() {
    if (!state) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage error
    }
  }

  function postServerAction(body, cb) {
    if (!canUseServerApi() || typeof fetch !== 'function' || !state) {
      if (typeof cb === 'function') cb(false, null);
      return;
    }
    fetch('/api/profile/' + encodeURIComponent(state.player_id) + '/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        if (result.data && result.data.profile) {
          serverSyncedProfile = result.data.profile;
        }
        if (typeof cb === 'function') cb(Boolean(result.ok && result.data && result.data.ok), result.data);
      })
      .catch(function () {
        if (typeof cb === 'function') cb(false, null);
      });
  }

  function syncWithServer(cb) {
    if (!canUseServerApi() || typeof fetch !== 'function' || !state) {
      if (typeof cb === 'function') cb(null);
      return;
    }
    fetch('/api/profile/' + encodeURIComponent(state.player_id))
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (data && data.ok && data.profile) {
          serverSyncedProfile = data.profile;
          var sp = data.profile;
          state.owned_items = mergeUnique(state.owned_items, sp.owned_items);
          state.owned_skins = mergeUnique(state.owned_skins, sp.owned_skins);
          state.owned_emblems = mergeUnique(state.owned_emblems, sp.owned_emblems);
          if (sp.hero_upgrades) {
            for (var h = 0; h < HEROES.length; h += 1) {
              var hid = HEROES[h].id;
              var su = sp.hero_upgrades[hid];
              if (!su) continue;
              for (var k in su) {
                if (Object.prototype.hasOwnProperty.call(su, k)) {
                  state.hero_upgrades[hid][k] = Math.max(state.hero_upgrades[hid][k] || 0, su[k] || 0);
                }
              }
            }
          }
          if (gameProfileRef && Array.isArray(sp.unlockedHeroes)) {
            gameProfileRef.unlockedHeroes = mergeUnique(gameProfileRef.unlockedHeroes, sp.unlockedHeroes);
            if (typeof saveProfileFn === 'function') saveProfileFn();
          }
          saveToStorage();
        }
        if (typeof cb === 'function') cb(serverSyncedProfile);
      })
      .catch(function () {
        if (typeof cb === 'function') cb(null);
      });
  }

  function init(profileObj, saveProfileCallback) {
    gameProfileRef = profileObj;
    saveProfileFn = saveProfileCallback;
    loadFromStorage();
    syncWithServer();
    return state;
  }

  function ensureReady() {
    if (!state) loadFromStorage();
    return state;
  }

  function getPlayerId() {
    return ensureReady().player_id;
  }

  function getState() {
    return ensureReady();
  }

  function getHeroUpgrades(heroId) {
    var st = ensureReady();
    if (!st.hero_upgrades[heroId]) {
      st.hero_upgrades[heroId] = createEmptyUpgrades();
    }
    return st.hero_upgrades[heroId];
  }

  function getHeroLoadoutBucket(heroId) {
    var st = ensureReady();
    if (!st.hero_loadouts[heroId]) {
      st.hero_loadouts[heroId] = createDefaultHeroLoadoutBucket(heroId);
    }
    return st.hero_loadouts[heroId];
  }

  function getActiveLoadoutName(heroId) {
    return getHeroLoadoutBucket(heroId).active_loadout || 'Balanced';
  }

  function getActiveLoadout(heroId) {
    var bucket = getHeroLoadoutBucket(heroId);
    var activeName = bucket.active_loadout;
    return cloneLoadout(bucket.loadouts[activeName] || bucket.loadouts[Object.keys(bucket.loadouts)[0]], heroId, activeName);
  }

  function getActiveCosmetics(heroId) {
    var l = getActiveLoadout(heroId);
    return {
      skinId: isOwned('skins', l.skin_id) ? l.skin_id : 'default',
      mainEmblemId: isOwned('emblems', l.emblems[0]) ? l.emblems[0] : 'crown',
      secondaryEmblemId: l.emblems[1] && isOwned('emblems', l.emblems[1]) && l.emblems[1] !== l.emblems[0] ? l.emblems[1] : null,
    };
  }

  function getComputedStats(heroId, overrideLoadout) {
    var upg = getHeroUpgrades(heroId);
    var loadout = overrideLoadout || getActiveLoadout(heroId);
    return Data.computeHeroStats(heroId, upg, loadout);
  }

  function isOwned(category, itemId) {
    if (!itemId) return false;
    var st = ensureReady();
    if (category === 'skins') return st.owned_skins.indexOf(itemId) !== -1;
    if (category === 'emblems') return st.owned_emblems.indexOf(itemId) !== -1;
    return st.owned_items.indexOf(itemId) !== -1;
  }

  function buyUpgrade(heroId, upgradeId, profileObj, cb) {
    var st = ensureReady();
    var prof = profileObj || gameProfileRef;
    var def = Data.findUpgradeDef(upgradeId);
    if (!def || !prof) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Invalid upgrade.' });
      return false;
    }

    var upgMap = getHeroUpgrades(heroId);
    var curLv = upgMap[upgradeId] || 0;
    if (curLv >= def.maxLevel) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Maximum level reached.' });
      return false;
    }

    var cost = def.costs[curLv];
    if (prof.coins < cost) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Not enough coins (' + cost + ' required).' });
      return false;
    }

    prof.coins -= cost;
    upgMap[upgradeId] = curLv + 1;
    if (typeof saveProfileFn === 'function') saveProfileFn();
    saveToStorage();

    postServerAction({ action: 'buy_upgrade', heroId: heroId, upgradeId: upgradeId }, function (serverOk) {
      if (typeof cb === 'function') {
        cb({
          ok: true,
          level: upgMap[upgradeId],
          serverSynced: serverOk,
        });
      }
    });
    return true;
  }

  function buyItem(category, itemId, profileObj, cb) {
    var st = ensureReady();
    var prof = profileObj || gameProfileRef;
    var def = null;
    if (category === 'equipment') def = Data.findEquipmentDef(itemId);
    else if (category === 'emblems') def = Data.findEmblemDef(itemId);
    else if (category === 'skins') def = Data.findSkinDef(itemId);
    else if (category === 'build_items') def = Data.findBuildItemDef(itemId);

    if (!def || !prof) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Item not found.' });
      return false;
    }
    if (isOwned(category, itemId)) {
      if (typeof cb === 'function') cb({ ok: true, alreadyOwned: true });
      return true;
    }
    if (prof.coins < def.cost) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Not enough coins (' + def.cost + ' required).' });
      return false;
    }

    prof.coins -= def.cost;
    if (category === 'skins') st.owned_skins.push(itemId);
    else if (category === 'emblems') st.owned_emblems.push(itemId);
    else st.owned_items.push(itemId);

    if (typeof saveProfileFn === 'function') saveProfileFn();
    saveToStorage();

    postServerAction({ action: 'buy_item', category: category, itemId: itemId }, function (serverOk) {
      if (typeof cb === 'function') {
        cb({ ok: true, serverSynced: serverOk });
      }
    });
    return true;
  }

  function notifyHeroUnlock(heroId) {
    postServerAction({ action: 'buy_hero', heroId: heroId });
  }

  function saveLoadout(heroId, loadoutName, loadoutObj, cb) {
    var bucket = getHeroLoadoutBucket(heroId);
    var cleanName = String(loadoutName || bucket.active_loadout || 'Balanced').trim().slice(0, 24) || 'Balanced';
    var cloned = cloneLoadout(loadoutObj, heroId, cleanName);
    bucket.loadouts[cleanName] = cloned;
    bucket.active_loadout = cleanName;
    saveToStorage();

    postServerAction(
      {
        action: 'save_loadout',
        heroId: heroId,
        loadoutName: cleanName,
        loadout: cloned,
      },
      function (serverOk) {
        if (typeof cb === 'function') cb({ ok: true, loadout: cloned, serverSynced: serverOk });
      }
    );
    return cloned;
  }

  function setActiveLoadoutName(heroId, loadoutName) {
    var bucket = getHeroLoadoutBucket(heroId);
    if (!bucket.loadouts[loadoutName]) return null;
    bucket.active_loadout = loadoutName;
    saveToStorage();
    postServerAction({
      action: 'save_loadout',
      heroId: heroId,
      loadoutName: loadoutName,
      loadout: bucket.loadouts[loadoutName],
    });
    return getActiveLoadout(heroId);
  }

  function createLoadout(heroId, newName, templateLoadout) {
    var bucket = getHeroLoadoutBucket(heroId);
    var clean = String(newName || 'Custom').trim().slice(0, 24);
    if (!clean) clean = 'Custom ' + (Object.keys(bucket.loadouts).length + 1);
    var finalName = clean;
    var suffix = 2;
    while (bucket.loadouts[finalName]) {
      finalName = clean.slice(0, 20) + ' ' + suffix;
      suffix += 1;
    }
    return saveLoadout(heroId, finalName, templateLoadout || getActiveLoadout(heroId));
  }

  function renameLoadout(heroId, oldName, nextName) {
    var bucket = getHeroLoadoutBucket(heroId);
    var clean = String(nextName || '').trim().slice(0, 24);
    if (!clean || !bucket.loadouts[oldName] || (clean !== oldName && bucket.loadouts[clean])) {
      return false;
    }
    var copy = cloneLoadout(bucket.loadouts[oldName], heroId, clean);
    delete bucket.loadouts[oldName];
    bucket.loadouts[clean] = copy;
    if (bucket.active_loadout === oldName) {
      bucket.active_loadout = clean;
    }
    saveToStorage();
    if (oldName !== clean) {
      postServerAction({ action: 'delete_loadout', heroId: heroId, loadoutName: oldName });
    }
    postServerAction({
      action: 'save_loadout',
      heroId: heroId,
      loadoutName: clean,
      loadout: copy,
    });
    return true;
  }

  function deleteLoadout(heroId, loadoutName) {
    var bucket = getHeroLoadoutBucket(heroId);
    var keys = Object.keys(bucket.loadouts);
    if (!bucket.loadouts[loadoutName] || keys.length <= 1) return false;
    delete bucket.loadouts[loadoutName];
    if (bucket.active_loadout === loadoutName) {
      bucket.active_loadout = Object.keys(bucket.loadouts)[0];
    }
    saveToStorage();
    postServerAction({ action: 'delete_loadout', heroId: heroId, loadoutName: loadoutName });
    return true;
  }

  function resetHeroCustomization(heroId) {
    var st = ensureReady();
    st.hero_loadouts[heroId] = createDefaultHeroLoadoutBucket(heroId);
    saveToStorage();
    postServerAction({ action: 'reset_hero', heroId: heroId });
    return getActiveLoadout(heroId);
  }

  function applyServerValidatedLoadout(heroId, validatedLoadout) {
    if (!validatedLoadout || !heroId) return;
    var bucket = getHeroLoadoutBucket(heroId);
    var targetName = validatedLoadout.name || bucket.active_loadout || 'Balanced';
    bucket.loadouts[targetName] = cloneLoadout(validatedLoadout, heroId, targetName);
    bucket.active_loadout = targetName;
    saveToStorage();
  }

  function getServerSyncedProfile() {
    return serverSyncedProfile;
  }

  return {
    init: init,
    syncWithServer: syncWithServer,
    notifyHeroUnlock: notifyHeroUnlock,
    getPlayerId: getPlayerId,
    getState: getState,
    getHeroUpgrades: getHeroUpgrades,
    getHeroLoadoutBucket: getHeroLoadoutBucket,
    getActiveLoadoutName: getActiveLoadoutName,
    getActiveLoadout: getActiveLoadout,
    getActiveCosmetics: getActiveCosmetics,
    getComputedStats: getComputedStats,
    isOwned: isOwned,
    buyUpgrade: buyUpgrade,
    buyItem: buyItem,
    saveLoadout: saveLoadout,
    setActiveLoadoutName: setActiveLoadoutName,
    createLoadout: createLoadout,
    renameLoadout: renameLoadout,
    deleteLoadout: deleteLoadout,
    resetHeroCustomization: resetHeroCustomization,
    applyServerValidatedLoadout: applyServerValidatedLoadout,
    getServerSyncedProfile: getServerSyncedProfile,
  };
})();

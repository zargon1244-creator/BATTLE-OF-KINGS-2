/**
 * BATTLE OF KINGS — Customization Center Interactive Screen
 * Left: Hero Switcher, Circular Neon Preview & Base/Modified Stat Comparison
 * Center: 5 Category Tabs, Loadout Manager, Conflict Detection & Item Grid
 * Right: Selected Item Details, Stat Delta & Purchase/Equip Actions
 * Bottom: Equipped Loadout Strip, Reset & Save Changes
 */
window.BOK = window.BOK || {};

window.BOK.CustomizationUi = (function () {
  var HEROES = window.BOK.HEROES || [];
  var Data = window.BOK.CustomizationData;
  var Customization = window.BOK.Customization;
  var Audio = window.BOK.Audio;

  var hooks = null;
  var currentHeroId = 'sovereign';
  var activeCategory = 'upgrades';
  var selectedItemId = 'maxHp';
  var selectedSlotTarget = 'acc1';
  var selectedEmblemSlot = 0; // 0 = Main, 1 = Secondary
  var workingLoadout = null;
  var hasUnsavedChanges = false;
  var inlineMode = null; // null | 'new' | 'rename'
  var toastText = '';
  var toastIsError = false;
  var previewTimerId = null;

  function init(uiHooks) {
    hooks = uiHooks || {};
  }

  function cloneWorkingLoadout(src) {
    return JSON.parse(JSON.stringify(src));
  }

  function open(initialHeroId) {
    var profile = hooks && hooks.getProfile ? hooks.getProfile() : { selectedHero: 'sovereign', coins: 0, unlockedHeroes: ['sovereign'] };
    currentHeroId = initialHeroId || profile.selectedHero || 'sovereign';
    workingLoadout = cloneWorkingLoadout(Customization.getActiveLoadout(currentHeroId));
    hasUnsavedChanges = false;
    inlineMode = null;
    toastText = '';
    toastIsError = false;
    ensureSelectionValid();
    render();
    startPreviewAnimation();
  }

  function close() {
    stopPreviewAnimation();
    if (hooks && hooks.onClose) {
      hooks.onClose();
    }
  }

  function setToast(msg, isError) {
    toastText = msg || '';
    toastIsError = Boolean(isError);
  }

  function switchHero(heroId) {
    currentHeroId = heroId;
    workingLoadout = cloneWorkingLoadout(Customization.getActiveLoadout(currentHeroId));
    hasUnsavedChanges = false;
    inlineMode = null;
    setToast('');
    var profile = hooks && hooks.getProfile ? hooks.getProfile() : null;
    if (profile && profile.unlockedHeroes.indexOf(heroId) !== -1 && hooks.onSelectHero) {
      hooks.onSelectHero(heroId);
    }
    ensureSelectionValid();
    render();
  }

  function ensureSelectionValid() {
    if (activeCategory === 'upgrades') {
      if (!Data.findUpgradeDef(selectedItemId)) selectedItemId = Data.UPGRADE_DEFS[0].id;
    } else if (activeCategory === 'equipment') {
      if (!Data.findEquipmentDef(selectedItemId)) selectedItemId = Data.EQUIPMENT_DEFS[0].id;
    } else if (activeCategory === 'emblems') {
      if (!Data.findEmblemDef(selectedItemId)) selectedItemId = Data.EMBLEM_DEFS[0].id;
    } else if (activeCategory === 'skins') {
      if (!Data.findSkinDef(selectedItemId)) selectedItemId = Data.SKIN_DEFS[0].id;
    } else if (activeCategory === 'build_items') {
      if (!Data.findBuildItemDef(selectedItemId)) selectedItemId = Data.BUILD_ITEM_DEFS[0].id;
    }
  }

  function isEquipped(category, itemId) {
    if (!workingLoadout) return false;
    if (category === 'skins') return workingLoadout.skin_id === itemId;
    if (category === 'emblems') {
      return workingLoadout.emblems[0] === itemId || workingLoadout.emblems[1] === itemId;
    }
    if (category === 'build_items') {
      return workingLoadout.build_items.indexOf(itemId) !== -1;
    }
    if (category === 'equipment') {
      var eq = workingLoadout.equipment || {};
      return (
        eq.weapon_acc === itemId ||
        eq.armor === itemId ||
        eq.boots === itemId ||
        eq.acc1 === itemId ||
        eq.acc2 === itemId
      );
    }
    return false;
  }

  function getEquipmentSlotForItem(eqDef) {
    if (!eqDef) return 'acc1';
    if (eqDef.slotType === 'weapon_acc') return 'weapon_acc';
    if (eqDef.slotType === 'armor') return 'armor';
    if (eqDef.slotType === 'boots') return 'boots';
    return selectedSlotTarget === 'acc2' ? 'acc2' : 'acc1';
  }

  function equipItem(category, itemId) {
    if (!Customization.isOwned(category, itemId)) return;
    if (category === 'skins') {
      workingLoadout.skin_id = itemId;
      hasUnsavedChanges = true;
      setToast('Previewing & equipped ' + Data.findSkinDef(itemId).name + '. Save changes to lock in.');
    } else if (category === 'emblems') {
      var otherIdx = selectedEmblemSlot === 0 ? 1 : 0;
      if (workingLoadout.emblems[otherIdx] === itemId) {
        workingLoadout.emblems[otherIdx] = null;
      }
      workingLoadout.emblems[selectedEmblemSlot] = itemId;
      if (!workingLoadout.emblems[0]) workingLoadout.emblems[0] = itemId;
      hasUnsavedChanges = true;
      setToast('Equipped emblem in ' + (selectedEmblemSlot === 0 ? 'Main' : 'Secondary') + ' slot.');
    } else if (category === 'equipment') {
      var def = Data.findEquipmentDef(itemId);
      if (!def) return;
      var slot = getEquipmentSlotForItem(def);
      // Prevent identical accessory stacking across Acc1 & Acc2
      if (slot === 'acc1' && workingLoadout.equipment.acc2 === itemId) {
        workingLoadout.equipment.acc2 = null;
      } else if (slot === 'acc2' && workingLoadout.equipment.acc1 === itemId) {
        workingLoadout.equipment.acc1 = null;
      }
      workingLoadout.equipment[slot] = itemId;
      hasUnsavedChanges = true;
      setToast('Equipped ' + def.name + '.');
    } else if (category === 'build_items') {
      var idx = workingLoadout.build_items.indexOf(itemId);
      if (idx !== -1) {
        workingLoadout.build_items.splice(idx, 1);
        hasUnsavedChanges = true;
        setToast('Removed ' + Data.findBuildItemDef(itemId).name + ' from build.');
      } else {
        if (workingLoadout.build_items.length >= 4) {
          setToast('Maximum 4 Build Items allowed. Unequip one first.', true);
          render();
          return;
        }
        workingLoadout.build_items.push(itemId);
        hasUnsavedChanges = true;
        setToast('Added ' + Data.findBuildItemDef(itemId).name + ' to build.');
      }
    }
    render();
  }

  function unequipItem(category, itemId) {
    if (category === 'skins') {
      workingLoadout.skin_id = 'default';
      hasUnsavedChanges = true;
    } else if (category === 'emblems') {
      if (workingLoadout.emblems[1] === itemId) {
        workingLoadout.emblems[1] = null;
        hasUnsavedChanges = true;
      } else if (workingLoadout.emblems[0] === itemId) {
        workingLoadout.emblems[0] = 'crown';
        hasUnsavedChanges = true;
      }
    } else if (category === 'equipment') {
      var eq = workingLoadout.equipment;
      var keys = Object.keys(eq);
      for (var i = 0; i < keys.length; i += 1) {
        if (eq[keys[i]] === itemId) eq[keys[i]] = null;
      }
      hasUnsavedChanges = true;
    } else if (category === 'build_items') {
      var idx = workingLoadout.build_items.indexOf(itemId);
      if (idx !== -1) {
        workingLoadout.build_items.splice(idx, 1);
        hasUnsavedChanges = true;
      }
    }
    setToast('Unequipped item.');
    render();
  }

  function startPreviewAnimation() {
    stopPreviewAnimation();
    function frame() {
      var screen = document.getElementById('screen-customization');
      if (!screen || !screen.classList.contains('is-active')) {
        previewTimerId = null;
        return;
      }
      drawHeroPreviewCanvas();
      previewTimerId = window.requestAnimationFrame(frame);
    }
    previewTimerId = window.requestAnimationFrame(frame);
  }

  function stopPreviewAnimation() {
    if (previewTimerId !== null) {
      window.cancelAnimationFrame(previewTimerId);
      previewTimerId = null;
    }
  }

  function drawHeroPreviewCanvas() {
    var canvas = document.getElementById('cust-hero-preview-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var hero = window.BOK.getHeroById(currentHeroId);
    var previewSkinId =
      activeCategory === 'skins' && Data.findSkinDef(selectedItemId)
        ? selectedItemId
        : (workingLoadout && workingLoadout.skin_id) || 'default';
    var skinDef = Data.findSkinDef(previewSkinId);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (window.BOK.Combat && window.BOK.Combat.renderSkinPreviewCanvas) {
      window.BOK.Combat.renderSkinPreviewCanvas(ctx, canvas.width, canvas.height, hero, skinDef, performance.now() * 0.001);
    } else {
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.strokeStyle = (skinDef && skinDef.outlineColor) || hero.color;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function formatStatDeltaRow(label, baseVal, modVal, suffix, isInverted) {
    var diff = Math.round((modVal - baseVal) * 10) / 10;
    var deltaHtml = '';
    if (Math.abs(diff) > 0.01) {
      var positive = isInverted ? diff < 0 : diff > 0;
      deltaHtml =
        '<span class="cust-stat-delta ' +
        (positive ? 'is-pos' : 'is-neg') +
        '">' +
        (diff > 0 ? '+' : '') +
        diff +
        (suffix || '') +
        '</span>';
    }
    return (
      '<div class="cust-stat-row">' +
      '<span class="cust-stat-name">' +
      label +
      '</span>' +
      '<span class="cust-stat-vals">' +
      '<span>' +
      modVal +
      (suffix || '') +
      '</span>' +
      deltaHtml +
      '</span>' +
      '</div>'
    );
  }

  function render() {
    var root = document.getElementById('screen-customization');
    if (!root) return;

    var profile = hooks && hooks.getProfile ? hooks.getProfile() : { playerName: 'Player', coins: 0, unlockedHeroes: ['sovereign'] };
    var hero = window.BOK.getHeroById(currentHeroId);
    var heroIdx = HEROES.findIndex(function (h) {
      return h.id === currentHeroId;
    });
    var heroOwned = profile.unlockedHeroes.indexOf(currentHeroId) !== -1;

    var baseStats = Data.computeHeroStats(currentHeroId, {}, { equipment: {}, emblems: ['crown', null], skin_id: 'default', build_items: [] });
    var modStats = Customization.getComputedStats(currentHeroId, workingLoadout);

    var bucket = Customization.getHeroLoadoutBucket(currentHeroId);
    var activeLoadoutName = bucket.active_loadout;
    var loadoutNames = Object.keys(bucket.loadouts);
    var conflicts = Data.detectLoadoutConflicts(currentHeroId, workingLoadout);

    var previewSkinId =
      activeCategory === 'skins' && Data.findSkinDef(selectedItemId)
        ? selectedItemId
        : (workingLoadout && workingLoadout.skin_id) || 'default';
    var previewSkin = Data.findSkinDef(previewSkinId);

    var mainEmbSvg = Data.getEmblemSvg(workingLoadout.emblems[0] || 'crown', 17);
    var secEmbSvg = workingLoadout.emblems[1] ? Data.getEmblemSvg(workingLoadout.emblems[1], 15) : '';

    // Hero pills
    var heroChipsHtml = '';
    for (var h = 0; h < HEROES.length; h += 1) {
      var hr = HEROES[h];
      var unlocked = profile.unlockedHeroes.indexOf(hr.id) !== -1;
      heroChipsHtml +=
        '<button type="button" class="cust-hero-chip' +
        (hr.id === currentHeroId ? ' is-active' : '') +
        (unlocked ? '' : ' is-locked') +
        '" data-cust-hero="' +
        hr.id +
        '" style="--chip-accent:' +
        hr.color +
        '">' +
        hr.name.toUpperCase() +
        (unlocked ? '' : ' 🔒') +
        '</button>';
    }

    // Category tabs
    var tabsHtml = '';
    for (var c = 0; c < Data.CATEGORIES.length; c += 1) {
      var cat = Data.CATEGORIES[c];
      tabsHtml +=
        '<button type="button" class="cust-cat-tab' +
        (activeCategory === cat.id ? ' is-active' : '') +
        '" data-cust-cat="' +
        cat.id +
        '" style="--tab-accent:' +
        cat.color +
        '">' +
        cat.label +
        '</button>';
    }

    // Loadout chips
    var loadoutChipsHtml = '';
    for (var ln = 0; ln < loadoutNames.length; ln += 1) {
      var lName = loadoutNames[ln];
      loadoutChipsHtml +=
        '<button type="button" class="cust-loadout-chip' +
        (lName === activeLoadoutName ? ' is-active' : '') +
        '" data-loadout-pick="' +
        escapeAttr(lName) +
        '">' +
        escapeHtml(lName) +
        '</button>';
    }

    // Center grid cards
    var gridHtml = buildCategoryGridHtml(hero, profile);
    var detailHtml = buildDetailPanelHtml(hero, profile, modStats);
    var bottomStripHtml = buildBottomStripHtml();

    root.innerHTML =
      '<div class="cust-shell">' +
      '  <header class="cust-topbar">' +
      '    <div class="cust-title-group">' +
      '      <div class="cust-brand-mark" aria-hidden="true">' +
      Data.getEmblemSvg(workingLoadout.emblems[0] || 'crown', 22) +
      '</div>' +
      '      <div>' +
      '        <h2>CUSTOMIZATION CENTER</h2>' +
      '        <div class="cust-subtitle">PHALMORA · LOADOUTS, UPGRADES & COSMETICS</div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="cust-top-right">' +
      '      <div class="cust-coins-pill tabular">' +
      '        <span>🪙</span><span>' +
      profile.coins.toLocaleString() +
      ' CREDITS</span>' +
      '      </div>' +
      '      <button id="cust-btn-back" type="button" class="btn btn-secondary btn-sm">Back to Menu</button>' +
      '    </div>' +
      '  </header>' +
      '  <div id="cust-admob-slot" class="cust-admob-slot admob-slot-wrap"></div>' +

      '  <div class="cust-workspace">' +
      '    <!-- LEFT PANEL -->' +
      '    <aside class="cust-panel cust-panel-left">' +
      '      <div class="cust-player-banner">' +
      '        <div class="cust-player-identity">' +
      '          <span class="cust-emblem-inline" title="Equipped Emblems">' +
      mainEmbSvg +
      secEmbSvg +
      '</span>' +
      '          <span class="cust-player-name">' +
      escapeHtml(profile.playerName || 'Player') +
      '</span>' +
      '        </div>' +
      '        <span class="cust-badge-tag ' +
      (heroOwned ? 'is-owned' : 'is-locked') +
      '">' +
      (heroOwned ? 'OWNED' : 'LOCKED') +
      '</span>' +
      '      </div>' +

      '      <div class="cust-hero-switcher">' +
      '        <button id="cust-hero-prev" type="button" class="cust-arrow-btn" aria-label="Previous Hero">‹</button>' +
      '        <div class="cust-hero-label-box">' +
      '          <strong style="color:' +
      hero.color +
      '">' +
      hero.name.toUpperCase() +
      '</strong>' +
      '          <span>' +
      hero.title +
      ' · ' +
      hero.weaponLabel +
      '</span>' +
      '        </div>' +
      '        <button id="cust-hero-next" type="button" class="cust-arrow-btn" aria-label="Next Hero">›</button>' +
      '      </div>' +

      '      <div class="cust-hero-pills">' +
      heroChipsHtml +
      '</div>' +

      '      <div class="cust-preview-stage">' +
      '        <canvas id="cust-hero-preview-canvas" width="148" height="148"></canvas>' +
      '        <div class="cust-preview-caption">' +
      'SKIN: ' +
      escapeHtml(previewSkin.name.toUpperCase()) +
      (previewSkinId !== workingLoadout.skin_id ? ' (PREVIEW)' : '') +
      '</div>' +
      '      </div>' +

      '      <div class="cust-stats-box">' +
      '        <h3 class="cust-section-caption">Stats Preview (Base vs Build)</h3>' +
      formatStatDeltaRow('Max Health', baseStats.maxHp, modStats.maxHp, '') +
      formatStatDeltaRow('Attack Power', 100, Math.round(modStats.attackMult * 100), '%') +
      formatStatDeltaRow('Defense', baseStats.defense, modStats.defense, '') +
      formatStatDeltaRow('Move Speed', baseStats.speed, modStats.speed, '') +
      (modStats.usesEnergy
        ? formatStatDeltaRow('Max Energy', baseStats.maxEnergy, modStats.maxEnergy, '') +
          formatStatDeltaRow('Energy Regen', baseStats.energyRegen, modStats.energyRegen, '/s')
        : '<div class="cust-stat-row"><span class="cust-stat-name">Resource</span><span class="cust-stat-vals" style="color:#94a3b8">' +
          escapeHtml(hero.resourceLabel) +
          ' (No Energy)</span></div>') +
      formatStatDeltaRow('Cooldown Red.', 0, Math.round(modStats.cdrPct * 100), '%') +
      (modStats.monsterDmgPct > 0 ? formatStatDeltaRow('Monster DMG', 0, Math.round(modStats.monsterDmgPct * 100), '%') : '') +
      (modStats.lifestealPct > 0 ? formatStatDeltaRow('Lifesteal', 0, Math.round(modStats.lifestealPct * 100), '%') : '') +
      (modStats.executionerPct > 0 ? formatStatDeltaRow('Exec (<40% HP)', 0, Math.round(modStats.executionerPct * 100), '%') : '') +
      (modStats.farmBonusPct > 0 ? formatStatDeltaRow('Farm XP/Coins', 0, Math.round(modStats.farmBonusPct * 100), '%') : '') +
      '      </div>' +
      '    </aside>' +

      '    <!-- CENTER PANEL -->' +
      '    <section class="cust-panel cust-panel-center">' +
      '      <div class="cust-category-tabs">' +
      tabsHtml +
      '</div>' +

      '      <div class="cust-loadout-bar">' +
      '        <div class="cust-loadout-row">' +
      '          <div class="cust-loadout-chips">' +
      loadoutChipsHtml +
      '</div>' +
      '          <div class="cust-loadout-tools">' +
      '            <button id="cust-lo-new" type="button" class="cust-mini-btn">+ New</button>' +
      '            <button id="cust-lo-dup" type="button" class="cust-mini-btn">Duplicate</button>' +
      '            <button id="cust-lo-ren" type="button" class="cust-mini-btn">Rename</button>' +
      (loadoutNames.length > 1
        ? '<button id="cust-lo-del" type="button" class="cust-mini-btn is-danger">Delete</button>'
        : '') +
      '          </div>' +
      '        </div>' +
      (inlineMode
        ? '<div class="cust-inline-editor">' +
          '<input id="cust-inline-name" type="text" class="cust-inline-input" maxlength="24" value="' +
          escapeAttr(inlineMode === 'rename' ? activeLoadoutName : 'Custom Build') +
          '" />' +
          '<button id="cust-inline-confirm" type="button" class="btn btn-primary btn-sm">Confirm</button>' +
          '<button id="cust-inline-cancel" type="button" class="btn btn-secondary btn-sm">Cancel</button>' +
          '</div>'
        : '') +
      (conflicts.length > 0
        ? '<div class="cust-conflict-banner">⚠ ' + escapeHtml(conflicts.join(' • ')) + '</div>'
        : '') +
      '      </div>' +

      '      <div class="cust-items-grid">' +
      gridHtml +
      '</div>' +
      '    </section>' +

      '    <!-- RIGHT PANEL -->' +
      '    <aside class="cust-panel cust-panel-right">' +
      detailHtml +
      '    </aside>' +
      '  </div>' +

      '  <!-- BOTTOM PANEL -->' +
      '  <footer class="cust-bottom-bar">' +
      '    <div class="cust-equipped-strip">' +
      bottomStripHtml +
      '</div>' +
      '    <div class="cust-bottom-actions">' +
      (hasUnsavedChanges ? '<span class="cust-unsaved-badge">Unsaved Changes</span>' : '') +
      '      <button id="cust-btn-reset" type="button" class="btn btn-secondary btn-sm">Reset Default</button>' +
      '      <button id="cust-btn-save" type="button" class="btn btn-play-neon btn-sm">Save Changes</button>' +
      '    </div>' +
      '  </footer>' +
      '</div>';

    bindDomEvents(heroIdx);
    drawHeroPreviewCanvas();
    var custAdSlot = document.getElementById('cust-admob-slot');
    if (custAdSlot && window.BOK.AdMob && window.BOK.AdMob.mountWidget) {
      window.BOK.AdMob.mountWidget(custAdSlot);
    }
  }

  function buildCategoryGridHtml(hero, profile) {
    var html = '';
    var i;

    if (activeCategory === 'upgrades') {
      var upgMap = Customization.getHeroUpgrades(currentHeroId);
      for (i = 0; i < Data.UPGRADE_DEFS.length; i += 1) {
        var u = Data.UPGRADE_DEFS[i];
        var lv = upgMap[u.id] || 0;
        var nextCost = lv < u.maxLevel ? u.costs[lv] : 0;
        var pips = '';
        for (var p = 0; p < u.maxLevel; p += 1) {
          pips += '<span class="cust-pip' + (p < lv ? ' is-filled' : '') + '"></span>';
        }
        var inactiveNote = u.requiresEnergy && hero.resourceType !== 'energy' ? ' (Energy Hero Only)' : '';
        html +=
          '<button type="button" class="cust-item-card' +
          (selectedItemId === u.id ? ' is-selected' : '') +
          '" data-item-id="' +
          u.id +
          '" style="--card-accent:' +
          u.color +
          '">' +
          '<div class="cust-item-card-head">' +
          '<span class="cust-icon-box">' +
          Data.getItemIconSvg('upgrades', u, 22) +
          '</span>' +
          '<span class="cust-badge-tag ' +
          (lv >= u.maxLevel ? 'is-equipped' : 'is-owned') +
          '">LV ' +
          lv +
          '/' +
          u.maxLevel +
          '</span>' +
          '</div>' +
          '<div class="cust-item-name">' +
          u.name +
          '</div>' +
          '<div class="cust-item-meta">' +
          (lv >= u.maxLevel ? 'Max Level Reached' : 'Next: ' + nextCost + ' Coins') +
          inactiveNote +
          '</div>' +
          '<div class="cust-upgrade-pips">' +
          pips +
          '</div>' +
          '</button>';
      }
      return html;
    }

    var list =
      activeCategory === 'equipment'
        ? Data.EQUIPMENT_DEFS
        : activeCategory === 'emblems'
        ? Data.EMBLEM_DEFS
        : activeCategory === 'skins'
        ? Data.SKIN_DEFS
        : Data.BUILD_ITEM_DEFS;

    for (i = 0; i < list.length; i += 1) {
      var item = list[i];
      var owned = Customization.isOwned(activeCategory, item.id);
      var eqp = isEquipped(activeCategory, item.id);
      var accent = item.color || item.outlineColor || (Data.RARITY_META[item.rarity] && Data.RARITY_META[item.rarity].color) || '#00e5ff';
      var badgeClass = eqp ? 'is-equipped' : owned ? 'is-owned' : 'is-locked';
      var badgeText = eqp ? 'EQUIPPED' : owned ? 'OWNED' : item.cost + ' 🪙';
      var metaText = '';
      if (activeCategory === 'equipment' || activeCategory === 'build_items') {
        metaText = Data.formatStatsSummaryLines(item.stats).join(', ');
      } else if (activeCategory === 'skins') {
        metaText = item.tier + ' · Cosmetic';
      } else {
        metaText = (Data.RARITY_META[item.rarity] ? Data.RARITY_META[item.rarity].label : '') + ' · Cosmetic Badge';
      }
      if (!owned && profile.coins < item.cost) {
        metaText = metaText || 'Unlock with Coins';
      }

      html +=
        '<button type="button" class="cust-item-card' +
        (selectedItemId === item.id ? ' is-selected' : '') +
        (eqp ? ' is-equipped' : '') +
        '" data-item-id="' +
        item.id +
        '" style="--card-accent:' +
        accent +
        '">' +
        '<div class="cust-item-card-head">' +
        '<span class="cust-icon-box">' +
        Data.getItemIconSvg(activeCategory, item, 22) +
        '</span>' +
        '<span class="cust-badge-tag ' +
        badgeClass +
        '">' +
        badgeText +
        '</span>' +
        '</div>' +
        '<div class="cust-item-name">' +
        escapeHtml(item.name) +
        '</div>' +
        '<div class="cust-item-meta">' +
        escapeHtml(metaText) +
        '</div>' +
        '</button>';
    }

    return html;
  }

  function buildDetailPanelHtml(hero, profile) {
    if (activeCategory === 'upgrades') {
      var uDef = Data.findUpgradeDef(selectedItemId) || Data.UPGRADE_DEFS[0];
      var upgMap = Customization.getHeroUpgrades(currentHeroId);
      var lv = upgMap[uDef.id] || 0;
      var nextCost = lv < uDef.maxLevel ? uDef.costs[lv] : 0;
      var curBonus =
        uDef.id === 'attackPower' || uDef.id === 'cooldownReduction'
          ? Math.round(lv * uDef.perLevel * 100) + '%'
          : uDef.id === 'energyRegen'
          ? (lv * uDef.perLevel).toFixed(1) + '/s'
          : Math.round(lv * uDef.perLevel) + ' ' + uDef.unit;
      var nextBonus =
        lv >= uDef.maxLevel
          ? 'MAX'
          : uDef.id === 'attackPower' || uDef.id === 'cooldownReduction'
          ? Math.round((lv + 1) * uDef.perLevel * 100) + '%'
          : uDef.id === 'energyRegen'
          ? ((lv + 1) * uDef.perLevel).toFixed(1) + '/s'
          : Math.round((lv + 1) * uDef.perLevel) + ' ' + uDef.unit;

      var disabledEnergy = uDef.requiresEnergy && hero.resourceType !== 'energy';
      var canAffordUpg = lv < uDef.maxLevel && profile.coins >= nextCost;

      return (
        '<h3 class="cust-section-caption">Selected Upgrade</h3>' +
        '<div class="cust-detail-head" style="--detail-accent:' +
        uDef.color +
        '">' +
        '  <div class="cust-detail-icon">' +
        Data.getItemIconSvg('upgrades', uDef, 28) +
        '</div>' +
        '  <div class="cust-detail-title">' +
        '    <h3>' +
        uDef.name +
        '</h3>' +
        '    <span class="cust-rarity-tag" style="color:' +
        uDef.color +
        '">LEVEL ' +
        lv +
        ' / ' +
        uDef.maxLevel +
        '</span>' +
        '  </div>' +
        '</div>' +
        '<p class="cust-detail-desc">' +
        uDef.desc +
        '</p>' +
        (disabledEnergy
          ? '<div class="cust-conflict-banner">' +
            hero.name +
            ' uses ' +
            hero.resourceLabel +
            ' instead of Energy. Energy upgrades do not apply to this hero.</div>'
          : '') +
        '<div class="cust-detail-lines">' +
        '  <div class="cust-detail-line"><span>Current Bonus</span><strong>+' +
        curBonus +
        '</strong></div>' +
        '  <div class="cust-detail-line"><span>Next Level</span><strong style="color:#22ff88">+' +
        nextBonus +
        '</strong></div>' +
        '  <div class="cust-detail-line"><span>Upgrade Cost</span><strong style="color:#facc15">' +
        (lv >= uDef.maxLevel ? 'MAXED' : nextCost + ' Coins') +
        '</strong></div>' +
        '</div>' +
        '<div class="cust-detail-actions">' +
        '  <div class="cust-toast' +
        (toastIsError ? ' is-error' : '') +
        '">' +
        escapeHtml(toastText) +
        '</div>' +
        '  <button id="cust-action-upgrade" type="button" class="btn ' +
        (canAffordUpg ? 'btn-play-neon' : 'btn-secondary') +
        '" ' +
        (lv >= uDef.maxLevel ? 'disabled' : '') +
        '>' +
        (lv >= uDef.maxLevel ? 'Max Level Reached' : 'Upgrade (' + nextCost + ' Coins)') +
        '</button>' +
        '</div>'
      );
    }

    var item =
      activeCategory === 'equipment'
        ? Data.findEquipmentDef(selectedItemId)
        : activeCategory === 'emblems'
        ? Data.findEmblemDef(selectedItemId)
        : activeCategory === 'skins'
        ? Data.findSkinDef(selectedItemId)
        : Data.findBuildItemDef(selectedItemId);
    if (!item) return '';

    var rar = Data.RARITY_META[item.rarity] || Data.RARITY_META.common;
    var accent = item.color || item.outlineColor || rar.color;
    var owned = Customization.isOwned(activeCategory, item.id);
    var equipped = isEquipped(activeCategory, item.id);
    var statLines =
      activeCategory === 'equipment' || activeCategory === 'build_items'
        ? Data.formatStatsSummaryLines(item.stats)
        : activeCategory === 'emblems'
        ? ['Cosmetic Badge Only (+0 Combat Stats)', 'Visible on Profile, Nameplate & Leaderboard']
        : ['Visual Hero Finish (+0 Combat Stats)', 'Preserves exact 22u Hitbox & Abilities'];

    var statRowsHtml = '';
    for (var s = 0; s < statLines.length; s += 1) {
      statRowsHtml += '<div class="cust-detail-line"><span>' + escapeHtml(statLines[s]) + '</span></div>';
    }

    var slotPickerHtml = '';
    if (activeCategory === 'equipment' && item.slotType === 'accessory') {
      slotPickerHtml =
        '<div class="cust-slot-picker">' +
        '<button type="button" class="cust-slot-pick-btn' +
        (selectedSlotTarget === 'acc1' ? ' is-active' : '') +
        '" data-slot-target="acc1">Accessory 1</button>' +
        '<button type="button" class="cust-slot-pick-btn' +
        (selectedSlotTarget === 'acc2' ? ' is-active' : '') +
        '" data-slot-target="acc2">Accessory 2</button>' +
        '</div>';
    } else if (activeCategory === 'emblems') {
      slotPickerHtml =
        '<div class="cust-slot-picker">' +
        '<button type="button" class="cust-slot-pick-btn' +
        (selectedEmblemSlot === 0 ? ' is-active' : '') +
        '" data-emblem-slot="0">Main Emblem</button>' +
        '<button type="button" class="cust-slot-pick-btn' +
        (selectedEmblemSlot === 1 ? ' is-active' : '') +
        '" data-emblem-slot="1">Secondary</button>' +
        '</div>';
    }

    var actionBtnHtml = '';
    if (!owned) {
      actionBtnHtml =
        '<button id="cust-action-buy" type="button" class="btn ' +
        (profile.coins >= item.cost ? 'btn-play-neon' : 'btn-secondary') +
        '">Unlock (' +
        item.cost +
        ' Coins)</button>';
    } else if (equipped && activeCategory !== 'skins') {
      actionBtnHtml =
        '<button id="cust-action-unequip" type="button" class="btn btn-danger">Unequip</button>';
    } else if (equipped && activeCategory === 'skins') {
      actionBtnHtml =
        '<button id="cust-action-equip" type="button" class="btn btn-secondary" disabled>Currently Equipped</button>';
    } else {
      actionBtnHtml =
        '<button id="cust-action-equip" type="button" class="btn btn-primary">' +
        (activeCategory === 'skins' ? 'Equip Skin' : 'Equip Item') +
        '</button>';
    }

    return (
      '<h3 class="cust-section-caption">Selected Item Details</h3>' +
      '<div class="cust-detail-head" style="--detail-accent:' +
      accent +
      '">' +
      '  <div class="cust-detail-icon">' +
      Data.getItemIconSvg(activeCategory, item, 30) +
      '</div>' +
      '  <div class="cust-detail-title">' +
      '    <h3>' +
      escapeHtml(item.name) +
      '</h3>' +
      '    <span class="cust-rarity-tag" style="color:' +
      rar.color +
      '">' +
      rar.label +
      (item.tier ? ' · ' + item.tier : '') +
      '</span>' +
      '  </div>' +
      '</div>' +
      '<p class="cust-detail-desc">' +
      escapeHtml(item.desc) +
      '</p>' +
      '<div class="cust-detail-lines">' +
      statRowsHtml +
      '</div>' +
      slotPickerHtml +
      '<div class="cust-detail-actions">' +
      '  <div class="cust-toast' +
      (toastIsError ? ' is-error' : '') +
      '">' +
      escapeHtml(toastText) +
      '</div>' +
      actionBtnHtml +
      '</div>'
    );
  }

  function buildBottomStripHtml() {
    var eq = workingLoadout.equipment || {};
    var chips = [];
    for (var i = 0; i < Data.EQUIPMENT_SLOTS.length; i += 1) {
      var sl = Data.EQUIPMENT_SLOTS[i];
      var def = Data.findEquipmentDef(eq[sl.id]);
      chips.push(
        '<button type="button" class="cust-slot-chip" data-jump-cat="equipment" data-jump-id="' +
          (def ? def.id : Data.EQUIPMENT_DEFS[0].id) +
          '"><span>' +
          sl.label +
          ':</span><strong>' +
          (def ? escapeHtml(def.name) : 'Empty') +
          '</strong></button>'
      );
    }

    var mainE = Data.findEmblemDef(workingLoadout.emblems[0]);
    var secE = workingLoadout.emblems[1] ? Data.findEmblemDef(workingLoadout.emblems[1]) : null;
    chips.push(
      '<button type="button" class="cust-slot-chip" data-jump-cat="emblems" data-jump-id="' +
        (mainE ? mainE.id : 'crown') +
        '"><span>Emblems:</span><strong>' +
        (mainE ? mainE.name : 'Crown') +
        (secE ? ' + ' + secE.name : '') +
        '</strong></button>'
    );

    var sk = Data.findSkinDef(workingLoadout.skin_id);
    chips.push(
      '<button type="button" class="cust-slot-chip" data-jump-cat="skins" data-jump-id="' +
        sk.id +
        '"><span>Skin:</span><strong>' +
        escapeHtml(sk.name) +
        '</strong></button>'
    );

    chips.push(
      '<button type="button" class="cust-slot-chip" data-jump-cat="build_items" data-jump-id="' +
        (workingLoadout.build_items[0] || Data.BUILD_ITEM_DEFS[0].id) +
        '"><span>Build:</span><strong>' +
        workingLoadout.build_items.length +
        '/4 Items</strong></button>'
    );

    return chips.join('');
  }

  function bindDomEvents(heroIdx) {
    var profile = hooks && hooks.getProfile ? hooks.getProfile() : null;

    var btnBack = document.getElementById('cust-btn-back');
    if (btnBack) {
      btnBack.addEventListener('click', function () {
        Audio.playSfx('ui');
        close();
      });
    }

    var btnPrev = document.getElementById('cust-hero-prev');
    var btnNext = document.getElementById('cust-hero-next');
    if (btnPrev) {
      btnPrev.addEventListener('click', function () {
        Audio.playSfx('ui');
        var prevIdx = (heroIdx - 1 + HEROES.length) % HEROES.length;
        switchHero(HEROES[prevIdx].id);
      });
    }
    if (btnNext) {
      btnNext.addEventListener('click', function () {
        Audio.playSfx('ui');
        var nextIdx = (heroIdx + 1) % HEROES.length;
        switchHero(HEROES[nextIdx].id);
      });
    }

    var heroChips = document.querySelectorAll('[data-cust-hero]');
    for (var hc = 0; hc < heroChips.length; hc += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          Audio.playSfx('ui');
          switchHero(el.getAttribute('data-cust-hero'));
        });
      })(heroChips[hc]);
    }

    var catTabs = document.querySelectorAll('[data-cust-cat]');
    for (var ct = 0; ct < catTabs.length; ct += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          Audio.playSfx('ui');
          activeCategory = el.getAttribute('data-cust-cat');
          setToast('');
          ensureSelectionValid();
          render();
        });
      })(catTabs[ct]);
    }

    var itemCards = document.querySelectorAll('[data-item-id]');
    for (var ic = 0; ic < itemCards.length; ic += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          Audio.playSfx('ui');
          selectedItemId = el.getAttribute('data-item-id');
          setToast('');
          render();
        });
      })(itemCards[ic]);
    }

    var loadoutPicks = document.querySelectorAll('[data-loadout-pick]');
    for (var lp = 0; lp < loadoutPicks.length; lp += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          Audio.playSfx('ui');
          var nm = el.getAttribute('data-loadout-pick');
          var switched = Customization.setActiveLoadoutName(currentHeroId, nm);
          if (switched) {
            workingLoadout = cloneWorkingLoadout(switched);
            hasUnsavedChanges = false;
            setToast('Loaded "' + nm + '".');
            if (hooks && hooks.onSaved) hooks.onSaved();
            render();
          }
        });
      })(loadoutPicks[lp]);
    }

    var btnNew = document.getElementById('cust-lo-new');
    var btnDup = document.getElementById('cust-lo-dup');
    var btnRen = document.getElementById('cust-lo-ren');
    var btnDel = document.getElementById('cust-lo-del');

    if (btnNew) {
      btnNew.addEventListener('click', function () {
        Audio.playSfx('ui');
        inlineMode = 'new';
        render();
      });
    }
    if (btnDup) {
      btnDup.addEventListener('click', function () {
        Audio.playSfx('ui');
        var curName = Customization.getActiveLoadoutName(currentHeroId);
        var created = Customization.createLoadout(currentHeroId, curName + ' Copy', workingLoadout);
        workingLoadout = cloneWorkingLoadout(created);
        hasUnsavedChanges = false;
        setToast('Duplicated loadout as "' + created.name + '".');
        if (hooks && hooks.onSaved) hooks.onSaved();
        render();
      });
    }
    if (btnRen) {
      btnRen.addEventListener('click', function () {
        Audio.playSfx('ui');
        inlineMode = 'rename';
        render();
      });
    }
    if (btnDel) {
      btnDel.addEventListener('click', function () {
        Audio.playSfx('ui');
        var curName = Customization.getActiveLoadoutName(currentHeroId);
        if (Customization.deleteLoadout(currentHeroId, curName)) {
          workingLoadout = cloneWorkingLoadout(Customization.getActiveLoadout(currentHeroId));
          hasUnsavedChanges = false;
          setToast('Deleted loadout "' + curName + '".');
          if (hooks && hooks.onSaved) hooks.onSaved();
          render();
        }
      });
    }

    var btnInlineOk = document.getElementById('cust-inline-confirm');
    var btnInlineCancel = document.getElementById('cust-inline-cancel');
    var inlineInput = document.getElementById('cust-inline-name');
    if (btnInlineOk && inlineInput) {
      btnInlineOk.addEventListener('click', function () {
        Audio.playSfx('ui');
        var nextName = inlineInput.value.trim();
        if (!nextName) return;
        if (inlineMode === 'new') {
          var created = Customization.createLoadout(currentHeroId, nextName, workingLoadout);
          workingLoadout = cloneWorkingLoadout(created);
          hasUnsavedChanges = false;
          setToast('Created loadout "' + created.name + '".');
        } else if (inlineMode === 'rename') {
          var cur = Customization.getActiveLoadoutName(currentHeroId);
          if (Customization.renameLoadout(currentHeroId, cur, nextName)) {
            workingLoadout = cloneWorkingLoadout(Customization.getActiveLoadout(currentHeroId));
            setToast('Renamed loadout to "' + nextName + '".');
          } else {
            setToast('Name already exists or invalid.', true);
          }
        }
        inlineMode = null;
        if (hooks && hooks.onSaved) hooks.onSaved();
        render();
      });
    }
    if (btnInlineCancel) {
      btnInlineCancel.addEventListener('click', function () {
        inlineMode = null;
        render();
      });
    }

    var slotPickers = document.querySelectorAll('[data-slot-target]');
    for (var sp = 0; sp < slotPickers.length; sp += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          selectedSlotTarget = el.getAttribute('data-slot-target');
          render();
        });
      })(slotPickers[sp]);
    }

    var embPickers = document.querySelectorAll('[data-emblem-slot]');
    for (var ep = 0; ep < embPickers.length; ep += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          selectedEmblemSlot = Number(el.getAttribute('data-emblem-slot')) || 0;
          render();
        });
      })(embPickers[ep]);
    }

    var btnUpg = document.getElementById('cust-action-upgrade');
    if (btnUpg) {
      btnUpg.addEventListener('click', function () {
        Customization.buyUpgrade(currentHeroId, selectedItemId, profile, function (res) {
          if (res.ok) {
            Audio.playSfx('levelup');
            setToast('Upgraded to Level ' + res.level + '!');
            if (hooks && hooks.onSaved) hooks.onSaved();
          } else {
            setToast(res.error || 'Cannot upgrade.', true);
          }
          render();
        });
      });
    }

    var btnBuy = document.getElementById('cust-action-buy');
    if (btnBuy) {
      btnBuy.addEventListener('click', function () {
        Customization.buyItem(activeCategory, selectedItemId, profile, function (res) {
          if (res.ok) {
            Audio.playSfx('levelup');
            equipItem(activeCategory, selectedItemId);
            setToast('Unlocked & equipped!');
            if (hooks && hooks.onSaved) hooks.onSaved();
          } else {
            setToast(res.error || 'Not enough coins.', true);
          }
          render();
        });
      });
    }

    var btnEquip = document.getElementById('cust-action-equip');
    if (btnEquip) {
      btnEquip.addEventListener('click', function () {
        Audio.playSfx('ui');
        equipItem(activeCategory, selectedItemId);
      });
    }

    var btnUnequip = document.getElementById('cust-action-unequip');
    if (btnUnequip) {
      btnUnequip.addEventListener('click', function () {
        Audio.playSfx('ui');
        unequipItem(activeCategory, selectedItemId);
      });
    }

    var jumpChips = document.querySelectorAll('[data-jump-cat]');
    for (var jc = 0; jc < jumpChips.length; jc += 1) {
      (function (el) {
        el.addEventListener('click', function () {
          Audio.playSfx('ui');
          activeCategory = el.getAttribute('data-jump-cat');
          selectedItemId = el.getAttribute('data-jump-id');
          render();
        });
      })(jumpChips[jc]);
    }

    var btnReset = document.getElementById('cust-btn-reset');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        Audio.playSfx('ui');
        workingLoadout = cloneWorkingLoadout(Customization.resetHeroCustomization(currentHeroId));
        hasUnsavedChanges = false;
        setToast('Reset loadouts for ' + window.BOK.getHeroById(currentHeroId).name + ' to default.');
        if (hooks && hooks.onSaved) hooks.onSaved();
        render();
      });
    }

    var btnSave = document.getElementById('cust-btn-save');
    if (btnSave) {
      btnSave.addEventListener('click', function () {
        Audio.playSfx('levelup');
        var curName = Customization.getActiveLoadoutName(currentHeroId);
        Customization.saveLoadout(currentHeroId, curName, workingLoadout, function () {
          hasUnsavedChanges = false;
          setToast('Loadout "' + curName + '" saved & ready for battle!');
          if (hooks && hooks.onSaved) hooks.onSaved();
          render();
        });
      });
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }

  return {
    init: init,
    open: open,
    close: close,
    render: render,
  };
})();

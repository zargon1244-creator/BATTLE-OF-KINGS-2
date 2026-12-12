/**
 * BATTLE OF KINGS — Customization Definitions, Emblem SVGs & Centralized Stat Calculator
 * Reusable catalog for Upgrades, Equipment, Emblems, Skins, Build Items & Default Loadouts.
 */
window.BOK = window.BOK || {};

window.BOK.CustomizationData = (function () {
  var CONFIG = window.BOK.CONFIG;

  var CATEGORIES = [
    { id: 'upgrades', label: 'Upgrades', color: '#00e5ff' },
    { id: 'equipment', label: 'Equipment', color: '#3b82f6' },
    { id: 'emblems', label: 'Emblems', color: '#facc15' },
    { id: 'skins', label: 'Skins', color: '#a855f7' },
    { id: 'build_items', label: 'Build Items', color: '#22ff88' },
  ];

  var RARITY_META = {
    common: { label: 'Common', color: '#94a3b8' },
    rare: { label: 'Rare', color: '#00e5ff' },
    epic: { label: 'Epic', color: '#a855f7' },
    legendary: { label: 'Legendary', color: '#facc15' },
  };

  // Hard stat caps so upgrades + equipment + build items never break hero balance
  var STAT_CAPS = {
    maxHpBonus: 220,
    attackPct: 0.30,
    speedBonus: 55,
    defenseBonus: 8,
    energyCapBonus: 60,
    energyRegenBonus: 6.0,
    cdrPct: 0.22,
    monsterDmgPct: 0.35,
    lifestealPct: 0.12,
    executionerPct: 0.25,
    farmBonusPct: 0.35,
  };

  var UPGRADE_DEFS = [
    {
      id: 'maxHp',
      name: 'Maximum Health',
      shortLabel: 'Max HP',
      maxLevel: 5,
      perLevel: 20,
      unit: 'HP',
      costs: [100, 180, 280, 400, 560],
      requiresEnergy: false,
      color: '#22ff88',
      desc: 'Permanently increases starting and maximum health (+20 HP per level, max +100).',
    },
    {
      id: 'attackPower',
      name: 'Attack Power',
      shortLabel: 'Attack Power',
      maxLevel: 5,
      perLevel: 0.03,
      unit: '%',
      costs: [120, 220, 340, 480, 650],
      requiresEnergy: false,
      color: '#ff2e93',
      desc: 'Increases eligible hero attack and skill damage (+3% per level, max +15%).',
    },
    {
      id: 'moveSpeed',
      name: 'Movement Speed',
      shortLabel: 'Move Speed',
      maxLevel: 5,
      perLevel: 6,
      unit: 'SPD',
      costs: [100, 190, 290, 420, 580],
      requiresEnergy: false,
      color: '#00e5ff',
      desc: 'Increases base arena movement speed (+6 per level, max +30).',
    },
    {
      id: 'energyCap',
      name: 'Energy Capacity',
      shortLabel: 'Energy Cap',
      maxLevel: 5,
      perLevel: 8,
      unit: 'EN',
      costs: [90, 160, 250, 360, 500],
      requiresEnergy: true,
      color: '#38bdf8',
      desc: 'Increases maximum energy pool for energy heroes (+8 EN per level, max +40).',
    },
    {
      id: 'energyRegen',
      name: 'Energy Regeneration',
      shortLabel: 'Energy Regen',
      maxLevel: 5,
      perLevel: 0.8,
      unit: '/s',
      costs: [110, 200, 310, 440, 600],
      requiresEnergy: true,
      color: '#60a5fa',
      desc: 'Accelerates passive energy recovery for energy heroes (+0.8/s per level, max +4.0/s).',
    },
    {
      id: 'cooldownReduction',
      name: 'Cooldown Reduction',
      shortLabel: 'Cooldown Red.',
      maxLevel: 5,
      perLevel: 0.025,
      unit: '%',
      costs: [130, 240, 360, 520, 700],
      requiresEnergy: false,
      color: '#a855f7',
      desc: 'Reduces eligible active skill cooldowns (-2.5% per level, max -12.5%).',
    },
  ];

  var EQUIPMENT_SLOTS = [
    { id: 'weapon_acc', label: 'Weapon Acc.' },
    { id: 'armor', label: 'Armor' },
    { id: 'boots', label: 'Boots' },
    { id: 'acc1', label: 'Accessory 1' },
    { id: 'acc2', label: 'Accessory 2' },
  ];

  var EQUIPMENT_DEFS = [
    {
      id: 'eq_warrior_pendant',
      name: 'Warrior Pendant',
      slotType: 'accessory',
      rarity: 'rare',
      cost: 0,
      starter: true,
      color: '#ff2e93',
      stats: { attackPct: 0.06 },
      desc: 'Starter combat pendant granting +6% Attack Power.',
    },
    {
      id: 'eq_guardian_core',
      name: 'Guardian Core',
      slotType: 'armor',
      rarity: 'rare',
      cost: 0,
      starter: true,
      color: '#22ff88',
      stats: { maxHpBonus: 55, defenseBonus: 2 },
      desc: 'Reinforced armor core adding +55 Max HP and +2 Defense.',
    },
    {
      id: 'eq_swift_boots',
      name: 'Swift Boots',
      slotType: 'boots',
      rarity: 'common',
      cost: 0,
      starter: true,
      color: '#00e5ff',
      stats: { speedBonus: 14 },
      desc: 'Lightweight arena greaves increasing Movement Speed by +14.',
    },
    {
      id: 'eq_energy_crystal',
      name: 'Energy Crystal',
      slotType: 'accessory',
      rarity: 'rare',
      cost: 320,
      starter: false,
      requiresEnergy: true,
      color: '#38bdf8',
      stats: { energyRegenBonus: 2.0, energyCapBonus: 16 },
      desc: 'Channels +2.0/s Energy Regen and +16 Energy Cap (energy heroes only).',
    },
    {
      id: 'eq_cooldown_ring',
      name: 'Cooldown Ring',
      slotType: 'accessory',
      rarity: 'epic',
      cost: 480,
      starter: false,
      color: '#a855f7',
      stats: { cdrPct: 0.07 },
      desc: 'Arcane signet reducing eligible skill cooldowns by 7%.',
    },
    {
      id: 'eq_blade_charm',
      name: 'Blade Edge Charm',
      slotType: 'weapon_acc',
      rarity: 'common',
      cost: 0,
      starter: true,
      color: '#facc15',
      stats: { attackPct: 0.04, speedBonus: 6 },
      desc: 'Balanced hilt charm granting +4% Attack Power and +6 Speed.',
    },
    {
      id: 'eq_royal_edge',
      name: 'Royal Edge Pommel',
      slotType: 'weapon_acc',
      rarity: 'legendary',
      cost: 680,
      starter: false,
      color: '#facc15',
      stats: { attackPct: 0.09, cdrPct: 0.04 },
      desc: 'Masterwork weapon ornament providing +9% Attack Power and 4% Cooldown Reduction.',
    },
    {
      id: 'eq_titan_plate',
      name: 'Titan Bastion Plate',
      slotType: 'armor',
      rarity: 'epic',
      cost: 540,
      starter: false,
      color: '#3b82f6',
      stats: { maxHpBonus: 95, defenseBonus: 4 },
      desc: 'Heavy bastion armor granting +95 Max HP and +4 Defense.',
    },
    {
      id: 'eq_phantom_treads',
      name: 'Phantom Treads',
      slotType: 'boots',
      rarity: 'epic',
      cost: 460,
      starter: false,
      color: '#00e5ff',
      stats: { speedBonus: 22, cdrPct: 0.03 },
      desc: 'High-velocity treads adding +22 Movement Speed and 3% Cooldown Reduction.',
    },
    {
      id: 'eq_vital_seal',
      name: 'Vitality Seal',
      slotType: 'accessory',
      rarity: 'rare',
      cost: 300,
      starter: false,
      color: '#22ff88',
      stats: { maxHpBonus: 45, defenseBonus: 1 },
      desc: 'Defensive ring adding +45 Max HP and +1 Defense.',
    },
  ];

  // Cosmetic-only collectible player identity badges (0 combat bonuses)
  var EMBLEM_DEFS = [
    { id: 'crown', name: 'Crown', rarity: 'rare', cost: 0, starter: true, color: '#00e5ff', desc: 'Royal starter emblem displayed beside your name.' },
    { id: 'sword', name: 'Sword', rarity: 'common', cost: 150, starter: false, color: '#38bdf8', desc: 'Marks a dedicated blade duelist.' },
    { id: 'skull', name: 'Skull', rarity: 'rare', cost: 240, starter: false, color: '#a855f7', desc: 'Feared insignia of undead commanders.' },
    { id: 'shield', name: 'Shield', rarity: 'common', cost: 160, starter: false, color: '#22ff88', desc: 'Symbol of unbreakable arena defense.' },
    { id: 'star', name: 'Star', rarity: 'rare', cost: 260, starter: false, color: '#facc15', desc: 'Shines brightly atop arena standings.' },
    { id: 'flame', name: 'Flame', rarity: 'epic', cost: 420, starter: false, color: '#ff2e93', desc: 'Blazing crest of aggressive challengers.' },
    { id: 'lightning', name: 'Lightning', rarity: 'epic', cost: 450, starter: false, color: '#00e5ff', desc: 'High-voltage mark for rapid finishers.' },
    { id: 'dragon', name: 'Dragon', rarity: 'legendary', cost: 720, starter: false, color: '#ef4444', desc: 'Ancient sovereign dragon sigil.' },
    { id: 'king', name: 'King', rarity: 'legendary', cost: 850, starter: false, color: '#facc15', desc: 'Imperial gold crown of the arena ruler.' },
    { id: 'legend', name: 'Legend', rarity: 'legendary', cost: 1100, starter: false, color: '#c084fc', desc: 'Prestigious mythic crest of true champions.' },
  ];

  // Purely visual hero skins — preserve exact hitbox radius & hero silhouette
  var SKIN_DEFS = [
    {
      id: 'default',
      name: 'Classic Default',
      tier: 'Default',
      rarity: 'common',
      cost: 0,
      starter: true,
      heroId: 'all',
      outlineColor: null,
      glowColor: null,
      weaponColor: null,
      particleStyle: 'none',
      desc: 'Authentic hero colors, silhouette, and signature weapon finish.',
    },
    {
      id: 'cobalt_variant',
      name: 'Cobalt Azure',
      tier: 'Color Variant',
      rarity: 'common',
      cost: 220,
      starter: false,
      heroId: 'all',
      outlineColor: '#3b82f6',
      glowColor: '#60a5fa',
      weaponColor: '#93c5fd',
      particleStyle: 'none',
      desc: 'Deep sapphire outline with crisp sky-blue glow highlights.',
    },
    {
      id: 'emerald_variant',
      name: 'Emerald Surge',
      tier: 'Color Variant',
      rarity: 'common',
      cost: 240,
      starter: false,
      heroId: 'all',
      outlineColor: '#22ff88',
      glowColor: '#4ade80',
      weaponColor: '#bbf7d0',
      particleStyle: 'none',
      desc: 'Electric emerald trim while preserving your hero silhouette.',
    },
    {
      id: 'cyber_cyan',
      name: 'Hyper Neon Cyan',
      tier: 'Neon Variant',
      rarity: 'rare',
      cost: 420,
      starter: false,
      heroId: 'all',
      outlineColor: '#00f5ff',
      glowColor: '#22d3ee',
      weaponColor: '#ffffff',
      particleStyle: 'sparks',
      desc: 'High-luminance neon cyan outline with orbiting micro sparks.',
    },
    {
      id: 'neon_magenta',
      name: 'Phantom Pink',
      tier: 'Neon Variant',
      rarity: 'rare',
      cost: 440,
      starter: false,
      heroId: 'all',
      outlineColor: '#ff2e93',
      glowColor: '#f472b6',
      weaponColor: '#fbcfe8',
      particleStyle: 'sparks',
      desc: 'Vibrant neon pink aura and luminous weapon edges.',
    },
    {
      id: 'amethyst_rare',
      name: 'Amethyst Rift',
      tier: 'Rare',
      rarity: 'rare',
      cost: 520,
      starter: false,
      heroId: 'all',
      outlineColor: '#a855f7',
      glowColor: '#c084fc',
      weaponColor: '#e9d5ff',
      particleStyle: 'orbit',
      desc: 'Void-infused violet outline paired with twin orbital nodes.',
    },
    {
      id: 'crimson_epic',
      name: 'Inferno Overdrive',
      tier: 'Epic',
      rarity: 'epic',
      cost: 780,
      starter: false,
      heroId: 'all',
      outlineColor: '#ff3b5c',
      glowColor: '#fb7185',
      weaponColor: '#fecdd3',
      particleStyle: 'pulse_ring',
      desc: 'Pulsing crimson combat aura with radiant energy ripples.',
    },
    {
      id: 'sovereign_gold',
      name: 'Imperial Crown Gold',
      tier: 'Legendary',
      rarity: 'legendary',
      cost: 1200,
      starter: false,
      heroId: 'all',
      outlineColor: '#facc15',
      glowColor: '#fde047',
      weaponColor: '#fef9c3',
      particleStyle: 'crown_halo',
      desc: 'Regal golden champion finish with orbiting starlight particles.',
    },
  ];

  // Max 4 build items equipped; identical items cannot stack
  var BUILD_ITEM_DEFS = [
    {
      id: 'bi_berserker',
      name: 'Berserker',
      rarity: 'epic',
      cost: 0,
      starter: true,
      color: '#ff2e93',
      stats: { attackPct: 0.14, maxHpBonus: -40 },
      desc: '+14% Attack Power. Drawback: -40 Maximum Health.',
    },
    {
      id: 'bi_survivor',
      name: 'Survivor',
      rarity: 'rare',
      cost: 0,
      starter: true,
      color: '#22ff88',
      stats: { maxHpBonus: 75, defenseBonus: 2 },
      desc: '+75 Maximum Health and +2 Defense for extended brawls.',
    },
    {
      id: 'bi_hunter',
      name: 'Hunter',
      rarity: 'rare',
      cost: 0,
      starter: true,
      color: '#38bdf8',
      stats: { monsterDmgPct: 0.25 },
      desc: '+25% bonus damage against Voidlings, Rift Brutes, Ancient Guardian, and Treasure Chest.',
    },
    {
      id: 'bi_vampire',
      name: 'Vampire',
      rarity: 'epic',
      cost: 360,
      starter: false,
      color: '#ef4444',
      stats: { lifestealPct: 0.08 },
      desc: 'Restores health equal to 8% of eligible hero combat damage dealt.',
    },
    {
      id: 'bi_runner',
      name: 'Runner',
      rarity: 'common',
      cost: 0,
      starter: true,
      color: '#00e5ff',
      stats: { speedBonus: 20 },
      desc: '+20 Movement Speed for aggressive chases and kiting.',
    },
    {
      id: 'bi_energy_master',
      name: 'Energy Master',
      rarity: 'rare',
      cost: 280,
      starter: false,
      requiresEnergy: true,
      color: '#60a5fa',
      stats: { energyRegenBonus: 2.8, energyCapBonus: 18 },
      desc: '+2.8/s Energy Regen and +18 Energy Cap (energy heroes only).',
    },
    {
      id: 'bi_treasure_hunter',
      name: 'Treasure Hunter',
      rarity: 'epic',
      cost: 420,
      starter: false,
      color: '#facc15',
      stats: { farmBonusPct: 0.25 },
      desc: '+25% bonus XP from XP Orbs and +25% bonus Coins/XP from the Treasure Chest.',
    },
    {
      id: 'bi_executioner',
      name: 'Executioner',
      rarity: 'legendary',
      cost: 550,
      starter: false,
      color: '#a855f7',
      stats: { executionerPct: 0.18 },
      desc: '+18% bonus damage against enemies below 40% HP.',
    },
  ];

  var DEFAULT_LOADOUT_NAMES = ['Balanced', 'Damage', 'Survival', 'Farming'];

  function createPresetLoadout(heroId, presetName) {
    var eq = {
      weapon_acc: 'eq_blade_charm',
      armor: 'eq_guardian_core',
      boots: 'eq_swift_boots',
      acc1: 'eq_warrior_pendant',
      acc2: null,
    };
    var buildItems = ['bi_survivor', 'bi_runner'];

    if (presetName === 'Damage') {
      buildItems = ['bi_berserker', 'bi_runner'];
    } else if (presetName === 'Survival') {
      buildItems = ['bi_survivor'];
    } else if (presetName === 'Farming') {
      buildItems = ['bi_hunter', 'bi_runner'];
    }

    return {
      hero_id: heroId,
      name: presetName,
      equipment: eq,
      emblems: ['crown', null],
      skin_id: 'default',
      build_items: buildItems,
    };
  }

  function findUpgradeDef(id) {
    for (var i = 0; i < UPGRADE_DEFS.length; i += 1) {
      if (UPGRADE_DEFS[i].id === id) return UPGRADE_DEFS[i];
    }
    return null;
  }

  function findEquipmentDef(id) {
    if (!id) return null;
    for (var i = 0; i < EQUIPMENT_DEFS.length; i += 1) {
      if (EQUIPMENT_DEFS[i].id === id) return EQUIPMENT_DEFS[i];
    }
    return null;
  }

  function findEmblemDef(id) {
    if (!id) return null;
    for (var i = 0; i < EMBLEM_DEFS.length; i += 1) {
      if (EMBLEM_DEFS[i].id === id) return EMBLEM_DEFS[i];
    }
    return EMBLEM_DEFS[0];
  }

  function findSkinDef(id) {
    if (!id) return SKIN_DEFS[0];
    for (var i = 0; i < SKIN_DEFS.length; i += 1) {
      if (SKIN_DEFS[i].id === id) return SKIN_DEFS[i];
    }
    return SKIN_DEFS[0];
  }

  function findBuildItemDef(id) {
    if (!id) return null;
    for (var i = 0; i < BUILD_ITEM_DEFS.length; i += 1) {
      if (BUILD_ITEM_DEFS[i].id === id) return BUILD_ITEM_DEFS[i];
    }
    return null;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Centralized Stat Calculation System
   * Respects hero resource systems (energy upgrades/items do not affect non-energy heroes)
   * and enforces hard caps + no duplicate item stacking.
   */
  function computeHeroStats(heroId, upgradesMap, loadout) {
    var hero = window.BOK.getHeroById ? window.BOK.getHeroById(heroId) : null;
    var usesEnergy = hero ? hero.resourceType === 'energy' : heroId === 'sovereign';

    var raw = {
      maxHpBonus: 0,
      attackPct: 0,
      speedBonus: 0,
      defenseBonus: 0,
      energyCapBonus: 0,
      energyRegenBonus: 0,
      cdrPct: 0,
      monsterDmgPct: 0,
      lifestealPct: 0,
      executionerPct: 0,
      farmBonusPct: 0,
    };

    var upg = upgradesMap || {};
    for (var u = 0; u < UPGRADE_DEFS.length; u += 1) {
      var uDef = UPGRADE_DEFS[u];
      var lv = clamp(Math.floor(Number(upg[uDef.id]) || 0), 0, uDef.maxLevel);
      if (lv <= 0) continue;
      if (uDef.requiresEnergy && !usesEnergy) continue;
      if (uDef.id === 'maxHp') raw.maxHpBonus += lv * uDef.perLevel;
      else if (uDef.id === 'attackPower') raw.attackPct += lv * uDef.perLevel;
      else if (uDef.id === 'moveSpeed') raw.speedBonus += lv * uDef.perLevel;
      else if (uDef.id === 'energyCap') raw.energyCapBonus += lv * uDef.perLevel;
      else if (uDef.id === 'energyRegen') raw.energyRegenBonus += lv * uDef.perLevel;
      else if (uDef.id === 'cooldownReduction') raw.cdrPct += lv * uDef.perLevel;
    }

    var eq = (loadout && loadout.equipment) || {};
    var seenEqIds = {};
    for (var s = 0; s < EQUIPMENT_SLOTS.length; s += 1) {
      var slotId = EQUIPMENT_SLOTS[s].id;
      var eqId = eq[slotId];
      if (!eqId || seenEqIds[eqId]) continue;
      seenEqIds[eqId] = true;
      var eqDef = findEquipmentDef(eqId);
      if (!eqDef || !eqDef.stats) continue;
      if (eqDef.requiresEnergy && !usesEnergy) continue;
      if (eqDef.stats.maxHpBonus) raw.maxHpBonus += eqDef.stats.maxHpBonus;
      if (eqDef.stats.attackPct) raw.attackPct += eqDef.stats.attackPct;
      if (eqDef.stats.speedBonus) raw.speedBonus += eqDef.stats.speedBonus;
      if (eqDef.stats.defenseBonus) raw.defenseBonus += eqDef.stats.defenseBonus;
      if (eqDef.stats.energyCapBonus) raw.energyCapBonus += eqDef.stats.energyCapBonus;
      if (eqDef.stats.energyRegenBonus) raw.energyRegenBonus += eqDef.stats.energyRegenBonus;
      if (eqDef.stats.cdrPct) raw.cdrPct += eqDef.stats.cdrPct;
    }

    var buildList = (loadout && Array.isArray(loadout.build_items)) ? loadout.build_items : [];
    var seenBuildIds = {};
    var appliedBuildCount = 0;
    for (var b = 0; b < buildList.length && appliedBuildCount < 4; b += 1) {
      var biId = buildList[b];
      if (!biId || seenBuildIds[biId]) continue;
      seenBuildIds[biId] = true;
      appliedBuildCount += 1;
      var biDef = findBuildItemDef(biId);
      if (!biDef || !biDef.stats) continue;
      if (biDef.requiresEnergy && !usesEnergy) continue;
      if (biDef.stats.maxHpBonus) raw.maxHpBonus += biDef.stats.maxHpBonus;
      if (biDef.stats.attackPct) raw.attackPct += biDef.stats.attackPct;
      if (biDef.stats.speedBonus) raw.speedBonus += biDef.stats.speedBonus;
      if (biDef.stats.defenseBonus) raw.defenseBonus += biDef.stats.defenseBonus;
      if (biDef.stats.energyCapBonus) raw.energyCapBonus += biDef.stats.energyCapBonus;
      if (biDef.stats.energyRegenBonus) raw.energyRegenBonus += biDef.stats.energyRegenBonus;
      if (biDef.stats.cdrPct) raw.cdrPct += biDef.stats.cdrPct;
      if (biDef.stats.monsterDmgPct) raw.monsterDmgPct += biDef.stats.monsterDmgPct;
      if (biDef.stats.lifestealPct) raw.lifestealPct += biDef.stats.lifestealPct;
      if (biDef.stats.executionerPct) raw.executionerPct += biDef.stats.executionerPct;
      if (biDef.stats.farmBonusPct) raw.farmBonusPct += biDef.stats.farmBonusPct;
    }

    var baseHp = heroId === 'rage' ? 680 : CONFIG.BASE_HEALTH;
    var baseEnergy = usesEnergy ? CONFIG.BASE_ENERGY : 0;
    var baseEnergyRegen = usesEnergy ? CONFIG.ENERGY_REGEN_PER_SEC : 0;
    var baseSpeed = heroId === 'rage' ? 240 : CONFIG.BASE_SPEED;
    var baseDef = heroId === 'rage' ? 20 : CONFIG.BASE_DEFENSE;

    var maxHpBonus = clamp(raw.maxHpBonus, -60, STAT_CAPS.maxHpBonus);
    var attackPct = clamp(raw.attackPct, 0, STAT_CAPS.attackPct);
    var speedBonus = clamp(raw.speedBonus, 0, STAT_CAPS.speedBonus);
    var defenseBonus = clamp(raw.defenseBonus, 0, STAT_CAPS.defenseBonus);
    var energyCapBonus = usesEnergy ? clamp(raw.energyCapBonus, 0, STAT_CAPS.energyCapBonus) : 0;
    var energyRegenBonus = usesEnergy ? clamp(raw.energyRegenBonus, 0, STAT_CAPS.energyRegenBonus) : 0;
    var cdrPct = clamp(raw.cdrPct, 0, STAT_CAPS.cdrPct);
    var monsterDmgPct = clamp(raw.monsterDmgPct, 0, STAT_CAPS.monsterDmgPct);
    var lifestealPct = clamp(raw.lifestealPct, 0, STAT_CAPS.lifestealPct);
    var executionerPct = clamp(raw.executionerPct, 0, STAT_CAPS.executionerPct);
    var farmBonusPct = clamp(raw.farmBonusPct, 0, STAT_CAPS.farmBonusPct);

    return {
      usesEnergy: usesEnergy,
      maxHp: Math.max(250, Math.round(baseHp + maxHpBonus)),
      maxHpDelta: Math.round(maxHpBonus),
      attackMult: Math.round((1 + attackPct) * 1000) / 1000,
      attackPct: Math.round(attackPct * 1000) / 1000,
      speedBonus: Math.round(speedBonus),
      speed: Math.round(baseSpeed + speedBonus),
      defense: Math.round(baseDef + defenseBonus),
      defenseDelta: Math.round(defenseBonus),
      maxEnergy: Math.round(baseEnergy + energyCapBonus),
      energyCapDelta: Math.round(energyCapBonus),
      energyRegen: Math.round((baseEnergyRegen + energyRegenBonus) * 10) / 10,
      energyRegenDelta: Math.round(energyRegenBonus * 10) / 10,
      cdrPct: Math.round(cdrPct * 1000) / 1000,
      monsterDmgPct: Math.round(monsterDmgPct * 1000) / 1000,
      lifestealPct: Math.round(lifestealPct * 1000) / 1000,
      executionerPct: Math.round(executionerPct * 1000) / 1000,
      farmBonusPct: Math.round(farmBonusPct * 1000) / 1000,
    };
  }

  function detectLoadoutConflicts(heroId, loadout) {
    var conflicts = [];
    var hero = window.BOK.getHeroById ? window.BOK.getHeroById(heroId) : null;
    var usesEnergy = hero ? hero.resourceType === 'energy' : heroId === 'sovereign';
    var eq = (loadout && loadout.equipment) || {};

    if (eq.acc1 && eq.acc2 && eq.acc1 === eq.acc2) {
      conflicts.push('Duplicate accessory selected in Accessory 1 and Accessory 2 (identical items do not stack).');
    }

    var em = (loadout && loadout.emblems) || [];
    if (em[0] && em[1] && em[0] === em[1]) {
      conflicts.push('Same emblem equipped in Main and Secondary slots.');
    }

    if (!usesEnergy) {
      var hasEnergyGear = false;
      for (var s = 0; s < EQUIPMENT_SLOTS.length; s += 1) {
        var eqDef = findEquipmentDef(eq[EQUIPMENT_SLOTS[s].id]);
        if (eqDef && eqDef.requiresEnergy) hasEnergyGear = true;
      }
      var biList = (loadout && loadout.build_items) || [];
      for (var b = 0; b < biList.length; b += 1) {
        var biDef = findBuildItemDef(biList[b]);
        if (biDef && biDef.requiresEnergy) hasEnergyGear = true;
      }
      if (hasEnergyGear) {
        conflicts.push((hero ? hero.name : 'This hero') + ' does not use Energy — Energy Crystal / Energy Master have no effect.');
      }
    }

    var buildItems = (loadout && loadout.build_items) || [];
    var hasBerserker = buildItems.indexOf('bi_berserker') !== -1;
    var hasSurvivor = buildItems.indexOf('bi_survivor') !== -1;
    if (hasBerserker && !hasSurvivor) {
      conflicts.push('Berserker reduces Maximum Health by 40 HP.');
    }

    return conflicts;
  }

  function getEmblemSvg(emblemId, size) {
    var def = findEmblemDef(emblemId);
    var c = def ? def.color : '#00e5ff';
    var sz = size || 20;
    var pathMarkup = '';

    if (emblemId === 'sword') {
      pathMarkup = '<path d="M18 3l3 3-9 9-3-3 9-9zM7 14l3 3-4 4-3-3 4-4z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/>';
    } else if (emblemId === 'skull') {
      pathMarkup = '<path d="M12 3c4 0 7 2.8 7 6.5 0 2.3-1.2 4-2.5 5V18h-9v-3.5C6.2 13.5 5 11.8 5 9.5 5 5.8 8 3 12 3z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/><circle cx="9.5" cy="10" r="1.4" fill="#050a18"/><circle cx="14.5" cy="10" r="1.4" fill="#050a18"/>';
    } else if (emblemId === 'shield') {
      pathMarkup = '<path d="M12 2l8 3.5v6c0 5-3.5 9-8 10.5C7.5 20.5 4 16.5 4 11.5v-6L12 2z" fill="' + c + '" fill-opacity="0.85" stroke="#ffffff" stroke-width="1.4"/>';
    } else if (emblemId === 'star') {
      pathMarkup = '<path d="M12 2l2.9 6.2 6.8.9-5 4.8 1.2 6.8L12 17.5l-5.9 3.2 1.2-6.8-5-4.8 6.8-.9L12 2z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/>';
    } else if (emblemId === 'flame') {
      pathMarkup = '<path d="M12 2c2.5 3.5 6 6.2 6 10.5a6 6 0 1 1-12 0c0-2.8 1.6-5.2 3-7 .3 1.8 1.4 2.7 2.2 3C11.2 6.3 11.6 4.1 12 2z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/>';
    } else if (emblemId === 'lightning') {
      pathMarkup = '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>';
    } else if (emblemId === 'dragon') {
      pathMarkup = '<path d="M4 16l3-8 4 2 1-7 4 5 4-3-1 8 2 3-5 3H8l-4-3z" fill="' + c + '" stroke="#ffffff" stroke-width="1.3"/><circle cx="14" cy="10" r="1.3" fill="#050a18"/>';
    } else if (emblemId === 'king') {
      pathMarkup = '<path d="M3 16L2 7l5 4 5-7 5 7 5-4-1 9H3zm1 2h16v2.5H4V18z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/><circle cx="12" cy="4" r="1.4" fill="#ffffff"/>';
    } else if (emblemId === 'legend') {
      pathMarkup = '<path d="M12 2l3 5.5L21 9l-4.2 4.4.8 6.1L12 16.8 6.4 19.5l.8-6.1L3 9l6-1.5L12 2z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/><circle cx="12" cy="11.5" r="2.6" fill="#ffffff"/>';
    } else {
      // Crown default
      pathMarkup = '<path d="M3 16L2 7.5l5 3.5 5-6.5 5 6.5 5-3.5-1 8.5H3zm1.5 2h15v2h-15v-2z" fill="' + c + '" stroke="#ffffff" stroke-width="1.1"/>';
    }

    return (
      '<svg class="bok-emblem-svg" width="' +
      sz +
      '" height="' +
      sz +
      '" viewBox="0 0 24 24" aria-hidden="true">' +
      pathMarkup +
      '</svg>'
    );
  }

  function getItemIconSvg(category, def, size) {
    var sz = size || 26;
    var c = (def && (def.color || def.outlineColor)) || '#00e5ff';

    if (category === 'emblems') {
      return getEmblemSvg(def.id, sz);
    }

    if (category === 'upgrades') {
      var upSvg = '';
      if (def.id === 'maxHp') upSvg = '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z" fill="' + c + '" fill-opacity="0.35" stroke="' + c + '" stroke-width="2"/><path d="M12 9v6M9 12h6" stroke="#ffffff" stroke-width="2"/>';
      else if (def.id === 'attackPower') upSvg = '<path d="M17 3l4 4-9 9-4-4 9-9zM6 14l4 4-5 3 1-7z" fill="' + c + '" fill-opacity="0.4" stroke="' + c + '" stroke-width="1.8"/>';
      else if (def.id === 'moveSpeed') upSvg = '<path d="M4 15c3-5 8-8 16-8-2 5-5 8-10 8l-2 4-4-4z" fill="' + c + '" fill-opacity="0.35" stroke="' + c + '" stroke-width="1.8"/>';
      else if (def.id === 'energyCap') upSvg = '<rect x="6" y="4" width="12" height="16" rx="3" fill="' + c + '" fill-opacity="0.22" stroke="' + c + '" stroke-width="2"/><path d="M9 12h6" stroke="#ffffff" stroke-width="2"/>';
      else if (def.id === 'energyRegen') upSvg = '<path d="M13 2L6 13h5l-1 9 8-11h-5l0-9z" fill="' + c + '" stroke="#ffffff" stroke-width="1.2"/>';
      else upSvg = '<circle cx="12" cy="12" r="8.5" fill="' + c + '" fill-opacity="0.2" stroke="' + c + '" stroke-width="2"/><path d="M12 7v5l3.5 2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>';
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" aria-hidden="true">' + upSvg + '</svg>';
    }

    if (category === 'equipment') {
      var slot = def.slotType;
      var eqSvg = '';
      if (slot === 'weapon_acc') eqSvg = '<path d="M18 3l3 3-11 11-3-3L18 3zM5 16l3 3-4 2 1-5z" fill="' + c + '" fill-opacity="0.45" stroke="' + c + '" stroke-width="1.8"/>';
      else if (slot === 'armor') eqSvg = '<path d="M12 3l7 3v5c0 4.8-3 8.4-7 10-4-1.6-7-5.2-7-10V6l7-3z" fill="' + c + '" fill-opacity="0.35" stroke="' + c + '" stroke-width="1.8"/>';
      else if (slot === 'boots') eqSvg = '<path d="M7 4h5v8l6 3v4H6V4h1z" fill="' + c + '" fill-opacity="0.38" stroke="' + c + '" stroke-width="1.8" stroke-linejoin="round"/>';
      else eqSvg = '<circle cx="12" cy="12" r="6.5" fill="' + c + '" fill-opacity="0.22" stroke="' + c + '" stroke-width="2.2"/><polygon points="12,3 15,7 9,7" fill="#ffffff"/>';
      return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" aria-hidden="true">' + eqSvg + '</svg>';
    }

    if (category === 'skins') {
      return (
        '<svg width="' +
        sz +
        '" height="' +
        sz +
        '" viewBox="0 0 24 24" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="8.5" fill="rgba(5,10,24,0.9)" stroke="' +
        c +
        '" stroke-width="2.4" stroke-dasharray="9 3"/>' +
        '<circle cx="12" cy="12" r="4" fill="' +
        c +
        '"/>' +
        '</svg>'
      );
    }

    // Build items
    return (
      '<svg width="' +
      sz +
      '" height="' +
      sz +
      '" viewBox="0 0 24 24" aria-hidden="true">' +
      '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="' +
      c +
      '" fill-opacity="0.22" stroke="' +
      c +
      '" stroke-width="2"/>' +
      '<circle cx="12" cy="12" r="3.6" fill="#ffffff"/>' +
      '</svg>'
    );
  }

  function formatStatsSummaryLines(statsObj) {
    if (!statsObj) return [];
    var parts = [];
    if (statsObj.maxHpBonus) parts.push((statsObj.maxHpBonus > 0 ? '+' : '') + statsObj.maxHpBonus + ' Max HP');
    if (statsObj.attackPct) parts.push('+' + Math.round(statsObj.attackPct * 100) + '% Attack Power');
    if (statsObj.speedBonus) parts.push('+' + statsObj.speedBonus + ' Speed');
    if (statsObj.defenseBonus) parts.push('+' + statsObj.defenseBonus + ' Defense');
    if (statsObj.energyCapBonus) parts.push('+' + statsObj.energyCapBonus + ' Energy Cap');
    if (statsObj.energyRegenBonus) parts.push('+' + statsObj.energyRegenBonus.toFixed(1) + '/s Energy Regen');
    if (statsObj.cdrPct) parts.push('-' + Math.round(statsObj.cdrPct * 100) + '% Cooldown');
    if (statsObj.monsterDmgPct) parts.push('+' + Math.round(statsObj.monsterDmgPct * 100) + '% Monster DMG');
    if (statsObj.lifestealPct) parts.push(Math.round(statsObj.lifestealPct * 100) + '% Lifesteal');
    if (statsObj.executionerPct) parts.push('+' + Math.round(statsObj.executionerPct * 100) + '% Exec DMG');
    if (statsObj.farmBonusPct) parts.push('+' + Math.round(statsObj.farmBonusPct * 100) + '% Farm XP/Coins');
    return parts;
  }

  return {
    CATEGORIES: CATEGORIES,
    RARITY_META: RARITY_META,
    STAT_CAPS: STAT_CAPS,
    UPGRADE_DEFS: UPGRADE_DEFS,
    EQUIPMENT_SLOTS: EQUIPMENT_SLOTS,
    EQUIPMENT_DEFS: EQUIPMENT_DEFS,
    EMBLEM_DEFS: EMBLEM_DEFS,
    SKIN_DEFS: SKIN_DEFS,
    BUILD_ITEM_DEFS: BUILD_ITEM_DEFS,
    DEFAULT_LOADOUT_NAMES: DEFAULT_LOADOUT_NAMES,
    createPresetLoadout: createPresetLoadout,
    findUpgradeDef: findUpgradeDef,
    findEquipmentDef: findEquipmentDef,
    findEmblemDef: findEmblemDef,
    findSkinDef: findSkinDef,
    findBuildItemDef: findBuildItemDef,
    computeHeroStats: computeHeroStats,
    detectLoadoutConflicts: detectLoadoutConflicts,
    getEmblemSvg: getEmblemSvg,
    getItemIconSvg: getItemIconSvg,
    formatStatsSummaryLines: formatStatsSummaryLines,
  };
})();

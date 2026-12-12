/**
 * BATTLE OF KINGS — Classic 5v5 MOBA Mode Data Catalog
 * Symmetrical 4200x4200 3-Lane Map, 18 Turrets, 2 Cores, Bushes, Jungle Camps,
 * Level 1-15 Scaling, 12 Battle Spells, and Match-Only Equipment Shop Catalog.
 */
window.BOK = window.BOK || {};

window.BOK.MobaData = (function () {
  var MAP_WIDTH = 4200;
  var MAP_HEIGHT = 4200;
  var MAX_HERO_LEVEL = 15;

  // XP required to advance from level L to L+1 (index 1..14)
  var LEVEL_XP_TABLE = [
    0,
    120,  // 1 -> 2
    180,  // 2 -> 3
    240,  // 3 -> 4
    300,  // 4 -> 5
    370,  // 5 -> 6
    440,  // 6 -> 7
    520,  // 7 -> 8
    600,  // 8 -> 9
    690,  // 9 -> 10
    780,  // 10 -> 11
    880,  // 11 -> 12
    980,  // 12 -> 13
    1100, // 13 -> 14
    1250, // 14 -> 15
  ];

  function mirrorRed(pt) {
    return { x: pt.y, y: pt.x };
  }

  // Blue Base (Bottom-Left) & Red Base (Top-Right), reflected cleanly across river (x = y)
  var BASES = {
    blue: {
      team: 'blue',
      name: 'Blue Citadel',
      color: '#38bdf8',
      fountain: { x: 240, y: 3960, radius: 245 },
      core: { id: 'core_blue', x: 460, y: 3740, radius: 58, maxHp: 4600, defense: 14 },
      spawns: [
        { x: 185, y: 3915 },
        { x: 245, y: 3975 },
        { x: 300, y: 4015 },
        { x: 180, y: 4010 },
        { x: 295, y: 3925 },
      ],
    },
    red: {
      team: 'red',
      name: 'Red Dominion',
      color: '#ff2e93',
      fountain: { x: 3960, y: 240, radius: 245 },
      core: { id: 'core_red', x: 3740, y: 460, radius: 58, maxHp: 4600, defense: 14 },
      spawns: [
        { x: 3915, y: 185 },
        { x: 3975, y: 245 },
        { x: 4015, y: 300 },
        { x: 4010, y: 180 },
        { x: 3925, y: 295 },
      ],
    },
  };

  // Lane centerlines (Blue -> Red order; Red waves iterate in reverse)
  var LANES = {
    top: {
      id: 'top',
      label: 'Top Lane',
      width: 240,
      waypoints: [
        { x: 450, y: 3600 },
        { x: 320, y: 3140 },
        { x: 320, y: 2100 },
        { x: 320, y: 1080 },
        { x: 340, y: 480 },
        { x: 480, y: 340 },
        { x: 1080, y: 320 },
        { x: 2100, y: 320 },
        { x: 3140, y: 320 },
        { x: 3600, y: 450 },
      ],
    },
    mid: {
      id: 'mid',
      label: 'Mid Lane',
      width: 240,
      waypoints: [
        { x: 560, y: 3640 },
        { x: 760, y: 3440 },
        { x: 1120, y: 3080 },
        { x: 1540, y: 2660 },
        { x: 2100, y: 2100 },
        { x: 2660, y: 1540 },
        { x: 3080, y: 1120 },
        { x: 3440, y: 760 },
        { x: 3640, y: 560 },
      ],
    },
    bot: {
      id: 'bot',
      label: 'Bot Lane',
      width: 240,
      waypoints: [
        { x: 600, y: 3750 },
        { x: 1060, y: 3880 },
        { x: 2100, y: 3880 },
        { x: 3120, y: 3880 },
        { x: 3720, y: 3860 },
        { x: 3860, y: 3720 },
        { x: 3880, y: 3120 },
        { x: 3880, y: 2100 },
        { x: 3880, y: 1060 },
        { x: 3750, y: 600 },
      ],
    },
  };

  // 18 Turrets (3 per lane per team: Outer -> Inner -> Inhibitor)
  var BLUE_TURRETS = [
    // Top lane
    { id: 't_blue_top_1', team: 'blue', lane: 'top', tier: 1, name: 'Blue Top Outer', x: 320, y: 1080, nextTier: 't_blue_top_2' },
    { id: 't_blue_top_2', team: 'blue', lane: 'top', tier: 2, name: 'Blue Top Inner', x: 320, y: 2100, requires: 't_blue_top_1' },
    { id: 't_blue_top_3', team: 'blue', lane: 'top', tier: 3, name: 'Blue Top Inhibitor', x: 320, y: 3140, requires: 't_blue_top_2' },
    // Mid lane
    { id: 't_blue_mid_1', team: 'blue', lane: 'mid', tier: 1, name: 'Blue Mid Outer', x: 1540, y: 2660, nextTier: 't_blue_mid_2' },
    { id: 't_blue_mid_2', team: 'blue', lane: 'mid', tier: 2, name: 'Blue Mid Inner', x: 1120, y: 3080, requires: 't_blue_mid_1' },
    { id: 't_blue_mid_3', team: 'blue', lane: 'mid', tier: 3, name: 'Blue Mid Inhibitor', x: 760, y: 3440, requires: 't_blue_mid_2' },
    // Bot lane
    { id: 't_blue_bot_1', team: 'blue', lane: 'bot', tier: 1, name: 'Blue Bot Outer', x: 3120, y: 3880, nextTier: 't_blue_bot_2' },
    { id: 't_blue_bot_2', team: 'blue', lane: 'bot', tier: 2, name: 'Blue Bot Inner', x: 2100, y: 3880, requires: 't_blue_bot_1' },
    { id: 't_blue_bot_3', team: 'blue', lane: 'bot', tier: 3, name: 'Blue Bot Inhibitor', x: 1060, y: 3880, requires: 't_blue_bot_2' },
  ];

  var TURRETS = BLUE_TURRETS.slice();
  for (var bt = 0; bt < BLUE_TURRETS.length; bt += 1) {
    var srcT = BLUE_TURRETS[bt];
    var mPos = mirrorRed(srcT);
    TURRETS.push({
      id: srcT.id.replace('blue', 'red'),
      team: 'red',
      lane: srcT.lane,
      tier: srcT.tier,
      name: srcT.name.replace('Blue', 'Red'),
      x: mPos.x,
      y: mPos.y,
      requires: srcT.requires ? srcT.requires.replace('blue', 'red') : null,
    });
  }

  // Symmetrical Jungle Stone Walls (carefully placed clear of all lanes, towers, river crossings & camps)
  var BLUE_WALLS = [
    // Upper-left quadrant walls (between Top lane and Mid lane, west of river)
    { id: 'w_b1', shape: 'rect', x: 640, y: 920, w: 180, h: 420 },
    { id: 'w_b2', shape: 'rect', x: 640, y: 1620, w: 150, h: 460 },
    { id: 'w_b3', shape: 'rect', x: 1120, y: 1500, w: 320, h: 150 },
    { id: 'w_b4', shape: 'rect', x: 1160, y: 2140, w: 160, h: 320 },
    { id: 'w_b5', shape: 'circle', x: 960, y: 2660, r: 92 },
    // Lower-right quadrant walls (between Mid lane and Bot lane, west of river)
    { id: 'w_b6', shape: 'rect', x: 1600, y: 3320, w: 460, h: 150 },
    { id: 'w_b7', shape: 'rect', x: 2340, y: 3280, w: 420, h: 170 },
    { id: 'w_b8', shape: 'circle', x: 2660, y: 2860, r: 86 },
  ];

  var WALLS = [];
  for (var wi = 0; wi < BLUE_WALLS.length; wi += 1) {
    var bw = BLUE_WALLS[wi];
    WALLS.push(bw);
    if (bw.shape === 'rect') {
      // Reflection across (x = y) maps rect (x, y, w, h) -> (y, x, h, w)
      WALLS.push({
        id: bw.id.replace('b', 'r'),
        shape: 'rect',
        x: bw.y,
        y: bw.x,
        w: bw.h,
        h: bw.w,
      });
    } else {
      WALLS.push({
        id: bw.id.replace('b', 'r'),
        shape: 'circle',
        x: bw.y,
        y: bw.x,
        r: bw.r,
      });
    }
  }

  // Symmetrical Stealth Bushes (lane edges, river ambushes, jungle bends)
  var BLUE_BUSHES = [
    { id: 'bush_top_b1', x: 165, y: 840, r: 78 },
    { id: 'bush_top_b2', x: 525, y: 1420, r: 74 },
    { id: 'bush_mid_b1', x: 1690, y: 2290, r: 76 },
    { id: 'bush_mid_b2', x: 1900, y: 2490, r: 72 },
    { id: 'bush_river_top', x: 940, y: 940, r: 82 },
    { id: 'bush_jg_b1', x: 920, y: 1960, r: 72 },
    { id: 'bush_bot_b1', x: 2640, y: 3670, r: 76 },
    { id: 'bush_bot_b2', x: 3320, y: 4035, r: 78 },
  ];

  var BUSHES = [];
  for (var bi = 0; bi < BLUE_BUSHES.length; bi += 1) {
    var bb = BLUE_BUSHES[bi];
    BUSHES.push(bb);
    if (Math.abs(bb.x - bb.y) > 4) {
      BUSHES.push({
        id: bb.id + '_red',
        x: bb.y,
        y: bb.x,
        r: bb.r,
      });
    }
  }

  // Mirrored Jungle Camps + River Objectives
  var JUNGLE_CAMPS = [
    // Blue Jungle
    {
      id: 'jg_blue_north',
      teamSide: 'blue',
      name: 'Azure Sentinel',
      kind: 'buff_mana',
      x: 940,
      y: 1320,
      radius: 28,
      maxHp: 560,
      damage: 24,
      defense: 6,
      xpReward: 110,
      goldReward: 85,
      respawnSeconds: 45,
      buffId: 'cooldown_boost',
      color: '#38bdf8',
    },
    {
      id: 'jg_blue_wolves',
      teamSide: 'blue',
      name: 'Rift Stalkers',
      kind: 'camp',
      x: 1080,
      y: 2520,
      radius: 24,
      maxHp: 380,
      damage: 18,
      defense: 4,
      xpReward: 80,
      goldReward: 65,
      respawnSeconds: 32,
      buffId: null,
      color: '#22ff88',
    },
    {
      id: 'jg_blue_south',
      teamSide: 'blue',
      name: 'Ember Colossus',
      kind: 'buff_damage',
      x: 2050,
      y: 3260,
      radius: 28,
      maxHp: 600,
      damage: 26,
      defense: 7,
      xpReward: 115,
      goldReward: 90,
      respawnSeconds: 45,
      buffId: 'damage_up',
      color: '#f97316',
    },
    // Red Jungle (exact mirror across x = y)
    {
      id: 'jg_red_west',
      teamSide: 'red',
      name: 'Azure Sentinel',
      kind: 'buff_mana',
      x: 1320,
      y: 940,
      radius: 28,
      maxHp: 560,
      damage: 24,
      defense: 6,
      xpReward: 110,
      goldReward: 85,
      respawnSeconds: 45,
      buffId: 'cooldown_boost',
      color: '#38bdf8',
    },
    {
      id: 'jg_red_wolves',
      teamSide: 'red',
      name: 'Rift Stalkers',
      kind: 'camp',
      x: 2520,
      y: 1080,
      radius: 24,
      maxHp: 380,
      damage: 18,
      defense: 4,
      xpReward: 80,
      goldReward: 65,
      respawnSeconds: 32,
      buffId: null,
      color: '#22ff88',
    },
    {
      id: 'jg_red_east',
      teamSide: 'red',
      name: 'Ember Colossus',
      kind: 'buff_damage',
      x: 3260,
      y: 2050,
      radius: 28,
      maxHp: 600,
      damage: 26,
      defense: 7,
      xpReward: 115,
      goldReward: 90,
      respawnSeconds: 45,
      buffId: 'damage_up',
      color: '#f97316',
    },
    // Objective Bosses on River Diagonal
    {
      id: 'boss_abyssal_sovereign',
      teamSide: 'neutral',
      name: 'Abyssal Sovereign',
      kind: 'boss',
      isBoss: true,
      x: 1260,
      y: 1260,
      radius: 40,
      maxHp: 2400,
      damage: 46,
      defense: 12,
      xpReward: 260,
      goldReward: 220,
      teamGoldBonus: 120,
      respawnSeconds: 95,
      initialDelaySeconds: 40,
      buffId: 'damage_up',
      color: '#a855f7',
    },
    {
      id: 'boss_void_titan',
      teamSide: 'neutral',
      name: 'Chrono Drake',
      kind: 'boss',
      isBoss: true,
      x: 2940,
      y: 2940,
      radius: 36,
      maxHp: 1750,
      damage: 38,
      defense: 10,
      xpReward: 210,
      goldReward: 180,
      teamGoldBonus: 95,
      respawnSeconds: 80,
      initialDelaySeconds: 25,
      buffId: 'speed_up',
      color: '#00e5ff',
    },
  ];

  // 12 Battle Spells (Targets enemy_heroes and jungle_monsters ONLY where offensive — NEVER turrets or minions)
  var BATTLE_SPELLS = [
    {
      id: 'vital_surge',
      name: 'Vital Surge',
      shortName: 'Heal',
      color: '#22ff88',
      cooldown: 40,
      mode: 'instant',
      range: 0,
      unlockLevel: 1,
      targets: 'self',
      desc: 'Restores 220 + 22% Max HP immediately and grants +18% Move Speed for 2.5s.',
    },
    {
      id: 'rift_step',
      name: 'Rift Step',
      shortName: 'Blink',
      color: '#00e5ff',
      cooldown: 55,
      mode: 'aim',
      range: 290,
      unlockLevel: 1,
      targets: 'movement',
      desc: 'Teleports a short distance toward the aimed direction, crossing thin barriers.',
    },
    {
      id: 'windrunner',
      name: 'Windrunner',
      shortName: 'Sprint',
      color: '#38bdf8',
      cooldown: 45,
      mode: 'instant',
      range: 0,
      unlockLevel: 1,
      targets: 'self',
      desc: 'Cleanses slows and grants +42% Move Speed for 6s.',
    },
    {
      id: 'aegis_pulse',
      name: 'Aegis Pulse',
      shortName: 'Barrier',
      color: '#60a5fa',
      cooldown: 50,
      mode: 'instant',
      range: 240,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Grants a sturdy shield (210 + 18/Lv) and slows nearby enemy heroes & jungle monsters by 40%.',
    },
    {
      id: 'purification',
      name: 'Purification',
      shortName: 'Cleanse',
      color: '#e0f2fe',
      cooldown: 55,
      mode: 'instant',
      range: 0,
      unlockLevel: 1,
      targets: 'self',
      desc: 'Removes all Crowd Control & debuffs and grants 1.8s CC Immunity + 20% Move Speed.',
    },
    {
      id: 'homecoming',
      name: 'Homecoming',
      shortName: 'Fast Recall',
      color: '#facc15',
      cooldown: 65,
      mode: 'instant',
      range: 0,
      unlockLevel: 1,
      targets: 'self',
      desc: 'Grants an emergency shield and accelerates return teleport to Base Fountain in 1.6s.',
    },
    {
      id: 'kings_judgment',
      name: "King's Judgment",
      shortName: 'Smite',
      color: '#f97316',
      cooldown: 35,
      mode: 'aim',
      range: 420,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Strikes an enemy hero or jungle monster with True Damage (340 + 48/Lv). Heals if hitting a jungle monster.',
    },
    {
      id: 'hunters_mark',
      name: "Hunter's Mark",
      shortName: 'Mark',
      color: '#ef4444',
      cooldown: 40,
      mode: 'aim',
      range: 500,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Marks & reveals an enemy hero or jungle monster for 5s (+22% incoming damage & 25% Slow).',
    },
    {
      id: 'battle_frenzy',
      name: 'Battle Frenzy',
      shortName: 'Frenzy',
      color: '#ff2e93',
      cooldown: 50,
      mode: 'instant',
      range: 0,
      unlockLevel: 1,
      targets: 'self',
      desc: 'Unleashes +30% Attack Power, +35% CDR, and +15% Lifesteal for 6s.',
    },
    {
      id: 'arcane_shot',
      name: 'Arcane Shot',
      shortName: 'Arc Bolt',
      color: '#a855f7',
      cooldown: 30,
      mode: 'aim',
      range: 760,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Fires a piercing energy bolt damaging and burning enemy heroes & jungle monsters along its path.',
    },
    {
      id: 'thunderclap',
      name: 'Thunderclap',
      shortName: 'Thunder',
      color: '#eab308',
      cooldown: 50,
      mode: 'aim',
      range: 340,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Calls a lightning blast (150 + 20/Lv DMG + 0.9s Stun) hitting enemy heroes & jungle monsters.',
    },
    {
      id: 'true_sight',
      name: 'True Sight',
      shortName: 'Reveal',
      color: '#2dd4bf',
      cooldown: 40,
      mode: 'instant',
      range: 680,
      unlockLevel: 1,
      targets: 'enemy_heroes_and_jungle',
      desc: 'Exposes stealth & bush ambushes within 680 range for 6s and breaks enemy hero & jungle armor (-25% DEF).',
    },
  ];

  // Match-Only Equipment Shop Catalog (zero permanent/P2W effect — resets each Classic MOBA match)
  var SHOP_ITEMS = [
    // Boots
    {
      id: 'boots_swift',
      name: 'Swift Greaves',
      category: 'boots',
      tier: 1,
      cost: 300,
      color: '#38bdf8',
      from: null,
      stats: { speed: 24 },
      desc: '+24 Move Speed',
    },
    {
      id: 'boots_tempest',
      name: 'Tempest Boots',
      category: 'boots',
      tier: 2,
      cost: 760,
      color: '#00e5ff',
      from: 'boots_swift',
      stats: { speed: 48, cdrPct: 0.15 },
      desc: '+48 Move Speed · +15% Cooldown Reduction',
    },
    {
      id: 'boots_bastion',
      name: 'Bastion Treads',
      category: 'boots',
      tier: 2,
      cost: 780,
      color: '#60a5fa',
      from: 'boots_swift',
      stats: { speed: 42, defense: 16, maxHp: 120 },
      desc: '+42 Move Speed · +16 DEF · +120 Max HP',
    },

    // Attack / Physical
    {
      id: 'atk_iron_edge',
      name: 'Iron Edge',
      category: 'attack',
      tier: 1,
      cost: 350,
      color: '#ef4444',
      from: null,
      stats: { attackPct: 0.12 },
      desc: '+12% Attack Power',
    },
    {
      id: 'atk_crimson_cleaver',
      name: 'Crimson Cleaver',
      category: 'attack',
      tier: 3,
      cost: 1200,
      color: '#ff2e93',
      from: 'atk_iron_edge',
      stats: { attackPct: 0.30, lifestealPct: 0.12, maxHp: 180 },
      passive: 'cleaver_bleed',
      desc: '+30% Attack Power · +12% Lifesteal · +180 HP · Hits inflict Bleed',
    },
    {
      id: 'atk_royal_exec',
      name: 'Royal Executioner',
      category: 'attack',
      tier: 3,
      cost: 1400,
      color: '#facc15',
      from: 'atk_iron_edge',
      stats: { attackPct: 0.38, executionerPct: 0.22 },
      passive: 'exec_hunter',
      desc: '+38% Attack Power · +22% Bonus DMG vs targets below 40% HP',
    },

    // Magic / Ability Power / CDR
    {
      id: 'mag_arcane_shard',
      name: 'Arcane Shard',
      category: 'magic',
      tier: 1,
      cost: 360,
      color: '#a855f7',
      from: null,
      stats: { attackPct: 0.10, cdrPct: 0.10, maxEnergy: 35 },
      desc: '+10% Power · +10% CDR · +35 Energy',
    },
    {
      id: 'mag_chrono_scepter',
      name: 'Chrono Scepter',
      category: 'magic',
      tier: 3,
      cost: 1220,
      color: '#c084fc',
      from: 'mag_arcane_shard',
      stats: { attackPct: 0.26, cdrPct: 0.24, energyRegen: 5, maxEnergy: 60 },
      passive: 'chrono_surge',
      desc: '+26% Power · +24% CDR · +5 EN/s · +60 Energy',
    },
    {
      id: 'mag_void_codex',
      name: 'Void Codex',
      category: 'magic',
      tier: 3,
      cost: 1380,
      color: '#d946ef',
      from: 'mag_arcane_shard',
      stats: { attackPct: 0.36, cdrPct: 0.16, lifestealPct: 0.08 },
      passive: 'void_burn',
      desc: '+36% Power · +16% CDR · +8% Spell Vamp · Burns enemies on hit',
    },

    // Defense / Tank
    {
      id: 'def_titan_plate',
      name: 'Titan Plate',
      category: 'defense',
      tier: 1,
      cost: 360,
      color: '#22ff88',
      from: null,
      stats: { maxHp: 170, defense: 10 },
      desc: '+170 Max HP · +10 Defense',
    },
    {
      id: 'def_aegis_citadel',
      name: 'Aegis Citadel',
      category: 'defense',
      tier: 3,
      cost: 1250,
      color: '#10b981',
      from: 'def_titan_plate',
      stats: { maxHp: 460, defense: 28 },
      passive: 'thorn_guard',
      desc: '+460 Max HP · +28 Defense · Reflects 12% hero damage back to attackers',
    },
    {
      id: 'def_immortal_mantle',
      name: 'Immortal Mantle',
      category: 'defense',
      tier: 3,
      cost: 1450,
      color: '#38bdf8',
      from: 'def_titan_plate',
      stats: { maxHp: 560, defense: 24, cdrPct: 0.10 },
      passive: 'lifeline_shield',
      desc: '+560 Max HP · +24 DEF · +10% CDR · Emergency 260 shield when HP <30%',
    },

    // Jungle / Utility
    {
      id: 'jg_hunters_blade',
      name: "Hunter's Blade",
      category: 'jungle',
      tier: 1,
      cost: 280,
      color: '#f97316',
      from: null,
      stats: { monsterDmgPct: 0.28, lifestealPct: 0.06 },
      desc: '+28% Monster DMG · +6% Lifesteal',
    },
    {
      id: 'jg_sovereign_fang',
      name: 'Sovereign Fang',
      category: 'jungle',
      tier: 3,
      cost: 1100,
      color: '#f59e0b',
      from: 'jg_hunters_blade',
      stats: { monsterDmgPct: 0.50, attackPct: 0.22, speed: 18, lifestealPct: 0.12 },
      passive: 'jungle_frenzy',
      desc: '+50% Monster DMG · +22% Power · +18 SPD · +12% Lifesteal',
    },
    {
      id: 'util_eclipse_edge',
      name: 'Eclipse Edge',
      category: 'attack',
      tier: 3,
      cost: 1320,
      color: '#00e5ff',
      from: 'atk_iron_edge',
      stats: { attackPct: 0.28, speed: 24, cdrPct: 0.12 },
      passive: 'frost_slow',
      desc: '+28% Attack Power · +24 SPD · +12% CDR · Attacks slow targets',
    },
  ];

  function getSpellById(id) {
    for (var i = 0; i < BATTLE_SPELLS.length; i += 1) {
      if (BATTLE_SPELLS[i].id === id) return BATTLE_SPELLS[i];
    }
    return BATTLE_SPELLS[0];
  }

  function getShopItemById(id) {
    for (var i = 0; i < SHOP_ITEMS.length; i += 1) {
      if (SHOP_ITEMS[i].id === id) return SHOP_ITEMS[i];
    }
    return null;
  }

  // Hero recommended MOBA shop builds for smart bot purchasing & shop hints
  var RECOMMENDED_BUILDS = {
    sovereign: ['boots_tempest', 'atk_crimson_cleaver', 'def_aegis_citadel', 'atk_royal_exec', 'util_eclipse_edge', 'def_immortal_mantle'],
    beta: ['boots_bastion', 'atk_crimson_cleaver', 'atk_royal_exec', 'def_aegis_citadel', 'def_immortal_mantle', 'util_eclipse_edge'],
    xeno: ['boots_tempest', 'mag_chrono_scepter', 'mag_void_codex', 'def_immortal_mantle', 'def_aegis_citadel', 'util_eclipse_edge'],
    jonathan: ['boots_tempest', 'atk_royal_exec', 'util_eclipse_edge', 'atk_crimson_cleaver', 'jg_sovereign_fang', 'def_immortal_mantle'],
    phantom: ['boots_tempest', 'atk_royal_exec', 'jg_sovereign_fang', 'atk_crimson_cleaver', 'util_eclipse_edge', 'def_immortal_mantle'],
    volt: ['boots_tempest', 'mag_chrono_scepter', 'mag_void_codex', 'util_eclipse_edge', 'def_immortal_mantle', 'atk_royal_exec'],
    glacius: ['boots_bastion', 'mag_chrono_scepter', 'def_immortal_mantle', 'mag_void_codex', 'def_aegis_citadel', 'util_eclipse_edge'],
    dreadroot: ['boots_bastion', 'jg_sovereign_fang', 'def_aegis_citadel', 'atk_crimson_cleaver', 'def_immortal_mantle', 'atk_royal_exec'],
    rage: ['boots_bastion', 'atk_crimson_cleaver', 'atk_royal_exec', 'jg_sovereign_fang', 'def_immortal_mantle', 'util_eclipse_edge'],
  };

  return {
    MAP_WIDTH: MAP_WIDTH,
    MAP_HEIGHT: MAP_HEIGHT,
    MAX_HERO_LEVEL: MAX_HERO_LEVEL,
    LEVEL_XP_TABLE: LEVEL_XP_TABLE,
    BASES: BASES,
    LANES: LANES,
    TURRETS: TURRETS,
    WALLS: WALLS,
    BUSHES: BUSHES,
    JUNGLE_CAMPS: JUNGLE_CAMPS,
    BATTLE_SPELLS: BATTLE_SPELLS,
    SHOP_ITEMS: SHOP_ITEMS,
    RECOMMENDED_BUILDS: RECOMMENDED_BUILDS,
    getSpellById: getSpellById,
    getShopItemById: getShopItemById,
  };
})();

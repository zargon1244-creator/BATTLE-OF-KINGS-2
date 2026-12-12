/**
 * BATTLE OF KINGS — Classic 5v5 MOBA Simulation Engine
 * Handles all 9 Heroes (including Rage Break Through), 12 Battle Spells, Level 1-15 Scaling,
 * Match-Only Shop & 6-Slot Items, Recall, Turret Aggro, Minion Waves, Jungle Camps, and Core Win/Loss.
 */
window.BOK = window.BOK || {};

window.BOK.MobaEngine = (function () {
  var Data = window.BOK.MobaData;
  var Map = window.BOK.MobaMap;
  var Entities = window.BOK.MobaEntities;
  var HEROES = window.BOK.HEROES;
  var Combat = window.BOK.Combat;
  var Audio = window.BOK.Audio;
  var StatusEffects = window.BOK.StatusEffects;
  var CustomizationData = window.BOK.CustomizationData;
  var VfxConfig = window.BOK.VfxConfig;
  var ParticleEngine = window.BOK.ParticleEngine;
  var ElementalVfx = window.BOK.ElementalVfx;
  var AnimSystem = window.BOK.AnimSystem;
  var EffectVisuals = window.BOK.EffectVisuals;
  var activeSettings = null;

  var state = null;
  var onMatchFinished = null;
  var onKillFeed = null;

  function clampAngleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function getHeroById(id) {
    return window.BOK.getHeroById(id);
  }

  function recomputeFighterStats(fighter) {
    var baseHp = 540 + (fighter.level - 1) * 48;
    var baseDef = 10 + (fighter.level - 1) * 1.6;
    var baseSpd = 218 + (fighter.level - 1) * 1.8;
    var baseEn = 100 + (fighter.level - 1) * 4;
    var baseEnRegen = 9.5;
    var atkMult = 1 + (fighter.level - 1) * 0.065;
    var cdrPct = 0;
    var lifestealPct = 0;
    var monsterDmgPct = 0;
    var executionerPct = 0;
    var passives = {};

    // Hero archetype minor baselines (preserved fair across both teams)
    if (fighter.hero.id === 'beta' || fighter.hero.id === 'rage' || fighter.hero.id === 'dreadroot') {
      baseHp += 60;
      baseDef += 3;
    } else if (fighter.hero.id === 'jonathan' || fighter.hero.id === 'volt' || fighter.hero.id === 'phantom') {
      baseSpd += 8;
    }

    var items = fighter.items || [];
    for (var i = 0; i < items.length; i += 1) {
      var item = Data.getShopItemById(items[i]);
      if (!item || !item.stats) continue;
      if (item.stats.maxHp) baseHp += item.stats.maxHp;
      if (item.stats.defense) baseDef += item.stats.defense;
      if (item.stats.speed) baseSpd += item.stats.speed;
      if (item.stats.attackPct) atkMult += item.stats.attackPct;
      if (item.stats.cdrPct) cdrPct += item.stats.cdrPct;
      if (item.stats.lifestealPct) lifestealPct += item.stats.lifestealPct;
      if (item.stats.monsterDmgPct) monsterDmgPct += item.stats.monsterDmgPct;
      if (item.stats.executionerPct) executionerPct += item.stats.executionerPct;
      if (item.stats.maxEnergy) baseEn += item.stats.maxEnergy;
      if (item.stats.energyRegen) baseEnRegen += item.stats.energyRegen;
      if (item.passive) passives[item.passive] = true;
    }

    var oldMax = fighter.maxHp || baseHp;
    fighter.maxHp = Math.round(baseHp);
    if (fighter.maxHp > oldMax && fighter.alive) {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + (fighter.maxHp - oldMax));
    } else {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp);
    }

    fighter.defense = Math.round(baseDef);
    fighter.speed = Math.round(baseSpd);
    fighter.maxEnergy = Math.round(baseEn);
    fighter.energy = Math.min(fighter.maxEnergy, fighter.energy);
    fighter.energyRegen = baseEnRegen;
    fighter.itemPassives = passives;
    fighter.customStats = {
      attackMult: atkMult,
      cdrPct: Math.min(0.42, cdrPct),
      lifestealPct: lifestealPct,
      monsterDmgPct: monsterDmgPct,
      executionerPct: executionerPct,
    };
  }

  function createMobaFighter(opts) {
    var hero = getHeroById(opts.heroId);
    var spawn = Map.findTeamSpawn(opts.team, opts.slotIndex);
    var spellDef = Data.getSpellById(opts.spellId || 'vital_surge');

    var fighter = {
      id: opts.id,
      name: opts.name,
      hero: hero,
      team: opts.team,
      lane: opts.lane || 'mid',
      slotIndex: opts.slotIndex || 0,
      isPlayer: Boolean(opts.isPlayer),
      isHero: true,
      x: spawn.x,
      y: spawn.y,
      spawnX: spawn.x,
      spawnY: spawn.y,
      radius: 22,
      angle: opts.team === 'blue' ? -Math.PI * 0.25 : Math.PI * 0.75,
      hp: 540,
      maxHp: 540,
      defense: 10,
      speed: 218,
      energy: 100,
      maxEnergy: 100,
      energyRegen: 9.5,
      level: 1,
      xp: 0,
      xpToNext: Data.LEVEL_XP_TABLE[1],
      skillPoints: 1,
      skillRanks: { attack: 1, Q: 1, E: 1, R: 1, F: 1, T: 1, Space: 1 },
      cooldowns: { attack: 0, Q: 0, E: 0, R: 0, F: 0, T: 0, Space: 0 },
      battleSpellId: spellDef.id,
      battleSpellCd: 0,
      matchGold: 500,
      items: [],
      itemPassives: {},
      customStats: { attackMult: 1, cdrPct: 0, lifestealPct: 0, monsterDmgPct: 0, executionerPct: 0 },
      cosmetics: opts.cosmetics || null,

      // Match stats
      kills: 0,
      deaths: 0,
      assists: 0,
      creepScore: 0,
      damageDealt: 0,
      alive: true,
      respawnTimer: 0,

      // Hero unique resources
      swordCharge: 0,
      emperorMeter: 0,
      emperorForm: false,
      emperorTimer: 0,
      emperorAttackCount: 0,
      unleashImmunityTimer: 0,
      storedPreventedDamage: 0,
      afterimageTimer: 0,
      ammo: hero.maxAmmo || 12,
      maxAmmo: hero.maxAmmo || 12,
      reloadTimer: 0,
      hawkEyeHits: 0,
      rapidDrawCharging: 0,
      rapidDrawQueued: false,
      rapidDrawAngle: 0,
      rapidDrawDamageMult: 1,
      rapidDrawBurstLeft: 0,
      rapidDrawBurstTick: 0,
      dodgeTimer: 0,
      dodgeAngle: 0,
      evadeTimer: 0,
      ccImmuneTimer: 0,
      chillTimer: 0,
      freezeTimer: 0,
      rootSnareTimer: 0,
      markedTimer: 0,
      stunTimer: 0,
      speedStacks: 0,
      speedStackTimer: 0,
      selfRootTimer: 0,
      soulStealChannelTimer: 0,
      soulStealStunIds: [],
      soulStealDamage: 170,
      corruptedLook: null,
      shadowEnergy: 100,
      maxShadowEnergy: 100,
      stealthTimer: 0,
      electricCharge: 100,
      maxElectricCharge: 100,
      natureEnergy: 100,
      maxNatureEnergy: 100,
      minions: [],
      beasts: [],
      clones: [],
      rageForm: 1,
      rageFormTimer: 0,
      divineBlessingTimer: 0,
      divineExecutionCharging: null,

      // MOBA combat states
      statuses: [],
      effects: [],
      shieldHp: 0,
      shield: 0,
      shieldTimer: 0,
      deathAnimTimer: 0,
      _prevX: spawn.x,
      _prevY: spawn.y,
      recallTimer: 0,
      recallTotal: 0,
      recallFast: false,
      revealedTimer: 0,
      untargetableTimer: 0,
      towerAggroTimer: 0,
      towerAggroTargetTeam: null,
      lifelineCd: 0,
      speedBoostTimer: 0,
      damageBuffTimer: 0,
      regenAuraTimer: 0,
      frenzyTimer: 0,
      hitFlash: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      dashIgnoreWalls: false,
      recentAttackers: {},
      lastDamagedById: null,
      lastDamagedTime: 0,
      aiTimer: 0,
      aiState: 'lane',
      swingAnimTimer: 0,
      swingAnimAngle: 0,
      swingAnimColor: hero.color,
    };

    if (StatusEffects && StatusEffects.initTarget) {
      StatusEffects.initTarget(fighter);
    }
    if (AnimSystem && AnimSystem.ensureAnimState) {
      AnimSystem.ensureAnimState(fighter);
    }
    if (hero.id === 'xeno') {
      initXenoMinions(fighter);
    }
    recomputeFighterStats(fighter);
    fighter.hp = fighter.maxHp;
    return fighter;
  }

  function addFloatingText(x, y, text, color, scale) {
    if (!state) return;
    if (state.floatingTexts.length > 48) state.floatingTexts.shift();
    state.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y - 24,
      text: text,
      color: color || '#ffffff',
      scale: scale || 1,
      ttl: 0.9,
      maxTtl: 0.9,
    });
  }

  function spawnParticle(x, y, vx, vy, radius, color, ttl) {
    if (!state) return;
    if (state.particles.length > 260) state.particles.shift();
    state.particles.push({
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      radius: radius,
      color: color,
      ttl: ttl,
      maxTtl: ttl,
    });
  }

  function pushEffect(ef) {
    if (!state || !ef) return;
    var ttl = typeof ef.ttl === 'number' ? ef.ttl : typeof ef.life === 'number' ? ef.life : 0.35;
    var maxTtl = typeof ef.maxTtl === 'number' ? ef.maxTtl : typeof ef.maxLife === 'number' ? ef.maxLife : ttl;
    ef.type = ef.type || ef.kind || 'ring';
    ef.ttl = ttl;
    ef.maxTtl = maxTtl;
    state.effects.push(ef);
  }

  function spawnRingEffect(x, y, maxRadius, color, ttl) {
    pushEffect({
      type: 'ring',
      x: x,
      y: y,
      radius: 10,
      maxRadius: maxRadius,
      color: color,
      ttl: ttl || 0.4,
      maxTtl: ttl || 0.4,
    });
  }

  function grantGold(fighter, amount, showFloat) {
    if (!fighter || !fighter.isHero || amount <= 0) return;
    fighter.matchGold += Math.round(amount);
    if (showFloat && fighter.isPlayer) {
      addFloatingText(fighter.x, fighter.y - 14, '+' + Math.round(amount) + 'g', '#facc15', 0.92);
    }
  }

  function grantXp(fighter, amount) {
    if (!fighter || !fighter.isHero || fighter.level >= Data.MAX_HERO_LEVEL || amount <= 0) return;
    fighter.xp += amount;
    while (fighter.level < Data.MAX_HERO_LEVEL && fighter.xp >= fighter.xpToNext) {
      fighter.xp -= fighter.xpToNext;
      fighter.level += 1;
      fighter.skillPoints += 1;
      fighter.xpToNext = Data.LEVEL_XP_TABLE[fighter.level] || 1400;
      recomputeFighterStats(fighter);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 90);
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 35);
      spawnRingEffect(fighter.x, fighter.y, 74, '#facc15', 0.55);
      addFloatingText(fighter.x, fighter.y - 34, 'LEVEL ' + fighter.level + '!', '#facc15', 1.15);
      if (AnimSystem && AnimSystem.triggerEventAnimation) {
        AnimSystem.triggerEventAnimation(fighter, 'levelup', 0.8);
      }
      if (ElementalVfx && ElementalVfx.emitLevelUpBurst) {
        ElementalVfx.emitLevelUpBurst(fighter.x, fighter.y, fighter.hero ? fighter.hero.color : '#facc15');
      }
      if (fighter.isPlayer && Audio) Audio.playSfx('levelup');
    }
    if (fighter.level >= Data.MAX_HERO_LEVEL) {
      fighter.xp = 0;
    }
  }

  function upgradeSkill(fighter, slot) {
    if (!fighter || !fighter.alive) return false;
    if ((fighter.skillPoints || 0) <= 0) return false;
    var ab = fighter.hero.abilities[slot];
    if (!ab) return false;
    var unlockLv = ab.unlockLevel || 1;
    if (fighter.level < unlockLv) return false;
    var curRank = fighter.skillRanks[slot] || 1;
    var maxRank = ab.maxRank || (slot === 'Space' ? 3 : 5);
    if (curRank >= maxRank) return false;

    fighter.skillRanks[slot] = curRank + 1;
    fighter.skillPoints -= 1;
    if (fighter.isPlayer && Audio) Audio.playSfx('ui');
    addFloatingText(fighter.x, fighter.y - 26, ab.name + ' Lv.' + fighter.skillRanks[slot], '#00e5ff', 0.9);
    return true;
  }

  function getBuyUpgradeCost(fighter, itemId) {
    var item = Data.getShopItemById(itemId);
    if (!item) return null;
    if (item.from) {
      var fromIdx = fighter.items.indexOf(item.from);
      if (fromIdx !== -1) {
        var baseItem = Data.getShopItemById(item.from);
        return {
          cost: Math.max(0, item.cost - (baseItem ? baseItem.cost : 0)),
          replaceIndex: fromIdx,
        };
      }
    }
    if (fighter.items.length >= 6) return null;
    return { cost: item.cost, replaceIndex: -1 };
  }

  function buyShopItem(fighter, itemId) {
    if (!fighter) return { ok: false, reason: 'Invalid hero.' };
    var item = Data.getShopItemById(itemId);
    if (!item) return { ok: false, reason: 'Item not found.' };
    var plan = getBuyUpgradeCost(fighter, itemId);
    if (!plan) return { ok: false, reason: 'Inventory full (6/6 slots).' };
    if (fighter.matchGold < plan.cost) {
      return { ok: false, reason: 'Need ' + plan.cost + ' gold.' };
    }

    fighter.matchGold -= plan.cost;
    if (plan.replaceIndex >= 0) {
      fighter.items[plan.replaceIndex] = item.id;
    } else {
      fighter.items.push(item.id);
    }
    recomputeFighterStats(fighter);
    if (fighter.isPlayer && Audio) Audio.playSfx('unlock');
    return { ok: true, item: item };
  }

  function sellShopItem(fighter, slotIndex) {
    if (!fighter || !fighter.items || slotIndex < 0 || slotIndex >= fighter.items.length) {
      return { ok: false };
    }
    var item = Data.getShopItemById(fighter.items[slotIndex]);
    var refund = item ? Math.round(item.cost * 0.7) : 100;
    fighter.items.splice(slotIndex, 1);
    fighter.matchGold += refund;
    recomputeFighterStats(fighter);
    if (fighter.isPlayer && Audio) Audio.playSfx('ui');
    return { ok: true, refund: refund };
  }

  function cancelRecall(fighter) {
    if (!fighter) return;
    fighter.recallTimer = 0;
    fighter.recallTotal = 0;
    fighter.recallFast = false;
  }

  function isStunned(fighter) {
    if (!fighter) return false;
    if (StatusEffects && StatusEffects.getModifiers) {
      if (StatusEffects.getModifiers(fighter).isStunned) return true;
    }
    return Boolean((fighter.stunTimer || 0) > 0);
  }

  function isFrozen(fighter) {
    if (!fighter) return false;
    if (StatusEffects && StatusEffects.getModifiers) {
      if (StatusEffects.getModifiers(fighter).isFrozen) return true;
    }
    return Boolean((fighter.freezeTimer || 0) > 0);
  }

  function isStunnedOrFrozen(fighter) {
    return isStunned(fighter) || isFrozen(fighter);
  }

  function isMovementBlocked(fighter) {
    if (!fighter) return false;
    var isRageCcImmune = fighter.hero && fighter.hero.id === 'rage' && fighter.rageForm >= 4;
    if (!isRageCcImmune) {
      if (
        (fighter.stunTimer || 0) > 0 ||
        (fighter.freezeTimer || 0) > 0 ||
        (fighter.rootSnareTimer || 0) > 0 ||
        (fighter.selfRootTimer || 0) > 0 ||
        (fighter.afterimageTimer || 0) > 0
      ) {
        return true;
      }
      if (StatusEffects && StatusEffects.getModifiers) {
        return !StatusEffects.getModifiers(fighter).canMove;
      }
    }
    return false;
  }

  function getEffectPotency(fighter, effectId) {
    if (!fighter) return 0;
    if (StatusEffects && StatusEffects.getEffect) {
      var ef = StatusEffects.getEffect(fighter, effectId);
      if (!ef || !(ef.remaining > 0)) return 0;
      if (typeof ef.potency === 'number' && ef.potency > 0) return ef.potency;
      var def = StatusEffects.getDef ? StatusEffects.getDef(effectId) : null;
      return (def && def.defaultPotency) || 0;
    }
    return 0;
  }

  function startRecall(fighter, fastMode) {
    if (!fighter || !fighter.alive) return false;
    if (isStunnedOrFrozen(fighter)) {
      return false;
    }
    if (fighter.recallTimer > 0) return false;
    fighter.recallTotal = fastMode ? 1.6 : 4.0;
    fighter.recallTimer = fighter.recallTotal;
    fighter.recallFast = Boolean(fastMode);
    addFloatingText(fighter.x, fighter.y - 26, fastMode ? 'HOMECOMING' : 'RECALLING...', '#00e5ff', 0.9);
    return true;
  }

  function applySkillRankMult(fighter, slot) {
    var r = (fighter && fighter.skillRanks && fighter.skillRanks[slot]) || 1;
    return 1 + (r - 1) * 0.14;
  }

  function applyEffectiveCooldown(fighter, slot, baseCd) {
    var cdr = (fighter.customStats && fighter.customStats.cdrPct) || 0;
    if (fighter.frenzyTimer > 0) cdr = Math.min(0.55, cdr + 0.35);
    cdr = Math.min(0.55, cdr + getEffectPotency(fighter, 'cooldown_boost'));
    fighter.cooldowns[slot] = Math.max(0.05, baseCd * (1 - cdr));
  }

  function pushStatus(target, effectId, duration, potency, source) {
    if (!target || !target.alive) return;
    if (target.isStructure) return;
    var isCc = effectId === 'stun' || effectId === 'freeze' || effectId === 'root' || effectId === 'slow';
    if (isCc && target.isHero) {
      if ((target.ccImmuneTimer || 0) > 0 || (target.evadeTimer || 0) > 0) return;
      if (target.hero && target.hero.id === 'rage' && target.rageForm >= 4) return;
    }
    if (StatusEffects && StatusEffects.apply) {
      var opts = {
        duration: typeof duration === 'number' && Number.isFinite(duration) ? duration : 2.0,
        sourceId: source && source.id ? source.id : null,
      };
      if (typeof potency === 'number' && Number.isFinite(potency)) {
        opts.potency = potency;
      }
      StatusEffects.apply(target, effectId, opts);
    } else if (effectId === 'stun') {
      target.stunTimer = Math.max(target.stunTimer || 0, duration || 1.0);
    } else if (effectId === 'freeze') {
      target.freezeTimer = Math.max(target.freezeTimer || 0, duration || 1.0);
    } else if (effectId === 'root') {
      target.rootSnareTimer = Math.max(target.rootSnareTimer || 0, duration || 1.0);
    } else if (effectId === 'mark') {
      target.markedTimer = Math.max(target.markedTimer || 0, duration || 5.0);
    }
  }

  function applyStunToUnit(target, duration, source) {
    if (!target || !target.alive || target.isStructure) return;
    pushStatus(target, 'stun', duration, 1, source);
  }

  function applyKnockbackToUnit(attacker, target, force) {
    if (!target || !target.alive || target.isStructure || !force) return;
    var rageCcImmune = target.hero && target.hero.id === 'rage' && target.rageForm >= 4;
    if ((target.ccImmuneTimer || 0) > 0 || (target.evadeTimer || 0) > 0 || rageCcImmune) return;
    var dx = target.x - attacker.x;
    var dy = target.y - attacker.y;
    var dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      var kAmt = force * 0.16;
      target.x += (dx / dist) * kAmt;
      target.y += (dy / dist) * kAmt;
      Map.resolveCollision(target, target.radius, state.turrets, state.cores);
      if (AnimSystem && AnimSystem.triggerKnockback) {
        AnimSystem.triggerKnockback(target, Math.atan2(dy, dx), 0.22);
      }
    }
  }

  function applyPullToUnit(attacker, target, pullDist) {
    if (!target || !target.alive || target.isStructure || !pullDist) return;
    var rageCcImmune = target.hero && target.hero.id === 'rage' && target.rageForm >= 4;
    var ignoreImm = attacker && attacker.hero && attacker.hero.id === 'rage' && attacker.rageForm >= 5;
    if (
      !ignoreImm &&
      ((target.ccImmuneTimer || 0) > 0 ||
        (target.evadeTimer || 0) > 0 ||
        rageCcImmune ||
        (StatusEffects && StatusEffects.has && StatusEffects.has(target, 'immunity')))
    ) {
      return;
    }
    var dx = attacker.x - target.x;
    var dy = attacker.y - target.y;
    var dist = Math.hypot(dx, dy);
    if (dist > 1) {
      var moveDist = Math.min(pullDist, Math.max(0, dist - ((attacker.radius || 22) + (target.radius || 18) + 15)));
      target.x += (dx / dist) * moveDist;
      target.y += (dy / dist) * moveDist;
      Map.resolveCollision(target, target.radius, state.turrets, state.cores);
    }
  }

  function initXenoMinions(xeno) {
    xeno.minions = [];
    for (var i = 0; i < 5; i += 1) {
      var angle = (i / 5) * Math.PI * 2;
      xeno.minions.push({
        index: i,
        x: xeno.x + Math.cos(angle) * 65,
        y: xeno.y + Math.sin(angle) * 65,
        radius: 11,
        hp: 80,
        maxHp: 80,
        alive: true,
        respawnTimer: 0,
        attackCooldown: 0,
        buffTimer: 0,
        hitFlashTimer: 0,
        commandTarget: null,
      });
    }
  }

  function applyXenoMinionDamage(minion, rawDamage) {
    if (!minion || !minion.alive) return;
    var dmg = Math.max(1, Math.round(rawDamage - 3));
    minion.hp -= dmg;
    minion.hitFlashTimer = 0.12;
    if (minion.hp <= 0) {
      minion.hp = 0;
      minion.alive = false;
      minion.respawnTimer = 6.0;
      pushEffect({
        type: 'ring',
        x: minion.x,
        y: minion.y,
        maxRadius: 34,
        color: '#a855f7',
        ttl: 0.3,
        maxTtl: 0.3,
      });
    }
  }

  function onSuccessfulHeroHit(attacker, target, isBasicAttack) {
    if (!attacker || !attacker.isHero || !target || !target.isHero || attacker.id === target.id || attacker.team === target.team) {
      return;
    }

    // Swordmaster Battle Instinct
    if (attacker.hero.id === 'sovereign' && isBasicAttack) {
      attacker.speedStacks = Math.min(3, (attacker.speedStacks || 0) + 1);
      attacker.speedStackTimer = 2.0;
    }

    // Beta Sword Charge & Emperor Meter
    if (attacker.hero.id === 'beta') {
      attacker.swordCharge = Math.min(100, (attacker.swordCharge || 0) + 8);
      if (!attacker.emperorForm) {
        attacker.emperorMeter = Math.min(100, (attacker.emperorMeter || 0) + 10);
        if (attacker.emperorMeter >= 100) {
          attacker.emperorForm = true;
          attacker.emperorAttackCount = 0;
          addFloatingText(attacker.x, attacker.y - 24, 'EMPEROR FORM', '#ff2244', 1.05);
          pushEffect({
            type: 'ring',
            x: attacker.x,
            y: attacker.y,
            maxRadius: 110,
            color: '#ff2244',
            ttl: 0.5,
            maxTtl: 0.5,
          });
          if (AnimSystem && AnimSystem.triggerEventAnim) AnimSystem.triggerEventAnim(attacker, 'transform', 0.65);
          if (ElementalVfx && ElementalVfx.emitExplosion) ElementalVfx.emitExplosion(attacker.x, attacker.y, '#ff2244', 95, activeSettings);
        }
      }
    }

    // Jonathan Hawk Eye (every 5 hero hits restores 25% missing health)
    if (attacker.hero.id === 'jonathan') {
      attacker.hawkEyeHits = (attacker.hawkEyeHits || 0) + 1;
      if (attacker.hawkEyeHits >= 5) {
        attacker.hawkEyeHits = 0;
        var missing = Math.max(0, attacker.maxHp - attacker.hp);
        var heal = Math.round(missing * 0.25);
        pushEffect({
          type: 'hawk_reticle',
          x: attacker.x,
          y: attacker.y,
          maxRadius: 38,
          color: '#facc15',
          ttl: 0.45,
          maxTtl: 0.45,
        });
        if (heal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
          addFloatingText(attacker.x, attacker.y - 24, '+' + heal + ' HP', '#22ff88', 1.0);
        }
      }
    }
  }

  function triggerBetaDeadlock(beta) {
    if (!state || !beta) return;
    beta.emperorForm = false;
    beta.emperorMeter = 0;
    if (beta.isPlayer && Audio) Audio.playSfx('special');
    addFloatingText(beta.x, beta.y - 26, 'DEADLOCK!', '#ff2244', 1.2);
    pushEffect({
      type: 'crystal_pillar',
      x: beta.x + Math.cos(beta.angle) * 140,
      y: beta.y + Math.sin(beta.angle) * 140,
      maxRadius: 120,
      color: '#ff2244',
      beam: true,
      ttl: 0.6,
      maxTtl: 0.6,
    });
    performConeSlash(beta, beta.angle, 420, 1.35 * 0.5, 300, 'Deadlock', {
      color: '#ef4444',
      visualArc: 1.35,
    });
  }

  function getEnemyUnits(team, opts) {
    var options = opts || {};
    var out = [];
    for (var f = 0; f < state.fighters.length; f += 1) {
      var h = state.fighters[f];
      if (h.alive && h.team !== team) out.push(h);
    }
    if (options.includeJungle) {
      for (var j = 0; j < state.jungleCamps.length; j += 1) {
        if (state.jungleCamps[j].alive) out.push(state.jungleCamps[j]);
      }
    }
    if (options.includeMinions) {
      for (var m = 0; m < state.minions.length; m += 1) {
        var min = state.minions[m];
        if (min.alive && min.team !== team) out.push(min);
      }
    }
    if (options.includeStructures) {
      for (var t = 0; t < state.turrets.length; t += 1) {
        var tur = state.turrets[t];
        if (tur.alive && tur.team !== team && Entities.isTurretVulnerable(tur, state.turrets)) {
          out.push(tur);
        }
      }
      for (var c = 0; c < state.cores.length; c += 1) {
        var core = state.cores[c];
        if (core.alive && core.team !== team && Entities.isCoreVulnerable(core, state.turrets)) {
          out.push(core);
        }
      }
    }
    return out;
  }

  function findBestTargetAngle(fighter, maxRange, includeJungle, includeStructures) {
    var list = getEnemyUnits(fighter.team, {
      includeJungle: includeJungle,
      includeMinions: includeStructures,
      includeStructures: includeStructures,
    });
    var bestAngle = null;
    var bestScore = Infinity;
    for (var i = 0; i < list.length; i += 1) {
      var u = list[i];
      if (u.isHero && !Map.canObserverSeeTarget(fighter.team, u, state.fighters, state.turrets, state.minions, state.revealZones)) {
        continue;
      }
      var d = Math.hypot(u.x - fighter.x, u.y - fighter.y) - (u.radius || 18);
      if (d > (maxRange || 460)) continue;
      var bias = u.isHero ? 0 : u.isJungleMonster ? 40 : 80;
      if (d + bias < bestScore) {
        bestScore = d + bias;
        bestAngle = Math.atan2(u.y - fighter.y, u.x - fighter.x);
      }
    }
    return bestAngle;
  }

  function applyDamageToEntity(target, rawDmg, attacker, abilityName, opts) {
    if (!state || !target || !target.alive || state.matchOver) return 0;
    var options = opts || {};

    // Structure tier invulnerability
    if (target.isStructure) {
      if (target.isCore && !Entities.isCoreVulnerable(target, state.turrets)) {
        return 0;
      }
      if (!target.isCore && !Entities.isTurretVulnerable(target, state.turrets)) {
        return 0;
      }
    }

    // Rage Immortal Form V & Last Bullet bypass invulnerability/dodge/beta immunity
    var isRageImmortal = attacker && attacker.isHero && attacker.hero.id === 'rage' && attacker.rageForm >= 5;
    var bypass = Boolean(options.trueDamage) || Boolean(options.bypassImmunity) || Boolean(options.ignoreImmunity) || isRageImmortal;
    var bypassDodge = bypass || Boolean(options.ignoreDodge);
    var bypassBeta = bypass || Boolean(options.ignoreBetaImmunity);

    if (!bypass) {
      if (target.untargetableTimer > 0) return 0;
      if (StatusEffects && StatusEffects.has && StatusEffects.has(target, 'immunity')) {
        if (target.isHero) addFloatingText(target.x, target.y - 14, 'IMMUNE', '#c084fc', 0.9);
        return 0;
      }
    }
    if (!bypassDodge && target.dodgeTimer > 0) {
      addFloatingText(target.x, target.y - 14, 'DODGED', '#00e5ff', 0.95);
      return 0;
    }
    if (!bypassBeta && target.unleashImmunityTimer > 0) {
      var prevented = Math.max(1, Math.round(rawDmg));
      target.storedPreventedDamage = (target.storedPreventedDamage || 0) + prevented;
      addFloatingText(target.x, target.y - 14, 'STORED +' + prevented, '#facc15', 0.95);
      return 0;
    }

    var dmg = rawDmg;

    // Attacker stats/buffs (Beta Emperor & Rage Break Through multipliers are applied per-ability for Arena parity)
    if (attacker && attacker.isHero) {
      if (!options.trueDamage && attacker.customStats) {
        dmg *= attacker.customStats.attackMult || 1;
        if (target.isJungleMonster && attacker.customStats.monsterDmgPct > 0) {
          dmg *= 1 + attacker.customStats.monsterDmgPct;
        }
        if (attacker.customStats.executionerPct > 0 && target.hp / target.maxHp <= 0.4) {
          dmg *= 1 + attacker.customStats.executionerPct;
        }
      }
      if (attacker.damageBuffTimer > 0) dmg *= 1.25;
      if (attacker.frenzyTimer > 0) dmg *= 1.3;
      var atkUp = getEffectPotency(attacker, 'damage_up');
      var weaken = getEffectPotency(attacker, 'weaken');
      dmg *= Math.max(0.4, 1 + atkUp - weaken);
    }

    // Target incoming damage modifiers
    var ignoreDefense = Boolean(options.trueDamage) || Boolean(options.ignoreDefense);
    if (target.isHero) {
      var markAmp = getEffectPotency(target, 'mark');
      if (markAmp > 0) {
        dmg *= 1 + markAmp;
        ignoreDefense = true;
      } else if (target.markedTimer > 0) {
        dmg *= 1.25;
        ignoreDefense = true;
      }
      var defUp = getEffectPotency(target, 'defense_up');
      if (defUp > 0 && !bypass) dmg *= Math.max(0.45, 1 - defUp);
    }

    if (!ignoreDefense) {
      var def = target.defense || 0;
      if (target.isHero) {
        var defBreak = getEffectPotency(target, 'defense_break');
        def = Math.max(0, def * (1 - defBreak));
      }
      dmg = Math.max(4, dmg * (100 / (100 + def * 1.4)));
    }

    // Backdoor protection if attacking enemy tower/core without allied minions nearby (slight mitigation, still killable late)
    if (target.isStructure && attacker && attacker.team) {
      var hasMinionTank = false;
      for (var mn = 0; mn < state.minions.length; mn += 1) {
        var min = state.minions[mn];
        if (min.alive && min.team === attacker.team && Math.hypot(min.x - target.x, min.y - target.y) <= target.range + 60) {
          hasMinionTank = true;
          break;
        }
      }
      if (!hasMinionTank) {
        dmg *= 0.55;
      }
    }

    dmg = Math.round(Math.max(1, dmg));

    // Item passives on hit (heroes & monsters)
    if (attacker && attacker.isHero && !target.isStructure && !options.isDot) {
      var pass = attacker.itemPassives || {};
      if (pass.cleaver_bleed) pushStatus(target, 'bleed', 3.5, 10, attacker);
      if (pass.void_burn) pushStatus(target, 'burn', 3.0, 12, attacker);
      if (pass.frost_slow) pushStatus(target, 'slow', 1.8, 0.25, attacker);
    }

    // Hero vs Hero turret aggro trigger: if attacker damages an enemy hero inside an enemy turret's range
    if (attacker && attacker.isHero && target.isHero && attacker.team !== target.team) {
      for (var t = 0; t < state.turrets.length; t += 1) {
        var tur = state.turrets[t];
        if (tur.alive && tur.team === target.team && Math.hypot(attacker.x - tur.x, attacker.y - tur.y) <= tur.range) {
          attacker.towerAggroTimer = 2.6;
          attacker.towerAggroTargetTeam = target.team;
          break;
        }
      }
    }

    // Recall cancel on hero damage
    if (target.isHero && target.recallTimer > 0 && dmg > 0) {
      cancelRecall(target);
      addFloatingText(target.x, target.y - 26, 'RECALL BROKEN', '#ef4444', 0.85);
    }

    // Jungle aggro
    if (target.isJungleMonster && attacker && attacker.isHero) {
      target.aggroTargetId = attacker.id;
      target.aggroTimer = 6.0;
      target.returningHome = false;
      target.lastHitById = attacker.id;
    }

    // Absorb with shield first (unless Rage Immortal / True Bypass)
    var remaining = dmg;
    if (!bypass && target.shield > 0) {
      var absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    if (!bypass && remaining > 0 && target.shieldHp > 0 && StatusEffects && StatusEffects.absorbDamage) {
      var resAbsorb = StatusEffects.absorbDamage(target, remaining);
      remaining = resAbsorb.remainingDamage;
    }

    // Lifeline emergency shield passive
    if (
      target.isHero &&
      remaining > 0 &&
      target.itemPassives &&
      target.itemPassives.lifeline_shield &&
      target.lifelineCd <= 0 &&
      (target.hp - remaining) / target.maxHp < 0.3 &&
      target.hp - remaining > 0
    ) {
      target.lifelineCd = 45;
      target.shield += 260;
      target.shieldTimer = 4.0;
      spawnRingEffect(target.x, target.y, 44, '#38bdf8', 0.4);
      addFloatingText(target.x, target.y - 24, 'LIFELINE +260', '#38bdf8', 0.9);
    }

    var actualRemoved = Math.min(target.hp, remaining);
    target.hp = Math.max(0, target.hp - remaining);
    target.hitFlash = 0.14;

    if (AnimSystem && AnimSystem.triggerHitReaction) {
      var kAngle = attacker ? Math.atan2(target.y - attacker.y, target.x - attacker.x) : 0;
      AnimSystem.triggerHitReaction(target, kAngle, Math.min(18, 5 + dmg * 0.05));
    }
    if (ElementalVfx && ElementalVfx.emitImpact) {
      var hitColor = options.trueDamage ? '#facc15' : (attacker && attacker.hero ? attacker.hero.color : '#38bdf8');
      ElementalVfx.emitImpact(target.x, target.y, hitColor, options.trueDamage ? 1.4 : 1.0);
    }

    if (attacker && attacker.isHero) {
      attacker.damageDealt += dmg;
      if (!options.isDot) {
        onSuccessfulHeroHit(attacker, target, Boolean(options.isBasicAttack));
      }
      // Lifesteal (item + frenzy + Rage Divine Blessing +35%..+45%)
      var ls = (attacker.customStats && attacker.customStats.lifestealPct) || 0;
      if (attacker.frenzyTimer > 0) ls += 0.15;
      if (ls > 0 && !target.isStructure && attacker.hp < attacker.maxHp && actualRemoved > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + actualRemoved * ls);
      }
      if (
        !options.isDot &&
        attacker.hero.id === 'rage' &&
        attacker.divineBlessingTimer > 0 &&
        !target.isStructure &&
        actualRemoved > 0 &&
        attacker.hp < attacker.maxHp
      ) {
        var rageLs = 0.35 + (attacker.rageForm >= 3 ? 0.10 : attacker.rageForm >= 2 ? 0.05 : 0);
        var blessingHeal = Math.round(actualRemoved * rageLs);
        if (blessingHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + blessingHeal);
          addFloatingText(attacker.x, attacker.y - 16, '+' + blessingHeal + ' HP', '#22ff88', 0.9);
        }
      }

      // Thorn Guard reflect
      if (target.isHero && target.itemPassives && target.itemPassives.thorn_guard && !options.isReflect) {
        var reflect = Math.round(dmg * 0.12);
        if (reflect >= 4) {
          attacker.hp = Math.max(1, attacker.hp - reflect);
        }
      }
    }

    if (target.isHero && attacker && attacker.isHero && attacker.team !== target.team) {
      target.recentAttackers[attacker.id] = state.elapsedSec;
      target.lastDamagedById = attacker.id;
      target.lastDamagedTime = state.elapsedSec;
    }

    // Damage numbers
    if (!options.isDot && (attacker && attacker.isPlayer || target.isPlayer)) {
      addFloatingText(
        target.x,
        target.y,
        (options.trueDamage ? '★' : '-') + dmg,
        options.trueDamage ? '#facc15' : target.isPlayer ? '#ff2e93' : '#f8fafc',
        options.trueDamage ? 1.1 : 0.95
      );
    }

    if (target.hp <= 0) {
      handleEntityElimination(target, attacker, abilityName, options);
    }

    return dmg;
  }

  function handleEntityElimination(victim, killer, abilityName, opts) {
    if (!victim || !victim.alive) return;
    victim.alive = false;
    victim.hp = 0;
    var options = opts || {};

    // 1. Enemy Hero Eliminated
    if (victim.isHero) {
      victim.deaths += 1;
      victim.statuses = [];
      if (StatusEffects && StatusEffects.clearAll) {
        StatusEffects.clearAll(victim);
      }
      victim.stealthTimer = 0;
      victim.untargetableTimer = 0;
      victim.revealedTimer = 0;
      victim.dashTimer = 0;
      victim.dashVx = 0;
      victim.dashVy = 0;
      victim.shield = 0;
      victim.shieldTimer = 0;
      victim.emperorForm = false;
      victim.emperorTimer = 0;
      victim.emperorMeter = 0;
      victim.emperorAttackCount = 0;
      victim.unleashImmunityTimer = 0;
      victim.storedPreventedDamage = 0;
      victim.afterimageTimer = 0;
      victim.speedStacks = 0;
      victim.speedStackTimer = 0;
      victim.selfRootTimer = 0;
      victim.soulStealChannelTimer = 0;
      victim.corruptedLook = null;
      victim.dodgeTimer = 0;
      victim.evadeTimer = 0;
      victim.ccImmuneTimer = 0;
      victim.chillTimer = 0;
      victim.freezeTimer = 0;
      victim.rootSnareTimer = 0;
      victim.markedTimer = 0;
      victim.stunTimer = 0;
      victim.rapidDrawCharging = 0;
      victim.rapidDrawQueued = false;
      victim.rapidDrawBurstLeft = 0;
      victim.rageForm = 1;
      victim.rageFormTimer = 0;
      victim.divineBlessingTimer = 0;
      victim.divineExecutionCharging = null;
      victim.deathAnimTimer = 0.52;
      cancelRecall(victim);
      victim.respawnTimer = Math.min(24, 5.5 + victim.level * 1.15 + state.elapsedSec / 65);
      spawnRingEffect(victim.x, victim.y, 70, '#ff2e93', 0.55);
      if (AnimSystem && AnimSystem.triggerDeathAnimation) {
        AnimSystem.triggerDeathAnimation(victim, 0.52);
      }
      if (ElementalVfx && ElementalVfx.emitHeroDeathVfx) {
        ElementalVfx.emitHeroDeathVfx(victim.x, victim.y, victim.hero ? victim.hero.color : '#ff2e93');
      }

      var creditKiller = killer && killer.isHero ? killer : null;
      if (!creditKiller && victim.lastDamagedById && state.elapsedSec - victim.lastDamagedTime < 8) {
        for (var fk = 0; fk < state.fighters.length; fk += 1) {
          if (state.fighters[fk].id === victim.lastDamagedById) {
            creditKiller = state.fighters[fk];
            break;
          }
        }
      }

      if (creditKiller && creditKiller.team !== victim.team) {
        creditKiller.kills += 1;
        state.teamKills[creditKiller.team] += 1;
        grantGold(creditKiller, 240, true);
        grantXp(creditKiller, 145);

        // Rage Break Through evolution ONLY via Divine Execution enemy-hero finish!
        if (
          creditKiller.hero.id === 'rage' &&
          options.isDivineExecution
        ) {
          var prevForm = creditKiller.rageForm || 1;
          if (prevForm < 5) {
            creditKiller.rageForm = prevForm + 1;
          }
          creditKiller.rageFormTimer = 30.0;
          if (creditKiller.rageForm >= 4) {
            creditKiller.ccImmuneTimer = Math.max(creditKiller.ccImmuneTimer || 0, 0.5);
            creditKiller.stunTimer = 0;
            creditKiller.freezeTimer = 0;
            creditKiller.rootSnareTimer = 0;
            creditKiller.chillTimer = 0;
            if (StatusEffects && StatusEffects.cleanse) {
              StatusEffects.cleanse(creditKiller, { crowdControl: true, debuffs: false, damageOverTime: false });
            }
          }
          var healAmt = Math.max(0, Math.round((creditKiller.maxHp - creditKiller.hp) * 0.3));
          if (healAmt > 0) {
            creditKiller.hp = Math.min(creditKiller.maxHp, creditKiller.hp + healAmt);
            addFloatingText(creditKiller.x, creditKiller.y - 20, '+' + healAmt + ' HP (EXECUTION)', '#22ff88', 1.0);
          }
          creditKiller.cooldowns.Q = 0;
          creditKiller.cooldowns.E = 0;
          creditKiller.cooldowns.R = 0;
          creditKiller.cooldowns.Space = 0;
          var formNames = ['', 'WARRIOR', 'COMMANDER', 'HEROIC', 'LEGENDARY', 'IMMORTAL'];
          spawnRingEffect(creditKiller.x, creditKiller.y, 130, '#f59e0b', 0.6);
          if (AnimSystem && AnimSystem.triggerEventAnimation) {
            AnimSystem.triggerEventAnimation(creditKiller, 'transform', 0.65);
          }
          if (ElementalVfx && ElementalVfx.emitRageEvolutionBurst) {
            ElementalVfx.emitRageEvolutionBurst(creditKiller.x, creditKiller.y, creditKiller.rageForm);
          }
          addFloatingText(
            creditKiller.x,
            creditKiller.y - 38,
            'BREAK THROUGH: ' + formNames[creditKiller.rageForm] + '!',
            '#f59e0b',
            1.2
          );
          if (Audio) Audio.playSfx('levelup');
        }

        // Assists for allied heroes who contributed damage within 9s
        for (var fa = 0; fa < state.fighters.length; fa += 1) {
          var ally = state.fighters[fa];
          if (ally.id === creditKiller.id || ally.team !== creditKiller.team) continue;
          var lastTouch = victim.recentAttackers[ally.id];
          if (typeof lastTouch === 'number' && state.elapsedSec - lastTouch <= 9) {
            ally.assists += 1;
            grantGold(ally, 95, true);
            grantXp(ally, 75);
          }
        }

        if (onKillFeed) {
          onKillFeed(creditKiller, victim, abilityName || 'Eliminated');
        }
        if ((creditKiller.isPlayer || victim.isPlayer) && Audio) {
          Audio.playSfx(creditKiller.isPlayer ? 'kill' : 'death');
        }
      }
      return;
    }

    // 2. Minion Killed
    if (victim.isMinion) {
      victim.deathAnimTimer = 0.42;
      if (AnimSystem && AnimSystem.triggerDeathAnimation) {
        AnimSystem.triggerDeathAnimation(victim, 0.42);
      }
      spawnRingEffect(victim.x, victim.y, victim.radius + 14, victim.team === 'blue' ? '#38bdf8' : '#ff2e93', 0.28);
      if (killer && killer.isHero && killer.team !== victim.team) {
        killer.creepScore += 1;
        grantGold(killer, victim.goldReward, true);
        grantXp(killer, victim.xpReward);
      } else {
        // Shared ambient lane XP for nearby opposing heroes
        var opTeam = victim.team === 'blue' ? 'red' : 'blue';
        for (var fm = 0; fm < state.fighters.length; fm += 1) {
          var lh = state.fighters[fm];
          if (lh.alive && lh.team === opTeam && Math.hypot(lh.x - victim.x, lh.y - victim.y) <= 460) {
            grantXp(lh, Math.round(victim.xpReward * 0.65));
            grantGold(lh, Math.round(victim.goldReward * 0.35), false);
          }
        }
      }
      return;
    }

    // 3. Jungle Monster / Boss Slain
    if (victim.isJungleMonster) {
      victim.respawnTimer = victim.respawnSeconds;
      spawnRingEffect(victim.x, victim.y, victim.isBoss ? 120 : 65, victim.color || '#22ff88', 0.65);
      if (ElementalVfx && ElementalVfx.emitExplosion) {
        ElementalVfx.emitExplosion(victim.x, victim.y, victim.color || '#22ff88', victim.isBoss ? 2.2 : 1.2);
      }

      var slayers = null;
      if (killer && killer.isHero) slayers = killer;
      if (slayers) {
        slayers.creepScore += victim.isBoss ? 4 : 1;
        grantGold(slayers, victim.goldReward, true);
        grantXp(slayers, victim.xpReward);
        if (victim.buffId) {
          pushStatus(slayers, victim.buffId, 28, 0.25, victim);
        }
        if (victim.isBoss) {
          // Team-wide objective gold + buff!
          for (var bf = 0; bf < state.fighters.length; bf += 1) {
            var mate = state.fighters[bf];
            if (mate.team === slayers.team) {
              if (mate.id !== slayers.id) grantGold(mate, victim.teamGoldBonus || 100, true);
              if (mate.alive && victim.buffId) pushStatus(mate, victim.buffId, 32, 0.25, slayers);
            }
          }
          if (onKillFeed) {
            onKillFeed(slayers, { name: victim.name }, 'OBJECTIVE SLAIN');
          }
          if (Audio) Audio.playSfx('boss_warn');
        }
      }
      return;
    }

    // 4. Turret or Core Destroyed
    if (victim.isStructure) {
      spawnRingEffect(victim.x, victim.y, victim.isCore ? 210 : 120, '#facc15', 0.9);
      if (ElementalVfx && ElementalVfx.emitExplosion) {
        ElementalVfx.emitExplosion(victim.x, victim.y, victim.isCore ? '#facc15' : '#38bdf8', victim.isCore ? 3.0 : 1.8);
      }
      for (var p = 0; p < 24; p += 1) {
        var pa = (p / 24) * Math.PI * 2;
        spawnParticle(victim.x, victim.y, Math.cos(pa) * 240, Math.sin(pa) * 240, 5, '#facc15', 0.7);
      }

      if (victim.isCore) {
        state.matchOver = true;
        state.winnerTeam = victim.team === 'blue' ? 'red' : 'blue';
        state.endReason = 'core_destroyed';
        if (onKillFeed) {
          onKillFeed(
            killer && killer.isHero ? killer : { name: state.winnerTeam.toUpperCase() + ' TEAM' },
            { name: victim.name },
            'CORE DESTROYED'
          );
        }
        if (typeof onMatchFinished === 'function') {
          onMatchFinished(state);
        }
        return;
      }

      var winTeam = victim.team === 'blue' ? 'red' : 'blue';
      state.teamTurretsDestroyed[winTeam] += 1;
      for (var ft = 0; ft < state.fighters.length; ft += 1) {
        var mhero = state.fighters[ft];
        if (mhero.team === winTeam) {
          grantGold(mhero, mhero === killer ? 220 : 100, mhero.isPlayer);
          grantXp(mhero, 95);
        }
      }
      if (onKillFeed) {
        onKillFeed(
          killer && killer.isHero ? killer : { name: winTeam.toUpperCase() },
          { name: victim.name },
          'TURRET DESTROYED'
        );
      }
      if (Audio) Audio.playSfx('chest_break');
    }
  }

  function spawnMobaProjectile(opts) {
    state.projCounter += 1;
    var ang = Number.isFinite(opts.angle) ? opts.angle : 0;
    var startRad = opts.owner ? (opts.owner.radius || 22) + 8 : 0;
    var sx = opts.startAtCenter ? opts.x : opts.x + Math.cos(ang) * startRad;
    var sy = opts.startAtCenter ? opts.y : opts.y + Math.sin(ang) * startRad;
    state.projectiles.push({
      id: 'mpj_' + state.projCounter,
      ownerId: opts.ownerId,
      ownerTeam: opts.ownerTeam,
      owner: opts.owner,
      x: sx,
      y: sy,
      vx: Math.cos(ang) * opts.speed,
      vy: Math.sin(ang) * opts.speed,
      angle: ang,
      radius: opts.radius || 8,
      damage: typeof opts.damage === 'number' ? opts.damage : 32,
      color: opts.isLastBullet ? '#fef08a' : opts.isNetProjectile ? '#facc15' : (opts.color || '#00e5ff'),
      ttl: opts.ttl || 0.9,
      pierce: Boolean(opts.pierce),
      hitIds: {},
      abilityName: opts.abilityName || 'Projectile',
      statusId: opts.statusId || null,
      statusDur: opts.statusDur || 0,
      statusPot: opts.statusPot || 0,
      trueDamage: Boolean(opts.trueDamage),
      appliesMark: Boolean(opts.appliesMark),
      chillDuration: opts.chillDuration || 0,
      isNetProjectile: Boolean(opts.isNetProjectile),
      isLastBullet: Boolean(opts.isLastBullet),
      isBasicAttack: Boolean(opts.isBasicAttack),
      ignoreDefense: Boolean(opts.ignoreDefense),
      ignoreDodge: Boolean(opts.ignoreDodge),
      ignoreBetaImmunity: Boolean(opts.ignoreBetaImmunity),
      heroesAndJungleOnly: Boolean(opts.heroesAndJungleOnly),
      stopOnWall: opts.stopOnWall !== false,
    });
  }

  function hitEnemyXenoMinionsInArc(attacker, angle, radius, halfArc, damage) {
    var checkHalf = halfArc * 1.12;
    for (var fi = 0; fi < state.fighters.length; fi += 1) {
      var owner = state.fighters[fi];
      if (!owner || owner.team === attacker.team || !owner.minions || owner.minions.length === 0) continue;
      for (var m = 0; m < owner.minions.length; m += 1) {
        var min = owner.minions[m];
        if (!min.alive) continue;
        var d = Math.hypot(min.x - attacker.x, min.y - attacker.y);
        if (d <= radius + min.radius) {
          var a = Math.atan2(min.y - attacker.y, min.x - attacker.x);
          if (Math.abs(clampAngleDiff(a, angle)) <= checkHalf) {
            applyXenoMinionDamage(min, damage);
          }
        }
      }
    }
  }

  function performConeSlash(fighter, angle, radius, halfArc, damage, abilityName, opts) {
    var options = opts || {};
    var safeAngle = Number.isFinite(angle) ? angle : fighter.angle || 0;
    var checkHalf = halfArc * 1.12;
    var targets = getEnemyUnits(fighter.team, {
      includeJungle: true,
      includeMinions: !options.heroesAndJungleOnly,
      includeStructures: !options.heroesAndJungleOnly,
    });
    for (var i = 0; i < targets.length; i += 1) {
      var u = targets[i];
      var d = Math.hypot(u.x - fighter.x, u.y - fighter.y) - (u.radius || 18);
      if (d > radius) continue;
      var angTo = (u.x === fighter.x && u.y === fighter.y) ? safeAngle : Math.atan2(u.y - fighter.y, u.x - fighter.x);
      if (Math.abs(clampAngleDiff(angTo, safeAngle)) <= checkHalf) {
        applyDamageToEntity(u, damage, fighter, abilityName, options);
        if (options.statusId) pushStatus(u, options.statusId, options.statusDur || 2, options.statusPot || 0.25, fighter);
        if (options.stun) applyStunToUnit(u, options.stun, fighter);
        if (options.knockback) applyKnockbackToUnit(fighter, u, options.knockback);
      }
    }
    hitEnemyXenoMinionsInArc(fighter, safeAngle, radius, halfArc, damage);
    fighter.swingAnimTimer = 0.22;
    fighter.swingAnimAngle = safeAngle;
    fighter.swingAnimColor = options.color || fighter.hero.color;
    pushEffect({
      type: 'arc',
      x: fighter.x,
      y: fighter.y,
      angle: safeAngle,
      arc: options.visualArc || halfArc * 2,
      radius: radius,
      color: options.color || fighter.hero.color,
      ttl: 0.2,
      maxTtl: 0.2,
    });
  }

  function performRadialBurst(fighter, cx, cy, radius, damage, abilityName, opts) {
    var options = opts || {};
    var targets = getEnemyUnits(fighter.team, {
      includeJungle: true,
      includeMinions: !options.heroesAndJungleOnly,
      includeStructures: !options.heroesAndJungleOnly && Boolean(options.hitStructures),
    });
    for (var i = 0; i < targets.length; i += 1) {
      var u = targets[i];
      var d = Math.hypot(u.x - cx, u.y - cy) - (u.radius || 18);
      if (d <= radius) {
        applyDamageToEntity(u, damage, fighter, abilityName, options);
        if (options.statusId) pushStatus(u, options.statusId, options.statusDur || 2, options.statusPot || 0.3, fighter);
        if (options.stun) applyStunToUnit(u, options.stun, fighter);
        if (options.knockback) applyKnockbackToUnit(fighter, u, options.knockback);
      }
    }
    for (var fi = 0; fi < state.fighters.length; fi += 1) {
      var owner = state.fighters[fi];
      if (!owner || owner.team === fighter.team || !owner.minions) continue;
      for (var mi = 0; mi < owner.minions.length; mi += 1) {
        var min = owner.minions[mi];
        if (min.alive && Math.hypot(min.x - cx, min.y - cy) <= radius + min.radius) {
          applyXenoMinionDamage(min, damage);
        }
      }
    }
    if (!options.skipRing) {
      spawnRingEffect(cx, cy, radius, options.color || fighter.hero.color, 0.34);
    }
  }

  function performDashStrikeMoba(attacker, angle, distance, hitRadius, damage, abilityName, opts) {
    var options = opts || {};
    var startX = attacker.x;
    var startY = attacker.y;
    var steps = 6;
    var stepDist = distance / steps;
    var hitIds = {};
    var dashColor = options.color || (attacker.hero ? attacker.hero.color : '#38bdf8');
    var targets = getEnemyUnits(attacker.team, {
      includeJungle: true,
      includeMinions: !options.heroesAndJungleOnly,
      includeStructures: !options.heroesAndJungleOnly,
    });
    for (var s = 0; s < steps; s += 1) {
      var nx = attacker.x + Math.cos(angle) * stepDist;
      var ny = attacker.y + Math.sin(angle) * stepDist;
      if (!Map.isPointBlocked(nx, ny, attacker.radius)) {
        attacker.x = nx;
        attacker.y = ny;
      }
      for (var k = 0; k < targets.length; k += 1) {
        var foe = targets[k];
        if (!foe.alive || hitIds[foe.id]) continue;
        if (Math.hypot(foe.x - attacker.x, foe.y - attacker.y) <= hitRadius + (foe.radius || 18)) {
          hitIds[foe.id] = true;
          applyDamageToEntity(foe, damage, attacker, abilityName, options);
        }
      }
      for (var fi = 0; fi < state.fighters.length; fi += 1) {
        var owner = state.fighters[fi];
        if (!owner || owner.team === attacker.team || !owner.minions) continue;
        for (var mi = 0; mi < owner.minions.length; mi += 1) {
          var min = owner.minions[mi];
          var mKey = owner.id + '_m_' + mi;
          if (min.alive && !hitIds[mKey] && Math.hypot(min.x - attacker.x, min.y - attacker.y) <= hitRadius + min.radius) {
            hitIds[mKey] = true;
            applyXenoMinionDamage(min, damage);
          }
        }
      }
    }
    pushEffect({
      type: 'dash_trail',
      x: startX,
      y: startY,
      angle: angle,
      length: Math.max(40, Math.hypot(attacker.x - startX, attacker.y - startY)),
      color: dashColor,
      ttl: 0.3,
      maxTtl: 0.3,
    });
    if (ElementalVfx && ElementalVfx.emitDashTrail) {
      ElementalVfx.emitDashTrail(attacker.x, attacker.y, angle, dashColor, activeSettings);
    }
    Map.resolveCollision(attacker, attacker.radius, state.turrets, state.cores);
  }

  function dashFighter(fighter, angle, speed, duration, ignoreWalls) {
    fighter.dashTimer = duration;
    fighter.dashVx = Math.cos(angle) * speed;
    fighter.dashVy = Math.sin(angle) * speed;
    fighter.dashIgnoreWalls = Boolean(ignoreWalls);
    var dashColor = fighter.hero ? fighter.hero.color : '#38bdf8';
    pushEffect({
      type: 'dash_trail',
      x: fighter.x,
      y: fighter.y,
      angle: angle,
      length: Math.min(200, Math.max(60, speed * duration)),
      color: dashColor,
      ttl: 0.3,
      maxTtl: 0.3,
    });
    if (AnimSystem && AnimSystem.startAction) {
      AnimSystem.startAction(fighter, {
        kind: 'dash',
        angle: angle,
        duration: Math.max(0.18, duration),
        color: dashColor,
      });
    }
    if (ElementalVfx && ElementalVfx.emitDashTrail) {
      ElementalVfx.emitDashTrail(fighter.x, fighter.y, angle, dashColor, activeSettings);
    }
  }

  function findNearestVisibleEnemyForAbility(fighter, ox, oy, maxRange, includeJungle, includeMinions, excludeIds) {
    var list = getEnemyUnits(fighter.team, {
      includeJungle: Boolean(includeJungle),
      includeMinions: Boolean(includeMinions),
      includeStructures: false,
    });
    var best = null;
    var bestD = maxRange;
    for (var i = 0; i < list.length; i += 1) {
      var u = list[i];
      if (!u.alive || (excludeIds && excludeIds[u.id])) continue;
      if (u.isHero && !Map.canObserverSeeTarget(fighter.team, u, state.fighters, state.turrets, state.minions, state.revealZones)) {
        continue;
      }
      var d = Math.hypot(u.x - ox, u.y - oy);
      if (d <= bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  function triggerAbility(fighter, slot, aimOverride, autoAim) {
    if (!state || !fighter || !fighter.alive || state.matchOver) return false;
    var ab = fighter.hero.abilities[slot];
    if (!ab) return false;

    // Xeno cannot begin another ability while rooted by his own channel
    if (fighter.hero.id === 'xeno' && fighter.selfRootTimer > 0) return false;

    var isCcImmune = (fighter.ccImmuneTimer || 0) > 0 || (fighter.hero.id === 'rage' && fighter.rageForm >= 4);
    var canBypassStun = (fighter.hero.id === 'jonathan' && (slot === 'Space' || slot === 'R')) || isCcImmune;
    if (!isCcImmune && (isFrozen(fighter) || (isStunned(fighter) && !canBypassStun))) {
      return false;
    }

    if (slot !== 'attack' && StatusEffects && StatusEffects.has && StatusEffects.has(fighter, 'silence')) {
      return false;
    }

    if (fighter.level < (ab.unlockLevel || 1)) return false;
    if ((fighter.cooldowns[slot] || 0) > 0) return false;

    // Energy / Resource checks (without deducting before all validations pass)
    var cost = ab.cost || 0;
    if (fighter.hero.resourceType === 'energy') {
      if (fighter.energy < cost) return false;
    } else if (fighter.hero.resourceType === 'shadow') {
      if ((fighter.shadowEnergy || 0) < cost) return false;
    } else if (fighter.hero.resourceType === 'charge') {
      if ((fighter.electricCharge || 0) < cost) return false;
    } else if (fighter.hero.resourceType === 'nature') {
      if ((fighter.natureEnergy || 0) < cost) return false;
    } else if (fighter.hero.id === 'jonathan') {
      if (slot === 'attack' && fighter.ammo <= 0) return false;
      if (slot === 'Q' && (fighter.ammo <= 0 || fighter.rapidDrawCharging > 0 || fighter.rapidDrawBurstLeft > 0)) {
        return false;
      }
    }

    // Deduct resource
    if (fighter.hero.resourceType === 'energy' && cost > 0) {
      fighter.energy -= cost;
    } else if (fighter.hero.resourceType === 'shadow' && cost > 0) {
      fighter.shadowEnergy = Math.max(0, (fighter.shadowEnergy || 0) - cost);
    } else if (fighter.hero.resourceType === 'charge' && cost > 0) {
      fighter.electricCharge = Math.max(0, (fighter.electricCharge || 0) - cost);
    } else if (fighter.hero.resourceType === 'nature' && cost > 0) {
      fighter.natureEnergy = Math.max(0, (fighter.natureEnergy || 0) - cost);
    }

    cancelRecall(fighter);

    var aimAngle = Number.isFinite(fighter.angle) ? fighter.angle : 0;
    if (aimOverride && typeof aimOverride.angle === 'number' && Number.isFinite(aimOverride.angle)) {
      aimAngle = aimOverride.angle;
    } else if (autoAim) {
      var snap = findBestTargetAngle(fighter, 500, true, true);
      if (snap !== null && Number.isFinite(snap)) aimAngle = snap;
    }
    if (StatusEffects && StatusEffects.getModifiers && StatusEffects.getModifiers(fighter).isBlind) {
      aimAngle += (Math.random() - 0.5) * 0.65;
    }
    fighter.angle = aimAngle;

    var rankMult = applySkillRankMult(fighter, slot);
    var hid = fighter.hero.id;
    var baseCd = ab.cooldown;
    if (slot === 'attack' && hid === 'beta') {
      baseCd = fighter.emperorForm || fighter.swordCharge >= 100 ? 0.35 : 0.7;
    }
    applyEffectiveCooldown(fighter, slot, baseCd);

    if (AnimSystem && AnimSystem.startAction) {
      var actType = 'swing';
      if (hid === 'rage') {
        actType = slot === 'E' ? 'cast' : slot === 'Space' ? 'dash' : 'thrust';
      } else if (hid === 'volt') {
        actType = slot === 'attack' ? 'thrust' : slot === 'E' ? 'dash' : 'cast';
      } else if (hid === 'jonathan') {
        actType = slot === 'E' ? 'dash' : slot === 'R' ? 'cast' : 'recoil';
      } else if (hid === 'xeno' || hid === 'glacius') {
        actType = 'cast';
      } else if (hid === 'sovereign') {
        actType = slot === 'Q' ? 'dash' : slot === 'E' || slot === 'F' ? 'spin' : 'swing';
      } else if (hid === 'beta') {
        actType = slot === 'E' ? 'dash' : slot === 'R' ? 'spin' : 'swing';
      } else if (hid === 'phantom') {
        actType = slot === 'Q' ? 'dash' : slot === 'E' || slot === 'R' ? 'cast' : 'swing';
      } else if (hid === 'dreadroot') {
        actType = slot === 'attack' ? 'swing' : 'cast';
      }
      AnimSystem.startAction(fighter, {
        kind: actType,
        slot: slot,
        angle: aimAngle,
        duration: slot === 'attack' ? 0.24 : 0.34,
        reach: hid === 'rage' ? 1.15 : 1.0,
        color: fighter.hero.color,
      });
    }
    if (ElementalVfx && ElementalVfx.emitHeroSkillVfx) {
      ElementalVfx.emitHeroSkillVfx(hid, slot, fighter.x, fighter.y, aimAngle, fighter.hero ? fighter.hero.color : '#38bdf8', activeSettings);
    }

    if (fighter.isPlayer && Audio) {
      Audio.playHeroSfx(hid, slot);
    }

    // ---- 1. SWORDMASTER ----
    if (hid === 'sovereign') {
      if (slot === 'attack') {
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, ab.damage * rankMult, ab.name, {
          isBasicAttack: true,
          visualArc: ab.arc,
        });
      } else if (slot === 'Q') {
        performDashStrikeMoba(fighter, aimAngle, ab.distance || 175, ab.radius || 42, ab.damage * rankMult, ab.name, {
          color: fighter.hero.color,
        });
      } else if (slot === 'E') {
        pushEffect({
          type: 'whirlwind',
          x: fighter.x,
          y: fighter.y,
          maxRadius: ab.radius,
          color: fighter.hero.color,
          ttl: 0.36,
          maxTtl: 0.36,
        });
        performRadialBurst(fighter, fighter.x, fighter.y, ab.radius, ab.damage * rankMult, ab.name, {
          color: fighter.hero.color,
          skipRing: true,
        });
      } else if (slot === 'R') {
        pushEffect({
          type: 'crystal_pillar',
          x: fighter.x + Math.cos(aimAngle) * (ab.range * 0.55),
          y: fighter.y + Math.sin(aimAngle) * (ab.range * 0.55),
          maxRadius: 68,
          color: fighter.hero.color,
          beam: false,
          ttl: 0.42,
          maxTtl: 0.42,
        });
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, ab.damage * rankMult, ab.name, {
          stun: ab.stun,
          knockback: ab.knockback,
          visualArc: ab.arc,
        });
      } else if (slot === 'F') {
        pushEffect({
          type: 'sword_storm',
          x: fighter.x,
          y: fighter.y,
          maxRadius: ab.radius,
          color: fighter.hero.color,
          ttl: 0.55,
          maxTtl: 0.55,
        });
        performRadialBurst(fighter, fighter.x, fighter.y, ab.radius, ab.damage * rankMult, ab.name, {
          color: fighter.hero.color,
          skipRing: true,
        });
      } else if (slot === 'Space') {
        pushEffect({
          type: 'crystal_pillar',
          x: fighter.x + Math.cos(aimAngle) * (ab.range * 0.5),
          y: fighter.y + Math.sin(aimAngle) * (ab.range * 0.5),
          maxRadius: 96,
          color: fighter.hero.color,
          beam: true,
          ttl: 0.52,
          maxTtl: 0.52,
        });
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, ab.damage * rankMult, ab.name, {
          knockback: ab.knockback,
          visualArc: ab.arc,
        });
      }
      return true;
    }

    // ---- 2. BETA ----
    if (hid === 'beta') {
      if (slot === 'attack') {
        var basicDmg = (fighter.swordCharge >= 100 ? 35 : 25) * rankMult;
        if (fighter.emperorForm) {
          fighter.emperorAttackCount += 1;
          if (fighter.emperorAttackCount % 4 === 0) {
            for (var h = 0; h < 5; h += 1) {
              state.delayedTasks.push({
                delay: h * 0.06,
                fn: (function (ang, dmgVal) {
                  return function () {
                    if (!fighter.alive || state.matchOver) return;
                    performConeSlash(fighter, ang, ab.range, ab.arc * 0.5, dmgVal, 'Emperor Flurry', {
                      isBasicAttack: true,
                      visualArc: ab.arc,
                    });
                  };
                })(aimAngle, basicDmg),
              });
            }
          } else {
            performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, basicDmg, ab.name, {
              isBasicAttack: true,
              visualArc: ab.arc,
            });
          }
        } else {
          performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, basicDmg, ab.name, {
            isBasicAttack: true,
            visualArc: ab.arc,
          });
        }
      } else if (slot === 'Q') {
        var samatDmg = (fighter.emperorForm ? ab.emperorDamage : ab.damage) * rankMult;
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, samatDmg, ab.name, {
          visualArc: ab.arc,
        });
      } else if (slot === 'E') {
        if (!fighter.emperorForm) {
          state.monochromeTimer = 0.42;
          pushEffect({
            type: 'dash_trail',
            x: fighter.x,
            y: fighter.y,
            angle: aimAngle,
            length: ab.range * 0.85,
            color: '#ff2244',
            ttl: 0.34,
            maxTtl: 0.34,
          });
          performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, ab.damage * rankMult, 'Unleash', {
            color: '#ff2244',
            visualArc: ab.arc,
          });
        } else {
          fighter.unleashImmunityTimer = 10.0;
          fighter.storedPreventedDamage = 0;
          pushEffect({
            type: 'emperor_burst',
            x: fighter.x,
            y: fighter.y,
            maxRadius: 96,
            color: '#ff2244',
            ttl: 0.55,
            maxTtl: 0.55,
          });
          addFloatingText(fighter.x, fighter.y - 24, 'DAMAGE IMMUNE 10s', '#facc15', 1.05);
        }
      } else if (slot === 'R') {
        fighter.afterimageTimer = 0.85;
        var strikeDmg = (fighter.emperorForm ? ab.emperorDamage : ab.damage) * rankMult;
        for (var s = 0; s < 5; s += 1) {
          state.delayedTasks.push({
            delay: s * 0.16,
            fn: (function (idx, sDmg) {
              return function () {
                if (!fighter.alive || state.matchOver) return;
                pushEffect({
                  type: 'whirlwind',
                  x: fighter.x,
                  y: fighter.y,
                  maxRadius: ab.radius * 0.72,
                  angleOffset: idx * 1.1,
                  color: '#ff2244',
                  ttl: 0.24,
                  maxTtl: 0.24,
                });
                performRadialBurst(fighter, fighter.x, fighter.y, ab.radius, sDmg, 'After Attack', {
                  color: '#ff2244',
                  skipRing: true,
                });
              };
            })(s, strikeDmg),
          });
        }
      }
      return true;
    }

    // ---- 3. XENO ----
    if (hid === 'xeno') {
      if (slot === 'attack') {
        var cmdX = fighter.x + Math.cos(aimAngle) * 180;
        var cmdY = fighter.y + Math.sin(aimAngle) * 180;
        pushEffect({
          type: 'hawk_reticle',
          x: cmdX,
          y: cmdY,
          maxRadius: 34,
          color: '#a855f7',
          ttl: 0.3,
          maxTtl: 0.3,
        });
        for (var m = 0; m < fighter.minions.length; m += 1) {
          if (fighter.minions[m].alive) {
            fighter.minions[m].commandTarget = { x: cmdX, y: cmdY, timer: 1.4 };
          }
        }
      } else if (slot === 'Q') {
        fighter.selfRootTimer = 0.7;
        pushEffect({
          type: 'crystal_pillar',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 82,
          color: '#a855f7',
          beam: false,
          ttl: 0.45,
          maxTtl: 0.45,
        });
        for (var qm = 0; qm < fighter.minions.length; qm += 1) {
          if (fighter.minions[qm].alive) {
            fighter.minions[qm].buffTimer = 1.8;
          }
        }
        addFloatingText(fighter.x, fighter.y - 24, 'UNDEAD CHARGED', '#a855f7', 1.0);
      } else if (slot === 'E') {
        var tetherTarget = findNearestVisibleEnemyForAbility(fighter, fighter.x, fighter.y, 320, false, false) ||
          findNearestVisibleEnemyForAbility(fighter, fighter.x, fighter.y, 320, true, true);
        if (tetherTarget) {
          state.soulEaters.push({
            ownerId: fighter.id,
            targetId: tetherTarget.id,
            damage: 22 * rankMult,
            life: 3.0,
            tickClock: 0,
          });
          pushEffect({
            type: 'whirlwind',
            x: tetherTarget.x,
            y: tetherTarget.y,
            maxRadius: 56,
            color: '#a855f7',
            ttl: 0.4,
            maxTtl: 0.4,
          });
          addFloatingText(fighter.x, fighter.y - 24, 'SOUL EATER', '#c084fc', 1.0);
        } else {
          fighter.cooldowns.E = 0.5;
          addFloatingText(fighter.x, fighter.y - 24, 'NO TARGET', '#94a3b8', 0.9);
        }
      } else if (slot === 'Space') {
        fighter.selfRootTimer = 1.8;
        fighter.soulStealChannelTimer = 1.8;
        fighter.soulStealDamage = 170 * rankMult;
        fighter.soulStealStunIds = [];
        var ssTargets = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true });
        for (var si = 0; si < ssTargets.length; si += 1) {
          var st = ssTargets[si];
          if (Math.hypot(st.x - fighter.x, st.y - fighter.y) <= 300) {
            applyStunToUnit(st, 1.8, fighter);
            fighter.soulStealStunIds.push(st.id);
          }
        }
        pushEffect({
          type: 'magic_circle',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 300,
          color: '#a855f7',
          ttl: 1.8,
          maxTtl: 1.8,
        });
      }
      return true;
    }

    // ---- 4. JONATHAN ----
    if (hid === 'jonathan') {
      if (slot === 'attack') {
        fighter.ammo -= 1;
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: 1100,
          ttl: 1.1,
          radius: 6,
          damage: 28 * rankMult,
          abilityName: 'Revolver Shot',
          isBasicAttack: true,
        });
      } else if (slot === 'Q') {
        fighter.rapidDrawCharging = 0.8;
        fighter.rapidDrawQueued = true;
        fighter.rapidDrawAngle = aimAngle;
        fighter.rapidDrawDamageMult = rankMult;
      } else if (slot === 'E') {
        fighter.dodgeTimer = 0.3;
        fighter.dodgeAngle = aimAngle;
        fighter.ammo = fighter.maxAmmo;
        pushEffect({
          type: 'dash_trail',
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          length: 145,
          color: '#facc15',
          ttl: 0.3,
          maxTtl: 0.3,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'RELOAD 12/12', '#facc15', 1.0);
      } else if (slot === 'R') {
        fighter.evadeTimer = 4.0;
        fighter.ccImmuneTimer = 4.0;
        fighter.stunTimer = 0;
        fighter.freezeTimer = 0;
        fighter.rootSnareTimer = 0;
        if (StatusEffects && StatusEffects.cleanse) {
          StatusEffects.cleanse(fighter, { crowdControl: true, debuffs: false, damageOverTime: false });
        }
        pushEffect({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 68,
          color: '#facc15',
          ttl: 0.4,
          maxTtl: 0.4,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'EVADE CC-IMMUNE', '#facc15', 1.0);
      } else if (slot === 'F') {
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: 1100,
          ttl: 1.1,
          radius: 8,
          damage: 80 * rankMult,
          pierce: true,
          appliesMark: true,
          abilityName: 'Penetration Bullet',
        });
      } else if (slot === 'T') {
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: 650,
          ttl: 0.45,
          radius: 12,
          damage: 0,
          isNetProjectile: true,
          abilityName: 'Net Trap',
        });
      } else if (slot === 'Space') {
        pushEffect({
          type: 'emperor_burst',
          x: fighter.x + Math.cos(aimAngle) * 18,
          y: fighter.y + Math.sin(aimAngle) * 18,
          maxRadius: 56,
          color: '#facc15',
          ttl: 0.3,
          maxTtl: 0.3,
        });
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: 1100,
          ttl: 1.1,
          radius: 12,
          damage: 180 * rankMult,
          pierce: true,
          isLastBullet: true,
          ignoreDefense: true,
          ignoreDodge: true,
          ignoreBetaImmunity: true,
          abilityName: 'The Last Bullet',
        });
      }
      return true;
    }

    // ---- 5. PHANTOM ----
    if (hid === 'phantom') {
      var wasStealthed = fighter.stealthTimer > 0;
      if (slot !== 'E' && wasStealthed) {
        fighter.stealthTimer = 0;
      }
      if (slot === 'attack') {
        var slashDmg = ab.damage * (wasStealthed ? 1.5 : 1) * rankMult;
        fighter.shadowEnergy = Math.min(fighter.maxShadowEnergy || 100, (fighter.shadowEnergy || 0) + 15);
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, slashDmg, ab.name, {
          isBasicAttack: true,
          visualArc: ab.arc,
        });
        if (wasStealthed) {
          addFloatingText(fighter.x, fighter.y - 22, 'AMBUSH!', '#c084fc', 1.0);
        }
      } else if (slot === 'Q') {
        var qDmg = (ab.damage + (wasStealthed ? 25 : 0)) * rankMult;
        performDashStrikeMoba(fighter, aimAngle, ab.distance || 200, ab.radius || 42, qDmg, ab.name);
        if (wasStealthed) {
          addFloatingText(fighter.x, fighter.y - 22, 'SHADOW AMBUSH!', '#e879f9', 1.05);
        }
      } else if (slot === 'E') {
        fighter.stealthTimer = ab.duration || 3.5;
        pushEffect({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 56,
          color: '#9333ea',
          ttl: 0.36,
          maxTtl: 0.36,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'INVISIBLE', '#c084fc', 1.0);
      } else if (slot === 'R') {
        var ownedClones = 0;
        for (var sc = 0; sc < state.shadowClones.length; sc += 1) {
          if (state.shadowClones[sc].ownerId === fighter.id) ownedClones += 1;
        }
        if (ownedClones >= 2) {
          for (var scRem = 0; scRem < state.shadowClones.length; scRem += 1) {
            if (state.shadowClones[scRem].ownerId === fighter.id) {
              state.shadowClones.splice(scRem, 1);
              break;
            }
          }
        }
        var clonePos = { x: fighter.x + Math.cos(aimAngle) * 44, y: fighter.y + Math.sin(aimAngle) * 44 };
        Map.clampPosition(clonePos, 19);
        state.shadowClones.push({
          id: 'clone_' + (state.entitySeq += 1),
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          x: clonePos.x,
          y: clonePos.y,
          angle: aimAngle,
          radius: 19,
          hp: 120,
          maxHp: 120,
          damage: 18 * rankMult,
          explosionDamage: (ab.damage || 60) * rankMult,
          life: 5.5,
          maxLife: 5.5,
          attackCd: 0.2,
          hitFlashTimer: 0,
        });
        pushEffect({
          type: 'ring',
          x: clonePos.x,
          y: clonePos.y,
          maxRadius: 48,
          color: '#9333ea',
          ttl: 0.32,
          maxTtl: 0.32,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'SHADOW CLONE', '#c084fc', 1.0);
      } else if (slot === 'Space') {
        pushEffect({
          type: 'emperor_burst',
          x: fighter.x + Math.cos(aimAngle) * 90,
          y: fighter.y + Math.sin(aimAngle) * 90,
          maxRadius: 110,
          color: '#9333ea',
          ttl: 0.44,
          maxTtl: 0.44,
        });
        var exHitRange = ab.range || 250;
        var exArc = ab.arc || 1.3;
        pushEffect({
          type: 'arc',
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          arc: exArc,
          radius: exHitRange,
          color: '#c084fc',
          ttl: 0.28,
          maxTtl: 0.28,
        });
        var exTargets = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true, includeStructures: true });
        for (var ei = 0; ei < exTargets.length; ei += 1) {
          var efTarget = exTargets[ei];
          var edx = efTarget.x - fighter.x;
          var edy = efTarget.y - fighter.y;
          if (Math.hypot(edx, edy) <= exHitRange + (efTarget.radius || 18)) {
            var eAng = Math.atan2(edy, edx);
            if (Math.abs(clampAngleDiff(eAng, aimAngle)) <= exArc * 0.6) {
              var isExec = efTarget.isHero && efTarget.hp / Math.max(1, efTarget.maxHp) < 0.45;
              var exDmg = ab.damage * (isExec ? 1.4 : 1) * rankMult;
              applyDamageToEntity(efTarget, exDmg, fighter, ab.name);
              if (isExec) addFloatingText(efTarget.x, efTarget.y - 22, 'EXECUTE!', '#e879f9', 1.1);
            }
          }
        }
        hitEnemyXenoMinionsInArc(fighter, aimAngle, exHitRange, exArc * 0.5, ab.damage * rankMult);
      }
      return true;
    }

    // ---- 6. VOLT ----
    if (hid === 'volt') {
      if (slot === 'attack') {
        fighter.electricCharge = Math.min(fighter.maxElectricCharge || 100, (fighter.electricCharge || 0) + 15);
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: ab.speed || 1060,
          ttl: ab.life || 0.9,
          radius: ab.radius || 6,
          damage: ab.damage * rankMult,
          abilityName: ab.name,
          isBasicAttack: true,
        });
      } else if (slot === 'Q') {
        var primary = findNearestVisibleEnemyForAbility(fighter, fighter.x, fighter.y, ab.range || 310, false, false) ||
          findNearestVisibleEnemyForAbility(fighter, fighter.x, fighter.y, ab.range || 310, true, true);
        if (primary) {
          var chainX = fighter.x;
          var chainY = fighter.y;
          var hitChain = {};
          var hopMultipliers = [1.0, 0.75, 0.58];
          var curTarget = primary;
          for (var hop = 0; hop < 3 && curTarget; hop += 1) {
            hitChain[curTarget.id] = true;
            pushEffect({
              type: 'lightning_chain',
              x: chainX,
              y: chainY,
              tx: curTarget.x,
              ty: curTarget.y,
              color: '#fde047',
              ttl: 0.24,
              maxTtl: 0.24,
            });
            var hopDmg = ab.damage * hopMultipliers[hop] * rankMult;
            applyDamageToEntity(curTarget, hopDmg, fighter, ab.name);
            chainX = curTarget.x;
            chainY = curTarget.y;
            curTarget = findNearestVisibleEnemyForAbility(fighter, chainX, chainY, 210, false, false, hitChain) ||
              findNearestVisibleEnemyForAbility(fighter, chainX, chainY, 210, true, true, hitChain);
          }
        } else {
          fighter.cooldowns.Q = 0.6;
          pushEffect({
            type: 'lightning_chain',
            x: fighter.x,
            y: fighter.y,
            tx: fighter.x + Math.cos(aimAngle) * 180,
            ty: fighter.y + Math.sin(aimAngle) * 180,
            color: '#fde047',
            ttl: 0.2,
            maxTtl: 0.2,
          });
        }
      } else if (slot === 'E') {
        performDashStrikeMoba(fighter, aimAngle, ab.distance || 210, ab.radius || 46, ab.damage * rankMult, ab.name);
        pushStatus(fighter, 'speed_up', 1.5, 0.25, fighter);
        addFloatingText(fighter.x, fighter.y - 24, 'THUNDER SURGE', '#fde047', 1.0);
      } else if (slot === 'R') {
        var trapPos = { x: fighter.x + Math.cos(aimAngle) * 130, y: fighter.y + Math.sin(aimAngle) * 130 };
        Map.clampPosition(trapPos, ab.radius || 68);
        state.electricTraps.push({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          x: trapPos.x,
          y: trapPos.y,
          radius: ab.radius || 68,
          damage: (ab.damage || 65) * rankMult,
          life: 6.5,
          armDelay: 0.25,
        });
        addFloatingText(trapPos.x, trapPos.y - 20, 'SHOCK TRAP', '#fde047', 1.0);
      } else if (slot === 'Space') {
        var stormPos = { x: fighter.x + Math.cos(aimAngle) * 110, y: fighter.y + Math.sin(aimAngle) * 110 };
        Map.clampPosition(stormPos, 100);
        var stormRad = ab.radius || 230;
        pushEffect({
          type: 'magic_circle',
          x: stormPos.x,
          y: stormPos.y,
          maxRadius: stormRad,
          color: '#fde047',
          ttl: 1.5,
          maxTtl: 1.5,
        });
        for (var bolt = 0; bolt < 5; bolt += 1) {
          state.delayedTasks.push({
            delay: bolt * 0.28,
            fn: (function (bIdx, sx, sy, sRad, bDmg) {
              return function () {
                if (!fighter.alive || state.matchOver) return;
                var ba = (bIdx / 5) * Math.PI * 2 + Math.random() * 0.6;
                var br = bIdx === 0 ? 0 : 75 + Math.random() * (sRad - 105);
                var bx = sx + Math.cos(ba) * br;
                var by = sy + Math.sin(ba) * br;
                pushEffect({
                  type: 'crystal_pillar',
                  x: bx,
                  y: by,
                  maxRadius: 95,
                  color: '#fde047',
                  beam: true,
                  ttl: 0.34,
                  maxTtl: 0.34,
                });
                performRadialBurst(fighter, bx, by, 105, bDmg, 'Thunderstorm', {
                  color: '#fde047',
                  hitStructures: true,
                  skipRing: true,
                });
              };
            })(bolt, stormPos.x, stormPos.y, stormRad, ab.damage * rankMult),
          });
        }
      }
      return true;
    }

    // ---- 7. GLACIUS ----
    if (hid === 'glacius') {
      if (slot === 'attack') {
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: ab.speed || 980,
          ttl: ab.life || 0.95,
          radius: ab.radius || 6,
          damage: ab.damage * rankMult,
          chillDuration: 0.9,
          abilityName: ab.name,
          isBasicAttack: true,
        });
      } else if (slot === 'Q') {
        spawnMobaProjectile({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          owner: fighter,
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          speed: ab.speed || 1080,
          ttl: ab.life || 1.0,
          radius: ab.radius || 10,
          damage: ab.damage * rankMult,
          chillDuration: 1.8,
          abilityName: ab.name,
        });
      } else if (slot === 'E') {
        state.frozenFields.push({
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          x: fighter.x,
          y: fighter.y,
          radius: ab.radius || 175,
          damage: (ab.damage || 22) * rankMult,
          life: 3.2,
          maxLife: 3.2,
          tickClock: 0.05,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'FROZEN FIELD', '#38bdf8', 1.0);
      } else if (slot === 'R') {
        var wallPos = { x: fighter.x + Math.cos(aimAngle) * 145, y: fighter.y + Math.sin(aimAngle) * 145 };
        Map.clampPosition(wallPos, 65);
        state.iceWalls.push({
          id: 'wall_' + (state.entitySeq += 1),
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          x: wallPos.x,
          y: wallPos.y,
          angle: aimAngle + Math.PI / 2,
          halfLen: 65,
          thickness: 18,
          hp: 280,
          maxHp: 280,
          life: 5.0,
          maxLife: 5.0,
          hitFlashTimer: 0,
        });
        pushEffect({
          type: 'ring',
          x: wallPos.x,
          y: wallPos.y,
          maxRadius: 72,
          color: '#7dd3fc',
          ttl: 0.35,
          maxTtl: 0.35,
        });
      } else if (slot === 'Space') {
        var fkRad = ab.radius || 260;
        pushEffect({
          type: 'magic_circle',
          x: fighter.x,
          y: fighter.y,
          maxRadius: fkRad,
          color: '#38bdf8',
          ttl: 0.75,
          maxTtl: 0.75,
        });
        pushEffect({
          type: 'crystal_pillar',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 110,
          color: '#7dd3fc',
          beam: true,
          ttl: 0.52,
          maxTtl: 0.52,
        });
        var fkTargets = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true });
        for (var gi = 0; gi < fkTargets.length; gi += 1) {
          var gf = fkTargets[gi];
          if (Math.hypot(gf.x - fighter.x, gf.y - fighter.y) <= fkRad + (gf.radius || 18)) {
            applyDamageToEntity(gf, ab.damage * rankMult, fighter, ab.name);
            if (gf.alive && (gf.ccImmuneTimer || 0) <= 0 && (gf.evadeTimer || 0) <= 0 && !(gf.hero && gf.hero.id === 'rage' && gf.rageForm >= 4)) {
              pushStatus(gf, 'freeze', 1.5, 1, fighter);
              if (gf.isHero) addFloatingText(gf.x, gf.y - 22, 'FROZEN 1.5s', '#7dd3fc', 1.0);
            }
          }
        }
      }
      return true;
    }

    // ---- 8. DREADROOT ----
    if (hid === 'dreadroot') {
      var lvScale = 1 + 0.12 * Math.max(0, (fighter.level || 1) - 1);
      if (slot === 'attack') {
        fighter.natureEnergy = Math.min(fighter.maxNatureEnergy || 100, (fighter.natureEnergy || 0) + 12);
        performConeSlash(fighter, aimAngle, ab.range, ab.arc * 0.5, ab.damage * rankMult, ab.name, {
          isBasicAttack: true,
          visualArc: ab.arc,
        });
      } else if (slot === 'Q') {
        var houndCount = 0;
        for (var hc = 0; hc < state.beasts.length; hc += 1) {
          if (state.beasts[hc].ownerId === fighter.id && !state.beasts[hc].isAlpha) houndCount += 1;
        }
        if (houndCount >= 2) {
          for (var hr = 0; hr < state.beasts.length; hr += 1) {
            if (state.beasts[hr].ownerId === fighter.id && !state.beasts[hr].isAlpha) {
              state.beasts.splice(hr, 1);
              break;
            }
          }
        }
        var bPos = { x: fighter.x + Math.cos(aimAngle) * 52, y: fighter.y + Math.sin(aimAngle) * 52 };
        Map.clampPosition(bPos, 16);
        var hHp = Math.round(110 * lvScale);
        state.beasts.push({
          id: 'beast_' + (state.entitySeq += 1),
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          isAlpha: false,
          x: bPos.x,
          y: bPos.y,
          angle: aimAngle,
          radius: 16,
          hp: hHp,
          maxHp: hHp,
          damage: Math.round(22 * lvScale * rankMult),
          speed: 315,
          attackCd: 0.2,
          attackInterval: 0.72,
          life: 7.5,
          maxLife: 7.5,
          hitFlashTimer: 0,
        });
        pushEffect({
          type: 'ring',
          x: bPos.x,
          y: bPos.y,
          maxRadius: 48,
          color: '#22ff88',
          ttl: 0.34,
          maxTtl: 0.34,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'HUNTING BEAST', '#22ff88', 1.0);
      } else if (slot === 'E') {
        var rPos = { x: fighter.x + Math.cos(aimAngle) * 165, y: fighter.y + Math.sin(aimAngle) * 165 };
        Map.clampPosition(rPos, 40);
        var rRad = ab.radius || 85;
        pushEffect({
          type: 'vine_root',
          x: rPos.x,
          y: rPos.y,
          maxRadius: rRad,
          color: '#22ff88',
          ttl: 1.5,
          maxTtl: 1.5,
        });
        var rootTargets = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true });
        for (var ri = 0; ri < rootTargets.length; ri += 1) {
          var rf = rootTargets[ri];
          if (Math.hypot(rf.x - rPos.x, rf.y - rPos.y) <= rRad + (rf.radius || 18)) {
            applyDamageToEntity(rf, ab.damage * rankMult, fighter, ab.name);
            if (rf.alive && (rf.ccImmuneTimer || 0) <= 0 && (rf.evadeTimer || 0) <= 0 && !(rf.hero && rf.hero.id === 'rage' && rf.rageForm >= 4)) {
              pushStatus(rf, 'root', 1.5, 1, fighter);
              if (rf.isHero) addFloatingText(rf.x, rf.y - 22, 'SNARED 1.5s', '#4ade80', 1.0);
            }
          }
        }
      } else if (slot === 'R') {
        fighter.regenAuraTimer = 3.5;
        pushStatus(fighter, 'regeneration', 3.5, 28, fighter);
        pushEffect({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 95,
          color: '#22ff88',
          ttl: 0.45,
          maxTtl: 0.45,
        });
        addFloatingText(fighter.x, fighter.y - 24, 'REGEN AURA', '#4ade80', 1.0);
      } else if (slot === 'Space') {
        performRadialBurst(fighter, fighter.x, fighter.y, ab.radius || 200, ab.damage * rankMult, ab.name, {
          color: '#22ff88',
          knockback: 220,
        });
        var aPos = { x: fighter.x + Math.cos(aimAngle) * 58, y: fighter.y + Math.sin(aimAngle) * 58 };
        Map.clampPosition(aPos, 23);
        var aHp = Math.round(320 * lvScale);
        state.beasts.push({
          id: 'alpha_' + (state.entitySeq += 1),
          ownerId: fighter.id,
          ownerTeam: fighter.team,
          isAlpha: true,
          x: aPos.x,
          y: aPos.y,
          angle: aimAngle,
          radius: 23,
          hp: aHp,
          maxHp: aHp,
          damage: Math.round(42 * lvScale * rankMult),
          speed: 265,
          attackCd: 0.25,
          attackInterval: 0.85,
          life: 10.0,
          maxLife: 10.0,
          hitFlashTimer: 0,
        });
        addFloatingText(fighter.x, fighter.y - 28, 'ANCIENT BEAST!', '#22ff88', 1.1);
      }
      return true;
    }

    // ---- 9. RAGE — THE KING OF JUSTICE ----
    if (hid === 'rage') {
      var rForm = fighter.rageForm || 1;
      var formDmgScale = 1 + (rForm - 1) * 0.16;

      if (slot === 'attack') {
        var atkDmg = Math.round(ab.damage * rankMult * formDmgScale);
        pushEffect({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          length: 125,
          color: '#f59e0b',
          ttl: 0.18,
          maxTtl: 0.18,
        });
        performConeSlash(fighter, aimAngle, 125, 0.85 * 0.5, atkDmg, ab.name, {
          color: '#f59e0b',
          isBasicAttack: true,
          visualArc: 0.85,
        });
      } else if (slot === 'Q') {
        var qRageDmg = Math.round(ab.damage * rankMult * formDmgScale);
        pushEffect({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          length: 230,
          color: '#fbbf24',
          ttl: 0.32,
          maxTtl: 0.32,
        });
        pushEffect({
          type: 'shockwave',
          x: fighter.x + Math.cos(aimAngle) * 115,
          y: fighter.y + Math.sin(aimAngle) * 115,
          maxRadius: 85,
          color: '#f59e0b',
          ttl: 0.35,
          maxTtl: 0.35,
        });
        performConeSlash(fighter, aimAngle, 230, 0.9 * 0.5, qRageDmg, ab.name, {
          color: '#fde047',
          stun: 0.8,
          visualArc: 0.9,
        });
      } else if (slot === 'E') {
        fighter.divineBlessingTimer = 10.0;
        pushEffect({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 90,
          color: '#22ff88',
          ttl: 0.45,
          maxTtl: 0.45,
        });
        var lsBonus = 35 + (rForm >= 3 ? 10 : rForm >= 2 ? 5 : 0);
        addFloatingText(fighter.x, fighter.y - 26, 'DIVINE BLESSING +' + lsBonus + '% LIFESTEAL', '#22ff88', 1.0);
      } else if (slot === 'R') {
        var rRageDmg = Math.round(ab.damage * rankMult * formDmgScale);
        var pullDist = 110 + (rForm >= 2 ? 20 : 0);
        pushEffect({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: aimAngle,
          length: 260,
          color: '#f59e0b',
          ttl: 0.28,
          maxTtl: 0.28,
        });
        pushEffect({
          type: 'slash',
          x: fighter.x + Math.cos(aimAngle) * 130,
          y: fighter.y + Math.sin(aimAngle) * 130,
          angle: aimAngle + Math.PI,
          maxRadius: 75,
          color: '#fbbf24',
          ttl: 0.35,
          maxTtl: 0.35,
        });
        var pullTargets = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true, includeStructures: true });
        for (var pi = 0; pi < pullTargets.length; pi += 1) {
          var foe = pullTargets[pi];
          var fdx = foe.x - fighter.x;
          var fdy = foe.y - fighter.y;
          if (Math.hypot(fdx, fdy) <= 260 + (foe.radius || 18)) {
            var fa = Math.atan2(fdy, fdx);
            if (Math.abs(clampAngleDiff(fa, aimAngle)) <= 0.65) {
              applyDamageToEntity(foe, rRageDmg, fighter, ab.name);
              applyPullToUnit(fighter, foe, pullDist);
            }
          }
        }
        hitEnemyXenoMinionsInArc(fighter, aimAngle, 260, 0.65, rRageDmg);
        if (rForm >= 3) {
          pushEffect({
            type: 'shockwave',
            x: fighter.x + Math.cos(aimAngle) * 130,
            y: fighter.y + Math.sin(aimAngle) * 130,
            maxRadius: 140,
            color: '#facc15',
            ttl: 0.4,
            maxTtl: 0.4,
          });
        }
      } else if (slot === 'Space') {
        var execDmg = Math.round(ab.damage * rankMult * formDmgScale);
        var execTarget = null;
        var minExecDist = 500;
        for (var fi = 0; fi < state.fighters.length; fi += 1) {
          var ef = state.fighters[fi];
          if (ef.team === fighter.team || !ef.alive) continue;
          if (!Map.canObserverSeeTarget(fighter.team, ef, state.fighters, state.turrets, state.minions, state.revealZones)) continue;
          var ed = Math.hypot(ef.x - fighter.x, ef.y - fighter.y);
          if (ed <= minExecDist) {
            minExecDist = ed;
            execTarget = ef;
          }
        }
        if (execTarget) {
          fighter.divineExecutionCharging = {
            targetId: execTarget.id,
            damage: execDmg,
          };
          pushEffect({
            type: 'ray',
            x: fighter.x,
            y: fighter.y,
            angle: Math.atan2(execTarget.y - fighter.y, execTarget.x - fighter.x),
            length: minExecDist,
            color: '#f59e0b',
            ttl: 0.35,
            maxTtl: 0.35,
          });
          addFloatingText(fighter.x, fighter.y - 28, 'DIVINE EXECUTION!', '#f59e0b', 1.15);
        } else {
          performConeSlash(fighter, aimAngle, 240, 1.2 * 0.5, execDmg, ab.name, {
            color: '#facc15',
            visualArc: 1.2,
            isDivineExecution: true,
          });
        }
      }
      return true;
    }

    return false;
  }

  function triggerBattleSpell(fighter, aimOverride, autoAim) {
    if (!state || !fighter || !fighter.alive || state.matchOver) return false;
    if (fighter.battleSpellCd > 0) return false;
    var spell = Data.getSpellById(fighter.battleSpellId);
    if (!spell) return false;

    if (
      spell.id !== 'purification' &&
      isStunnedOrFrozen(fighter)
    ) {
      return false;
    }

    if (spell.id !== 'homecoming') {
      cancelRecall(fighter);
    }

    var aimAngle = Number.isFinite(fighter.angle) ? fighter.angle : 0;
    if (aimOverride && typeof aimOverride.angle === 'number' && Number.isFinite(aimOverride.angle)) {
      aimAngle = aimOverride.angle;
    } else if (autoAim && spell.mode === 'aim') {
      // Battle spells ONLY target enemy_heroes and jungle_monsters (never turrets or minions!)
      var snap = findBestTargetAngle(fighter, Math.max(460, spell.range || 460), true, false);
      if (snap !== null && Number.isFinite(snap)) aimAngle = snap;
    }
    fighter.angle = aimAngle;
    fighter.battleSpellCd = spell.cooldown;

    if (AnimSystem && AnimSystem.startAction) {
      AnimSystem.startAction(fighter, {
        kind: 'cast',
        slot: 'moba_spell',
        angle: aimAngle,
        duration: 0.28,
        color: spell.color || '#38bdf8',
      });
    }

    if (fighter.isPlayer && Audio) {
      Audio.playSfx('unlock');
    }

    if (spell.id === 'vital_surge') {
      var heal = Math.round(220 + fighter.maxHp * 0.22);
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + heal);
      fighter.speedBoostTimer = Math.max(fighter.speedBoostTimer, 2.5);
      spawnRingEffect(fighter.x, fighter.y, 92, '#22ff88', 0.45);
      addFloatingText(fighter.x, fighter.y - 32, '+' + heal + ' HP', '#22ff88', 1.1);
      if (ElementalVfx && ElementalVfx.emitHealingAura) {
        ElementalVfx.emitHealingAura(fighter.x, fighter.y);
      }
      return true;
    }

    if (spell.id === 'rift_step') {
      var dist = 290;
      var nx = fighter.x + Math.cos(aimAngle) * dist;
      var ny = fighter.y + Math.sin(aimAngle) * dist;
      if (ElementalVfx && ElementalVfx.emitDashTrail) {
        ElementalVfx.emitDashTrail(fighter.x, fighter.y, aimAngle, '#00e5ff');
      }
      // Find non-blocked destination along blink ray
      for (var step = 1.0; step >= 0.25; step -= 0.15) {
        var tx = fighter.x + Math.cos(aimAngle) * dist * step;
        var ty = fighter.y + Math.sin(aimAngle) * dist * step;
        if (!Map.isPointBlocked(tx, ty, fighter.radius)) {
          nx = tx;
          ny = ty;
          break;
        }
      }
      spawnRingEffect(fighter.x, fighter.y, 58, '#00e5ff', 0.3);
      fighter.x = nx;
      fighter.y = ny;
      Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
      spawnRingEffect(fighter.x, fighter.y, 68, '#00e5ff', 0.4);
      return true;
    }

    if (spell.id === 'windrunner') {
      if (StatusEffects && StatusEffects.remove) StatusEffects.remove(fighter, 'slow');
      fighter.speedBoostTimer = Math.max(fighter.speedBoostTimer, 6.0);
      pushStatus(fighter, 'speed_up', 6.0, 0.42, fighter);
      spawnRingEffect(fighter.x, fighter.y, 80, '#38bdf8', 0.45);
      return true;
    }

    if (spell.id === 'aegis_pulse') {
      var shAmt = 210 + fighter.level * 18;
      fighter.shield += shAmt;
      fighter.shieldTimer = 4.5;
      performRadialBurst(fighter, fighter.x, fighter.y, 240, 75 + fighter.level * 10, 'Aegis Pulse', {
        heroesAndJungleOnly: true,
        statusId: 'slow',
        statusDur: 2.5,
        statusPot: 0.4,
        color: '#60a5fa',
      });
      return true;
    }

    if (spell.id === 'purification') {
      if (StatusEffects && StatusEffects.cleanse) StatusEffects.cleanse(fighter);
      pushStatus(fighter, 'immunity', 1.8, 1, fighter);
      fighter.speedBoostTimer = Math.max(fighter.speedBoostTimer, 2.0);
      spawnRingEffect(fighter.x, fighter.y, 90, '#e0f2fe', 0.5);
      addFloatingText(fighter.x, fighter.y - 30, 'CLEANSED!', '#e0f2fe', 1.05);
      return true;
    }

    if (spell.id === 'homecoming') {
      fighter.shield += Math.round(fighter.maxHp * 0.3);
      fighter.shieldTimer = 3.0;
      startRecall(fighter, true);
      return true;
    }

    if (spell.id === 'kings_judgment') {
      // Single-target True Damage on closest enemy hero or jungle monster in aim/range
      var kjTargets = getEnemyUnits(fighter.team, { includeJungle: true });
      var chosen = null;
      var bestScore = Infinity;
      for (var kj = 0; kj < kjTargets.length; kj += 1) {
        var cand = kjTargets[kj];
        var d = Math.hypot(cand.x - fighter.x, cand.y - fighter.y);
        if (d > 440) continue;
        var angDiff = Math.abs(clampAngleDiff(Math.atan2(cand.y - fighter.y, cand.x - fighter.x), aimAngle));
        var sc = d + angDiff * 140;
        if (sc < bestScore) {
          bestScore = sc;
          chosen = cand;
        }
      }
      if (chosen) {
        var trueDmg = 340 + fighter.level * 48;
        applyDamageToEntity(chosen, trueDmg, fighter, "King's Judgment", { trueDamage: true });
        spawnRingEffect(chosen.x, chosen.y, 75, '#f97316', 0.45);
        if (chosen.isJungleMonster) {
          fighter.hp = Math.min(fighter.maxHp, fighter.hp + Math.round(fighter.maxHp * 0.14));
        }
      } else {
        spawnRingEffect(fighter.x + Math.cos(aimAngle) * 180, fighter.y + Math.sin(aimAngle) * 180, 65, '#f97316', 0.35);
      }
      return true;
    }

    if (spell.id === 'hunters_mark') {
      var hmTargets = getEnemyUnits(fighter.team, { includeJungle: true });
      var hmBest = null;
      var hmDist = Infinity;
      for (var hm = 0; hm < hmTargets.length; hm += 1) {
        var hu = hmTargets[hm];
        var hd = Math.hypot(hu.x - fighter.x, hu.y - fighter.y);
        if (hd <= 520) {
          var ha = Math.abs(clampAngleDiff(Math.atan2(hu.y - fighter.y, hu.x - fighter.x), aimAngle));
          if (hd + ha * 160 < hmDist) {
            hmDist = hd + ha * 160;
            hmBest = hu;
          }
        }
      }
      if (hmBest) {
        hmBest.revealedTimer = 5.0;
        hmBest.stealthTimer = 0;
        pushStatus(hmBest, 'mark', 5.0, 0.22, fighter);
        pushStatus(hmBest, 'slow', 3.0, 0.25, fighter);
        spawnRingEffect(hmBest.x, hmBest.y, 64, '#ef4444', 0.45);
        addFloatingText(hmBest.x, hmBest.y - 32, 'MARKED!', '#ef4444', 1.0);
      }
      return true;
    }

    if (spell.id === 'battle_frenzy') {
      fighter.frenzyTimer = 6.0;
      pushStatus(fighter, 'damage_up', 6.0, 0.3, fighter);
      spawnRingEffect(fighter.x, fighter.y, 88, '#ff2e93', 0.5);
      addFloatingText(fighter.x, fighter.y - 30, 'FRENZY!', '#ff2e93', 1.05);
      return true;
    }

    if (spell.id === 'arcane_shot') {
      spawnMobaProjectile({
        ownerId: fighter.id, ownerTeam: fighter.team, owner: fighter,
        x: fighter.x, y: fighter.y, angle: aimAngle, speed: 900,
        radius: 13, damage: 160 + fighter.level * 24, color: '#a855f7', ttl: 0.9,
        pierce: true, heroesAndJungleOnly: true, statusId: 'burn', statusDur: 3.5, statusPot: 14,
        abilityName: 'Arcane Shot',
      });
      return true;
    }

    if (spell.id === 'thunderclap') {
      var txp = fighter.x + Math.cos(aimAngle) * 180;
      var typ = fighter.y + Math.sin(aimAngle) * 180;
      performRadialBurst(fighter, txp, typ, 220, 150 + fighter.level * 20, 'Thunderclap', {
        heroesAndJungleOnly: true,
        statusId: 'stun',
        statusDur: 0.9,
        color: '#eab308',
      });
      return true;
    }

    if (spell.id === 'true_sight') {
      state.revealZones.push({
        team: fighter.team,
        x: fighter.x,
        y: fighter.y,
        radius: 680,
        ttl: 6.0,
      });
      var tsTargets = getEnemyUnits(fighter.team, { includeJungle: true });
      for (var ts = 0; ts < tsTargets.length; ts += 1) {
        var tu = tsTargets[ts];
        if (Math.hypot(tu.x - fighter.x, tu.y - fighter.y) <= 680) {
          tu.revealedTimer = 6.0;
          tu.stealthTimer = 0;
          pushStatus(tu, 'defense_break', 4.5, 0.25, fighter);
        }
      }
      spawnRingEffect(fighter.x, fighter.y, 680, '#2dd4bf', 0.75);
      addFloatingText(fighter.x, fighter.y - 32, 'TRUE SIGHT!', '#2dd4bf', 1.05);
      return true;
    }

    return false;
  }

  function findFighterById(id) {
    if (!state || !id) return null;
    for (var i = 0; i < state.fighters.length; i += 1) {
      if (state.fighters[i].id === id) return state.fighters[i];
    }
    return null;
  }

  function findUnitById(id) {
    if (!state || !id) return null;
    var f = findFighterById(id);
    if (f) return f;
    for (var j = 0; j < state.jungleCamps.length; j += 1) {
      if (state.jungleCamps[j].id === id) return state.jungleCamps[j];
    }
    for (var m = 0; m < state.minions.length; m += 1) {
      if (state.minions[m].id === id) return state.minions[m];
    }
    return null;
  }

  function updateProjectiles(dt) {
    for (var i = state.projectiles.length - 1; i >= 0; i -= 1) {
      var p = state.projectiles[i];
      if (!p.hitIds) p.hitIds = {};
      p.ttl -= dt;

      if (p.homingTarget && p.homingTarget.alive) {
        var hang = Math.atan2(p.homingTarget.y - p.y, p.homingTarget.x - p.x);
        p.vx = Math.cos(hang) * (p.homingSpeed || 600);
        p.vy = Math.sin(hang) * (p.homingSpeed || 600);
      }

      var prevX = p.x;
      var prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.isNetProjectile) {
        if (p.ttl <= 0 || Map.isPointBlocked(p.x, p.y, 10)) {
          state.netTraps.push({
            ownerId: p.ownerId,
            ownerTeam: p.ownerTeam,
            x: p.x,
            y: p.y,
            radius: 34,
            life: 6.0,
          });
          state.projectiles.splice(i, 1);
        }
        continue;
      }

      var removeProj = p.ttl <= 0 || (p.stopOnWall && !p.isTurretShot && Map.isPointBlocked(p.x, p.y, 4));
      var enemyTeam = p.ownerTeam === 'blue' ? 'red' : 'blue';

      function getProjSegmentDist(tx, ty) {
        var pdx = p.x - prevX;
        var pdy = p.y - prevY;
        var plenSq = pdx * pdx + pdy * pdy;
        if (plenSq <= 0.0001) return Math.hypot(tx - p.x, ty - p.y);
        var pt = Math.max(0, Math.min(1, ((tx - prevX) * pdx + (ty - prevY) * pdy) / plenSq));
        return Math.hypot(tx - (prevX + pt * pdx), ty - (prevY + pt * pdy));
      }

      if (!removeProj) {
        // Check Heroes
        for (var f = 0; f < state.fighters.length; f += 1) {
          var h = state.fighters[f];
          if (!h.alive || h.team !== enemyTeam || p.hitIds[h.id]) continue;
          var dist = getProjSegmentDist(h.x, h.y);
          if (dist <= h.radius + p.radius) {
            p.hitIds[h.id] = true;
            var dealtDmg = p.damage;
            if (p.isLastBullet && dist <= (h.radius ? h.radius * 0.75 : 18)) {
              dealtDmg = 360 * (p.owner ? applySkillRankMult(p.owner, 'Space') : 1);
              addFloatingText(h.x, h.y - 22, 'DIRECT CENTER!', '#facc15', 1.15);
            }
            applyDamageToEntity(h, dealtDmg, p.owner || null, p.abilityName || 'Bolt', {
              trueDamage: p.trueDamage,
              statusId: p.statusId,
              statusDur: p.statusDur,
              statusPot: p.statusPot,
              isBasicAttack: p.isBasicAttack,
              ignoreDefense: p.ignoreDefense,
              ignoreDodge: p.ignoreDodge,
              ignoreBetaImmunity: p.ignoreBetaImmunity,
            });
            if (p.statusId && h.alive) pushStatus(h, p.statusId, p.statusDur || 2, p.statusPot || 0.25, p.owner);
            if (p.appliesMark && h.alive) {
              pushStatus(h, 'mark', 5.0, 0.25, p.owner);
              addFloatingText(h.x, h.y - 20, 'MARKED 5s', '#00e5ff', 0.95);
            }
            if (p.chillDuration > 0 && h.alive) {
              pushStatus(h, 'slow', p.chillDuration, 0.32, p.owner);
            }
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
      }

      // Check collision against active enemy Glacius Ice Walls
      if (!removeProj && state.iceWalls && state.iceWalls.length > 0 && !p.isTurretShot) {
        for (var wi = state.iceWalls.length - 1; wi >= 0; wi -= 1) {
          var wall = state.iceWalls[wi];
          if (wall.ownerTeam === p.ownerTeam) continue;
          var wdx = p.x - wall.x;
          var wdy = p.y - wall.y;
          var wCos = Math.cos(-wall.angle);
          var wSin = Math.sin(-wall.angle);
          var lx = wdx * wCos - wdy * wSin;
          var ly = wdx * wSin + wdy * wCos;
          if (Math.abs(lx) <= wall.halfLen + p.radius && Math.abs(ly) <= wall.thickness * 0.5 + p.radius) {
            wall.hp -= Math.max(15, p.damage || 25);
            wall.hitFlashTimer = 0.1;
            if (wall.hp <= 0) {
              pushEffect({ type: 'ring', x: wall.x, y: wall.y, maxRadius: 68, color: '#7dd3fc', ttl: 0.35, maxTtl: 0.35 });
              state.iceWalls.splice(wi, 1);
            }
            if (!p.isLastBullet) {
              removeProj = true;
              break;
            }
          }
        }
      }

      // Check Jungle Camps (unless turret/minion shot)
      if (!removeProj && !p.isTurretShot && !p.isMinionShot) {
        for (var j = 0; j < state.jungleCamps.length; j += 1) {
          var jc = state.jungleCamps[j];
          if (!jc.alive || p.hitIds[jc.id]) continue;
          if (Math.hypot(jc.x - p.x, jc.y - p.y) <= jc.radius + p.radius) {
            p.hitIds[jc.id] = true;
            applyDamageToEntity(jc, p.damage, p.owner || null, p.abilityName || 'Bolt', {
              trueDamage: p.trueDamage,
              statusId: p.statusId,
              statusDur: p.statusDur,
              statusPot: p.statusPot,
              isBasicAttack: p.isBasicAttack,
            });
            if (p.statusId && jc.alive) pushStatus(jc, p.statusId, p.statusDur || 2, p.statusPot || 0.25, p.owner);
            if (p.chillDuration > 0 && jc.alive) pushStatus(jc, 'slow', p.chillDuration, 0.32, p.owner);
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
      }

      // Check Minions (unless Battle Spell restricted to heroes + jungle only!)
      if (!removeProj && !p.heroesAndJungleOnly) {
        for (var m = 0; m < state.minions.length; m += 1) {
          var min = state.minions[m];
          if (!min.alive || min.team !== enemyTeam || p.hitIds[min.id]) continue;
          if (Math.hypot(min.x - p.x, min.y - p.y) <= min.radius + p.radius) {
            p.hitIds[min.id] = true;
            applyDamageToEntity(min, p.damage, p.owner || null, p.abilityName || 'Bolt', {
              trueDamage: p.trueDamage,
              statusId: p.statusId,
              statusDur: p.statusDur,
              statusPot: p.statusPot,
              isBasicAttack: p.isBasicAttack,
            });
            if (p.statusId && min.alive) pushStatus(min, p.statusId, p.statusDur || 2, p.statusPot || 0.25, p.owner);
            if (p.chillDuration > 0 && min.alive) pushStatus(min, 'slow', p.chillDuration, 0.32, p.owner);
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
      }

      // Check Structures (only hero attacks / minion shots — never Battle Spells)
      if (!removeProj && !p.heroesAndJungleOnly && !p.isTurretShot) {
        for (var t = 0; t < state.turrets.length; t += 1) {
          var tur = state.turrets[t];
          if (!tur.alive || tur.team !== enemyTeam || p.hitIds[tur.id] || !Entities.isTurretVulnerable(tur, state.turrets)) continue;
          if (Math.hypot(tur.x - p.x, tur.y - p.y) <= tur.radius + p.radius) {
            p.hitIds[tur.id] = true;
            applyDamageToEntity(tur, p.damage, p.owner || null, p.abilityName || 'Bolt', {
              trueDamage: p.trueDamage,
              isBasicAttack: p.isBasicAttack,
            });
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
        if (!removeProj) {
          for (var c = 0; c < state.cores.length; c += 1) {
            var core = state.cores[c];
            if (!core.alive || core.team !== enemyTeam || p.hitIds[core.id] || !Entities.isCoreVulnerable(core, state.turrets)) continue;
            if (Math.hypot(core.x - p.x, core.y - p.y) <= core.radius + p.radius) {
              p.hitIds[core.id] = true;
              applyDamageToEntity(core, p.damage, p.owner || null, p.abilityName || 'Bolt', {
                trueDamage: p.trueDamage,
                isBasicAttack: p.isBasicAttack,
              });
              if (!p.pierce) {
                removeProj = true;
                break;
              }
            }
          }
        }
      }

      // Check enemy Xeno spectral minions
      if (!removeProj && !p.heroesAndJungleOnly && !p.isTurretShot && !p.isMinionShot) {
        for (var fi = 0; fi < state.fighters.length; fi += 1) {
          var fOwner = state.fighters[fi];
          if (fOwner.team === p.ownerTeam || !fOwner.minions || fOwner.minions.length === 0) continue;
          for (var xi = 0; xi < fOwner.minions.length; xi += 1) {
            var xMin = fOwner.minions[xi];
            var xmKey = 'xm_' + fOwner.id + '_' + xMin.index;
            if (!xMin.alive || p.hitIds[xmKey]) continue;
            if (Math.hypot(xMin.x - p.x, xMin.y - p.y) <= xMin.radius + p.radius) {
              p.hitIds[xmKey] = true;
              applyXenoMinionDamage(xMin, p.damage);
              if (!p.pierce) {
                removeProj = true;
                break;
              }
            }
          }
          if (removeProj) break;
        }
      }

      if (removeProj) {
        state.projectiles.splice(i, 1);
      }
    }
  }

  function updateXenoMinionsMoba(xeno, dt) {
    if (!xeno || !xeno.minions || xeno.minions.length === 0) return;
    var lv = Math.min(20, xeno.level || 1);
    var rankMult = applySkillRankMult(xeno, 'attack');
    var baseDmg = (18 + 0.8 * lv) * rankMult;
    var baseInterval = (900 - 12 * lv) / 1000;
    var enemyTeam = xeno.team === 'blue' ? 'red' : 'blue';

    for (var i = 0; i < xeno.minions.length; i += 1) {
      var m = xeno.minions[i];
      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          var orbitA = (i / 5) * Math.PI * 2;
          m.x = xeno.x + Math.cos(orbitA) * 65;
          m.y = xeno.y + Math.sin(orbitA) * 65;
        }
        continue;
      }

      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.buffTimer > 0) m.buffTimer -= dt;
      if (m.hitFlashTimer > 0) m.hitFlashTimer -= dt;

      var isCharged = m.buffTimer > 0;
      var detectRange = isCharged ? 360 : 260;
      var speed = (xeno.speed || 235) + (xeno.speedStacks || 0) * 10 + (isCharged ? 90 : 0);
      var dmg = baseDmg * (isCharged ? 2 : 1);

      var target = null;
      var bestDist = Infinity;
      for (var j = 0; j < state.fighters.length; j += 1) {
        var cand = state.fighters[j];
        if (!cand.alive || cand.team !== enemyTeam) continue;
        if (!Map.canObserverSeeTarget(xeno.team, cand, state.fighters, state.turrets, state.minions, state.revealZones)) continue;
        if (Math.hypot(cand.x - xeno.x, cand.y - xeno.y) <= detectRange) {
          var dm = Math.hypot(cand.x - m.x, cand.y - m.y);
          if (dm < bestDist) {
            bestDist = dm;
            target = cand;
          }
        }
      }
      if (!target) {
        for (var mm = 0; mm < state.minions.length; mm += 1) {
          var minCand = state.minions[mm];
          if (!minCand.alive || minCand.team !== enemyTeam) continue;
          if (Math.hypot(minCand.x - xeno.x, minCand.y - xeno.y) <= detectRange) {
            var dmm = Math.hypot(minCand.x - m.x, minCand.y - m.y);
            if (dmm < bestDist) {
              bestDist = dmm;
              target = minCand;
            }
          }
        }
      }
      if (!target) {
        for (var jc = 0; jc < state.jungleCamps.length; jc += 1) {
          var jCand = state.jungleCamps[jc];
          if (!jCand.alive) continue;
          if (Math.hypot(jCand.x - xeno.x, jCand.y - xeno.y) <= detectRange) {
            var djm = Math.hypot(jCand.x - m.x, jCand.y - m.y);
            if (djm < bestDist) {
              bestDist = djm;
              target = jCand;
            }
          }
        }
      }

      if (target) {
        var ang = Math.atan2(target.y - m.y, target.x - m.x);
        if (bestDist > (target.radius || 18) + m.radius + 6) {
          m.x += Math.cos(ang) * speed * dt;
          m.y += Math.sin(ang) * speed * dt;
        }
        if (bestDist <= (target.radius || 18) + m.radius + 14 && m.attackCooldown <= 0) {
          m.attackCooldown = baseInterval;
          applyDamageToEntity(target, dmg, xeno, 'Undead Command');
        }
      } else if (m.commandTarget && m.commandTarget.timer > 0) {
        m.commandTarget.timer -= dt;
        var cdx = m.commandTarget.x - m.x;
        var cdy = m.commandTarget.y - m.y;
        if (Math.hypot(cdx, cdy) > 12) {
          var ca = Math.atan2(cdy, cdx);
          m.x += Math.cos(ca) * speed * dt;
          m.y += Math.sin(ca) * speed * dt;
        }
      } else {
        var orbitAngle = (i / 5) * Math.PI * 2 + (state.elapsedSec || 0) * 2.2;
        var destX = xeno.x + Math.cos(orbitAngle) * 65;
        var destY = xeno.y + Math.sin(orbitAngle) * 65;
        var odx = destX - m.x;
        var ody = destY - m.y;
        var odist = Math.hypot(odx, ody);
        if (odist > 4) {
          var mv = Math.min(odist, speed * dt);
          m.x += (odx / odist) * mv;
          m.y += (ody / odist) * mv;
        }
      }
    }
  }

  function updateMobaCombatEntities(dt) {
    // Armed Net Traps (6s duration, 1.8s stun)
    for (var nt = state.netTraps.length - 1; nt >= 0; nt -= 1) {
      var trap = state.netTraps[nt];
      trap.life -= dt;
      var nTriggered = false;
      for (var t = 0; t < state.fighters.length; t += 1) {
        var foe = state.fighters[t];
        if (!foe.alive || foe.team === trap.ownerTeam) continue;
        if (Math.hypot(foe.x - trap.x, foe.y - trap.y) <= trap.radius + foe.radius) {
          applyStunToUnit(foe, 1.8, findFighterById(trap.ownerId));
          addFloatingText(foe.x, foe.y - 20, 'NETTED 1.8s', '#22ff88', 1.0);
          nTriggered = true;
          break;
        }
      }
      if (nTriggered || trap.life <= 0) {
        state.netTraps.splice(nt, 1);
      }
    }

    // Volt Electric Traps
    for (var et = state.electricTraps.length - 1; et >= 0; et -= 1) {
      var eTrap = state.electricTraps[et];
      eTrap.life -= dt;
      if (eTrap.armDelay > 0) {
        eTrap.armDelay -= dt;
        continue;
      }
      var eOwner = findFighterById(eTrap.ownerId);
      var eTriggered = false;
      var eTargets = getEnemyUnits(eTrap.ownerTeam, { includeJungle: true, includeMinions: true });
      for (var ef = 0; ef < eTargets.length; ef += 1) {
        var eFoe = eTargets[ef];
        if (Math.hypot(eFoe.x - eTrap.x, eFoe.y - eTrap.y) <= eTrap.radius + (eFoe.radius || 18)) {
          applyDamageToEntity(eFoe, eTrap.damage, eOwner, 'Electric Trap');
          applyStunToUnit(eFoe, 0.95, eOwner);
          pushEffect({ type: 'emperor_burst', x: eTrap.x, y: eTrap.y, maxRadius: eTrap.radius * 1.15, color: '#fde047', ttl: 0.35, maxTtl: 0.35 });
          eTriggered = true;
          break;
        }
      }
      if (eTriggered || eTrap.life <= 0) {
        state.electricTraps.splice(et, 1);
      }
    }

    // Glacius Frozen Fields
    for (var ff = state.frozenFields.length - 1; ff >= 0; ff -= 1) {
      var field = state.frozenFields[ff];
      field.life -= dt;
      field.tickClock -= dt;
      var fOwnerGl = findFighterById(field.ownerId);
      if (field.tickClock <= 0) {
        field.tickClock = 0.6;
        var fTargets = getEnemyUnits(field.ownerTeam, { includeJungle: true, includeMinions: true });
        for (var gf = 0; gf < fTargets.length; gf += 1) {
          var gFoe = fTargets[gf];
          if (Math.hypot(gFoe.x - field.x, gFoe.y - field.y) <= field.radius + (gFoe.radius || 18)) {
            applyDamageToEntity(gFoe, field.damage, fOwnerGl, 'Frozen Field');
            if (gFoe.alive) {
              pushStatus(gFoe, 'slow', 1.0, 0.32, fOwnerGl);
            }
          }
        }
      }
      if (field.life <= 0) {
        state.frozenFields.splice(ff, 1);
      }
    }

    // Glacius Ice Walls (block enemy heroes/minions & expire)
    for (var iw = state.iceWalls.length - 1; iw >= 0; iw -= 1) {
      var wItem = state.iceWalls[iw];
      wItem.life -= dt;
      if (wItem.hitFlashTimer > 0) wItem.hitFlashTimer -= dt;
      for (var wf = 0; wf < state.fighters.length; wf += 1) {
        var fMove = state.fighters[wf];
        if (!fMove.alive || fMove.team === wItem.ownerTeam) continue;
        var dxw = fMove.x - wItem.x;
        var dyw = fMove.y - wItem.y;
        var cw = Math.cos(-wItem.angle);
        var sw = Math.sin(-wItem.angle);
        var lx = dxw * cw - dyw * sw;
        var ly = dxw * sw + dyw * cw;
        var limitY = wItem.thickness * 0.5 + fMove.radius;
        if (Math.abs(lx) <= wItem.halfLen + fMove.radius && Math.abs(ly) < limitY) {
          var pushSign = ly >= 0 ? 1 : -1;
          var pushAmt = limitY - Math.abs(ly);
          var nAng = wItem.angle + Math.PI / 2;
          fMove.x += Math.cos(nAng) * pushAmt * pushSign;
          fMove.y += Math.sin(nAng) * pushAmt * pushSign;
          Map.clampPosition(fMove, fMove.radius);
        }
      }
      if (wItem.life <= 0 || wItem.hp <= 0) {
        state.iceWalls.splice(iw, 1);
      }
    }

    // Phantom Shadow Clones
    for (var sci = state.shadowClones.length - 1; sci >= 0; sci -= 1) {
      var clone = state.shadowClones[sci];
      clone.life -= dt;
      if (clone.attackCd > 0) clone.attackCd -= dt;
      if (clone.hitFlashTimer > 0) clone.hitFlashTimer -= dt;
      var scOwner = findFighterById(clone.ownerId);
      var scTarget = scOwner ? findNearestVisibleEnemyForAbility(scOwner, clone.x, clone.y, 340, true, true) : null;
      if (scTarget) {
        var sca = Math.atan2(scTarget.y - clone.y, scTarget.x - clone.x);
        clone.angle = sca;
        var scd = Math.hypot(scTarget.x - clone.x, scTarget.y - clone.y);
        if (scd > (scTarget.radius || 18) + clone.radius + 8) {
          clone.x += Math.cos(sca) * 285 * dt;
          clone.y += Math.sin(sca) * 285 * dt;
          Map.clampPosition(clone, clone.radius);
        } else if (clone.attackCd <= 0) {
          clone.attackCd = 0.7;
          pushEffect({ type: 'arc', x: clone.x, y: clone.y, angle: sca, arc: 1.5, radius: 64, color: '#9333ea', ttl: 0.18, maxTtl: 0.18 });
          applyDamageToEntity(scTarget, clone.damage, scOwner, 'Shadow Clone');
        }
      }
      if (clone.life <= 0 || clone.hp <= 0) {
        if (scOwner) {
          pushEffect({ type: 'ring', x: clone.x, y: clone.y, maxRadius: 95, color: '#9333ea', ttl: 0.35, maxTtl: 0.35 });
          var kList = getEnemyUnits(clone.ownerTeam, { includeJungle: true, includeMinions: true });
          for (var sck = 0; sck < kList.length; sck += 1) {
            var kfoe = kList[sck];
            if (Math.hypot(kfoe.x - clone.x, kfoe.y - clone.y) <= 95 + (kfoe.radius || 18)) {
              applyDamageToEntity(kfoe, clone.explosionDamage || 60, scOwner, 'Clone Burst');
            }
          }
        }
        state.shadowClones.splice(sci, 1);
      }
    }

    // Dreadroot Summoned Beasts
    for (var bi = state.beasts.length - 1; bi >= 0; bi -= 1) {
      var beast = state.beasts[bi];
      beast.life -= dt;
      if (beast.attackCd > 0) beast.attackCd -= dt;
      if (beast.hitFlashTimer > 0) beast.hitFlashTimer -= dt;
      var bOwner = findFighterById(beast.ownerId);
      if (bOwner && bOwner.alive && bOwner.regenAuraTimer > 0) {
        beast.hp = Math.min(beast.maxHp, beast.hp + 25 * dt);
      }
      var bTarget = bOwner ? findNearestVisibleEnemyForAbility(bOwner, beast.x, beast.y, 420, true, true) : null;
      if (bTarget) {
        var ba = Math.atan2(bTarget.y - beast.y, bTarget.x - beast.x);
        beast.angle = ba;
        var bd = Math.hypot(bTarget.x - beast.x, bTarget.y - beast.y);
        if (bd > (bTarget.radius || 18) + beast.radius + 8) {
          beast.x += Math.cos(ba) * beast.speed * dt;
          beast.y += Math.sin(ba) * beast.speed * dt;
          Map.clampPosition(beast, beast.radius);
        } else if (beast.attackCd <= 0) {
          beast.attackCd = beast.attackInterval || 0.75;
          pushEffect({ type: 'arc', x: beast.x, y: beast.y, angle: ba, arc: 1.5, radius: beast.radius + 36, color: '#22ff88', ttl: 0.18, maxTtl: 0.18 });
          applyDamageToEntity(bTarget, beast.damage, bOwner, beast.isAlpha ? 'Ancient Beast' : 'Hunting Beast');
          if (beast.isAlpha && bTarget.alive) {
            applyStunToUnit(bTarget, 0.35, bOwner);
          }
        }
      } else if (bOwner && bOwner.alive) {
        var followDist = Math.hypot(bOwner.x - beast.x, bOwner.y - beast.y);
        if (followDist > 75) {
          var fa = Math.atan2(bOwner.y - beast.y, bOwner.x - beast.x);
          beast.angle = fa;
          beast.x += Math.cos(fa) * beast.speed * 0.85 * dt;
          beast.y += Math.sin(fa) * beast.speed * 0.85 * dt;
          Map.clampPosition(beast, beast.radius);
        }
      }
      if (beast.life <= 0 || beast.hp <= 0) {
        state.beasts.splice(bi, 1);
      }
    }

    // Xeno Soul Eater tethers
    for (var se = state.soulEaters.length - 1; se >= 0; se -= 1) {
      var tether = state.soulEaters[se];
      var xeno = findFighterById(tether.ownerId);
      var victim = findUnitById(tether.targetId);
      if (!xeno || !xeno.alive || !victim || !victim.alive || Math.hypot(victim.x - xeno.x, victim.y - xeno.y) > 360) {
        state.soulEaters.splice(se, 1);
        continue;
      }
      tether.life -= dt;
      tether.tickClock += dt;
      if (tether.tickClock >= 0.3) {
        tether.tickClock -= 0.3;
        var removed = applyDamageToEntity(victim, tether.damage || 22, xeno, 'Soul Eater');
        if (removed > 0 && xeno.alive) {
          xeno.hp = Math.min(xeno.maxHp, xeno.hp + removed);
        }
      }
      if (tether.life <= 0) {
        state.soulEaters.splice(se, 1);
      }
    }
  }

  function updateFighterTick(fighter, dt) {
    if (!fighter.alive) {
      if (fighter.deathAnimTimer > 0) {
        fighter.deathAnimTimer = Math.max(0, fighter.deathAnimTimer - dt);
      }
      if (AnimSystem && AnimSystem.updateEntityAnimation) {
        AnimSystem.updateEntityAnimation(fighter, dt, 0, 0);
      }
      fighter.respawnTimer -= dt;
      if (fighter.respawnTimer <= 0) {
        fighter.alive = true;
        fighter.deathAnimTimer = 0;
        fighter.x = fighter.spawnX;
        fighter.y = fighter.spawnY;
        fighter._prevX = fighter.spawnX;
        fighter._prevY = fighter.spawnY;
        fighter.angle = fighter.team === 'blue' ? -Math.PI * 0.25 : Math.PI * 0.75;
        fighter.hp = fighter.maxHp;
        fighter.energy = fighter.maxEnergy;
        fighter.ammo = fighter.maxAmmo;
        fighter.shield = 0;
        fighter.shieldTimer = 0;
        fighter.stealthTimer = 0;
        fighter.revealedTimer = 0;
        fighter.untargetableTimer = 0;
        fighter.towerAggroTimer = 0;
        fighter.dashTimer = 0;
        fighter.dashVx = 0;
        fighter.dashVy = 0;
        fighter.hitFlash = 0;
        fighter.swingAnimTimer = 0;
        fighter.speedBoostTimer = 0;
        fighter.damageBuffTimer = 0;
        fighter.regenAuraTimer = 0;
        fighter.frenzyTimer = 0;
        fighter.divineBlessingTimer = 0;
        fighter.emperorForm = false;
        fighter.emperorTimer = 0;
        fighter.emperorAttackCount = 0;
        fighter.unleashImmunityTimer = 0;
        fighter.storedPreventedDamage = 0;
        fighter.afterimageTimer = 0;
        fighter.speedStacks = 0;
        fighter.speedStackTimer = 0;
        fighter.selfRootTimer = 0;
        fighter.soulStealChannelTimer = 0;
        fighter.soulStealStunIds = [];
        fighter.corruptedLook = null;
        fighter.dodgeTimer = 0;
        fighter.evadeTimer = 0;
        fighter.ccImmuneTimer = 0;
        fighter.chillTimer = 0;
        fighter.freezeTimer = 0;
        fighter.rootSnareTimer = 0;
        fighter.markedTimer = 0;
        fighter.stunTimer = 0;
        fighter.rapidDrawCharging = 0;
        fighter.rapidDrawQueued = false;
        fighter.rapidDrawBurstLeft = 0;
        fighter.rapidDrawBurstTick = 0;
        fighter.divineExecutionCharging = null;
        fighter.rageForm = 1;
        fighter.rageFormTimer = 0;
        fighter.recallTimer = 0;
        fighter.recallTotal = 0;
        fighter.statuses = [];
        if (StatusEffects && StatusEffects.clearAll) {
          StatusEffects.clearAll(fighter);
        }
        if (fighter.hero && fighter.hero.id === 'xeno') {
          initXenoMinions(fighter);
        }
        fighter.recentAttackers = {};
        fighter.lastDamagedById = null;
        spawnRingEffect(fighter.x, fighter.y, 70, fighter.team === 'blue' ? '#38bdf8' : '#ff2e93', 0.45);
        if (AnimSystem && AnimSystem.updateEntityAnimation) {
          AnimSystem.updateEntityAnimation(fighter, 0.016, 0, 0);
        } else if (AnimSystem && AnimSystem.triggerEventAnimation) {
          AnimSystem.triggerEventAnimation(fighter, 'respawn', 0.65);
        }
        if (ElementalVfx && ElementalVfx.emitRespawnBurst) {
          ElementalVfx.emitRespawnBurst(fighter.x, fighter.y, fighter.team === 'blue' ? '#38bdf8' : '#ff2e93');
        }
      }
      return;
    }

    // Cooldowns & timers
    var slots = ['attack', 'Q', 'E', 'R', 'F', 'T', 'Space'];
    for (var s = 0; s < slots.length; s += 1) {
      if (fighter.cooldowns[slots[s]] > 0) fighter.cooldowns[slots[s]] = Math.max(0, fighter.cooldowns[slots[s]] - dt);
    }
    if (fighter.battleSpellCd > 0) fighter.battleSpellCd = Math.max(0, fighter.battleSpellCd - dt);
    if (fighter.hitFlash > 0) fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);
    if (fighter.swingAnimTimer > 0) fighter.swingAnimTimer = Math.max(0, fighter.swingAnimTimer - dt);
    if (fighter.stealthTimer > 0) fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);
    if (fighter.revealedTimer > 0) fighter.revealedTimer = Math.max(0, fighter.revealedTimer - dt);
    if (fighter.untargetableTimer > 0) fighter.untargetableTimer = Math.max(0, fighter.untargetableTimer - dt);
    if (fighter.towerAggroTimer > 0) fighter.towerAggroTimer = Math.max(0, fighter.towerAggroTimer - dt);
    if (fighter.lifelineCd > 0) fighter.lifelineCd = Math.max(0, fighter.lifelineCd - dt);
    if (fighter.speedBoostTimer > 0) fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
    if (fighter.damageBuffTimer > 0) fighter.damageBuffTimer = Math.max(0, fighter.damageBuffTimer - dt);
    if (fighter.frenzyTimer > 0) fighter.frenzyTimer = Math.max(0, fighter.frenzyTimer - dt);
    if (fighter.divineBlessingTimer > 0) fighter.divineBlessingTimer = Math.max(0, fighter.divineBlessingTimer - dt);
    if (fighter.regenAuraTimer > 0) fighter.regenAuraTimer = Math.max(0, fighter.regenAuraTimer - dt);
    if (fighter.selfRootTimer > 0) fighter.selfRootTimer = Math.max(0, fighter.selfRootTimer - dt);
    if (fighter.ccImmuneTimer > 0) fighter.ccImmuneTimer = Math.max(0, fighter.ccImmuneTimer - dt);
    if (fighter.afterimageTimer > 0) fighter.afterimageTimer = Math.max(0, fighter.afterimageTimer - dt);
    if (fighter.evadeTimer > 0) fighter.evadeTimer = Math.max(0, fighter.evadeTimer - dt);
    if (fighter.chillTimer > 0) fighter.chillTimer = Math.max(0, fighter.chillTimer - dt);
    if (fighter.freezeTimer > 0) fighter.freezeTimer = Math.max(0, fighter.freezeTimer - dt);
    if (fighter.rootSnareTimer > 0) fighter.rootSnareTimer = Math.max(0, fighter.rootSnareTimer - dt);
    if (fighter.markedTimer > 0) fighter.markedTimer = Math.max(0, fighter.markedTimer - dt);
    if (fighter.stunTimer > 0) fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
    if (fighter.shieldTimer > 0) {
      fighter.shieldTimer = Math.max(0, fighter.shieldTimer - dt);
      if (fighter.shieldTimer <= 0) fighter.shield = 0;
    }

    if (fighter.speedStackTimer > 0) {
      fighter.speedStackTimer -= dt;
      if (fighter.speedStackTimer <= 0) fighter.speedStacks = 0;
    }

    // Jonathan Dodge slide
    if (fighter.dodgeTimer > 0) {
      fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
      fighter.x += Math.cos(fighter.dodgeAngle || fighter.angle) * 850 * dt;
      fighter.y += Math.sin(fighter.dodgeAngle || fighter.angle) * 850 * dt;
      Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
    }

    // Jonathan Rapid Draw charge & volley firing (manual reload ONLY via E Dodge, matching Arena Mode)
    if (fighter.rapidDrawCharging > 0) {
      fighter.rapidDrawCharging -= dt;
      if (fighter.rapidDrawCharging <= 0) {
        fighter.rapidDrawCharging = 0;
        if (fighter.rapidDrawQueued) {
          fighter.rapidDrawQueued = false;
          fighter.rapidDrawBurstLeft = Math.min(6, fighter.ammo);
          fighter.rapidDrawBurstTick = 0;
        }
      }
    }
    if (fighter.rapidDrawBurstLeft > 0) {
      fighter.rapidDrawBurstTick -= dt;
      if (fighter.rapidDrawBurstTick <= 0) {
        if (fighter.ammo > 0) {
          fighter.ammo -= 1;
          fighter.rapidDrawBurstLeft -= 1;
          fighter.rapidDrawBurstTick = 0.09;
          var rdDmg = 28 * (fighter.rapidDrawDamageMult || 1);
          spawnMobaProjectile({
            ownerId: fighter.id,
            ownerTeam: fighter.team,
            owner: fighter,
            x: fighter.x,
            y: fighter.y,
            angle: fighter.rapidDrawAngle || fighter.angle,
            speed: 1100,
            ttl: 1.1,
            radius: 6,
            damage: rdDmg,
            abilityName: 'Rapid Draw',
          });
          if (fighter.isPlayer && Audio) Audio.playSfx('attack');
        } else {
          fighter.rapidDrawBurstLeft = 0;
        }
      }
    }

    // Beta Emperor Form drain & Unleash immunity release
    if (fighter.emperorForm) {
      fighter.emperorMeter = Math.max(0, (fighter.emperorMeter || 0) - 5 * dt);
      if (fighter.emperorMeter <= 0) {
        triggerBetaDeadlock(fighter);
      }
    }
    if (fighter.unleashImmunityTimer > 0) {
      fighter.unleashImmunityTimer -= dt;
      if (fighter.unleashImmunityTimer <= 0) {
        fighter.unleashImmunityTimer = 0;
        if (fighter.storedPreventedDamage > 0) {
          performRadialBurst(fighter, fighter.x, fighter.y, 350, fighter.storedPreventedDamage, 'Unleash Release', {
            knockback: 240,
            color: '#facc15',
          });
          fighter.storedPreventedDamage = 0;
        }
      }
    }

    // Xeno Soul Steal completion
    if (fighter.soulStealChannelTimer > 0) {
      fighter.soulStealChannelTimer -= dt;
      if (fighter.soulStealChannelTimer <= 0) {
        fighter.soulStealChannelTimer = 0;
        var ssDmg = fighter.soulStealDamage || 170;
        var palette = ['#22ff88', '#00e5ff', '#ff2e93', '#facc15', '#a855f7'];
        var patterns = ['stripes', 'dots', 'ring'];
        var ssFoes = getEnemyUnits(fighter.team, { includeJungle: true, includeMinions: true });
        for (var ssi = 0; ssi < ssFoes.length; ssi += 1) {
          var tUnit = ssFoes[ssi];
          if (Math.hypot(tUnit.x - fighter.x, tUnit.y - fighter.y) <= 300) {
            applyDamageToEntity(tUnit, ssDmg, fighter, 'Soul Steal');
            if (tUnit.isHero && tUnit.alive) {
              tUnit.corruptedLook = {
                color: palette[Math.floor(Math.random() * palette.length)],
                pattern: patterns[Math.floor(Math.random() * patterns.length)],
              };
            }
          }
        }
      }
    }

    // Rage Break Through updates
    if (fighter.hero && fighter.hero.id === 'rage') {
      if (fighter.rageForm >= 4) {
        fighter.ccImmuneTimer = Math.max(fighter.ccImmuneTimer || 0, 0.5);
      }
      if (fighter.rageForm > 1) {
        fighter.rageFormTimer -= dt;
        if (fighter.rageFormTimer <= 0) {
          fighter.rageForm = 1;
          fighter.rageFormTimer = 0;
          addFloatingText(fighter.x, fighter.y - 22, 'FORM RESET: WARRIOR', '#94a3b8', 0.95);
        }
      }
      if (fighter.divineExecutionCharging) {
        var ch = fighter.divineExecutionCharging;
        var exTarget = findFighterById(ch.targetId);
        if (!exTarget || !exTarget.alive) {
          fighter.divineExecutionCharging = null;
        } else {
          var chDist = Math.hypot(exTarget.x - fighter.x, exTarget.y - fighter.y);
          var chAngle = Math.atan2(exTarget.y - fighter.y, exTarget.x - fighter.x);
          fighter.angle = chAngle;
          var chStep = 1100 * dt;
          if (chDist <= chStep + 45 || chDist < 65) {
            fighter.x = exTarget.x - Math.cos(chAngle) * 35;
            fighter.y = exTarget.y - Math.sin(chAngle) * 35;
            Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
            var exDmg = ch.damage;
            fighter.divineExecutionCharging = null;
            pushEffect({
              type: 'shockwave',
              x: exTarget.x,
              y: exTarget.y,
              maxRadius: 180,
              color: '#f59e0b',
              ttl: 0.45,
              maxTtl: 0.45,
            });
            applyDamageToEntity(exTarget, exDmg, fighter, 'Divine Execution', {
              isDivineExecution: true,
              ignoreImmunity: fighter.rageForm >= 5,
              ignoreDodge: fighter.rageForm >= 5,
              ignoreBetaImmunity: fighter.rageForm >= 5,
            });
          } else {
            fighter.x += Math.cos(chAngle) * chStep;
            fighter.y += Math.sin(chAngle) * chStep;
            Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
            if (Math.random() < 0.6) {
              pushEffect({
                type: 'slash',
                x: fighter.x,
                y: fighter.y,
                angle: chAngle,
                maxRadius: 28,
                color: '#f59e0b',
                ttl: 0.2,
                maxTtl: 0.2,
              });
            }
          }
        }
      }
    }

    // Resource regen + Fountain rapid heal
    fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + fighter.energyRegen * dt);
    if (fighter.hero.resourceType === 'shadow') fighter.shadowEnergy = Math.min(100, (fighter.shadowEnergy || 0) + 9 * dt);
    if (fighter.hero.resourceType === 'charge') fighter.electricCharge = Math.min(100, (fighter.electricCharge || 0) + 10 * dt);
    if (fighter.hero.resourceType === 'nature') fighter.natureEnergy = Math.min(100, (fighter.natureEnergy || 0) + 9 * dt);

    if (Map.isInTeamFountain(fighter, fighter.team)) {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + fighter.maxHp * 0.22 * dt);
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + fighter.maxEnergy * 0.35 * dt);
      fighter.shadowEnergy = Math.min(100, (fighter.shadowEnergy || 0) + 35 * dt);
      fighter.electricCharge = Math.min(100, (fighter.electricCharge || 0) + 35 * dt);
      fighter.natureEnergy = Math.min(100, (fighter.natureEnergy || 0) + 35 * dt);
    }

    // Status Effects ticks (uses StatusEffects.update with onDotTick / onHealTick)
    if (StatusEffects && StatusEffects.update) {
      StatusEffects.update(fighter, dt, {
        onDotTick: function (target, dmg, ef) {
          var src = ef && ef.sourceId ? findFighterById(ef.sourceId) : null;
          applyDamageToEntity(target, dmg, src, (ef && ef.id) || 'dot', { isDot: true, ignoreDefense: true, ignoreDodge: true });
        },
        onHealTick: function (target, amt) {
          target.hp = Math.min(target.maxHp, target.hp + amt);
        },
      });
    }

    // Xeno Minions Update
    if (fighter.hero && fighter.hero.id === 'xeno') {
      updateXenoMinionsMoba(fighter, dt);
    }

    // Recall channel tick
    if (fighter.recallTimer > 0) {
      fighter.recallTimer -= dt;
      if (fighter.recallTimer <= 0) {
        fighter.recallTimer = 0;
        fighter.recallTotal = 0;
        spawnRingEffect(fighter.x, fighter.y, 70, '#00e5ff', 0.4);
        fighter.x = fighter.spawnX;
        fighter.y = fighter.spawnY;
        fighter._prevX = fighter.spawnX;
        fighter._prevY = fighter.spawnY;
        spawnRingEffect(fighter.x, fighter.y, 70, '#22ff88', 0.5);
        addFloatingText(fighter.x, fighter.y - 32, 'RECALLED TO BASE', '#22ff88', 0.95);
      }
    }

    // Dash motion
    if (fighter.dashTimer > 0) {
      fighter.dashTimer = Math.max(0, fighter.dashTimer - dt);
      if (Number.isFinite(fighter.dashVx) && Number.isFinite(fighter.dashVy)) {
        fighter.x += fighter.dashVx * dt;
        fighter.y += fighter.dashVy * dt;
      }
      if (fighter.dashIgnoreWalls) {
        Map.clampPosition(fighter, fighter.radius);
      } else {
        Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
      }
    }

    Map.clampPosition(fighter, fighter.radius);

    var prevX = Number.isFinite(fighter._prevX) ? fighter._prevX : fighter.x;
    var prevY = Number.isFinite(fighter._prevY) ? fighter._prevY : fighter.y;
    var vx = dt > 0 ? (fighter.x - prevX) / dt : 0;
    var vy = dt > 0 ? (fighter.y - prevY) / dt : 0;
    fighter._prevX = fighter.x;
    fighter._prevY = fighter.y;

    if (AnimSystem && AnimSystem.updateEntityAnimation) {
      AnimSystem.updateEntityAnimation(fighter, dt, vx, vy);
    }
  }

  function moveFighter(fighter, moveX, moveY, dt) {
    if (!fighter || !fighter.alive || fighter.dashTimer > 0 || fighter.dodgeTimer > 0 || fighter.divineExecutionCharging) return;
    if (!Number.isFinite(moveX) || !Number.isFinite(moveY) || !Number.isFinite(dt) || dt <= 0) return;
    if (isMovementBlocked(fighter)) {
      return;
    }
    var mag = Math.hypot(moveX, moveY);
    if (!Number.isFinite(mag) || mag < 0.04) return;

    if (fighter.recallTimer > 0 && !fighter.recallFast) {
      cancelRecall(fighter);
    }

    var nx = moveX / Math.max(1, mag);
    var ny = moveY / Math.max(1, mag);
    var spd;
    if (fighter.evadeTimer > 0) {
      spd = 390 + ((fighter.customStats && fighter.customStats.speedBonus) || 0);
    } else {
      var base = fighter.emperorForm ? Math.max(fighter.speed, 280) : fighter.speed;
      spd = base + (fighter.speedStacks || 0) * 10;
      if (fighter.hero && fighter.hero.id === 'rage') {
        if (fighter.rageForm >= 5) spd *= 1.45;
        else if (fighter.rageForm >= 4) spd *= 1.35;
      }
      if (fighter.stealthTimer > 0) spd *= 1.28;
      if (fighter.regenAuraTimer > 0) spd *= 1.15;
      if (fighter.speedBoostTimer > 0) spd *= 1.25;
      var slowAmt = getEffectPotency(fighter, 'slow');
      if (!slowAmt && (fighter.chillTimer || 0) > 0) slowAmt = 0.32;
      var spdUp = getEffectPotency(fighter, 'speed_up');
      var rageCcImmune = fighter.hero && fighter.hero.id === 'rage' && fighter.rageForm >= 4;
      spd *= rageCcImmune ? Math.max(1, 1 + spdUp) : Math.max(0.42, 1 + spdUp - slowAmt);
    }

    fighter.x += nx * spd * dt;
    fighter.y += ny * spd * dt;
    Map.resolveCollision(fighter, fighter.radius, state.turrets, state.cores);
  }

  function startMatch(config) {
    var cfg = config || {};
    var playerTeam = cfg.playerTeam === 'red' ? 'red' : 'blue';
    var enemyTeam = playerTeam === 'blue' ? 'red' : 'blue';
    var playerHeroId = cfg.playerHeroId || 'sovereign';
    var playerSpellId = cfg.playerSpellId || 'vital_surge';
    var difficulty = cfg.difficulty || 'normal';

    if (ParticleEngine && ParticleEngine.clear) {
      ParticleEngine.clear();
    }

    state = {
      mode: 'classic_5v5',
      playerTeam: playerTeam,
      enemyTeam: enemyTeam,
      difficulty: difficulty,
      elapsedSec: 0,
      waveTimer: 2.0,
      waveNumber: 0,
      goldTrickleTimer: 0,
      minionCounter: 0,
      projCounter: 0,
      matchOver: false,
      winnerTeam: null,
      endReason: null,
      teamKills: { blue: 0, red: 0 },
      teamTurretsDestroyed: { blue: 0, red: 0 },
      turrets: Entities.createTurrets(),
      cores: Entities.createCores(),
      jungleCamps: Entities.createJungleCamps(),
      minions: [],
      projectiles: [],
      delayedTasks: [],
      netTraps: [],
      soulEaters: [],
      shadowClones: [],
      electricTraps: [],
      frozenFields: [],
      iceWalls: [],
      beasts: [],
      monochromeTimer: 0,
      entitySeq: 1,
      effects: [],
      particles: [],
      floatingTexts: [],
      revealZones: [],
      fighters: [],
      player: null,
      camera: { x: 0, y: 0 },
    };

    var allHeroIds = HEROES.map(function (h) { return h.id; });
    function pickDistinctHeroes(firstId, count) {
      var chosen = firstId ? [firstId] : [];
      var pool = allHeroIds.filter(function (id) { return id !== firstId; });
      // Deterministic shuffle using Math.random
      for (var i = pool.length - 1; i > 0; i -= 1) {
        var r = Math.floor(Math.random() * (i + 1));
        var tmp = pool[i];
        pool[i] = pool[r];
        pool[r] = tmp;
      }
      while (chosen.length < count && pool.length > 0) {
        chosen.push(pool.shift());
      }
      return chosen;
    }

    var lanesAssign = ['top', 'mid', 'jungle', 'bot', 'bot'];
    var botNames = ['Kaelen', 'Vespera', 'Drakon', 'Lyra', 'Zephyr', 'Nyx', 'Orion', 'Soren', 'Valen', 'Astra'];
    var botSpells = Data.BATTLE_SPELLS.map(function (s) { return s.id; });

    var playerTeamRoster = Array.isArray(cfg.allyHeroIds) && cfg.allyHeroIds.length === 4
      ? [playerHeroId].concat(cfg.allyHeroIds)
      : pickDistinctHeroes(playerHeroId, 5);
    var enemyTeamRoster = Array.isArray(cfg.enemyHeroIds) && cfg.enemyHeroIds.length === 5
      ? cfg.enemyHeroIds.slice()
      : pickDistinctHeroes(null, 5);

    var blueRoster = playerTeam === 'blue' ? playerTeamRoster : enemyTeamRoster;
    var redRoster = playerTeam === 'red' ? playerTeamRoster : enemyTeamRoster;

    for (var b = 0; b < 5; b += 1) {
      var isHumanBlue = playerTeam === 'blue' && b === 0;
      var bf = createMobaFighter({
        id: isHumanBlue ? 'player' : 'blue_bot_' + b,
        name: isHumanBlue ? (cfg.playerName || 'Player') : botNames[b],
        heroId: blueRoster[b],
        team: 'blue',
        lane: isHumanBlue ? 'mid' : lanesAssign[b],
        slotIndex: b,
        isPlayer: isHumanBlue,
        spellId: isHumanBlue ? playerSpellId : botSpells[(b * 3 + 1) % botSpells.length],
        cosmetics: isHumanBlue ? cfg.playerCosmetics : null,
      });
      state.fighters.push(bf);
      if (isHumanBlue) state.player = bf;
    }

    for (var r = 0; r < 5; r += 1) {
      var isHumanRed = playerTeam === 'red' && r === 0;
      var rf = createMobaFighter({
        id: isHumanRed ? 'player' : 'red_bot_' + r,
        name: isHumanRed ? (cfg.playerName || 'Player') : botNames[5 + r],
        heroId: redRoster[r],
        team: 'red',
        lane: isHumanRed ? 'mid' : lanesAssign[r],
        slotIndex: r,
        isPlayer: isHumanRed,
        spellId: isHumanRed ? playerSpellId : botSpells[(r * 2 + 4) % botSpells.length],
        cosmetics: isHumanRed ? cfg.playerCosmetics : null,
      });
      state.fighters.push(rf);
      if (isHumanRed) state.player = rf;
    }

    centerCameraOnPlayer();
    return state;
  }

  function centerCameraOnPlayer(canvas) {
    if (!state || !state.player) return;
    var vw = (canvas && canvas.width > 0) ? canvas.width : (typeof window !== 'undefined' && window.innerWidth) || 1280;
    var vh = (canvas && canvas.height > 0) ? canvas.height : (typeof window !== 'undefined' && window.innerHeight) || 720;
    var p = state.player;
    var px = Number.isFinite(p.x) ? p.x : p.spawnX || Data.MAP_WIDTH * 0.5;
    var py = Number.isFinite(p.y) ? p.y : p.spawnY || Data.MAP_HEIGHT * 0.5;
    var maxCamX = Math.max(0, Data.MAP_WIDTH - vw);
    var maxCamY = Math.max(0, Data.MAP_HEIGHT - vh);
    state.camera.x = Math.max(0, Math.min(maxCamX, px - vw / 2));
    state.camera.y = Math.max(0, Math.min(maxCamY, py - vh / 2));
  }

  function step(dt, inputState, settings, canvas) {
    if (!state || state.matchOver) return;

    activeSettings = settings || null;
    if (ParticleEngine && ParticleEngine.update) {
      ParticleEngine.update(dt);
    }

    state.elapsedSec += dt;
    if (state.monochromeTimer > 0) {
      state.monochromeTimer = Math.max(0, state.monochromeTimer - dt);
    }

    // Delayed multi-hit tasks (Beta After Attack / Emperor Flurry / Volt Thunderstorm)
    for (var dtIdx = state.delayedTasks.length - 1; dtIdx >= 0; dtIdx -= 1) {
      state.delayedTasks[dtIdx].delay -= dt;
      if (state.delayedTasks[dtIdx].delay <= 0) {
        var taskFn = state.delayedTasks[dtIdx].fn;
        state.delayedTasks.splice(dtIdx, 1);
        if (typeof taskFn === 'function') taskFn();
      }
    }

    // Gold trickle (+3 gold/sec for all heroes)
    state.goldTrickleTimer += dt;
    if (state.goldTrickleTimer >= 1.0) {
      state.goldTrickleTimer -= 1.0;
      for (var gf = 0; gf < state.fighters.length; gf += 1) {
        if (state.fighters[gf].isHero) state.fighters[gf].matchGold += 3;
      }
    }

    // Minion waves every 24s
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) {
      state.waveTimer = 24.0;
      Entities.spawnWave(state);
    }

    // Reveal zones decay
    for (var rz = state.revealZones.length - 1; rz >= 0; rz -= 1) {
      state.revealZones[rz].ttl -= dt;
      if (state.revealZones[rz].ttl <= 0) state.revealZones.splice(rz, 1);
    }

    // Update Human Player Input
    var p = state.player;
    if (p && p.alive && inputState) {
      if (inputState.mouseAimActive) {
        var wx = inputState.mouseX + state.camera.x;
        var wy = inputState.mouseY + state.camera.y;
        p.angle = Math.atan2(wy - p.y, wx - p.x);
      } else if (Math.abs(inputState.moveX) > 0.05 || Math.abs(inputState.moveY) > 0.05) {
        p.angle = Math.atan2(inputState.moveY, inputState.moveX);
      }

      moveFighter(p, inputState.moveX, inputState.moveY, dt);

      if (inputState.attackHeld) {
        triggerAbility(p, 'attack', null, Boolean(settings && settings.autoAim));
      }
      while (inputState.queuedCasts && inputState.queuedCasts.length > 0) {
        var cast = inputState.queuedCasts.shift();
        if (cast.slot === 'moba_spell') {
          triggerBattleSpell(p, cast.aimOverride, Boolean(settings && settings.autoAim));
        } else {
          triggerAbility(p, cast.slot, cast.aimOverride, Boolean(settings && settings.autoAim));
        }
      }
    } else if (inputState && inputState.queuedCasts) {
      inputState.queuedCasts.length = 0;
    }

    // Update Bots & All Hero Ticks
    var MobaAI = window.BOK.MobaAI;
    for (var f = 0; f < state.fighters.length; f += 1) {
      var h = state.fighters[f];
      updateFighterTick(h, dt);
      if (!h.isPlayer && MobaAI && MobaAI.updateBot) {
        MobaAI.updateBot(h, dt, state);
      }
    }

    // Minions, Turrets, Cores, Jungle Camps, Combat Summons/Traps, Projectiles
    var dmgCb = { applyDamageToEntity: applyDamageToEntity };
    Entities.updateMinions(state, dt, dmgCb);
    Entities.updateStructures(state, dt, dmgCb);
    Entities.updateJungleCamps(state, dt, dmgCb);
    updateMobaCombatEntities(dt);
    updateProjectiles(dt);

    // Visual effects decay
    for (var e = state.effects.length - 1; e >= 0; e -= 1) {
      state.effects[e].ttl -= dt;
      if (state.effects[e].ttl <= 0) state.effects.splice(e, 1);
    }
    for (var pt = state.particles.length - 1; pt >= 0; pt -= 1) {
      var pr = state.particles[pt];
      pr.ttl -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.ttl <= 0) state.particles.splice(pt, 1);
    }
    for (var ft = state.floatingTexts.length - 1; ft >= 0; ft -= 1) {
      var txt = state.floatingTexts[ft];
      txt.ttl -= dt;
      txt.y -= 28 * dt;
      if (txt.ttl <= 0) state.floatingTexts.splice(ft, 1);
    }

    // Camera tracking player
    if (canvas && p) {
      centerCameraOnPlayer(canvas);
    }
  }

  function render(ctx, canvas, settings, skillAim) {
    if (!state || !ctx || !canvas) return;
    var vw = canvas.width;
    var vh = canvas.height;
    var p = state.player;

    Map.renderWorld(ctx, state.camera, vw, vh, state.elapsedSec, settings, state.playerTeam, p);
    Entities.renderEntities(ctx, state.camera, vw, vh, state, p);

    ctx.save();
    ctx.translate(-state.camera.x, -state.camera.y);

    // True Sight reveal rings
    for (var rz = 0; rz < state.revealZones.length; rz += 1) {
      var z = state.revealZones[rz];
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Glacius Frozen Fields
    for (var ff = 0; ff < state.frozenFields.length; ff += 1) {
      var fld = state.frozenFields[ff];
      ctx.save();
      ctx.translate(fld.x, fld.y);
      ctx.beginPath();
      ctx.arc(0, 0, fld.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Glacius Ice Walls
    for (var iw = 0; iw < state.iceWalls.length; iw += 1) {
      var wl = state.iceWalls[iw];
      ctx.save();
      ctx.translate(wl.x, wl.y);
      ctx.rotate(wl.angle);
      ctx.shadowColor = '#7dd3fc';
      ctx.shadowBlur = 12;
      ctx.fillStyle = wl.hitFlashTimer > 0 ? '#ffffff' : 'rgba(56, 189, 248, 0.72)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.fillRect(-wl.halfLen, -wl.thickness * 0.5, wl.halfLen * 2, wl.thickness);
      ctx.strokeRect(-wl.halfLen, -wl.thickness * 0.5, wl.halfLen * 2, wl.thickness);
      ctx.fillStyle = 'rgba(5, 10, 24, 0.85)';
      ctx.fillRect(-26, -wl.thickness * 0.5 - 8, 52, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-26, -wl.thickness * 0.5 - 8, 52 * Math.max(0, wl.hp / (wl.maxHp || 280)), 4);
      ctx.restore();
    }

    // Volt Electric Traps
    for (var et = 0; et < state.electricTraps.length; et += 1) {
      var etrap = state.electricTraps[et];
      ctx.save();
      ctx.translate(etrap.x, etrap.y);
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, etrap.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.11)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      ctx.restore();
    }

    // Jonathan Armed Net Traps
    for (var nt = 0; nt < state.netTraps.length; nt += 1) {
      var trap = state.netTraps[nt];
      ctx.save();
      ctx.translate(trap.x, trap.y);
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, trap.radius, trap.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 0, trap.radius * 0.45, trap.radius, 0, 0, Math.PI * 2);
      ctx.moveTo(-trap.radius, 0);
      ctx.lineTo(trap.radius, 0);
      ctx.moveTo(0, -trap.radius);
      ctx.lineTo(0, trap.radius);
      ctx.stroke();
      ctx.restore();
    }

    // Xeno Soul Eater tethers
    for (var se = 0; se < state.soulEaters.length; se += 1) {
      var tether = state.soulEaters[se];
      var sXeno = findFighterById(tether.ownerId);
      var sVictim = findUnitById(tether.targetId);
      if (sXeno && sVictim && sXeno.alive && sVictim.alive) {
        ctx.save();
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(sXeno.x, sXeno.y);
        ctx.lineTo(sVictim.x, sVictim.y);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#a855f7';
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#f3e8ff';
        ctx.stroke();
        var spinT = (state.elapsedSec || 0) * 8;
        ctx.beginPath();
        ctx.arc(sVictim.x, sVictim.y, (sVictim.radius || 18) + 10, spinT, spinT + Math.PI * 1.4);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Phantom Shadow Clones
    for (var sci = 0; sci < state.shadowClones.length; sci += 1) {
      var scl = state.shadowClones[sci];
      ctx.save();
      ctx.translate(scl.x, scl.y);
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(0, 0, scl.radius, 0, Math.PI * 2);
      ctx.fillStyle = scl.hitFlashTimer > 0 ? '#ffffff' : '#1e1b4b';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#c084fc';
      ctx.stroke();
      ctx.rotate(scl.angle || 0);
      if (Combat && Combat.drawWeaponGraphic) {
        Combat.drawWeaponGraphic(ctx, 'shadow_daggers', '#9333ea', scl.radius - 2, 0.85, false);
      }
      ctx.restore();
    }

    // Dreadroot Summoned Beasts
    for (var bi = 0; bi < state.beasts.length; bi += 1) {
      var bst = state.beasts[bi];
      ctx.save();
      ctx.translate(bst.x, bst.y);
      ctx.shadowColor = '#22ff88';
      ctx.shadowBlur = bst.isAlpha ? 12 : 7;
      ctx.rotate(bst.angle || 0);
      ctx.beginPath();
      ctx.moveTo(bst.radius * 1.15, 0);
      ctx.lineTo(-bst.radius * 0.7, -bst.radius * 0.85);
      ctx.lineTo(-bst.radius * 0.4, 0);
      ctx.lineTo(-bst.radius * 0.7, bst.radius * 0.85);
      ctx.closePath();
      ctx.fillStyle = bst.hitFlashTimer > 0 ? '#ffffff' : bst.isAlpha ? '#14532d' : '#064e3b';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#22ff88';
      ctx.stroke();
      ctx.restore();
    }

    // Heroes (MOBA rendering with AnimSystem pose/weapon kinematics & custom skins/status indicators)
    for (var i = 0; i < state.fighters.length; i += 1) {
      var f = state.fighters[i];
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y)) {
        Map.clampPosition(f, f.radius);
      }
      var isDying = !f.alive && f.deathAnimTimer > 0;
      if (!f.alive && !isDying) continue;
      if (f.x + 150 < state.camera.x || f.x - 150 > state.camera.x + vw || f.y + 150 < state.camera.y || f.y - 150 > state.camera.y + vh) {
        continue;
      }

      var visible = true;
      if (f.alive) {
        visible = Map.canObserverSeeTarget(state.playerTeam, f, state.fighters, state.turrets, state.minions, state.revealZones);
        if (!visible) continue;
      } else if (f.team !== state.playerTeam) {
        // Dead enemy fades cleanly if last seen in range
        if (f.stealthTimer > 0) continue;
      }

      var animSt = f._anim || (AnimSystem ? AnimSystem.ensureAnimState(f) : null);
      var pose = animSt && animSt.pose ? animSt.pose : null;
      var offX = pose && Number.isFinite(pose.offsetX) ? pose.offsetX : 0;
      var offY = pose && Number.isFinite(pose.offsetY) ? pose.offsetY : 0;
      var evScale = pose && Number.isFinite(pose.eventScale) ? pose.eventScale : 1;
      var sx = (pose && Number.isFinite(pose.stretchX) ? pose.stretchX : 1) * evScale;
      var sy = (pose && Number.isFinite(pose.stretchY) ? pose.stretchY : 1) * evScale;
      var tilt = pose && Number.isFinite(pose.bodyTilt) ? pose.bodyTilt : 0;
      var wAngOff = pose && Number.isFinite(pose.weaponAngleOffset) ? pose.weaponAngleOffset : 0;
      var wThrust = pose && Number.isFinite(pose.weaponThrustOffset) ? pose.weaponThrustOffset : 0;

      var teamColor = f.team === 'blue' ? '#38bdf8' : '#ff2e93';
      var skinStyle = Combat && Combat.resolveSkinStyle
        ? Combat.resolveSkinStyle(f.cosmetics && f.cosmetics.skinId, f.hero.color)
        : { outlineColor: f.hero.color, glowColor: f.hero.color, weaponColor: f.hero.color, particleStyle: 'none' };
      var heroColor = f.corruptedLook ? f.corruptedLook.color : (skinStyle.outlineColor || f.hero.color);
      var weaponColor = f.corruptedLook ? f.corruptedLook.color : (skinStyle.weaponColor || f.hero.color);

      var bodyAlpha = 1;
      if (isDying) {
        bodyAlpha = Math.max(0, Math.min(1, f.deathAnimTimer / 0.52));
        if (pose && Number.isFinite(pose.alpha)) bodyAlpha = Math.min(bodyAlpha, Math.max(0.05, pose.alpha));
      } else {
        if (f.stealthTimer > 0) bodyAlpha = f.team === state.playerTeam ? 0.48 : 0.3;
        if (f.afterimageTimer > 0) bodyAlpha *= 0.52;
        if (pose && Number.isFinite(pose.alpha) && pose.alpha < 1) {
          bodyAlpha *= Math.max(0.72, pose.alpha);
        }
      }

      ctx.save();
      ctx.translate(f.x + offX, f.y + offY);

      // 1. Hero body, aura, and rings (stealth/death/respawn alpha isolated from UI indicators)
      ctx.save();
      ctx.globalAlpha = bodyAlpha;

      // Player underfoot dashed ring
      if (f.alive && f.isPlayer) {
        ctx.beginPath();
        ctx.arc(0, 0, f.radius + 9, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 255, 104, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (pose && pose.eventGlow) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, f.radius + 14 * evScale, 0, Math.PI * 2);
        ctx.strokeStyle = pose.eventGlow;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.72 * bodyAlpha;
        ctx.stroke();
        ctx.restore();
      }

      // Team ring
      ctx.beginPath();
      ctx.arc(0, 0, f.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = teamColor;
      ctx.lineWidth = f.isPlayer ? 2.6 : 1.9;
      ctx.stroke();

      // Arena-matching Hero State Aura Rings (Emperor, Unleash Immunity, Regen Aura, Freeze)
      if (f.alive && (f.emperorForm || f.unleashImmunityTimer > 0 || f.regenAuraTimer > 0 || f.freezeTimer > 0)) {
        ctx.beginPath();
        ctx.arc(0, 0, f.radius + 11, 0, Math.PI * 2);
        ctx.strokeStyle =
          f.freezeTimer > 0
            ? '#7dd3fc'
            : f.regenAuraTimer > 0
            ? '#22ff88'
            : f.unleashImmunityTimer > 0
            ? '#facc15'
            : f.emperorForm
            ? '#ff2244'
            : 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Cosmetic skin aura particles
      if (f.alive && !f.corruptedLook && Combat && Combat.drawSkinAuraParticles) {
        Combat.drawSkinAuraParticles(ctx, f.radius + 2, skinStyle, state.elapsedSec);
      }

      // Rage Break Through visual forms (Forms 1..5)
      if (f.alive && f.hero.id === 'rage' && Combat && Combat.drawRageFormVisuals) {
        Combat.drawRageFormVisuals(ctx, f);
      }

      // Recall channeling ring
      if (f.alive && f.recallTimer > 0 && f.recallTotal > 0) {
        var rProg = 1 - f.recallTimer / f.recallTotal;
        ctx.beginPath();
        ctx.arc(0, 0, f.radius + 13, -Math.PI * 0.5, -Math.PI * 0.5 + rProg * Math.PI * 2);
        ctx.strokeStyle = f.recallFast ? '#facc15' : '#00e5ff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Jonathan Evade spinning aura ring
      if (f.alive && f.evadeTimer > 0) {
        ctx.save();
        ctx.rotate((state.elapsedSec || 0) * 5);
        ctx.beginPath();
        ctx.arc(0, 0, f.radius + 14, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([12, 8]);
        ctx.stroke();
        ctx.restore();
      }

      // Hero emblem & signature weapon with AnimSystem squash/stretch & weapon kinematics
      ctx.save();
      ctx.rotate(tilt);
      ctx.scale(sx, sy);

      if (Combat && Combat.drawHeroEmblem) {
        Combat.drawHeroEmblem(ctx, f.hero, f.radius + 2, {
          color: heroColor,
          hitFlash: f.hitFlash > 0,
          corruptedLook: f.corruptedLook,
          showDiamonds: true,
        });
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
        ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : heroColor;
        ctx.fill();
      }

      if (Combat && Combat.drawWeaponGraphic) {
        ctx.save();
        ctx.rotate((Number.isFinite(f.angle) ? f.angle : 0) + wAngOff);
        Combat.drawWeaponGraphic(ctx, f.hero.weapon, weaponColor, f.radius - 2 + wThrust, 0.95, f.emperorForm);
        ctx.restore();
      }
      ctx.restore();
      ctx.restore(); // End bodyAlpha scope

      // 2. Hero UI Indicators (ONLY shown for living heroes; kept at crisp full opacity)
      if (f.alive) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);

        var barW = 54;
        var barH = 6;
        var hpRatio = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
        var trailHp = animSt && typeof animSt.displayHp === 'number' ? animSt.displayHp : f.hp;
        var trailRatio = Math.max(hpRatio, Math.min(1, trailHp / Math.max(1, f.maxHp)));
        var topY = -f.radius - 16;

        ctx.beginPath();
        ctx.arc(-barW / 2 - 10, topY + 3, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = '#070c1b';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = teamColor;
        ctx.stroke();
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(String(f.level), -barW / 2 - 10, topY + 3.5);

        ctx.fillStyle = 'rgba(7, 11, 24, 0.92)';
        ctx.fillRect(-barW / 2, topY, barW, barH);
        if (trailRatio > hpRatio + 0.004) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(-barW / 2, topY, barW * trailRatio, barH);
        }
        ctx.fillStyle = f.isPlayer ? '#38ff68' : teamColor;
        ctx.fillRect(-barW / 2, topY, barW * hpRatio, barH);

        var activeShield = Math.max(0, (f.shield || 0) + (f.shieldHp || 0));
        if (activeShield > 0) {
          var shieldRatio = Math.min(1, activeShield / Math.max(100, f.maxHp * 0.4));
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(-barW / 2, topY - 3, barW * shieldRatio, 2.5);
        }

        if (Combat && Combat.drawHexNameplate) {
          var plateText = f.isPlayer ? (f.name || f.hero.name).toUpperCase() + ' · YOU' : f.hero.name.toUpperCase();
          Combat.drawHexNameplate(ctx, 0, topY - 12, plateText, teamColor, {
            showCrown: f.isPlayer,
            crownColor: '#facc15',
            emblemId: f.cosmetics ? f.cosmetics.mainEmblemId : null,
          });
        }

        if (EffectVisuals && EffectVisuals.renderEntityEffects) {
          EffectVisuals.renderEntityEffects(ctx, f, topY - 32);
        }

        ctx.restore();
      }

      ctx.restore();

      // Xeno Spectral Skull Minions (rendered in world space when Xeno is visible & alive)
      if (f.alive && f.minions && f.minions.length > 0) {
        for (var xm = 0; xm < f.minions.length; xm += 1) {
          var xMin = f.minions[xm];
          if (!xMin.alive) continue;
          ctx.save();
          ctx.translate(xMin.x, xMin.y);
          var mColor = xMin.hitFlashTimer > 0 ? '#ffffff' : xMin.buffTimer > 0 ? '#22ff88' : '#a855f7';
          ctx.beginPath();
          ctx.arc(0, 0, xMin.radius + 3, 0, Math.PI * 2);
          ctx.strokeStyle = mColor;
          ctx.lineWidth = xMin.buffTimer > 0 ? 2.4 : 1.5;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(0, -xMin.radius * 0.85);
          ctx.lineTo(xMin.radius * 0.72, -xMin.radius * 0.35);
          ctx.lineTo(xMin.radius * 0.56, xMin.radius * 0.35);
          ctx.lineTo(xMin.radius * 0.32, xMin.radius * 0.78);
          ctx.lineTo(-xMin.radius * 0.32, xMin.radius * 0.78);
          ctx.lineTo(-xMin.radius * 0.56, xMin.radius * 0.35);
          ctx.lineTo(-xMin.radius * 0.72, -xMin.radius * 0.35);
          ctx.closePath();
          ctx.fillStyle = xMin.hitFlashTimer > 0 ? '#ffffff' : xMin.buffTimer > 0 ? '#bbf7d0' : '#ede9fe';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = mColor;
          ctx.stroke();

          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(-4, -2.5, 2.6, 3);
          ctx.fillRect(1.4, -2.5, 2.6, 3);
          ctx.restore();
        }
      }
    }

    // Projectiles
    for (var pi = 0; pi < state.projectiles.length; pi += 1) {
      var prj = state.projectiles[pi];
      if (AnimSystem && AnimSystem.renderProjectileItem) {
        AnimSystem.renderProjectileItem(ctx, prj, activeSettings || settings);
      } else {
        ctx.beginPath();
        ctx.arc(prj.x, prj.y, prj.radius, 0, Math.PI * 2);
        ctx.fillStyle = prj.color || '#00e5ff';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Combat & Ring visual effects via shared AnimSystem renderer
    for (var ei = 0; ei < state.effects.length; ei += 1) {
      var ef = state.effects[ei];
      var prog = 1 - ef.ttl / (ef.maxTtl || 0.35);
      if (AnimSystem && AnimSystem.renderEffectItem) {
        AnimSystem.renderEffectItem(ctx, ef, prog, activeSettings || settings);
      } else {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, (ef.maxRadius || 60) * (0.25 + prog * 0.75), 0, Math.PI * 2);
        ctx.strokeStyle = ef.color || '#00e5ff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Particles
    for (var ki = 0; ki < state.particles.length; ki += 1) {
      var ptc = state.particles[ki];
      ctx.save();
      ctx.globalAlpha = Math.max(0, ptc.ttl / ptc.maxTtl);
      ctx.fillStyle = ptc.color;
      ctx.beginPath();
      ctx.arc(ptc.x, ptc.y, ptc.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Damage / Gold / Level text
    if (!settings || settings.showDamageNumbers !== false) {
      for (var fi = 0; fi < state.floatingTexts.length; fi += 1) {
        var ft = state.floatingTexts[fi];
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.ttl / ft.maxTtl);
        ctx.fillStyle = ft.color;
        ctx.font = '800 ' + Math.round(13 * ft.scale) + 'px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    ctx.restore();

    // Render pooled particle engine in screen space (handles its own camera translation)
    if (ParticleEngine && ParticleEngine.render) {
      ParticleEngine.render(ctx, state.camera, vw, vh, activeSettings || settings);
    }

    // Render skill drag-aim telegraph in screen space (Combat.renderAimTelegraph translates by -camera)
    if (p && p.alive && skillAim && skillAim.active) {
      if (skillAim.slot === 'moba_spell') {
        var spDef = Data.getSpellById(p.battleSpellId);
        if (spDef) {
          var spColor = skillAim.cancelled ? '#ef4444' : spDef.color || '#38bdf8';
          var spSoft = skillAim.cancelled ? 'rgba(239, 68, 68, 0.16)' : 'rgba(56, 189, 248, 0.16)';
          ctx.save();
          ctx.translate(-state.camera.x, -state.camera.y);
          ctx.strokeStyle = spColor;
          ctx.fillStyle = spSoft;
          ctx.shadowColor = spColor;
          ctx.shadowBlur = 10;
          ctx.lineWidth = 2.4;
          if (spDef.mode === 'aim') {
            var spLen = Math.min(360, spDef.range || 290);
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(skillAim.angle || p.angle || 0);
            var bW = 14;
            var tL = 22;
            var bodyL = Math.max(30, spLen - tL);
            ctx.beginPath();
            ctx.moveTo(p.radius + 6, -bW * 0.5);
            ctx.lineTo(bodyL, -bW * 0.5);
            ctx.lineTo(bodyL, -bW);
            ctx.lineTo(spLen, 0);
            ctx.lineTo(bodyL, bW);
            ctx.lineTo(bodyL, bW * 0.5);
            ctx.lineTo(p.radius + 6, bW * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else {
            var spRad = spDef.range > 0 ? Math.min(260, spDef.range) : p.radius + 32;
            ctx.beginPath();
            ctx.arc(p.x, p.y, spRad, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (Combat && Combat.renderAimTelegraph) {
        Combat.renderAimTelegraph(ctx, state.camera, p, skillAim);
      }
    }

    // Beta King Form Unleash monochrome battlefield flash
    if (state.monochromeTimer > 0 && vw && vh) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, 0, vw, vh);
      ctx.restore();
    }
  }

  // Architectural readiness hook for future 5v5 multiplayer server synchronization
  function getProtocolContract() {
    return {
      protocolVersion: 'moba-v1',
      mode: 'classic_5v5',
      authoritativeTickHz: 20,
      teams: ['blue', 'red'],
      maxPlayersPerTeam: 5,
      capabilities: ['draft', 'lane_waypoints', 'turret_tiers', 'core_objective', 'battle_spells', 'match_shop'],
    };
  }

  function getSnapshot() {
    if (!state) return null;
    return {
      elapsedSec: state.elapsedSec,
      matchOver: state.matchOver,
      winnerTeam: state.winnerTeam,
      teamKills: state.teamKills,
      teamTurretsDestroyed: state.teamTurretsDestroyed,
      fighters: state.fighters.map(function (f) {
        return {
          id: f.id,
          team: f.team,
          heroId: f.hero.id,
          level: f.level,
          kills: f.kills,
          deaths: f.deaths,
          assists: f.assists,
          creepScore: f.creepScore,
          matchGold: f.matchGold,
          x: Math.round(f.x),
          y: Math.round(f.y),
          hp: Math.round(f.hp),
        };
      }),
    };
  }

  return {
    startMatch: startMatch,
    centerCameraOnPlayer: centerCameraOnPlayer,
    step: step,
    render: render,
    getState: function () {
      return state;
    },
    setCallbacks: function (cbs) {
      onMatchFinished = cbs && cbs.onMatchFinished;
      onKillFeed = cbs && cbs.onKillFeed;
    },
    triggerAbility: triggerAbility,
    triggerBattleSpell: triggerBattleSpell,
    upgradeSkill: upgradeSkill,
    buyShopItem: buyShopItem,
    sellShopItem: sellShopItem,
    getBuyUpgradeCost: getBuyUpgradeCost,
    startRecall: startRecall,
    moveFighter: moveFighter,
    applyDamageToEntity: applyDamageToEntity,
    getProtocolContract: getProtocolContract,
    getSnapshot: getSnapshot,
  };
})();

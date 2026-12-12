/**
 * BATTLE OF KINGS — Combat, Hero Mechanics, Minions, Traps & Renderer
 * Implements exact defense, XP/leveling, Swordmaster, Beta, Xeno, and Jonathan mechanics.
 */
window.BOK = window.BOK || {};

window.BOK.Combat = (function () {
  var CONFIG = window.BOK.CONFIG;
  var Arena = window.BOK.Arena;
  var Audio = window.BOK.Audio;
  var Monsters = window.BOK.Monsters;
  var StatusEffects = window.BOK.StatusEffects;
  var PowerUps = window.BOK.PowerUps;
  var EffectVisuals = window.BOK.EffectVisuals;
  var VfxConfig = window.BOK.VfxConfig;
  var ParticleEngine = window.BOK.ParticleEngine;
  var ElementalVfx = window.BOK.ElementalVfx;
  var AnimSystem = window.BOK.AnimSystem;
  function getRageKit() {
    return window.BOK.RageKit;
  }

  var projectiles = [];
  var effects = [];
  var particles = [];
  var netTraps = [];
  var soulEaters = [];
  var shadowClones = [];
  var electricTraps = [];
  var frozenFields = [];
  var iceWalls = [];
  var beasts = [];
  var delayedTasks = [];
  var floatingTexts = [];
  var cameraShakeAmount = 0;
  var monochromeTimer = 0;
  var activeEventId = null;
  var activeSettings = null;
  var entitySeq = 1;
  var onChestBrokenCb = null;

  function setActiveSettings(s) {
    activeSettings = s || null;
  }

  function setChestBrokenCallback(fn) {
    onChestBrokenCb = fn;
  }

  function setActiveEvent(eventId) {
    activeEventId = eventId || null;
  }

  function getActiveEvent() {
    return activeEventId;
  }

  function getQualityPreset(settings) {
    var presets = CONFIG.QUALITY_PRESETS || {};
    var key = settings && settings.quality && presets[settings.quality] ? settings.quality : 'medium';
    return presets[key] || { maxParticles: 110, shadowBlur: true, ambientCount: 24 };
  }

  function spawnSparkBurst(x, y, color, count, speed, settings) {
    var effSettings = settings || activeSettings;
    if (ParticleEngine) {
      ParticleEngine.spawnBurst('sparks', x, y, count || 6, {
        speed: speed || 180,
        color: color || '#00e5ff',
        radius: 2.8,
        life: 0.3,
      }, effSettings);
      return;
    }
    if (effSettings && effSettings.reducedVfx) return;
    var preset = getQualityPreset(effSettings);
    var maxP = preset.maxParticles || 110;
    if (particles.length >= maxP) return;
    var n = Math.min(count || 6, Math.max(1, maxP - particles.length));
    for (var i = 0; i < n; i += 1) {
      var a = Math.random() * Math.PI * 2;
      var sp = (speed || 180) * (0.45 + Math.random() * 0.75);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        radius: 1.8 + Math.random() * 2.2,
        color: color || '#00e5ff',
        life: 0.24 + Math.random() * 0.2,
        maxLife: 0.44,
      });
    }
  }

  function spawnEliminationBurst(x, y, color, settings) {
    var effSettings = settings || activeSettings;
    if (ElementalVfx) {
      ElementalVfx.emitExplosion(x, y, color || '#ffffff', 95, effSettings);
      return;
    }
    var count = effSettings && effSettings.reducedVfx ? 5 : 14;
    spawnSparkBurst(x, y, color || '#ffffff', count, 260, effSettings);
  }

  function pushEffect(ef) {
    effects.push(ef);
  }

  function getMonsterCombatApi() {
    return {
      pushEffect: pushEffect,
      spawnFloatingText: spawnFloatingText,
      spawnSparkBurst: spawnSparkBurst,
      applyDamage: applyDamage,
      grantXp: grantXp,
    };
  }

  function reset() {
    projectiles = [];
    effects = [];
    particles = [];
    netTraps = [];
    soulEaters = [];
    shadowClones = [];
    electricTraps = [];
    frozenFields = [];
    iceWalls = [];
    beasts = [];
    delayedTasks = [];
    floatingTexts = [];
    cameraShakeAmount = 0;
    monochromeTimer = 0;
    activeEventId = null;
    if (ParticleEngine) ParticleEngine.clear();
    if (PowerUps) PowerUps.reset();
  }

  function createDefaultStats(hero) {
    var usesEnergy = hero && hero.resourceType === 'energy';
    var isRage = hero && hero.id === 'rage';
    return {
      usesEnergy: Boolean(usesEnergy),
      maxHp: isRage ? 680 : CONFIG.BASE_HEALTH,
      attackMult: 1,
      attackPct: 0,
      speedBonus: 0,
      defense: isRage ? 20 : CONFIG.BASE_DEFENSE,
      physicalDefense: isRage ? 22 : CONFIG.BASE_DEFENSE,
      magicDefense: isRage ? 16 : CONFIG.BASE_DEFENSE,
      maxEnergy: usesEnergy ? CONFIG.BASE_ENERGY : 0,
      energyRegen: usesEnergy ? CONFIG.ENERGY_REGEN_PER_SEC : 0,
      cdrPct: 0,
      monsterDmgPct: 0,
      lifestealPct: 0,
      executionerPct: 0,
      farmBonusPct: 0,
    };
  }

  function createFighter(id, name, hero, isPlayer, spawn, isDummy, customizationOpts) {
    var custom = customizationOpts || {};
    var stats = custom.stats ? Object.assign(createDefaultStats(hero), custom.stats) : createDefaultStats(hero);
    var cosmetics = custom.cosmetics
      ? {
          skinId: custom.cosmetics.skinId || 'default',
          mainEmblemId: custom.cosmetics.mainEmblemId || 'crown',
          secondaryEmblemId: custom.cosmetics.secondaryEmblemId || null,
        }
      : { skinId: 'default', mainEmblemId: 'crown', secondaryEmblemId: null };

    var fighter = {
      id: id,
      name: name,
      hero: hero,
      isPlayer: isPlayer,
      isDummy: Boolean(isDummy),
      x: spawn.x,
      y: spawn.y,
      angle: 0,
      radius: CONFIG.BASE_ENTITY_RADIUS,

      cosmetics: cosmetics,
      combatStats: stats,

      level: 1,
      xp: 0,
      xpToNext: CONFIG.XP_PER_LEVEL,
      skillPoints: 0,
      skillRanks: { Q: 1, E: 1, R: 1, F: 1, T: 1, Space: 1 },

      maxHp: stats.maxHp,
      hp: stats.maxHp,
      maxEnergy: stats.usesEnergy ? stats.maxEnergy : CONFIG.BASE_ENERGY,
      energy: stats.usesEnergy ? stats.maxEnergy : CONFIG.BASE_ENERGY,

      alive: true,
      respawnTimer: 0,
      spawnShieldTimer: isPlayer ? CONFIG.SPAWN_SHIELD_SECONDS : 0,
      hitFlashTimer: 0,

      // Crowd control & mobility states
      stunTimer: 0,
      selfRootTimer: 0,
      ccImmuneTimer: 0,
      afterimageTimer: 0,
      evadeTimer: 0,
      dodgeTimer: 0,
      dodgeAngle: 0,
      stealthTimer: 0,
      speedBoostTimer: 0,
      chillTimer: 0,
      freezeTimer: 0,
      rootSnareTimer: 0,
      regenAuraTimer: 0,

      // Status & marks (centralized StatusEffects + legacy scalar sync)
      markedTimer: 0,
      damageBuffTimer: 0,
      corruptedLook: null, // Randomized colors/pattern from Xeno Soul Steal
      effects: [],
      shieldHp: 0,
      _appliedHitIds: {},

      // Swordmaster Battle Instinct
      speedStacks: 0,
      speedStackTimer: 0,

      // Beta mechanics
      swordCharge: 0,
      emperorMeter: 0,
      emperorForm: false,
      emperorAttackCount: 0,
      unleashImmunityTimer: 0,
      storedPreventedDamage: 0,

      // Jonathan mechanics
      ammo: 12,
      maxAmmo: 12,
      hawkEyeHits: 0,
      rapidDrawCharging: 0,
      rapidDrawQueued: false,
      rapidDrawAngle: 0,
      rapidDrawBurstLeft: 0,
      rapidDrawBurstTick: 0,

      // Xeno minions & channel
      minions: [],
      soulStealChannelTimer: 0,
      soulStealStunIds: [],

      // v2.0 Hero resources
      shadowEnergy: 100,
      maxShadowEnergy: 100,
      electricCharge: 100,
      maxElectricCharge: 100,
      natureEnergy: 100,
      maxNatureEnergy: 100,

      // Rage Break Through & abilities
      rageForm: 1,
      rageFormTimer: 0,
      divineBlessingTimer: 0,
      divineBlessingHealCapRemaining: 0,
      divineExecutionCharging: null,
      execCastSeq: 0,
      execAwardedCastId: 0,

      kills: 0,
      deaths: 0,
      damageDealt: 0,

      cooldowns: { attack: 0, Q: 0, E: 0, R: 0, F: 0, T: 0, Space: 0 },

      // Sandbox toggles
      godMode: false,
      noCooldowns: false,

      ai: {
        decisionTimer: 0,
        targetId: null,
        wanderAngle: Math.random() * Math.PI * 2,
        wanderTimer: 0,
        strafeDir: Math.random() < 0.5 ? 1 : -1,
        sidestepTimer: 0,
      },
    };

    if (hero.id === 'xeno' && !isDummy) {
      initXenoMinions(fighter);
    }

    return fighter;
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
      });
    }
  }

  function getFighterSpeed(fighter) {
    if (fighter.isDummy) return 0;
    if (fighter.dodgeTimer > 0) return 850;
    var isRageCcImmune = fighter.hero && fighter.hero.id === 'rage' && fighter.rageForm >= 4;
    var mods = StatusEffects ? StatusEffects.getModifiers(fighter) : null;
    if (mods && !mods.canMove && !isRageCcImmune) return 0;
    if (!isRageCcImmune) {
      if (
        fighter.stunTimer > 0 ||
        fighter.freezeTimer > 0 ||
        fighter.rootSnareTimer > 0 ||
        fighter.selfRootTimer > 0 ||
        fighter.afterimageTimer > 0
      ) {
        return 0;
      }
    }
    if (fighter.evadeTimer > 0) return 390;

    var RageKit = getRageKit();
    var isRage = RageKit && RageKit.isRageHero(fighter);
    var base = fighter.emperorForm ? 280 : (isRage ? RageKit.BASE_STATS.moveSpeed : CONFIG.BASE_SPEED);
    var bonus = fighter.combatStats ? fighter.combatStats.speedBonus || 0 : 0;
    var speed = base + bonus + fighter.speedStacks * 10;
    if (isRage) {
      speed *= RageKit.getMoveSpeedMultiplier(fighter.rageForm);
    }
    if (fighter.stealthTimer > 0) speed *= 1.28;
    if (fighter.regenAuraTimer > 0) speed *= 1.15;
    if (mods) {
      speed *= (isRageCcImmune ? Math.max(1, mods.speedMultiplier) : mods.speedMultiplier);
    } else {
      if (fighter.speedBoostTimer > 0) speed *= 1.25;
      if (fighter.chillTimer > 0 && !isRageCcImmune) speed *= 0.68;
    }
    return Math.max(0, speed);
  }

  function grantXp(fighter, amount) {
    if (!fighter.alive || fighter.isDummy) return;
    var RageKit = getRageKit();
    var isRage = RageKit && RageKit.isRageHero(fighter);
    if (isRage && fighter.level >= RageKit.BASE_STATS.maxLevel) {
      fighter.xp = 0;
      return;
    }
    fighter.xp += amount;

    while (fighter.xp >= fighter.xpToNext) {
      if (isRage && fighter.level >= RageKit.BASE_STATS.maxLevel) {
        fighter.xp = 0;
        break;
      }
      fighter.xp -= fighter.xpToNext;
      fighter.level += 1;
      fighter.skillPoints += 1;
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + CONFIG.LEVEL_UP_HEAL);
      fighter.energy = fighter.maxEnergy;

      effects.push({
        type: 'ring',
        x: fighter.x,
        y: fighter.y,
        maxRadius: 72,
        color: CONFIG.COLORS.GOLD,
        life: 0.45,
        maxLife: 0.45,
      });
      if (AnimSystem) AnimSystem.triggerEventAnim(fighter, 'levelup', 0.55);
      if (ParticleEngine) {
        ParticleEngine.spawnBurst('light_bursts', fighter.x, fighter.y, 7, { speed: 120, color: '#facc15', radius: 4, life: 0.42 }, activeSettings);
      }

      spawnFloatingText(fighter.x, fighter.y - 10, 'LEVEL ' + fighter.level, CONFIG.COLORS.GOLD);
      if (fighter.isPlayer) {
        Audio.playSfx('levelup');
      }
    }
  }

  function upgradeSkill(fighter, slot) {
    if (!fighter) return false;
    var ab = fighter.hero.abilities[slot];
    if (!ab || ab.maxRank <= 1) return false;
    if (fighter.level < (ab.unlockLevel || 1)) return false;
    var currentRank = fighter.skillRanks[slot] || 1;
    if (currentRank >= ab.maxRank || (fighter.skillPoints || 0) <= 0) return false;

    fighter.skillRanks[slot] = currentRank + 1;
    fighter.skillPoints -= 1;
    if (Audio) Audio.playSfx('ui');
    return true;
  }

  function getScaledAbilityStats(fighter, slot, ability) {
    var rank = fighter.skillRanks[slot] || 1;
    var atkMult = fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1;
    var RageKit = getRageKit();
    if (RageKit && RageKit.isRageHero(fighter)) {
      var itemCdr = fighter.combatStats ? fighter.combatStats.cdrPct || 0 : 0;
      var rageEffectCd = slot !== 'attack' && StatusEffects ? StatusEffects.getModifiers(fighter).cooldownMultiplier : 1;
      return {
        damageMult: atkMult,
        attackMult: atkMult,
        cooldown: RageKit.getEffectiveCooldown(slot, ability.cooldown, itemCdr, rageEffectCd, fighter.rageForm, rank),
      };
    }
    var rankDmgMult = ability.maxRank > 1 ? 1 + 0.2 * (rank - 1) : 1;
    var rankCdMult = ability.maxRank > 1 ? 1 - 0.1 * (rank - 1) : 1;
    var cdrMult = slot !== 'attack' && fighter.combatStats ? Math.max(0.5, 1 - (fighter.combatStats.cdrPct || 0)) : 1;
    var effectCdMult = slot !== 'attack' && StatusEffects ? StatusEffects.getModifiers(fighter).cooldownMultiplier : 1;
    return {
      damageMult: rankDmgMult * atkMult,
      attackMult: atkMult,
      cooldown: Math.max(0.05, ability.cooldown * rankCdMult * cdrMult * effectCdMult),
    };
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 26,
      text: text,
      color: color,
      life: 0.75,
    });
  }

  function applyStun(target, duration, sourceId) {
    var rageCcImmune = target.hero && target.hero.id === 'rage' && target.rageForm >= 4;
    if (!target.alive || target.ccImmuneTimer > 0 || target.evadeTimer > 0 || rageCcImmune) return;
    if (StatusEffects) {
      StatusEffects.apply(target, 'stun', { duration: duration, sourceId: sourceId || null });
    } else {
      target.stunTimer = Math.max(target.stunTimer, duration);
    }
  }

  function applyKnockback(attacker, target, force) {
    var rageCcImmune = target.hero && target.hero.id === 'rage' && target.rageForm >= 4;
    if (!target.alive || target.isDummy || target.ccImmuneTimer > 0 || target.evadeTimer > 0 || rageCcImmune) return;
    var dx = target.x - attacker.x;
    var dy = target.y - attacker.y;
    var dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      target.x += (dx / dist) * (force * 0.16);
      target.y += (dy / dist) * (force * 0.16);
      Arena.resolveEntityCollision(target);
      if (AnimSystem) AnimSystem.triggerKnockback(target, Math.atan2(dy, dx), 0.22);
    }
  }

  function applyPull(attacker, target, force) {
    var rageCcImmune = target.hero && target.hero.id === 'rage' && target.rageForm >= 4;
    if (
      !target.alive ||
      target.isDummy ||
      target.ccImmuneTimer > 0 ||
      target.evadeTimer > 0 ||
      rageCcImmune ||
      (StatusEffects && StatusEffects.has(target, 'immunity'))
    ) {
      return;
    }
    var RageKit = getRageKit();
    if (RageKit && RageKit.pullEntitySafe) {
      RageKit.pullEntitySafe(
        attacker,
        target,
        force,
        function (nx, ny, r) {
          return Arena.isPointBlocked(nx, ny, r);
        },
        function (t) {
          Arena.resolveEntityCollision(t);
        }
      );
      return;
    }
    var dx = attacker.x - target.x;
    var dy = attacker.y - target.y;
    var dist = Math.hypot(dx, dy);
    if (dist > 1) {
      var moveDist = Math.min(force, Math.max(0, dist - (attacker.radius + target.radius + 15)));
      target.x += (dx / dist) * moveDist;
      target.y += (dy / dist) * moveDist;
      target.x = Math.max(50, Math.min(CONFIG.ARENA_WIDTH - 50, target.x));
      target.y = Math.max(50, Math.min(CONFIG.ARENA_HEIGHT - 50, target.y));
      Arena.resolveEntityCollision(target);
    }
  }

  function onSuccessfulHeroHit(attacker, target, isBasicAttack) {
    if (!attacker || attacker.id === target.id) return;

    // Swordmaster Battle Instinct
    if (attacker.hero.id === 'sovereign' && isBasicAttack) {
      attacker.speedStacks = Math.min(3, attacker.speedStacks + 1);
      attacker.speedStackTimer = 2.0;
    }

    // Beta Sword Charge & Emperor Meter
    if (attacker.hero.id === 'beta') {
      attacker.swordCharge = Math.min(100, attacker.swordCharge + 8);
      if (!attacker.emperorForm) {
        attacker.emperorMeter = Math.min(100, attacker.emperorMeter + 10);
        if (attacker.emperorMeter >= 100) {
          attacker.emperorForm = true;
          attacker.emperorAttackCount = 0;
          spawnFloatingText(attacker.x, attacker.y - 12, 'EMPEROR FORM', '#ff2244');
          effects.push({
            type: 'ring',
            x: attacker.x,
            y: attacker.y,
            maxRadius: 110,
            color: '#ff2244',
            life: 0.5,
            maxLife: 0.5,
          });
          if (AnimSystem) AnimSystem.triggerEventAnim(attacker, 'transform', 0.65);
          if (ElementalVfx) ElementalVfx.emitExplosion(attacker.x, attacker.y, '#ff2244', 95, activeSettings);
        }
      }
    }

    // Jonathan Hawk Eye (every 5 hero hits restores 25% missing health)
    if (attacker.hero.id === 'jonathan' && !target.isDummy) {
      attacker.hawkEyeHits += 1;
      if (attacker.hawkEyeHits >= 5) {
        attacker.hawkEyeHits = 0;
        var missing = Math.max(0, attacker.maxHp - attacker.hp);
        var heal = Math.round(missing * 0.25);
        effects.push({
          type: 'hawk_reticle',
          x: attacker.x,
          y: attacker.y,
          maxRadius: 38,
          color: '#facc15',
          life: 0.45,
          maxLife: 0.45,
        });
        if (heal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
          spawnFloatingText(attacker.x, attacker.y - 12, '+' + heal + ' HP', '#22ff88');
        }
      }
    }
  }

  /**
   * Normal damage rule:
   * - Subtracts 10 defense, rounds, minimum 1 damage.
   * - Marked targets take +25% incoming damage and lose normal 10 defense reduction.
   * - Certain skills bypass defense / Dodge / Beta immunity.
   */
  function applyDamage(attacker, target, rawDamage, abilityName, fighters, onKill, settings, opts) {
    var options = opts ? Object.assign({}, opts) : {};
    var RageKit = getRageKit();
    if (!target.alive || target.godMode || target.spawnShieldTimer > 0) return 0;

    // Rage Immortal Form (Form 5) bypasses enemy hero invulnerability and untargetability
    if (RageKit && RageKit.canBypassInvulnOnTarget(attacker, target)) {
      options.ignoreImmunity = true;
      options.ignoreDodge = true;
      options.ignoreBetaImmunity = true;
      options.ignoreUntargetable = true;
    }

    if (target.untargetableTimer > 0 && !options.ignoreUntargetable) {
      return 0;
    }

    // Immunity buff/power-up blocks ordinary incoming damage
    if (StatusEffects && StatusEffects.has(target, 'immunity') && !options.ignoreImmunity) {
      spawnFloatingText(target.x, target.y, 'IMMUNE', '#c084fc');
      return 0;
    }

    // Dodge invincibility against ordinary damage
    if (target.dodgeTimer > 0 && !options.ignoreDodge) {
      spawnFloatingText(target.x, target.y, 'DODGED', '#00e5ff');
      return 0;
    }

    // Beta Emperor Form Unleash stored-damage immunity
    if (target.unleashImmunityTimer > 0 && !options.ignoreBetaImmunity) {
      var prevented = Math.max(1, Math.round(rawDamage));
      target.storedPreventedDamage += prevented;
      spawnFloatingText(target.x, target.y, 'STORED +' + prevented, '#facc15');
      return 0;
    }

    var attackerMods = attacker && StatusEffects ? StatusEffects.getModifiers(attacker) : null;
    var targetMods = StatusEffects ? StatusEffects.getModifiers(target) : null;

    // Blind miss chance on direct attacks
    if (!options.isDot && attackerMods && attackerMods.isBlind && Math.random() < attackerMods.blindMissChance * 0.45) {
      spawnFloatingText(target.x, target.y, 'MISS', '#a855f7');
      return 0;
    }

    var incoming = rawDamage;
    if (attackerMods) {
      incoming *= attackerMods.outgoingDamageMultiplier;
    } else if (attacker && attacker.damageBuffTimer > 0) {
      incoming *= 1 + (CONFIG.TREASURE_CHEST ? CONFIG.TREASURE_CHEST.damageBuffPct : 0.2);
    }

    if (
      attacker &&
      attacker.combatStats &&
      attacker.combatStats.executionerPct > 0 &&
      target.hp / Math.max(1, target.maxHp) < 0.4
    ) {
      incoming *= 1 + attacker.combatStats.executionerPct;
    }

    if (RageKit) {
      incoming = RageKit.applyOutgoingDamageMultiplier(incoming, attacker, options);
    }

    var bypassDefense = Boolean(options.ignoreDefense);
    if (targetMods) {
      incoming *= targetMods.incomingDamageMultiplier;
      if (targetMods.isMarked) bypassDefense = true;
    } else if (target.markedTimer > 0) {
      incoming *= 1.25;
      bypassDefense = true;
    }

    var baseDef = target.combatStats ? target.combatStats.defense : CONFIG.BASE_DEFENSE;
    var targetDef = targetMods ? Math.max(0, baseDef * targetMods.defenseMultiplier) : baseDef;
    var finalDmg = bypassDefense
      ? Math.max(1, Math.round(incoming))
      : Math.max(1, Math.round(incoming - targetDef));

    // Absorb against Temporary Shield before subtracting HP
    var hpDmg = finalDmg;
    var absorbedShield = 0;
    if (StatusEffects && target.shieldHp > 0 && !options.ignoreShield) {
      var absorbRes = StatusEffects.absorbDamage(target, finalDmg);
      hpDmg = absorbRes.remainingDamage;
      absorbedShield = absorbRes.absorbed;
      if (absorbedShield > 0 && (!settings || settings.showDamageNumbers)) {
        spawnFloatingText(target.x, target.y - 16, 'SHD -' + Math.round(absorbedShield), '#38bdf8');
      }
    }

    var actualRemoved = Math.min(target.hp, hpDmg);
    target.hp -= hpDmg;
    target.hitFlashTimer = 0.12;

    if (attacker) {
      attacker.damageDealt += finalDmg;
      if (!options.isDot) {
        onSuccessfulHeroHit(attacker, target, Boolean(options.isBasicAttack));
      }
      if (
        !options.isDot &&
        attacker.alive &&
        attacker.combatStats &&
        attacker.combatStats.lifestealPct > 0 &&
        actualRemoved > 0 &&
        !target.isDummy
      ) {
        var vampHeal = Math.round(actualRemoved * attacker.combatStats.lifestealPct);
        if (vampHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + vampHeal);
        }
      }
      if (
        !options.isDot &&
        attacker.alive &&
        RageKit &&
        RageKit.isRageHero(attacker) &&
        attacker.divineBlessingTimer > 0 &&
        actualRemoved > 0 &&
        !target.isDummy
      ) {
        var blessingHeal = RageKit.computeDivineBlessingHeal(attacker, actualRemoved, false);
        if (blessingHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + blessingHeal);
          spawnFloatingText(attacker.x, attacker.y - 12, '+' + blessingHeal + ' HP', '#f59e0b');
        }
      }
    }

    if (hpDmg > 0 && settings && settings.showDamageNumbers) {
      spawnFloatingText(
        target.x,
        target.y,
        '-' + hpDmg,
        options.dotColor || (attacker && attacker.isPlayer ? '#facc15' : '#ff2e93')
      );
    }

    if (!options.isDot) {
      var effSettings = settings || activeSettings;
      if (AnimSystem) {
        var hitAng = attacker ? Math.atan2(target.y - attacker.y, target.x - attacker.x) : 0;
        AnimSystem.triggerHitReaction(target, hitAng, options.heavyShake ? 1.4 : 0.9);
      }
      if (ElementalVfx) {
        ElementalVfx.emitImpact(
          target.x,
          target.y,
          attacker && attacker.hero ? attacker.hero.color : '#ffffff',
          options.heavyShake ? 1.3 : 0.85,
          effSettings,
          { heavy: Boolean(options.heavyShake) }
        );
      } else {
        spawnSparkBurst(
          target.x,
          target.y,
          attacker && attacker.hero ? attacker.hero.color : '#ffffff',
          options.heavyShake ? 10 : 5,
          options.heavyShake ? 230 : 170,
          effSettings
        );
      }
    }

    if (!options.isDot && ((attacker && attacker.isPlayer) || target.isPlayer)) {
      Audio.playSfx('hit');
      if (!settings || settings.screenShake !== false) {
        cameraShakeAmount = Math.min(12, cameraShakeAmount + (options.heavyShake ? 7 : 2.5));
      }
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths += 1;
      target.respawnTimer = CONFIG.RESPAWN_TIME_SECONDS;
      target.stunTimer = 0;
      target.freezeTimer = 0;
      target.rootSnareTimer = 0;
      target.stealthTimer = 0;
      target.markedTimer = 0;
      if (RageKit) {
        RageKit.resetStateOnDeath(target);
      } else {
        target.divineBlessingTimer = 0;
        target.divineExecutionCharging = null;
        target.rageForm = 1;
        target.rageFormTimer = 0;
      }
      if (StatusEffects) StatusEffects.clearAll(target);

      effects.push({
        type: 'ring',
        x: target.x,
        y: target.y,
        maxRadius: 95,
        color: target.hero.color,
        life: 0.45,
        maxLife: 0.45,
      });
      spawnEliminationBurst(target.x, target.y, target.hero.color, settings);
      if (AnimSystem) AnimSystem.triggerEventAnim(target, 'death', 0.55);

      if (target.isPlayer) {
        Audio.playSfx('death');
      }

      // Divine Execution fatal blow rewards for Rage Break Through
      if (
        options.isDivineExecution &&
        options.execCastId &&
        attacker &&
        attacker.id !== target.id &&
        !target.isDummy &&
        RageKit &&
        RageKit.isRageHero(attacker)
      ) {
        var execRes = RageKit.applyExecutionKillRewards(attacker, options.execCastId);
        if (execRes) {
          if (attacker.rageForm >= 4) {
            attacker.ccImmuneTimer = Math.max(attacker.ccImmuneTimer || 0, 0.5);
            attacker.stunTimer = 0;
            attacker.freezeTimer = 0;
            attacker.rootSnareTimer = 0;
            attacker.chillTimer = 0;
            if (StatusEffects) {
              StatusEffects.cleanse(attacker, { crowdControl: true, debuffs: false, damageOverTime: false });
            }
          }
          if (execRes.heal > 0) {
            spawnFloatingText(attacker.x, attacker.y - 20, '+' + execRes.heal + ' HP (EXECUTION)', '#f59e0b');
          }
          spawnFloatingText(
            attacker.x,
            attacker.y - 35,
            'BREAK THROUGH: ' + execRes.formName + '!',
            '#ef4444'
          );
          effects.push({
            type: 'ring',
            x: attacker.x,
            y: attacker.y,
            maxRadius: 130,
            color: '#f59e0b',
            life: 0.6,
            maxLife: 0.6,
          });
          if (AnimSystem) AnimSystem.triggerEventAnim(attacker, 'transform', 0.65);
          if (ElementalVfx) ElementalVfx.emitElementalBurst('holy', attacker.x, attacker.y, 120, '#ef4444', settings || activeSettings);
        }
      }

      if (attacker && attacker.id !== target.id && !target.isDummy) {
        attacker.kills += 1;
        grantXp(attacker, CONFIG.KILL_XP_REWARD);
        if (attacker.isPlayer) {
          Audio.playSfx('kill');
        }
      }

      if (typeof onKill === 'function' && !target.isDummy) {
        onKill(attacker, target, abilityName);
      }
    }

    return actualRemoved + absorbedShield;
  }

  function applyMinionDamage(minion, rawDamage) {
    if (!minion.alive) return;
    var dmg = Math.max(1, Math.round(rawDamage - 3));
    minion.hp -= dmg;
    minion.hitFlashTimer = 0.12;
    if (minion.hp <= 0) {
      minion.hp = 0;
      minion.alive = false;
      minion.respawnTimer = 6.0;
      effects.push({
        type: 'ring',
        x: minion.x,
        y: minion.y,
        maxRadius: 34,
        color: '#a855f7',
        life: 0.3,
        maxLife: 0.3,
      });
    }
  }

  function tryUseAbility(fighter, slotKey, fighters, onKill, settings, aimOverride) {
    if (!fighter.alive || fighter.isDummy) return false;
    var ability = fighter.hero.abilities[slotKey];
    if (!ability) return false;

    // Xeno cannot begin another ability while rooted by his own channel
    if (fighter.hero.id === 'xeno' && fighter.selfRootTimer > 0) return false;

    var mods = StatusEffects ? StatusEffects.getModifiers(fighter) : null;
    var isCcImmune = fighter.ccImmuneTimer > 0 || (fighter.hero.id === 'rage' && fighter.rageForm >= 4);
    // Stun or Freeze check (The Last Bullet & Evade can be activated while stunned!)
    var canBypassStun = (fighter.hero.id === 'jonathan' && (slotKey === 'Space' || slotKey === 'R')) || isCcImmune;
    if (
      !isCcImmune &&
      (fighter.freezeTimer > 0 ||
        (mods && mods.isFrozen) ||
        ((fighter.stunTimer > 0 || (mods && mods.isStunned)) && !canBypassStun))
    ) {
      return false;
    }

    // Silence blocks abilities (Q/E/R/F/T/Space) while permitting basic attacks
    if (mods && mods.isSilenced && slotKey !== 'attack') {
      return false;
    }

    // Level unlock check
    if (fighter.level < (ability.unlockLevel || 1)) return false;

    if (!fighter.noCooldowns && fighter.cooldowns[slotKey] > 0) return false;

    // Resource check
    if (fighter.hero.resourceType === 'energy') {
      var energyCost = ability.cost || 0;
      if (fighter.energy < energyCost) return false;
    } else if (fighter.hero.resourceType === 'shadow') {
      if ((fighter.shadowEnergy || 0) < (ability.cost || 0)) return false;
    } else if (fighter.hero.resourceType === 'charge') {
      if ((fighter.electricCharge || 0) < (ability.cost || 0)) return false;
    } else if (fighter.hero.resourceType === 'nature') {
      if ((fighter.natureEnergy || 0) < (ability.cost || 0)) return false;
    } else if (fighter.hero.id === 'jonathan') {
      if (slotKey === 'attack' && fighter.ammo <= 0) return false;
      if (slotKey === 'Q' && (fighter.ammo <= 0 || fighter.rapidDrawCharging > 0 || fighter.rapidDrawBurstLeft > 0)) {
        return false;
      }
    }

    // Rage Divine Execution requires a valid living enemy hero within 450 units before consuming cooldown
    var preValidatedExecTarget = null;
    if (fighter.hero.id === 'rage' && slotKey === 'Space') {
      var minExecDistPre = 450;
      for (var rfi = 0; rfi < fighters.length; rfi += 1) {
        var rCand = fighters[rfi];
        if (!rCand || rCand.id === fighter.id || !rCand.alive || rCand.isDummy) continue;
        var rDist = Math.hypot(rCand.x - fighter.x, rCand.y - fighter.y);
        if (rDist <= minExecDistPre) {
          minExecDistPre = rDist;
          preValidatedExecTarget = rCand;
        }
      }
      if (!preValidatedExecTarget) {
        if (fighter.isPlayer) {
          spawnFloatingText(fighter.x, fighter.y - 24, 'NO HERO IN RANGE (450)', '#f97316');
        }
        return false;
      }
    }

    var scaled = getScaledAbilityStats(fighter, slotKey, ability);
    var castAngle = fighter.angle;
    if (aimOverride && typeof aimOverride.angle === 'number') {
      castAngle = aimOverride.angle;
      fighter.angle = castAngle;
    }
    if (mods && mods.isBlind) {
      castAngle += (Math.random() - 0.5) * 0.65;
    }

    // Deduct resource & start cooldown
    if (fighter.hero.resourceType === 'energy') {
      fighter.energy -= ability.cost || 0;
    } else if (fighter.hero.resourceType === 'shadow') {
      fighter.shadowEnergy = Math.max(0, (fighter.shadowEnergy || 0) - (ability.cost || 0));
    } else if (fighter.hero.resourceType === 'charge') {
      fighter.electricCharge = Math.max(0, (fighter.electricCharge || 0) - (ability.cost || 0));
    } else if (fighter.hero.resourceType === 'nature') {
      fighter.natureEnergy = Math.max(0, (fighter.natureEnergy || 0) - (ability.cost || 0));
    }

    var actualCd = scaled.cooldown;
    if (slotKey === 'attack' && fighter.hero.id === 'beta') {
      actualCd = fighter.emperorForm || fighter.swordCharge >= 100 ? 0.35 : 0.7;
    }
    fighter.cooldowns[slotKey] = fighter.noCooldowns ? 0.08 : actualCd;

    if (fighter.isPlayer) {
      if (typeof Audio.playHeroSfx === 'function') {
        Audio.playHeroSfx(fighter.hero.id, slotKey);
      } else if (slotKey === 'attack') {
        Audio.playSfx('attack');
      } else if (slotKey === 'Space') {
        Audio.playSfx('special');
      } else {
        Audio.playSfx('skill');
      }
    }

    if (AnimSystem) {
      var hid = fighter.hero.id;
      var kind = 'swing';
      if (hid === 'rage') {
        kind = slotKey === 'E' ? 'cast' : slotKey === 'Space' ? 'dash' : 'thrust';
      } else if (hid === 'volt') {
        kind = slotKey === 'attack' ? 'thrust' : slotKey === 'E' ? 'dash' : 'cast';
      } else if (hid === 'jonathan') {
        kind = slotKey === 'E' ? 'dash' : slotKey === 'R' ? 'cast' : 'recoil';
      } else if (hid === 'xeno' || hid === 'glacius') {
        kind = 'cast';
      } else if (hid === 'sovereign') {
        kind = slotKey === 'Q' ? 'dash' : slotKey === 'E' || slotKey === 'F' ? 'spin' : 'swing';
      } else if (hid === 'beta') {
        kind = slotKey === 'E' ? 'dash' : slotKey === 'R' ? 'spin' : 'swing';
      } else if (hid === 'phantom') {
        kind = slotKey === 'Q' ? 'dash' : slotKey === 'E' || slotKey === 'R' ? 'cast' : 'swing';
      } else if (hid === 'dreadroot') {
        kind = slotKey === 'attack' ? 'swing' : 'cast';
      }
      AnimSystem.startAction(fighter, {
        kind: kind,
        slot: slotKey,
        angle: castAngle,
        duration: slotKey === 'attack' ? 0.24 : 0.34,
        reach: hid === 'rage' ? 1.15 : 1.0,
        color: fighter.hero.color,
      });
    }
    if (ElementalVfx) {
      ElementalVfx.emitHeroSkillVfx(fighter.hero.id, slotKey, fighter.x, fighter.y, castAngle, fighter.hero.color, settings || activeSettings);
    }

    // ---- SWORDMASTER ----
    if (fighter.hero.id === 'sovereign') {
      if (slotKey === 'attack') {
        performArcStrike(fighter, castAngle, ability.range, ability.arc, ability.damage * scaled.attackMult, ability.name, fighters, onKill, settings, { isBasicAttack: true });
      } else if (slotKey === 'Q') {
        performDashStrike(fighter, castAngle, ability.distance, ability.radius, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings);
      } else if (slotKey === 'E') {
        effects.push({
          type: 'whirlwind',
          x: fighter.x,
          y: fighter.y,
          maxRadius: ability.radius,
          color: fighter.hero.color,
          life: 0.36,
          maxLife: 0.36,
        });
        performNova(fighter, ability.radius, ability.damage * scaled.damageMult, 0, ability.name, fighters, onKill, settings, fighter.hero.color, true);
      } else if (slotKey === 'F') {
        effects.push({
          type: 'sword_storm',
          x: fighter.x,
          y: fighter.y,
          maxRadius: ability.radius,
          color: fighter.hero.color,
          life: 0.55,
          maxLife: 0.55,
        });
        performNova(fighter, ability.radius, ability.damage * scaled.damageMult, 0, ability.name, fighters, onKill, settings, fighter.hero.color, true);
      } else if (slotKey === 'R') {
        effects.push({
          type: 'crystal_pillar',
          x: fighter.x + Math.cos(castAngle) * (ability.range * 0.55),
          y: fighter.y + Math.sin(castAngle) * (ability.range * 0.55),
          maxRadius: 68,
          color: fighter.hero.color,
          beam: false,
          life: 0.42,
          maxLife: 0.42,
        });
        performArcStrike(fighter, castAngle, ability.range, ability.arc, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings, {
          stun: ability.stun,
          knockback: ability.knockback,
        });
      } else if (slotKey === 'Space') {
        effects.push({
          type: 'crystal_pillar',
          x: fighter.x + Math.cos(castAngle) * (ability.range * 0.5),
          y: fighter.y + Math.sin(castAngle) * (ability.range * 0.5),
          maxRadius: 96,
          color: fighter.hero.color,
          beam: true,
          life: 0.52,
          maxLife: 0.52,
        });
        performArcStrike(fighter, castAngle, ability.range, ability.arc, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings, {
          knockback: ability.knockback,
          heavyShake: true,
        });
      }
      return true;
    }

    // ---- BETA ----
    if (fighter.hero.id === 'beta') {
      if (slotKey === 'attack') {
        var basicDmg = (fighter.swordCharge >= 100 ? 35 : 25) * scaled.attackMult;
        if (fighter.emperorForm) {
          fighter.emperorAttackCount += 1;
          if (fighter.emperorAttackCount % 4 === 0) {
            for (var h = 0; h < 5; h += 1) {
              delayedTasks.push({
                delay: h * 0.06,
                fn: (function (ang) {
                  return function () {
                    if (!fighter.alive) return;
                    performArcStrike(fighter, ang, ability.range, ability.arc, basicDmg, 'Emperor Flurry', fighters, onKill, settings, { isBasicAttack: true });
                  };
                })(castAngle),
              });
            }
          } else {
            performArcStrike(fighter, castAngle, ability.range, ability.arc, basicDmg, ability.name, fighters, onKill, settings, { isBasicAttack: true });
          }
        } else {
          performArcStrike(fighter, castAngle, ability.range, ability.arc, basicDmg, ability.name, fighters, onKill, settings, { isBasicAttack: true });
        }
      } else if (slotKey === 'Q') {
        var samatDmg = (fighter.emperorForm ? ability.emperorDamage : ability.damage) * scaled.attackMult;
        performArcStrike(fighter, castAngle, ability.range, ability.arc, samatDmg, ability.name, fighters, onKill, settings, { heavyShake: true });
      } else if (slotKey === 'E') {
        if (!fighter.emperorForm) {
          monochromeTimer = 0.42;
          effects.push({
            type: 'dash_trail',
            x: fighter.x,
            y: fighter.y,
            angle: castAngle,
            length: ability.range * 0.85,
            color: '#ff2244',
            life: 0.34,
            maxLife: 0.34,
          });
          performArcStrike(fighter, castAngle, ability.range, ability.arc, ability.damage * scaled.attackMult, 'Unleash', fighters, onKill, settings, { heavyShake: true });
        } else {
          fighter.unleashImmunityTimer = 10.0;
          fighter.storedPreventedDamage = 0;
          effects.push({
            type: 'emperor_burst',
            x: fighter.x,
            y: fighter.y,
            maxRadius: 96,
            color: '#ff2244',
            life: 0.55,
            maxLife: 0.55,
          });
          spawnFloatingText(fighter.x, fighter.y - 12, 'DAMAGE IMMUNE 10s', '#facc15');
        }
      } else if (slotKey === 'R') {
        fighter.afterimageTimer = 0.85;
        var strikeDmg = (fighter.emperorForm ? ability.emperorDamage : ability.damage) * scaled.attackMult;
        for (var s = 0; s < 5; s += 1) {
          delayedTasks.push({
            delay: s * 0.16,
            fn: (function (idx) {
              return function () {
                if (!fighter.alive) return;
                effects.push({
                  type: 'whirlwind',
                  x: fighter.x,
                  y: fighter.y,
                  maxRadius: ability.radius * 0.72,
                  angleOffset: idx * 1.1,
                  color: '#ff2244',
                  life: 0.24,
                  maxLife: 0.24,
                });
                performNova(fighter, ability.radius, strikeDmg, 0, 'After Attack', fighters, onKill, settings, '#ff2244', true);
              };
            })(s),
          });
        }
      }
      return true;
    }

    // ---- XENO ----
    if (fighter.hero.id === 'xeno') {
      if (slotKey === 'attack') {
        var cmdX = fighter.x + Math.cos(castAngle) * 180;
        var cmdY = fighter.y + Math.sin(castAngle) * 180;
        effects.push({
          type: 'hawk_reticle',
          x: cmdX,
          y: cmdY,
          maxRadius: 34,
          color: '#a855f7',
          life: 0.3,
          maxLife: 0.3,
        });
        for (var m = 0; m < fighter.minions.length; m += 1) {
          if (fighter.minions[m].alive) {
            fighter.minions[m].commandTarget = { x: cmdX, y: cmdY, timer: 1.4 };
          }
        }
      } else if (slotKey === 'Q') {
        fighter.selfRootTimer = 0.7;
        effects.push({
          type: 'crystal_pillar',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 82,
          color: '#a855f7',
          beam: false,
          life: 0.45,
          maxLife: 0.45,
        });
        for (var qm = 0; qm < fighter.minions.length; qm += 1) {
          if (fighter.minions[qm].alive) {
            fighter.minions[qm].buffTimer = 1.8;
          }
        }
        spawnFloatingText(fighter.x, fighter.y - 12, 'UNDEAD CHARGED', '#a855f7');
      } else if (slotKey === 'E') {
        var nearest = findNearestEnemy(fighter, fighters, 320);
        var nearestMon = !nearest && Monsters ? findNearestMonster(fighter, 320) : null;
        var tetherTarget = nearest || nearestMon;
        if (tetherTarget) {
          soulEaters.push({
            ownerId: fighter.id,
            targetId: tetherTarget.id,
            isMonsterTarget: Boolean(!nearest && nearestMon),
            life: 3.0,
            tickClock: 0,
          });
          effects.push({
            type: 'whirlwind',
            x: tetherTarget.x,
            y: tetherTarget.y,
            maxRadius: 56,
            color: '#a855f7',
            life: 0.4,
            maxLife: 0.4,
          });
          spawnFloatingText(fighter.x, fighter.y - 12, 'SOUL EATER', '#c084fc');
        } else {
          fighter.cooldowns.E = 0.5;
          spawnFloatingText(fighter.x, fighter.y - 12, 'NO TARGET', '#94a3b8');
        }
      } else if (slotKey === 'Space') {
        fighter.selfRootTimer = 1.8;
        fighter.soulStealChannelTimer = 1.8;
        fighter.soulStealStunIds = [];
        for (var i = 0; i < fighters.length; i += 1) {
          var t = fighters[i];
          if (t.id === fighter.id || !t.alive) continue;
          if (Math.hypot(t.x - fighter.x, t.y - fighter.y) <= 300) {
            applyStun(t, 1.8);
            fighter.soulStealStunIds.push(t.id);
          }
        }
        effects.push({
          type: 'magic_circle',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 300,
          color: '#a855f7',
          life: 1.8,
          maxLife: 1.8,
        });
      }
      return true;
    }

    // ---- JONATHAN ----
    if (fighter.hero.id === 'jonathan') {
      if (slotKey === 'attack') {
        fighter.ammo -= 1;
        spawnProjectile(fighter, castAngle, {
          speed: 1100,
          life: 1.1,
          radius: 6,
          damage: 28 * scaled.attackMult,
          name: 'Revolver Shot',
          isBasicAttack: true,
        });
      } else if (slotKey === 'Q') {
        fighter.rapidDrawCharging = 0.8;
        fighter.rapidDrawQueued = true;
        fighter.rapidDrawAngle = castAngle;
      } else if (slotKey === 'E') {
        fighter.dodgeTimer = 0.3;
        fighter.dodgeAngle = castAngle;
        fighter.ammo = fighter.maxAmmo;
        effects.push({
          type: 'dash_trail',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          length: 145,
          color: '#facc15',
          life: 0.3,
          maxLife: 0.3,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'RELOAD 12/12', '#facc15');
      } else if (slotKey === 'R') {
        fighter.evadeTimer = 4.0;
        fighter.ccImmuneTimer = 4.0;
        fighter.stunTimer = 0;
        effects.push({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 68,
          color: '#facc15',
          life: 0.4,
          maxLife: 0.4,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'EVADE CC-IMMUNE', '#facc15');
      } else if (slotKey === 'F') {
        spawnProjectile(fighter, castAngle, {
          speed: 1100,
          life: 1.1,
          radius: 8,
          damage: 80 * scaled.attackMult,
          pierce: true,
          appliesMark: true,
          name: 'Penetration Bullet',
        });
      } else if (slotKey === 'T') {
        spawnProjectile(fighter, castAngle, {
          speed: 650,
          life: 0.45,
          radius: 12,
          damage: 0,
          isNetProjectile: true,
          name: 'Net Trap',
        });
      } else if (slotKey === 'Space') {
        effects.push({
          type: 'emperor_burst',
          x: fighter.x + Math.cos(castAngle) * 18,
          y: fighter.y + Math.sin(castAngle) * 18,
          maxRadius: 56,
          color: '#facc15',
          life: 0.3,
          maxLife: 0.3,
        });
        spawnProjectile(fighter, castAngle, {
          speed: 1100,
          life: 1.1,
          radius: 12,
          damage: 180 * scaled.attackMult,
          pierce: true,
          isLastBullet: true,
          ignoreDefense: true,
          ignoreDodge: true,
          ignoreBetaImmunity: true,
          name: 'The Last Bullet',
        });
      }
      return true;
    }

    // ---- PHANTOM ----
    if (fighter.hero.id === 'phantom') {
      var wasStealthed = fighter.stealthTimer > 0;
      if (slotKey !== 'E' && wasStealthed) {
        fighter.stealthTimer = 0;
      }
      if (slotKey === 'attack') {
        var slashDmg = ability.damage * (wasStealthed ? 1.5 : 1) * scaled.attackMult;
        fighter.shadowEnergy = Math.min(fighter.maxShadowEnergy || 100, (fighter.shadowEnergy || 0) + 15);
        performArcStrike(fighter, castAngle, ability.range, ability.arc, slashDmg, ability.name, fighters, onKill, settings, {
          isBasicAttack: true,
        });
        if (wasStealthed) {
          spawnFloatingText(fighter.x, fighter.y - 14, 'AMBUSH!', '#c084fc');
        }
      } else if (slotKey === 'Q') {
        var qDmg = (ability.damage + (wasStealthed ? 25 : 0)) * scaled.damageMult;
        performDashStrike(fighter, castAngle, ability.distance || 200, ability.radius || 42, qDmg, ability.name, fighters, onKill, settings);
        if (wasStealthed) {
          spawnFloatingText(fighter.x, fighter.y - 14, 'SHADOW AMBUSH!', '#e879f9');
        }
      } else if (slotKey === 'E') {
        fighter.stealthTimer = ability.duration || 3.5;
        effects.push({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 56,
          color: '#9333ea',
          life: 0.36,
          maxLife: 0.36,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'INVISIBLE', '#c084fc');
      } else if (slotKey === 'R') {
        var ownedClones = 0;
        for (var sc = 0; sc < shadowClones.length; sc += 1) {
          if (shadowClones[sc].ownerId === fighter.id) ownedClones += 1;
        }
        if (ownedClones >= 2) {
          for (var scRem = 0; scRem < shadowClones.length; scRem += 1) {
            if (shadowClones[scRem].ownerId === fighter.id) {
              shadowClones.splice(scRem, 1);
              break;
            }
          }
        }
        var cx = Math.max(60, Math.min(CONFIG.ARENA_WIDTH - 60, fighter.x + Math.cos(castAngle) * 44));
        var cy = Math.max(60, Math.min(CONFIG.ARENA_HEIGHT - 60, fighter.y + Math.sin(castAngle) * 44));
        shadowClones.push({
          id: 'clone_' + (entitySeq += 1),
          ownerId: fighter.id,
          x: cx,
          y: cy,
          angle: castAngle,
          radius: 19,
          hp: 120,
          maxHp: 120,
          damage: 18 * scaled.attackMult,
          explosionDamage: (ability.damage || 60) * scaled.damageMult,
          life: 5.5,
          maxLife: 5.5,
          attackCd: 0.2,
          hitFlashTimer: 0,
        });
        effects.push({
          type: 'ring',
          x: cx,
          y: cy,
          maxRadius: 48,
          color: '#9333ea',
          life: 0.32,
          maxLife: 0.32,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'SHADOW CLONE', '#c084fc');
      } else if (slotKey === 'Space') {
        effects.push({
          type: 'emperor_burst',
          x: fighter.x + Math.cos(castAngle) * 90,
          y: fighter.y + Math.sin(castAngle) * 90,
          maxRadius: 110,
          color: '#9333ea',
          life: 0.44,
          maxLife: 0.44,
        });
        var exHitRange = ability.range || 250;
        var exArc = ability.arc || 1.3;
        effects.push({
          type: 'arc',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          arc: exArc,
          radius: exHitRange,
          color: '#c084fc',
          life: 0.28,
          maxLife: 0.28,
        });
        for (var ei = 0; ei < fighters.length; ei += 1) {
          var efTarget = fighters[ei];
          if (efTarget.id === fighter.id || !efTarget.alive) continue;
          var edx = efTarget.x - fighter.x;
          var edy = efTarget.y - fighter.y;
          if (Math.hypot(edx, edy) <= exHitRange + efTarget.radius) {
            var eAng = Math.atan2(edy, edx);
            var eDiff = Math.atan2(Math.sin(eAng - castAngle), Math.cos(eAng - castAngle));
            if (Math.abs(eDiff) <= exArc * 0.6) {
              var isExec = efTarget.hp / Math.max(1, efTarget.maxHp) < 0.45;
              var exDmg = ability.damage * (isExec ? 1.4 : 1) * scaled.damageMult;
              applyDamage(fighter, efTarget, exDmg, ability.name, fighters, onKill, settings, { heavyShake: true });
              if (isExec) spawnFloatingText(efTarget.x, efTarget.y - 16, 'EXECUTE!', '#e879f9');
            }
          }
        }
        if (Monsters) {
          var exApi = getMonsterCombatApi();
          var exMons = Monsters.getMonsters();
          for (var em = 0; em < exMons.length; em += 1) {
            var emon = exMons[em];
            if (!emon.alive) continue;
            if (Math.hypot(emon.x - fighter.x, emon.y - fighter.y) <= exHitRange + emon.radius) {
              Monsters.applyMonsterDamage(emon, ability.damage * scaled.damageMult, fighter, exApi);
            }
          }
          var exChest = Monsters.getChest();
          if (exChest && exChest.alive && Math.hypot(exChest.x - fighter.x, exChest.y - fighter.y) <= exHitRange + exChest.radius) {
            Monsters.applyChestDamage(ability.damage * scaled.damageMult, fighter, exApi, onChestBrokenCb);
          }
        }
      }
      return true;
    }

    // ---- VOLT ----
    if (fighter.hero.id === 'volt') {
      if (slotKey === 'attack') {
        fighter.electricCharge = Math.min(fighter.maxElectricCharge || 100, (fighter.electricCharge || 0) + 15);
        spawnProjectile(fighter, castAngle, {
          speed: ability.speed || 1060,
          life: ability.life || 0.9,
          radius: ability.radius || 6,
          damage: ability.damage * scaled.attackMult,
          name: ability.name,
          isBasicAttack: true,
        });
      } else if (slotKey === 'Q') {
        var primary = findNearestEnemy(fighter, fighters, ability.range || 310);
        var primaryIsMon = false;
        if (!primary && Monsters) {
          primary = findNearestMonster(fighter, ability.range || 310);
          primaryIsMon = Boolean(primary);
        }
        if (primary) {
          var chainX = fighter.x;
          var chainY = fighter.y;
          var hitChain = {};
          var hopMultipliers = [1.0, 0.75, 0.58];
          var curTarget = primary;
          var curIsMon = primaryIsMon;
          for (var hop = 0; hop < 3 && curTarget; hop += 1) {
            hitChain[curTarget.id] = true;
            effects.push({
              type: 'lightning_chain',
              x: chainX,
              y: chainY,
              tx: curTarget.x,
              ty: curTarget.y,
              color: '#fde047',
              life: 0.24,
              maxLife: 0.24,
            });
            var hopDmg = ability.damage * hopMultipliers[hop] * scaled.damageMult;
            if (curIsMon && Monsters) {
              Monsters.applyMonsterDamage(curTarget, hopDmg, fighter, getMonsterCombatApi());
            } else {
              applyDamage(fighter, curTarget, hopDmg, ability.name, fighters, onKill, settings, { heavyShake: hop === 0 });
            }
            chainX = curTarget.x;
            chainY = curTarget.y;
            curTarget = null;
            curIsMon = false;
            var bestChainD = 210;
            for (var cj = 0; cj < fighters.length; cj += 1) {
              var cand = fighters[cj];
              if (cand.id === fighter.id || !cand.alive || hitChain[cand.id]) continue;
              var cd = Math.hypot(cand.x - chainX, cand.y - chainY);
              if (cd <= bestChainD) {
                bestChainD = cd;
                curTarget = cand;
                curIsMon = false;
              }
            }
            if (!curTarget && Monsters) {
              var cmons = Monsters.getMonsters();
              for (var cm = 0; cm < cmons.length; cm += 1) {
                var cmon = cmons[cm];
                if (!cmon.alive || hitChain[cmon.id]) continue;
                var cmd = Math.hypot(cmon.x - chainX, cmon.y - chainY);
                if (cmd <= bestChainD) {
                  bestChainD = cmd;
                  curTarget = cmon;
                  curIsMon = true;
                }
              }
            }
          }
        } else {
          fighter.cooldowns.Q = 0.6;
          effects.push({
            type: 'lightning_chain',
            x: fighter.x,
            y: fighter.y,
            tx: fighter.x + Math.cos(castAngle) * 180,
            ty: fighter.y + Math.sin(castAngle) * 180,
            color: '#fde047',
            life: 0.2,
            maxLife: 0.2,
          });
        }
      } else if (slotKey === 'E') {
        performDashStrike(fighter, castAngle, ability.distance || 210, ability.radius || 46, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings);
        if (StatusEffects) {
          StatusEffects.apply(fighter, 'speed_up', { duration: 1.5, potency: 0.25, sourceId: fighter.id });
        } else {
          fighter.speedBoostTimer = 1.5;
        }
        spawnFloatingText(fighter.x, fighter.y - 12, 'THUNDER SURGE', '#fde047');
      } else if (slotKey === 'R') {
        var tx = Math.max(70, Math.min(CONFIG.ARENA_WIDTH - 70, fighter.x + Math.cos(castAngle) * 130));
        var ty = Math.max(70, Math.min(CONFIG.ARENA_HEIGHT - 70, fighter.y + Math.sin(castAngle) * 130));
        electricTraps.push({
          ownerId: fighter.id,
          x: tx,
          y: ty,
          radius: ability.radius || 68,
          damage: (ability.damage || 65) * scaled.damageMult,
          life: 6.5,
          armDelay: 0.25,
        });
        spawnFloatingText(tx, ty - 14, 'SHOCK TRAP', '#fde047');
      } else if (slotKey === 'Space') {
        var stormCx = Math.max(120, Math.min(CONFIG.ARENA_WIDTH - 120, fighter.x + Math.cos(castAngle) * 110));
        var stormCy = Math.max(120, Math.min(CONFIG.ARENA_HEIGHT - 120, fighter.y + Math.sin(castAngle) * 110));
        var stormRad = ability.radius || 230;
        effects.push({
          type: 'magic_circle',
          x: stormCx,
          y: stormCy,
          maxRadius: stormRad,
          color: '#fde047',
          life: 1.5,
          maxLife: 1.5,
        });
        for (var bolt = 0; bolt < 5; bolt += 1) {
          delayedTasks.push({
            delay: bolt * 0.28,
            fn: (function (bIdx) {
              return function () {
                if (!fighter.alive) return;
                var ba = (bIdx / 5) * Math.PI * 2 + Math.random() * 0.6;
                var br = bIdx === 0 ? 0 : 75 + Math.random() * (stormRad - 105);
                var bx = stormCx + Math.cos(ba) * br;
                var by = stormCy + Math.sin(ba) * br;
                effects.push({
                  type: 'crystal_pillar',
                  x: bx,
                  y: by,
                  maxRadius: 95,
                  color: '#fde047',
                  beam: true,
                  life: 0.34,
                  maxLife: 0.34,
                });
                var bDmg = ability.damage * scaled.damageMult;
                for (var fi = 0; fi < fighters.length; fi += 1) {
                  var ftarg = fighters[fi];
                  if (ftarg.id === fighter.id || !ftarg.alive) continue;
                  if (Math.hypot(ftarg.x - bx, ftarg.y - by) <= 105 + ftarg.radius) {
                    applyDamage(fighter, ftarg, bDmg, 'Thunderstorm', fighters, onKill, settings, { heavyShake: true });
                  }
                }
                if (Monsters) {
                  var bApi = getMonsterCombatApi();
                  var bMons = Monsters.getMonsters();
                  for (var bm = 0; bm < bMons.length; bm += 1) {
                    if (bMons[bm].alive && Math.hypot(bMons[bm].x - bx, bMons[bm].y - by) <= 105 + bMons[bm].radius) {
                      Monsters.applyMonsterDamage(bMons[bm], bDmg, fighter, bApi);
                    }
                  }
                  var bChest = Monsters.getChest();
                  if (bChest && bChest.alive && Math.hypot(bChest.x - bx, bChest.y - by) <= 105 + bChest.radius) {
                    Monsters.applyChestDamage(bDmg, fighter, bApi, onChestBrokenCb);
                  }
                }
              };
            })(bolt),
          });
        }
      }
      return true;
    }

    // ---- GLACIUS ----
    if (fighter.hero.id === 'glacius') {
      if (slotKey === 'attack') {
        spawnProjectile(fighter, castAngle, {
          speed: ability.speed || 980,
          life: ability.life || 0.95,
          radius: ability.radius || 6,
          damage: ability.damage * scaled.attackMult,
          chillDuration: 0.9,
          name: ability.name,
          isBasicAttack: true,
        });
      } else if (slotKey === 'Q') {
        spawnProjectile(fighter, castAngle, {
          speed: ability.speed || 1080,
          life: ability.life || 1.0,
          radius: ability.radius || 10,
          damage: ability.damage * scaled.damageMult,
          chillDuration: 1.8,
          name: ability.name,
        });
      } else if (slotKey === 'E') {
        frozenFields.push({
          ownerId: fighter.id,
          x: fighter.x,
          y: fighter.y,
          radius: ability.radius || 175,
          damage: (ability.damage || 22) * scaled.damageMult,
          life: 3.2,
          maxLife: 3.2,
          tickClock: 0.05,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'FROZEN FIELD', '#38bdf8');
      } else if (slotKey === 'R') {
        var wx = Math.max(80, Math.min(CONFIG.ARENA_WIDTH - 80, fighter.x + Math.cos(castAngle) * 145));
        var wy = Math.max(80, Math.min(CONFIG.ARENA_HEIGHT - 80, fighter.y + Math.sin(castAngle) * 145));
        iceWalls.push({
          id: 'wall_' + (entitySeq += 1),
          ownerId: fighter.id,
          x: wx,
          y: wy,
          angle: castAngle + Math.PI / 2,
          halfLen: 65,
          thickness: 18,
          hp: 280,
          maxHp: 280,
          life: 5.0,
          maxLife: 5.0,
          hitFlashTimer: 0,
        });
        effects.push({
          type: 'ring',
          x: wx,
          y: wy,
          maxRadius: 72,
          color: '#7dd3fc',
          life: 0.35,
          maxLife: 0.35,
        });
      } else if (slotKey === 'Space') {
        var fkRad = ability.radius || 260;
        effects.push({
          type: 'magic_circle',
          x: fighter.x,
          y: fighter.y,
          maxRadius: fkRad,
          color: '#38bdf8',
          life: 0.75,
          maxLife: 0.75,
        });
        effects.push({
          type: 'crystal_pillar',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 110,
          color: '#7dd3fc',
          beam: true,
          life: 0.52,
          maxLife: 0.52,
        });
        for (var gi = 0; gi < fighters.length; gi += 1) {
          var gf = fighters[gi];
          if (gf.id === fighter.id || !gf.alive) continue;
          if (Math.hypot(gf.x - fighter.x, gf.y - fighter.y) <= fkRad + gf.radius) {
            applyDamage(fighter, gf, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings, { heavyShake: true });
            if (gf.alive && gf.ccImmuneTimer <= 0 && gf.evadeTimer <= 0) {
              if (StatusEffects) {
                StatusEffects.apply(gf, 'freeze', { duration: 1.5, sourceId: fighter.id });
              } else {
                gf.freezeTimer = Math.max(gf.freezeTimer, 1.5);
              }
              spawnFloatingText(gf.x, gf.y - 14, 'FROZEN 1.5s', '#7dd3fc');
            }
          }
        }
        if (Monsters) {
          var fkApi = getMonsterCombatApi();
          var fkMons = Monsters.getMonsters();
          for (var gm = 0; gm < fkMons.length; gm += 1) {
            if (fkMons[gm].alive && Math.hypot(fkMons[gm].x - fighter.x, fkMons[gm].y - fighter.y) <= fkRad + fkMons[gm].radius) {
              Monsters.applyMonsterDamage(fkMons[gm], ability.damage * scaled.damageMult, fighter, fkApi);
              if (fkMons[gm].alive && StatusEffects) {
                StatusEffects.apply(fkMons[gm], 'freeze', { duration: 1.5, sourceId: fighter.id });
              }
            }
          }
          var fkChest = Monsters.getChest();
          if (fkChest && fkChest.alive && Math.hypot(fkChest.x - fighter.x, fkChest.y - fighter.y) <= fkRad + fkChest.radius) {
            Monsters.applyChestDamage(ability.damage * scaled.damageMult, fighter, fkApi, onChestBrokenCb);
          }
        }
      }
      return true;
    }

    // ---- DREADROOT ----
    if (fighter.hero.id === 'dreadroot') {
      var lvScale = 1 + 0.12 * Math.max(0, (fighter.level || 1) - 1);
      if (slotKey === 'attack') {
        fighter.natureEnergy = Math.min(fighter.maxNatureEnergy || 100, (fighter.natureEnergy || 0) + 12);
        performArcStrike(fighter, castAngle, ability.range, ability.arc, ability.damage * scaled.attackMult, ability.name, fighters, onKill, settings, {
          isBasicAttack: true,
        });
      } else if (slotKey === 'Q') {
        var houndCount = 0;
        for (var hc = 0; hc < beasts.length; hc += 1) {
          if (beasts[hc].ownerId === fighter.id && !beasts[hc].isAlpha) houndCount += 1;
        }
        if (houndCount >= 2) {
          for (var hr = 0; hr < beasts.length; hr += 1) {
            if (beasts[hr].ownerId === fighter.id && !beasts[hr].isAlpha) {
              beasts.splice(hr, 1);
              break;
            }
          }
        }
        var bx = Math.max(60, Math.min(CONFIG.ARENA_WIDTH - 60, fighter.x + Math.cos(castAngle) * 52));
        var by = Math.max(60, Math.min(CONFIG.ARENA_HEIGHT - 60, fighter.y + Math.sin(castAngle) * 52));
        var hHp = Math.round(110 * lvScale);
        beasts.push({
          id: 'beast_' + (entitySeq += 1),
          ownerId: fighter.id,
          isAlpha: false,
          x: bx,
          y: by,
          angle: castAngle,
          radius: 16,
          hp: hHp,
          maxHp: hHp,
          damage: Math.round(22 * lvScale * scaled.attackMult),
          speed: 315,
          attackCd: 0.2,
          attackInterval: 0.72,
          life: 7.5,
          maxLife: 7.5,
          hitFlashTimer: 0,
        });
        effects.push({
          type: 'ring',
          x: bx,
          y: by,
          maxRadius: 48,
          color: '#22ff88',
          life: 0.34,
          maxLife: 0.34,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'HUNTING BEAST', '#22ff88');
      } else if (slotKey === 'E') {
        var rx = Math.max(80, Math.min(CONFIG.ARENA_WIDTH - 80, fighter.x + Math.cos(castAngle) * 165));
        var ry = Math.max(80, Math.min(CONFIG.ARENA_HEIGHT - 80, fighter.y + Math.sin(castAngle) * 165));
        var rRad = ability.radius || 85;
        effects.push({
          type: 'vine_root',
          x: rx,
          y: ry,
          maxRadius: rRad,
          color: '#22ff88',
          life: 1.5,
          maxLife: 1.5,
        });
        for (var ri = 0; ri < fighters.length; ri += 1) {
          var rf = fighters[ri];
          if (rf.id === fighter.id || !rf.alive) continue;
          if (Math.hypot(rf.x - rx, rf.y - ry) <= rRad + rf.radius) {
            applyDamage(fighter, rf, ability.damage * scaled.damageMult, ability.name, fighters, onKill, settings);
            if (rf.alive && rf.ccImmuneTimer <= 0 && rf.evadeTimer <= 0) {
              if (StatusEffects) {
                StatusEffects.apply(rf, 'root', { duration: 1.5, sourceId: fighter.id });
              } else {
                rf.rootSnareTimer = Math.max(rf.rootSnareTimer, 1.5);
              }
              spawnFloatingText(rf.x, rf.y - 14, 'SNARED 1.5s', '#4ade80');
            }
          }
        }
        if (Monsters) {
          var rApi = getMonsterCombatApi();
          var rMons = Monsters.getMonsters();
          for (var rm = 0; rm < rMons.length; rm += 1) {
            if (rMons[rm].alive && Math.hypot(rMons[rm].x - rx, rMons[rm].y - ry) <= rRad + rMons[rm].radius) {
              Monsters.applyMonsterDamage(rMons[rm], ability.damage * scaled.damageMult, fighter, rApi);
              if (rMons[rm].alive && StatusEffects) {
                StatusEffects.apply(rMons[rm], 'root', { duration: 1.5, sourceId: fighter.id });
              }
            }
          }
        }
      } else if (slotKey === 'R') {
        if (StatusEffects) {
          StatusEffects.apply(fighter, 'regeneration', { duration: 3.5, potency: 28, sourceId: fighter.id });
        } else {
          fighter.regenAuraTimer = 3.5;
        }
        effects.push({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 95,
          color: '#22ff88',
          life: 0.45,
          maxLife: 0.45,
        });
        spawnFloatingText(fighter.x, fighter.y - 12, 'REGEN AURA', '#4ade80');
      } else if (slotKey === 'Space') {
        performNova(fighter, ability.radius || 200, ability.damage * scaled.damageMult, 220, ability.name, fighters, onKill, settings, '#22ff88', false);
        var ax = Math.max(70, Math.min(CONFIG.ARENA_WIDTH - 70, fighter.x + Math.cos(castAngle) * 58));
        var ay = Math.max(70, Math.min(CONFIG.ARENA_HEIGHT - 70, fighter.y + Math.sin(castAngle) * 58));
        var aHp = Math.round(320 * lvScale);
        beasts.push({
          id: 'alpha_' + (entitySeq += 1),
          ownerId: fighter.id,
          isAlpha: true,
          x: ax,
          y: ay,
          angle: castAngle,
          radius: 23,
          hp: aHp,
          maxHp: aHp,
          damage: Math.round(42 * lvScale * scaled.attackMult),
          speed: 265,
          attackCd: 0.25,
          attackInterval: 0.85,
          life: 10.0,
          maxLife: 10.0,
          hitFlashTimer: 0,
        });
        spawnFloatingText(fighter.x, fighter.y - 16, 'ANCIENT BEAST!', '#22ff88');
      }
      return true;
    }

    if (fighter.hero.id === 'rage') {
      var RageKit = getRageKit();
      var atkMultRage = fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1;

      if (slotKey === 'attack') {
        var atkDmg = Math.round(RageKit.getAbilityRawDamage('attack', fighter, atkMultRage, fighter.level, 1));
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          length: 130,
          color: '#ef4444',
          life: 0.16,
          maxLife: 0.16,
        });
        performArcStrike(fighter, castAngle, 130, 0.88, atkDmg, ability.name, fighters, onKill, settings, {
          isBasicAttack: true,
          heavyShake: false,
          redSlash: true,
        });
      } else if (slotKey === 'Q') {
        // Divine Strike: prep -> backward spear pull -> forward thrust -> spear trail -> impact -> retraction
        var qDmg = Math.round(RageKit.getAbilityRawDamage('Q', fighter, atkMultRage, fighter.level, fighter.skillRanks.Q || 1));
        spawnSparkBurst(fighter.x - Math.cos(castAngle) * 14, fighter.y - Math.sin(castAngle) * 14, '#fbbf24', 5, 110, settings);
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          length: 230,
          color: '#dc2626',
          life: 0.28,
          maxLife: 0.28,
        });
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          length: 215,
          color: '#fbbf24',
          life: 0.22,
          maxLife: 0.22,
        });
        effects.push({
          type: 'shockwave',
          x: fighter.x + Math.cos(castAngle) * 135,
          y: fighter.y + Math.sin(castAngle) * 135,
          maxRadius: 78,
          color: '#f97316',
          life: 0.30,
          maxLife: 0.30,
        });
        performArcStrike(fighter, castAngle, 230, 0.9, qDmg, ability.name, fighters, onKill, settings, {
          heavyShake: true,
          stun: 0.65,
          redSlash: true,
        });
      } else if (slotKey === 'E') {
        // Divine Blessing: 10s, 20% lifesteal (50% vs non-heroes), capped at 18% max HP per cast
        RageKit.startDivineBlessing(fighter);
        effects.push({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 96,
          color: '#ef4444',
          life: 0.45,
          maxLife: 0.45,
        });
        effects.push({
          type: 'ring',
          x: fighter.x,
          y: fighter.y,
          maxRadius: 74,
          color: '#fbbf24',
          life: 0.38,
          maxLife: 0.38,
        });
        spawnSparkBurst(fighter.x, fighter.y, '#f59e0b', 8, 150, settings);
        spawnFloatingText(fighter.x, fighter.y - 14, 'DIVINE BLESSING (20% LS)', '#fbbf24');
      } else if (slotKey === 'R') {
        // Obaru Thrust: 260 range, 120 + 0.80 * bonus PA (then 0.60x once), wall-safe 80 pull
        var rDmg = Math.round(RageKit.getAbilityRawDamage('R', fighter, atkMultRage, fighter.level, fighter.skillRanks.R || 1));
        var pullDist = RageKit.SKILLS.R.pullDistance;
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: castAngle,
          length: 260,
          color: '#dc2626',
          life: 0.28,
          maxLife: 0.28,
        });
        effects.push({
          type: 'slash',
          x: fighter.x + Math.cos(castAngle) * 145,
          y: fighter.y + Math.sin(castAngle) * 145,
          angle: castAngle + Math.PI,
          maxRadius: 72,
          color: '#fbbf24',
          life: 0.32,
          maxLife: 0.32,
        });

        for (var i = 0; i < fighters.length; i += 1) {
          var foe = fighters[i];
          if (foe.id === fighter.id || !foe.alive) continue;
          var fdx = foe.x - fighter.x;
          var fdy = foe.y - fighter.y;
          var fdist = Math.hypot(fdx, fdy);
          if (fdist <= 260 + foe.radius) {
            var fa = Math.atan2(fdy, fdx);
            var fdiff = Math.atan2(Math.sin(fa - castAngle), Math.cos(fa - castAngle));
            if (Math.abs(fdiff) <= 0.65) {
              applyDamage(fighter, foe, rDmg, ability.name, fighters, onKill, settings, { heavyShake: true });
              applyPull(fighter, foe, pullDist);
            }
          }
        }
        if (Monsters) {
          var mApi = getMonsterCombatApi();
          var mons = Monsters.getMonsters();
          for (var mi = 0; mi < mons.length; mi += 1) {
            var mon = mons[mi];
            if (!mon.alive) continue;
            var mdx = mon.x - fighter.x;
            var mdy = mon.y - fighter.y;
            var mdist = Math.hypot(mdx, mdy);
            if (mdist <= 260 + mon.radius) {
              var ma = Math.atan2(mdy, mdx);
              var mdiff = Math.atan2(Math.sin(ma - castAngle), Math.cos(ma - castAngle));
              if (Math.abs(mdiff) <= 0.65) {
                Monsters.applyMonsterDamage(mon, rDmg, fighter, mApi);
                applyPull(fighter, mon, pullDist);
              }
            }
          }
          var chest = Monsters.getChest();
          if (chest && chest.alive && Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= 260 + chest.radius) {
            var caR = Math.atan2(chest.y - fighter.y, chest.x - fighter.x);
            if (Math.abs(Math.atan2(Math.sin(caR - castAngle), Math.cos(caR - castAngle))) <= 0.65) {
              Monsters.applyChestDamage(rDmg, fighter, mApi, onChestBrokenCb);
            }
          }
        }
        hitEnemyMinionsInArc(fighter, castAngle, 260, 1.3, rDmg, fighters);
      } else if (slotKey === 'Space' && preValidatedExecTarget) {
        var execCastId = RageKit.nextExecutionCastId(fighter);
        var execDistNow = Math.hypot(preValidatedExecTarget.x - fighter.x, preValidatedExecTarget.y - fighter.y);
        fighter.divineExecutionCharging = {
          targetId: preValidatedExecTarget.id,
          castId: execCastId,
        };
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: Math.atan2(preValidatedExecTarget.y - fighter.y, preValidatedExecTarget.x - fighter.x),
          length: execDistNow,
          color: '#dc2626',
          life: 0.34,
          maxLife: 0.34,
        });
        effects.push({
          type: 'ray',
          x: fighter.x,
          y: fighter.y,
          angle: Math.atan2(preValidatedExecTarget.y - fighter.y, preValidatedExecTarget.x - fighter.x),
          length: execDistNow,
          color: '#fbbf24',
          life: 0.24,
          maxLife: 0.24,
        });
        spawnFloatingText(fighter.x, fighter.y - 18, 'DIVINE EXECUTION!', '#ef4444');
      }
      return true;
    }

    return false;
  }

  function findNearestEnemy(source, fighters, maxDist) {
    var best = null;
    var bestD = maxDist;
    for (var i = 0; i < fighters.length; i += 1) {
      var f = fighters[i];
      if (f.id === source.id || !f.alive) continue;
      var d = Math.hypot(f.x - source.x, f.y - source.y);
      if (d <= bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  function findNearestMonster(source, maxDist) {
    if (!Monsters) return null;
    var mons = Monsters.getMonsters();
    var best = null;
    var bestD = maxDist;
    for (var i = 0; i < mons.length; i += 1) {
      if (!mons[i].alive) continue;
      var d = Math.hypot(mons[i].x - source.x, mons[i].y - source.y);
      if (d <= bestD) {
        bestD = d;
        best = mons[i];
      }
    }
    return best;
  }

  function performArcStrike(attacker, angle, range, arc, damage, abilityName, fighters, onKill, settings, opts) {
    effects.push({
      type: 'arc',
      x: attacker.x,
      y: attacker.y,
      angle: angle,
      arc: arc,
      radius: range,
      color: opts && opts.redSlash ? '#ef4444' : attacker.hero.color,
      life: 0.2,
      maxLife: 0.2,
    });
    for (var i = 0; i < fighters.length; i += 1) {
      var target = fighters[i];
      if (target.id === attacker.id || !target.alive) continue;
      var dx = target.x - attacker.x;
      var dy = target.y - attacker.y;
      var dist = Math.hypot(dx, dy);
      if (dist <= range + target.radius) {
        var angleTo = Math.atan2(dy, dx);
        var diff = Math.atan2(Math.sin(angleTo - angle), Math.cos(angleTo - angle));
        if (Math.abs(diff) <= arc * 0.56) {
          applyDamage(attacker, target, damage, abilityName, fighters, onKill, settings, opts);
          if (opts && opts.stun) applyStun(target, opts.stun);
          if (opts && opts.knockback) applyKnockback(attacker, target, opts.knockback);
        }
      }
    }

    // Also allow attacks/arcs to hit Neutral Monsters & Treasure Chest
    if (Monsters) {
      var api = getMonsterCombatApi();
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        var mon = mons[m];
        if (!mon.alive) continue;
        var mdx = mon.x - attacker.x;
        var mdy = mon.y - attacker.y;
        if (Math.hypot(mdx, mdy) <= range + mon.radius) {
          var ma = Math.atan2(mdy, mdx);
          var mdiff = Math.atan2(Math.sin(ma - angle), Math.cos(ma - angle));
          if (Math.abs(mdiff) <= arc * 0.6) {
            Monsters.applyMonsterDamage(mon, damage, attacker, api);
          }
        }
      }
      var chest = Monsters.getChest();
      if (chest && chest.alive) {
        var cdx = chest.x - attacker.x;
        var cdy = chest.y - attacker.y;
        if (Math.hypot(cdx, cdy) <= range + chest.radius) {
          var ca = Math.atan2(cdy, cdx);
          var cdiff = Math.atan2(Math.sin(ca - angle), Math.cos(ca - angle));
          if (Math.abs(cdiff) <= arc * 0.6) {
            Monsters.applyChestDamage(damage, attacker, api, onChestBrokenCb);
          }
        }
      }
    }

    // Also allow basic attacks/arcs to hit Xeno minions
    hitEnemyMinionsInArc(attacker, angle, range, arc, damage, fighters);
  }

  function hitEnemyMinionsInArc(attacker, angle, range, arc, damage, fighters) {
    for (var i = 0; i < fighters.length; i += 1) {
      var owner = fighters[i];
      if (owner.id === attacker.id || owner.minions.length === 0) continue;
      for (var m = 0; m < owner.minions.length; m += 1) {
        var minion = owner.minions[m];
        if (!minion.alive) continue;
        var dx = minion.x - attacker.x;
        var dy = minion.y - attacker.y;
        if (Math.hypot(dx, dy) <= range + minion.radius) {
          var a = Math.atan2(dy, dx);
          var diff = Math.atan2(Math.sin(a - angle), Math.cos(a - angle));
          if (Math.abs(diff) <= arc * 0.6) {
            applyMinionDamage(minion, damage);
          }
        }
      }
    }
  }

  function performDashStrike(attacker, angle, distance, hitRadius, damage, abilityName, fighters, onKill, settings) {
    var startX = attacker.x;
    var startY = attacker.y;
    var steps = 6;
    var stepDist = distance / steps;
    var hitIds = {};
    var api = getMonsterCombatApi();
    for (var s = 0; s < steps; s += 1) {
      var nx = attacker.x + Math.cos(angle) * stepDist;
      var ny = attacker.y + Math.sin(angle) * stepDist;
      if (!Arena.isPointBlocked(nx, ny, attacker.radius)) {
        attacker.x = nx;
        attacker.y = ny;
      }
      for (var k = 0; k < fighters.length; k += 1) {
        var foe = fighters[k];
        if (foe.id === attacker.id || !foe.alive || hitIds[foe.id]) continue;
        if (Math.hypot(foe.x - attacker.x, foe.y - attacker.y) <= hitRadius + foe.radius) {
          hitIds[foe.id] = true;
          applyDamage(attacker, foe, damage, abilityName, fighters, onKill, settings);
        }
      }
      if (Monsters) {
        var mons = Monsters.getMonsters();
        for (var m = 0; m < mons.length; m += 1) {
          var mon = mons[m];
          if (!mon.alive || hitIds[mon.id]) continue;
          if (Math.hypot(mon.x - attacker.x, mon.y - attacker.y) <= hitRadius + mon.radius) {
            hitIds[mon.id] = true;
            Monsters.applyMonsterDamage(mon, damage, attacker, api);
          }
        }
        var chest = Monsters.getChest();
        if (chest && chest.alive && !hitIds[chest.id]) {
          if (Math.hypot(chest.x - attacker.x, chest.y - attacker.y) <= hitRadius + chest.radius) {
            hitIds[chest.id] = true;
            Monsters.applyChestDamage(damage, attacker, api, onChestBrokenCb);
          }
        }
      }
    }
    effects.push({
      type: 'dash_trail',
      x: startX,
      y: startY,
      angle: angle,
      length: Math.max(40, Math.hypot(attacker.x - startX, attacker.y - startY)),
      color: attacker.hero.color,
      life: 0.3,
      maxLife: 0.3,
    });
    if (ElementalVfx) {
      ElementalVfx.emitDashTrail(attacker.x, attacker.y, angle, attacker.hero.color, settings || activeSettings);
    }
    Arena.resolveEntityCollision(attacker);
  }

  function performNova(attacker, radius, damage, knockback, abilityName, fighters, onKill, settings, color, skipRing) {
    if (!skipRing) {
      effects.push({
        type: 'ring',
        x: attacker.x,
        y: attacker.y,
        maxRadius: radius,
        color: color || attacker.hero.color,
        life: 0.34,
        maxLife: 0.34,
      });
    }
    for (var i = 0; i < fighters.length; i += 1) {
      var target = fighters[i];
      if (target.id === attacker.id || !target.alive) continue;
      if (Math.hypot(target.x - attacker.x, target.y - attacker.y) <= radius + target.radius) {
        applyDamage(attacker, target, damage, abilityName, fighters, onKill, settings);
        if (knockback) applyKnockback(attacker, target, knockback);
      }
    }
    if (Monsters) {
      var api = getMonsterCombatApi();
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        var mon = mons[m];
        if (!mon.alive) continue;
        if (Math.hypot(mon.x - attacker.x, mon.y - attacker.y) <= radius + mon.radius) {
          Monsters.applyMonsterDamage(mon, damage, attacker, api);
        }
      }
      var chest = Monsters.getChest();
      if (chest && chest.alive && Math.hypot(chest.x - attacker.x, chest.y - attacker.y) <= radius + chest.radius) {
        Monsters.applyChestDamage(damage, attacker, api, onChestBrokenCb);
      }
    }
  }

  function spawnProjectile(owner, angle, cfg) {
    projectiles.push({
      ownerId: owner.id,
      x: owner.x + Math.cos(angle) * (owner.radius + 8),
      y: owner.y + Math.sin(angle) * (owner.radius + 8),
      vx: Math.cos(angle) * cfg.speed,
      vy: Math.sin(angle) * cfg.speed,
      angle: angle,
      radius: cfg.radius || 7,
      damage: cfg.damage || 0,
      color: cfg.isLastBullet ? '#fef08a' : cfg.isNetProjectile ? '#facc15' : owner.hero.color,
      pierce: Boolean(cfg.pierce),
      hitIds: {},
      appliesMark: Boolean(cfg.appliesMark),
      chillDuration: cfg.chillDuration || 0,
      isNetProjectile: Boolean(cfg.isNetProjectile),
      isLastBullet: Boolean(cfg.isLastBullet),
      isBasicAttack: Boolean(cfg.isBasicAttack),
      ignoreDefense: Boolean(cfg.ignoreDefense),
      ignoreDodge: Boolean(cfg.ignoreDodge),
      ignoreBetaImmunity: Boolean(cfg.ignoreBetaImmunity),
      abilityName: cfg.name,
      life: cfg.life || 1.0,
    });
  }

  function triggerBetaDeadlock(beta, fighters, onKill, settings) {
    beta.emperorForm = false;
    beta.emperorMeter = 0;
    cameraShakeAmount = Math.min(14, cameraShakeAmount + 10);
    Audio.playSfx('special');
    spawnFloatingText(beta.x, beta.y - 14, 'DEADLOCK!', '#ff2244');
    effects.push({
      type: 'crystal_pillar',
      x: beta.x + Math.cos(beta.angle) * 140,
      y: beta.y + Math.sin(beta.angle) * 140,
      maxRadius: 120,
      color: '#ff2244',
      beam: true,
      life: 0.6,
      maxLife: 0.6,
    });
    performArcStrike(beta, beta.angle, 420, 1.35, 300, 'Deadlock', fighters, onKill, settings, {
      redSlash: true,
      heavyShake: true,
    });
  }

  function updateFighterVitals(fighter, dt, allFighters, onKill, settings) {
    var stepDt = Math.max(0.001, dt || 0.016);
    var vx = typeof fighter._prevX === 'number' ? (fighter.x - fighter._prevX) / stepDt : 0;
    var vy = typeof fighter._prevY === 'number' ? (fighter.y - fighter._prevY) / stepDt : 0;
    fighter._prevX = fighter.x;
    fighter._prevY = fighter.y;
    if (AnimSystem) {
      AnimSystem.updateEntityAnimation(fighter, dt, vx, vy);
    }

    if (!fighter.alive) {
      fighter.respawnTimer -= dt;
      if (fighter.respawnTimer <= 0) {
        var spawn = fighter.isDummy ? { x: fighter.x, y: fighter.y } : Arena.findSafeSpawn(allFighters);
        fighter.x = spawn.x;
        fighter.y = spawn.y;
        fighter._prevX = spawn.x;
        fighter._prevY = spawn.y;
        fighter.hp = fighter.maxHp;
        fighter.energy = fighter.maxEnergy;
        fighter.ammo = fighter.maxAmmo;
        fighter.alive = true;
        fighter.stunTimer = 0;
        fighter.freezeTimer = 0;
        fighter.rootSnareTimer = 0;
        fighter.stealthTimer = 0;
        fighter.speedBoostTimer = 0;
        fighter.chillTimer = 0;
        fighter.regenAuraTimer = 0;
        fighter.selfRootTimer = 0;
        fighter.markedTimer = 0;
        if (getRageKit()) {
          getRageKit().resetStateOnDeath(fighter);
        } else {
          fighter.divineBlessingTimer = 0;
          fighter.divineExecutionCharging = null;
          fighter.rageForm = 1;
          fighter.rageFormTimer = 0;
        }
        fighter.shadowEnergy = fighter.maxShadowEnergy || 100;
        fighter.electricCharge = fighter.maxElectricCharge || 100;
        fighter.natureEnergy = fighter.maxNatureEnergy || 100;
        fighter.corruptedLook = null;
        if (StatusEffects) StatusEffects.clearAll(fighter);
        fighter.spawnShieldTimer = fighter.isPlayer ? CONFIG.SPAWN_SHIELD_SECONDS : 0;
        if (fighter.hero.id === 'xeno' && !fighter.isDummy) {
          initXenoMinions(fighter);
        }
        if (AnimSystem) AnimSystem.triggerEventAnim(fighter, 'respawn', 0.45);
      }
      return;
    }

    if (fighter.spawnShieldTimer > 0) fighter.spawnShieldTimer -= dt;
    if (fighter.hitFlashTimer > 0) fighter.hitFlashTimer -= dt;
    if (fighter.selfRootTimer > 0) fighter.selfRootTimer -= dt;
    if (fighter.ccImmuneTimer > 0) fighter.ccImmuneTimer -= dt;
    if (fighter.afterimageTimer > 0) fighter.afterimageTimer -= dt;
    if (fighter.evadeTimer > 0) fighter.evadeTimer -= dt;
    if (fighter.stealthTimer > 0) fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);

    if (StatusEffects) {
      StatusEffects.update(fighter, dt, {
        onDotTick: function (f, dmg, ef) {
          var src = ef.sourceId ? findFighterById(allFighters, ef.sourceId) : null;
          applyDamage(src, f, dmg, ef.name, allFighters, onKill, settings, {
            isDot: true,
            ignoreDefense: true,
            ignoreDodge: true,
            dotColor: ef.hex,
          });
          spawnSparkBurst(f.x, f.y, ef.hex, 3, 110, settings);
        },
        onHealTick: function (f, healAmt) {
          if (f.hp < f.maxHp) {
            f.hp = Math.min(f.maxHp, f.hp + healAmt);
            spawnFloatingText(f.x, f.y - 12, '+' + healAmt, '#2dd4bf');
          }
        },
        onExpire: function (f, ef) {
          spawnSparkBurst(f.x, f.y - f.radius, ef.hex || '#38bdf8', 3, 95, settings);
        },
      });
    } else {
      if (fighter.stunTimer > 0) fighter.stunTimer -= dt;
      if (fighter.freezeTimer > 0) fighter.freezeTimer = Math.max(0, fighter.freezeTimer - dt);
      if (fighter.rootSnareTimer > 0) fighter.rootSnareTimer = Math.max(0, fighter.rootSnareTimer - dt);
      if (fighter.chillTimer > 0) fighter.chillTimer = Math.max(0, fighter.chillTimer - dt);
      if (fighter.speedBoostTimer > 0) fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
      if (fighter.markedTimer > 0) fighter.markedTimer -= dt;
      if (fighter.damageBuffTimer > 0) fighter.damageBuffTimer = Math.max(0, fighter.damageBuffTimer - dt);
      if (fighter.regenAuraTimer > 0) {
        fighter.regenAuraTimer = Math.max(0, fighter.regenAuraTimer - dt);
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + 28 * dt);
      }
    }

    if (fighter.speedStackTimer > 0) {
      fighter.speedStackTimer -= dt;
      if (fighter.speedStackTimer <= 0) fighter.speedStacks = 0;
    }

    // Jonathan Dodge slide
    if (fighter.dodgeTimer > 0) {
      fighter.dodgeTimer -= dt;
      fighter.x += Math.cos(fighter.dodgeAngle) * 850 * dt;
      fighter.y += Math.sin(fighter.dodgeAngle) * 850 * dt;
      Arena.resolveEntityCollision(fighter);
    }

    // Jonathan Rapid Draw charge & volley firing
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
          var rdDmg = 28 * (fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1);
          spawnProjectile(fighter, fighter.rapidDrawAngle || fighter.angle, {
            speed: 1100,
            life: 1.1,
            radius: 6,
            damage: rdDmg,
            name: 'Rapid Draw',
          });
          if (fighter.isPlayer) Audio.playSfx('attack');
        } else {
          fighter.rapidDrawBurstLeft = 0;
        }
      }
    }

    // Beta Emperor Form drain & Unleash immunity release
    if (fighter.emperorForm) {
      fighter.emperorMeter = Math.max(0, fighter.emperorMeter - 5 * dt);
      if (fighter.emperorMeter <= 0) {
        triggerBetaDeadlock(fighter, allFighters, onKill, settings);
      }
    }
    if (fighter.unleashImmunityTimer > 0) {
      fighter.unleashImmunityTimer -= dt;
      if (fighter.unleashImmunityTimer <= 0) {
        fighter.unleashImmunityTimer = 0;
        if (fighter.storedPreventedDamage > 0) {
          performNova(
            fighter,
            350,
            fighter.storedPreventedDamage,
            240,
            'Unleash Release',
            allFighters,
            onKill,
            settings,
            '#facc15'
          );
          fighter.storedPreventedDamage = 0;
        }
      }
    }

    // Xeno Soul Steal completion
    if (fighter.soulStealChannelTimer > 0) {
      fighter.soulStealChannelTimer -= dt;
      if (fighter.soulStealChannelTimer <= 0) {
        fighter.soulStealChannelTimer = 0;
        var ssDmg = 170 * (fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1);
        var palette = ['#22ff88', '#00e5ff', '#ff2e93', '#facc15', '#a855f7'];
        var patterns = ['stripes', 'dots', 'ring'];
        for (var i = 0; i < allFighters.length; i += 1) {
          var t = allFighters[i];
          if (t.id === fighter.id || !t.alive) continue;
          if (Math.hypot(t.x - fighter.x, t.y - fighter.y) <= 300) {
            applyDamage(fighter, t, ssDmg, 'Soul Steal', allFighters, onKill, settings, { heavyShake: true });
            if (t.alive) {
              t.corruptedLook = {
                color: palette[Math.floor(Math.random() * palette.length)],
                pattern: patterns[Math.floor(Math.random() * patterns.length)],
              };
            }
          }
        }
        if (Monsters) {
          var apiSS = getMonsterCombatApi();
          var monsSS = Monsters.getMonsters();
          for (var ms = 0; ms < monsSS.length; ms += 1) {
            if (monsSS[ms].alive && Math.hypot(monsSS[ms].x - fighter.x, monsSS[ms].y - fighter.y) <= 300) {
              Monsters.applyMonsterDamage(monsSS[ms], ssDmg, fighter, apiSS);
            }
          }
        }
      }
    }

    // Rage Break Through updates
    if (fighter.hero && fighter.hero.id === 'rage') {
      var RageKitTick = getRageKit();
      if (fighter.divineBlessingTimer > 0) {
        fighter.divineBlessingTimer = Math.max(0, fighter.divineBlessingTimer - dt);
        if (fighter.divineBlessingTimer <= 0) {
          fighter.divineBlessingHealCapRemaining = 0;
        }
      }
      if (fighter.rageForm >= 4) {
        fighter.ccImmuneTimer = Math.max(fighter.ccImmuneTimer || 0, 0.5);
      }
      if (RageKitTick) {
        var formEv = RageKitTick.tickFormTimer(fighter, dt);
        if (formEv && formEv.downgraded) {
          spawnFloatingText(fighter.x, fighter.y - 18, 'FORM DOWNGRADE: ' + formEv.formName, '#f59e0b');
          effects.push({
            type: 'ring',
            x: fighter.x,
            y: fighter.y,
            maxRadius: 68,
            color: '#f97316',
            life: 0.35,
            maxLife: 0.35,
          });
        }
      }
      if (fighter.divineExecutionCharging) {
        var ch = fighter.divineExecutionCharging;
        var exTarget = findFighterById(allFighters, ch.targetId);
        if (!exTarget || !exTarget.alive || exTarget.isDummy) {
          fighter.divineExecutionCharging = null;
        } else {
          var chDist = Math.hypot(exTarget.x - fighter.x, exTarget.y - fighter.y);
          var chAngle = Math.atan2(exTarget.y - fighter.y, exTarget.x - fighter.x);
          fighter.angle = chAngle;
          var chStep = 1100 * dt;
          if (chDist <= chStep + 45 || chDist < 65) {
            fighter.x = exTarget.x - Math.cos(chAngle) * 35;
            fighter.y = exTarget.y - Math.sin(chAngle) * 35;
            Arena.resolveEntityCollision(fighter);
            var atkMultExec = fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1;
            var exDmg = RageKitTick
              ? RageKitTick.computeDivineExecutionRawDamage(fighter, exTarget, atkMultExec, fighter.level)
              : 100;
            fighter.divineExecutionCharging = null;
            effects.push({
              type: 'shockwave',
              x: exTarget.x,
              y: exTarget.y,
              maxRadius: 170,
              color: '#dc2626',
              life: 0.45,
              maxLife: 0.45,
            });
            effects.push({
              type: 'shockwave',
              x: exTarget.x,
              y: exTarget.y,
              maxRadius: 120,
              color: '#fbbf24',
              life: 0.35,
              maxLife: 0.35,
            });
            applyDamage(fighter, exTarget, exDmg, 'Divine Execution', allFighters, onKill, settings, {
              heavyShake: true,
              isDivineExecution: true,
              execCastId: ch.castId,
            });
          } else {
            fighter.x += Math.cos(chAngle) * chStep;
            fighter.y += Math.sin(chAngle) * chStep;
            Arena.resolveEntityCollision(fighter);
            if (Math.random() < 0.6) {
              effects.push({
                type: 'slash',
                x: fighter.x,
                y: fighter.y,
                angle: chAngle,
                maxRadius: 28,
                color: '#ef4444',
                life: 0.2,
                maxLife: 0.2,
              });
            }
          }
        }
      }
    }

    // Cooldowns (Overcharge Pulse grants +35% faster skill recovery)
    var cdTickMult = activeEventId === 'overcharge_pulse' ? 1.35 : 1;
    var keys = Object.keys(fighter.cooldowns);
    for (var c = 0; c < keys.length; c += 1) {
      var k = keys[c];
      if (fighter.cooldowns[k] > 0) {
        fighter.cooldowns[k] = Math.max(0, fighter.cooldowns[k] - dt * cdTickMult);
      }
    }

    // Energy / resource regen
    var resMult = activeEventId === 'overcharge_pulse' ? 1.45 : 1;
    if (fighter.hero.resourceType === 'energy') {
      var regenRate = fighter.combatStats ? fighter.combatStats.energyRegen || CONFIG.ENERGY_REGEN_PER_SEC : CONFIG.ENERGY_REGEN_PER_SEC;
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + regenRate * resMult * dt);
    } else if (fighter.hero.resourceType === 'shadow') {
      fighter.shadowEnergy = Math.min(fighter.maxShadowEnergy || 100, (fighter.shadowEnergy || 0) + 9 * resMult * dt);
    } else if (fighter.hero.resourceType === 'charge') {
      fighter.electricCharge = Math.min(fighter.maxElectricCharge || 100, (fighter.electricCharge || 0) + 10 * resMult * dt);
    } else if (fighter.hero.resourceType === 'nature') {
      fighter.natureEnergy = Math.min(fighter.maxNatureEnergy || 100, (fighter.natureEnergy || 0) + 9 * resMult * dt);
    }

    // Xeno Minions Update
    if (fighter.hero.id === 'xeno' && !fighter.isDummy) {
      updateXenoMinions(fighter, dt, allFighters, onKill, settings);
    }
  }

  function updateXenoMinions(xeno, dt, fighters, onKill, settings) {
    var lv = Math.min(20, xeno.level);
    var baseDmg = 18 + 0.8 * lv;
    var baseInterval = (900 - 12 * lv) / 1000;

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
      var speed = CONFIG.BASE_SPEED + xeno.speedStacks * 10 + (isCharged ? 90 : 0);
      var dmg = baseDmg * (isCharged ? 2 : 1);

      // Find nearest enemy fighter or neutral monster within detectRange from Xeno
      var target = null;
      var targetIsMonster = false;
      var bestDist = Infinity;
      for (var j = 0; j < fighters.length; j += 1) {
        var cand = fighters[j];
        if (cand.id === xeno.id || !cand.alive) continue;
        if (Math.hypot(cand.x - xeno.x, cand.y - xeno.y) <= detectRange) {
          var dm = Math.hypot(cand.x - m.x, cand.y - m.y);
          if (dm < bestDist) {
            bestDist = dm;
            target = cand;
            targetIsMonster = false;
          }
        }
      }
      if (!target && Monsters) {
        var monsMin = Monsters.getMonsters();
        for (var mm = 0; mm < monsMin.length; mm += 1) {
          var monCand = monsMin[mm];
          if (!monCand.alive) continue;
          if (Math.hypot(monCand.x - xeno.x, monCand.y - xeno.y) <= detectRange) {
            var dmm = Math.hypot(monCand.x - m.x, monCand.y - m.y);
            if (dmm < bestDist) {
              bestDist = dmm;
              target = monCand;
              targetIsMonster = true;
            }
          }
        }
      }

      if (target) {
        var ang = Math.atan2(target.y - m.y, target.x - m.x);
        if (bestDist > target.radius + m.radius + 6) {
          m.x += Math.cos(ang) * speed * dt;
          m.y += Math.sin(ang) * speed * dt;
        }
        if (bestDist <= target.radius + m.radius + 14 && m.attackCooldown <= 0) {
          m.attackCooldown = baseInterval;
          if (targetIsMonster && Monsters) {
            Monsters.applyMonsterDamage(target, dmg, xeno, getMonsterCombatApi());
          } else {
            applyDamage(xeno, target, dmg, 'Undead Command', fighters, onKill, settings);
          }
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
        // Orbit Xeno at radius 65 when idle
        var orbitAngle = (i / 5) * Math.PI * 2 + performance.now() * 0.0022;
        var destX = xeno.x + Math.cos(orbitAngle) * 65;
        var destY = xeno.y + Math.sin(orbitAngle) * 65;
        var odx = destX - m.x;
        var ody = destY - m.y;
        var odist = Math.hypot(odx, ody);
        if (odist > 4) {
          var step = Math.min(odist, speed * dt);
          m.x += (odx / odist) * step;
          m.y += (ody / odist) * step;
        }
      }
    }
  }

  function update(dt, fighters, onKill, settings) {
    if (settings) activeSettings = settings;
    cameraShakeAmount = Math.max(0, cameraShakeAmount - dt * 22);
    if (monochromeTimer > 0) monochromeTimer = Math.max(0, monochromeTimer - dt);
    if (ParticleEngine) ParticleEngine.update(dt);

    // Delayed multi-hit tasks (Beta After Attack / Emperor Flurry)
    for (var d = delayedTasks.length - 1; d >= 0; d -= 1) {
      delayedTasks[d].delay -= dt;
      if (delayedTasks[d].delay <= 0) {
        var fn = delayedTasks[d].fn;
        delayedTasks.splice(d, 1);
        fn();
      }
    }

    // Projectiles & thrown nets
    for (var i = projectiles.length - 1; i >= 0; i -= 1) {
      var p = projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      var owner = findFighterById(fighters, p.ownerId);

      if (p.isNetProjectile) {
        if (p.life <= 0 || Arena.isPointBlocked(p.x, p.y, 10)) {
          netTraps.push({
            ownerId: p.ownerId,
            x: p.x,
            y: p.y,
            radius: 34,
            life: 6.0,
          });
          projectiles.splice(i, 1);
        }
        continue;
      }

      var removeProj = p.life <= 0 || Arena.isPointBlocked(p.x, p.y, p.radius * 0.4);
      if (!removeProj) {
        for (var j = 0; j < fighters.length; j += 1) {
          var target = fighters[j];
          if (target.id === p.ownerId || !target.alive || p.hitIds[target.id]) continue;
          var dist = Math.hypot(target.x - p.x, target.y - p.y);
          if (dist <= target.radius + p.radius) {
            p.hitIds[target.id] = true;
            var dealtDmg = p.damage;
            if (p.isLastBullet && dist <= (target.radius ? target.radius * 0.75 : 18)) {
              dealtDmg = 360;
              spawnFloatingText(target.x, target.y - 14, 'DIRECT CENTER!', '#facc15');
            }
            applyDamage(owner, target, dealtDmg, p.abilityName, fighters, onKill, settings, {
              isBasicAttack: p.isBasicAttack,
              ignoreDefense: p.ignoreDefense,
              ignoreDodge: p.ignoreDodge,
              ignoreBetaImmunity: p.ignoreBetaImmunity,
              heavyShake: p.isLastBullet,
            });
            if (p.appliesMark && target.alive) {
              if (StatusEffects) {
                StatusEffects.apply(target, 'mark', { duration: 5.0, potency: 0.25, sourceId: p.ownerId });
              } else {
                target.markedTimer = 5.0;
              }
              spawnFloatingText(target.x, target.y - 12, 'MARKED 5s', '#00e5ff');
            }
            if (p.chillDuration > 0 && target.alive) {
              if (StatusEffects) {
                StatusEffects.apply(target, 'slow', { duration: p.chillDuration, potency: 0.32, sourceId: p.ownerId });
              } else {
                target.chillTimer = Math.max(target.chillTimer || 0, p.chillDuration);
              }
            }
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
      }

      // Check collision against active Glacius Ice Walls
      if (!removeProj && iceWalls.length > 0) {
        for (var wi = iceWalls.length - 1; wi >= 0; wi -= 1) {
          var wall = iceWalls[wi];
          if (wall.ownerId === p.ownerId) continue;
          var wdx = p.x - wall.x;
          var wdy = p.y - wall.y;
          var wCos = Math.cos(-wall.angle);
          var wSin = Math.sin(-wall.angle);
          var lx = wdx * wCos - wdy * wSin;
          var ly = wdx * wSin + wdy * wCos;
          if (Math.abs(lx) <= wall.halfLen + p.radius && Math.abs(ly) <= wall.thickness * 0.5 + p.radius) {
            wall.hp -= Math.max(15, p.damage || 25);
            wall.hitFlashTimer = 0.1;
            spawnSparkBurst(p.x, p.y, '#7dd3fc', 4, 150, settings);
            if (wall.hp <= 0) {
              effects.push({ type: 'ring', x: wall.x, y: wall.y, maxRadius: 68, color: '#7dd3fc', life: 0.35, maxLife: 0.35 });
              iceWalls.splice(wi, 1);
            }
            if (!p.isLastBullet) {
              removeProj = true;
              break;
            }
          }
        }
      }

      if (!removeProj && Monsters) {
        var projApi = getMonsterCombatApi();
        var projMons = Monsters.getMonsters();
        for (var pmi = 0; pmi < projMons.length; pmi += 1) {
          var pMon = projMons[pmi];
          if (!pMon.alive || p.hitIds[pMon.id]) continue;
          if (Math.hypot(pMon.x - p.x, pMon.y - p.y) <= pMon.radius + p.radius) {
            p.hitIds[pMon.id] = true;
            Monsters.applyMonsterDamage(pMon, p.damage, owner, projApi);
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
        if (!removeProj) {
          var pChest = Monsters.getChest();
          if (pChest && pChest.alive && !p.hitIds[pChest.id]) {
            if (Math.hypot(pChest.x - p.x, pChest.y - p.y) <= pChest.radius + p.radius) {
              p.hitIds[pChest.id] = true;
              Monsters.applyChestDamage(p.damage, owner, projApi, onChestBrokenCb);
              if (!p.pierce) {
                removeProj = true;
              }
            }
          }
        }
      }

      if (!removeProj) {
        // Bullets can also hit enemy Xeno minions
        for (var fi = 0; fi < fighters.length; fi += 1) {
          var fOwner = fighters[fi];
          if (fOwner.id === p.ownerId || fOwner.minions.length === 0) continue;
          for (var mi = 0; mi < fOwner.minions.length; mi += 1) {
            var minion = fOwner.minions[mi];
            if (!minion.alive) continue;
            if (Math.hypot(minion.x - p.x, minion.y - p.y) <= minion.radius + p.radius) {
              applyMinionDamage(minion, p.damage);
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
        projectiles.splice(i, 1);
      }
    }

    // Armed Net Traps (6s duration, 1.8s stun)
    for (var nt = netTraps.length - 1; nt >= 0; nt -= 1) {
      var trap = netTraps[nt];
      trap.life -= dt;
      var triggered = false;
      for (var t = 0; t < fighters.length; t += 1) {
        var foe = fighters[t];
        if (foe.id === trap.ownerId || !foe.alive || foe.spawnShieldTimer > 0) continue;
        if (Math.hypot(foe.x - trap.x, foe.y - trap.y) <= trap.radius + foe.radius) {
          applyStun(foe, 1.8);
          spawnFloatingText(foe.x, foe.y - 12, 'NETTED 1.8s', '#22ff88');
          triggered = true;
          break;
        }
      }
      if (triggered || trap.life <= 0) {
        netTraps.splice(nt, 1);
      }
    }

    // Volt Electric Traps
    for (var et = electricTraps.length - 1; et >= 0; et -= 1) {
      var eTrap = electricTraps[et];
      eTrap.life -= dt;
      if (eTrap.armDelay > 0) {
        eTrap.armDelay -= dt;
        continue;
      }
      var eOwner = findFighterById(fighters, eTrap.ownerId);
      var eTriggered = false;
      for (var ef = 0; ef < fighters.length; ef += 1) {
        var eFoe = fighters[ef];
        if (eFoe.id === eTrap.ownerId || !eFoe.alive || eFoe.spawnShieldTimer > 0) continue;
        if (Math.hypot(eFoe.x - eTrap.x, eFoe.y - eTrap.y) <= eTrap.radius + eFoe.radius) {
          applyDamage(eOwner, eFoe, eTrap.damage, 'Electric Trap', fighters, onKill, settings, { heavyShake: true });
          applyStun(eFoe, 0.95);
          effects.push({ type: 'emperor_burst', x: eTrap.x, y: eTrap.y, maxRadius: eTrap.radius * 1.15, color: '#fde047', life: 0.35, maxLife: 0.35 });
          eTriggered = true;
          break;
        }
      }
      if (eTriggered || eTrap.life <= 0) {
        electricTraps.splice(et, 1);
      }
    }

    // Glacius Frozen Fields
    for (var ff = frozenFields.length - 1; ff >= 0; ff -= 1) {
      var field = frozenFields[ff];
      field.life -= dt;
      field.tickClock -= dt;
      var fOwnerGl = findFighterById(fighters, field.ownerId);
      if (field.tickClock <= 0) {
        field.tickClock = 0.6;
        for (var gf = 0; gf < fighters.length; gf += 1) {
          var gFoe = fighters[gf];
          if (gFoe.id === field.ownerId || !gFoe.alive) continue;
          if (Math.hypot(gFoe.x - field.x, gFoe.y - field.y) <= field.radius + gFoe.radius) {
            applyDamage(fOwnerGl, gFoe, field.damage, 'Frozen Field', fighters, onKill, settings);
            if (gFoe.alive) {
              if (StatusEffects) {
                StatusEffects.apply(gFoe, 'slow', { duration: 1.0, potency: 0.32, sourceId: field.ownerId });
              } else {
                gFoe.chillTimer = Math.max(gFoe.chillTimer || 0, 1.0);
              }
            }
          }
        }
        if (Monsters) {
          var ffApi = getMonsterCombatApi();
          var ffMons = Monsters.getMonsters();
          for (var fm = 0; fm < ffMons.length; fm += 1) {
            if (ffMons[fm].alive && Math.hypot(ffMons[fm].x - field.x, ffMons[fm].y - field.y) <= field.radius + ffMons[fm].radius) {
              Monsters.applyMonsterDamage(ffMons[fm], field.damage, fOwnerGl, ffApi);
            }
          }
        }
      }
      if (field.life <= 0) {
        frozenFields.splice(ff, 1);
      }
    }

    // Glacius Ice Walls (block movement & expire)
    for (var iw = iceWalls.length - 1; iw >= 0; iw -= 1) {
      var wItem = iceWalls[iw];
      wItem.life -= dt;
      if (wItem.hitFlashTimer > 0) wItem.hitFlashTimer -= dt;
      for (var wf = 0; wf < fighters.length; wf += 1) {
        var fMove = fighters[wf];
        if (!fMove.alive || fMove.id === wItem.ownerId) continue;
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
        }
      }
      if (wItem.life <= 0 || wItem.hp <= 0) {
        iceWalls.splice(iw, 1);
      }
    }

    // Phantom Shadow Clones
    for (var sci = shadowClones.length - 1; sci >= 0; sci -= 1) {
      var clone = shadowClones[sci];
      clone.life -= dt;
      if (clone.attackCd > 0) clone.attackCd -= dt;
      if (clone.hitFlashTimer > 0) clone.hitFlashTimer -= dt;
      var scOwner = findFighterById(fighters, clone.ownerId);
      var scTarget = scOwner ? findNearestEnemy({ id: clone.ownerId, x: clone.x, y: clone.y }, fighters, 340) : null;
      if (scTarget) {
        var sca = Math.atan2(scTarget.y - clone.y, scTarget.x - clone.x);
        clone.angle = sca;
        var scd = Math.hypot(scTarget.x - clone.x, scTarget.y - clone.y);
        if (scd > scTarget.radius + clone.radius + 8) {
          clone.x += Math.cos(sca) * 285 * dt;
          clone.y += Math.sin(sca) * 285 * dt;
        } else if (clone.attackCd <= 0) {
          clone.attackCd = 0.7;
          effects.push({ type: 'arc', x: clone.x, y: clone.y, angle: sca, arc: 1.5, radius: 64, color: '#9333ea', life: 0.18, maxLife: 0.18 });
          applyDamage(scOwner, scTarget, clone.damage, 'Shadow Clone', fighters, onKill, settings);
        }
      }
      if (clone.life <= 0 || clone.hp <= 0) {
        if (scOwner) {
          effects.push({ type: 'ring', x: clone.x, y: clone.y, maxRadius: 95, color: '#9333ea', life: 0.35, maxLife: 0.35 });
          for (var sck = 0; sck < fighters.length; sck += 1) {
            var kfoe = fighters[sck];
            if (kfoe.id === clone.ownerId || !kfoe.alive) continue;
            if (Math.hypot(kfoe.x - clone.x, kfoe.y - clone.y) <= 95 + kfoe.radius) {
              applyDamage(scOwner, kfoe, clone.explosionDamage || 60, 'Clone Burst', fighters, onKill, settings);
            }
          }
        }
        shadowClones.splice(sci, 1);
      }
    }

    // Dreadroot Summoned Beasts
    for (var bi = beasts.length - 1; bi >= 0; bi -= 1) {
      var beast = beasts[bi];
      beast.life -= dt;
      if (beast.attackCd > 0) beast.attackCd -= dt;
      if (beast.hitFlashTimer > 0) beast.hitFlashTimer -= dt;
      var bOwner = findFighterById(fighters, beast.ownerId);
      if (bOwner && bOwner.alive && bOwner.regenAuraTimer > 0) {
        beast.hp = Math.min(beast.maxHp, beast.hp + 25 * dt);
      }
      var bTarget = findNearestEnemy({ id: beast.ownerId, x: beast.x, y: beast.y }, fighters, 420);
      var bTargetIsMon = false;
      if (!bTarget && Monsters) {
        bTarget = findNearestMonster({ x: beast.x, y: beast.y }, 320);
        bTargetIsMon = Boolean(bTarget);
      }
      if (bTarget) {
        var ba = Math.atan2(bTarget.y - beast.y, bTarget.x - beast.x);
        beast.angle = ba;
        var bd = Math.hypot(bTarget.x - beast.x, bTarget.y - beast.y);
        if (bd > bTarget.radius + beast.radius + 8) {
          beast.x += Math.cos(ba) * beast.speed * dt;
          beast.y += Math.sin(ba) * beast.speed * dt;
        } else if (beast.attackCd <= 0) {
          beast.attackCd = beast.attackInterval || 0.75;
          effects.push({ type: 'arc', x: beast.x, y: beast.y, angle: ba, arc: 1.5, radius: beast.radius + 36, color: '#22ff88', life: 0.18, maxLife: 0.18 });
          if (bTargetIsMon && Monsters) {
            Monsters.applyMonsterDamage(bTarget, beast.damage, bOwner, getMonsterCombatApi());
          } else {
            applyDamage(bOwner, bTarget, beast.damage, beast.isAlpha ? 'Ancient Beast' : 'Hunting Beast', fighters, onKill, settings);
            if (beast.isAlpha && bTarget.alive) {
              applyStun(bTarget, 0.35);
            }
          }
        }
      } else if (bOwner && bOwner.alive) {
        var followDist = Math.hypot(bOwner.x - beast.x, bOwner.y - beast.y);
        if (followDist > 75) {
          var fa = Math.atan2(bOwner.y - beast.y, bOwner.x - beast.x);
          beast.angle = fa;
          beast.x += Math.cos(fa) * beast.speed * 0.85 * dt;
          beast.y += Math.sin(fa) * beast.speed * 0.85 * dt;
        }
      }
      if (beast.life <= 0 || beast.hp <= 0) {
        beasts.splice(bi, 1);
      }
    }

    // Xeno Soul Eater tethers
    for (var se = soulEaters.length - 1; se >= 0; se -= 1) {
      var tether = soulEaters[se];
      var xeno = findFighterById(fighters, tether.ownerId);
      var victim = tether.isMonsterTarget && Monsters
        ? findFighterById(Monsters.getMonsters(), tether.targetId)
        : findFighterById(fighters, tether.targetId);
      if (
        !xeno ||
        !xeno.alive ||
        !victim ||
        !victim.alive ||
        (!tether.isMonsterTarget && victim.spawnShieldTimer > 0) ||
        Math.hypot(victim.x - xeno.x, victim.y - xeno.y) > 360
      ) {
        soulEaters.splice(se, 1);
        continue;
      }

      tether.life -= dt;
      tether.tickClock += dt;
      if (tether.tickClock >= 0.3) {
        tether.tickClock -= 0.3;
        var removed = tether.isMonsterTarget && Monsters
          ? Monsters.applyMonsterDamage(victim, 22, xeno, getMonsterCombatApi())
          : applyDamage(xeno, victim, 22, 'Soul Eater', fighters, onKill, settings);
        if (removed > 0 && xeno.alive) {
          xeno.hp = Math.min(xeno.maxHp, xeno.hp + removed);
        }
      }
      if (tether.life <= 0) {
        soulEaters.splice(se, 1);
      }
    }

    if (Monsters) {
      Monsters.update(dt, fighters, onKill, settings, getMonsterCombatApi());
    }
    if (PowerUps) {
      PowerUps.update(dt, fighters, getMonsterCombatApi());
    }

    for (var e = effects.length - 1; e >= 0; e -= 1) {
      effects[e].life -= dt;
      if (effects[e].life <= 0) effects.splice(e, 1);
    }

    for (var pt = particles.length - 1; pt >= 0; pt -= 1) {
      var ptl = particles[pt];
      ptl.x += ptl.vx * dt;
      ptl.y += ptl.vy * dt;
      ptl.vx *= 0.94;
      ptl.vy *= 0.94;
      ptl.life -= dt;
      if (ptl.life <= 0) particles.splice(pt, 1);
    }

    for (var ft = floatingTexts.length - 1; ft >= 0; ft -= 1) {
      floatingTexts[ft].y -= 32 * dt;
      floatingTexts[ft].life -= dt;
      if (floatingTexts[ft].life <= 0) floatingTexts.splice(ft, 1);
    }
  }

  function findFighterById(fighters, id) {
    for (var i = 0; i < fighters.length; i += 1) {
      if (fighters[i].id === id) return fighters[i];
    }
    return null;
  }

  function drawCrownIcon(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(0.8, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(-size * 0.55, size * 0.35);
    ctx.lineTo(-size * 0.85, -size * 0.28);
    ctx.lineTo(-size * 0.32, 0);
    ctx.lineTo(0, -size * 0.62);
    ctx.lineTo(size * 0.32, 0);
    ctx.lineTo(size * 0.85, -size * 0.28);
    ctx.lineTo(size * 0.55, size * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base band
    ctx.fillRect(-size * 0.55, size * 0.44, size * 1.1, size * 0.16);
    ctx.restore();
  }

  function drawSegmentedRing(ctx, radius, color, showDiamonds) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.4, radius * 0.14);
    ctx.lineCap = 'butt';
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(6, radius * 0.35);

    var gap = 0.22;
    for (var q = 0; q < 4; q += 1) {
      var start = q * (Math.PI * 0.5) + gap;
      var end = (q + 1) * (Math.PI * 0.5) - gap;
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, end);
      ctx.stroke();
    }

    // Bright inner highlight arcs
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = Math.max(1, radius * 0.045);
    for (var q2 = 0; q2 < 4; q2 += 1) {
      var s2 = q2 * (Math.PI * 0.5) + gap + 0.08;
      var e2 = (q2 + 1) * (Math.PI * 0.5) - gap - 0.08;
      ctx.beginPath();
      ctx.arc(0, 0, radius - radius * 0.02, s2, e2);
      ctx.stroke();
    }

    if (showDiamonds) {
      var d = radius * 0.13;
      ctx.fillStyle = color;
      // Bottom diamond pip
      ctx.beginPath();
      ctx.moveTo(0, radius - d * 1.1);
      ctx.lineTo(d * 0.85, radius);
      ctx.lineTo(0, radius + d * 1.1);
      ctx.lineTo(-d * 0.85, radius);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHeroEmblem(ctx, hero, radius, opts) {
    var options = opts || {};
    var color = options.color || hero.color;
    var emblemType = hero.emblem || 'sword_wings';

    ctx.save();
    // Dark circular emblem backdrop
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = options.hitFlash ? '#ffffff' : '#050a18';
    ctx.fill();

    drawSegmentedRing(ctx, radius, color, Boolean(options.showDiamonds));

    if (!options.hitFlash) {
      var r = radius * 0.62;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, radius * 0.04);

      if (emblemType === 'sword_wings') {
        // Side wing chevrons
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.42);
        ctx.lineTo(-r * 0.88, -r * 0.25);
        ctx.lineTo(-r * 0.55, r * 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.34, r * 0.42);
        ctx.lineTo(r * 0.88, -r * 0.25);
        ctx.lineTo(r * 0.55, r * 0.52);
        ctx.closePath();
        ctx.fill();

        // Vertical glowing sword
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.92);
        ctx.lineTo(r * 0.17, -r * 0.52);
        ctx.lineTo(r * 0.15, r * 0.32);
        ctx.lineTo(-r * 0.15, r * 0.32);
        ctx.lineTo(-r * 0.17, -r * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crossguard & grip
        ctx.fillRect(-r * 0.34, r * 0.32, r * 0.68, r * 0.14);
        ctx.fillRect(-r * 0.08, r * 0.46, r * 0.16, r * 0.32);
      } else if (emblemType === 'demon_crest') {
        // Side wing shards
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, r * 0.45);
        ctx.lineTo(-r * 0.92, -r * 0.08);
        ctx.lineTo(-r * 0.62, r * 0.6);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.42, r * 0.45);
        ctx.lineTo(r * 0.92, -r * 0.08);
        ctx.lineTo(r * 0.62, r * 0.6);
        ctx.closePath();
        ctx.fill();

        // Horned crimson crown crest
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.92);
        ctx.lineTo(r * 0.26, -r * 0.28);
        ctx.lineTo(r * 0.78, -r * 0.58);
        ctx.lineTo(r * 0.48, r * 0.18);
        ctx.lineTo(r * 0.24, r * 0.72);
        ctx.lineTo(0.08 * r, r * 0.15);
        ctx.lineTo(-0.08 * r, r * 0.15);
        ctx.lineTo(-r * 0.24, r * 0.72);
        ctx.lineTo(-r * 0.48, r * 0.18);
        ctx.lineTo(-r * 0.78, -r * 0.58);
        ctx.lineTo(-r * 0.26, -r * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (emblemType === 'skull_crescent') {
        // Flanking purple crescent blades
        ctx.beginPath();
        ctx.moveTo(-r * 0.54, r * 0.58);
        ctx.quadraticCurveTo(-r * 1.04, 0, -r * 0.68, -r * 0.54);
        ctx.quadraticCurveTo(-r * 0.75, 0.05 * r, -r * 0.4, r * 0.42);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.54, r * 0.58);
        ctx.quadraticCurveTo(r * 1.04, 0, r * 0.68, -r * 0.54);
        ctx.quadraticCurveTo(r * 0.75, 0.05 * r, r * 0.4, r * 0.42);
        ctx.closePath();
        ctx.fill();

        // Faceted skull
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.78);
        ctx.lineTo(r * 0.54, -r * 0.36);
        ctx.lineTo(r * 0.46, r * 0.24);
        ctx.lineTo(r * 0.28, r * 0.65);
        ctx.lineTo(-r * 0.28, r * 0.65);
        ctx.lineTo(-r * 0.46, r * 0.24);
        ctx.lineTo(-r * 0.54, -r * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Dark skull eye sockets & nasal cut
        ctx.fillStyle = '#050a18';
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.06);
        ctx.lineTo(-r * 0.1, -r * 0.16);
        ctx.lineTo(-r * 0.16, r * 0.14);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.36, -r * 0.06);
        ctx.lineTo(r * 0.1, -r * 0.16);
        ctx.lineTo(r * 0.16, r * 0.14);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, r * 0.12);
        ctx.lineTo(r * 0.09, r * 0.36);
        ctx.lineTo(-r * 0.09, r * 0.36);
        ctx.closePath();
        ctx.fill();
      } else if (emblemType === 'revolver_wings') {
        // Curved wing blades
        ctx.beginPath();
        ctx.moveTo(-r * 0.46, r * 0.58);
        ctx.quadraticCurveTo(-r * 0.96, r * 0.22, -r * 0.76, -r * 0.35);
        ctx.lineTo(-r * 0.56, r * 0.25);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.46, r * 0.58);
        ctx.quadraticCurveTo(r * 0.96, r * 0.22, r * 0.76, -r * 0.35);
        ctx.lineTo(r * 0.56, r * 0.25);
        ctx.closePath();
        ctx.fill();

        // Golden revolver silhouette tilted up-right
        ctx.save();
        ctx.rotate(-0.48);
        ctx.fillStyle = color;
        ctx.beginPath();
        // Barrel + cylinder
        ctx.rect(-r * 0.18, -r * 0.22, r * 0.88, r * 0.22);
        ctx.rect(-r * 0.24, -r * 0.04, r * 0.38, r * 0.26);
        ctx.fill();
        ctx.stroke();
        // Grip
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, r * 0.14);
        ctx.lineTo(-r * 0.02, r * 0.14);
        ctx.lineTo(-r * 0.2, r * 0.64);
        ctx.lineTo(-r * 0.42, r * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (emblemType === 'shadow_daggers') {
        // Phantom Twin Crossed Daggers
        for (var sd = -1; sd <= 1; sd += 2) {
          ctx.save();
          ctx.rotate(sd * 0.48);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.9);
          ctx.lineTo(r * 0.18, r * 0.25);
          ctx.lineTo(0, r * 0.55);
          ctx.lineTo(-r * 0.18, r * 0.25);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillRect(-r * 0.3, r * 0.24, r * 0.6, r * 0.12);
          ctx.restore();
        }
      } else if (emblemType === 'thunder_crest') {
        // Volt Lightning Bolt
        ctx.beginPath();
        ctx.moveTo(r * 0.2, -r * 0.92);
        ctx.lineTo(-r * 0.45, r * 0.08);
        ctx.lineTo(r * 0.02, r * 0.08);
        ctx.lineTo(-r * 0.22, r * 0.92);
        ctx.lineTo(r * 0.48, -r * 0.12);
        ctx.lineTo(r * 0.02, -r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (emblemType === 'frost_crown') {
        // Glacius Crystalline Frost Crown
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.92);
        ctx.lineTo(r * 0.28, -r * 0.15);
        ctx.lineTo(r * 0.78, -r * 0.52);
        ctx.lineTo(r * 0.52, r * 0.55);
        ctx.lineTo(-r * 0.52, r * 0.55);
        ctx.lineTo(-r * 0.78, -r * 0.52);
        ctx.lineTo(-r * 0.28, -r * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (emblemType === 'beast_totem') {
        // Dreadroot Primal Horned Fang Crest
        ctx.beginPath();
        ctx.moveTo(-r * 0.68, -r * 0.62);
        ctx.quadraticCurveTo(-r * 0.25, -r * 0.1, -r * 0.48, r * 0.58);
        ctx.lineTo(0, r * 0.22);
        ctx.lineTo(r * 0.48, r * 0.58);
        ctx.quadraticCurveTo(r * 0.25, -r * 0.1, r * 0.68, -r * 0.62);
        ctx.quadraticCurveTo(0, -r * 0.05, -r * 0.68, -r * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (emblemType === 'justice_spear') {
        // Rage: Divine Winged Spearhead Sunburst Crest
        // Radiant side angel wings
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, r * 0.45);
        ctx.quadraticCurveTo(-r * 0.95, -r * 0.1, -r * 0.75, -r * 0.6);
        ctx.lineTo(-r * 0.5, -r * 0.1);
        ctx.lineTo(-r * 0.72, r * 0.18);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(r * 0.28, r * 0.45);
        ctx.quadraticCurveTo(r * 0.95, -r * 0.1, r * 0.75, -r * 0.6);
        ctx.lineTo(r * 0.5, -r * 0.1);
        ctx.lineTo(r * 0.72, r * 0.18);
        ctx.closePath();
        ctx.fill();

        // Central divine spearhead
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.96);
        ctx.lineTo(r * 0.26, -r * 0.35);
        ctx.lineTo(r * 0.12, r * 0.45);
        ctx.lineTo(-r * 0.12, r * 0.45);
        ctx.lineTo(-r * 0.26, -r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cross collar
        ctx.fillRect(-r * 0.28, r * 0.15, r * 0.56, r * 0.12);
        // Shaft
        ctx.fillRect(-r * 0.08, r * 0.45, r * 0.16, r * 0.35);
      }

      if (options.corruptedLook) {
        ctx.strokeStyle = '#050a18';
        ctx.lineWidth = 2;
        if (options.corruptedLook.pattern === 'stripes') {
          ctx.beginPath();
          ctx.moveTo(-r, -r * 0.35);
          ctx.lineTo(r, -r * 0.35);
          ctx.moveTo(-r, r * 0.35);
          ctx.lineTo(r, r * 0.35);
          ctx.stroke();
        } else if (options.corruptedLook.pattern === 'ring') {
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  function drawSingleRevolver(ctx, startX, y, scale, flipY) {
    ctx.save();
    ctx.translate(startX, y);
    if (flipY) ctx.scale(1, -1);
    ctx.scale(scale, scale);

    // Wood grip
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.lineTo(3, 2);
    ctx.lineTo(0, 12);
    ctx.lineTo(-6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cylinder & frame
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-3, -3.5, 9, 6);
    ctx.strokeRect(-3, -3.5, 9, 6);

    // Barrel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(6, -3.5, 13, 3.6);
    ctx.strokeRect(6, -3.5, 13, 3.6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(6, 0.1, 10, 1.8);

    ctx.restore();
  }

  function drawWeaponGraphic(ctx, weaponType, color, startX, scale, emperorForm) {
    ctx.save();
    ctx.translate(startX, 0);
    ctx.scale(scale, scale);

    if (weaponType === 'sword') {
      // Swordmaster glowing cyan sword
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      // Pommel + grip
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-7, -2, 7, 4);
      // Guard
      ctx.fillStyle = color;
      ctx.fillRect(0, -6.5, 3, 13);
      // Glowing blade
      ctx.beginPath();
      ctx.moveTo(3, -3.2);
      ctx.lineTo(25, -2.1);
      ctx.lineTo(31, 0);
      ctx.lineTo(25, 2.1);
      ctx.lineTo(3, 3.2);
      ctx.closePath();
      ctx.fillStyle = '#cffafe';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (weaponType === 'demonic_sword') {
      // Beta jagged crimson demonic sword
      var boost = emperorForm ? 1.25 : 1;
      ctx.scale(boost, boost);
      ctx.shadowColor = '#ff2244';
      ctx.shadowBlur = emperorForm ? 14 : 9;
      ctx.fillStyle = '#1f0810';
      ctx.fillRect(-8, -2.2, 8, 4.4);
      // Horned demonic guard
      ctx.fillStyle = '#ff2244';
      ctx.beginPath();
      ctx.moveTo(-1, -8);
      ctx.lineTo(5, -4);
      ctx.lineTo(5, 4);
      ctx.lineTo(-1, 8);
      ctx.lineTo(1, 0);
      ctx.closePath();
      ctx.fill();
      // Jagged dark-red blade
      ctx.beginPath();
      ctx.moveTo(4, -4.4);
      ctx.lineTo(14, -3.2);
      ctx.lineTo(17, -5.2);
      ctx.lineTo(26, -2.8);
      ctx.lineTo(33, 0);
      ctx.lineTo(26, 2.8);
      ctx.lineTo(17, 5.2);
      ctx.lineTo(14, 3.2);
      ctx.lineTo(4, 4.4);
      ctx.closePath();
      ctx.fillStyle = '#450a0a';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ff2244';
      ctx.stroke();
      // Glowing core vein
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(26, 0);
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else if (weaponType === 'necromantic_staff') {
      // Xeno jagged purple staff topped with a pale skull
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 9;
      // Shaft
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-6, -2, 26, 4);
      ctx.strokeRect(-6, -2, 26, 4);
      // Spiked collar
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(16, -6);
      ctx.lineTo(21, -2);
      ctx.lineTo(21, 2);
      ctx.lineTo(16, 6);
      ctx.closePath();
      ctx.fill();
      // Skull finial
      ctx.beginPath();
      ctx.arc(25, 0, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = '#ede9fe';
      ctx.fill();
      ctx.strokeStyle = '#a855f7';
      ctx.stroke();
      // Skull eye sockets
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(24, -2.8, 2, 1.8);
      ctx.fillRect(24, 1.0, 2, 1.8);
    } else if (weaponType === 'dual_revolvers') {
      // Jonathan twin revolvers
      drawSingleRevolver(ctx, 2, -10.5, 0.86, true);
      drawSingleRevolver(ctx, 2, 10.5, 0.86, false);
    } else if (weaponType === 'shadow_daggers') {
      // Phantom twin shadow blades
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      for (var sd = -1; sd <= 1; sd += 2) {
        ctx.save();
        ctx.translate(2, sd * 8);
        ctx.rotate(sd * 0.18);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-5, -1.8, 6, 3.6);
        ctx.beginPath();
        ctx.moveTo(1, -3);
        ctx.lineTo(22, 0);
        ctx.lineTo(1, 3);
        ctx.closePath();
        ctx.fillStyle = '#e9d5ff';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    } else if (weaponType === 'thunder_spear') {
      // Volt crackling lightning spear
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 11;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-7, -1.8, 25, 3.6);
      ctx.beginPath();
      ctx.moveTo(18, -5);
      ctx.lineTo(34, 0);
      ctx.lineTo(18, 5);
      ctx.lineTo(22, 0);
      ctx.closePath();
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (weaponType === 'frost_scepter') {
      // Glacius crystal staff
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(-6, -2, 24, 4);
      ctx.beginPath();
      ctx.moveTo(26, -7);
      ctx.lineTo(33, 0);
      ctx.lineTo(26, 7);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (weaponType === 'primal_totem') {
      // Dreadroot horned totem claw
      ctx.shadowColor = '#22ff88';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#14532d';
      ctx.fillRect(-6, -2.2, 22, 4.4);
      ctx.beginPath();
      ctx.moveTo(15, -7);
      ctx.lineTo(29, -4);
      ctx.lineTo(24, 0);
      ctx.lineTo(29, 4);
      ctx.lineTo(15, 7);
      ctx.closePath();
      ctx.fillStyle = '#bbf7d0';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (weaponType === 'divine_spear') {
      // Rage: One long Divine Spear - golden shaft, ornate wing collar, radiant energy spearhead
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 12;
      // Long golden shaft
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-10, -1.8, 32, 3.6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-10, -0.9, 32, 1.8);
      // Ornate wing collar
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(18, -8);
      ctx.lineTo(24, -2.5);
      ctx.lineTo(24, 2.5);
      ctx.lineTo(18, 8);
      ctx.lineTo(21, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Radiant energy spearhead
      ctx.beginPath();
      ctx.moveTo(22, -4.5);
      ctx.lineTo(38, 0);
      ctx.lineTo(22, 4.5);
      ctx.lineTo(25, 0);
      ctx.closePath();
      ctx.fillStyle = '#fffbeb';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Core light beam inside spearhead
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(36, 0);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawRageFormVisuals(ctx, fighter) {
    var form = fighter.rageForm || 1;
    var t = performance.now() * 0.003;
    var r = fighter.radius;

    ctx.save();

    // Form 1: Warrior (subtle golden-orange ring and embers)
    if (form === 1) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Form 2: Commander (brighter ring, 4 rotating vanguard chevrons)
    if (form >= 2) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 8, 0, Math.PI * 2);
      ctx.strokeStyle = form >= 4 ? '#f59e0b' : 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.save();
      ctx.rotate(t * 1.5);
      ctx.fillStyle = '#fbbf24';
      for (var c = 0; c < 4; c += 1) {
        var ca = (c / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * (r + 13), Math.sin(ca) * (r + 13));
        ctx.lineTo(Math.cos(ca + 0.12) * (r + 8), Math.sin(ca + 0.12) * (r + 8));
        ctx.lineTo(Math.cos(ca - 0.12) * (r + 8), Math.sin(ca - 0.12) * (r + 8));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Form 3: Heroic (double fiery rings, radiating sunburst spear rays)
    if (form >= 3) {
      ctx.beginPath();
      ctx.arc(0, 0, r + 13, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.rotate(-t * 2.0);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.4;
      for (var s = 0; s < 6; s += 1) {
        var sa = (s / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa) * (r + 5), Math.sin(sa) * (r + 5));
        ctx.lineTo(Math.cos(sa) * (r + 17), Math.sin(sa) * (r + 17));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Form 4: Legendary (swirling energy vortex, 3 speed rings, electric CC-immune sparks)
    if (form >= 4) {
      ctx.save();
      ctx.rotate(t * 3.2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 18, 0, Math.PI * 2);
      ctx.setLineDash([12, 10]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting radiant sparks
      ctx.fillStyle = '#ffffff';
      for (var sp = 0; sp < 4; sp += 1) {
        var spa = (sp / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(spa) * (r + 18) - 2.5, Math.sin(spa) * (r + 18) - 2.5, 5, 5);
      }
      ctx.restore();
    }

    // Form 5: Immortal (majestic golden angel wings, halo overhead, 360 sunburst rays)
    if (form >= 5) {
      // Golden Angel Wings behind fighter
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16;
      for (var side = -1; side <= 1; side += 2) {
        var flap = Math.sin(t * 4.5) * 0.12;
        ctx.save();
        ctx.rotate(side * (0.45 + flap));
        ctx.beginPath();
        ctx.moveTo(side * (r * 0.4), -r * 0.2);
        ctx.quadraticCurveTo(side * (r + 32), -r * 1.3, side * (r + 42), -r * 0.4);
        ctx.quadraticCurveTo(side * (r + 26), r * 0.3, side * (r * 0.6), r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner wing feather layer
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(side * (r * 0.5), -r * 0.1);
        ctx.quadraticCurveTo(side * (r + 24), -r * 0.9, side * (r + 30), -r * 0.3);
        ctx.quadraticCurveTo(side * (r + 18), r * 0.2, side * (r * 0.7), r * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Floating divine halo above head
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, -r - 20, 16, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.4)';
      ctx.fill();
      ctx.restore();

      // 360-degree blinding sunburst flares
      ctx.save();
      ctx.rotate(t * 1.8);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.8;
      for (var b = 0; b < 8; b += 1) {
        var ba = (b / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ba) * (r + 14), Math.sin(ba) * (r + 14));
        ctx.lineTo(Math.cos(ba) * (r + 28), Math.sin(ba) * (r + 28));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Divine Blessing sustain aura (deep red + gold orbiting energy)
    if (fighter.divineBlessingTimer > 0) {
      ctx.save();
      ctx.rotate(-t * 2.8);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r + 11, 0, Math.PI * 2);
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fbbf24';
      for (var db = 0; db < 3; db += 1) {
        var dba = (db / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(dba) * (r + 11), Math.sin(dba) * (r + 11), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHeroWeaponShowcase(ctx, hero, radius) {
    var color = hero.color;
    ctx.save();

    // Swirling energy wing blades behind ring
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28;
    for (var side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(side * radius * 0.9, -radius * 0.6);
      ctx.quadraticCurveTo(side * radius * 1.35, 0, side * radius * 0.85, radius * 0.72);
      ctx.lineTo(side * radius * 0.98, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawSegmentedRing(ctx, radius, color, true);
    drawCrownIcon(ctx, 0, -radius * 1.12, radius * 0.36, color);

    if (hero.weapon === 'dual_revolvers') {
      ctx.save();
      ctx.rotate(-0.68);
      drawSingleRevolver(ctx, -radius * 0.1, -radius * 0.05, radius / 22, false);
      ctx.restore();
      ctx.save();
      ctx.scale(-1, 1);
      ctx.rotate(-0.68);
      drawSingleRevolver(ctx, -radius * 0.1, -radius * 0.05, radius / 22, false);
      ctx.restore();
    } else {
      ctx.save();
      ctx.rotate(-Math.PI * 0.25);
      drawWeaponGraphic(ctx, hero.weapon, color, -radius * 0.62, radius / 18, false);
      ctx.restore();
    }

    ctx.restore();
  }

  function resolveSkinStyle(skinId, baseColor) {
    var Data = window.BOK.CustomizationData;
    var def = Data && Data.findSkinDef ? Data.findSkinDef(skinId) : null;
    if (!def || def.id === 'default') {
      return {
        outlineColor: baseColor,
        glowColor: baseColor,
        weaponColor: baseColor,
        particleStyle: 'none',
      };
    }
    return {
      outlineColor: def.outlineColor || baseColor,
      glowColor: def.glowColor || baseColor,
      weaponColor: def.weaponColor || baseColor,
      particleStyle: def.particleStyle || 'none',
    };
  }

  function drawSkinAuraParticles(ctx, radius, skinStyle, timeSec) {
    if (!skinStyle || skinStyle.particleStyle === 'none') return;
    var style = skinStyle.particleStyle;
    var c = skinStyle.glowColor || skinStyle.outlineColor;
    ctx.save();
    ctx.strokeStyle = c;
    ctx.fillStyle = c;

    if (style === 'sparks') {
      ctx.rotate(timeSec * 2.4);
      for (var i = 0; i < 4; i += 1) {
        var a = (i / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(a) * (radius + 7) - 2, Math.sin(a) * (radius + 7) - 2, 4, 4);
      }
    } else if (style === 'orbit') {
      ctx.beginPath();
      ctx.arc(0, 0, radius + 7, 0, Math.PI * 2);
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      for (var j = 0; j < 2; j += 1) {
        var b = timeSec * 3.0 + j * Math.PI;
        ctx.beginPath();
        ctx.arc(Math.cos(b) * (radius + 7), Math.sin(b) * (radius + 7), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === 'pulse_ring') {
      var pulse = 0.5 + 0.5 * Math.sin(timeSec * 5.2);
      ctx.globalAlpha = 0.25 + pulse * 0.45;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'crown_halo') {
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (var k = 0; k < 6; k += 1) {
        var ka = timeSec * 2.2 + (k / 6) * Math.PI * 2;
        var r = radius + 8;
        ctx.fillStyle = k % 2 === 0 ? '#ffffff' : c;
        ctx.beginPath();
        ctx.arc(Math.cos(ka) * r, Math.sin(ka) * r, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function renderSkinPreviewCanvas(ctx, width, height, hero, skinDef, timeSec) {
    if (!ctx || !hero) return;
    var skinId = skinDef ? skinDef.id : 'default';
    var skinStyle = resolveSkinStyle(skinId, hero.color);
    var radius = Math.min(width, height) * 0.26;
    var t = timeSec || 0;

    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);

    // Outer ambient glow
    var grad = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius * 1.65);
    grad.addColorStop(0, 'rgba(0, 229, 255, 0.16)');
    grad.addColorStop(1, 'rgba(5, 10, 24, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

    drawSkinAuraParticles(ctx, radius + 2, skinStyle, t);
    drawHeroEmblem(ctx, hero, radius, {
      color: skinStyle.outlineColor,
      showDiamonds: true,
    });

    ctx.save();
    ctx.rotate(-0.35 + Math.sin(t * 1.6) * 0.08);
    drawWeaponGraphic(ctx, hero.weapon, skinStyle.weaponColor, radius - 2, radius / 22, false);
    ctx.restore();

    ctx.restore();
  }

  function drawCosmeticBadgeMini(ctx, cx, cy, emblemId) {
    var Data = window.BOK.CustomizationData;
    var def = Data && Data.findEmblemDef ? Data.findEmblemDef(emblemId) : null;
    var c = def ? def.color : '#00e5ff';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = c;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.8;

    if (emblemId === 'star' || emblemId === 'legend') {
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (emblemId === 'shield') {
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4, -2);
      ctx.lineTo(3, 3);
      ctx.lineTo(0, 4.8);
      ctx.lineTo(-3, 3);
      ctx.lineTo(-4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (emblemId === 'lightning') {
      ctx.beginPath();
      ctx.moveTo(1, -5);
      ctx.lineTo(-3, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-1, 5);
      ctx.lineTo(3, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
    } else {
      drawCrownIcon(ctx, 0, 0, 5.2, c);
    }
    ctx.restore();
  }

  function drawHexNameplate(ctx, x, y, text, color, opts) {
    var options = opts || {};
    ctx.save();
    ctx.font = '800 10px "Orbitron", "DM Sans", sans-serif';
    var textWidth = ctx.measureText(text).width;
    var hasEmblem = Boolean(options.emblemId);
    var extraW = hasEmblem ? 14 : 0;
    var w = Math.max(66, textWidth + 20 + extraW);
    var h = 16;
    var bevel = 7;

    if (options.showCrown) {
      drawCrownIcon(ctx, x, y - h * 0.5 - 7, 7.5, options.crownColor || color);
    }

    ctx.beginPath();
    ctx.moveTo(x - w * 0.5 + bevel, y - h * 0.5);
    ctx.lineTo(x + w * 0.5 - bevel, y - h * 0.5);
    ctx.lineTo(x + w * 0.5, y);
    ctx.lineTo(x + w * 0.5 - bevel, y + h * 0.5);
    ctx.lineTo(x - w * 0.5 + bevel, y + h * 0.5);
    ctx.lineTo(x - w * 0.5, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = color;
    ctx.stroke();

    if (hasEmblem) {
      drawCosmeticBadgeMini(ctx, x - w * 0.5 + bevel + 4, y, options.emblemId);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x + (hasEmblem ? 6 : 0), y + 0.5);
    ctx.restore();
  }

  function drawShapePath(ctx, shape, radius) {
    ctx.beginPath();
    if (shape === 'triangle') {
      ctx.moveTo(0, -radius * 1.05);
      ctx.lineTo(radius * 0.95, radius * 0.85);
      ctx.lineTo(-radius * 0.95, radius * 0.85);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
    }
  }

  function renderFighter(ctx, fighter, viewer) {
    if (!fighter.alive) return;

    var animState = fighter._anim || (AnimSystem ? AnimSystem.ensureAnimState(fighter) : null);
    var pose = animState && animState.pose ? animState.pose : null;
    var offX = pose ? pose.offsetX : 0;
    var offY = pose ? pose.offsetY : 0;
    var evScale = pose ? pose.eventScale : 1;
    var sx = (pose ? pose.stretchX : 1) * evScale;
    var sy = (pose ? pose.stretchY : 1) * evScale;
    var tilt = pose ? pose.bodyTilt : 0;
    var wAngOff = pose ? pose.weaponAngleOffset : 0;
    var wThrust = pose ? pose.weaponThrustOffset : 0;

    var skinStyle = resolveSkinStyle(fighter.cosmetics && fighter.cosmetics.skinId, fighter.hero.color);
    var heroColor = fighter.corruptedLook
      ? fighter.corruptedLook.color
      : fighter.isDummy
      ? '#facc15'
      : skinStyle.outlineColor;
    var weaponColor = fighter.corruptedLook ? fighter.corruptedLook.color : skinStyle.weaponColor;
    var nowSec = performance.now() * 0.001;

    var isStealthedEnemy = false;
    var stealthAlpha = 1;
    if (fighter.stealthTimer > 0) {
      if (fighter.isPlayer) {
        stealthAlpha = 0.36;
      } else {
        var nearViewer = viewer && viewer.alive && Math.hypot(viewer.x - fighter.x, viewer.y - fighter.y) < 125;
        isStealthedEnemy = !nearViewer;
        stealthAlpha = nearViewer ? 0.22 : 0.05;
      }
    }

    ctx.save();
    ctx.translate(fighter.x + offX, fighter.y + offY);
    if (fighter.afterimageTimer > 0) ctx.globalAlpha = 0.52;
    if (fighter.stealthTimer > 0) ctx.globalAlpha *= stealthAlpha;
    if (pose && pose.alpha < 1) ctx.globalAlpha *= pose.alpha;

    // Human player subtle green underfoot ring so identical heroes remain distinguishable
    if (fighter.isPlayer) {
      ctx.beginPath();
      ctx.arc(0, 0, fighter.radius + 8, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 255, 104, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (pose && pose.eventGlow) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, fighter.radius + 14 * evScale, 0, Math.PI * 2);
      ctx.strokeStyle = pose.eventGlow;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.72;
      ctx.stroke();
      ctx.restore();
    }

    // Cosmetic skin aura particles (purely visual — preserves exact hitbox radius 22)
    if (!fighter.isDummy && !fighter.corruptedLook && !isStealthedEnemy) {
      drawSkinAuraParticles(ctx, fighter.radius + 2, skinStyle, nowSec);
    }

    // Emperor Form aura, Spawn/Unleash/Temp Shield, Immunity/Regen/Freeze/Burn/Poison rings
    var hasImmunity = StatusEffects && StatusEffects.has(fighter, 'immunity');
    var hasBurn = StatusEffects && StatusEffects.has(fighter, 'burn');
    var hasPoison = StatusEffects && StatusEffects.has(fighter, 'poison');
    if (
      fighter.emperorForm ||
      fighter.unleashImmunityTimer > 0 ||
      fighter.spawnShieldTimer > 0 ||
      fighter.regenAuraTimer > 0 ||
      fighter.freezeTimer > 0 ||
      fighter.shieldHp > 0 ||
      hasImmunity ||
      hasBurn ||
      hasPoison
    ) {
      ctx.beginPath();
      ctx.arc(0, 0, fighter.radius + 11, 0, Math.PI * 2);
      ctx.strokeStyle =
        hasImmunity
          ? '#c084fc'
          : fighter.freezeTimer > 0
          ? '#7dd3fc'
          : fighter.shieldHp > 0
          ? '#38bdf8'
          : hasBurn
          ? '#f97316'
          : hasPoison
          ? '#22ff88'
          : fighter.regenAuraTimer > 0
          ? '#22ff88'
          : fighter.unleashImmunityTimer > 0
          ? '#facc15'
          : fighter.emperorForm
          ? '#ff2244'
          : 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Break Through Visuals for Rage (Forms 1 to 5 + Divine Blessing)
    if (fighter.hero && fighter.hero.id === 'rage' && !fighter.isDummy) {
      drawRageFormVisuals(ctx, fighter);
    }

    // Animated body scale & tilt (breathing, walk bounce, hit squash, knockback lean)
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(sx, sy);

    // Segmented neon ring + iconic hero emblem
    drawHeroEmblem(ctx, fighter.hero, fighter.radius + 2, {
      color: heroColor,
      hitFlash: fighter.hitFlashTimer > 0,
      corruptedLook: fighter.corruptedLook,
      showDiamonds: true,
    });

    // Signature weapon pointing along fighter aim angle + attack/skill kinematics
    if (!fighter.isDummy) {
      ctx.save();
      ctx.rotate(fighter.angle + wAngOff);
      drawWeaponGraphic(ctx, fighter.hero.weapon, weaponColor, fighter.radius - 2 + wThrust, 0.95, fighter.emperorForm);
      ctx.restore();
    }
    ctx.restore();

    if (!isStealthedEnemy) {
      // Level circle + HP bar (with smooth delayed damage trail) + Temporary Shield bar
      var barW = 52;
      var barH = 6;
      var hpRatio = Math.max(0, Math.min(1, fighter.hp / fighter.maxHp));
      var trailHp = animState && typeof animState.displayHp === 'number' ? animState.displayHp : fighter.hp;
      var trailRatio = Math.max(hpRatio, Math.min(1, trailHp / fighter.maxHp));
      var topY = -fighter.radius - 15;

      ctx.beginPath();
      ctx.arc(-barW / 2 - 10, topY + 3, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = '#070c1b';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = heroColor;
      ctx.stroke();
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(fighter.level), -barW / 2 - 10, topY + 3.5);

      ctx.fillStyle = 'rgba(7, 11, 24, 0.9)';
      ctx.fillRect(-barW / 2, topY, barW, barH);
      if (trailRatio > hpRatio + 0.004) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-barW / 2, topY, barW * trailRatio, barH);
      }
      ctx.fillStyle = fighter.isPlayer ? '#38ff68' : fighter.isDummy ? '#facc15' : heroColor;
      ctx.fillRect(-barW / 2, topY, barW * hpRatio, barH);

      if (fighter.shieldHp > 0) {
        var shieldRatio = Math.min(1, fighter.shieldHp / Math.max(100, fighter.maxHp * 0.4));
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-barW / 2, topY - 3, barW * shieldRatio, 2.5);
      }

      // Crown + Hexagonal Hero Label + Cosmetic Emblem Badge
      var plateText = fighter.isDummy
        ? 'DUMMY'
        : fighter.isPlayer
        ? (fighter.name || fighter.hero.name).toUpperCase() + ' · YOU'
        : fighter.isRemoteHuman
        ? (fighter.name || fighter.hero.name).toUpperCase() + ' · ' + fighter.hero.name.toUpperCase()
        : fighter.hero.name.toUpperCase();
      drawHexNameplate(ctx, 0, topY - 12, plateText, heroColor, {
        showCrown: !fighter.isDummy,
        crownColor: fighter.isPlayer ? '#facc15' : fighter.isRemoteHuman ? '#ffffff' : heroColor,
        emblemId: !fighter.isDummy && fighter.cosmetics ? fighter.cosmetics.mainEmblemId : null,
      });

      // Overhead circular status/buff/debuff icons clearly above nameplate
      if (EffectVisuals) {
        EffectVisuals.renderEntityEffects(ctx, fighter, topY - 32);
      }
    }

    // Jonathan Evade spinning aura ring
    if (fighter.evadeTimer > 0) {
      ctx.save();
      ctx.rotate(performance.now() * 0.005);
      ctx.beginPath();
      ctx.arc(0, 0, fighter.radius + 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.restore();
    }

    // Xeno Minions render — Spectral Skull Minions matching Minion Effect sheet
    ctx.restore();
    for (var m = 0; m < fighter.minions.length; m += 1) {
      var min = fighter.minions[m];
      if (!min.alive) continue;
      ctx.save();
      ctx.translate(min.x, min.y);
      var mColor = min.hitFlashTimer > 0 ? '#ffffff' : min.buffTimer > 0 ? '#22ff88' : '#a855f7';

      // Orbiting necromantic aura ring
      ctx.beginPath();
      ctx.arc(0, 0, min.radius + 3, 0, Math.PI * 2);
      ctx.strokeStyle = mColor;
      ctx.lineWidth = min.buffTimer > 0 ? 2.4 : 1.5;
      ctx.stroke();

      // Faceted skull
      ctx.beginPath();
      ctx.moveTo(0, -min.radius * 0.85);
      ctx.lineTo(min.radius * 0.72, -min.radius * 0.35);
      ctx.lineTo(min.radius * 0.56, min.radius * 0.35);
      ctx.lineTo(min.radius * 0.32, min.radius * 0.78);
      ctx.lineTo(-min.radius * 0.32, min.radius * 0.78);
      ctx.lineTo(-min.radius * 0.56, min.radius * 0.35);
      ctx.lineTo(-min.radius * 0.72, -min.radius * 0.35);
      ctx.closePath();
      ctx.fillStyle = min.hitFlashTimer > 0 ? '#ffffff' : min.buffTimer > 0 ? '#bbf7d0' : '#ede9fe';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = mColor;
      ctx.stroke();

      // Eye sockets
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(-4, -2.5, 2.6, 3);
      ctx.fillRect(1.4, -2.5, 2.6, 3);
      ctx.restore();
    }
  }

  function renderAimTelegraph(ctx, camera, player, aimState) {
    if (!player || !player.alive || !aimState || !aimState.active) return;
    var ability = player.hero.abilities[aimState.slot];
    if (!ability) return;

    var color = aimState.cancelled ? '#ef4444' : player.hero.color;
    var fillSoft = aimState.cancelled ? 'rgba(239, 68, 68, 0.16)' : 'rgba(0, 229, 255, 0.14)';
    if (!aimState.cancelled) {
      if (player.hero.id === 'beta') fillSoft = 'rgba(255, 34, 68, 0.16)';
      else if (player.hero.id === 'xeno') fillSoft = 'rgba(168, 85, 247, 0.16)';
      else if (player.hero.id === 'jonathan') fillSoft = 'rgba(250, 204, 21, 0.16)';
      else if (player.hero.id === 'phantom') fillSoft = 'rgba(147, 51, 234, 0.16)';
      else if (player.hero.id === 'volt') fillSoft = 'rgba(253, 224, 71, 0.16)';
      else if (player.hero.id === 'glacius') fillSoft = 'rgba(56, 189, 248, 0.16)';
      else if (player.hero.id === 'dreadroot') fillSoft = 'rgba(34, 255, 136, 0.16)';
      else if (player.hero.id === 'rage') fillSoft = 'rgba(249, 115, 22, 0.16)';
    }
    var angle = aimState.angle;

    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    ctx.strokeStyle = color;
    ctx.fillStyle = fillSoft;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.4;

    if (ability.aimStyle === 'cone') {
      // Aim with Cone
      var range = ability.range || 150;
      var arc = ability.arc || 1.5;
      var gradCone = ctx.createRadialGradient(player.x, player.y, 12, player.x, player.y, range);
      gradCone.addColorStop(0, 'rgba(255,255,255,0.06)');
      gradCone.addColorStop(1, fillSoft);
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.arc(player.x, player.y, range, angle - arc * 0.5, angle + arc * 0.5);
      ctx.closePath();
      ctx.fillStyle = gradCone;
      ctx.fill();
      ctx.stroke();

      // Bright outer arc cap
      ctx.beginPath();
      ctx.arc(player.x, player.y, range, angle - arc * 0.5, angle + arc * 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (ability.aimStyle === 'circle') {
      // Aim with Circle (Segmented glowing orbital ring + directional triangle pointer)
      var rCircle = ability.radius || 145;
      ctx.beginPath();
      ctx.arc(player.x, player.y, rCircle, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 3.2;
      for (var seg = 0; seg < 8; seg += 1) {
        var sa = seg * (Math.PI / 4) + 0.08;
        var ea = (seg + 1) * (Math.PI / 4) - 0.08;
        ctx.beginPath();
        ctx.arc(player.x, player.y, rCircle, sa, ea);
        ctx.stroke();
      }

      // Directional pointer triangle inside circle
      ctx.save();
      ctx.translate(player.x + Math.cos(angle) * (rCircle * 0.52), player.y + Math.sin(angle) * (rCircle * 0.52));
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    } else if (ability.aimStyle === 'self') {
      // Target Crosshair self halo
      var sr = player.radius + 28;
      ctx.beginPath();
      ctx.arc(player.x, player.y, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (var tk = 0; tk < 4; tk += 1) {
        var ta = tk * (Math.PI * 0.5);
        ctx.beginPath();
        ctx.moveTo(player.x + Math.cos(ta) * (sr - 8), player.y + Math.sin(ta) * (sr - 8));
        ctx.lineTo(player.x + Math.cos(ta) * (sr + 9), player.y + Math.sin(ta) * (sr + 9));
        ctx.stroke();
      }
    } else {
      // Aim with Arrow (Corridor ribbon + chevron ticks + sharp glowing arrowhead)
      var len = ability.range || ability.distance || (ability.speed ? Math.min(360, ability.speed * (ability.life || 0.7)) : 260);
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(angle);

      var beamW = 14;
      var tipLen = 22;
      var bodyLen = Math.max(30, len - tipLen);

      ctx.beginPath();
      ctx.moveTo(player.radius + 6, -beamW * 0.5);
      ctx.lineTo(bodyLen, -beamW * 0.5);
      ctx.lineTo(bodyLen, -beamW);
      ctx.lineTo(len, 0);
      ctx.lineTo(bodyLen, beamW);
      ctx.lineTo(bodyLen, beamW * 0.5);
      ctx.lineTo(player.radius + 6, beamW * 0.5);
      ctx.closePath();

      var arrowGrad = ctx.createLinearGradient(0, 0, len, 0);
      arrowGrad.addColorStop(0, 'rgba(255,255,255,0.04)');
      arrowGrad.addColorStop(0.7, fillSoft);
      arrowGrad.addColorStop(1, color);
      ctx.fillStyle = arrowGrad;
      ctx.fill();
      ctx.stroke();

      // Inner chevron guide marks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.6;
      for (var ch = 52; ch < bodyLen - 16; ch += 44) {
        ctx.beginPath();
        ctx.moveTo(ch - 6, -5);
        ctx.lineTo(ch + 4, 0);
        ctx.lineTo(ch - 6, 5);
        ctx.stroke();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function renderWorldCombat(ctx, camera, fighters, aimState, viewW, viewH) {
    var nowSec = performance.now() * 0.001;
    if (Monsters) {
      Monsters.renderWorldEntities(ctx, camera, nowSec);
    }
    if (PowerUps) {
      PowerUps.renderWorld(ctx, camera, nowSec);
    }

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Glacius Frozen Fields
    for (var ff = 0; ff < frozenFields.length; ff += 1) {
      var fld = frozenFields[ff];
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
    for (var iw = 0; iw < iceWalls.length; iw += 1) {
      var wl = iceWalls[iw];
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
      // HP mini bar
      ctx.fillStyle = 'rgba(5, 10, 24, 0.85)';
      ctx.fillRect(-26, -wl.thickness * 0.5 - 8, 52, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-26, -wl.thickness * 0.5 - 8, 52 * Math.max(0, wl.hp / (wl.maxHp || 280)), 4);
      ctx.restore();
    }

    // Volt Electric Traps
    for (var et = 0; et < electricTraps.length; et += 1) {
      var etrap = electricTraps[et];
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

    // Armed Net Traps — Golden Hemispherical Wireframe Dome
    for (var nt = 0; nt < netTraps.length; nt += 1) {
      var trap = netTraps[nt];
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

      // Wireframe dome ribs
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

    // Xeno Soul Eater tethers + swirling spirit wisps
    for (var se = 0; se < soulEaters.length; se += 1) {
      var tether = soulEaters[se];
      var xeno = findFighterById(fighters, tether.ownerId);
      var victim = findFighterById(fighters, tether.targetId) ||
        (Monsters ? findFighterById(Monsters.getMonsters(), tether.targetId) : null);
      if (xeno && victim && xeno.alive && victim.alive) {
        ctx.save();
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(xeno.x, xeno.y);
        ctx.lineTo(victim.x, victim.y);
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#a855f7';
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#f3e8ff';
        ctx.stroke();

        // Swirling halo around tethered victim
        var spin = performance.now() * 0.008;
        ctx.beginPath();
        ctx.arc(victim.x, victim.y, victim.radius + 10, spin, spin + Math.PI * 1.4);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Visual effects via shared AnimSystem renderer
    for (var e = 0; e < effects.length; e += 1) {
      var ef = effects[e];
      var t = 1 - ef.life / (ef.maxLife || 0.35);
      if (AnimSystem && AnimSystem.renderEffectItem) {
        AnimSystem.renderEffectItem(ctx, ef, t, activeSettings);
      }
    }

    // Phantom Shadow Clones
    for (var sci = 0; sci < shadowClones.length; sci += 1) {
      var scl = shadowClones[sci];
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
      drawWeaponGraphic(ctx, 'shadow_daggers', '#9333ea', scl.radius - 2, 0.85, false);
      ctx.restore();
    }

    // Dreadroot Summoned Beasts
    for (var bi = 0; bi < beasts.length; bi += 1) {
      var bst = beasts[bi];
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

    var viewerPlayer = null;
    for (var vp = 0; vp < fighters.length; vp += 1) {
      if (fighters[vp].isPlayer) {
        viewerPlayer = fighters[vp];
        break;
      }
    }

    // Rage Divine Execution 450 range & lethal target indicator for local player
    if (
      viewerPlayer &&
      viewerPlayer.alive &&
      viewerPlayer.hero &&
      viewerPlayer.hero.id === 'rage' &&
      viewerPlayer.level >= 6 &&
      ((viewerPlayer.cooldowns && viewerPlayer.cooldowns.Space <= 0) || (aimState && aimState.active && aimState.slot === 'Space'))
    ) {
      var RageKitRnd = getRageKit();
      if (RageKitRnd) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(viewerPlayer.x, viewerPlayer.y, 450, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.25)';
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);
        for (var rt = 0; rt < fighters.length; rt += 1) {
          var cand = fighters[rt];
          if (!cand.alive || cand.isDummy || cand.id === viewerPlayer.id) continue;
          if (Math.hypot(cand.x - viewerPlayer.x, cand.y - viewerPlayer.y) <= 450) {
            var isLethal = RageKitRnd.isExecutionLethalEstimate(
              viewerPlayer,
              cand,
              viewerPlayer.combatStats ? viewerPlayer.combatStats.attackMult : 1,
              viewerPlayer.level,
              false
            );
            ctx.beginPath();
            ctx.arc(cand.x, cand.y, cand.radius + 10, 0, Math.PI * 2);
            ctx.strokeStyle = isLethal ? '#ef4444' : '#f59e0b';
            ctx.lineWidth = isLethal ? 2.6 : 1.6;
            ctx.stroke();
            if (isLethal) {
              ctx.font = '800 9px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#fef08a';
              ctx.fillText('EXECUTE', cand.x, cand.y + cand.radius + 20);
            }
          }
        }
        ctx.restore();
      }
    }

    // Fighters
    for (var i = 0; i < fighters.length; i += 1) {
      renderFighter(ctx, fighters[i], viewerPlayer);
    }

    // Legacy local spark buffer fallback
    for (var pt = 0; pt < particles.length; pt += 1) {
      var prt = particles[pt];
      ctx.save();
      ctx.globalAlpha = Math.max(0, prt.life / (prt.maxLife || 0.4));
      ctx.fillStyle = prt.color;
      ctx.beginPath();
      ctx.arc(prt.x, prt.y, prt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Projectiles — shared AnimSystem tapered glowing tracers
    for (var p = 0; p < projectiles.length; p += 1) {
      var pr = projectiles[p];
      if (AnimSystem && AnimSystem.renderProjectileItem) {
        AnimSystem.renderProjectileItem(ctx, pr, activeSettings);
      }
    }

    // Floating Damage / Status Texts
    for (var ft = 0; ft < floatingTexts.length; ft += 1) {
      var item = floatingTexts[ft];
      ctx.save();
      ctx.globalAlpha = Math.min(1, item.life * 1.4);
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, item.x, item.y);
      ctx.restore();
    }

    ctx.restore();

    // Pooled Elemental & Impact Particles in screen space (handles camera translate + viewport culling)
    if (ParticleEngine) {
      ParticleEngine.render(ctx, camera, viewW, viewH, activeSettings);
    }

    var player = null;
    for (var f = 0; f < fighters.length; f += 1) {
      if (fighters[f].isPlayer) {
        player = fighters[f];
        break;
      }
    }
    renderAimTelegraph(ctx, camera, player, aimState);

    // Beta King Form Unleash monochrome battlefield flash
    if (monochromeTimer > 0 && viewW && viewH) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }

  function applyServerSnapshot(snapshot, localPlayerId) {
    if (!snapshot) return { fighters: [], player: null };
    var mappedFighters = [];
    var localPlayer = null;
    var srcFighters = snapshot.fighters || [];

    for (var i = 0; i < srcFighters.length; i += 1) {
      var sf = srcFighters[i];
      var hero = window.BOK.getHeroById(sf.heroId);
      var isLocal = sf.id === localPlayerId;
      var fighter = {
        id: sf.id,
        name: sf.name,
        hero: hero,
        isPlayer: isLocal,
        isRemoteHuman: !sf.isBot && !isLocal,
        isDummy: false,
        x: sf.x,
        y: sf.y,
        angle: sf.angle,
        radius: CONFIG.BASE_ENTITY_RADIUS,
        level: sf.level,
        xp: sf.xp,
        xpToNext: sf.xpToNext,
        skillPoints: sf.skillPoints,
        skillRanks: sf.skillRanks || { Q: 1, E: 1, R: 1, F: 1, Space: 1 },
        hp: sf.hp,
        maxHp: sf.maxHp,
        energy: sf.energy,
        maxEnergy: sf.maxEnergy,
        alive: sf.alive,
        respawnTimer: sf.respawnTimer,
        spawnShieldTimer: sf.spawnShieldTimer,
        hitFlashTimer: sf.hitFlashTimer,
        stunTimer: sf.stunTimer,
        selfRootTimer: sf.selfRootTimer,
        afterimageTimer: sf.afterimageTimer,
        evadeTimer: sf.evadeTimer,
        stealthTimer: sf.stealthTimer || 0,
        speedBoostTimer: sf.speedBoostTimer || 0,
        chillTimer: sf.chillTimer || 0,
        freezeTimer: sf.freezeTimer || 0,
        rootSnareTimer: sf.rootSnareTimer || 0,
        regenAuraTimer: sf.regenAuraTimer || 0,
        markedTimer: sf.markedTimer,
        damageBuffTimer: sf.damageBuffTimer || 0,
        corruptedLook: sf.corruptedLook,
        speedStacks: sf.speedStacks,
        swordCharge: sf.swordCharge,
        emperorMeter: sf.emperorMeter,
        emperorForm: sf.emperorForm,
        unleashImmunityTimer: sf.unleashImmunityTimer,
        ammo: sf.ammo,
        maxAmmo: sf.maxAmmo,
        hawkEyeHits: sf.hawkEyeHits,
        rapidDrawCharging: sf.rapidDrawCharging,
        shadowEnergy: typeof sf.shadowEnergy === 'number' ? sf.shadowEnergy : 100,
        maxShadowEnergy: 100,
        electricCharge: typeof sf.electricCharge === 'number' ? sf.electricCharge : 100,
        maxElectricCharge: 100,
        natureEnergy: typeof sf.natureEnergy === 'number' ? sf.natureEnergy : 100,
        maxNatureEnergy: 100,
        rageForm: typeof sf.rageForm === 'number' ? sf.rageForm : 1,
        rageFormTimer: typeof sf.rageFormTimer === 'number' ? sf.rageFormTimer : 0,
        divineBlessingTimer: typeof sf.divineBlessingTimer === 'number' ? sf.divineBlessingTimer : 0,
        kills: sf.kills,
        deaths: sf.deaths,
        damageDealt: sf.damageDealt,
        cooldowns: sf.cooldowns || {},
        minions: sf.minions || [],
        cosmetics: sf.cosmetics || { skinId: 'default', mainEmblemId: 'crown', secondaryEmblemId: null },
        combatStats: sf.combatStats || createDefaultStats(hero),
        effects: [],
        shieldHp: typeof sf.shieldHp === 'number' ? sf.shieldHp : 0,
      };
      if (StatusEffects) {
        StatusEffects.applySerialized(fighter, sf.effects, sf.shieldHp);
      }
      mappedFighters.push(fighter);
      if (isLocal) localPlayer = fighter;
    }

    if (Monsters) {
      Monsters.setSyncedState(snapshot);
    }
    if (PowerUps && Array.isArray(snapshot.powerups)) {
      PowerUps.setSyncedPowerups(snapshot.powerups);
    }

    projectiles = (snapshot.projectiles || []).map(function (p) {
      return {
        id: p.id,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        angle: p.angle,
        radius: p.radius,
        color: p.color,
        pierce: p.pierce,
        isLastBullet: p.isLastBullet,
      };
    });
    netTraps = snapshot.netTraps || [];
    soulEaters = snapshot.soulEaters || [];
    shadowClones = snapshot.shadowClones || [];
    electricTraps = snapshot.electricTraps || [];
    frozenFields = snapshot.frozenFields || [];
    iceWalls = snapshot.iceWalls || [];
    beasts = snapshot.beasts || [];
    activeEventId = snapshot.activeEvent ? snapshot.activeEvent.id : null;
    if (snapshot.monochrome && monochromeTimer <= 0) {
      monochromeTimer = 0.25;
    }

    return { fighters: mappedFighters, player: localPlayer };
  }

  function ingestServerEvents(events, localPlayerId, settings, onKill, onReward) {
    if (!events || !events.length) return;
    for (var i = 0; i < events.length; i += 1) {
      var ev = events[i];
      var payload = ev.payload || {};
      if (ev.kind === 'vfx') {
        effects.push({
          type: payload.type,
          x: payload.x,
          y: payload.y,
          tx: payload.tx,
          ty: payload.ty,
          angle: payload.angle,
          arc: payload.arc,
          radius: payload.radius,
          maxRadius: payload.maxRadius,
          length: payload.length,
          angleOffset: payload.angleOffset,
          beam: payload.beam,
          color: payload.color || '#00e5ff',
          life: payload.life || 0.35,
          maxLife: payload.life || 0.35,
        });
      } else if (ev.kind === 'text') {
        var textStr = String(payload.text || '');
        if (textStr.charAt(0) === '-' && settings && !settings.showDamageNumbers) {
          continue;
        }
        spawnFloatingText(payload.x, payload.y, textStr, payload.color || '#ffffff');
      } else if (ev.kind === 'sfx') {
        if (payload.targetId === localPlayerId || payload.secondaryId === localPlayerId) {
          Audio.playSfx(payload.sfx);
          if (!settings || settings.screenShake !== false) {
            if (payload.sfx === 'hit') {
              cameraShakeAmount = Math.min(12, cameraShakeAmount + 2.5);
            } else if (payload.sfx === 'special') {
              cameraShakeAmount = Math.min(12, cameraShakeAmount + 6);
            }
          }
        }
      } else if (ev.kind === 'kill') {
        if (typeof onKill === 'function') {
          onKill({ name: payload.killerName }, { name: payload.victimName }, payload.abilityName);
        }
      } else if (ev.kind === 'reward') {
        if (payload.targetId === localPlayerId && typeof onReward === 'function') {
          onReward(payload.coins || 0, payload.xp || 0);
        }
      }
    }
  }

  function tickVisuals(dt, fighters) {
    cameraShakeAmount = Math.max(0, cameraShakeAmount - dt * 22);
    if (monochromeTimer > 0) monochromeTimer = Math.max(0, monochromeTimer - dt);
    if (ParticleEngine) ParticleEngine.update(dt);

    if (Array.isArray(fighters)) {
      var stepDt = Math.max(0.001, dt || 0.016);
      for (var fi = 0; fi < fighters.length; fi += 1) {
        var fObj = fighters[fi];
        if (AnimSystem && fObj) {
          var fvx = typeof fObj._prevX === 'number' ? (fObj.x - fObj._prevX) / stepDt : 0;
          var fvy = typeof fObj._prevY === 'number' ? (fObj.y - fObj._prevY) / stepDt : 0;
          fObj._prevX = fObj.x;
          fObj._prevY = fObj.y;
          AnimSystem.updateEntityAnimation(fObj, dt, fvx, fvy);
        }
        var fList = fObj && fObj.effects;
        if (Array.isArray(fList)) {
          for (var ei = fList.length - 1; ei >= 0; ei -= 1) {
            fList[ei].remaining = Math.max(0, fList[ei].remaining - dt);
            if (fList[ei].remaining <= 0) fList.splice(ei, 1);
          }
        }
      }
    }

    if (Monsters) {
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        if (mons[m].deathAnimTimer > 0) mons[m].deathAnimTimer = Math.max(0, mons[m].deathAnimTimer - dt);
        if (Array.isArray(mons[m].effects)) {
          for (var me = mons[m].effects.length - 1; me >= 0; me -= 1) {
            mons[m].effects[me].remaining = Math.max(0, mons[m].effects[me].remaining - dt);
            if (mons[m].effects[me].remaining <= 0) mons[m].effects.splice(me, 1);
          }
        }
      }
      var orbs = Monsters.getXpOrbs();
      for (var o = 0; o < orbs.length; o += 1) {
        orbs[o].bobPhase = (orbs[o].bobPhase || 0) + dt * 4.2;
      }
    }

    for (var p = 0; p < projectiles.length; p += 1) {
      projectiles[p].x += (projectiles[p].vx || 0) * dt;
      projectiles[p].y += (projectiles[p].vy || 0) * dt;
    }

    for (var e = effects.length - 1; e >= 0; e -= 1) {
      effects[e].life -= dt;
      if (effects[e].life <= 0) effects.splice(e, 1);
    }

    for (var pt = particles.length - 1; pt >= 0; pt -= 1) {
      var ptl = particles[pt];
      ptl.x += ptl.vx * dt;
      ptl.y += ptl.vy * dt;
      ptl.life -= dt;
      if (ptl.life <= 0) particles.splice(pt, 1);
    }

    for (var ft = floatingTexts.length - 1; ft >= 0; ft -= 1) {
      floatingTexts[ft].y -= 32 * dt;
      floatingTexts[ft].life -= dt;
      if (floatingTexts[ft].life <= 0) floatingTexts.splice(ft, 1);
    }
  }

  return {
    reset: reset,
    setActiveSettings: setActiveSettings,
    setChestBrokenCallback: setChestBrokenCallback,
    setActiveEvent: setActiveEvent,
    getActiveEvent: getActiveEvent,
    pushEffect: pushEffect,
    spawnFloatingText: spawnFloatingText,
    applyDamage: applyDamage,
    createFighter: createFighter,
    getFighterSpeed: getFighterSpeed,
    grantXp: grantXp,
    upgradeSkill: upgradeSkill,
    tryUseAbility: tryUseAbility,
    update: update,
    updateFighterVitals: updateFighterVitals,
    applyServerSnapshot: applyServerSnapshot,
    ingestServerEvents: ingestServerEvents,
    tickVisuals: tickVisuals,
    drawShapePath: drawShapePath,
    drawHeroEmblem: drawHeroEmblem,
    drawHeroWeaponShowcase: drawHeroWeaponShowcase,
    drawWeaponGraphic: drawWeaponGraphic,
    drawHexNameplate: drawHexNameplate,
    drawRageFormVisuals: drawRageFormVisuals,
    resolveSkinStyle: resolveSkinStyle,
    drawSkinAuraParticles: drawSkinAuraParticles,
    renderAimTelegraph: renderAimTelegraph,
    renderSkinPreviewCanvas: renderSkinPreviewCanvas,
    renderWorldCombat: renderWorldCombat,
    getCameraShake: function () {
      return cameraShakeAmount;
    },
  };
})();


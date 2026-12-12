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

  var projectiles = [];
  var effects = [];
  var netTraps = [];
  var soulEaters = [];
  var delayedTasks = [];
  var floatingTexts = [];
  var cameraShakeAmount = 0;
  var monochromeTimer = 0;
  var onChestBrokenCb = null;

  function setChestBrokenCallback(fn) {
    onChestBrokenCb = fn;
  }

  function pushEffect(ef) {
    effects.push(ef);
  }

  function getMonsterCombatApi() {
    return {
      pushEffect: pushEffect,
      spawnFloatingText: spawnFloatingText,
      applyDamage: applyDamage,
      grantXp: grantXp,
    };
  }

  function reset() {
    projectiles = [];
    effects = [];
    netTraps = [];
    soulEaters = [];
    delayedTasks = [];
    floatingTexts = [];
    cameraShakeAmount = 0;
    monochromeTimer = 0;
  }

  function createDefaultStats(hero) {
    var usesEnergy = hero && hero.resourceType === 'energy';
    return {
      usesEnergy: Boolean(usesEnergy),
      maxHp: CONFIG.BASE_HEALTH,
      attackMult: 1,
      attackPct: 0,
      speedBonus: 0,
      defense: CONFIG.BASE_DEFENSE,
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
      skillRanks: { Q: 1, E: 1, R: 1, F: 1, Space: 1 },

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

      // Status & marks
      markedTimer: 0,
      damageBuffTimer: 0,
      corruptedLook: null, // Randomized colors/pattern from Xeno Soul Steal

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
    if (fighter.stunTimer > 0 || fighter.selfRootTimer > 0 || fighter.afterimageTimer > 0) return 0;
    if (fighter.evadeTimer > 0) return 390;

    var base = fighter.emperorForm ? 280 : CONFIG.BASE_SPEED;
    var bonus = fighter.combatStats ? fighter.combatStats.speedBonus || 0 : 0;
    return base + bonus + fighter.speedStacks * 10;
  }

  function grantXp(fighter, amount) {
    if (!fighter.alive || fighter.isDummy) return;
    fighter.xp += amount;

    while (fighter.xp >= fighter.xpToNext) {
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

      spawnFloatingText(fighter.x, fighter.y - 10, 'LEVEL ' + fighter.level, CONFIG.COLORS.GOLD);
      if (fighter.isPlayer) {
        Audio.playSfx('levelup');
      }
    }
  }

  function upgradeSkill(fighter, slot) {
    if (!fighter || fighter.hero.id !== 'sovereign') return false;
    var ab = fighter.hero.abilities[slot];
    if (!ab || ab.maxRank <= 1) return false;
    if (fighter.level < ab.unlockLevel) return false;
    var currentRank = fighter.skillRanks[slot] || 1;
    if (currentRank >= ab.maxRank || fighter.skillPoints <= 0) return false;

    fighter.skillRanks[slot] = currentRank + 1;
    fighter.skillPoints -= 1;
    Audio.playSfx('ui');
    return true;
  }

  function getScaledAbilityStats(fighter, slot, ability) {
    var rank = fighter.skillRanks[slot] || 1;
    var rankDmgMult = fighter.hero.id === 'sovereign' && ability.maxRank > 1 ? 1 + 0.2 * (rank - 1) : 1;
    var rankCdMult = fighter.hero.id === 'sovereign' && ability.maxRank > 1 ? 1 - 0.1 * (rank - 1) : 1;
    var atkMult = fighter.combatStats ? fighter.combatStats.attackMult || 1 : 1;
    var cdrMult = slot !== 'attack' && fighter.combatStats ? Math.max(0.5, 1 - (fighter.combatStats.cdrPct || 0)) : 1;
    return {
      damageMult: rankDmgMult * atkMult,
      attackMult: atkMult,
      cooldown: Math.max(0.1, ability.cooldown * rankCdMult * cdrMult),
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

  function applyStun(target, duration) {
    if (!target.alive || target.ccImmuneTimer > 0 || target.evadeTimer > 0) return;
    target.stunTimer = Math.max(target.stunTimer, duration);
  }

  function applyKnockback(attacker, target, force) {
    if (!target.alive || target.isDummy || target.ccImmuneTimer > 0 || target.evadeTimer > 0) return;
    var dx = target.x - attacker.x;
    var dy = target.y - attacker.y;
    var dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      target.x += (dx / dist) * (force * 0.16);
      target.y += (dy / dist) * (force * 0.16);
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
    var options = opts || {};
    if (!target.alive || target.godMode || target.spawnShieldTimer > 0) return 0;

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

    var incoming = rawDamage;
    if (attacker && attacker.damageBuffTimer > 0) {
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
    var bypassDefense = Boolean(options.ignoreDefense);

    if (target.markedTimer > 0) {
      incoming *= 1.25;
      bypassDefense = true;
    }

    var targetDef = target.combatStats ? target.combatStats.defense : CONFIG.BASE_DEFENSE;
    var finalDmg = bypassDefense
      ? Math.max(1, Math.round(incoming))
      : Math.max(1, Math.round(incoming - targetDef));

    var actualRemoved = Math.min(target.hp, finalDmg);
    target.hp -= finalDmg;
    target.hitFlashTimer = 0.12;

    if (attacker) {
      attacker.damageDealt += finalDmg;
      onSuccessfulHeroHit(attacker, target, Boolean(options.isBasicAttack));
      if (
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
    }

    if (settings && settings.showDamageNumbers) {
      spawnFloatingText(
        target.x,
        target.y,
        '-' + finalDmg,
        attacker && attacker.isPlayer ? '#facc15' : '#ff2e93'
      );
    }

    if ((attacker && attacker.isPlayer) || target.isPlayer) {
      Audio.playSfx('hit');
      cameraShakeAmount = Math.min(12, cameraShakeAmount + (options.heavyShake ? 7 : 2.5));
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths += 1;
      target.respawnTimer = CONFIG.RESPAWN_TIME_SECONDS;
      target.stunTimer = 0;
      target.markedTimer = 0;

      effects.push({
        type: 'ring',
        x: target.x,
        y: target.y,
        maxRadius: 95,
        color: target.hero.color,
        life: 0.45,
        maxLife: 0.45,
      });

      if (target.isPlayer) {
        Audio.playSfx('death');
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

    return actualRemoved;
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

    // Stun check (The Last Bullet can be activated while stunned!)
    var canBypassStun = fighter.hero.id === 'jonathan' && slotKey === 'Space';
    if (fighter.stunTimer > 0 && !canBypassStun) return false;

    // Level unlock check
    if (fighter.level < (ability.unlockLevel || 1)) return false;

    if (!fighter.noCooldowns && fighter.cooldowns[slotKey] > 0) return false;

    // Resource check
    if (fighter.hero.resourceType === 'energy') {
      var energyCost = ability.cost || 0;
      if (fighter.energy < energyCost) return false;
    } else if (fighter.hero.id === 'jonathan') {
      if (slotKey === 'attack' && fighter.ammo <= 0) return false;
      if (slotKey === 'Q' && (fighter.ammo <= 0 || fighter.rapidDrawCharging > 0 || fighter.rapidDrawBurstLeft > 0)) {
        return false;
      }
    }

    var scaled = getScaledAbilityStats(fighter, slotKey, ability);
    var castAngle = fighter.angle;
    if (aimOverride && typeof aimOverride.angle === 'number') {
      castAngle = aimOverride.angle;
      fighter.angle = castAngle;
    }

    // Deduct resource & start cooldown
    if (fighter.hero.resourceType === 'energy') {
      fighter.energy -= ability.cost || 0;
    }

    var actualCd = scaled.cooldown;
    if (slotKey === 'attack' && fighter.hero.id === 'beta') {
      actualCd = fighter.emperorForm || fighter.swordCharge >= 100 ? 0.35 : 0.7;
    }
    fighter.cooldowns[slotKey] = fighter.noCooldowns ? 0.08 : actualCd;

    if (fighter.isPlayer) {
      if (slotKey === 'attack') Audio.playSfx('attack');
      else if (slotKey === 'Space') Audio.playSfx('special');
      else Audio.playSfx('skill');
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
    if (!fighter.alive) {
      fighter.respawnTimer -= dt;
      if (fighter.respawnTimer <= 0) {
        var spawn = fighter.isDummy ? { x: fighter.x, y: fighter.y } : Arena.findSafeSpawn(allFighters);
        fighter.x = spawn.x;
        fighter.y = spawn.y;
        fighter.hp = fighter.maxHp;
        fighter.energy = fighter.maxEnergy;
        fighter.ammo = fighter.maxAmmo;
        fighter.alive = true;
        fighter.stunTimer = 0;
        fighter.selfRootTimer = 0;
        fighter.markedTimer = 0;
        fighter.corruptedLook = null;
        fighter.spawnShieldTimer = fighter.isPlayer ? CONFIG.SPAWN_SHIELD_SECONDS : 0;
        if (fighter.hero.id === 'xeno' && !fighter.isDummy) {
          initXenoMinions(fighter);
        }
      }
      return;
    }

    if (fighter.spawnShieldTimer > 0) fighter.spawnShieldTimer -= dt;
    if (fighter.hitFlashTimer > 0) fighter.hitFlashTimer -= dt;
    if (fighter.stunTimer > 0) fighter.stunTimer -= dt;
    if (fighter.selfRootTimer > 0) fighter.selfRootTimer -= dt;
    if (fighter.ccImmuneTimer > 0) fighter.ccImmuneTimer -= dt;
    if (fighter.afterimageTimer > 0) fighter.afterimageTimer -= dt;
    if (fighter.evadeTimer > 0) fighter.evadeTimer -= dt;
    if (fighter.markedTimer > 0) fighter.markedTimer -= dt;
    if (fighter.damageBuffTimer > 0) fighter.damageBuffTimer = Math.max(0, fighter.damageBuffTimer - dt);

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

    // Cooldowns
    var keys = Object.keys(fighter.cooldowns);
    for (var c = 0; c < keys.length; c += 1) {
      var k = keys[c];
      if (fighter.cooldowns[k] > 0) {
        fighter.cooldowns[k] = Math.max(0, fighter.cooldowns[k] - dt);
      }
    }

    // Energy regen (9/sec base + customization bonus for energy users)
    if (fighter.hero.resourceType === 'energy') {
      var regenRate = fighter.combatStats ? fighter.combatStats.energyRegen || CONFIG.ENERGY_REGEN_PER_SEC : CONFIG.ENERGY_REGEN_PER_SEC;
      fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + regenRate * dt);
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
    cameraShakeAmount = Math.max(0, cameraShakeAmount - dt * 22);
    if (monochromeTimer > 0) monochromeTimer = Math.max(0, monochromeTimer - dt);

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
            if (p.isLastBullet && dist <= 12) {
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
              target.markedTimer = 5.0;
              spawnFloatingText(target.x, target.y - 12, 'MARKED 5s', '#00e5ff');
            }
            if (!p.pierce) {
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

    for (var e = effects.length - 1; e >= 0; e -= 1) {
      effects[e].life -= dt;
      if (effects[e].life <= 0) effects.splice(e, 1);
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

  function renderFighter(ctx, fighter) {
    if (!fighter.alive) return;

    var skinStyle = resolveSkinStyle(fighter.cosmetics && fighter.cosmetics.skinId, fighter.hero.color);
    var heroColor = fighter.corruptedLook
      ? fighter.corruptedLook.color
      : fighter.isDummy
      ? '#facc15'
      : skinStyle.outlineColor;
    var weaponColor = fighter.corruptedLook ? fighter.corruptedLook.color : skinStyle.weaponColor;
    var nowSec = performance.now() * 0.001;

    ctx.save();
    ctx.translate(fighter.x, fighter.y);
    if (fighter.afterimageTimer > 0) ctx.globalAlpha = 0.52;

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

    // Cosmetic skin aura particles (purely visual — preserves exact hitbox radius 22)
    if (!fighter.isDummy && !fighter.corruptedLook) {
      drawSkinAuraParticles(ctx, fighter.radius + 2, skinStyle, nowSec);
    }

    // Emperor Form aura or Spawn/Unleash shield
    if (fighter.emperorForm || fighter.unleashImmunityTimer > 0 || fighter.spawnShieldTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, fighter.radius + 11, 0, Math.PI * 2);
      ctx.strokeStyle =
        fighter.unleashImmunityTimer > 0
          ? '#facc15'
          : fighter.emperorForm
          ? '#ff2244'
          : 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Segmented neon ring + iconic hero emblem
    drawHeroEmblem(ctx, fighter.hero, fighter.radius + 2, {
      color: heroColor,
      hitFlash: fighter.hitFlashTimer > 0,
      corruptedLook: fighter.corruptedLook,
      showDiamonds: true,
    });

    // Signature weapon pointing along fighter aim angle
    if (!fighter.isDummy) {
      ctx.save();
      ctx.rotate(fighter.angle);
      drawWeaponGraphic(ctx, fighter.hero.weapon, weaponColor, fighter.radius - 2, 0.95, fighter.emperorForm);
      ctx.restore();
    }

    // Status indicators (Stun / Mark)
    if (fighter.stunTimer > 0) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.fillText('STUNNED', 0, -fighter.radius - 52);
    } else if (fighter.markedTimer > 0) {
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00e5ff';
      ctx.fillText('MARKED', 0, -fighter.radius - 52);
    }

    // Level circle + HP bar
    var barW = 52;
    var barH = 6;
    var hpRatio = Math.max(0, Math.min(1, fighter.hp / fighter.maxHp));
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
    ctx.fillStyle = fighter.isPlayer ? '#38ff68' : fighter.isDummy ? '#facc15' : heroColor;
    ctx.fillRect(-barW / 2, topY, barW * hpRatio, barH);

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
    if (Monsters) {
      Monsters.renderWorldEntities(ctx, camera, performance.now() * 0.001);
    }

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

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

    // Visual effects matching SKILL EFFECTS reference sheet
    for (var e = 0; e < effects.length; e += 1) {
      var ef = effects[e];
      var t = 1 - ef.life / ef.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.shadowColor = ef.color;
      ctx.shadowBlur = 12;

      if (ef.type === 'ring') {
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.maxRadius * (0.25 + t * 0.75), 0, Math.PI * 2);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (ef.type === 'arc') {
        // Layered Sword Strike / Slashing Samat crescent wave
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.angle);
        var spread = ef.arc * 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, ef.radius, -spread, spread);
        ctx.arc(-ef.radius * 0.14, 0, ef.radius * 0.88, spread, -spread, true);
        ctx.closePath();
        ctx.fillStyle = ef.color;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      } else if (ef.type === 'dash_trail') {
        // Blade Dash / Dodge / Unleash King Form speed streaks
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate(ef.angle);
        for (var st = -2; st <= 2; st += 1) {
          ctx.beginPath();
          ctx.moveTo(0, st * 7);
          ctx.lineTo(ef.length * (1 - Math.abs(st) * 0.12), st * 3);
          ctx.strokeStyle = st === 0 ? '#ffffff' : ef.color;
          ctx.lineWidth = st === 0 ? 4.5 : 2.2;
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'whirlwind') {
        // Whirlwind Slash / After Attack spinning twin arcs
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate((ef.angleOffset || 0) + t * 6.5);
        var rWhirl = ef.maxRadius * (0.72 + t * 0.28);
        for (var w = 0; w < 3; w += 1) {
          var wa = w * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, rWhirl, wa, wa + 1.35);
          ctx.strokeStyle = w % 2 === 0 ? ef.color : '#ffffff';
          ctx.lineWidth = 5 * (1 - t * 0.45);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'crystal_pillar') {
        // Rising Blade / King's Execution / Deadlock / Undead Charged crystal eruption + beam
        ctx.save();
        ctx.translate(ef.x, ef.y);
        if (ef.beam) {
          var bw = ef.maxRadius * 0.48 * (1 - t * 0.4);
          var beamGrad = ctx.createLinearGradient(-bw, 0, bw, 0);
          beamGrad.addColorStop(0, 'rgba(255,255,255,0)');
          beamGrad.addColorStop(0.5, '#ffffff');
          beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = beamGrad;
          ctx.fillRect(-bw, -260, bw * 2, 260);
        }
        // Impact shockwave ring
        ctx.beginPath();
        ctx.ellipse(0, 0, ef.maxRadius * (0.5 + t * 0.5), ef.maxRadius * 0.35, 0, 0, Math.PI * 2);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3;
        ctx.stroke();
        // Jagged crystal spikes
        for (var sp = -2; sp <= 2; sp += 1) {
          var sh = (1 - Math.abs(sp) * 0.22) * ef.maxRadius * 1.15;
          ctx.beginPath();
          ctx.moveTo(sp * 14 - 8, 4);
          ctx.lineTo(sp * 14, -sh);
          ctx.lineTo(sp * 14 + 8, 4);
          ctx.closePath();
          ctx.fillStyle = sp === 0 ? '#ffffff' : ef.color;
          ctx.fill();
        }
        ctx.restore();
      } else if (ef.type === 'sword_storm') {
        // Blade Storm orbiting luminous swords
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.beginPath();
        ctx.arc(0, 0, ef.maxRadius, 0, Math.PI * 2);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        for (var sw = 0; sw < 4; sw += 1) {
          var sa = sw * (Math.PI * 0.5) + t * 4.5;
          var sx = Math.cos(sa) * (ef.maxRadius * 0.72);
          var sy = Math.sin(sa) * (ef.maxRadius * 0.72);
          ctx.fillStyle = '#cffafe';
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 22);
          ctx.lineTo(sx + 5, sy + 8);
          ctx.lineTo(sx - 5, sy + 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'emperor_burst') {
        // Beta Emperor Form Unleash & Last Bullet starburst
        ctx.save();
        ctx.translate(ef.x, ef.y);
        for (var ray = 0; ray < 8; ray += 1) {
          var ra = (ray / 8) * Math.PI * 2 + t * 0.8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ra - 0.14) * ef.maxRadius * 0.35, Math.sin(ra - 0.14) * ef.maxRadius * 0.35);
          ctx.lineTo(Math.cos(ra) * ef.maxRadius, Math.sin(ra) * ef.maxRadius);
          ctx.lineTo(Math.cos(ra + 0.14) * ef.maxRadius * 0.35, Math.sin(ra + 0.14) * ef.maxRadius * 0.35);
          ctx.closePath();
          ctx.fillStyle = ray % 2 === 0 ? ef.color : '#ffffff';
          ctx.fill();
        }
        ctx.restore();
      } else if (ef.type === 'magic_circle') {
        // Xeno Soul Steal expanding arcane magic circle + lightning pillars
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.rotate(t * 2.4);
        var mr = ef.maxRadius;
        ctx.beginPath();
        ctx.arc(0, 0, mr, 0, Math.PI * 2);
        ctx.arc(0, 0, mr * 0.74, 0, Math.PI * 2);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // Hexagram rune inside
        for (var tri = 0; tri < 2; tri += 1) {
          ctx.beginPath();
          for (var pt = 0; pt < 3; pt += 1) {
            var pa = tri * (Math.PI / 3) + pt * ((Math.PI * 2) / 3);
            var px = Math.cos(pa) * mr * 0.88;
            var py = Math.sin(pa) * mr * 0.88;
            if (pt === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      } else if (ef.type === 'hawk_reticle') {
        // Jonathan Hawk Eye glowing crosshair reticle
        ctx.save();
        ctx.translate(ef.x, ef.y);
        ctx.beginPath();
        ctx.arc(0, 0, ef.maxRadius * (0.7 + t * 0.3), 0, Math.PI * 2);
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        for (var ch = 0; ch < 4; ch += 1) {
          var ca = ch * (Math.PI * 0.5);
          ctx.beginPath();
          ctx.moveTo(Math.cos(ca) * 12, Math.sin(ca) * 12);
          ctx.lineTo(Math.cos(ca) * (ef.maxRadius + 8), Math.sin(ca) * (ef.maxRadius + 8));
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // Fighters
    for (var i = 0; i < fighters.length; i += 1) {
      renderFighter(ctx, fighters[i]);
    }

    // Projectiles — Tapered Glowing Tracers & The Last Bullet Flare
    for (var p = 0; p < projectiles.length; p += 1) {
      var pr = projectiles[p];
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle || Math.atan2(pr.vy, pr.vx));
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = pr.isLastBullet ? 16 : 9;

      var tailLen = pr.isLastBullet ? 46 : pr.pierce ? 30 : 20;
      var tailGrad = ctx.createLinearGradient(-tailLen, 0, pr.radius, 0);
      tailGrad.addColorStop(0, 'rgba(255,255,255,0)');
      tailGrad.addColorStop(0.65, pr.color);
      tailGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(-tailLen, 0);
      ctx.lineTo(0, -pr.radius * 0.85);
      ctx.lineTo(pr.radius * 1.4, 0);
      ctx.lineTo(0, pr.radius * 0.85);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.75, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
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
        kills: sf.kills,
        deaths: sf.deaths,
        damageDealt: sf.damageDealt,
        cooldowns: sf.cooldowns || {},
        minions: sf.minions || [],
        cosmetics: sf.cosmetics || { skinId: 'default', mainEmblemId: 'crown', secondaryEmblemId: null },
        combatStats: sf.combatStats || createDefaultStats(hero),
      };
      mappedFighters.push(fighter);
      if (isLocal) localPlayer = fighter;
    }

    if (Monsters) {
      Monsters.setSyncedState(snapshot);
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
          if (payload.sfx === 'hit') {
            cameraShakeAmount = Math.min(12, cameraShakeAmount + 2.5);
          } else if (payload.sfx === 'special') {
            cameraShakeAmount = Math.min(12, cameraShakeAmount + 6);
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

  function tickVisuals(dt) {
    cameraShakeAmount = Math.max(0, cameraShakeAmount - dt * 22);
    if (monochromeTimer > 0) monochromeTimer = Math.max(0, monochromeTimer - dt);

    if (Monsters) {
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        if (mons[m].deathAnimTimer > 0) mons[m].deathAnimTimer = Math.max(0, mons[m].deathAnimTimer - dt);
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

    for (var ft = floatingTexts.length - 1; ft >= 0; ft -= 1) {
      floatingTexts[ft].y -= 32 * dt;
      floatingTexts[ft].life -= dt;
      if (floatingTexts[ft].life <= 0) floatingTexts.splice(ft, 1);
    }
  }

  return {
    reset: reset,
    setChestBrokenCallback: setChestBrokenCallback,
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
    renderSkinPreviewCanvas: renderSkinPreviewCanvas,
    renderWorldCombat: renderWorldCombat,
    getCameraShake: function () {
      return cameraShakeAmount;
    },
  };
})();


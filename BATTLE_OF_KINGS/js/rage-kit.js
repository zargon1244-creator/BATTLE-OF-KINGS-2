/**
 * BATTLE OF KINGS — Shared Rage ("The King of Justice", Hero #9) Kit & Rules
 * Single source of truth for Rage's base stats, 0.60x damage multiplier,
 * zero energy cost, 10% regular-skill CDR, Break Through forms (1..5),
 * Divine Strike, Divine Blessing, wall-safe Obaru Thrust, and Divine Execution.
 */
(function (root) {
  var BASE_STATS = {
    hp: 680,
    physicalAttack: 56,
    physicalDefense: 22,
    magicDefense: 16,
    defense: 20,
    moveSpeed: 240,
    movementSpeed: 240,
    attackRange: 130,
    attackInterval: 0.85,
    maxLevel: 15,
    maximumLevel: 15,
  };

  var DAMAGE_DEALT_MULTIPLIER = 0.60;
  var REGULAR_CDR = 0.10;
  var MIN_REGULAR_CD = 1.0;
  var FORM_DURATION = 10.0;
  var FORM_NAMES = ['', 'Warrior', 'Commander', 'Heroic', 'Legendary', 'Immortal'];
  var FORM_CAPS = ['', 'WARRIOR', 'COMMANDER', 'HEROIC', 'LEGENDARY', 'IMMORTAL'];

  var SKILLS = {
    attack: {
      name: 'Divine Spear',
      baseDamage: 56,
      range: 130,
      cooldown: 0.85,
      cost: 0,
    },
    Q: {
      name: 'Divine Strike',
      baseDamage: 150,
      bonusPaRatio: 1.0,
      range: 230,
      stun: 0.65,
      baseCooldown: 8.0,
      cooldown: 7.2,
      cost: 0,
    },
    E: {
      name: 'Divine Blessing',
      lifesteal: 0.20,
      healCapRatio: 0.18,
      minionEffectiveness: 0.50,
      duration: 10.0,
      baseCooldown: 16.0,
      cooldown: 14.4,
      cost: 0,
    },
    R: {
      name: 'Obaru Thrust',
      baseDamage: 120,
      bonusPaRatio: 0.80,
      range: 260,
      pullDistance: 80,
      baseCooldown: 12.0,
      cooldown: 10.8,
      cost: 0,
    },
    Space: {
      name: 'Divine Execution',
      range: 450,
      baseCooldown: 45.0,
      cooldown: 45.0,
      paRatio: 0.20,
      missingHpPerLevelRatio: 0.005,
      killHealMissingPct: 0.30,
      cost: 0,
    },
  };

  function isRageHero(entity) {
    if (!entity) return false;
    if (entity.id === 'rage' && !entity.hero) return true;
    return Boolean((entity.hero && entity.hero.id === 'rage') || entity.heroId === 'rage');
  }

  function isEnemyHeroTarget(attacker, target) {
    if (!target || target.isDummy || target.isStructure || target.isJungleMonster || target.isMinion) return false;
    if (attacker && target.id === attacker.id) return false;
    if (attacker && attacker.team && target.team && attacker.team === target.team) return false;
    if (target.isHero === false) return false;
    return Boolean(target.hero || target.heroId || target.isHero);
  }

  function getFormName(form) {
    var idx = Math.max(1, Math.min(5, Math.floor(form || 1)));
    return FORM_NAMES[idx] || 'Warrior';
  }

  function getFormLabel(form) {
    var idx = Math.max(1, Math.min(5, Math.floor(form || 1)));
    return FORM_CAPS[idx] || 'WARRIOR';
  }

  function getEffectiveCooldown(slot, baseCd, itemCdrPct, effectCdMult, form, skillRank) {
    var rForm = typeof form === 'number' ? form : 1;
    var effMult = typeof effectCdMult === 'number' && effectCdMult > 0 ? effectCdMult : 1.0;
    var itemCdr = typeof itemCdrPct === 'number' ? itemCdrPct : 0;
    if (typeof effectCdMult === 'object' && effectCdMult !== null) {
      if (typeof effectCdMult.rageForm === 'number') rForm = effectCdMult.rageForm;
    } else if (typeof itemCdrPct === 'object' && itemCdrPct !== null) {
      if (typeof itemCdrPct.rageForm === 'number') rForm = itemCdrPct.rageForm;
    }
    var rawCd = typeof baseCd === 'number' && baseCd > 0 ? baseCd : (SKILLS[slot] ? (SKILLS[slot].baseCooldown || SKILLS[slot].cooldown) : 1.0);
    if (slot === 'attack') {
      var atkSpeedBonus = rForm >= 2 ? 1.05 : 1.0;
      return Math.max(0.25, rawCd / atkSpeedBonus);
    }

    var rank = Math.max(1, skillRank || 1);
    var rankMult = Math.max(0.75, 1 - 0.05 * (rank - 1));
    var itemMult = Math.max(0.55, 1 - Math.max(0, Math.min(0.42, itemCdr || 0)));

    if (slot === 'Space') {
      // Passive 10% CDR rule explicitly excludes Divine Execution (Space)
      return Math.max(MIN_REGULAR_CD, Math.round(rawCd * rankMult * itemMult * effMult * 100) / 100);
    }

    // Regular skills (Q, E, R): 10% passive CDR, minimum cooldown 1.0s
    var afterPassive = rawCd * (1 - REGULAR_CDR) * rankMult * itemMult * effMult;
    return Math.max(MIN_REGULAR_CD, Math.round(afterPassive * 100) / 100);
  }

  function getPhysicalAttack(fighter, modeAtkMult, arenaLevel) {
    var form = (fighter && fighter.rageForm) || 1;
    var basePa = BASE_STATS.physicalAttack;
    var lv = Math.max(1, Math.min(BASE_STATS.maxLevel, arenaLevel || 1));
    var lvScale = lv > 1 ? 1 + (lv - 1) * 0.05 : 1;
    var atkMult = typeof modeAtkMult === 'number' && modeAtkMult > 0 ? modeAtkMult : 1;
    var unbuffedTotal = basePa * atkMult * lvScale;
    var formMult = form >= 3 ? 1.08 : 1.0;
    var totalPa = unbuffedTotal * formMult;
    var bonusPa = Math.max(0, totalPa - basePa);
    return {
      basePa: basePa,
      totalPa: totalPa,
      bonusPa: bonusPa,
      formMult: formMult,
    };
  }

  function getAbilityRawDamage(slot, fighter, modeAtkMult, arenaLevel, skillRank) {
    var pa = getPhysicalAttack(fighter, modeAtkMult, arenaLevel);
    var rank = Math.max(1, skillRank || 1);
    var rankMult = 1 + 0.08 * (rank - 1);
    if (slot === 'attack') {
      return Math.max(1, pa.totalPa);
    }
    if (slot === 'Q') {
      return Math.max(1, (SKILLS.Q.baseDamage + SKILLS.Q.bonusPaRatio * pa.bonusPa) * rankMult);
    }
    if (slot === 'R') {
      return Math.max(1, (SKILLS.R.baseDamage + SKILLS.R.bonusPaRatio * pa.bonusPa) * rankMult);
    }
    return 0;
  }

  function getMoveSpeedMultiplier(formOrFighter) {
    var rForm = typeof formOrFighter === 'object' && formOrFighter !== null ? (formOrFighter.rageForm || 1) : (formOrFighter || 1);
    return rForm >= 4 ? 1.15 : 1.0;
  }

  function isCcImmune(fighter) {
    return isRageHero(fighter) && (fighter.rageForm || 1) >= 4;
  }

  function canBypassInvulnOnTarget(attacker, target) {
    return isRageHero(attacker) && (attacker.rageForm || 1) >= 5 && isEnemyHeroTarget(attacker, target);
  }

  function applyOutgoingDamageMultiplier(damage, attacker, opts) {
    if (!isRageHero(attacker)) return damage;
    if (opts && (opts.rageReducedApplied || opts.isRageReduced || opts.skipRageReduction || opts.isReflect)) return damage;
    if (opts) {
      opts.rageReducedApplied = true;
      opts.isRageReduced = true;
    }
    return damage * DAMAGE_DEALT_MULTIPLIER;
  }

  function startDivineBlessing(fighter) {
    if (!fighter) return 0;
    fighter.divineBlessingTimer = SKILLS.E.duration;
    var cap = Math.max(1, Math.round((fighter.maxHp || BASE_STATS.hp) * SKILLS.E.healCapRatio));
    fighter.divineBlessingHealCapRemaining = cap;
    return cap;
  }

  function computeDivineBlessingHeal(fighter, actualHpRemoved, isMinionOrMonster) {
    if (!fighter || !fighter.alive || !isRageHero(fighter)) return 0;
    if ((fighter.divineBlessingTimer || 0) <= 0 || actualHpRemoved <= 0) return 0;
    var capRemaining = Math.max(0, fighter.divineBlessingHealCapRemaining || 0);
    if (capRemaining <= 0) return 0;
    var eff = isMinionOrMonster ? SKILLS.E.minionEffectiveness : 1.0;
    var potentialHeal = Math.round(actualHpRemoved * SKILLS.E.lifesteal * eff);
    if (potentialHeal <= 0) return 0;
    var missingHp = Math.max(0, (fighter.maxHp || BASE_STATS.hp) - (fighter.hp || 0));
    var cappedByMaxHp = Math.min(potentialHeal, capRemaining, Math.ceil(missingHp));
    if (cappedByMaxHp <= 0) return 0;
    fighter.divineBlessingHealCapRemaining = Math.max(0, capRemaining - cappedByMaxHp);
    return cappedByMaxHp;
  }

  function computeDivineExecutionRawDamage(attacker, target, modeAtkMult, arenaLevel) {
    var pa = getPhysicalAttack(attacker, modeAtkMult, arenaLevel);
    var lv = Math.max(1, Math.min(BASE_STATS.maxLevel, (attacker && attacker.level) || 1));
    var targetMax = (target && target.maxHp) || 1;
    var targetHp = Math.max(0, (target && target.hp) || 0);
    var missingHp = Math.max(0, targetMax - targetHp);
    return (pa.totalPa * SKILLS.Space.paRatio) + (missingHp * SKILLS.Space.missingHpPerLevelRatio * lv);
  }

  function estimateDivineExecutionPostMitigation(attacker, target, modeAtkMult, arenaLevel, isMobaFormula) {
    if (!attacker || !target || !target.alive) return 0;
    var raw = computeDivineExecutionRawDamage(attacker, target, modeAtkMult, arenaLevel);
    var reduced = raw * DAMAGE_DEALT_MULTIPLIER;
    var def = Math.max(0, target.defense || (target.combatStats && target.combatStats.defense) || 0);
    if (isMobaFormula) {
      return Math.max(1, Math.round(reduced * (100 / (100 + def * 1.4))));
    }
    return Math.max(1, Math.round(reduced - def));
  }

  function isExecutionLethalEstimate(attacker, target, modeAtkMult, arenaLevel, isMobaFormula) {
    if (!attacker || !target || !target.alive) return false;
    var estDmg = estimateDivineExecutionPostMitigation(attacker, target, modeAtkMult, arenaLevel, isMobaFormula);
    var bypassShield = (attacker.rageForm || 1) >= 5 && isEnemyHeroTarget(attacker, target);
    var activeShield = bypassShield ? 0 : Math.max(0, (target.shield || 0) + (target.shieldHp || 0));
    return estDmg >= (target.hp || 0) + activeShield;
  }

  function nextExecutionCastId(attacker) {
    if (!attacker) return 1;
    attacker.execCastSeq = (attacker.execCastSeq || 0) + 1;
    return attacker.execCastSeq;
  }

  function applyExecutionKillRewards(attacker, castId) {
    if (!attacker || !isRageHero(attacker) || !castId) return null;
    if (attacker.execAwardedCastId === castId) return null;
    attacker.execAwardedCastId = castId;

    var prevForm = Math.max(1, Math.min(5, attacker.rageForm || 1));
    var nextForm = Math.min(5, prevForm + 1);
    attacker.rageForm = nextForm;
    attacker.rageFormTimer = FORM_DURATION;

    if (attacker.cooldowns) {
      attacker.cooldowns.Q = 0;
      attacker.cooldowns.E = 0;
      attacker.cooldowns.R = 0;
      attacker.cooldowns.Space = 0;
    }

    var missingHp = Math.max(0, (attacker.maxHp || BASE_STATS.hp) - (attacker.hp || 0));
    var healAmt = Math.round(missingHp * SKILLS.Space.killHealMissingPct);
    if (healAmt > 0 && attacker.alive) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
    }

    return {
      prevForm: prevForm,
      nextForm: nextForm,
      formName: getFormLabel(nextForm),
      heal: healAmt,
    };
  }

  function tickFormTimer(fighter, dt) {
    if (!fighter || !isRageHero(fighter)) return null;
    var form = Math.max(1, Math.min(5, fighter.rageForm || 1));
    if (form <= 1) {
      fighter.rageForm = 1;
      fighter.rageFormTimer = 0;
      return null;
    }
    fighter.rageFormTimer = (fighter.rageFormTimer || 0) - dt;
    if (fighter.rageFormTimer <= 0) {
      var prevForm = form;
      var nextForm = Math.max(1, prevForm - 1);
      fighter.rageForm = nextForm;
      fighter.rageFormTimer = nextForm > 1 ? FORM_DURATION : 0;
      return {
        downgraded: true,
        from: prevForm,
        to: nextForm,
        formName: getFormLabel(nextForm),
      };
    }
    return null;
  }

  function resetStateOnDeath(fighter) {
    if (!fighter) return;
    fighter.divineBlessingTimer = 0;
    fighter.divineBlessingHealCapRemaining = 0;
    fighter.divineExecutionCharging = null;
    fighter.rageForm = 1;
    fighter.rageFormTimer = 0;
  }

  function pullEntitySafe(attacker, target, pullDist, isBlockedFn, resolveFn) {
    if (!attacker || !target || !target.alive || !pullDist) return false;
    var dx = attacker.x - target.x;
    var dy = attacker.y - target.y;
    var dist = Math.hypot(dx, dy);
    if (dist <= 1) return false;

    var minGap = (attacker.radius || 22) + (target.radius || 18) + 14;
    var desired = Math.min(pullDist, Math.max(0, dist - minGap));
    if (desired <= 0.5) return false;

    var ux = dx / dist;
    var uy = dy / dist;
    var steps = 10;
    var stepSize = desired / steps;
    var tRad = target.radius || 18;
    var moved = false;

    for (var s = 0; s < steps; s += 1) {
      var nx = target.x + ux * stepSize;
      var ny = target.y + uy * stepSize;
      if (typeof isBlockedFn === 'function' && isBlockedFn(nx, ny, tRad)) {
        break;
      }
      target.x = nx;
      target.y = ny;
      moved = true;
    }
    if (moved && typeof resolveFn === 'function') {
      resolveFn(target);
    }
    return moved;
  }

  var api = {
    BASE_STATS: BASE_STATS,
    DAMAGE_DEALT_MULTIPLIER: DAMAGE_DEALT_MULTIPLIER,
    REGULAR_CDR: REGULAR_CDR,
    MIN_REGULAR_CD: MIN_REGULAR_CD,
    FORM_DURATION: FORM_DURATION,
    FORM_NAMES: FORM_NAMES,
    FORM_CAPS: FORM_CAPS,
    SKILLS: SKILLS,
    isRageHero: isRageHero,
    isEnemyHeroTarget: isEnemyHeroTarget,
    getFormName: getFormName,
    getFormLabel: getFormLabel,
    getEffectiveCooldown: getEffectiveCooldown,
    getPhysicalAttack: getPhysicalAttack,
    getAbilityRawDamage: getAbilityRawDamage,
    getMoveSpeedMultiplier: getMoveSpeedMultiplier,
    isCcImmune: isCcImmune,
    canBypassInvulnOnTarget: canBypassInvulnOnTarget,
    applyOutgoingDamageMultiplier: applyOutgoingDamageMultiplier,
    startDivineBlessing: startDivineBlessing,
    computeDivineBlessingHeal: computeDivineBlessingHeal,
    computeDivineExecutionRawDamage: computeDivineExecutionRawDamage,
    estimateDivineExecutionPostMitigation: estimateDivineExecutionPostMitigation,
    isExecutionLethalEstimate: isExecutionLethalEstimate,
    nextExecutionCastId: nextExecutionCastId,
    applyExecutionKillRewards: applyExecutionKillRewards,
    tickFormTimer: tickFormTimer,
    resetStateOnDeath: resetStateOnDeath,
    pullEntitySafe: pullEntitySafe,
  };

  if (root) {
    root.BOK = root.BOK || {};
    root.BOK.RageKit = api;
    root.RageKit = api;
  }
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);

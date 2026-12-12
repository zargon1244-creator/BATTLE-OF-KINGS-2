/**
 * BATTLE OF KINGS — Centralized Status Effects, Buffs, Debuffs & Shield Engine
 * Manages all 19 status/buff/debuff types, stacking rules, duplicate hit guards,
 * periodic DoT/HoT ticks, cleansing, immunity checks, and modifier calculation.
 */
window.BOK = window.BOK || {};

window.BOK.StatusEffects = (function () {
  var CONFIG = window.BOK.CONFIG;

  function getRegistry() {
    return (CONFIG && CONFIG.STATUS_EFFECTS) || {};
  }

  function getDef(effectId) {
    return getRegistry()[effectId] || null;
  }

  function getAllDefs() {
    var reg = getRegistry();
    var keys = Object.keys(reg);
    var out = [];
    for (var i = 0; i < keys.length; i += 1) {
      out.push(reg[keys[i]]);
    }
    return out;
  }

  function initTarget(target) {
    if (!target) return target;
    if (!Array.isArray(target.effects)) target.effects = [];
    if (typeof target.shieldHp !== 'number' || isNaN(target.shieldHp)) target.shieldHp = 0;
    if (!target._appliedHitIds) target._appliedHitIds = {};
    return target;
  }

  function hasImmunity(target) {
    if (!target) return false;
    if (target.ccImmuneTimer > 0 || target.evadeTimer > 0 || target.spawnShieldTimer > 0) return true;
    var list = target.effects || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === 'immunity' && list[i].remaining > 0) return true;
    }
    return false;
  }

  function getEffect(target, effectId) {
    if (!target || !Array.isArray(target.effects)) return null;
    for (var i = 0; i < target.effects.length; i += 1) {
      if (target.effects[i].id === effectId && target.effects[i].remaining > 0) {
        return target.effects[i];
      }
    }
    return null;
  }

  function has(target, effectId) {
    return Boolean(getEffect(target, effectId));
  }

  function syncLegacyTimers(target) {
    if (!target) return;
    var freeze = getEffect(target, 'freeze');
    var stun = getEffect(target, 'stun');
    var root = getEffect(target, 'root');
    var mark = getEffect(target, 'mark');
    var slow = getEffect(target, 'slow');
    var speed = getEffect(target, 'speed_up');
    var dmgUp = getEffect(target, 'damage_up');
    var regen = getEffect(target, 'regeneration');
    var shield = getEffect(target, 'temporary_shield');

    target.freezeTimer = freeze ? freeze.remaining : 0;
    target.stunTimer = stun ? stun.remaining : 0;
    target.rootSnareTimer = root ? root.remaining : 0;
    target.markedTimer = mark ? mark.remaining : 0;
    target.chillTimer = slow ? slow.remaining : 0;
    target.speedBoostTimer = speed ? speed.remaining : 0;
    target.damageBuffTimer = dmgUp ? dmgUp.remaining : 0;
    target.regenAuraTimer = regen ? regen.remaining : 0;
    if (!shield) {
      target.shieldHp = 0;
    } else if (typeof shield.shieldAmount === 'number') {
      target.shieldHp = Math.max(0, shield.shieldAmount);
    }
  }

  function apply(target, effectId, opts) {
    if (!target || target.alive === false) return null;
    var def = getDef(effectId);
    if (!def) return null;
    initTarget(target);

    var options = opts || {};

    // Prevent same attack/hit instance from applying the same effect twice
    if (options.sourceHitId) {
      var hitKey = effectId + ':' + options.sourceHitId;
      if (target._appliedHitIds[hitKey]) return null;
      target._appliedHitIds[hitKey] = Date.now ? Date.now() : 1;
    }

    // Immunity blocks negative status effects & debuffs unless explicitly forced
    if (def.isNegative && !options.bypassImmunity && hasImmunity(target)) {
      return null;
    }

    // Crowd control resistance scaling for fighters/monsters
    var rawDuration = typeof options.duration === 'number' ? options.duration : def.defaultDuration;
    if (def.category === 'crowd_control' && target.combatStats && target.combatStats.ccResistPct > 0) {
      rawDuration *= Math.max(0.25, 1 - target.combatStats.ccResistPct);
    }
    var duration = Math.max(0.05, rawDuration);
    var potency = typeof options.potency === 'number' ? options.potency : def.defaultPotency || 0;
    var shieldAmount =
      effectId === 'temporary_shield'
        ? Math.max(0, typeof options.shieldAmount === 'number' ? options.shieldAmount : potency || 100)
        : 0;

    var existing = getEffect(target, effectId);
    if (existing) {
      if (def.stackRule === 'stack_max') {
        existing.stacks = Math.min(def.maxStacks || 3, (existing.stacks || 1) + 1);
        existing.duration = Math.max(existing.duration, duration);
        existing.remaining = Math.max(existing.remaining, duration);
        existing.potency = Math.max(existing.potency || 0, potency);
        if (options.sourceId) existing.sourceId = options.sourceId;
      } else if (def.stackRule === 'stack_shield') {
        var addedShield = shieldAmount;
        var currentShield = Math.max(0, existing.shieldAmount || target.shieldHp || 0);
        existing.shieldAmount = Math.min(500, currentShield + addedShield);
        existing.duration = Math.max(existing.duration, duration);
        existing.remaining = Math.max(existing.remaining, duration);
        target.shieldHp = existing.shieldAmount;
      } else if (def.stackRule === 'refresh_stronger') {
        if (potency >= (existing.potency || 0)) {
          existing.potency = potency;
          existing.duration = Math.max(existing.duration, duration);
          existing.remaining = Math.max(existing.remaining, duration);
          if (options.sourceId) existing.sourceId = options.sourceId;
        } else {
          existing.remaining = Math.max(existing.remaining, duration * 0.5);
        }
      } else {
        // replace_longer
        if (duration >= existing.remaining) {
          existing.duration = duration;
          existing.remaining = duration;
          existing.potency = Math.max(existing.potency || 0, potency);
          if (options.sourceId) existing.sourceId = options.sourceId;
        }
      }
      syncLegacyTimers(target);
      return existing;
    }

    var entry = {
      id: def.id,
      name: def.name,
      category: def.category,
      color: def.color,
      hex: def.hex,
      icon: def.icon,
      duration: duration,
      remaining: duration,
      potency: potency,
      stacks: 1,
      tickTimer: def.tickInterval || 0.75,
      tickInterval: def.tickInterval || 0.75,
      sourceId: options.sourceId || null,
      shieldAmount: shieldAmount,
    };

    target.effects.push(entry);
    if (effectId === 'temporary_shield') {
      target.shieldHp = shieldAmount;
    }
    syncLegacyTimers(target);
    return entry;
  }

  function addShield(target, amount, duration, sourceId) {
    return apply(target, 'temporary_shield', {
      shieldAmount: amount,
      potency: amount,
      duration: typeof duration === 'number' ? duration : 15,
      sourceId: sourceId || null,
    });
  }

  function absorbDamage(target, rawDamage) {
    if (!target || rawDamage <= 0) return { remainingDamage: rawDamage, absorbed: 0 };
    initTarget(target);
    var shield = getEffect(target, 'temporary_shield');
    var avail = Math.max(0, shield ? shield.shieldAmount || target.shieldHp || 0 : target.shieldHp || 0);
    if (avail <= 0) {
      return { remainingDamage: rawDamage, absorbed: 0 };
    }
    var absorbed = Math.min(avail, rawDamage);
    var left = avail - absorbed;
    target.shieldHp = Math.max(0, left);
    if (shield) {
      shield.shieldAmount = target.shieldHp;
      if (shield.shieldAmount <= 0) {
        remove(target, 'temporary_shield');
      }
    }
    return {
      remainingDamage: Math.max(0, rawDamage - absorbed),
      absorbed: absorbed,
    };
  }

  function remove(target, effectId) {
    if (!target || !Array.isArray(target.effects)) return false;
    var removed = false;
    for (var i = target.effects.length - 1; i >= 0; i -= 1) {
      if (target.effects[i].id === effectId) {
        target.effects.splice(i, 1);
        removed = true;
      }
    }
    if (effectId === 'temporary_shield') {
      target.shieldHp = 0;
    }
    syncLegacyTimers(target);
    return removed;
  }

  function cleanse(target, opts) {
    if (!target || !Array.isArray(target.effects)) return 0;
    var options = opts || {};
    var includeCrowdControl = options.crowdControl !== false;
    var includeDebuffs = options.debuffs !== false;
    var includeDot = options.damageOverTime !== false;
    var count = 0;

    for (var i = target.effects.length - 1; i >= 0; i -= 1) {
      var ef = target.effects[i];
      var def = getDef(ef.id);
      if (!def || !def.isNegative) continue;
      if (
        (def.category === 'crowd_control' && includeCrowdControl) ||
        (def.category === 'debuff' && includeDebuffs) ||
        (def.category === 'damage_over_time' && includeDot)
      ) {
        target.effects.splice(i, 1);
        count += 1;
      }
    }
    syncLegacyTimers(target);
    return count;
  }

  function clearAll(target) {
    if (!target) return;
    target.effects = [];
    target.shieldHp = 0;
    target._appliedHitIds = {};
    syncLegacyTimers(target);
  }

  /**
   * Reconcile manually modified legacy scalar timers with centralized effects list,
   * then tick durations and trigger periodic DoT / HoT callbacks.
   */
  function update(target, dt, callbacks) {
    if (!target) return [];
    initTarget(target);

    // Bridge any legacy timer that was set directly outside StatusEffects.apply
    var bridges = [
      ['freezeTimer', 'freeze', 1.5, 0],
      ['stunTimer', 'stun', 1.5, 0],
      ['rootSnareTimer', 'root', 1.5, 0],
      ['markedTimer', 'mark', 5.0, 0.25],
      ['chillTimer', 'slow', 1.0, 0.32],
      ['speedBoostTimer', 'speed_up', 1.5, 0.25],
      ['damageBuffTimer', 'damage_up', 15.0, 0.2],
      ['regenAuraTimer', 'regeneration', 3.5, 28],
    ];
    for (var b = 0; b < bridges.length; b += 1) {
      var prop = bridges[b][0];
      var eid = bridges[b][1];
      var legVal = target[prop] || 0;
      var cur = getEffect(target, eid);
      if (legVal > 0 && (!cur || legVal > cur.remaining + 0.08)) {
        apply(target, eid, {
          duration: legVal,
          potency: bridges[b][3],
          bypassImmunity: true,
        });
      }
    }

    var cb = callbacks || {};
    var expired = [];

    for (var i = target.effects.length - 1; i >= 0; i -= 1) {
      var ef = target.effects[i];
      ef.remaining -= dt;

      // Periodic ticks for DoT (burn, poison, bleed) & HoT (regeneration)
      if (
        ef.remaining > 0 &&
        (ef.id === 'poison' || ef.id === 'burn' || ef.id === 'bleed' || ef.id === 'regeneration')
      ) {
        ef.tickTimer -= dt;
        while (ef.tickTimer <= 0 && ef.remaining > 0) {
          var interval = ef.tickInterval || 0.7;
          ef.tickTimer += interval;
          if (ef.id === 'regeneration') {
            var healAmt = Math.max(1, Math.round((ef.potency || 28) * interval));
            if (typeof cb.onHealTick === 'function') {
              cb.onHealTick(target, healAmt, ef);
            } else {
              target.hp = Math.min(target.maxHp, target.hp + healAmt);
            }
          } else {
            var dotDmg = Math.max(1, Math.round((ef.potency || 10) * (ef.stacks || 1)));
            if (typeof cb.onDotTick === 'function') {
              cb.onDotTick(target, dotDmg, ef);
            }
          }
        }
      }

      if (ef.remaining <= 0) {
        expired.push(ef);
        target.effects.splice(i, 1);
      }
    }

    // Prune stale sourceHitIds map occasionally
    var hitKeys = Object.keys(target._appliedHitIds);
    if (hitKeys.length > 40) {
      target._appliedHitIds = {};
    }

    syncLegacyTimers(target);
    if (expired.length > 0 && typeof cb.onExpire === 'function') {
      for (var ex = 0; ex < expired.length; ex += 1) {
        cb.onExpire(target, expired[ex]);
      }
    }
    return expired;
  }

  function getModifiers(target) {
    var mods = {
      canMove: true,
      canBasicAttack: true,
      canUseAbilities: true,
      isImmune: false,
      isFrozen: false,
      isStunned: false,
      isRooted: false,
      isSilenced: false,
      isBlind: false,
      isMarked: false,
      speedMultiplier: 1,
      outgoingDamageMultiplier: 1,
      incomingDamageMultiplier: 1,
      defenseMultiplier: 1,
      cooldownMultiplier: 1,
      blindMissChance: 0,
      shieldHp: target ? Math.max(0, target.shieldHp || 0) : 0,
    };
    if (!target) return mods;

    if (target.ccImmuneTimer > 0 || target.evadeTimer > 0 || target.spawnShieldTimer > 0) {
      mods.isImmune = true;
    }

    var list = target.effects || [];
    for (var i = 0; i < list.length; i += 1) {
      var ef = list[i];
      if (!ef || ef.remaining <= 0) continue;
      if (ef.id === 'immunity') {
        mods.isImmune = true;
      } else if (ef.id === 'freeze') {
        mods.isFrozen = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      } else if (ef.id === 'stun') {
        mods.isStunned = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      } else if (ef.id === 'root') {
        mods.isRooted = true;
        mods.canMove = false;
      } else if (ef.id === 'silence') {
        mods.isSilenced = true;
        mods.canUseAbilities = false;
      } else if (ef.id === 'blind') {
        mods.isBlind = true;
        mods.blindMissChance = Math.max(mods.blindMissChance, ef.potency || 0.35);
      } else if (ef.id === 'mark') {
        mods.isMarked = true;
        mods.incomingDamageMultiplier *= 1 + (ef.potency || 0.25);
      } else if (ef.id === 'speed_up') {
        mods.speedMultiplier *= 1 + (ef.potency || 0.25);
      } else if (ef.id === 'slow') {
        mods.speedMultiplier *= Math.max(0.15, 1 - (ef.potency || 0.35));
      } else if (ef.id === 'damage_up') {
        mods.outgoingDamageMultiplier *= 1 + (ef.potency || 0.3);
      } else if (ef.id === 'weaken') {
        mods.outgoingDamageMultiplier *= Math.max(0.25, 1 - (ef.potency || 0.3));
      } else if (ef.id === 'defense_up') {
        mods.incomingDamageMultiplier *= Math.max(0.2, 1 - (ef.potency || 0.3));
      } else if (ef.id === 'defense_break') {
        mods.defenseMultiplier *= Math.max(0, 1 - (ef.potency || 0.4));
      } else if (ef.id === 'cooldown_boost') {
        mods.cooldownMultiplier *= Math.max(0.25, 1 - (ef.potency || 0.3));
      }
    }

    // Legacy timer fallback compatibility
    if (target.freezeTimer > 0) {
      mods.isFrozen = true;
      mods.canMove = false;
      mods.canBasicAttack = false;
      mods.canUseAbilities = false;
    }
    if (target.stunTimer > 0) {
      mods.isStunned = true;
      mods.canMove = false;
      mods.canBasicAttack = false;
      mods.canUseAbilities = false;
    }
    if (target.rootSnareTimer > 0 || target.selfRootTimer > 0 || target.afterimageTimer > 0) {
      mods.isRooted = true;
      mods.canMove = false;
    }
    if (target.markedTimer > 0 && !mods.isMarked) {
      mods.isMarked = true;
      mods.incomingDamageMultiplier *= 1.25;
    }

    var isCcImmune = Boolean(
      target.ccImmuneTimer > 0 || (target.hero && target.hero.id === 'rage' && target.rageForm >= 4)
    );
    if (isCcImmune) {
      var selfLocked = Boolean(target.selfRootTimer > 0 || target.afterimageTimer > 0);
      mods.isFrozen = false;
      mods.isStunned = false;
      if (!selfLocked) {
        mods.isRooted = false;
        mods.canMove = true;
      }
      mods.canBasicAttack = true;
      if (!mods.isSilenced) mods.canUseAbilities = true;
      mods.speedMultiplier = Math.max(1, mods.speedMultiplier);
    }

    if (!mods.canMove) {
      mods.speedMultiplier = 0;
    }
    mods.speedMultiplier = Math.max(0, mods.speedMultiplier);
    mods.outgoingDamageMultiplier = Math.max(0.1, mods.outgoingDamageMultiplier);
    mods.incomingDamageMultiplier = Math.max(0.1, mods.incomingDamageMultiplier);
    mods.defenseMultiplier = Math.max(0, mods.defenseMultiplier);
    mods.cooldownMultiplier = Math.max(0.2, mods.cooldownMultiplier);
    return mods;
  }

  function serialize(target) {
    if (!target || !Array.isArray(target.effects)) return [];
    var out = [];
    for (var i = 0; i < target.effects.length; i += 1) {
      var ef = target.effects[i];
      if (!ef || ef.remaining <= 0) continue;
      out.push({
        id: ef.id,
        remaining: Math.round(ef.remaining * 10) / 10,
        duration: Math.round((ef.duration || ef.remaining) * 10) / 10,
        stacks: ef.stacks || 1,
        potency: ef.potency || 0,
        shieldAmount: ef.shieldAmount || 0,
      });
    }
    return out;
  }

  function applySerialized(target, list, shieldHp) {
    if (!target) return;
    initTarget(target);
    var mapped = [];
    var arr = Array.isArray(list) ? list : [];
    for (var i = 0; i < arr.length; i += 1) {
      var item = arr[i];
      var def = getDef(item.id);
      if (!def) continue;
      mapped.push({
        id: def.id,
        name: def.name,
        category: def.category,
        color: def.color,
        hex: def.hex,
        icon: def.icon,
        duration: item.duration || item.remaining || def.defaultDuration,
        remaining: item.remaining || 0,
        potency: typeof item.potency === 'number' ? item.potency : def.defaultPotency || 0,
        stacks: item.stacks || 1,
        shieldAmount: item.shieldAmount || 0,
      });
    }
    target.effects = mapped;
    target.shieldHp = typeof shieldHp === 'number' ? Math.max(0, shieldHp) : 0;
  }

  return {
    getDef: getDef,
    getAllDefs: getAllDefs,
    initTarget: initTarget,
    apply: apply,
    addShield: addShield,
    absorbDamage: absorbDamage,
    remove: remove,
    cleanse: cleanse,
    clearAll: clearAll,
    has: has,
    getEffect: getEffect,
    hasImmunity: hasImmunity,
    getModifiers: getModifiers,
    update: update,
    syncLegacyTimers: syncLegacyTimers,
    serialize: serialize,
    applySerialized: applySerialized,
  };
})();

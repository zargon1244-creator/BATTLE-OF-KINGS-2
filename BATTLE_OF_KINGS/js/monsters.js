/**
 * BATTLE OF KINGS — Neutral Monster Farming, Ground XP Orbs & Central Treasure Chest
 * Implements Voidling, Rift Brute, Ancient Guardian (with Crystal Slam & Crystal Shockwave),
 * camp spawning/leashing/regen, single XP orb drops on death, and top-down animated sprites.
 */
window.BOK = window.BOK || {};

window.BOK.Monsters = (function () {
  var CONFIG = window.BOK.CONFIG;
  var Arena = window.BOK.Arena;

  var monsters = [];
  var xpOrbs = [];
  var chest = null;
  var spawnedOrbKeys = {};
  var nextOrbId = 1;
  var spriteCache = {};

  function loadSprites() {
    var types = CONFIG.MONSTER_TYPES || {};
    var keys = Object.keys(types);
    for (var i = 0; i < keys.length; i += 1) {
      (function (typeKey) {
        var def = types[typeKey];
        if (!def || !def.spritePath || spriteCache[typeKey]) return;
        var img = new Image();
        img.src = def.spritePath;
        spriteCache[typeKey] = img;
      })(keys[i]);
    }
  }

  loadSprites();

  function createMonsterInstance(camp, indexInCamp, indexGlobal) {
    var def = CONFIG.MONSTER_TYPES[camp.type];
    var offsetAngle = camp.count > 1 ? (indexInCamp / camp.count) * Math.PI * 2 : 0;
    var offsetDist = camp.count > 1 ? 36 : 0;
    var sx = camp.x + Math.cos(offsetAngle) * offsetDist;
    var sy = camp.y + Math.sin(offsetAngle) * offsetDist;

    return {
      id: 'mon_' + camp.id + '_' + indexInCamp + '_' + indexGlobal,
      type: camp.type,
      name: def.name,
      classification: def.classification,
      color: def.color,
      coreColor: def.coreColor,
      campId: camp.id,
      campX: sx,
      campY: sy,
      x: sx,
      y: sy,
      angle: Math.random() * Math.PI * 2,
      radius: def.radius,
      hp: def.maxHp,
      maxHp: def.maxHp,
      damage: def.damage,
      defense: def.defense,
      speed: def.speed,
      attackRange: def.attackRange,
      detectionRange: def.detectionRange,
      leashRange: def.leashRange,
      attackInterval: def.attackInterval,
      xpReward: def.xpReward,
      respawnSeconds: def.respawnSeconds,

      alive: true,
      state: 'idle', // 'idle' | 'chase' | 'return'
      targetId: null,
      attackCooldown: 0,
      slamCooldown: 0,
      shockwaveCooldown: 0,
      windupTimer: 0,
      windupMax: 0,
      pendingAttack: null, // 'melee' | 'slam' | 'shockwave'
      telegraphRadius: 0,
      telegraphAngle: 0,

      hitFlashTimer: 0,
      attackAnimTimer: 0,
      deathAnimTimer: 0,
      deathX: sx,
      deathY: sy,
      respawnTimer: 0,
      deathCount: 0,
      movePhase: Math.random() * Math.PI * 2,
      effects: [],
      shieldHp: 0,
      _appliedHitIds: {},
    };
  }

  function createChest() {
    var cfg = CONFIG.TREASURE_CHEST;
    return {
      id: 'central_treasure_chest',
      name: 'Treasure Chest',
      x: cfg.x,
      y: cfg.y,
      radius: cfg.radius,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      alive: true,
      respawnTimer: 0,
      hitFlashTimer: 0,
      deathAnimTimer: 0,
    };
  }

  function reset() {
    monsters = [];
    xpOrbs = [];
    spawnedOrbKeys = {};
    nextOrbId = 1;
    chest = createChest();

    var camps = CONFIG.MONSTER_CAMPS || [];
    var aliveCounts = { voidling: 0, rift_brute: 0, ancient_guardian: 0 };
    var idxGlobal = 0;

    for (var c = 0; c < camps.length; c += 1) {
      var camp = camps[c];
      var def = CONFIG.MONSTER_TYPES[camp.type];
      if (!def) continue;
      for (var k = 0; k < camp.count; k += 1) {
        if (aliveCounts[camp.type] >= def.maxAlive) break;
        monsters.push(createMonsterInstance(camp, k, idxGlobal++));
        aliveCounts[camp.type] += 1;
      }
    }
  }

  function setSyncedState(snapshot) {
    if (!snapshot) return;
    if (Array.isArray(snapshot.monsters)) {
      monsters = snapshot.monsters.map(function (m) {
        var def = CONFIG.MONSTER_TYPES[m.type] || CONFIG.MONSTER_TYPES.voidling;
        return Object.assign({}, m, {
          name: def.name,
          classification: def.classification,
          color: def.color,
          coreColor: def.coreColor,
          radius: def.radius,
          maxHp: def.maxHp,
          xpReward: def.xpReward,
          attackRange: def.attackRange,
          detectionRange: def.detectionRange,
          leashRange: def.leashRange,
          effects: Array.isArray(m.effects) ? m.effects : [],
          shieldHp: Number(m.shieldHp) || 0,
        });
      });
    }
    if (Array.isArray(snapshot.xpOrbs)) {
      xpOrbs = snapshot.xpOrbs;
    }
    if (snapshot.chest) {
      chest = snapshot.chest;
    }
  }

  function countAliveByType(type) {
    var count = 0;
    for (var i = 0; i < monsters.length; i += 1) {
      if (monsters[i].type === type && monsters[i].alive) count += 1;
    }
    return count;
  }

  function spawnXpOrb(x, y, xp, sourceKey) {
    if (sourceKey) {
      if (spawnedOrbKeys[sourceKey]) return null;
      spawnedOrbKeys[sourceKey] = true;
    }
    var orb = {
      id: 'orb_' + nextOrbId++,
      x: x,
      y: y,
      radius: 13,
      xp: xp,
      bobPhase: Math.random() * Math.PI * 2,
      life: 60,
    };
    xpOrbs.push(orb);
    return orb;
  }

  function findSafeCampRespawn(monster, fighters) {
    var baseX = monster.campX;
    var baseY = monster.campY;
    var clear = true;
    for (var i = 0; i < fighters.length; i += 1) {
      var f = fighters[i];
      if (!f.alive) continue;
      if (Math.hypot(f.x - baseX, f.y - baseY) < f.radius + monster.radius + 40) {
        clear = false;
        break;
      }
    }
    if (clear && !Arena.isPointBlocked(baseX, baseY, monster.radius)) {
      return { x: baseX, y: baseY };
    }

    for (var a = 0; a < 8; a += 1) {
      var ang = (a / 8) * Math.PI * 2;
      var cx = baseX + Math.cos(ang) * 58;
      var cy = baseY + Math.sin(ang) * 58;
      if (Arena.isPointBlocked(cx, cy, monster.radius)) continue;
      var blockedByPlayer = false;
      for (var j = 0; j < fighters.length; j += 1) {
        if (fighters[j].alive && Math.hypot(fighters[j].x - cx, fighters[j].y - cy) < 52) {
          blockedByPlayer = true;
          break;
        }
      }
      if (!blockedByPlayer) return { x: cx, y: cy };
    }
    return { x: baseX, y: baseY };
  }

  function applyMonsterDamage(monster, rawDamage, attacker, combatApi, options) {
    if (!monster || !monster.alive) return 0;
    var opts = options || {};
    var StatusEffects = window.BOK.StatusEffects;
    if (StatusEffects && StatusEffects.has(monster, 'immunity') && !opts.ignoreImmunity) {
      if (combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(monster.x, monster.y - 6, 'IMMUNE', '#c084fc');
      }
      return 0;
    }

    var attackerMods = attacker && StatusEffects ? StatusEffects.getModifiers(attacker) : null;
    var targetMods = StatusEffects ? StatusEffects.getModifiers(monster) : null;

    if (!opts.isDot && attackerMods && attackerMods.isBlind && Math.random() < attackerMods.blindMissChance * 0.45) {
      if (combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(monster.x, monster.y - 6, 'MISS', '#a855f7');
      }
      return 0;
    }

    var mult = attackerMods
      ? attackerMods.outgoingDamageMultiplier
      : (attacker && attacker.damageBuffTimer > 0 ? 1 + CONFIG.TREASURE_CHEST.damageBuffPct : 1);
    var hunterMult = attacker && attacker.combatStats ? 1 + (attacker.combatStats.monsterDmgPct || 0) : 1;
    var incomingMult = targetMods ? targetMods.incomingDamageMultiplier : 1;
    var bypassDef = Boolean(opts.ignoreDefense) || Boolean(targetMods && targetMods.isMarked);
    var effectiveDef = bypassDef ? 0 : Math.max(0, (monster.defense || 0) * (targetMods ? targetMods.defenseMultiplier : 1));
    var RageKit = window.BOK.RageKit;
    var scaledIncoming = rawDamage * mult * hunterMult * incomingMult;
    if (RageKit && !opts.isDot) {
      scaledIncoming = RageKit.applyOutgoingDamageMultiplier(scaledIncoming, attacker, opts);
    } else if (RageKit && opts.isDot) {
      scaledIncoming = RageKit.applyOutgoingDamageMultiplier(scaledIncoming, attacker, opts);
    }
    var dmg = Math.max(1, Math.round(scaledIncoming - effectiveDef));

    var hpDmg = dmg;
    var absorbedShield = 0;
    if (StatusEffects && monster.shieldHp > 0 && !opts.ignoreShield) {
      var res = StatusEffects.absorbDamage(monster, dmg);
      hpDmg = res.remainingDamage;
      absorbedShield = res.absorbed;
      if (absorbedShield > 0 && combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(monster.x, monster.y - 16, 'SHD -' + Math.round(absorbedShield), '#38bdf8');
      }
    }

    var removed = Math.min(monster.hp, hpDmg);
    monster.hp -= hpDmg;
    monster.hitFlashTimer = 0.14;

    if (window.BOK.AnimSystem) {
      var hitAng = attacker ? Math.atan2(monster.y - attacker.y, monster.x - attacker.x) : 0;
      window.BOK.AnimSystem.triggerHitReaction(monster, hitAng, opts.isDot ? 0.45 : 0.9);
    }
    if (window.BOK.ElementalVfx && !opts.isDot && hpDmg > 0) {
      window.BOK.ElementalVfx.emitImpact(monster.x, monster.y, monster.color || '#00e5ff', monster.type === 'ancient_guardian' ? 1.25 : 0.85, null);
    }

    if (attacker) {
      attacker.damageDealt += dmg;
      if (
        !opts.isDot &&
        attacker.alive &&
        attacker.hero &&
        attacker.hero.id === 'rage' &&
        attacker.divineBlessingTimer > 0 &&
        removed > 0
      ) {
        var blessingHeal = RageKit ? RageKit.computeDivineBlessingHeal(attacker, removed, true) : 0;
        if (blessingHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + blessingHeal);
          if (combatApi && combatApi.spawnFloatingText) {
            combatApi.spawnFloatingText(attacker.x, attacker.y - 12, '+' + blessingHeal + ' HP', '#f59e0b');
          }
        }
      }
      // Aggro monster onto attacker if idle or returning at camp within leash
      if (
        monster.state === 'idle' &&
        !attacker.isDummy &&
        Math.hypot(attacker.x - monster.campX, attacker.y - monster.campY) <= monster.leashRange
      ) {
        monster.state = 'chase';
        monster.targetId = attacker.id;
      }
    }

    if (hpDmg > 0 && combatApi && combatApi.spawnFloatingText) {
      combatApi.spawnFloatingText(
        monster.x,
        monster.y - 6,
        '-' + hpDmg,
        opts.dotColor || (attacker && attacker.isPlayer ? '#facc15' : monster.color)
      );
    }

    if (!opts.isDot && attacker && attacker.isPlayer && window.BOK.Audio) {
      window.BOK.Audio.playSfx('hit');
    }

    if (monster.hp <= 0) {
      monster.hp = 0;
      monster.alive = false;
      monster.deathCount += 1;
      monster.deathX = monster.x;
      monster.deathY = monster.y;
      monster.deathAnimTimer = 0.55;
      monster.respawnTimer = monster.respawnSeconds;
      monster.windupTimer = 0;
      monster.pendingAttack = null;
      monster.targetId = null;
      monster.state = 'idle';
      if (StatusEffects) StatusEffects.clearAll(monster);

      // Create EXACTLY ONE XP Orb at death position; do NOT grant XP directly!
      var sourceKey = 'mon_' + monster.id + '_' + monster.deathCount;
      spawnXpOrb(monster.x, monster.y, monster.xpReward, sourceKey);

      if (attacker && attacker.isPlayer && window.BOK.Progression) {
        window.BOK.Progression.recordEventProgress('monstersSlain', 1);
        if (monster.type === 'ancient_guardian') {
          window.BOK.Progression.recordEventProgress('bossSlain', 1);
        }
      }

      if (window.BOK.AnimSystem) {
        window.BOK.AnimSystem.triggerEventAnim(monster, 'death', 0.55);
      }
      if (window.BOK.ElementalVfx) {
        window.BOK.ElementalVfx.emitExplosion(monster.x, monster.y, monster.color || '#00e5ff', monster.type === 'ancient_guardian' ? 130 : 75, null);
      }

      if (combatApi && combatApi.pushEffect) {
        combatApi.pushEffect({
          type: 'ring',
          x: monster.x,
          y: monster.y,
          maxRadius: monster.radius * 2.4,
          color: monster.color,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    return removed + absorbedShield;
  }

  function applyChestDamage(rawDamage, attacker, combatApi, onChestBroken) {
    if (!chest || !chest.alive) return 0;
    var StatusEffects = window.BOK.StatusEffects;
    var RageKit = window.BOK.RageKit;
    var attackerMods = attacker && StatusEffects ? StatusEffects.getModifiers(attacker) : null;
    var mult = attackerMods
      ? attackerMods.outgoingDamageMultiplier
      : (attacker && attacker.damageBuffTimer > 0 ? 1 + CONFIG.TREASURE_CHEST.damageBuffPct : 1);
    var hunterMult = attacker && attacker.combatStats ? 1 + (attacker.combatStats.monsterDmgPct || 0) : 1;
    var scaledChest = rawDamage * mult * hunterMult;
    if (RageKit) {
      scaledChest = RageKit.applyOutgoingDamageMultiplier(scaledChest, attacker, {});
    }
    var dmg = Math.max(1, Math.round(scaledChest));
    var removed = Math.min(chest.hp, dmg);
    chest.hp -= dmg;
    chest.hitFlashTimer = 0.14;
    if (window.BOK.AnimSystem) {
      var cAng = attacker ? Math.atan2(chest.y - attacker.y, chest.x - attacker.x) : 0;
      window.BOK.AnimSystem.triggerHitReaction(chest, cAng, 0.8);
    }
    if (window.BOK.ElementalVfx && dmg > 0) {
      window.BOK.ElementalVfx.emitImpact(chest.x, chest.y, '#facc15', 1.0, null);
    }

    if (attacker) {
      attacker.damageDealt += dmg;
    }

    if (combatApi && combatApi.spawnFloatingText) {
      combatApi.spawnFloatingText(chest.x, chest.y - 10, '-' + dmg, '#facc15');
    }

    if (attacker && attacker.isPlayer && window.BOK.Audio) {
      window.BOK.Audio.playSfx('hit');
    }

    if (chest.hp <= 0) {
      chest.hp = 0;
      chest.alive = false;
      chest.deathAnimTimer = 0.7;
      chest.respawnTimer = CONFIG.TREASURE_CHEST.respawnSeconds;

      if (attacker && attacker.alive) {
        var cfg = CONFIG.TREASURE_CHEST;
        var farmMult = attacker.combatStats ? 1 + (attacker.combatStats.farmBonusPct || 0) : 1;
        var scaledXp = Math.round(cfg.xpReward * farmMult);
        var scaledCoins = Math.round(cfg.coinsReward * farmMult);
        if (combatApi && combatApi.grantXp) {
          combatApi.grantXp(attacker, scaledXp);
        }
        var heal = Math.round(attacker.maxHp * cfg.healPct);
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        if (attacker.hero.resourceType === 'energy') {
          attacker.energy = attacker.maxEnergy;
        } else if (attacker.hero.id === 'jonathan') {
          attacker.ammo = attacker.maxAmmo;
        }
        attacker.damageBuffTimer = cfg.damageBuffSeconds;
        if (StatusEffects) {
          StatusEffects.apply(attacker, 'damage_up', {
            duration: cfg.damageBuffSeconds,
            potency: cfg.damageBuffPct,
            sourceId: attacker.id,
          });
        }

        if (combatApi && combatApi.spawnFloatingText) {
          combatApi.spawnFloatingText(attacker.x, attacker.y - 18, '+' + scaledXp + ' XP · +20% DMG', '#facc15');
        }
        if (attacker.isPlayer) {
          if (window.BOK.Audio) window.BOK.Audio.playSfx('chest_break');
          if (window.BOK.Progression) window.BOK.Progression.recordEventProgress('chestsBroken', 1);
        }
        if (typeof onChestBroken === 'function') {
          onChestBroken(attacker, cfg, scaledCoins, scaledXp);
        }
      }

      if (window.BOK.ElementalVfx) {
        window.BOK.ElementalVfx.emitExplosion(chest.x, chest.y, '#facc15', 115, null);
      }

      if (combatApi && combatApi.pushEffect) {
        combatApi.pushEffect({
          type: 'emperor_burst',
          x: chest.x,
          y: chest.y,
          maxRadius: 115,
          color: '#facc15',
          life: 0.6,
          maxLife: 0.6,
        });
      }
    }

    return removed;
  }

  function findFighterById(fighters, id) {
    for (var i = 0; i < fighters.length; i += 1) {
      if (fighters[i].id === id) return fighters[i];
    }
    return null;
  }

  function executeMonsterAttack(m, fighters, onKill, settings, combatApi, mMods) {
    var outMult = mMods ? mMods.outgoingDamageMultiplier : 1;
    var blindMiss = mMods && mMods.isBlind && Math.random() < mMods.blindMissChance * 0.45;
    if (m.pendingAttack === 'shockwave') {
      m.shockwaveCooldown = 10;
      m.attackCooldown = Math.max(m.attackCooldown, 1.0);
      m.attackAnimTimer = 0.4;
      if (window.BOK.ElementalVfx) {
        window.BOK.ElementalVfx.emitElementalBurst('frost', m.x, m.y, 195, '#00e5ff', settings);
      }
      combatApi.pushEffect({
        type: 'crystal_pillar',
        x: m.x,
        y: m.y,
        maxRadius: 210,
        color: '#00e5ff',
        beam: true,
        life: 0.55,
        maxLife: 0.55,
      });
      combatApi.pushEffect({
        type: 'ring',
        x: m.x,
        y: m.y,
        maxRadius: 210,
        color: '#38bdf8',
        life: 0.45,
        maxLife: 0.45,
      });
      if (blindMiss) return;
      for (var i = 0; i < fighters.length; i += 1) {
        var f = fighters[i];
        if (!f.alive || f.isDummy) continue;
        if (Math.hypot(f.x - m.x, f.y - m.y) <= 210 + f.radius) {
          combatApi.applyDamage(null, f, 40 * outMult, 'Crystal Shockwave', fighters, onKill, settings, { heavyShake: true });
        }
      }
      return;
    }

    if (m.pendingAttack === 'slam') {
      m.slamCooldown = 6;
      m.attackCooldown = Math.max(m.attackCooldown, 1.0);
      m.attackAnimTimer = 0.35;
      if (window.BOK.ElementalVfx) {
        window.BOK.ElementalVfx.emitExplosion(m.x, m.y, '#00e5ff', 140, settings);
      }
      combatApi.pushEffect({
        type: 'crystal_pillar',
        x: m.x,
        y: m.y,
        maxRadius: 150,
        color: '#00e5ff',
        beam: false,
        life: 0.45,
        maxLife: 0.45,
      });
      if (blindMiss) return;
      for (var j = 0; j < fighters.length; j += 1) {
        var fs = fighters[j];
        if (!fs.alive || fs.isDummy) continue;
        if (Math.hypot(fs.x - m.x, fs.y - m.y) <= 150 + fs.radius) {
          combatApi.applyDamage(null, fs, 30 * outMult, 'Crystal Slam', fighters, onKill, settings, { heavyShake: true });
        }
      }
      return;
    }

    // Melee strike (Rift Brute cleave or Ancient Guardian swing)
    m.attackCooldown = m.attackInterval;
    m.attackAnimTimer = 0.32;
    combatApi.pushEffect({
      type: 'arc',
      x: m.x,
      y: m.y,
      angle: m.angle,
      arc: 1.65,
      radius: m.attackRange + 14,
      color: m.type === 'rift_brute' ? '#ec4899' : m.color,
      life: 0.24,
      maxLife: 0.24,
    });
    if (blindMiss) {
      combatApi.spawnFloatingText(m.x, m.y - 12, 'MISS', '#a855f7');
      return;
    }
    for (var k = 0; k < fighters.length; k += 1) {
      var target = fighters[k];
      if (!target.alive || target.isDummy) continue;
      if (Math.hypot(target.x - m.x, target.y - m.y) <= m.attackRange + target.radius + 8) {
        var angTo = Math.atan2(target.y - m.y, target.x - m.x);
        var diff = Math.atan2(Math.sin(angTo - m.angle), Math.cos(angTo - m.angle));
        if (Math.abs(diff) <= 1.05) {
          combatApi.applyDamage(null, target, m.damage * outMult, m.name, fighters, onKill, settings);
        }
      }
    }
  }

  function update(dt, fighters, onKill, settings, combatApi) {
    // 1. Update Treasure Chest respawn & animation
    if (chest) {
      if (chest.hitFlashTimer > 0) chest.hitFlashTimer = Math.max(0, chest.hitFlashTimer - dt);
      if (chest.deathAnimTimer > 0) chest.deathAnimTimer = Math.max(0, chest.deathAnimTimer - dt);
      if (window.BOK.AnimSystem) {
        window.BOK.AnimSystem.updateEntityAnimation(chest, dt, 0, 0);
      }
      if (!chest.alive) {
        chest.respawnTimer -= dt;
        if (chest.respawnTimer <= 0) {
          chest.alive = true;
          chest.hp = chest.maxHp;
          chest.respawnTimer = 0;
          combatApi.pushEffect({
            type: 'ring',
            x: chest.x,
            y: chest.y,
            maxRadius: 72,
            color: '#facc15',
            life: 0.45,
            maxLife: 0.45,
          });
        }
      }
    }

    // 2. Update Ground XP Orbs & Pickup
    for (var o = xpOrbs.length - 1; o >= 0; o -= 1) {
      var orb = xpOrbs[o];
      orb.bobPhase += dt * 4.2;
      orb.life -= dt;
      if (orb.life <= 0) {
        xpOrbs.splice(o, 1);
        continue;
      }

      var collector = null;
      for (var fi = 0; fi < fighters.length; fi += 1) {
        var fighter = fighters[fi];
        if (!fighter.alive || fighter.isDummy) continue;
        if (Math.hypot(fighter.x - orb.x, fighter.y - orb.y) <= fighter.radius + orb.radius + 14) {
          collector = fighter;
          break;
        }
      }

      if (collector) {
        var farmMult = collector.combatStats ? 1 + (collector.combatStats.farmBonusPct || 0) : 1;
        var reward = Math.round(orb.xp * farmMult);
        var ox = orb.x;
        var oy = orb.y;
        xpOrbs.splice(o, 1); // Remove BEFORE granting XP to prevent duplicate collection
        combatApi.grantXp(collector, reward);
        combatApi.spawnFloatingText(collector.x, collector.y - 14, '+' + reward + ' XP', '#38bdf8');
        if (window.BOK.ParticleEngine) {
          window.BOK.ParticleEngine.spawnBurst('sparks', ox, oy, 7, { speed: 155, color: '#38bdf8', radius: 2.8, life: 0.28 }, settings);
        }
        if (collector.isPlayer) {
          if (window.BOK.Audio) window.BOK.Audio.playSfx('orb_pickup');
          if (window.BOK.Progression) window.BOK.Progression.recordEventProgress('orbsCollected', 1);
        }
      }
    }

    // 3. Update Monsters (AI, Leash, Regen, Status Effects, Boss Telegraphs & Respawns)
    var StatusEffects = window.BOK.StatusEffects;
    var AnimSystem = window.BOK.AnimSystem;
    var stepDt = Math.max(0.001, dt || 0.016);
    for (var i = 0; i < monsters.length; i += 1) {
      var m = monsters[i];
      if (AnimSystem) {
        var mvx = typeof m._prevX === 'number' ? (m.x - m._prevX) / stepDt : 0;
        var mvy = typeof m._prevY === 'number' ? (m.y - m._prevY) / stepDt : 0;
        m._prevX = m.x;
        m._prevY = m.y;
        AnimSystem.updateEntityAnimation(m, dt, mvx, mvy);
      }
      if (m.deathAnimTimer > 0) m.deathAnimTimer = Math.max(0, m.deathAnimTimer - dt);

      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          var def = CONFIG.MONSTER_TYPES[m.type];
          if (def && countAliveByType(m.type) < def.maxAlive) {
            var sp = findSafeCampRespawn(m, fighters);
            m.x = sp.x;
            m.y = sp.y;
            m.hp = m.maxHp;
            m.alive = true;
            m.state = 'idle';
            m.targetId = null;
            m.windupTimer = 0;
            m.pendingAttack = null;
            m.attackCooldown = 0;
            m.slamCooldown = 0;
            m.shockwaveCooldown = 0;
            if (StatusEffects) StatusEffects.clearAll(m);
            combatApi.pushEffect({
              type: 'ring',
              x: m.x,
              y: m.y,
              maxRadius: m.radius * 2,
              color: m.color,
              life: 0.4,
              maxLife: 0.4,
            });
          } else {
            m.respawnTimer = 2.0;
          }
        }
        continue;
      }

      if (StatusEffects) {
        StatusEffects.update(m, dt, {
          onDotTick: function (mon, dotDmg, eff) {
            var dotAttacker = eff && eff.sourceId ? findFighterById(fighters, eff.sourceId) : null;
            var effId = eff ? eff.id : 'burn';
            var dotColor = effId === 'poison' ? '#22ff88' : effId === 'burn' ? '#f97316' : '#ef4444';
            applyMonsterDamage(mon, dotDmg, dotAttacker, combatApi, {
              isDot: true,
              ignoreDefense: effId === 'poison' || effId === 'bleed',
              ignoreImmunity: false,
              dotColor: dotColor,
            });
          },
          onHealTick: function (mon, healAmt) {
            if (!mon.alive || healAmt <= 0) return;
            var before = mon.hp;
            mon.hp = Math.min(mon.maxHp, mon.hp + healAmt);
            var gained = Math.round(mon.hp - before);
            if (gained > 0 && combatApi && combatApi.spawnFloatingText) {
              combatApi.spawnFloatingText(mon.x, mon.y - 16, '+' + gained, '#22ff88');
            }
          },
        });
        if (!m.alive) continue;
      }

      var mMods = StatusEffects ? StatusEffects.getModifiers(m) : null;

      if (m.hitFlashTimer > 0) m.hitFlashTimer = Math.max(0, m.hitFlashTimer - dt);
      if (m.attackAnimTimer > 0) m.attackAnimTimer = Math.max(0, m.attackAnimTimer - dt);
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.slamCooldown > 0) m.slamCooldown = Math.max(0, m.slamCooldown - dt);
      if (m.shockwaveCooldown > 0) m.shockwaveCooldown = Math.max(0, m.shockwaveCooldown - dt);

      // Freeze or Stun completely halts monster actions and movement
      if (mMods && (mMods.isFrozen || mMods.isStunned)) {
        continue;
      }

      var moveSpeed = mMods ? (mMods.canMove ? Math.max(0, m.speed * mMods.speedMultiplier) : 0) : m.speed;

      if (m.state === 'return') {
        m.targetId = null;
        m.windupTimer = 0;
        m.pendingAttack = null;
        var rdx = m.campX - m.x;
        var rdy = m.campY - m.y;
        var rdist = Math.hypot(rdx, rdy);
        if (rdist <= 12) {
          m.x = m.campX;
          m.y = m.campY;
          m.state = 'idle';
          m.attackCooldown = 0;
        } else if (moveSpeed > 0) {
          m.angle = Math.atan2(rdy, rdx);
          m.movePhase += dt * 7;
          var step = Math.min(rdist, moveSpeed * 1.25 * dt);
          m.x += (rdx / rdist) * step;
          m.y += (rdy / rdist) * step;
          Arena.resolveEntityCollision(m);
        }
        continue;
      }

      if (m.state === 'idle') {
        m.movePhase += dt * 2.5;
        if (m.hp < m.maxHp) {
          m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
        }
        // Detect nearest valid fighter within detection range
        var nearest = null;
        var nearestDist = m.detectionRange;
        for (var fIdx = 0; fIdx < fighters.length; fIdx += 1) {
          var cand = fighters[fIdx];
          if (!cand.alive || cand.isDummy || cand.spawnShieldTimer > 0) continue;
          var dCand = Math.hypot(cand.x - m.x, cand.y - m.y);
          if (dCand <= nearestDist) {
            nearestDist = dCand;
            nearest = cand;
          }
        }
        if (nearest) {
          m.state = 'chase';
          m.targetId = nearest.id;
        }
        continue;
      }

      // Active combat ('chase')
      var target = findFighterById(fighters, m.targetId);
      var distFromCamp = Math.hypot(m.x - m.campX, m.y - m.campY);
      var targetDistFromCamp = target ? Math.hypot(target.x - m.campX, target.y - m.campY) : Infinity;

      if (
        !target ||
        !target.alive ||
        target.isDummy ||
        target.spawnShieldTimer > 0 ||
        distFromCamp > m.leashRange ||
        targetDistFromCamp > m.leashRange
      ) {
        m.state = 'return';
        m.targetId = null;
        m.windupTimer = 0;
        m.pendingAttack = null;
        continue;
      }

      if (m.windupTimer > 0) {
        m.windupTimer -= dt;
        if (m.windupTimer <= 0) {
          m.windupTimer = 0;
          executeMonsterAttack(m, fighters, onKill, settings, combatApi, mMods);
          m.pendingAttack = null;
        }
        continue;
      }

      var dx = target.x - m.x;
      var dy = target.y - m.y;
      var distToTarget = Math.hypot(dx, dy);
      m.angle = Math.atan2(dy, dx);

      var canUseSkills = !mMods || mMods.canUseAbilities;
      if (m.type === 'ancient_guardian') {
        if (canUseSkills && m.shockwaveCooldown <= 0 && distToTarget <= 210) {
          m.pendingAttack = 'shockwave';
          m.windupMax = 1.2;
          m.windupTimer = 1.2;
          m.telegraphRadius = 210;
          continue;
        }
        if (canUseSkills && m.slamCooldown <= 0 && distToTarget <= 150) {
          m.pendingAttack = 'slam';
          m.windupMax = 0.8;
          m.windupTimer = 0.8;
          m.telegraphRadius = 150;
          continue;
        }
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.pendingAttack = 'melee';
          m.windupMax = 0.32;
          m.windupTimer = 0.32;
          m.telegraphRadius = m.attackRange;
          m.telegraphAngle = m.angle;
          continue;
        }
      } else if (m.type === 'rift_brute') {
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.pendingAttack = 'melee';
          m.windupMax = 0.45;
          m.windupTimer = 0.45;
          m.telegraphRadius = m.attackRange + 14;
          m.telegraphAngle = m.angle;
          continue;
        }
      } else {
        // Voidling instant lunge melee
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.attackCooldown = m.attackInterval;
          m.attackAnimTimer = 0.28;
          combatApi.pushEffect({
            type: 'arc',
            x: m.x,
            y: m.y,
            angle: m.angle,
            arc: 1.4,
            radius: m.attackRange + 8,
            color: '#22ff88',
            life: 0.18,
            maxLife: 0.18,
          });
          if (!(mMods && mMods.isBlind && Math.random() < mMods.blindMissChance * 0.45)) {
            var outM = mMods ? mMods.outgoingDamageMultiplier : 1;
            combatApi.applyDamage(null, target, m.damage * outM, m.name, fighters, onKill, settings);
          } else if (combatApi.spawnFloatingText) {
            combatApi.spawnFloatingText(m.x, m.y - 12, 'MISS', '#a855f7');
          }
          continue;
        }
      }

      if (distToTarget > m.attackRange * 0.78 && moveSpeed > 0) {
        m.movePhase += dt * 7;
        m.x += (dx / distToTarget) * moveSpeed * dt;
        m.y += (dy / distToTarget) * moveSpeed * dt;
        Arena.resolveEntityCollision(m);
      }
    }
  }

  function renderCampMarkers(ctx) {
    var camps = CONFIG.MONSTER_CAMPS || [];
    for (var i = 0; i < camps.length; i += 1) {
      var camp = camps[i];
      var def = CONFIG.MONSTER_TYPES[camp.type];
      if (!def) continue;
      ctx.save();
      ctx.translate(camp.x, camp.y);
      ctx.strokeStyle = def.color;
      ctx.globalAlpha = camp.type === 'ancient_guardian' ? 0.25 : 0.14;
      ctx.lineWidth = camp.type === 'ancient_guardian' ? 2.5 : 1.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, camp.type === 'ancient_guardian' ? 88 : camp.type === 'rift_brute' ? 54 : 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderXpOrbs(ctx, timeSec) {
    for (var i = 0; i < xpOrbs.length; i += 1) {
      var orb = xpOrbs[i];
      var bob = Math.sin(timeSec * 4.5 + (orb.bobPhase || 0)) * 3;
      ctx.save();
      ctx.translate(orb.x, orb.y + bob);
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 14;

      // Outer blue aura
      var grad = ctx.createRadialGradient(-3, -3, 2, 0, 0, orb.radius);
      grad.addColorStop(0, '#ecfeff');
      grad.addColorStop(0.45, '#38bdf8');
      grad.addColorStop(1, '#0284c7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#bae6fd';
      ctx.stroke();

      // Orbiting tiny diamond sparkles
      for (var s = 0; s < 2; s += 1) {
        var sa = timeSec * 3.4 + s * Math.PI;
        var sx = Math.cos(sa) * (orb.radius + 5);
        var sy = Math.sin(sa) * (orb.radius + 5);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }

      ctx.restore();
    }
  }

  function renderChest(ctx, timeSec) {
    if (!chest) return;
    if (!chest.alive) {
      if (chest.deathAnimTimer > 0) {
        var t = 1 - chest.deathAnimTimer / 0.7;
        ctx.save();
        ctx.translate(chest.x, chest.y);
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, chest.radius + t * 75, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    var pulse = 1 + Math.sin(timeSec * 3.2) * 0.04;
    ctx.save();
    ctx.translate(chest.x, chest.y);

    // Golden pedestal dashed ring
    ctx.beginPath();
    ctx.arc(0, 0, chest.radius + 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 16;

    // Top-down golden chest body
    var w = 44;
    var h = 34;
    ctx.fillStyle = chest.hitFlashTimer > 0 ? '#ffffff' : '#b45309';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeRect(-w / 2, -h / 2, w, h);

    // Gold bands & center lock
    ctx.fillStyle = chest.hitFlashTimer > 0 ? '#ffffff' : '#facc15';
    ctx.fillRect(-w / 2, -3, w, 6);
    ctx.fillRect(-13, -h / 2, 5, h);
    ctx.fillRect(8, -h / 2, 5, h);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();

    // Chest HP bar (with delayed damage trail)
    var barW = 68;
    var ratio = Math.max(0, Math.min(1, chest.hp / chest.maxHp));
    var cTrail = chest._anim && typeof chest._anim.displayHp === 'number' ? chest._anim.displayHp : chest.hp;
    var cTrailRatio = Math.max(ratio, Math.min(1, cTrail / chest.maxHp));
    ctx.fillStyle = 'rgba(5, 10, 24, 0.9)';
    ctx.fillRect(-barW / 2, -chest.radius - 16, barW, 7);
    if (cTrailRatio > ratio + 0.004) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-barW / 2, -chest.radius - 16, barW * cTrailRatio, 7);
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-barW / 2, -chest.radius - 16, barW * ratio, 7);

    ctx.font = '800 10px "Orbitron", "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('TREASURE CHEST', 0, -chest.radius - 23);
    ctx.restore();
  }

  function renderMonsterTelegraphs(ctx) {
    for (var i = 0; i < monsters.length; i += 1) {
      var m = monsters[i];
      if (!m.alive || m.windupTimer <= 0 || m.windupMax <= 0) continue;
      var progress = Math.max(0, Math.min(1, 1 - m.windupTimer / m.windupMax));

      ctx.save();
      ctx.translate(m.x, m.y);
      if (m.pendingAttack === 'slam' || m.pendingAttack === 'shockwave') {
        var r = m.telegraphRadius;
        ctx.fillStyle = m.pendingAttack === 'shockwave' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(0, 229, 255, 0.16)';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Filling inner ring showing exact impact moment
        ctx.beginPath();
        ctx.arc(0, 0, r * progress, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (m.pendingAttack === 'melee') {
        var mr = m.telegraphRadius || m.attackRange;
        var ang = m.telegraphAngle || m.angle;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, mr, ang - 0.85, ang + 0.85);
        ctx.closePath();
        ctx.fillStyle = m.type === 'rift_brute' ? 'rgba(236, 72, 153, 0.22)' : 'rgba(0, 229, 255, 0.2)';
        ctx.fill();
        ctx.strokeStyle = m.type === 'rift_brute' ? '#f472b6' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderSingleMonster(ctx, m, timeSec) {
    // Death shatter animation
    if (!m.alive) {
      if (m.deathAnimTimer > 0) {
        var dtProg = 1 - m.deathAnimTimer / 0.55;
        ctx.save();
        ctx.translate(m.deathX || m.x, m.deathY || m.y);
        ctx.globalAlpha = Math.max(0, 1 - dtProg);
        for (var p = 0; p < 6; p += 1) {
          var pa = (p / 6) * Math.PI * 2 + dtProg * 1.2;
          var px = Math.cos(pa) * (m.radius * 0.4 + dtProg * 34);
          var py = Math.sin(pa) * (m.radius * 0.4 + dtProg * 34);
          ctx.fillStyle = p % 2 === 0 ? m.color : '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 6 * (1 - dtProg)), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    var mAnim = m._anim;
    var mPose = mAnim && mAnim.pose;
    var lunge = m.attackAnimTimer > 0 ? Math.sin((m.attackAnimTimer / 0.32) * Math.PI) * 12 : 0;
    var bobScale = 1 + Math.sin(timeSec * 4 + (m.movePhase || 0)) * (m.state === 'chase' ? 0.05 : 0.03);
    var mStretchX = bobScale * (mPose ? mPose.stretchX : 1);
    var mStretchY = bobScale * (mPose ? mPose.stretchY : 1);
    var drawX = m.x + Math.cos(m.angle) * lunge + (mPose ? mPose.offsetX : 0);
    var drawY = m.y + Math.sin(m.angle) * lunge + (mPose ? mPose.offsetY : 0);

    ctx.save();
    ctx.translate(drawX, drawY);

    // Subtle ground glow shadow
    ctx.beginPath();
    ctx.arc(0, 0, m.radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = m.hitFlashTimer > 0 ? 'rgba(255,255,255,0.45)' : 'rgba(5, 10, 24, 0.55)';
    ctx.fill();

    // Sprite body rotated toward facing angle
    ctx.save();
    ctx.rotate(m.angle + Math.PI * 0.5);
    ctx.scale(mStretchX, mStretchY);

    var sprite = spriteCache[m.type];
    var drawSize = m.radius * 2.5;
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.shadowColor = m.color;
      ctx.shadowBlur = m.type === 'ancient_guardian' ? 16 : 9;
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();
    }

    // Damage white flash pulse
    if (m.hitFlashTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, m.radius * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fill();
    }
    ctx.restore();

    // Orbiting energy shards for Voidling & Boss core pulse
    if (m.type === 'voidling') {
      ctx.save();
      ctx.rotate(timeSec * 2.8 + (m.movePhase || 0));
      ctx.fillStyle = '#4ade80';
      for (var s = 0; s < 4; s += 1) {
        var sa = (s / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(sa) * (m.radius + 5) - 2, Math.sin(sa) * (m.radius + 5) - 2, 4, 4);
      }
      ctx.restore();
    }

    // Health bar & label above monster (with smooth delayed damage trail)
    var barW = m.type === 'ancient_guardian' ? 76 : m.type === 'rift_brute' ? 54 : 38;
    var barH = m.type === 'ancient_guardian' ? 7 : 5;
    var hpRatio = Math.max(0, Math.min(1, m.hp / m.maxHp));
    var mTrailHp = mAnim && typeof mAnim.displayHp === 'number' ? mAnim.displayHp : m.hp;
    var mTrailRatio = Math.max(hpRatio, Math.min(1, mTrailHp / m.maxHp));
    var topY = -m.radius - 15;

    ctx.fillStyle = 'rgba(5, 10, 24, 0.9)';
    ctx.fillRect(-barW / 2, topY, barW, barH);
    if (mTrailRatio > hpRatio + 0.004) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-barW / 2, topY, barW * mTrailRatio, barH);
    }
    ctx.fillStyle = m.type === 'voidling' ? '#ef4444' : m.type === 'rift_brute' ? '#ec4899' : '#00e5ff';
    ctx.fillRect(-barW / 2, topY, barW * hpRatio, barH);

    if (m.shieldHp > 0) {
      var shRatio = Math.min(1, m.shieldHp / Math.max(100, m.maxHp * 0.5));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-barW / 2, topY - 4, barW * shRatio, 2.5);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-barW / 2, topY, barW, barH);

    if (m.type === 'ancient_guardian' || m.type === 'rift_brute') {
      ctx.font = '800 9.5px "Orbitron", "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = m.type === 'ancient_guardian' ? '#67e8f9' : '#f0abfc';
      ctx.fillText(
        m.type === 'ancient_guardian' ? 'BOSS · ANCIENT GUARDIAN' : 'RIFT BRUTE',
        0,
        topY - 7
      );
    }

    if (window.BOK.EffectVisuals) {
      var overheadY = m.type === 'ancient_guardian' || m.type === 'rift_brute' ? topY - 26 : topY - 14;
      window.BOK.EffectVisuals.renderEntityEffects(ctx, m, overheadY);
    }

    ctx.restore();
  }

  function renderWorldEntities(ctx, camera, timeSec) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    renderCampMarkers(ctx);
    renderMonsterTelegraphs(ctx);
    renderXpOrbs(ctx, timeSec);
    renderChest(ctx, timeSec);
    for (var i = 0; i < monsters.length; i += 1) {
      renderSingleMonster(ctx, monsters[i], timeSec);
    }
    ctx.restore();
  }

  function isBossActiveNear(fighter) {
    if (!fighter || !fighter.alive) return false;
    for (var i = 0; i < monsters.length; i += 1) {
      var m = monsters[i];
      if (!m.alive || m.type !== 'ancient_guardian') continue;
      if (m.state === 'chase' && Math.hypot(m.x - fighter.x, m.y - fighter.y) <= 520) {
        return true;
      }
      if (Math.hypot(m.x - fighter.x, m.y - fighter.y) <= 320) {
        return true;
      }
    }
    return false;
  }

  return {
    reset: reset,
    setSyncedState: setSyncedState,
    update: update,
    spawnXpOrb: spawnXpOrb,
    applyMonsterDamage: applyMonsterDamage,
    applyChestDamage: applyChestDamage,
    renderWorldEntities: renderWorldEntities,
    isBossActiveNear: isBossActiveNear,
    getMonsters: function () {
      return monsters;
    },
    getXpOrbs: function () {
      return xpOrbs;
    },
    getChest: function () {
      return chest;
    },
  };
})();

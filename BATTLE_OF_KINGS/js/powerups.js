/**
 * BATTLE OF KINGS — Arena Power-Ups Manager
 * Handles spawning, safe positioning, pickup collision, effect/resource application,
 * multiplayer state syncing, and glowing neon pad rendering.
 */
window.BOK = window.BOK || {};

window.BOK.PowerUps = (function () {
  var CONFIG = window.BOK.CONFIG;
  var Arena = window.BOK.Arena;
  var StatusEffects = window.BOK.StatusEffects;

  var powerups = [];
  var spawnTimer = 3.0;
  var nextId = 1;

  function getCfg() {
    return CONFIG.POWERUPS || {
      maxActive: 6,
      initialCount: 3,
      spawnIntervalSec: 11,
      initialDelaySec: 3.0,
      pickupRadius: 34,
      lifetimeSec: 45,
      types: {},
    };
  }

  function reset() {
    var cfg = getCfg();
    powerups = [];
    spawnTimer = typeof cfg.initialDelaySec === 'number' ? cfg.initialDelaySec : 3.0;
    nextId = 1;
  }

  function findSafePowerupPoint() {
    var chest = CONFIG.TREASURE_CHEST || { x: 1100, y: 1100 };
    var camps = CONFIG.MONSTER_CAMPS || [];
    for (var attempt = 0; attempt < 40; attempt += 1) {
      var x = 150 + Math.random() * (CONFIG.ARENA_WIDTH - 300);
      var y = 150 + Math.random() * (CONFIG.ARENA_HEIGHT - 300);
      if (Arena && Arena.isPointBlocked(x, y, 42)) continue;
      if (Math.hypot(x - chest.x, y - chest.y) < 165) continue;

      var nearCamp = false;
      for (var c = 0; c < camps.length; c += 1) {
        if (Math.hypot(x - camps[c].x, y - camps[c].y) < 140) {
          nearCamp = true;
          break;
        }
      }
      if (nearCamp) continue;

      var nearExisting = false;
      for (var p = 0; p < powerups.length; p += 1) {
        if (Math.hypot(x - powerups[p].x, y - powerups[p].y) < 190) {
          nearExisting = true;
          break;
        }
      }
      if (nearExisting) continue;
      return { x: x, y: y };
    }
    return { x: 640 + Math.random() * 920, y: 640 + Math.random() * 920 };
  }

  function spawnSpecific(typeId, x, y) {
    var cfg = getCfg();
    var def = cfg.types && cfg.types[typeId];
    if (!def) return null;
    var pt =
      typeof x === 'number' && typeof y === 'number'
        ? { x: x, y: y }
        : findSafePowerupPoint();
    var item = {
      id: 'pu_' + nextId++,
      type: def.id,
      name: def.name,
      label: def.label,
      color: def.color,
      ringColor: def.ringColor || def.color,
      x: pt.x,
      y: pt.y,
      radius: 18,
      bobPhase: Math.random() * Math.PI * 2,
      life: cfg.lifetimeSec || 45,
    };
    powerups.push(item);
    return item;
  }

  function spawnRandomPowerup() {
    var cfg = getCfg();
    if (powerups.length >= (cfg.maxActive || 6)) return null;
    var keys = Object.keys(cfg.types || {});
    if (!keys.length) return null;
    var picked = keys[Math.floor(Math.random() * keys.length)];
    return spawnSpecific(picked);
  }

  function applyPowerupEffect(typeId, fighter, combatApi) {
    var cfg = getCfg();
    var def = cfg.types && cfg.types[typeId];
    if (!def || !fighter || !fighter.alive) return;

    if (typeId === 'health_orb') {
      var heal = Math.max(1, Math.round(fighter.maxHp * (def.healPct || 0.3)));
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + heal);
      if (combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(fighter.x, fighter.y - 16, '+' + heal + ' HP', def.color);
      }
    } else if (typeId === 'energy_orb') {
      var pct = def.energyPct || 0.4;
      if (fighter.hero && fighter.hero.resourceType === 'shadow') {
        var maxS = fighter.maxShadowEnergy || 100;
        fighter.shadowEnergy = Math.min(maxS, (fighter.shadowEnergy || 0) + Math.round(maxS * pct));
      } else if (fighter.hero && fighter.hero.resourceType === 'charge') {
        var maxC = fighter.maxElectricCharge || 100;
        fighter.electricCharge = Math.min(maxC, (fighter.electricCharge || 0) + Math.round(maxC * pct));
      } else if (fighter.hero && fighter.hero.resourceType === 'nature') {
        var maxN = fighter.maxNatureEnergy || 100;
        fighter.natureEnergy = Math.min(maxN, (fighter.natureEnergy || 0) + Math.round(maxN * pct));
      } else if (fighter.hero && fighter.hero.id === 'jonathan') {
        var ammoGain = Math.max(1, Math.round((fighter.maxAmmo || 12) * pct));
        fighter.ammo = Math.min(fighter.maxAmmo || 12, (fighter.ammo || 0) + ammoGain);
      } else {
        var maxE = fighter.maxEnergy || 100;
        fighter.energy = Math.min(maxE, (fighter.energy || 0) + Math.round(maxE * pct));
      }
      if (combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(fighter.x, fighter.y - 16, def.label, def.color);
      }
    } else if (def.effectId && StatusEffects) {
      StatusEffects.apply(fighter, def.effectId, {
        duration: def.duration,
        potency: def.potency,
        shieldAmount: def.shieldAmount,
        sourceId: fighter.id,
      });
      if (combatApi && combatApi.spawnFloatingText) {
        combatApi.spawnFloatingText(fighter.x, fighter.y - 16, def.label, def.color);
      }
    }

    if (combatApi && combatApi.pushEffect) {
      combatApi.pushEffect({
        type: 'ring',
        x: fighter.x,
        y: fighter.y,
        maxRadius: 56,
        color: def.color,
        life: 0.36,
        maxLife: 0.36,
      });
    }
    if (combatApi && combatApi.spawnSparkBurst) {
      combatApi.spawnSparkBurst(fighter.x, fighter.y, def.color, 9, 195);
    }
    if (fighter.isPlayer && window.BOK.Audio) {
      window.BOK.Audio.playSfx(typeId === 'invincibility' ? 'levelup' : 'orb_pickup');
    }
  }

  function update(dt, fighters, combatApi) {
    var cfg = getCfg();
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnTimer = cfg.spawnIntervalSec || 11;
      if (powerups.length === 0) {
        var initCount = Math.min(cfg.maxActive || 6, cfg.initialCount || 3);
        for (var k = 0; k < initCount; k += 1) {
          spawnRandomPowerup();
        }
      } else if (powerups.length < (cfg.maxActive || 6)) {
        spawnRandomPowerup();
      }
    }

    var pickupRad = cfg.pickupRadius || 34;
    for (var i = powerups.length - 1; i >= 0; i -= 1) {
      var p = powerups[i];
      p.bobPhase = (p.bobPhase || 0) + dt * 3.8;
      p.life -= dt;
      if (p.life <= 0) {
        powerups.splice(i, 1);
        continue;
      }

      var collector = null;
      for (var f = 0; f < fighters.length; f += 1) {
        var fighter = fighters[f];
        if (!fighter.alive || fighter.isDummy) continue;
        if (Math.hypot(fighter.x - p.x, fighter.y - p.y) <= fighter.radius + pickupRad * 0.55) {
          collector = fighter;
          break;
        }
      }

      if (collector) {
        powerups.splice(i, 1); // Remove immediately before granting so duplicate collection is impossible
        applyPowerupEffect(p.type, collector, combatApi);
      }
    }
  }

  function setSyncedPowerups(list) {
    var cfg = getCfg();
    var arr = Array.isArray(list) ? list : [];
    powerups = arr.map(function (item) {
      var def = (cfg.types && cfg.types[item.type]) || {};
      return {
        id: item.id,
        type: item.type,
        name: def.name || item.type,
        label: def.label || '',
        color: def.color || '#38bdf8',
        ringColor: def.ringColor || def.color || '#38bdf8',
        x: item.x,
        y: item.y,
        radius: 18,
        bobPhase: (item.x + item.y) * 0.01,
        life: item.life || 30,
      };
    });
  }

  function drawPowerupGlyph(ctx, typeId, color) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (typeId === 'health_orb') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -9, 6, 18);
      ctx.fillRect(-9, -3, 18, 6);
    } else if (typeId === 'energy_orb') {
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(-6, 1);
      ctx.lineTo(0, 1);
      ctx.lineTo(-3, 10);
      ctx.lineTo(7, -1);
      ctx.lineTo(1, -1);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (typeId === 'damage_boost') {
      ctx.rotate(-Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(2, -10);
      ctx.lineTo(2, 3);
      ctx.lineTo(-2, 3);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.fillRect(-5, 3, 10, 2.5);
      ctx.fillRect(-1.5, 5.5, 3, 4.5);
    } else if (typeId === 'shield_boost') {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, -6);
      ctx.lineTo(7, 3);
      ctx.lineTo(0, 10);
      ctx.lineTo(-7, 3);
      ctx.lineTo(-8, -6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.stroke();
    } else if (typeId === 'speed_boost') {
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.lineTo(4, 6);
      ctx.lineTo(9, 2);
      ctx.lineTo(5, -2);
      ctx.lineTo(1, -9);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-3, 1);
      ctx.lineTo(-8, 2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (typeId === 'invincibility') {
      ctx.beginPath();
      for (var s = 0; s < 10; s += 1) {
        var r = s % 2 === 0 ? 10 : 4.6;
        var a = (s / 10) * Math.PI * 2 - Math.PI / 2;
        if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
    ctx.restore();
  }

  function renderWorld(ctx, camera, timeSec) {
    if (!powerups.length) return;
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    for (var i = 0; i < powerups.length; i += 1) {
      var p = powerups[i];
      var bob = Math.sin(timeSec * 3.8 + (p.bobPhase || 0)) * 3.5;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Glowing neon ground pedestal ring
      ctx.beginPath();
      ctx.ellipse(0, 8, 24, 10, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7, 13, 32, 0.72)';
      ctx.fill();
      ctx.strokeStyle = p.ringColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.stroke();

      // Orbiting rotating ring segment
      ctx.save();
      ctx.translate(0, bob - 4);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 16, 40, 0.88)';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = p.color;
      ctx.stroke();

      drawPowerupGlyph(ctx, p.type, p.color);
      ctx.restore();

      // Crisp micro label beneath pedestal
      if (p.label) {
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.shadowBlur = 0;
        ctx.fillText(p.label, 0, 29);
      }

      ctx.restore();
    }
    ctx.restore();
  }

  return {
    reset: reset,
    update: update,
    spawnSpecific: spawnSpecific,
    spawnRandomPowerup: spawnRandomPowerup,
    applyPowerupEffect: applyPowerupEffect,
    setSyncedPowerups: setSyncedPowerups,
    renderWorld: renderWorld,
    getPowerups: function () {
      return powerups;
    },
  };
})();

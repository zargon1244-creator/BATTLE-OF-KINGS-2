/**
 * BATTLE OF KINGS — Pooled Particle Engine & Elemental VFX Suite
 * Supports 17 particle types with viewport culling, quality scaling, reducedVfx caps,
 * additive neon glow blending, and preset-aware elemental helpers.
 */
window.BOK = window.BOK || {};

(function () {
  var MAX_POOL = 620;
  var PARTICLE_TYPES = [
    'sparks',
    'fire',
    'smoke',
    'dust',
    'ash',
    'embers',
    'magic_orbs',
    'energy_streaks',
    'blood_hit',
    'debris',
    'ice_shards',
    'electric_arcs',
    'slash_trails',
    'shockwave_rings',
    'light_bursts',
    'leaf_petals',
    'shadow_wisps',
  ];

  var activeList = [];
  var freePool = [];
  var totalSpawned = 0;
  var lastRenderedCount = 0;
  var lastCulledCount = 0;

  for (var initI = 0; initI < MAX_POOL; initI += 1) {
    freePool.push({
      type: 'sparks',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      drag: 0.92,
      gravity: 0,
      radius: 3,
      endRadius: 0.5,
      color: '#ffffff',
      secondaryColor: '#00e5ff',
      alpha: 1,
      life: 0,
      maxLife: 0.4,
      rotation: 0,
      spin: 0,
      stretch: 1,
      additive: true,
      seed: 0,
    });
  }

  function getCfg(settings) {
    var VfxConfig = window.BOK.VfxConfig;
    if (VfxConfig && VfxConfig.getEffectiveConfig) {
      return VfxConfig.getEffectiveConfig(settings);
    }
    return {
      intensity: 1,
      trailScale: 1,
      glowScale: 1,
      smokeScale: 1,
      sparkScale: 1,
      fireScale: 1,
      explosionScale: 1,
      maxParticles: 450,
      burstMult: 1,
      palette: null,
      reducedVfx: Boolean(settings && settings.reducedVfx),
    };
  }

  function pickColor(baseColor, cfg, index) {
    if (cfg && Array.isArray(cfg.palette) && cfg.palette.length > 0) {
      return cfg.palette[Math.abs(index || 0) % cfg.palette.length];
    }
    return baseColor || '#00e5ff';
  }

  function acquireParticle(maxBudget) {
    if (activeList.length >= maxBudget) {
      if (activeList.length === 0) return null;
      var recycled = activeList.shift();
      return recycled;
    }
    if (freePool.length > 0) {
      return freePool.pop();
    }
    return {};
  }

  function spawnParticle(opts, settings) {
    var o = opts || {};
    var cfg = getCfg(settings);
    var p = acquireParticle(cfg.maxParticles);
    if (!p) return null;

    var type = PARTICLE_TYPES.indexOf(o.type) !== -1 ? o.type : 'sparks';
    p.type = type;
    p.x = Number(o.x) || 0;
    p.y = Number(o.y) || 0;
    p.vx = Number(o.vx) || 0;
    p.vy = Number(o.vy) || 0;
    p.drag = typeof o.drag === 'number' ? o.drag : type === 'smoke' || type === 'shadow_wisps' ? 0.88 : 0.93;
    p.gravity = typeof o.gravity === 'number'
      ? o.gravity
      : type === 'fire' || type === 'embers' || type === 'smoke'
      ? -45
      : type === 'ash' || type === 'leaf_petals'
      ? 14
      : type === 'debris' || type === 'blood_hit'
      ? 95
      : 0;
    p.radius = Math.max(0.8, Number(o.radius) || (type === 'smoke' ? 8 : type === 'shockwave_rings' ? 14 : 3.2));
    p.endRadius = typeof o.endRadius === 'number'
      ? o.endRadius
      : type === 'smoke' || type === 'shockwave_rings' || type === 'light_bursts'
      ? p.radius * 2.4
      : p.radius * 0.2;
    p.color = pickColor(o.color || '#00e5ff', cfg, totalSpawned);
    p.secondaryColor = o.secondaryColor || '#ffffff';
    p.alpha = typeof o.alpha === 'number' ? o.alpha : type === 'smoke' || type === 'dust' ? 0.52 : 0.95;
    p.maxLife = Math.max(0.06, Number(o.life) || (type === 'smoke' ? 0.65 : type === 'shockwave_rings' ? 0.34 : 0.38));
    p.life = p.maxLife;
    p.rotation = typeof o.rotation === 'number' ? o.rotation : Math.atan2(p.vy, p.vx);
    p.spin = typeof o.spin === 'number' ? o.spin : type === 'debris' || type === 'leaf_petals' || type === 'ice_shards' ? (Math.random() - 0.5) * 9 : 0;
    p.stretch = typeof o.stretch === 'number' ? o.stretch : 1;
    p.additive = typeof o.additive === 'boolean' ? o.additive : type !== 'smoke' && type !== 'ash' && type !== 'blood_hit' && type !== 'debris';
    p.seed = Math.random() * 100;

    activeList.push(p);
    totalSpawned += 1;
    return p;
  }

  function spawnBurst(type, x, y, count, opts, settings) {
    var o = opts || {};
    var cfg = getCfg(settings);
    var scale = cfg.burstMult;
    if (type === 'smoke' || type === 'ash' || type === 'dust') scale *= cfg.smokeScale;
    else if (type === 'fire' || type === 'embers') scale *= cfg.fireScale;
    else scale *= cfg.sparkScale;

    var finalCount = Math.max(1, Math.min(48, Math.round((count || 6) * Math.max(0.25, scale))));
    var baseSpeed = typeof o.speed === 'number' ? o.speed : 155;
    var baseAngle = typeof o.angle === 'number' ? o.angle : 0;
    var spread = typeof o.spread === 'number' ? o.spread : Math.PI * 2;

    for (var i = 0; i < finalCount; i += 1) {
      var a = spread >= Math.PI * 1.99
        ? (i / finalCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
        : baseAngle + (Math.random() - 0.5) * spread;
      var spd = baseSpeed * (0.45 + Math.random() * 0.85);
      spawnParticle(
        {
          type: type,
          x: x + (Math.random() - 0.5) * (o.jitter || 6),
          y: y + (Math.random() - 0.5) * (o.jitter || 6),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: (o.radius || (type === 'smoke' ? 7 : 3)) * (0.8 + Math.random() * 0.45),
          endRadius: o.endRadius,
          color: o.color,
          secondaryColor: o.secondaryColor,
          life: (o.life || 0.36) * (0.75 + Math.random() * 0.45),
          alpha: o.alpha,
          gravity: o.gravity,
          drag: o.drag,
          stretch: o.stretch,
        },
        settings
      );
    }
  }

  function update(dt) {
    var stepDt = Math.max(0, Math.min(0.08, dt || 0.016));
    for (var i = activeList.length - 1; i >= 0; i -= 1) {
      var p = activeList[i];
      p.life -= stepDt;
      if (p.life <= 0) {
        activeList.splice(i, 1);
        if (freePool.length < MAX_POOL) freePool.push(p);
        continue;
      }
      var dragPow = Math.pow(p.drag, stepDt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * stepDt;
      if (p.type === 'leaf_petals' || p.type === 'ash' || p.type === 'shadow_wisps') {
        p.x += Math.sin((p.maxLife - p.life) * 7 + p.seed) * 24 * stepDt;
      }
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      p.rotation += p.spin * stepDt;
    }
  }

  function render(ctx, camera, viewW, viewH, settings) {
    lastRenderedCount = 0;
    lastCulledCount = 0;
    if (!ctx || activeList.length === 0) return;

    var cfg = getCfg(settings);
    var camX = camera && typeof camera.x === 'number' ? camera.x : 0;
    var camY = camera && typeof camera.y === 'number' ? camera.y : 0;
    var hasBounds = typeof viewW === 'number' && typeof viewH === 'number' && viewW > 0 && viewH > 0;
    var margin = 72;

    ctx.save();
    ctx.translate(-camX, -camY);

    for (var i = 0; i < activeList.length; i += 1) {
      var p = activeList[i];
      if (hasBounds) {
        if (
          p.x < camX - margin ||
          p.x > camX + viewW + margin ||
          p.y < camY - margin ||
          p.y > camY + viewH + margin
        ) {
          lastCulledCount += 1;
          continue;
        }
      }

      lastRenderedCount += 1;
      var t = Math.max(0, Math.min(1, 1 - p.life / (p.maxLife || 0.4)));
      var curR = Math.max(0.4, p.radius + (p.endRadius - p.radius) * t);
      var alpha = Math.max(0, p.alpha * (1 - t));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';
      if (cfg.glowScale > 0.35 && p.additive) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = Math.min(14, (curR * 1.8) * cfg.glowScale);
      }

      if (p.type === 'sparks' || p.type === 'energy_streaks' || p.type === 'slash_trails') {
        var ang = Math.atan2(p.vy, p.vx);
        var spd = Math.hypot(p.vx, p.vy);
        var len = Math.max(curR * 2, Math.min(28, spd * 0.055 * cfg.trailScale * p.stretch));
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, curR * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(len * 0.35, 0);
        ctx.stroke();
        if (p.type === 'energy_streaks') {
          ctx.strokeStyle = p.secondaryColor || '#ffffff';
          ctx.lineWidth = Math.max(0.8, curR * 0.4);
          ctx.stroke();
        }
      } else if (p.type === 'shockwave_rings') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, 3.2 * (1 - t));
        ctx.stroke();
      } else if (p.type === 'light_bursts') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        for (var lb = 0; lb < 4; lb += 1) {
          var la = (lb / 4) * Math.PI * 2;
          ctx.lineTo(Math.cos(la) * curR * 1.8, Math.sin(la) * curR * 1.8);
          ctx.lineTo(Math.cos(la + Math.PI / 4) * curR * 0.45, Math.sin(la + Math.PI / 4) * curR * 0.45);
        }
        ctx.closePath();
        ctx.fill();
      } else if (p.type === 'ice_shards' || p.type === 'debris') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(curR * 1.4, 0);
        ctx.lineTo(0, -curR * 0.65);
        ctx.lineTo(-curR * 1.1, 0);
        ctx.lineTo(0, curR * 0.65);
        ctx.closePath();
        ctx.fill();
      } else if (p.type === 'electric_arcs') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        var jLen = curR * 4.2;
        var zig = ((p.seed * 17) % 2 > 1 ? 1 : -1) * curR * 1.3;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-jLen * 0.5, 0);
        ctx.lineTo(-jLen * 0.1, zig);
        ctx.lineTo(jLen * 0.15, -zig);
        ctx.lineTo(jLen * 0.5, 0);
        ctx.stroke();
      } else if (p.type === 'leaf_petals') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, curR * 1.5, curR * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // fire, smoke, dust, ash, embers, magic_orbs, blood_hit, shadow_wisps
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, curR, 0, Math.PI * 2);
        ctx.fill();
        if (p.type === 'fire' || p.type === 'magic_orbs' || p.type === 'embers') {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = alpha * 0.55;
          ctx.beginPath();
          ctx.arc(p.x, p.y, curR * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function clear() {
    while (activeList.length > 0) {
      var p = activeList.pop();
      if (freePool.length < MAX_POOL) freePool.push(p);
    }
    lastRenderedCount = 0;
    lastCulledCount = 0;
  }

  function getStats() {
    return {
      active: activeList.length,
      pooled: freePool.length,
      maxPool: MAX_POOL,
      totalSpawned: totalSpawned,
      lastRendered: lastRenderedCount,
      lastCulled: lastCulledCount,
    };
  }

  var ParticleEngine = {
    PARTICLE_TYPES: PARTICLE_TYPES,
    spawnParticle: spawnParticle,
    spawnBurst: spawnBurst,
    update: update,
    render: render,
    clear: clear,
    getStats: getStats,
  };

  // High-level elemental & skill choreography helpers
  var ElementalVfx = {
    emitImpact: function (x, y, color, intensity, settings, opts) {
      var o = opts || {};
      var cfg = getCfg(settings);
      var mult = Math.max(0.4, intensity || 1);
      ParticleEngine.spawnBurst(
        'sparks',
        x,
        y,
        Math.round(6 * mult),
        { speed: 210 * mult, color: color || '#ffffff', radius: 3.1, life: 0.28 },
        settings
      );
      ParticleEngine.spawnBurst(
        o.isCrit || o.heavy ? 'blood_hit' : 'energy_streaks',
        x,
        y,
        Math.round(4 * mult),
        { speed: 170 * mult, color: color || '#ff2e93', radius: 2.6, life: 0.25 },
        settings
      );
      ParticleEngine.spawnParticle(
        {
          type: 'light_bursts',
          x: x,
          y: y,
          radius: 7 * mult * cfg.glowScale,
          endRadius: 1.5,
          color: '#ffffff',
          life: 0.16,
        },
        settings
      );
      if (o.heavy) {
        ParticleEngine.spawnParticle(
          {
            type: 'shockwave_rings',
            x: x,
            y: y,
            radius: 10,
            endRadius: 42 * cfg.explosionScale,
            color: color || '#ffffff',
            life: 0.26,
          },
          settings
        );
      }
    },

    emitExplosion: function (x, y, color, radius, settings, opts) {
      var o = opts || {};
      var cfg = getCfg(settings);
      var r = Math.max(30, (radius || 90) * cfg.explosionScale);
      ParticleEngine.spawnBurst(
        'fire',
        x,
        y,
        10,
        { speed: r * 1.45, color: color || '#f97316', radius: 7.5, life: 0.42 },
        settings
      );
      ParticleEngine.spawnBurst(
        'smoke',
        x,
        y,
        7,
        { speed: r * 0.85, color: '#334155', radius: 9, life: 0.68 },
        settings
      );
      ParticleEngine.spawnBurst(
        'embers',
        x,
        y,
        10,
        { speed: r * 2.1, color: '#fde047', radius: 2.6, life: 0.56 },
        settings
      );
      ParticleEngine.spawnBurst(
        'debris',
        x,
        y,
        6,
        { speed: r * 1.8, color: color || '#f59e0b', radius: 3.4, life: 0.48 },
        settings
      );
      ParticleEngine.spawnParticle(
        {
          type: 'shockwave_rings',
          x: x,
          y: y,
          radius: 12,
          endRadius: r * 1.05,
          color: o.ringColor || color || '#f59e0b',
          life: 0.34,
        },
        settings
      );
      ParticleEngine.spawnParticle(
        {
          type: 'light_bursts',
          x: x,
          y: y,
          radius: Math.min(26, r * 0.28),
          endRadius: 2,
          color: '#ffffff',
          life: 0.22,
        },
        settings
      );
    },

    emitElementalBurst: function (element, x, y, radius, color, settings) {
      var el = element || 'holy';
      var r = radius || 80;
      if (el === 'frost') {
        ParticleEngine.spawnBurst('ice_shards', x, y, 10, { speed: r * 2.0, color: color || '#7dd3fc', radius: 4, life: 0.42 }, settings);
        ParticleEngine.spawnBurst('smoke', x, y, 5, { speed: r * 0.9, color: '#bae6fd', radius: 8, life: 0.55, alpha: 0.35 }, settings);
      } else if (el === 'lightning') {
        ParticleEngine.spawnBurst('electric_arcs', x, y, 9, { speed: r * 2.2, color: color || '#fde047', radius: 3.5, life: 0.26 }, settings);
        ParticleEngine.spawnBurst('sparks', x, y, 9, { speed: r * 2.5, color: '#ffffff', radius: 2.5, life: 0.3 }, settings);
      } else if (el === 'shadow') {
        ParticleEngine.spawnBurst('shadow_wisps', x, y, 9, { speed: r * 1.3, color: color || '#a855f7', radius: 7, life: 0.55 }, settings);
        ParticleEngine.spawnBurst('magic_orbs', x, y, 6, { speed: r * 1.6, color: '#c084fc', radius: 3.8, life: 0.44 }, settings);
      } else if (el === 'nature') {
        ParticleEngine.spawnBurst('leaf_petals', x, y, 10, { speed: r * 1.5, color: color || '#22ff88', radius: 4.2, life: 0.62 }, settings);
        ParticleEngine.spawnBurst('magic_orbs', x, y, 5, { speed: r * 1.2, color: '#86efac', radius: 3.2, life: 0.44 }, settings);
      } else if (el === 'fire') {
        this.emitExplosion(x, y, color || '#f97316', r, settings);
      } else {
        ParticleEngine.spawnBurst('light_bursts', x, y, 7, { speed: r * 1.5, color: color || '#fbbf24', radius: 5.5, life: 0.34 }, settings);
        ParticleEngine.spawnBurst('embers', x, y, 8, { speed: r * 1.9, color: '#fef08a', radius: 2.8, life: 0.46 }, settings);
      }
      ParticleEngine.spawnParticle(
        { type: 'shockwave_rings', x: x, y: y, radius: 10, endRadius: r, color: color || '#00e5ff', life: 0.3 },
        settings
      );
    },

    emitDashTrail: function (x, y, angle, color, settings) {
      ParticleEngine.spawnBurst(
        'energy_streaks',
        x,
        y,
        5,
        { angle: angle + Math.PI, spread: 0.65, speed: 190, color: color || '#00e5ff', radius: 3, life: 0.24 },
        settings
      );
      ParticleEngine.spawnBurst(
        'dust',
        x,
        y,
        4,
        { angle: angle + Math.PI, spread: 0.9, speed: 95, color: '#94a3b8', radius: 4.5, life: 0.34 },
        settings
      );
    },

    emitHeroSkillVfx: function (heroId, slotKey, x, y, angle, color, settings) {
      var elementMap = {
        sovereign: 'holy',
        beta: slotKey === 'E' || slotKey === 'Q' ? 'fire' : 'shadow',
        xeno: 'shadow',
        jonathan: 'fire',
        phantom: 'shadow',
        volt: 'lightning',
        glacius: 'frost',
        dreadroot: 'nature',
        rage: 'holy',
      };
      var el = elementMap[heroId] || 'holy';
      if (slotKey === 'attack') {
        ParticleEngine.spawnBurst(
          el === 'frost' ? 'ice_shards' : el === 'lightning' ? 'electric_arcs' : el === 'nature' ? 'leaf_petals' : 'slash_trails',
          x + Math.cos(angle) * 26,
          y + Math.sin(angle) * 26,
          4,
          { angle: angle, spread: 0.95, speed: 155, color: color || '#00e5ff', radius: 2.8, life: 0.22 },
          settings
        );
        return;
      }
      if (slotKey === 'Space') {
        this.emitElementalBurst(el, x, y, 115, color, settings);
        this.emitExplosion(x, y, color, 88, settings);
      } else {
        this.emitElementalBurst(el, x + Math.cos(angle) * 24, y + Math.sin(angle) * 24, 65, color, settings);
      }
    },
  };

  window.BOK.ParticleEngine = ParticleEngine;
  window.BOK.ElementalVfx = ElementalVfx;
})();

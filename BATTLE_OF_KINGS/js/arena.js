/**
 * BATTLE OF KINGS — Arena Map (2,200 x 2,200)
 * Features blocking Trees, Rocks, and Ruins plus floor crown emblem.
 */
window.BOK = window.BOK || {};

window.BOK.Arena = (function () {
  var CONFIG = window.BOK.CONFIG;

  // Ruins (rectangular stone/neon walls), Rocks (circular boulders), Trees (neon canopy trunks)
  var obstacles = [
    // Ruins (purple-outlined blocks)
    { kind: 'ruin', shape: 'rect', x: 600, y: 600, w: 160, h: 90, color: '#8b5cf6' },
    { kind: 'ruin', shape: 'rect', x: 1440, y: 600, w: 160, h: 90, color: '#8b5cf6' },
    { kind: 'ruin', shape: 'rect', x: 600, y: 1510, w: 160, h: 90, color: '#8b5cf6' },
    { kind: 'ruin', shape: 'rect', x: 1440, y: 1510, w: 160, h: 90, color: '#8b5cf6' },
    { kind: 'ruin', shape: 'rect', x: 1010, y: 270, w: 180, h: 76, color: '#8b5cf6' },
    { kind: 'ruin', shape: 'rect', x: 1010, y: 1854, w: 180, h: 76, color: '#8b5cf6' },

    // Rocks (cyan-outlined geometric boulders)
    { kind: 'rock', shape: 'circle', x: 310, y: 1100, r: 54, color: '#00e5ff' },
    { kind: 'rock', shape: 'circle', x: 1890, y: 1100, r: 54, color: '#00e5ff' },
    { kind: 'rock', shape: 'circle', x: 890, y: 890, r: 42, color: '#00e5ff' },
    { kind: 'rock', shape: 'circle', x: 1310, y: 890, r: 42, color: '#00e5ff' },
    { kind: 'rock', shape: 'circle', x: 890, y: 1310, r: 42, color: '#00e5ff' },
    { kind: 'rock', shape: 'circle', x: 1310, y: 1310, r: 42, color: '#00e5ff' },

    // Trees (neon green canopy obstacles)
    { kind: 'tree', shape: 'circle', x: 380, y: 380, r: 46, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 1820, y: 380, r: 46, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 380, y: 1820, r: 46, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 1820, y: 1820, r: 46, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 470, y: 820, r: 38, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 1730, y: 820, r: 38, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 470, y: 1380, r: 38, color: '#22ff88' },
    { kind: 'tree', shape: 'circle', x: 1730, y: 1380, r: 38, color: '#22ff88' },
  ];

  function isPointBlocked(x, y, margin) {
    var pad = margin || 0;
    if (
      x < pad ||
      y < pad ||
      x > CONFIG.ARENA_WIDTH - pad ||
      y > CONFIG.ARENA_HEIGHT - pad
    ) {
      return true;
    }
    for (var i = 0; i < obstacles.length; i += 1) {
      var ob = obstacles[i];
      if (ob.shape === 'rect') {
        if (
          x > ob.x - pad &&
          x < ob.x + ob.w + pad &&
          y > ob.y - pad &&
          y < ob.y + ob.h + pad
        ) {
          return true;
        }
      } else {
        if (Math.hypot(x - ob.x, y - ob.y) < ob.r + pad) {
          return true;
        }
      }
    }
    return false;
  }

  function resolveEntityCollision(entity) {
    var r = entity.radius;
    if (entity.x < r) entity.x = r;
    if (entity.y < r) entity.y = r;
    if (entity.x > CONFIG.ARENA_WIDTH - r) entity.x = CONFIG.ARENA_WIDTH - r;
    if (entity.y > CONFIG.ARENA_HEIGHT - r) entity.y = CONFIG.ARENA_HEIGHT - r;

    for (var i = 0; i < obstacles.length; i += 1) {
      var ob = obstacles[i];
      if (ob.shape === 'rect') {
        var closestX = Math.max(ob.x, Math.min(entity.x, ob.x + ob.w));
        var closestY = Math.max(ob.y, Math.min(entity.y, ob.y + ob.h));
        var dx = entity.x - closestX;
        var dy = entity.y - closestY;
        var distSq = dx * dx + dy * dy;

        if (distSq < r * r) {
          var dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            var overlap = r - dist;
            entity.x += (dx / dist) * overlap;
            entity.y += (dy / dist) * overlap;
          } else {
            var leftPen = entity.x - ob.x;
            var rightPen = ob.x + ob.w - entity.x;
            var topPen = entity.y - ob.y;
            var bottomPen = ob.y + ob.h - entity.y;
            var minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) entity.x = ob.x - r;
            else if (minPen === rightPen) entity.x = ob.x + ob.w + r;
            else if (minPen === topPen) entity.y = ob.y - r;
            else entity.y = ob.y + ob.h + r;
          }
        }
      } else {
        var cdx = entity.x - ob.x;
        var cdy = entity.y - ob.y;
        var cdist = Math.hypot(cdx, cdy);
        var minDist = ob.r + r;
        if (cdist < minDist) {
          if (cdist > 0.0001) {
            var push = minDist - cdist;
            entity.x += (cdx / cdist) * push;
            entity.y += (cdy / cdist) * push;
          } else {
            entity.x += minDist;
          }
        }
      }
    }
  }

  function findSafeSpawn(fighters) {
    var bestX = 1100;
    var bestY = 210;
    var bestMinDist = -1;
    var camps = CONFIG.MONSTER_CAMPS || [];
    var chest = CONFIG.TREASURE_CHEST;

    for (var attempt = 0; attempt < 40; attempt += 1) {
      var x = 140 + Math.random() * (CONFIG.ARENA_WIDTH - 280);
      var y = 140 + Math.random() * (CONFIG.ARENA_HEIGHT - 280);
      if (isPointBlocked(x, y, 42)) continue;
      if (chest && Math.hypot(x - chest.x, y - chest.y) < 185) continue;

      var nearCamp = false;
      for (var c = 0; c < camps.length; c += 1) {
        if (Math.hypot(x - camps[c].x, y - camps[c].y) < 175) {
          nearCamp = true;
          break;
        }
      }
      if (nearCamp) continue;

      var minDist = Infinity;
      for (var i = 0; i < fighters.length; i += 1) {
        var f = fighters[i];
        if (!f.alive) continue;
        var d = Math.hypot(f.x - x, f.y - y);
        if (d < minDist) minDist = d;
      }

      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestX = x;
        bestY = y;
      }
    }
    return { x: bestX, y: bestY };
  }

  var ambientParticles = [];
  var ambientPoolReady = false;

  function ensureAmbientPool() {
    if (ambientPoolReady) return;
    ambientPoolReady = true;
    for (var i = 0; i < 80; i += 1) {
      ambientParticles.push({
        x: Math.random() * CONFIG.ARENA_WIDTH,
        y: Math.random() * CONFIG.ARENA_HEIGHT,
        vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 14,
        size: 1.4 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function getTheme(settings) {
    var themes = CONFIG.ARENA_THEMES || {};
    var key = (settings && settings.arenaTheme) || 'neon_citadel';
    return themes[key] || themes.neon_citadel || {
      id: 'neon_citadel',
      bg: CONFIG.COLORS.BACKGROUND,
      bgRadial: 'rgba(14, 34, 82, 0.3)',
      grid: CONFIG.COLORS.GRID,
      subGrid: 'rgba(56, 114, 210, 0.05)',
      border: CONFIG.COLORS.BORDER,
      accent: CONFIG.COLORS.CYAN,
      ring: 'rgba(59, 130, 246, 0.45)',
      ruinFill: '#0f1234',
      ruinStroke: '#8b5cf6',
      rockFill: '#0b1830',
      rockStroke: '#00e5ff',
      treeFill: 'rgba(16, 185, 129, 0.16)',
      treeStroke: '#22ff88',
      particleColor: '#38bdf8',
    };
  }

  function updateAmbient(dt, settings) {
    ensureAmbientPool();
    var preset = (CONFIG.QUALITY_PRESETS && CONFIG.QUALITY_PRESETS[(settings && settings.quality) || 'high']) || { ambientCount: 50 };
    var count = settings && settings.reducedVfx ? Math.min(12, preset.ambientCount) : preset.ambientCount;
    for (var i = 0; i < count; i += 1) {
      var p = ambientParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.phase += dt * 1.8;
      if (p.y < 0) p.y += CONFIG.ARENA_HEIGHT;
      if (p.y > CONFIG.ARENA_HEIGHT) p.y -= CONFIG.ARENA_HEIGHT;
      if (p.x < 0) p.x += CONFIG.ARENA_WIDTH;
      if (p.x > CONFIG.ARENA_WIDTH) p.x -= CONFIG.ARENA_WIDTH;
    }
  }

  function render(ctx, camera, viewW, viewH, timeSec, settings, activeEvent) {
    var theme = getTheme(settings);
    var preset = (CONFIG.QUALITY_PRESETS && CONFIG.QUALITY_PRESETS[(settings && settings.quality) || 'high']) || {
      ambientCount: 60,
      lighting: true,
    };
    var vfxCfg = window.BOK.VfxConfig ? window.BOK.VfxConfig.getEffectiveConfig(settings) : null;
    var lightingPulse = vfxCfg ? vfxCfg.lightingPulse : 1.0;
    var allowLighting = (!settings || settings.arenaLighting !== false) && !(settings && settings.reducedVfx) && preset.lighting;

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    if (allowLighting) {
      var bgGrad = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * 0.1,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.78
      );
      bgGrad.addColorStop(0, theme.bgRadial);
      bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Arena grid lines (+ subtle subgrid on high/medium)
    var grid = CONFIG.GRID_SIZE;
    var startX = Math.max(0, Math.floor(camera.x / grid) * grid);
    var endX = Math.min(CONFIG.ARENA_WIDTH, camera.x + viewW + grid);
    var startY = Math.max(0, Math.floor(camera.y / grid) * grid);
    var endY = Math.min(CONFIG.ARENA_HEIGHT, camera.y + viewH + grid);

    if (!settings || (settings.quality !== 'low' && !settings.reducedVfx)) {
      var half = grid * 0.5;
      ctx.strokeStyle = theme.subGrid || 'rgba(56, 114, 210, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var sgx = startX + half; sgx <= endX; sgx += grid) {
        ctx.moveTo(sgx, startY);
        ctx.lineTo(sgx, endY);
      }
      for (var sgy = startY + half; sgy <= endY; sgy += grid) {
        ctx.moveTo(startX, sgy);
        ctx.lineTo(endX, sgy);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = startX; gx <= endX; gx += grid) {
      ctx.moveTo(gx, startY);
      ctx.lineTo(gx, endY);
    }
    for (var gy = startY; gy <= endY; gy += grid) {
      ctx.moveTo(startX, gy);
      ctx.lineTo(endX, gy);
    }
    ctx.stroke();

    // Quadrant tactical runes
    var runeNodes = [
      { x: 520, y: 440 },
      { x: 1680, y: 440 },
      { x: 520, y: 1760 },
      { x: 1680, y: 1760 },
    ];
    for (var rIdx = 0; rIdx < runeNodes.length; rIdx += 1) {
      var rn = runeNodes[rIdx];
      if (rn.x < camera.x - 140 || rn.x > camera.x + viewW + 140 || rn.y < camera.y - 140 || rn.y > camera.y + viewH + 140) {
        continue;
      }
      ctx.save();
      ctx.translate(rn.x, rn.y);
      ctx.rotate(timeSec * 0.14 * (rIdx % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = theme.ring;
      ctx.globalAlpha = (0.22 + 0.08 * Math.sin(timeSec * 2.1 + rIdx)) * Math.min(1.4, lightingPulse);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(-42, -42, 84, 84);
      ctx.rotate(-timeSec * 0.28 * (rIdx % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(timeSec * 2.6 + rIdx) * 3, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // Ambient floating arena motes & subtle wind streaks (pooled)
    ensureAmbientPool();
    var moteCount = settings && settings.reducedVfx ? Math.min(12, preset.ambientCount) : preset.ambientCount;
    var allowWind = !settings || (settings.quality !== 'low' && !settings.reducedVfx);
    ctx.fillStyle = theme.particleColor;
    for (var m = 0; m < moteCount; m += 1) {
      var pt = ambientParticles[m];
      if (pt.x < camera.x - 20 || pt.x > camera.x + viewW + 20 || pt.y < camera.y - 20 || pt.y > camera.y + viewH + 20) {
        continue;
      }
      var moteAlpha = 0.18 + 0.18 * Math.sin(pt.phase + timeSec);
      ctx.globalAlpha = moteAlpha;
      if (allowWind && m % 5 === 0) {
        ctx.strokeStyle = theme.particleColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.9, pt.y - pt.vy * 0.9);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Decorative center Crown Ring floor emblem
    ctx.save();
    ctx.translate(1100, 1100);
    if (activeEvent && activeEvent.color) {
      ctx.strokeStyle = activeEvent.color;
      ctx.globalAlpha = 0.28 + 0.12 * Math.sin(timeSec * 4);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 168, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = theme.ring;
    ctx.lineWidth = 8;
    for (var seg = 0; seg < 6; seg += 1) {
      var a0 = (seg / 6) * Math.PI * 2 + timeSec * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, 132, a0, a0 + 0.72);
      ctx.stroke();
    }
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = theme.ring;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-30, 20);
    ctx.lineTo(-36, -12);
    ctx.lineTo(-14, 2);
    ctx.lineTo(0, -24);
    ctx.lineTo(14, 2);
    ctx.lineTo(36, -12);
    ctx.lineTo(30, 20);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();

    // Render Ruins, Rocks, and Trees with subtle neon pulse highlights
    var obPulse = 0.65 + 0.35 * Math.sin(timeSec * 2.4);
    for (var i = 0; i < obstacles.length; i += 1) {
      var ob = obstacles[i];
      if (ob.kind === 'ruin') {
        ctx.fillStyle = theme.ruinFill;
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = theme.ruinStroke;
        ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.1 + 0.08 * obPulse) + ')';
        ctx.lineWidth = 1;
        ctx.strokeRect(ob.x + 8, ob.y + 8, ob.w - 16, ob.h - 16);
        // Corner tech accents & glowing center glyph
        ctx.fillStyle = theme.ruinStroke;
        ctx.fillRect(ob.x + 3, ob.y + 3, 6, 6);
        ctx.fillRect(ob.x + ob.w - 9, ob.y + 3, 6, 6);
        ctx.fillRect(ob.x + 3, ob.y + ob.h - 9, 6, 6);
        ctx.fillRect(ob.x + ob.w - 9, ob.y + ob.h - 9, 6, 6);
        if (allowLighting) {
          ctx.globalAlpha = 0.14 * obPulse * Math.min(1.4, lightingPulse);
          ctx.fillRect(ob.x + 22, ob.y + ob.h * 0.5 - 2, ob.w - 44, 4);
          ctx.globalAlpha = 1;
        }
      } else if (ob.kind === 'rock') {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.beginPath();
        for (var s = 0; s < 7; s += 1) {
          var ang = (s / 7) * Math.PI * 2;
          var rad = ob.r * (s % 2 === 0 ? 1.0 : 0.86);
          if (s === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fillStyle = theme.rockFill;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = theme.rockStroke;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, ob.r * (0.34 + 0.05 * obPulse), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.14 + 0.1 * obPulse) + ')';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      } else if (ob.kind === 'tree') {
        var sway = allowWind ? Math.sin(timeSec * 1.8 + ob.x * 0.02) * 0.04 : 0;
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.scale(1 + sway, 1 - sway * 0.5);
        ctx.fillStyle = theme.treeFill;
        ctx.strokeStyle = theme.treeStroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, ob.r * 0.56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = theme.treeStroke;
        ctx.globalAlpha = 0.2 + 0.14 * obPulse;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }

    // Arena Boundary with outer energy line
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, CONFIG.ARENA_WIDTH, CONFIG.ARENA_HEIGHT);
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, CONFIG.ARENA_WIDTH - 20, CONFIG.ARENA_HEIGHT - 20);
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle non-obstructing edge vignette if arenaLighting is enabled
    if (allowLighting) {
      var vig = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        Math.min(viewW, viewH) * 0.34,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 6, 18, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
    }
  }

  return {
    obstacles: obstacles,
    getTheme: getTheme,
    updateAmbient: updateAmbient,
    isPointBlocked: isPointBlocked,
    resolveEntityCollision: resolveEntityCollision,
    findSafeSpawn: findSafeSpawn,
    render: render,
  };
})();

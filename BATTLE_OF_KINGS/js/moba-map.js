/**
 * BATTLE OF KINGS — Classic 5v5 MOBA Map Geometry, Collision, Stealth Bushes & 2D Renderer
 */
window.BOK = window.BOK || {};

window.BOK.MobaMap = (function () {
  var Data = window.BOK.MobaData;
  var CONFIG = window.BOK.CONFIG;

  function clampPosition(entity, radius) {
    if (!entity) return;
    var r = typeof radius === 'number' && Number.isFinite(radius) ? radius : entity.radius || 22;
    if (!Number.isFinite(entity.x)) {
      entity.x = Number.isFinite(entity.spawnX) ? entity.spawnX : Number.isFinite(entity.homeX) ? entity.homeX : Data.MAP_WIDTH * 0.5;
    }
    if (!Number.isFinite(entity.y)) {
      entity.y = Number.isFinite(entity.spawnY) ? entity.spawnY : Number.isFinite(entity.homeY) ? entity.homeY : Data.MAP_HEIGHT * 0.5;
    }
    entity.x = Math.max(r + 18, Math.min(Data.MAP_WIDTH - r - 18, entity.x));
    entity.y = Math.max(r + 18, Math.min(Data.MAP_HEIGHT - r - 18, entity.y));
  }

  function resolveCircleVsRect(entity, radius, rect) {
    var closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
    var closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
    var dx = entity.x - closestX;
    var dy = entity.y - closestY;
    var distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) return false;

    if (distSq === 0) {
      var toLeft = Math.abs(entity.x - rect.x);
      var toRight = Math.abs(rect.x + rect.w - entity.x);
      var toTop = Math.abs(entity.y - rect.y);
      var toBot = Math.abs(rect.y + rect.h - entity.y);
      var m = Math.min(toLeft, toRight, toTop, toBot);
      if (m === toLeft) entity.x = rect.x - radius;
      else if (m === toRight) entity.x = rect.x + rect.w + radius;
      else if (m === toTop) entity.y = rect.y - radius;
      else entity.y = rect.y + rect.h + radius;
      return true;
    }

    var dist = Math.sqrt(distSq);
    var overlap = radius - dist;
    entity.x += (dx / dist) * overlap;
    entity.y += (dy / dist) * overlap;
    return true;
  }

  function resolveCircleVsCircle(entity, radius, cx, cy, cr) {
    var dx = entity.x - cx;
    var dy = entity.y - cy;
    var minDist = radius + cr;
    var distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return false;
    var dist = Math.sqrt(distSq) || 0.001;
    var overlap = minDist - dist;
    entity.x += (dx / dist) * overlap;
    entity.y += (dy / dist) * overlap;
    return true;
  }

  function resolveCollision(entity, radius, turrets, cores) {
    if (!entity) return;
    var r = typeof radius === 'number' && Number.isFinite(radius) ? radius : entity.radius || 22;
    clampPosition(entity, r);
    for (var i = 0; i < Data.WALLS.length; i += 1) {
      var w = Data.WALLS[i];
      if (w.shape === 'rect') {
        resolveCircleVsRect(entity, r, w);
      } else {
        resolveCircleVsCircle(entity, r, w.x, w.y, w.r);
      }
    }

    // Solid bases/cores & standing turrets
    if (turrets) {
      for (var t = 0; t < turrets.length; t += 1) {
        if (turrets[t].alive) {
          resolveCircleVsCircle(entity, r, turrets[t].x, turrets[t].y, turrets[t].radius);
        }
      }
    }
    if (cores) {
      for (var c = 0; c < cores.length; c += 1) {
        if (cores[c].alive) {
          resolveCircleVsCircle(entity, r, cores[c].x, cores[c].y, cores[c].radius);
        }
      }
    }

    clampPosition(entity, r);
  }

  function isPointBlocked(x, y, radius) {
    var r = radius || 6;
    if (x < r + 14 || x > Data.MAP_WIDTH - r - 14 || y < r + 14 || y > Data.MAP_HEIGHT - r - 14) {
      return true;
    }
    for (var i = 0; i < Data.WALLS.length; i += 1) {
      var w = Data.WALLS[i];
      if (w.shape === 'rect') {
        var cx = Math.max(w.x, Math.min(x, w.x + w.w));
        var cy = Math.max(w.y, Math.min(y, w.y + w.h));
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) {
          return true;
        }
      } else {
        if (Math.hypot(x - w.x, y - w.y) < w.r + r) {
          return true;
        }
      }
    }
    return false;
  }

  function getBushAt(x, y) {
    for (var i = 0; i < Data.BUSHES.length; i += 1) {
      var b = Data.BUSHES[i];
      if (Math.hypot(x - b.x, y - b.y) <= b.r) {
        return b;
      }
    }
    return null;
  }

  function isInTeamFountain(entity, team) {
    var f = team === 'blue' ? Data.BASES.blue.fountain : Data.BASES.red.fountain;
    return Math.hypot(entity.x - f.x, entity.y - f.y) <= f.radius;
  }

  function findTeamSpawn(team, slotIndex) {
    var base = team === 'blue' ? Data.BASES.blue : Data.BASES.red;
    var pt = base.spawns[slotIndex % base.spawns.length] || base.fountain;
    return { x: pt.x, y: pt.y };
  }

  function canObserverSeeTarget(observerTeam, target, fighters, turrets, minions, revealZones) {
    if (!target || !target.alive) return false;
    if (target.team === observerTeam) return true;
    if (target.revealedTimer && target.revealedTimer > 0) return true;

    var StatusEffects = window.BOK.StatusEffects;
    if (StatusEffects && StatusEffects.has(target, 'mark')) return true;

    // Check active True Sight reveal zones
    if (revealZones) {
      for (var rz = 0; rz < revealZones.length; rz += 1) {
        var zone = revealZones[rz];
        if (zone.team === observerTeam && Math.hypot(target.x - zone.x, target.y - zone.y) <= zone.radius) {
          return true;
        }
      }
    }

    // Hero stealth timer (e.g. Phantom)
    if (target.stealthTimer && target.stealthTimer > 0) {
      // Only close detection (< 150) breaks non-marked stealth
      for (var fi = 0; fi < fighters.length; fi += 1) {
        var obs = fighters[fi];
        if (!obs.alive || obs.team !== observerTeam) continue;
        if (Math.hypot(obs.x - target.x, obs.y - target.y) <= 135) {
          return true;
        }
      }
      return false;
    }

    // Bush stealth check
    var bush = getBushAt(target.x, target.y);
    if (!bush) return true;

    // Visible if an observer unit is inside the same bush or right next to target
    for (var f = 0; f < fighters.length; f += 1) {
      var ally = fighters[f];
      if (!ally.alive || ally.team !== observerTeam) continue;
      if (Math.hypot(ally.x - bush.x, ally.y - bush.y) <= bush.r + 36) return true;
    }
    if (minions) {
      for (var m = 0; m < minions.length; m += 1) {
        var min = minions[m];
        if (!min.alive || min.team !== observerTeam) continue;
        if (Math.hypot(min.x - bush.x, min.y - bush.y) <= bush.r + 24) return true;
      }
    }
    if (turrets) {
      for (var t = 0; t < turrets.length; t += 1) {
        var tur = turrets[t];
        if (!tur.alive || tur.team !== observerTeam) continue;
        if (Math.hypot(tur.x - target.x, tur.y - target.y) <= 420) return true;
      }
    }
    return false;
  }

  function renderWorld(ctx, camera, vw, vh, elapsedSec, settings, playerTeam, player) {
    var themeKey = (settings && settings.arenaTheme) || 'neon_citadel';
    var theme = (CONFIG.ARENA_THEMES && CONFIG.ARENA_THEMES[themeKey]) || CONFIG.ARENA_THEMES.neon_citadel;
    var reduced = Boolean(settings && (settings.reducedVfx || settings.quality === 'low'));
    var vfxCfg = window.BOK.VfxConfig ? window.BOK.VfxConfig.getEffectiveConfig(settings) : null;
    var lightPulse = vfxCfg ? Math.min(1.4, vfxCfg.lightingPulse) : 1.0;

    ctx.fillStyle = theme.bg || '#050a18';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Battlefield subtle grid within camera viewport
    var grid = 140;
    var startX = Math.max(0, Math.floor(camera.x / grid) * grid);
    var endX = Math.min(Data.MAP_WIDTH, camera.x + vw + grid);
    var startY = Math.max(0, Math.floor(camera.y / grid) * grid);
    var endY = Math.min(Data.MAP_HEIGHT, camera.y + vh + grid);

    ctx.strokeStyle = 'rgba(56, 114, 210, 0.08)';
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

    // River diagonal along x = y (with multi-band flowing currents & sparkles)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(220, 220);
    ctx.lineTo(Data.MAP_WIDTH - 220, Data.MAP_HEIGHT - 220);
    ctx.lineCap = 'round';
    ctx.lineWidth = 240;
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.24)';
    ctx.stroke();
    ctx.lineWidth = 175;
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
    ctx.stroke();

    // Animated multi-band river ripples & crystal shimmer
    var flow = (elapsedSec * 46) % 180;
    ctx.strokeStyle = 'rgba(125, 211, 252, ' + (0.24 * lightPulse) + ')';
    ctx.lineWidth = 2;
    for (var rStep = 460 + flow; rStep < Data.MAP_WIDTH - 460; rStep += 180) {
      if (rStep + 150 < camera.x || rStep - 150 > camera.x + vw) continue;
      if (rStep + 150 < camera.y || rStep - 150 > camera.y + vh) continue;
      ctx.beginPath();
      ctx.moveTo(rStep - 44, rStep + 16);
      ctx.lineTo(rStep + 22, rStep - 50);
      ctx.stroke();
      if (!reduced) {
        ctx.beginPath();
        ctx.moveTo(rStep + 6, rStep + 52);
        ctx.lineTo(rStep + 54, rStep + 4);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3 Connected Lane Roadways + animated directional chevron pulses
    var laneKeys = ['top', 'mid', 'bot'];
    for (var lk = 0; lk < laneKeys.length; lk += 1) {
      var lane = Data.LANES[laneKeys[lk]];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lane.waypoints[0].x, lane.waypoints[0].y);
      for (var wp = 1; wp < lane.waypoints.length; wp += 1) {
        ctx.lineTo(lane.waypoints[wp].x, lane.waypoints[wp].y);
      }
      ctx.lineWidth = lane.width;
      ctx.strokeStyle = 'rgba(17, 30, 62, 0.86)';
      ctx.stroke();
      ctx.lineWidth = lane.width - 14;
      ctx.strokeStyle = 'rgba(30, 58, 110, 0.28)';
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 22]);
      if (!reduced) {
        ctx.lineDashOffset = -elapsedSec * 22;
      }
      ctx.strokeStyle = 'rgba(96, 165, 250, ' + (0.17 * lightPulse) + ')';
      ctx.stroke();
      ctx.restore();
    }

    // Base Courtyards & Healing Fountains
    var teams = ['blue', 'red'];
    for (var ti = 0; ti < teams.length; ti += 1) {
      var base = Data.BASES[teams[ti]];
      var isBlue = base.team === 'blue';
      var bColor = isBlue ? '#38bdf8' : '#ff2e93';

      // Base territory pad
      ctx.save();
      ctx.beginPath();
      ctx.arc(base.core.x, base.core.y, 440, 0, Math.PI * 2);
      ctx.fillStyle = isBlue ? 'rgba(56, 189, 248, 0.07)' : 'rgba(255, 46, 147, 0.07)';
      ctx.fill();
      ctx.strokeStyle = isBlue ? 'rgba(56, 189, 248, 0.28)' : 'rgba(255, 46, 147, 0.28)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Fountain heal platform + concentric healing spiral
      var pulse = 0.55 + 0.45 * Math.sin(elapsedSec * 3.2);
      ctx.beginPath();
      ctx.arc(base.fountain.x, base.fountain.y, base.fountain.radius, 0, Math.PI * 2);
      ctx.fillStyle = isBlue ? 'rgba(34, 255, 136, 0.12)' : 'rgba(255, 46, 147, 0.14)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isBlue ? 'rgba(34, 255, 136, ' + (0.45 + pulse * 0.35) + ')' : bColor;
      ctx.stroke();

      if (!reduced) {
        ctx.save();
        ctx.translate(base.fountain.x, base.fountain.y);
        ctx.rotate(elapsedSec * (isBlue ? 0.9 : -0.9));
        ctx.strokeStyle = isBlue ? 'rgba(34, 255, 136, 0.4)' : 'rgba(255, 46, 147, 0.4)';
        ctx.lineWidth = 2;
        for (var sp = 0; sp < 3; sp += 1) {
          var spa = (sp / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, base.fountain.radius * 0.62, spa, spa + 1.15);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(base.team === playerTeam ? 'FOUNTAIN · HEAL' : 'ENEMY BASE', base.fountain.x, base.fountain.y - 6);
      ctx.restore();
    }

    // Jungle Camp Floor Rings with pulsing runes
    for (var ji = 0; ji < Data.JUNGLE_CAMPS.length; ji += 1) {
      var camp = Data.JUNGLE_CAMPS[ji];
      if (
        camp.x + 180 < camera.x ||
        camp.x - 180 > camera.x + vw ||
        camp.y + 180 < camera.y ||
        camp.y - 180 > camera.y + vh
      ) {
        continue;
      }
      var cRadius = camp.isBoss ? 145 : 96;
      var cPulse = 0.72 + 0.28 * Math.sin(elapsedSec * 2.4 + ji);
      ctx.save();
      ctx.beginPath();
      ctx.arc(camp.x, camp.y, cRadius, 0, Math.PI * 2);
      ctx.fillStyle = camp.isBoss ? 'rgba(168, 85, 247, 0.08)' : 'rgba(34, 255, 136, 0.05)';
      ctx.fill();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = camp.isBoss
        ? 'rgba(168, 85, 247, ' + (0.4 * cPulse) + ')'
        : 'rgba(56, 189, 248, ' + (0.25 * cPulse) + ')';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (!reduced) {
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(camp.x, camp.y, cRadius * 0.52, elapsedSec * 0.6, elapsedSec * 0.6 + Math.PI * 1.1);
        ctx.strokeStyle = camp.isBoss ? 'rgba(192, 132, 252, 0.26)' : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Stealth Bushes (ground canopy with gentle wind sway)
    for (var bi = 0; bi < Data.BUSHES.length; bi += 1) {
      var bush = Data.BUSHES[bi];
      if (
        bush.x + bush.r < camera.x ||
        bush.x - bush.r > camera.x + vw ||
        bush.y + bush.r < camera.y ||
        bush.y - bush.r > camera.y + vh
      ) {
        continue;
      }
      var playerInside = player && player.alive && Math.hypot(player.x - bush.x, player.y - bush.y) <= bush.r;
      var swayShift = reduced ? 0 : Math.sin(elapsedSec * 2.1 + bi * 0.8) * 2.4;
      ctx.save();
      ctx.beginPath();
      ctx.arc(bush.x, bush.y, bush.r, 0, Math.PI * 2);
      ctx.fillStyle = playerInside ? 'rgba(34, 255, 136, 0.14)' : 'rgba(16, 185, 129, 0.22)';
      ctx.fill();
      ctx.strokeStyle = playerInside ? 'rgba(34, 255, 136, 0.65)' : 'rgba(16, 185, 129, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();

      // Foliage clusters
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(34, 255, 136, ' + (playerInside ? 0.16 : 0.28) + ')';
      for (var k = 0; k < 5; k += 1) {
        var ka = (k / 5) * Math.PI * 2 + 0.3 + swayShift * 0.02;
        ctx.beginPath();
        ctx.arc(bush.x + Math.cos(ka) * bush.r * 0.44 + swayShift * 0.4, bush.y + Math.sin(ka) * bush.r * 0.44, bush.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Solid Jungle Walls (culled outside viewport)
    for (var wi = 0; wi < Data.WALLS.length; wi += 1) {
      var w = Data.WALLS[wi];
      if (w.shape === 'rect') {
        if (
          w.x + w.w < camera.x - 40 ||
          w.x > camera.x + vw + 40 ||
          w.y + w.h < camera.y - 40 ||
          w.y > camera.y + vh + 40
        ) {
          continue;
        }
        ctx.save();
        ctx.fillStyle = theme.rockFill || '#0b1830';
        ctx.strokeStyle = theme.ruinStroke || '#6366f1';
        ctx.lineWidth = 2.5;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(w.x + 8, w.y + 8, Math.max(4, w.w - 16), Math.max(4, w.h - 16));
        ctx.restore();
      } else {
        if (
          w.x + w.r < camera.x - 40 ||
          w.x - w.r > camera.x + vw + 40 ||
          w.y + w.r < camera.y - 40 ||
          w.y - w.r > camera.y + vh + 40
        ) {
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.fillStyle = theme.rockFill || '#0b1830';
        ctx.fill();
        ctx.strokeStyle = theme.rockStroke || '#00e5ff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r * 0.62, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Outer Arena Boundary
    ctx.strokeStyle = theme.border || '#3b82f6';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, Data.MAP_WIDTH - 24, Data.MAP_HEIGHT - 24);

    ctx.restore();
  }

  function renderMinimap(canvas, state) {
    if (!canvas || !state) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var w = canvas.width;
    var h = canvas.height;
    var sx = w / Data.MAP_WIDTH;
    var sy = h / Data.MAP_HEIGHT;

    ctx.fillStyle = '#040917';
    ctx.fillRect(0, 0, w, h);

    // River diagonal
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(w - 8, h - 8);
    ctx.stroke();

    // 3 Lanes
    var lanes = ['top', 'mid', 'bot'];
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.28)';
    ctx.lineWidth = 4;
    for (var l = 0; l < lanes.length; l += 1) {
      var wps = Data.LANES[lanes[l]].waypoints;
      ctx.beginPath();
      ctx.moveTo(wps[0].x * sx, wps[0].y * sy);
      for (var p = 1; p < wps.length; p += 1) {
        ctx.lineTo(wps[p].x * sx, wps[p].y * sy);
      }
      ctx.stroke();
    }

    // Jungle walls
    ctx.fillStyle = 'rgba(139, 92, 246, 0.35)';
    for (var wi = 0; wi < Data.WALLS.length; wi += 1) {
      var wall = Data.WALLS[wi];
      if (wall.shape === 'rect') {
        ctx.fillRect(wall.x * sx, wall.y * sy, Math.max(2, wall.w * sx), Math.max(2, wall.h * sy));
      } else {
        ctx.beginPath();
        ctx.arc(wall.x * sx, wall.y * sy, Math.max(2, wall.r * sx), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Jungle camps / bosses
    if (state.jungleCamps) {
      for (var j = 0; j < state.jungleCamps.length; j += 1) {
        var camp = state.jungleCamps[j];
        if (!camp.alive) continue;
        ctx.beginPath();
        ctx.arc(camp.x * sx, camp.y * sy, camp.isBoss ? 3.4 : 2, 0, Math.PI * 2);
        ctx.fillStyle = camp.isBoss ? '#a855f7' : '#facc15';
        ctx.fill();
      }
    }

    // Turrets
    if (state.turrets) {
      for (var t = 0; t < state.turrets.length; t += 1) {
        var tur = state.turrets[t];
        if (!tur.alive) continue;
        ctx.fillStyle = tur.team === 'blue' ? '#38bdf8' : '#ff2e93';
        ctx.fillRect(tur.x * sx - 2.2, tur.y * sy - 2.2, 4.4, 4.4);
      }
    }

    // Team Cores
    if (state.cores) {
      for (var c = 0; c < state.cores.length; c += 1) {
        var core = state.cores[c];
        if (!core.alive) continue;
        ctx.beginPath();
        ctx.arc(core.x * sx, core.y * sy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = core.team === 'blue' ? '#00e5ff' : '#ff2e93';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Minions
    if (state.minions) {
      for (var m = 0; m < state.minions.length; m += 1) {
        var min = state.minions[m];
        if (!min.alive) continue;
        ctx.fillStyle = min.team === 'blue' ? '#7dd3fc' : '#f472b6';
        ctx.fillRect(min.x * sx - 1, min.y * sy - 1, 2, 2);
      }
    }

    // Heroes (respect stealth / bushes for enemies!)
    var pTeam = state.playerTeam || 'blue';
    for (var f = 0; f < state.fighters.length; f += 1) {
      var hero = state.fighters[f];
      if (!hero.alive) continue;
      if (
        hero.team !== pTeam &&
        !canObserverSeeTarget(pTeam, hero, state.fighters, state.turrets, state.minions, state.revealZones)
      ) {
        continue;
      }
      ctx.beginPath();
      ctx.arc(hero.x * sx, hero.y * sy, hero.isPlayer ? 4 : 3, 0, Math.PI * 2);
      ctx.fillStyle = hero.team === 'blue' ? '#38bdf8' : '#ff2e93';
      ctx.fill();
      if (hero.isPlayer) {
        ctx.strokeStyle = '#22ff88';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  return {
    clampPosition: clampPosition,
    resolveCollision: resolveCollision,
    isPointBlocked: isPointBlocked,
    getBushAt: getBushAt,
    isInTeamFountain: isInTeamFountain,
    findTeamSpawn: findTeamSpawn,
    canObserverSeeTarget: canObserverSeeTarget,
    renderWorld: renderWorld,
    renderMinimap: renderMinimap,
  };
})();

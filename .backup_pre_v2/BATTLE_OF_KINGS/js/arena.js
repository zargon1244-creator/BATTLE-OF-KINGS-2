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

  function render(ctx, camera, viewW, viewH, timeSec) {
    ctx.fillStyle = CONFIG.COLORS.BACKGROUND;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Arena grid lines
    var grid = CONFIG.GRID_SIZE;
    var startX = Math.max(0, Math.floor(camera.x / grid) * grid);
    var endX = Math.min(CONFIG.ARENA_WIDTH, camera.x + viewW + grid);
    var startY = Math.max(0, Math.floor(camera.y / grid) * grid);
    var endY = Math.min(CONFIG.ARENA_HEIGHT, camera.y + viewH + grid);

    ctx.strokeStyle = CONFIG.COLORS.GRID;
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

    // Decorative center Crown Ring floor emblem
    ctx.save();
    ctx.translate(1100, 1100);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
    ctx.lineWidth = 8;
    for (var seg = 0; seg < 6; seg += 1) {
      var a0 = (seg / 6) * Math.PI * 2 + timeSec * 0.1;
      ctx.beginPath();
      ctx.arc(0, 0, 132, a0, a0 + 0.72);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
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
    ctx.restore();

    // Render Ruins, Rocks, and Trees
    for (var i = 0; i < obstacles.length; i += 1) {
      var ob = obstacles[i];
      if (ob.kind === 'ruin') {
        ctx.fillStyle = '#0f1234';
        ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = ob.color;
        ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(ob.x + 8, ob.y + 8, ob.w - 16, ob.h - 16);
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
        ctx.fillStyle = '#0b1830';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = ob.color;
        ctx.stroke();
        ctx.restore();
      } else if (ob.kind === 'tree') {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.strokeStyle = ob.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, ob.r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Arena Boundary
    ctx.strokeStyle = CONFIG.COLORS.BORDER;
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, CONFIG.ARENA_WIDTH, CONFIG.ARENA_HEIGHT);

    ctx.restore();
  }

  return {
    obstacles: obstacles,
    isPointBlocked: isPointBlocked,
    resolveEntityCollision: resolveEntityCollision,
    findSafeSpawn: findSafeSpawn,
    render: render,
  };
})();

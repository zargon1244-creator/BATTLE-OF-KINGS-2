/**
 * BATTLE OF KINGS — Status Effect Visuals & HUD Active Effects Bar
 * Renders crisp non-overlapping overhead circular effect icons with radial countdown arcs
 * above HP bars, plus the HUD active-effect timer chips for the local player.
 */
window.BOK = window.BOK || {};

window.BOK.EffectVisuals = (function () {
  var lastHudSignature = '';

  function getSvgMarkup(iconId) {
    switch (iconId) {
      case 'snowflake':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2v20M4.93 6.93l14.14 10.14M19.07 6.93L4.93 17.07"/></svg>';
      case 'dizzy':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 12a3 3 0 1 0-3-3 5 5 0 1 0 5 5 7 7 0 1 0-7-7"/></svg>';
      case 'target':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
      case 'poison':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="6"/><path d="M9 15v4h6v-4"/><circle cx="10" cy="10" r="1" fill="currentColor"/><circle cx="14" cy="10" r="1" fill="currentColor"/></svg>';
      case 'roots':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M5 19l5-5M19 19l-5-5M9 5l3 5 3-5M6 12h12"/></svg>';
      case 'flame':
        return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c2 3.6 5.5 6 5.5 10.5A5.5 5.5 0 1 1 6.5 12.5c0-2.5 1.3-4.6 3-6.5.2 2 1.2 3.1 2.5 3.8C11.4 7.5 11.7 4.7 12 2z"/></svg>';
      case 'wind':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 9h12a3 3 0 1 0-3-3M3 13h15a2.5 2.5 0 1 1-2.5 2.5M4 17h7"/></svg>';
      case 'sword':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/></svg>';
      case 'shield':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.8-3 8.6-7 10-4-1.4-7-5.2-7-10V6l7-3z"/></svg>';
      case 'heart':
        return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7-4.6-7-10a4.2 4.2 0 0 1 7-2.9A4.2 4.2 0 0 1 19 10.5c0 5.4-7 10-7 10z"/></svg>';
      case 'hourglass':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M8 3v4l4 5-4 5v4M16 3v4l-4 5 4 5v4"/></svg>';
      case 'shield_star':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.8-3 8.6-7 10-4-1.4-7-5.2-7-10V6l7-3z"/><path d="M12 8l1.2 2.5 2.8.4-2 1.9.5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-1.9 2.8-.4z" fill="currentColor"/></svg>';
      case 'shield_plus':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.8-3 8.6-7 10-4-1.4-7-5.2-7-10V6l7-3z"/><path d="M12 9v6M9 12h6"/></svg>';
      case 'broken_sword':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M5 19l5-5M15 9l4-4M10 10l4 4M4 16l4 4"/></svg>';
      case 'snail':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 16h14a3 3 0 0 0 0-6"/><circle cx="10" cy="11" r="4"/><path d="M19 10l2-2M17 9l1-2"/></svg>';
      case 'eye_off':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.4 5.2A10 10 0 0 1 21 12c-.7 1.3-1.8 2.6-3.1 3.6M6.2 6.2C4.4 7.5 3.4 9.5 3 12c1.8 3.6 5 6 9 6 1.5 0 2.9-.3 4.2-.9"/></svg>';
      case 'shield_break':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.8-3 8.6-7 10-4-1.4-7-5.2-7-10V6l7-3z"/><path d="M13 7l-2.5 4.5h3L11 16"/></svg>';
      case 'droplet':
        return '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3s6 6.8 6 11a6 6 0 1 1-12 0c0-4.2 6-11 6-11z"/></svg>';
      case 'volume_x':
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>';
    }
  }

  function drawCanvasIcon(ctx, iconId, color, radius) {
    var s = radius * 0.65;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (iconId === 'snowflake') {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.85, -s * 0.5);
      ctx.lineTo(s * 0.85, s * 0.5);
      ctx.moveTo(s * 0.85, -s * 0.5);
      ctx.lineTo(-s * 0.85, s * 0.5);
      ctx.stroke();
    } else if (iconId === 'dizzy') {
      ctx.beginPath();
      ctx.arc(-s * 0.35, -s * 0.1, s * 0.3, 0, Math.PI * 2);
      ctx.arc(s * 0.4, s * 0.2, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (iconId === 'target') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (iconId === 'poison') {
      ctx.beginPath();
      ctx.arc(0, -s * 0.15, s * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(-s * 0.3, -s * 0.25, s * 0.2, s * 0.2);
      ctx.fillRect(s * 0.1, -s * 0.25, s * 0.2, s * 0.2);
    } else if (iconId === 'roots') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, -s * 0.7);
      ctx.lineTo(s * 0.7, s * 0.7);
      ctx.moveTo(s * 0.7, -s * 0.7);
      ctx.lineTo(-s * 0.7, s * 0.7);
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(s * 0.8, 0);
      ctx.stroke();
    } else if (iconId === 'flame' || iconId === 'droplet') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.9);
      ctx.quadraticCurveTo(s * 0.85, 0, 0, s * 0.85);
      ctx.quadraticCurveTo(-s * 0.85, 0, 0, -s * 0.9);
      ctx.fill();
    } else if (iconId === 'wind') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, -s * 0.3);
      ctx.lineTo(s * 0.7, -s * 0.3);
      ctx.moveTo(-s * 0.6, s * 0.3);
      ctx.lineTo(s * 0.85, s * 0.3);
      ctx.stroke();
    } else if (iconId === 'sword' || iconId === 'broken_sword') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, s * 0.65);
      ctx.lineTo(s * 0.7, -s * 0.7);
      ctx.moveTo(-s * 0.65, 0);
      ctx.lineTo(0, s * 0.65);
      ctx.stroke();
      if (iconId === 'broken_sword') {
        ctx.strokeStyle = '#070b18';
        ctx.beginPath();
        ctx.moveTo(-s * 0.2, -s * 0.35);
        ctx.lineTo(s * 0.35, s * 0.2);
        ctx.stroke();
      }
    } else if (iconId === 'shield' || iconId === 'shield_star' || iconId === 'shield_plus' || iconId === 'shield_break') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.8);
      ctx.lineTo(s * 0.7, -s * 0.4);
      ctx.lineTo(s * 0.55, s * 0.35);
      ctx.lineTo(0, s * 0.85);
      ctx.lineTo(-s * 0.55, s * 0.35);
      ctx.lineTo(-s * 0.7, -s * 0.4);
      ctx.closePath();
      ctx.stroke();
      if (iconId === 'shield_plus') {
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.35);
        ctx.lineTo(0, s * 0.35);
        ctx.moveTo(-s * 0.35, 0);
        ctx.lineTo(s * 0.35, 0);
        ctx.stroke();
      } else if (iconId === 'shield_break') {
        ctx.beginPath();
        ctx.moveTo(s * 0.15, -s * 0.4);
        ctx.lineTo(-s * 0.15, s * 0.4);
        ctx.stroke();
      }
    } else if (iconId === 'heart') {
      ctx.beginPath();
      ctx.arc(-s * 0.28, -s * 0.15, s * 0.35, 0, Math.PI * 2);
      ctx.arc(s * 0.28, -s * 0.15, s * 0.35, 0, Math.PI * 2);
      ctx.lineTo(0, s * 0.75);
      ctx.closePath();
      ctx.fill();
    } else if (iconId === 'hourglass') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.7);
      ctx.lineTo(s * 0.55, -s * 0.7);
      ctx.lineTo(-s * 0.55, s * 0.7);
      ctx.lineTo(s * 0.55, s * 0.7);
      ctx.closePath();
      ctx.stroke();
    } else if (iconId === 'snail') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 1.5);
      ctx.stroke();
    } else if (iconId === 'eye_off' || iconId === 'volume_x') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.65);
      ctx.lineTo(s * 0.65, s * 0.65);
      ctx.moveTo(s * 0.65, -s * 0.65);
      ctx.lineTo(-s * 0.65, s * 0.65);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Renders active circular status/buff/debuff icons cleanly above entity HP bars
   * (positioned clear of HP bar, level badge, and hero nameplate).
   */
  function renderEntityEffects(ctx, entity, rowCenterY) {
    if (!entity || !entity.alive) return;
    var list = entity.effects || [];
    if (!list.length) return;

    var visible = [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].remaining > 0) visible.push(list[i]);
    }
    if (!visible.length) return;

    var maxShow = 5;
    var shownCount = Math.min(maxShow, visible.length);
    var hasOverflow = visible.length > maxShow;
    var totalSlots = shownCount + (hasOverflow ? 1 : 0);
    var spacing = 19;
    var startX = -((totalSlots - 1) * spacing) / 2;
    var badgeR = 8.2;

    ctx.save();
    for (var s = 0; s < shownCount; s += 1) {
      var ef = visible[s];
      var cx = startX + s * spacing;
      var cy = rowCenterY;
      var ratio = ef.duration > 0 ? Math.max(0, Math.min(1, ef.remaining / ef.duration)) : 1;
      var hex = ef.hex || '#38bdf8';

      ctx.beginPath();
      ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
      ctx.fill();

      // Radial cooldown ring
      ctx.beginPath();
      ctx.arc(cx, cy, badgeR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.strokeStyle = hex;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      drawCanvasIcon(ctx, ef.icon, hex, badgeR * 0.95);
      ctx.restore();

      if ((ef.stacks || 1) > 1) {
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('x' + ef.stacks, cx + 6, cy + 7);
      }
    }

    if (hasOverflow) {
      var ox = startX + shownCount * spacing;
      ctx.beginPath();
      ctx.arc(ox, rowCenterY, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('+' + (visible.length - maxShow), ox, rowCenterY + 0.5);
    }
    ctx.restore();
  }

  /**
   * Updates the bottom-center #hud-active-effects circular icon + duration bar for the local player.
   */
  function renderHudActiveEffects(player) {
    var container = document.getElementById('hud-active-effects');
    if (!container) return;

    var list = player && player.alive && Array.isArray(player.effects) ? player.effects : [];
    var active = [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].remaining > 0) active.push(list[i]);
    }

    if (!active.length) {
      if (lastHudSignature !== '') {
        lastHudSignature = '';
        container.innerHTML = '';
        container.classList.add('hidden');
      }
      return;
    }

    // Build compact signature including 0.2s progress buckets so timers tick smoothly without DOM churn
    var sigParts = [];
    for (var s = 0; s < active.length; s += 1) {
      var ef = active[s];
      var secLabel = ef.remaining >= 10 ? Math.ceil(ef.remaining) + 's' : ef.remaining.toFixed(1) + 's';
      var pctBucket = ef.duration > 0 ? Math.round((ef.remaining / ef.duration) * 36) : 36;
      sigParts.push(ef.id + ':' + secLabel + ':' + pctBucket + ':' + (ef.stacks || 1) + ':' + Math.round(ef.shieldAmount || 0));
    }
    var nextSig = sigParts.join('|');
    if (nextSig === lastHudSignature) return;
    lastHudSignature = nextSig;

    container.classList.remove('hidden');
    container.innerHTML = '';

    var maxHud = Math.min(8, active.length);
    for (var j = 0; j < maxHud; j += 1) {
      var item = active[j];
      var ratio = item.duration > 0 ? Math.max(0, Math.min(1, item.remaining / item.duration)) : 1;
      var deg = Math.round(ratio * 360);
      var hex = item.hex || '#38bdf8';

      var chip = document.createElement('div');
      chip.className = 'hud-effect-chip';
      chip.title = item.name || item.id;

      var ring = document.createElement('div');
      ring.className = 'hud-effect-ring';
      ring.style.background = 'conic-gradient(' + hex + ' ' + deg + 'deg, rgba(15, 23, 42, 0.85) 0deg)';
      ring.style.boxShadow = '0 0 10px ' + hex + '66';

      var core = document.createElement('div');
      core.className = 'hud-effect-core';
      core.style.color = hex;
      core.innerHTML = getSvgMarkup(item.icon);
      ring.appendChild(core);

      if ((item.stacks || 1) > 1) {
        var stackBadge = document.createElement('span');
        stackBadge.className = 'hud-effect-stack';
        stackBadge.textContent = 'x' + item.stacks;
        ring.appendChild(stackBadge);
      }

      var timerEl = document.createElement('span');
      timerEl.className = 'hud-effect-time';
      if (item.id === 'temporary_shield' && item.shieldAmount > 0) {
        timerEl.textContent = Math.round(item.shieldAmount) + ' · ' + Math.ceil(item.remaining) + 's';
      } else {
        timerEl.textContent = (item.remaining >= 10 ? Math.ceil(item.remaining) : item.remaining.toFixed(1)) + 's';
      }

      chip.appendChild(ring);
      chip.appendChild(timerEl);
      container.appendChild(chip);
    }
  }

  return {
    getSvgMarkup: getSvgMarkup,
    drawCanvasIcon: drawCanvasIcon,
    renderEntityEffects: renderEntityEffects,
    renderHudActiveEffects: renderHudActiveEffects,
  };
})();

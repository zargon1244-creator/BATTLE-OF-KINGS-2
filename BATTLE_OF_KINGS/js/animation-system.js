/**
 * BATTLE OF KINGS — Unified Hero, Skill, Event & Projectile Animation System
 * Shared by Arena Mode and Classic 5v5 MOBA Mode.
 * Preserves gameplay timings while providing windup/active-contact/recovery kinematics,
 * idle breathing, walk/run cycle, hit squash/shake, knockback/stun wobble, and event bursts.
 */
window.BOK = window.BOK || {};

window.BOK.AnimSystem = (function () {
  var _clock = 0;

  function ensureAnimState(entity) {
    if (!entity) return null;
    if (!entity._anim) {
      entity._anim = {
        phase: Math.random() * Math.PI * 2,
        walkCycle: 0,
        walkSpeedRatio: 0,
        action: null,
        hitTimer: 0,
        hitDur: 0.16,
        hitAngle: 0,
        hitIntensity: 0,
        knockbackTimer: 0,
        knockbackDur: 0.22,
        knockbackAngle: 0,
        event: null,
        displayHp: typeof entity.hp === 'number' ? entity.hp : 100,
        lastAlive: entity.alive !== false,
        lastLevel: entity.level || 1,
        pose: {
          offsetX: 0,
          offsetY: 0,
          breatheScale: 1,
          stretchX: 1,
          stretchY: 1,
          weaponAngleOffset: 0,
          weaponThrustOffset: 0,
          bodyTilt: 0,
          alpha: 1,
          eventGlow: null,
          eventScale: 1,
        },
      };
    }
    return entity._anim;
  }

  function startAction(entity, cfg) {
    var st = ensureAnimState(entity);
    if (!st) return null;
    var o = cfg || {};
    var kind = o.kind || 'swing';
    var dur = Math.max(0.12, Number(o.duration) || (kind === 'thrust' ? 0.28 : kind === 'cast' ? 0.34 : 0.24));
    var windupRatio = typeof o.windupRatio === 'number' ? o.windupRatio : 0.26;
    var activeRatio = typeof o.activeRatio === 'number' ? o.activeRatio : 0.4;

    st.action = {
      kind: kind,
      slot: o.slot || 'attack',
      angle: typeof o.angle === 'number' ? o.angle : entity.angle || 0,
      timer: 0,
      duration: dur,
      windupRatio: Math.max(0.08, Math.min(0.45, windupRatio)),
      activeRatio: Math.max(0.2, Math.min(0.6, activeRatio)),
      reach: typeof o.reach === 'number' ? o.reach : 1.0,
      arcSweep: typeof o.arcSweep === 'number' ? o.arcSweep : 1.1,
      contactTriggered: false,
      onContact: typeof o.onContact === 'function' ? o.onContact : null,
      color: o.color || (entity.hero && entity.hero.color) || '#00e5ff',
    };
    return st.action;
  }

  function triggerHitReaction(entity, attackerAngle, intensity) {
    var st = ensureAnimState(entity);
    if (!st) return;
    st.hitTimer = 0.16;
    st.hitDur = 0.16;
    st.hitAngle = typeof attackerAngle === 'number' ? attackerAngle : 0;
    st.hitIntensity = Math.max(0.4, Math.min(2.0, intensity || 1.0));
  }

  function triggerKnockback(entity, angle, duration) {
    var st = ensureAnimState(entity);
    if (!st) return;
    st.knockbackDur = Math.max(0.12, duration || 0.22);
    st.knockbackTimer = st.knockbackDur;
    st.knockbackAngle = typeof angle === 'number' ? angle : 0;
  }

  function triggerEventAnim(entity, type, duration) {
    var st = ensureAnimState(entity);
    if (!st) return;
    var defaultDur = type === 'death' ? 0.55 : type === 'transform' ? 0.7 : 0.5;
    st.event = {
      type: type || 'levelup',
      timer: 0,
      duration: Math.max(0.15, duration || defaultDur),
    };
  }

  function updateEntityAnimation(entity, dt, vx, vy) {
    var st = ensureAnimState(entity);
    if (!st) return null;
    var stepDt = Math.max(0, Math.min(0.08, dt || 0.016));
    _clock += stepDt;

    // Detect implicit lifecycle transitions safely across both Arena & Classic 5v5
    var curAlive = entity.alive !== false;
    if (st.lastAlive && !curAlive) {
      triggerEventAnim(entity, 'death', 0.5);
    } else if (!st.lastAlive && curAlive) {
      triggerEventAnim(entity, 'respawn', 0.45);
      st.displayHp = typeof entity.hp === 'number' ? entity.hp : entity.maxHp || 100;
    }
    st.lastAlive = curAlive;

    var curLevel = entity.level || 1;
    if (curLevel > st.lastLevel && curAlive) {
      triggerEventAnim(entity, 'levelup', 0.55);
    }
    st.lastLevel = curLevel;

    // Delayed white/gold HP damage trail smoothing
    if (typeof entity.hp === 'number') {
      if (entity.hp > st.displayHp) {
        st.displayHp = entity.hp;
      } else if (st.displayHp > entity.hp) {
        var drainRate = Math.max(35, (entity.maxHp || 500) * 0.45);
        st.displayHp = Math.max(entity.hp, st.displayHp - drainRate * stepDt);
      }
    }

    var speed = Math.hypot(vx || 0, vy || 0);
    st.walkSpeedRatio = Math.min(1.3, speed / 220);
    st.phase += stepDt * (3.1 + st.walkSpeedRatio * 7.2);
    if (st.walkSpeedRatio > 0.08) {
      st.walkCycle += stepDt * (6.5 + st.walkSpeedRatio * 5.0);
    }

    var pose = st.pose;
    pose.offsetX = 0;
    pose.offsetY = st.walkSpeedRatio > 0.08
      ? Math.sin(st.walkCycle * 2) * 1.9 * st.walkSpeedRatio
      : Math.sin(st.phase) * 0.9;
    pose.breatheScale = 1 + Math.sin(st.phase) * (st.walkSpeedRatio > 0.1 ? 0.015 : 0.024);
    pose.stretchX = pose.breatheScale;
    pose.stretchY = pose.breatheScale;
    pose.weaponAngleOffset = Math.sin(st.phase * 0.9) * 0.05;
    pose.weaponThrustOffset = 0;
    pose.bodyTilt = st.walkSpeedRatio > 0.1 ? Math.sin(st.walkCycle) * 0.05 * st.walkSpeedRatio : 0;
    pose.alpha = 1;
    pose.eventGlow = null;
    pose.eventScale = 1;

    // Active attack / skill animation kinematics
    if (st.action) {
      var act = st.action;
      act.timer += stepDt;
      var prog = Math.min(1, act.timer / act.duration);
      var wEnd = act.windupRatio;
      var aEnd = Math.min(0.92, act.windupRatio + act.activeRatio);

      if (!act.contactTriggered && prog >= wEnd) {
        act.contactTriggered = true;
        if (act.onContact) {
          try {
            act.onContact(entity, act);
          } catch (_e) {
            // Preserve frame stability
          }
        }
      }

      if (act.kind === 'thrust') {
        if (prog < wEnd) {
          var wp = prog / wEnd;
          pose.weaponThrustOffset = -9 * act.reach * wp;
          pose.stretchX = 1 - 0.06 * wp;
          pose.stretchY = 1 + 0.05 * wp;
        } else if (prog < aEnd) {
          var ap = (prog - wEnd) / (aEnd - wEnd);
          var snap = Math.sin(ap * Math.PI * 0.5);
          pose.weaponThrustOffset = 20 * act.reach * snap;
          pose.stretchX = 1 + 0.12 * snap;
          pose.stretchY = 1 - 0.08 * snap;
          pose.offsetX += Math.cos(act.angle) * 5 * snap;
          pose.offsetY += Math.sin(act.angle) * 5 * snap;
        } else {
          var rp = 1 - (prog - aEnd) / Math.max(0.01, 1 - aEnd);
          pose.weaponThrustOffset = 20 * act.reach * rp * 0.65;
        }
      } else if (act.kind === 'recoil') {
        if (prog < wEnd) {
          var rw = prog / wEnd;
          pose.weaponThrustOffset = 3 * rw;
        } else if (prog < aEnd) {
          var ra = (prog - wEnd) / (aEnd - wEnd);
          var kick = Math.sin(ra * Math.PI);
          pose.weaponThrustOffset = -7 * kick;
          pose.weaponAngleOffset -= 0.18 * kick;
          pose.offsetX -= Math.cos(act.angle) * 3.5 * kick;
          pose.offsetY -= Math.sin(act.angle) * 3.5 * kick;
        }
      } else if (act.kind === 'spin') {
        pose.weaponAngleOffset = prog * Math.PI * 4;
        pose.weaponThrustOffset = 6 * Math.sin(prog * Math.PI);
      } else if (act.kind === 'dash') {
        var dashPulse = Math.sin(prog * Math.PI);
        pose.stretchX = 1 + 0.16 * dashPulse;
        pose.stretchY = 1 - 0.1 * dashPulse;
        pose.weaponThrustOffset = 8 * dashPulse;
      } else if (act.kind === 'cast' || act.kind === 'channel') {
        var castPulse = Math.sin(prog * Math.PI);
        pose.stretchX = 1 - 0.06 * castPulse;
        pose.stretchY = 1 + 0.09 * castPulse;
        pose.weaponThrustOffset = 7 * castPulse;
        pose.weaponAngleOffset -= 0.35 * castPulse;
      } else {
        // swing
        var halfSweep = (act.arcSweep || 1.1) * 0.65;
        if (prog < wEnd) {
          var sw = prog / wEnd;
          pose.weaponAngleOffset = -halfSweep * sw;
          pose.weaponThrustOffset = -3 * sw;
        } else if (prog < aEnd) {
          var sa = (prog - wEnd) / (aEnd - wEnd);
          pose.weaponAngleOffset = -halfSweep + halfSweep * 2.1 * sa;
          pose.weaponThrustOffset = 6 * Math.sin(sa * Math.PI);
        } else {
          var sr = 1 - (prog - aEnd) / Math.max(0.01, 1 - aEnd);
          pose.weaponAngleOffset = halfSweep * 1.1 * sr;
        }
      }

      if (prog >= 1) {
        st.action = null;
      }
    }

    // Hit squash & micro recoil
    if (st.hitTimer > 0) {
      st.hitTimer = Math.max(0, st.hitTimer - stepDt);
      var hpct = st.hitTimer / (st.hitDur || 0.16);
      pose.offsetX += Math.cos(st.hitAngle) * 4 * st.hitIntensity * hpct;
      pose.offsetY += Math.sin(st.hitAngle) * 4 * st.hitIntensity * hpct;
      pose.stretchX *= 1 - 0.1 * hpct;
      pose.stretchY *= 1 + 0.12 * hpct;
    }

    // Knockback lean
    if (st.knockbackTimer > 0) {
      st.knockbackTimer = Math.max(0, st.knockbackTimer - stepDt);
      var kpct = st.knockbackTimer / (st.knockbackDur || 0.22);
      pose.offsetX += Math.cos(st.knockbackAngle) * 7 * kpct;
      pose.offsetY += Math.sin(st.knockbackAngle) * 7 * kpct;
      pose.bodyTilt += 0.24 * kpct;
    }

    // Stun / Freeze wobble
    if ((entity.stunTimer || 0) > 0 || (entity.freezeTimer || 0) > 0) {
      pose.offsetX += Math.sin(_clock * 38 + st.phase) * ((entity.freezeTimer || 0) > 0 ? 1.0 : 2.1);
    }

    // Event animations (levelup, transform, death, respawn, victory, defeat)
    if (st.event) {
      var ev = st.event;
      ev.timer += stepDt;
      var ep = Math.min(1, ev.timer / ev.duration);
      if (ev.type === 'death') {
        pose.eventScale = Math.max(0.25, 1 - ep * 0.72);
        pose.alpha = Math.max(0, 1 - ep);
        pose.bodyTilt += ep * 0.65;
      } else if (ev.type === 'respawn') {
        pose.eventScale = 0.55 + Math.sin(ep * Math.PI * 0.5) * 0.45;
        pose.alpha = Math.min(1, ep * 1.4);
        pose.eventGlow = '#38bdf8';
      } else if (ev.type === 'transform') {
        pose.eventScale = 1 + Math.sin(ep * Math.PI) * 0.22;
        pose.eventGlow = '#f59e0b';
      } else if (ev.type === 'victory') {
        pose.eventScale = 1 + Math.sin(ep * Math.PI) * 0.14;
        pose.eventGlow = '#22ff88';
      } else {
        // levelup
        pose.eventScale = 1 + Math.sin(ep * Math.PI) * 0.16;
        pose.eventGlow = '#facc15';
      }
      if (ep >= 1) {
        st.event = null;
      }
    }

    return pose;
  }

  function renderProjectileItem(ctx, pr, settings) {
    if (!ctx || !pr) return;
    var VfxConfig = window.BOK.VfxConfig;
    var cfg = VfxConfig ? VfxConfig.getEffectiveConfig(settings) : { trailScale: 1, glowScale: 1 };
    var ang = pr.angle || Math.atan2(pr.vy || 0, pr.vx || 0);
    var r = pr.radius || 7;
    var color = pr.color || '#00e5ff';

    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(ang);
    ctx.shadowColor = color;
    ctx.shadowBlur = (pr.isLastBullet ? 18 : 10) * Math.max(0.4, cfg.glowScale || 1);

    var tailLen = (pr.isLastBullet ? 50 : pr.pierce ? 34 : 22) * Math.max(0.5, cfg.trailScale || 1);
    var grad = ctx.createLinearGradient(-tailLen, 0, r, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.6, color);
    grad.addColorStop(1, '#ffffff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-tailLen, 0);
    ctx.lineTo(0, -r * 0.9);
    ctx.lineTo(r * 1.55, 0);
    ctx.lineTo(0, r * 0.9);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  function renderEffectItem(ctx, ef, t, settings) {
    if (!ctx || !ef) return;
    var VfxConfig = window.BOK.VfxConfig;
    var cfg = VfxConfig ? VfxConfig.getEffectiveConfig(settings) : { glowScale: 1 };

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.shadowColor = ef.color || '#00e5ff';
    ctx.shadowBlur = 12 * Math.max(0.35, cfg.glowScale || 1);

    if (ef.type === 'ring') {
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, (ef.maxRadius || 60) * (0.25 + t * 0.75), 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#00e5ff';
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - t * 0.4));
      ctx.stroke();
    } else if (ef.type === 'arc') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.angle || 0);
      var spread = (ef.arc || 1.2) * 0.55;
      var rad = ef.radius || 75;
      ctx.beginPath();
      ctx.arc(0, 0, rad, -spread, spread);
      ctx.arc(-rad * 0.14, 0, rad * 0.88, spread, -spread, true);
      ctx.closePath();
      ctx.fillStyle = ef.color || '#00e5ff';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    } else if (ef.type === 'dash_trail') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.angle || 0);
      var len = ef.length || 140;
      for (var st = -2; st <= 2; st += 1) {
        ctx.beginPath();
        ctx.moveTo(0, st * 7);
        ctx.lineTo(len * (1 - Math.abs(st) * 0.12), st * 3);
        ctx.strokeStyle = st === 0 ? '#ffffff' : ef.color || '#00e5ff';
        ctx.lineWidth = st === 0 ? 4.5 : 2.2;
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type === 'whirlwind') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate((ef.angleOffset || 0) + t * 6.5);
      var rWhirl = (ef.maxRadius || 90) * (0.72 + t * 0.28);
      for (var w = 0; w < 3; w += 1) {
        var wa = w * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(0, 0, rWhirl, wa, wa + 1.35);
        ctx.strokeStyle = w % 2 === 0 ? ef.color || '#00e5ff' : '#ffffff';
        ctx.lineWidth = 5 * (1 - t * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type === 'crystal_pillar') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      var cpR = ef.maxRadius || 80;
      if (ef.beam) {
        var bw = cpR * 0.48 * (1 - t * 0.4);
        var beamGrad = ctx.createLinearGradient(-bw, 0, bw, 0);
        beamGrad.addColorStop(0, 'rgba(255,255,255,0)');
        beamGrad.addColorStop(0.5, '#ffffff');
        beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-bw, -260, bw * 2, 260);
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, cpR * (0.5 + t * 0.5), cpR * 0.35, 0, 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#00e5ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      for (var sp = -2; sp <= 2; sp += 1) {
        var sh = (1 - Math.abs(sp) * 0.22) * cpR * 1.15;
        ctx.beginPath();
        ctx.moveTo(sp * 14 - 8, 4);
        ctx.lineTo(sp * 14, -sh);
        ctx.lineTo(sp * 14 + 8, 4);
        ctx.closePath();
        ctx.fillStyle = sp === 0 ? '#ffffff' : ef.color || '#00e5ff';
        ctx.fill();
      }
      ctx.restore();
    } else if (ef.type === 'sword_storm') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      var ssR = ef.maxRadius || 120;
      ctx.beginPath();
      ctx.arc(0, 0, ssR, 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#00e5ff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      for (var sw = 0; sw < 4; sw += 1) {
        var sa = sw * (Math.PI * 0.5) + t * 4.5;
        var sx = Math.cos(sa) * (ssR * 0.72);
        var sy = Math.sin(sa) * (ssR * 0.72);
        ctx.fillStyle = '#cffafe';
        ctx.strokeStyle = ef.color || '#00e5ff';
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
      ctx.save();
      ctx.translate(ef.x, ef.y);
      var ebR = ef.maxRadius || 95;
      for (var ray = 0; ray < 8; ray += 1) {
        var ra = (ray / 8) * Math.PI * 2 + t * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ra - 0.14) * ebR * 0.35, Math.sin(ra - 0.14) * ebR * 0.35);
        ctx.lineTo(Math.cos(ra) * ebR, Math.sin(ra) * ebR);
        ctx.lineTo(Math.cos(ra + 0.14) * ebR * 0.35, Math.sin(ra + 0.14) * ebR * 0.35);
        ctx.closePath();
        ctx.fillStyle = ray % 2 === 0 ? ef.color || '#ff2244' : '#ffffff';
        ctx.fill();
      }
      ctx.restore();
    } else if (ef.type === 'magic_circle') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(t * 2.4);
      var mr = ef.maxRadius || 160;
      ctx.beginPath();
      ctx.arc(0, 0, mr, 0, Math.PI * 2);
      ctx.arc(0, 0, mr * 0.74, 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#a855f7';
      ctx.lineWidth = 2.6;
      ctx.stroke();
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
      ctx.save();
      ctx.translate(ef.x, ef.y);
      var hr = ef.maxRadius || 36;
      ctx.beginPath();
      ctx.arc(0, 0, hr * (0.7 + t * 0.3), 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#facc15';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      for (var ch = 0; ch < 4; ch += 1) {
        var ca = ch * (Math.PI * 0.5);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * 12, Math.sin(ca) * 12);
        ctx.lineTo(Math.cos(ca) * (hr + 8), Math.sin(ca) * (hr + 8));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type === 'lightning_chain') {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ef.x, ef.y);
      var midX = (ef.x + (ef.tx || ef.x)) * 0.5 + Math.sin(t * 24) * 12;
      var midY = (ef.y + (ef.ty || ef.y)) * 0.5 + Math.cos(t * 21) * 12;
      ctx.lineTo(midX, midY);
      ctx.lineTo(ef.tx || ef.x, ef.ty || ef.y);
      ctx.stroke();
      ctx.restore();
    } else if (ef.type === 'vine_root') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      var vr = ef.maxRadius || 85;
      ctx.beginPath();
      ctx.arc(0, 0, vr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 255, 136, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#22ff88';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      for (var v = 0; v < 6; v += 1) {
        var va = (v / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(va + 0.4) * vr * 0.5,
          Math.sin(va + 0.4) * vr * 0.5,
          Math.cos(va) * vr * 0.9,
          Math.sin(va) * vr * 0.9
        );
        ctx.stroke();
      }
      ctx.restore();
    } else if (ef.type === 'ray') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.angle || 0);
      var rayLen = ef.length || 160;
      var rayGrad = ctx.createLinearGradient(0, 0, rayLen, 0);
      rayGrad.addColorStop(0, ef.color || '#f59e0b');
      rayGrad.addColorStop(0.7, '#fef08a');
      rayGrad.addColorStop(1, '#ffffff');
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = Math.max(2, 9 * (1 - t * 0.65));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(rayLen, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(rayLen + 10, 0);
      ctx.lineTo(rayLen - 14, -7 * (1 - t * 0.5));
      ctx.lineTo(rayLen - 8, 0);
      ctx.lineTo(rayLen - 14, 7 * (1 - t * 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (ef.type === 'shockwave') {
      var swR = (ef.maxRadius || 100) * (0.2 + t * 0.8);
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, swR, 0, Math.PI * 2);
      ctx.strokeStyle = ef.color || '#f59e0b';
      ctx.lineWidth = Math.max(1.5, 5.5 * (1 - t * 0.7));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ef.x, ef.y, swR * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, 2.5 * (1 - t));
      ctx.stroke();
    } else if (ef.type === 'slash') {
      ctx.save();
      ctx.translate(ef.x, ef.y);
      ctx.rotate(ef.angle || 0);
      var slR = ef.maxRadius || 45;
      ctx.beginPath();
      ctx.arc(0, 0, slR * (0.65 + t * 0.35), -0.95, 0.95);
      ctx.strokeStyle = ef.color || '#f59e0b';
      ctx.lineWidth = Math.max(1.5, 5 * (1 - t * 0.55));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, slR * (0.55 + t * 0.35), -0.65, 0.65);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function getEntityPose(entity) {
    if (!entity) {
      return {
        offsetX: 0, offsetY: 0, stretchX: 1, stretchY: 1, bodyTilt: 0,
        weaponAngleOffset: 0, weaponThrustOffset: 0, eventScale: 1, eventGlow: 0, alpha: 1
      };
    }
    if (entity._animState && entity._animState.pose) {
      return entity._animState.pose;
    }
    return updateEntityAnimation(entity, 0, 0, 0);
  }

  function triggerDeathAnimation(entity, duration) {
    triggerEventAnim(entity, 'death', duration || 0.8);
  }

  return {
    ensureAnimState: ensureAnimState,
    getEntityPose: getEntityPose,
    startAction: startAction,
    triggerHitReaction: triggerHitReaction,
    triggerKnockback: triggerKnockback,
    triggerEventAnim: triggerEventAnim,
    triggerEventAnimation: triggerEventAnim,
    triggerDeathAnimation: triggerDeathAnimation,
    updateEntityAnimation: updateEntityAnimation,
    renderProjectileItem: renderProjectileItem,
    renderEffectItem: renderEffectItem,
  };
})();

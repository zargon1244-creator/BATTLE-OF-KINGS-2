/**
 * BATTLE OF KINGS — Classic 5v5 MOBA Structures, Minion Waves, Turrets, Cores & Jungle Camps
 */
window.BOK = window.BOK || {};

window.BOK.MobaEntities = (function () {
  var Data = window.BOK.MobaData;
  var Map = window.BOK.MobaMap;

  var MAX_MINIONS = 84;

  function createTurrets() {
    var list = [];
    for (var i = 0; i < Data.TURRETS.length; i += 1) {
      var def = Data.TURRETS[i];
      var hp = def.tier === 1 ? 1900 : def.tier === 2 ? 2400 : 2900;
      list.push({
        id: def.id,
        team: def.team,
        lane: def.lane,
        tier: def.tier,
        name: def.name,
        x: def.x,
        y: def.y,
        radius: 30,
        range: 345,
        hp: hp,
        maxHp: hp,
        damage: def.tier === 1 ? 95 : def.tier === 2 ? 120 : 145,
        defense: 14 + def.tier * 4,
        attackInterval: 1.15,
        attackTimer: 0.4,
        requires: def.requires || null,
        targetId: null,
        targetType: null,
        aggroFlash: 0,
        alive: true,
        isStructure: true,
      });
    }
    return list;
  }

  function createCores() {
    var b = Data.BASES.blue.core;
    var r = Data.BASES.red.core;
    return [
      {
        id: b.id,
        team: 'blue',
        name: 'Blue Crystal Core',
        x: b.x,
        y: b.y,
        radius: b.radius,
        hp: b.maxHp,
        maxHp: b.maxHp,
        defense: b.defense,
        range: 360,
        damage: 140,
        attackInterval: 1.1,
        attackTimer: 0.5,
        targetId: null,
        alive: true,
        isCore: true,
        isStructure: true,
      },
      {
        id: r.id,
        team: 'red',
        name: 'Red Crystal Core',
        x: r.x,
        y: r.y,
        radius: r.radius,
        hp: r.maxHp,
        maxHp: r.maxHp,
        defense: r.defense,
        range: 360,
        damage: 140,
        attackInterval: 1.1,
        attackTimer: 0.5,
        targetId: null,
        alive: true,
        isCore: true,
        isStructure: true,
      },
    ];
  }

  function createJungleCamps() {
    var list = [];
    for (var i = 0; i < Data.JUNGLE_CAMPS.length; i += 1) {
      var def = Data.JUNGLE_CAMPS[i];
      var delayed = Boolean(def.initialDelaySeconds && def.initialDelaySeconds > 0);
      list.push({
        id: def.id,
        team: 'neutral',
        teamSide: def.teamSide,
        name: def.name,
        kind: def.kind,
        isBoss: Boolean(def.isBoss),
        isJungleMonster: true,
        homeX: def.x,
        homeY: def.y,
        x: def.x,
        y: def.y,
        radius: def.radius,
        hp: delayed ? 0 : def.maxHp,
        maxHp: def.maxHp,
        baseDamage: def.damage,
        damage: def.damage,
        defense: def.defense,
        speed: def.isBoss ? 120 : 145,
        attackRange: def.isBoss ? 115 : 80,
        leashRange: def.isBoss ? 360 : 300,
        attackInterval: def.isBoss ? 1.45 : 1.25,
        attackTimer: 0,
        xpReward: def.xpReward,
        goldReward: def.goldReward,
        teamGoldBonus: def.teamGoldBonus || 0,
        respawnSeconds: def.respawnSeconds,
        respawnTimer: delayed ? def.initialDelaySeconds : 0,
        buffId: def.buffId || null,
        color: def.color,
        alive: !delayed,
        returningHome: false,
        aggroTargetId: null,
        aggroTimer: 0,
        angle: 0,
        statuses: [],
        lastHitById: null,
      });
    }
    return list;
  }

  function getTurretById(turrets, id) {
    for (var i = 0; i < turrets.length; i += 1) {
      if (turrets[i].id === id) return turrets[i];
    }
    return null;
  }

  function isTurretVulnerable(turret, turrets) {
    if (!turret || !turret.alive) return false;
    if (!turret.requires) return true;
    var req = getTurretById(turrets, turret.requires);
    return !req || !req.alive;
  }

  function isCoreVulnerable(core, turrets) {
    if (!core || !core.alive) return false;
    for (var i = 0; i < turrets.length; i += 1) {
      var t = turrets[i];
      if (t.team === core.team && t.tier === 3 && !t.alive) {
        return true;
      }
    }
    return false;
  }

  function createMinion(id, team, laneId, kind, matchMinutes, spawnOffset) {
    var lane = Data.LANES[laneId];
    var wps = lane.waypoints;
    var startIdx = team === 'blue' ? 0 : wps.length - 1;
    var startWp = wps[startIdx];
    var scale = 1 + Math.min(1.4, matchMinutes * 0.08);
    var isSiege = kind === 'siege';
    var isRanged = kind === 'ranged';

    var baseHp = isSiege ? 390 : isRanged ? 145 : 210;
    var baseDmg = isSiege ? 28 : isRanged ? 18 : 13;
    var hp = Math.round(baseHp * scale);

    var startX = startWp.x + (spawnOffset ? spawnOffset.x : 0);
    var startY = startWp.y + (spawnOffset ? spawnOffset.y : 0);

    var minion = {
      id: id,
      team: team,
      lane: laneId,
      kind: kind,
      isMinion: true,
      x: startX,
      y: startY,
      _prevX: startX,
      _prevY: startY,
      radius: isSiege ? 16 : 12,
      hp: hp,
      maxHp: hp,
      damage: Math.round(baseDmg * scale),
      defense: isSiege ? 6 : 2,
      speed: 132,
      attackRange: isSiege ? 195 : isRanged ? 185 : 52,
      attackInterval: isSiege ? 1.35 : 1.05,
      attackTimer: 0.25,
      wpIndex: team === 'blue' ? 1 : wps.length - 2,
      goldReward: isSiege ? 42 : isRanged ? 22 : 25,
      xpReward: isSiege ? 48 : 28,
      angle: team === 'blue' ? -Math.PI * 0.25 : Math.PI * 0.75,
      alive: true,
      hitFlash: 0,
      deathAnimTimer: 0,
      statuses: [],
      effects: [],
    };
    if (window.BOK.AnimSystem && window.BOK.AnimSystem.ensureAnimState) {
      window.BOK.AnimSystem.ensureAnimState(minion);
    }
    return minion;
  }

  function spawnWave(state) {
    if (!state || state.minions.length >= MAX_MINIONS) return;
    state.waveNumber += 1;
    var matchMinutes = state.elapsedSec / 60;
    var isSiegeWave = state.waveNumber % 3 === 0;
    var lanes = ['top', 'mid', 'bot'];
    var teams = ['blue', 'red'];

    for (var ti = 0; ti < teams.length; ti += 1) {
      var team = teams[ti];
      for (var li = 0; li < lanes.length; li += 1) {
        var laneId = lanes[li];
        var waveKinds = isSiegeWave
          ? ['melee', 'melee', 'ranged', 'siege']
          : ['melee', 'melee', 'ranged'];

        for (var k = 0; k < waveKinds.length; k += 1) {
          if (state.minions.length >= MAX_MINIONS) break;
          state.minionCounter += 1;
          var spreadAngle = (k / waveKinds.length) * Math.PI * 2;
          var offset = {
            x: Math.cos(spreadAngle) * 26,
            y: Math.sin(spreadAngle) * 26,
          };
          state.minions.push(
            createMinion(
              'min_' + state.minionCounter,
              team,
              laneId,
              waveKinds[k],
              matchMinutes,
              offset
            )
          );
        }
      }
    }
  }

  function getLaneTargetListForMinion(minion, state) {
    var enemies = [];
    for (var m = 0; m < state.minions.length; m += 1) {
      var om = state.minions[m];
      if (om.alive && om.team !== minion.team) enemies.push(om);
    }
    for (var t = 0; t < state.turrets.length; t += 1) {
      var tur = state.turrets[t];
      if (tur.alive && tur.team !== minion.team && isTurretVulnerable(tur, state.turrets)) {
        enemies.push(tur);
      }
    }
    for (var c = 0; c < state.cores.length; c += 1) {
      var core = state.cores[c];
      if (core.alive && core.team !== minion.team && isCoreVulnerable(core, state.turrets)) {
        enemies.push(core);
      }
    }
    for (var f = 0; f < state.fighters.length; f += 1) {
      var hero = state.fighters[f];
      if (
        hero.alive &&
        hero.team !== minion.team &&
        Map.canObserverSeeTarget(minion.team, hero, state.fighters, state.turrets, state.minions, state.revealZones)
      ) {
        enemies.push(hero);
      }
    }
    return enemies;
  }

  function updateMinions(state, dt, callbacks) {
    var AnimSystem = window.BOK.AnimSystem;
    for (var i = state.minions.length - 1; i >= 0; i -= 1) {
      var m = state.minions[i];
      if (!m.alive) {
        if (m.deathAnimTimer > 0) {
          m.deathAnimTimer = Math.max(0, m.deathAnimTimer - dt);
          if (AnimSystem) {
            AnimSystem.updateEntityAnimation(m, dt, 0, 0);
          }
          continue;
        }
        state.minions.splice(i, 1);
        continue;
      }

      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.attackTimer > 0) m.attackTimer -= dt;

      var prevX = typeof m._prevX === 'number' ? m._prevX : m.x;
      var prevY = typeof m._prevY === 'number' ? m._prevY : m.y;

      // Priority: enemy minions -> enemy structures -> enemy heroes
      var bestTarget = null;
      var bestScore = Infinity;
      var aggroRadius = 290;
      var potential = getLaneTargetListForMinion(m, state);

      for (var p = 0; p < potential.length; p += 1) {
        var cand = potential[p];
        var d = Math.hypot(cand.x - m.x, cand.y - m.y) - (cand.radius || 14);
        if (d > aggroRadius) continue;
        var priorityBias = cand.isMinion ? 0 : cand.isStructure ? 45 : 95;
        var score = d + priorityBias;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = cand;
        }
      }

      if (bestTarget) {
        var distToTarget = Math.hypot(bestTarget.x - m.x, bestTarget.y - m.y) - (bestTarget.radius || 14);
        m.angle = Math.atan2(bestTarget.y - m.y, bestTarget.x - m.x);

        if (distToTarget <= m.attackRange) {
          if (m.attackTimer <= 0) {
            m.attackTimer = m.attackInterval;
            var mColor = m.team === 'blue' ? '#38bdf8' : '#ff2e93';
            if (AnimSystem && AnimSystem.startAction) {
              AnimSystem.startAction(m, {
                kind: m.kind === 'melee' ? 'swing' : 'recoil',
                slot: 'attack',
                angle: m.angle,
                duration: 0.28,
                arcSweep: m.kind === 'melee' ? 1.25 : 0.7,
                reach: m.kind === 'siege' ? 1.1 : 0.9,
                color: mColor,
              });
            }
            if (m.kind === 'ranged' || m.kind === 'siege') {
              state.projectiles.push({
                id: 'mp_' + (++state.projCounter),
                ownerId: m.id,
                ownerTeam: m.team,
                isMinionShot: true,
                x: m.x + Math.cos(m.angle) * (m.radius + 4),
                y: m.y + Math.sin(m.angle) * (m.radius + 4),
                vx: Math.cos(m.angle) * 440,
                vy: Math.sin(m.angle) * 440,
                radius: m.kind === 'siege' ? 7 : 5,
                damage: m.damage,
                color: mColor,
                ttl: 0.75,
                targetId: bestTarget.id,
              });
            } else if (callbacks && callbacks.applyDamageToEntity) {
              if (state.effects && state.effects.length < 180) {
                state.effects.push({
                  type: 'arc',
                  x: m.x,
                  y: m.y,
                  angle: m.angle,
                  radius: m.radius + 20,
                  arc: 1.1,
                  color: mColor,
                  life: 0.18,
                  maxLife: 0.18,
                  ttl: 0.18,
                  maxTtl: 0.18,
                });
              }
              callbacks.applyDamageToEntity(bestTarget, m.damage, m, 'Minion Strike', { isMinion: true });
            }
          }
        } else {
          m.x += Math.cos(m.angle) * m.speed * dt;
          m.y += Math.sin(m.angle) * m.speed * dt;
          Map.clampPosition(m, m.radius);
        }
      } else {
        // March along lane waypoints toward enemy base
        var wps = Data.LANES[m.lane].waypoints;
        var wp = wps[m.wpIndex] || wps[0];
        var dx = wp.x - m.x;
        var dy = wp.y - m.y;
        var wpDist = Math.hypot(dx, dy);

        if (wpDist < 42) {
          if (m.team === 'blue' && m.wpIndex < wps.length - 1) m.wpIndex += 1;
          else if (m.team === 'red' && m.wpIndex > 0) m.wpIndex -= 1;
          wp = wps[m.wpIndex] || wp;
          dx = wp.x - m.x;
          dy = wp.y - m.y;
          wpDist = Math.hypot(dx, dy);
        }

        if (wpDist > 4) {
          m.angle = Math.atan2(dy, dx);
          m.x += (dx / wpDist) * m.speed * dt;
          m.y += (dy / wpDist) * m.speed * dt;
          Map.clampPosition(m, m.radius);
        }
      }

      if (AnimSystem) {
        var mvx = dt > 0 ? (m.x - prevX) / dt : 0;
        var mvy = dt > 0 ? (m.y - prevY) / dt : 0;
        AnimSystem.updateEntityAnimation(m, dt, mvx, mvy);
      }
      m._prevX = m.x;
      m._prevY = m.y;
    }
  }

  function chooseTurretTarget(turret, state) {
    var enemyTeam = turret.team === 'blue' ? 'red' : 'blue';
    var bestAggressor = null;
    var bestAggroDist = Infinity;

    // 1. Check enemy heroes inside range who recently attacked an ally hero in turret range
    for (var f = 0; f < state.fighters.length; f += 1) {
      var hero = state.fighters[f];
      if (!hero.alive || hero.team !== enemyTeam) continue;
      if (hero.untargetableTimer > 0) continue;
      var dHero = Math.hypot(hero.x - turret.x, hero.y - turret.y);
      if (dHero > turret.range) continue;
      if (hero.towerAggroTimer > 0 && hero.towerAggroTargetTeam === turret.team) {
        if (dHero < bestAggroDist) {
          bestAggroDist = dHero;
          bestAggressor = hero;
        }
      }
    }
    if (bestAggressor) return bestAggressor;

    // 2. Keep previous target if still valid and alive in range
    if (turret.targetId) {
      var prev = null;
      if (turret.targetType === 'minion') {
        for (var pm = 0; pm < state.minions.length; pm += 1) {
          if (state.minions[pm].id === turret.targetId) {
            prev = state.minions[pm];
            break;
          }
        }
      } else if (turret.targetType === 'hero') {
        for (var pf = 0; pf < state.fighters.length; pf += 1) {
          if (state.fighters[pf].id === turret.targetId) {
            prev = state.fighters[pf];
            break;
          }
        }
      }
      if (prev && prev.alive && !(prev.untargetableTimer > 0) && Math.hypot(prev.x - turret.x, prev.y - turret.y) <= turret.range) {
        return prev;
      }
    }

    // 3. Nearest enemy minion inside range
    var bestMinion = null;
    var bestMinDist = Infinity;
    for (var m = 0; m < state.minions.length; m += 1) {
      var min = state.minions[m];
      if (!min.alive || min.team !== enemyTeam) continue;
      var dMin = Math.hypot(min.x - turret.x, min.y - turret.y);
      if (dMin <= turret.range && dMin < bestMinDist) {
        bestMinDist = dMin;
        bestMinion = min;
      }
    }
    if (bestMinion) return bestMinion;

    // 4. Nearest enemy hero inside range (true sight around turret)
    var bestHero = null;
    var bestHeroDist = Infinity;
    for (var fh = 0; fh < state.fighters.length; fh += 1) {
      var eh = state.fighters[fh];
      if (!eh.alive || eh.team !== enemyTeam) continue;
      if (eh.untargetableTimer > 0) continue;
      var dEh = Math.hypot(eh.x - turret.x, eh.y - turret.y);
      if (dEh <= turret.range && dEh < bestHeroDist) {
        bestHeroDist = dEh;
        bestHero = eh;
      }
    }
    return bestHero;
  }

  function updateStructures(state, dt, callbacks) {
    var structures = state.turrets.concat(state.cores);
    for (var i = 0; i < structures.length; i += 1) {
      var st = structures[i];
      if (!st.alive) continue;
      if (st.aggroFlash > 0) st.aggroFlash -= dt;
      if (st.attackTimer > 0) st.attackTimer -= dt;

      var target = chooseTurretTarget(st, state);
      if (!target) {
        st.targetId = null;
        st.targetType = null;
        continue;
      }

      st.targetId = target.id;
      st.targetType = target.isMinion ? 'minion' : 'hero';

      if (st.attackTimer <= 0) {
        st.attackTimer = st.attackInterval;
        st.aggroFlash = 0.25;
        var ang = Math.atan2(target.y - st.y, target.x - st.x);
        state.projectiles.push({
          id: 'tp_' + (++state.projCounter),
          ownerId: st.id,
          ownerTeam: st.team,
          isTurretShot: true,
          x: st.x,
          y: st.y,
          vx: Math.cos(ang) * 580,
          vy: Math.sin(ang) * 580,
          radius: 9,
          damage: target.isMinion ? Math.round(st.damage * 1.15) : st.damage,
          color: st.team === 'blue' ? '#00e5ff' : '#ff2e93',
          ttl: 0.9,
          homingTarget: target,
          homingSpeed: 640,
        });
      }
      if (window.BOK.AnimSystem) {
        window.BOK.AnimSystem.updateEntityAnimation(st, dt, 0, 0);
      }
    }
  }

  function updateJungleCamps(state, dt, callbacks) {
    var matchMinutes = state.elapsedSec / 60;
    var scale = 1 + Math.min(1.1, matchMinutes * 0.06);

    for (var i = 0; i < state.jungleCamps.length; i += 1) {
      var camp = state.jungleCamps[i];

      if (window.BOK.AnimSystem && camp.alive) {
        window.BOK.AnimSystem.updateEntityAnimation(camp, dt, 0, 0);
      }
      if (camp.hitFlash > 0) camp.hitFlash = Math.max(0, camp.hitFlash - dt);

      if (!camp.alive) {
        camp.respawnTimer -= dt;
        if (camp.respawnTimer <= 0) {
          camp.alive = true;
          camp.maxHp = Math.round(
            (Data.JUNGLE_CAMPS[i] ? Data.JUNGLE_CAMPS[i].maxHp : camp.maxHp) * scale
          );
          camp.hp = camp.maxHp;
          camp.damage = Math.round(camp.baseDamage * scale);
          camp.x = camp.homeX;
          camp.y = camp.homeY;
          camp.aggroTargetId = null;
          camp.returningHome = false;
          camp.statuses = [];
          camp.lastHitById = null;
        }
        continue;
      }

      if (camp.attackTimer > 0) camp.attackTimer -= dt;
      if (camp.aggroTimer > 0) camp.aggroTimer -= dt;

      var distHome = Math.hypot(camp.x - camp.homeX, camp.y - camp.homeY);

      if (camp.returningHome || distHome > camp.leashRange) {
        camp.returningHome = true;
        camp.aggroTargetId = null;
        if (distHome > 12) {
          var backAng = Math.atan2(camp.homeY - camp.y, camp.homeX - camp.x);
          camp.angle = backAng;
          camp.x += Math.cos(backAng) * camp.speed * 1.5 * dt;
          camp.y += Math.sin(backAng) * camp.speed * 1.5 * dt;
          camp.hp = Math.min(camp.maxHp, camp.hp + camp.maxHp * 0.25 * dt);
        } else {
          camp.x = camp.homeX;
          camp.y = camp.homeY;
          camp.hp = camp.maxHp;
          camp.returningHome = false;
        }
        continue;
      }

      var target = null;
      if (camp.aggroTargetId && camp.aggroTimer > 0) {
        for (var f = 0; f < state.fighters.length; f += 1) {
          var cand = state.fighters[f];
          if (cand.id === camp.aggroTargetId && cand.alive && !(cand.untargetableTimer > 0)) {
            if (Math.hypot(cand.x - camp.homeX, cand.y - camp.homeY) <= camp.leashRange) {
              target = cand;
            }
            break;
          }
        }
      }

      if (!target) {
        if (distHome > 12) {
          camp.returningHome = true;
        } else {
          camp.hp = Math.min(camp.maxHp, camp.hp + camp.maxHp * 0.08 * dt);
        }
        continue;
      }

      var dTarget = Math.hypot(target.x - camp.x, target.y - camp.y) - target.radius;
      camp.angle = Math.atan2(target.y - camp.y, target.x - camp.x);

      if (dTarget <= camp.attackRange) {
        if (camp.attackTimer <= 0) {
          camp.attackTimer = camp.attackInterval;
          if (callbacks && callbacks.applyDamageToEntity) {
            callbacks.applyDamageToEntity(target, camp.damage, camp, camp.name, { isJungle: true });
          }
        }
      } else {
        camp.x += Math.cos(camp.angle) * camp.speed * dt;
        camp.y += Math.sin(camp.angle) * camp.speed * dt;
        Map.resolveCollision(camp, camp.radius, state.turrets, state.cores);
      }
    }
  }

  function drawHealthBar(ctx, x, y, width, height, hp, maxHp, fillColor, subText, displayHp) {
    var ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    var trailHp = typeof displayHp === 'number' ? displayHp : hp;
    var trailRatio = Math.max(ratio, Math.min(1, trailHp / Math.max(1, maxHp)));
    ctx.fillStyle = 'rgba(4, 9, 22, 0.88)';
    ctx.fillRect(x - width / 2, y, width, height);
    if (trailRatio > ratio + 0.004) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - width / 2 + 1, y + 1, Math.max(0, (width - 2) * trailRatio), height - 2);
    }
    ctx.fillStyle = fillColor;
    ctx.fillRect(x - width / 2 + 1, y + 1, Math.max(0, (width - 2) * ratio), height - 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - width / 2, y, width, height);
    if (subText) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(subText, x, y - 4);
    }
  }

  function findMobaTargetPos(state, targetId, targetType) {
    if (!state || !targetId) return null;
    if (targetType === 'minion') {
      for (var m = 0; m < state.minions.length; m += 1) {
        if (state.minions[m].id === targetId && state.minions[m].alive) return state.minions[m];
      }
    }
    for (var f = 0; f < state.fighters.length; f += 1) {
      if (state.fighters[f].id === targetId && state.fighters[f].alive) return state.fighters[f];
    }
    return null;
  }

  function renderEntities(ctx, camera, vw, vh, state, player) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    var elapsed = state.elapsedSec || 0;

    // 1. Turrets
    for (var t = 0; t < state.turrets.length; t += 1) {
      var tur = state.turrets[t];
      if (!tur.alive) continue;
      if (
        tur.x + tur.range < camera.x ||
        tur.x - tur.range > camera.x + vw ||
        tur.y + tur.range < camera.y ||
        tur.y - tur.range > camera.y + vh
      ) {
        continue;
      }

      var isBlue = tur.team === 'blue';
      var tColor = isBlue ? '#38bdf8' : '#ff2e93';
      var targetingPlayer = player && tur.targetId === player.id;
      var invuln = !isTurretVulnerable(tur, state.turrets);

      // Range ring when enemy near or targeting player
      if (targetingPlayer || (player && player.team !== tur.team && Math.hypot(player.x - tur.x, player.y - tur.y) <= tur.range + 110)) {
        ctx.beginPath();
        ctx.arc(tur.x, tur.y, tur.range, 0, Math.PI * 2);
        ctx.strokeStyle = targetingPlayer ? 'rgba(239, 68, 68, 0.72)' : 'rgba(250, 204, 21, 0.32)';
        ctx.lineWidth = targetingPlayer ? 2.5 : 1.5;
        ctx.setLineDash([10, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Target-lock laser beam to active turret target
      var lockTarget = tur.targetId ? findMobaTargetPos(state, tur.targetId, tur.targetType) : null;
      if (lockTarget) {
        ctx.save();
        ctx.strokeStyle = targetingPlayer ? 'rgba(239, 68, 68, 0.65)' : (isBlue ? 'rgba(56, 189, 248, 0.4)' : 'rgba(255, 46, 147, 0.4)');
        ctx.lineWidth = targetingPlayer ? 2.2 : 1.5;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -elapsed * 32;
        ctx.beginPath();
        ctx.moveTo(tur.x, tur.y);
        ctx.lineTo(lockTarget.x, lockTarget.y);
        ctx.stroke();
        ctx.restore();
      }

      // Base octagon tower pedestal + rotating crystal halo
      ctx.beginPath();
      ctx.arc(tur.x, tur.y, tur.radius, 0, Math.PI * 2);
      ctx.fillStyle = tur.hitFlash > 0 ? '#1e293b' : '#09142c';
      ctx.fill();
      ctx.lineWidth = tur.aggroFlash > 0 ? 4 : 3;
      ctx.strokeStyle = invuln ? '#64748b' : tColor;
      ctx.stroke();

      if (!invuln) {
        ctx.save();
        ctx.translate(tur.x, tur.y);
        ctx.rotate(elapsed * (isBlue ? 0.9 : -0.9));
        ctx.strokeStyle = tColor;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        for (var seg = 0; seg < 3; seg += 1) {
          var sa = (seg / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, tur.radius * 0.74, sa, sa + 0.95);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Inner crystal core
      var corePulse = 1 + Math.sin(elapsed * 4.2 + t) * 0.08;
      ctx.beginPath();
      ctx.arc(tur.x, tur.y, tur.radius * 0.44 * corePulse, 0, Math.PI * 2);
      ctx.fillStyle = invuln ? '#94a3b8' : tColor;
      ctx.fill();

      drawHealthBar(
        ctx,
        tur.x,
        tur.y - tur.radius - 16,
        66,
        8,
        tur.hp,
        tur.maxHp,
        tColor,
        invuln ? 'SHIELDED T' + tur.tier : 'T' + tur.tier,
        tur._anim && tur._anim.displayHp
      );
    }

    // 2. Team Cores
    for (var c = 0; c < state.cores.length; c += 1) {
      var core = state.cores[c];
      if (!core.alive) continue;
      if (
        core.x + 400 < camera.x ||
        core.x - 400 > camera.x + vw ||
        core.y + 400 < camera.y ||
        core.y - 400 > camera.y + vh
      ) {
        continue;
      }

      var cColor = core.team === 'blue' ? '#00e5ff' : '#ff2e93';
      var coreInvuln = !isCoreVulnerable(core, state.turrets);

      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.rotate(elapsed * 0.6);
      ctx.beginPath();
      for (var k = 0; k < 6; k += 1) {
        var ang = (k / 6) * Math.PI * 2;
        var px = Math.cos(ang) * core.radius;
        var py = Math.sin(ang) * core.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = core.team === 'blue' ? 'rgba(0, 229, 255, 0.22)' : 'rgba(255, 46, 147, 0.22)';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = coreInvuln ? '#64748b' : cColor;
      ctx.stroke();

      // Counter-rotating inner harmonic ring
      ctx.rotate(-elapsed * 1.4);
      ctx.beginPath();
      ctx.arc(0, 0, core.radius * 0.72, 0, Math.PI * 1.35);
      ctx.strokeStyle = coreInvuln ? '#94a3b8' : '#ffffff';
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;

      var cScale = 1 + Math.sin(elapsed * 3.4) * 0.09;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * cScale, 0, Math.PI * 2);
      ctx.fillStyle = coreInvuln ? '#94a3b8' : cColor;
      ctx.fill();
      ctx.restore();

      drawHealthBar(
        ctx,
        core.x,
        core.y - core.radius - 18,
        118,
        11,
        core.hp,
        core.maxHp,
        cColor,
        coreInvuln ? 'SHIELDED CORE' : (core.team === 'blue' ? 'BLUE CORE' : 'RED CORE'),
        core._anim && core._anim.displayHp
      );
    }

    // 3. Jungle Camps & Objective Bosses
    for (var j = 0; j < state.jungleCamps.length; j += 1) {
      var camp = state.jungleCamps[j];
      if (
        camp.x + 120 < camera.x ||
        camp.x - 120 > camera.x + vw ||
        camp.y + 120 < camera.y ||
        camp.y - 120 > camera.y + vh
      ) {
        continue;
      }

      if (!camp.alive) {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(camp.name + ' (' + Math.ceil(camp.respawnTimer) + 's)', camp.homeX, camp.homeY);
        ctx.restore();
        continue;
      }

      var jcPose = camp._anim && camp._anim.pose;
      var jcStretchX = jcPose ? jcPose.stretchX : 1 + Math.sin(elapsed * 3.2 + j) * 0.03;
      var jcStretchY = jcPose ? jcPose.stretchY : 1 + Math.sin(elapsed * 3.2 + j) * 0.03;
      ctx.save();
      ctx.translate(camp.x + (jcPose ? jcPose.offsetX : 0), camp.y + (jcPose ? jcPose.offsetY : 0));
      ctx.scale(jcStretchX, jcStretchY);
      ctx.beginPath();
      if (camp.isBoss) {
        for (var bk = 0; bk < 8; bk += 1) {
          var ba = (bk / 8) * Math.PI * 2 + camp.angle;
          var br = bk % 2 === 0 ? camp.radius : camp.radius * 0.72;
          if (bk === 0) ctx.moveTo(Math.cos(ba) * br, Math.sin(ba) * br);
          else ctx.lineTo(Math.cos(ba) * br, Math.sin(ba) * br);
        }
        ctx.closePath();
      } else {
        ctx.arc(0, 0, camp.radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = camp.hitFlash > 0 ? '#ffffff' : 'rgba(9, 17, 38, 0.92)';
      ctx.fill();
      ctx.lineWidth = camp.isBoss ? 3 : 2.2;
      ctx.strokeStyle = camp.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, camp.radius * 0.44, 0, Math.PI * 2);
      ctx.fillStyle = camp.color;
      ctx.fill();
      ctx.restore();

      drawHealthBar(
        ctx,
        camp.x,
        camp.y - camp.radius - 13,
        camp.isBoss ? 92 : 52,
        camp.isBoss ? 8 : 6,
        camp.hp,
        camp.maxHp,
        camp.color,
        camp.isBoss ? camp.name : null,
        camp._anim && camp._anim.displayHp
      );
    }

    // 4. Minions (FFA Top-Down 2D Style: Segmented Team Rings, Flat Geometric Shading & Weapons)
    for (var m = 0; m < state.minions.length; m += 1) {
      var min = state.minions[m];
      if (!min.alive && !(min.deathAnimTimer > 0)) continue;
      if (!Number.isFinite(min.x) || !Number.isFinite(min.y)) continue;
      if (
        min.x + 50 < camera.x ||
        min.x - 50 > camera.x + vw ||
        min.y + 50 < camera.y ||
        min.y - 50 > camera.y + vh
      ) {
        continue;
      }

      var isBlueMin = min.team === 'blue';
      var mColor = isBlueMin ? '#38bdf8' : '#ff2e93';
      var mShade = isBlueMin ? '#0c2d48' : '#3d0c24';
      var mEdge = isBlueMin ? '#bae6fd' : '#fbcfe8';
      var mHit = min.hitFlash > 0;
      var mAnim = min._anim;
      var mPose = mAnim && mAnim.pose ? mAnim.pose : null;
      var mOffX = mPose && Number.isFinite(mPose.offsetX) ? mPose.offsetX : 0;
      var mOffY = mPose && Number.isFinite(mPose.offsetY) ? mPose.offsetY : 0;
      var mEvScale = mPose && Number.isFinite(mPose.eventScale) ? mPose.eventScale : 1;
      var mSx = (mPose && Number.isFinite(mPose.stretchX) ? mPose.stretchX : 1) * mEvScale;
      var mSy = (mPose && Number.isFinite(mPose.stretchY) ? mPose.stretchY : 1) * mEvScale;
      var mTilt = mPose && Number.isFinite(mPose.bodyTilt) ? mPose.bodyTilt : 0;
      var mWAng = mPose && Number.isFinite(mPose.weaponAngleOffset) ? mPose.weaponAngleOffset : 0;
      var mWThrust = mPose && Number.isFinite(mPose.weaponThrustOffset) ? mPose.weaponThrustOffset : 0;
      var mAlpha = min.alive
        ? 1
        : Math.max(0, Math.min(1, (mPose ? mPose.alpha : 1) * (min.deathAnimTimer / 0.42)));

      if (mAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = mAlpha;
        ctx.translate(min.x + mOffX, min.y + mOffY);
        ctx.rotate((Number.isFinite(min.angle) ? min.angle : 0) + mTilt);
        ctx.scale(mSx, mSy);

        var mr = min.radius || 12;

        if (min.kind === 'siege') {
          // SIEGE MINION: Twin caterpillar treads + beveled hexagonal hull + recoiling cannon
          var treadPhase = mAnim ? (mAnim.walkCycle || 0) : 0;
          for (var ts = -1; ts <= 1; ts += 2) {
            var ty = ts * (mr * 0.72);
            ctx.fillStyle = mHit ? '#ffffff' : '#0f172a';
            ctx.strokeStyle = mHit ? '#ffffff' : mColor;
            ctx.lineWidth = 1.5;
            ctx.fillRect(-mr * 0.96, ty - 3.6, mr * 1.92, 7.2);
            ctx.strokeRect(-mr * 0.96, ty - 3.6, mr * 1.92, 7.2);
            if (!mHit) {
              ctx.fillStyle = mShade;
              var cleatOff = ((treadPhase * 3) % 6 + 6) % 6;
              for (var cx = -mr * 0.8 + cleatOff; cx < mr * 0.75; cx += 6) {
                ctx.fillRect(cx, ty - 2.2, 2.2, 4.4);
              }
            }
          }

          // Beveled octagonal/hexagonal hull core (#050a18)
          ctx.beginPath();
          ctx.moveTo(-mr * 0.84, -mr * 0.46);
          ctx.lineTo(-mr * 0.35, -mr * 0.72);
          ctx.lineTo(mr * 0.58, -mr * 0.64);
          ctx.lineTo(mr * 0.96, -mr * 0.28);
          ctx.lineTo(mr * 0.96, mr * 0.28);
          ctx.lineTo(mr * 0.58, mr * 0.64);
          ctx.lineTo(-mr * 0.35, mr * 0.72);
          ctx.lineTo(-mr * 0.84, mr * 0.46);
          ctx.closePath();
          ctx.fillStyle = mHit ? '#ffffff' : '#050a18';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          ctx.stroke();

          if (!mHit) {
            // Subtle flat shaded turret plate + white highlight edge
            ctx.beginPath();
            ctx.arc(-1, 0, mr * 0.52, 0, Math.PI * 2);
            ctx.fillStyle = mShade;
            ctx.fill();
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = mEdge;
            ctx.stroke();

            // 2 rear team corner arcs matching FFA segmented ring style
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(-1, 0, mr * 0.36, -1.1, 1.1);
            ctx.stroke();
          }

          // Recoiling heavy siege cannon barrel
          ctx.save();
          ctx.rotate(mWAng * 0.3);
          ctx.translate(mWThrust * 0.55, 0);
          ctx.fillStyle = mHit ? '#ffffff' : '#1e293b';
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          ctx.lineWidth = 1.5;
          ctx.fillRect(mr * 0.18, -3.5, mr * 0.96, 7);
          ctx.strokeRect(mr * 0.18, -3.5, mr * 0.96, 7);
          // Muzzle collar & bright core
          ctx.fillStyle = mHit ? '#ffffff' : mColor;
          ctx.fillRect(mr * 1.0, -4.6, 3.6, 9.2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mr * 0.36, -1.2, mr * 0.62, 2.4);
          ctx.restore();
        } else if (min.kind === 'ranged') {
          // RANGED MINION: Hooded caster cloak + shoulder mantle + segmented core + rune staff
          // Swept caster cloak tail behind core
          ctx.beginPath();
          ctx.moveTo(-mr * 0.15, -mr * 0.95);
          ctx.lineTo(-mr * 1.18, -mr * 0.64);
          ctx.lineTo(-mr * 0.95, 0);
          ctx.lineTo(-mr * 1.18, mr * 0.64);
          ctx.lineTo(-mr * 0.15, mr * 0.95);
          ctx.closePath();
          ctx.fillStyle = mHit ? '#ffffff' : mShade;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          ctx.stroke();

          // Dark circular core (#050a18)
          ctx.beginPath();
          ctx.arc(0, 0, mr * 0.88, 0, Math.PI * 2);
          ctx.fillStyle = mHit ? '#ffffff' : '#050a18';
          ctx.fill();

          // Segmented 2-arc FFA outer ring + white inner highlight
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          for (var rq = 0; rq < 2; rq += 1) {
            var rs = rq * Math.PI - 1.18;
            ctx.beginPath();
            ctx.arc(0, 0, mr * 0.88, rs, rs + 2.36);
            ctx.stroke();
          }
          if (!mHit) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, mr * 0.82, -0.85, 0.85);
            ctx.stroke();

            // Pointed mage cowl emblem inside core
            ctx.beginPath();
            ctx.moveTo(mr * 0.56, 0);
            ctx.lineTo(-mr * 0.36, -mr * 0.44);
            ctx.lineTo(-mr * 0.14, 0);
            ctx.lineTo(-mr * 0.36, mr * 0.44);
            ctx.closePath();
            ctx.fillStyle = mColor;
            ctx.fill();
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }

          // Forward Rune Staff & glowing orb
          ctx.save();
          ctx.rotate(mWAng * 0.65);
          ctx.translate(mWThrust * 0.48, mr * 0.48);
          ctx.fillStyle = mHit ? '#ffffff' : '#1e293b';
          ctx.fillRect(-3, -1.4, mr * 1.18, 2.8);
          ctx.beginPath();
          ctx.arc(mr * 1.15, 0, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = mHit ? '#ffffff' : mEdge;
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = mColor;
          ctx.stroke();
          ctx.restore();
        } else {
          // MELEE MINION: Circular FFA core + 4-arc segmented ring + left shield + right animated sword
          ctx.beginPath();
          ctx.arc(0, 0, mr, 0, Math.PI * 2);
          ctx.fillStyle = mHit ? '#ffffff' : '#050a18';
          ctx.fill();

          // 4-segment FFA ring
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          for (var mq = 0; mq < 4; mq += 1) {
            var ms = mq * (Math.PI * 0.5) + 0.24;
            var me = (mq + 1) * (Math.PI * 0.5) - 0.24;
            ctx.beginPath();
            ctx.arc(0, 0, mr, ms, me);
            ctx.stroke();
          }
          if (!mHit) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
            ctx.lineWidth = 1;
            for (var mq2 = 0; mq2 < 4; mq2 += 1) {
              var ms2 = mq2 * (Math.PI * 0.5) + 0.32;
              var me2 = (mq2 + 1) * (Math.PI * 0.5) - 0.32;
              ctx.beginPath();
              ctx.arc(0, 0, mr * 0.94, ms2, me2);
              ctx.stroke();
            }

            // Geometric vanguard chest chevron
            ctx.beginPath();
            ctx.moveTo(mr * 0.48, 0);
            ctx.lineTo(-mr * 0.14, -mr * 0.44);
            ctx.lineTo(-mr * 0.42, -mr * 0.26);
            ctx.lineTo(-mr * 0.04, 0);
            ctx.lineTo(-mr * 0.42, mr * 0.26);
            ctx.lineTo(-mr * 0.14, mr * 0.44);
            ctx.closePath();
            ctx.fillStyle = mColor;
            ctx.fill();
            ctx.lineWidth = 0.9;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }

          // Left-hand Vanguard Shield (y < 0)
          ctx.beginPath();
          ctx.arc(mr * 0.25, -mr * 0.25, mr * 0.96, -1.65, -0.35);
          ctx.lineWidth = 3.4;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          ctx.stroke();
          if (!mHit) {
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
          }

          // Right-hand Short Neon Sword (y > 0) with FFA swing/thrust pose
          ctx.save();
          ctx.translate(mr * 0.35 + mWThrust * 0.45, mr * 0.55);
          ctx.rotate(mWAng * 0.95);
          ctx.fillStyle = mHit ? '#ffffff' : mColor;
          ctx.fillRect(-1.5, -3.5, 2.2, 7);
          ctx.beginPath();
          ctx.moveTo(0.7, -2.0);
          ctx.lineTo(mr * 0.96, -1.3);
          ctx.lineTo(mr * 1.22, 0);
          ctx.lineTo(mr * 0.96, 1.3);
          ctx.lineTo(0.7, 2.0);
          ctx.closePath();
          ctx.fillStyle = mHit ? '#ffffff' : mEdge;
          ctx.fill();
          ctx.lineWidth = 1.1;
          ctx.strokeStyle = mHit ? '#ffffff' : mColor;
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
      }

      if (min.alive && min.hp < min.maxHp) {
        drawHealthBar(
          ctx,
          min.x,
          min.y - min.radius - 10,
          min.kind === 'siege' ? 34 : 28,
          4,
          min.hp,
          min.maxHp,
          mColor,
          null,
          mAnim && mAnim.displayHp
        );
      }
    }

    ctx.restore();
  }

  return {
    createTurrets: createTurrets,
    createCores: createCores,
    createJungleCamps: createJungleCamps,
    isTurretVulnerable: isTurretVulnerable,
    isCoreVulnerable: isCoreVulnerable,
    spawnWave: spawnWave,
    updateMinions: updateMinions,
    updateStructures: updateStructures,
    updateJungleCamps: updateJungleCamps,
    renderEntities: renderEntities,
  };
})();

/**
 * BATTLE OF KINGS — Classic 5v5 MOBA Bot AI
 * Role/lane assignment, wave & jungle farming, turret-aggro awareness,
 * low-HP recall/retreat, objective contesting, item purchasing, and Battle Spell usage.
 */
window.BOK = window.BOK || {};

window.BOK.MobaAI = (function () {
  var Data = window.BOK.MobaData;
  var Map = window.BOK.MobaMap;
  var Entities = window.BOK.MobaEntities;

  function findClosestVisibleEnemyHero(bot, state, maxRange) {
    var best = null;
    var bestD = maxRange || 560;
    for (var i = 0; i < state.fighters.length; i += 1) {
      var h = state.fighters[i];
      if (!h.alive || h.team === bot.team) continue;
      if (!Map.canObserverSeeTarget(bot.team, h, state.fighters, state.turrets, state.minions, state.revealZones)) {
        continue;
      }
      var d = Math.hypot(h.x - bot.x, h.y - bot.y);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  function isUnderEnemyTurretDanger(bot, state) {
    for (var i = 0; i < state.turrets.length; i += 1) {
      var t = state.turrets[i];
      if (!t.alive || t.team === bot.team) continue;
      var d = Math.hypot(t.x - bot.x, t.y - bot.y);
      if (d <= t.range + 35) {
        // Safe only if allied minions are inside tower range AND tower isn't targeting us
        if (t.targetId === bot.id) return t;
        var hasMinionTank = false;
        for (var m = 0; m < state.minions.length; m += 1) {
          var min = state.minions[m];
          if (min.alive && min.team === bot.team && Math.hypot(min.x - t.x, min.y - t.y) <= t.range) {
            hasMinionTank = true;
            break;
          }
        }
        if (!hasMinionTank) return t;
      }
    }
    return null;
  }

  function tryBotAutoBuy(bot, MobaEngine) {
    if (bot.items.length >= 6 && bot.matchGold < 900) return;
    var rec = Data.RECOMMENDED_BUILDS[bot.hero.id] || Data.RECOMMENDED_BUILDS.sovereign;
    for (var i = 0; i < rec.length; i += 1) {
      var finalId = rec[i];
      if (bot.items.indexOf(finalId) !== -1) continue;
      var itemDef = Data.getShopItemById(finalId);
      if (!itemDef) continue;

      // Try upgrading or buying direct item if affordable
      var directRes = MobaEngine.buyShopItem(bot, finalId);
      if (directRes && directRes.ok) return;

      // Otherwise buy component first
      if (itemDef.from && bot.items.indexOf(itemDef.from) === -1) {
        var compRes = MobaEngine.buyShopItem(bot, itemDef.from);
        if (compRes && compRes.ok) return;
      }
    }
  }

  function tryBotUpgradeSkills(bot, MobaEngine) {
    if ((bot.skillPoints || 0) <= 0) return;
    var priority = ['Space', 'Q', 'E', 'R', 'F', 'T'];
    for (var i = 0; i < priority.length; i += 1) {
      if (MobaEngine.upgradeSkill(bot, priority[i])) return;
    }
  }

  function getLaneFrontPoint(bot, state) {
    var laneId = bot.lane === 'jungle' ? 'mid' : (bot.lane || 'mid');
    var lane = Data.LANES[laneId] || Data.LANES.mid;
    var wps = lane.waypoints;
    var bestIdx = bot.team === 'blue' ? 1 : wps.length - 2;
    var maxProgress = -1;

    // Meet up near front-most allied minion in our lane
    for (var m = 0; m < state.minions.length; m += 1) {
      var min = state.minions[m];
      if (!min.alive || min.team !== bot.team || min.lane !== laneId) continue;
      var progress = bot.team === 'blue' ? min.wpIndex : wps.length - 1 - min.wpIndex;
      if (progress > maxProgress) {
        maxProgress = progress;
        return { x: min.x, y: min.y };
      }
    }

    // Or advance to enemy outer vulnerable turret on that lane
    for (var t = 0; t < state.turrets.length; t += 1) {
      var tur = state.turrets[t];
      if (tur.alive && tur.team !== bot.team && tur.lane === laneId && Entities.isTurretVulnerable(tur, state.turrets)) {
        return { x: tur.x, y: tur.y };
      }
    }

    // Or attack enemy core
    for (var c = 0; c < state.cores.length; c += 1) {
      if (state.cores[c].alive && state.cores[c].team !== bot.team) {
        return { x: state.cores[c].x, y: state.cores[c].y };
      }
    }

    return wps[bestIdx] || { x: 2100, y: 2100 };
  }

  function updateBot(bot, dt, state) {
    if (!bot || !bot.alive || bot.isPlayer) return;
    var MobaEngine = window.BOK.MobaEngine;
    if (!MobaEngine) return;

    bot.aiTimer -= dt;
    var interval = state.difficulty === 'expert' ? 0.1 : state.difficulty === 'hard' ? 0.18 : state.difficulty === 'easy' ? 0.48 : 0.28;

    if (bot.aiTimer <= 0) {
      bot.aiTimer = interval;
      tryBotUpgradeSkills(bot, MobaEngine);
      tryBotAutoBuy(bot, MobaEngine);
    }

    var fountain = bot.team === 'blue' ? Data.BASES.blue.fountain : Data.BASES.red.fountain;
    var hpRatio = bot.hp / Math.max(1, bot.maxHp);

    // 1. Tower Safety Retreat
    var dangerTurret = isUnderEnemyTurretDanger(bot, state);
    if (dangerTurret) {
      var awayAng = Math.atan2(bot.y - dangerTurret.y, bot.x - dangerTurret.x);
      bot.angle = awayAng;
      MobaEngine.moveFighter(bot, Math.cos(awayAng), Math.sin(awayAng), dt);
      return;
    }

    // 2. Low-HP Defensive Spell + Retreat/Recall
    if (hpRatio < 0.27) {
      if (bot.battleSpellCd <= 0) {
        if (bot.battleSpellId === 'vital_surge' || bot.battleSpellId === 'aegis_pulse' || bot.battleSpellId === 'purification' || bot.battleSpellId === 'windrunner' || bot.battleSpellId === 'homecoming') {
          MobaEngine.triggerBattleSpell(bot, null, true);
        }
      }

      var nearThreat = findClosestVisibleEnemyHero(bot, state, 420);
      if (nearThreat) {
        var fleeAng = Math.atan2(fountain.y - bot.y, fountain.x - bot.x);
        bot.angle = fleeAng;
        MobaEngine.moveFighter(bot, Math.cos(fleeAng), Math.sin(fleeAng), dt);
        return;
      } else if (!Map.isInTeamFountain(bot, bot.team) && bot.recallTimer <= 0) {
        MobaEngine.startRecall(bot, false);
        return;
      }
    }

    if (bot.recallTimer > 0) {
      if (hpRatio >= 0.92 || Map.isInTeamFountain(bot, bot.team)) {
        bot.recallTimer = 0;
      } else {
        return;
      }
    }

    // Wait briefly in fountain if healing up
    if (Map.isInTeamFountain(bot, bot.team) && hpRatio < 0.78) {
      return;
    }

    // 3. Target Priority: Enemy Hero in range -> Jungle Camp (if jungler or close) -> Minions -> Vulnerable Turret/Core
    var combatTarget = findClosestVisibleEnemyHero(bot, state, 460);

    if (!combatTarget) {
      // Check nearby enemy minions / structures in lane
      var bestD = 380;
      for (var m = 0; m < state.minions.length; m += 1) {
        var min = state.minions[m];
        if (!min.alive || min.team === bot.team) continue;
        var dm = Math.hypot(min.x - bot.x, min.y - bot.y);
        if (dm < bestD) {
          bestD = dm;
          combatTarget = min;
        }
      }
    }

    if (!combatTarget && (bot.lane === 'jungle' || state.elapsedSec > 75)) {
      var bestJ = bot.lane === 'jungle' ? 1400 : 340;
      for (var j = 0; j < state.jungleCamps.length; j += 1) {
        var jc = state.jungleCamps[j];
        if (!jc.alive) continue;
        var dj = Math.hypot(jc.x - bot.x, jc.y - bot.y);
        if (dj < bestJ) {
          bestJ = dj;
          combatTarget = jc;
        }
      }
    }

    if (!combatTarget) {
      // Check attackable turrets or cores nearby
      for (var t = 0; t < state.turrets.length; t += 1) {
        var tur = state.turrets[t];
        if (!tur.alive || tur.team === bot.team || !Entities.isTurretVulnerable(tur, state.turrets)) continue;
        if (Math.hypot(tur.x - bot.x, tur.y - bot.y) <= 360) {
          combatTarget = tur;
          break;
        }
      }
      if (!combatTarget) {
        for (var c = 0; c < state.cores.length; c += 1) {
          var core = state.cores[c];
          if (!core.alive || core.team === bot.team || !Entities.isCoreVulnerable(core, state.turrets)) continue;
          if (Math.hypot(core.x - bot.x, core.y - bot.y) <= 420) {
            combatTarget = core;
            break;
          }
        }
      }
    }

    if (combatTarget) {
      var dist = Math.hypot(combatTarget.x - bot.x, combatTarget.y - bot.y) - (combatTarget.radius || 18);
      var ang = Math.atan2(combatTarget.y - bot.y, combatTarget.x - bot.x);
      bot.angle = ang;

      var isRanged = bot.hero.id === 'jonathan' || bot.hero.id === 'volt' || bot.hero.id === 'glacius' || bot.hero.id === 'xeno';
      var desiredRange = isRanged ? 245 : 74;

      if (dist > desiredRange) {
        MobaEngine.moveFighter(bot, Math.cos(ang), Math.sin(ang), dt);
      } else if (isRanged && dist < 130 && combatTarget.isHero) {
        MobaEngine.moveFighter(bot, -Math.cos(ang), -Math.sin(ang), dt);
      }

      // Battle Spell usage on Enemy Heroes or Jungle Monsters
      if (bot.battleSpellCd <= 0 && (combatTarget.isHero || combatTarget.isJungleMonster)) {
        if (
          bot.battleSpellId === 'kings_judgment' ||
          bot.battleSpellId === 'hunters_mark' ||
          bot.battleSpellId === 'arcane_shot' ||
          bot.battleSpellId === 'thunderclap' ||
          bot.battleSpellId === 'battle_frenzy' ||
          bot.battleSpellId === 'true_sight'
        ) {
          MobaEngine.triggerBattleSpell(bot, { angle: ang }, true);
        }
      }

      // Cast abilities
      if (bot.hero.id === 'rage' && combatTarget.isHero && dist <= 500) {
        MobaEngine.triggerAbility(bot, 'Space', { angle: ang }, false);
      }
      if (bot.hero.id === 'jonathan' && bot.ammo <= 2) {
        MobaEngine.triggerAbility(bot, 'E', { angle: ang }, false);
      }
      if (dist <= (isRanged ? 420 : 225)) {
        if (combatTarget.isHero) {
          MobaEngine.triggerAbility(bot, 'Space', { angle: ang }, false);
        }
        MobaEngine.triggerAbility(bot, 'Q', { angle: ang }, false);
        if (
          (bot.hero.id !== 'beta' || !bot.emperorForm || combatTarget.isHero || hpRatio < 0.72) &&
          (bot.hero.id !== 'jonathan' || bot.ammo <= 5 || hpRatio < 0.68)
        ) {
          MobaEngine.triggerAbility(bot, 'E', { angle: ang }, false);
        }
        MobaEngine.triggerAbility(bot, 'R', { angle: ang }, false);
        MobaEngine.triggerAbility(bot, 'F', { angle: ang }, false);
        if (combatTarget.isHero || combatTarget.isJungleMonster) {
          MobaEngine.triggerAbility(bot, 'T', { angle: ang }, false);
        }
        MobaEngine.triggerAbility(bot, 'attack', { angle: ang }, false);
      }
      return;
    }

    // 4. Advance toward assigned lane front or jungle camp
    var dest = getLaneFrontPoint(bot, state);
    var dDest = Math.hypot(dest.x - bot.x, dest.y - bot.y);
    if (dDest > 28) {
      var moveAng = Math.atan2(dest.y - bot.y, dest.x - bot.x);
      bot.angle = moveAng;
      MobaEngine.moveFighter(bot, Math.cos(moveAng), Math.sin(moveAng), dt);
    }
  }

  return {
    updateBot: updateBot,
  };
})();

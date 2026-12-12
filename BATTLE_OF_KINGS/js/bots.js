/**
 * BATTLE OF KINGS — AI Bot Opponents
 * Supports Easy (650ms), Normal (350ms), Hard (180ms), Expert (90ms) decision intervals,
 * hero-specific logic, neutral monster farming, XP orb collection, chest contesting, and telegraph dodging.
 */
window.BOK = window.BOK || {};

window.BOK.Bots = (function () {
  var CONFIG = window.BOK.CONFIG;
  var HEROES = window.BOK.HEROES;
  var Arena = window.BOK.Arena;
  var Combat = window.BOK.Combat;

  function createBotPool(count, excludeHeroId, existingFighters) {
    var bots = [];
    var names = CONFIG.BOT_NAMES.slice();
    for (var s = names.length - 1; s > 0; s -= 1) {
      var j = Math.floor(Math.random() * (s + 1));
      var tmp = names[s];
      names[s] = names[j];
      names[j] = tmp;
    }

    for (var i = 0; i < count; i += 1) {
      var hero = HEROES[Math.floor(Math.random() * HEROES.length)];
      var spawn = Arena.findSafeSpawn(existingFighters.concat(bots));
      var bot = Combat.createFighter(
        'bot_' + Date.now() + '_' + i + '_' + Math.floor(Math.random() * 1000),
        names[i % names.length],
        hero,
        false,
        spawn,
        false
      );
      bots.push(bot);
    }
    return bots;
  }

  function autoSpendSkillPoints(bot) {
    if (!bot || (bot.skillPoints || 0) <= 0) return;
    var order = ['Q', 'E', 'R', 'F', 'T', 'Space'];
    for (var i = 0; i < order.length && bot.skillPoints > 0; i += 1) {
      Combat.upgradeSkill(bot, order[i]);
    }
  }

  function getNearestEnemyFighterDist(bot, fighters) {
    var minD = Infinity;
    for (var i = 0; i < fighters.length; i += 1) {
      var f = fighters[i];
      if (f.id === bot.id || !f.alive || f.isDummy) continue;
      var d = Math.hypot(f.x - bot.x, f.y - bot.y);
      if (d < minD) minD = d;
    }
    return minD;
  }

  function resolveTargetById(targetId, fighters) {
    if (!targetId) return null;
    for (var i = 0; i < fighters.length; i += 1) {
      if (fighters[i].id === targetId && fighters[i].alive && !fighters[i].isDummy) {
        return { kind: 'fighter', entity: fighters[i] };
      }
    }
    var Monsters = window.BOK.Monsters;
    if (Monsters) {
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        if (mons[m].id === targetId && mons[m].alive) {
          return { kind: 'monster', entity: mons[m] };
        }
      }
      var chest = Monsters.getChest();
      if (chest && chest.alive && chest.id === targetId) {
        return { kind: 'chest', entity: chest };
      }
    }
    return null;
  }

  function findNearbyXpOrb(bot, nearestFighterDist) {
    var Monsters = window.BOK.Monsters;
    if (!Monsters || nearestFighterDist < 190) return null;
    var orbs = Monsters.getXpOrbs();
    var best = null;
    var bestD = 240;
    for (var i = 0; i < orbs.length; i += 1) {
      var d = Math.hypot(orbs[i].x - bot.x, orbs[i].y - bot.y);
      if (d <= bestD) {
        bestD = d;
        best = orbs[i];
      }
    }
    return best;
  }

  function findNearbyPowerup(bot, nearestFighterDist) {
    var PowerUps = window.BOK.PowerUps;
    if (!PowerUps) return null;
    var list = PowerUps.getPowerups();
    var best = null;
    var bestScore = Infinity;
    var needHeal = bot.hp < bot.maxHp * 0.72;
    for (var i = 0; i < list.length; i += 1) {
      var pu = list[i];
      var d = Math.hypot(pu.x - bot.x, pu.y - bot.y);
      var maxRange = pu.type === 'health_orb' && needHeal ? 320 : 230;
      if (d > maxRange) continue;
      if (nearestFighterDist < 165 && pu.type !== 'health_orb' && pu.type !== 'invincibility') continue;
      var bonus = pu.type === 'health_orb' && needHeal ? -120 : pu.type === 'invincibility' ? -80 : 0;
      if (d + bonus < bestScore) {
        bestScore = d + bonus;
        best = pu;
      }
    }
    return best;
  }

  function findDangerousTelegraph(bot) {
    var Monsters = window.BOK.Monsters;
    if (!Monsters) return null;
    var mons = Monsters.getMonsters();
    for (var i = 0; i < mons.length; i += 1) {
      var m = mons[i];
      if (!m.alive || m.windupTimer <= 0) continue;
      if (m.pendingAttack === 'slam' || m.pendingAttack === 'shockwave') {
        var safeR = (m.telegraphRadius || 160) + bot.radius + 20;
        var d = Math.hypot(bot.x - m.x, bot.y - m.y);
        if (d < safeR) {
          return m;
        }
      }
    }
    return null;
  }

  function selectBestTarget(bot, fighters, isHighDiff, nearestFighterDist) {
    var Monsters = window.BOK.Monsters;
    var existing = resolveTargetById(bot.ai.targetId, fighters);

    // Commit to active target unless critically low HP, out of range, or hero interrupts close by
    if (existing) {
      var curD = Math.hypot(existing.entity.x - bot.x, existing.entity.y - bot.y);
      var interrupted = existing.kind !== 'fighter' && nearestFighterDist < 200;
      if (curD <= 440 && bot.hp >= bot.maxHp * 0.24 && !interrupted) {
        return existing;
      }
    }

    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < fighters.length; i += 1) {
      var cand = fighters[i];
      if (cand.id === bot.id || !cand.alive || cand.isDummy) continue;
      var d = Math.hypot(cand.x - bot.x, cand.y - bot.y);
      var hpPenalty = isHighDiff ? (cand.hp / cand.maxHp) * 180 : 0;
      var score = d + hpPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'fighter', entity: cand };
      }
    }

    if (Monsters && bot.hp >= bot.maxHp * 0.4) {
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        var mon = mons[m];
        if (!mon.alive) continue;
        var md = Math.hypot(mon.x - bot.x, mon.y - bot.y);
        if (mon.type === 'voidling') {
          if (md <= 380 && nearestFighterDist > 230) {
            var vScore = md - 45;
            if (vScore < bestScore) {
              bestScore = vScore;
              best = { kind: 'monster', entity: mon };
            }
          }
        } else if (mon.type === 'rift_brute') {
          if (md <= 360 && bot.hp >= bot.maxHp * 0.55 && nearestFighterDist > 250) {
            var bScore = md + 15;
            if (bScore < bestScore) {
              bestScore = bScore;
              best = { kind: 'monster', entity: mon };
            }
          }
        } else if (mon.type === 'ancient_guardian') {
          if (
            md <= 380 &&
            bot.hp >= bot.maxHp * 0.78 &&
            (bot.level >= 3 || nearestFighterDist > 320) &&
            nearestFighterDist > 260
          ) {
            var gScore = md + 55;
            if (gScore < bestScore) {
              bestScore = gScore;
              best = { kind: 'monster', entity: mon };
            }
          }
        }
      }

      var chest = Monsters.getChest();
      if (chest && chest.alive && bot.hp >= bot.maxHp * 0.5 && nearestFighterDist > 250) {
        var cd = Math.hypot(chest.x - bot.x, chest.y - bot.y);
        if (cd <= 380 && cd - 50 < bestScore) {
          bestScore = cd - 50;
          best = { kind: 'chest', entity: chest };
        }
      }
    }

    return best;
  }

  function update(bot, dt, fighters, onKill, settings) {
    Combat.updateFighterVitals(bot, dt, fighters, onKill, settings);
    if (!bot.alive) return;

    autoSpendSkillPoints(bot);

    var diffCfg = CONFIG.DIFFICULTIES[settings.difficulty] || CONFIG.DIFFICULTIES.normal;
    var isHighDiff = settings.difficulty === 'hard' || settings.difficulty === 'expert';
    var nearestFighterDist = getNearestEnemyFighterDist(bot, fighters);

    bot.ai.decisionTimer -= dt;
    if (bot.ai.sidestepTimer > 0) bot.ai.sidestepTimer -= dt;

    var StatusEffects = window.BOK.StatusEffects;
    var mods = StatusEffects ? StatusEffects.getModifiers(bot) : null;

    // Select target & cast abilities on decision interval
    if (bot.ai.decisionTimer <= 0) {
      bot.ai.decisionTimer = diffCfg.intervalSec;

      var picked = selectBestTarget(bot, fighters, isHighDiff, nearestFighterDist);
      bot.ai.targetId = picked ? picked.entity.id : null;

      if (isHighDiff && picked && Math.random() < 0.25) {
        bot.ai.sidestepTimer = 0.28;
        bot.ai.strafeDir = Math.random() < 0.5 ? 1 : -1;
      }

      if (picked && (!mods || (!mods.isFrozen && !mods.isStunned))) {
        var bestTarget = picked.entity;
        var isPvp = picked.kind === 'fighter';
        var distTo = Math.hypot(bestTarget.x - bot.x, bestTarget.y - bot.y);
        var aimAngle =
          Math.atan2(bestTarget.y - bot.y, bestTarget.x - bot.x) +
          (Math.random() - 0.5) * diffCfg.aimJitter;
        bot.angle = aimAngle;

        if (mods && mods.isSilenced) {
          var basicMaxRange =
            bot.hero.id === 'jonathan' || bot.hero.id === 'volt' || bot.hero.id === 'glacius'
              ? 420
              : bot.hero.id === 'xeno'
                ? 280
                : 98 + (bestTarget.radius || 22);
          if (distTo <= basicMaxRange) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'xeno') {
          if (picked.kind !== 'chest' && distTo <= 320 && bot.cooldowns.E <= 0) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings);
          } else if (isPvp && distTo <= 280 && bot.cooldowns.Space <= 0) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings);
          } else if (distTo <= 320 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings);
          } else if (distTo <= 280) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'jonathan') {
          if (bot.ammo <= 3 && bot.cooldowns.E <= 0) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings, { angle: aimAngle + Math.PI });
          } else if (distTo <= 460) {
            if (isPvp && bot.cooldowns.Space <= 0 && (bestTarget.hp < 220 || Math.random() < 0.35)) {
              Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
            } else if (bot.cooldowns.F <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
              Combat.tryUseAbility(bot, 'F', fighters, onKill, settings, { angle: aimAngle });
            } else if (bot.cooldowns.Q <= 0 && bot.ammo >= 4) {
              Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
            } else if (isPvp && bot.cooldowns.T <= 0 && distTo <= 260) {
              Combat.tryUseAbility(bot, 'T', fighters, onKill, settings, { angle: aimAngle });
            } else if (bot.hp < 180 && bot.cooldowns.R <= 0) {
              Combat.tryUseAbility(bot, 'R', fighters, onKill, settings);
            } else if (bot.ammo > 0) {
              Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
            }
          }
        } else if (bot.hero.id === 'beta') {
          if (distTo <= 290 && bot.cooldowns.R <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings);
          } else if (distTo <= 280 && bot.cooldowns.E <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 180 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 98 + (bestTarget.radius || 22)) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'phantom') {
          if (bot.hp < bot.maxHp * 0.48 && bot.cooldowns.E <= 0) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings);
          } else if (isPvp && distTo <= 240 && bot.cooldowns.Space <= 0 && bestTarget.hp < bestTarget.maxHp * 0.55) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 240 && bot.cooldowns.R <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 210 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 92 + (bestTarget.radius || 22)) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'volt') {
          if (isPvp && distTo <= 260 && bot.cooldowns.Space <= 0 && (bestTarget.hp < 260 || Math.random() < 0.3)) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 300 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (isPvp && distTo <= 210 && bot.cooldowns.R <= 0) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 220 && bot.cooldowns.E <= 0 && (bot.hp < bot.maxHp * 0.45 || distTo > 130)) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 420) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'glacius') {
          if (isPvp && distTo <= 250 && bot.cooldowns.Space <= 0) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings);
          } else if (isPvp && distTo <= 220 && bot.cooldowns.R <= 0 && distTo > 90) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 170 && bot.cooldowns.E <= 0) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings);
          } else if (distTo <= 380 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 410) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'dreadroot') {
          if (bot.hp < bot.maxHp * 0.65 && bot.cooldowns.R <= 0) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings);
          } else if (isPvp && distTo <= 200 && bot.cooldowns.Space <= 0 && (bestTarget.maxHp >= 220 || isPvp)) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 210 && bot.cooldowns.E <= 0 && isPvp) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 280 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 95 + (bestTarget.radius || 22)) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else if (bot.hero.id === 'rage') {
          var RageKit = window.BOK.RageKit;
          var execLethal = RageKit && isPvp
            ? RageKit.isExecutionLethalEstimate(bot, bestTarget, bot.combatStats ? bot.combatStats.attackMult : 1, bot.level, false)
            : bestTarget.hp < bestTarget.maxHp * 0.3;
          if (isPvp && distTo <= 450 && bot.cooldowns.Space <= 0 && (execLethal || bestTarget.hp < bestTarget.maxHp * 0.35)) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
          } else if (bot.cooldowns.E <= 0 && (bot.hp < bot.maxHp * 0.75 || distTo <= 200)) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings);
          } else if (distTo <= 250 && distTo > 90 && bot.cooldowns.R <= 0) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 220 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 130 + (bestTarget.radius || 22)) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        } else {
          // Swordmaster
          if (isPvp && distTo <= 220 && bot.cooldowns.Space <= 0 && bestTarget.hp < 210) {
            Combat.tryUseAbility(bot, 'Space', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 155 && bot.cooldowns.R <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
            Combat.tryUseAbility(bot, 'R', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 135 + (bestTarget.radius || 22) && bot.cooldowns.F <= 0 && (isPvp || bestTarget.maxHp >= 220)) {
            Combat.tryUseAbility(bot, 'F', fighters, onKill, settings);
          } else if (distTo <= 115 + (bestTarget.radius || 22) && bot.cooldowns.E <= 0) {
            Combat.tryUseAbility(bot, 'E', fighters, onKill, settings);
          } else if (distTo <= 180 && distTo > 90 && bot.cooldowns.Q <= 0) {
            Combat.tryUseAbility(bot, 'Q', fighters, onKill, settings, { angle: aimAngle });
          } else if (distTo <= 85 + (bestTarget.radius || 22)) {
            Combat.tryUseAbility(bot, 'attack', fighters, onKill, settings, { angle: aimAngle });
          }
        }
      }
    }

    // Continuous movement steering
    var resolved = resolveTargetById(bot.ai.targetId, fighters);
    var target = resolved ? resolved.entity : null;
    var telegraphHazard = findDangerousTelegraph(bot);
    var nearbyPowerup = findNearbyPowerup(bot, nearestFighterDist);
    var nearbyOrb = findNearbyXpOrb(bot, nearestFighterDist);

    var moveAngle = bot.ai.wanderAngle;
    if (telegraphHazard) {
      moveAngle = Math.atan2(bot.y - telegraphHazard.y, bot.x - telegraphHazard.x);
    } else if (nearbyPowerup) {
      moveAngle = Math.atan2(nearbyPowerup.y - bot.y, nearbyPowerup.x - bot.x);
    } else if (nearbyOrb) {
      moveAngle = Math.atan2(nearbyOrb.y - bot.y, nearbyOrb.x - bot.x);
    } else if (target) {
      var dx = target.x - bot.x;
      var dy = target.y - bot.y;
      var dist = Math.hypot(dx, dy);
      var ang = Math.atan2(dy, dx);
      var meleeIdeal = Math.max(72, bot.radius + (target.radius || 22) + 22);

      if (bot.hp < bot.maxHp * 0.24 && dist < 260) {
        moveAngle = ang + Math.PI;
      } else if (bot.ai.sidestepTimer > 0) {
        moveAngle = ang + (Math.PI / 2) * bot.ai.strafeDir;
      } else if (bot.hero.id === 'jonathan' || bot.hero.id === 'volt' || bot.hero.id === 'glacius') {
        if (dist > 340) moveAngle = ang;
        else if (dist < 200) moveAngle = ang + Math.PI * 0.85 * bot.ai.strafeDir;
        else moveAngle = ang + (Math.PI / 2) * bot.ai.strafeDir;
      } else if (bot.hero.id === 'xeno') {
        if (dist > 260) moveAngle = ang;
        else if (dist < 175) moveAngle = ang + Math.PI * 0.82 * bot.ai.strafeDir;
        else moveAngle = ang + (Math.PI / 2) * bot.ai.strafeDir;
      } else {
        if (dist > meleeIdeal) moveAngle = ang;
        else moveAngle = ang + (Math.PI / 2) * bot.ai.strafeDir;
      }
    } else {
      bot.ai.wanderTimer -= dt;
      if (bot.ai.wanderTimer <= 0) {
        bot.ai.wanderTimer = 1.4 + Math.random() * 1.6;
        bot.ai.wanderAngle += (Math.random() - 0.5) * 1.8;
      }
    }

    var probeX = bot.x + Math.cos(moveAngle) * (bot.radius + 32);
    var probeY = bot.y + Math.sin(moveAngle) * (bot.radius + 32);
    if (Arena.isPointBlocked(probeX, probeY, bot.radius)) {
      moveAngle += (Math.PI / 2) * bot.ai.strafeDir;
      bot.ai.wanderAngle = moveAngle;
    }

    var speed = Combat.getFighterSpeed(bot);
    if (speed > 0) {
      bot.x += Math.cos(moveAngle) * speed * dt;
      bot.y += Math.sin(moveAngle) * speed * dt;
      Arena.resolveEntityCollision(bot);
    }
  }

  return {
    createBotPool: createBotPool,
    update: update,
  };
})();

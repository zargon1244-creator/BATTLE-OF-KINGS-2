/**
 * BATTLE OF KINGS — Player Movement, Smart Auto-Aim & Ability Execution
 */
window.BOK = window.BOK || {};

window.BOK.Player = (function () {
  var Arena = window.BOK.Arena;
  var Combat = window.BOK.Combat;

  function findNearestTargetAngle(player, fighters, maxRange) {
    var bestDist = maxRange || 460;
    var bestAngle = null;
    for (var i = 0; i < fighters.length; i += 1) {
      var f = fighters[i];
      if (f.id === player.id || !f.alive) continue;
      var d = Math.hypot(f.x - player.x, f.y - player.y);
      if (d < bestDist) {
        bestDist = d;
        bestAngle = Math.atan2(f.y - player.y, f.x - player.x);
      }
    }
    if (bestAngle === null && window.BOK.Monsters) {
      var mons = window.BOK.Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        if (!mons[m].alive) continue;
        var dm = Math.hypot(mons[m].x - player.x, mons[m].y - player.y);
        if (dm < bestDist) {
          bestDist = dm;
          bestAngle = Math.atan2(mons[m].y - player.y, mons[m].x - player.x);
        }
      }
      var chest = window.BOK.Monsters.getChest();
      if (chest && chest.alive) {
        var dc = Math.hypot(chest.x - player.x, chest.y - player.y);
        if (dc < bestDist) {
          bestAngle = Math.atan2(chest.y - player.y, chest.x - player.x);
        }
      }
    }
    return bestAngle;
  }

  function update(player, dt, inputState, camera, fighters, onKill, settings) {
    Combat.updateFighterVitals(player, dt, fighters, onKill, settings);
    if (!player.alive) {
      inputState.queuedCasts.length = 0;
      return;
    }

    var speed = Combat.getFighterSpeed(player);
    var moveX = inputState.moveX;
    var moveY = inputState.moveY;

    if (speed > 0) {
      player.x += moveX * speed * dt;
      player.y += moveY * speed * dt;
      Arena.resolveEntityCollision(player);
    }

    if (inputState.skillAim && inputState.skillAim.active && !inputState.skillAim.isDragging) {
      var autoAngle = settings && settings.autoAim ? findNearestTargetAngle(player, fighters, 460) : null;
      inputState.skillAim.angle = autoAngle !== null ? autoAngle : player.angle;
    }

    if (inputState.mouseAimActive) {
      var worldMouseX = inputState.mouseX + camera.x;
      var worldMouseY = inputState.mouseY + camera.y;
      player.angle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
    } else if (Math.abs(moveX) > 0.05 || Math.abs(moveY) > 0.05) {
      player.angle = Math.atan2(moveY, moveX);
    }

    if (inputState.attackHeld) {
      var heldOverride = null;
      if (settings && settings.autoAim && !inputState.mouseAimActive) {
        var heldAuto = findNearestTargetAngle(player, fighters, 420);
        if (heldAuto !== null) heldOverride = { angle: heldAuto, power: 1 };
      }
      Combat.tryUseAbility(player, 'attack', fighters, onKill, settings, heldOverride);
    }

    while (inputState.queuedCasts.length > 0) {
      var cast = inputState.queuedCasts.shift();
      var override = cast.aimOverride;
      if (!override && settings && settings.autoAim && !inputState.mouseAimActive) {
        var snapAngle = findNearestTargetAngle(player, fighters, 460);
        if (snapAngle !== null) {
          override = { angle: snapAngle, power: 1 };
        }
      }
      Combat.tryUseAbility(player, cast.slot, fighters, onKill, settings, override);
    }
  }

  return {
    update: update,
  };
})();

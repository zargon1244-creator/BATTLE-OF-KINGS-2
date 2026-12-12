/**
 * BATTLE OF KINGS — Draggable & Collapsible Sandbox Mode Tools
 * Supports free hero switching, practice dummies, bonus XP, god mode, and summonable bots.
 */
window.BOK = window.BOK || {};

window.BOK.Sandbox = (function () {
  var CONFIG = window.BOK.CONFIG;
  var HEROES = window.BOK.HEROES;
  var Arena = window.BOK.Arena;
  var Combat = window.BOK.Combat;
  var Bots = window.BOK.Bots;

  var hooks = null;

  function init(gameHooks) {
    hooks = gameHooks;

    var drawer = document.getElementById('sandbox-drawer');
    var header = document.getElementById('sandbox-drag-handle');
    var body = document.getElementById('sandbox-drawer-body');
    var btnCollapse = document.getElementById('sandbox-collapse-btn');

    var toggleGod = document.getElementById('sandbox-god');
    var toggleCooldown = document.getElementById('sandbox-cooldown');
    var btnBonusXp = document.getElementById('sandbox-levelup');
    var btnSpawnBot = document.getElementById('sandbox-spawn-bot');
    var btnSpawnDummy = document.getElementById('sandbox-spawn-dummy');
    var btnClearBots = document.getElementById('sandbox-clear-bots');
    var heroSelect = document.getElementById('sandbox-hero-select');

    // Collapsible sandbox drawer
    if (btnCollapse && body) {
      btnCollapse.addEventListener('click', function (e) {
        e.stopPropagation();
        var collapsed = body.classList.toggle('hidden');
        btnCollapse.textContent = collapsed ? '+' : '−';
      });
    }

    // Draggable sandbox drawer
    if (drawer && header) {
      var dragging = false;
      var startMouseX = 0;
      var startMouseY = 0;
      var startLeft = 0;
      var startTop = 0;

      header.addEventListener('pointerdown', function (e) {
        if (e.target && e.target.id === 'sandbox-collapse-btn') return;
        e.preventDefault();
        dragging = true;
        var rect = drawer.getBoundingClientRect();
        startMouseX = e.clientX;
        startMouseY = e.clientY;
        startLeft = rect.left;
        startTop = rect.top;
        if (header.setPointerCapture) {
          try {
            header.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        }
      });

      header.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var nextLeft = Math.max(8, Math.min(window.innerWidth - drawer.offsetWidth - 8, startLeft + (e.clientX - startMouseX)));
        var nextTop = Math.max(8, Math.min(window.innerHeight - 52, startTop + (e.clientY - startMouseY)));
        drawer.style.left = nextLeft + 'px';
        drawer.style.top = nextTop + 'px';
      });

      header.addEventListener('pointerup', function () {
        dragging = false;
      });
      header.addEventListener('pointercancel', function () {
        dragging = false;
      });
    }

    if (heroSelect) {
      heroSelect.innerHTML = '';
      for (var i = 0; i < HEROES.length; i += 1) {
        var opt = document.createElement('option');
        opt.value = HEROES[i].id;
        opt.textContent = HEROES[i].name;
        heroSelect.appendChild(opt);
      }
      heroSelect.addEventListener('change', function () {
        if (!hooks) return;
        var current = hooks.getPlayer();
        if (!current) return;
        var nextHero = window.BOK.getHeroById(heroSelect.value);
        var spawn = { x: current.x, y: current.y };
        var Customization = window.BOK.Customization;
        var customOpts = Customization
          ? {
              cosmetics: Customization.getActiveCosmetics(nextHero.id),
              stats: Customization.getComputedStats(nextHero.id),
            }
          : null;
        var fresh = Combat.createFighter(
          'player',
          current.name || 'Player',
          nextHero,
          true,
          spawn,
          false,
          customOpts
        );
        fresh.level = current.level;
        fresh.xp = current.xp;
        fresh.skillPoints = current.skillPoints;
        fresh.godMode = current.godMode;
        fresh.noCooldowns = current.noCooldowns;
        hooks.replacePlayer(fresh);
      });
    }

    if (toggleGod) {
      toggleGod.addEventListener('change', function () {
        var player = hooks && hooks.getPlayer();
        if (player) player.godMode = toggleGod.checked;
      });
    }

    if (toggleCooldown) {
      toggleCooldown.addEventListener('change', function () {
        var player = hooks && hooks.getPlayer();
        if (player) player.noCooldowns = toggleCooldown.checked;
      });
    }

    if (btnBonusXp) {
      btnBonusXp.addEventListener('click', function () {
        var player = hooks && hooks.getPlayer();
        if (player) {
          Combat.grantXp(player, CONFIG.XP_PER_LEVEL);
        }
      });
    }

    if (btnSpawnBot) {
      btnSpawnBot.addEventListener('click', function () {
        if (!hooks) return;
        var fighters = hooks.getFighters();
        var player = hooks.getPlayer();
        var added = Bots.createBotPool(1, player ? player.hero.id : '', fighters);
        if (added.length > 0) {
          fighters.push(added[0]);
        }
      });
    }

    if (btnSpawnDummy) {
      btnSpawnDummy.addEventListener('click', function () {
        if (!hooks) return;
        var fighters = hooks.getFighters();
        var player = hooks.getPlayer();
        var dx = player ? player.x + Math.cos(player.angle) * 140 : 1100;
        var dy = player ? player.y + Math.sin(player.angle) * 140 : 1100;
        var clampedX = Math.max(80, Math.min(CONFIG.ARENA_WIDTH - 80, dx));
        var clampedY = Math.max(80, Math.min(CONFIG.ARENA_HEIGHT - 80, dy));
        if (Arena.isPointBlocked(clampedX, clampedY, 32)) {
          var safe = Arena.findSafeSpawn(fighters);
          clampedX = safe.x;
          clampedY = safe.y;
        }
        var dummy = Combat.createFighter(
          'dummy_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
          'Dummy',
          HEROES[0],
          false,
          { x: clampedX, y: clampedY },
          true
        );
        fighters.push(dummy);
      });
    }

    if (btnClearBots) {
      btnClearBots.addEventListener('click', function () {
        if (!hooks) return;
        var fighters = hooks.getFighters();
        for (var i = fighters.length - 1; i >= 0; i -= 1) {
          if (!fighters[i].isPlayer) {
            fighters.splice(i, 1);
          }
        }
      });
    }

    var effectSelect = document.getElementById('sandbox-effect-select');
    var btnApplyEffect = document.getElementById('sandbox-apply-effect');
    var btnCleanse = document.getElementById('sandbox-cleanse');

    if (effectSelect) {
      effectSelect.innerHTML = '';
      var puCfg = CONFIG.POWERUPS && CONFIG.POWERUPS.types ? CONFIG.POWERUPS.types : {};
      var puKeys = Object.keys(puCfg);
      if (puKeys.length > 0) {
        var puGroup = document.createElement('optgroup');
        puGroup.label = 'Arena Power-Ups (Spawn Ahead)';
        for (var pi = 0; pi < puKeys.length; pi += 1) {
          var pDef = puCfg[puKeys[pi]];
          var pOpt = document.createElement('option');
          pOpt.value = 'pu:' + pDef.id;
          pOpt.textContent = pDef.name + ' (Power-Up)';
          puGroup.appendChild(pOpt);
        }
        effectSelect.appendChild(puGroup);
      }
      var effCfg = CONFIG.STATUS_EFFECTS || {};
      var effKeys = Object.keys(effCfg);
      if (effKeys.length > 0) {
        var effGroup = document.createElement('optgroup');
        effGroup.label = 'Status Effects, Buffs & Debuffs';
        for (var ei = 0; ei < effKeys.length; ei += 1) {
          var eDef = effCfg[effKeys[ei]];
          var eOpt = document.createElement('option');
          eOpt.value = 'ef:' + eDef.id;
          eOpt.textContent = eDef.name + ' (' + eDef.category + ')';
          effGroup.appendChild(eOpt);
        }
        effectSelect.appendChild(effGroup);
      }
    }

    if (btnApplyEffect && effectSelect) {
      btnApplyEffect.addEventListener('click', function () {
        if (!hooks) return;
        var player = hooks.getPlayer();
        if (!player) return;
        var val = effectSelect.value || '';
        if (val.indexOf('pu:') === 0) {
          var puId = val.slice(3);
          var PowerUps = window.BOK.PowerUps;
          if (PowerUps) {
            var sx = Math.max(80, Math.min(CONFIG.ARENA_WIDTH - 80, player.x + Math.cos(player.angle || 0) * 85));
            var sy = Math.max(80, Math.min(CONFIG.ARENA_HEIGHT - 80, player.y + Math.sin(player.angle || 0) * 85));
            PowerUps.spawnSpecific(puId, sx, sy);
          }
        } else if (val.indexOf('ef:') === 0) {
          var efId = val.slice(3);
          var StatusEffects = window.BOK.StatusEffects;
          if (StatusEffects) {
            StatusEffects.apply(player, efId, {
              duration: 8,
              sourceId: player.id,
              bypassImmunity: true,
            });
          }
        }
      });
    }

    if (btnCleanse) {
      btnCleanse.addEventListener('click', function () {
        if (!hooks) return;
        var player = hooks.getPlayer();
        var StatusEffects = window.BOK.StatusEffects;
        if (player && StatusEffects) {
          StatusEffects.cleanse(player, {
            crowdControl: true,
            debuffs: true,
            damageOverTime: true,
          });
        }
      });
    }
  }

  function syncWithState(isSandbox, player) {
    var drawer = document.getElementById('sandbox-drawer');
    if (drawer) {
      drawer.classList.toggle('hidden', !isSandbox);
    }
    if (!player) return;

    var toggleGod = document.getElementById('sandbox-god');
    var toggleCooldown = document.getElementById('sandbox-cooldown');
    var heroSelect = document.getElementById('sandbox-hero-select');

    if (toggleGod) player.godMode = isSandbox && toggleGod.checked;
    if (toggleCooldown) player.noCooldowns = isSandbox && toggleCooldown.checked;
    if (heroSelect && player.hero) heroSelect.value = player.hero.id;
  }

  return {
    init: init,
    syncWithState: syncWithState,
  };
})();

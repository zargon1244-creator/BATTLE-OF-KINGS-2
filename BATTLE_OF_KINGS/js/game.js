/**
 * BATTLE OF KINGS — Main Game Loop, Offline Progression & State Coordinator
 */
window.BOK = window.BOK || {};

window.BOK.Game = (function () {
  var CONFIG = window.BOK.CONFIG;
  var Audio = window.BOK.Audio;
  var Arena = window.BOK.Arena;
  var Combat = window.BOK.Combat;
  var Monsters = window.BOK.Monsters;
  var Player = window.BOK.Player;
  var Bots = window.BOK.Bots;
  var Controls = window.BOK.Controls;
  var Sandbox = window.BOK.Sandbox;
  var UI = window.BOK.UI;
  var Multiplayer = window.BOK.Multiplayer;
  var Customization = window.BOK.Customization;
  var CustomizationUi = window.BOK.CustomizationUi;
  var Fullscreen = window.BOK.Fullscreen;
  var MobaEngine = window.BOK.MobaEngine;
  var MobaUI = window.BOK.MobaUI;
  var Progression = window.BOK.Progression;

  var canvas = null;
  var ctx = null;
  var animationId = null;
  var lastTimestamp = 0;

  var mode = 'menu';
  var matchType = 'arena'; // 'arena' | 'classic'
  var lastClassicDraft = null;
  var isSandbox = false;
  var isMultiplayer = false;
  var mpRoomCode = null;
  var mpInputTimer = 0;
  var mpHeldAttackTimer = 0;
  var isPaused = false;
  var matchTimeRemaining = CONFIG.MATCH_DURATION_SECONDS;
  var elapsedSec = 0;
  var matchEarnedCoins = 0;
  var matchEarnedXp = 0;
  var activeEvent = null;
  var eventCooldownTimer = 32;
  var eventCycleIdx = 0;
  var lastEventBannerSec = -1;
  var lastCountdownSec = -1;
  var matchRecorded = false;
  var careerTab = 'missions';

  var fighters = [];
  var player = null;
  var camera = { x: 0, y: 0 };
  var settings = loadJson(CONFIG.STORAGE_SETTINGS_KEY, CONFIG.DEFAULT_SETTINGS);
  var profile = loadJson(CONFIG.STORAGE_PROFILE_KEY, CONFIG.DEFAULT_PROFILE);

  function loadJson(key, fallback) {
    var base = JSON.parse(JSON.stringify(fallback));
    try {
      var raw = localStorage.getItem(key);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.assign(base, parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return base;
  }

  function saveSettings() {
    try {
      localStorage.setItem(CONFIG.STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
    if (Combat && Combat.setActiveSettings) {
      Combat.setActiveSettings(settings);
    }
  }

  function saveProfile() {
    try {
      localStorage.setItem(CONFIG.STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore
    }
  }

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    Controls.updateTouchVisibility(settings.forceTouchControls);
  }

  function init() {
    canvas = document.getElementById('arena-canvas');
    ctx = canvas ? canvas.getContext('2d') : null;

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    var VfxConfig = window.BOK.VfxConfig;
    if (VfxConfig && VfxConfig.validateAssetsAndHeroes) {
      VfxConfig.validateAssetsAndHeroes();
    }
    if (Combat && Combat.setActiveSettings) {
      Combat.setActiveSettings(settings);
    }

    Audio.updateSettings(settings);
    if (Fullscreen) Fullscreen.init();
    if (Progression) Progression.load();
    Combat.setChestBrokenCallback(handleChestBroken);
    Controls.init(canvas, handlePauseToggle, {
      onShop: function () {
        if (mode === 'playing' && matchType === 'classic' && MobaUI) {
          var shopModal = document.getElementById('modal-moba-shop');
          if (shopModal && !shopModal.classList.contains('hidden')) {
            shopModal.classList.add('hidden');
          } else {
            MobaUI.openShopModal();
          }
        }
      },
      onScoreboard: function () {
        if (mode === 'playing' && matchType === 'classic' && MobaUI) {
          var sbModal = document.getElementById('modal-moba-scoreboard');
          if (sbModal && !sbModal.classList.contains('hidden')) {
            sbModal.classList.add('hidden');
          } else {
            MobaUI.openScoreboardModal();
          }
        }
      },
      onRecall: function () {
        if (mode === 'playing' && matchType === 'classic' && MobaEngine) {
          var st = MobaEngine.getState();
          if (st && st.player) MobaEngine.startRecall(st.player, false);
        }
      },
    });
    Controls.updateTouchVisibility(settings.forceTouchControls);

    Sandbox.init({
      getPlayer: function () {
        return player;
      },
      getFighters: function () {
        return fighters;
      },
      replacePlayer: function (nextPlayer) {
        for (var i = 0; i < fighters.length; i += 1) {
          if (fighters[i].isPlayer) {
            fighters[i] = nextPlayer;
            break;
          }
        }
        player = nextPlayer;
        UI.refreshSkillBarLabels(player.hero);
      },
    });

    if (Customization) {
      Customization.init(profile, saveProfile);
    }
    if (CustomizationUi) {
      CustomizationUi.init({
        getProfile: function () {
          return profile;
        },
        onSelectHero: handleSelectHero,
        onSaved: function () {
          refreshMenus();
        },
        onClose: function () {
          Audio.playSfx('ui');
          mode = 'menu';
          Audio.startMusic('menu');
          refreshMenus();
          UI.showScreen('screen-menu');
        },
      });
    }

    if (MobaUI) {
      MobaUI.bindStaticEvents();
    }
    if (MobaEngine) {
      MobaEngine.setCallbacks({
        onKillFeed: function (killer, victim, abilityName) {
          UI.addKillFeed(killer, victim, abilityName);
        },
        onMatchFinished: function (mobaState) {
          finishClassicMatch(mobaState);
        },
      });
    }

    bindMenuEvents();
    bindMultiplayerEvents();
    bindSettingsEvents();
    bindUpgradeButtons();
    refreshMenus();

    UI.showScreen('screen-menu');
    startLoop();
  }

  function bindUpgradeButtons() {
    var upgradeBtns = document.querySelectorAll('[data-upgrade-slot]');
    for (var i = 0; i < upgradeBtns.length; i += 1) {
      (function (btn) {
        var slot = btn.getAttribute('data-upgrade-slot');
        var lastTrigger = 0;
        function handleUpgrade(e) {
          if (e) {
            e.stopPropagation();
            if (e.cancelable) e.preventDefault();
          }
          var now = Date.now();
          if (now - lastTrigger < 200) return;
          lastTrigger = now;
          if (!slot) return;
          if (matchType === 'classic' && MobaEngine) {
            var mst = MobaEngine.getState();
            if (mst && mst.player) {
              MobaEngine.upgradeSkill(mst.player, slot);
            }
            return;
          }
          if (!player) return;
          if (isMultiplayer && Multiplayer) {
            Multiplayer.sendUpgrade(slot);
          } else {
            Combat.upgradeSkill(player, slot);
          }
        }
        btn.addEventListener('pointerdown', handleUpgrade, { passive: false });
        btn.addEventListener('click', handleUpgrade);
      })(upgradeBtns[i]);
    }
  }

  function openCareerModal() {
    var modal = document.getElementById('modal-career');
    if (!modal) return;
    renderCareerModal();
    modal.classList.remove('hidden');
  }

  function renderCareerModal() {
    var body = document.getElementById('career-modal-body');
    if (!body || !Progression) return;

    var tabs = document.querySelectorAll('[data-career-tab]');
    for (var t = 0; t < tabs.length; t += 1) {
      tabs[t].classList.toggle('is-active', tabs[t].getAttribute('data-career-tab') === careerTab);
    }

    var unlockedCount = Array.isArray(profile.unlockedHeroes) ? profile.unlockedHeroes.length : 1;
    var esc = UI.escapeHtml;

    if (careerTab === 'missions') {
      var missions = Progression.getMissions();
      body.innerHTML = missions
        .map(function (m) {
          var pct = Math.min(100, Math.round((m.progress / m.target) * 100));
          var ready = !m.claimed && m.progress >= m.target;
          var btnLabel = m.claimed ? 'Claimed' : ready ? 'Claim +' + m.reward : m.progress + '/' + m.target;
          return (
            '<div class="career-card">' +
            '<div class="career-card-main">' +
            '<div class="career-card-title">' + esc(m.title) + '</div>' +
            '<div class="career-progress-track"><div class="career-progress-fill" style="width:' + pct + '%"></div></div>' +
            '<div class="career-progress-meta">' + m.progress + ' / ' + m.target + ' · Reward: ' + m.reward + ' Coins</div>' +
            '</div>' +
            '<button type="button" class="btn btn-sm ' + (ready ? 'btn-play-neon' : 'btn-secondary') + '" data-claim-mission="' + esc(m.id) + '"' + (ready ? '' : ' disabled') + '>' + esc(btnLabel) + '</button>' +
            '</div>'
          );
        })
        .join('');

      var mBtns = body.querySelectorAll('[data-claim-mission]');
      for (var mi = 0; mi < mBtns.length; mi += 1) {
        mBtns[mi].addEventListener('click', function () {
          var id = this.getAttribute('data-claim-mission');
          var res = Progression.claimMission(id);
          if (res && res.ok) {
            profile.coins = (profile.coins || 0) + res.reward;
            saveProfile();
            Audio.playSfx('unlock');
            refreshMenus();
            renderCareerModal();
          }
        });
      }
    } else if (careerTab === 'achievements') {
      var achs = Progression.getAchievements(unlockedCount);
      body.innerHTML = achs
        .map(function (a) {
          var pct = Math.min(100, Math.round((a.progress / a.target) * 100));
          var ready = !a.claimed && a.completed;
          var btnLabel = a.claimed ? 'Claimed' : ready ? 'Claim +' + a.reward : a.progress + '/' + a.target;
          return (
            '<div class="career-card">' +
            '<div class="career-card-main">' +
            '<div class="career-card-title">' + esc(a.title) + '</div>' +
            '<div class="career-card-sub">' + esc(a.desc) + '</div>' +
            '<div class="career-progress-track"><div class="career-progress-fill" style="width:' + pct + '%"></div></div>' +
            '<div class="career-progress-meta">' + a.progress + ' / ' + a.target + ' · Reward: ' + a.reward + ' Coins</div>' +
            '</div>' +
            '<button type="button" class="btn btn-sm ' + (ready ? 'btn-play-neon' : 'btn-secondary') + '" data-claim-ach="' + esc(a.id) + '"' + (ready ? '' : ' disabled') + '>' + esc(btnLabel) + '</button>' +
            '</div>'
          );
        })
        .join('');

      var aBtns = body.querySelectorAll('[data-claim-ach]');
      for (var ai = 0; ai < aBtns.length; ai += 1) {
        aBtns[ai].addEventListener('click', function () {
          var id = this.getAttribute('data-claim-ach');
          var res = Progression.claimAchievement(id, unlockedCount);
          if (res && res.ok) {
            profile.coins = (profile.coins || 0) + res.reward;
            saveProfile();
            Audio.playSfx('unlock');
            refreshMenus();
            renderCareerModal();
          }
        });
      }
    } else if (careerTab === 'stats') {
      var stats = Progression.getStats();
      var statRows = [
        ['Matches Played', stats.matchesPlayed],
        ['Arena Wins (#1)', stats.wins],
        ['Total Eliminations', stats.kills],
        ['Total Deaths', stats.deaths],
        ['Best Match Kills', stats.bestKillStreak],
        ['Damage Dealt', stats.damageDealt.toLocaleString()],
        ['Monsters Slain', stats.monstersSlain],
        ['Guardians Slain', stats.bossSlain],
        ['Chests Broken', stats.chestsBroken],
        ['XP Orbs Collected', stats.orbsCollected],
      ];
      body.innerHTML =
        '<div class="career-stats-grid">' +
        statRows
          .map(function (row) {
            return '<div class="summary-box"><span>' + esc(row[0]) + '</span><strong>' + esc(row[1]) + '</strong></div>';
          })
          .join('') +
        '</div>';
    } else {
      var history = Progression.getHistory();
      if (!history.length) {
        body.innerHTML = '<div class="career-empty">Play an Offline or Online PvP match to record your arena history.</div>';
      } else {
        body.innerHTML = history
          .map(function (h) {
            var hero = window.BOK.getHeroById(h.heroId);
            return (
              '<div class="career-card">' +
              '<div class="career-card-main">' +
              '<div class="career-card-title">#' + h.rank + ' / ' + h.total + ' · ' + esc(hero.name) + (h.won ? ' · VICTORY' : '') + '</div>' +
              '<div class="career-card-sub">' + esc(h.mode) + ' · ' + esc(h.date) + ' · K/D ' + h.kills + '/' + h.deaths + ' · DMG ' + h.damageDealt + '</div>' +
              '</div>' +
              '<span class="career-progress-meta">+' + h.coinsEarned + ' Coins</span>' +
              '</div>'
            );
          })
          .join('');
      }
    }
  }

  function bindMenuEvents() {
    var btnPlay = document.getElementById('btn-play-match');
    var btnOpenClassic = document.getElementById('btn-open-classic');
    var btnHeroSelect = document.getElementById('btn-open-heroes');
    var btnCustomization = document.getElementById('btn-open-customization');
    var btnHeroesCustomize = document.getElementById('btn-heroes-customize');
    var btnSandbox = document.getElementById('btn-open-sandbox');
    var btnCareer = document.getElementById('btn-open-career');
    var btnCareerClose = document.getElementById('btn-career-close');
    var btnUpdates = document.getElementById('btn-open-updates');
    var btnUpdatesClose = document.getElementById('btn-updates-close');
    var btnSettingsMenu = document.getElementById('btn-open-settings');
    var btnBackFromHeroes = document.getElementById('btn-heroes-back');
    var btnEnterFromHeroes = document.getElementById('btn-heroes-play');
    var btnPause = document.getElementById('btn-hud-pause');
    var btnResume = document.getElementById('btn-pause-resume');
    var btnPauseFinish = document.getElementById('btn-pause-finish');
    var btnPauseSettings = document.getElementById('btn-pause-settings');
    var btnPauseQuit = document.getElementById('btn-pause-quit');
    var btnPlayAgain = document.getElementById('btn-results-again');
    var btnResultsMenu = document.getElementById('btn-results-menu');

    function openCustomizationCenter() {
      Audio.unlock();
      Audio.playSfx('ui');
      mode = 'customization';
      if (CustomizationUi) {
        CustomizationUi.open(profile.selectedHero);
      }
      UI.showScreen('screen-customization');
    }

    if (btnOpenClassic && MobaUI) {
      btnOpenClassic.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        MobaUI.openDraftModal(profile, settings, {
          onLaunch: function (draftCfg) {
            startClassicMatch(draftCfg);
          },
          onUnlockHero: function (hid) {
            var h = window.BOK.getHeroById(hid);
            if (h && profile.coins >= h.cost) {
              handleUnlockHero(hid);
              return true;
            }
            return false;
          },
        });
      });
    }

    if (btnPlay) {
      btnPlay.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        startMatch(false);
      });
    }

    if (btnCustomization) {
      btnCustomization.addEventListener('click', openCustomizationCenter);
    }

    if (btnHeroesCustomize) {
      btnHeroesCustomize.addEventListener('click', openCustomizationCenter);
    }

    if (btnSandbox) {
      btnSandbox.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        startMatch(true);
      });
    }

    if (btnHeroSelect) {
      btnHeroSelect.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        mode = 'heroSelect';
        Audio.startMusic('heroSelect');
        refreshMenus();
        UI.showScreen('screen-heroes');
      });
    }

    if (btnCareer) {
      btnCareer.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        openCareerModal();
      });
    }

    if (btnCareerClose) {
      btnCareerClose.addEventListener('click', function () {
        Audio.playSfx('ui');
        var modal = document.getElementById('modal-career');
        if (modal) modal.classList.add('hidden');
      });
    }

    var careerTabBtns = document.querySelectorAll('[data-career-tab]');
    for (var ct = 0; ct < careerTabBtns.length; ct += 1) {
      careerTabBtns[ct].addEventListener('click', function () {
        Audio.playSfx('ui');
        careerTab = this.getAttribute('data-career-tab') || 'missions';
        renderCareerModal();
      });
    }

    if (btnUpdates) {
      btnUpdates.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        var modal = document.getElementById('modal-updates');
        if (modal) modal.classList.remove('hidden');
      });
    }

    if (btnUpdatesClose) {
      btnUpdatesClose.addEventListener('click', function () {
        Audio.playSfx('ui');
        var modal = document.getElementById('modal-updates');
        if (modal) modal.classList.add('hidden');
      });
    }

    if (btnBackFromHeroes) {
      btnBackFromHeroes.addEventListener('click', function () {
        Audio.playSfx('ui');
        mode = 'menu';
        Audio.startMusic('menu');
        refreshMenus();
        UI.showScreen('screen-menu');
      });
    }

    if (btnEnterFromHeroes) {
      btnEnterFromHeroes.addEventListener('click', function () {
        Audio.playSfx('ui');
        startMatch(false);
      });
    }

    if (btnSettingsMenu) {
      btnSettingsMenu.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        openSettingsModal();
      });
    }

    if (btnPause) {
      btnPause.addEventListener('click', function () {
        Audio.playSfx('ui');
        handlePauseToggle();
      });
    }

    if (btnResume) {
      btnResume.addEventListener('click', function () {
        Audio.playSfx('ui');
        setPaused(false);
      });
    }

    if (btnPauseFinish) {
      btnPauseFinish.addEventListener('click', function () {
        Audio.playSfx('ui');
        if (matchType === 'classic' && MobaEngine) {
          var mst = MobaEngine.getState();
          if (mst) {
            mst.matchOver = true;
            mst.winnerTeam = mst.teamKills[mst.playerTeam] >= mst.teamKills[mst.enemyTeam] ? mst.playerTeam : mst.enemyTeam;
            finishClassicMatch(mst);
          }
          return;
        }
        finishMatch();
      });
    }

    if (btnPauseSettings) {
      btnPauseSettings.addEventListener('click', function () {
        Audio.playSfx('ui');
        openSettingsModal();
      });
    }

    if (btnPauseQuit) {
      btnPauseQuit.addEventListener('click', function () {
        Audio.playSfx('ui');
        setPaused(false);
        returnToMenu();
      });
    }

    if (btnPlayAgain) {
      btnPlayAgain.addEventListener('click', function () {
        Audio.playSfx('ui');
        if (matchType === 'classic' && lastClassicDraft) {
          startClassicMatch(lastClassicDraft);
        } else if (isMultiplayer && Multiplayer && Multiplayer.isConnected()) {
          Multiplayer.sendRestart();
        } else {
          startMatch(isSandbox);
        }
      });
    }

    if (btnResultsMenu) {
      btnResultsMenu.addEventListener('click', function () {
        Audio.playSfx('ui');
        returnToMenu();
      });
    }
  }

  function setMpStatus(text, isError) {
    var el = document.getElementById('mp-status-text');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-error', Boolean(isError));
  }

  function refreshMpRoomsList() {
    if (!Multiplayer) return;
    Multiplayer.fetchRooms(function (rooms, err) {
      UI.renderRoomsList(rooms, err, function (selectedCode) {
        var codeInput = document.getElementById('mp-room-code');
        if (codeInput) codeInput.value = selectedCode;
        joinMultiplayerRoom(selectedCode);
      });
    });
  }

  function joinMultiplayerRoom(overrideCode) {
    if (!Multiplayer) return;
    var nameInput = document.getElementById('mp-player-name');
    var codeInput = document.getElementById('mp-room-code');
    var botsToggle = document.getElementById('mp-fill-bots');

    var playerName = (nameInput && nameInput.value.trim()) || profile.playerName || 'KingPlayer';
    profile.playerName = playerName.slice(0, 16);
    saveProfile();

    var code = overrideCode || (codeInput && codeInput.value) || 'PUBLIC';
    var fillBots = botsToggle ? botsToggle.checked : true;

    Multiplayer.connectAndJoin({
      roomCode: code,
      playerName: profile.playerName,
      heroId: profile.selectedHero,
      fillBots: fillBots,
      profilePlayerId: Customization ? Customization.getPlayerId() : null,
      loadout: Customization ? Customization.getActiveLoadout(profile.selectedHero) : null,
    });
  }

  function bindMultiplayerEvents() {
    var modal = document.getElementById('modal-multiplayer');
    var btnOpen = document.getElementById('btn-open-multiplayer');
    var btnClose = document.getElementById('btn-mp-close');
    var btnQuick = document.getElementById('btn-mp-quick');
    var btnJoin = document.getElementById('btn-mp-join');
    var btnRefresh = document.getElementById('btn-mp-refresh');
    var nameInput = document.getElementById('mp-player-name');

    if (nameInput && profile.playerName) {
      nameInput.value = profile.playerName;
    }

    if (btnOpen && modal) {
      btnOpen.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        setMpStatus('Enter a room code or tap Quick Join PUBLIC to fight live.', false);
        modal.classList.remove('hidden');
        refreshMpRoomsList();
      });
    }

    if (btnClose && modal) {
      btnClose.addEventListener('click', function () {
        Audio.playSfx('ui');
        modal.classList.add('hidden');
      });
    }

    if (btnQuick) {
      btnQuick.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        var codeInput = document.getElementById('mp-room-code');
        if (codeInput) codeInput.value = 'PUBLIC';
        joinMultiplayerRoom('PUBLIC');
      });
    }

    if (btnJoin) {
      btnJoin.addEventListener('click', function () {
        Audio.unlock();
        Audio.playSfx('ui');
        joinMultiplayerRoom();
      });
    }

    if (btnRefresh) {
      btnRefresh.addEventListener('click', function () {
        Audio.playSfx('ui');
        refreshMpRoomsList();
      });
    }

    if (Multiplayer) {
      Multiplayer.setHandlers({
        onStatus: function (text, isErr) {
          setMpStatus(text, isErr);
        },
        onError: function (msg) {
          setMpStatus(msg, true);
        },
        onJoined: function (msg) {
          if (msg.validatedLoadout && Customization) {
            Customization.applyServerValidatedLoadout(
              msg.validatedLoadout.hero_id,
              msg.validatedLoadout
            );
          }
          enterMultiplayerArena(msg.roomCode, msg.snapshot);
        },
        onRestarted: function (snapshot) {
          enterMultiplayerArena(mpRoomCode || (snapshot && snapshot.code) || 'PUBLIC', snapshot);
        },
        onSnapshot: function (snapshot) {
          if (!isMultiplayer || !snapshot) return;
          var synced = Combat.applyServerSnapshot(snapshot, Multiplayer.getPlayerId());
          fighters = synced.fighters;
          if (synced.player) {
            player = synced.player;
            UI.refreshSkillBarLabels(player.hero);
          }
          matchTimeRemaining = snapshot.matchTimeRemaining;
          activeEvent = snapshot.activeEvent || null;
          UI.updateEventBanner(activeEvent);
          UI.updateRoomBadge(snapshot.code, fighters);
          if (snapshot.matchOver && mode === 'playing') {
            finishMatch();
          }
        },
        onEvents: function (events) {
          if (!isMultiplayer) return;
          Combat.ingestServerEvents(
            events,
            Multiplayer.getPlayerId(),
            settings,
            function (killer, victim, abilityName) {
              UI.addKillFeed(killer, victim, abilityName);
            },
            function (coins, xp) {
              matchEarnedCoins += coins;
              matchEarnedXp += xp;
              profile.coins += coins;
              profile.xp += xp;
              while (profile.xp >= CONFIG.XP_PER_LEVEL) {
                profile.xp -= CONFIG.XP_PER_LEVEL;
                profile.level += 1;
              }
              saveProfile();
            }
          );
        },
        onDisconnect: function () {
          if (isMultiplayer && mode === 'playing') {
            UI.addKillFeed({ name: 'Arena' }, { name: 'Connection lost' }, 'Offline');
          }
        },
      });
    }
  }

  function enterMultiplayerArena(roomCode, snapshot) {
    var modal = document.getElementById('modal-multiplayer');
    if (modal) modal.classList.add('hidden');

    isMultiplayer = true;
    matchType = 'arena';
    isSandbox = false;
    isPaused = false;
    mpRoomCode = roomCode || 'PUBLIC';
    mpInputTimer = 0;
    mpHeldAttackTimer = 0;
    mode = 'playing';
    matchEarnedCoins = 0;
    matchEarnedXp = 0;
    activeEvent = snapshot && snapshot.activeEvent ? snapshot.activeEvent : null;
    lastCountdownSec = -1;
    matchRecorded = false;
    if (Progression) Progression.setSandbox(false);
    if (MobaUI) MobaUI.setClassicHudMode(false);

    Combat.reset();
    Combat.setActiveEvent(activeEvent ? activeEvent.id : null);
    if (window.BOK.PowerUps) window.BOK.PowerUps.reset();
    UI.updateEventBanner(activeEvent);
    UI.clearKillFeed();

    var synced = Combat.applyServerSnapshot(snapshot, Multiplayer.getPlayerId());
    fighters = synced.fighters;
    player = synced.player;
    matchTimeRemaining = snapshot ? snapshot.matchTimeRemaining : CONFIG.MATCH_DURATION_SECONDS;

    if (player) {
      UI.refreshSkillBarLabels(player.hero);
    }
    Sandbox.syncWithState(false, player);
    UI.updateRoomBadge(mpRoomCode, fighters);
    Controls.updateTouchVisibility(settings.forceTouchControls);
    setPaused(false);
    UI.showScreen('screen-game');
    Audio.startMusic('arena');
  }

  function computeCurrentArenaMusic() {
    if (mode === 'heroSelect') return 'heroSelect';
    if (mode !== 'playing') return 'menu';
    if (!isSandbox && matchTimeRemaining > 0 && matchTimeRemaining <= 30) return 'final30s';
    if (Monsters && Monsters.isBossActiveNear && Monsters.isBossActiveNear(player)) return 'boss';
    return 'arena';
  }

  function updateMatchDynamicAudio() {
    Audio.startMusic(computeCurrentArenaMusic());
    if (!isSandbox && matchTimeRemaining > 0 && matchTimeRemaining <= 3) {
      var sec = Math.ceil(matchTimeRemaining);
      if (sec !== lastCountdownSec) {
        lastCountdownSec = sec;
        Audio.playCountdown(sec);
      }
    } else {
      lastCountdownSec = -1;
    }
  }

  function tickOfflineEvents(dt) {
    if (isMultiplayer || isSandbox) return;
    if (activeEvent) {
      activeEvent.remaining -= dt;
      var curSec = Math.ceil(activeEvent.remaining);
      if (curSec !== lastEventBannerSec) {
        lastEventBannerSec = curSec;
        UI.updateEventBanner(activeEvent);
      }
      if (activeEvent.remaining <= 0) {
        activeEvent = null;
        lastEventBannerSec = -1;
        Combat.setActiveEvent(null);
        UI.updateEventBanner(null);
        eventCooldownTimer = 38;
      }
      return;
    }

    eventCooldownTimer -= dt;
    if (eventCooldownTimer <= 0) {
      var keys = ['orb_surge', 'overcharge_pulse', 'chest_blessing'];
      var evKey = keys[eventCycleIdx % keys.length];
      eventCycleIdx += 1;
      var evDef = CONFIG.ARENA_EVENTS && CONFIG.ARENA_EVENTS[evKey];
      if (!evDef) {
        eventCooldownTimer = 38;
        return;
      }
      activeEvent = {
        id: evDef.id,
        label: evDef.name,
        color: evDef.color,
        remaining: evDef.duration,
      };
      lastEventBannerSec = Math.ceil(activeEvent.remaining);
      Combat.setActiveEvent(activeEvent.id);
      UI.updateEventBanner(activeEvent);
      UI.addKillFeed({ name: evDef.name }, { name: evDef.description }, 'EVENT');
      Audio.playSfx('boss_warn');

      if (evDef.id === 'orb_surge' && Monsters) {
        for (var oi = 0; oi < 6; oi += 1) {
          var oa = (oi / 6) * Math.PI * 2;
          Monsters.spawnXpOrb(
            CONFIG.ARENA_WIDTH * 0.5 + Math.cos(oa) * 195,
            CONFIG.ARENA_HEIGHT * 0.5 + Math.sin(oa) * 195,
            45
          );
        }
      } else if (evDef.id === 'chest_blessing') {
        for (var fi = 0; fi < fighters.length; fi += 1) {
          var f = fighters[fi];
          if (!f.alive) continue;
          f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2);
          f.energy = Math.min(f.maxEnergy, (f.energy || 0) + 30);
        }
        if (Monsters) {
          for (var bi = 0; bi < 4; bi += 1) {
            var ba = (bi / 4) * Math.PI * 2 + 0.4;
            Monsters.spawnXpOrb(
              CONFIG.ARENA_WIDTH * 0.5 + Math.cos(ba) * 150,
              CONFIG.ARENA_HEIGHT * 0.5 + Math.sin(ba) * 150,
              35
            );
          }
        }
      }
    }
  }

  function bindSettingsEvents() {
    var modal = document.getElementById('modal-settings');
    var btnClose = document.getElementById('btn-settings-close');
    var themeSel = document.getElementById('set-arena-theme');
    var qualitySel = document.getElementById('set-quality');
    var lightingToggle = document.getElementById('set-lighting');
    var reducedVfxToggle = document.getElementById('set-reduced-vfx');
    var shakeToggle = document.getElementById('set-screen-shake');
    var sfxToggle = document.getElementById('set-sfx-enabled');
    var musicToggle = document.getElementById('set-music-enabled');
    var masterVolRange = document.getElementById('set-master-vol');
    var musicVolRange = document.getElementById('set-music-vol');
    var sfxVolRange = document.getElementById('set-sfx-vol');
    var mutedToggle = document.getElementById('set-muted');
    var autoAimToggle = document.getElementById('set-auto-aim');
    var difficultySel = document.getElementById('set-difficulty');
    var dmgToggle = document.getElementById('set-damage-numbers');
    var touchToggle = document.getElementById('set-force-touch');

    if (btnClose && modal) {
      btnClose.addEventListener('click', function () {
        Audio.playSfx('ui');
        modal.classList.add('hidden');
      });
    }

    if (themeSel) {
      themeSel.value = settings.arenaTheme || 'neon_citadel';
      themeSel.addEventListener('change', function () {
        settings.arenaTheme = themeSel.value;
        saveSettings();
      });
    }

    if (qualitySel) {
      qualitySel.value = settings.quality || 'high';
      qualitySel.addEventListener('change', function () {
        settings.quality = qualitySel.value;
        saveSettings();
      });
    }

    var vfxPresetSel = document.getElementById('set-vfx-preset');
    var vfxJsonTextarea = document.getElementById('set-vfx-json');
    var btnVfxApply = document.getElementById('btn-vfx-apply-json');
    var btnVfxExport = document.getElementById('btn-vfx-export-json');
    var btnVfxReset = document.getElementById('btn-vfx-reset-preset');
    var vfxStatus = document.getElementById('vfx-pack-status');

    var VfxConfig = window.BOK.VfxConfig;

    if (vfxPresetSel) {
      vfxPresetSel.value = settings.vfxPreset || 'hero_signature';
      vfxPresetSel.addEventListener('change', function () {
        settings.vfxPreset = vfxPresetSel.value;
        if (settings.customVfxPack) {
          delete settings.customVfxPack;
        }
        if (vfxStatus) {
          vfxStatus.textContent = 'Preset set to: ' + vfxPresetSel.value;
          vfxStatus.style.color = '#38bdf8';
        }
        saveSettings();
      });
    }

    if (btnVfxExport && vfxJsonTextarea) {
      btnVfxExport.addEventListener('click', function () {
        if (!VfxConfig) return;
        var exported = VfxConfig.exportPresetPack(settings.vfxPreset || 'hero_signature');
        vfxJsonTextarea.value = JSON.stringify(exported, null, 2);
        if (vfxStatus) {
          vfxStatus.textContent = 'Exported preset: ' + exported.presetId;
          vfxStatus.style.color = '#22ff88';
        }
      });
    }

    if (btnVfxApply && vfxJsonTextarea) {
      btnVfxApply.addEventListener('click', function () {
        if (!VfxConfig) return;
        var raw = vfxJsonTextarea.value.trim();
        if (!raw) {
          if (vfxStatus) {
            vfxStatus.textContent = 'Please paste a valid JSON pack first.';
            vfxStatus.style.color = '#ef4444';
          }
          return;
        }
        try {
          var parsed = JSON.parse(raw);
          var res = VfxConfig.validatePresetPack(parsed);
          if (res.valid) {
            settings.customVfxPack = res.pack;
            if (res.pack.presetId) {
              settings.vfxPreset = res.pack.presetId;
              if (vfxPresetSel) vfxPresetSel.value = res.pack.presetId;
            }
            saveSettings();
            if (vfxStatus) {
              vfxStatus.textContent = 'Tuning pack "' + res.pack.packId + '" applied successfully!';
              vfxStatus.style.color = '#22ff88';
            }
          } else {
            if (vfxStatus) {
              vfxStatus.textContent = 'Validation error: ' + (res.errors ? res.errors.join(', ') : 'Invalid pack schema');
              vfxStatus.style.color = '#ef4444';
            }
          }
        } catch (err) {
          if (vfxStatus) {
            vfxStatus.textContent = 'Syntax error: invalid JSON string';
            vfxStatus.style.color = '#ef4444';
          }
        }
      });
    }

    if (btnVfxReset) {
      btnVfxReset.addEventListener('click', function () {
        delete settings.customVfxPack;
        settings.vfxPreset = 'hero_signature';
        if (vfxPresetSel) vfxPresetSel.value = 'hero_signature';
        if (vfxJsonTextarea) vfxJsonTextarea.value = '';
        if (vfxStatus) {
          vfxStatus.textContent = 'Reset to default hero signature preset.';
          vfxStatus.style.color = '#facc15';
        }
        saveSettings();
      });
    }

    if (lightingToggle) {
      lightingToggle.checked = settings.arenaLighting !== false;
      lightingToggle.addEventListener('change', function () {
        settings.arenaLighting = lightingToggle.checked;
        saveSettings();
      });
    }

    if (reducedVfxToggle) {
      reducedVfxToggle.checked = Boolean(settings.reducedVfx);
      reducedVfxToggle.addEventListener('change', function () {
        settings.reducedVfx = reducedVfxToggle.checked;
        saveSettings();
      });
    }

    if (shakeToggle) {
      shakeToggle.checked = settings.screenShake !== false;
      shakeToggle.addEventListener('change', function () {
        settings.screenShake = shakeToggle.checked;
        saveSettings();
      });
    }

    if (sfxToggle) {
      sfxToggle.checked = settings.sfxEnabled;
      sfxToggle.addEventListener('change', function () {
        settings.sfxEnabled = sfxToggle.checked;
        Audio.updateSettings(settings);
        saveSettings();
      });
    }

    if (musicToggle) {
      musicToggle.checked = settings.musicEnabled;
      musicToggle.addEventListener('change', function () {
        settings.musicEnabled = musicToggle.checked;
        Audio.updateSettings(settings);
        if (settings.musicEnabled) {
          Audio.startMusic(computeCurrentArenaMusic());
        }
        saveSettings();
      });
    }

    if (masterVolRange) {
      masterVolRange.value = String(Math.round((typeof settings.masterVol === 'number' ? settings.masterVol : 1) * 100));
      masterVolRange.addEventListener('input', function () {
        settings.masterVol = Number(masterVolRange.value) / 100;
        Audio.updateSettings(settings);
        saveSettings();
      });
    }

    if (musicVolRange) {
      musicVolRange.value = String(Math.round((typeof settings.musicVol === 'number' ? settings.musicVol : 0.35) * 100));
      musicVolRange.addEventListener('input', function () {
        settings.musicVol = Number(musicVolRange.value) / 100;
        Audio.updateSettings(settings);
        saveSettings();
      });
    }

    if (sfxVolRange) {
      sfxVolRange.value = String(Math.round((typeof settings.sfxVol === 'number' ? settings.sfxVol : 0.8) * 100));
      sfxVolRange.addEventListener('input', function () {
        settings.sfxVol = Number(sfxVolRange.value) / 100;
        Audio.updateSettings(settings);
        saveSettings();
      });
    }

    if (mutedToggle) {
      mutedToggle.checked = Boolean(settings.muted);
      mutedToggle.addEventListener('change', function () {
        settings.muted = mutedToggle.checked;
        Audio.updateSettings(settings);
        saveSettings();
      });
    }

    if (autoAimToggle) {
      autoAimToggle.checked = settings.autoAim;
      autoAimToggle.addEventListener('change', function () {
        settings.autoAim = autoAimToggle.checked;
        saveSettings();
      });
    }

    if (difficultySel) {
      difficultySel.value = settings.difficulty;
      difficultySel.addEventListener('change', function () {
        settings.difficulty = difficultySel.value;
        saveSettings();
      });
    }

    if (dmgToggle) {
      dmgToggle.checked = settings.showDamageNumbers;
      dmgToggle.addEventListener('change', function () {
        settings.showDamageNumbers = dmgToggle.checked;
        saveSettings();
      });
    }

    if (touchToggle) {
      touchToggle.checked = settings.forceTouchControls;
      touchToggle.addEventListener('change', function () {
        settings.forceTouchControls = touchToggle.checked;
        Controls.updateTouchVisibility(settings.forceTouchControls);
        saveSettings();
      });
    }
  }

  function openSettingsModal() {
    var modal = document.getElementById('modal-settings');
    if (modal) modal.classList.remove('hidden');
  }

  function handleSelectHero(heroId) {
    if (profile.unlockedHeroes.indexOf(heroId) === -1) return;
    profile.selectedHero = heroId;
    saveProfile();
    refreshMenus();
  }

  function handleUnlockHero(heroId) {
    var hero = window.BOK.getHeroById(heroId);
    if (!hero || profile.unlockedHeroes.indexOf(heroId) !== -1) return;
    if (profile.coins < hero.cost) return;

    profile.coins -= hero.cost;
    profile.unlockedHeroes.push(heroId);
    profile.selectedHero = heroId;
    saveProfile();
    if (Customization) {
      Customization.notifyHeroUnlock(heroId);
    }
    Audio.playSfx('unlock');
    refreshMenus();
  }

  function refreshMenus() {
    var selectedHero = window.BOK.getHeroById(profile.selectedHero);
    UI.updateLobbyProfile(profile, selectedHero);
    UI.renderHeroSelectGrid(profile, profile.selectedHero, handleSelectHero, handleUnlockHero);
    var claimBadge = document.getElementById('career-claim-badge');
    if (claimBadge && Progression) {
      var claimCount = Progression.getClaimableCount(
        Array.isArray(profile.unlockedHeroes) ? profile.unlockedHeroes.length : 1
      );
      claimBadge.textContent = String(claimCount);
      claimBadge.classList.toggle('hidden', claimCount <= 0);
    }
  }

  function startClassicMatch(draftCfg) {
    if (!MobaEngine || !MobaUI) return;
    if (isMultiplayer && Multiplayer) Multiplayer.leaveRoom();
    isMultiplayer = false;
    mpRoomCode = null;
    matchType = 'classic';
    lastClassicDraft = draftCfg;
    isSandbox = false;
    isPaused = false;
    mode = 'playing';
    matchRecorded = false;
    activeEvent = null;

    if (Progression) Progression.setSandbox(false);
    UI.clearKillFeed();
    UI.updateEventBanner(null);
    UI.updateRoomBadge(null, []);
    Sandbox.syncWithState(false, null);

    var pCosmetics = Customization ? Customization.getActiveCosmetics(draftCfg.playerHeroId) : null;
    var mst = MobaEngine.startMatch({
      playerTeam: draftCfg.playerTeam,
      playerHeroId: draftCfg.playerHeroId,
      playerSpellId: draftCfg.playerSpellId,
      difficulty: draftCfg.difficulty || settings.difficulty,
      playerName: profile.playerName || 'Player',
      playerCosmetics: pCosmetics,
      allyHeroIds: draftCfg.allyHeroIds,
      enemyHeroIds: draftCfg.enemyHeroIds,
    });

    player = mst.player;
    fighters = mst.fighters;
    resizeCanvas();
    if (MobaEngine.centerCameraOnPlayer) MobaEngine.centerCameraOnPlayer(canvas);
    MobaUI.setClassicHudMode(true);
    if (player) UI.refreshSkillBarLabels(player.hero);
    Controls.updateTouchVisibility(settings.forceTouchControls);
    setPaused(false);
    UI.showScreen('screen-game');
    Audio.startMusic('arena');
  }

  function finishClassicMatch(mobaState) {
    mode = 'results';
    isPaused = false;
    setPaused(false);
    var shopModal = document.getElementById('modal-moba-shop');
    var sbModal = document.getElementById('modal-moba-scoreboard');
    if (shopModal) shopModal.classList.add('hidden');
    if (sbModal) sbModal.classList.add('hidden');

    var p = mobaState.player;
    var playerWon = mobaState.winnerTeam === mobaState.playerTeam;
    var rewardCoins = (playerWon ? 240 : 110) + (p ? p.kills * 25 + p.assists * 10 : 0);
    var rewardXp = (playerWon ? 160 : 80) + (p ? p.kills * 15 : 0);

    profile.coins = (profile.coins || 0) + rewardCoins;
    profile.xp = (profile.xp || 0) + rewardXp;
    while (profile.xp >= CONFIG.XP_PER_LEVEL) {
      profile.xp -= CONFIG.XP_PER_LEVEL;
      profile.level += 1;
    }
    saveProfile();

    Audio.startMusic(playerWon ? 'victory' : 'defeat');

    if (Progression && !matchRecorded && p) {
      matchRecorded = true;
      Progression.recordMatch({
        mode: 'Classic 5v5',
        heroId: p.hero.id,
        rank: playerWon ? 1 : 2,
        total: 2,
        kills: p.kills,
        deaths: p.deaths,
        damageDealt: Math.round(p.damageDealt || 0),
        coinsEarned: rewardCoins,
      });
    }

    if (MobaUI) {
      MobaUI.renderClassicResults(mobaState, rewardCoins, rewardXp);
    }
  }

  function startMatch(sandboxFlag) {
    if (isMultiplayer && Multiplayer) {
      Multiplayer.leaveRoom();
    }
    isMultiplayer = false;
    mpRoomCode = null;
    matchType = 'arena';
    isSandbox = Boolean(sandboxFlag);
    isPaused = false;
    mode = 'playing';
    matchTimeRemaining = CONFIG.MATCH_DURATION_SECONDS;
    matchEarnedCoins = 0;
    matchEarnedXp = 0;
    activeEvent = null;
    eventCooldownTimer = 32;
    lastEventBannerSec = -1;
    lastCountdownSec = -1;
    matchRecorded = false;
    if (Progression) Progression.setSandbox(isSandbox);
    if (MobaUI) MobaUI.setClassicHudMode(false);

    Combat.reset();
    Combat.setActiveEvent(null);
    UI.updateEventBanner(null);
    if (Monsters) Monsters.reset();
    if (window.BOK.PowerUps) window.BOK.PowerUps.reset();
    UI.clearKillFeed();
    UI.updateRoomBadge(null, []);

    fighters = [];
    var hero = window.BOK.getHeroById(profile.selectedHero);
    var playerSpawn = Arena.findSafeSpawn(fighters);
    var customOpts = Customization
      ? {
          cosmetics: Customization.getActiveCosmetics(hero.id),
          stats: Customization.getComputedStats(hero.id),
        }
      : null;
    player = Combat.createFighter(
      'player',
      profile.playerName || 'Player',
      hero,
      true,
      playerSpawn,
      false,
      customOpts
    );
    fighters.push(player);

    var botCount = isSandbox ? 2 : CONFIG.FIGHTERS_PER_MATCH - 1;
    var bots = Bots.createBotPool(botCount, hero.id, fighters);
    for (var i = 0; i < bots.length; i += 1) {
      fighters.push(bots[i]);
    }

    UI.refreshSkillBarLabels(player.hero);
    Sandbox.syncWithState(isSandbox, player);
    Controls.updateTouchVisibility(settings.forceTouchControls);
    setPaused(false);

    UI.showScreen('screen-game');
    Audio.startMusic('arena');
  }

  function finishMatch() {
    mode = 'results';
    isPaused = false;
    setPaused(false);
    activeEvent = null;
    Combat.setActiveEvent(null);
    UI.updateEventBanner(null);

    var sorted = fighters.slice().sort(function (a, b) {
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (a.deaths !== b.deaths) return a.deaths - b.deaths;
      return b.damageDealt - a.damageDealt;
    });
    var playerRank = Math.max(
      1,
      sorted.findIndex(function (f) {
        return f.isPlayer;
      }) + 1
    );

    Audio.startMusic(playerRank === 1 ? 'victory' : 'defeat');

    if (Progression && !isSandbox && !matchRecorded && player) {
      matchRecorded = true;
      Progression.recordMatch({
        mode: isMultiplayer ? 'Online PvP' : 'Offline',
        heroId: player.hero.id,
        rank: playerRank,
        total: sorted.length,
        kills: player.kills,
        deaths: player.deaths,
        damageDealt: Math.round(player.damageDealt || 0),
        coinsEarned: matchEarnedCoins,
      });
    }

    UI.renderResults(fighters, player, matchEarnedCoins, matchEarnedXp, {
      isSandbox: isSandbox,
      roomCode: isMultiplayer ? mpRoomCode : null,
    });
  }

  function returnToMenu() {
    if (isMultiplayer && Multiplayer) {
      Multiplayer.leaveRoom();
    }
    isMultiplayer = false;
    mpRoomCode = null;
    matchType = 'arena';
    activeEvent = null;
    Combat.setActiveEvent(null);
    UI.updateEventBanner(null);
    UI.updateRoomBadge(null, []);
    if (MobaUI) {
      MobaUI.setClassicHudMode(false);
    }
    var shopModal = document.getElementById('modal-moba-shop');
    if (shopModal) shopModal.classList.add('hidden');
    var sbModal = document.getElementById('modal-moba-scoreboard');
    if (sbModal) sbModal.classList.add('hidden');
    var respawnOverlay = document.getElementById('respawn-overlay');
    if (respawnOverlay) respawnOverlay.classList.add('hidden');
    mode = 'menu';
    isPaused = false;
    setPaused(false);
    Audio.startMusic('menu');
    refreshMenus();
    UI.showScreen('screen-menu');
  }

  function setPaused(nextPaused) {
    isPaused = nextPaused;
    var pauseModal = document.getElementById('modal-pause');
    if (pauseModal) {
      pauseModal.classList.toggle('hidden', !isPaused);
    }
  }

  function handlePauseToggle() {
    if (mode !== 'playing') return;
    var settingsModal = document.getElementById('modal-settings');
    if (settingsModal && !settingsModal.classList.contains('hidden')) {
      settingsModal.classList.add('hidden');
      return;
    }
    setPaused(!isPaused);
  }

  function handleChestBroken(attacker, chestCfg, scaledCoins, scaledXp) {
    UI.addKillFeed(attacker, { name: 'Treasure Chest' }, '+20% DMG (20s)');
    if (!isSandbox && attacker && attacker.isPlayer) {
      var coinsAward = typeof scaledCoins === 'number' ? scaledCoins : chestCfg.coinsReward;
      var xpAward = typeof scaledXp === 'number' ? scaledXp : chestCfg.xpReward;
      matchEarnedCoins += coinsAward;
      matchEarnedXp += xpAward;
      profile.coins += coinsAward;
      profile.xp += xpAward;
      while (profile.xp >= CONFIG.XP_PER_LEVEL) {
        profile.xp -= CONFIG.XP_PER_LEVEL;
        profile.level += 1;
      }
      saveProfile();
      Audio.playSfx('levelup');
    }
  }

  function handleKill(attacker, victim, abilityName) {
    UI.addKillFeed(attacker, victim, abilityName);
    if (!isSandbox && attacker && attacker.isPlayer) {
      matchEarnedCoins += CONFIG.KILL_COINS_REWARD;
      matchEarnedXp += CONFIG.KILL_XP_REWARD;
      profile.coins += CONFIG.KILL_COINS_REWARD;
      profile.xp += CONFIG.KILL_XP_REWARD;
      while (profile.xp >= CONFIG.XP_PER_LEVEL) {
        profile.xp -= CONFIG.XP_PER_LEVEL;
        profile.level += 1;
      }
      saveProfile();
    }
  }

  function updateCamera() {
    if (!canvas || !player) return;
    var targetX = player.x - canvas.width / 2;
    var targetY = player.y - canvas.height / 2;

    var maxCamX = Math.max(0, CONFIG.ARENA_WIDTH - canvas.width);
    var maxCamY = Math.max(0, CONFIG.ARENA_HEIGHT - canvas.height);

    camera.x = Math.max(0, Math.min(maxCamX, targetX));
    camera.y = Math.max(0, Math.min(maxCamY, targetY));

    var shake = Combat.getCameraShake();
    if (shake > 0.1) {
      camera.x += (Math.random() - 0.5) * shake * 2;
      camera.y += (Math.random() - 0.5) * shake * 2;
    }
  }

  function findNearestTargetAngle(maxRange) {
    if (!player) return null;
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
    if (bestAngle === null && Monsters) {
      var monLimit = maxRange || 460;
      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        var mon = mons[m];
        if (!mon.alive) continue;
        var dm = Math.hypot(mon.x - player.x, mon.y - player.y);
        if (dm < monLimit) {
          monLimit = dm;
          bestAngle = Math.atan2(mon.y - player.y, mon.x - player.x);
        }
      }
      var chest = Monsters.getChest();
      if (chest && chest.alive) {
        var dc = Math.hypot(chest.x - player.x, chest.y - player.y);
        if (dc < monLimit) {
          bestAngle = Math.atan2(chest.y - player.y, chest.x - player.x);
        }
      }
    }
    return bestAngle;
  }

  function stepMultiplayer(dt, inputState) {
    if (player && player.alive) {
      if (inputState.skillAim && inputState.skillAim.active && !inputState.skillAim.isDragging) {
        var autoA = settings && settings.autoAim ? findNearestTargetAngle(460) : null;
        inputState.skillAim.angle = autoA !== null ? autoA : player.angle;
      }

      if (inputState.mouseAimActive) {
        var worldMouseX = inputState.mouseX + camera.x;
        var worldMouseY = inputState.mouseY + camera.y;
        player.angle = Math.atan2(worldMouseY - player.y, worldMouseX - player.x);
      } else if (Math.abs(inputState.moveX) > 0.05 || Math.abs(inputState.moveY) > 0.05) {
        player.angle = Math.atan2(inputState.moveY, inputState.moveX);
      }

      mpInputTimer -= dt;
      if (mpInputTimer <= 0) {
        mpInputTimer = 0.033;
        Multiplayer.sendInput(inputState.moveX, inputState.moveY, player.angle);
      }

      mpHeldAttackTimer -= dt;
      if (inputState.attackHeld && mpHeldAttackTimer <= 0) {
        mpHeldAttackTimer = 0.12;
        var heldAngle = player.angle;
        if (settings && settings.autoAim && !inputState.mouseAimActive) {
          var heldAuto = findNearestTargetAngle(420);
          if (heldAuto !== null) heldAngle = heldAuto;
        }
        Multiplayer.sendCast('attack', heldAngle);
      }

      while (inputState.queuedCasts.length > 0) {
        var cast = inputState.queuedCasts.shift();
        var castAngle = player.angle;
        if (cast.aimOverride && typeof cast.aimOverride.angle === 'number') {
          castAngle = cast.aimOverride.angle;
        } else if (settings && settings.autoAim && !inputState.mouseAimActive) {
          var snapAngle = findNearestTargetAngle(460);
          if (snapAngle !== null) castAngle = snapAngle;
        }
        Multiplayer.sendCast(cast.slot, castAngle);
      }
    } else {
      inputState.queuedCasts.length = 0;
    }

    Arena.updateAmbient(dt, settings);
    Combat.tickVisuals(dt, fighters);
    UI.updateKillFeed(dt);
    updateMatchDynamicAudio();
    updateCamera();

    if (ctx && canvas) {
      Arena.render(ctx, camera, canvas.width, canvas.height, elapsedSec, settings, activeEvent);
      Combat.renderWorldCombat(
        ctx,
        camera,
        fighters,
        inputState.skillAim,
        canvas.width,
        canvas.height
      );
    }

    UI.updateHud(player, fighters, matchTimeRemaining, false);
  }

  function step(timestamp) {
    var dt = lastTimestamp ? Math.min(0.05, (timestamp - lastTimestamp) / 1000) : 0.016;
    lastTimestamp = timestamp;
    elapsedSec += dt;

    if (mode === 'playing') {
      var inputState = Controls.getState();
      if (matchType === 'classic' && MobaEngine) {
        if (!isPaused) {
          MobaEngine.step(dt, inputState, settings, canvas);
          UI.updateKillFeed(dt);
          if (ctx && canvas) {
            MobaEngine.render(ctx, canvas, settings, inputState.skillAim);
          }
          if (MobaUI) {
            MobaUI.updateHud(MobaEngine.getState());
          }
        }
      } else if (isMultiplayer) {
        stepMultiplayer(dt, inputState);
      } else if (!isPaused) {
        if (!isSandbox) {
          matchTimeRemaining -= dt;
          if (matchTimeRemaining <= 0) {
            matchTimeRemaining = 0;
            finishMatch();
          }
        }

        if (mode === 'playing') {
          tickOfflineEvents(dt);
          Arena.updateAmbient(dt, settings);
          Player.update(player, dt, inputState, camera, fighters, handleKill, settings);

          for (var i = 0; i < fighters.length; i += 1) {
            if (!fighters[i].isPlayer && !fighters[i].isDummy) {
              Bots.update(fighters[i], dt, fighters, handleKill, settings);
            } else if (fighters[i].isDummy) {
              Combat.updateFighterVitals(fighters[i], dt, fighters, handleKill, settings);
            }
          }

          Combat.update(dt, fighters, handleKill, settings);
          UI.updateKillFeed(dt);
          updateMatchDynamicAudio();
          updateCamera();

          if (ctx && canvas) {
            Arena.render(ctx, camera, canvas.width, canvas.height, elapsedSec, settings, activeEvent);
            Combat.renderWorldCombat(
              ctx,
              camera,
              fighters,
              inputState.skillAim,
              canvas.width,
              canvas.height
            );
          }

          UI.updateHud(player, fighters, matchTimeRemaining, isSandbox);
        }
      }
    }

    animationId = window.requestAnimationFrame(step);
  }

  function startLoop() {
    if (animationId !== null) window.cancelAnimationFrame(animationId);
    animationId = window.requestAnimationFrame(step);
  }

  return {
    init: init,
  };
})();

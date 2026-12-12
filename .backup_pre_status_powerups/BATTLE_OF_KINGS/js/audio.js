/**
 * BATTLE OF KINGS — Multi-Bus Web Audio Engine with WAV Asset Playback + Procedural Fallback
 * Manages Master, Music, SFX, UI, and Combat buses, loop switching, throttling, and ad pause/resume.
 */
window.BOK = window.BOK || {};

window.BOK.Audio = (function () {
  var ctx = null;
  var masterGain = null;
  var musicGain = null;
  var sfxGain = null;
  var uiGain = null;
  var combatGain = null;

  var bufferCache = {};
  var pendingLoads = {};
  var fallbackTimer = null;
  var activeMusicSource = null;
  var musicMode = 'none'; // 'none' | 'menu' | 'heroSelect' | 'arena' | 'battle' | 'boss' | 'final30s' | 'victory' | 'defeat'
  var stepIndex = 0;
  var lastSfxTime = {};
  var isExternallyPaused = false;

  var settings = {
    sfxEnabled: true,
    musicEnabled: true,
    muted: false,
    masterVol: 1.0,
    musicVol: 0.35,
    sfxVol: 0.8,
    uiVol: 0.65,
    combatVol: 0.85,
  };

  var MUSIC_FILES = {
    menu: 'assets/audio/music/menu.wav',
    heroSelect: 'assets/audio/music/hero_select.wav',
    arena: 'assets/audio/music/battle.wav',
    battle: 'assets/audio/music/battle.wav',
    boss: 'assets/audio/music/boss.wav',
    final30s: 'assets/audio/music/final30s.wav',
    victory: 'assets/audio/music/victory.wav',
    defeat: 'assets/audio/music/defeat.wav',
  };

  var SFX_FILES = {
    ui: 'assets/audio/sfx/ui_click.wav',
    hero_select: 'assets/audio/sfx/hero_select.wav',
    unlock: 'assets/audio/sfx/unlock.wav',
    cast: 'assets/audio/sfx/attack_slash.wav',
    attack: 'assets/audio/sfx/attack_slash.wav',
    skill: 'assets/audio/sfx/attack_shadow.wav',
    special: 'assets/audio/sfx/attack_thunder.wav',
    attack_slash: 'assets/audio/sfx/attack_slash.wav',
    attack_gun: 'assets/audio/sfx/attack_gun.wav',
    attack_shadow: 'assets/audio/sfx/attack_shadow.wav',
    attack_thunder: 'assets/audio/sfx/attack_thunder.wav',
    attack_frost: 'assets/audio/sfx/attack_frost.wav',
    attack_beast: 'assets/audio/sfx/attack_beast.wav',
    hit: 'assets/audio/sfx/hit.wav',
    kill: 'assets/audio/sfx/kill.wav',
    death: 'assets/audio/sfx/death.wav',
    levelup: 'assets/audio/sfx/levelup.wav',
    chest_break: 'assets/audio/sfx/chest_break.wav',
    orb_pickup: 'assets/audio/sfx/orb_pickup.wav',
    countdown: 'assets/audio/sfx/countdown.wav',
    boss_warn: 'assets/audio/sfx/boss_warn.wav',
  };

  function ensureContext() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      uiGain = ctx.createGain();
      combatGain = ctx.createGain();

      uiGain.connect(sfxGain);
      combatGain.connect(sfxGain);
      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      syncBusGains();
    }
    if (ctx.state === 'suspended' && !isExternallyPaused) {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function syncBusGains() {
    if (!ctx || !masterGain) return;
    var now = ctx.currentTime;
    var masterVal = settings.muted ? 0 : Math.max(0, Math.min(1, settings.masterVol));
    var musicVal = settings.musicEnabled ? Math.max(0, Math.min(1, settings.musicVol)) : 0;
    var sfxVal = settings.sfxEnabled ? Math.max(0, Math.min(1, settings.sfxVol)) : 0;
    masterGain.gain.setValueAtTime(masterVal, now);
    musicGain.gain.setValueAtTime(musicVal, now);
    sfxGain.gain.setValueAtTime(sfxVal, now);
    uiGain.gain.setValueAtTime(Math.max(0, Math.min(1, settings.uiVol)), now);
    combatGain.gain.setValueAtTime(Math.max(0, Math.min(1, settings.combatVol)), now);
  }

  function loadBuffer(url, callback) {
    if (bufferCache[url]) {
      if (callback) callback(bufferCache[url]);
      return;
    }
    if (typeof fetch !== 'function' || window.location.protocol === 'file:') return;
    if (pendingLoads[url]) {
      if (callback) pendingLoads[url].push(callback);
      return;
    }
    pendingLoads[url] = callback ? [callback] : [];

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error('Audio fetch failed');
        return res.arrayBuffer();
      })
      .then(function (ab) {
        var audio = ensureContext();
        if (!audio) return null;
        return audio.decodeAudioData(ab);
      })
      .then(function (decoded) {
        if (!decoded) return;
        bufferCache[url] = decoded;
        var cbs = pendingLoads[url] || [];
        delete pendingLoads[url];
        for (var i = 0; i < cbs.length; i += 1) {
          cbs[i](decoded);
        }
      })
      .catch(function () {
        delete pendingLoads[url];
      });
  }

  function preloadAssets() {
    var mKeys = Object.keys(MUSIC_FILES);
    for (var i = 0; i < mKeys.length; i += 1) {
      loadBuffer(MUSIC_FILES[mKeys[i]]);
    }
    var sKeys = Object.keys(SFX_FILES);
    for (var j = 0; j < sKeys.length; j += 1) {
      loadBuffer(SFX_FILES[sKeys[j]]);
    }
  }

  function playTone(freq, duration, type, volume, endFreq, destNode) {
    var audio = ensureContext();
    if (!audio || volume <= 0.001) return;

    var now = audio.currentTime;
    var osc = audio.createOscillator();
    var gain = audio.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(destNode || combatGain || audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playProceduralSfx(kind) {
    var vol = 0.16;
    var dest = kind === 'ui' || kind === 'hero_select' || kind === 'unlock' ? uiGain : combatGain;

    switch (kind) {
      case 'cast':
      case 'attack':
      case 'attack_slash':
        playTone(460, 0.1, 'triangle', vol * 0.85, 210, dest);
        break;
      case 'attack_gun':
        playTone(210, 0.11, 'square', vol * 0.75, 70, dest);
        break;
      case 'attack_shadow':
      case 'skill':
        playTone(540, 0.15, 'sawtooth', vol * 0.65, 250, dest);
        break;
      case 'attack_thunder':
      case 'special':
        playTone(230, 0.34, 'sawtooth', vol, 680, dest);
        playTone(115, 0.38, 'sine', vol * 0.9, 58, dest);
        break;
      case 'attack_frost':
        playTone(860, 0.18, 'sine', vol * 0.75, 420, dest);
        break;
      case 'attack_beast':
        playTone(165, 0.2, 'sawtooth', vol * 0.75, 95, dest);
        break;
      case 'hit':
        playTone(175, 0.08, 'square', vol * 0.65, 80, dest);
        break;
      case 'death':
        playTone(240, 0.28, 'sawtooth', vol * 0.85, 65, dest);
        break;
      case 'kill':
      case 'chest_break':
        playTone(523.25, 0.12, 'triangle', vol * 0.9, 659.25, dest);
        setTimeout(function () {
          playTone(783.99, 0.18, 'triangle', vol * 0.9, 1046.5, dest);
        }, 70);
        break;
      case 'levelup':
      case 'unlock':
        playTone(440, 0.12, 'sine', vol * 0.9, 554.37, dest);
        setTimeout(function () {
          playTone(659.25, 0.22, 'sine', vol * 0.9, 880, dest);
        }, 90);
        break;
      case 'orb_pickup':
        playTone(690, 0.08, 'sine', vol * 0.55, 980, dest);
        break;
      case 'countdown':
        playTone(740, 0.12, 'triangle', vol * 0.7, 740, uiGain);
        break;
      case 'boss_warn':
        playTone(130, 0.38, 'sawtooth', vol * 0.85, 88, combatGain);
        break;
      case 'hero_select':
        playTone(523.25, 0.12, 'triangle', vol * 0.65, 783.99, uiGain);
        break;
      case 'ui':
        playTone(620, 0.05, 'sine', vol * 0.5, 740, uiGain);
        break;
      default:
        break;
    }
  }

  function updateSettings(nextSettings) {
    if (!nextSettings) return;
    if (typeof nextSettings.sfxEnabled === 'boolean') settings.sfxEnabled = nextSettings.sfxEnabled;
    if (typeof nextSettings.musicEnabled === 'boolean') settings.musicEnabled = nextSettings.musicEnabled;
    if (typeof nextSettings.muted === 'boolean') settings.muted = nextSettings.muted;
    if (typeof nextSettings.masterVol === 'number') settings.masterVol = nextSettings.masterVol;
    if (typeof nextSettings.musicVol === 'number') settings.musicVol = nextSettings.musicVol;
    if (typeof nextSettings.sfxVol === 'number') settings.sfxVol = nextSettings.sfxVol;
    if (typeof nextSettings.uiVol === 'number') settings.uiVol = nextSettings.uiVol;
    if (typeof nextSettings.combatVol === 'number') settings.combatVol = nextSettings.combatVol;

    syncBusGains();
    if (!settings.musicEnabled) {
      stopMusic();
    }
  }

  function playSfx(kind) {
    if (!settings.sfxEnabled || settings.muted || settings.masterVol <= 0.001) return;
    var nowMs = Date.now();
    var cooldown = kind === 'hit' || kind === 'orb_pickup' ? 50 : 40;
    if (lastSfxTime[kind] && nowMs - lastSfxTime[kind] < cooldown) return;
    lastSfxTime[kind] = nowMs;

    var audio = ensureContext();
    if (!audio || audio.state !== 'running') return;

    var url = SFX_FILES[kind];
    if (url && bufferCache[url]) {
      var src = audio.createBufferSource();
      src.buffer = bufferCache[url];
      var isUi = kind === 'ui' || kind === 'hero_select' || kind === 'unlock' || kind === 'countdown';
      src.connect(isUi ? uiGain : combatGain);
      src.start(0);
      return;
    }

    if (url) loadBuffer(url);
    playProceduralSfx(kind);
  }

  function playHeroSfx(heroId, slotKey) {
    if (heroId === 'jonathan') {
      playSfx(slotKey === 'Space' ? 'special' : 'attack_gun');
    } else if (heroId === 'phantom') {
      playSfx(slotKey === 'Space' ? 'special' : 'attack_shadow');
    } else if (heroId === 'volt') {
      playSfx('attack_thunder');
    } else if (heroId === 'glacius') {
      playSfx(slotKey === 'Space' ? 'special' : 'attack_frost');
    } else if (heroId === 'dreadroot') {
      playSfx(slotKey === 'Space' ? 'special' : 'attack_beast');
    } else if (heroId === 'xeno') {
      playSfx(slotKey === 'Space' ? 'special' : 'attack_shadow');
    } else {
      playSfx(slotKey === 'attack' ? 'attack_slash' : slotKey === 'Space' ? 'special' : 'skill');
    }
  }

  function playCountdown(num) {
    if (!settings.sfxEnabled || settings.muted) return;
    playSfx('countdown');
    if (num === 1) {
      setTimeout(function () {
        playTone(1046.5, 0.22, 'triangle', 0.14, 1046.5, uiGain);
      }, 110);
    }
  }

  function stopActiveBufferMusic() {
    if (activeMusicSource) {
      try {
        activeMusicSource.stop(0);
      } catch {
        // Ignore already stopped
      }
      activeMusicSource.disconnect();
      activeMusicSource = null;
    }
  }

  function startMusic(mode) {
    if (!settings.musicEnabled) {
      stopMusic();
      return;
    }
    if (musicMode === mode && (activeMusicSource || fallbackTimer !== null)) return;
    stopMusic();
    musicMode = mode;
    if (mode === 'none') return;

    var url = MUSIC_FILES[mode] || MUSIC_FILES.menu;
    var oneShot = mode === 'victory' || mode === 'defeat';

    function startDecodedLoop(buffer) {
      if (musicMode !== mode || !settings.musicEnabled) return;
      var audio = ensureContext();
      if (!audio) return;
      stopActiveBufferMusic();
      if (fallbackTimer !== null) {
        clearInterval(fallbackTimer);
        fallbackTimer = null;
      }
      var src = audio.createBufferSource();
      src.buffer = buffer;
      src.loop = !oneShot;
      src.connect(musicGain);
      src.start(0);
      activeMusicSource = src;
    }

    if (url && bufferCache[url]) {
      startDecodedLoop(bufferCache[url]);
      return;
    }

    if (url) {
      loadBuffer(url, function (decoded) {
        if (musicMode === mode) startDecodedLoop(decoded);
      });
    }

    // Immediate procedural fallback while async WAV decodes or on file:// protocol
    var menuScale = [220, 261.63, 329.63, 392.0, 329.63, 293.66];
    var arenaScale = [146.83, 146.83, 220, 196, 174.61, 146.83, 261.63, 220];
    var bossScale = [110, 146.83, 138.59, 164.81, 130.81, 110, 174.61, 146.83];
    var intenseScale = [164.81, 196, 246.94, 293.66, 246.94, 196, 220, 261.63];

    var notes = mode === 'boss' ? bossScale : mode === 'final30s' ? intenseScale : mode === 'arena' || mode === 'battle' ? arenaScale : menuScale;
    var intervalMs = mode === 'final30s' ? 210 : mode === 'boss' ? 240 : mode === 'arena' || mode === 'battle' ? 270 : 480;

    if (oneShot) {
      playProceduralSfx(mode === 'victory' ? 'kill' : 'death');
      return;
    }

    fallbackTimer = setInterval(function () {
      if (!settings.musicEnabled || settings.muted || !ctx || ctx.state !== 'running') return;
      var freq = notes[stepIndex % notes.length];
      stepIndex += 1;
      playTone(freq, intervalMs * 0.0008, mode === 'menu' || mode === 'heroSelect' ? 'sine' : 'triangle', 0.055, freq * 0.99, musicGain);
    }, intervalMs);
  }

  function stopMusic() {
    stopActiveBufferMusic();
    if (fallbackTimer !== null) {
      clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
    musicMode = 'none';
  }

  function pauseForAd() {
    isExternallyPaused = true;
    if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
      ctx.suspend().catch(function () {});
    }
  }

  function resumeAfterAd() {
    isExternallyPaused = false;
    if (ctx && ctx.state === 'suspended' && (settings.musicEnabled || settings.sfxEnabled)) {
      ctx.resume().catch(function () {});
    }
  }

  function unlock() {
    if (!isExternallyPaused) {
      ensureContext();
      preloadAssets();
    }
  }

  return {
    unlock: unlock,
    updateSettings: updateSettings,
    playSfx: playSfx,
    playHeroSfx: playHeroSfx,
    playCountdown: playCountdown,
    startMusic: startMusic,
    stopMusic: stopMusic,
    pauseForAd: pauseForAd,
    resumeAfterAd: resumeAfterAd,
  };
})();

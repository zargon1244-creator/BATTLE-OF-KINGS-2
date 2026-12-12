/**
 * BATTLE OF KINGS — Procedural Web Audio Engine
 * Separate menu/arena music and hit, cast, kill, level-up, and death SFX.
 */
window.BOK = window.BOK || {};

window.BOK.Audio = (function () {
  var ctx = null;
  var musicTimer = null;
  var musicMode = 'none'; // 'none' | 'menu' | 'arena'
  var stepIndex = 0;

  var settings = {
    sfxEnabled: true,
    musicEnabled: true,
  };

  function ensureContext() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, duration, type, volume, endFreq) {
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
    gain.connect(audio.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function updateSettings(nextSettings) {
    if (!nextSettings) return;
    if (typeof nextSettings.sfxEnabled === 'boolean') {
      settings.sfxEnabled = nextSettings.sfxEnabled;
    }
    if (typeof nextSettings.musicEnabled === 'boolean') {
      settings.musicEnabled = nextSettings.musicEnabled;
      if (!settings.musicEnabled) {
        stopMusic();
      }
    }
  }

  function playSfx(kind) {
    if (!settings.sfxEnabled) return;
    var vol = 0.16;

    switch (kind) {
      case 'cast':
      case 'attack':
        playTone(460, 0.1, 'triangle', vol * 0.85, 210);
        break;
      case 'skill':
        playTone(580, 0.15, 'sawtooth', vol * 0.65, 290);
        break;
      case 'special':
        playTone(230, 0.34, 'sawtooth', vol, 680);
        playTone(115, 0.38, 'sine', vol * 0.9, 58);
        break;
      case 'hit':
        playTone(175, 0.08, 'square', vol * 0.65, 80);
        break;
      case 'death':
        playTone(240, 0.28, 'sawtooth', vol * 0.85, 65);
        break;
      case 'kill':
        playTone(523.25, 0.12, 'triangle', vol * 0.9, 659.25);
        setTimeout(function () {
          playTone(783.99, 0.18, 'triangle', vol * 0.9, 1046.5);
        }, 70);
        break;
      case 'levelup':
        playTone(440, 0.12, 'sine', vol * 0.9, 554.37);
        setTimeout(function () {
          playTone(659.25, 0.22, 'sine', vol * 0.9, 880);
        }, 90);
        break;
      case 'ui':
        playTone(620, 0.05, 'sine', vol * 0.5, 740);
        break;
      default:
        break;
    }
  }

  function startMusic(mode) {
    if (!settings.musicEnabled) {
      stopMusic();
      return;
    }
    if (musicMode === mode && musicTimer !== null) return;
    stopMusic();
    musicMode = mode;
    if (mode === 'none') return;

    var menuScale = [220, 261.63, 329.63, 392.0, 329.63, 293.66];
    var arenaScale = [146.83, 146.83, 220, 196, 174.61, 146.83, 261.63, 220];
    var intervalMs = mode === 'arena' ? 270 : 500;

    musicTimer = setInterval(function () {
      if (!settings.musicEnabled || !ctx || ctx.state !== 'running') return;
      var vol = 0.035;
      var notes = mode === 'arena' ? arenaScale : menuScale;
      var freq = notes[stepIndex % notes.length];
      stepIndex += 1;

      playTone(
        freq,
        mode === 'arena' ? 0.22 : 0.4,
        mode === 'arena' ? 'triangle' : 'sine',
        vol,
        freq * 0.98
      );
    }, intervalMs);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    musicMode = 'none';
  }

  var isExternallyPaused = false;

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
    }
  }

  return {
    unlock: unlock,
    updateSettings: updateSettings,
    playSfx: playSfx,
    startMusic: startMusic,
    stopMusic: stopMusic,
    pauseForAd: pauseForAd,
    resumeAfterAd: resumeAfterAd,
  };
})();

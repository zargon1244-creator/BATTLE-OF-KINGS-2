/**
 * BATTLE OF KINGS — PHALMORA Splash Loading Controller
 * Preloads core sprites & fonts while smoothly animating progress 0% -> 100%.
 */
window.BOK = window.BOK || {};

window.BOK.Loading = (function () {
  var CONFIG = window.BOK.CONFIG;

  function preloadAssets(timeoutMs) {
    var tasks = [];

    if (document.fonts && document.fonts.ready) {
      tasks.push(document.fonts.ready.catch(function () {}));
    }

    var monsterTypes = (CONFIG && CONFIG.MONSTER_TYPES) || {};
    var keys = Object.keys(monsterTypes);
    for (var i = 0; i < keys.length; i += 1) {
      var def = monsterTypes[keys[i]];
      if (!def || !def.spritePath) continue;
      tasks.push(
        new Promise(function (resolve) {
          var img = new Image();
          img.onload = resolve;
          img.onerror = resolve;
          img.src = def.spritePath;
        })
      );
    }

    var allDone = Promise.all(tasks);
    var ceiling = new Promise(function (resolve) {
      setTimeout(resolve, timeoutMs || 2600);
    });

    return Promise.race([allDone, ceiling]);
  }

  function start(onComplete) {
    var overlay = document.getElementById('loading-screen');
    var track = document.getElementById('loading-bar-track');
    var fill = document.getElementById('loading-bar-fill');
    var percentEl = document.getElementById('loading-percent');

    if (!overlay || !fill || !percentEl) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    var assetsReady = false;
    var finished = false;
    var minDurationMs = 1750;
    var startTime = performance.now();
    var currentProgress = 0;

    preloadAssets(2500).then(function () {
      assetsReady = true;
    });

    function renderProgress(val) {
      var clamped = Math.max(0, Math.min(100, val));
      var rounded = Math.round(clamped);
      fill.style.width = clamped.toFixed(1) + '%';
      percentEl.textContent = rounded + '%';
      if (track) {
        track.setAttribute('aria-valuenow', String(rounded));
      }
    }

    function finishSplash() {
      if (finished) return;
      finished = true;
      renderProgress(100);
      setTimeout(function () {
        overlay.classList.add('is-done');
        if (typeof onComplete === 'function') {
          onComplete();
        }
        setTimeout(function () {
          overlay.classList.add('is-hidden');
        }, 480);
      }, 160);
    }

    function step(now) {
      if (finished) return;
      var elapsed = now - startTime;
      var timeRatio = Math.min(1, elapsed / minDurationMs);
      // Smooth ease-out curve through 78% -> 100%
      var eased = 1 - Math.pow(1 - timeRatio, 2.15);
      var target = eased * 100;

      if (!assetsReady && target > 86) {
        target = 86;
      }

      if (target > currentProgress) {
        currentProgress = target;
      }

      renderProgress(currentProgress);

      if (assetsReady && timeRatio >= 1 && currentProgress >= 99.4) {
        finishSplash();
        return;
      }

      requestAnimationFrame(step);
    }

    renderProgress(0);
    requestAnimationFrame(step);
  }

  return {
    start: start,
  };
})();

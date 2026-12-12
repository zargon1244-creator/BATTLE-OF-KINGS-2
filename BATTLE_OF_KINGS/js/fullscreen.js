/**
 * BATTLE OF KINGS — Cross-Platform Fullscreen Manager
 * Uses browser Fullscreen API when allowed and falls back to viewport fullscreen mode.
 */
window.BOK = window.BOK || {};

window.BOK.Fullscreen = (function () {
  var cssFullscreen = false;
  var listeners = [];

  function isNativeFullscreen() {
    return Boolean(
      document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
    );
  }

  function isFullscreen() {
    return isNativeFullscreen() || cssFullscreen;
  }

  function notify() {
    var active = isFullscreen();
    document.documentElement.classList.toggle('is-viewport-fullscreen', cssFullscreen);
    document.body.classList.toggle('is-viewport-fullscreen', cssFullscreen);

    var buttons = document.querySelectorAll('[data-fullscreen-toggle]');
    for (var i = 0; i < buttons.length; i += 1) {
      var btn = buttons[i];
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('title', active ? 'Exit Fullscreen' : 'Enter Fullscreen');
      var label = btn.querySelector('[data-fullscreen-label]');
      if (label) {
        label.textContent = active ? 'Exit Fullscreen' : 'Fullscreen';
      }
    }

    for (var j = 0; j < listeners.length; j += 1) {
      try {
        listeners[j](active);
      } catch {
        // Ignore subscriber error
      }
    }
  }

  function enter() {
    var root = document.documentElement;
    var req =
      root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.mozRequestFullScreen ||
      root.msRequestFullscreen;

    if (typeof req === 'function') {
      try {
        var result = req.call(root);
        if (result && typeof result.then === 'function') {
          return result
            .then(function () {
              cssFullscreen = false;
              notify();
              return true;
            })
            .catch(function () {
              cssFullscreen = true;
              notify();
              return true;
            });
        }
        notify();
        return Promise.resolve(true);
      } catch {
        cssFullscreen = true;
        notify();
        return Promise.resolve(true);
      }
    }

    cssFullscreen = true;
    notify();
    return Promise.resolve(true);
  }

  function exit() {
    cssFullscreen = false;
    if (isNativeFullscreen()) {
      var exitFn =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.mozCancelFullScreen ||
        document.msExitFullscreen;
      if (typeof exitFn === 'function') {
        try {
          var res = exitFn.call(document);
          if (res && typeof res.then === 'function') {
            return res
              .catch(function () {})
              .then(function () {
                notify();
                return false;
              });
          }
        } catch {
          // Ignore exit error
        }
      }
    }
    notify();
    return Promise.resolve(false);
  }

  function toggle() {
    if (isFullscreen()) {
      return exit();
    }
    return enter();
  }

  function bindToggleButton(btn) {
    if (!btn || btn.dataset.fsBound === '1') return;
    btn.dataset.fsBound = '1';
    btn.setAttribute('data-fullscreen-toggle', '1');
    btn.addEventListener('click', function () {
      if (window.BOK && window.BOK.Audio) {
        window.BOK.Audio.unlock();
        window.BOK.Audio.playSfx('ui');
      }
      toggle();
    });
    notify();
  }

  function init() {
    document.addEventListener('fullscreenchange', function () {
      if (!isNativeFullscreen()) {
        cssFullscreen = false;
      }
      notify();
    });
    document.addEventListener('webkitfullscreenchange', function () {
      if (!isNativeFullscreen()) {
        cssFullscreen = false;
      }
      notify();
    });
    window.addEventListener('keydown', function (e) {
      if (e.code === 'F11') {
        e.preventDefault();
        toggle();
      } else if (e.code === 'Escape' && cssFullscreen && !isNativeFullscreen()) {
        exit();
      }
    });

    var existing = document.querySelectorAll('[data-fullscreen-toggle]');
    for (var i = 0; i < existing.length; i += 1) {
      bindToggleButton(existing[i]);
    }
    notify();
  }

  function onChange(cb) {
    if (typeof cb === 'function') {
      listeners.push(cb);
    }
  }

  return {
    init: init,
    enter: enter,
    exit: exit,
    toggle: toggle,
    isFullscreen: isFullscreen,
    bindToggleButton: bindToggleButton,
    onChange: onChange,
  };
})();

/**
 * BATTLE OF KINGS — Desktop Keyboard (WASD/Arrows, J, Q/E/R/F or 1-4, T/5, Space),
 * Simultaneous Multi-Touch Joystick & Tap-Drag Skill Casting
 */
window.BOK = window.BOK || {};

window.BOK.Controls = (function () {
  var Audio = window.BOK.Audio;

  var keysDown = {};
  var joystickVector = { x: 0, y: 0 };
  var joystickPointerId = null;
  var onPauseToggle = null;
  var mobaCallbacks = null;

  var state = {
    moveX: 0,
    moveY: 0,
    mouseX: 0,
    mouseY: 0,
    mouseAimActive: false,
    attackHeld: false,
    queuedCasts: [],
    skillAim: {
      active: false,
      slot: null,
      angle: 0,
      power: 1,
      cancelled: false,
      pointerId: null,
      buttonEl: null,
      startX: 0,
      startY: 0,
      isDragging: false,
    },
  };

  function recomputeMovement() {
    var kx = 0;
    var ky = 0;
    if (keysDown['KeyW'] || keysDown['ArrowUp']) ky -= 1;
    if (keysDown['KeyS'] || keysDown['ArrowDown']) ky += 1;
    if (keysDown['KeyA'] || keysDown['ArrowLeft']) kx -= 1;
    if (keysDown['KeyD'] || keysDown['ArrowRight']) kx += 1;

    var x = kx + joystickVector.x;
    var y = ky + joystickVector.y;
    var mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    state.moveX = x;
    state.moveY = y;
  }

  function isTouchDevice() {
    return (
      'ontouchstart' in window ||
      (navigator && navigator.maxTouchPoints > 0) ||
      window.innerWidth <= 768
    );
  }

  function queueCast(slot, aimOverride) {
    state.queuedCasts.push({
      slot: slot,
      aimOverride: aimOverride || null,
    });
  }

  function init(canvas, pauseCallback, extraCallbacks) {
    onPauseToggle = pauseCallback;
    mobaCallbacks = extraCallbacks || null;

    window.addEventListener('keydown', function (e) {
      Audio.unlock();
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (typeof onPauseToggle === 'function') onPauseToggle();
        return;
      }

      if (e.code === 'Tab' && mobaCallbacks && typeof mobaCallbacks.onScoreboard === 'function') {
        e.preventDefault();
        mobaCallbacks.onScoreboard();
        return;
      }

      if (e.code === 'KeyM' && mobaCallbacks && typeof mobaCallbacks.onShop === 'function') {
        mobaCallbacks.onShop();
        return;
      }

      if (e.code === 'KeyB' && mobaCallbacks && typeof mobaCallbacks.onRecall === 'function') {
        mobaCallbacks.onRecall();
        return;
      }

      keysDown[e.code] = true;
      recomputeMovement();

      if (e.code === 'KeyJ') {
        state.attackHeld = true;
        queueCast('attack', null);
      } else if (e.code === 'KeyQ' || e.code === 'Digit1') {
        queueCast('Q', null);
      } else if (e.code === 'KeyE' || e.code === 'Digit2') {
        queueCast('E', null);
      } else if (e.code === 'KeyR' || e.code === 'Digit3') {
        queueCast('R', null);
      } else if (e.code === 'KeyF' || e.code === 'Digit4') {
        queueCast('F', null);
      } else if (e.code === 'KeyT' || e.code === 'Digit5') {
        queueCast('T', null);
      } else if (e.code === 'KeyG' || e.code === 'KeyD') {
        queueCast('moba_spell', null);
      } else if (e.code === 'Space') {
        e.preventDefault();
        queueCast('Space', null);
      }
    });

    window.addEventListener('keyup', function (e) {
      delete keysDown[e.code];
      recomputeMovement();
      if (e.code === 'KeyJ') {
        state.attackHeld = false;
      }
    });

    window.addEventListener('blur', function () {
      keysDown = {};
      state.attackHeld = false;
      joystickVector = { x: 0, y: 0 };
      recomputeMovement();
      resetSkillAim();
    });

    if (canvas) {
      canvas.addEventListener('mousemove', function (e) {
        var rect = canvas.getBoundingClientRect();
        state.mouseX = e.clientX - rect.left;
        state.mouseY = e.clientY - rect.top;
        state.mouseAimActive = true;
      });

      canvas.addEventListener('mousedown', function (e) {
        if (e.button !== 0) return;
        Audio.unlock();
        var rect = canvas.getBoundingClientRect();
        state.mouseX = e.clientX - rect.left;
        state.mouseY = e.clientY - rect.top;
        state.mouseAimActive = true;
        state.attackHeld = true;
        queueCast('attack', null);
      });

      window.addEventListener('mouseup', function () {
        state.attackHeld = false;
      });
    }

    setupVirtualJoystick();
    setupTapDragSkillButtons();
  }

  function setupVirtualJoystick() {
    var zone = document.getElementById('joystick-zone');
    var knob = document.getElementById('joystick-knob');
    if (!zone || !knob) return;

    var maxDist = 42;

    function updateKnob(clientX, clientY) {
      var rect = zone.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = clientX - cx;
      var dy = clientY - cy;
      var dist = Math.hypot(dx, dy);

      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }

      knob.style.transform = 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px)';
      joystickVector.x = dx / maxDist;
      joystickVector.y = dy / maxDist;
      state.mouseAimActive = false;
      recomputeMovement();
    }

    function resetKnob() {
      joystickPointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      joystickVector.x = 0;
      joystickVector.y = 0;
      recomputeMovement();
    }

    zone.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      Audio.unlock();
      if (joystickPointerId !== null) return;
      joystickPointerId = e.pointerId;
      if (zone.setPointerCapture) {
        try {
          zone.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
      updateKnob(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joystickPointerId) return;
      e.preventDefault();
      updateKnob(e.clientX, e.clientY);
    });

    zone.addEventListener('pointerup', function (e) {
      if (e.pointerId === joystickPointerId) resetKnob();
    });

    zone.addEventListener('pointercancel', function (e) {
      if (e.pointerId === joystickPointerId) resetKnob();
    });
  }

  function resetSkillAim() {
    var aim = state.skillAim;
    if (aim.buttonEl) {
      aim.buttonEl.classList.remove('is-aiming');
      aim.buttonEl.classList.remove('is-pressed');
      var thumb = aim.buttonEl.querySelector('.skill-drag-thumb');
      if (thumb) thumb.style.transform = 'translate(0px, 0px)';
    }
    var cancelEl = document.getElementById('skill-cancel-zone');
    if (cancelEl) {
      cancelEl.classList.add('hidden');
      cancelEl.classList.remove('is-hot');
    }
    aim.active = false;
    aim.slot = null;
    aim.pointerId = null;
    aim.buttonEl = null;
    aim.cancelled = false;
    aim.isDragging = false;
  }

  function isPointInCancelZone(clientX, clientY) {
    var cancelEl = document.getElementById('skill-cancel-zone');
    if (!cancelEl || cancelEl.classList.contains('hidden')) return false;
    var rect = cancelEl.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    return Math.hypot(clientX - cx, clientY - cy) <= rect.width * 0.65;
  }

  function setupTapDragSkillButtons() {
    var buttons = document.querySelectorAll('[data-ability-trigger]');
    for (var i = 0; i < buttons.length; i += 1) {
      (function (btn) {
        var slot = btn.getAttribute('data-ability-trigger');
        if (!slot) return;

        btn.addEventListener('pointerdown', function (e) {
          // Ignore click if pressing the skill upgrade '+' badge
          if (e.target && e.target.closest && e.target.closest('[data-upgrade-slot]')) {
            return;
          }
          e.preventDefault();
          Audio.unlock();
          if (state.skillAim.active) return;

          var rect = btn.getBoundingClientRect();
          state.skillAim.active = true;
          state.skillAim.slot = slot;
          state.skillAim.pointerId = e.pointerId;
          state.skillAim.buttonEl = btn;
          state.skillAim.startX = rect.left + rect.width / 2;
          state.skillAim.startY = rect.top + rect.height / 2;
          state.skillAim.angle = 0;
          state.skillAim.power = 1;
          state.skillAim.cancelled = false;
          state.skillAim.isDragging = false;

          btn.classList.add('is-aiming');
          btn.classList.add('is-pressed');
          var cancelEl = document.getElementById('skill-cancel-zone');
          if (cancelEl) cancelEl.classList.remove('hidden');

          if (btn.setPointerCapture) {
            try {
              btn.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }
        });

        btn.addEventListener('pointermove', function (e) {
          var aim = state.skillAim;
          if (!aim.active || e.pointerId !== aim.pointerId) return;
          e.preventDefault();

          var dx = e.clientX - aim.startX;
          var dy = e.clientY - aim.startY;
          var dist = Math.hypot(dx, dy);

          if (dist > 11) {
            aim.isDragging = true;
            aim.angle = Math.atan2(dy, dx);
            aim.power = Math.min(1, dist / 64);

            var clamped = Math.min(22, dist);
            var thumb = btn.querySelector('.skill-drag-thumb');
            if (thumb) {
              thumb.style.transform =
                'translate(' +
                (Math.cos(aim.angle) * clamped).toFixed(1) +
                'px, ' +
                (Math.sin(aim.angle) * clamped).toFixed(1) +
                'px)';
            }
          }

          var cancelHot = isPointInCancelZone(e.clientX, e.clientY);
          aim.cancelled = cancelHot;
          var cancelEl = document.getElementById('skill-cancel-zone');
          if (cancelEl) cancelEl.classList.toggle('is-hot', cancelHot);
        });

        function finishPointer(e) {
          var aim = state.skillAim;
          if (!aim.active || e.pointerId !== aim.pointerId) return;
          e.preventDefault();

          if (!aim.cancelled) {
            var override = aim.isDragging ? { angle: aim.angle, power: aim.power } : null;
            queueCast(aim.slot, override);
          }
          resetSkillAim();
        }

        btn.addEventListener('pointerup', finishPointer);
        btn.addEventListener('pointercancel', function (e) {
          if (state.skillAim.active && e.pointerId === state.skillAim.pointerId) {
            resetSkillAim();
          }
        });
      })(buttons[i]);
    }
  }

  function updateTouchVisibility(forceTouch) {
    var el = document.getElementById('joystick-zone');
    if (!el) return;
    if (forceTouch || isTouchDevice()) {
      el.classList.remove('is-hidden-desktop');
    } else {
      el.classList.add('is-hidden-desktop');
    }
  }

  return {
    init: init,
    getState: function () {
      return state;
    },
    updateTouchVisibility: updateTouchVisibility,
  };
})();

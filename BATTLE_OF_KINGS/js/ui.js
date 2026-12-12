/**
 * BATTLE OF KINGS — UI Screens, Hero Unlocks, Hero-Specific Resources, Leaderboard & Results
 */
window.BOK = window.BOK || {};

window.BOK.UI = (function () {
  var CONFIG = window.BOK.CONFIG;
  var HEROES = window.BOK.HEROES;
  var Arena = window.BOK.Arena;
  var Audio = window.BOK.Audio;

  var killFeedItems = [];

  function showScreen(screenId) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i += 1) {
      screens[i].classList.toggle('is-active', screens[i].id === screenId);
    }
  }

  function formatTime(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var mins = Math.floor(s / 60);
    var secs = s % 60;
    return (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInlineEmblems(fighter, size) {
    var Data = window.BOK.CustomizationData;
    if (!Data || !fighter || !fighter.cosmetics) return '';
    if (!fighter.isPlayer && !fighter.isRemoteHuman) return '';
    var sz = size || 13;
    var html = '';
    if (fighter.cosmetics.mainEmblemId) {
      html += Data.getEmblemSvg(fighter.cosmetics.mainEmblemId, sz);
    }
    if (fighter.cosmetics.secondaryEmblemId && fighter.cosmetics.secondaryEmblemId !== fighter.cosmetics.mainEmblemId) {
      html += Data.getEmblemSvg(fighter.cosmetics.secondaryEmblemId, sz);
    }
    return html;
  }

  function updateLobbyProfile(profile, selectedHero) {
    var playerNameEl = document.getElementById('menu-player-name');
    var emblemBadgesEl = document.getElementById('menu-emblem-badges');
    var loadoutBadgeEl = document.getElementById('menu-loadout-badge');
    var nameEl = document.getElementById('menu-hero-name');
    var weaponEl = document.getElementById('menu-hero-weapon');
    var plateEl = document.getElementById('menu-hero-plate');
    var roleEl = document.getElementById('menu-hero-role');
    var badgeEl = document.getElementById('menu-hero-badge');
    var emblemCanvas = document.getElementById('menu-hero-emblem');
    var xpTextEl = document.getElementById('menu-xp-text');
    var xpFillEl = document.getElementById('menu-xp-fill');
    var coinsEl = document.getElementById('menu-coins-text');

    var Customization = window.BOK.Customization;
    var Data = window.BOK.CustomizationData;
    var cosmetics = Customization ? Customization.getActiveCosmetics(selectedHero.id) : null;

    if (playerNameEl) playerNameEl.textContent = profile.playerName || 'Player';
    if (emblemBadgesEl && Data && cosmetics) {
      var badgesHtml = Data.getEmblemSvg(cosmetics.mainEmblemId || 'crown', 15);
      if (cosmetics.secondaryEmblemId) {
        badgesHtml += Data.getEmblemSvg(cosmetics.secondaryEmblemId, 15);
      }
      emblemBadgesEl.innerHTML = badgesHtml;
    }
    if (loadoutBadgeEl && Customization) {
      loadoutBadgeEl.textContent =
        'LOADOUT: ' + Customization.getActiveLoadoutName(selectedHero.id).toUpperCase();
    }

    if (nameEl) nameEl.textContent = selectedHero.name.toUpperCase();
    if (weaponEl) weaponEl.textContent = selectedHero.weaponLabel || '';
    if (plateEl) plateEl.style.setProperty('--plate-color', selectedHero.color);
    if (roleEl) roleEl.textContent = selectedHero.title.toUpperCase() + ' · FREE-FOR-ALL';
    if (badgeEl) badgeEl.textContent = String(profile.level);
    if (emblemCanvas && window.BOK.Combat) {
      var ctx = emblemCanvas.getContext('2d');
      var skinDef = cosmetics && Data ? Data.findSkinDef(cosmetics.skinId) : null;
      if (window.BOK.Combat.renderSkinPreviewCanvas && skinDef) {
        window.BOK.Combat.renderSkinPreviewCanvas(
          ctx,
          emblemCanvas.width,
          emblemCanvas.height,
          selectedHero,
          skinDef,
          0
        );
      } else if (window.BOK.Combat.drawHeroEmblem) {
        ctx.clearRect(0, 0, emblemCanvas.width, emblemCanvas.height);
        ctx.save();
        ctx.translate(emblemCanvas.width * 0.5, emblemCanvas.height * 0.5);
        window.BOK.Combat.drawHeroEmblem(ctx, selectedHero, 22, { showDiamonds: true });
        ctx.restore();
      }
    }
    if (xpTextEl) xpTextEl.textContent = profile.xp + ' / ' + CONFIG.XP_PER_LEVEL + ' XP';
    if (xpFillEl) {
      xpFillEl.style.width = Math.min(100, (profile.xp / CONFIG.XP_PER_LEVEL) * 100) + '%';
    }
    if (coinsEl) {
      coinsEl.textContent = profile.coins.toLocaleString() + ' COINS';
    }
  }

  function renderHeroSelectGrid(profile, selectedHeroId, onSelectHero, onUnlockHero) {
    var grid = document.getElementById('hero-cards-grid');
    var quickNav = document.getElementById('hero-quick-nav');
    var walletEl = document.getElementById('heroes-coins-badge');
    if (walletEl) {
      walletEl.textContent = profile.coins.toLocaleString() + ' Coins';
    }
    if (!grid) return;
    grid.innerHTML = '';
    if (quickNav) quickNav.innerHTML = '';

    for (var i = 0; i < HEROES.length; i += 1) {
      (function (hero) {
        var unlocked = profile.unlockedHeroes.indexOf(hero.id) !== -1;

        if (quickNav) {
          var chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'hero-quick-chip' + (hero.id === selectedHeroId ? ' is-active' : '');
          chip.style.setProperty('--chip-color', hero.color);
          chip.innerHTML =
            '<span class="hero-quick-dot"></span><span>' +
            hero.name.toUpperCase() +
            (unlocked ? '' : ' · ' + hero.cost) +
            '</span>';
          chip.addEventListener('click', function () {
            Audio.playSfx('ui');
            var allChips = quickNav.querySelectorAll('.hero-quick-chip');
            for (var c = 0; c < allChips.length; c += 1) {
              allChips[c].classList.remove('is-active');
            }
            chip.classList.add('is-active');
            var targetCard = document.getElementById('hero-card-' + hero.id);
            if (targetCard && targetCard.scrollIntoView) {
              targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            renderHeroAbilitiesDetail(hero);
          });
          quickNav.appendChild(chip);
        }

        var card = document.createElement('div');
        card.id = 'hero-card-' + hero.id;
        card.className = 'hero-card' + (hero.id === selectedHeroId ? ' is-selected' : '');
        card.style.setProperty('--hero-color', hero.color);

        var statusLabel = unlocked ? (hero.id === selectedHeroId ? 'Selected' : 'Unlocked') : hero.cost + ' Coins';

        card.innerHTML =
          '<div class="hero-card-top">' +
          '<div class="hero-crown-wrap" style="--plate-color:' +
          hero.color +
          '">' +
          '<svg class="hero-crown-svg" viewBox="0 0 24 16" fill="' +
          hero.color +
          '" aria-hidden="true"><path d="M3 12L1 3l5.5 4L12 1l5.5 6L23 3l-2 9H3zm1 2h16v2H4v-2z"/></svg>' +
          '<div class="hero-hex-plate" style="--plate-color:' +
          hero.color +
          '"><span>' +
          hero.name.toUpperCase() +
          '</span><small>' +
          (hero.weaponLabel || '') +
          '</small></div>' +
          '</div>' +
          '<div class="hero-card-role">' +
          hero.title +
          '</div>' +
          '</div>' +
          '<div class="hero-card-showcase">' +
          '<canvas width="64" height="64" class="hero-mini-canvas hero-emblem-canvas"></canvas>' +
          '<canvas width="76" height="76" class="hero-mini-canvas hero-weapon-canvas"></canvas>' +
          '</div>' +
          '<p class="hero-card-desc">' +
          hero.description +
          '</p>' +
          '<div class="hero-card-footer">' +
          '<span class="tabular" style="font-size:0.78rem;color:' +
          (unlocked ? '#22ff88' : '#facc15') +
          '">' +
          statusLabel +
          '</span>' +
          '<button type="button" class="btn btn-sm ' +
          (unlocked ? 'btn-secondary' : profile.coins >= hero.cost ? 'btn-play-neon' : 'btn-secondary') +
          '">' +
          (unlocked ? (hero.id === selectedHeroId ? 'Equipped' : 'Select') : 'Unlock (' + hero.cost + ')') +
          '</button>' +
          '</div>';

        card.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('button')) return;
          renderHeroAbilitiesDetail(hero);
        });

        var actionBtn = card.querySelector('button');
        if (actionBtn) {
          actionBtn.addEventListener('click', function () {
            Audio.playSfx('ui');
            if (unlocked) {
              onSelectHero(hero.id);
            } else {
              onUnlockHero(hero.id);
            }
          });
        }

        grid.appendChild(card);
        var emblemCanvas = card.querySelector('.hero-emblem-canvas');
        var weaponCanvas = card.querySelector('.hero-weapon-canvas');
        if (window.BOK.Combat) {
          if (emblemCanvas && window.BOK.Combat.drawHeroEmblem) {
            var eCtx = emblemCanvas.getContext('2d');
            eCtx.save();
            eCtx.translate(32, 32);
            window.BOK.Combat.drawHeroEmblem(eCtx, hero, 24, { showDiamonds: true });
            eCtx.restore();
          }
          if (weaponCanvas && window.BOK.Combat.drawHeroWeaponShowcase) {
            var wCtx = weaponCanvas.getContext('2d');
            wCtx.save();
            wCtx.translate(38, 43);
            window.BOK.Combat.drawHeroWeaponShowcase(wCtx, hero, 24);
            wCtx.restore();
          }
        }
      })(HEROES[i]);
    }

    renderHeroAbilitiesDetail(window.BOK.getHeroById(selectedHeroId));
  }

  function getSkillIconSvg(hero, slot) {
    var c = (hero && hero.color) || '#00e5ff';
    var hid = (hero && hero.id) || 'sovereign';

    if (hid === 'sovereign') {
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3l3 3-10 10-3-3L18 3z" fill="' + c + '" fill-opacity="0.35"/><path d="M5 16l3 3M3 21l3-3"/><path d="M4 12a8 8 0 0 1 8-8" stroke="#ffffff" stroke-width="1.4"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M20 11L9 4l2 5H3v4h8l-2 5 11-7z"/><path d="M2 7h5M1 12h4M2 17h5" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"><path d="M12 3a9 9 0 0 1 8.5 6"/><path d="M21 12a9 9 0 0 1-8 8.9"/><path d="M12 21a9 9 0 0 1-8.5-6"/><path d="M7 10a5 5 0 0 1 10 0" stroke="#ffffff" stroke-width="1.6"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l3.5 6H14v9h-4V8H8.5L12 2z"/><path d="M4 20l4-6 2 6H4zm16 0l-4-6-2 6h6z" fill="#ffffff" fill-opacity="0.75"/></svg>';
      }
      if (slot === 'F') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l1.8 11h-3.6L12 2zm-6 4l1.5 9h-3L6 6zm12 0l1.5 9h-3L18 6z"/><ellipse cx="12" cy="19" rx="8" ry="2.2" fill="none" stroke="#ffffff" stroke-width="1.5"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M5 10l3.5 2.5L12 6l3.5 6.5L19 10l-1.5 6h-11L5 10zm1.5 7.5h11V19h-11v-1.5z"/><path d="M12 2v4M4 5l2 2M20 5l-2 2" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/></svg>';
    }

    if (hid === 'beta') {
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round"><path d="M4 18C9 9 15 6 21 5c-2 6-6 10-14 13l-3 0z" fill="' + c + '" fill-opacity="0.45"/><path d="M7 15l9-7" stroke="#ffffff" stroke-width="1.5"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M7 5l2.5 2L12 3l2.5 4L17 5l-1 4H8L7 5z"/><path d="M3 19c4-5 10-8 18-8-3 5-8 8-18 8z" stroke="#ffffff" stroke-width="1.3"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l2.5 4.5 4-2-1.5 5 4 2-3.5 4V21h-11v-5.5L3 11.5l4-2-1.5-5 4 2L12 2z" fill-opacity="0.85"/><path d="M9 12l3-4 3 4-3 4-3-4z" fill="#ffffff"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 3l2 5 5-3-2 6 4 2-5 3 2 4-6-2-6 2 2-4-5-3 4-2-2-6 5 3 2-5z"/><circle cx="12" cy="13" r="3" fill="#ffffff"/></svg>';
    }

    if (hid === 'xeno') {
      var skullBase = '<path d="M12 4c3.6 0 6 2.3 6 5.5 0 2-1 3.5-2 4.3V16H8v-2.2c-1-.8-2-2.3-2-4.3C6 6.3 8.4 4 12 4z" fill="#ede9fe" stroke="' + c + '" stroke-width="1.4"/><circle cx="10" cy="9.8" r="1.3" fill="#1e1b4b"/><circle cx="14" cy="9.8" r="1.3" fill="#1e1b4b"/>';
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24">' + skullBase + '<circle cx="12" cy="12" r="10" fill="none" stroke="' + c + '" stroke-width="1.5" stroke-dasharray="5 3"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24"><path d="M4 19l3-9 2 4 3-11 3 11 2-4 3 9H4z" fill="' + c + '" fill-opacity="0.55"/>' + skullBase + '</svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24"><path d="M5 13a7 7 0 0 1 13-3.5M19 11a7 7 0 0 1-13 3.5" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>' + skullBase + '</svg>';
      }
      return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="' + c + '" stroke-width="1.8"/><path d="M12 2.5l8 14H4l8-14z" fill="none" stroke="#c084fc" stroke-width="1.2"/>' + skullBase + '</svg>';
    }

    if (hid === 'phantom') {
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><path d="M5 19L19 5M14 5h5v5" fill="' + c + '" fill-opacity="0.3"/><path d="M4 14l6 6" stroke="#ffffff"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M21 12L8 4l3 6H2v4h9l-3 6 13-8z"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5" fill="#ffffff"/><path d="M4 4l16 16" stroke="#e879f9"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><circle cx="9" cy="9" r="4" fill-opacity="0.75"/><circle cx="15" cy="15" r="4" fill="none" stroke="#ffffff" stroke-width="1.8"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l3 7h7l-5.5 4.2L18.5 21 12 16.5 5.5 21l2-7.8L2 9h7l3-7z"/><circle cx="12" cy="12" r="2.5" fill="#ffffff"/></svg>';
    }

    if (hid === 'volt') {
      if (slot === 'attack' || slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"><path d="M3 12h14l-4-4m4 4l-4 4"/><path d="M5 7h5M4 17h6" stroke="#ffffff" stroke-width="1.5"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="8"/><path d="M13 6l-4 6h4l-2 6" fill="' + c + '"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M6 14h12a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 7.7 5 4.5 4.5 0 0 0 6 14z" fill-opacity="0.45"/><path d="M12 11l-3 5h3l-1 6 5-7h-3l1-4h-2z" fill="#ffffff"/></svg>';
    }

    if (hid === 'glacius') {
      if (slot === 'attack' || slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l5 10-5 10-5-10L12 2z"/><path d="M12 5v14" stroke="#ffffff" stroke-width="1.4"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="8" stroke-dasharray="4 3"/><path d="M12 6v12M6 12h12M8 8l8 8M16 8l-8 8" stroke="#ffffff" stroke-width="1.5"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><rect x="4" y="8" width="16" height="8" rx="2" fill-opacity="0.7" stroke="#ffffff" stroke-width="1.6"/><path d="M9 8v8M15 8v8" stroke="#ffffff" stroke-width="1.4"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><path d="M12 2v20M4 7l16 10M20 7L4 17"/><circle cx="12" cy="12" r="3" fill="#ffffff"/></svg>';
    }

    if (hid === 'dreadroot') {
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"><path d="M5 17C8 10 12 6 18 4"/><path d="M8 20c3-6 7-10 12-12"/><path d="M11 21c2-4 5-7 9-8" stroke="#ffffff" stroke-width="1.6"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M5 16l3-9 4 3 4-3 3 9-7 5-7-5z"/><circle cx="9.5" cy="12.5" r="1.2" fill="#050a18"/><circle cx="14.5" cy="12.5" r="1.2" fill="#050a18"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="7"/><path d="M7 17c2-5 8-5 10 0M6 11c4 1 8-3 12 0" stroke="#ffffff"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M3 13l3-8 6 4 6-4 3 8-9 8-9-8z"/><path d="M8 12l4 4 4-4" stroke="#ffffff" stroke-width="1.8" fill="none"/></svg>';
    }

    if (hid === 'rage') {
      if (slot === 'attack') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><path d="M4 20L19 5M14 5h5v5" fill="' + c + '" fill-opacity="0.35"/><path d="M19 5l-4 4" stroke="#ffffff" stroke-width="1.8"/><path d="M3 21l3-3" stroke="#facc15" stroke-width="2"/></svg>';
      }
      if (slot === 'Q') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l3 9h-2v7h-2v-7H9l3-9z"/><path d="M4 19l4-3 4 3-4-3-4 3zm16 0l-4-3-4 3 4-3 4 3z" stroke="#ffffff" stroke-width="1.4"/></svg>';
      }
      if (slot === 'E') {
        return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="8" stroke-dasharray="3 3"/><path d="M12 6v12M6 12h12" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><path d="M8 8l8 8M16 8l-8 8" stroke="' + c + '" stroke-width="1.2"/></svg>';
      }
      if (slot === 'R') {
        return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M19 5L8 16l-3-3 2-2 1 1 8-8 3 1z"/><path d="M3 19c4-2 8-1 12 1" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M7 11l-4 4 4 4" stroke="#facc15" stroke-width="1.6" fill="none"/></svg>';
      }
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l2.5 5.5L20 8l-4 4 1 5.5-5-3-5 3 1-5.5-4-4 5.5-.5L12 2z"/><circle cx="12" cy="12" r="3" fill="#ffffff"/><path d="M12 2v20M2 12h20" stroke="#ffffff" stroke-width="1.2"/></svg>';
    }

    // Jonathan
    if (slot === 'attack') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2" stroke-linecap="round"><path d="M4 10h13l2 3H8l-2 5H3l1-8z" fill="' + c + '" fill-opacity="0.35"/><path d="M17 10h3" stroke="#ffffff"/></svg>';
    }
    if (slot === 'Q') {
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M3 8l9-3-2 3h7l3 1.5L17 11h-7l2 3-9-6zm3 7l7-2 5 1.5-5 1.5-7-1z"/><circle cx="19" cy="9.5" r="1.6" fill="#ffffff"/></svg>';
    }
    if (slot === 'E') {
      return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M19 7l-6 5h5l-9 7 2-6H5l9-6h5z"/><path d="M2 10h6M1 14h5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/></svg>';
    }
    if (slot === 'R') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="9" fill="' + c + '" fill-opacity="0.16"/><path d="M13 7l-3 5h4l-2 5" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    if (slot === 'F') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M3 12h18" stroke="#ffffff" stroke-width="2.2"/><path d="M15 8l5 4-5 4" fill="' + c + '"/></svg>';
    }
    if (slot === 'T') {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="1.8"><path d="M4 17a8 8 0 0 1 16 0H4z" fill="' + c + '" fill-opacity="0.22"/><path d="M8 17c0-4 2-8 4-8s4 4 4 8M5.5 13h13M12 9v8"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="' + c + '"><path d="M12 2l2.2 6L20 6l-3 5.5L22 14l-5.5 1.5L18 21l-5-3.5L8 21l1.5-5.5L4 14l5-2.5L6 6l5.8 2L12 2z" fill-opacity="0.7"/><path d="M8 11h7l4 1-4 1H8v-2z" fill="#ffffff"/></svg>';
  }

  function renderHeroAbilitiesDetail(hero) {
    var container = document.getElementById('hero-abilities-grid');
    var titleEl = document.getElementById('hero-detail-title');
    if (!container || !hero) return;

    if (titleEl) {
      titleEl.textContent = hero.name + ' — Ability Kit (Tap or Drag to Aim)';
    }

    container.innerHTML = '';
    var keys = ['attack'].concat(hero.slots);
    for (var i = 0; i < keys.length; i += 1) {
      var slotKey = keys[i];
      var ab = hero.abilities[slotKey];
      if (!ab) continue;
      var card = document.createElement('div');
      card.className = 'ability-detail-item';
      card.style.setProperty('--ability-color', hero.color);
      var costLabel =
        hero.resourceType === 'shadow'
          ? 'SHD'
          : hero.resourceType === 'charge'
          ? 'CHG'
          : hero.resourceType === 'nature'
          ? 'NAT'
          : 'EN';
      var costText = ab.cost > 0 ? ab.cost + ' ' + costLabel + ' · ' : ab.ammoCost ? ab.ammoCost + ' AMMO · ' : '';
      card.innerHTML =
        '<div class="ability-detail-head">' +
        '<div class="ability-icon-orb" style="--orb-color:' +
        hero.color +
        '">' +
        getSkillIconSvg(hero, slotKey) +
        '</div>' +
        '<div class="ability-meta-col">' +
        '<span class="ability-key" style="color:' +
        hero.color +
        '">' +
        ab.key +
        '</span>' +
        '<span class="ability-cost">' +
        costText +
        ab.cooldown +
        's</span>' +
        '</div>' +
        '</div>' +
        '<div class="ability-detail-name">' +
        ab.name +
        '</div>' +
        '<div class="ability-detail-desc">' +
        ab.desc +
        '</div>';
      container.appendChild(card);
    }
  }

  function applyButtonSkillVisual(btn, hero, slot) {
    if (!btn) return;
    btn.style.setProperty('--skill-glow', hero.color);
    var oldSvg = btn.querySelector('svg');
    var wrapper = document.createElement('div');
    wrapper.innerHTML = getSkillIconSvg(hero, slot);
    var newSvg = wrapper.firstElementChild;
    if (newSvg) {
      var isAtk = slot === 'attack';
      var isSpc = slot === 'Space';
      newSvg.setAttribute('width', isAtk ? '42' : isSpc ? '30' : '26');
      newSvg.setAttribute('height', isAtk ? '42' : isSpc ? '30' : '26');
      newSvg.setAttribute('aria-hidden', 'true');
      if (oldSvg && oldSvg.parentNode === btn) {
        btn.replaceChild(newSvg, oldSvg);
      } else {
        btn.insertBefore(newSvg, btn.firstChild);
      }
    }
  }

  function refreshSkillBarLabels(hero) {
    if (!hero) return;
    var allSlots = ['Q', 'E', 'R', 'F', 'T', 'Space'];
    for (var i = 0; i < allSlots.length; i += 1) {
      var slot = allSlots[i];
      var btn = document.getElementById('hud-skill-' + slot);
      if (!btn) continue;
      var hasSlot = hero.slots.indexOf(slot) !== -1;
      btn.classList.toggle('hidden', !hasSlot);
      if (hasSlot && hero.abilities[slot]) {
        applyButtonSkillVisual(btn, hero, slot);
        btn.setAttribute(
          'title',
          hero.abilities[slot].name + ' (' + hero.abilities[slot].key + ') — Tap or Drag'
        );
      }
    }
    var atkBtn = document.getElementById('hud-skill-attack');
    if (atkBtn && hero.abilities.attack) {
      applyButtonSkillVisual(atkBtn, hero, 'attack');
      atkBtn.setAttribute('title', hero.abilities.attack.name + ' (J) — Tap or Drag');
    }
  }

  function addKillFeed(killer, victim, abilityName) {
    var killerName = killer ? killer.name : 'Arena';
    var entry = {
      text: killerName + ' defeated ' + victim.name + (abilityName ? ' · ' + abilityName : ''),
      ttl: CONFIG.KILL_FEED_TTL,
    };
    killFeedItems.unshift(entry);
    if (killFeedItems.length > CONFIG.KILL_FEED_MAX) {
      killFeedItems.length = CONFIG.KILL_FEED_MAX;
    }
    renderKillFeed();
  }

  function updateKillFeed(dt) {
    var changed = false;
    for (var i = killFeedItems.length - 1; i >= 0; i -= 1) {
      killFeedItems[i].ttl -= dt;
      if (killFeedItems[i].ttl <= 0) {
        killFeedItems.splice(i, 1);
        changed = true;
      }
    }
    if (changed) renderKillFeed();
  }

  function clearKillFeed() {
    killFeedItems = [];
    renderKillFeed();
  }

  function renderKillFeed() {
    var el = document.getElementById('kill-feed');
    if (!el) return;
    el.innerHTML = '';
    for (var i = 0; i < killFeedItems.length; i += 1) {
      var item = document.createElement('div');
      item.className = 'kill-feed-item';
      item.textContent = killFeedItems[i].text;
      el.appendChild(item);
    }
  }

  // Standings sort: kills desc -> higher level desc -> fewer deaths asc
  function sortStandings(fighters) {
    return fighters
      .filter(function (f) {
        return !f.isDummy;
      })
      .sort(function (a, b) {
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (b.level !== a.level) return b.level - a.level;
        return a.deaths - b.deaths;
      });
  }

  function formatHeroResourceText(player) {
    if (!player) return '';
    var buffText = player.damageBuffTimer > 0 ? ' · +20% DMG ' + Math.ceil(player.damageBuffTimer) + 's' : '';
    if (player.hero.id === 'beta') {
      var formLabel = player.emperorForm ? 'EMPEROR' : 'KING';
      return (
        formLabel +
        ' · CHG ' +
        Math.round(player.swordCharge) +
        '/100 · EMP ' +
        Math.round(player.emperorMeter) +
        '/100' +
        buffText
      );
    }
    if (player.hero.id === 'xeno') {
      var aliveMinions = 0;
      for (var i = 0; i < player.minions.length; i += 1) {
        if (player.minions[i].alive) aliveMinions += 1;
      }
      return 'MINIONS ' + aliveMinions + '/5' + (player.selfRootTimer > 0 ? ' · CHANNEL' : '') + buffText;
    }
    if (player.hero.id === 'jonathan') {
      var rdText =
        player.rapidDrawCharging > 0
          ? ' · CHG ' + player.rapidDrawCharging.toFixed(1) + 's'
          : '';
      return (
        'AMMO ' +
        player.ammo +
        '/' +
        player.maxAmmo +
        ' · HAWK ' +
        player.hawkEyeHits +
        '/5' +
        rdText +
        buffText
      );
    }
    if (player.hero.id === 'phantom') {
      return (
        'SHD ' +
        Math.floor(player.shadowEnergy || 0) +
        '/' +
        Math.round(player.maxShadowEnergy || 100) +
        (player.stealthTimer > 0 ? ' · STEALTH ' + player.stealthTimer.toFixed(1) + 's' : '') +
        buffText
      );
    }
    if (player.hero.id === 'volt') {
      return (
        'CHG ' +
        Math.floor(player.electricCharge || 0) +
        '/' +
        Math.round(player.maxElectricCharge || 100) +
        (player.speedBoostTimer > 0 ? ' · SURGE' : '') +
        buffText
      );
    }
    if (player.hero.id === 'dreadroot') {
      return (
        'NAT ' +
        Math.floor(player.natureEnergy || 0) +
        '/' +
        Math.round(player.maxNatureEnergy || 100) +
        (player.regenAuraTimer > 0 ? ' · REGEN' : '') +
        buffText
      );
    }
    if (player.hero.id === 'rage') {
      var formNames = ['', 'WARRIOR (I)', 'COMMANDER (II)', 'HEROIC (III)', 'LEGENDARY (IV)', 'IMMORTAL (V)'];
      var formStr = formNames[player.rageForm || 1] || 'WARRIOR (I)';
      var formTimerStr = player.rageFormTimer > 0 ? ' [' + Math.ceil(player.rageFormTimer) + 's]' : '';
      var blessingStr = player.divineBlessingTimer > 0 ? ' · BLESSING ' + Math.ceil(player.divineBlessingTimer) + 's' : '';
      var ccStr = player.rageForm >= 4 ? ' · CC IMMUNE' : '';
      return (
        'EN ' +
        Math.floor(player.energy) +
        '/' +
        Math.round(player.maxEnergy) +
        ' · BREAK THROUGH: ' +
        formStr +
        formTimerStr +
        blessingStr +
        ccStr +
        buffText
      );
    }
    return (
      (player.hero.id === 'glacius' ? 'FROST ' : 'EN ') +
      Math.floor(player.energy) +
      '/' +
      Math.round(player.maxEnergy) +
      (player.speedStacks > 0 ? ' · SPD+' + player.speedStacks * 10 : '') +
      (player.skillPoints > 0 ? ' · SP ' + player.skillPoints : '') +
      buffText
    );
  }

  function updateHud(player, fighters, timeRemaining, isSandbox) {
    var timerEl = document.getElementById('hud-match-timer');
    if (timerEl) {
      timerEl.textContent = isSandbox ? 'SANDBOX' : formatTime(timeRemaining);
      timerEl.classList.toggle('is-urgent', !isSandbox && timeRemaining <= 30);
    }

    if (player) {
      var lvlEl = document.getElementById('hud-level');
      var xpNumbersEl = document.getElementById('hud-xp-numbers');
      var xpFillEl = document.getElementById('hud-xp-fill');
      var hpTextEl = document.getElementById('hud-hp-text');
      var resTextEl = document.getElementById('hud-resource-text');
      var killsEl = document.getElementById('hud-stat-kills');

      if (lvlEl) lvlEl.textContent = 'Lv. ' + player.level;
      if (xpNumbersEl) {
        xpNumbersEl.textContent = Math.floor(player.xp) + ' / ' + player.xpToNext + ' XP';
      }
      if (xpFillEl) {
        xpFillEl.style.width =
          Math.max(0, Math.min(100, (player.xp / player.xpToNext) * 100)) + '%';
      }
      if (hpTextEl) hpTextEl.textContent = Math.ceil(player.hp) + '/' + Math.round(player.maxHp);
      if (resTextEl) resTextEl.textContent = formatHeroResourceText(player);
      if (killsEl) killsEl.textContent = String(player.kills);

      var StatusEffects = window.BOK.StatusEffects;
      var EffectVisuals = window.BOK.EffectVisuals;
      if (EffectVisuals && EffectVisuals.renderHudActiveEffects) {
        EffectVisuals.renderHudActiveEffects(player);
      }
      var isSilenced = StatusEffects ? StatusEffects.has(player, 'silence') : false;

      var allSlots = ['attack', 'Q', 'E', 'R', 'F', 'T', 'Space'];
      for (var i = 0; i < allSlots.length; i += 1) {
        var slot = allSlots[i];
        var ab = player.hero.abilities[slot];
        var btn = document.getElementById('hud-skill-' + slot);
        var cdEl = document.getElementById('hud-skill-cd-' + slot);
        var upgEl = document.getElementById('hud-skill-upg-' + slot);

        if (!btn) continue;
        if (!ab) continue;

        var locked = player.level < (ab.unlockLevel || 1);
        var silencedSlot = isSilenced && slot !== 'attack';
        var cd = player.cooldowns[slot] || 0;
        var lowEnergy =
          (player.hero.resourceType === 'energy' && player.energy < (ab.cost || 0)) ||
          (player.hero.resourceType === 'shadow' && (player.shadowEnergy || 0) < (ab.cost || 0)) ||
          (player.hero.resourceType === 'charge' && (player.electricCharge || 0) < (ab.cost || 0)) ||
          (player.hero.resourceType === 'nature' && (player.natureEnergy || 0) < (ab.cost || 0));
        var noAmmo =
          player.hero.id === 'jonathan' &&
          (slot === 'attack' || slot === 'Q') &&
          player.ammo <= 0;

        btn.classList.toggle('is-on-cooldown', cd > 0 || locked);
        btn.classList.toggle('is-low-energy', lowEnergy || noAmmo);
        btn.classList.toggle('is-silenced', silencedSlot);

        if (cdEl) {
          if (locked) {
            cdEl.textContent = 'Lv' + ab.unlockLevel;
            cdEl.classList.remove('hidden');
          } else if (silencedSlot && cd <= 0.05) {
            cdEl.textContent = 'SIL';
            cdEl.classList.remove('hidden');
          } else if (cd > 0.05) {
            cdEl.textContent = cd.toFixed(1);
            cdEl.classList.remove('hidden');
          } else {
            cdEl.classList.add('hidden');
          }
        }

        if (upgEl) {
          var canUpgrade =
            ab.maxRank > 1 &&
            player.skillPoints > 0 &&
            player.level >= (ab.unlockLevel || 1) &&
            (player.skillRanks[slot] || 1) < ab.maxRank;
          upgEl.classList.toggle('hidden', !canUpgrade);
        }
      }

      var respawnOverlay = document.getElementById('respawn-overlay');
      var respawnTimeEl = document.getElementById('respawn-countdown');
      if (respawnOverlay) {
        respawnOverlay.classList.toggle('hidden', player.alive);
      }
      if (respawnTimeEl && !player.alive) {
        respawnTimeEl.textContent = Math.max(0.1, player.respawnTimer).toFixed(1) + 's';
      }
    }

    var lbList = document.getElementById('hud-leaderboard-list');
    if (lbList) {
      var sorted = sortStandings(fighters);
      lbList.innerHTML = '';
      var limit = Math.min(5, sorted.length);
      for (var r = 0; r < limit; r += 1) {
        var f = sorted[r];
        var li = document.createElement('li');
        li.className = 'leaderboard-item' + (f.isPlayer ? ' is-player' : '');
        var prefix = r === 0 ? '👑 ' : r + 1 + '  ';
        var emblemsHtml = renderInlineEmblems(f, 12);
        li.innerHTML =
          '<span class="leaderboard-name">' +
          prefix +
          emblemsHtml +
          escapeHtml(f.name) +
          '</span>' +
          '<span class="tabular">' +
          f.kills +
          '</span>';
        lbList.appendChild(li);
      }
    }

    renderMinimap(fighters);
  }

  function renderMinimap(fighters) {
    var canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var w = canvas.width;
    var h = canvas.height;
    var scaleX = w / CONFIG.ARENA_WIDTH;
    var scaleY = h / CONFIG.ARENA_HEIGHT;

    ctx.fillStyle = '#040917';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(59, 130, 246, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.fillStyle = 'rgba(139, 92, 246, 0.45)';
    for (var i = 0; i < Arena.obstacles.length; i += 1) {
      var ob = Arena.obstacles[i];
      if (ob.shape === 'rect') {
        ctx.fillRect(
          ob.x * scaleX,
          ob.y * scaleY,
          Math.max(2, ob.w * scaleX),
          Math.max(2, ob.h * scaleY)
        );
      } else {
        ctx.beginPath();
        ctx.arc(ob.x * scaleX, ob.y * scaleY, Math.max(2, ob.r * scaleX), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var Monsters = window.BOK.Monsters;
    if (Monsters) {
      var orbs = Monsters.getXpOrbs();
      ctx.fillStyle = '#38bdf8';
      for (var o = 0; o < orbs.length; o += 1) {
        ctx.fillRect(orbs[o].x * scaleX - 1, orbs[o].y * scaleY - 1, 2, 2);
      }

      var mons = Monsters.getMonsters();
      for (var m = 0; m < mons.length; m += 1) {
        var mon = mons[m];
        if (!mon.alive) continue;
        ctx.beginPath();
        ctx.arc(
          mon.x * scaleX,
          mon.y * scaleY,
          mon.type === 'ancient_guardian' ? 3.5 : mon.type === 'rift_brute' ? 2.4 : 1.7,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = mon.color || '#22ff88';
        ctx.fill();
      }

      var chest = Monsters.getChest();
      if (chest && chest.alive) {
        var cx = chest.x * scaleX;
        var cy = chest.y * scaleY;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 4);
        ctx.lineTo(cx + 4, cy);
        ctx.lineTo(cx, cy + 4);
        ctx.lineTo(cx - 4, cy);
        ctx.closePath();
        ctx.fill();
      }
    }

    var PowerUps = window.BOK.PowerUps;
    if (PowerUps) {
      var puList = PowerUps.getPowerups();
      for (var pIdx = 0; pIdx < puList.length; pIdx += 1) {
        var pu = puList[pIdx];
        var puDef = CONFIG.POWERUPS && CONFIG.POWERUPS.types ? CONFIG.POWERUPS.types[pu.type] : null;
        ctx.fillStyle = puDef ? puDef.color : '#22ff88';
        ctx.beginPath();
        ctx.arc(pu.x * scaleX, pu.y * scaleY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (var f = 0; f < fighters.length; f += 1) {
      var fighter = fighters[f];
      if (!fighter.alive) continue;
      if (!fighter.isPlayer && fighter.stealthTimer > 0) continue;
      ctx.beginPath();
      ctx.arc(
        fighter.x * scaleX,
        fighter.y * scaleY,
        fighter.isPlayer ? 4 : 2.6,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = fighter.isDummy ? '#facc15' : fighter.hero.color;
      ctx.fill();
      if (fighter.isPlayer) {
        ctx.strokeStyle = '#38ff68';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function updateEventBanner(activeEvent) {
    var el = document.getElementById('hud-event-banner');
    if (!el) return;
    if (!activeEvent) {
      el.classList.add('hidden');
      el.textContent = '';
      return;
    }
    el.classList.remove('hidden');
    el.style.borderColor = activeEvent.color || '#00e5ff';
    el.textContent =
      (activeEvent.label || activeEvent.id).toUpperCase() +
      ' · ' +
      Math.max(1, Math.ceil(activeEvent.remaining || 0)) +
      's';
  }

  function updateRoomBadge(roomCode, fighters) {
    var badge = document.getElementById('hud-room-badge');
    if (!badge) return;
    if (!roomCode) {
      badge.classList.add('hidden');
      badge.textContent = '';
      return;
    }
    var humans = 0;
    for (var i = 0; i < (fighters || []).length; i += 1) {
      if (fighters[i].isPlayer || fighters[i].isRemoteHuman) humans += 1;
    }
    badge.classList.remove('hidden');
    badge.textContent = 'PVP ROOM ' + roomCode + ' · ' + humans + ' HUMAN' + (humans === 1 ? '' : 'S');
  }

  function renderRoomsList(rooms, errMsg, onSelectRoom) {
    var listEl = document.getElementById('mp-rooms-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (errMsg) {
      listEl.innerHTML = '<div class="mp-room-item"><span style="font-size:0.78rem;color:#fca5a5;">' + escapeHtml(errMsg) + '</span></div>';
      return;
    }

    if (!rooms || rooms.length === 0) {
      listEl.innerHTML =
        '<div class="mp-room-item"><span style="font-size:0.78rem;color:#8fa3c7;">No active rooms yet. Create one or join PUBLIC!</span></div>';
      return;
    }

    for (var i = 0; i < rooms.length; i += 1) {
      (function (room) {
        var row = document.createElement('div');
        row.className = 'mp-room-item';
        row.innerHTML =
          '<div class="mp-room-meta">' +
          '<strong>ROOM ' +
          escapeHtml(room.code) +
          '</strong>' +
          '<span>' +
          Number(room.players || 0) +
          ' Human' +
          (room.players === 1 ? '' : 's') +
          ' · ' +
          Number(room.totalFighters || 0) +
          ' / 10 Fighters</span>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm">Join</button>';
        var joinBtn = row.querySelector('button');
        if (joinBtn) {
          joinBtn.addEventListener('click', function () {
            Audio.playSfx('ui');
            onSelectRoom(room.code);
          });
        }
        listEl.appendChild(row);
      })(rooms[i]);
    }
  }

  function renderResults(fighters, player, rewardCoins, rewardXp, opts) {
    var options = opts || {};
    var sorted = sortStandings(fighters);
    var winner = sorted[0];
    var playerRank =
      sorted.findIndex(function (f) {
        return f.isPlayer;
      }) + 1;

    var headline = document.getElementById('results-headline');
    var subline = document.getElementById('results-subline');
    if (headline) {
      headline.textContent =
        winner && winner.isPlayer ? 'Victory — Throne Claimed' : 'Match Complete';
    }
    if (subline && winner) {
      var rewardNote = options.isSandbox
        ? ' · Sandbox Match (No Rewards)'
        : rewardCoins > 0 || rewardXp > 0
        ? ' · Earned +' + rewardCoins + ' Coins, +' + rewardXp + ' XP'
        : ' · 0 Kills';
      var roomTag = options.roomCode ? ' · PVP ROOM ' + options.roomCode : '';
      subline.textContent =
        'Winner: ' + winner.name + ' (' + winner.hero.name + ')' + rewardNote + roomTag;
    }

    var rankEl = document.getElementById('res-rank');
    var killsEl = document.getElementById('res-kills');
    var deathsEl = document.getElementById('res-deaths');
    var lvlEl = document.getElementById('res-level');
    if (rankEl) rankEl.textContent = '#' + Math.max(1, playerRank) + ' / ' + sorted.length;
    if (killsEl && player) killsEl.textContent = String(player.kills);
    if (deathsEl && player) deathsEl.textContent = String(player.deaths);
    if (lvlEl && player) lvlEl.textContent = 'Lv.' + player.level;

    var tbody = document.getElementById('results-table-body');
    if (tbody) {
      tbody.innerHTML = '';
      for (var i = 0; i < sorted.length; i += 1) {
        var rowFighter = sorted[i];
        var tr = document.createElement('tr');
        if (rowFighter.isPlayer) tr.className = 'is-player';
        var resEmblems = renderInlineEmblems(rowFighter, 13);
        tr.innerHTML =
          '<td class="num">#' +
          (i + 1) +
          '</td>' +
          '<td>' +
          (resEmblems ? resEmblems + ' ' : '') +
          escapeHtml(rowFighter.name) +
          (rowFighter.isPlayer ? ' (You)' : rowFighter.isRemoteHuman ? ' (PVP)' : '') +
          '</td>' +
          '<td>' +
          escapeHtml(rowFighter.hero.name) +
          '</td>' +
          '<td class="num">' +
          rowFighter.level +
          '</td>' +
          '<td class="num">' +
          rowFighter.kills +
          '</td>' +
          '<td class="num">' +
          rowFighter.deaths +
          '</td>' +
          '<td class="num">' +
          Math.round(rowFighter.damageDealt) +
          '</td>';
        tbody.appendChild(tr);
      }
    }

    showScreen('screen-results');
  }

  return {
    escapeHtml: escapeHtml,
    showScreen: showScreen,
    updateLobbyProfile: updateLobbyProfile,
    renderHeroSelectGrid: renderHeroSelectGrid,
    refreshSkillBarLabels: refreshSkillBarLabels,
    formatHeroResourceText: formatHeroResourceText,
    addKillFeed: addKillFeed,
    updateKillFeed: updateKillFeed,
    clearKillFeed: clearKillFeed,
    updateHud: updateHud,
    updateRoomBadge: updateRoomBadge,
    updateEventBanner: updateEventBanner,
    renderRoomsList: renderRoomsList,
    renderResults: renderResults,
  };
})();


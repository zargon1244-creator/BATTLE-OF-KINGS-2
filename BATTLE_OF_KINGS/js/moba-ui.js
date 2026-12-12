/**
 * BATTLE OF KINGS — Classic 5v5 MOBA UI Controller
 * Draft Lobby, Shop Modal, Scoreboard Modal, Live MOBA HUD & Classic Results Rendering.
 */
window.BOK = window.BOK || {};

window.BOK.MobaUI = (function () {
  var Data = window.BOK.MobaData;
  var HEROES = window.BOK.HEROES;
  var Audio = window.BOK.Audio;

  var draftState = {
    team: 'blue',
    heroId: 'sovereign',
    spellId: 'vital_surge',
    difficulty: 'normal',
  };
  var activeShopCat = 'recommended';
  var onLaunchCallback = null;
  var onExitToMenuCallback = null;
  var onUnlockHeroCallback = null;

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function setClassicHudMode(isClassic) {
    var arenaLb = document.querySelector('.hud-leaderboard');
    var mobaLeft = document.getElementById('moba-hud-left');
    var mobaTopScore = document.getElementById('moba-top-score-pill');
    var mobaActions = document.getElementById('moba-action-cluster');
    var timerPill = document.querySelector('.match-timer-pill');

    if (arenaLb) arenaLb.classList.toggle('hidden', isClassic);
    if (timerPill) timerPill.classList.toggle('hidden', isClassic);
    if (mobaLeft) mobaLeft.classList.toggle('hidden', !isClassic);
    if (mobaTopScore) mobaTopScore.classList.toggle('hidden', !isClassic);
    if (mobaActions) mobaActions.classList.toggle('hidden', !isClassic);
  }

  function openDraftModal(profile, settings, callbacks) {
    onLaunchCallback = callbacks && callbacks.onLaunch;
    onUnlockHeroCallback = callbacks && callbacks.onUnlockHero;
    draftState.heroId = profile && profile.selectedHero ? profile.selectedHero : 'sovereign';
    draftState.difficulty = (settings && settings.difficulty) || 'normal';
    renderDraftModal(profile);
    var modal = document.getElementById('modal-moba-draft');
    if (modal) modal.classList.remove('hidden');
  }

  function renderDraftModal(profile) {
    var body = document.getElementById('moba-draft-body');
    if (!body) return;

    var unlocked = (profile && profile.unlockedHeroes) || ['sovereign'];
    var selectedSpell = Data.getSpellById(draftState.spellId);

    // Pick deterministic 5v5 preview roster with zero duplicate heroes per team
    var allIds = HEROES.map(function (h) { return h.id; });
    var allies = [draftState.heroId];
    for (var a = 0; a < allIds.length && allies.length < 5; a += 1) {
      if (allies.indexOf(allIds[a]) === -1) allies.push(allIds[a]);
    }
    var enemies = [];
    for (var e = allIds.length - 1; e >= 0 && enemies.length < 5; e -= 1) {
      enemies.push(allIds[e]);
    }

    var blueRoster = draftState.team === 'blue' ? allies : enemies;
    var redRoster = draftState.team === 'red' ? allies : enemies;

    var heroesHtml = HEROES.map(function (h) {
      var isOwned = unlocked.indexOf(h.id) !== -1;
      var isSel = draftState.heroId === h.id;
      return (
        '<button type="button" class="moba-pick-chip' +
        (isSel ? ' is-selected' : '') +
        (isOwned ? '' : ' is-locked') +
        '" data-moba-pick-hero="' + esc(h.id) + '" style="--chip-color:' + esc(h.color) + '">' +
        '<strong>' + esc(h.name) + '</strong>' +
        '<span>' + (isOwned ? esc(h.title) : '🔒 ' + h.cost + ' Coins') + '</span>' +
        '</button>'
      );
    }).join('');

    var spellsHtml = Data.BATTLE_SPELLS.map(function (sp) {
      var isSel = draftState.spellId === sp.id;
      return (
        '<button type="button" class="moba-spell-chip' + (isSel ? ' is-selected' : '') + '" data-moba-pick-spell="' + esc(sp.id) + '" style="--spell-color:' + esc(sp.color) + '">' +
        '<strong>' + esc(sp.name) + '</strong>' +
        '<span>' + sp.cooldown + 's CD · ' + esc(sp.shortName) + '</span>' +
        '</button>'
      );
    }).join('');

    body.innerHTML =
      '<div class="moba-draft-grid">' +
      '  <div class="moba-draft-section">' +
      '    <h3 class="moba-section-title">1. Side &amp; Champion (Zero Team Duplicates)</h3>' +
      '    <div class="moba-team-toggle">' +
      '      <button type="button" class="moba-team-btn is-blue' + (draftState.team === 'blue' ? ' is-active' : '') + '" data-moba-team="blue">BLUE TEAM</button>' +
      '      <button type="button" class="moba-team-btn is-red' + (draftState.team === 'red' ? ' is-active' : '') + '" data-moba-team="red">RED TEAM</button>' +
      '    </div>' +
      '    <div class="moba-hero-pick-grid">' + heroesHtml + '</div>' +
      '    <div class="moba-roster-preview">' +
      '      <div class="moba-roster-col is-blue"><h4>BLUE (5)</h4>' +
      blueRoster.map(function (hid, idx) {
        var ho = window.BOK.getHeroById(hid);
        return '<div>' + (draftState.team === 'blue' && idx === 0 ? '★ ' : '• ') + esc(ho.name) + '</div>';
      }).join('') +
      '      </div>' +
      '      <div class="moba-roster-col is-red"><h4>RED (5)</h4>' +
      redRoster.map(function (hid, idx) {
        var ho = window.BOK.getHeroById(hid);
        return '<div>' + (draftState.team === 'red' && idx === 0 ? '★ ' : '• ') + esc(ho.name) + '</div>';
      }).join('') +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="moba-draft-section">' +
      '    <h3 class="moba-section-title">2. Battle Spell (12 Spells)</h3>' +
      '    <div class="moba-spells-grid">' + spellsHtml + '</div>' +
      '    <div class="moba-spell-detail"><strong style="color:' + esc(selectedSpell.color) + '">' + esc(selectedSpell.name) + '</strong> (' + selectedSpell.cooldown + 's CD): ' + esc(selectedSpell.desc) + '</div>' +
      '    <div class="setting-row" style="border:none;padding-bottom:0;margin-top:auto;">' +
      '      <div class="setting-label"><strong>AI Difficulty</strong><span>Bot lane &amp; teamfight speed</span></div>' +
      '      <select id="moba-draft-diff" class="setting-select">' +
      '        <option value="easy"' + (draftState.difficulty === 'easy' ? ' selected' : '') + '>Easy</option>' +
      '        <option value="normal"' + (draftState.difficulty === 'normal' ? ' selected' : '') + '>Normal</option>' +
      '        <option value="hard"' + (draftState.difficulty === 'hard' ? ' selected' : '') + '>Hard</option>' +
      '        <option value="expert"' + (draftState.difficulty === 'expert' ? ' selected' : '') + '>Expert</option>' +
      '      </select>' +
      '    </div>' +
      '    <button id="btn-moba-launch" type="button" class="btn btn-play-neon">START 5V5 CLASSIC MATCH</button>' +
      '  </div>' +
      '</div>';

    var teamBtns = body.querySelectorAll('[data-moba-team]');
    for (var ti = 0; ti < teamBtns.length; ti += 1) {
      teamBtns[ti].addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        draftState.team = this.getAttribute('data-moba-team') || 'blue';
        renderDraftModal(profile);
      });
    }

    var heroBtns = body.querySelectorAll('[data-moba-pick-hero]');
    for (var hi = 0; hi < heroBtns.length; hi += 1) {
      heroBtns[hi].addEventListener('click', function () {
        var hid = this.getAttribute('data-moba-pick-hero');
        if (unlocked.indexOf(hid) === -1) {
          if (typeof onUnlockHeroCallback === 'function') {
            var didUnlock = onUnlockHeroCallback(hid);
            if (didUnlock) {
              draftState.heroId = hid;
              renderDraftModal(profile);
            }
          }
          return;
        }
        if (Audio) Audio.playSfx('ui');
        draftState.heroId = hid;
        renderDraftModal(profile);
      });
    }

    var spellBtns = body.querySelectorAll('[data-moba-pick-spell]');
    for (var si = 0; si < spellBtns.length; si += 1) {
      spellBtns[si].addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        draftState.spellId = this.getAttribute('data-moba-pick-spell') || 'vital_surge';
        renderDraftModal(profile);
      });
    }

    var diffSel = document.getElementById('moba-draft-diff');
    if (diffSel) {
      diffSel.addEventListener('change', function () {
        draftState.difficulty = diffSel.value;
      });
    }

    var launchBtn = document.getElementById('btn-moba-launch');
    if (launchBtn) {
      launchBtn.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        var modal = document.getElementById('modal-moba-draft');
        if (modal) modal.classList.add('hidden');
        if (typeof onLaunchCallback === 'function') {
          onLaunchCallback({
            playerTeam: draftState.team,
            playerHeroId: draftState.heroId,
            playerSpellId: draftState.spellId,
            difficulty: draftState.difficulty,
            allyHeroIds: allies.slice(1),
            enemyHeroIds: enemies,
          });
        }
      });
    }
  }

  function openShopModal() {
    var modal = document.getElementById('modal-moba-shop');
    if (!modal) return;
    renderShopModal();
    modal.classList.remove('hidden');
  }

  function renderShopModal() {
    var MobaEngine = window.BOK.MobaEngine;
    var state = MobaEngine ? MobaEngine.getState() : null;
    var player = state && state.player;
    var body = document.getElementById('moba-shop-body');
    var goldEl = document.getElementById('moba-shop-gold');
    if (!body || !player) return;

    if (goldEl) goldEl.textContent = player.matchGold + ' GOLD';

    var recIds = Data.RECOMMENDED_BUILDS[player.hero.id] || [];
    var cats = [
      { id: 'recommended', label: 'Recommended' },
      { id: 'all', label: 'All' },
      { id: 'attack', label: 'Attack' },
      { id: 'magic', label: 'Magic' },
      { id: 'defense', label: 'Defense' },
      { id: 'boots', label: 'Boots' },
      { id: 'jungle', label: 'Jungle' },
    ];

    var tabsHtml = cats.map(function (c) {
      return '<button type="button" class="career-tab-btn' + (activeShopCat === c.id ? ' is-active' : '') + '" data-shop-cat="' + c.id + '">' + c.label + '</button>';
    }).join('');

    var ownedHtml = '';
    for (var s = 0; s < 6; s += 1) {
      var oid = player.items[s];
      var oItem = oid ? Data.getShopItemById(oid) : null;
      if (oItem) {
        ownedHtml +=
          '<button type="button" class="moba-owned-btn" data-sell-slot="' + s + '" title="Sell for ' + Math.round(oItem.cost * 0.7) + 'g">' +
          '<strong style="color:' + esc(oItem.color) + '">' + esc(oItem.name) + '</strong>' +
          '<span>Sell +' + Math.round(oItem.cost * 0.7) + 'g</span>' +
          '</button>';
      } else {
        ownedHtml += '<div class="moba-owned-btn"><span>Empty</span></div>';
      }
    }

    var filtered = Data.SHOP_ITEMS.filter(function (it) {
      if (activeShopCat === 'all') return true;
      if (activeShopCat === 'recommended') return recIds.indexOf(it.id) !== -1 || it.tier === 1;
      return it.category === activeShopCat;
    });

    var itemsHtml = filtered.map(function (it) {
      var plan = MobaEngine.getBuyUpgradeCost(player, it.id);
      var cost = plan ? plan.cost : it.cost;
      var canBuy = Boolean(plan && player.matchGold >= cost);
      var isUpgrade = Boolean(plan && plan.replaceIndex >= 0);
      return (
        '<div class="moba-shop-item">' +
        '  <div class="moba-shop-item-head">' +
        '    <strong style="color:' + esc(it.color) + '">' + esc(it.name) + '</strong>' +
        '    <span class="moba-shop-item-cost">' + cost + 'g' + (isUpgrade ? ' (Upg)' : '') + '</span>' +
        '  </div>' +
        '  <div class="moba-shop-item-desc">' + esc(it.desc) + '</div>' +
        '  <button type="button" class="btn btn-sm ' + (canBuy ? 'btn-play-neon' : 'btn-secondary') + '" data-buy-item="' + esc(it.id) + '"' + (canBuy ? '' : ' disabled') + '>' +
        (plan ? (isUpgrade ? 'Upgrade (' + cost + 'g)' : 'Buy (' + cost + 'g)') : 'Slots Full') +
        '  </button>' +
        '</div>'
      );
    }).join('');

    body.innerHTML =
      '<div class="moba-shop-tabs">' + tabsHtml + '</div>' +
      '<div class="moba-owned-strip">' + ownedHtml + '</div>' +
      '<div class="moba-shop-grid">' + itemsHtml + '</div>';

    var catBtns = body.querySelectorAll('[data-shop-cat]');
    for (var cb = 0; cb < catBtns.length; cb += 1) {
      catBtns[cb].addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        activeShopCat = this.getAttribute('data-shop-cat') || 'recommended';
        renderShopModal();
      });
    }

    var buyBtns = body.querySelectorAll('[data-buy-item]');
    for (var bb = 0; bb < buyBtns.length; bb += 1) {
      buyBtns[bb].addEventListener('click', function () {
        var btn = this;
        var id = btn.getAttribute('data-buy-item');
        var res = MobaEngine.buyShopItem(player, id);
        if (res && res.ok) {
          btn.classList.add('is-purchased');
          setTimeout(function () {
            renderShopModal();
          }, 140);
        }
      });
    }

    var sellBtns = body.querySelectorAll('[data-sell-slot]');
    for (var sb = 0; sb < sellBtns.length; sb += 1) {
      sellBtns[sb].addEventListener('click', function () {
        var idx = Number(this.getAttribute('data-sell-slot'));
        MobaEngine.sellShopItem(player, idx);
        renderShopModal();
      });
    }
  }

  function openScoreboardModal() {
    var modal = document.getElementById('modal-moba-scoreboard');
    if (!modal) return;
    renderScoreboardModal();
    modal.classList.remove('hidden');
  }

  function renderTeamTableRows(teamFighters) {
    return teamFighters.map(function (f) {
      var itemNames = (f.items || []).map(function (id) {
        var it = Data.getShopItemById(id);
        return it ? it.name.split(' ')[0] : '';
      }).join(' · ');
      return (
        '<tr class="' + (f.isPlayer ? 'is-player' : '') + '">' +
        '<td>' + esc(f.name) + (f.isPlayer ? ' (You)' : '') + '</td>' +
        '<td>' + esc(f.hero.name) + '</td>' +
        '<td class="num">' + f.level + '</td>' +
        '<td class="num">' + f.kills + '/' + f.deaths + '/' + f.assists + '</td>' +
        '<td class="num">' + f.creepScore + '</td>' +
        '<td class="num">' + f.matchGold + 'g</td>' +
        '<td>' + esc(itemNames || '—') + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderScoreboardModal() {
    var MobaEngine = window.BOK.MobaEngine;
    var state = MobaEngine ? MobaEngine.getState() : null;
    var body = document.getElementById('moba-scoreboard-body');
    if (!body || !state) return;

    var blues = state.fighters.filter(function (f) { return f.team === 'blue'; });
    var reds = state.fighters.filter(function (f) { return f.team === 'red'; });

    body.innerHTML =
      '<div class="moba-sb-team">' +
      '  <h3 style="color:#38bdf8">BLUE CITADEL · ' + state.teamKills.blue + ' Kills · ' + state.teamTurretsDestroyed.blue + ' Towers</h3>' +
      '  <div class="results-table-wrap"><table class="results-table"><thead><tr><th>Player</th><th>Hero</th><th class="num">Lv</th><th class="num">K/D/A</th><th class="num">CS</th><th class="num">Gold</th><th>Build</th></tr></thead><tbody>' +
      renderTeamTableRows(blues) +
      '  </tbody></table></div>' +
      '</div>' +
      '<div class="moba-sb-team">' +
      '  <h3 style="color:#ff2e93">RED DOMINION · ' + state.teamKills.red + ' Kills · ' + state.teamTurretsDestroyed.red + ' Towers</h3>' +
      '  <div class="results-table-wrap"><table class="results-table"><thead><tr><th>Player</th><th>Hero</th><th class="num">Lv</th><th class="num">K/D/A</th><th class="num">CS</th><th class="num">Gold</th><th>Build</th></tr></thead><tbody>' +
      renderTeamTableRows(reds) +
      '  </tbody></table></div>' +
      '</div>';
  }

  function updateHud(state) {
    if (!state) return;
    var UI = window.BOK.UI;

    var blueScoreEl = document.getElementById('moba-score-blue');
    var redScoreEl = document.getElementById('moba-score-red');
    var clockEl = document.getElementById('moba-hud-clock');
    var goldEl = document.getElementById('moba-hud-gold');
    var invEl = document.getElementById('moba-hud-inv');

    if (blueScoreEl) {
      blueScoreEl.innerHTML = state.teamKills.blue + ' <span class="moba-tower-mini">T' + state.teamTurretsDestroyed.blue + '</span>';
    }
    if (redScoreEl) {
      redScoreEl.innerHTML = '<span class="moba-tower-mini">T' + state.teamTurretsDestroyed.red + '</span> ' + state.teamKills.red;
    }
    if (clockEl) {
      clockEl.textContent = formatTime(state.elapsedSec);
    }

    var p = state.player;
    if (p) {
      if (goldEl) goldEl.textContent = p.matchGold + 'g';
      if (invEl) {
        var slotsHtml = '';
        for (var i = 0; i < 6; i += 1) {
          var iid = p.items[i];
          var item = iid ? Data.getShopItemById(iid) : null;
          slotsHtml +=
            '<div class="moba-inv-slot" style="' + (item ? 'border-color:' + esc(item.color) : '') + '">' +
            (item ? esc(item.name.slice(0, 3).toUpperCase()) : '') +
            '</div>';
        }
        invEl.innerHTML = slotsHtml;
      }

      // Battle Spell button cooldown & label
      var spDef = Data.getSpellById(p.battleSpellId);
      var spBtn = document.getElementById('hud-moba-spell');
      var spName = document.getElementById('hud-moba-spell-name');
      var spCd = document.getElementById('hud-moba-spell-cd');
      if (spBtn) {
        spBtn.style.borderColor = spDef.color;
        spBtn.classList.toggle('is-on-cooldown', p.battleSpellCd > 0);
      }
      if (spName) spName.textContent = spDef.shortName.toUpperCase();
      if (spCd) {
        if (p.battleSpellCd > 0.05) {
          spCd.textContent = Math.ceil(p.battleSpellCd);
          spCd.classList.remove('hidden');
        } else {
          spCd.classList.add('hidden');
        }
      }

      // Recall button progress
      var recBtn = document.getElementById('hud-moba-recall');
      var recLabel = document.getElementById('hud-moba-recall-lbl');
      if (recBtn && recLabel) {
        recLabel.textContent = p.recallTimer > 0 ? p.recallTimer.toFixed(1) + 's' : 'RECALL';
        recBtn.classList.toggle('is-active', p.recallTimer > 0);
      }

      // Update standard hero vitals & skills (including Lv 15 upgrade badges across ALL heroes)
      var lvlEl = document.getElementById('hud-level');
      var xpNumbersEl = document.getElementById('hud-xp-numbers');
      var xpFillEl = document.getElementById('hud-xp-fill');
      var hpTextEl = document.getElementById('hud-hp-text');
      var resTextEl = document.getElementById('hud-resource-text');
      var killsEl = document.getElementById('hud-stat-kills');

      if (lvlEl) lvlEl.textContent = 'Lv. ' + p.level;
      if (xpNumbersEl) {
        xpNumbersEl.textContent = p.level >= Data.MAX_HERO_LEVEL ? 'MAX LEVEL' : Math.floor(p.xp) + ' / ' + p.xpToNext + ' XP';
      }
      if (xpFillEl) {
        xpFillEl.style.width = (p.level >= Data.MAX_HERO_LEVEL ? 100 : Math.min(100, (p.xp / p.xpToNext) * 100)) + '%';
      }
      if (hpTextEl) hpTextEl.textContent = Math.ceil(p.hp) + '/' + Math.round(p.maxHp);
      if (resTextEl) {
        var heroRes = UI && UI.formatHeroResourceText ? UI.formatHeroResourceText(p) : '';
        resTextEl.textContent =
          (heroRes ? heroRes + ' · ' : '') +
          'K/D/A ' + p.kills + '/' + p.deaths + '/' + p.assists +
          ' · CS ' + p.creepScore +
          (p.skillPoints > 0 ? ' · SP ' + p.skillPoints : '');
      }
      if (killsEl) killsEl.textContent = String(p.kills);

      var StatusEffects = window.BOK.StatusEffects;
      var isSilenced = StatusEffects && StatusEffects.has ? StatusEffects.has(p, 'silence') : false;

      var allSlots = ['attack', 'Q', 'E', 'R', 'F', 'T', 'Space'];
      for (var sl = 0; sl < allSlots.length; sl += 1) {
        var slot = allSlots[sl];
        var ab = p.hero.abilities[slot];
        var btn = document.getElementById('hud-skill-' + slot);
        var cdEl = document.getElementById('hud-skill-cd-' + slot);
        var upgEl = document.getElementById('hud-skill-upg-' + slot);
        if (!btn || !ab) continue;

        var locked = p.level < (ab.unlockLevel || 1);
        var silencedSlot = isSilenced && slot !== 'attack';
        var cd = p.cooldowns[slot] || 0;
        var lowEnergy =
          (p.hero.resourceType === 'energy' && p.energy < (ab.cost || 0)) ||
          (p.hero.resourceType === 'shadow' && (p.shadowEnergy || 0) < (ab.cost || 0)) ||
          (p.hero.resourceType === 'charge' && (p.electricCharge || 0) < (ab.cost || 0)) ||
          (p.hero.resourceType === 'nature' && (p.natureEnergy || 0) < (ab.cost || 0));
        var noAmmo =
          p.hero.id === 'jonathan' &&
          (slot === 'attack' || slot === 'Q') &&
          p.ammo <= 0;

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
          var maxR = (ab && ab.maxRank) ? ab.maxRank : (slot === 'Space' ? 3 : 5);
          var canUpg =
            slot !== 'attack' &&
            p.skillPoints > 0 &&
            p.level >= (ab.unlockLevel || 1) &&
            (p.skillRanks[slot] || 1) < maxR;
          upgEl.classList.toggle('hidden', !canUpg);
        }
      }

      var respawnOverlay = document.getElementById('respawn-overlay');
      var respawnTimeEl = document.getElementById('respawn-countdown');
      if (respawnOverlay) respawnOverlay.classList.toggle('hidden', p.alive);
      if (respawnTimeEl && !p.alive) respawnTimeEl.textContent = Math.max(0.1, p.respawnTimer).toFixed(1) + 's';

      if (window.BOK.EffectVisuals && window.BOK.EffectVisuals.renderHudActiveEffects) {
        window.BOK.EffectVisuals.renderHudActiveEffects(p);
      }
    }

    if (window.BOK.MobaMap && window.BOK.MobaMap.renderMinimap) {
      window.BOK.MobaMap.renderMinimap(document.getElementById('minimap-canvas'), state);
    }
    if (UI && UI.updateKillFeed) {
      UI.updateKillFeed(0);
    }
  }

  function renderClassicResults(state, rewardCoins, rewardXp) {
    var UI = window.BOK.UI;
    var player = state.player;
    var playerWon = state.winnerTeam === state.playerTeam;
    var headline = document.getElementById('results-headline');
    var subline = document.getElementById('results-subline');
    if (headline) {
      headline.textContent = playerWon ? 'VICTORY — Enemy Core Destroyed' : 'DEFEAT — Core Fallen';
    }
    if (subline) {
      subline.textContent =
        'Classic 5v5 MOBA (' +
        formatTime(state.elapsedSec) +
        ') · Blue ' +
        state.teamKills.blue +
        ' vs Red ' +
        state.teamKills.red +
        ' · Earned +' +
        rewardCoins +
        ' Coins, +' +
        rewardXp +
        ' XP';
    }

    var rankEl = document.getElementById('res-rank');
    var killsEl = document.getElementById('res-kills');
    var deathsEl = document.getElementById('res-deaths');
    var lvlEl = document.getElementById('res-level');
    if (rankEl) rankEl.textContent = playerWon ? 'WIN' : 'LOSS';
    if (killsEl && player) killsEl.textContent = player.kills + '/' + player.assists;
    if (deathsEl && player) deathsEl.textContent = String(player.deaths);
    if (lvlEl && player) lvlEl.textContent = 'Lv.' + player.level;

    var tbody = document.getElementById('results-table-body');
    if (tbody) {
      var sorted = state.fighters.slice().sort(function (a, b) {
        if (b.kills !== a.kills) return b.kills - a.kills;
        return b.assists - a.assists;
      });
      tbody.innerHTML = sorted
        .map(function (f) {
          return (
            '<tr class="' + (f.isPlayer ? 'is-player' : '') + '">' +
            '<td class="num" style="color:' + (f.team === 'blue' ? '#38bdf8' : '#ff2e93') + '">' + f.team.toUpperCase() + '</td>' +
            '<td>' + esc(f.name) + (f.isPlayer ? ' (You)' : '') + '</td>' +
            '<td>' + esc(f.hero.name) + '</td>' +
            '<td class="num">' + f.level + '</td>' +
            '<td class="num">' + f.kills + '/' + f.assists + '</td>' +
            '<td class="num">' + f.deaths + '</td>' +
            '<td class="num">' + Math.round(f.damageDealt) + '</td>' +
            '</tr>'
          );
        })
        .join('');
    }

    if (UI) UI.showScreen('screen-results');
  }

  function bindStaticEvents() {
    var draftClose = document.getElementById('btn-moba-draft-close');
    if (draftClose) {
      draftClose.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        var m = document.getElementById('modal-moba-draft');
        if (m) m.classList.add('hidden');
      });
    }

    var shopClose = document.getElementById('btn-moba-shop-close');
    if (shopClose) {
      shopClose.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        var m = document.getElementById('modal-moba-shop');
        if (m) m.classList.add('hidden');
      });
    }

    var sbClose = document.getElementById('btn-moba-sb-close');
    if (sbClose) {
      sbClose.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        var m = document.getElementById('modal-moba-scoreboard');
        if (m) m.classList.add('hidden');
      });
    }

    var openShopBtn = document.getElementById('btn-moba-open-shop');
    if (openShopBtn) {
      openShopBtn.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        openShopModal();
      });
    }

    var openSbBtn = document.getElementById('btn-moba-open-sb');
    if (openSbBtn) {
      openSbBtn.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        openScoreboardModal();
      });
    }

    var recallBtn = document.getElementById('hud-moba-recall');
    if (recallBtn) {
      recallBtn.addEventListener('click', function () {
        if (Audio) Audio.playSfx('ui');
        var st = window.BOK.MobaEngine && window.BOK.MobaEngine.getState();
        if (st && st.player) window.BOK.MobaEngine.startRecall(st.player, false);
      });
    }
  }

  return {
    bindStaticEvents: bindStaticEvents,
    setClassicHudMode: setClassicHudMode,
    openDraftModal: openDraftModal,
    openShopModal: openShopModal,
    openScoreboardModal: openScoreboardModal,
    updateHud: updateHud,
    renderClassicResults: renderClassicResults,
  };
})();

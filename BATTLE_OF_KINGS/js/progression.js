/**
 * BATTLE OF KINGS — Career Stats, Daily Missions, Achievements & Match History
 * Persisted cleanly to localStorage with corrupt-save fallback and single-claim guards.
 */
window.BOK = window.BOK || {};

window.BOK.Progression = (function () {
  var STORAGE_KEY = 'bok_progression_v1';
  var BACKUP_KEY = 'bok_progression_v1_bak';
  var MAX_HISTORY = 20;

  var ACHIEVEMENTS_CATALOG = [
    { id: 'first_blood', title: 'First Blood', desc: 'Eliminate 1 rival champion in battle.', metric: 'kills', target: 1, reward: 100 },
    { id: 'arena_champion', title: 'Arena Champion', desc: 'Place #1 to win an arena match.', metric: 'wins', target: 1, reward: 250 },
    { id: 'monster_hunter', title: 'Monster Hunter', desc: 'Slay 10 neutral arena monsters.', metric: 'monstersSlain', target: 10, reward: 150 },
    { id: 'guardian_slayer', title: 'Guardian Slayer', desc: 'Defeat the Ancient Guardian boss.', metric: 'bossSlain', target: 1, reward: 300 },
    { id: 'treasure_raider', title: 'Treasure Raider', desc: 'Break open 2 Treasure Chests.', metric: 'chestsBroken', target: 2, reward: 200 },
    { id: 'king_collector', title: 'Royal Collector', desc: 'Unlock at least 6 champions.', metric: 'unlockedHeroes', target: 6, reward: 400 },
  ];

  var DAILY_TEMPLATES = [
    { id: 'daily_matches', title: 'Arena Challenger: Play 2 Matches', metric: 'matches', target: 2, reward: 120 },
    { id: 'daily_kills', title: 'King Slayer: Score 5 Eliminations', metric: 'kills', target: 5, reward: 180 },
    { id: 'daily_monsters', title: 'Jungle Raider: Slay 6 Monsters', metric: 'monstersSlain', target: 6, reward: 140 },
  ];

  var state = null;
  var sandboxActive = false;

  function getLocalDateKey(now) {
    var d = now instanceof Date ? now : new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function createDefaultMissions() {
    var list = [];
    for (var i = 0; i < DAILY_TEMPLATES.length; i += 1) {
      var t = DAILY_TEMPLATES[i];
      list.push({
        id: t.id,
        title: t.title,
        metric: t.metric,
        target: t.target,
        progress: 0,
        reward: t.reward,
        claimed: false,
      });
    }
    return list;
  }

  function createDefaultState(dateKey) {
    return {
      version: 1,
      stats: {
        matchesPlayed: 0,
        wins: 0,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        monstersSlain: 0,
        bossSlain: 0,
        chestsBroken: 0,
        orbsCollected: 0,
        bestKillStreak: 0,
      },
      dailyDate: dateKey || getLocalDateKey(),
      missions: createDefaultMissions(),
      claimedAchievements: {},
      history: [],
    };
  }

  function sanitizeState(raw, dateKey) {
    var base = createDefaultState(dateKey);
    if (!raw || typeof raw !== 'object') return base;

    if (raw.stats && typeof raw.stats === 'object') {
      var statKeys = Object.keys(base.stats);
      for (var i = 0; i < statKeys.length; i += 1) {
        var k = statKeys[i];
        var val = Number(raw.stats[k]);
        if (Number.isFinite(val) && val >= 0) {
          base.stats[k] = Math.floor(val);
        }
      }
    }

    var today = dateKey || getLocalDateKey();
    if (raw.dailyDate === today && Array.isArray(raw.missions) && raw.missions.length === DAILY_TEMPLATES.length) {
      base.dailyDate = today;
      base.missions = DAILY_TEMPLATES.map(function (tpl, idx) {
        var saved = raw.missions[idx] || {};
        return {
          id: tpl.id,
          title: tpl.title,
          metric: tpl.metric,
          target: tpl.target,
          progress: Math.min(tpl.target, Math.max(0, Math.floor(Number(saved.progress) || 0))),
          reward: tpl.reward,
          claimed: Boolean(saved.claimed),
        };
      });
    }

    if (raw.claimedAchievements && typeof raw.claimedAchievements === 'object') {
      var achKeys = Object.keys(raw.claimedAchievements);
      for (var a = 0; a < achKeys.length; a += 1) {
        if (raw.claimedAchievements[achKeys[a]] === true) {
          base.claimedAchievements[achKeys[a]] = true;
        }
      }
    }

    if (Array.isArray(raw.history)) {
      base.history = raw.history.slice(0, MAX_HISTORY).map(function (h) {
        return {
          date: String((h && h.date) || ''),
          mode: String((h && h.mode) || 'Offline'),
          heroId: String((h && h.heroId) || 'sovereign'),
          rank: Math.max(1, Math.floor(Number(h && h.rank) || 1)),
          total: Math.max(1, Math.floor(Number(h && h.total) || 1)),
          kills: Math.max(0, Math.floor(Number(h && h.kills) || 0)),
          deaths: Math.max(0, Math.floor(Number(h && h.deaths) || 0)),
          damageDealt: Math.max(0, Math.floor(Number(h && h.damageDealt) || 0)),
          coinsEarned: Math.max(0, Math.floor(Number(h && h.coinsEarned) || 0)),
          won: Boolean(h && h.won),
        };
      });
    }

    return base;
  }

  function load(dateOverride) {
    var today = dateOverride || getLocalDateKey();
    var parsed = null;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!parsed) {
      try {
        var bak = localStorage.getItem(BACKUP_KEY);
        if (bak) parsed = JSON.parse(bak);
      } catch {
        parsed = null;
      }
    }
    state = sanitizeState(parsed, today);
    save();
    return state;
  }

  function save() {
    if (!state) return;
    try {
      var serialized = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, serialized);
      localStorage.setItem(BACKUP_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }

  function ensureLoaded(dateOverride) {
    if (!state) return load(dateOverride);
    var today = dateOverride || getLocalDateKey();
    if (state.dailyDate !== today) {
      state.dailyDate = today;
      state.missions = createDefaultMissions();
      save();
    }
    return state;
  }

  function setSandbox(flag) {
    sandboxActive = Boolean(flag);
  }

  function bumpMissions(metric, amount) {
    var cur = ensureLoaded();
    for (var i = 0; i < cur.missions.length; i += 1) {
      var m = cur.missions[i];
      if (m.metric === metric && !m.claimed) {
        m.progress = Math.min(m.target, m.progress + amount);
      }
    }
  }

  function recordEventProgress(metric, amount) {
    if (sandboxActive) return;
    var val = Math.max(0, Math.floor(Number(amount) || 0));
    if (val <= 0) return;
    var cur = ensureLoaded();
    if (typeof cur.stats[metric] === 'number') {
      cur.stats[metric] += val;
    }
    bumpMissions(metric, val);
    save();
  }

  function recordMatch(entry) {
    if (!entry || sandboxActive) return;
    var cur = ensureLoaded(entry.dateOverride);
    var kills = Math.max(0, Math.floor(Number(entry.kills) || 0));
    var deaths = Math.max(0, Math.floor(Number(entry.deaths) || 0));
    var dmg = Math.max(0, Math.floor(Number(entry.damageDealt) || 0));
    var rank = Math.max(1, Math.floor(Number(entry.rank) || 1));
    var total = Math.max(1, Math.floor(Number(entry.total) || 1));
    var won = rank === 1;

    cur.stats.matchesPlayed += 1;
    if (won) cur.stats.wins += 1;
    cur.stats.kills += kills;
    cur.stats.deaths += deaths;
    cur.stats.damageDealt += dmg;
    if (kills > cur.stats.bestKillStreak) {
      cur.stats.bestKillStreak = kills;
    }

    bumpMissions('matches', 1);
    if (kills > 0) bumpMissions('kills', kills);

    cur.history.unshift({
      date: entry.dateLabel || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mode: String(entry.mode || 'Offline'),
      heroId: String(entry.heroId || 'sovereign'),
      rank: rank,
      total: total,
      kills: kills,
      deaths: deaths,
      damageDealt: dmg,
      coinsEarned: Math.max(0, Math.floor(Number(entry.coinsEarned) || 0)),
      won: won,
    });
    if (cur.history.length > MAX_HISTORY) {
      cur.history.length = MAX_HISTORY;
    }
    save();
  }

  function getMissions() {
    return ensureLoaded().missions.slice();
  }

  function getAchievements(unlockedHeroesCount) {
    var cur = ensureLoaded();
    var count = Math.max(1, Number(unlockedHeroesCount) || 1);
    return ACHIEVEMENTS_CATALOG.map(function (a) {
      var currentVal = a.metric === 'unlockedHeroes' ? count : cur.stats[a.metric] || 0;
      return {
        id: a.id,
        title: a.title,
        desc: a.desc,
        target: a.target,
        progress: Math.min(a.target, currentVal),
        reward: a.reward,
        completed: currentVal >= a.target,
        claimed: Boolean(cur.claimedAchievements[a.id]),
      };
    });
  }

  function claimMission(missionId) {
    var cur = ensureLoaded();
    for (var i = 0; i < cur.missions.length; i += 1) {
      var m = cur.missions[i];
      if (m.id === missionId) {
        if (m.claimed || m.progress < m.target) {
          return { ok: false, reward: 0 };
        }
        m.claimed = true;
        save();
        return { ok: true, reward: m.reward };
      }
    }
    return { ok: false, reward: 0 };
  }

  function claimAchievement(achievementId, unlockedHeroesCount) {
    var cur = ensureLoaded();
    if (cur.claimedAchievements[achievementId]) {
      return { ok: false, reward: 0 };
    }
    var list = getAchievements(unlockedHeroesCount);
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === achievementId) {
        if (!list[i].completed) return { ok: false, reward: 0 };
        cur.claimedAchievements[achievementId] = true;
        save();
        return { ok: true, reward: list[i].reward };
      }
    }
    return { ok: false, reward: 0 };
  }

  function getClaimableCount(unlockedHeroesCount) {
    var total = 0;
    var ms = getMissions();
    for (var i = 0; i < ms.length; i += 1) {
      if (!ms[i].claimed && ms[i].progress >= ms[i].target) total += 1;
    }
    var achs = getAchievements(unlockedHeroesCount);
    for (var j = 0; j < achs.length; j += 1) {
      if (!achs[j].claimed && achs[j].completed) total += 1;
    }
    return total;
  }

  function getStats() {
    return Object.assign({}, ensureLoaded().stats);
  }

  function getHistory() {
    return ensureLoaded().history.slice();
  }

  return {
    load: load,
    save: save,
    setSandbox: setSandbox,
    recordEventProgress: recordEventProgress,
    recordMatch: recordMatch,
    getMissions: getMissions,
    getAchievements: getAchievements,
    claimMission: claimMission,
    claimAchievement: claimAchievement,
    getClaimableCount: getClaimableCount,
    getStats: getStats,
    getHistory: getHistory,
  };
})();

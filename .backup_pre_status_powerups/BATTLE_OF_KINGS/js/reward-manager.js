/**
 * BATTLE OF KINGS — Rewarded Ad Wallet & Daily Limit Manager
 *
 * Enforces:
 *  - +50 credits per verified rewarded ad completion
 *  - 5 ads / day limit (250 credits/day max), resetting at local midnight
 *  - 60-second cooldown between completed rewarded ads
 *  - Duplicate callback / transaction ID prevention
 *  - Strict reward amount & currency validation
 *
 * SECURITY NOTE:
 *  Browser/WebView localStorage is client-side storage and can be modified on
 *  rooted devices or via developer tools. It is NOT cheat-proof. For true
 *  anti-tamper protection in production, enable AdMob Server-Side Verification (SSV)
 *  on a backend server and verify Google's cryptographic callback before crediting.
 */
window.BOK = window.BOK || {};

window.BOK.RewardManager = (function () {
  var Config = window.BOK.ADMOB_CONFIG;

  var walletHooks = {
    getBalance: function () {
      return 0;
    },
    addCredits: function () {},
  };

  var state = null;
  var listeners = [];

  function getLocalDateKey(nowMs) {
    var d = new Date(typeof nowMs === 'number' ? nowMs : Date.now());
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return y + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  function createFreshState(nowMs) {
    return {
      dateKey: getLocalDateKey(nowMs),
      adsWatchedToday: 0,
      creditsEarnedToday: 0,
      lastRewardTimestamp: 0,
      nextAvailableAt: 0,
      processedTxIds: [],
    };
  }

  function loadState() {
    var now = Date.now();
    var fresh = createFreshState(now);
    try {
      var raw = localStorage.getItem(Config.STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          fresh.dateKey = typeof parsed.dateKey === 'string' ? parsed.dateKey : fresh.dateKey;
          fresh.adsWatchedToday = Math.max(
            0,
            Math.min(Config.DAILY_AD_LIMIT, Math.floor(Number(parsed.adsWatchedToday) || 0))
          );
          fresh.creditsEarnedToday = Math.max(
            0,
            Math.min(Config.MAX_DAILY_CREDITS, Math.floor(Number(parsed.creditsEarnedToday) || 0))
          );
          fresh.lastRewardTimestamp = Math.max(0, Number(parsed.lastRewardTimestamp) || 0);
          fresh.nextAvailableAt = Math.max(0, Number(parsed.nextAvailableAt) || 0);
          if (Array.isArray(parsed.processedTxIds)) {
            fresh.processedTxIds = parsed.processedTxIds
              .filter(function (id) {
                return typeof id === 'string' && id.length > 0;
              })
              .slice(-40);
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
    state = fresh;
    syncDayRollover(now);
    return state;
  }

  function saveState() {
    if (!state) return;
    try {
      localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write errors
    }
  }

  function ensureState() {
    if (!state) loadState();
    return state;
  }

  function syncDayRollover(nowMs) {
    var st = ensureState();
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var todayKey = getLocalDateKey(now);
    if (st.dateKey !== todayKey) {
      st.dateKey = todayKey;
      st.adsWatchedToday = 0;
      st.creditsEarnedToday = 0;
      if (st.nextAvailableAt <= now) {
        st.nextAvailableAt = 0;
      }
      saveState();
      notifyListeners();
      return true;
    }
    return false;
  }

  function notifyListeners() {
    var snap = getStatusSnapshot();
    for (var i = 0; i < listeners.length; i += 1) {
      try {
        listeners[i](snap);
      } catch {
        // Ignore listener errors
      }
    }
  }

  function init(hooks) {
    if (hooks && typeof hooks === 'object') {
      if (typeof hooks.getBalance === 'function') walletHooks.getBalance = hooks.getBalance;
      if (typeof hooks.addCredits === 'function') walletHooks.addCredits = hooks.addCredits;
    }
    loadState();
    notifyListeners();
  }

  function subscribe(fn) {
    if (typeof fn === 'function' && listeners.indexOf(fn) === -1) {
      listeners.push(fn);
    }
    return function unsubscribe() {
      var idx = listeners.indexOf(fn);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  function canWatchAd(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    syncDayRollover(now);
    var st = ensureState();

    var remainingAds = Math.max(0, Config.DAILY_AD_LIMIT - st.adsWatchedToday);
    var remainingDailyCredits = Math.max(0, Config.MAX_DAILY_CREDITS - st.creditsEarnedToday);

    if (remainingAds <= 0 || remainingDailyCredits < Config.REWARD_AMOUNT) {
      return {
        allowed: false,
        reason: 'daily_limit',
        remainingAds: 0,
        cooldownRemainingSec: 0,
      };
    }

    if (st.nextAvailableAt > now) {
      var cooldownRemainingSec = Math.max(1, Math.ceil((st.nextAvailableAt - now) / 1000));
      return {
        allowed: false,
        reason: 'cooldown',
        remainingAds: remainingAds,
        cooldownRemainingSec: cooldownRemainingSec,
      };
    }

    return {
      allowed: true,
      reason: 'ready',
      remainingAds: remainingAds,
      cooldownRemainingSec: 0,
    };
  }

  function getStatusSnapshot(nowMs) {
    var now = typeof nowMs === 'number' ? nowMs : Date.now();
    var check = canWatchAd(now);
    var st = ensureState();
    return {
      balance: Math.max(0, Math.floor(Number(walletHooks.getBalance()) || 0)),
      dateKey: st.dateKey,
      adsWatchedToday: st.adsWatchedToday,
      dailyLimit: Config.DAILY_AD_LIMIT,
      remainingAds: check.remainingAds,
      creditsEarnedToday: st.creditsEarnedToday,
      maxDailyCredits: Config.MAX_DAILY_CREDITS,
      rewardAmount: Config.REWARD_AMOUNT,
      cooldownSeconds: Config.COOLDOWN_SECONDS,
      cooldownRemainingSec: check.cooldownRemainingSec,
      canWatch: check.allowed,
      eligibilityReason: check.reason,
      nextAvailableAt: st.nextAvailableAt,
    };
  }

  /**
   * Processes a reward ONLY after AdMob bridge verification confirms an active,
   * unconsumed ad session completed via onUserEarnedReward.
   */
  function processVerifiedReward(verificationResult) {
    var now = Date.now();
    syncDayRollover(now);
    var st = ensureState();

    if (!verificationResult || typeof verificationResult !== 'object') {
      return { ok: false, reason: 'invalid_payload', error: 'Invalid reward verification payload.' };
    }

    var txId = String(verificationResult.transactionId || verificationResult.requestId || '').trim();
    if (!txId) {
      return { ok: false, reason: 'missing_tx_id', error: 'Missing reward verification identifier.' };
    }

    if (st.processedTxIds.indexOf(txId) !== -1) {
      return { ok: false, reason: 'duplicate_reward', error: 'Reward already processed for this ad.' };
    }

    // Validate currency if supplied by native SDK
    if (verificationResult.currency !== undefined && verificationResult.currency !== null && verificationResult.currency !== '') {
      var normalizedCurrency = String(verificationResult.currency).trim().toLowerCase();
      if (normalizedCurrency !== Config.REWARD_CURRENCY && normalizedCurrency !== 'coins') {
        return {
          ok: false,
          reason: 'invalid_currency',
          error: 'Unexpected reward currency from ad SDK.',
        };
      }
    }

    // Strictly validate reward amount (never accept arbitrary large values)
    var expectedAmount = Config.REWARD_AMOUNT;
    if (verificationResult.amount !== undefined && verificationResult.amount !== null) {
      var numericAmount = Number(verificationResult.amount);
      if (!isFinite(numericAmount) || numericAmount <= 0 || numericAmount !== expectedAmount) {
        return {
          ok: false,
          reason: 'invalid_reward_amount',
          error: 'Reward amount mismatch. Expected ' + expectedAmount + ' credits.',
        };
      }
    }

    // Re-check daily cap and cooldown atomically before crediting
    var eligibility = canWatchAd(now);
    if (!eligibility.allowed) {
      return {
        ok: false,
        reason: eligibility.reason,
        error:
          eligibility.reason === 'daily_limit'
            ? 'Daily rewarded ad limit reached (' + Config.DAILY_AD_LIMIT + '/' + Config.DAILY_AD_LIMIT + ').'
            : 'Cooldown active (' + eligibility.cooldownRemainingSec + 's remaining).',
      };
    }

    // Record transaction & update daily usage BEFORE crediting wallet
    st.processedTxIds.push(txId);
    if (st.processedTxIds.length > 40) {
      st.processedTxIds = st.processedTxIds.slice(-40);
    }
    st.adsWatchedToday += 1;
    st.creditsEarnedToday += expectedAmount;
    st.lastRewardTimestamp = now;
    st.nextAvailableAt = now + Config.COOLDOWN_SECONDS * 1000;
    saveState();

    // Credit player's existing wallet
    walletHooks.addCredits(expectedAmount, {
      source: 'admob_rewarded',
      transactionId: txId,
      adUnitId: verificationResult.adUnitId || Config.getActiveAdUnitId(),
      ssvVerified: Boolean(verificationResult.ssvVerified),
    });

    notifyListeners();
    return {
      ok: true,
      amount: expectedAmount,
      snapshot: getStatusSnapshot(now),
    };
  }

  /**
   * Optional Server-Side Verification (SSV) polling helper.
   * When ADMOB_CONFIG.SSV.enabled and verificationEndpoint are configured,
   * queries the developer's backend to confirm Google AdMob's SSV webhook fired.
   */
  function verifySsvStatus(requestId, playerId, cb) {
    if (!Config.SSV.enabled || !Config.SSV.verificationEndpoint || typeof fetch !== 'function') {
      if (typeof cb === 'function') cb({ enabled: false, verified: false });
      return;
    }
    var endpoint =
      Config.SSV.verificationEndpoint +
      (Config.SSV.verificationEndpoint.indexOf('?') === -1 ? '?' : '&') +
      'requestId=' +
      encodeURIComponent(requestId) +
      '&userId=' +
      encodeURIComponent(playerId || '');
    fetch(endpoint, { method: 'GET' })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        if (typeof cb === 'function') {
          cb({ enabled: true, verified: Boolean(data && data.verified), data: data });
        }
      })
      .catch(function () {
        if (typeof cb === 'function') cb({ enabled: true, verified: false, error: true });
      });
  }

  return {
    init: init,
    subscribe: subscribe,
    syncDayRollover: syncDayRollover,
    canWatchAd: canWatchAd,
    getStatusSnapshot: getStatusSnapshot,
    processVerifiedReward: processVerifiedReward,
    verifySsvStatus: verifySsvStatus,
    getLocalDateKey: getLocalDateKey,
  };
})();

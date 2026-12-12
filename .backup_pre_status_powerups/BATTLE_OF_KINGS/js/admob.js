/**
 * BATTLE OF KINGS — Google AdMob Bridge & Builder Compatibility Layer
 *
 * Bridges the HTML5 game to a native Android WebView wrapper (or compatible
 * HTML-to-APK builder) via:
 *   - Request:  window.AndroidAds.showRewardedAd(payloadJson)
 *   - Callback: window.onRewardedAdResult(resultJsonOrObj)
 *
 * IMPORTANT:
 *   - In a standard desktop/mobile browser without a native wrapper, rewarded ads
 *     are reported as unavailable. This module NEVER fakes ads or grants free credits.
 *   - Arbitrary calls to window.onRewardedAdResult() without an active, unconsumed
 *     native ad request session are rejected.
 */
window.BOK = window.BOK || {};

window.BOK.AdMob = (function () {
  var Config = window.BOK.ADMOB_CONFIG;
  var RewardManager = window.BOK.RewardManager;

  var hooks = {
    getPlayerId: function () {
      return 'local_player';
    },
    onPauseForAd: function () {},
    onResumeFromAd: function () {},
    onStateChange: function () {},
  };

  // Private active ad session lock — prevents arbitrary console calls & duplicate rewards
  var pendingSession = null;
  var requestTimeoutId = null;

  var uiFeedback = {
    status: 'idle', // 'idle' | 'loading' | 'success' | 'skipped' | 'failed' | 'unavailable'
    message: '',
    updatedAt: 0,
  };

  var stateListeners = [];
  var cooldownTickerId = null;
  var mountedContainers = [];

  function generateRequestId() {
    var rnd = Math.random().toString(36).slice(2, 10);
    return 'adreq_' + Date.now().toString(36) + '_' + rnd;
  }

  /**
   * Detects native Android WebView JS bridge or compatible HTML-to-APK builder runtime.
   */
  function detectBridge() {
    if (typeof window === 'undefined') {
      return { available: false, bridgeType: 'none', invoke: null };
    }

    // 1. Primary requested Android WebView JavascriptInterface: window.AndroidAds.showRewardedAd
    if (
      window[Config.BRIDGE_NAME] &&
      typeof window[Config.BRIDGE_NAME][Config.BRIDGE_METHOD] === 'function'
    ) {
      var primaryObj = window[Config.BRIDGE_NAME];
      var primaryFn = primaryObj[Config.BRIDGE_METHOD];
      return {
        available: true,
        bridgeType: Config.BRIDGE_NAME,
        invoke: function (payload) {
          invokeAndroidBridgeFn(primaryObj, primaryFn, payload);
        },
      };
    }

    // 2. Builder Compatibility Layer: alternate Android WebView bridge names
    var altBridges = ['AndroidBridge', 'AdMobBridge', 'AndroidAdMob'];
    for (var i = 0; i < altBridges.length; i += 1) {
      var bName = altBridges[i];
      if (window[bName] && typeof window[bName][Config.BRIDGE_METHOD] === 'function') {
        var altObj = window[bName];
        var altFn = altObj[Config.BRIDGE_METHOD];
        return {
          available: true,
          bridgeType: bName,
          invoke: function (payload) {
            invokeAndroidBridgeFn(altObj, altFn, payload);
          },
        };
      }
    }

    // 3. Capacitor AdMob plugin compatibility (if wrapped with Capacitor)
    if (
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.AdMob &&
      typeof window.Capacitor.Plugins.AdMob.showRewardVideoAd === 'function'
    ) {
      return {
        available: true,
        bridgeType: 'capacitor_admob',
        invoke: function (payload) {
          var capAdMob = window.Capacitor.Plugins.AdMob;
          Promise.resolve(
            capAdMob.prepareRewardVideoAd
              ? capAdMob.prepareRewardVideoAd({ adId: payload.adUnitId, isTesting: payload.isTestMode })
              : null
          )
            .then(function () {
              return capAdMob.showRewardVideoAd();
            })
            .then(function (res) {
              var rewarded = Boolean(res && (res.amount || res.type || res.rewarded));
              handleNativeResult({
                requestId: payload.requestId,
                status: rewarded ? 'rewarded' : 'skipped',
                amount: rewarded ? Config.REWARD_AMOUNT : 0,
                currency: Config.REWARD_CURRENCY,
                transactionId: payload.requestId,
              });
            })
            .catch(function (err) {
              handleNativeResult({
                requestId: payload.requestId,
                status: 'failed',
                message: (err && err.message) || 'Capacitor AdMob failed to display ad.',
              });
            });
        },
      };
    }

    // 4. Cordova AdMob Plus compatibility (if wrapped with Cordova)
    if (
      window.admob &&
      window.admob.RewardedAd &&
      typeof window.admob.RewardedAd === 'function'
    ) {
      return {
        available: true,
        bridgeType: 'cordova_admob_plus',
        invoke: function (payload) {
          try {
            var ad = new window.admob.RewardedAd({ adUnitId: payload.adUnitId });
            var earned = false;
            ad.on('reward', function () {
              earned = true;
            });
            ad.on('dismiss', function () {
              handleNativeResult({
                requestId: payload.requestId,
                status: earned ? 'rewarded' : 'skipped',
                amount: earned ? Config.REWARD_AMOUNT : 0,
                currency: Config.REWARD_CURRENCY,
                transactionId: payload.requestId,
              });
            });
            Promise.resolve(ad.load())
              .then(function () {
                return ad.show();
              })
              .catch(function (err) {
                handleNativeResult({
                  requestId: payload.requestId,
                  status: 'failed',
                  message: (err && err.message) || 'Cordova AdMob failed to load ad.',
                });
              });
          } catch (err) {
            handleNativeResult({
              requestId: payload.requestId,
              status: 'failed',
              message: (err && err.message) || 'Cordova AdMob error.',
            });
          }
        },
      };
    }

    return { available: false, bridgeType: 'browser', invoke: null };
  }

  /**
   * Calls Java @JavascriptInterface methods safely whether they accept
   * (String payloadJson) or zero arguments ().
   */
  function invokeAndroidBridgeFn(bridgeObj, fn, payload) {
    var json = JSON.stringify(payload);
    if (typeof fn.length === 'number' && fn.length === 0) {
      fn.call(bridgeObj);
      return;
    }
    try {
      fn.call(bridgeObj, json);
    } catch (err) {
      // Fallback for Java zero-arg @JavascriptInterface where fn.length isn't exposed
      if (err && /arguments?|arity|parameter/i.test(String(err.message || err))) {
        fn.call(bridgeObj);
      } else {
        throw err;
      }
    }
  }

  function getEnvironmentInfo() {
    var bridge = detectBridge();
    return {
      isNativeWrapper: bridge.available,
      isBrowserEnvironment: !bridge.available,
      bridgeType: bridge.bridgeType,
      provider: Config.PROVIDER,
      appId: Config.APP_ID,
      activeAdUnitId: Config.getActiveAdUnitId(),
      productionAdUnitId: Config.PRODUCTION_REWARDED_AD_UNIT_ID,
      testAdUnitId: Config.TEST_REWARDED_AD_UNIT_ID,
      isTestMode: Config.isTestMode(),
    };
  }

  function setFeedback(status, message) {
    uiFeedback = {
      status: status,
      message: message || '',
      updatedAt: Date.now(),
    };
    notifyUiChange();
  }

  function clearPendingSession() {
    if (requestTimeoutId !== null) {
      clearTimeout(requestTimeoutId);
      requestTimeoutId = null;
    }
    pendingSession = null;
  }

  function getCombinedState() {
    var rewardSnap = RewardManager.getStatusSnapshot();
    var env = getEnvironmentInfo();
    return {
      env: env,
      reward: rewardSnap,
      isLoading: Boolean(pendingSession && !pendingSession.consumed),
      feedback: uiFeedback,
    };
  }

  function notifyUiChange() {
    var combined = getCombinedState();
    renderAllMountedWidgets(combined);
    if (typeof hooks.onStateChange === 'function') {
      hooks.onStateChange(combined);
    }
    for (var i = 0; i < stateListeners.length; i += 1) {
      try {
        stateListeners[i](combined);
      } catch {
        // Ignore listener errors
      }
    }
  }

  /**
   * Requests a rewarded ad via the native Android WebView bridge.
   * NEVER awards credits on button click and NEVER fakes ad playback in browsers.
   */
  function requestRewardedAd() {
    if (pendingSession && !pendingSession.consumed) {
      setFeedback('loading', 'Loading rewarded advertisement...');
      return { ok: false, reason: 'already_loading' };
    }

    var check = RewardManager.canWatchAd();
    if (!check.allowed) {
      var limitMsg =
        check.reason === 'daily_limit'
          ? 'Daily limit reached (' + Config.DAILY_AD_LIMIT + '/' + Config.DAILY_AD_LIMIT + '). Resets at midnight.'
          : 'Cooldown active. Next ad available in ' + check.cooldownRemainingSec + 's.';
      setFeedback('failed', limitMsg);
      return { ok: false, reason: check.reason };
    }

    var bridge = detectBridge();
    if (!bridge.available || typeof bridge.invoke !== 'function') {
      setFeedback(
        'unavailable',
        'Rewarded ads require the BATTLE OF KINGS Android app wrapper (Google Mobile Ads SDK not detected in browser).'
      );
      return { ok: false, reason: 'bridge_unavailable' };
    }

    var requestId = generateRequestId();
    var playerId = String(hooks.getPlayerId() || 'local_player');
    var adUnitId = Config.getActiveAdUnitId();

    pendingSession = {
      requestId: requestId,
      adUnitId: adUnitId,
      startedAt: Date.now(),
      consumed: false,
    };

    requestTimeoutId = setTimeout(function () {
      if (pendingSession && pendingSession.requestId === requestId && !pendingSession.consumed) {
        pendingSession.consumed = true;
        clearPendingSession();
        hooks.onResumeFromAd();
        setFeedback('failed', 'Ad request timed out. No credits awarded.');
      }
    }, Config.REQUEST_TIMEOUT_MS);

    setFeedback('loading', 'Loading rewarded video ad...');
    hooks.onPauseForAd();

    var payload = {
      requestId: requestId,
      appId: Config.APP_ID,
      adUnitId: adUnitId,
      productionAdUnitId: Config.PRODUCTION_REWARDED_AD_UNIT_ID,
      adUnitName: Config.AD_UNIT_NAME,
      rewardAmount: Config.REWARD_AMOUNT,
      rewardCurrency: Config.REWARD_CURRENCY,
      isTestMode: Config.isTestMode(),
      ssv: {
        userId: playerId,
        customData: JSON.stringify({ requestId: requestId, adUnitName: Config.AD_UNIT_NAME }),
      },
    };

    try {
      bridge.invoke(payload);
      return { ok: true, requestId: requestId };
    } catch {
      clearPendingSession();
      hooks.onResumeFromAd();
      setFeedback('failed', 'Unable to open native rewarded ad. No credits awarded.');
      return { ok: false, reason: 'bridge_invoke_error' };
    }
  }

  /**
   * Native callback handler invoked by Android WebView:
   *   webView.evaluateJavascript("window.onRewardedAdResult(" + jsonString + ")", null)
   */
  function handleNativeResult(rawResult) {
    var parsed = rawResult;
    if (typeof rawResult === 'string') {
      try {
        parsed = JSON.parse(rawResult);
      } catch {
        parsed = { status: 'failed', message: 'Malformed ad result payload.' };
      }
    }

    // Security check: reject arbitrary/unrequested JS callbacks or duplicate triggers
    if (!pendingSession || pendingSession.consumed) {
      return { ok: false, reason: 'no_active_ad_session' };
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.requestId &&
      String(parsed.requestId) !== pendingSession.requestId
    ) {
      return { ok: false, reason: 'request_id_mismatch' };
    }

    var activeSession = pendingSession;
    activeSession.consumed = true;
    clearPendingSession();
    hooks.onResumeFromAd();

    if (!parsed || typeof parsed !== 'object') {
      setFeedback('failed', 'Ad closed without valid confirmation.');
      return { ok: false, reason: 'invalid_result' };
    }

    var rawStatus = String(parsed.status || '').trim().toLowerCase();
    var isRewarded =
      rawStatus === 'rewarded' ||
      (parsed.rewarded === true && rawStatus !== 'skipped' && rawStatus !== 'failed' && rawStatus !== 'dismissed');

    if (isRewarded) {
      var rewardOutcome = RewardManager.processVerifiedReward({
        requestId: activeSession.requestId,
        transactionId: parsed.transactionId || parsed.rewardId || activeSession.requestId,
        adUnitId: parsed.adUnitId || activeSession.adUnitId,
        amount: parsed.amount !== undefined ? parsed.amount : parsed.rewardAmount,
        currency: parsed.currency !== undefined ? parsed.currency : parsed.rewardItem,
        ssvVerified: Boolean(parsed.ssvVerified),
      });

      if (rewardOutcome.ok) {
        if (Config.SSV.enabled && Config.SSV.verificationEndpoint) {
          RewardManager.verifySsvStatus(activeSession.requestId, hooks.getPlayerId());
        }
        setFeedback(
          'success',
          '+' + rewardOutcome.amount + ' Credits added! (' + rewardOutcome.snapshot.remainingAds + '/' + Config.DAILY_AD_LIMIT + ' ads left today)'
        );
        return { ok: true, rewarded: true, amount: rewardOutcome.amount };
      }

      setFeedback('failed', rewardOutcome.error || 'Reward validation failed.');
      return { ok: false, reason: rewardOutcome.reason };
    }

    if (rawStatus === 'skipped' || rawStatus === 'dismissed' || rawStatus === 'closed_no_reward') {
      setFeedback('skipped', 'Ad skipped before completion — no credits awarded.');
      return { ok: false, reason: 'skipped' };
    }

    if (rawStatus === 'unavailable' || rawStatus === 'no_fill' || rawStatus === 'not_ready') {
      setFeedback('unavailable', parsed.message || 'Rewarded ad unavailable right now. Try again shortly.');
      return { ok: false, reason: 'unavailable' };
    }

    setFeedback('failed', parsed.message || 'Ad failed to load or complete. No credits awarded.');
    return { ok: false, reason: 'failed' };
  }

  function renderWidgetHtml(combined) {
    var r = combined.reward;
    var env = combined.env;
    var fb = combined.feedback;
    var isLoading = combined.isLoading;

    var btnDisabled = isLoading || !r.canWatch;
    var btnLabel = isLoading
      ? 'LOADING REWARDED AD...'
      : !r.canWatch && r.eligibilityReason === 'daily_limit'
      ? 'DAILY LIMIT REACHED (' + r.adsWatchedToday + '/' + r.dailyLimit + ')'
      : !r.canWatch && r.eligibilityReason === 'cooldown'
      ? 'WAIT ' + r.cooldownRemainingSec + 's COOLDOWN'
      : 'WATCH AD - EARN ' + r.rewardAmount + ' CREDITS';

    var statusTagText = isLoading
      ? 'LOADING'
      : !r.canWatch && r.eligibilityReason === 'daily_limit'
      ? 'LIMIT ' + r.dailyLimit + '/' + r.dailyLimit
      : !r.canWatch && r.eligibilityReason === 'cooldown'
      ? 'COOLDOWN ' + r.cooldownRemainingSec + 's'
      : env.isNativeWrapper
      ? env.isTestMode
        ? 'READY · TEST AD'
        : 'READY'
      : 'ANDROID APP REQUIRED';

    var statusTagClass = isLoading
      ? 'is-loading'
      : !r.canWatch
      ? 'is-cooldown'
      : env.isNativeWrapper
      ? 'is-ready'
      : 'is-browser';

    var feedbackHtml = '';
    if (fb && fb.message) {
      var fbClass =
        fb.status === 'success'
          ? 'is-success'
          : fb.status === 'loading'
          ? 'is-info'
          : fb.status === 'unavailable' || fb.status === 'skipped'
          ? 'is-warning'
          : 'is-error';
      feedbackHtml = '<div class="admob-feedback ' + fbClass + '" role="status">' + escapeHtml(fb.message) + '</div>';
    } else if (!env.isNativeWrapper) {
      feedbackHtml =
        '<div class="admob-feedback is-info">' +
        'Browser mode: native Google AdMob rewarded ads activate inside the Android WebView wrapper.' +
        '</div>';
    }

    return (
      '<div class="admob-banner-card">' +
      '  <div class="admob-card-top">' +
      '    <div class="admob-brand-row">' +
      '      <span class="admob-play-badge" aria-hidden="true">' +
      '        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"></polygon></svg>' +
      '      </span>' +
      '      <div class="admob-title-wrap">' +
      '        <strong class="admob-title">FREE CREDITS · REWARDED VIDEO</strong>' +
      '        <span class="admob-subtitle">Earn +' + r.rewardAmount + ' Credits per completed ad (max ' + r.maxDailyCredits + '/day)</span>' +
      '      </div>' +
      '    </div>' +
      '    <span class="admob-env-tag ' + statusTagClass + '">' + statusTagText + '</span>' +
      '  </div>' +
      '  <div class="admob-stats-row">' +
      '    <div class="admob-stat-chip"><span class="admob-stat-lbl">BALANCE</span><strong class="tabular">' + r.balance.toLocaleString() + ' CREDITS</strong></div>' +
      '    <div class="admob-stat-chip"><span class="admob-stat-lbl">DAILY ADS LEFT</span><strong class="tabular">' + r.remainingAds + ' / ' + r.dailyLimit + '</strong></div>' +
      '    <div class="admob-stat-chip"><span class="admob-stat-lbl">COOLDOWN</span><strong class="tabular">' + (r.cooldownRemainingSec > 0 ? r.cooldownRemainingSec + 's' : 'READY') + '</strong></div>' +
      '  </div>' +
      '  <button type="button" class="btn admob-watch-btn' + (isLoading ? ' is-loading' : '') + '" data-admob-watch="1"' + (btnDisabled ? ' disabled' : '') + '>' +
      (isLoading ? '<span class="admob-spinner" aria-hidden="true"></span>' : '') +
      '    <span>' + btnLabel + '</span>' +
      '  </button>' +
      feedbackHtml +
      '</div>'
    );
  }

  function renderWidgetInto(container, combined) {
    if (!container) return;
    container.innerHTML = renderWidgetHtml(combined);
    var btn = container.querySelector('[data-admob-watch="1"]');
    if (btn) {
      btn.addEventListener('click', function () {
        if (window.BOK && window.BOK.Audio) {
          window.BOK.Audio.unlock();
          window.BOK.Audio.playSfx('ui');
        }
        requestRewardedAd();
      });
    }
  }

  function renderAllMountedWidgets(combined) {
    var snap = combined || getCombinedState();
    for (var i = 0; i < mountedContainers.length; i += 1) {
      var el = mountedContainers[i];
      if (el && document.body && document.body.contains(el)) {
        renderWidgetInto(el, snap);
      }
    }
  }

  function mountWidget(containerEl) {
    if (!containerEl) return;
    if (mountedContainers.indexOf(containerEl) === -1) {
      mountedContainers.push(containerEl);
    }
    renderWidgetInto(containerEl, getCombinedState());
  }

  function startCooldownTicker() {
    if (cooldownTickerId !== null) return;
    cooldownTickerId = setInterval(function () {
      var rolled = RewardManager.syncDayRollover();
      var snap = RewardManager.getStatusSnapshot();
      if (rolled || snap.cooldownRemainingSec > 0) {
        renderAllMountedWidgets();
      }
    }, 1000);
  }

  function init(initHooks) {
    if (initHooks && typeof initHooks === 'object') {
      if (typeof initHooks.getPlayerId === 'function') hooks.getPlayerId = initHooks.getPlayerId;
      if (typeof initHooks.onPauseForAd === 'function') hooks.onPauseForAd = initHooks.onPauseForAd;
      if (typeof initHooks.onResumeFromAd === 'function') hooks.onResumeFromAd = initHooks.onResumeFromAd;
      if (typeof initHooks.onStateChange === 'function') hooks.onStateChange = initHooks.onStateChange;
    }

    RewardManager.subscribe(function () {
      renderAllMountedWidgets();
    });

    startCooldownTicker();

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          hooks.onPauseForAd();
        } else {
          RewardManager.syncDayRollover();
          if (!pendingSession) {
            hooks.onResumeFromAd();
          }
          renderAllMountedWidgets();
        }
      });
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Expose exact global callback expected by native Android WebView wrapper
  if (typeof window !== 'undefined') {
    window[Config.CALLBACK_NAME] = handleNativeResult;
    window.onAndroidPause = function () {
      hooks.onPauseForAd();
    };
    window.onAndroidResume = function () {
      RewardManager.syncDayRollover();
      if (!pendingSession) {
        hooks.onResumeFromAd();
      }
      renderAllMountedWidgets();
    };
  }

  return {
    init: init,
    detectBridge: detectBridge,
    getEnvironmentInfo: getEnvironmentInfo,
    getCombinedState: getCombinedState,
    requestRewardedAd: requestRewardedAd,
    handleNativeResult: handleNativeResult,
    mountWidget: mountWidget,
    renderAllMountedWidgets: renderAllMountedWidgets,
    subscribe: function (fn) {
      if (typeof fn === 'function' && stateListeners.indexOf(fn) === -1) {
        stateListeners.push(fn);
      }
    },
  };
})();

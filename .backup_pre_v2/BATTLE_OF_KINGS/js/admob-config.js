/**
 * BATTLE OF KINGS — Google AdMob Configuration
 *
 * NOTE: Plain HTML/JavaScript running inside a normal web browser cannot load or
 * display native Google AdMob rewarded video ads. Native ads require an Android
 * WebView wrapper or compatible HTML-to-APK builder with the Google Mobile Ads SDK.
 */
window.BOK = window.BOK || {};

window.BOK.ADMOB_CONFIG = (function () {
  var cfg = {
    PROVIDER: 'Google AdMob',
    APP_ID: 'ca-app-pub-7869690784171501~7260600690',
    PRODUCTION_REWARDED_AD_UNIT_ID: 'ca-app-pub-7869690784171501/4458022587',
    TEST_REWARDED_AD_UNIT_ID: 'ca-app-pub-3940256099942544/5224354917',
    AD_FORMAT: 'Rewarded',
    AD_UNIT_NAME: 'get_credit',

    // Always keep true during development/testing to avoid policy violations.
    DEVELOPMENT_MODE: true,
    USE_TEST_ADS_DURING_DEVELOPMENT: true,

    // Reward economy rules
    REWARD_AMOUNT: 50,
    REWARD_CURRENCY: 'credits',
    DAILY_AD_LIMIT: 5,
    MAX_DAILY_CREDITS: 250,
    COOLDOWN_SECONDS: 60,

    // Native Android WebView JavaScript Bridge contract
    BRIDGE_NAME: 'AndroidAds',
    BRIDGE_METHOD: 'showRewardedAd',
    CALLBACK_NAME: 'onRewardedAdResult',
    REQUEST_TIMEOUT_MS: 90000,

    // Client-side persistence key (note: localStorage is not tamper-proof; use SSV for production security)
    STORAGE_KEY: 'bok_ad_rewards_v1',

    // Optional Server-Side Verification (SSV) configuration hooks.
    // Leave verificationEndpoint empty unless you host an AdMob SSV verification server.
    SSV: {
      enabled: false,
      verificationEndpoint: '',
      pollIntervalMs: 1500,
      maxPollAttempts: 6,
    },

    getActiveAdUnitId: function () {
      if (cfg.DEVELOPMENT_MODE && cfg.USE_TEST_ADS_DURING_DEVELOPMENT) {
        return cfg.TEST_REWARDED_AD_UNIT_ID;
      }
      return cfg.PRODUCTION_REWARDED_AD_UNIT_ID;
    },

    isTestMode: function () {
      return Boolean(cfg.DEVELOPMENT_MODE && cfg.USE_TEST_ADS_DURING_DEVELOPMENT);
    },
  };

  if (typeof Object.freeze === 'function') {
    Object.freeze(cfg.SSV);
    Object.freeze(cfg);
  }

  return cfg;
})();

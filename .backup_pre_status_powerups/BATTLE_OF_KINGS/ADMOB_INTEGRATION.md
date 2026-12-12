# BATTLE OF KINGS — Google AdMob Rewarded Ads Integration Guide

## 1. Overview
**BATTLE OF KINGS** (HTML5 / CSS / JavaScript) is integrated with a client-side Google AdMob rewarded video bridge, reward limiter, and Credits UI across:
- **Main Menu**: `+50 CREDITS` quick-access button beside the wallet balance opening the **Credits & Free Rewards** modal
- **Heroes & Shop (`#screen-heroes`)**: Embedded **Free Credits · Rewarded Video** panel
- **Customization Center (`#screen-customization`)**: Embedded **Free Credits · Rewarded Video** panel synchronized with your existing coin/credit wallet

### Key Files Added
- `js/admob-config.js` — AdMob configuration (`APP_ID`, production & test rewarded ad unit IDs, `DEVELOPMENT_MODE`, reward limits, bridge contract, optional SSV hooks)
- `js/reward-manager.js` — Daily limit (`5/day`, `250 credits/day`), local midnight reset, `60s` cooldown, duplicate transaction guard, strict `50`-credit validation, and wallet persistence
- `js/admob.js` — Native bridge detection (`window.AndroidAds.showRewardedAd`), HTML-to-APK builder compatibility layer, one-time session lock, `window.onRewardedAdResult` handler, audio pause/resume, and reactive UI widget
- `css/admob.css` — Dark navy neon `.io` styling for desktop and mobile

---

## 2. AdMob Configuration (`js/admob-config.js`)
| Setting | Value |
| :--- | :--- |
| **Provider** | Google AdMob |
| **App ID** | `ca-app-pub-7869690784171501~7260600690` |
| **Production Rewarded Unit (`get_credit`)** | `ca-app-pub-7869690784171501/4458022587` |
| **Google Test Rewarded Unit** | `ca-app-pub-3940256099942544/5224354917` |
| **Development Mode** | `true` (automatically selects the Google Test Ad Unit) |
| **Reward per Completed Ad** | `50` credits |
| **Daily Limit** | `5` ads (`250` credits max per local calendar day) |
| **Cooldown** | `60` seconds after each completed rewarded ad |

> **Before releasing a production APK:** Set `DEVELOPMENT_MODE: false` (or `USE_TEST_ADS_DURING_DEVELOPMENT: false`) in `js/admob-config.js` and configure the production App ID in your Android wrapper / APK builder. Never click live production ads during development testing.

---

## 3. Normal Browser vs. Android WebView Wrapper Behavior

Plain HTML and JavaScript inside a normal desktop or mobile web browser **cannot** load or render native Google Mobile Ads SDK rewarded videos directly.

| Capability | Standard Web Browser | Android WebView Wrapper / Compatible Builder |
| :--- | :--- | :--- |
| Existing game (offline, PvP, heroes, customization, wallet) | Works normally | Works normally |
| Daily limit (`5/day`), local midnight reset, `60s` cooldown UI | Works normally | Works normally |
| Native bridge detection (`window.AndroidAds`) | Detects browser mode (`AdMob unavailable`) | Detects native bridge (`READY`) |
| Rewarded video playback & AdMob `onUserEarnedReward` | **Unavailable** (shows honest message; **never** fakes ads or awards free credits) | Plays real Google Test/Live AdMob video & awards `+50` credits on completion |

---

## 4. Native Android Wrapper / HTML-to-APK Builder Requirements

To display real AdMob rewarded ads when packaging `BATTLE_OF_KINGS/` into an Android APK, your Android WebView wrapper or HTML-to-APK builder must support:

1. **Google Mobile Ads SDK initialization** using App ID `ca-app-pub-7869690784171501~7260600690` on app startup (`MobileAds.initialize`).
2. **Trusted Local Content Only**: Load the game from trusted bundled app assets (e.g., `file:///android_asset/BATTLE_OF_KINGS/index.html` or an embedded `WebViewAssetLoader` origin) and only attach the `@JavascriptInterface` bridge to trusted origins.
3. **WebView Lifecycle Hooks**: Forward Android `onPause` / `onResume` to `WebView.onPause()` / `WebView.onResume()` and optionally invoke `window.onAndroidPause()` / `window.onAndroidResume()`.
4. **JavaScript Bridge Object (`AndroidAds`)**:
   Expose an interface named `AndroidAds` with method `showRewardedAd(payloadJson)` (zero-arg `showRewardedAd()` is also supported by the compatibility layer).

### Request Payload Sent from HTML to `AndroidAds.showRewardedAd(payloadJson)`
```json
{
  "requestId": "adreq_m4k2a9_x7f19q",
  "appId": "ca-app-pub-7869690784171501~7260600690",
  "adUnitId": "ca-app-pub-3940256099942544/5224354917",
  "productionAdUnitId": "ca-app-pub-7869690784171501/4458022587",
  "adUnitName": "get_credit",
  "rewardAmount": 50,
  "rewardCurrency": "credits",
  "isTestMode": true,
  "ssv": {
    "userId": "bok_...",
    "customData": "{\"requestId\":\"adreq_m4k2a9_x7f19q\",\"adUnitName\":\"get_credit\"}"
  }
}
```

### Callback Invoked by Native Android Wrapper on Main/UI Thread
After the Google Mobile Ads SDK finishes (`onUserEarnedReward`, `onAdDismissedFullScreenContent`, or `onAdFailedToLoad` / `onAdFailedToShowFullScreenContent`), call `window.onRewardedAdResult(...)` on the WebView:

- **Completed & Rewarded (`onUserEarnedReward` fired)**:
```json
{
  "requestId": "adreq_m4k2a9_x7f19q",
  "status": "rewarded",
  "amount": 50,
  "currency": "credits",
  "transactionId": "admob_tx_unique_id",
  "adUnitId": "ca-app-pub-3940256099942544/5224354917"
}
```
- **Skipped / Closed Early (NO `onUserEarnedReward`)**:
```json
{
  "requestId": "adreq_m4k2a9_x7f19q",
  "status": "skipped"
}
```
- **Failed / Unavailable**:
```json
{
  "requestId": "adreq_m4k2a9_x7f19q",
  "status": "failed",
  "message": "No fill or network error"
}
```

### Builder Compatibility Layer
If you use a third-party HTML-to-APK builder (e.g., Capacitor, Cordova AdMob Plus, or wrappers naming the bridge `AndroidBridge`, `AdMobBridge`, or `AndroidAdMob`), `js/admob.js` automatically detects and routes through those compatible interfaces while applying the exact same reward limits and callback guards.

---

## 5. Security Safeguards & Client-Side Limitations

### Enforced Safeguards
- **No Button-Click Rewards**: Clicking `WATCH AD - EARN 50 CREDITS` only checks limits and triggers the native bridge.
- **One-Time Session Lock**: `window.onRewardedAdResult` strictly rejects calls unless an unconsumed `requestRewardedAd()` session is currently active and its `requestId` matches.
- **Duplicate Callback Prevention**: Each verified `requestId`/`transactionId` is recorded in `processedTxIds` so replayed callbacks cannot double-credit.
- **Strict Reward Validation**: Only `status: "rewarded"` with valid currency (`credits`/`coins`) and exact `50` credit amount is accepted.
- **No Private Secrets in Client Code**: No private API keys, OAuth secrets, or AdMob SSV signing secrets are stored in HTML/JS files.

### Honest Client-Side Storage Limitation
`localStorage` (`bok_profile_v2` and `bok_ad_rewards_v1`) stores wallet balances and daily ad counts locally on the player's device. **Client-side `localStorage` is NOT cheat-proof**: on rooted devices, emulators, or debug builds, users can edit local storage values.

### Optional Server-Side Verification (SSV) Setup
To make ad rewards tamper-proof in online/multiplayer economies:
1. Pass `payload.ssv.userId` and `payload.ssv.customData` into AdMob `ServerSideVerificationOptions` in your Android wrapper.
2. Configure your AdMob **Rewarded Ad Unit SSV Callback URL** in the AdMob console to point to your backend endpoint.
3. Have your backend verify Google's ECDSA signature against `https://gstatic.com/admob/reward/verifier-keys.json` before crediting the player's server account.
4. Set `ADMOB_CONFIG.SSV.enabled = true` and `ADMOB_CONFIG.SSV.verificationEndpoint` in `js/admob-config.js`.

---

## 6. Testing Checklist
1. **Browser Fallback Test**: Open the game in Chrome/Safari, open **Heroes** or **Customization Center**, tap `WATCH AD - EARN 50 CREDITS` -> confirm it displays the browser unavailability notice and adds **0** credits.
2. **Test Ad Completion (Android Wrapper / Simulated Bridge QA)**:
   - Confirm `requestRewardedAd()` sends `adUnitId: "ca-app-pub-3940256099942544/5224354917"` while `DEVELOPMENT_MODE` is `true`.
   - Confirm completing a test ad adds exactly `50` credits, decrements remaining daily ads (`5 -> 4`), starts the `60s` cooldown, and persists across page reload.
3. **Skipped & Failed Ads**: Confirm `status: "skipped"` and `status: "failed"` add `0` credits and do not consume daily quota.
4. **Duplicate & Arbitrary Callback Rejection**: Confirm calling `window.onRewardedAdResult({ status: "rewarded", amount: 50 })` without an active session or calling it twice for one session is rejected and grants `0` extra credits.
5. **Daily Limit & Midnight Reset**: Confirm the 6th watch attempt in a single local day is blocked at `5/5` (`250` credits) and resets automatically when the local calendar date advances past midnight.

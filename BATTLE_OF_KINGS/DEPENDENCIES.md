# BATTLE OF KINGS — Dependencies & Runtime Architecture

## Client Runtime (Zero External JS Libraries)

The `BATTLE_OF_KINGS/` frontend is pure **HTML5 + CSS3 + Vanilla ES5/ES6 JavaScript**:
- **Rendering**: Native HTML5 2D Canvas API (`CanvasRenderingContext2D`)
- **Audio**: Native Web Audio API (`AudioContext`, `GainNode`, `AudioBufferSourceNode`) with synthesized WAV assets in `assets/audio/` and zero-fetch procedural fallback
- **Persistence**: `window.localStorage` (`bok_settings_v2`, `bok_profile_v2`, `bok_customization_v1`, `bok_progression_v1`, `bok_moba_config_v1`)
- **Networking**: Native `fetch` (`GET /api/rooms`, customization endpoints) and `WebSocket` (`/ws`) when running on the Node/Express server for Arena PvP
- **Fullscreen**: Native browser Fullscreen API (`js/fullscreen.js`) with CSS viewport fullscreen fallback

## Server Runtime (Root Project)

Defined in root `package.json`:
- **Runtime**: Node.js + Express (`express`) serving static game files + Vite React shell on port `3000`
- **Multiplayer Transport**: `ws` WebSocket server mounted on `/ws` driving authoritative 30Hz `ArenaRoom` simulation (`server/arenaEngine.ts`)
- **Validation & Catalog**: Shared hero/customization validation rules (`server/customizationCatalog.ts`)
- **Build / Typecheck**: TypeScript (`tsc`), Vite (`vite`), ESLint (`eslint`), and `tsx`

## Audio & Vector Asset Manifest

- **Music (`BATTLE_OF_KINGS/assets/audio/music/*.wav`)**: `menu.wav`, `hero_select.wav`, `battle.wav`, `boss.wav`, `final30s.wav`, `victory.wav`, `defeat.wav`
- **SFX (`BATTLE_OF_KINGS/assets/audio/sfx/*.wav`)**: `ui_click.wav`, `hero_select.wav`, `unlock.wav`, `attack_slash.wav`, `attack_gun.wav`, `attack_shadow.wav`, `attack_thunder.wav`, `attack_frost.wav`, `attack_beast.wav`, `hit.wav`, `kill.wav`, `death.wav`, `levelup.wav`, `chest_break.wav`, `orb_pickup.wav`, `countdown.wav`, `boss_warn.wav`
- **SVG Artwork (`BATTLE_OF_KINGS/assets/images/`)**: Hero emblems (`heroes/*.svg`), neutral monster sprites (`enemies/*.svg`), environment runes (`environment/*.svg`), and UI icons (`ui/*.svg`)

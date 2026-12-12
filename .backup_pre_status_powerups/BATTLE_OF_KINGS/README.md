# BATTLE OF KINGS — THE KINGDOMS REBORN (v2.0)

A top-down 2D geometric neon arena battle game built with HTML5, CSS3, JavaScript, the HTML Canvas API, Web Audio API, and an authoritative Express + WebSocket multiplayer backend. Ten fighters compete in a 5-minute free-for-all across a 2200 x 2200 arena featuring 8 distinct champions, neutral monster farming, random arena events, full customization/loadouts, daily missions & achievements, offline bots, sandbox mode, and live online PvP rooms.

## Quick Start

1. Run the unified Node/Vite server (`npm run dev` or `npm start`) on port `3000`, or serve `BATTLE_OF_KINGS/index.html` for standalone offline play.
2. Select one of 8 champions, customize equipment/emblems/skins in **Customization Center**, or claim daily objectives in **Career**.
3. Choose **PLAY OFFLINE**, **ONLINE PVP · MULTIPLAYER**, or **SANDBOX · SINGLE PLAYER**.

## Project Structure

```text
BATTLE_OF_KINGS/
├── index.html               Main game entry point & modals (Career, Multiplayer, Settings, Updates, Credits)
├── README.md                Project documentation and instructions
├── DEPENDENCIES.md          Runtime, asset, and browser API dependency guide
├── assets/
│   ├── images/
│   │   ├── heroes/          SVG vector emblems for all 8 champions
│   │   ├── enemies/         Top-down sprites for Voidling, Rift Brute, Ancient Guardian & Chest
│   │   ├── environment/     Arena rune, ring, and terrain SVG accents
│   │   └── ui/              UI SVG badges and emblems
│   └── audio/
│       ├── music/           7 synthesized WAV loop & outcome tracks (menu, hero_select, battle, boss, final30s, victory, defeat)
│       └── sfx/             17 hero, combat, monster, pickup, countdown & UI WAV effects
├── css/
│   ├── main.css             Global theme variables, typography, and layout
│   ├── loading.css          PHALMORA splash screen animations
│   ├── menu.css             Main menu, hero selection, career/missions, multiplayer & settings modals
│   ├── customization.css    3-column Customization Center responsive styles
│   ├── admob.css            Rewarded credits modal & AdMob banner widget styles
│   ├── game.css             Arena canvas, HUD, event banner, leaderboard, minimap & sandbox drawer
│   └── mobile.css           Virtual joystick, curved tap-drag skill pad, and mobile breakpoints
└── js/
    ├── config.js            Match constants, 4 Arena Themes, Quality presets, Arena Events & monster specs
    ├── audio.js             Multi-bus WebAudio engine with WAV playback + procedural synthesis fallback
    ├── heroes.js            8 playable champions and Q/E/R/F/T/Space ability kits
    ├── progression.js       Career stats, daily missions, achievements & 20-match history (bok_progression_v1)
    ├── customizationData.js Upgrades, equipment, emblems, skins & build presets catalog
    ├── customization.js     Customization persistence & server profile sync
    ├── customizationUi.js   Responsive 3-column Customization Center UI
    ├── admob-config.js      Google AdMob unit IDs, limits, cooldown, and SSV config
    ├── reward-manager.js    +50 credits wallet reward rules, 5/day cap, and 60s cooldown
    ├── admob.js             AndroidAds WebView bridge & compatibility layer
    ├── arena.js             2200 x 2200 arena geometry, obstacles, ambient particles & 4 theme renderers
    ├── monsters.js          Neutral monster AI (Voidling, Rift Brute, Ancient Guardian), XP orbs & Chest
    ├── controls.js          Keyboard, mouse aim, virtual joystick, and multi-touch tap-drag controls
    ├── combat.js            Projectiles, melee arcs, clones, traps, ice walls, beasts, VFX & Canvas renderer
    ├── player.js            Player entity updates, ability casting, and respawning
    ├── bots.js              AI bot decision tree across all 8 hero kits
    ├── sandbox.js           Sandbox mode controls (hero swap, infinite energy, zero cooldowns, dummy/bots)
    ├── ui.js                DOM screen management, HUD, minimap, kill feed, event banner & results table
    ├── multiplayer.js       WebSocket multiplayer client & room API integration
    ├── game.js              Main requestAnimationFrame loop, career modal, arena events & music state
    └── main.js              Bootstrap and initialization on DOMContentLoaded
```

## Controls

### Desktop
- **Move**: `W A S D` or `Arrow Keys`
- **Aim**: Mouse cursor on arena (defaults to movement facing direction if keyboard-only)
- **Basic Attack**: `J` (or Left Click inside the arena)
- **Skills**: `Q`, `E`, `R`, `F` (and `T` for Jonathan's Net Trap)
- **Special Ability**: `Space`
- **Pause / Settings**: `P` or `Escape`

### Mobile / Touch
- **Move**: Virtual joystick (bottom-left)
- **Attack & Skills**: Tap-drag curved buttons for `Attack`, `Q`, `E`, `R`, `F`, `T`, and `Special` (bottom-right) with drag-to-cancel support

## 8 Playable Champions

- **Swordmaster (Free)** — Balanced melee swordsman with Blade Dash, Whirlwind Slash, Rising Blade, Blade Storm, and King's Execution.
- **Beta (1,000 Coins)** — Aggressive melee fighter scaling toward Emperor Form and Deadlock obliteration.
- **Xeno (900 Coins)** — Necromancer commanding 5 orbiting undead minions, Soul Eater tether, and Soul Steal.
- **Jonathan (1,200 Coins)** — Dual-revolver marksman featuring Hawk Eye armor pierce, Dodge, Net Trap, and The Last Bullet.
- **Phantom (1,100 Coins)** — Shadow Assassin with Shadow Step, Shadow Clone, Backstab multiplier, and Phantom Rush.
- **Volt (1,150 Coins)** — Thunder Mage unleashing Lightning Bolt, Chain Lightning, Electric Trap, Static Shield, and Thunder Storm.
- **Glacius (1,250 Coins)** — Cryomancer wielding Frost Lance, Frozen Field, Ice Wall barrier, Glacial Armor, and Absolute Zero.
- **Dreadroot (1,300 Coins)** — Beast King scaling off summoned Hunting Beasts and the Ancient Beast ultimate.

## v2.0 Highlights

- **4 Arena Themes & Quality Presets**: Choose Neon Citadel, Void Abyss, Glacial Rift, or Emerald Sanctum alongside Low/Medium/High quality presets, Arena Lighting, Reduced VFX, Screen Shake, and independent audio bus sliders.
- **Random Arena Events**: Live timed events (**XP Orb Surge**, **Overcharge Pulse**, **Sanctum Blessing**) synchronized in both offline and online PvP matches.
- **Career, Daily Missions & Achievements**: Persistent daily objectives, unlockable achievements with Coin rewards, lifetime stats, and a 20-match history log.
- **Dynamic Audio Engine**: Multi-bus Web Audio mixing with pre-rendered WAV tracks/SFX, intensity transitions near the Ancient Guardian boss and Final 30 Seconds, Victory/Defeat stingers, and safe AdMob audio pause/resume.

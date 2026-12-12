# BATTLE OF KINGS

A top-down 2D geometric neon arena battle game built with HTML5, CSS3, JavaScript, and the HTML Canvas API. Ten fighters compete in a 5-minute free-for-all across a 2200 x 2200 arena featuring distinct heroes, active abilities, leveling, AI bots, sandbox tools, and full desktop and mobile touch controls.

## Quick Start

1. Open `index.html` directly in any modern web browser (no build step or server required), or serve the `BATTLE_OF_KINGS` folder over a local static server.
2. Select a hero and click **Enter Arena** for a 5-minute 10-fighter free-for-all match, or choose **Sandbox Mode** to test heroes, abilities, and bot behavior freely.

## Project Structure

```text
BATTLE_OF_KINGS/
├── index.html               Main game entry point
├── README.md                Project documentation and instructions
├── assets/
│   ├── images/
│   │   ├── heroes/          Hero artwork folder (procedural geometric rendering active)
│   │   ├── enemies/         Enemy/bot artwork folder (procedural geometric rendering active)
│   │   ├── environment/     Arena environment artwork folder
│   │   └── ui/              UI icon assets folder
│   └── audio/
│       ├── music/           Music assets folder (procedural Web Audio synth active)
│       └── sfx/             SFX assets folder (procedural Web Audio synth active)
├── css/
│   ├── main.css             Global theme variables, typography, and layout
│   ├── menu.css             Main menu, hero selection, settings, and results screens
│   ├── game.css             Arena canvas, HUD, leaderboard, minimap, kill feed, and sandbox drawer
│   └── mobile.css           Touch joystick, mobile skill pad, and responsive rules
└── js/
    ├── config.js            Match constants, arena dimensions, and balance parameters
    ├── audio.js             Procedural Web Audio synthesizer for music and combat SFX
    ├── heroes.js            Playable hero definitions, stats, and Q/E/R/F/Space abilities
    ├── customizationData.js Catalog, presets, stat calculation, and conflict checks
    ├── customization.js     Customization persistence and server profile sync
    ├── customizationUi.js   Responsive 3-column Customization Center UI
    ├── admob-config.js      Google AdMob unit IDs, limits, cooldown, and SSV config
    ├── reward-manager.js    +50 credits wallet reward rules, 5/day cap, and 60s cooldown
    ├── admob.js             AndroidAds WebView bridge & builder compatibility layer
    ├── arena.js             2200 x 2200 arena geometry, obstacles, energy shrines, and XP shards
    ├── controls.js          Keyboard, mouse aim, virtual joystick, and touch button handlers
    ├── combat.js            Projectiles, melee arcs, area effects, collisions, and XP/leveling
    ├── player.js            Player entity updates, ability casting, and respawning
    ├── bots.js              AI bot decision tree, obstacle avoidance, and combat behavior
    ├── sandbox.js           Sandbox mode controls (spawn/clear bots, infinite energy, no cooldowns)
    ├── ui.js                DOM screen management, HUD updates, minimap, leaderboard, and kill feed
    ├── game.js              Main requestAnimationFrame loop, camera, match state, and timer
    └── main.js              Bootstrap and initialization on DOMContentLoaded
```

See `ADMOB_INTEGRATION.md` for Android WebView bridge requirements, HTML-to-APK builder compatibility, security safeguards, optional SSV setup, and testing instructions.

## Controls

### Desktop
- **Move**: `W A S D` or `Arrow Keys`
- **Aim**: Mouse cursor on arena (defaults to movement facing direction if keyboard-only)
- **Basic Attack**: `J` (or Left Click inside the arena)
- **Skills**: `Q`, `E`, `R`, `F`
- **Special Ability**: `Space`
- **Pause / Settings**: `P` or `Escape`

### Mobile / Touch
- **Move**: Virtual joystick (bottom-left)
- **Attack & Skills**: Dedicated touch buttons for `Attack`, `Q`, `E`, `R`, `F`, and `Special` (bottom-right)
- Touch controls automatically appear on touch-capable screens and can also be toggled in **Settings**.

## Features

- **4 Playable Geometric Heroes**:
  - **Aegis Sovereign** (Hexagon · Cyan) — Balanced bruiser with shield bash, shockwave, energy guard, and royal nova.
  - **Viper Prism** (Triangle · Neon Green) — High-speed striker with dash, triple darts, venom trap, and blade flurry.
  - **Arcane Nexus** (Octagon · Purple) — Ranged artillery mage with arcane orb, blink, gravity pulse, and starfall.
  - **Nova Empress** (Diamond · Pink) — Aggressive skirmisher with crescent slash, overdrive, solar flare, and supernova.
- **10-Fighter Free-For-All**: 1 player vs 9 named AI bots with respawn timers, XP orbs, leveling, kill feed, live leaderboard, and minimap.
- **Sandbox Mode**: Instant level up, toggleable infinite energy, zero cooldowns, god mode, hero switching, and bot spawning.

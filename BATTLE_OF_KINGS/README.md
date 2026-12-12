# BATTLE OF KINGS — MAJOR EVOLUTION UPDATE (v2.0 · Ad-Free Edition)

A hybrid top-down 2D geometric neon battle game by **PHALMORA**, built with HTML5, CSS3, JavaScript, the HTML5 Canvas API, Web Audio API, and an Express + WebSocket multiplayer backend. Play the original **Arena Mode** (10-fighter free-for-all across a 2200 x 2200 arena) or enter **Classic 5v5 MOBA Mode** (symmetrical 4200 x 4200 three-lane battlefield with turrets, minion waves, jungle camps, 12 Battle Spells, Level 15 progression, and a full 6-slot Item Shop).

## Quick Start

1. Run the unified Node/Vite server (`npm run dev` or `npm start`) on port `3000`, or serve `BATTLE_OF_KINGS/index.html` for standalone offline play.
2. Select one of **9 champions**, customize equipment, emblems, and skins in **Customization Center**, or claim daily objectives in **Career**.
3. Choose **CLASSIC 5V5 MOBA**, **PLAY OFFLINE** (Arena), **ONLINE PVP · MULTIPLAYER** (Arena), or **SANDBOX · SINGLE PLAYER**.
4. Toggle **Fullscreen** (`F11` or top-corner / HUD / Settings Fullscreen buttons) at any time.

## Project Structure

```text
BATTLE_OF_KINGS/
├── index.html               Main game entry point, Arena & Classic MOBA HUD, and modals
├── README.md                Project documentation and instructions
├── DEPENDENCIES.md          Runtime, asset, and browser API dependency guide
├── assets/
│   ├── images/
│   │   ├── heroes/          SVG vector emblems for all 9 champions
│   │   ├── enemies/         Top-down sprites for Voidling, Rift Brute, Ancient Guardian & Chest
│   │   ├── environment/     Arena rune, ring, and terrain SVG accents
│   │   └── ui/              UI SVG badges and emblems
│   └── audio/
│       ├── music/           7 synthesized WAV loop & outcome tracks
│       └── sfx/             17 hero, combat, monster, pickup, countdown & UI WAV effects
├── css/
│   ├── main.css             Global theme variables, typography, fullscreen & layout
│   ├── loading.css          PHALMORA splash screen animations
│   ├── menu.css             Main menu, hero selection, career/missions, multiplayer & settings modals
│   ├── customization.css    3-column Customization Center responsive styles
│   ├── game.css             Arena canvas, HUD, event banner, leaderboard, minimap & sandbox drawer
│   ├── moba.css             Classic 5v5 Draft, Shop, Scoreboard, Battle Spells & MOBA HUD styles
│   └── mobile.css           Virtual joystick, curved tap-drag skill pad, and mobile breakpoints
└── js/
    ├── config.js            Match constants, 4 Arena Themes, Quality presets, Arena Events & monster specs
    ├── audio.js             Multi-bus WebAudio engine with WAV playback + procedural synthesis fallback
    ├── fullscreen.js        Fullscreen API controller with CSS viewport fallback (F11)
    ├── statusEffects.js     Centralized buffs, debuffs, crowd control, and immunity rules
    ├── heroes.js            9 playable champions and Q/E/R/F/T/Space ability kits
    ├── progression.js       Career stats, daily missions, achievements & 20-match history (bok_progression_v1)
    ├── customizationData.js Upgrades, equipment, emblems, skins & build presets catalog
    ├── customization.js     Customization persistence & server profile sync
    ├── customizationUi.js   Responsive 3-column Customization Center UI
    ├── arena.js             2200 x 2200 arena geometry, obstacles, ambient particles & 4 theme renderers
    ├── monsters.js          Neutral monster AI (Voidling, Rift Brute, Ancient Guardian), XP orbs & Chest
    ├── powerups.js          Arena power-up pickups and spawn management
    ├── controls.js          Keyboard, mouse aim, Battle Spell / Shop / Recall keys, joystick & touch controls
    ├── combat.js            Projectiles, melee arcs, clones, traps, ice walls, beasts, VFX & Canvas renderer
    ├── player.js            Arena player entity updates, ability casting, and respawning
    ├── bots.js              Arena AI bot decision tree across all 9 hero kits
    ├── moba-data.js         4200 x 4200 mirrored 3-lane map geometry, 12 Battle Spells & 15 Shop items
    ├── moba-map.js          Solid wall/turret collisions, stealth bush visibility & MOBA minimap renderer
    ├── moba-entities.js     Pooled 3-lane Minions, tier-protected Turrets, Bases/Cores & Jungle Camps
    ├── moba-ai.js           5v5 MOBA bot AI (laning, jungling, tower safety, shop & spells)
    ├── moba-engine.js       Authoritative 5v5 match engine (Lv 1–15, Gold/Shop, Recall, Rage evolution)
    ├── moba-ui.js           5v5 Draft Lobby, Item Shop, Scoreboard, Classic HUD & Results modals
    ├── sandbox.js           Sandbox mode controls (hero swap, infinite energy, zero cooldowns, dummy/bots)
    ├── ui.js                DOM screen management, HUD, minimap, kill feed, event banner & results table
    ├── multiplayer.js       WebSocket multiplayer client & room API integration (Arena PvP)
    ├── game.js              Main requestAnimationFrame loop, mode routing, career modal & music state
    └── main.js              Bootstrap and initialization on DOMContentLoaded
```

## Controls

### Desktop
- **Move**: `W A S D` or `Arrow Keys`
- **Aim**: Mouse cursor on canvas (defaults to movement facing direction if keyboard-only)
- **Basic Attack**: `J` (or Left Click inside the arena)
- **Skills**: `Q`, `E`, `R`, `F` (and `T` for Jonathan's Net Trap)
- **Special Ability**: `Space`
- **Battle Spell (Classic 5v5)**: `G` or `D`
- **Recall / Shop / Scoreboard (Classic 5v5)**: `B` (Recall), `M` (Shop), `Tab` (Scoreboard)
- **Fullscreen / Pause**: `F11` (Fullscreen), `P` or `Escape` (Pause / Close Modal)

### Mobile / Touch
- **Move**: Virtual joystick (bottom-left)
- **Attack, Skills & Battle Spell**: Tap-drag curved buttons for `Attack`, `Q`, `E`, `R`, `F`, `T`, `Special`, and `Spell` (bottom-right) with drag-to-cancel support
- **Quick Actions (Classic 5v5)**: Touch buttons for **Recall**, **Shop**, **Scoreboard**, and **Fullscreen**

## 9 Playable Champions

- **Swordmaster (Free)** — Balanced melee swordsman with Blade Dash, Whirlwind Slash, Rising Blade, Blade Storm, and King's Execution.
- **Beta (1,000 Coins)** — Aggressive melee fighter scaling toward Emperor Form and Deadlock obliteration.
- **Xeno (900 Coins)** — Necromancer commanding 5 orbiting undead minions, Soul Eater tether, and Soul Steal.
- **Jonathan (1,200 Coins)** — Dual-revolver marksman featuring Hawk Eye armor pierce, Dodge, Net Trap, and The Last Bullet.
- **Phantom (1,100 Coins)** — Shadow Assassin with Shadow Step, Shadow Clone, Backstab multiplier, and Phantom Rush.
- **Volt (1,150 Coins)** — Thunder Mage unleashing Lightning Bolt, Chain Lightning, Electric Trap, Static Shield, and Thunder Storm.
- **Glacius (1,250 Coins)** — Cryomancer wielding Frost Lance, Frozen Field, Ice Wall barrier, Glacial Armor, and Absolute Zero.
- **Dreadroot (1,300 Coins)** — Beast King scaling off summoned Hunting Beasts and the Ancient Beast ultimate.
- **Rage (1,800 Coins)** — The King of Justice wielding a long Divine Spear, Space dash, Break Through 5-Form Evolution on Divine Execution hero kills, and Immortal Form 5 transcendence.

## Highlights

- **Hybrid Arena + Classic 5v5 MOBA**: Preserves the full Arena Mode alongside a complete 5v5 MOBA mode with symmetrical 3-lane map, turret protection tiers, stealth bushes, jungle bosses, 12 Battle Spells, and full item builds.
- **100% Ad-Free**: Zero ads, zero AdMob wrappers, zero fake monetization—pure skill-based coin & XP progression.
- **Multiplayer Note**: Online PvP rooms run live WebSocket matches in Arena Mode; Classic 5v5 currently runs offline against 5v5 AI bots with internal snapshot/protocol contract scaffolding ready for future dedicated Classic 5v5 server sync.

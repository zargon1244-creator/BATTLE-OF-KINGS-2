/**
 * BATTLE OF KINGS — Server-Authoritative Multiplayer Arena Engine (30 Hz)
 * Mirrors all arena obstacles, hero abilities, combat rules, and standings sorting.
 */
import {
  ComputedHeroStats,
  DEFAULT_COSMETICS,
  DEFAULT_STATS_FOR_HERO,
  FighterCosmetics,
} from './customizationCatalog.ts';

export interface Obstacle {
  kind: 'ruin' | 'rock' | 'tree';
  shape: 'rect' | 'circle';
  x: number;
  y: number;
  w?: number;
  h?: number;
  r?: number;
}

export interface MinionState {
  index: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  attackCooldown: number;
  buffTimer: number;
  hitFlashTimer: number;
  commandTarget: { x: number; y: number; timer: number } | null;
}

export interface ServerFighter {
  id: string;
  name: string;
  heroId: string;
  isBot: boolean;
  connected: boolean;
  x: number;
  y: number;
  angle: number;
  radius: number;
  moveX: number;
  moveY: number;

  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  skillRanks: Record<string, number>;

  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;

  alive: boolean;
  respawnTimer: number;
  spawnShieldTimer: number;
  hitFlashTimer: number;

  stunTimer: number;
  selfRootTimer: number;
  ccImmuneTimer: number;
  afterimageTimer: number;
  evadeTimer: number;
  dodgeTimer: number;
  dodgeAngle: number;
  markedTimer: number;
  damageBuffTimer: number;
  corruptedLook: { color: string; pattern: string } | null;

  speedStacks: number;
  speedStackTimer: number;

  swordCharge: number;
  emperorMeter: number;
  emperorForm: boolean;
  emperorAttackCount: number;
  unleashImmunityTimer: number;
  storedPreventedDamage: number;

  ammo: number;
  maxAmmo: number;
  hawkEyeHits: number;
  rapidDrawCharging: number;
  rapidDrawQueued: boolean;
  rapidDrawAngle: number;
  rapidDrawBurstLeft: number;
  rapidDrawBurstTick: number;

  minions: MinionState[];
  soulStealChannelTimer: number;

  kills: number;
  deaths: number;
  damageDealt: number;
  cooldowns: Record<string, number>;

  aiDecisionTimer: number;
  aiTargetId: string | null;
  aiWanderAngle: number;
  aiWanderTimer: number;
  aiStrafeDir: number;
  cosmetics: FighterCosmetics;
  combatStats: ComputedHeroStats;

  stealthTimer: number;
  speedBoostTimer: number;
  chillTimer: number;
  freezeTimer: number;
  rootSnareTimer: number;
  regenAuraTimer: number;
  shadowEnergy: number;
  maxShadowEnergy: number;
  electricCharge: number;
  maxElectricCharge: number;
  natureEnergy: number;
  maxNatureEnergy: number;
  rageForm: number;
  rageFormTimer: number;
  divineBlessingTimer: number;
  divineExecutionCharging: { targetId: string; damage: number } | null;
  effects: ActiveEffectState[];
  shieldHp: number;
  _appliedHitIds: Record<string, number>;
}

export type StatusEffectId =
  | 'freeze'
  | 'stun'
  | 'mark'
  | 'poison'
  | 'root'
  | 'burn'
  | 'speed_up'
  | 'damage_up'
  | 'defense_up'
  | 'regeneration'
  | 'cooldown_boost'
  | 'immunity'
  | 'temporary_shield'
  | 'weaken'
  | 'slow'
  | 'blind'
  | 'defense_break'
  | 'bleed'
  | 'silence';

export type PowerupTypeId =
  | 'health_orb'
  | 'energy_orb'
  | 'damage_boost'
  | 'shield_boost'
  | 'speed_boost'
  | 'invincibility';

export interface ActiveEffectState {
  id: StatusEffectId;
  duration: number;
  remaining: number;
  potency: number;
  stacks: number;
  tickTimer: number;
  tickInterval: number;
  sourceId: string | null;
  shieldAmount: number;
}

export interface ServerPowerup {
  id: string;
  type: PowerupTypeId;
  x: number;
  y: number;
  radius: number;
  life: number;
}

interface ServerProjectile {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  damage: number;
  color: string;
  pierce: boolean;
  hitIds: Record<string, boolean>;
  appliesMark: boolean;
  isNetProjectile: boolean;
  isLastBullet: boolean;
  isBasicAttack: boolean;
  ignoreDefense: boolean;
  ignoreDodge: boolean;
  ignoreBetaImmunity: boolean;
  chillDuration?: number;
  abilityName: string;
  life: number;
}

interface ServerShadowClone {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  explosionDamage: number;
  life: number;
  attackCd: number;
  hitFlashTimer: number;
}

interface ServerElectricTrap {
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  damage: number;
  life: number;
  armDelay: number;
}

interface ServerFrozenField {
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  damage: number;
  life: number;
  tickClock: number;
}

interface ServerIceWall {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  angle: number;
  halfLen: number;
  thickness: number;
  hp: number;
  maxHp: number;
  life: number;
  hitFlashTimer: number;
}

interface ServerBeast {
  id: string;
  ownerId: string;
  isAlpha: boolean;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackCd: number;
  attackInterval: number;
  life: number;
  hitFlashTimer: number;
}

interface ServerActiveEvent {
  id: 'orb_surge' | 'overcharge_pulse' | 'chest_blessing';
  label: string;
  color: string;
  remaining: number;
}

interface ServerNetTrap {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  radius: number;
  life: number;
}

interface ServerSoulEater {
  ownerId: string;
  targetId: string;
  isMonsterTarget?: boolean;
  life: number;
  tickClock: number;
}

export type MonsterTypeId = 'voidling' | 'rift_brute' | 'ancient_guardian';

export interface ServerMonster {
  id: string;
  type: MonsterTypeId;
  name: string;
  campId: string;
  campX: number;
  campY: number;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  defense: number;
  speed: number;
  attackRange: number;
  detectionRange: number;
  leashRange: number;
  attackInterval: number;
  xpReward: number;
  respawnSeconds: number;
  alive: boolean;
  state: 'idle' | 'chase' | 'return';
  targetId: string | null;
  attackCooldown: number;
  slamCooldown: number;
  shockwaveCooldown: number;
  windupTimer: number;
  windupMax: number;
  pendingAttack: 'melee' | 'slam' | 'shockwave' | null;
  telegraphRadius: number;
  telegraphAngle: number;
  hitFlashTimer: number;
  attackAnimTimer: number;
  deathAnimTimer: number;
  deathX: number;
  deathY: number;
  respawnTimer: number;
  deathCount: number;
  movePhase: number;
  effects: ActiveEffectState[];
  shieldHp: number;
  _appliedHitIds: Record<string, number>;
}

export interface ServerXpOrb {
  id: string;
  x: number;
  y: number;
  radius: number;
  xp: number;
  life: number;
}

export interface ServerChest {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  hitFlashTimer: number;
  deathAnimTimer: number;
}

interface DelayedTask {
  delay: number;
  fn: () => void;
}

export interface RoomEvent {
  kind: 'vfx' | 'text' | 'kill' | 'sfx' | 'reward';
  payload: Record<string, unknown>;
}

const ARENA_WIDTH = 2200;
const ARENA_HEIGHT = 2200;
const BASE_RADIUS = 22;
const BASE_HEALTH = 500;
const BASE_ENERGY = 100;
const BASE_SPEED = 220;
const BASE_DEFENSE = 10;
const ENERGY_REGEN = 9;
const RESPAWN_SECONDS = 3.0;
const SPAWN_SHIELD_SECONDS = 3.0;
const XP_PER_LEVEL = 100;
const KILL_XP = 60;
const KILL_COINS = 100;
const LEVEL_UP_HEAL = 70;
const MATCH_DURATION = 300;

const HERO_COLORS: Record<string, string> = {
  sovereign: '#00e5ff',
  beta: '#ff2244',
  xeno: '#a855f7',
  jonathan: '#facc15',
  phantom: '#9333ea',
  volt: '#fde047',
  glacius: '#38bdf8',
  dreadroot: '#22ff88',
  rage: '#f97316',
};

const HERO_IDS = ['sovereign', 'beta', 'xeno', 'jonathan', 'phantom', 'volt', 'glacius', 'dreadroot', 'rage'];
const BOT_NAMES = ['Kaelen', 'Vespera', 'Drakon', 'Lyra', 'Zephyr', 'Nyx', 'Orion', 'Soren', 'Valen', 'Astra'];

const OBSTACLES: Obstacle[] = [
  { kind: 'ruin', shape: 'rect', x: 600, y: 600, w: 160, h: 90 },
  { kind: 'ruin', shape: 'rect', x: 1440, y: 600, w: 160, h: 90 },
  { kind: 'ruin', shape: 'rect', x: 600, y: 1510, w: 160, h: 90 },
  { kind: 'ruin', shape: 'rect', x: 1440, y: 1510, w: 160, h: 90 },
  { kind: 'ruin', shape: 'rect', x: 1010, y: 270, w: 180, h: 76 },
  { kind: 'ruin', shape: 'rect', x: 1010, y: 1854, w: 180, h: 76 },
  { kind: 'rock', shape: 'circle', x: 310, y: 1100, r: 54 },
  { kind: 'rock', shape: 'circle', x: 1890, y: 1100, r: 54 },
  { kind: 'rock', shape: 'circle', x: 890, y: 890, r: 42 },
  { kind: 'rock', shape: 'circle', x: 1310, y: 890, r: 42 },
  { kind: 'rock', shape: 'circle', x: 890, y: 1310, r: 42 },
  { kind: 'rock', shape: 'circle', x: 1310, y: 1310, r: 42 },
  { kind: 'tree', shape: 'circle', x: 380, y: 380, r: 46 },
  { kind: 'tree', shape: 'circle', x: 1820, y: 380, r: 46 },
  { kind: 'tree', shape: 'circle', x: 380, y: 1820, r: 46 },
  { kind: 'tree', shape: 'circle', x: 1820, y: 1820, r: 46 },
  { kind: 'tree', shape: 'circle', x: 470, y: 820, r: 38 },
  { kind: 'tree', shape: 'circle', x: 1730, y: 820, r: 38 },
  { kind: 'tree', shape: 'circle', x: 470, y: 1380, r: 38 },
  { kind: 'tree', shape: 'circle', x: 1730, y: 1380, r: 38 },
];

const TREASURE_CHEST_CFG = {
  id: 'central_treasure_chest',
  x: 1100,
  y: 1100,
  radius: 34,
  maxHp: 1000,
  respawnSeconds: 60,
  xpReward: 150,
  coinsReward: 250,
  healPct: 0.5,
  damageBuffPct: 0.2,
  damageBuffSeconds: 20,
};

interface MonsterTypeSpec {
  id: MonsterTypeId;
  name: string;
  color: string;
  radius: number;
  maxHp: number;
  damage: number;
  defense: number;
  speed: number;
  attackRange: number;
  detectionRange: number;
  leashRange: number;
  attackInterval: number;
  xpReward: number;
  respawnSeconds: number;
  maxAlive: number;
}

const MONSTER_TYPES: Record<MonsterTypeId, MonsterTypeSpec> = {
  voidling: {
    id: 'voidling',
    name: 'Voidling',
    color: '#22ff88',
    radius: 17,
    maxHp: 60,
    damage: 10,
    defense: 0,
    speed: 170,
    attackRange: 65,
    detectionRange: 180,
    leashRange: 300,
    attackInterval: 1.2,
    xpReward: 15,
    respawnSeconds: 12,
    maxAlive: 12,
  },
  rift_brute: {
    id: 'rift_brute',
    name: 'Rift Brute',
    color: '#a855f7',
    radius: 26,
    maxHp: 220,
    damage: 20,
    defense: 5,
    speed: 105,
    attackRange: 95,
    detectionRange: 220,
    leashRange: 350,
    attackInterval: 1.8,
    xpReward: 35,
    respawnSeconds: 35,
    maxAlive: 5,
  },
  ancient_guardian: {
    id: 'ancient_guardian',
    name: 'Ancient Guardian',
    color: '#00e5ff',
    radius: 38,
    maxHp: 600,
    damage: 30,
    defense: 10,
    speed: 85,
    attackRange: 130,
    detectionRange: 280,
    leashRange: 420,
    attackInterval: 2.2,
    xpReward: 80,
    respawnSeconds: 90,
    maxAlive: 1,
  },
};

const MONSTER_CAMPS: { id: string; type: MonsterTypeId; x: number; y: number; count: number }[] = [
  { id: 'void_nw', type: 'voidling', x: 520, y: 440, count: 3 },
  { id: 'void_ne', type: 'voidling', x: 1680, y: 440, count: 3 },
  { id: 'void_sw', type: 'voidling', x: 520, y: 1760, count: 3 },
  { id: 'void_se', type: 'voidling', x: 1680, y: 1760, count: 3 },
  { id: 'brute_lu', type: 'rift_brute', x: 260, y: 760, count: 1 },
  { id: 'brute_ru', type: 'rift_brute', x: 1940, y: 760, count: 1 },
  { id: 'brute_ll', type: 'rift_brute', x: 260, y: 1440, count: 1 },
  { id: 'brute_rl', type: 'rift_brute', x: 1940, y: 1440, count: 1 },
  { id: 'brute_sc', type: 'rift_brute', x: 1100, y: 1620, count: 1 },
  { id: 'boss_nc', type: 'ancient_guardian', x: 1100, y: 580, count: 1 },
];

interface StatusEffectSpec {
  id: StatusEffectId;
  name: string;
  category: 'crowd_control' | 'damage_over_time' | 'buff' | 'debuff';
  isNegative: boolean;
  stackRule: 'replace_longer' | 'refresh_stronger' | 'stack_max' | 'stack_shield';
  maxStacks: number;
  defaultDuration: number;
  defaultPotency: number;
  tickInterval: number;
}

const STATUS_EFFECT_DEFS: Record<StatusEffectId, StatusEffectSpec> = {
  freeze: { id: 'freeze', name: 'Freeze', category: 'crowd_control', isNegative: true, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 1.5, defaultPotency: 0, tickInterval: 0.75 },
  stun: { id: 'stun', name: 'Stun', category: 'crowd_control', isNegative: true, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 1.5, defaultPotency: 0, tickInterval: 0.75 },
  mark: { id: 'mark', name: 'Marked', category: 'debuff', isNegative: true, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 5.0, defaultPotency: 0.25, tickInterval: 0.75 },
  poison: { id: 'poison', name: 'Poison', category: 'damage_over_time', isNegative: true, stackRule: 'stack_max', maxStacks: 3, defaultDuration: 5.0, defaultPotency: 10, tickInterval: 0.8 },
  root: { id: 'root', name: 'Root', category: 'crowd_control', isNegative: true, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 1.5, defaultPotency: 0, tickInterval: 0.75 },
  burn: { id: 'burn', name: 'Burn', category: 'damage_over_time', isNegative: true, stackRule: 'stack_max', maxStacks: 3, defaultDuration: 4.5, defaultPotency: 12, tickInterval: 0.7 },
  speed_up: { id: 'speed_up', name: 'Speed Up', category: 'buff', isNegative: false, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 12.0, defaultPotency: 0.25, tickInterval: 0.75 },
  damage_up: { id: 'damage_up', name: 'Damage Up', category: 'buff', isNegative: false, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 15.0, defaultPotency: 0.3, tickInterval: 0.75 },
  defense_up: { id: 'defense_up', name: 'Defense Up', category: 'buff', isNegative: false, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 15.0, defaultPotency: 0.3, tickInterval: 0.75 },
  regeneration: { id: 'regeneration', name: 'Regeneration', category: 'buff', isNegative: false, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 10.0, defaultPotency: 28, tickInterval: 0.5 },
  cooldown_boost: { id: 'cooldown_boost', name: 'Cooldown Boost', category: 'buff', isNegative: false, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 14.0, defaultPotency: 0.3, tickInterval: 0.75 },
  immunity: { id: 'immunity', name: 'Immunity', category: 'buff', isNegative: false, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 3.0, defaultPotency: 0, tickInterval: 0.75 },
  temporary_shield: { id: 'temporary_shield', name: 'Temporary Shield', category: 'buff', isNegative: false, stackRule: 'stack_shield', maxStacks: 1, defaultDuration: 15.0, defaultPotency: 100, tickInterval: 0.75 },
  weaken: { id: 'weaken', name: 'Weaken', category: 'debuff', isNegative: true, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 5.0, defaultPotency: 0.3, tickInterval: 0.75 },
  slow: { id: 'slow', name: 'Slow', category: 'debuff', isNegative: true, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 3.0, defaultPotency: 0.35, tickInterval: 0.75 },
  blind: { id: 'blind', name: 'Blind', category: 'debuff', isNegative: true, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 3.5, defaultPotency: 0.35, tickInterval: 0.75 },
  defense_break: { id: 'defense_break', name: 'Defense Break', category: 'debuff', isNegative: true, stackRule: 'refresh_stronger', maxStacks: 1, defaultDuration: 5.0, defaultPotency: 0.4, tickInterval: 0.75 },
  bleed: { id: 'bleed', name: 'Bleed', category: 'debuff', isNegative: true, stackRule: 'stack_max', maxStacks: 3, defaultDuration: 6.0, defaultPotency: 11, tickInterval: 0.75 },
  silence: { id: 'silence', name: 'Silence', category: 'debuff', isNegative: true, stackRule: 'replace_longer', maxStacks: 1, defaultDuration: 3.0, defaultPotency: 0, tickInterval: 0.75 },
};

const POWERUP_CFG = {
  maxActive: 6,
  initialCount: 3,
  spawnIntervalSec: 11,
  initialDelaySec: 3.0,
  pickupRadius: 34,
  lifetimeSec: 45,
};

const POWERUP_TYPES: PowerupTypeId[] = [
  'health_orb',
  'energy_orb',
  'damage_boost',
  'shield_boost',
  'speed_boost',
  'invincibility',
];

interface AbilitySpec {
  name: string;
  cost: number;
  cooldown: number;
  unlockLevel: number;
  maxRank: number;
  damage?: number;
  emperorDamage?: number;
  range?: number;
  distance?: number;
  arc?: number;
  radius?: number;
  stun?: number;
  knockback?: number;
}

const HERO_ABILITIES: Record<string, Record<string, AbilitySpec>> = {
  sovereign: {
    attack: { name: 'Sword Strike', cost: 0, cooldown: 0.7, unlockLevel: 1, maxRank: 1, range: 85, arc: 1.8, damage: 25 },
    Q: { name: 'Blade Dash', cost: 18, cooldown: 6.0, unlockLevel: 1, maxRank: 3, distance: 175, radius: 42, damage: 45 },
    E: { name: 'Whirlwind Slash', cost: 24, cooldown: 8.0, unlockLevel: 2, maxRank: 3, radius: 120, damage: 55 },
    R: { name: 'Rising Blade', cost: 28, cooldown: 10.0, unlockLevel: 4, maxRank: 3, range: 155, arc: 1.4, damage: 65, stun: 0.65, knockback: 260 },
    F: { name: 'Blade Storm', cost: 42, cooldown: 15.0, unlockLevel: 6, maxRank: 3, radius: 145, damage: 100 },
    Space: { name: "King's Execution", cost: 55, cooldown: 30.0, unlockLevel: 1, maxRank: 3, range: 240, arc: 1.2, damage: 120, knockback: 340 },
  },
  beta: {
    attack: { name: 'Villain Slash', cost: 0, cooldown: 0.7, unlockLevel: 1, maxRank: 1, range: 92, arc: 1.85, damage: 25 },
    Q: { name: 'Slashing Samat', cost: 0, cooldown: 6.0, unlockLevel: 1, maxRank: 1, range: 180, arc: 1.35, damage: 45, emperorDamage: 90 },
    E: { name: 'Unleash', cost: 0, cooldown: 8.0, unlockLevel: 1, maxRank: 1, range: 300, arc: 1.15, damage: 70 },
    R: { name: 'After Attack', cost: 0, cooldown: 10.0, unlockLevel: 1, maxRank: 1, radius: 300, damage: 16, emperorDamage: 24 },
  },
  xeno: {
    attack: { name: 'Undead Command', cost: 0, cooldown: 0.4, unlockLevel: 1, maxRank: 1, range: 260, damage: 18 },
    Q: { name: 'Undead Charged', cost: 0, cooldown: 8.0, unlockLevel: 1, maxRank: 1, radius: 360 },
    E: { name: 'Soul Eater', cost: 0, cooldown: 12.0, unlockLevel: 1, maxRank: 1, radius: 320, damage: 22 },
    Space: { name: 'Soul Steal', cost: 0, cooldown: 30.0, unlockLevel: 1, maxRank: 1, radius: 300, damage: 170 },
  },
  jonathan: {
    attack: { name: 'Revolver Shot', cost: 0, cooldown: 0.28, unlockLevel: 1, maxRank: 1, damage: 28 },
    Q: { name: 'Rapid Draw', cost: 0, cooldown: 5.0, unlockLevel: 1, maxRank: 1, damage: 28 },
    E: { name: 'Dodge', cost: 0, cooldown: 6.0, unlockLevel: 1, maxRank: 1, distance: 255 },
    R: { name: 'Evade', cost: 0, cooldown: 12.0, unlockLevel: 1, maxRank: 1 },
    F: { name: 'Penetration Bullet', cost: 0, cooldown: 10.0, unlockLevel: 1, maxRank: 1, damage: 80 },
    T: { name: 'Net Trap', cost: 0, cooldown: 14.0, unlockLevel: 1, maxRank: 1 },
    Space: { name: 'The Last Bullet', cost: 0, cooldown: 30.0, unlockLevel: 1, maxRank: 1, damage: 180 },
  },
  phantom: {
    attack: { name: 'Shadow Slash', cost: 0, cooldown: 0.55, unlockLevel: 1, maxRank: 1, range: 88, arc: 1.75, damage: 24 },
    Q: { name: 'Shadow Strike', cost: 20, cooldown: 5.5, unlockLevel: 1, maxRank: 1, distance: 200, radius: 42, damage: 52 },
    E: { name: 'Invisibility', cost: 25, cooldown: 11.0, unlockLevel: 1, maxRank: 1 },
    R: { name: 'Shadow Clone', cost: 30, cooldown: 14.0, unlockLevel: 1, maxRank: 1, radius: 160, damage: 60 },
    Space: { name: 'Nightmare Execution', cost: 45, cooldown: 26.0, unlockLevel: 1, maxRank: 1, range: 250, arc: 1.3, damage: 115 },
  },
  volt: {
    attack: { name: 'Spark Bolt', cost: 0, cooldown: 0.45, unlockLevel: 1, maxRank: 1, damage: 24 },
    Q: { name: 'Chain Lightning', cost: 20, cooldown: 6.0, unlockLevel: 1, maxRank: 1, range: 310, damage: 56 },
    E: { name: 'Thunder Dash', cost: 20, cooldown: 7.5, unlockLevel: 1, maxRank: 1, distance: 210, radius: 46, damage: 45 },
    R: { name: 'Electric Trap', cost: 30, cooldown: 11.0, unlockLevel: 1, maxRank: 1, radius: 68, damage: 65 },
    Space: { name: 'Thunderstorm', cost: 45, cooldown: 28.0, unlockLevel: 1, maxRank: 1, radius: 230, damage: 44 },
  },
  glacius: {
    attack: { name: 'Ice Shard', cost: 0, cooldown: 0.55, unlockLevel: 1, maxRank: 1, damage: 26 },
    Q: { name: 'Frost Bolt', cost: 22, cooldown: 5.5, unlockLevel: 1, maxRank: 1, damage: 58 },
    E: { name: 'Frozen Field', cost: 28, cooldown: 9.5, unlockLevel: 1, maxRank: 1, radius: 175, damage: 22 },
    R: { name: 'Ice Wall', cost: 30, cooldown: 12.0, unlockLevel: 1, maxRank: 1, range: 180, damage: 0 },
    Space: { name: 'Frozen Kingdom', cost: 55, cooldown: 28.0, unlockLevel: 1, maxRank: 1, radius: 260, damage: 135 },
  },
  dreadroot: {
    attack: { name: 'Wild Claw', cost: 0, cooldown: 0.6, unlockLevel: 1, maxRank: 1, range: 90, arc: 1.8, damage: 27 },
    Q: { name: 'Hunting Beast', cost: 20, cooldown: 6.5, unlockLevel: 1, maxRank: 1, range: 240, damage: 45 },
    E: { name: 'Root Snare', cost: 25, cooldown: 10.0, unlockLevel: 1, maxRank: 1, range: 210, radius: 85, damage: 45 },
    R: { name: 'Regeneration Aura', cost: 30, cooldown: 13.0, unlockLevel: 1, maxRank: 1, radius: 200, damage: 0 },
    Space: { name: 'Ancient Beast', cost: 45, cooldown: 28.0, unlockLevel: 1, maxRank: 1, radius: 200, damage: 95 },
  },
  rage: {
    attack: { name: 'Divine Spear', cost: 0, cooldown: 0.85, unlockLevel: 1, maxRank: 1, range: 125, arc: 0.85, damage: 58 },
    Q: { name: 'Divine Strike', cost: 55, cooldown: 8.0, unlockLevel: 1, maxRank: 1, range: 230, arc: 0.9, damage: 180, stun: 0.8 },
    E: { name: 'Divine Blessing', cost: 65, cooldown: 16.0, unlockLevel: 1, maxRank: 1, radius: 120, damage: 0 },
    R: { name: 'Obaru Thrust', cost: 70, cooldown: 12.0, unlockLevel: 1, maxRank: 1, range: 260, arc: 1.3, damage: 140 },
    Space: { name: 'Divine Execution', cost: 100, cooldown: 45.0, unlockLevel: 1, maxRank: 1, range: 120, distance: 500, damage: 420 },
  },
};

function isPointBlocked(x: number, y: number, margin: number): boolean {
  if (x < margin || y < margin || x > ARENA_WIDTH - margin || y > ARENA_HEIGHT - margin) {
    return true;
  }
  for (const ob of OBSTACLES) {
    if (ob.shape === 'rect') {
      const w = ob.w ?? 0;
      const h = ob.h ?? 0;
      if (x > ob.x - margin && x < ob.x + w + margin && y > ob.y - margin && y < ob.y + h + margin) {
        return true;
      }
    } else {
      const r = ob.r ?? 0;
      if (Math.hypot(x - ob.x, y - ob.y) < r + margin) {
        return true;
      }
    }
  }
  return false;
}

function resolveEntityCollision(entity: { x: number; y: number; radius: number }): void {
  const r = entity.radius;
  entity.x = Math.max(r, Math.min(ARENA_WIDTH - r, entity.x));
  entity.y = Math.max(r, Math.min(ARENA_HEIGHT - r, entity.y));

  for (const ob of OBSTACLES) {
    if (ob.shape === 'rect') {
      const w = ob.w ?? 0;
      const h = ob.h ?? 0;
      const cx = Math.max(ob.x, Math.min(entity.x, ob.x + w));
      const cy = Math.max(ob.y, Math.min(entity.y, ob.y + h));
      const dx = entity.x - cx;
      const dy = entity.y - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        } else {
          entity.x = ob.x - r;
        }
      }
    } else {
      const rad = ob.r ?? 0;
      const dx = entity.x - ob.x;
      const dy = entity.y - ob.y;
      const dist = Math.hypot(dx, dy);
      const minDist = rad + r;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = minDist - dist;
          entity.x += (dx / dist) * push;
          entity.y += (dy / dist) * push;
        } else {
          entity.x += minDist;
        }
      }
    }
  }
}

export class ArenaRoom {
  public readonly code: string;
  public fillBots: boolean;
  public fighters: ServerFighter[] = [];
  public projectiles: ServerProjectile[] = [];
  public netTraps: ServerNetTrap[] = [];
  public soulEaters: ServerSoulEater[] = [];
  public shadowClones: ServerShadowClone[] = [];
  public electricTraps: ServerElectricTrap[] = [];
  public frozenFields: ServerFrozenField[] = [];
  public iceWalls: ServerIceWall[] = [];
  public beasts: ServerBeast[] = [];
  public activeEvent: ServerActiveEvent | null = null;
  private eventCooldownTimer = 34;
  private eventSeq = 0;
  public delayedTasks: DelayedTask[] = [];
  public pendingEvents: RoomEvent[] = [];
  public monsters: ServerMonster[] = [];
  public xpOrbs: ServerXpOrb[] = [];
  public powerups: ServerPowerup[] = [];
  private powerupSpawnTimer = POWERUP_CFG.initialDelaySec;
  public chest: ServerChest = {
    id: TREASURE_CHEST_CFG.id,
    name: 'Treasure Chest',
    x: TREASURE_CHEST_CFG.x,
    y: TREASURE_CHEST_CFG.y,
    radius: TREASURE_CHEST_CFG.radius,
    hp: TREASURE_CHEST_CFG.maxHp,
    maxHp: TREASURE_CHEST_CFG.maxHp,
    alive: true,
    respawnTimer: 0,
    hitFlashTimer: 0,
    deathAnimTimer: 0,
  };
  private spawnedOrbKeys: Record<string, boolean> = {};
  public matchTimeRemaining = MATCH_DURATION;
  public matchOver = false;
  public monochromeTimer = 0;
  private nextEntityId = 1;
  private botCounter = 1;

  constructor(code: string, fillBots: boolean) {
    this.code = code;
    this.fillBots = fillBots;
    this.resetMonsters();
  }

  private resetMonsters(): void {
    this.monsters = [];
    this.xpOrbs = [];
    this.powerups = [];
    this.powerupSpawnTimer = POWERUP_CFG.initialDelaySec;
    this.spawnedOrbKeys = {};
    this.chest = {
      id: TREASURE_CHEST_CFG.id,
      name: 'Treasure Chest',
      x: TREASURE_CHEST_CFG.x,
      y: TREASURE_CHEST_CFG.y,
      radius: TREASURE_CHEST_CFG.radius,
      hp: TREASURE_CHEST_CFG.maxHp,
      maxHp: TREASURE_CHEST_CFG.maxHp,
      alive: true,
      respawnTimer: 0,
      hitFlashTimer: 0,
      deathAnimTimer: 0,
    };

    const aliveCounts: Record<MonsterTypeId, number> = {
      voidling: 0,
      rift_brute: 0,
      ancient_guardian: 0,
    };
    let gIdx = 0;

    for (const camp of MONSTER_CAMPS) {
      const def = MONSTER_TYPES[camp.type];
      for (let k = 0; k < camp.count; k += 1) {
        if (aliveCounts[camp.type] >= def.maxAlive) break;
        const offsetAngle = camp.count > 1 ? (k / camp.count) * Math.PI * 2 : 0;
        const offsetDist = camp.count > 1 ? 36 : 0;
        const sx = camp.x + Math.cos(offsetAngle) * offsetDist;
        const sy = camp.y + Math.sin(offsetAngle) * offsetDist;
        this.monsters.push({
          id: `mon_${camp.id}_${k}_${gIdx++}`,
          type: camp.type,
          name: def.name,
          campId: camp.id,
          campX: sx,
          campY: sy,
          x: sx,
          y: sy,
          angle: Math.random() * Math.PI * 2,
          radius: def.radius,
          hp: def.maxHp,
          maxHp: def.maxHp,
          damage: def.damage,
          defense: def.defense,
          speed: def.speed,
          attackRange: def.attackRange,
          detectionRange: def.detectionRange,
          leashRange: def.leashRange,
          attackInterval: def.attackInterval,
          xpReward: def.xpReward,
          respawnSeconds: def.respawnSeconds,
          alive: true,
          state: 'idle',
          targetId: null,
          attackCooldown: 0,
          slamCooldown: 0,
          shockwaveCooldown: 0,
          windupTimer: 0,
          windupMax: 0,
          pendingAttack: null,
          telegraphRadius: 0,
          telegraphAngle: 0,
          hitFlashTimer: 0,
          attackAnimTimer: 0,
          deathAnimTimer: 0,
          deathX: sx,
          deathY: sy,
          respawnTimer: 0,
          deathCount: 0,
          movePhase: Math.random() * Math.PI * 2,
          effects: [],
          shieldHp: 0,
          _appliedHitIds: {},
        });
        aliveCounts[camp.type] += 1;
      }
    }
  }

  public getHumanCount(): number {
    return this.fighters.filter((f) => !f.isBot && f.connected).length;
  }

  private findSafeSpawn(): { x: number; y: number } {
    let bestX = 1100;
    let bestY = 520;
    let bestMin = -1;
    for (let a = 0; a < 28; a += 1) {
      const x = 140 + Math.random() * (ARENA_WIDTH - 280);
      const y = 140 + Math.random() * (ARENA_HEIGHT - 280);
      if (isPointBlocked(x, y, 42)) continue;
      if (Math.hypot(x - TREASURE_CHEST_CFG.x, y - TREASURE_CHEST_CFG.y) < 185) continue;
      let nearCamp = false;
      for (const camp of MONSTER_CAMPS) {
        if (Math.hypot(x - camp.x, y - camp.y) < 175) {
          nearCamp = true;
          break;
        }
      }
      if (nearCamp) continue;
      let minD = Infinity;
      for (const f of this.fighters) {
        if (!f.alive) continue;
        const d = Math.hypot(f.x - x, f.y - y);
        if (d < minD) minD = d;
      }
      if (minD > bestMin) {
        bestMin = minD;
        bestX = x;
        bestY = y;
      }
    }
    return { x: bestX, y: bestY };
  }

  private createMinions(x: number, y: number): MinionState[] {
    const arr: MinionState[] = [];
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      arr.push({
        index: i,
        x: x + Math.cos(a) * 65,
        y: y + Math.sin(a) * 65,
        radius: 11,
        hp: 80,
        maxHp: 80,
        alive: true,
        respawnTimer: 0,
        attackCooldown: 0,
        buffTimer: 0,
        hitFlashTimer: 0,
        commandTarget: null,
      });
    }
    return arr;
  }

  public addHuman(
    id: string,
    name: string,
    heroId: string,
    validatedLoadout?: { cosmetics: FighterCosmetics; stats: ComputedHeroStats },
  ): ServerFighter {
    const safeHero = HERO_COLORS[heroId] ? heroId : 'sovereign';
    const cosmetics: FighterCosmetics = validatedLoadout
      ? { ...validatedLoadout.cosmetics }
      : { ...DEFAULT_COSMETICS };
    const combatStats: ComputedHeroStats = validatedLoadout
      ? { ...validatedLoadout.stats }
      : DEFAULT_STATS_FOR_HERO(safeHero);

    const existing = this.fighters.find((f) => f.id === id);
    if (existing) {
      existing.name = name.slice(0, 18) || 'Player';
      existing.heroId = safeHero;
      existing.connected = true;
      existing.cosmetics = cosmetics;
      existing.combatStats = combatStats;
      existing.maxHp = combatStats.maxHp;
      existing.hp = Math.min(existing.maxHp, existing.hp);
      existing.maxEnergy = combatStats.usesEnergy ? combatStats.maxEnergy : BASE_ENERGY;
      existing.energy = Math.min(existing.maxEnergy, existing.energy);
      return existing;
    }

    const spawn = this.findSafeSpawn();
    const startMaxEnergy = combatStats.usesEnergy ? combatStats.maxEnergy : BASE_ENERGY;
    const fighter: ServerFighter = {
      id,
      name: name.slice(0, 18) || 'Player',
      heroId: safeHero,
      isBot: false,
      connected: true,
      x: spawn.x,
      y: spawn.y,
      angle: 0,
      radius: BASE_RADIUS,
      moveX: 0,
      moveY: 0,
      level: 1,
      xp: 0,
      xpToNext: XP_PER_LEVEL,
      skillPoints: 0,
      skillRanks: { Q: 1, E: 1, R: 1, F: 1, Space: 1 },
      hp: combatStats.maxHp,
      maxHp: combatStats.maxHp,
      energy: startMaxEnergy,
      maxEnergy: startMaxEnergy,
      alive: true,
      respawnTimer: 0,
      spawnShieldTimer: SPAWN_SHIELD_SECONDS,
      hitFlashTimer: 0,
      stunTimer: 0,
      selfRootTimer: 0,
      ccImmuneTimer: 0,
      afterimageTimer: 0,
      evadeTimer: 0,
      dodgeTimer: 0,
      dodgeAngle: 0,
      markedTimer: 0,
      damageBuffTimer: 0,
      corruptedLook: null,
      speedStacks: 0,
      speedStackTimer: 0,
      swordCharge: 0,
      emperorMeter: 0,
      emperorForm: false,
      emperorAttackCount: 0,
      unleashImmunityTimer: 0,
      storedPreventedDamage: 0,
      ammo: 12,
      maxAmmo: 12,
      hawkEyeHits: 0,
      rapidDrawCharging: 0,
      rapidDrawQueued: false,
      rapidDrawAngle: 0,
      rapidDrawBurstLeft: 0,
      rapidDrawBurstTick: 0,
      minions: safeHero === 'xeno' ? this.createMinions(spawn.x, spawn.y) : [],
      soulStealChannelTimer: 0,
      kills: 0,
      deaths: 0,
      damageDealt: 0,
      cooldowns: { attack: 0, Q: 0, E: 0, R: 0, F: 0, T: 0, Space: 0 },
      aiDecisionTimer: 0,
      aiTargetId: null,
      aiWanderAngle: 0,
      aiWanderTimer: 0,
      aiStrafeDir: 1,
      cosmetics,
      combatStats,
      stealthTimer: 0,
      speedBoostTimer: 0,
      chillTimer: 0,
      freezeTimer: 0,
      rootSnareTimer: 0,
      regenAuraTimer: 0,
      shadowEnergy: 100,
      maxShadowEnergy: 100,
      electricCharge: 100,
      maxElectricCharge: 100,
      natureEnergy: 100,
      maxNatureEnergy: 100,
      rageForm: 1,
      rageFormTimer: 0,
      divineBlessingTimer: 0,
      divineExecutionCharging: null,
      effects: [],
      shieldHp: 0,
      _appliedHitIds: {},
    };

    this.fighters.push(fighter);
    this.syncBots();
    return fighter;
  }

  public removeHuman(id: string): void {
    this.fighters = this.fighters.filter((f) => f.id !== id);
    this.soulEaters = this.soulEaters.filter((s) => s.ownerId !== id && s.targetId !== id);
    this.syncBots();
  }

  public setFillBots(fillBots: boolean): void {
    this.fillBots = fillBots;
    this.syncBots();
  }

  private syncBots(): void {
    const humans = this.fighters.filter((f) => !f.isBot).length;
    if (!this.fillBots) {
      this.fighters = this.fighters.filter((f) => !f.isBot);
      return;
    }

    const desiredTotal = 10;
    const desiredBots = Math.max(0, desiredTotal - humans);
    const currentBots = this.fighters.filter((f) => f.isBot);

    if (currentBots.length > desiredBots) {
      let toRemove = currentBots.length - desiredBots;
      this.fighters = this.fighters.filter((f) => {
        if (f.isBot && toRemove > 0) {
          toRemove -= 1;
          return false;
        }
        return true;
      });
    } else if (currentBots.length < desiredBots) {
      let toAdd = desiredBots - currentBots.length;
      while (toAdd > 0) {
        const spawn = this.findSafeSpawn();
        const botId = `bot_${this.botCounter++}`;
        const botHero = HERO_IDS[Math.floor(Math.random() * HERO_IDS.length)];
        const botName = BOT_NAMES[(this.botCounter - 2) % BOT_NAMES.length];
        const botStats = DEFAULT_STATS_FOR_HERO(botHero);
        this.fighters.push({
          id: botId,
          name: botName,
          heroId: botHero,
          isBot: true,
          connected: true,
          x: spawn.x,
          y: spawn.y,
          angle: Math.random() * Math.PI * 2,
          radius: BASE_RADIUS,
          moveX: 0,
          moveY: 0,
          level: 1,
          xp: 0,
          xpToNext: XP_PER_LEVEL,
          skillPoints: 0,
          skillRanks: { Q: 1, E: 1, R: 1, F: 1, Space: 1 },
          hp: botStats.maxHp,
          maxHp: botStats.maxHp,
          energy: botStats.usesEnergy ? botStats.maxEnergy : BASE_ENERGY,
          maxEnergy: botStats.usesEnergy ? botStats.maxEnergy : BASE_ENERGY,
          alive: true,
          respawnTimer: 0,
          spawnShieldTimer: 0,
          hitFlashTimer: 0,
          stunTimer: 0,
          selfRootTimer: 0,
          ccImmuneTimer: 0,
          afterimageTimer: 0,
          evadeTimer: 0,
          dodgeTimer: 0,
          dodgeAngle: 0,
          markedTimer: 0,
          damageBuffTimer: 0,
          corruptedLook: null,
          speedStacks: 0,
          speedStackTimer: 0,
          swordCharge: 0,
          emperorMeter: 0,
          emperorForm: false,
          emperorAttackCount: 0,
          unleashImmunityTimer: 0,
          storedPreventedDamage: 0,
          ammo: 12,
          maxAmmo: 12,
          hawkEyeHits: 0,
          rapidDrawCharging: 0,
          rapidDrawQueued: false,
          rapidDrawAngle: 0,
          rapidDrawBurstLeft: 0,
          rapidDrawBurstTick: 0,
          minions: botHero === 'xeno' ? this.createMinions(spawn.x, spawn.y) : [],
          soulStealChannelTimer: 0,
          kills: 0,
          deaths: 0,
          damageDealt: 0,
          cooldowns: { attack: 0, Q: 0, E: 0, R: 0, F: 0, T: 0, Space: 0 },
          aiDecisionTimer: Math.random() * 0.35,
          aiTargetId: null,
          aiWanderAngle: Math.random() * Math.PI * 2,
          aiWanderTimer: 1.0,
          aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
          cosmetics: { ...DEFAULT_COSMETICS },
          combatStats: botStats,
          stealthTimer: 0,
          speedBoostTimer: 0,
          chillTimer: 0,
          freezeTimer: 0,
          rootSnareTimer: 0,
          regenAuraTimer: 0,
          shadowEnergy: 100,
          maxShadowEnergy: 100,
          electricCharge: 100,
          maxElectricCharge: 100,
          natureEnergy: 100,
          maxNatureEnergy: 100,
          rageForm: 1,
          rageFormTimer: 0,
          divineBlessingTimer: 0,
          divineExecutionCharging: null,
          effects: [],
          shieldHp: 0,
          _appliedHitIds: {},
        });
        toAdd -= 1;
      }
    }
  }

  public restartMatch(): void {
    this.matchTimeRemaining = MATCH_DURATION;
    this.matchOver = false;
    this.projectiles = [];
    this.netTraps = [];
    this.soulEaters = [];
    this.shadowClones = [];
    this.electricTraps = [];
    this.frozenFields = [];
    this.iceWalls = [];
    this.beasts = [];
    this.activeEvent = null;
    this.eventCooldownTimer = 34;
    this.eventSeq = 0;
    this.delayedTasks = [];
    this.resetMonsters();

    for (const f of this.fighters) {
      const sp = this.findSafeSpawn();
      f.x = sp.x;
      f.y = sp.y;
      f.level = 1;
      f.xp = 0;
      f.skillPoints = 0;
      f.skillRanks = { Q: 1, E: 1, R: 1, F: 1, Space: 1 };
      f.hp = f.maxHp;
      f.energy = f.maxEnergy;
      f.ammo = 12;
      f.shadowEnergy = f.maxShadowEnergy;
      f.electricCharge = f.maxElectricCharge;
      f.natureEnergy = f.maxNatureEnergy;
      f.alive = true;
      f.respawnTimer = 0;
      f.spawnShieldTimer = f.isBot ? 0 : SPAWN_SHIELD_SECONDS;
      f.kills = 0;
      f.deaths = 0;
      f.damageDealt = 0;
      f.damageBuffTimer = 0;
      f.stealthTimer = 0;
      f.speedBoostTimer = 0;
      f.chillTimer = 0;
      f.freezeTimer = 0;
      f.rootSnareTimer = 0;
      f.regenAuraTimer = 0;
      f.swordCharge = 0;
      f.emperorMeter = 0;
      f.emperorForm = false;
      f.unleashImmunityTimer = 0;
      f.storedPreventedDamage = 0;
      f.rageForm = 1;
      f.rageFormTimer = 0;
      f.divineBlessingTimer = 0;
      f.divineExecutionCharging = null;
      f.corruptedLook = null;
      f.cooldowns = { attack: 0, Q: 0, E: 0, R: 0, F: 0, T: 0, Space: 0 };
      this.clearAllEffects(f);
      if (f.heroId === 'xeno') {
        f.minions = this.createMinions(sp.x, sp.y);
      }
    }
  }

  public setHumanInput(id: string, moveX: number, moveY: number, angle: number): void {
    const f = this.fighters.find((item) => item.id === id);
    if (!f) return;
    const mx = Number.isFinite(moveX) ? Math.max(-1, Math.min(1, moveX)) : 0;
    const my = Number.isFinite(moveY) ? Math.max(-1, Math.min(1, moveY)) : 0;
    const mag = Math.hypot(mx, my);
    f.moveX = mag > 1 ? mx / mag : mx;
    f.moveY = mag > 1 ? my / mag : my;
    if (Number.isFinite(angle)) f.angle = angle;
  }

  public upgradeSkill(id: string, slot: string): void {
    const f = this.fighters.find((item) => item.id === id);
    if (!f || f.heroId !== 'sovereign') return;
    const ab = HERO_ABILITIES.sovereign[slot];
    if (!ab || ab.maxRank <= 1 || f.level < ab.unlockLevel) return;
    const cur = f.skillRanks[slot] || 1;
    if (cur >= ab.maxRank || f.skillPoints <= 0) return;
    f.skillRanks[slot] = cur + 1;
    f.skillPoints -= 1;
  }

  private getEffectEntry(target: { effects: ActiveEffectState[] }, effectId: StatusEffectId): ActiveEffectState | null {
    for (const ef of target.effects) {
      if (ef.id === effectId && ef.remaining > 0) return ef;
    }
    return null;
  }

  private hasEffect(target: { effects: ActiveEffectState[] }, effectId: StatusEffectId): boolean {
    return Boolean(this.getEffectEntry(target, effectId));
  }

  private hasImmunity(target: ServerFighter | ServerMonster): boolean {
    if ('ccImmuneTimer' in target) {
      if (target.ccImmuneTimer > 0 || target.evadeTimer > 0 || target.spawnShieldTimer > 0 || (target.heroId === 'rage' && target.rageForm >= 4)) {
        return true;
      }
    }
    return this.hasEffect(target, 'immunity');
  }

  private syncLegacyEffectTimers(target: ServerFighter | ServerMonster): void {
    const shield = this.getEffectEntry(target, 'temporary_shield');
    if (!shield) {
      target.shieldHp = 0;
    } else {
      target.shieldHp = Math.max(0, shield.shieldAmount);
    }
    if ('freezeTimer' in target) {
      const freeze = this.getEffectEntry(target, 'freeze');
      const stun = this.getEffectEntry(target, 'stun');
      const root = this.getEffectEntry(target, 'root');
      const mark = this.getEffectEntry(target, 'mark');
      const slow = this.getEffectEntry(target, 'slow');
      const speed = this.getEffectEntry(target, 'speed_up');
      const dmgUp = this.getEffectEntry(target, 'damage_up');
      const regen = this.getEffectEntry(target, 'regeneration');
      target.freezeTimer = freeze ? freeze.remaining : 0;
      target.stunTimer = stun ? stun.remaining : 0;
      target.rootSnareTimer = root ? root.remaining : 0;
      target.markedTimer = mark ? mark.remaining : 0;
      target.chillTimer = slow ? slow.remaining : 0;
      target.speedBoostTimer = speed ? speed.remaining : 0;
      target.damageBuffTimer = dmgUp ? dmgUp.remaining : 0;
      target.regenAuraTimer = regen ? regen.remaining : 0;
    }
  }

  private applyEffect(
    target: ServerFighter | ServerMonster,
    effectId: StatusEffectId,
    opts: {
      duration?: number;
      potency?: number;
      shieldAmount?: number;
      sourceId?: string | null;
      sourceHitId?: string;
      bypassImmunity?: boolean;
    } = {},
  ): ActiveEffectState | null {
    if (!target.alive) return null;
    const def = STATUS_EFFECT_DEFS[effectId];
    if (!def) return null;

    if (opts.sourceHitId) {
      const key = `${effectId}:${opts.sourceHitId}`;
      if (target._appliedHitIds[key]) return null;
      target._appliedHitIds[key] = Date.now();
    }

    if (def.isNegative && !opts.bypassImmunity && this.hasImmunity(target)) {
      return null;
    }

    let rawDuration = typeof opts.duration === 'number' ? opts.duration : def.defaultDuration;
    const ccResist =
      'combatStats' in target && target.combatStats
        ? Number((target.combatStats as { ccResistPct?: number }).ccResistPct) || 0
        : 0;
    if (def.category === 'crowd_control' && ccResist > 0) {
      rawDuration *= Math.max(0.25, 1 - ccResist);
    }
    const duration = Math.max(0.05, rawDuration);
    const potency = typeof opts.potency === 'number' ? opts.potency : def.defaultPotency;
    const shieldAmount =
      effectId === 'temporary_shield'
        ? Math.max(0, typeof opts.shieldAmount === 'number' ? opts.shieldAmount : potency || 100)
        : 0;

    const existing = this.getEffectEntry(target, effectId);
    if (existing) {
      if (def.stackRule === 'stack_max') {
        existing.stacks = Math.min(def.maxStacks, existing.stacks + 1);
        existing.duration = Math.max(existing.duration, duration);
        existing.remaining = Math.max(existing.remaining, duration);
        existing.potency = Math.max(existing.potency, potency);
        if (opts.sourceId) existing.sourceId = opts.sourceId;
      } else if (def.stackRule === 'stack_shield') {
        existing.shieldAmount = Math.min(500, Math.max(0, existing.shieldAmount || target.shieldHp || 0) + shieldAmount);
        existing.duration = Math.max(existing.duration, duration);
        existing.remaining = Math.max(existing.remaining, duration);
        target.shieldHp = existing.shieldAmount;
      } else if (def.stackRule === 'refresh_stronger') {
        if (potency >= existing.potency) {
          existing.potency = potency;
          existing.duration = Math.max(existing.duration, duration);
          existing.remaining = Math.max(existing.remaining, duration);
          if (opts.sourceId) existing.sourceId = opts.sourceId;
        } else {
          existing.remaining = Math.max(existing.remaining, duration * 0.5);
        }
      } else {
        if (duration >= existing.remaining) {
          existing.duration = duration;
          existing.remaining = duration;
          existing.potency = Math.max(existing.potency, potency);
          if (opts.sourceId) existing.sourceId = opts.sourceId;
        }
      }
      this.syncLegacyEffectTimers(target);
      return existing;
    }

    const entry: ActiveEffectState = {
      id: def.id,
      duration,
      remaining: duration,
      potency,
      stacks: 1,
      tickTimer: def.tickInterval,
      tickInterval: def.tickInterval,
      sourceId: opts.sourceId ?? null,
      shieldAmount,
    };
    target.effects.push(entry);
    if (effectId === 'temporary_shield') {
      target.shieldHp = shieldAmount;
    }
    this.syncLegacyEffectTimers(target);
    return entry;
  }

  private removeEffect(target: ServerFighter | ServerMonster, effectId: StatusEffectId): void {
    for (let i = target.effects.length - 1; i >= 0; i -= 1) {
      if (target.effects[i].id === effectId) target.effects.splice(i, 1);
    }
    if (effectId === 'temporary_shield') target.shieldHp = 0;
    this.syncLegacyEffectTimers(target);
  }

  private absorbShieldDamage(target: ServerFighter | ServerMonster, rawDamage: number): { remainingDamage: number; absorbed: number } {
    if (rawDamage <= 0) return { remainingDamage: rawDamage, absorbed: 0 };
    const shield = this.getEffectEntry(target, 'temporary_shield');
    const avail = Math.max(0, shield ? shield.shieldAmount : target.shieldHp || 0);
    if (avail <= 0) return { remainingDamage: rawDamage, absorbed: 0 };
    const absorbed = Math.min(avail, rawDamage);
    const left = Math.max(0, avail - absorbed);
    target.shieldHp = left;
    if (shield) {
      shield.shieldAmount = left;
      if (shield.shieldAmount <= 0) this.removeEffect(target, 'temporary_shield');
    }
    return { remainingDamage: Math.max(0, rawDamage - absorbed), absorbed };
  }

  private clearAllEffects(target: ServerFighter | ServerMonster): void {
    target.effects = [];
    target.shieldHp = 0;
    target._appliedHitIds = {};
    this.syncLegacyEffectTimers(target);
  }

  private cleanseEffects(target: ServerFighter | ServerMonster): number {
    let count = 0;
    for (let i = target.effects.length - 1; i >= 0; i -= 1) {
      if (STATUS_EFFECT_DEFS[target.effects[i].id]?.isNegative) {
        target.effects.splice(i, 1);
        count += 1;
      }
    }
    this.syncLegacyEffectTimers(target);
    return count;
  }

  private getEffectModifiers(target: ServerFighter | ServerMonster) {
    const mods = {
      canMove: true,
      canBasicAttack: true,
      canUseAbilities: true,
      isFrozen: false,
      isStunned: false,
      isRooted: false,
      isSilenced: false,
      isBlind: false,
      isMarked: false,
      speedMultiplier: 1,
      outgoingDamageMultiplier: 1,
      incomingDamageMultiplier: 1,
      defenseMultiplier: 1,
      cooldownMultiplier: 1,
      blindMissChance: 0,
    };

    for (const ef of target.effects) {
      if (ef.remaining <= 0) continue;
      if (ef.id === 'freeze') {
        mods.isFrozen = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      } else if (ef.id === 'stun') {
        mods.isStunned = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      } else if (ef.id === 'root') {
        mods.isRooted = true;
        mods.canMove = false;
      } else if (ef.id === 'silence') {
        mods.isSilenced = true;
        mods.canUseAbilities = false;
      } else if (ef.id === 'blind') {
        mods.isBlind = true;
        mods.blindMissChance = Math.max(mods.blindMissChance, ef.potency || 0.35);
      } else if (ef.id === 'mark') {
        mods.isMarked = true;
        mods.incomingDamageMultiplier *= 1 + (ef.potency || 0.25);
      } else if (ef.id === 'speed_up') {
        mods.speedMultiplier *= 1 + (ef.potency || 0.25);
      } else if (ef.id === 'slow') {
        mods.speedMultiplier *= Math.max(0.15, 1 - (ef.potency || 0.35));
      } else if (ef.id === 'damage_up') {
        mods.outgoingDamageMultiplier *= 1 + (ef.potency || 0.3);
      } else if (ef.id === 'weaken') {
        mods.outgoingDamageMultiplier *= Math.max(0.25, 1 - (ef.potency || 0.3));
      } else if (ef.id === 'defense_up') {
        mods.incomingDamageMultiplier *= Math.max(0.2, 1 - (ef.potency || 0.3));
      } else if (ef.id === 'defense_break') {
        mods.defenseMultiplier *= Math.max(0, 1 - (ef.potency || 0.4));
      } else if (ef.id === 'cooldown_boost') {
        mods.cooldownMultiplier *= Math.max(0.25, 1 - (ef.potency || 0.3));
      }
    }

    if ('selfRootTimer' in target) {
      if (target.freezeTimer > 0) {
        mods.isFrozen = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      }
      if (target.stunTimer > 0) {
        mods.isStunned = true;
        mods.canMove = false;
        mods.canBasicAttack = false;
        mods.canUseAbilities = false;
      }
      if (target.rootSnareTimer > 0 || target.selfRootTimer > 0 || target.afterimageTimer > 0) {
        mods.isRooted = true;
        mods.canMove = false;
      }
      if (target.markedTimer > 0 && !mods.isMarked) {
        mods.isMarked = true;
        mods.incomingDamageMultiplier *= 1.25;
      }
    }

    if ('ccImmuneTimer' in target) {
      const isCcImmune = target.ccImmuneTimer > 0 || (target.heroId === 'rage' && target.rageForm >= 4);
      if (isCcImmune) {
        const selfLocked = target.selfRootTimer > 0 || target.afterimageTimer > 0;
        mods.isFrozen = false;
        mods.isStunned = false;
        if (!selfLocked) {
          mods.isRooted = false;
          mods.canMove = true;
        }
        mods.canBasicAttack = true;
        if (!mods.isSilenced) mods.canUseAbilities = true;
        mods.speedMultiplier = Math.max(1, mods.speedMultiplier);
      }
    }

    if (!mods.canMove) mods.speedMultiplier = 0;
    mods.speedMultiplier = Math.max(0, mods.speedMultiplier);
    mods.outgoingDamageMultiplier = Math.max(0.1, mods.outgoingDamageMultiplier);
    mods.incomingDamageMultiplier = Math.max(0.1, mods.incomingDamageMultiplier);
    mods.defenseMultiplier = Math.max(0, mods.defenseMultiplier);
    mods.cooldownMultiplier = Math.max(0.2, mods.cooldownMultiplier);
    return mods;
  }

  private updateEntityEffects(
    target: ServerFighter | ServerMonster,
    dt: number,
    callbacks: {
      onDotTick?: (ef: ActiveEffectState, dmg: number) => void;
      onHealTick?: (ef: ActiveEffectState, heal: number) => void;
    } = {},
  ): void {
    if ('freezeTimer' in target) {
      const bridges: [keyof ServerFighter, StatusEffectId, number][] = [
        ['freezeTimer', 'freeze', 0],
        ['stunTimer', 'stun', 0],
        ['rootSnareTimer', 'root', 0],
        ['markedTimer', 'mark', 0.25],
        ['chillTimer', 'slow', 0.32],
        ['speedBoostTimer', 'speed_up', 0.25],
        ['damageBuffTimer', 'damage_up', 0.2],
        ['regenAuraTimer', 'regeneration', 28],
      ];
      for (const [prop, eid, pot] of bridges) {
        const val = Number(target[prop] || 0);
        const cur = this.getEffectEntry(target, eid);
        if (val > 0 && (!cur || val > cur.remaining + 0.08)) {
          this.applyEffect(target, eid, { duration: val, potency: pot, bypassImmunity: true });
        }
      }
    }

    for (let i = target.effects.length - 1; i >= 0; i -= 1) {
      const ef = target.effects[i];
      ef.remaining -= dt;
      if (ef.remaining > 0 && (ef.id === 'poison' || ef.id === 'burn' || ef.id === 'bleed' || ef.id === 'regeneration')) {
        ef.tickTimer -= dt;
        while (ef.tickTimer <= 0 && ef.remaining > 0) {
          const interval = ef.tickInterval || 0.7;
          ef.tickTimer += interval;
          if (ef.id === 'regeneration') {
            const healAmt = Math.max(1, Math.round((ef.potency || 28) * interval));
            if (callbacks.onHealTick) callbacks.onHealTick(ef, healAmt);
          } else {
            const dotDmg = Math.max(1, Math.round((ef.potency || 10) * (ef.stacks || 1)));
            if (callbacks.onDotTick) callbacks.onDotTick(ef, dotDmg);
          }
        }
      }
      if (ef.remaining <= 0) {
        target.effects.splice(i, 1);
      }
    }
    if (Object.keys(target._appliedHitIds).length > 40) {
      target._appliedHitIds = {};
    }
    this.syncLegacyEffectTimers(target);
  }

  private getSpeed(f: ServerFighter): number {
    if (f.dodgeTimer > 0) return 850;
    const isRageCcImmune = f.heroId === 'rage' && f.rageForm >= 4;
    const mods = this.getEffectModifiers(f);
    if (!mods.canMove && !isRageCcImmune) return 0;
    if (f.evadeTimer > 0) return 390;
    const base = f.emperorForm ? 280 : BASE_SPEED;
    let spd = base + f.speedStacks * 10 + (f.combatStats?.speedBonus || 0);
    if (f.heroId === 'rage') {
      if (f.rageForm >= 5) spd *= 1.45;
      else if (f.rageForm >= 4) spd *= 1.35;
    }
    if (f.stealthTimer > 0) spd *= 1.28;
    if (f.regenAuraTimer > 0) spd *= 1.15;
    spd *= (isRageCcImmune ? Math.max(1, mods.speedMultiplier) : mods.speedMultiplier);
    return Math.max(0, spd);
  }

  private grantXp(f: ServerFighter, amount: number): void {
    if (!f.alive) return;
    f.xp += amount;
    while (f.xp >= f.xpToNext) {
      f.xp -= f.xpToNext;
      f.level += 1;
      f.skillPoints += 1;
      f.hp = Math.min(f.maxHp, f.hp + LEVEL_UP_HEAL);
      f.energy = f.maxEnergy;
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'ring', x: f.x, y: f.y, maxRadius: 72, color: '#facc15', life: 0.45 },
      });
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: f.x, y: f.y - 10, text: `LEVEL ${f.level}`, color: '#facc15' },
      });
      if (!f.isBot) {
        this.pendingEvents.push({ kind: 'sfx', payload: { targetId: f.id, sfx: 'levelup' } });
      }
    }
  }

  private applyStun(target: ServerFighter, duration: number, sourceId?: string): void {
    if (!target.alive) return;
    this.applyEffect(target, 'stun', { duration, sourceId: sourceId ?? null });
  }

  private applyKnockback(attacker: ServerFighter, target: ServerFighter, force: number): void {
    if (!target.alive || this.hasImmunity(target)) return;
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) {
      target.x += (dx / dist) * (force * 0.16);
      target.y += (dy / dist) * (force * 0.16);
      resolveEntityCollision(target);
    }
  }

  private applyPull(attacker: ServerFighter, target: ServerFighter | ServerMonster, force: number): void {
    if (!target.alive) return;
    if ('effects' in target && this.hasImmunity(target) && !(attacker.heroId === 'rage' && attacker.rageForm >= 5)) return;
    const dx = attacker.x - target.x;
    const dy = attacker.y - target.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const moveDist = Math.min(force, Math.max(0, dist - (attacker.radius + target.radius + 15)));
      target.x += (dx / dist) * moveDist;
      target.y += (dy / dist) * moveDist;
      target.x = Math.max(50, Math.min(ARENA_WIDTH - 50, target.x));
      target.y = Math.max(50, Math.min(ARENA_HEIGHT - 50, target.y));
      resolveEntityCollision(target);
    }
  }

  private onSuccessfulHit(attacker: ServerFighter, target: ServerFighter, isBasicAttack: boolean): void {
    if (attacker.id === target.id) return;
    if (attacker.heroId === 'sovereign' && isBasicAttack) {
      attacker.speedStacks = Math.min(3, attacker.speedStacks + 1);
      attacker.speedStackTimer = 2.0;
    }
    if (attacker.heroId === 'beta') {
      attacker.swordCharge = Math.min(100, attacker.swordCharge + 8);
      if (!attacker.emperorForm) {
        attacker.emperorMeter = Math.min(100, attacker.emperorMeter + 10);
        if (attacker.emperorMeter >= 100) {
          attacker.emperorForm = true;
          attacker.emperorAttackCount = 0;
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: attacker.x, y: attacker.y - 12, text: 'EMPEROR FORM', color: '#ff2244' },
          });
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'ring', x: attacker.x, y: attacker.y, maxRadius: 110, color: '#ff2244', life: 0.5 },
          });
        }
      }
    }
    if (attacker.heroId === 'jonathan') {
      attacker.hawkEyeHits += 1;
      if (attacker.hawkEyeHits >= 5) {
        attacker.hawkEyeHits = 0;
        const missing = Math.max(0, attacker.maxHp - attacker.hp);
        const heal = Math.round(missing * 0.25);
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'hawk_reticle', x: attacker.x, y: attacker.y, maxRadius: 38, color: '#facc15', life: 0.45 },
        });
        if (heal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: attacker.x, y: attacker.y - 12, text: `+${heal} HP`, color: '#22ff88' },
          });
        }
      }
    }
  }

  private applyDamage(
    attacker: ServerFighter | null,
    target: ServerFighter,
    rawDamage: number,
    abilityName: string,
    opts: {
      isBasicAttack?: boolean;
      ignoreDefense?: boolean;
      ignoreDodge?: boolean;
      ignoreBetaImmunity?: boolean;
      ignoreImmunity?: boolean;
      ignoreShield?: boolean;
      isDot?: boolean;
      dotColor?: string;
      isDivineExecution?: boolean;
    } = {},
  ): number {
    if (!target.alive || target.spawnShieldTimer > 0) return 0;

    if (attacker && attacker.heroId === 'rage' && attacker.rageForm >= 5) {
      opts.ignoreImmunity = true;
      opts.ignoreDodge = true;
      opts.ignoreBetaImmunity = true;
    }

    if (this.hasEffect(target, 'immunity') && !opts.ignoreImmunity) {
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: target.x, y: target.y, text: 'IMMUNE', color: '#c084fc' },
      });
      return 0;
    }

    if (target.dodgeTimer > 0 && !opts.ignoreDodge) {
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: target.x, y: target.y, text: 'DODGED', color: '#00e5ff' },
      });
      return 0;
    }

    if (target.unleashImmunityTimer > 0 && !opts.ignoreBetaImmunity) {
      const prevented = Math.max(1, Math.round(rawDamage));
      target.storedPreventedDamage += prevented;
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: target.x, y: target.y, text: `STORED +${prevented}`, color: '#facc15' },
      });
      return 0;
    }

    const attackerMods = attacker ? this.getEffectModifiers(attacker) : null;
    const targetMods = this.getEffectModifiers(target);

    if (!opts.isDot && attackerMods && attackerMods.isBlind && Math.random() < attackerMods.blindMissChance * 0.45) {
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: target.x, y: target.y, text: 'MISS', color: '#a855f7' },
      });
      return 0;
    }

    let incoming = rawDamage;
    if (attackerMods) {
      incoming *= attackerMods.outgoingDamageMultiplier;
    }
    if (attacker && attacker.combatStats?.executionerPct > 0 && target.hp / Math.max(1, target.maxHp) < 0.4) {
      incoming *= 1 + attacker.combatStats.executionerPct;
    }
    let bypassDef = Boolean(opts.ignoreDefense) || targetMods.isMarked;
    incoming *= targetMods.incomingDamageMultiplier;

    const baseDef = target.combatStats?.defense ?? BASE_DEFENSE;
    const targetDefense = Math.max(0, baseDef * targetMods.defenseMultiplier);
    const finalDmg = bypassDef ? Math.max(1, Math.round(incoming)) : Math.max(1, Math.round(incoming - targetDefense));

    let hpDmg = finalDmg;
    let absorbedShield = 0;
    if (target.shieldHp > 0 && !opts.ignoreShield) {
      const res = this.absorbShieldDamage(target, finalDmg);
      hpDmg = res.remainingDamage;
      absorbedShield = res.absorbed;
      if (absorbedShield > 0) {
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: target.x, y: target.y - 16, text: `SHD -${Math.round(absorbedShield)}`, color: '#38bdf8' },
        });
      }
    }

    const removed = Math.min(target.hp, hpDmg);
    target.hp -= hpDmg;
    target.hitFlashTimer = 0.12;

    if (attacker) {
      attacker.damageDealt += finalDmg;
      if (!opts.isDot) {
        this.onSuccessfulHit(attacker, target, Boolean(opts.isBasicAttack));
      }
      if (!opts.isDot && attacker.alive && attacker.combatStats?.lifestealPct > 0 && removed > 0) {
        const healAmt = Math.round(removed * attacker.combatStats.lifestealPct);
        if (healAmt > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
        }
      }
      if (!opts.isDot && attacker.alive && attacker.heroId === 'rage' && attacker.divineBlessingTimer > 0 && removed > 0) {
        const rageLs = 0.35 + (attacker.rageForm >= 3 ? 0.1 : attacker.rageForm >= 2 ? 0.05 : 0);
        const blessingHeal = Math.round(removed * rageLs);
        if (blessingHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + blessingHeal);
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: attacker.x, y: attacker.y - 12, text: `+${blessingHeal} HP`, color: '#22ff88' },
          });
        }
      }
    }

    if (hpDmg > 0) {
      this.pendingEvents.push({
        kind: 'text',
        payload: {
          x: target.x,
          y: target.y,
          text: `-${hpDmg}`,
          color: opts.dotColor || (attacker && !attacker.isBot ? '#facc15' : '#ff2e93'),
        },
      });
    }
    if (!opts.isDot && ((attacker && !attacker.isBot) || !target.isBot)) {
      this.pendingEvents.push({
        kind: 'sfx',
        payload: { targetId: attacker?.id || target.id, secondaryId: target.id, sfx: 'hit' },
      });
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths += 1;
      target.respawnTimer = RESPAWN_SECONDS;
      target.stunTimer = 0;
      target.freezeTimer = 0;
      target.rootSnareTimer = 0;
      target.stealthTimer = 0;
      target.markedTimer = 0;
      target.divineBlessingTimer = 0;
      target.divineExecutionCharging = null;
      target.rageForm = 1;
      target.rageFormTimer = 0;
      this.clearAllEffects(target);

      this.pendingEvents.push({
        kind: 'vfx',
        payload: {
          type: 'ring',
          x: target.x,
          y: target.y,
          maxRadius: 95,
          color: HERO_COLORS[target.heroId] || '#00e5ff',
          life: 0.45,
        },
      });
      if (!target.isBot) {
        this.pendingEvents.push({ kind: 'sfx', payload: { targetId: target.id, sfx: 'death' } });
      }
      if (opts.isDivineExecution && attacker && attacker.heroId === 'rage') {
        attacker.rageForm = Math.min(5, (attacker.rageForm || 1) + 1);
        attacker.rageFormTimer = 30.0;
        if (attacker.rageForm >= 4) {
          attacker.ccImmuneTimer = Math.max(attacker.ccImmuneTimer || 0, 0.5);
          attacker.stunTimer = 0;
          attacker.freezeTimer = 0;
          attacker.rootSnareTimer = 0;
          attacker.chillTimer = 0;
          this.removeEffect(attacker, 'stun');
          this.removeEffect(attacker, 'freeze');
          this.removeEffect(attacker, 'root');
          this.removeEffect(attacker, 'slow');
        }
        attacker.cooldowns.Q = 0;
        attacker.cooldowns.E = 0;
        attacker.cooldowns.R = 0;
        attacker.cooldowns.Space = 0;
        const missingHp = Math.max(0, attacker.maxHp - attacker.hp);
        const execHeal = Math.round(missingHp * 0.3);
        if (execHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + execHeal);
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: attacker.x, y: attacker.y - 20, text: `+${execHeal} HP (EXECUTION)`, color: '#22ff88' },
          });
        }
        const formNames = ['', 'WARRIOR', 'COMMANDER', 'HEROIC', 'LEGENDARY', 'IMMORTAL'];
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: attacker.x, y: attacker.y - 35, text: `BREAK THROUGH: ${formNames[attacker.rageForm]}!`, color: '#f59e0b' },
        });
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ring', x: attacker.x, y: attacker.y, maxRadius: 130, color: '#f59e0b', life: 0.6 },
        });
      }
      if (attacker && attacker.id !== target.id) {
        attacker.kills += 1;
        this.grantXp(attacker, KILL_XP);
        if (!attacker.isBot) {
          this.pendingEvents.push({ kind: 'sfx', payload: { targetId: attacker.id, sfx: 'kill' } });
          this.pendingEvents.push({
            kind: 'reward',
            payload: { targetId: attacker.id, coins: KILL_COINS, xp: KILL_XP },
          });
        }
        this.pendingEvents.push({
          kind: 'kill',
          payload: { killerName: attacker.name, victimName: target.name, abilityName },
        });
      }
    }
    return removed + absorbedShield;
  }

  private applyMinionDamage(minion: MinionState, rawDamage: number): void {
    if (!minion.alive) return;
    const dmg = Math.max(1, Math.round(rawDamage - 3));
    minion.hp -= dmg;
    minion.hitFlashTimer = 0.12;
    if (minion.hp <= 0) {
      minion.hp = 0;
      minion.alive = false;
      minion.respawnTimer = 6.0;
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'ring', x: minion.x, y: minion.y, maxRadius: 34, color: '#a855f7', life: 0.3 },
      });
    }
  }

  private countAliveMonsters(type: MonsterTypeId): number {
    let count = 0;
    for (const m of this.monsters) {
      if (m.type === type && m.alive) count += 1;
    }
    return count;
  }

  private spawnXpOrb(x: number, y: number, xp: number, sourceKey: string): void {
    if (this.spawnedOrbKeys[sourceKey]) return;
    this.spawnedOrbKeys[sourceKey] = true;
    this.xpOrbs.push({
      id: `orb_${this.nextEntityId++}`,
      x,
      y,
      radius: 13,
      xp,
      life: 60,
    });
  }

  private findSafeCampRespawn(m: ServerMonster): { x: number; y: number } {
    const isClear = (cx: number, cy: number) => {
      if (isPointBlocked(cx, cy, m.radius)) return false;
      for (const f of this.fighters) {
        if (f.alive && Math.hypot(f.x - cx, f.y - cy) < f.radius + m.radius + 40) return false;
      }
      return true;
    };
    if (isClear(m.campX, m.campY)) return { x: m.campX, y: m.campY };
    for (let a = 0; a < 8; a += 1) {
      const ang = (a / 8) * Math.PI * 2;
      const cx = m.campX + Math.cos(ang) * 58;
      const cy = m.campY + Math.sin(ang) * 58;
      if (isClear(cx, cy)) return { x: cx, y: cy };
    }
    return { x: m.campX, y: m.campY };
  }

  private applyMonsterDamage(
    m: ServerMonster,
    rawDamage: number,
    attacker: ServerFighter | null,
    opts: { isDot?: boolean; ignoreDefense?: boolean; ignoreImmunity?: boolean; ignoreShield?: boolean; dotColor?: string } = {},
  ): number {
    if (!m.alive) return 0;
    if (this.hasEffect(m, 'immunity') && !opts.ignoreImmunity) {
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: m.x, y: m.y - 6, text: 'IMMUNE', color: '#c084fc' },
      });
      return 0;
    }

    const attackerMods = attacker ? this.getEffectModifiers(attacker) : null;
    const targetMods = this.getEffectModifiers(m);

    if (!opts.isDot && attackerMods && attackerMods.isBlind && Math.random() < attackerMods.blindMissChance * 0.45) {
      this.pendingEvents.push({
        kind: 'text',
        payload: { x: m.x, y: m.y - 6, text: 'MISS', color: '#a855f7' },
      });
      return 0;
    }

    const buffMult = attackerMods ? attackerMods.outgoingDamageMultiplier : 1;
    const hunterMult = attacker ? 1 + (attacker.combatStats?.monsterDmgPct || 0) : 1;
    const bypassDef = Boolean(opts.ignoreDefense) || targetMods.isMarked;
    const effectiveDef = bypassDef ? 0 : Math.max(0, m.defense * targetMods.defenseMultiplier);
    const dmg = Math.max(1, Math.round(rawDamage * buffMult * hunterMult * targetMods.incomingDamageMultiplier - effectiveDef));

    let hpDmg = dmg;
    let absorbedShield = 0;
    if (m.shieldHp > 0 && !opts.ignoreShield) {
      const res = this.absorbShieldDamage(m, dmg);
      hpDmg = res.remainingDamage;
      absorbedShield = res.absorbed;
      if (absorbedShield > 0) {
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: m.x, y: m.y - 16, text: `SHD -${Math.round(absorbedShield)}`, color: '#38bdf8' },
        });
      }
    }

    const removed = Math.min(m.hp, hpDmg);
    m.hp -= hpDmg;
    m.hitFlashTimer = 0.14;

    if (attacker) {
      attacker.damageDealt += dmg;
      if (!opts.isDot && attacker.alive && attacker.heroId === 'rage' && attacker.divineBlessingTimer > 0 && removed > 0) {
        const rageLs = 0.35 + (attacker.rageForm >= 3 ? 0.1 : attacker.rageForm >= 2 ? 0.05 : 0);
        const blessingHeal = Math.round(removed * rageLs);
        if (blessingHeal > 0) {
          attacker.hp = Math.min(attacker.maxHp, attacker.hp + blessingHeal);
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: attacker.x, y: attacker.y - 12, text: `+${blessingHeal} HP`, color: '#22ff88' },
          });
        }
      }
      if (m.state === 'idle' && Math.hypot(attacker.x - m.campX, attacker.y - m.campY) <= m.leashRange) {
        m.state = 'chase';
        m.targetId = attacker.id;
      }
    }

    if (hpDmg > 0) {
      this.pendingEvents.push({
        kind: 'text',
        payload: {
          x: m.x,
          y: m.y - 6,
          text: `-${hpDmg}`,
          color: opts.dotColor || (attacker && !attacker.isBot ? '#facc15' : MONSTER_TYPES[m.type].color),
        },
      });
    }
    if (!opts.isDot && attacker && !attacker.isBot) {
      this.pendingEvents.push({
        kind: 'sfx',
        payload: { targetId: attacker.id, sfx: 'hit' },
      });
    }

    if (m.hp <= 0) {
      m.hp = 0;
      m.alive = false;
      m.deathCount += 1;
      m.deathX = m.x;
      m.deathY = m.y;
      m.deathAnimTimer = 0.55;
      m.respawnTimer = m.respawnSeconds;
      m.windupTimer = 0;
      m.pendingAttack = null;
      m.targetId = null;
      m.state = 'idle';
      this.clearAllEffects(m);

      // Create EXACTLY ONE ground XP orb; do NOT grant XP directly on monster death!
      this.spawnXpOrb(m.x, m.y, m.xpReward, `mon_${m.id}_${m.deathCount}`);
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'ring', x: m.x, y: m.y, maxRadius: m.radius * 2.4, color: MONSTER_TYPES[m.type].color, life: 0.45 },
      });
    }

    return removed + absorbedShield;
  }

  private applyChestDamage(rawDamage: number, attacker: ServerFighter | null): number {
    if (!this.chest.alive) return 0;
    const attackerMods = attacker ? this.getEffectModifiers(attacker) : null;
    const buffMult = attackerMods ? attackerMods.outgoingDamageMultiplier : 1;
    const hunterMult = attacker ? 1 + (attacker.combatStats?.monsterDmgPct || 0) : 1;
    const dmg = Math.max(1, Math.round(rawDamage * buffMult * hunterMult));
    const removed = Math.min(this.chest.hp, dmg);
    this.chest.hp -= dmg;
    this.chest.hitFlashTimer = 0.14;

    if (attacker) attacker.damageDealt += dmg;
    this.pendingEvents.push({
      kind: 'text',
      payload: { x: this.chest.x, y: this.chest.y - 10, text: `-${dmg}`, color: '#facc15' },
    });
    if (attacker && !attacker.isBot) {
      this.pendingEvents.push({ kind: 'sfx', payload: { targetId: attacker.id, sfx: 'hit' } });
    }

    if (this.chest.hp <= 0) {
      this.chest.hp = 0;
      this.chest.alive = false;
      this.chest.deathAnimTimer = 0.7;
      this.chest.respawnTimer = TREASURE_CHEST_CFG.respawnSeconds;

      if (attacker && attacker.alive) {
        const farmMult = 1 + (attacker.combatStats?.farmBonusPct || 0);
        const xpReward = Math.round(TREASURE_CHEST_CFG.xpReward * farmMult);
        const coinsReward = Math.round(TREASURE_CHEST_CFG.coinsReward * farmMult);
        this.grantXp(attacker, xpReward);
        const heal = Math.round(attacker.maxHp * TREASURE_CHEST_CFG.healPct);
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        if (attacker.heroId === 'sovereign' || attacker.heroId === 'glacius' || attacker.heroId === 'rage') {
          attacker.energy = attacker.maxEnergy;
        } else if (attacker.heroId === 'jonathan') {
          attacker.ammo = attacker.maxAmmo;
        }
        this.applyEffect(attacker, 'damage_up', {
          duration: TREASURE_CHEST_CFG.damageBuffSeconds,
          potency: TREASURE_CHEST_CFG.damageBuffPct,
          sourceId: attacker.id,
        });

        this.pendingEvents.push({
          kind: 'text',
          payload: { x: attacker.x, y: attacker.y - 18, text: `+${xpReward} XP · +20% DMG`, color: '#facc15' },
        });
        this.pendingEvents.push({
          kind: 'kill',
          payload: { killerName: attacker.name, victimName: 'Treasure Chest', abilityName: '+20% DMG' },
        });
        if (!attacker.isBot) {
          this.pendingEvents.push({ kind: 'sfx', payload: { targetId: attacker.id, sfx: 'levelup' } });
          this.pendingEvents.push({
            kind: 'reward',
            payload: { targetId: attacker.id, coins: coinsReward, xp: xpReward },
          });
        }
      }

      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'emperor_burst', x: this.chest.x, y: this.chest.y, maxRadius: 115, color: '#facc15', life: 0.6 },
      });
    }

    return removed;
  }

  private executeMonsterAttack(m: ServerMonster, mMods?: ReturnType<ArenaRoom['getEffectModifiers']>): void {
    const outMult = mMods ? mMods.outgoingDamageMultiplier : 1;
    const blindMiss = Boolean(mMods && mMods.isBlind && Math.random() < mMods.blindMissChance * 0.45);
    if (m.pendingAttack === 'shockwave') {
      m.shockwaveCooldown = 10;
      m.attackCooldown = Math.max(m.attackCooldown, 1.0);
      m.attackAnimTimer = 0.4;
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'crystal_pillar', x: m.x, y: m.y, maxRadius: 210, color: '#00e5ff', beam: true, life: 0.55 },
      });
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'ring', x: m.x, y: m.y, maxRadius: 210, color: '#38bdf8', life: 0.45 },
      });
      if (blindMiss) return;
      for (const f of this.fighters) {
        if (!f.alive) continue;
        if (Math.hypot(f.x - m.x, f.y - m.y) <= 210 + f.radius) {
          this.applyDamage(null, f, 40 * outMult, 'Crystal Shockwave');
        }
      }
      return;
    }

    if (m.pendingAttack === 'slam') {
      m.slamCooldown = 6;
      m.attackCooldown = Math.max(m.attackCooldown, 1.0);
      m.attackAnimTimer = 0.35;
      this.pendingEvents.push({
        kind: 'vfx',
        payload: { type: 'crystal_pillar', x: m.x, y: m.y, maxRadius: 150, color: '#00e5ff', beam: false, life: 0.45 },
      });
      if (blindMiss) return;
      for (const fs of this.fighters) {
        if (!fs.alive) continue;
        if (Math.hypot(fs.x - m.x, fs.y - m.y) <= 150 + fs.radius) {
          this.applyDamage(null, fs, 30 * outMult, 'Crystal Slam');
        }
      }
      return;
    }

    m.attackCooldown = m.attackInterval;
    m.attackAnimTimer = 0.32;
    this.pendingEvents.push({
      kind: 'vfx',
      payload: {
        type: 'arc',
        x: m.x,
        y: m.y,
        angle: m.angle,
        arc: 1.65,
        radius: m.attackRange + 14,
        color: m.type === 'rift_brute' ? '#ec4899' : MONSTER_TYPES[m.type].color,
        life: 0.24,
      },
    });
    if (blindMiss) {
      this.pendingEvents.push({ kind: 'text', payload: { x: m.x, y: m.y - 12, text: 'MISS', color: '#a855f7' } });
      return;
    }
    for (const target of this.fighters) {
      if (!target.alive) continue;
      if (Math.hypot(target.x - m.x, target.y - m.y) <= m.attackRange + target.radius + 8) {
        const angTo = Math.atan2(target.y - m.y, target.x - m.x);
        const diff = Math.atan2(Math.sin(angTo - m.angle), Math.cos(angTo - m.angle));
        if (Math.abs(diff) <= 1.05) {
          this.applyDamage(null, target, m.damage * outMult, m.name);
        }
      }
    }
  }

  private updateMonstersAndChest(dt: number): void {
    if (this.chest.hitFlashTimer > 0) this.chest.hitFlashTimer = Math.max(0, this.chest.hitFlashTimer - dt);
    if (this.chest.deathAnimTimer > 0) this.chest.deathAnimTimer = Math.max(0, this.chest.deathAnimTimer - dt);
    if (!this.chest.alive) {
      this.chest.respawnTimer -= dt;
      if (this.chest.respawnTimer <= 0) {
        this.chest.alive = true;
        this.chest.hp = this.chest.maxHp;
        this.chest.respawnTimer = 0;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ring', x: this.chest.x, y: this.chest.y, maxRadius: 72, color: '#facc15', life: 0.45 },
        });
      }
    }

    for (let o = this.xpOrbs.length - 1; o >= 0; o -= 1) {
      const orb = this.xpOrbs[o];
      orb.life -= dt;
      if (orb.life <= 0) {
        this.xpOrbs.splice(o, 1);
        continue;
      }
      let collector: ServerFighter | null = null;
      for (const f of this.fighters) {
        if (!f.alive) continue;
        if (Math.hypot(f.x - orb.x, f.y - orb.y) <= f.radius + orb.radius + 14) {
          collector = f;
          break;
        }
      }
      if (collector) {
        const farmMult = 1 + (collector.combatStats?.farmBonusPct || 0);
        const reward = Math.round(orb.xp * farmMult);
        this.xpOrbs.splice(o, 1);
        this.grantXp(collector, reward);
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: collector.x, y: collector.y - 14, text: `+${reward} XP`, color: '#38bdf8' },
        });
        if (!collector.isBot) {
          this.pendingEvents.push({ kind: 'sfx', payload: { targetId: collector.id, sfx: 'ui' } });
        }
      }
    }

    for (const m of this.monsters) {
      if (m.deathAnimTimer > 0) m.deathAnimTimer = Math.max(0, m.deathAnimTimer - dt);
      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          const def = MONSTER_TYPES[m.type];
          if (this.countAliveMonsters(m.type) < def.maxAlive) {
            const sp = this.findSafeCampRespawn(m);
            m.x = sp.x;
            m.y = sp.y;
            m.hp = m.maxHp;
            m.alive = true;
            m.state = 'idle';
            m.targetId = null;
            m.windupTimer = 0;
            m.pendingAttack = null;
            m.attackCooldown = 0;
            m.slamCooldown = 0;
            m.shockwaveCooldown = 0;
            this.clearAllEffects(m);
            this.pendingEvents.push({
              kind: 'vfx',
              payload: { type: 'ring', x: m.x, y: m.y, maxRadius: m.radius * 2, color: def.color, life: 0.4 },
            });
          } else {
            m.respawnTimer = 2.0;
          }
        }
        continue;
      }

      this.updateEntityEffects(m, dt, {
        onDotTick: (ef, dotDmg) => {
          const dotAttacker = ef.sourceId ? this.fighters.find((f) => f.id === ef.sourceId) || null : null;
          const dotColor = ef.id === 'poison' ? '#22ff88' : ef.id === 'burn' ? '#f97316' : '#ef4444';
          this.applyMonsterDamage(m, dotDmg, dotAttacker, {
            isDot: true,
            ignoreDefense: ef.id === 'poison' || ef.id === 'bleed',
            dotColor,
          });
        },
        onHealTick: (_ef, healAmt) => {
          if (!m.alive || healAmt <= 0) return;
          const before = m.hp;
          m.hp = Math.min(m.maxHp, m.hp + healAmt);
          const gained = Math.round(m.hp - before);
          if (gained > 0) {
            this.pendingEvents.push({ kind: 'text', payload: { x: m.x, y: m.y - 16, text: `+${gained}`, color: '#22ff88' } });
          }
        },
      });
      if (!m.alive) continue;

      const mMods = this.getEffectModifiers(m);

      if (m.hitFlashTimer > 0) m.hitFlashTimer = Math.max(0, m.hitFlashTimer - dt);
      if (m.attackAnimTimer > 0) m.attackAnimTimer = Math.max(0, m.attackAnimTimer - dt);
      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - dt);
      if (m.slamCooldown > 0) m.slamCooldown = Math.max(0, m.slamCooldown - dt);
      if (m.shockwaveCooldown > 0) m.shockwaveCooldown = Math.max(0, m.shockwaveCooldown - dt);

      if (mMods.isFrozen || mMods.isStunned) continue;
      const moveSpeed = mMods.canMove ? Math.max(0, m.speed * mMods.speedMultiplier) : 0;

      if (m.state === 'return') {
        m.targetId = null;
        m.windupTimer = 0;
        m.pendingAttack = null;
        const rdx = m.campX - m.x;
        const rdy = m.campY - m.y;
        const rdist = Math.hypot(rdx, rdy);
        if (rdist <= 12) {
          m.x = m.campX;
          m.y = m.campY;
          m.state = 'idle';
          m.attackCooldown = 0;
        } else if (moveSpeed > 0) {
          m.angle = Math.atan2(rdy, rdx);
          m.movePhase += dt * 7;
          const stepDist = Math.min(rdist, moveSpeed * 1.25 * dt);
          m.x += (rdx / rdist) * stepDist;
          m.y += (rdy / rdist) * stepDist;
          resolveEntityCollision(m);
        }
        continue;
      }

      if (m.state === 'idle') {
        m.movePhase += dt * 2.5;
        if (m.hp < m.maxHp) {
          m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
        }
        let nearest: ServerFighter | null = null;
        let nearestDist = m.detectionRange;
        for (const cand of this.fighters) {
          if (!cand.alive || cand.spawnShieldTimer > 0) continue;
          const dc = Math.hypot(cand.x - m.x, cand.y - m.y);
          if (dc <= nearestDist) {
            nearestDist = dc;
            nearest = cand;
          }
        }
        if (nearest) {
          m.state = 'chase';
          m.targetId = nearest.id;
        }
        continue;
      }

      const target = this.fighters.find((f) => f.id === m.targetId) || null;
      const distFromCamp = Math.hypot(m.x - m.campX, m.y - m.campY);
      const targetDistFromCamp = target ? Math.hypot(target.x - m.campX, target.y - m.campY) : Infinity;

      if (
        !target ||
        !target.alive ||
        target.spawnShieldTimer > 0 ||
        distFromCamp > m.leashRange ||
        targetDistFromCamp > m.leashRange
      ) {
        m.state = 'return';
        m.targetId = null;
        m.windupTimer = 0;
        m.pendingAttack = null;
        continue;
      }

      if (m.windupTimer > 0) {
        m.windupTimer -= dt;
        if (m.windupTimer <= 0) {
          m.windupTimer = 0;
          this.executeMonsterAttack(m, mMods);
          m.pendingAttack = null;
        }
        continue;
      }

      const dx = target.x - m.x;
      const dy = target.y - m.y;
      const distToTarget = Math.hypot(dx, dy);
      m.angle = Math.atan2(dy, dx);

      const canUseSkills = mMods.canUseAbilities;
      if (m.type === 'ancient_guardian') {
        if (canUseSkills && m.shockwaveCooldown <= 0 && distToTarget <= 210) {
          m.pendingAttack = 'shockwave';
          m.windupMax = 1.2;
          m.windupTimer = 1.2;
          m.telegraphRadius = 210;
          continue;
        }
        if (canUseSkills && m.slamCooldown <= 0 && distToTarget <= 150) {
          m.pendingAttack = 'slam';
          m.windupMax = 0.8;
          m.windupTimer = 0.8;
          m.telegraphRadius = 150;
          continue;
        }
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.pendingAttack = 'melee';
          m.windupMax = 0.32;
          m.windupTimer = 0.32;
          m.telegraphRadius = m.attackRange;
          m.telegraphAngle = m.angle;
          continue;
        }
      } else if (m.type === 'rift_brute') {
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.pendingAttack = 'melee';
          m.windupMax = 0.45;
          m.windupTimer = 0.45;
          m.telegraphRadius = m.attackRange + 14;
          m.telegraphAngle = m.angle;
          continue;
        }
      } else {
        if (m.attackCooldown <= 0 && distToTarget <= m.attackRange) {
          m.attackCooldown = m.attackInterval;
          m.attackAnimTimer = 0.28;
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'arc', x: m.x, y: m.y, angle: m.angle, arc: 1.4, radius: m.attackRange + 8, color: '#22ff88', life: 0.18 },
          });
          if (!(mMods.isBlind && Math.random() < mMods.blindMissChance * 0.45)) {
            this.applyDamage(null, target, m.damage * mMods.outgoingDamageMultiplier, m.name);
          } else {
            this.pendingEvents.push({ kind: 'text', payload: { x: m.x, y: m.y - 12, text: 'MISS', color: '#a855f7' } });
          }
          continue;
        }
      }

      if (distToTarget > m.attackRange * 0.78 && moveSpeed > 0) {
        m.movePhase += dt * 7;
        m.x += (dx / distToTarget) * moveSpeed * dt;
        m.y += (dy / distToTarget) * moveSpeed * dt;
        resolveEntityCollision(m);
      }
    }
  }

  public castAbility(id: string, slot: string, angle?: number): boolean {
    if (this.matchOver) return false;
    const fighter = this.fighters.find((f) => f.id === id);
    if (!fighter || !fighter.alive) return false;
    const abilities = HERO_ABILITIES[fighter.heroId];
    const ab = abilities?.[slot];
    if (!ab) return false;

    const mods = this.getEffectModifiers(fighter);
    if (fighter.heroId === 'xeno' && fighter.selfRootTimer > 0) return false;
    const canBypassStun = fighter.heroId === 'jonathan' && slot === 'Space';
    if (mods.isFrozen || (mods.isStunned && !canBypassStun)) return false;
    if (mods.isSilenced && slot !== 'attack') return false;
    if (fighter.level < ab.unlockLevel) return false;
    if ((fighter.cooldowns[slot] || 0) > 0) return false;

    if (fighter.heroId === 'sovereign' || fighter.heroId === 'glacius' || fighter.heroId === 'rage') {
      if (fighter.energy < ab.cost) return false;
    } else if (fighter.heroId === 'phantom') {
      if (fighter.shadowEnergy < ab.cost) return false;
    } else if (fighter.heroId === 'volt') {
      if (fighter.electricCharge < ab.cost) return false;
    } else if (fighter.heroId === 'dreadroot') {
      if (fighter.natureEnergy < ab.cost) return false;
    }
    if (fighter.heroId === 'jonathan') {
      if (slot === 'attack' && fighter.ammo <= 0) return false;
      if (slot === 'Q' && (fighter.ammo <= 0 || fighter.rapidDrawCharging > 0 || fighter.rapidDrawBurstLeft > 0)) {
        return false;
      }
    }

    let castAngle = typeof angle === 'number' && Number.isFinite(angle) ? angle : fighter.angle;
    fighter.angle = castAngle;
    if (mods.isBlind) {
      castAngle += (Math.random() - 0.5) * 0.65;
    }

    if (fighter.heroId === 'sovereign' || fighter.heroId === 'glacius' || fighter.heroId === 'rage') {
      fighter.energy -= ab.cost;
    } else if (fighter.heroId === 'phantom') {
      fighter.shadowEnergy = Math.max(0, fighter.shadowEnergy - ab.cost);
    } else if (fighter.heroId === 'volt') {
      fighter.electricCharge = Math.max(0, fighter.electricCharge - ab.cost);
    } else if (fighter.heroId === 'dreadroot') {
      fighter.natureEnergy = Math.max(0, fighter.natureEnergy - ab.cost);
    }

    const rank = fighter.skillRanks[slot] || 1;
    const dmgMult = fighter.heroId === 'sovereign' && ab.maxRank > 1 ? 1 + 0.2 * (rank - 1) : 1;
    const cdMult = fighter.heroId === 'sovereign' && ab.maxRank > 1 ? 1 - 0.1 * (rank - 1) : 1;
    const atkStatMult = fighter.combatStats?.attackMult || 1;
    const cdrStatMult = slot === 'attack' ? 1 : Math.max(0.5, 1 - (fighter.combatStats?.cdrPct || 0));
    const effectCdMult = slot === 'attack' ? 1 : mods.cooldownMultiplier;

    let actualCd = Math.max(0.05, ab.cooldown * cdMult * cdrStatMult * effectCdMult);
    if (slot === 'attack' && fighter.heroId === 'beta') {
      actualCd = fighter.emperorForm || fighter.swordCharge >= 100 ? 0.35 : 0.7;
    }
    fighter.cooldowns[slot] = actualCd;

    if (!fighter.isBot) {
      this.pendingEvents.push({
        kind: 'sfx',
        payload: { targetId: fighter.id, sfx: slot === 'attack' ? 'attack' : slot === 'Space' ? 'special' : 'skill' },
      });
    }

    const heroColor = HERO_COLORS[fighter.heroId] || '#00e5ff';

    if (fighter.heroId === 'sovereign') {
      if (slot === 'attack') {
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, ab.damage! * atkStatMult, ab.name, { isBasicAttack: true });
      } else if (slot === 'Q') {
        this.performDash(fighter, castAngle, ab.distance!, ab.radius!, ab.damage! * dmgMult * atkStatMult, ab.name);
      } else if (slot === 'E') {
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'whirlwind', x: fighter.x, y: fighter.y, maxRadius: ab.radius!, color: heroColor, life: 0.36 },
        });
        this.performNova(fighter, ab.radius!, ab.damage! * dmgMult * atkStatMult, 0, ab.name);
      } else if (slot === 'F') {
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'sword_storm', x: fighter.x, y: fighter.y, maxRadius: ab.radius!, color: heroColor, life: 0.55 },
        });
        this.performNova(fighter, ab.radius!, ab.damage! * dmgMult * atkStatMult, 0, ab.name);
      } else if (slot === 'R') {
        this.pendingEvents.push({
          kind: 'vfx',
          payload: {
            type: 'crystal_pillar',
            x: fighter.x + Math.cos(castAngle) * (ab.range! * 0.55),
            y: fighter.y + Math.sin(castAngle) * (ab.range! * 0.55),
            maxRadius: 68,
            color: heroColor,
            beam: false,
            life: 0.42,
          },
        });
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, ab.damage! * dmgMult * atkStatMult, ab.name, {
          stun: ab.stun,
          knockback: ab.knockback,
        });
      } else if (slot === 'Space') {
        this.pendingEvents.push({
          kind: 'vfx',
          payload: {
            type: 'crystal_pillar',
            x: fighter.x + Math.cos(castAngle) * (ab.range! * 0.5),
            y: fighter.y + Math.sin(castAngle) * (ab.range! * 0.5),
            maxRadius: 96,
            color: heroColor,
            beam: true,
            life: 0.52,
          },
        });
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, ab.damage! * dmgMult * atkStatMult, ab.name, {
          knockback: ab.knockback,
        });
      }
      return true;
    }

    if (fighter.heroId === 'beta') {
      const basicDmg = (fighter.swordCharge >= 100 ? 35 : 25) * atkStatMult;
      if (slot === 'attack') {
        if (fighter.emperorForm) {
          fighter.emperorAttackCount += 1;
          if (fighter.emperorAttackCount % 4 === 0) {
            for (let h = 0; h < 5; h += 1) {
              this.delayedTasks.push({
                delay: h * 0.06,
                fn: () => {
                  if (fighter.alive) {
                    this.performArc(fighter, castAngle, ab.range!, ab.arc!, basicDmg, 'Emperor Flurry', { isBasicAttack: true });
                  }
                },
              });
            }
          } else {
            this.performArc(fighter, castAngle, ab.range!, ab.arc!, basicDmg, ab.name, { isBasicAttack: true });
          }
        } else {
          this.performArc(fighter, castAngle, ab.range!, ab.arc!, basicDmg, ab.name, { isBasicAttack: true });
        }
      } else if (slot === 'Q') {
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, (fighter.emperorForm ? ab.emperorDamage! : ab.damage!) * atkStatMult, ab.name);
      } else if (slot === 'E') {
        if (!fighter.emperorForm) {
          this.monochromeTimer = 0.42;
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'dash_trail', x: fighter.x, y: fighter.y, angle: castAngle, length: ab.range! * 0.85, color: '#ff2244', life: 0.34 },
          });
          this.performArc(fighter, castAngle, ab.range!, ab.arc!, ab.damage! * atkStatMult, 'Unleash');
        } else {
          fighter.unleashImmunityTimer = 10.0;
          fighter.storedPreventedDamage = 0;
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'emperor_burst', x: fighter.x, y: fighter.y, maxRadius: 96, color: '#ff2244', life: 0.55 },
          });
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: fighter.x, y: fighter.y - 12, text: 'DAMAGE IMMUNE 10s', color: '#facc15' },
          });
        }
      } else if (slot === 'R') {
        fighter.afterimageTimer = 0.85;
        const dmg = (fighter.emperorForm ? ab.emperorDamage! : ab.damage!) * atkStatMult;
        for (let s = 0; s < 5; s += 1) {
          this.delayedTasks.push({
            delay: s * 0.16,
            fn: () => {
              if (!fighter.alive) return;
              this.pendingEvents.push({
                kind: 'vfx',
                payload: { type: 'whirlwind', x: fighter.x, y: fighter.y, maxRadius: ab.radius! * 0.72, angleOffset: s * 1.1, color: '#ff2244', life: 0.24 },
              });
              this.performNova(fighter, ab.radius!, dmg, 0, 'After Attack');
            },
          });
        }
      }
      return true;
    }

    if (fighter.heroId === 'xeno') {
      if (slot === 'attack') {
        const cmdX = fighter.x + Math.cos(castAngle) * 180;
        const cmdY = fighter.y + Math.sin(castAngle) * 180;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'hawk_reticle', x: cmdX, y: cmdY, maxRadius: 34, color: '#a855f7', life: 0.3 },
        });
        for (const m of fighter.minions) {
          if (m.alive) m.commandTarget = { x: cmdX, y: cmdY, timer: 1.4 };
        }
      } else if (slot === 'Q') {
        fighter.selfRootTimer = 0.7;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'crystal_pillar', x: fighter.x, y: fighter.y, maxRadius: 82, color: '#a855f7', beam: false, life: 0.45 },
        });
        for (const m of fighter.minions) {
          if (m.alive) m.buffTimer = 1.8;
        }
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: fighter.x, y: fighter.y - 12, text: 'UNDEAD CHARGED', color: '#a855f7' },
        });
      } else if (slot === 'E') {
        let best: ServerFighter | null = null;
        let bestD = 320;
        for (const cand of this.fighters) {
          if (cand.id === fighter.id || !cand.alive) continue;
          const d = Math.hypot(cand.x - fighter.x, cand.y - fighter.y);
          if (d <= bestD) {
            bestD = d;
            best = cand;
          }
        }
        let bestMon: ServerMonster | null = null;
        if (!best) {
          for (const mon of this.monsters) {
            if (!mon.alive) continue;
            const dm = Math.hypot(mon.x - fighter.x, mon.y - fighter.y);
            if (dm <= bestD) {
              bestD = dm;
              bestMon = mon;
            }
          }
        }
        const tetherTarget = best || bestMon;
        if (tetherTarget) {
          this.soulEaters.push({
            ownerId: fighter.id,
            targetId: tetherTarget.id,
            isMonsterTarget: Boolean(!best && bestMon),
            life: 3.0,
            tickClock: 0,
          });
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'whirlwind', x: tetherTarget.x, y: tetherTarget.y, maxRadius: 56, color: '#a855f7', life: 0.4 },
          });
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: fighter.x, y: fighter.y - 12, text: 'SOUL EATER', color: '#c084fc' },
          });
        } else {
          fighter.cooldowns.E = 0.5;
        }
      } else if (slot === 'Space') {
        fighter.selfRootTimer = 1.8;
        fighter.soulStealChannelTimer = 1.8;
        for (const t of this.fighters) {
          if (t.id === fighter.id || !t.alive) continue;
          if (Math.hypot(t.x - fighter.x, t.y - fighter.y) <= 300) {
            this.applyStun(t, 1.8);
          }
        }
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'magic_circle', x: fighter.x, y: fighter.y, maxRadius: 300, color: '#a855f7', life: 1.8 },
        });
      }
      return true;
    }

    if (fighter.heroId === 'jonathan') {
      if (slot === 'attack') {
        fighter.ammo -= 1;
        this.spawnProjectile(fighter, castAngle, { speed: 1100, life: 1.1, radius: 6, damage: 28 * atkStatMult, name: 'Revolver Shot', isBasicAttack: true });
      } else if (slot === 'Q') {
        fighter.rapidDrawCharging = 0.8;
        fighter.rapidDrawQueued = true;
        fighter.rapidDrawAngle = castAngle;
      } else if (slot === 'E') {
        fighter.dodgeTimer = 0.3;
        fighter.dodgeAngle = castAngle;
        fighter.ammo = fighter.maxAmmo;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'dash_trail', x: fighter.x, y: fighter.y, angle: castAngle, length: 145, color: '#facc15', life: 0.3 },
        });
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: fighter.x, y: fighter.y - 12, text: 'RELOAD 12/12', color: '#facc15' },
        });
      } else if (slot === 'R') {
        fighter.evadeTimer = 4.0;
        fighter.ccImmuneTimer = 4.0;
        fighter.stunTimer = 0;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 68, color: '#facc15', life: 0.4 },
        });
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: fighter.x, y: fighter.y - 12, text: 'EVADE CC-IMMUNE', color: '#facc15' },
        });
      } else if (slot === 'F') {
        this.spawnProjectile(fighter, castAngle, { speed: 1100, life: 1.1, radius: 8, damage: 80 * atkStatMult, pierce: true, appliesMark: true, name: 'Penetration Bullet' });
      } else if (slot === 'T') {
        this.spawnProjectile(fighter, castAngle, { speed: 650, life: 0.45, radius: 12, damage: 0, isNetProjectile: true, name: 'Net Trap' });
      } else if (slot === 'Space') {
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'emperor_burst', x: fighter.x + Math.cos(castAngle) * 18, y: fighter.y + Math.sin(castAngle) * 18, maxRadius: 56, color: '#facc15', life: 0.3 },
        });
        this.spawnProjectile(fighter, castAngle, {
          speed: 1100,
          life: 1.1,
          radius: 12,
          damage: 180 * atkStatMult,
          pierce: true,
          isLastBullet: true,
          ignoreDefense: true,
          ignoreDodge: true,
          ignoreBetaImmunity: true,
          name: 'The Last Bullet',
        });
      }
      return true;
    }

    if (fighter.heroId === 'phantom') {
      const wasStealthed = fighter.stealthTimer > 0;
      if (slot !== 'E' && wasStealthed) fighter.stealthTimer = 0;

      if (slot === 'attack') {
        const sDmg = ab.damage! * (wasStealthed ? 1.5 : 1) * atkStatMult;
        fighter.shadowEnergy = Math.min(fighter.maxShadowEnergy, fighter.shadowEnergy + 15);
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, sDmg, ab.name, { isBasicAttack: true });
        if (wasStealthed) {
          this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 14, text: 'AMBUSH!', color: '#c084fc' } });
        }
      } else if (slot === 'Q') {
        const qDmg = (ab.damage! + (wasStealthed ? 25 : 0)) * atkStatMult;
        this.performDash(fighter, castAngle, ab.distance!, ab.radius!, qDmg, ab.name);
      } else if (slot === 'E') {
        fighter.stealthTimer = 3.5;
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#9333ea', life: 0.36 } });
        this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 12, text: 'INVISIBLE', color: '#c084fc' } });
      } else if (slot === 'R') {
        const owned = this.shadowClones.filter((c) => c.ownerId === fighter.id).length;
        if (owned >= 2) {
          const idx = this.shadowClones.findIndex((c) => c.ownerId === fighter.id);
          if (idx >= 0) this.shadowClones.splice(idx, 1);
        }
        const cx = Math.max(60, Math.min(ARENA_WIDTH - 60, fighter.x + Math.cos(castAngle) * 44));
        const cy = Math.max(60, Math.min(ARENA_HEIGHT - 60, fighter.y + Math.sin(castAngle) * 44));
        this.shadowClones.push({
          id: `clone_${this.nextEntityId++}`,
          ownerId: fighter.id,
          x: cx,
          y: cy,
          angle: castAngle,
          radius: 19,
          hp: 120,
          maxHp: 120,
          damage: 18 * atkStatMult,
          explosionDamage: ab.damage! * atkStatMult,
          life: 5.5,
          attackCd: 0.2,
          hitFlashTimer: 0,
        });
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: cx, y: cy, maxRadius: 48, color: '#9333ea', life: 0.32 } });
      } else if (slot === 'Space') {
        const exRange = ab.range || 250;
        const exArc = ab.arc || 1.3;
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'emperor_burst', x: fighter.x + Math.cos(castAngle) * 90, y: fighter.y + Math.sin(castAngle) * 90, maxRadius: 110, color: '#9333ea', life: 0.44 },
        });
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'arc', x: fighter.x, y: fighter.y, angle: castAngle, arc: exArc, radius: exRange, color: '#c084fc', life: 0.28 },
        });
        for (const t of this.fighters) {
          if (t.id === fighter.id || !t.alive) continue;
          const edx = t.x - fighter.x;
          const edy = t.y - fighter.y;
          if (Math.hypot(edx, edy) <= exRange + t.radius) {
            const eDiff = Math.atan2(Math.sin(Math.atan2(edy, edx) - castAngle), Math.cos(Math.atan2(edy, edx) - castAngle));
            if (Math.abs(eDiff) <= exArc * 0.6) {
              const isExec = t.hp / Math.max(1, t.maxHp) < 0.45;
              this.applyDamage(fighter, t, ab.damage! * (isExec ? 1.4 : 1) * atkStatMult, ab.name);
              if (isExec) this.pendingEvents.push({ kind: 'text', payload: { x: t.x, y: t.y - 16, text: 'EXECUTE!', color: '#e879f9' } });
            }
          }
        }
        for (const mon of this.monsters) {
          if (mon.alive && Math.hypot(mon.x - fighter.x, mon.y - fighter.y) <= exRange + mon.radius) {
            this.applyMonsterDamage(mon, ab.damage! * atkStatMult, fighter);
          }
        }
        if (this.chest.alive && Math.hypot(this.chest.x - fighter.x, this.chest.y - fighter.y) <= exRange + this.chest.radius) {
          this.applyChestDamage(ab.damage! * atkStatMult, fighter);
        }
      }
      return true;
    }

    if (fighter.heroId === 'volt') {
      if (slot === 'attack') {
        fighter.electricCharge = Math.min(fighter.maxElectricCharge, fighter.electricCharge + 15);
        this.spawnProjectile(fighter, castAngle, { speed: 1060, life: 0.9, radius: 6, damage: ab.damage! * atkStatMult, name: ab.name, isBasicAttack: true });
      } else if (slot === 'Q') {
        let primaryF: ServerFighter | null = null;
        let primaryM: ServerMonster | null = null;
        let bestD = ab.range || 310;
        for (const cand of this.fighters) {
          if (cand.id === fighter.id || !cand.alive) continue;
          const d = Math.hypot(cand.x - fighter.x, cand.y - fighter.y);
          if (d <= bestD) { bestD = d; primaryF = cand; }
        }
        if (!primaryF) {
          for (const mon of this.monsters) {
            if (!mon.alive) continue;
            const d = Math.hypot(mon.x - fighter.x, mon.y - fighter.y);
            if (d <= bestD) { bestD = d; primaryM = mon; }
          }
        }
        if (primaryF || primaryM) {
          let chainX = fighter.x;
          let chainY = fighter.y;
          const hitChain: Record<string, boolean> = {};
          const mults = [1.0, 0.75, 0.58];
          let curF: ServerFighter | null = primaryF;
          let curM: ServerMonster | null = primaryM;
          for (let hop = 0; hop < 3 && (curF || curM); hop += 1) {
            const cur = curF || curM!;
            hitChain[cur.id] = true;
            this.pendingEvents.push({
              kind: 'vfx',
              payload: { type: 'lightning_chain', x: chainX, y: chainY, tx: cur.x, ty: cur.y, color: '#fde047', life: 0.24 },
            });
            const hopDmg = ab.damage! * mults[hop] * atkStatMult;
            if (curF) this.applyDamage(fighter, curF, hopDmg, ab.name);
            else if (curM) this.applyMonsterDamage(curM, hopDmg, fighter);
            chainX = cur.x;
            chainY = cur.y;
            curF = null;
            curM = null;
            let bDist = 210;
            for (const c2 of this.fighters) {
              if (c2.id === fighter.id || !c2.alive || hitChain[c2.id]) continue;
              const d2 = Math.hypot(c2.x - chainX, c2.y - chainY);
              if (d2 <= bDist) { bDist = d2; curF = c2; }
            }
            if (!curF) {
              for (const m2 of this.monsters) {
                if (!m2.alive || hitChain[m2.id]) continue;
                const d2 = Math.hypot(m2.x - chainX, m2.y - chainY);
                if (d2 <= bDist) { bDist = d2; curM = m2; }
              }
            }
          }
        } else {
          fighter.cooldowns.Q = 0.6;
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'lightning_chain', x: fighter.x, y: fighter.y, tx: fighter.x + Math.cos(castAngle) * 180, ty: fighter.y + Math.sin(castAngle) * 180, color: '#fde047', life: 0.2 },
          });
        }
      } else if (slot === 'E') {
        this.performDash(fighter, castAngle, ab.distance!, ab.radius!, ab.damage! * atkStatMult, ab.name);
        this.applyEffect(fighter, 'speed_up', { duration: 1.5, potency: 0.25, sourceId: fighter.id });
        this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 12, text: 'THUNDER SURGE', color: '#fde047' } });
      } else if (slot === 'R') {
        const tx = Math.max(70, Math.min(ARENA_WIDTH - 70, fighter.x + Math.cos(castAngle) * 130));
        const ty = Math.max(70, Math.min(ARENA_HEIGHT - 70, fighter.y + Math.sin(castAngle) * 130));
        this.electricTraps.push({
          ownerId: fighter.id,
          x: tx,
          y: ty,
          radius: ab.radius || 68,
          damage: (ab.damage || 65) * atkStatMult,
          life: 6.5,
          armDelay: 0.25,
        });
      } else if (slot === 'Space') {
        const stormCx = Math.max(120, Math.min(ARENA_WIDTH - 120, fighter.x + Math.cos(castAngle) * 110));
        const stormCy = Math.max(120, Math.min(ARENA_HEIGHT - 120, fighter.y + Math.sin(castAngle) * 110));
        const stormRad = ab.radius || 230;
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'magic_circle', x: stormCx, y: stormCy, maxRadius: stormRad, color: '#fde047', life: 1.5 } });
        for (let bolt = 0; bolt < 5; bolt += 1) {
          this.delayedTasks.push({
            delay: bolt * 0.28,
            fn: () => {
              if (!fighter.alive) return;
              const ba = (bolt / 5) * Math.PI * 2 + Math.random() * 0.6;
              const br = bolt === 0 ? 0 : 75 + Math.random() * (stormRad - 105);
              const bx = stormCx + Math.cos(ba) * br;
              const by = stormCy + Math.sin(ba) * br;
              this.pendingEvents.push({ kind: 'vfx', payload: { type: 'crystal_pillar', x: bx, y: by, maxRadius: 95, color: '#fde047', beam: true, life: 0.34 } });
              const bDmg = ab.damage! * atkStatMult;
              for (const ft of this.fighters) {
                if (ft.id !== fighter.id && ft.alive && Math.hypot(ft.x - bx, ft.y - by) <= 105 + ft.radius) {
                  this.applyDamage(fighter, ft, bDmg, 'Thunderstorm');
                }
              }
              for (const bm of this.monsters) {
                if (bm.alive && Math.hypot(bm.x - bx, bm.y - by) <= 105 + bm.radius) {
                  this.applyMonsterDamage(bm, bDmg, fighter);
                }
              }
              if (this.chest.alive && Math.hypot(this.chest.x - bx, this.chest.y - by) <= 105 + this.chest.radius) {
                this.applyChestDamage(bDmg, fighter);
              }
            },
          });
        }
      }
      return true;
    }

    if (fighter.heroId === 'glacius') {
      if (slot === 'attack') {
        this.spawnProjectile(fighter, castAngle, { speed: 980, life: 0.95, radius: 6, damage: ab.damage! * atkStatMult, chillDuration: 0.9, name: ab.name, isBasicAttack: true });
      } else if (slot === 'Q') {
        this.spawnProjectile(fighter, castAngle, { speed: 1080, life: 1.0, radius: 10, damage: ab.damage! * atkStatMult, chillDuration: 1.8, name: ab.name });
      } else if (slot === 'E') {
        this.frozenFields.push({
          ownerId: fighter.id,
          x: fighter.x,
          y: fighter.y,
          radius: ab.radius || 175,
          damage: (ab.damage || 22) * atkStatMult,
          life: 3.2,
          tickClock: 0.05,
        });
      } else if (slot === 'R') {
        const wx = Math.max(80, Math.min(ARENA_WIDTH - 80, fighter.x + Math.cos(castAngle) * 145));
        const wy = Math.max(80, Math.min(ARENA_HEIGHT - 80, fighter.y + Math.sin(castAngle) * 145));
        this.iceWalls.push({
          id: `wall_${this.nextEntityId++}`,
          ownerId: fighter.id,
          x: wx,
          y: wy,
          angle: castAngle + Math.PI / 2,
          halfLen: 65,
          thickness: 18,
          hp: 280,
          maxHp: 280,
          life: 5.0,
          hitFlashTimer: 0,
        });
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: wx, y: wy, maxRadius: 72, color: '#7dd3fc', life: 0.35 } });
      } else if (slot === 'Space') {
        const fkRad = ab.radius || 260;
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'magic_circle', x: fighter.x, y: fighter.y, maxRadius: fkRad, color: '#38bdf8', life: 0.75 } });
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'crystal_pillar', x: fighter.x, y: fighter.y, maxRadius: 110, color: '#7dd3fc', beam: true, life: 0.52 } });
        for (const gf of this.fighters) {
          if (gf.id === fighter.id || !gf.alive) continue;
          if (Math.hypot(gf.x - fighter.x, gf.y - fighter.y) <= fkRad + gf.radius) {
            this.applyDamage(fighter, gf, ab.damage! * atkStatMult, ab.name);
            if (gf.alive && this.applyEffect(gf, 'freeze', { duration: 1.5, sourceId: fighter.id })) {
              this.pendingEvents.push({ kind: 'text', payload: { x: gf.x, y: gf.y - 14, text: 'FROZEN 1.5s', color: '#7dd3fc' } });
            }
          }
        }
        for (const gm of this.monsters) {
          if (gm.alive && Math.hypot(gm.x - fighter.x, gm.y - fighter.y) <= fkRad + gm.radius) {
            this.applyMonsterDamage(gm, ab.damage! * atkStatMult, fighter);
            if (gm.alive) this.applyEffect(gm, 'freeze', { duration: 1.5, sourceId: fighter.id });
          }
        }
        if (this.chest.alive && Math.hypot(this.chest.x - fighter.x, this.chest.y - fighter.y) <= fkRad + this.chest.radius) {
          this.applyChestDamage(ab.damage! * atkStatMult, fighter);
        }
      }
      return true;
    }

    if (fighter.heroId === 'dreadroot') {
      const lvScale = 1 + 0.12 * Math.max(0, fighter.level - 1);
      if (slot === 'attack') {
        fighter.natureEnergy = Math.min(fighter.maxNatureEnergy, fighter.natureEnergy + 12);
        this.performArc(fighter, castAngle, ab.range!, ab.arc!, ab.damage! * atkStatMult, ab.name, { isBasicAttack: true });
      } else if (slot === 'Q') {
        const houndCount = this.beasts.filter((b) => b.ownerId === fighter.id && !b.isAlpha).length;
        if (houndCount >= 2) {
          const idx = this.beasts.findIndex((b) => b.ownerId === fighter.id && !b.isAlpha);
          if (idx >= 0) this.beasts.splice(idx, 1);
        }
        const bx = Math.max(60, Math.min(ARENA_WIDTH - 60, fighter.x + Math.cos(castAngle) * 52));
        const by = Math.max(60, Math.min(ARENA_HEIGHT - 60, fighter.y + Math.sin(castAngle) * 52));
        const hHp = Math.round(110 * lvScale);
        this.beasts.push({
          id: `beast_${this.nextEntityId++}`,
          ownerId: fighter.id,
          isAlpha: false,
          x: bx,
          y: by,
          angle: castAngle,
          radius: 16,
          hp: hHp,
          maxHp: hHp,
          damage: Math.round(22 * lvScale * atkStatMult),
          speed: 315,
          attackCd: 0.2,
          attackInterval: 0.72,
          life: 7.5,
          hitFlashTimer: 0,
        });
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: bx, y: by, maxRadius: 48, color: '#22ff88', life: 0.34 } });
      } else if (slot === 'E') {
        const rx = Math.max(80, Math.min(ARENA_WIDTH - 80, fighter.x + Math.cos(castAngle) * 165));
        const ry = Math.max(80, Math.min(ARENA_HEIGHT - 80, fighter.y + Math.sin(castAngle) * 165));
        const rRad = ab.radius || 85;
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'vine_root', x: rx, y: ry, maxRadius: rRad, color: '#22ff88', life: 1.5 } });
        for (const rf of this.fighters) {
          if (rf.id === fighter.id || !rf.alive) continue;
          if (Math.hypot(rf.x - rx, rf.y - ry) <= rRad + rf.radius) {
            this.applyDamage(fighter, rf, ab.damage! * atkStatMult, ab.name);
            if (rf.alive && this.applyEffect(rf, 'root', { duration: 1.5, sourceId: fighter.id })) {
              this.pendingEvents.push({ kind: 'text', payload: { x: rf.x, y: rf.y - 14, text: 'SNARED 1.5s', color: '#4ade80' } });
            }
          }
        }
        for (const rm of this.monsters) {
          if (rm.alive && Math.hypot(rm.x - rx, rm.y - ry) <= rRad + rm.radius) {
            this.applyMonsterDamage(rm, ab.damage! * atkStatMult, fighter);
            if (rm.alive) this.applyEffect(rm, 'root', { duration: 1.5, sourceId: fighter.id });
          }
        }
      } else if (slot === 'R') {
        this.applyEffect(fighter, 'regeneration', { duration: 3.5, potency: 28, sourceId: fighter.id });
        this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 95, color: '#22ff88', life: 0.45 } });
        this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 12, text: 'REGEN AURA', color: '#4ade80' } });
      } else if (slot === 'Space') {
        this.performNova(fighter, ab.radius || 200, ab.damage! * atkStatMult, 220, ab.name);
        const ax = Math.max(70, Math.min(ARENA_WIDTH - 70, fighter.x + Math.cos(castAngle) * 58));
        const ay = Math.max(70, Math.min(ARENA_HEIGHT - 70, fighter.y + Math.sin(castAngle) * 58));
        const aHp = Math.round(320 * lvScale);
        this.beasts.push({
          id: `alpha_${this.nextEntityId++}`,
          ownerId: fighter.id,
          isAlpha: true,
          x: ax,
          y: ay,
          angle: castAngle,
          radius: 23,
          hp: aHp,
          maxHp: aHp,
          damage: Math.round(42 * lvScale * atkStatMult),
          speed: 265,
          attackCd: 0.25,
          attackInterval: 0.85,
          life: 10.0,
          hitFlashTimer: 0,
        });
        this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: 'ANCIENT BEAST!', color: '#22ff88' } });
      }
      return true;
    }

    if (fighter.heroId === 'rage') {
      const rForm = fighter.rageForm || 1;
      const formDmgScale = 1 + (rForm - 1) * 0.16;

      if (slot === 'attack') {
        const atkDmg = Math.round((ab.damage || 58) * atkStatMult * formDmgScale);
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ray', x: fighter.x, y: fighter.y, angle: castAngle, length: 125, color: '#f59e0b', life: 0.18 },
        });
        this.performArc(fighter, castAngle, 125, 0.85, atkDmg, ab.name, { isBasicAttack: true });
      } else if (slot === 'Q') {
        const qDmg = Math.round((ab.damage || 180) * atkStatMult * formDmgScale);
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ray', x: fighter.x, y: fighter.y, angle: castAngle, length: 230, color: '#fbbf24', life: 0.32 },
        });
        this.pendingEvents.push({
          kind: 'vfx',
          payload: {
            type: 'shockwave',
            x: fighter.x + Math.cos(castAngle) * 115,
            y: fighter.y + Math.sin(castAngle) * 115,
            maxRadius: 85,
            color: '#f59e0b',
            life: 0.35,
          },
        });
        this.performArc(fighter, castAngle, 230, 0.9, qDmg, ab.name, { stun: 0.8 });
      } else if (slot === 'E') {
        fighter.divineBlessingTimer = 10.0;
        const lsBonus = 35 + (rForm >= 3 ? 10 : rForm >= 2 ? 5 : 0);
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 90, color: '#22ff88', life: 0.45 },
        });
        this.pendingEvents.push({
          kind: 'text',
          payload: { x: fighter.x, y: fighter.y - 14, text: `DIVINE BLESSING +${lsBonus}% LIFESTEAL`, color: '#22ff88' },
        });
      } else if (slot === 'R') {
        const rDmg = Math.round((ab.damage || 140) * atkStatMult * formDmgScale);
        const pullDist = 110 + (rForm >= 2 ? 20 : 0);
        this.pendingEvents.push({
          kind: 'vfx',
          payload: { type: 'ray', x: fighter.x, y: fighter.y, angle: castAngle, length: 260, color: '#f59e0b', life: 0.28 },
        });
        this.pendingEvents.push({
          kind: 'vfx',
          payload: {
            type: 'slash',
            x: fighter.x + Math.cos(castAngle) * 130,
            y: fighter.y + Math.sin(castAngle) * 130,
            angle: castAngle + Math.PI,
            maxRadius: 75,
            color: '#fbbf24',
            life: 0.35,
          },
        });
        for (const foe of this.fighters) {
          if (foe.id === fighter.id || !foe.alive) continue;
          const fdist = Math.hypot(foe.x - fighter.x, foe.y - fighter.y);
          if (fdist <= 260 + foe.radius) {
            const fdiff = Math.atan2(
              Math.sin(Math.atan2(foe.y - fighter.y, foe.x - fighter.x) - castAngle),
              Math.cos(Math.atan2(foe.y - fighter.y, foe.x - fighter.x) - castAngle),
            );
            if (Math.abs(fdiff) <= 0.65) {
              this.applyDamage(fighter, foe, rDmg, ab.name);
              this.applyPull(fighter, foe, pullDist);
            }
          }
        }
        for (const mon of this.monsters) {
          if (!mon.alive) continue;
          const mdist = Math.hypot(mon.x - fighter.x, mon.y - fighter.y);
          if (mdist <= 260 + mon.radius) {
            const mdiff = Math.atan2(
              Math.sin(Math.atan2(mon.y - fighter.y, mon.x - fighter.x) - castAngle),
              Math.cos(Math.atan2(mon.y - fighter.y, mon.x - fighter.x) - castAngle),
            );
            if (Math.abs(mdiff) <= 0.65) {
              this.applyMonsterDamage(mon, rDmg, fighter);
              this.applyPull(fighter, mon, pullDist);
            }
          }
        }
        if (this.chest.alive && Math.hypot(this.chest.x - fighter.x, this.chest.y - fighter.y) <= 260 + this.chest.radius) {
          this.applyChestDamage(rDmg, fighter);
        }
        if (rForm >= 3) {
          this.pendingEvents.push({
            kind: 'vfx',
            payload: {
              type: 'shockwave',
              x: fighter.x + Math.cos(castAngle) * 130,
              y: fighter.y + Math.sin(castAngle) * 130,
              maxRadius: 140,
              color: '#facc15',
              life: 0.4,
            },
          });
        }
      } else if (slot === 'Space') {
        const execDmg = Math.round((ab.damage || 420) * atkStatMult * formDmgScale);
        let execTarget: ServerFighter | null = null;
        let minExecDist = 500;
        for (const ef of this.fighters) {
          if (ef.id === fighter.id || !ef.alive) continue;
          const ed = Math.hypot(ef.x - fighter.x, ef.y - fighter.y);
          if (ed <= minExecDist) {
            minExecDist = ed;
            execTarget = ef;
          }
        }
        if (execTarget) {
          fighter.divineExecutionCharging = { targetId: execTarget.id, damage: execDmg };
          this.pendingEvents.push({
            kind: 'vfx',
            payload: {
              type: 'ray',
              x: fighter.x,
              y: fighter.y,
              angle: Math.atan2(execTarget.y - fighter.y, execTarget.x - fighter.x),
              length: minExecDist,
              color: '#f59e0b',
              life: 0.35,
            },
          });
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: fighter.x, y: fighter.y - 18, text: 'DIVINE EXECUTION!', color: '#f59e0b' },
          });
        } else {
          this.performArc(fighter, castAngle, 240, 1.2, execDmg, ab.name, { isDivineExecution: true });
        }
      }
      return true;
    }

    return false;
  }

  private performArc(
    attacker: ServerFighter,
    angle: number,
    range: number,
    arc: number,
    damage: number,
    abilityName: string,
    opts: { isBasicAttack?: boolean; stun?: number; knockback?: number; redSlash?: boolean; isDivineExecution?: boolean } = {},
  ): void {
    this.pendingEvents.push({
      kind: 'vfx',
      payload: {
        type: 'arc',
        x: attacker.x,
        y: attacker.y,
        angle,
        arc,
        radius: range,
        color: opts.redSlash ? '#ff2244' : HERO_COLORS[attacker.heroId] || '#00e5ff',
        life: 0.2,
      },
    });
    for (const t of this.fighters) {
      if (t.id === attacker.id || !t.alive) continue;
      const dx = t.x - attacker.x;
      const dy = t.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= range + t.radius) {
        const diff = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle));
        if (Math.abs(diff) <= arc * 0.56) {
          this.applyDamage(attacker, t, damage, abilityName, {
            isBasicAttack: opts.isBasicAttack,
            isDivineExecution: opts.isDivineExecution,
          });
          if (opts.stun) this.applyStun(t, opts.stun, attacker.id);
          if (opts.knockback) this.applyKnockback(attacker, t, opts.knockback);
        }
      }
    }
    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      const mdx = mon.x - attacker.x;
      const mdy = mon.y - attacker.y;
      if (Math.hypot(mdx, mdy) <= range + mon.radius) {
        const mdiff = Math.atan2(Math.sin(Math.atan2(mdy, mdx) - angle), Math.cos(Math.atan2(mdy, mdx) - angle));
        if (Math.abs(mdiff) <= arc * 0.6) {
          this.applyMonsterDamage(mon, damage, attacker);
        }
      }
    }
    if (this.chest.alive) {
      const cdx = this.chest.x - attacker.x;
      const cdy = this.chest.y - attacker.y;
      if (Math.hypot(cdx, cdy) <= range + this.chest.radius) {
        const cdiff = Math.atan2(Math.sin(Math.atan2(cdy, cdx) - angle), Math.cos(Math.atan2(cdy, cdx) - angle));
        if (Math.abs(cdiff) <= arc * 0.6) {
          this.applyChestDamage(damage, attacker);
        }
      }
    }
    for (const owner of this.fighters) {
      if (owner.id === attacker.id) continue;
      for (const m of owner.minions) {
        if (!m.alive) continue;
        const dx = m.x - attacker.x;
        const dy = m.y - attacker.y;
        if (Math.hypot(dx, dy) <= range + m.radius) {
          const diff = Math.atan2(Math.sin(Math.atan2(dy, dx) - angle), Math.cos(Math.atan2(dy, dx) - angle));
          if (Math.abs(diff) <= arc * 0.6) {
            this.applyMinionDamage(m, damage);
          }
        }
      }
    }
  }

  private performDash(
    attacker: ServerFighter,
    angle: number,
    distance: number,
    hitRadius: number,
    damage: number,
    abilityName: string,
  ): void {
    const sx = attacker.x;
    const sy = attacker.y;
    const steps = 6;
    const stepDist = distance / steps;
    const hitIds: Record<string, boolean> = {};
    for (let s = 0; s < steps; s += 1) {
      const nx = attacker.x + Math.cos(angle) * stepDist;
      const ny = attacker.y + Math.sin(angle) * stepDist;
      if (!isPointBlocked(nx, ny, attacker.radius)) {
        attacker.x = nx;
        attacker.y = ny;
      }
      for (const foe of this.fighters) {
        if (foe.id === attacker.id || !foe.alive || hitIds[foe.id]) continue;
        if (Math.hypot(foe.x - attacker.x, foe.y - attacker.y) <= hitRadius + foe.radius) {
          hitIds[foe.id] = true;
          this.applyDamage(attacker, foe, damage, abilityName);
        }
      }
      for (const mon of this.monsters) {
        if (!mon.alive || hitIds[mon.id]) continue;
        if (Math.hypot(mon.x - attacker.x, mon.y - attacker.y) <= hitRadius + mon.radius) {
          hitIds[mon.id] = true;
          this.applyMonsterDamage(mon, damage, attacker);
        }
      }
      if (this.chest.alive && !hitIds[this.chest.id]) {
        if (Math.hypot(this.chest.x - attacker.x, this.chest.y - attacker.y) <= hitRadius + this.chest.radius) {
          hitIds[this.chest.id] = true;
          this.applyChestDamage(damage, attacker);
        }
      }
    }
    this.pendingEvents.push({
      kind: 'vfx',
      payload: {
        type: 'dash_trail',
        x: sx,
        y: sy,
        angle,
        length: Math.max(40, Math.hypot(attacker.x - sx, attacker.y - sy)),
        color: HERO_COLORS[attacker.heroId] || '#00e5ff',
        life: 0.3,
      },
    });
    resolveEntityCollision(attacker);
  }

  private performNova(attacker: ServerFighter, radius: number, damage: number, knockback: number, abilityName: string): void {
    for (const t of this.fighters) {
      if (t.id === attacker.id || !t.alive) continue;
      if (Math.hypot(t.x - attacker.x, t.y - attacker.y) <= radius + t.radius) {
        this.applyDamage(attacker, t, damage, abilityName);
        if (knockback) this.applyKnockback(attacker, t, knockback);
      }
    }
    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      if (Math.hypot(mon.x - attacker.x, mon.y - attacker.y) <= radius + mon.radius) {
        this.applyMonsterDamage(mon, damage, attacker);
      }
    }
    if (this.chest.alive && Math.hypot(this.chest.x - attacker.x, this.chest.y - attacker.y) <= radius + this.chest.radius) {
      this.applyChestDamage(damage, attacker);
    }
  }

  private spawnProjectile(
    owner: ServerFighter,
    angle: number,
    cfg: {
      speed: number;
      life: number;
      radius: number;
      damage: number;
      name: string;
      pierce?: boolean;
      appliesMark?: boolean;
      isNetProjectile?: boolean;
      isLastBullet?: boolean;
      isBasicAttack?: boolean;
      ignoreDefense?: boolean;
      ignoreDodge?: boolean;
      ignoreBetaImmunity?: boolean;
      chillDuration?: number;
    },
  ): void {
    this.projectiles.push({
      id: this.nextEntityId++,
      ownerId: owner.id,
      x: owner.x + Math.cos(angle) * (owner.radius + 8),
      y: owner.y + Math.sin(angle) * (owner.radius + 8),
      vx: Math.cos(angle) * cfg.speed,
      vy: Math.sin(angle) * cfg.speed,
      angle,
      radius: cfg.radius,
      damage: cfg.damage,
      color: cfg.isLastBullet ? '#fef08a' : cfg.isNetProjectile ? '#facc15' : HERO_COLORS[owner.heroId] || '#facc15',
      pierce: Boolean(cfg.pierce),
      hitIds: {},
      appliesMark: Boolean(cfg.appliesMark),
      isNetProjectile: Boolean(cfg.isNetProjectile),
      isLastBullet: Boolean(cfg.isLastBullet),
      isBasicAttack: Boolean(cfg.isBasicAttack),
      ignoreDefense: Boolean(cfg.ignoreDefense),
      ignoreDodge: Boolean(cfg.ignoreDodge),
      ignoreBetaImmunity: Boolean(cfg.ignoreBetaImmunity),
      chillDuration: cfg.chillDuration || 0,
      abilityName: cfg.name,
      life: cfg.life,
    });
  }

  private resolveBotTargetById(targetId: string | null): { kind: 'fighter' | 'monster' | 'chest'; entity: { id: string; x: number; y: number; hp: number; maxHp: number; radius: number } } | null {
    if (!targetId) return null;
    for (const f of this.fighters) {
      if (f.id === targetId && f.alive) return { kind: 'fighter', entity: f };
    }
    for (const m of this.monsters) {
      if (m.id === targetId && m.alive) return { kind: 'monster', entity: m };
    }
    if (this.chest.alive && this.chest.id === targetId) {
      return { kind: 'chest', entity: this.chest };
    }
    return null;
  }

  private updateBotAi(bot: ServerFighter, dt: number): void {
    if (!bot.alive) return;
    bot.aiDecisionTimer -= dt;
    bot.aiWanderTimer -= dt;

    let nearestFighterDist = Infinity;
    for (const f of this.fighters) {
      if (f.id === bot.id || !f.alive || f.stealthTimer > 0) continue;
      const d = Math.hypot(f.x - bot.x, f.y - bot.y);
      if (d < nearestFighterDist) nearestFighterDist = d;
    }

    let picked = this.resolveBotTargetById(bot.aiTargetId);
    if (picked && picked.kind === 'fighter') {
      const fPicked = this.fighters.find((f) => f.id === picked!.entity.id);
      if (fPicked && fPicked.stealthTimer > 0) picked = null;
    }
    if (picked) {
      const curD = Math.hypot(picked.entity.x - bot.x, picked.entity.y - bot.y);
      const interrupted = picked.kind !== 'fighter' && nearestFighterDist < 200;
      if (curD > 440 || bot.hp < bot.maxHp * 0.24 || interrupted) {
        picked = null;
      }
    }

    if (!picked) {
      let bestScore = Infinity;
      for (const f of this.fighters) {
        if (f.id === bot.id || !f.alive || f.stealthTimer > 0) continue;
        const d = Math.hypot(f.x - bot.x, f.y - bot.y);
        const score = d - (f.hp < 180 ? 180 : 0);
        if (score < bestScore) {
          bestScore = score;
          picked = { kind: 'fighter', entity: f };
        }
      }

      if (bot.hp >= bot.maxHp * 0.4) {
        for (const m of this.monsters) {
          if (!m.alive) continue;
          const md = Math.hypot(m.x - bot.x, m.y - bot.y);
          if (m.type === 'voidling' && md <= 380 && nearestFighterDist > 230 && md - 45 < bestScore) {
            bestScore = md - 45;
            picked = { kind: 'monster', entity: m };
          } else if (m.type === 'rift_brute' && md <= 360 && bot.hp >= bot.maxHp * 0.55 && nearestFighterDist > 250 && md + 15 < bestScore) {
            bestScore = md + 15;
            picked = { kind: 'monster', entity: m };
          } else if (m.type === 'ancient_guardian' && md <= 380 && bot.hp >= bot.maxHp * 0.78 && (bot.level >= 3 || nearestFighterDist > 320) && nearestFighterDist > 260 && md + 55 < bestScore) {
            bestScore = md + 55;
            picked = { kind: 'monster', entity: m };
          }
        }
        if (this.chest.alive && bot.hp >= bot.maxHp * 0.5 && nearestFighterDist > 250) {
          const cd = Math.hypot(this.chest.x - bot.x, this.chest.y - bot.y);
          if (cd <= 380 && cd - 50 < bestScore) {
            bestScore = cd - 50;
            picked = { kind: 'chest', entity: this.chest };
          }
        }
      }
      bot.aiTargetId = picked ? picked.entity.id : null;
    }

    if (bot.heroId === 'sovereign' && bot.skillPoints > 0) {
      for (const s of ['Space', 'F', 'R', 'E', 'Q']) {
        this.upgradeSkill(bot.id, s);
        if (bot.skillPoints <= 0) break;
      }
    }

    let hazard: ServerMonster | null = null;
    for (const m of this.monsters) {
      if (m.alive && m.windupTimer > 0 && (m.pendingAttack === 'slam' || m.pendingAttack === 'shockwave')) {
        if (Math.hypot(bot.x - m.x, bot.y - m.y) < m.telegraphRadius + bot.radius + 20) {
          hazard = m;
          break;
        }
      }
    }

    let nearPowerup: ServerPowerup | null = null;
    if (!hazard) {
      const needHeal = bot.hp < bot.maxHp * 0.72;
      let bestScore = Infinity;
      for (const pu of this.powerups) {
        const pd = Math.hypot(pu.x - bot.x, pu.y - bot.y);
        const maxR = pu.type === 'health_orb' && needHeal ? 320 : 230;
        if (pd > maxR) continue;
        if (nearestFighterDist < 165 && pu.type !== 'health_orb' && pu.type !== 'invincibility') continue;
        const bonus = pu.type === 'health_orb' && needHeal ? -120 : pu.type === 'invincibility' ? -80 : 0;
        if (pd + bonus < bestScore) {
          bestScore = pd + bonus;
          nearPowerup = pu;
        }
      }
    }

    let nearOrb: ServerXpOrb | null = null;
    if (!hazard && !nearPowerup && nearestFighterDist >= 190) {
      let bestOrbD = 240;
      for (const orb of this.xpOrbs) {
        const od = Math.hypot(orb.x - bot.x, orb.y - bot.y);
        if (od <= bestOrbD) {
          bestOrbD = od;
          nearOrb = orb;
        }
      }
    }

    const botMods = this.getEffectModifiers(bot);

    if (hazard) {
      const esc = Math.atan2(bot.y - hazard.y, bot.x - hazard.x);
      bot.moveX = Math.cos(esc);
      bot.moveY = Math.sin(esc);
    } else if (nearPowerup) {
      const puAng = Math.atan2(nearPowerup.y - bot.y, nearPowerup.x - bot.x);
      bot.moveX = Math.cos(puAng);
      bot.moveY = Math.sin(puAng);
    } else if (nearOrb) {
      const orbAng = Math.atan2(nearOrb.y - bot.y, nearOrb.x - bot.x);
      bot.moveX = Math.cos(orbAng);
      bot.moveY = Math.sin(orbAng);
    } else if (picked) {
      const target = picked.entity;
      const isPvp = picked.kind === 'fighter';
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const dist = Math.hypot(dx, dy);
      const aimAngle = Math.atan2(dy, dx);
      bot.angle = aimAngle;

      const preferred =
        bot.heroId === 'jonathan'
          ? 300
          : bot.heroId === 'volt' || bot.heroId === 'glacius'
            ? 255
            : bot.heroId === 'xeno'
              ? 210
              : Math.max(75, bot.radius + target.radius + 22);
      let moveAngle = aimAngle;
      if (bot.hp < bot.maxHp * 0.24 && dist < 260) {
        moveAngle = aimAngle + Math.PI;
      } else if (dist > preferred + 30) {
        moveAngle = aimAngle + bot.aiStrafeDir * 0.28;
      } else if (dist < preferred - 35) {
        moveAngle = aimAngle + Math.PI + bot.aiStrafeDir * 0.4;
      } else {
        moveAngle = aimAngle + bot.aiStrafeDir * (Math.PI * 0.5);
      }

      if (bot.aiWanderTimer <= 0) {
        bot.aiWanderTimer = 0.8 + Math.random() * 0.9;
        bot.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
      }
      bot.moveX = Math.cos(moveAngle);
      bot.moveY = Math.sin(moveAngle);

      if (bot.aiDecisionTimer <= 0 && !botMods.isFrozen && !botMods.isStunned) {
        bot.aiDecisionTimer = 0.32;
        if (botMods.isSilenced) {
          const isRangedBot = bot.heroId === 'jonathan' || bot.heroId === 'volt' || bot.heroId === 'glacius';
          if (dist <= (isRangedBot ? 420 : 105 + target.radius)) {
            this.castAbility(bot.id, 'attack', aimAngle);
          }
        } else if (bot.heroId === 'jonathan' && bot.ammo <= 1) {
          this.castAbility(bot.id, 'E', moveAngle);
        } else if (bot.heroId === 'phantom' && dist > 180 && dist < 340 && (bot.cooldowns.E || 0) <= 0) {
          this.castAbility(bot.id, 'E', aimAngle);
        } else if (bot.heroId === 'dreadroot' && bot.hp < bot.maxHp * 0.65 && (bot.cooldowns.R || 0) <= 0) {
          this.castAbility(bot.id, 'R', aimAngle);
        } else if (bot.heroId === 'rage') {
          if (isPvp && dist <= 480 && (bot.cooldowns.Space || 0) <= 0 && (target.hp <= 420 || target.hp < target.maxHp * 0.45)) {
            this.castAbility(bot.id, 'Space', aimAngle);
          } else if ((bot.cooldowns.E || 0) <= 0 && (bot.hp < bot.maxHp * 0.75 || dist <= 200)) {
            this.castAbility(bot.id, 'E', aimAngle);
          } else if (dist <= 250 && dist > 90 && (bot.cooldowns.R || 0) <= 0) {
            this.castAbility(bot.id, 'R', aimAngle);
          } else if (dist <= 220 && (bot.cooldowns.Q || 0) <= 0) {
            this.castAbility(bot.id, 'Q', aimAngle);
          } else if (dist <= 125 + target.radius) {
            this.castAbility(bot.id, 'attack', aimAngle);
          }
        } else if (isPvp && dist <= 320 && (bot.cooldowns.Space || 0) <= 0) {
          this.castAbility(bot.id, 'Space', aimAngle);
        } else if (dist <= 260 + target.radius) {
          const pool = isPvp ? ['Q', 'E', 'R', 'F', 'T'] : picked.kind !== 'chest' ? ['Q', 'E', 'R', 'F'] : ['Q', 'R', 'F'];
          for (const slot of pool) {
            if (this.castAbility(bot.id, slot, aimAngle)) break;
          }
          const isRangedBot = bot.heroId === 'jonathan' || bot.heroId === 'volt' || bot.heroId === 'glacius';
          if (dist <= (isRangedBot ? 420 : 105 + target.radius)) {
            this.castAbility(bot.id, 'attack', aimAngle);
          }
        }
      }
    } else {
      bot.moveX = Math.cos(bot.aiWanderAngle);
      bot.moveY = Math.sin(bot.aiWanderAngle);
    }
  }

  private findSafePowerupPoint(): { x: number; y: number } {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const x = 150 + Math.random() * (ARENA_WIDTH - 300);
      const y = 150 + Math.random() * (ARENA_HEIGHT - 300);
      if (isPointBlocked(x, y, 42)) continue;
      if (Math.hypot(x - TREASURE_CHEST_CFG.x, y - TREASURE_CHEST_CFG.y) < 165) continue;
      let nearCamp = false;
      for (const camp of MONSTER_CAMPS) {
        if (Math.hypot(x - camp.x, y - camp.y) < 140) {
          nearCamp = true;
          break;
        }
      }
      if (nearCamp) continue;
      let nearExisting = false;
      for (const pu of this.powerups) {
        if (Math.hypot(x - pu.x, y - pu.y) < 190) {
          nearExisting = true;
          break;
        }
      }
      if (nearExisting) continue;
      return { x, y };
    }
    return { x: 640 + Math.random() * 920, y: 640 + Math.random() * 920 };
  }

  private spawnRandomPowerup(): void {
    if (this.powerups.length >= POWERUP_CFG.maxActive) return;
    const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    const pt = this.findSafePowerupPoint();
    this.powerups.push({
      id: `pu_${this.nextEntityId++}`,
      type,
      x: pt.x,
      y: pt.y,
      radius: 18,
      life: POWERUP_CFG.lifetimeSec,
    });
  }

  private applyPowerupToFighter(type: PowerupTypeId, fighter: ServerFighter): void {
    if (!fighter.alive) return;
    if (type === 'health_orb') {
      const heal = Math.max(1, Math.round(fighter.maxHp * 0.3));
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + heal);
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: `+${heal} HP`, color: '#22ff88' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#22ff88', life: 0.36 } });
    } else if (type === 'energy_orb') {
      const pct = 0.4;
      if (fighter.heroId === 'phantom') {
        fighter.shadowEnergy = Math.min(fighter.maxShadowEnergy, fighter.shadowEnergy + Math.round(fighter.maxShadowEnergy * pct));
      } else if (fighter.heroId === 'volt') {
        fighter.electricCharge = Math.min(fighter.maxElectricCharge, fighter.electricCharge + Math.round(fighter.maxElectricCharge * pct));
      } else if (fighter.heroId === 'dreadroot') {
        fighter.natureEnergy = Math.min(fighter.maxNatureEnergy, fighter.natureEnergy + Math.round(fighter.maxNatureEnergy * pct));
      } else if (fighter.heroId === 'jonathan') {
        fighter.ammo = Math.min(fighter.maxAmmo, fighter.ammo + Math.max(1, Math.round(fighter.maxAmmo * pct)));
      } else {
        fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + Math.round(fighter.maxEnergy * pct));
      }
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: '+40% EN', color: '#38bdf8' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#38bdf8', life: 0.36 } });
    } else if (type === 'damage_boost') {
      this.applyEffect(fighter, 'damage_up', { duration: 15, potency: 0.2, sourceId: fighter.id });
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: '+20% DMG', color: '#ef4444' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#ef4444', life: 0.36 } });
    } else if (type === 'shield_boost') {
      this.applyEffect(fighter, 'temporary_shield', { duration: 15, shieldAmount: 100, sourceId: fighter.id });
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: '+100 SHD', color: '#38bdf8' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#38bdf8', life: 0.36 } });
    } else if (type === 'speed_boost') {
      this.applyEffect(fighter, 'speed_up', { duration: 12, potency: 0.25, sourceId: fighter.id });
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: '+25% SPD', color: '#facc15' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#facc15', life: 0.36 } });
    } else if (type === 'invincibility') {
      this.applyEffect(fighter, 'immunity', { duration: 3, sourceId: fighter.id });
      this.pendingEvents.push({ kind: 'text', payload: { x: fighter.x, y: fighter.y - 16, text: 'IMMUNE 3s', color: '#c084fc' } });
      this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: fighter.x, y: fighter.y, maxRadius: 56, color: '#c084fc', life: 0.36 } });
    }
    if (!fighter.isBot) {
      this.pendingEvents.push({
        kind: 'sfx',
        payload: { targetId: fighter.id, sfx: type === 'invincibility' ? 'levelup' : 'orb_pickup' },
      });
    }
  }

  private updatePowerups(dt: number): void {
    this.powerupSpawnTimer -= dt;
    if (this.powerupSpawnTimer <= 0) {
      this.powerupSpawnTimer = POWERUP_CFG.spawnIntervalSec;
      if (this.powerups.length === 0) {
        for (let k = 0; k < POWERUP_CFG.initialCount; k += 1) this.spawnRandomPowerup();
      } else if (this.powerups.length < POWERUP_CFG.maxActive) {
        this.spawnRandomPowerup();
      }
    }

    for (let i = this.powerups.length - 1; i >= 0; i -= 1) {
      const p = this.powerups[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.powerups.splice(i, 1);
        continue;
      }
      let collector: ServerFighter | null = null;
      for (const f of this.fighters) {
        if (!f.alive) continue;
        if (Math.hypot(f.x - p.x, f.y - p.y) <= f.radius + POWERUP_CFG.pickupRadius * 0.55) {
          collector = f;
          break;
        }
      }
      if (collector) {
        this.powerups.splice(i, 1);
        this.applyPowerupToFighter(p.type, collector);
      }
    }
  }

  public step(dt: number): void {
    if (this.monochromeTimer > 0) this.monochromeTimer = Math.max(0, this.monochromeTimer - dt);

    if (!this.matchOver) {
      this.matchTimeRemaining -= dt;
      if (this.matchTimeRemaining <= 0) {
        this.matchTimeRemaining = 0;
        this.matchOver = true;
      }
    }

    if (this.matchOver) return;

    // Random Arena Events scheduler (18s duration, cycling every 38s)
    if (this.activeEvent) {
      this.activeEvent.remaining -= dt;
      if (this.activeEvent.remaining <= 0) {
        this.activeEvent = null;
        this.eventCooldownTimer = 38;
      }
    } else {
      this.eventCooldownTimer -= dt;
      if (this.eventCooldownTimer <= 0) {
        const evtCycle: { id: ServerActiveEvent['id']; label: string; color: string }[] = [
          { id: 'orb_surge', label: 'XP ORB SURGE', color: '#38bdf8' },
          { id: 'overcharge_pulse', label: 'OVERCHARGE PULSE (+35% CDR & REGEN)', color: '#a855f7' },
          { id: 'chest_blessing', label: 'ROYAL BLESSING', color: '#facc15' },
        ];
        const pickedEvt = evtCycle[this.eventSeq % evtCycle.length];
        this.eventSeq += 1;
        this.activeEvent = { id: pickedEvt.id, label: pickedEvt.label, color: pickedEvt.color, remaining: 18 };
        if (pickedEvt.id === 'orb_surge') {
          for (let oe = 0; oe < 6; oe += 1) {
            const ang = (oe / 6) * Math.PI * 2 + Math.random() * 0.4;
            const ox = Math.max(120, Math.min(ARENA_WIDTH - 120, 1100 + Math.cos(ang) * (240 + Math.random() * 260)));
            const oy = Math.max(120, Math.min(ARENA_HEIGHT - 120, 1100 + Math.sin(ang) * (240 + Math.random() * 260)));
            this.spawnXpOrb(ox, oy, 35, `evt_orb_${this.eventSeq}_${oe}`);
          }
        } else if (pickedEvt.id === 'chest_blessing') {
          if (!this.chest.alive) {
            this.chest.alive = true;
            this.chest.hp = this.chest.maxHp;
            this.chest.respawnTimer = 0;
          }
          for (let cb = 0; cb < 3; cb += 1) {
            const ca = (cb / 3) * Math.PI * 2;
            this.spawnXpOrb(this.chest.x + Math.cos(ca) * 90, this.chest.y + Math.sin(ca) * 90, 45, `evt_bless_${this.eventSeq}_${cb}`);
          }
          this.pendingEvents.push({
            kind: 'vfx',
            payload: { type: 'ring', x: this.chest.x, y: this.chest.y, maxRadius: 120, color: '#facc15', life: 0.55 },
          });
        }
      }
    }

    for (let d = this.delayedTasks.length - 1; d >= 0; d -= 1) {
      this.delayedTasks[d].delay -= dt;
      if (this.delayedTasks[d].delay <= 0) {
        const fn = this.delayedTasks[d].fn;
        this.delayedTasks.splice(d, 1);
        fn();
      }
    }

    for (const f of this.fighters) {
      if (!f.alive) {
        f.respawnTimer -= dt;
        if (f.respawnTimer <= 0) {
          const sp = this.findSafeSpawn();
          f.x = sp.x;
          f.y = sp.y;
          f.hp = f.maxHp;
          f.energy = f.maxEnergy;
          f.ammo = f.maxAmmo;
          f.shadowEnergy = f.maxShadowEnergy;
          f.electricCharge = f.maxElectricCharge;
          f.natureEnergy = f.maxNatureEnergy;
          f.alive = true;
          f.stunTimer = 0;
          f.freezeTimer = 0;
          f.rootSnareTimer = 0;
          f.chillTimer = 0;
          f.stealthTimer = 0;
          f.speedBoostTimer = 0;
          f.regenAuraTimer = 0;
          f.selfRootTimer = 0;
          f.markedTimer = 0;
          f.divineBlessingTimer = 0;
          f.divineExecutionCharging = null;
          f.rageForm = 1;
          f.rageFormTimer = 0;
          f.corruptedLook = null;
          f.spawnShieldTimer = f.isBot ? 0 : SPAWN_SHIELD_SECONDS;
          this.clearAllEffects(f);
          if (f.heroId === 'xeno') f.minions = this.createMinions(sp.x, sp.y);
        }
        continue;
      }

      if (f.spawnShieldTimer > 0) f.spawnShieldTimer -= dt;
      if (f.hitFlashTimer > 0) f.hitFlashTimer -= dt;
      if (f.stealthTimer > 0) f.stealthTimer = Math.max(0, f.stealthTimer - dt);
      if (f.selfRootTimer > 0) f.selfRootTimer -= dt;
      if (f.ccImmuneTimer > 0) f.ccImmuneTimer -= dt;
      if (f.afterimageTimer > 0) f.afterimageTimer -= dt;
      if (f.evadeTimer > 0) f.evadeTimer -= dt;

      this.updateEntityEffects(f, dt, {
        onDotTick: (ef, dotDmg) => {
          const dotAttacker = ef.sourceId ? this.fighters.find((cand) => cand.id === ef.sourceId) || null : null;
          const dotLabel = ef.id === 'poison' ? 'Poison' : ef.id === 'burn' ? 'Burn' : 'Bleed';
          const dotColor = ef.id === 'poison' ? '#22ff88' : ef.id === 'burn' ? '#f97316' : '#ef4444';
          this.applyDamage(dotAttacker, f, dotDmg, dotLabel, {
            isDot: true,
            ignoreDefense: ef.id === 'poison' || ef.id === 'bleed',
            dotColor,
          });
        },
        onHealTick: (_ef, healAmt) => {
          if (!f.alive || healAmt <= 0) return;
          const before = f.hp;
          f.hp = Math.min(f.maxHp, f.hp + healAmt);
          const gained = Math.round(f.hp - before);
          if (gained > 0) {
            this.pendingEvents.push({ kind: 'text', payload: { x: f.x, y: f.y - 16, text: `+${gained} HP`, color: '#22ff88' } });
          }
        },
      });
      if (!f.alive) continue;

      if (f.speedStackTimer > 0) {
        f.speedStackTimer -= dt;
        if (f.speedStackTimer <= 0) f.speedStacks = 0;
      }

      if (f.isBot) {
        this.updateBotAi(f, dt);
      }

      if (f.dodgeTimer > 0) {
        f.dodgeTimer -= dt;
        f.x += Math.cos(f.dodgeAngle) * 850 * dt;
        f.y += Math.sin(f.dodgeAngle) * 850 * dt;
        resolveEntityCollision(f);
      } else if (Math.abs(f.moveX) > 0.01 || Math.abs(f.moveY) > 0.01) {
        const spd = this.getSpeed(f);
        if (spd > 0) {
          f.x += f.moveX * spd * dt;
          f.y += f.moveY * spd * dt;
          resolveEntityCollision(f);
        }
      }

      if (f.rapidDrawCharging > 0) {
        f.rapidDrawCharging -= dt;
        if (f.rapidDrawCharging <= 0) {
          f.rapidDrawCharging = 0;
          if (f.rapidDrawQueued) {
            f.rapidDrawQueued = false;
            f.rapidDrawBurstLeft = Math.min(6, f.ammo);
            f.rapidDrawBurstTick = 0;
          }
        }
      }
      if (f.rapidDrawBurstLeft > 0) {
        f.rapidDrawBurstTick -= dt;
        if (f.rapidDrawBurstTick <= 0) {
          if (f.ammo > 0) {
            f.ammo -= 1;
            f.rapidDrawBurstLeft -= 1;
            f.rapidDrawBurstTick = 0.09;
            this.spawnProjectile(f, f.rapidDrawAngle || f.angle, { speed: 1100, life: 1.1, radius: 6, damage: 28 * (f.combatStats?.attackMult || 1), name: 'Rapid Draw' });
          } else {
            f.rapidDrawBurstLeft = 0;
          }
        }
      }

      if (f.emperorForm) {
        f.emperorMeter = Math.max(0, f.emperorMeter - 5 * dt);
        if (f.emperorMeter <= 0) {
          f.emperorForm = false;
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: f.x, y: f.y - 14, text: 'DEADLOCK!', color: '#ff2244' },
          });
          this.pendingEvents.push({
            kind: 'vfx',
            payload: {
              type: 'crystal_pillar',
              x: f.x + Math.cos(f.angle) * 140,
              y: f.y + Math.sin(f.angle) * 140,
              maxRadius: 120,
              color: '#ff2244',
              beam: true,
              life: 0.6,
            },
          });
          this.performArc(f, f.angle, 420, 1.35, 300 * (f.combatStats?.attackMult || 1), 'Deadlock', { redSlash: true });
        }
      }

      if (f.unleashImmunityTimer > 0) {
        f.unleashImmunityTimer -= dt;
        if (f.unleashImmunityTimer <= 0) {
          f.unleashImmunityTimer = 0;
          if (f.storedPreventedDamage > 0) {
            this.performNova(f, 350, f.storedPreventedDamage, 240, 'Unleash Release');
            f.storedPreventedDamage = 0;
          }
        }
      }

      if (f.soulStealChannelTimer > 0) {
        f.soulStealChannelTimer -= dt;
        if (f.soulStealChannelTimer <= 0) {
          f.soulStealChannelTimer = 0;
          const palette = ['#22ff88', '#00e5ff', '#ff2e93', '#facc15', '#a855f7'];
          const patterns = ['stripes', 'dots', 'ring'];
          const ssDmg = 170 * (f.combatStats?.attackMult || 1);
          for (const t of this.fighters) {
            if (t.id === f.id || !t.alive) continue;
            if (Math.hypot(t.x - f.x, t.y - f.y) <= 300) {
              this.applyDamage(f, t, ssDmg, 'Soul Steal');
              if (t.alive) {
                t.corruptedLook = {
                  color: palette[Math.floor(Math.random() * palette.length)],
                  pattern: patterns[Math.floor(Math.random() * patterns.length)],
                };
              }
            }
          }
          for (const mon of this.monsters) {
            if (mon.alive && Math.hypot(mon.x - f.x, mon.y - f.y) <= 300) {
              this.applyMonsterDamage(mon, ssDmg, f);
            }
          }
        }
      }

      if (f.heroId === 'rage') {
        if (f.divineBlessingTimer > 0) {
          f.divineBlessingTimer = Math.max(0, f.divineBlessingTimer - dt);
        }
        if (f.rageForm >= 4) {
          f.ccImmuneTimer = Math.max(f.ccImmuneTimer || 0, 0.5);
        }
        if (f.rageForm > 1) {
          f.rageFormTimer -= dt;
          if (f.rageFormTimer <= 0) {
            f.rageForm = 1;
            f.rageFormTimer = 0;
            this.pendingEvents.push({
              kind: 'text',
              payload: { x: f.x, y: f.y - 18, text: 'FORM RESET: WARRIOR', color: '#94a3b8' },
            });
          }
        }
        if (f.divineExecutionCharging) {
          const ch = f.divineExecutionCharging;
          const exTarget = this.fighters.find((cand) => cand.id === ch.targetId);
          if (!exTarget || !exTarget.alive) {
            f.divineExecutionCharging = null;
          } else {
            const chDist = Math.hypot(exTarget.x - f.x, exTarget.y - f.y);
            const chAngle = Math.atan2(exTarget.y - f.y, exTarget.x - f.x);
            f.angle = chAngle;
            const chStep = 1100 * dt;
            if (chDist <= chStep + 45 || chDist < 65) {
              f.x = exTarget.x - Math.cos(chAngle) * 35;
              f.y = exTarget.y - Math.sin(chAngle) * 35;
              resolveEntityCollision(f);
              const exDmg = ch.damage;
              f.divineExecutionCharging = null;
              this.pendingEvents.push({
                kind: 'vfx',
                payload: { type: 'shockwave', x: exTarget.x, y: exTarget.y, maxRadius: 180, color: '#f59e0b', life: 0.45 },
              });
              this.applyDamage(f, exTarget, exDmg, 'Divine Execution', {
                isDivineExecution: true,
                ignoreImmunity: f.rageForm >= 5,
                ignoreDodge: f.rageForm >= 5,
                ignoreBetaImmunity: f.rageForm >= 5,
              });
            } else {
              f.x += Math.cos(chAngle) * chStep;
              f.y += Math.sin(chAngle) * chStep;
              resolveEntityCollision(f);
              if (Math.random() < 0.6) {
                this.pendingEvents.push({
                  kind: 'vfx',
                  payload: { type: 'slash', x: f.x, y: f.y, angle: chAngle, maxRadius: 28, color: '#f59e0b', life: 0.2 },
                });
              }
            }
          }
        }
      }

      const cdTickMult = this.activeEvent?.id === 'overcharge_pulse' ? 1.35 : 1;
      for (const k of Object.keys(f.cooldowns)) {
        if (f.cooldowns[k] > 0) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dt * cdTickMult);
      }

      const resMult = this.activeEvent?.id === 'overcharge_pulse' ? 1.45 : 1;
      if (f.heroId === 'sovereign' || f.heroId === 'glacius' || f.heroId === 'rage') {
        const regenRate = f.combatStats?.energyRegen || ENERGY_REGEN;
        f.energy = Math.min(f.maxEnergy, f.energy + regenRate * resMult * dt);
      } else if (f.heroId === 'phantom') {
        f.shadowEnergy = Math.min(f.maxShadowEnergy, f.shadowEnergy + 9 * resMult * dt);
      } else if (f.heroId === 'volt') {
        f.electricCharge = Math.min(f.maxElectricCharge, f.electricCharge + 10 * resMult * dt);
      } else if (f.heroId === 'dreadroot') {
        f.natureEnergy = Math.min(f.maxNatureEnergy, f.natureEnergy + 9 * resMult * dt);
      }

      if (f.heroId === 'xeno') {
        const lv = Math.min(20, f.level);
        const baseDmg = 18 + 0.8 * lv;
        const baseInterval = (900 - 12 * lv) / 1000;
        for (let i = 0; i < f.minions.length; i += 1) {
          const m = f.minions[i];
          if (!m.alive) {
            m.respawnTimer -= dt;
            if (m.respawnTimer <= 0) {
              m.alive = true;
              m.hp = m.maxHp;
              const oa = (i / 5) * Math.PI * 2;
              m.x = f.x + Math.cos(oa) * 65;
              m.y = f.y + Math.sin(oa) * 65;
            }
            continue;
          }
          if (m.attackCooldown > 0) m.attackCooldown -= dt;
          if (m.buffTimer > 0) m.buffTimer -= dt;
          if (m.hitFlashTimer > 0) m.hitFlashTimer -= dt;

          const charged = m.buffTimer > 0;
          const detectRange = charged ? 360 : 260;
          const speed = BASE_SPEED + f.speedStacks * 10 + (charged ? 90 : 0);
          const dmg = baseDmg * (charged ? 2 : 1);

          let mTarget: ServerFighter | null = null;
          let mMonTarget: ServerMonster | null = null;
          let bestDist = Infinity;
          for (const cand of this.fighters) {
            if (cand.id === f.id || !cand.alive) continue;
            if (Math.hypot(cand.x - f.x, cand.y - f.y) <= detectRange) {
              const dm = Math.hypot(cand.x - m.x, cand.y - m.y);
              if (dm < bestDist) {
                bestDist = dm;
                mTarget = cand;
              }
            }
          }
          if (!mTarget) {
            for (const monCand of this.monsters) {
              if (!monCand.alive) continue;
              if (Math.hypot(monCand.x - f.x, monCand.y - f.y) <= detectRange) {
                const dmm = Math.hypot(monCand.x - m.x, monCand.y - m.y);
                if (dmm < bestDist) {
                  bestDist = dmm;
                  mMonTarget = monCand;
                }
              }
            }
          }

          const resolvedMinionTarget = mTarget || mMonTarget;
          if (resolvedMinionTarget) {
            const ang = Math.atan2(resolvedMinionTarget.y - m.y, resolvedMinionTarget.x - m.x);
            if (bestDist > resolvedMinionTarget.radius + m.radius + 6) {
              m.x += Math.cos(ang) * speed * dt;
              m.y += Math.sin(ang) * speed * dt;
            }
            if (bestDist <= resolvedMinionTarget.radius + m.radius + 14 && m.attackCooldown <= 0) {
              m.attackCooldown = baseInterval;
              if (mMonTarget) {
                this.applyMonsterDamage(mMonTarget, dmg, f);
              } else if (mTarget) {
                this.applyDamage(f, mTarget, dmg, 'Undead Command');
              }
            }
          } else if (m.commandTarget && m.commandTarget.timer > 0) {
            m.commandTarget.timer -= dt;
            const cdx = m.commandTarget.x - m.x;
            const cdy = m.commandTarget.y - m.y;
            if (Math.hypot(cdx, cdy) > 12) {
              const ca = Math.atan2(cdy, cdx);
              m.x += Math.cos(ca) * speed * dt;
              m.y += Math.sin(ca) * speed * dt;
            }
          } else {
            const oa = (i / 5) * Math.PI * 2 + Date.now() * 0.0022;
            const dx = f.x + Math.cos(oa) * 65 - m.x;
            const dy = f.y + Math.sin(oa) * 65 - m.y;
            const od = Math.hypot(dx, dy);
            if (od > 4) {
              const stepDist = Math.min(od, speed * dt);
              m.x += (dx / od) * stepDist;
              m.y += (dy / od) * stepDist;
            }
          }
        }
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      const owner = this.fighters.find((f) => f.id === p.ownerId) || null;

      if (p.isNetProjectile) {
        if (p.life <= 0 || isPointBlocked(p.x, p.y, 10)) {
          this.netTraps.push({ id: this.nextEntityId++, ownerId: p.ownerId, x: p.x, y: p.y, radius: 34, life: 6.0 });
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      let removeProj = p.life <= 0 || isPointBlocked(p.x, p.y, p.radius * 0.4);
      if (!removeProj) {
        for (const t of this.fighters) {
          if (t.id === p.ownerId || !t.alive || p.hitIds[t.id]) continue;
          const dist = Math.hypot(t.x - p.x, t.y - p.y);
          if (dist <= t.radius + p.radius) {
            p.hitIds[t.id] = true;
            let dmg = p.damage;
            if (p.isLastBullet && dist <= 12) {
              dmg = 360;
              this.pendingEvents.push({
                kind: 'text',
                payload: { x: t.x, y: t.y - 14, text: 'DIRECT CENTER!', color: '#facc15' },
              });
            }
            this.applyDamage(owner, t, dmg, p.abilityName, {
              isBasicAttack: p.isBasicAttack,
              ignoreDefense: p.ignoreDefense,
              ignoreDodge: p.ignoreDodge,
              ignoreBetaImmunity: p.ignoreBetaImmunity,
            });
            if (p.appliesMark && t.alive) {
              if (this.applyEffect(t, 'mark', { duration: 5.0, potency: 0.25, sourceId: p.ownerId })) {
                this.pendingEvents.push({
                  kind: 'text',
                  payload: { x: t.x, y: t.y - 12, text: 'MARKED 5s', color: '#ef4444' },
                });
              }
            }
            if ((p.chillDuration || 0) > 0 && t.alive) {
              this.applyEffect(t, 'slow', { duration: p.chillDuration || 1.0, potency: 0.35, sourceId: p.ownerId });
            }
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
      }
      if (!removeProj && this.iceWalls.length > 0) {
        for (let wi = this.iceWalls.length - 1; wi >= 0; wi -= 1) {
          const wall = this.iceWalls[wi];
          if (wall.ownerId === p.ownerId) continue;
          const wdx = p.x - wall.x;
          const wdy = p.y - wall.y;
          const wc = Math.cos(-wall.angle);
          const ws = Math.sin(-wall.angle);
          const lx = wdx * wc - wdy * ws;
          const ly = wdx * ws + wdy * wc;
          if (Math.abs(lx) <= wall.halfLen + p.radius && Math.abs(ly) <= wall.thickness * 0.5 + p.radius) {
            wall.hp -= Math.max(15, p.damage || 25);
            wall.hitFlashTimer = 0.1;
            if (wall.hp <= 0) {
              this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: wall.x, y: wall.y, maxRadius: 68, color: '#7dd3fc', life: 0.35 } });
              this.iceWalls.splice(wi, 1);
            }
            if (!p.isLastBullet) {
              removeProj = true;
              break;
            }
          }
        }
      }
      if (!removeProj) {
        for (const mon of this.monsters) {
          if (!mon.alive || p.hitIds[mon.id]) continue;
          if (Math.hypot(mon.x - p.x, mon.y - p.y) <= mon.radius + p.radius) {
            p.hitIds[mon.id] = true;
            this.applyMonsterDamage(mon, p.damage, owner);
            if (!p.pierce) {
              removeProj = true;
              break;
            }
          }
        }
        if (!removeProj && this.chest.alive && !p.hitIds[this.chest.id]) {
          if (Math.hypot(this.chest.x - p.x, this.chest.y - p.y) <= this.chest.radius + p.radius) {
            p.hitIds[this.chest.id] = true;
            this.applyChestDamage(p.damage, owner);
            if (!p.pierce) {
              removeProj = true;
            }
          }
        }
      }
      if (!removeProj) {
        for (const fOwner of this.fighters) {
          if (fOwner.id === p.ownerId) continue;
          for (const m of fOwner.minions) {
            if (!m.alive) continue;
            if (Math.hypot(m.x - p.x, m.y - p.y) <= m.radius + p.radius) {
              this.applyMinionDamage(m, p.damage);
              if (!p.pierce) {
                removeProj = true;
                break;
              }
            }
          }
          if (removeProj) break;
        }
      }
      if (removeProj) {
        this.projectiles.splice(i, 1);
      }
    }

    for (let nt = this.netTraps.length - 1; nt >= 0; nt -= 1) {
      const trap = this.netTraps[nt];
      trap.life -= dt;
      let triggered = false;
      for (const foe of this.fighters) {
        if (foe.id === trap.ownerId || !foe.alive || foe.spawnShieldTimer > 0) continue;
        if (Math.hypot(foe.x - trap.x, foe.y - trap.y) <= trap.radius + foe.radius) {
          this.applyStun(foe, 1.8);
          this.pendingEvents.push({
            kind: 'text',
            payload: { x: foe.x, y: foe.y - 12, text: 'NETTED 1.8s', color: '#facc15' },
          });
          triggered = true;
          break;
        }
      }
      if (triggered || trap.life <= 0) {
        this.netTraps.splice(nt, 1);
      }
    }

    for (let se = this.soulEaters.length - 1; se >= 0; se -= 1) {
      const tether = this.soulEaters[se];
      const xeno = this.fighters.find((f) => f.id === tether.ownerId);
      const victimFighter = tether.isMonsterTarget ? null : this.fighters.find((f) => f.id === tether.targetId);
      const victimMonster = tether.isMonsterTarget ? this.monsters.find((m) => m.id === tether.targetId) : null;
      const victim = victimFighter || victimMonster;
      if (
        !xeno ||
        !xeno.alive ||
        !victim ||
        !victim.alive ||
        (victimFighter && victimFighter.spawnShieldTimer > 0) ||
        Math.hypot(victim.x - xeno.x, victim.y - xeno.y) > 360
      ) {
        this.soulEaters.splice(se, 1);
        continue;
      }
      tether.life -= dt;
      tether.tickClock += dt;
      if (tether.tickClock >= 0.3) {
        tether.tickClock -= 0.3;
        const rem = victimMonster
          ? this.applyMonsterDamage(victimMonster, 22, xeno)
          : this.applyDamage(xeno, victimFighter!, 22, 'Soul Eater');
        if (rem > 0 && xeno.alive) xeno.hp = Math.min(xeno.maxHp, xeno.hp + rem);
      }
      if (tether.life <= 0) {
        this.soulEaters.splice(se, 1);
      }
    }

    for (let et = this.electricTraps.length - 1; et >= 0; et -= 1) {
      const eTrap = this.electricTraps[et];
      eTrap.life -= dt;
      if (eTrap.armDelay > 0) {
        eTrap.armDelay -= dt;
        continue;
      }
      const eOwner = this.fighters.find((f) => f.id === eTrap.ownerId) || null;
      let eTriggered = false;
      for (const eFoe of this.fighters) {
        if (eFoe.id === eTrap.ownerId || !eFoe.alive || eFoe.spawnShieldTimer > 0) continue;
        if (Math.hypot(eFoe.x - eTrap.x, eFoe.y - eTrap.y) <= eTrap.radius + eFoe.radius) {
          this.applyDamage(eOwner, eFoe, eTrap.damage, 'Electric Trap');
          this.applyStun(eFoe, 0.95);
          this.pendingEvents.push({ kind: 'vfx', payload: { type: 'emperor_burst', x: eTrap.x, y: eTrap.y, maxRadius: eTrap.radius * 1.15, color: '#fde047', life: 0.35 } });
          eTriggered = true;
          break;
        }
      }
      if (eTriggered || eTrap.life <= 0) this.electricTraps.splice(et, 1);
    }

    for (let ff = this.frozenFields.length - 1; ff >= 0; ff -= 1) {
      const field = this.frozenFields[ff];
      field.life -= dt;
      field.tickClock -= dt;
      const fOwnerGl = this.fighters.find((f) => f.id === field.ownerId) || null;
      if (field.tickClock <= 0) {
        field.tickClock = 0.6;
        for (const gf of this.fighters) {
          if (gf.id === field.ownerId || !gf.alive) continue;
          if (Math.hypot(gf.x - field.x, gf.y - field.y) <= field.radius + gf.radius) {
            this.applyDamage(fOwnerGl, gf, field.damage, 'Frozen Field');
            if (gf.alive) this.applyEffect(gf, 'slow', { duration: 1.0, potency: 0.35, sourceId: field.ownerId });
          }
        }
        for (const fm of this.monsters) {
          if (fm.alive && Math.hypot(fm.x - field.x, fm.y - field.y) <= field.radius + fm.radius) {
            this.applyMonsterDamage(fm, field.damage, fOwnerGl);
            if (fm.alive) this.applyEffect(fm, 'slow', { duration: 1.0, potency: 0.35, sourceId: field.ownerId });
          }
        }
      }
      if (field.life <= 0) this.frozenFields.splice(ff, 1);
    }

    for (let iw = this.iceWalls.length - 1; iw >= 0; iw -= 1) {
      const wItem = this.iceWalls[iw];
      wItem.life -= dt;
      if (wItem.hitFlashTimer > 0) wItem.hitFlashTimer -= dt;
      for (const fMove of this.fighters) {
        if (!fMove.alive || fMove.id === wItem.ownerId) continue;
        const dxw = fMove.x - wItem.x;
        const dyw = fMove.y - wItem.y;
        const cw = Math.cos(-wItem.angle);
        const sw = Math.sin(-wItem.angle);
        const lx = dxw * cw - dyw * sw;
        const ly = dxw * sw + dyw * cw;
        const limitY = wItem.thickness * 0.5 + fMove.radius;
        if (Math.abs(lx) <= wItem.halfLen + fMove.radius && Math.abs(ly) < limitY) {
          const pushSign = ly >= 0 ? 1 : -1;
          const pushAmt = limitY - Math.abs(ly);
          const nAng = wItem.angle + Math.PI / 2;
          fMove.x += Math.cos(nAng) * pushAmt * pushSign;
          fMove.y += Math.sin(nAng) * pushAmt * pushSign;
        }
      }
      if (wItem.life <= 0 || wItem.hp <= 0) this.iceWalls.splice(iw, 1);
    }

    for (let sci = this.shadowClones.length - 1; sci >= 0; sci -= 1) {
      const clone = this.shadowClones[sci];
      clone.life -= dt;
      if (clone.attackCd > 0) clone.attackCd -= dt;
      if (clone.hitFlashTimer > 0) clone.hitFlashTimer -= dt;
      const scOwner = this.fighters.find((f) => f.id === clone.ownerId) || null;
      let scTarget: ServerFighter | null = null;
      let scBestD = 340;
      for (const f of this.fighters) {
        if (f.id === clone.ownerId || !f.alive) continue;
        const d = Math.hypot(f.x - clone.x, f.y - clone.y);
        if (d <= scBestD) { scBestD = d; scTarget = f; }
      }
      if (scTarget) {
        const sca = Math.atan2(scTarget.y - clone.y, scTarget.x - clone.x);
        clone.angle = sca;
        if (scBestD > scTarget.radius + clone.radius + 8) {
          clone.x += Math.cos(sca) * 285 * dt;
          clone.y += Math.sin(sca) * 285 * dt;
        } else if (clone.attackCd <= 0) {
          clone.attackCd = 0.7;
          this.pendingEvents.push({ kind: 'vfx', payload: { type: 'arc', x: clone.x, y: clone.y, angle: sca, arc: 1.5, radius: 64, color: '#9333ea', life: 0.18 } });
          this.applyDamage(scOwner, scTarget, clone.damage, 'Shadow Clone');
        }
      }
      if (clone.life <= 0 || clone.hp <= 0) {
        if (scOwner) {
          this.pendingEvents.push({ kind: 'vfx', payload: { type: 'ring', x: clone.x, y: clone.y, maxRadius: 95, color: '#9333ea', life: 0.35 } });
          for (const kfoe of this.fighters) {
            if (kfoe.id === clone.ownerId || !kfoe.alive) continue;
            if (Math.hypot(kfoe.x - clone.x, kfoe.y - clone.y) <= 95 + kfoe.radius) {
              this.applyDamage(scOwner, kfoe, clone.explosionDamage, 'Clone Burst');
            }
          }
        }
        this.shadowClones.splice(sci, 1);
      }
    }

    for (let bi = this.beasts.length - 1; bi >= 0; bi -= 1) {
      const beast = this.beasts[bi];
      beast.life -= dt;
      if (beast.attackCd > 0) beast.attackCd -= dt;
      if (beast.hitFlashTimer > 0) beast.hitFlashTimer -= dt;
      const bOwner = this.fighters.find((f) => f.id === beast.ownerId) || null;
      if (bOwner && bOwner.alive && bOwner.regenAuraTimer > 0) {
        beast.hp = Math.min(beast.maxHp, beast.hp + 25 * dt);
      }
      let bTargetF: ServerFighter | null = null;
      let bTargetM: ServerMonster | null = null;
      let bBestD = 420;
      for (const f of this.fighters) {
        if (f.id === beast.ownerId || !f.alive) continue;
        const d = Math.hypot(f.x - beast.x, f.y - beast.y);
        if (d <= bBestD) { bBestD = d; bTargetF = f; }
      }
      if (!bTargetF) {
        bBestD = 320;
        for (const m of this.monsters) {
          if (!m.alive) continue;
          const d = Math.hypot(m.x - beast.x, m.y - beast.y);
          if (d <= bBestD) { bBestD = d; bTargetM = m; }
        }
      }
      const bTarget = bTargetF || bTargetM;
      if (bTarget) {
        const ba = Math.atan2(bTarget.y - beast.y, bTarget.x - beast.x);
        beast.angle = ba;
        if (bBestD > bTarget.radius + beast.radius + 8) {
          beast.x += Math.cos(ba) * beast.speed * dt;
          beast.y += Math.sin(ba) * beast.speed * dt;
        } else if (beast.attackCd <= 0) {
          beast.attackCd = beast.attackInterval;
          this.pendingEvents.push({ kind: 'vfx', payload: { type: 'arc', x: beast.x, y: beast.y, angle: ba, arc: 1.5, radius: beast.radius + 36, color: '#22ff88', life: 0.18 } });
          if (bTargetF) {
            this.applyDamage(bOwner, bTargetF, beast.damage, beast.isAlpha ? 'Ancient Beast' : 'Hunting Beast');
            if (beast.isAlpha && bTargetF.alive) this.applyStun(bTargetF, 0.35);
          } else if (bTargetM) {
            this.applyMonsterDamage(bTargetM, beast.damage, bOwner);
          }
        }
      } else if (bOwner && bOwner.alive) {
        const fd = Math.hypot(bOwner.x - beast.x, bOwner.y - beast.y);
        if (fd > 75) {
          const fa = Math.atan2(bOwner.y - beast.y, bOwner.x - beast.x);
          beast.angle = fa;
          beast.x += Math.cos(fa) * beast.speed * 0.85 * dt;
          beast.y += Math.sin(fa) * beast.speed * 0.85 * dt;
        }
      }
      if (beast.life <= 0 || beast.hp <= 0) this.beasts.splice(bi, 1);
    }

    this.updateMonstersAndChest(dt);
    this.updatePowerups(dt);
  }

  public getSnapshot() {
    return {
      code: this.code,
      fillBots: this.fillBots,
      matchTimeRemaining: this.matchTimeRemaining,
      matchOver: this.matchOver,
      monochrome: this.monochromeTimer > 0,
      activeEvent: this.activeEvent
        ? {
            id: this.activeEvent.id,
            label: this.activeEvent.label,
            color: this.activeEvent.color,
            remaining: Math.round(this.activeEvent.remaining * 10) / 10,
          }
        : null,
      fighters: this.fighters.map((f) => ({
        id: f.id,
        name: f.name,
        heroId: f.heroId,
        isBot: f.isBot,
        x: Math.round(f.x * 10) / 10,
        y: Math.round(f.y * 10) / 10,
        angle: Math.round(f.angle * 1000) / 1000,
        level: f.level,
        xp: f.xp,
        xpToNext: f.xpToNext,
        skillPoints: f.skillPoints,
        skillRanks: f.skillRanks,
        hp: Math.round(f.hp),
        maxHp: f.maxHp,
        energy: Math.round(f.energy),
        maxEnergy: f.maxEnergy,
        alive: f.alive,
        respawnTimer: Math.round(f.respawnTimer * 10) / 10,
        spawnShieldTimer: f.spawnShieldTimer,
        hitFlashTimer: f.hitFlashTimer,
        stunTimer: f.stunTimer,
        freezeTimer: Math.round(f.freezeTimer * 10) / 10,
        rootSnareTimer: Math.round(f.rootSnareTimer * 10) / 10,
        chillTimer: Math.round(f.chillTimer * 10) / 10,
        stealthTimer: Math.round(f.stealthTimer * 10) / 10,
        speedBoostTimer: Math.round(f.speedBoostTimer * 10) / 10,
        regenAuraTimer: Math.round(f.regenAuraTimer * 10) / 10,
        selfRootTimer: f.selfRootTimer,
        afterimageTimer: f.afterimageTimer,
        evadeTimer: f.evadeTimer,
        markedTimer: f.markedTimer,
        damageBuffTimer: Math.round(f.damageBuffTimer * 10) / 10,
        corruptedLook: f.corruptedLook,
        speedStacks: f.speedStacks,
        swordCharge: f.swordCharge,
        emperorMeter: Math.round(f.emperorMeter),
        emperorForm: f.emperorForm,
        unleashImmunityTimer: f.unleashImmunityTimer,
        ammo: f.ammo,
        maxAmmo: f.maxAmmo,
        hawkEyeHits: f.hawkEyeHits,
        rapidDrawCharging: f.rapidDrawCharging,
        shadowEnergy: Math.round(f.shadowEnergy),
        electricCharge: Math.round(f.electricCharge),
        natureEnergy: Math.round(f.natureEnergy),
        rageForm: f.rageForm,
        rageFormTimer: Math.round(f.rageFormTimer * 10) / 10,
        divineBlessingTimer: Math.round(f.divineBlessingTimer * 10) / 10,
        kills: f.kills,
        deaths: f.deaths,
        damageDealt: Math.round(f.damageDealt),
        cooldowns: f.cooldowns,
        cosmetics: f.cosmetics,
        combatStats: f.combatStats,
        shieldHp: Math.round(f.shieldHp || 0),
        effects: f.effects
          .filter((ef) => ef.remaining > 0)
          .map((ef) => ({
            id: ef.id,
            remaining: Math.round(ef.remaining * 10) / 10,
            duration: Math.round((ef.duration || ef.remaining) * 10) / 10,
            stacks: ef.stacks || 1,
            potency: ef.potency || 0,
            shieldAmount: ef.shieldAmount || 0,
          })),
        minions: f.minions.map((m) => ({
          index: m.index,
          x: Math.round(m.x),
          y: Math.round(m.y),
          radius: m.radius,
          alive: m.alive,
          buffTimer: m.buffTimer,
          hitFlashTimer: m.hitFlashTimer,
        })),
      })),
      projectiles: this.projectiles.map((p) => ({
        id: p.id,
        x: Math.round(p.x),
        y: Math.round(p.y),
        vx: p.vx,
        vy: p.vy,
        angle: p.angle,
        radius: p.radius,
        color: p.color,
        pierce: p.pierce,
        isLastBullet: p.isLastBullet,
      })),
      netTraps: this.netTraps.map((nt) => ({
        x: Math.round(nt.x),
        y: Math.round(nt.y),
        radius: nt.radius,
      })),
      soulEaters: this.soulEaters.map((se) => ({
        ownerId: se.ownerId,
        targetId: se.targetId,
      })),
      shadowClones: this.shadowClones.map((c) => ({
        id: c.id,
        ownerId: c.ownerId,
        x: Math.round(c.x),
        y: Math.round(c.y),
        angle: c.angle,
        radius: c.radius,
        hp: Math.round(c.hp),
        maxHp: c.maxHp,
        hitFlashTimer: c.hitFlashTimer,
      })),
      electricTraps: this.electricTraps.map((t) => ({
        ownerId: t.ownerId,
        x: Math.round(t.x),
        y: Math.round(t.y),
        radius: t.radius,
        armDelay: t.armDelay,
      })),
      frozenFields: this.frozenFields.map((ff) => ({
        ownerId: ff.ownerId,
        x: Math.round(ff.x),
        y: Math.round(ff.y),
        radius: ff.radius,
        life: Math.round(ff.life * 10) / 10,
      })),
      iceWalls: this.iceWalls.map((w) => ({
        id: w.id,
        ownerId: w.ownerId,
        x: Math.round(w.x),
        y: Math.round(w.y),
        angle: w.angle,
        halfLen: w.halfLen,
        thickness: w.thickness,
        hp: Math.round(w.hp),
        maxHp: w.maxHp,
        hitFlashTimer: w.hitFlashTimer,
      })),
      beasts: this.beasts.map((b) => ({
        id: b.id,
        ownerId: b.ownerId,
        isAlpha: b.isAlpha,
        x: Math.round(b.x),
        y: Math.round(b.y),
        angle: b.angle,
        radius: b.radius,
        hp: Math.round(b.hp),
        maxHp: b.maxHp,
        hitFlashTimer: b.hitFlashTimer,
      })),
      monsters: this.monsters.map((m) => ({
        id: m.id,
        type: m.type,
        x: Math.round(m.x * 10) / 10,
        y: Math.round(m.y * 10) / 10,
        angle: Math.round(m.angle * 1000) / 1000,
        hp: Math.round(m.hp),
        alive: m.alive,
        state: m.state,
        windupTimer: Math.round(m.windupTimer * 100) / 100,
        windupMax: m.windupMax,
        pendingAttack: m.pendingAttack,
        telegraphRadius: m.telegraphRadius,
        telegraphAngle: m.telegraphAngle,
        hitFlashTimer: m.hitFlashTimer,
        attackAnimTimer: m.attackAnimTimer,
        deathAnimTimer: m.deathAnimTimer,
        deathX: Math.round(m.deathX),
        deathY: Math.round(m.deathY),
        shieldHp: Math.round(m.shieldHp || 0),
        effects: m.effects
          .filter((ef) => ef.remaining > 0)
          .map((ef) => ({
            id: ef.id,
            remaining: Math.round(ef.remaining * 10) / 10,
            duration: Math.round((ef.duration || ef.remaining) * 10) / 10,
            stacks: ef.stacks || 1,
            potency: ef.potency || 0,
            shieldAmount: ef.shieldAmount || 0,
          })),
      })),
      xpOrbs: this.xpOrbs.map((o) => ({
        id: o.id,
        x: Math.round(o.x),
        y: Math.round(o.y),
        radius: o.radius,
        xp: o.xp,
      })),
      powerups: this.powerups.map((p) => ({
        id: p.id,
        type: p.type,
        x: Math.round(p.x),
        y: Math.round(p.y),
        radius: p.radius,
        life: Math.round(p.life * 10) / 10,
      })),
      chest: {
        id: this.chest.id,
        x: this.chest.x,
        y: this.chest.y,
        radius: this.chest.radius,
        hp: Math.round(this.chest.hp),
        maxHp: this.chest.maxHp,
        alive: this.chest.alive,
        hitFlashTimer: this.chest.hitFlashTimer,
        deathAnimTimer: this.chest.deathAnimTimer,
      },
    };
  }
}

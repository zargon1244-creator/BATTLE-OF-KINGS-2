/**
 * BATTLE OF KINGS — Server-Side Customization Catalog, Ownership Ledger & Validation
 * Prevents clients from granting themselves unowned items, skins, emblems, or upgrades,
 * computes authoritative hero combat stats, and separates cosmetics from combat stats.
 */
import fs from 'fs';
import path from 'path';

export interface EquipmentStats {
  maxHpBonus?: number;
  attackPct?: number;
  speedBonus?: number;
  defenseBonus?: number;
  energyCapBonus?: number;
  energyRegenBonus?: number;
  cdrPct?: number;
  monsterDmgPct?: number;
  lifestealPct?: number;
  executionerPct?: number;
  farmBonusPct?: number;
}

export interface UpgradeDef {
  id: string;
  maxLevel: number;
  perLevel: number;
  costs: number[];
  requiresEnergy: boolean;
}

export interface CatalogItemDef {
  id: string;
  cost: number;
  starter: boolean;
  slotType?: 'weapon_acc' | 'armor' | 'boots' | 'accessory';
  requiresEnergy?: boolean;
  stats?: EquipmentStats;
}

export interface LoadoutPayload {
  hero_id: string;
  name?: string;
  equipment: Record<string, string | null>;
  emblems: Array<string | null>;
  skin_id: string;
  build_items: string[];
}

export interface ComputedHeroStats {
  usesEnergy: boolean;
  maxHp: number;
  attackMult: number;
  attackPct: number;
  speedBonus: number;
  defense: number;
  maxEnergy: number;
  energyRegen: number;
  cdrPct: number;
  monsterDmgPct: number;
  lifestealPct: number;
  executionerPct: number;
  farmBonusPct: number;
}

export interface FighterCosmetics {
  skinId: string;
  mainEmblemId: string;
  secondaryEmblemId: string | null;
}

export interface StoredPlayerProfile {
  player_id: string;
  coins: number;
  unlockedHeroes: string[];
  owned_items: string[];
  owned_skins: string[];
  owned_emblems: string[];
  hero_upgrades: Record<string, Record<string, number>>;
  hero_loadouts: Record<
    string,
    {
      active_loadout: string;
      loadouts: Record<string, LoadoutPayload>;
    }
  >;
}

const STAT_CAPS = {
  maxHpBonus: 220,
  attackPct: 0.30,
  speedBonus: 55,
  defenseBonus: 8,
  energyCapBonus: 60,
  energyRegenBonus: 6.0,
  cdrPct: 0.22,
  monsterDmgPct: 0.35,
  lifestealPct: 0.12,
  executionerPct: 0.25,
  farmBonusPct: 0.35,
};

export const HERO_COSTS: Record<string, number> = {
  sovereign: 0,
  xeno: 900,
  beta: 1000,
  jonathan: 1200,
  phantom: 1500,
  volt: 1500,
  glacius: 1500,
  dreadroot: 1500,
  rage: 1800,
};

export const UPGRADE_DEFS: UpgradeDef[] = [
  { id: 'maxHp', maxLevel: 5, perLevel: 20, costs: [100, 180, 280, 400, 560], requiresEnergy: false },
  { id: 'attackPower', maxLevel: 5, perLevel: 0.03, costs: [120, 220, 340, 480, 650], requiresEnergy: false },
  { id: 'moveSpeed', maxLevel: 5, perLevel: 6, costs: [100, 190, 290, 420, 580], requiresEnergy: false },
  { id: 'energyCap', maxLevel: 5, perLevel: 8, costs: [90, 160, 250, 360, 500], requiresEnergy: true },
  { id: 'energyRegen', maxLevel: 5, perLevel: 0.8, costs: [110, 200, 310, 440, 600], requiresEnergy: true },
  { id: 'cooldownReduction', maxLevel: 5, perLevel: 0.025, costs: [130, 240, 360, 520, 700], requiresEnergy: false },
];

export const EQUIPMENT_DEFS: CatalogItemDef[] = [
  { id: 'eq_warrior_pendant', cost: 0, starter: true, slotType: 'accessory', stats: { attackPct: 0.06 } },
  { id: 'eq_guardian_core', cost: 0, starter: true, slotType: 'armor', stats: { maxHpBonus: 55, defenseBonus: 2 } },
  { id: 'eq_swift_boots', cost: 0, starter: true, slotType: 'boots', stats: { speedBonus: 14 } },
  { id: 'eq_energy_crystal', cost: 320, starter: false, slotType: 'accessory', requiresEnergy: true, stats: { energyRegenBonus: 2.0, energyCapBonus: 16 } },
  { id: 'eq_cooldown_ring', cost: 480, starter: false, slotType: 'accessory', stats: { cdrPct: 0.07 } },
  { id: 'eq_blade_charm', cost: 0, starter: true, slotType: 'weapon_acc', stats: { attackPct: 0.04, speedBonus: 6 } },
  { id: 'eq_royal_edge', cost: 680, starter: false, slotType: 'weapon_acc', stats: { attackPct: 0.09, cdrPct: 0.04 } },
  { id: 'eq_titan_plate', cost: 540, starter: false, slotType: 'armor', stats: { maxHpBonus: 95, defenseBonus: 4 } },
  { id: 'eq_phantom_treads', cost: 460, starter: false, slotType: 'boots', stats: { speedBonus: 22, cdrPct: 0.03 } },
  { id: 'eq_vital_seal', cost: 300, starter: false, slotType: 'accessory', stats: { maxHpBonus: 45, defenseBonus: 1 } },
];

export const BUILD_ITEM_DEFS: CatalogItemDef[] = [
  { id: 'bi_berserker', cost: 0, starter: true, stats: { attackPct: 0.14, maxHpBonus: -40 } },
  { id: 'bi_survivor', cost: 0, starter: true, stats: { maxHpBonus: 75, defenseBonus: 2 } },
  { id: 'bi_hunter', cost: 0, starter: true, stats: { monsterDmgPct: 0.25 } },
  { id: 'bi_vampire', cost: 360, starter: false, stats: { lifestealPct: 0.08 } },
  { id: 'bi_runner', cost: 0, starter: true, stats: { speedBonus: 20 } },
  { id: 'bi_energy_master', cost: 280, starter: false, requiresEnergy: true, stats: { energyRegenBonus: 2.8, energyCapBonus: 18 } },
  { id: 'bi_treasure_hunter', cost: 420, starter: false, stats: { farmBonusPct: 0.25 } },
  { id: 'bi_executioner', cost: 550, starter: false, stats: { executionerPct: 0.18 } },
];

export const EMBLEM_DEFS: CatalogItemDef[] = [
  { id: 'crown', cost: 0, starter: true },
  { id: 'sword', cost: 150, starter: false },
  { id: 'skull', cost: 240, starter: false },
  { id: 'shield', cost: 160, starter: false },
  { id: 'star', cost: 260, starter: false },
  { id: 'flame', cost: 420, starter: false },
  { id: 'lightning', cost: 450, starter: false },
  { id: 'dragon', cost: 720, starter: false },
  { id: 'king', cost: 850, starter: false },
  { id: 'legend', cost: 1100, starter: false },
];

export const SKIN_DEFS: CatalogItemDef[] = [
  { id: 'default', cost: 0, starter: true },
  { id: 'cobalt_variant', cost: 220, starter: false },
  { id: 'emerald_variant', cost: 240, starter: false },
  { id: 'cyber_cyan', cost: 420, starter: false },
  { id: 'neon_magenta', cost: 440, starter: false },
  { id: 'amethyst_rare', cost: 520, starter: false },
  { id: 'crimson_epic', cost: 780, starter: false },
  { id: 'sovereign_gold', cost: 1200, starter: false },
];

const STARTER_ITEMS = [
  ...EQUIPMENT_DEFS.filter((d) => d.starter).map((d) => d.id),
  ...BUILD_ITEM_DEFS.filter((d) => d.starter).map((d) => d.id),
];
const STARTER_EMBLEMS = EMBLEM_DEFS.filter((d) => d.starter).map((d) => d.id);
const STARTER_SKINS = SKIN_DEFS.filter((d) => d.starter).map((d) => d.id);

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function defaultUpgradesMap(): Record<string, number> {
  return {
    maxHp: 0,
    attackPower: 0,
    moveSpeed: 0,
    energyCap: 0,
    energyRegen: 0,
    cooldownReduction: 0,
  };
}

function createDefaultHeroLoadout(heroId: string, name: string): LoadoutPayload {
  const buildItems =
    name === 'Damage'
      ? ['bi_berserker', 'bi_runner']
      : name === 'Survival'
        ? ['bi_survivor']
        : name === 'Farming'
          ? ['bi_hunter', 'bi_runner']
          : ['bi_survivor', 'bi_runner'];
  return {
    hero_id: heroId,
    name,
    equipment: {
      weapon_acc: 'eq_blade_charm',
      armor: 'eq_guardian_core',
      boots: 'eq_swift_boots',
      acc1: 'eq_warrior_pendant',
      acc2: null,
    },
    emblems: ['crown', null],
    skin_id: 'default',
    build_items: buildItems,
  };
}

export function createDefaultProfile(playerId: string): StoredPlayerProfile {
  const heroIds = ['sovereign', 'beta', 'xeno', 'jonathan', 'phantom', 'volt', 'glacius', 'dreadroot', 'rage'];
  const heroUpgrades: Record<string, Record<string, number>> = {};
  const heroLoadouts: StoredPlayerProfile['hero_loadouts'] = {};
  for (const hid of heroIds) {
    heroUpgrades[hid] = defaultUpgradesMap();
    heroLoadouts[hid] = {
      active_loadout: 'Balanced',
      loadouts: {
        Balanced: createDefaultHeroLoadout(hid, 'Balanced'),
        Damage: createDefaultHeroLoadout(hid, 'Damage'),
        Survival: createDefaultHeroLoadout(hid, 'Survival'),
        Farming: createDefaultHeroLoadout(hid, 'Farming'),
      },
    };
  }
  return {
    player_id: playerId,
    coins: 0,
    unlockedHeroes: ['sovereign'],
    owned_items: [...STARTER_ITEMS],
    owned_skins: [...STARTER_SKINS],
    owned_emblems: [...STARTER_EMBLEMS],
    hero_upgrades: heroUpgrades,
    hero_loadouts: heroLoadouts,
  };
}

export const DEFAULT_COSMETICS: FighterCosmetics = {
  skinId: 'default',
  mainEmblemId: 'crown',
  secondaryEmblemId: null,
};

export const DEFAULT_STATS_FOR_HERO = (heroId: string): ComputedHeroStats => {
  const usesEnergy = heroId === 'sovereign' || heroId === 'glacius' || heroId === 'rage';
  const isRage = heroId === 'rage';
  return {
    usesEnergy,
    maxHp: isRage ? 680 : 500,
    attackMult: 1,
    attackPct: 0,
    speedBonus: isRage ? 25 : 0,
    defense: isRage ? 18 : 10,
    maxEnergy: usesEnergy ? 100 : 0,
    energyRegen: usesEnergy ? 9 : 0,
    cdrPct: 0,
    monsterDmgPct: 0,
    lifestealPct: 0,
    executionerPct: 0,
    farmBonusPct: 0,
  };
};

/**
 * Validates requested loadout & hero upgrades strictly against server-owned records.
 * Unowned items/skins/emblems or unpurchased upgrade levels are stripped/ignored.
 */
export function validateLoadoutAgainstProfile(
  profile: StoredPlayerProfile | null,
  heroId: string,
  requestedLoadout?: Partial<LoadoutPayload> | null,
): { cosmetics: FighterCosmetics; stats: ComputedHeroStats; sanitizedLoadout: LoadoutPayload } {
  const safeHeroId = HERO_COSTS[heroId] !== undefined ? heroId : 'sovereign';
  const usesEnergy = safeHeroId === 'sovereign' || safeHeroId === 'glacius' || safeHeroId === 'rage';

  const ownedItems = new Set<string>(profile?.owned_items || STARTER_ITEMS);
  const ownedSkins = new Set<string>(profile?.owned_skins || STARTER_SKINS);
  const ownedEmblems = new Set<string>(profile?.owned_emblems || STARTER_EMBLEMS);
  const upgrades = profile?.hero_upgrades?.[safeHeroId] || defaultUpgradesMap();

  const fallback =
    profile?.hero_loadouts?.[safeHeroId]?.loadouts?.[profile.hero_loadouts[safeHeroId].active_loadout] ||
    createDefaultHeroLoadout(safeHeroId, 'Balanced');

  const req = requestedLoadout || fallback;

  // Validate cosmetics separately from combat calculations
  const requestedSkin = typeof req.skin_id === 'string' && ownedSkins.has(req.skin_id) ? req.skin_id : 'default';
  const reqEmblems = Array.isArray(req.emblems) ? req.emblems : fallback.emblems;
  const mainEmb =
    typeof reqEmblems[0] === 'string' && ownedEmblems.has(reqEmblems[0]) ? reqEmblems[0] : 'crown';
  const secEmb =
    typeof reqEmblems[1] === 'string' && ownedEmblems.has(reqEmblems[1]) && reqEmblems[1] !== mainEmb
      ? reqEmblems[1]
      : null;

  // Validate equipment slots (slot compatibility + ownership + no duplicate item stacking)
  const slotAllow: Record<string, string> = {
    weapon_acc: 'weapon_acc',
    armor: 'armor',
    boots: 'boots',
    acc1: 'accessory',
    acc2: 'accessory',
  };
  const sanitizedEq: Record<string, string | null> = {
    weapon_acc: null,
    armor: null,
    boots: null,
    acc1: null,
    acc2: null,
  };
  const usedEq = new Set<string>();
  const reqEq = (req.equipment && typeof req.equipment === 'object' ? req.equipment : fallback.equipment) || {};
  for (const slotKey of Object.keys(slotAllow)) {
    const itemId = reqEq[slotKey];
    if (typeof itemId !== 'string' || !ownedItems.has(itemId) || usedEq.has(itemId)) continue;
    const def = EQUIPMENT_DEFS.find((d) => d.id === itemId);
    if (!def || def.slotType !== slotAllow[slotKey]) continue;
    sanitizedEq[slotKey] = itemId;
    usedEq.add(itemId);
  }

  // Validate build items (ownership, max 4 slots, no duplicates)
  const reqBuild = Array.isArray(req.build_items) ? req.build_items : fallback.build_items;
  const sanitizedBuild: string[] = [];
  const usedBi = new Set<string>();
  for (const biId of reqBuild) {
    if (sanitizedBuild.length >= 4) break;
    if (typeof biId !== 'string' || !ownedItems.has(biId) || usedBi.has(biId)) continue;
    const def = BUILD_ITEM_DEFS.find((d) => d.id === biId);
    if (!def) continue;
    sanitizedBuild.push(biId);
    usedBi.add(biId);
  }

  // Compute combat stats server-side using only validated upgrades + validated equipment + validated build items
  let maxHpBonus = 0;
  let attackPct = 0;
  let speedBonus = 0;
  let defenseBonus = 0;
  let energyCapBonus = 0;
  let energyRegenBonus = 0;
  let cdrPct = 0;
  let monsterDmgPct = 0;
  let lifestealPct = 0;
  let executionerPct = 0;
  let farmBonusPct = 0;

  for (const uDef of UPGRADE_DEFS) {
    const lv = clamp(Math.floor(Number(upgrades[uDef.id]) || 0), 0, uDef.maxLevel);
    if (lv <= 0 || (uDef.requiresEnergy && !usesEnergy)) continue;
    if (uDef.id === 'maxHp') maxHpBonus += lv * uDef.perLevel;
    else if (uDef.id === 'attackPower') attackPct += lv * uDef.perLevel;
    else if (uDef.id === 'moveSpeed') speedBonus += lv * uDef.perLevel;
    else if (uDef.id === 'energyCap') energyCapBonus += lv * uDef.perLevel;
    else if (uDef.id === 'energyRegen') energyRegenBonus += lv * uDef.perLevel;
    else if (uDef.id === 'cooldownReduction') cdrPct += lv * uDef.perLevel;
  }

  const applyStatsObj = (s?: EquipmentStats, requiresEnergy?: boolean) => {
    if (!s || (requiresEnergy && !usesEnergy)) return;
    if (s.maxHpBonus) maxHpBonus += s.maxHpBonus;
    if (s.attackPct) attackPct += s.attackPct;
    if (s.speedBonus) speedBonus += s.speedBonus;
    if (s.defenseBonus) defenseBonus += s.defenseBonus;
    if (s.energyCapBonus) energyCapBonus += s.energyCapBonus;
    if (s.energyRegenBonus) energyRegenBonus += s.energyRegenBonus;
    if (s.cdrPct) cdrPct += s.cdrPct;
    if (s.monsterDmgPct) monsterDmgPct += s.monsterDmgPct;
    if (s.lifestealPct) lifestealPct += s.lifestealPct;
    if (s.executionerPct) executionerPct += s.executionerPct;
    if (s.farmBonusPct) farmBonusPct += s.farmBonusPct;
  };

  for (const eqId of Object.values(sanitizedEq)) {
    if (!eqId) continue;
    const def = EQUIPMENT_DEFS.find((d) => d.id === eqId);
    if (def) applyStatsObj(def.stats, def.requiresEnergy);
  }
  for (const biId of sanitizedBuild) {
    const def = BUILD_ITEM_DEFS.find((d) => d.id === biId);
    if (def) applyStatsObj(def.stats, def.requiresEnergy);
  }

  const clampedHp = clamp(maxHpBonus, -60, STAT_CAPS.maxHpBonus);
  const clampedAtk = clamp(attackPct, 0, STAT_CAPS.attackPct);
  const clampedSpd = clamp(speedBonus, 0, STAT_CAPS.speedBonus);
  const clampedDef = clamp(defenseBonus, 0, STAT_CAPS.defenseBonus);
  const clampedEnCap = usesEnergy ? clamp(energyCapBonus, 0, STAT_CAPS.energyCapBonus) : 0;
  const clampedEnReg = usesEnergy ? clamp(energyRegenBonus, 0, STAT_CAPS.energyRegenBonus) : 0;
  const clampedCdr = clamp(cdrPct, 0, STAT_CAPS.cdrPct);

  return {
    cosmetics: {
      skinId: requestedSkin,
      mainEmblemId: mainEmb,
      secondaryEmblemId: secEmb,
    },
    stats: {
      usesEnergy,
      maxHp: Math.max(250, Math.round((safeHeroId === 'rage' ? 680 : 500) + clampedHp)),
      attackMult: Math.round((1 + clampedAtk) * 1000) / 1000,
      attackPct: Math.round(clampedAtk * 1000) / 1000,
      speedBonus: Math.round((safeHeroId === 'rage' ? 25 : 0) + clampedSpd),
      defense: Math.round((safeHeroId === 'rage' ? 18 : 10) + clampedDef),
      maxEnergy: usesEnergy ? Math.round(100 + clampedEnCap) : 0,
      energyRegen: usesEnergy ? Math.round((9 + clampedEnReg) * 10) / 10 : 0,
      cdrPct: Math.round(clampedCdr * 1000) / 1000,
      monsterDmgPct: Math.round(clamp(monsterDmgPct, 0, STAT_CAPS.monsterDmgPct) * 1000) / 1000,
      lifestealPct: Math.round(clamp(lifestealPct, 0, STAT_CAPS.lifestealPct) * 1000) / 1000,
      executionerPct: Math.round(clamp(executionerPct, 0, STAT_CAPS.executionerPct) * 1000) / 1000,
      farmBonusPct: Math.round(clamp(farmBonusPct, 0, STAT_CAPS.farmBonusPct) * 1000) / 1000,
    },
    sanitizedLoadout: {
      hero_id: safeHeroId,
      name: typeof req.name === 'string' ? req.name.slice(0, 24) : 'Custom',
      equipment: sanitizedEq,
      emblems: [mainEmb, secEmb],
      skin_id: requestedSkin,
      build_items: sanitizedBuild,
    },
  };
}

const DATA_FILE = path.resolve(process.cwd(), '.bok-profiles.json');

export class ServerProfileStore {
  private profiles = new Map<string, StoredPlayerProfile>();

  constructor() {
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw) as Record<string, StoredPlayerProfile>;
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            if (v && v.player_id) this.profiles.set(k, v);
          }
        }
      }
    } catch {
      // Ignore corrupt cache file
    }
  }

  private saveToDisk(): void {
    try {
      const obj: Record<string, StoredPlayerProfile> = {};
      for (const [k, v] of this.profiles.entries()) {
        obj[k] = v;
      }
      fs.writeFileSync(DATA_FILE, JSON.stringify(obj), 'utf8');
    } catch {
      // Ignore disk write failure
    }
  }

  public getOrCreate(playerId: string): StoredPlayerProfile {
    const cleanId = playerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'anon';
    let existing = this.profiles.get(cleanId);
    if (!existing) {
      existing = createDefaultProfile(cleanId);
      this.profiles.set(cleanId, existing);
      this.saveToDisk();
    }
    return existing;
  }

  public get(playerId: string): StoredPlayerProfile | null {
    const cleanId = playerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    return cleanId ? this.profiles.get(cleanId) || null : null;
  }

  public grantReward(playerId: string, coins: number): StoredPlayerProfile | null {
    if (!playerId || coins <= 0) return null;
    const prof = this.getOrCreate(playerId);
    prof.coins = Math.max(0, prof.coins + Math.round(coins));
    this.saveToDisk();
    return prof;
  }

  public performAction(
    playerId: string,
    body: Record<string, unknown>,
  ): { ok: boolean; error?: string; profile: StoredPlayerProfile } {
    const prof = this.getOrCreate(playerId);
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'buy_hero') {
      const heroId = typeof body.heroId === 'string' ? body.heroId : '';
      const cost = HERO_COSTS[heroId];
      if (cost === undefined) return { ok: false, error: 'Unknown hero.', profile: prof };
      if (prof.unlockedHeroes.includes(heroId)) return { ok: true, profile: prof };
      if (prof.coins < cost) return { ok: false, error: 'Not enough coins.', profile: prof };
      prof.coins -= cost;
      prof.unlockedHeroes.push(heroId);
      this.saveToDisk();
      return { ok: true, profile: prof };
    }

    if (action === 'buy_upgrade') {
      const heroId = typeof body.heroId === 'string' ? body.heroId : '';
      const upgradeId = typeof body.upgradeId === 'string' ? body.upgradeId : '';
      if (HERO_COSTS[heroId] === undefined) return { ok: false, error: 'Unknown hero.', profile: prof };
      const uDef = UPGRADE_DEFS.find((u) => u.id === upgradeId);
      if (!uDef) return { ok: false, error: 'Unknown upgrade.', profile: prof };
      if (!prof.hero_upgrades[heroId]) prof.hero_upgrades[heroId] = defaultUpgradesMap();
      const curLv = prof.hero_upgrades[heroId][upgradeId] || 0;
      if (curLv >= uDef.maxLevel) return { ok: false, error: 'Already at max level.', profile: prof };
      const cost = uDef.costs[curLv];
      if (prof.coins < cost) return { ok: false, error: 'Not enough coins.', profile: prof };
      prof.coins -= cost;
      prof.hero_upgrades[heroId][upgradeId] = curLv + 1;
      this.saveToDisk();
      return { ok: true, profile: prof };
    }

    if (action === 'buy_item') {
      const category = typeof body.category === 'string' ? body.category : '';
      const itemId = typeof body.itemId === 'string' ? body.itemId : '';
      if (category === 'equipment' || category === 'build_items') {
        const list = category === 'equipment' ? EQUIPMENT_DEFS : BUILD_ITEM_DEFS;
        const def = list.find((d) => d.id === itemId);
        if (!def) return { ok: false, error: 'Unknown item.', profile: prof };
        if (prof.owned_items.includes(itemId)) return { ok: true, profile: prof };
        if (prof.coins < def.cost) return { ok: false, error: 'Not enough coins.', profile: prof };
        prof.coins -= def.cost;
        prof.owned_items.push(itemId);
        this.saveToDisk();
        return { ok: true, profile: prof };
      }
      if (category === 'emblems') {
        const def = EMBLEM_DEFS.find((d) => d.id === itemId);
        if (!def) return { ok: false, error: 'Unknown emblem.', profile: prof };
        if (prof.owned_emblems.includes(itemId)) return { ok: true, profile: prof };
        if (prof.coins < def.cost) return { ok: false, error: 'Not enough coins.', profile: prof };
        prof.coins -= def.cost;
        prof.owned_emblems.push(itemId);
        this.saveToDisk();
        return { ok: true, profile: prof };
      }
      if (category === 'skins') {
        const def = SKIN_DEFS.find((d) => d.id === itemId);
        if (!def) return { ok: false, error: 'Unknown skin.', profile: prof };
        if (prof.owned_skins.includes(itemId)) return { ok: true, profile: prof };
        if (prof.coins < def.cost) return { ok: false, error: 'Not enough coins.', profile: prof };
        prof.coins -= def.cost;
        prof.owned_skins.push(itemId);
        this.saveToDisk();
        return { ok: true, profile: prof };
      }
      return { ok: false, error: 'Invalid category.', profile: prof };
    }

    if (action === 'save_loadout') {
      const heroId = typeof body.heroId === 'string' ? body.heroId : '';
      const loadoutName = typeof body.loadoutName === 'string' ? body.loadoutName.trim().slice(0, 24) : '';
      const rawLoadout = body.loadout as Partial<LoadoutPayload> | undefined;
      if (HERO_COSTS[heroId] === undefined || !loadoutName || !rawLoadout) {
        return { ok: false, error: 'Invalid loadout payload.', profile: prof };
      }
      const validated = validateLoadoutAgainstProfile(prof, heroId, rawLoadout);
      validated.sanitizedLoadout.name = loadoutName;
      if (!prof.hero_loadouts[heroId]) {
        prof.hero_loadouts[heroId] = { active_loadout: loadoutName, loadouts: {} };
      }
      prof.hero_loadouts[heroId].loadouts[loadoutName] = validated.sanitizedLoadout;
      prof.hero_loadouts[heroId].active_loadout = loadoutName;
      this.saveToDisk();
      return { ok: true, profile: prof };
    }

    if (action === 'delete_loadout') {
      const heroId = typeof body.heroId === 'string' ? body.heroId : '';
      const loadoutName = typeof body.loadoutName === 'string' ? body.loadoutName : '';
      const hl = prof.hero_loadouts[heroId];
      if (!hl || !hl.loadouts[loadoutName] || Object.keys(hl.loadouts).length <= 1) {
        return { ok: false, error: 'Cannot delete the only loadout.', profile: prof };
      }
      delete hl.loadouts[loadoutName];
      if (hl.active_loadout === loadoutName) {
        hl.active_loadout = Object.keys(hl.loadouts)[0];
      }
      this.saveToDisk();
      return { ok: true, profile: prof };
    }

    if (action === 'reset_hero') {
      const heroId = typeof body.heroId === 'string' ? body.heroId : '';
      if (HERO_COSTS[heroId] === undefined) return { ok: false, error: 'Unknown hero.', profile: prof };
      const fresh = createDefaultProfile(prof.player_id);
      prof.hero_loadouts[heroId] = fresh.hero_loadouts[heroId];
      this.saveToDisk();
      return { ok: true, profile: prof };
    }

    return { ok: false, error: 'Unknown action.', profile: prof };
  }
}

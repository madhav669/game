import {
  HANGAR_UPGRADES,
  HangarUpgradeKey,
  MISSION_TEMPLATES,
  MissionType,
  SHIP_SKINS,
  ShipSkinId,
  getHangarUpgrade,
  getHangarUpgradeCost,
  getShipSkin,
} from '../config/upgrades';

export const SAVE_STORAGE_KEY = 'cyber_drift_save_v1';

export interface DailyMission {
  id: string;
  title: string;
  type: MissionType;
  target: number;
  progress: number;
  rewardShards: number;
  rewardGems: number;
  claimed: boolean;
}

export interface Entitlements {
  noAds: boolean;
  coin2x: boolean;
}

export type EntitlementKey = keyof Entitlements;

export interface SaveData {
  version: number;
  shards: number;
  gems: number;
  highestWave: number;
  totalKills: number;
  upgrades: Record<HangarUpgradeKey, number>;
  selectedSkin: ShipSkinId;
  unlockedSkins: ShipSkinId[];
  dailyMissions: DailyMission[];
  lastMissionResetDate: string;
  entitlements: Entitlements;
  muted: boolean;
}

export type SaveListener = (state: SaveData) => void;

export interface MetaCombatBonuses {
  bonusHp: number;
  moveSpeedMult: number;
  damageMult: number;
  critBonus: number;
  magnetMult: number;
}

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const memoryStorage = new Map<string, string>();

const fallbackStorage: KeyValueStorage = {
  getItem: (key) => memoryStorage.get(key) ?? null,
  setItem: (key, value) => {
    memoryStorage.set(key, value);
  },
};

function resolveStorage(): KeyValueStorage {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const probeKey = '__cyber_drift_storage_probe__';
      globalThis.localStorage.setItem(probeKey, '1');
      globalThis.localStorage.removeItem(probeKey);
      return globalThis.localStorage;
    }
  } catch {
    // Fall back to in-memory storage when localStorage is unavailable or blocked.
  }
  return fallbackStorage;
}

function getTodayDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function createDailyMissions(): DailyMission[] {
  return MISSION_TEMPLATES.map((tpl) => ({
    id: tpl.id,
    title: tpl.title,
    type: tpl.type,
    target: tpl.target,
    progress: 0,
    rewardShards: tpl.rewardShards,
    rewardGems: tpl.rewardGems,
    claimed: false,
  }));
}

function createDefaultSave(today = getTodayDateKey()): SaveData {
  return {
    version: 1,
    shards: 100,
    gems: 50,
    highestWave: 0,
    totalKills: 0,
    upgrades: {
      hull: 1,
      thrusters: 1,
      weapons: 1,
      critCore: 1,
      magnetCore: 1,
    },
    selectedSkin: 'cyber_cyan',
    unlockedSkins: ['cyber_cyan'],
    dailyMissions: createDailyMissions(),
    lastMissionResetDate: today,
    entitlements: {
      noAds: false,
      coin2x: false,
    },
    muted: false,
  };
}

function cloneSave(data: SaveData): SaveData {
  return {
    ...data,
    upgrades: { ...data.upgrades },
    unlockedSkins: [...data.unlockedSkins],
    dailyMissions: data.dailyMissions.map((m) => ({ ...m })),
    entitlements: { ...data.entitlements },
  };
}

function isValidSkinId(value: unknown): value is ShipSkinId {
  return (
    typeof value === 'string' && SHIP_SKINS.some((skin) => skin.id === value)
  );
}

function clampUpgradeLevel(key: HangarUpgradeKey, raw: unknown): number {
  const { maxLevel } = getHangarUpgrade(key);
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 1;
  }
  return Math.max(1, Math.min(maxLevel, Math.floor(raw)));
}

function sanitizeNonNegInt(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return fallback;
  }
  return Math.max(0, Math.floor(raw));
}

function hydrateSave(raw: unknown): SaveData {
  const today = getTodayDateKey();
  const defaults = createDefaultSave(today);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const parsed = raw as Partial<SaveData>;
  const upgrades = { ...defaults.upgrades };
  if (parsed.upgrades && typeof parsed.upgrades === 'object') {
    for (const cfg of HANGAR_UPGRADES) {
      upgrades[cfg.key] = clampUpgradeLevel(
        cfg.key,
        (parsed.upgrades as Record<string, unknown>)[cfg.key]
      );
    }
  }

  const unlockedSet = new Set<ShipSkinId>(['cyber_cyan']);
  if (Array.isArray(parsed.unlockedSkins)) {
    for (const skin of parsed.unlockedSkins) {
      if (isValidSkinId(skin)) {
        unlockedSet.add(skin);
      }
    }
  }
  const unlockedSkins = Array.from(unlockedSet);

  const selectedSkin: ShipSkinId =
    isValidSkinId(parsed.selectedSkin) && unlockedSet.has(parsed.selectedSkin)
      ? parsed.selectedSkin
      : 'cyber_cyan';

  const sameDay =
    typeof parsed.lastMissionResetDate === 'string' &&
    parsed.lastMissionResetDate === today;

  let dailyMissions = defaults.dailyMissions;
  if (sameDay && Array.isArray(parsed.dailyMissions) && parsed.dailyMissions.length > 0) {
    dailyMissions = MISSION_TEMPLATES.map((tpl) => {
      const savedMission = parsed.dailyMissions?.find((m) => m?.id === tpl.id);
      if (!savedMission) {
        return {
          id: tpl.id,
          title: tpl.title,
          type: tpl.type,
          target: tpl.target,
          progress: 0,
          rewardShards: tpl.rewardShards,
          rewardGems: tpl.rewardGems,
          claimed: false,
        };
      }
      const progress = Math.min(
        tpl.target,
        sanitizeNonNegInt(savedMission.progress, 0)
      );
      return {
        id: tpl.id,
        title: tpl.title,
        type: tpl.type,
        target: tpl.target,
        progress,
        rewardShards: tpl.rewardShards,
        rewardGems: tpl.rewardGems,
        claimed: Boolean(savedMission.claimed),
      };
    });
  }

  return {
    version: 1,
    shards: sanitizeNonNegInt(parsed.shards, defaults.shards),
    gems: sanitizeNonNegInt(parsed.gems, defaults.gems),
    highestWave: sanitizeNonNegInt(parsed.highestWave, defaults.highestWave),
    totalKills: sanitizeNonNegInt(parsed.totalKills, defaults.totalKills),
    upgrades,
    selectedSkin,
    unlockedSkins,
    dailyMissions,
    lastMissionResetDate: today,
    entitlements: {
      noAds: Boolean(parsed.entitlements?.noAds),
      coin2x: Boolean(parsed.entitlements?.coin2x),
    },
    muted: Boolean(parsed.muted),
  };
}

function roundStat(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Derives permanent meta-progression combat bonuses from hangar upgrade levels.
 */
export function getMetaCombatBonuses(data: SaveData): MetaCombatBonuses {
  const hullSteps = Math.max(0, data.upgrades.hull - 1);
  const thrusterSteps = Math.max(0, data.upgrades.thrusters - 1);
  const weaponSteps = Math.max(0, data.upgrades.weapons - 1);
  const critSteps = Math.max(0, data.upgrades.critCore - 1);
  const magnetSteps = Math.max(0, data.upgrades.magnetCore - 1);

  return {
    bonusHp: hullSteps * 25,
    moveSpeedMult: roundStat(1 + thrusterSteps * 0.08),
    damageMult: roundStat(1 + weaponSteps * 0.15),
    critBonus: roundStat(critSteps * 0.05),
    magnetMult: roundStat(1 + magnetSteps * 0.2),
  };
}

/**
 * Persistent meta-progression store with versioned storage and subscriber notifications.
 */
export class SaveStore {
  private readonly storageKey: string;
  private readonly storage: KeyValueStorage;
  private readonly listeners = new Set<SaveListener>();
  private state: SaveData;

  constructor(storageKey = SAVE_STORAGE_KEY, storage?: KeyValueStorage) {
    this.storageKey = storageKey;
    this.storage = storage ?? resolveStorage();
    this.state = this.load();
  }

  private load(): SaveData {
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) {
        const fresh = createDefaultSave();
        this.write(fresh);
        return fresh;
      }
      const hydrated = hydrateSave(JSON.parse(raw));
      this.write(hydrated);
      return hydrated;
    } catch {
      const fresh = createDefaultSave();
      this.write(fresh);
      return fresh;
    }
  }

  private write(data: SaveData): void {
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(data));
    } catch {
      // Ignore storage quota or serialization errors in restricted environments.
    }
  }

  private commit(next: SaveData): void {
    this.state = next;
    this.write(next);
    const snapshot = cloneSave(next);
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  /**
   * Returns a safe snapshot of the current save state.
   */
  getState(): SaveData {
    return cloneSave(this.state);
  }

  /**
   * Subscribes to state changes and returns an unsubscribe callback.
   */
  subscribe(listener: SaveListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Adds shards (no-op for non-positive or invalid values).
   */
  addShards(n: number): void {
    if (!Number.isFinite(n) || n <= 0) {
      return;
    }
    const delta = Math.floor(n);
    if (delta <= 0) {
      return;
    }
    const next = cloneSave(this.state);
    next.shards += delta;
    this.commit(next);
  }

  /**
   * Adds gems (no-op for non-positive or invalid values).
   */
  addGems(n: number): void {
    if (!Number.isFinite(n) || n <= 0) {
      return;
    }
    const delta = Math.floor(n);
    if (delta <= 0) {
      return;
    }
    const next = cloneSave(this.state);
    next.gems += delta;
    this.commit(next);
  }

  /**
   * Attempts to purchase the next level of a hangar upgrade using shards.
   */
  buyUpgrade(key: HangarUpgradeKey): boolean {
    const config = getHangarUpgrade(key);
    const currentLevel = this.state.upgrades[key];
    if (currentLevel >= config.maxLevel) {
      return false;
    }
    const cost = getHangarUpgradeCost(key, currentLevel);
    if (this.state.shards < cost) {
      return false;
    }
    const next = cloneSave(this.state);
    next.shards -= cost;
    next.upgrades[key] = currentLevel + 1;
    this.commit(next);
    return true;
  }

  /**
   * Selects an already-unlocked skin, or unlocks and equips a locked skin if enough gems are available.
   */
  selectOrUnlockSkin(skinId: ShipSkinId): boolean {
    const skin = getShipSkin(skinId);
    if (!skin) {
      return false;
    }

    if (this.state.unlockedSkins.includes(skinId)) {
      if (this.state.selectedSkin === skinId) {
        return true;
      }
      const next = cloneSave(this.state);
      next.selectedSkin = skinId;
      this.commit(next);
      return true;
    }

    if (this.state.gems < skin.unlockCostGems) {
      return false;
    }

    const next = cloneSave(this.state);
    next.gems -= skin.unlockCostGems;
    next.unlockedSkins.push(skinId);
    next.selectedSkin = skinId;
    this.commit(next);
    return true;
  }

  /**
   * Advances progress on all unclaimed daily missions matching `type`.
   */
  incrementMission(type: MissionType, amount = 1): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    const delta = Math.floor(amount);
    if (delta <= 0) {
      return;
    }

    let changed = false;
    const next = cloneSave(this.state);
    for (const mission of next.dailyMissions) {
      if (mission.type === type && !mission.claimed && mission.progress < mission.target) {
        mission.progress = Math.min(mission.target, mission.progress + delta);
        changed = true;
      }
    }

    if (changed) {
      this.commit(next);
    }
  }

  /**
   * Claims rewards for a completed, unclaimed daily mission.
   */
  claimMission(id: string): boolean {
    const idx = this.state.dailyMissions.findIndex((m) => m.id === id);
    if (idx === -1) {
      return false;
    }
    const mission = this.state.dailyMissions[idx];
    if (mission.claimed || mission.progress < mission.target) {
      return false;
    }

    const next = cloneSave(this.state);
    next.dailyMissions[idx].claimed = true;
    next.shards += mission.rewardShards;
    next.gems += mission.rewardGems;
    this.commit(next);
    return true;
  }

  /**
   * Records run summary stats and awards earned shards (doubled when `coin2x` is active).
   */
  recordRunEnd(wave: number, kills: number, shardsEarned: number): void {
    const cleanWave = sanitizeNonNegInt(wave, 0);
    const cleanKills = sanitizeNonNegInt(kills, 0);
    const cleanShards = sanitizeNonNegInt(shardsEarned, 0);
    const mult = this.state.entitlements.coin2x ? 2 : 1;

    const next = cloneSave(this.state);
    next.highestWave = Math.max(next.highestWave, cleanWave);
    next.totalKills += cleanKills;
    next.shards += cleanShards * mult;
    this.commit(next);
  }

  /**
   * Sets a store entitlement flag (`noAds` or `coin2x`).
   */
  setEntitlement(key: EntitlementKey, val: boolean): void {
    const next = cloneSave(this.state);
    next.entitlements[key] = Boolean(val);
    this.commit(next);
  }

  /**
   * Persists the global audio mute preference.
   */
  setMuted(muted: boolean): void {
    const next = cloneSave(this.state);
    next.muted = Boolean(muted);
    this.commit(next);
  }

  /**
   * Resets all persistent progression back to initial defaults.
   */
  resetSave(): void {
    this.commit(createDefaultSave());
  }
}

export const saveStore = new SaveStore();

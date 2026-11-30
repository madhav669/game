import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storage } from './persistence';
import {
  UpgradeKey,
  getUpgradeCost,
  getResearchTime,
  getTodayDateKey,
  getCrateDuration,
  getCrateRewards,
  calculateOfflineEarnings,
} from '../services/TimeService';

export type CrateRarity = 'common' | 'rare' | 'epic';

export interface CrateSlot {
  id: string;
  rarity: CrateRarity;
  status: 'locked' | 'unlocking' | 'ready';
  durationSec: number;
  unlocksAt: number | null;
}

export type ModuleSlot = 'core' | 'cannon' | 'generator' | 'aux';
export type ModuleRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type ModuleStatKey =
  | 'damageMult'
  | 'fireRateMult'
  | 'hpBonus'
  | 'shieldBonus'
  | 'shardMult'
  | 'critBonus';

export interface ModuleItem {
  id: string;
  name: string;
  slot: ModuleSlot;
  rarity: ModuleRarity;
  level: number;
  statKey: ModuleStatKey;
  statValue: number;
}

export interface EquippedBonuses {
  damageMult: number;
  fireRateMult: number;
  hpBonus: number;
  shieldBonus: number;
  shardMult: number;
  critBonus: number;
}

export type DailyQuestType = 'kills' | 'waves' | 'upgrades' | 'skills';

export interface DailyQuest {
  id: string;
  title: string;
  type: DailyQuestType;
  target: number;
  progress: number;
  rewardGems: number;
  rewardShards: number;
  claimed: boolean;
}

export type CoreSkin = 'cyan' | 'crimson' | 'gold' | 'void';

export interface MetaState {
  shards: number;
  gems: number;
  highestWave: number;
  lastActiveAt: number;
  settings: {
    fpsMode: 'adaptive' | '60fps';
    hapticsEnabled: boolean;
    soundEnabled: boolean;
  };
  upgrades: {
    turretDamageLvl: number;
    fireRateLvl: number;
    coreHealthLvl: number;
    offlineCapHours: number;
    critChanceLvl: number;
    shardBonusLvl: number;
    shieldCapacityLvl: number;
  };
  crates: (CrateSlot | null)[];
  activeResearch: {
    upgradeKey: UpgradeKey;
    targetLevel: number;
    unlocksAt: number;
  } | null;
  modulesInventory: ModuleItem[];
  equippedModules: Record<ModuleSlot, string | null>;
  pityCounter: number;
  selectedTier: number;
  unlockedTier: number;
  dailyQuests: DailyQuest[];
  lastDailyResetDate: string;
  loginStreak: {
    day: number;
    lastClaimDate: string | null;
  };
  entitlements: {
    noAds: boolean;
    coin2x: boolean;
    vipExpiresAt: number | null;
  };
  lastFreeGiftAt: number | null;
  tutorialCompleted: boolean;
  selectedSkin: CoreSkin;
  unlockedSkins: string[];
}

const CRATE_RARITY_WEIGHTS: { rarity: CrateRarity; weight: number }[] = [
  { rarity: 'common', weight: 70 },
  { rarity: 'rare', weight: 25 },
  { rarity: 'epic', weight: 5 },
];

const MODULE_SLOTS: ModuleSlot[] = ['core', 'cannon', 'generator', 'aux'];

interface ModuleTemplate {
  name: string;
  statKey: ModuleStatKey;
}

const MODULE_TEMPLATES: Record<ModuleSlot, ModuleTemplate[]> = {
  core: [
    { name: 'Bastion Plating', statKey: 'hpBonus' },
    { name: 'Aegis Matrix', statKey: 'shieldBonus' },
  ],
  cannon: [
    { name: 'Plasma Barrel', statKey: 'damageMult' },
    { name: 'Pulse Actuator', statKey: 'fireRateMult' },
  ],
  generator: [
    { name: 'Prism Harvester', statKey: 'shardMult' },
  ],
  aux: [
    { name: 'Optic Array', statKey: 'critBonus' },
    { name: 'Overclock Chip', statKey: 'fireRateMult' },
  ],
};

const MODULE_BASE_VALUES: Record<ModuleStatKey, Record<ModuleRarity, number>> = {
  damageMult: { common: 0.08, rare: 0.16, epic: 0.3, legendary: 0.55 },
  fireRateMult: { common: 0.06, rare: 0.12, epic: 0.22, legendary: 0.4 },
  hpBonus: { common: 30, rare: 75, epic: 160, legendary: 320 },
  shieldBonus: { common: 25, rare: 60, epic: 130, legendary: 260 },
  shardMult: { common: 0.1, rare: 0.2, epic: 0.4, legendary: 0.75 },
  critBonus: { common: 0.03, rare: 0.06, epic: 0.1, legendary: 0.16 },
};

const DAILY_LOGIN_REWARDS: { shards: number; gems: number; hasEpicModule?: boolean }[] = [
  { shards: 250, gems: 15 },
  { shards: 500, gems: 25 },
  { shards: 800, gems: 40 },
  { shards: 1200, gems: 60 },
  { shards: 1800, gems: 80 },
  { shards: 2500, gems: 100 },
  { shards: 4000, gems: 150, hasEpicModule: true },
];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * ONE_DAY_MS;
const THIRTY_MINUTES_MS = 30 * 60 * 1000;

function randomCrateRarity(): CrateRarity {
  const total = CRATE_RARITY_WEIGHTS.reduce((sum, w) => sum + w.weight, 0);
  let roll = Math.random() * total;
  for (const { rarity, weight } of CRATE_RARITY_WEIGHTS) {
    roll -= weight;
    if (roll <= 0) return rarity;
  }
  return 'common';
}

function createEmptyCrates(): (CrateSlot | null)[] {
  return [null, null, null, null];
}

function createDefaultDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'dq_kills',
      title: 'Eliminate 150 Enemies',
      type: 'kills',
      target: 150,
      progress: 0,
      rewardGems: 15,
      rewardShards: 300,
      claimed: false,
    },
    {
      id: 'dq_waves',
      title: 'Clear 10 Waves',
      type: 'waves',
      target: 10,
      progress: 0,
      rewardGems: 20,
      rewardShards: 400,
      claimed: false,
    },
    {
      id: 'dq_upgrades',
      title: 'Purchase 5 Upgrades',
      type: 'upgrades',
      target: 5,
      progress: 0,
      rewardGems: 15,
      rewardShards: 250,
      claimed: false,
    },
    {
      id: 'dq_skills',
      title: 'Activate 6 Tactical Skills',
      type: 'skills',
      target: 6,
      progress: 0,
      rewardGems: 15,
      rewardShards: 300,
      claimed: false,
    },
  ];
}

function rollModuleRarity(forceEpicPlus: boolean): ModuleRarity {
  if (forceEpicPlus) {
    return Math.random() < 0.2 ? 'legendary' : 'epic';
  }
  const roll = Math.random() * 100;
  if (roll < 3) return 'legendary';
  if (roll < 15) return 'epic';
  if (roll < 45) return 'rare';
  return 'common';
}

function createModuleItem(rarity: ModuleRarity, indexSuffix = 0): ModuleItem {
  const slot = MODULE_SLOTS[Math.floor(Math.random() * MODULE_SLOTS.length)];
  const templates = MODULE_TEMPLATES[slot];
  const template = templates[Math.floor(Math.random() * templates.length)];
  return {
    id: `mod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${indexSuffix}`,
    name: template.name,
    slot,
    rarity,
    level: 1,
    statKey: template.statKey,
    statValue: MODULE_BASE_VALUES[template.statKey][rarity],
  };
}

function applyQuestIncrement(
  dailyQuests: DailyQuest[],
  lastDailyResetDate: string,
  type: DailyQuestType,
  amount: number
): { dailyQuests: DailyQuest[]; lastDailyResetDate: string } {
  const today = getTodayDateKey();
  const baseQuests =
    lastDailyResetDate !== today || dailyQuests.length === 0
      ? createDefaultDailyQuests()
      : dailyQuests;

  if (amount <= 0) {
    return { dailyQuests: baseQuests, lastDailyResetDate: today };
  }

  return {
    lastDailyResetDate: today,
    dailyQuests: baseQuests.map((q) =>
      q.type === type ? { ...q, progress: Math.min(q.target, q.progress + amount) } : q
    ),
  };
}

function computeWorkshopPurchase(
  upgrades: MetaState['upgrades'],
  shards: number,
  upgradeKey: UpgradeKey,
  count: 1 | 5
): { nextShards: number; nextLevel: number; levelsBought: number } | null {
  let currentLevel = upgrades[upgradeKey];
  let remainingShards = shards;
  let levelsBought = 0;

  for (let i = 0; i < count; i++) {
    const cost = getUpgradeCost(upgradeKey, currentLevel);
    if (remainingShards < cost) break;
    remainingShards -= cost;
    currentLevel += 1;
    levelsBought += 1;
  }

  if (levelsBought === 0) return null;
  return { nextShards: remainingShards, nextLevel: currentLevel, levelsBought };
}

interface MetaActions {
  addShards: (amount: number) => void;
  addGems: (amount: number) => void;
  setHighestWave: (wave: number) => void;
  updateLastActiveAt: () => void;
  canAffordUpgrade: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  purchaseUpgrade: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  buyWorkshopUpgrade: (upgradeKey: keyof MetaState['upgrades'], count?: 1 | 5) => boolean;
  startResearch: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  completeResearchIfReady: () => boolean;
  rushResearchWithGems: () => boolean;
  skipResearchWithAd: () => boolean;
  addCrate: (rarity?: CrateRarity) => boolean;
  startCrateUnlock: (slotIndex: number) => boolean;
  skipCrateTimerWithAd: (slotIndex: number) => boolean;
  claimCrate: (slotIndex: number) => { shards: number; gems: number } | null;
  getOfflineEarnings: () => { shards: number; minutes: number } | null;
  claimOfflineEarnings: (doubled: boolean) => void;
  pullModules: (count: 1 | 10) => ModuleItem[] | null;
  equipModule: (id: string) => void;
  unequipModule: (slot: ModuleSlot) => void;
  upgradeModule: (id: string) => boolean;
  getEquippedBonuses: () => EquippedBonuses;
  selectTier: (tier: number) => void;
  checkAndUnlockTier: (waveReached: number) => boolean;
  refreshDailyQuestsIfNeeded: () => void;
  incrementQuestProgress: (type: DailyQuestType, amount: number) => void;
  claimDailyQuest: (id: string) => boolean;
  canClaimDailyLogin: () => boolean;
  claimDailyLogin: () => { shards: number; gems: number; module?: ModuleItem } | null;
  grantEntitlement: (key: 'noAds' | 'coin2x' | 'vip30d') => void;
  canClaimDailyFreeGift: () => boolean;
  claimDailyFreeGift: () => { shards: number; gems: number } | null;
  completeTutorial: () => void;
  selectSkin: (skin: CoreSkin) => void;
  unlockSkin: (skin: CoreSkin) => void;
  toggleSetting: <K extends keyof MetaState['settings']>(key: K, value: MetaState['settings'][K]) => void;
  resetMeta: () => void;
}

const createInitialState = (): MetaState => ({
  shards: 0,
  gems: 100,
  highestWave: 0,
  lastActiveAt: Date.now(),
  settings: {
    fpsMode: 'adaptive',
    hapticsEnabled: true,
    soundEnabled: true,
  },
  upgrades: {
    turretDamageLvl: 1,
    fireRateLvl: 1,
    coreHealthLvl: 1,
    offlineCapHours: 4,
    critChanceLvl: 1,
    shardBonusLvl: 1,
    shieldCapacityLvl: 1,
  },
  crates: createEmptyCrates(),
  activeResearch: null,
  modulesInventory: [],
  equippedModules: {
    core: null,
    cannon: null,
    generator: null,
    aux: null,
  },
  pityCounter: 0,
  selectedTier: 1,
  unlockedTier: 1,
  dailyQuests: createDefaultDailyQuests(),
  lastDailyResetDate: getTodayDateKey(),
  loginStreak: {
    day: 0,
    lastClaimDate: null,
  },
  entitlements: {
    noAds: false,
    coin2x: false,
    vipExpiresAt: null,
  },
  lastFreeGiftAt: null,
  tutorialCompleted: false,
  selectedSkin: 'cyan',
  unlockedSkins: ['cyan'],
});

const initialState: MetaState = createInitialState();

export const useMetaStore = create<MetaState & MetaActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      addShards: (amount) =>
        set((state) => ({ shards: state.shards + amount })),

      addGems: (amount) =>
        set((state) => ({ gems: state.gems + amount })),

      setHighestWave: (wave) =>
        set((state) => ({ highestWave: Math.max(state.highestWave, wave) })),

      updateLastActiveAt: () =>
        set({ lastActiveAt: Date.now() }),

      canAffordUpgrade: (upgradeKey) => {
        const { upgrades, shards } = get();
        const cost = getUpgradeCost(upgradeKey, upgrades[upgradeKey]);
        return shards >= cost;
      },

      purchaseUpgrade: (upgradeKey) => get().buyWorkshopUpgrade(upgradeKey, 1),

      buyWorkshopUpgrade: (upgradeKey, count = 1) => {
        const { upgrades, shards, dailyQuests, lastDailyResetDate } = get();
        const result = computeWorkshopPurchase(upgrades, shards, upgradeKey, count);
        if (!result) return false;

        const questUpdate = applyQuestIncrement(
          dailyQuests,
          lastDailyResetDate,
          'upgrades',
          result.levelsBought
        );

        set((state) => ({
          shards: result.nextShards,
          upgrades: { ...state.upgrades, [upgradeKey]: result.nextLevel },
          dailyQuests: questUpdate.dailyQuests,
          lastDailyResetDate: questUpdate.lastDailyResetDate,
        }));
        return true;
      },

      startResearch: (upgradeKey) => {
        const { upgrades, activeResearch, shards, dailyQuests, lastDailyResetDate } = get();
        if (activeResearch) return false;
        const currentLevel = upgrades[upgradeKey];
        const cost = getUpgradeCost(upgradeKey, currentLevel);
        if (shards < cost) return false;

        const researchTime = getResearchTime(currentLevel);
        const questUpdate = applyQuestIncrement(dailyQuests, lastDailyResetDate, 'upgrades', 1);
        set((state) => ({
          shards: state.shards - cost,
          activeResearch: {
            upgradeKey,
            targetLevel: currentLevel + 1,
            unlocksAt: Date.now() + researchTime,
          },
          dailyQuests: questUpdate.dailyQuests,
          lastDailyResetDate: questUpdate.lastDailyResetDate,
        }));
        return true;
      },

      completeResearchIfReady: () => {
        const { activeResearch } = get();
        if (!activeResearch) return false;
        if (Date.now() >= activeResearch.unlocksAt) {
          set((state) => ({
            upgrades: {
              ...state.upgrades,
              [activeResearch.upgradeKey]: activeResearch.targetLevel,
            },
            activeResearch: null,
          }));
          return true;
        }
        return false;
      },

      rushResearchWithGems: () => {
        const { activeResearch, gems } = get();
        if (!activeResearch) return false;
        const remainingMin = Math.max(0, activeResearch.unlocksAt - Date.now()) / 60000;
        const gemCost = Math.max(5, Math.ceil(remainingMin * 2));
        if (gems < gemCost) return false;

        set((state) => ({
          gems: state.gems - gemCost,
          upgrades: {
            ...state.upgrades,
            [activeResearch.upgradeKey]: activeResearch.targetLevel,
          },
          activeResearch: null,
        }));
        return true;
      },

      skipResearchWithAd: () => {
        const { activeResearch } = get();
        if (!activeResearch) return false;
        const newUnlocksAt = activeResearch.unlocksAt - THIRTY_MINUTES_MS;
        if (newUnlocksAt <= Date.now()) {
          set((state) => ({
            upgrades: {
              ...state.upgrades,
              [activeResearch.upgradeKey]: activeResearch.targetLevel,
            },
            activeResearch: null,
          }));
        } else {
          set({
            activeResearch: {
              ...activeResearch,
              unlocksAt: newUnlocksAt,
            },
          });
        }
        return true;
      },

      addCrate: (rarity) => {
        const { crates } = get();
        const emptyIndex = crates.findIndex((c) => c === null);
        if (emptyIndex === -1) return false;

        const crateRarity = rarity || randomCrateRarity();
        const durationSec = getCrateDuration(crateRarity);

        set((state) => ({
          crates: state.crates.map((c, i) =>
            i === emptyIndex
              ? {
                  id: `crate_${Date.now()}_${i}`,
                  rarity: crateRarity,
                  status: 'locked',
                  durationSec,
                  unlocksAt: null,
                }
              : c
          ),
        }));
        return true;
      },

      startCrateUnlock: (slotIndex) => {
        const { crates } = get();
        const crate = crates[slotIndex];
        if (!crate || crate.status !== 'locked') return false;

        const unlockingExists = crates.some((c) => c?.status === 'unlocking');
        if (unlockingExists) return false;

        set((state) => ({
          crates: state.crates.map((c, i) =>
            i === slotIndex && c
              ? { ...c, status: 'unlocking', unlocksAt: Date.now() + c.durationSec * 1000 }
              : c
          ),
        }));
        return true;
      },

      skipCrateTimerWithAd: (slotIndex) => {
        const { crates } = get();
        const crate = crates[slotIndex];
        if (!crate || crate.status !== 'unlocking' || crate.unlocksAt === null) return false;

        const newUnlocksAt = crate.unlocksAt - THIRTY_MINUTES_MS;
        const isReady = newUnlocksAt <= Date.now();

        set((state) => ({
          crates: state.crates.map((c, i) =>
            i === slotIndex && c
              ? {
                  ...c,
                  status: isReady ? 'ready' : 'unlocking',
                  unlocksAt: isReady ? Date.now() : newUnlocksAt,
                }
              : c
          ),
        }));
        return true;
      },

      claimCrate: (slotIndex) => {
        const { crates } = get();
        const crate = crates[slotIndex];
        if (!crate || crate.status !== 'ready') return null;

        const reward = getCrateRewards(crate.rarity);

        set((state) => ({
          shards: state.shards + reward.shards,
          gems: state.gems + reward.gems,
          crates: state.crates.map((c, i) => (i === slotIndex ? null : c)),
        }));

        return reward;
      },

      getOfflineEarnings: () => {
        const { lastActiveAt, highestWave, upgrades } = get();
        return calculateOfflineEarnings(lastActiveAt, highestWave, upgrades.offlineCapHours);
      },

      claimOfflineEarnings: (doubled) => {
        const earnings = get().getOfflineEarnings();
        if (!earnings) return;

        const finalShards = doubled ? earnings.shards * 2 : earnings.shards;
        set((state) => ({
          shards: state.shards + finalShards,
          lastActiveAt: Date.now(),
        }));
      },

      pullModules: (count) => {
        const cost = count === 10 ? 450 : 50;
        const { gems, pityCounter } = get();
        if (gems < cost) return null;

        let nextPity = pityCounter;
        const pulled: ModuleItem[] = [];

        for (let i = 0; i < count; i++) {
          nextPity += 1;
          const forceEpicPlus = nextPity >= 10;
          const rarity = rollModuleRarity(forceEpicPlus);
          if (rarity === 'epic' || rarity === 'legendary') {
            nextPity = 0;
          }
          pulled.push(createModuleItem(rarity, i));
        }

        set((state) => ({
          gems: state.gems - cost,
          pityCounter: nextPity,
          modulesInventory: [...state.modulesInventory, ...pulled],
        }));

        return pulled;
      },

      equipModule: (id) => {
        const mod = get().modulesInventory.find((m) => m.id === id);
        if (!mod) return;
        set((state) => ({
          equippedModules: {
            ...state.equippedModules,
            [mod.slot]: mod.id,
          },
        }));
      },

      unequipModule: (slot) => {
        set((state) => ({
          equippedModules: {
            ...state.equippedModules,
            [slot]: null,
          },
        }));
      },

      upgradeModule: (id) => {
        const { modulesInventory, shards } = get();
        const mod = modulesInventory.find((m) => m.id === id);
        if (!mod) return false;

        const cost = 100 * mod.level;
        if (shards < cost) return false;

        const nextLevel = mod.level + 1;
        const isFlatStat = mod.statKey === 'hpBonus' || mod.statKey === 'shieldBonus';
        const nextStatValue = isFlatStat
          ? Math.round(mod.statValue + Math.max(10, mod.statValue * 0.25))
          : Number((mod.statValue * 1.2).toFixed(4));

        set((state) => ({
          shards: state.shards - cost,
          modulesInventory: state.modulesInventory.map((m) =>
            m.id === id ? { ...m, level: nextLevel, statValue: nextStatValue } : m
          ),
        }));
        return true;
      },

      getEquippedBonuses: () => {
        const { equippedModules, modulesInventory } = get();
        const bonuses: EquippedBonuses = {
          damageMult: 1,
          fireRateMult: 1,
          hpBonus: 0,
          shieldBonus: 0,
          shardMult: 1,
          critBonus: 0,
        };

        for (const slot of MODULE_SLOTS) {
          const equippedId = equippedModules[slot];
          if (!equippedId) continue;
          const mod = modulesInventory.find((m) => m.id === equippedId);
          if (!mod) continue;
          bonuses[mod.statKey] += mod.statValue;
        }

        return bonuses;
      },

      selectTier: (tier) => {
        const { unlockedTier } = get();
        const nextTier = Math.floor(tier);
        if (nextTier < 1 || nextTier > unlockedTier) return;
        set({ selectedTier: nextTier });
      },

      checkAndUnlockTier: (waveReached) => {
        const { selectedTier, unlockedTier } = get();
        const nextTier = Math.min(10, selectedTier + 1);
        if (waveReached >= selectedTier * 10 && nextTier > unlockedTier) {
          set({ unlockedTier: nextTier });
          return true;
        }
        return false;
      },

      refreshDailyQuestsIfNeeded: () => {
        const today = getTodayDateKey();
        const { lastDailyResetDate, dailyQuests } = get();
        if (lastDailyResetDate !== today || dailyQuests.length === 0) {
          set({
            dailyQuests: createDefaultDailyQuests(),
            lastDailyResetDate: today,
          });
        }
      },

      incrementQuestProgress: (type, amount) => {
        if (amount <= 0) return;
        const { dailyQuests, lastDailyResetDate } = get();
        const updated = applyQuestIncrement(dailyQuests, lastDailyResetDate, type, amount);
        set({
          dailyQuests: updated.dailyQuests,
          lastDailyResetDate: updated.lastDailyResetDate,
        });
      },

      claimDailyQuest: (id) => {
        const { dailyQuests } = get();
        const quest = dailyQuests.find((q) => q.id === id);
        if (!quest || quest.claimed || quest.progress < quest.target) return false;

        set((state) => ({
          gems: state.gems + quest.rewardGems,
          shards: state.shards + quest.rewardShards,
          dailyQuests: state.dailyQuests.map((q) =>
            q.id === id ? { ...q, claimed: true } : q
          ),
        }));
        return true;
      },

      canClaimDailyLogin: () => {
        const today = getTodayDateKey();
        return get().loginStreak.lastClaimDate !== today;
      },

      claimDailyLogin: () => {
        if (!get().canClaimDailyLogin()) return null;

        const today = getTodayDateKey();
        const { loginStreak } = get();
        const nextDay = (loginStreak.day % 7) + 1;
        const schedule = DAILY_LOGIN_REWARDS[nextDay - 1];
        const bonusModule = schedule.hasEpicModule ? createModuleItem('epic', 0) : undefined;

        set((state) => ({
          shards: state.shards + schedule.shards,
          gems: state.gems + schedule.gems,
          modulesInventory: bonusModule
            ? [...state.modulesInventory, bonusModule]
            : state.modulesInventory,
          loginStreak: {
            day: nextDay,
            lastClaimDate: today,
          },
        }));

        return bonusModule
          ? { shards: schedule.shards, gems: schedule.gems, module: bonusModule }
          : { shards: schedule.shards, gems: schedule.gems };
      },

      grantEntitlement: (key) => {
        set((state) => {
          if (key === 'noAds') {
            return { entitlements: { ...state.entitlements, noAds: true } };
          }
          if (key === 'coin2x') {
            return { entitlements: { ...state.entitlements, coin2x: true } };
          }
          const base = Math.max(Date.now(), state.entitlements.vipExpiresAt ?? 0);
          return {
            entitlements: {
              ...state.entitlements,
              vipExpiresAt: base + THIRTY_DAYS_MS,
            },
          };
        });
      },

      canClaimDailyFreeGift: () => {
        const { lastFreeGiftAt } = get();
        if (lastFreeGiftAt === null) return true;
        return Date.now() - lastFreeGiftAt >= ONE_DAY_MS;
      },

      claimDailyFreeGift: () => {
        if (!get().canClaimDailyFreeGift()) return null;
        const gift = { shards: 200, gems: 15 };
        set((state) => ({
          shards: state.shards + gift.shards,
          gems: state.gems + gift.gems,
          lastFreeGiftAt: Date.now(),
        }));
        return gift;
      },

      completeTutorial: () => set({ tutorialCompleted: true }),

      selectSkin: (skin) => {
        if (!get().unlockedSkins.includes(skin)) return;
        set({ selectedSkin: skin });
      },

      unlockSkin: (skin) => {
        set((state) => ({
          unlockedSkins: state.unlockedSkins.includes(skin)
            ? state.unlockedSkins
            : [...state.unlockedSkins, skin],
        }));
      },

      toggleSetting: (key, value) =>
        set((state) => ({
          settings: { ...state.settings, [key]: value },
        })),

      resetMeta: () => set(createInitialState()),
    }),
    {
      name: 'neon_bastion_meta_v1',
      storage,
      partialize: (state) => ({
        shards: state.shards,
        gems: state.gems,
        highestWave: state.highestWave,
        lastActiveAt: state.lastActiveAt,
        settings: state.settings,
        upgrades: state.upgrades,
        crates: state.crates,
        activeResearch: state.activeResearch,
        modulesInventory: state.modulesInventory,
        equippedModules: state.equippedModules,
        pityCounter: state.pityCounter,
        selectedTier: state.selectedTier,
        unlockedTier: state.unlockedTier,
        dailyQuests: state.dailyQuests,
        lastDailyResetDate: state.lastDailyResetDate,
        loginStreak: state.loginStreak,
        entitlements: state.entitlements,
        lastFreeGiftAt: state.lastFreeGiftAt,
        tutorialCompleted: state.tutorialCompleted,
        selectedSkin: state.selectedSkin,
        unlockedSkins: state.unlockedSkins,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<MetaState>) || {};
        return {
          ...currentState,
          ...persisted,
          settings: {
            ...currentState.settings,
            ...(persisted.settings ?? {}),
          },
          upgrades: {
            ...currentState.upgrades,
            ...(persisted.upgrades ?? {}),
          },
          crates:
            Array.isArray(persisted.crates) && persisted.crates.length === 4
              ? persisted.crates
              : currentState.crates,
          modulesInventory: Array.isArray(persisted.modulesInventory)
            ? persisted.modulesInventory
            : currentState.modulesInventory,
          equippedModules: {
            ...currentState.equippedModules,
            ...(persisted.equippedModules ?? {}),
          },
          dailyQuests: Array.isArray(persisted.dailyQuests)
            ? persisted.dailyQuests
            : currentState.dailyQuests,
          loginStreak: {
            ...currentState.loginStreak,
            ...(persisted.loginStreak ?? {}),
          },
          entitlements: {
            ...currentState.entitlements,
            ...(persisted.entitlements ?? {}),
          },
          unlockedSkins:
            Array.isArray(persisted.unlockedSkins) && persisted.unlockedSkins.length > 0
              ? persisted.unlockedSkins
              : currentState.unlockedSkins,
        };
      },
    }
  )
);

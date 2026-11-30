import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from './persistence';

export type CrateRarity = 'common' | 'rare' | 'epic';

export interface CrateSlot {
  id: string;
  rarity: CrateRarity;
  status: 'locked' | 'unlocking' | 'ready';
  durationSec: number;
  unlocksAt: number | null;
}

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
  };
  crates: (CrateSlot | null)[];
  activeResearch: {
    upgradeKey: keyof MetaState['upgrades'];
    targetLevel: number;
    unlocksAt: number;
  } | null;
}

const CRATE_DURATIONS: Record<CrateRarity, number> = {
  common: 900,
  rare: 3600,
  epic: 14400,
};

const CRATE_RARITY_WEIGHTS: { rarity: CrateRarity; weight: number }[] = [
  { rarity: 'common', weight: 70 },
  { rarity: 'rare', weight: 25 },
  { rarity: 'epic', weight: 5 },
];

function randomRarity(): CrateRarity {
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

function getUpgradeCost(upgradeKey: keyof MetaState['upgrades'], currentLevel: number): number {
  const baseCosts: Record<keyof MetaState['upgrades'], number> = {
    turretDamageLvl: 100,
    fireRateLvl: 120,
    coreHealthLvl: 150,
    offlineCapHours: 200,
  };
  return Math.floor(baseCosts[upgradeKey] * Math.pow(1.5, currentLevel - 1));
}

interface MetaActions {
  addShards: (amount: number) => void;
  addGems: (amount: number) => void;
  setHighestWave: (wave: number) => void;
  updateLastActiveAt: () => void;
  canAffordUpgrade: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  purchaseUpgrade: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  startResearch: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  completeResearchIfReady: () => boolean;
  addCrate: (rarity?: CrateRarity) => boolean;
  startCrateUnlock: (slotIndex: number) => boolean;
  skipCrateTimerWithAd: (slotIndex: number) => boolean;
  claimCrate: (slotIndex: number) => { shards: number; gems: number } | null;
  getOfflineEarnings: () => { shards: number; minutes: number } | null;
  claimOfflineEarnings: (doubled: boolean) => void;
  toggleSetting: <K extends keyof MetaState['settings']>(key: K, value: MetaState['settings'][K]) => void;
  resetMeta: () => void;
}

const initialState: MetaState = {
  shards: 0,
  gems: 0,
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
  },
  crates: createEmptyCrates(),
  activeResearch: null,
};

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
        const currentLevel = upgrades[upgradeKey];
        const cost = getUpgradeCost(upgradeKey, currentLevel);
        return shards >= cost;
      },

      purchaseUpgrade: (upgradeKey) => {
        const { upgrades, shards } = get();
        const currentLevel = upgrades[upgradeKey];
        const cost = getUpgradeCost(upgradeKey, currentLevel);
        if (shards < cost) return false;

        set((state) => ({
          shards: state.shards - cost,
          upgrades: { ...state.upgrades, [upgradeKey]: currentLevel + 1 },
        }));
        return true;
      },

      startResearch: (upgradeKey) => {
        const { upgrades, activeResearch, shards } = get();
        if (activeResearch) return false;
        const currentLevel = upgrades[upgradeKey];
        const cost = getUpgradeCost(upgradeKey, currentLevel);
        if (shards < cost) return false;

        const researchTime = Math.floor(60 * Math.pow(1.3, currentLevel - 1)) * 1000;
        set((state) => ({
          shards: state.shards - cost,
          activeResearch: {
            upgradeKey,
            targetLevel: currentLevel + 1,
            unlocksAt: Date.now() + researchTime,
          },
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

      addCrate: (rarity) => {
        const { crates } = get();
        const emptyIndex = crates.findIndex((c) => c === null);
        if (emptyIndex === -1) return false;

        const crateRarity = rarity || randomRarity();
        const durationSec = CRATE_DURATIONS[crateRarity];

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

        const newUnlocksAt = crate.unlocksAt - 30 * 60 * 1000;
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

        const rewards: Record<CrateRarity, { shards: number; gems: number }> = {
          common: { shards: 500, gems: 5 },
          rare: { shards: 2000, gems: 20 },
          epic: { shards: 8000, gems: 100 },
        };

        const reward = rewards[crate.rarity];

        set((state) => ({
          shards: state.shards + reward.shards,
          gems: state.gems + reward.gems,
          crates: state.crates.map((c, i) => (i === slotIndex ? null : c)),
        }));

        return reward;
      },

      getOfflineEarnings: () => {
        const { lastActiveAt, highestWave, upgrades } = get();
        const elapsedSec = Math.min(
          (Date.now() - lastActiveAt) / 1000,
          upgrades.offlineCapHours * 3600
        );
        if (elapsedSec < 300) return null;

        const shardsPerMinute = 5 + highestWave * 2;
        const earnedShards = Math.floor((elapsedSec / 60) * shardsPerMinute);
        const minutes = Math.floor(elapsedSec / 60);

        return { shards: earnedShards, minutes };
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

      toggleSetting: (key, value) =>
        set((state) => ({
          settings: { ...state.settings, [key]: value },
        })),

      resetMeta: () => set(initialState),
    }),
    {
      name: 'neon_bastion_meta_v1',
      storage: createJSONStorage(() => storage),
      partialize: (state) => ({
        shards: state.shards,
        gems: state.gems,
        highestWave: state.highestWave,
        lastActiveAt: state.lastActiveAt,
        settings: state.settings,
        upgrades: state.upgrades,
        crates: state.crates,
        activeResearch: state.activeResearch,
      }),
    }
  )
);
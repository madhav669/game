import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HANGAR_UPGRADES,
  MISSION_TEMPLATES,
  SHIP_SKINS,
  getHangarUpgradeCost,
} from '../src/config/upgrades';
import {
  SAVE_STORAGE_KEY,
  SaveStore,
  getMetaCombatBonuses,
  saveStore,
} from '../src/state/SaveStore';

function createMemoryAdapter() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('Hangar upgrade config', () => {
  it('defines all 5 hangar upgrades with expected base costs and max level', () => {
    expect(HANGAR_UPGRADES).toHaveLength(5);
    expect(HANGAR_UPGRADES.map((u) => [u.key, u.baseCost, u.maxLevel])).toEqual([
      ['hull', 60, 15],
      ['thrusters', 75, 15],
      ['weapons', 90, 15],
      ['critCore', 85, 15],
      ['magnetCore', 70, 15],
    ]);
  });

  it('computes exponential upgrade cost via Math.floor(baseCost * 1.42^(level - 1))', () => {
    expect(getHangarUpgradeCost('hull', 1)).toBe(60);
    expect(getHangarUpgradeCost('hull', 2)).toBe(Math.floor(60 * 1.42));
    expect(getHangarUpgradeCost('weapons', 4)).toBe(
      Math.floor(90 * Math.pow(1.42, 3))
    );
    expect(getHangarUpgradeCost('magnetCore', 10)).toBe(
      Math.floor(70 * Math.pow(1.42, 9))
    );
  });

  it('defines all 4 ship skins and mission templates', () => {
    expect(SHIP_SKINS.map((s) => [s.id, s.unlockCostGems])).toEqual([
      ['cyber_cyan', 0],
      ['crimson_viper', 40],
      ['solar_gold', 80],
      ['void_phantom', 120],
    ]);
    expect(MISSION_TEMPLATES.map((m) => m.type)).toEqual([
      'kills',
      'waves',
      'barrels',
      'bosses',
    ]);
  });
});

describe('SaveStore', () => {
  beforeEach(() => {
    saveStore.resetSave();
  });

  it('initializes with default starter currency, skins, and upgrades', () => {
    const state = saveStore.getState();
    expect(state.shards).toBe(100);
    expect(state.gems).toBe(50);
    expect(state.highestWave).toBe(0);
    expect(state.totalKills).toBe(0);
    expect(state.upgrades).toEqual({
      hull: 1,
      thrusters: 1,
      weapons: 1,
      critCore: 1,
      magnetCore: 1,
    });
    expect(state.selectedSkin).toBe('cyber_cyan');
    expect(state.unlockedSkins).toEqual(['cyber_cyan']);
    expect(state.entitlements).toEqual({ noAds: false, coin2x: false });
    expect(state.muted).toBe(false);
  });

  it('deducts shards on buyUpgrade and rejects when shards are insufficient or level is maxed', () => {
    // Starts with 100 shards; hull level 1 -> 2 costs 60 shards.
    expect(saveStore.buyUpgrade('hull')).toBe(true);
    let state = saveStore.getState();
    expect(state.upgrades.hull).toBe(2);
    expect(state.shards).toBe(40);

    // Hull level 2 -> 3 costs 85 shards; 40 shards is insufficient.
    expect(saveStore.buyUpgrade('hull')).toBe(false);
    state = saveStore.getState();
    expect(state.upgrades.hull).toBe(2);
    expect(state.shards).toBe(40);

    // Grant plenty of shards and upgrade to maxLevel (15).
    saveStore.addShards(500000);
    for (let lvl = 2; lvl < 15; lvl++) {
      expect(saveStore.buyUpgrade('hull')).toBe(true);
    }
    expect(saveStore.getState().upgrades.hull).toBe(15);
    expect(saveStore.buyUpgrade('hull')).toBe(false);
  });

  it('tracks daily mission progress with incrementMission and grants rewards once on claimMission', () => {
    const killMission = saveStore
      .getState()
      .dailyMissions.find((m) => m.type === 'kills')!;
    expect(killMission).toBeDefined();
    expect(killMission.progress).toBe(0);

    saveStore.incrementMission('kills', 25);
    expect(saveStore.claimMission(killMission.id)).toBe(false);

    // Over-increment clamps cleanly at target.
    saveStore.incrementMission('kills', 200);
    const updated = saveStore
      .getState()
      .dailyMissions.find((m) => m.id === killMission.id)!;
    expect(updated.progress).toBe(killMission.target);

    const beforeShards = saveStore.getState().shards;
    const beforeGems = saveStore.getState().gems;
    expect(saveStore.claimMission(killMission.id)).toBe(true);

    const after = saveStore.getState();
    expect(after.shards).toBe(beforeShards + killMission.rewardShards);
    expect(after.gems).toBe(beforeGems + killMission.rewardGems);
    expect(
      after.dailyMissions.find((m) => m.id === killMission.id)?.claimed
    ).toBe(true);

    // Cannot double-claim.
    expect(saveStore.claimMission(killMission.id)).toBe(false);
  });

  it('unlocks and selects ship skins with selectOrUnlockSkin', () => {
    // Starts with 50 gems; crimson_viper costs 40 gems.
    expect(saveStore.selectOrUnlockSkin('crimson_viper')).toBe(true);
    let state = saveStore.getState();
    expect(state.gems).toBe(10);
    expect(state.selectedSkin).toBe('crimson_viper');
    expect(state.unlockedSkins).toContain('crimson_viper');

    // solar_gold costs 80 gems; 10 gems is insufficient.
    expect(saveStore.selectOrUnlockSkin('solar_gold')).toBe(false);
    expect(saveStore.getState().selectedSkin).toBe('crimson_viper');

    // Selecting already-unlocked cyber_cyan does not spend gems.
    expect(saveStore.selectOrUnlockSkin('cyber_cyan')).toBe(true);
    state = saveStore.getState();
    expect(state.selectedSkin).toBe('cyber_cyan');
    expect(state.gems).toBe(10);

    // Unlocking expensive skin after adding gems works.
    saveStore.addGems(120);
    expect(saveStore.selectOrUnlockSkin('void_phantom')).toBe(true);
    state = saveStore.getState();
    expect(state.selectedSkin).toBe('void_phantom');
    expect(state.gems).toBe(10);
  });

  it('computes getMetaCombatBonuses from upgrade levels', () => {
    const baseBonuses = getMetaCombatBonuses(saveStore.getState());
    expect(baseBonuses).toEqual({
      bonusHp: 0,
      moveSpeedMult: 1,
      damageMult: 1,
      critBonus: 0,
      magnetMult: 1,
    });

    saveStore.addShards(10000);
    saveStore.buyUpgrade('hull'); // lvl 2 -> +25 HP
    saveStore.buyUpgrade('hull'); // lvl 3 -> +50 HP
    saveStore.buyUpgrade('thrusters'); // lvl 2 -> 1.08x
    saveStore.buyUpgrade('weapons'); // lvl 2 -> 1.15x
    saveStore.buyUpgrade('critCore'); // lvl 2 -> +0.05
    saveStore.buyUpgrade('critCore'); // lvl 3 -> +0.10
    saveStore.buyUpgrade('magnetCore'); // lvl 2 -> 1.20x

    expect(getMetaCombatBonuses(saveStore.getState())).toEqual({
      bonusHp: 50,
      moveSpeedMult: 1.08,
      damageMult: 1.15,
      critBonus: 0.1,
      magnetMult: 1.2,
    });
  });

  it('notifies subscribers, records run end with coin2x, and persists across store instances', () => {
    const listener = vi.fn();
    const unsub = saveStore.subscribe(listener);

    saveStore.setMuted(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(saveStore.getState().muted).toBe(true);

    unsub();
    saveStore.setEntitlement('coin2x', true);
    expect(listener).toHaveBeenCalledTimes(1);

    const beforeShards = saveStore.getState().shards;
    saveStore.recordRunEnd(7, 145, 50);
    const state = saveStore.getState();
    expect(state.highestWave).toBe(7);
    expect(state.totalKills).toBe(145);
    expect(state.shards).toBe(beforeShards + 100); // 2x applied

    // Verify storage adapter round-trip across instances.
    const adapter = createMemoryAdapter();
    const storeA = new SaveStore(SAVE_STORAGE_KEY, adapter);
    storeA.addShards(40);
    storeA.setEntitlement('noAds', true);

    const storeB = new SaveStore(SAVE_STORAGE_KEY, adapter);
    expect(storeB.getState().shards).toBe(140);
    expect(storeB.getState().entitlements.noAds).toBe(true);
  });
});

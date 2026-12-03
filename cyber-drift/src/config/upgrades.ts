export type HangarUpgradeKey =
  | 'hull'
  | 'thrusters'
  | 'weapons'
  | 'critCore'
  | 'magnetCore';

export interface HangarUpgradeConfig {
  key: HangarUpgradeKey;
  name: string;
  description: string;
  baseCost: number;
  maxLevel: number;
  bonusPerLevel: string;
}

export const HANGAR_UPGRADES: readonly HangarUpgradeConfig[] = [
  {
    key: 'hull',
    name: 'Reinforced Hull',
    description: 'Increases starting and maximum hull HP in every run.',
    baseCost: 60,
    maxLevel: 15,
    bonusPerLevel: '+25 HP',
  },
  {
    key: 'thrusters',
    name: 'Ion Thrusters',
    description: 'Boosts ship drift speed and agility across the arena.',
    baseCost: 75,
    maxLevel: 15,
    bonusPerLevel: '+8% Speed',
  },
  {
    key: 'weapons',
    name: 'Overclocked Cores',
    description: 'Amplifies base damage across all weapon systems.',
    baseCost: 90,
    maxLevel: 15,
    bonusPerLevel: '+15% DMG',
  },
  {
    key: 'critCore',
    name: 'Targeting Matrix',
    description: 'Raises base critical hit chance for double-damage strikes.',
    baseCost: 85,
    maxLevel: 15,
    bonusPerLevel: '+5% Crit',
  },
  {
    key: 'magnetCore',
    name: 'Tractor Magnet',
    description: 'Expands pickup magnet radius for XP gems and shards.',
    baseCost: 70,
    maxLevel: 15,
    bonusPerLevel: '+20% Magnet',
  },
] as const;

const HANGAR_UPGRADE_MAP: Record<HangarUpgradeKey, HangarUpgradeConfig> = {
  hull: HANGAR_UPGRADES[0],
  thrusters: HANGAR_UPGRADES[1],
  weapons: HANGAR_UPGRADES[2],
  critCore: HANGAR_UPGRADES[3],
  magnetCore: HANGAR_UPGRADES[4],
};

/**
 * Looks up the metadata for a hangar upgrade key.
 */
export function getHangarUpgrade(key: HangarUpgradeKey): HangarUpgradeConfig {
  return HANGAR_UPGRADE_MAP[key];
}

/**
 * Computes the shard cost to upgrade from `level` to `level + 1`.
 */
export function getHangarUpgradeCost(key: HangarUpgradeKey, level: number): number {
  const { baseCost } = HANGAR_UPGRADE_MAP[key];
  return Math.floor(baseCost * Math.pow(1.42, Math.max(0, level - 1)));
}

export type ShipSkinId =
  | 'cyber_cyan'
  | 'crimson_viper'
  | 'solar_gold'
  | 'void_phantom';

export interface ShipSkinConfig {
  id: ShipSkinId;
  name: string;
  tint: number;
  accent: string;
  unlockCostGems: number;
}

export const SHIP_SKINS: readonly ShipSkinConfig[] = [
  {
    id: 'cyber_cyan',
    name: 'Cyber Cyan',
    tint: 0x00f0ff,
    accent: '#00f0ff',
    unlockCostGems: 0,
  },
  {
    id: 'crimson_viper',
    name: 'Crimson Viper',
    tint: 0xff2a6d,
    accent: '#ff2a6d',
    unlockCostGems: 40,
  },
  {
    id: 'solar_gold',
    name: 'Solar Gold',
    tint: 0xffb800,
    accent: '#ffb800',
    unlockCostGems: 80,
  },
  {
    id: 'void_phantom',
    name: 'Void Phantom',
    tint: 0xb537f2,
    accent: '#b537f2',
    unlockCostGems: 120,
  },
] as const;

const SHIP_SKIN_MAP: Record<ShipSkinId, ShipSkinConfig> = {
  cyber_cyan: SHIP_SKINS[0],
  crimson_viper: SHIP_SKINS[1],
  solar_gold: SHIP_SKINS[2],
  void_phantom: SHIP_SKINS[3],
};

/**
 * Looks up a ship skin configuration by its ID.
 */
export function getShipSkin(id: ShipSkinId): ShipSkinConfig {
  return SHIP_SKIN_MAP[id];
}

export type MissionType = 'kills' | 'waves' | 'barrels' | 'bosses';

export interface MissionTemplate {
  id: string;
  title: string;
  type: MissionType;
  target: number;
  rewardShards: number;
  rewardGems: number;
}

export const MISSION_TEMPLATES: readonly MissionTemplate[] = [
  {
    id: 'daily_kills_60',
    title: 'Destroy 60 Hostiles',
    type: 'kills',
    target: 60,
    rewardShards: 80,
    rewardGems: 10,
  },
  {
    id: 'daily_waves_5',
    title: 'Clear 5 Waves',
    type: 'waves',
    target: 5,
    rewardShards: 100,
    rewardGems: 12,
  },
  {
    id: 'daily_barrels_6',
    title: 'Detonate 6 Explosive Barrels',
    type: 'barrels',
    target: 6,
    rewardShards: 70,
    rewardGems: 10,
  },
  {
    id: 'daily_bosses_1',
    title: 'Defeat 1 Arena Boss',
    type: 'bosses',
    target: 1,
    rewardShards: 140,
    rewardGems: 20,
  },
] as const;

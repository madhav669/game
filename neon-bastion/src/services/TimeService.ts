export function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00';
  const totalSec = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSec = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSec}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMin = minutes % 60;
  return `${hours}h ${remainingMin}m`;
}

export function calculateOfflineEarnings(
  lastActiveAt: number,
  highestWave: number,
  offlineCapHours: number
): { shards: number; minutes: number } | null {
  const elapsedSec = Math.min(
    (Date.now() - lastActiveAt) / 1000,
    offlineCapHours * 3600
  );
  if (elapsedSec < 300) return null;

  const shardsPerMinute = 5 + highestWave * 2;
  const earnedShards = Math.floor((elapsedSec / 60) * shardsPerMinute);
  const minutes = Math.floor(elapsedSec / 60);

  return { shards: earnedShards, minutes };
}

export function getCrateDuration(rarity: 'common' | 'rare' | 'epic'): number {
  const durations: Record<'common' | 'rare' | 'epic', number> = {
    common: 900,
    rare: 3600,
    epic: 14400,
  };
  return durations[rarity];
}

export function getResearchTime(currentLevel: number): number {
  return Math.floor(60 * Math.pow(1.3, currentLevel - 1)) * 1000;
}

export type UpgradeKey =
  | 'turretDamageLvl'
  | 'fireRateLvl'
  | 'coreHealthLvl'
  | 'offlineCapHours'
  | 'critChanceLvl'
  | 'shardBonusLvl'
  | 'shieldCapacityLvl';

export function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getUpgradeCost(
  upgradeKey: UpgradeKey,
  currentLevel: number
): number {
  const baseCosts: Record<UpgradeKey, number> = {
    turretDamageLvl: 100,
    fireRateLvl: 120,
    coreHealthLvl: 150,
    offlineCapHours: 200,
    critChanceLvl: 140,
    shardBonusLvl: 160,
    shieldCapacityLvl: 130,
  };
  return Math.floor(baseCosts[upgradeKey] * Math.pow(1.5, currentLevel - 1));
}

export function getCrateRewards(
  rarity: 'common' | 'rare' | 'epic'
): { shards: number; gems: number } {
  const rewards: Record<'common' | 'rare' | 'epic', { shards: number; gems: number }> = {
    common: { shards: 500, gems: 5 },
    rare: { shards: 2000, gems: 20 },
    epic: { shards: 8000, gems: 100 },
  };
  return rewards[rarity];
}

export function getShardsPerMinute(highestWave: number): number {
  return 5 + highestWave * 2;
}
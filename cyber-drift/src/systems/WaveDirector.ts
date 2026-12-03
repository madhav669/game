import type { EnemyKind } from '../config/enemies';

export const SPAWN_RING_MIN_RADIUS = 420;
export const SPAWN_RING_MAX_RADIUS = 560;
export const SPAWN_WORLD_MARGIN = 40;

export interface EnemySpawnRequest {
  kind: EnemyKind;
  x: number;
  y: number;
  wave: number;
  tierMult: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
}

const ENEMY_WEIGHTS: Record<Exclude<EnemyKind, 'boss'>, number> = {
  swarmer: 45,
  charger: 22,
  sniper: 14,
  splitter: 12,
  tank: 7,
};

/**
 * Returns the standard enemy kinds unlocked for a given wave number.
 */
export function getUnlockedEnemyKinds(
  wave: number
): Array<Exclude<EnemyKind, 'boss'>> {
  const unlocked: Array<Exclude<EnemyKind, 'boss'>> = ['swarmer'];
  if (wave >= 2) {
    unlocked.push('charger');
  }
  if (wave >= 3) {
    unlocked.push('sniper');
  }
  if (wave >= 4) {
    unlocked.push('splitter');
  }
  if (wave >= 5) {
    unlocked.push('tank');
  }
  return unlocked;
}

/**
 * Computes a spawn point on a ring around the player, clamped to [40, worldSize - 40].
 */
export function computeRingSpawnPosition(
  playerX: number,
  playerY: number,
  worldSize: number,
  angle: number,
  radius: number
): SpawnPoint {
  const minBound = SPAWN_WORLD_MARGIN;
  const maxBound = Math.max(minBound, worldSize - SPAWN_WORLD_MARGIN);

  const rawX = playerX + Math.cos(angle) * radius;
  const rawY = playerY + Math.sin(angle) * radius;

  return {
    x: Math.max(minBound, Math.min(maxBound, rawX)),
    y: Math.max(minBound, Math.min(maxBound, rawY)),
  };
}

/**
 * Pure, testable wave progression and ring-spawn director.
 */
export class WaveDirector {
  wave = 1;
  waveElapsed = 0;
  killsInWave = 0;
  enemiesRemainingToSpawn = 0;
  totalEnemiesInWave = 0;
  isBossWave = false;

  private spawnCooldown = 0;
  private bossPending = false;
  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.startWave(1);
  }

  /**
   * Initializes counters and boss status for the specified wave number.
   */
  startWave(waveNumber: number): void {
    this.wave = Math.max(1, Math.floor(waveNumber));
    this.waveElapsed = 0;
    this.killsInWave = 0;
    this.isBossWave = this.wave % 5 === 0;
    this.totalEnemiesInWave = 8 + this.wave * 4;
    this.enemiesRemainingToSpawn = this.totalEnemiesInWave;
    this.bossPending = this.isBossWave;
    this.spawnCooldown = 0;
  }

  /**
   * Advances to the next wave.
   */
  advanceWave(): void {
    this.startWave(this.wave + 1);
  }

  /**
   * Records an enemy kill in the current wave.
   */
  recordKill(): void {
    this.killsInWave += 1;
  }

  /**
   * Returns true once all enemies in the wave have spawned and none remain active.
   */
  isWaveComplete(activeEnemiesCount?: number): boolean {
    if (this.enemiesRemainingToSpawn > 0) {
      return false;
    }
    if (activeEnemiesCount !== undefined) {
      return activeEnemiesCount <= 0;
    }
    return this.killsInWave >= this.totalEnemiesInWave;
  }

  /**
   * Advances elapsed wave time and returns any enemies due to spawn this frame.
   */
  getSpawnBatch(
    dt: number,
    playerX: number,
    playerY: number,
    worldSize: number,
    activeEnemiesCount?: number
  ): EnemySpawnRequest[] {
    if (
      activeEnemiesCount !== undefined &&
      this.isWaveComplete(activeEnemiesCount)
    ) {
      this.advanceWave();
    }

    const safeDt = Math.max(0, dt);
    this.waveElapsed += safeDt;

    if (this.enemiesRemainingToSpawn <= 0) {
      return [];
    }

    this.spawnCooldown -= safeDt;
    if (this.spawnCooldown > 0) {
      return [];
    }

    const interval = Math.max(0.35, 1.25 - (this.wave - 1) * 0.08);
    this.spawnCooldown = interval;

    const maxBurst = Math.min(4, 1 + Math.floor(this.wave / 2));
    const count = Math.min(this.enemiesRemainingToSpawn, maxBurst);
    const batch: EnemySpawnRequest[] = [];

    for (let i = 0; i < count; i++) {
      const kind = this.pickNextEnemyKind();
      const angle = this.rng() * Math.PI * 2;
      const radius =
        SPAWN_RING_MIN_RADIUS +
        this.rng() * (SPAWN_RING_MAX_RADIUS - SPAWN_RING_MIN_RADIUS);
      const pos = computeRingSpawnPosition(
        playerX,
        playerY,
        worldSize,
        angle,
        radius
      );

      batch.push({
        kind,
        x: pos.x,
        y: pos.y,
        wave: this.wave,
        tierMult: this.computeTierMult(kind),
      });
      this.enemiesRemainingToSpawn -= 1;
    }

    return batch;
  }

  private pickNextEnemyKind(): EnemyKind {
    if (this.bossPending) {
      this.bossPending = false;
      return 'boss';
    }

    const unlocked = getUnlockedEnemyKinds(this.wave);
    let totalWeight = 0;
    for (const kind of unlocked) {
      totalWeight += ENEMY_WEIGHTS[kind];
    }

    let roll = this.rng() * totalWeight;
    for (const kind of unlocked) {
      roll -= ENEMY_WEIGHTS[kind];
      if (roll <= 0) {
        return kind;
      }
    }
    return unlocked[unlocked.length - 1];
  }

  private computeTierMult(kind: EnemyKind): number {
    const tierIndex = Math.floor((this.wave - 1) / 5);
    return kind === 'boss' ? 1 + tierIndex * 0.35 : 1 + tierIndex * 0.15;
  }
}

/**
 * WaveManager - Handles wave progression, enemy spawning, and boss waves
 * Zero per-frame allocations - uses pre-computed spawn schedules
 */

import { EnemyKind, WaveConfig, GameConfig, DEFAULT_GAME_CONFIG, CollisionLayer } from './types';
import { entityPool } from './EntityPool';

export enum WaveState {
  SPAWNING = 'spawning',
  ACTIVE = 'active',
  COMPLETED = 'completed',
}

interface SpawnScheduleEntry {
  time: number; // seconds from wave start
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  speed: number;
  radius: number;
  scoreValue: number;
  shardDropChance: number;
  color: string;
}

interface WaveData {
  schedule: SpawnScheduleEntry[];
  totalEnemies: number;
  isBossWave: boolean;
  bossConfig?: SpawnScheduleEntry;
}

export class WaveManager {
  private config: GameConfig;
  private currentWaveData: WaveData | null = null;
  private waveElapsedTime = 0;
  private spawnIndex = 0;
  private enemiesSpawned = 0;
  private enemiesKilled = 0;
  private currentWave = 0;
  private tier = 1;

  // Pre-computed spawn data for waves 1-100 (loops after)
  private waveCache: Map<number, WaveData> = new Map();

  constructor(config: Partial<GameConfig> = {}) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.precomputeWaves();
  }

  private precomputeWaves(): void {
    for (let wave = 1; wave <= 100; wave++) {
      this.waveCache.set(wave, this.generateWaveData(wave));
    }
  }

  private generateWaveData(wave: number): WaveData {
    const isBossWave = wave % 10 === 0;
    const schedule: SpawnScheduleEntry[] = [];

    if (isBossWave) {
      // Boss wave - single boss + minions
      const bossConfig = this.generateBossConfig(wave);
      schedule.push(bossConfig);

      // Add minion spawns throughout the wave
      const minionCount = 8 + wave * 0.5;
      for (let i = 0; i < minionCount; i++) {
        const time = 3 + i * 2 + Math.random() * 1.5;
        schedule.push(this.generateMinionConfig(wave, time));
      }
    } else {
      // Regular wave
      const enemyCount = this.calculateEnemyCount(wave);
      const enemyTypes = this.getEnemyTypesForWave(wave);
      const spawnInterval = this.calculateSpawnInterval(wave);

      for (let i = 0; i < enemyCount; i++) {
        const kind = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
        const time =
          i === 0
            ? 0.2
            : 0.2 + i * spawnInterval + Math.random() * (spawnInterval * 0.3);
        schedule.push(this.generateEnemyConfig(kind, wave, time));
      }
    }

    // Sort by time
    schedule.sort((a, b) => a.time - b.time);

    return {
      schedule,
      totalEnemies: isBossWave ? schedule.length - 1 : schedule.length, // Exclude boss from count
      isBossWave,
      bossConfig: isBossWave ? schedule[0] : undefined,
    };
  }

  private calculateEnemyCount(wave: number): number {
    // Base 8, +2 per wave, capped at 60
    return Math.min(8 + wave * 2, 60);
  }

  private getEnemyTypesForWave(wave: number): EnemyKind[] {
    const types: EnemyKind[] = ['drone'];

    if (wave >= 2) types.push('weaver');
    if (wave >= 4) types.push('charger');
    if (wave >= 6) types.push('splitter');
    if (wave >= 8) types.push('tank');
    if (wave >= 12) types.push('phantom');

    return types;
  }

  private calculateSpawnInterval(wave: number): number {
    // Starts at 1.5s, decreases to 0.3s
    return Math.max(1.5 - wave * 0.02, 0.3);
  }

  private generateEnemyConfig(
    kind: EnemyKind,
    wave: number,
    time: number
  ): SpawnScheduleEntry {
    // Spawn from edges (outside safe zone)
    const { x, y } = this.getSpawnPosition();

    // Scale stats with wave & tier
    const hpMultiplier = (1 + (wave - 1) * 0.08) * this.getTierHpMultiplier();
    const speedMultiplier = (1 + (wave - 1) * 0.015) * this.getTierSpeedMultiplier();

    const baseConfig = this.getEnemyBaseConfig(kind);
    const hp = Math.floor(baseConfig.hp * hpMultiplier);
    const speed = baseConfig.speed * speedMultiplier;
    const scoreValue = baseConfig.scoreValue + Math.floor(wave * 0.5);
    const shardDropChance = Math.min(baseConfig.shardDropChance + wave * 0.005, 0.35);

    return {
      time,
      kind,
      x,
      y,
      hp,
      speed,
      radius: baseConfig.radius,
      scoreValue,
      shardDropChance,
      color: baseConfig.color,
    };
  }

  private generateBossConfig(wave: number): SpawnScheduleEntry {
    const { x, y } = this.getSpawnPosition(true);

    const hp = Math.floor(500 * Math.pow(1.15, Math.floor(wave / 10)) * this.getTierHpMultiplier());
    const speed = (40 + wave * 0.5) * this.getTierSpeedMultiplier();
    const radius = 50 + Math.floor(wave / 10) * 5;
    const scoreValue = 500 + wave * 50;

    return {
      time: 0, // Spawn immediately
      kind: 'boss',
      x,
      y,
      hp,
      speed,
      radius,
      scoreValue,
      shardDropChance: 1.0,
      color: this.getBossColor(wave),
    };
  }

  private generateMinionConfig(wave: number, time: number): SpawnScheduleEntry {
    const kinds: EnemyKind[] = ['drone', 'weaver', 'charger'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const { x, y } = this.getSpawnPosition();

    const hpMultiplier = (1 + (wave - 1) * 0.05) * this.getTierHpMultiplier();
    const baseConfig = this.getEnemyBaseConfig(kind);

    return {
      time,
      kind,
      x,
      y,
      hp: Math.floor(baseConfig.hp * hpMultiplier * 0.6), // Weaker minions
      speed: baseConfig.speed * 1.2 * this.getTierSpeedMultiplier(),
      radius: baseConfig.radius,
      scoreValue: Math.floor(baseConfig.scoreValue * 0.5),
      shardDropChance: 0.1,
      color: baseConfig.color,
    };
  }

  private getTierHpMultiplier(): number {
    return 1 + (this.tier - 1) * 0.65;
  }

  private getTierSpeedMultiplier(): number {
    return 1 + (this.tier - 1) * 0.08;
  }

  private getEnemyBaseConfig(kind: EnemyKind): {
    hp: number;
    speed: number;
    radius: number;
    scoreValue: number;
    shardDropChance: number;
    color: string;
  } {
    switch (kind) {
      case 'drone':
        return { hp: 30, speed: 80, radius: 16, scoreValue: 10, shardDropChance: 0.15, color: '#00F0FF' };
      case 'weaver':
        return { hp: 25, speed: 90, radius: 14, scoreValue: 15, shardDropChance: 0.2, color: '#9D4EDD' };
      case 'charger':
        return { hp: 40, speed: 50, radius: 18, scoreValue: 20, shardDropChance: 0.15, color: '#FF4A8D' };
      case 'splitter':
        return { hp: 35, speed: 85, radius: 15, scoreValue: 25, shardDropChance: 0.25, color: '#FF8AA0' };
      case 'tank':
        return { hp: 120, speed: 45, radius: 22, scoreValue: 40, shardDropChance: 0.3, color: '#FFB800' };
      case 'phantom':
        return { hp: 50, speed: 95, radius: 16, scoreValue: 35, shardDropChance: 0.2, color: '#9D4EDD' };
      case 'boss':
        return { hp: 500, speed: 40, radius: 50, scoreValue: 500, shardDropChance: 1.0, color: '#FF007F' };
    }
  }

  private getBossColor(wave: number): string {
    const bossColors = ['#FF007F', '#9D4EDD', '#FFB800', '#00E676', '#00F0FF'];
    return bossColors[Math.floor(wave / 10) % bossColors.length];
  }

  private getSpawnPosition(isBoss: boolean = false): { x: number; y: number } {
    const margin = isBoss ? 100 : 50;
    const safeZone = this.config.safeZoneRadius;
    const cx = this.config.screenWidth / 2;
    const cy = this.config.screenHeight / 2;

    // Pick random edge
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;

    switch (edge) {
      case 0: // Top
        x = Math.random() * this.config.screenWidth;
        y = -margin;
        break;
      case 1: // Right
        x = this.config.screenWidth + margin;
        y = Math.random() * this.config.screenHeight;
        break;
      case 2: // Bottom
        x = Math.random() * this.config.screenWidth;
        y = this.config.screenHeight + margin;
        break;
      case 3: // Left
        x = -margin;
        y = Math.random() * this.config.screenHeight;
        break;
    }

    // Ensure not in safe zone
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < safeZone) {
      const pushDist = safeZone - dist + 10;
      if (dist > 0) {
        x += (dx / dist) * pushDist;
        y += (dy / dist) * pushDist;
      } else {
        x = cx + safeZone + 10;
      }
    }

    return { x, y };
  }

  private rebuildWaveCache(): void {
    this.waveCache.clear();
    this.precomputeWaves();

    if (this.currentWave > 0) {
      this.currentWaveData =
        this.waveCache.get(((this.currentWave - 1) % 100) + 1) ||
        this.generateWaveData(this.currentWave);
      this.spawnIndex = Math.min(this.spawnIndex, this.currentWaveData.schedule.length);
    }
  }

  // === Public API ===

  setTier(tier: number): void {
    const nextTier = Math.max(1, Math.min(10, Math.floor(tier)));
    if (this.tier === nextTier) return;
    this.tier = nextTier;
    this.rebuildWaveCache();
  }

  getTier(): number {
    return this.tier;
  }

  setViewport(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    if (this.config.screenWidth === width && this.config.screenHeight === height) return;

    this.config.screenWidth = width;
    this.config.screenHeight = height;
    this.rebuildWaveCache();
  }

  startWave(wave: number): void {
    this.currentWave = wave;
    this.currentWaveData = this.waveCache.get(((wave - 1) % 100) + 1) || this.generateWaveData(wave);
    this.waveElapsedTime = 0;
    this.spawnIndex = 0;
    this.enemiesSpawned = 0;
    this.enemiesKilled = 0;
  }

  update(dt: number, _currentWave: number): WaveState {
    if (!this.currentWaveData) return WaveState.COMPLETED;

    this.waveElapsedTime += dt;
    return this.getWaveState();
  }

  private getWaveState(): WaveState {
    if (!this.currentWaveData) return WaveState.COMPLETED;

    if (
      this.enemiesKilled >= this.currentWaveData.totalEnemies &&
      this.spawnIndex >= this.currentWaveData.schedule.length
    ) {
      return WaveState.COMPLETED;
    }

    if (this.spawnIndex < this.currentWaveData.schedule.length) {
      return WaveState.SPAWNING;
    }

    return WaveState.ACTIVE;
  }

  getPendingSpawns(): SpawnScheduleEntry[] {
    if (!this.currentWaveData) return [];

    const spawns: SpawnScheduleEntry[] = [];

    while (
      this.spawnIndex < this.currentWaveData.schedule.length &&
      this.currentWaveData.schedule[this.spawnIndex].time <= this.waveElapsedTime
    ) {
      spawns.push(this.currentWaveData.schedule[this.spawnIndex]);
      this.spawnIndex++;
      this.enemiesSpawned++;
    }

    return spawns;
  }

  registerEnemyKilled(): void {
    this.enemiesKilled++;
  }

  getCurrentWave(): number {
    return this.currentWave;
  }

  getProgress(): number {
    if (!this.currentWaveData) return 1;
    const total = this.currentWaveData.totalEnemies;
    if (total === 0) return 1;
    return Math.min(this.enemiesKilled / total, 1);
  }

  getRemainingEnemies(): number {
    if (!this.currentWaveData) return 0;
    return Math.max(0, this.currentWaveData.totalEnemies - this.enemiesKilled);
  }

  isBossWave(): boolean {
    return this.currentWaveData?.isBossWave ?? false;
  }

  getBossConfig(): SpawnScheduleEntry | undefined {
    return this.currentWaveData?.bossConfig;
  }

  // For debugging
  getWaveInfo(): { wave: number; totalEnemies: number; spawned: number; killed: number; state: WaveState } {
    return {
      wave: this.currentWave,
      totalEnemies: this.currentWaveData?.totalEnemies ?? 0,
      spawned: this.enemiesSpawned,
      killed: this.enemiesKilled,
      state: this.getWaveState(),
    };
  }
}
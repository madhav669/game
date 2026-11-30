/**
 * EntityPool - Zero-allocation object pooling for game entities
 * Pre-allocates arrays and reuses inactive objects to prevent GC stutters
 */

import {
  Entity,
  EnemyEntity,
  BulletEntity,
  ShardEntity,
  ParticleEntity,
  CoreEntity,
  BossEntity,
  EnemyKind,
  POOL_SIZES,
  Vec2,
  CollisionLayer,
} from './types';

export class EntityPool {
  // Pre-allocated pools
  private enemies: EnemyEntity[] = [];
  private bullets: BulletEntity[] = [];
  private shards: ShardEntity[] = [];
  private particles: ParticleEntity[] = [];
  private cores: CoreEntity[] = [];
  private bosses: BossEntity[] = [];

  // Free lists (indices of available slots)
  private enemyFree: number[] = [];
  private bulletFree: number[] = [];
  private shardFree: number[] = [];
  private particleFree: number[] = [];
  private coreFree: number[] = [];
  private bossFree: number[] = [];

  // Active entity lists (for iteration without allocation)
  private activeEnemies: EnemyEntity[] = [];
  private activeBullets: BulletEntity[] = [];
  private activeShards: ShardEntity[] = [];
  private activeParticles: ParticleEntity[] = [];
  private activeBosses: BossEntity[] = [];

  // Core reference (single instance)
  private coreRef: CoreEntity | null = null;

  // ID counter
  private nextId = 1;

  constructor() {
    this.initializePools();
  }

  private initializePools(): void {
    // Enemies
    for (let i = 0; i < POOL_SIZES.enemies; i++) {
      this.enemies.push(this.createEmptyEnemy(i));
      this.enemyFree.push(i);
    }

    // Bullets
    for (let i = 0; i < POOL_SIZES.bullets; i++) {
      this.bullets.push(this.createEmptyBullet(i));
      this.bulletFree.push(i);
    }

    // Shards
    for (let i = 0; i < POOL_SIZES.shards; i++) {
      this.shards.push(this.createEmptyShard(i));
      this.shardFree.push(i);
    }

    // Particles
    for (let i = 0; i < POOL_SIZES.particles; i++) {
      this.particles.push(this.createEmptyParticle(i));
      this.particleFree.push(i);
    }

    // Cores (only need 1)
    this.cores.push(this.createEmptyCore(0));
    this.coreFree.push(0);

    // Bosses (small pool)
    for (let i = 0; i < 10; i++) {
      this.bosses.push(this.createEmptyBoss(i));
      this.bossFree.push(i);
    }
  }

  // Factory methods for empty entities
  private createEmptyEnemy(poolIndex: number): EnemyEntity {
    return {
      id: 0,
      type: 'enemy',
      active: false,
      kind: 'drone',
      wave: 0,
      scoreValue: 0,
      shardDropChance: 0,
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      radius: 0,
      hp: 0,
      maxHp: 0,
      rotation: 0,
      color: '',
      poolIndex,
      behaviorTimer: 0,
      behaviorPhase: 0,
      glowIntensity: 1,
      trailPositions: Array.from({ length: 8 }, () => ({ x: 0, y: 0 })),
      trailHead: 0,
      hitFlashTimer: 0,
      stunTimer: 0,
    };
  }

  private createEmptyBullet(poolIndex: number): BulletEntity {
    return {
      id: 0,
      type: 'bullet',
      active: false,
      damage: 0,
      pierce: 0,
      maxPierce: 1,
      isPlayerBullet: true,
      trailLength: 0,
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      radius: 0,
      hp: 1,
      maxHp: 1,
      rotation: 0,
      color: '#00F0FF',
      poolIndex,
    };
  }

  private createEmptyShard(poolIndex: number): ShardEntity {
    return {
      id: 0,
      type: 'shard',
      active: false,
      value: 1,
      magnetic: false,
      magnetRadius: 120,
      lifeTimer: 0,
      bobOffset: 0,
      bobSpeed: 0,
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      radius: 8,
      hp: 1,
      maxHp: 1,
      rotation: 0,
      color: '#FFB800',
      poolIndex,
    };
  }

  private createEmptyParticle(poolIndex: number): ParticleEntity {
    return {
      id: 0,
      type: 'particle',
      active: false,
      particleKind: 'spark',
      life: 0,
      maxLife: 0,
      startSize: 0,
      endSize: 0,
      startColor: '',
      endColor: '',
      gravity: 0,
      fadeRate: 0,
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      radius: 0,
      hp: 1,
      maxHp: 1,
      rotation: 0,
      color: '',
      poolIndex,
    };
  }

  private createEmptyCore(poolIndex: number): CoreEntity {
    return {
      id: 0,
      type: 'core',
      active: false,
      position: { x: 0, y: 0 },
      velocity: { x: 0, y: 0 },
      radius: 40,
      hp: 100,
      maxHp: 100,
      rotation: 0,
      color: '#00F0FF',
      poolIndex,
      shieldHp: 0,
      maxShieldHp: 0,
      shieldRegenRate: 0,
      shieldRegenDelay: 0,
      lastHitTime: 0,
      overdriveActive: false,
      overdriveEndTime: 0,
      overdriveCooldownEnd: 0,
    };
  }

  private createEmptyBoss(poolIndex: number): BossEntity {
    const enemy = this.createEmptyEnemy(poolIndex);
    return {
      ...enemy,
      type: 'enemy',
      kind: 'boss',
      phase: 0,
      maxPhases: 3,
      phaseHpThresholds: [],
      patternIndex: 0,
      patternTimer: 0,
      spawnMinionsTimer: 0,
      weakPointAngle: 0,
      weakPointActive: false,
    };
  }

  // === Core Management ===
  getCore(): CoreEntity {
    if (!this.coreRef) {
      this.coreRef = this.cores[0];
      this.coreRef.active = true;
      this.coreRef.id = this.nextId++;
    }
    return this.coreRef;
  }

  resetCore(config: { x: number; y: number; maxHp: number; maxShield: number; radius: number }): CoreEntity {
    const core = this.getCore();
    core.position.x = config.x;
    core.position.y = config.y;
    core.maxHp = config.maxHp;
    core.hp = config.maxHp;
    core.maxShieldHp = config.maxShield;
    core.shieldHp = config.maxShield;
    core.radius = config.radius;
    core.shieldRegenRate = 5; // HP/sec
    core.shieldRegenDelay = 3; // seconds
    core.lastHitTime = -9999;
    core.overdriveActive = false;
    core.overdriveEndTime = 0;
    core.overdriveCooldownEnd = 0;
    core.rotation = 0;
    return core;
  }

  // === Enemy Spawning ===
  spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    wave: number,
    config: { hp: number; speed: number; radius: number; scoreValue: number; shardDropChance: number; color: string }
  ): EnemyEntity | null {
    if (this.enemyFree.length === 0) {
      // Pool exhausted - should not happen with proper sizing
      console.warn('Enemy pool exhausted!');
      return null;
    }

    const index = this.enemyFree.pop()!;
    const enemy = this.enemies[index];

    enemy.id = this.nextId++;
    enemy.active = true;
    enemy.kind = kind;
    enemy.wave = wave;
    enemy.position.x = x;
    enemy.position.y = y;
    enemy.velocity.x = 0;
    enemy.velocity.y = 0;
    enemy.radius = config.radius;
    enemy.maxHp = config.hp;
    enemy.hp = config.hp;
    enemy.scoreValue = config.scoreValue;
    enemy.shardDropChance = config.shardDropChance;
    enemy.color = config.color;
    enemy.rotation = 0;
    enemy.behaviorTimer = 0;
    enemy.behaviorPhase = 0;
    enemy.glowIntensity = 1;
    enemy.trailHead = 0;
    enemy.hitFlashTimer = 0;
    enemy.stunTimer = 0;

    // Reset trail positions
    for (let i = 0; i < enemy.trailPositions.length; i++) {
      enemy.trailPositions[i].x = x;
      enemy.trailPositions[i].y = y;
    }

    this.activeEnemies.push(enemy);
    return enemy;
  }

  spawnBoss(
    x: number,
    y: number,
    wave: number,
    config: { hp: number; speed: number; radius: number; scoreValue: number; phases: number; color: string }
  ): BossEntity | null {
    if (this.bossFree.length === 0) {
      console.warn('Boss pool exhausted!');
      return null;
    }

    const index = this.bossFree.pop()!;
    const boss = this.bosses[index];

    boss.id = this.nextId++;
    boss.active = true;
    boss.kind = 'boss';
    boss.wave = wave;
    boss.position.x = x;
    boss.position.y = y;
    boss.velocity.x = 0;
    boss.velocity.y = 0;
    boss.radius = config.radius;
    boss.maxHp = config.hp;
    boss.hp = config.hp;
    boss.scoreValue = config.scoreValue;
    boss.shardDropChance = 1.0;
    boss.color = config.color;
    boss.rotation = 0;
    boss.behaviorTimer = 0;
    boss.behaviorPhase = 0;
    boss.glowIntensity = 1.5;
    boss.trailHead = 0;
    boss.hitFlashTimer = 0;
    boss.stunTimer = 0;
    boss.phase = 0;
    boss.maxPhases = config.phases;
    boss.phaseHpThresholds = this.generatePhaseThresholds(config.hp, config.phases);
    boss.patternIndex = 0;
    boss.patternTimer = 0;
    boss.spawnMinionsTimer = 0;
    boss.weakPointActive = false;

    for (let i = 0; i < boss.trailPositions.length; i++) {
      boss.trailPositions[i].x = x;
      boss.trailPositions[i].y = y;
    }

    this.activeBosses.push(boss);
    this.activeEnemies.push(boss); // Also in enemies for unified iteration
    return boss;
  }

  private generatePhaseThresholds(maxHp: number, phases: number): number[] {
    const thresholds: number[] = [];
    for (let i = 1; i < phases; i++) {
      thresholds.push(Math.floor(maxHp * (1 - i / phases)));
    }
    return thresholds;
  }

  // === Bullet Spawning ===
  spawnBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    pierce: number,
    color: string,
    isPlayerBullet: boolean
  ): BulletEntity | null {
    if (this.bulletFree.length === 0) {
      // Reuse oldest active bullet (ring buffer behavior)
      const oldest = this.activeBullets.shift()!;
      this.despawnBullet(oldest);
    }

    const index = this.bulletFree.pop()!;
    const bullet = this.bullets[index];

    bullet.id = this.nextId++;
    bullet.active = true;
    bullet.position.x = x;
    bullet.position.y = y;
    bullet.velocity.x = Math.cos(angle) * speed;
    bullet.velocity.y = Math.sin(angle) * speed;
    bullet.radius = 4;
    bullet.hp = pierce;
    bullet.maxHp = pierce;
    bullet.damage = damage;
    bullet.pierce = pierce;
    bullet.maxPierce = pierce;
    bullet.isPlayerBullet = isPlayerBullet;
    bullet.rotation = angle;
    bullet.color = color;
    bullet.trailLength = 0;

    this.activeBullets.push(bullet);
    return bullet;
  }

  // === Shard Spawning ===
  spawnShard(
    x: number,
    y: number,
    value: number,
    magnetic: boolean = false
  ): ShardEntity | null {
    if (this.shardFree.length === 0) {
      const oldest = this.activeShards.shift()!;
      this.despawnShard(oldest);
    }

    const index = this.shardFree.pop()!;
    const shard = this.shards[index];

    shard.id = this.nextId++;
    shard.active = true;
    shard.position.x = x;
    shard.position.y = y;
    shard.velocity.x = (Math.random() - 0.5) * 40;
    shard.velocity.y = (Math.random() - 0.5) * 40;
    shard.radius = 8;
    shard.value = value;
    shard.magnetic = magnetic;
    shard.magnetRadius = magnetic ? 200 : 80;
    shard.lifeTimer = 8000; // 8 seconds
    shard.bobOffset = Math.random() * Math.PI * 2;
    shard.bobSpeed = 2 + Math.random() * 2;
    shard.color = '#FFB800';

    this.activeShards.push(shard);
    return shard;
  }

  // === Particle Spawning ===
  spawnParticle(
    kind: ParticleEntity['particleKind'],
    x: number,
    y: number,
    config: {
      count?: number;
      speed?: number;
      size?: number;
      life?: number;
      color?: string;
      gravity?: number;
    } = {}
  ): ParticleEntity[] {
    const count = config.count ?? 1;
    const spawned: ParticleEntity[] = [];

    for (let i = 0; i < count; i++) {
      if (this.particleFree.length === 0) {
        const oldest = this.activeParticles.shift()!;
        this.despawnParticle(oldest);
      }

      const index = this.particleFree.pop()!;
      const particle = this.particles[index];

      particle.id = this.nextId++;
      particle.active = true;
      particle.particleKind = kind;
      particle.position.x = x;
      particle.position.y = y;

      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = config.speed ?? (50 + Math.random() * 100);
      particle.velocity.x = Math.cos(angle) * speed;
      particle.velocity.y = Math.sin(angle) * speed;

      const size = config.size ?? (2 + Math.random() * 4);
      particle.radius = size;
      particle.startSize = size;
      particle.endSize = 0;
      particle.life = 0;
      particle.maxLife = config.life ?? (300 + Math.random() * 500);
      particle.startColor = config.color ?? this.getParticleColor(kind);
      particle.endColor = this.getParticleEndColor(kind);
      particle.gravity = config.gravity ?? 0;
      particle.fadeRate = 1 / particle.maxLife;
      particle.color = particle.startColor;

      this.activeParticles.push(particle);
      spawned.push(particle);
    }

    return spawned;
  }

  private getParticleColor(kind: ParticleEntity['particleKind']): string {
    switch (kind) {
      case 'explosion': return '#FF4A8D';
      case 'spark': return '#00F0FF';
      case 'trail': return '#00F0FF';
      case 'emp': return '#9D4EDD';
      case 'heal': return '#00E676';
      case 'shield': return '#00F0FF';
      default: return '#FFFFFF';
    }
  }

  private getParticleEndColor(kind: ParticleEntity['particleKind']): string {
    switch (kind) {
      case 'explosion': return '#FF007F';
      case 'spark': return '#00DBE9';
      case 'trail': return 'rgba(0,240,255,0)';
      case 'emp': return 'rgba(157,78,221,0)';
      case 'heal': return 'rgba(0,230,118,0)';
      case 'shield': return 'rgba(0,240,255,0)';
      default: return 'rgba(255,255,255,0)';
    }
  }

  // === Despawn Methods ===
  despawnEnemy(enemy: EnemyEntity): void {
    if (!enemy.active) return;
    enemy.active = false;
    this.enemyFree.push(enemy.poolIndex);

    // Remove from active list (swap with last for O(1))
    const idx = this.activeEnemies.indexOf(enemy);
    if (idx !== -1) {
      const last = this.activeEnemies.pop()!;
      if (idx < this.activeEnemies.length) {
        this.activeEnemies[idx] = last;
      }
    }

    // Also remove from bosses if it was a boss
    const bossIdx = this.activeBosses.indexOf(enemy as BossEntity);
    if (bossIdx !== -1) {
      const last = this.activeBosses.pop()!;
      if (bossIdx < this.activeBosses.length) {
        this.activeBosses[bossIdx] = last;
      }
      this.bossFree.push(enemy.poolIndex);
    }
  }

  despawnBullet(bullet: BulletEntity): void {
    if (!bullet.active) return;
    bullet.active = false;
    this.bulletFree.push(bullet.poolIndex);

    const idx = this.activeBullets.indexOf(bullet);
    if (idx !== -1) {
      const last = this.activeBullets.pop()!;
      if (idx < this.activeBullets.length) {
        this.activeBullets[idx] = last;
      }
    }
  }

  despawnShard(shard: ShardEntity): void {
    if (!shard.active) return;
    shard.active = false;
    this.shardFree.push(shard.poolIndex);

    const idx = this.activeShards.indexOf(shard);
    if (idx !== -1) {
      const last = this.activeShards.pop()!;
      if (idx < this.activeShards.length) {
        this.activeShards[idx] = last;
      }
    }
  }

  despawnParticle(particle: ParticleEntity): void {
    if (!particle.active) return;
    particle.active = false;
    this.particleFree.push(particle.poolIndex);

    const idx = this.activeParticles.indexOf(particle);
    if (idx !== -1) {
      const last = this.activeParticles.pop()!;
      if (idx < this.activeParticles.length) {
        this.activeParticles[idx] = last;
      }
    }
  }

  // === Active Entity Accessors (for game loop iteration) ===
  getActiveEnemies(): readonly EnemyEntity[] {
    return this.activeEnemies;
  }

  getActiveBullets(): readonly BulletEntity[] {
    return this.activeBullets;
  }

  getActiveShards(): readonly ShardEntity[] {
    return this.activeShards;
  }

  getActiveParticles(): readonly ParticleEntity[] {
    return this.activeParticles;
  }

  getActiveBosses(): readonly BossEntity[] {
    return this.activeBosses;
  }

  // === Utility ===
  getAllActiveEntities(): Entity[] {
    return [
      ...this.activeEnemies,
      ...this.activeBullets,
      ...this.activeShards,
      ...this.activeParticles,
    ];
  }

  clearAll(): void {
    // Despawn all active entities
    for (const enemy of this.activeEnemies) this.despawnEnemy(enemy);
    for (const bullet of this.activeBullets) this.despawnBullet(bullet);
    for (const shard of this.activeShards) this.despawnShard(shard);
    for (const particle of this.activeParticles) this.despawnParticle(particle);
    for (const boss of this.activeBosses) this.despawnEnemy(boss);
  }

  // Pool stats for debugging
  getPoolStats() {
    return {
      enemies: { total: POOL_SIZES.enemies, active: this.activeEnemies.length, free: this.enemyFree.length },
      bullets: { total: POOL_SIZES.bullets, active: this.activeBullets.length, free: this.bulletFree.length },
      shards: { total: POOL_SIZES.shards, active: this.activeShards.length, free: this.shardFree.length },
      particles: { total: POOL_SIZES.particles, active: this.activeParticles.length, free: this.particleFree.length },
      bosses: { total: 10, active: this.activeBosses.length, free: this.bossFree.length },
    };
  }
}

// Singleton instance
export const entityPool = new EntityPool();
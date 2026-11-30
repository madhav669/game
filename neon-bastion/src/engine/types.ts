/**
 * Core entity type definitions for the game engine
 * Zero-allocation interfaces for object pooling
 */

export type EntityType = 'enemy' | 'bullet' | 'shard' | 'particle' | 'core' | 'boss';

export type BuffKind =
  | 'fireRate'
  | 'bulletDamage'
  | 'bulletPierce'
  | 'bulletSpeed'
  | 'spreadShot'
  | 'multiShot'
  | 'coreHP'
  | 'coreRegen'
  | 'shieldCapacity'
  | 'shieldRegen'
  | 'shardMagnet'
  | 'shardValue'
  | 'overdriveDuration'
  | 'overdriveCooldown'
  | 'empRadius'
  | 'empCooldown'
  | 'xpMultiplier'
  | 'explosiveRounds'
  | 'chainLightning'
  | 'timeDilation';

export type EnemyKind =
  | 'drone'        // Basic, straight line
  | 'weaver'       // Sine wave horizontal
  | 'charger'      // Accelerates toward core
  | 'splitter'     // Splits into 2 on death
  | 'tank'         // High HP, slow
  | 'phantom'      // Phases (invulnerable intervals)
  | 'boss';        // Unique per wave 10, 20, 30...

export interface Vec2 {
  x: number;
  y: number;
}

export interface BaseEntity {
  id: number;
  type: EntityType;
  active: boolean;
  position: Vec2;
  velocity: Vec2;
  radius: number;
  hp: number;
  maxHp: number;
  rotation: number;
  color: string;
  // Pool management
  poolIndex: number;
}

export interface EnemyEntity extends BaseEntity {
  type: 'enemy';
  kind: EnemyKind;
  wave: number;
  scoreValue: number;
  shardDropChance: number;
  // Behavior
  behaviorTimer: number;
  behaviorPhase: number;
  // Visual
  glowIntensity: number;
  trailPositions: Vec2[]; // Fixed-size circular buffer
  trailHead: number;
  hitFlashTimer?: number;
  stunTimer?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  isCrit: boolean;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export type InRunUpgradeKey = 'damage' | 'fireRate' | 'crit' | 'shield';

export type WeaponEvolutionId =
  | 'teslaStorm'
  | 'clusterBarrage'
  | 'railgunLance'
  | 'solarOrbitals'
  | 'aegisBastion';

export interface BulletEntity extends BaseEntity {
  type: 'bullet';
  damage: number;
  pierce: number;        // Enemies pierced
  maxPierce: number;
  isPlayerBullet: boolean;
  trailLength: number;
}

export interface ShardEntity extends BaseEntity {
  type: 'shard';
  value: number;
  magnetic: boolean;
  magnetRadius: number;
  lifeTimer: number;     // Auto-collect after expiry
  bobOffset: number;     // Visual bob animation
  bobSpeed: number;
}

export interface ParticleEntity extends BaseEntity {
  type: 'particle';
  particleKind: 'explosion' | 'spark' | 'trail' | 'emp' | 'heal' | 'shield';
  life: number;
  maxLife: number;
  startSize: number;
  endSize: number;
  startColor: string;
  endColor: string;
  gravity: number;
  fadeRate: number;
}

export interface CoreEntity extends BaseEntity {
  type: 'core';
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  shieldRegenRate: number;
  shieldRegenDelay: number;
  lastHitTime: number;
  // Overdrive state
  overdriveActive: boolean;
  overdriveEndTime: number;
  overdriveCooldownEnd: number;
}

export interface BossEntity extends EnemyEntity {
  type: 'enemy';
  kind: 'boss';
  phase: number;
  maxPhases: number;
  phaseHpThresholds: number[];
  // Boss-specific
  patternIndex: number;
  patternTimer: number;
  spawnMinionsTimer: number;
  weakPointAngle: number;
  weakPointActive: boolean;
}

// Union type for all entities
export type Entity =
  | EnemyEntity
  | BulletEntity
  | ShardEntity
  | ParticleEntity
  | CoreEntity
  | BossEntity;

// Pool configuration constants
export const POOL_SIZES = {
  enemies: 120,
  bullets: 300,
  shards: 80,
  particles: 500,
} as const;

export const MAX_TRAIL_LENGTH = 8;

// Collision categories for broad-phase
export const CollisionLayer = {
  PLAYER_BULLET: 1,
  ENEMY: 2,
  SHARD: 4,
  CORE: 8,
  ENEMY_BULLET: 16,
  PARTICLE: 32,
} as const;

export type CollisionLayer = typeof CollisionLayer[keyof typeof CollisionLayer];

// Wave configuration
export interface WaveConfig {
  waveNumber: number;
  enemyCount: number;
  enemyTypes: EnemyKind[];
  spawnIntervalMs: number;
  isBossWave: boolean;
  bossKind?: EnemyKind;
  shardMultiplier: number;
}

export interface GameConfig {
  // Core
  coreBaseHp: number;
  coreBaseShield: number;
  coreRadius: number;
  // Turret
  turretBaseDamage: number;
  turretBaseFireRate: number; // shots per second
  turretBaseRange: number;
  bulletBaseSpeed: number;
  bulletBasePierce: number;
  // Enemies
  enemyBaseSpeed: number;
  enemyBaseHp: number;
  // Shards
  shardBaseValue: number;
  shardMagnetRadius: number;
  shardLifeMs: number;
  // Screen
  screenWidth: number;
  screenHeight: number;
  safeZoneRadius: number; // No-spawn zone around core
  // Rendering
  fpsMode: 'adaptive' | '60fps';
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  coreBaseHp: 100,
  coreBaseShield: 0,
  coreRadius: 40,
  turretBaseDamage: 10,
  turretBaseFireRate: 3,
  turretBaseRange: 9999,
  bulletBaseSpeed: 600,
  bulletBasePierce: 1,
  enemyBaseSpeed: 80,
  enemyBaseHp: 30,
  shardBaseValue: 1,
  shardMagnetRadius: 120,
  shardLifeMs: 8000,
  screenWidth: 360,
  screenHeight: 640,
  safeZoneRadius: 150,
  fpsMode: 'adaptive',
};
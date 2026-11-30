/**
 * GameLoop - Adaptive delta-time physics loop
 * Runs at device native refresh rate (60/90/120Hz) with clamped dt
 * Zero per-frame allocations
 */

import { entityPool, EntityPool } from './EntityPool';
import {
  EnemyEntity,
  BulletEntity,
  ShardEntity,
  ParticleEntity,
  CoreEntity,
  BossEntity,
  EnemyKind,
  BuffKind,
  Vec2,
  GameConfig,
  DEFAULT_GAME_CONFIG,
  CollisionLayer,
  FloatingText,
  LightningArc,
  InRunUpgradeKey,
  WeaponEvolutionId,
} from './types';
import { WaveManager, WaveState } from './WaveManager';
import { playHaptic, playAudio } from '../services/AudioHapticsService';

export type GameState = 'idle' | 'playing' | 'paused' | 'waveTransition' | 'gameOver' | 'buffSelect';

export interface GameLoopCallbacks {
  onWaveComplete: (wave: number, shardsEarned: number) => void;
  onGameOver: (finalWave: number, totalShards: number) => void;
  onShardCollected: (value: number) => void;
  onCoreDamaged: (hp: number, maxHp: number) => void;
  onCoreShieldChanged: (shield: number, maxShield: number) => void;
  onOverdriveStateChanged: (active: boolean, cooldownRemaining: number) => void;
  onBuffSelect: (wave: number) => void;
  onScreenShake: (intensity: number, duration: number) => void;
  onSpawnParticles: (kind: ParticleEntity['particleKind'], x: number, y: number, count: number, color?: string) => void;
  onEnemyKilled?: (isBoss: boolean) => void;
  onSkillActivated?: () => void;
}

export interface MetaBonusInput {
  upgrades: {
    turretDamageLvl: number;
    fireRateLvl: number;
    coreHealthLvl: number;
    offlineCapHours: number;
    critChanceLvl?: number;
    shardBonusLvl?: number;
    shieldCapacityLvl?: number;
  };
  equippedBonuses?: {
    damageMult: number;
    fireRateMult: number;
    hpBonus: number;
    shieldBonus: number;
    shardMult: number;
    critBonus: number;
  };
  coin2x?: boolean;
  tier?: number;
}

export interface GameLoopConfig extends Partial<GameConfig> {
  fpsMode: 'adaptive' | '60fps';
}

const MAX_DT = 0.05; // 50ms clamp - prevents teleportation after background/ads
const TARGET_DT_60FPS = 1 / 60; // ~16.67ms

export class GameLoop {
  private config: GameConfig;
  private callbacks: GameLoopCallbacks;
  private waveManager: WaveManager;

  // Timing
  private lastTimestamp = 0;
  private accumulator = 0;
  private fixedDt = TARGET_DT_60FPS;
  private simTime = 0;
  private gameSpeed: 1 | 1.5 | 2 | 3 = 1;

  // State
  private state: GameState = 'idle';
  private isRunning = false;

  // Game data
  private core: CoreEntity;
  private currentWave = 0;
  private shardsThisRun = 0;
  private totalShardsEarned = 0;
  private energyThisRun = 0;
  private turretAngle = -Math.PI / 2; // Point up initially
  private isFiring = false;
  private autoFire = true;
  private fireCooldown = 0;
  private touchX = 0;
  private touchY = 0;
  private hasTouch = false;

  // Upgrades (from meta)
  private metaDamageMult = 1;
  private metaFireRateMult = 1;
  private coreHealthMult = 1;
  private metaHpBonus = 0;
  private metaShieldBonus = 0;
  private appliedMetaShieldBonus = 0;
  private metaCritChance = 0.08;
  private metaShardMult = 1;
  private coin2xMult = 1;
  private tier = 1;
  private tierShardMult = 1;
  private lastEquippedBonuses = {
    damageMult: 1,
    fireRateMult: 1,
    hpBonus: 0,
    shieldBonus: 0,
    shardMult: 1,
    critBonus: 0,
  };

  // Quest & run counters
  private killsThisRun = 0;
  private pendingQuestKills = 0;
  private pendingQuestSkills = 0;
  private pendingQuestBossKills = 0;

  // In-run upgrades
  private inRunUpgrades: Record<InRunUpgradeKey, number> = {
    damage: 0,
    fireRate: 0,
    crit: 0,
    shield: 0,
  };

  // Crit system
  private critChance = 0.08;
  private critMult = 2.0;

  // Run buff & boost modifiers
  private buffDamageMult = 1;
  private buffFireRateMult = 1;
  private bulletSpeedMult = 1;
  private bonusPierce = 0;
  private shardValueMult = 1;
  private shardMagnetMult = 1;
  private adShardMultiplier = 1;
  private scoreMult = 1;
  private coreRegenRate = 0;
  private spreadShot = false;
  private multiShotCount = 0;
  private explosiveRounds = false;
  private chainLightning = false;
  private enemySpeedMult = 1;
  private empRadiusMult = 1;
  private empCooldownMult = 1;
  private buffStacks: Record<string, number> = {};
  private evolutions: Set<WeaponEvolutionId> = new Set();
  private lastEvolutionUnlocked: WeaponEvolutionId | null = null;
  private lastEvolutionTimer = 0;

  // Orbital blades
  private orbitalAngle = 0;
  private orbitalHitCooldowns: Map<number, number> = new Map();

  // Overdrive
  private overdriveCooldown = 30;
  private overdriveDuration = 10;

  // EMP Nova tactical skill & revive EMP
  private empSkillCooldown = 25;
  private empCooldownEnd = 0;
  private empActive = false;
  private empRadius = 0;
  private empMaxRadius = 0;
  private empDuration = 0;
  private empTotalDuration = 1.5;
  private empIsRevive = false;

  // Orbital Laser tactical skill
  private laserCooldown = 35;
  private laserDuration = 3.5;
  private laserActive = false;
  private laserEndTime = 0;
  private laserCooldownEnd = 0;
  private laserAngle = -Math.PI / 2;
  private laserTickTimer = 0;

  // Screen shake
  private screenShakeIntensity = 0;
  private screenShakeTime = 0;

  // Wave transition
  private waveTransitionTimer = 0;
  private waveTransitionDuration = 3; // seconds

  // Combat juice visuals & stats
  private floatingTexts: FloatingText[] = [];
  private lightningArcs: LightningArc[] = [];
  private damageBySource = {
    turret: 0,
    lightning: 0,
    explosive: 0,
    orbital: 0,
    skill: 0,
  };

  // Input (from Reanimated shared values)
  private aimAngle: number | null = null;

  constructor(config: GameLoopConfig, callbacks: GameLoopCallbacks) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.callbacks = callbacks;
    this.waveManager = new WaveManager(this.config);

    // Initialize core
    this.core = entityPool.getCore();
    this.resetCore();
  }

  // === Public API ===

  setViewport(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.config.screenWidth = width;
    this.config.screenHeight = height;
    this.waveManager.setViewport(width, height);
    this.core.position.x = width / 2;
    this.core.position.y = height / 2;
  }

  setShardMultiplier(mult: number): void {
    this.adShardMultiplier = Math.max(0, mult);
  }

  setTier(tier: number): void {
    const nextTier = Math.max(1, Math.min(10, Math.floor(tier)));
    this.tier = nextTier;
    this.tierShardMult = 1 + (nextTier - 1) * 0.75;
    this.waveManager.setTier(nextTier);
  }

  getTier(): number {
    return this.tier;
  }

  setGameSpeed(speed: 1 | 1.5 | 2 | 3): void {
    this.gameSpeed = speed;
  }

  getGameSpeed(): 1 | 1.5 | 2 | 3 {
    return this.gameSpeed;
  }

  cycleGameSpeed(): 1 | 1.5 | 2 | 3 {
    this.gameSpeed = this.gameSpeed === 1 ? 1.5 : this.gameSpeed === 1.5 ? 2 : 1;
    return this.gameSpeed;
  }

  restartRun(): void {
    this.clearAllEntities();
    this.resetCombatState(true);
    this.currentWave = 1;
    this.shardsThisRun = 0;
    this.killsThisRun = 0;
    this.pendingQuestKills = 0;
    this.pendingQuestSkills = 0;
    this.pendingQuestBossKills = 0;
    this.fireCooldown = 0;
    this.waveTransitionTimer = 0;
    this.resetCore();
    this.waveManager.startWave(1);
    this.state = 'playing';
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    this.callbacks.onOverdriveStateChanged(false, 0);
  }

  restartCurrentWave(): void {
    this.clearAllEntities();
    this.resetCombatState(false);
    this.core.hp = this.core.maxHp;
    this.core.shieldHp = this.core.maxShieldHp;
    this.fireCooldown = 0;
    this.waveTransitionTimer = 0;
    const wave = Math.max(1, this.currentWave);
    this.currentWave = wave;
    this.waveManager.startWave(wave);
    this.state = 'playing';
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    this.callbacks.onOverdriveStateChanged(false, 0);
  }

  /**
   * Trigger a screen shake effect
   * @param intensity Shake intensity: 2 (light), 20 (medium), 30 (heavy)
   * @param duration Duration in seconds
   */
  triggerScreenShake(intensity: number, duration: number): void {
    this.screenShakeIntensity = intensity;
    this.screenShakeTime = duration;
    // Immediately notify callbacks so UI can react
    this.callbacks.onScreenShake(intensity, duration);
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.state = 'playing';
    this.lastTimestamp = performance.now();
    this.currentWave = 1;
    this.shardsThisRun = 0;
    this.killsThisRun = 0;
    this.pendingQuestKills = 0;
    this.pendingQuestSkills = 0;
    this.pendingQuestBossKills = 0;
    this.waveManager.startWave(this.currentWave);
    this.callbacks.onWaveComplete?.(this.currentWave, 0); // Signal wave start
  }

  stop(): void {
    this.isRunning = false;
    this.state = 'idle';
  }

  pause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
    }
  }

  resume(): void {
    if (this.state === 'paused') {
      this.state = 'playing';
      this.lastTimestamp = performance.now(); // Reset to avoid dt spike
    }
  }

  update(timestamp: number): void {
    if (!this.isRunning || this.state === 'paused') return;

    // Calculate delta time
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;

    // Clamp dt to prevent spiral of death
    const clampedDt = Math.min(rawDt, MAX_DT);

    // Handle fpsMode
    const effectiveDt = this.config.fpsMode === '60fps' ? TARGET_DT_60FPS : clampedDt;
    const isSimState = this.state === 'playing' || this.state === 'waveTransition';
    const simDt = isSimState ? effectiveDt * this.gameSpeed : effectiveDt;

    // Accumulate for fixed-step physics if needed
    this.accumulator += simDt;

    // Update screen shake (real-time)
    if (this.screenShakeTime > 0) {
      this.screenShakeTime -= effectiveDt;
      if (this.screenShakeTime <= 0) {
        this.screenShakeIntensity = 0;
      }
    }

    // Update evolution unlock banner timeout (real-time)
    if (this.lastEvolutionTimer > 0) {
      this.lastEvolutionTimer -= effectiveDt;
      if (this.lastEvolutionTimer <= 0) {
        this.lastEvolutionTimer = 0;
        this.lastEvolutionUnlocked = null;
      }
    }

    // Update EMP ring
    if (this.empActive) {
      this.empDuration -= simDt;
      const total = this.empTotalDuration || 1.5;
      this.empRadius = this.empMaxRadius * Math.min(1, Math.max(0, 1 - this.empDuration / total));
      if (this.empDuration <= 0) {
        this.empActive = false;
        this.empRadius = 0;
        this.empIsRevive = false;
      }
    }

    // State machine
    switch (this.state) {
      case 'playing':
        this.updatePlaying(simDt);
        break;
      case 'waveTransition':
        this.updateWaveTransition(simDt);
        break;
      case 'buffSelect':
        // Waiting for buff selection - handled externally
        break;
      case 'gameOver':
        // Waiting for revive or game over confirmation
        break;
    }
  }

  private updatePlaying(dt: number): void {
    this.simTime += dt;

    // Update wave manager
    const waveState = this.waveManager.update(dt, this.currentWave);

    // Spawn enemies from wave manager
    this.handleWaveSpawns();

    // Update turret firing
    this.updateTurret(dt);

    // Update all entities
    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updateShards(dt);
    this.updateParticles(dt);
    this.updateCore(dt);
    this.updateBosses(dt);
    this.updateOrbitals(dt);
    this.updateLaser(dt);
    this.updateCombatVisuals(dt);

    // Collision detection
    this.resolveCollisions();

    // Check wave completion
    if (waveState === WaveState.COMPLETED && entityPool.getActiveEnemies().length === 0) {
      this.enterWaveTransition();
    }

    // Check game over
    if (this.core.hp <= 0) {
      this.handleGameOver();
    }
  }

  private updateWaveTransition(dt: number): void {
    this.simTime += dt;
    this.updateParticles(dt);
    this.updateShards(dt);
    this.updateCombatVisuals(dt);
    this.waveTransitionTimer -= dt;
    if (this.waveTransitionTimer <= 0) {
      const clearedWave = this.currentWave;
      this.currentWave++;
      this.waveManager.startWave(this.currentWave);
      this.state = 'buffSelect';
      this.callbacks.onBuffSelect(clearedWave);
    }
  }

  private enterWaveTransition(): void {
    this.state = 'waveTransition';
    this.waveTransitionTimer = this.waveTransitionDuration;
    this.callbacks.onWaveComplete(this.currentWave, this.shardsThisRun);
  }

  private handleGameOver(): void {
    this.state = 'gameOver';
    this.isRunning = false;
    this.callbacks.onGameOver(this.currentWave, this.shardsThisRun);
  }

  // === Input Handlers ===

  setAimAngle(angle: number): void {
    this.turretAngle = angle;
    this.aimAngle = angle;
  }

  setTouchPosition(x: number, y: number): void {
    this.touchX = x;
    this.touchY = y;
    this.hasTouch = true;
    // Calculate angle from core to touch
    const dx = x - this.core.position.x;
    const dy = y - this.core.position.y;
    this.turretAngle = Math.atan2(dy, dx);
  }

  clearTouch(): void {
    this.hasTouch = false;
  }

  setFiring(firing: boolean): void {
    this.isFiring = firing;
  }

  setAutoFire(auto: boolean): void {
    this.autoFire = auto;
  }

  // === Upgrade Application ===

  applyUpgrades(upgrades: MetaBonusInput['upgrades']): void {
    this.applyMetaBonuses({ upgrades });
  }

  applyMetaBonuses(meta: MetaBonusInput): void {
    const { upgrades } = meta;
    if (meta.equippedBonuses) {
      this.lastEquippedBonuses = { ...meta.equippedBonuses };
    }
    if (meta.coin2x !== undefined) {
      this.coin2xMult = meta.coin2x ? 2 : 1;
    }
    if (meta.tier !== undefined) {
      this.setTier(meta.tier);
    }

    const mod = this.lastEquippedBonuses;
    this.metaDamageMult = (1 + upgrades.turretDamageLvl * 0.2) * mod.damageMult;
    this.metaFireRateMult = (1 + upgrades.fireRateLvl * 0.15) * mod.fireRateMult;
    this.coreHealthMult = 1 + upgrades.coreHealthLvl * 0.25;
    this.metaHpBonus = mod.hpBonus;

    const critLvl = upgrades.critChanceLvl ?? 1;
    this.metaCritChance = 0.08 + Math.max(0, critLvl - 1) * 0.02 + mod.critBonus;
    this.critChance = this.metaCritChance;

    const shardLvl = upgrades.shardBonusLvl ?? 1;
    this.metaShardMult = (1 + Math.max(0, shardLvl - 1) * 0.15) * mod.shardMult;

    const shieldLvl = upgrades.shieldCapacityLvl ?? 1;
    this.metaShieldBonus = Math.max(0, shieldLvl - 1) * 30 + mod.shieldBonus;

    const prevMaxHp = this.core.maxHp || 1;
    const wasFullHp = this.core.hp >= prevMaxHp;
    const newMaxHp = Math.floor(this.config.coreBaseHp * this.coreHealthMult) + this.metaHpBonus;
    this.core.maxHp = newMaxHp;
    this.core.hp = wasFullHp
      ? newMaxHp
      : Math.min(newMaxHp, Math.max(1, Math.floor((this.core.hp / prevMaxHp) * newMaxHp)));
    this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);

    const shieldDelta = this.metaShieldBonus - this.appliedMetaShieldBonus;
    this.appliedMetaShieldBonus = this.metaShieldBonus;
    if (shieldDelta !== 0) {
      this.core.maxShieldHp = Math.max(0, this.core.maxShieldHp + shieldDelta);
      this.core.shieldHp =
        shieldDelta > 0
          ? Math.min(this.core.maxShieldHp, this.core.shieldHp + shieldDelta)
          : Math.min(this.core.shieldHp, this.core.maxShieldHp);
      this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    }
  }

  selectBuff(kind: BuffKind): void {
    this.applyBuffEffect(kind);
    this.state = 'playing';
    this.lastTimestamp = performance.now();
  }

  applyBuff(buff: { type: string; value: number }): void {
    switch (buff.type) {
      case 'damage':
        this.buffDamageMult *= 1 + buff.value;
        break;
      case 'range':
        // Handled via bullet speed
        this.bulletSpeedMult *= 1 + buff.value;
        break;
      case 'pierce':
        this.bonusPierce += Math.max(1, Math.floor(buff.value));
        break;
      case 'maxHp': {
        const addedHp = Math.floor(this.core.maxHp * buff.value);
        this.core.maxHp += addedHp;
        this.core.hp = Math.min(this.core.hp + addedHp, this.core.maxHp);
        this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
        break;
      }
      case 'shield':
        this.core.maxShieldHp += buff.value;
        this.core.shieldHp = this.core.maxShieldHp;
        this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
        break;
      case 'fireRate':
      case 'shardValue':
      case 'shardMagnet':
      case 'coreRegen':
        this.applyBuffEffect(buff.type as BuffKind, buff.value);
        break;
      default:
        this.applyBuffEffect(buff.type as BuffKind, buff.value);
        break;
    }
  }

  private applyBuffEffect(kind: BuffKind, customValue?: number): void {
    this.buffStacks[kind] = (this.buffStacks[kind] ?? 0) + 1;

    switch (kind) {
      case 'fireRate':
        this.buffFireRateMult *= customValue !== undefined ? 1 + customValue : 1.25;
        break;
      case 'bulletDamage':
        this.buffDamageMult *= customValue !== undefined ? 1 + customValue : 1.3;
        break;
      case 'bulletPierce':
        this.bonusPierce += customValue !== undefined ? Math.max(1, Math.floor(customValue)) : 1;
        break;
      case 'bulletSpeed':
        this.bulletSpeedMult *= customValue !== undefined ? 1 + customValue : 1.4;
        break;
      case 'spreadShot':
        this.spreadShot = true;
        break;
      case 'multiShot':
        this.multiShotCount += 1;
        break;
      case 'coreHP': {
        const bonusHp = customValue ?? 50;
        this.core.maxHp += bonusHp;
        this.core.hp = Math.min(this.core.hp + bonusHp, this.core.maxHp);
        this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
        break;
      }
      case 'coreRegen':
        this.coreRegenRate += customValue ?? 3;
        break;
      case 'shieldCapacity': {
        const bonusShield = customValue ?? 100;
        this.core.maxShieldHp += bonusShield;
        this.core.shieldHp = Math.min(this.core.shieldHp + bonusShield, this.core.maxShieldHp);
        this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
        break;
      }
      case 'shieldRegen':
        this.core.shieldRegenRate *= customValue !== undefined ? 1 + customValue : 1.5;
        break;
      case 'shardMagnet':
        this.shardMagnetMult *= customValue !== undefined ? 1 + customValue : 2;
        break;
      case 'shardValue':
        this.shardValueMult *= customValue !== undefined ? 1 + customValue : 1.5;
        break;
      case 'overdriveDuration':
        this.overdriveDuration += customValue ?? 3;
        break;
      case 'overdriveCooldown':
        this.overdriveCooldown = Math.max(10, this.overdriveCooldown * (customValue !== undefined ? 1 - customValue : 0.7));
        break;
      case 'empRadius':
        this.empRadiusMult *= customValue !== undefined ? 1 + customValue : 1.5;
        break;
      case 'empCooldown':
        this.empCooldownMult *= customValue !== undefined ? 1 - customValue : 0.75;
        break;
      case 'xpMultiplier':
        this.scoreMult *= customValue !== undefined ? 1 + customValue : 1.25;
        break;
      case 'explosiveRounds':
        this.explosiveRounds = true;
        break;
      case 'chainLightning':
        this.chainLightning = true;
        break;
      case 'timeDilation':
        // Slows enemies within 200px aura around Core (25% + 10% per extra stack, capped at 45%)
        break;
    }

    this.checkWeaponEvolutions();
  }

  private checkWeaponEvolutions(): void {
    const pairs: { id: WeaponEvolutionId; req: [BuffKind, BuffKind] }[] = [
      { id: 'teslaStorm', req: ['chainLightning', 'fireRate'] },
      { id: 'clusterBarrage', req: ['spreadShot', 'explosiveRounds'] },
      { id: 'railgunLance', req: ['bulletDamage', 'bulletPierce'] },
      { id: 'solarOrbitals', req: ['shieldCapacity', 'coreHP'] },
      { id: 'aegisBastion', req: ['coreRegen', 'shieldRegen'] },
    ];

    for (let i = 0; i < pairs.length; i++) {
      const { id, req } = pairs[i];
      if (
        !this.evolutions.has(id) &&
        (this.buffStacks[req[0]] ?? 0) > 0 &&
        (this.buffStacks[req[1]] ?? 0) > 0
      ) {
        this.evolutions.add(id);
        this.lastEvolutionUnlocked = id;
        this.lastEvolutionTimer = 3.0;
        playHaptic('notification');
        playAudio('powerup');
      }
    }
  }

  // === Tactical Skills ===

  activateOverdrive(): boolean {
    if (this.core.overdriveCooldownEnd > this.simTime) return false;

    this.core.overdriveActive = true;
    this.core.overdriveEndTime = this.simTime + this.overdriveDuration;
    this.core.overdriveCooldownEnd = this.simTime + this.overdriveCooldown;
    this.core.shieldHp = this.core.maxShieldHp; // Full shield on activation

    this.callbacks.onOverdriveStateChanged(true, this.overdriveCooldown);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    playHaptic('heavy');
    playAudio('powerup');
    this.recordSkillActivated();
    return true;
  }

  activateEMP(): boolean {
    if (this.state !== 'playing' || this.simTime < this.empCooldownEnd) return false;

    const cooldown = Math.max(5, this.empSkillCooldown * this.empCooldownMult);
    this.empCooldownEnd = this.simTime + cooldown;

    const maxRadius = 260 * this.empRadiusMult;
    this.empActive = true;
    this.empMaxRadius = maxRadius;
    this.empRadius = 0;
    this.empTotalDuration = 0.7;
    this.empDuration = 0.7;
    this.empIsRevive = false;

    const cx = this.core.position.x;
    const cy = this.core.position.y;
    const empDamage = Math.max(1, Math.floor(25 * this.metaDamageMult));
    const enemies = entityPool.getActiveEnemies();

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i];
      if (!enemy || !enemy.active) continue;

      const dx = enemy.position.x - cx;
      const dy = enemy.position.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist <= maxRadius) {
        // Knock back 120px away from Core
        const nx = dist > 0 ? dx / dist : 0;
        const ny = dist > 0 ? dy / dist : -1;
        enemy.position.x += nx * 120;
        enemy.position.y += ny * 120;
        enemy.stunTimer = 2.0;
        enemy.hitFlashTimer = 0.07;

        this.damageBySource.skill += empDamage;
        this.spawnFloatingText(enemy.position.x, enemy.position.y, `${empDamage}`, '#9D4EDD', false);
        this.damageEnemy(enemy, empDamage, false);
      }
    }

    this.triggerScreenShake(20, 0.45);
    this.callbacks.onSpawnParticles('emp', cx, cy, 32, '#9D4EDD');
    playHaptic('heavy');
    playAudio('explosion');
    this.recordSkillActivated();
    return true;
  }

  activateLaser(): boolean {
    if (this.state !== 'playing' || this.laserActive || this.simTime < this.laserCooldownEnd) {
      return false;
    }

    this.laserActive = true;
    this.laserEndTime = this.simTime + this.laserDuration;
    this.laserCooldownEnd = this.simTime + this.laserCooldown;
    this.laserAngle = this.turretAngle;
    this.laserTickTimer = 0;
    playHaptic('heavy');
    playAudio('powerup');
    this.recordSkillActivated();
    return true;
  }

  private recordSkillActivated(): void {
    this.pendingQuestSkills += 1;
    this.callbacks.onSkillActivated?.();
  }

  // === Revive (Second Wind) ===

  revive(): void {
    this.core.hp = Math.floor(this.core.maxHp * 0.5);
    this.core.shieldHp = this.core.maxShieldHp;
    this.state = 'playing';
    this.isRunning = true;
    this.lastTimestamp = performance.now();

    // Trigger revive EMP
    this.empActive = true;
    this.empMaxRadius = Math.max(this.config.screenWidth, this.config.screenHeight) * 1.5 * this.empRadiusMult;
    this.empRadius = 0;
    this.empTotalDuration = 1.5;
    this.empDuration = 1.5;
    this.empIsRevive = true;

    this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    this.callbacks.onScreenShake(30, 1.0);
    this.callbacks.onSpawnParticles('emp', this.core.position.x, this.core.position.y, 50, '#9D4EDD');
    playHaptic('heavy');
  }

  // === Internal Updates ===

  private clearAllEntities(): void {
    entityPool.clearAll();
    while (entityPool.getActiveEnemies().length > 0) {
      entityPool.despawnEnemy(entityPool.getActiveEnemies()[0]);
    }
    while (entityPool.getActiveBullets().length > 0) {
      entityPool.despawnBullet(entityPool.getActiveBullets()[0]);
    }
    while (entityPool.getActiveShards().length > 0) {
      entityPool.despawnShard(entityPool.getActiveShards()[0]);
    }
    while (entityPool.getActiveParticles().length > 0) {
      entityPool.despawnParticle(entityPool.getActiveParticles()[0]);
    }
  }

  private resetCombatState(resetBuffs: boolean): void {
    this.simTime = 0;
    this.energyThisRun = 0;

    if (!resetBuffs && this.inRunUpgrades.shield > 0) {
      this.core.maxShieldHp = Math.max(0, this.core.maxShieldHp - this.inRunUpgrades.shield * 25);
    }
    this.inRunUpgrades = { damage: 0, fireRate: 0, crit: 0, shield: 0 };
    this.critChance = this.metaCritChance;
    this.critMult = 2.0;

    this.evolutions.clear();
    this.lastEvolutionUnlocked = null;
    this.lastEvolutionTimer = 0;
    this.orbitalAngle = 0;
    this.orbitalHitCooldowns.clear();

    this.empActive = false;
    this.empRadius = 0;
    this.empDuration = 0;
    this.empTotalDuration = 1.5;
    this.empIsRevive = false;
    this.empCooldownEnd = 0;

    this.laserActive = false;
    this.laserEndTime = 0;
    this.laserCooldownEnd = 0;
    this.laserAngle = -Math.PI / 2;
    this.laserTickTimer = 0;

    this.floatingTexts = [];
    this.lightningArcs = [];
    this.damageBySource = {
      turret: 0,
      lightning: 0,
      explosive: 0,
      orbital: 0,
      skill: 0,
    };

    this.core.overdriveActive = false;
    this.core.overdriveEndTime = 0;
    this.core.overdriveCooldownEnd = 0;
    this.core.lastHitTime = -9999;

    if (resetBuffs) {
      this.resetRunModifiers();
      this.buffStacks = {};
    }
  }

  private resetRunModifiers(): void {
    this.buffDamageMult = 1;
    this.buffFireRateMult = 1;
    this.bulletSpeedMult = 1;
    this.bonusPierce = 0;
    this.shardValueMult = 1;
    this.shardMagnetMult = 1;
    this.adShardMultiplier = 1;
    this.scoreMult = 1;
    this.coreRegenRate = 0;
    this.spreadShot = false;
    this.multiShotCount = 0;
    this.explosiveRounds = false;
    this.chainLightning = false;
    this.enemySpeedMult = 1;
    this.empRadiusMult = 1;
    this.empCooldownMult = 1;
    this.overdriveCooldown = 30;
    this.overdriveDuration = 10;
  }

  private resetCore(): void {
    const cx = this.config.screenWidth / 2;
    const cy = this.config.screenHeight / 2;
    const maxHp = Math.floor(this.config.coreBaseHp * this.coreHealthMult) + this.metaHpBonus;
    const maxShield = this.config.coreBaseShield + this.metaShieldBonus;
    this.appliedMetaShieldBonus = this.metaShieldBonus;

    entityPool.resetCore({
      x: cx,
      y: cy,
      maxHp,
      maxShield,
      radius: this.config.coreRadius,
    });

    this.core = entityPool.getCore();
    this.core.hp = maxHp;
    this.core.maxHp = maxHp;
    this.core.shieldHp = maxShield;
    this.core.maxShieldHp = maxShield;
  }

  private updateTurret(dt: number): void {
    // Fire rate with meta, buff, in-run upgrades, Manual Overclock, and overdrive
    const inRunFireRateMult = 1 + this.inRunUpgrades.fireRate * 0.12;
    let fireRate =
      this.config.turretBaseFireRate *
      this.metaFireRateMult *
      this.buffFireRateMult *
      inRunFireRateMult;
    if (this.hasTouch) fireRate *= 1.25; // Manual Overclock: +25% fire rate
    if (this.core.overdriveActive) fireRate *= 3;

    const fireInterval = 1 / fireRate;
    this.fireCooldown -= dt;

    let shouldFire = false;

    if (this.hasTouch) {
      const dx = this.touchX - this.core.position.x;
      const dy = this.touchY - this.core.position.y;
      this.turretAngle = Math.atan2(dy, dx);
      shouldFire = true;
    } else if (this.autoFire) {
      const nearest = this.findNearestEnemy();
      if (nearest) {
        this.turretAngle = Math.atan2(
          nearest.position.y - this.core.position.y,
          nearest.position.x - this.core.position.x
        );
        shouldFire = true;
      }
    } else {
      shouldFire = this.isFiring;
    }

    if (shouldFire && this.fireCooldown <= 0) {
      this.fireBullet();
      this.fireCooldown = fireInterval;
    }
  }

  private findNearestEnemy(): EnemyEntity | null {
    const enemies = entityPool.getActiveEnemies();
    const cx = this.core.position.x;
    const cy = this.core.position.y;
    let nearest: EnemyEntity | null = null;
    let minDistSq = Infinity;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.active) continue;
      const dx = enemy.position.x - cx;
      const dy = enemy.position.y - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < minDistSq) {
        minDistSq = distSq;
        nearest = enemy;
      }
    }

    return nearest;
  }

  private fireBullet(): void {
    const hasRailgun = this.evolutions.has('railgunLance');
    const hasCluster = this.evolutions.has('clusterBarrage');
    const inRunDamageMult = 1 + this.inRunUpgrades.damage * 0.15;

    const bulletSpeed =
      this.config.bulletBaseSpeed * this.bulletSpeedMult * (hasRailgun ? 1.35 : 1);
    const damage = Math.floor(
      this.config.turretBaseDamage *
        this.metaDamageMult *
        this.buffDamageMult *
        inRunDamageMult *
        (hasRailgun ? 1.35 : 1)
    );
    const pierce =
      this.config.bulletBasePierce + this.bonusPierce + (hasRailgun ? 2 : 0);
    const color = this.core.overdriveActive
      ? '#FFB800'
      : hasRailgun
        ? '#9D4EDD'
        : '#00F0FF';

    const baseAngles = this.spreadShot
      ? hasCluster
        ? [-0.22, -0.075, 0.075, 0.22]
        : [-0.18, 0, 0.18]
      : [0];
    const totalPerAngle = 1 + this.multiShotCount;

    for (let a = 0; a < baseAngles.length; a++) {
      for (let m = 0; m < totalPerAngle; m++) {
        const multiOffset = totalPerAngle > 1 ? (m - (totalPerAngle - 1) / 2) * 0.06 : 0;
        const angle = this.turretAngle + baseAngles[a] + multiOffset;
        const spawnX = this.core.position.x + Math.cos(angle) * (this.core.radius + 10);
        const spawnY = this.core.position.y + Math.sin(angle) * (this.core.radius + 10);

        entityPool.spawnBullet(
          spawnX,
          spawnY,
          angle,
          bulletSpeed,
          damage,
          pierce,
          color,
          true
        );
      }
    }
  }

  private updateEnemies(dt: number): void {
    const enemies = entityPool.getActiveEnemies();
    const cx = this.core.position.x;
    const cy = this.core.position.y;
    const tierSpeedMult = 1 + (this.tier - 1) * 0.08;
    const moveDt = dt * this.enemySpeedMult * tierSpeedMult;
    const slowRadius = this.getSlowAuraRadius();
    const tdStacks = this.buffStacks['timeDilation'] ?? 0;
    const slowFactor = tdStacks > 0 ? Math.min(0.45, 0.25 + (tdStacks - 1) * 0.1) : 0;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.active) continue;

      if (enemy.hitFlashTimer && enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }

      const dx = enemy.position.x - cx;
      const dy = enemy.position.y - cy;
      const dist = Math.hypot(dx, dy);

      if (enemy.stunTimer && enemy.stunTimer > 0) {
        enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      } else {
        const localMoveDt =
          slowRadius > 0 && dist <= slowRadius ? moveDt * (1 - slowFactor) : moveDt;

        // Update trail
        enemy.trailHead = (enemy.trailHead + 1) % enemy.trailPositions.length;
        enemy.trailPositions[enemy.trailHead].x = enemy.position.x;
        enemy.trailPositions[enemy.trailHead].y = enemy.position.y;

        // Behavior based on kind
        this.updateEnemyBehavior(enemy, localMoveDt, cx, cy);

        // Move
        enemy.position.x += enemy.velocity.x * localMoveDt;
        enemy.position.y += enemy.velocity.y * localMoveDt;
      }

      // Check core collision
      const postDx = enemy.position.x - cx;
      const postDy = enemy.position.y - cy;
      const postDist = Math.hypot(postDx, postDy);
      if (postDist < enemy.radius + this.core.radius) {
        this.enemyHitCore(enemy, postDx, postDy, postDist);
      }

      // Screen bounds - despawn if far off screen
      const margin = 100;
      if (
        enemy.position.x < -margin ||
        enemy.position.x > this.config.screenWidth + margin ||
        enemy.position.y < -margin ||
        enemy.position.y > this.config.screenHeight + margin
      ) {
        if (enemy.kind !== 'boss') {
          this.waveManager.registerEnemyKilled();
        }
        entityPool.despawnEnemy(enemy);
        i--;
      }
    }
  }

  private updateEnemyBehavior(enemy: EnemyEntity, dt: number, cx: number, cy: number): void {
    enemy.behaviorTimer += dt;

    switch (enemy.kind) {
      case 'drone':
        // Straight line toward core
        if (enemy.behaviorTimer === 0 || enemy.velocity.x === 0 && enemy.velocity.y === 0) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * (0.8 + enemy.wave * 0.02);
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
          enemy.rotation = Math.atan2(dy, dx);
        }
        break;

      case 'weaver':
        // Sine wave horizontal movement
        if (enemy.behaviorTimer < 0.1) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 0.9;
          enemy.velocity.y = (dy / dist) * speed;
          enemy.behaviorPhase = Math.random() * Math.PI * 2;
        }
        enemy.behaviorPhase += dt * 3;
        enemy.velocity.x = Math.sin(enemy.behaviorPhase) * 60;
        enemy.rotation = Math.atan2(enemy.velocity.y, enemy.velocity.x);
        break;

      case 'charger':
        // Slow start, then accelerate
        if (enemy.behaviorTimer < 1.5) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 0.5;
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
        } else {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 2.5;
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
        }
        enemy.rotation = Math.atan2(enemy.velocity.y, enemy.velocity.x);
        break;

      case 'splitter':
        // Straight line, splits on death
        if (enemy.behaviorTimer < 0.1) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 1.1;
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
          enemy.rotation = Math.atan2(dy, dx);
        }
        break;

      case 'tank':
        // Slow, high HP
        if (enemy.behaviorTimer < 0.1) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 0.6;
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
          enemy.rotation = Math.atan2(dy, dx);
        }
        break;

      case 'phantom':
        // Phases in/out of invulnerability
        enemy.behaviorPhase += dt;
        const phaseCycle = Math.sin(enemy.behaviorPhase * 2);
        enemy.glowIntensity = 0.3 + 0.7 * Math.max(0, phaseCycle); // Visual indicator
        // Invulnerable when glowIntensity < 0.5
        if (enemy.behaviorTimer < 0.1) {
          const dx = cx - enemy.position.x;
          const dy = cy - enemy.position.y;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = this.config.enemyBaseSpeed * 1.2;
          enemy.velocity.x = (dx / dist) * speed;
          enemy.velocity.y = (dy / dist) * speed;
          enemy.rotation = Math.atan2(dy, dx);
        }
        break;

      case 'boss':
        this.updateBossBehavior(enemy as BossEntity, dt, cx, cy);
        break;
    }
  }

  private updateBossBehavior(boss: BossEntity, dt: number, cx: number, cy: number): void {
    boss.patternTimer -= dt;
    boss.spawnMinionsTimer -= dt;

    // Phase transitions
    if (boss.phase < boss.maxPhases - 1) {
      const nextThreshold = boss.phaseHpThresholds[boss.phase];
      if (boss.hp <= nextThreshold) {
        boss.phase++;
        boss.patternIndex = 0;
        boss.patternTimer = 0;
        // Visual feedback
        entityPool.spawnParticle('explosion', boss.position.x, boss.position.y, {
          count: 30,
          speed: 200,
          size: 8,
          life: 800,
          color: boss.color,
        });
        this.callbacks.onScreenShake(20, 0.5);
      }
    }

    // Pattern selection
    if (boss.patternTimer <= 0) {
      boss.patternIndex = (boss.patternIndex + 1) % 4;
      boss.patternTimer = 3 + Math.random() * 2;
    }

    // Execute pattern
    const dx = cx - boss.position.x;
    const dy = cy - boss.position.y;
    const dist = Math.hypot(dx, dy) || 1;

    switch (boss.patternIndex) {
      case 0: // Orbit
        boss.velocity.x = -dy / dist * 60;
        boss.velocity.y = dx / dist * 60;
        break;
      case 1: // Charge
        boss.velocity.x = dx / dist * 180;
        boss.velocity.y = dy / dist * 180;
        break;
      case 2: // Retreat + spawn minions
        boss.velocity.x = -dx / dist * 40;
        boss.velocity.y = -dy / dist * 40;
        if (boss.spawnMinionsTimer <= 0) {
          this.spawnBossMinions(boss);
          boss.spawnMinionsTimer = 5;
        }
        break;
      case 3: // Weak point expose
        boss.weakPointActive = true;
        boss.weakPointAngle = Math.atan2(dy, dx);
        boss.velocity.x = 0;
        boss.velocity.y = 0;
        break;
    }

    boss.rotation = Math.atan2(boss.velocity.y, boss.velocity.x);
  }

  private spawnBossMinions(boss: BossEntity): void {
    const count = 4 + boss.phase * 2;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const x = boss.position.x + Math.cos(angle) * (boss.radius + 30);
      const y = boss.position.y + Math.sin(angle) * (boss.radius + 30);
      entityPool.spawnEnemy('drone', x, y, boss.wave, {
        hp: 20 * (1 + boss.wave * 0.1),
        speed: this.config.enemyBaseSpeed * 1.3,
        radius: 14,
        scoreValue: 10,
        shardDropChance: 0.15,
        color: '#FF4A8D',
      });
    }
  }

  private updateBullets(dt: number): void {
    const bullets = entityPool.getActiveBullets();

    for (let i = 0; i < bullets.length; i++) {
      const bullet = bullets[i];
      if (!bullet.active) continue;

      bullet.position.x += bullet.velocity.x * dt;
      bullet.position.y += bullet.velocity.y * dt;
      const speed = Math.hypot(bullet.velocity.x, bullet.velocity.y);
      bullet.trailLength = Math.min(bullet.trailLength + dt * speed, 30);

      // Bounds check
      if (
        bullet.position.x < -50 ||
        bullet.position.x > this.config.screenWidth + 50 ||
        bullet.position.y < -50 ||
        bullet.position.y > this.config.screenHeight + 50
      ) {
        entityPool.despawnBullet(bullet);
        i--;
      }
    }
  }

  private updateShards(dt: number): void {
    const shards = entityPool.getActiveShards();
    const cx = this.core.position.x;
    const cy = this.core.position.y;

    for (let i = 0; i < shards.length; i++) {
      const shard = shards[i];
      if (!shard.active) continue;

      // Bob animation
      shard.bobOffset += dt * shard.bobSpeed;

      // Magnetic attraction to core
      if (shard.magnetic) {
        const dx = cx - shard.position.x;
        const dy = cy - shard.position.y;
        const dist = Math.hypot(dx, dy);
        const magnetRadius = shard.magnetRadius * this.shardMagnetMult;

        if (dist < magnetRadius && dist > 0) {
          const force = (magnetRadius - dist) / magnetRadius * 300;
          shard.velocity.x += (dx / dist) * force * dt;
          shard.velocity.y += (dy / dist) * force * dt;
        }
      }

      // Apply velocity with drag
      shard.velocity.x *= 0.98;
      shard.velocity.y *= 0.98;
      shard.position.x += shard.velocity.x * dt;
      shard.position.y += shard.velocity.y * dt;

      // Lifetime
      shard.lifeTimer -= dt * 1000;
      if (shard.lifeTimer <= 0) {
        entityPool.despawnShard(shard);
      }

      // Auto-collect if very close to core
      const distToCore = Math.hypot(shard.position.x - cx, shard.position.y - cy);
      if (distToCore < this.core.radius + 20) {
        this.collectShard(shard);
      }
    }
  }

  private updateParticles(dt: number): void {
    const particles = entityPool.getActiveParticles();

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;

      p.life += dt * 1000;
      const t = Math.min(p.life / p.maxLife, 1);

      // Size interpolation
      p.radius = p.startSize + (p.endSize - p.startSize) * t;

      // Color interpolation (handled in renderer via start/end color)
      p.color = p.startColor; // Renderer will lerp

      // Physics
      p.velocity.y += p.gravity * dt;
      p.position.x += p.velocity.x * dt;
      p.position.y += p.velocity.y * dt;
      p.velocity.x *= 0.99;
      p.velocity.y *= 0.99;

      if (t >= 1) {
        entityPool.despawnParticle(p);
      }
    }
  }

  private updateCore(dt: number): void {
    const regenMult = this.evolutions.has('aegisBastion') ? 1.5 : 1;

    // Core HP regen (from buff)
    if (this.coreRegenRate > 0 && this.core.hp > 0 && this.core.hp < this.core.maxHp) {
      this.core.hp = Math.min(this.core.maxHp, this.core.hp + this.coreRegenRate * regenMult * dt);
      this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
    }

    // Shield regen
    if (this.core.shieldHp < this.core.maxShieldHp) {
      if (this.simTime - this.core.lastHitTime > this.core.shieldRegenDelay) {
        this.core.shieldHp = Math.min(
          this.core.maxShieldHp,
          this.core.shieldHp + this.core.shieldRegenRate * regenMult * dt
        );
        this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
      }
    }

    // Overdrive timer
    if (this.core.overdriveActive) {
      if (this.simTime >= this.core.overdriveEndTime) {
        this.core.overdriveActive = false;
        const cooldownRemaining = this.core.overdriveCooldownEnd - this.simTime;
        this.callbacks.onOverdriveStateChanged(false, Math.max(0, cooldownRemaining));
      } else {
        const remaining = this.core.overdriveEndTime - this.simTime;
        this.callbacks.onOverdriveStateChanged(true, remaining);
      }
    } else if (this.core.overdriveCooldownEnd > this.simTime) {
      const remaining = this.core.overdriveCooldownEnd - this.simTime;
      this.callbacks.onOverdriveStateChanged(false, remaining);
    }
  }

  private updateBosses(_dt: number): void {
    // Bosses are included in enemies; handled in updateEnemyBehavior
  }

  private updateOrbitals(dt: number): void {
    const blades = this.getOrbitalBlades();
    if (blades.length === 0) return;

    this.orbitalAngle += dt * 2.6;
    const enemies = entityPool.getActiveEnemies();
    const bladeRadius = 16;
    const baseDmg = Math.max(
      5,
      Math.floor(
        this.config.turretBaseDamage *
          this.metaDamageMult *
          this.buffDamageMult *
          (1 + this.inRunUpgrades.damage * 0.15) *
          1.2
      )
    );

    for (let b = 0; b < blades.length; b++) {
      const blade = blades[b];
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const enemy = enemies[ei];
        if (!enemy || !enemy.active) continue;
        if (enemy.kind === 'phantom' && enemy.glowIntensity < 0.5) continue;

        const nextReadyAt = this.orbitalHitCooldowns.get(enemy.id) ?? 0;
        if (this.simTime < nextReadyAt) continue;

        const dx = enemy.position.x - blade.x;
        const dy = enemy.position.y - blade.y;
        const hitDist = bladeRadius + enemy.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          this.orbitalHitCooldowns.set(enemy.id, this.simTime + 0.35);
          enemy.hitFlashTimer = 0.07;
          this.damageBySource.orbital += baseDmg;
          this.spawnFloatingText(enemy.position.x, enemy.position.y, `${baseDmg}`, '#FFB800', false);
          entityPool.spawnParticle('spark', blade.x, blade.y, {
            count: 4,
            speed: 80,
            size: 3,
            life: 160,
            color: '#FFB800',
          });
          this.damageEnemy(enemy, baseDmg, false);
        }
      }
    }
  }

  private updateLaser(dt: number): void {
    if (!this.laserActive) return;

    if (this.simTime >= this.laserEndTime) {
      this.laserActive = false;
      return;
    }

    // Sweep 360 degrees over laserDuration
    this.laserAngle += ((Math.PI * 2) / this.laserDuration) * dt;
    this.laserTickTimer -= dt;
    const showPopup = this.laserTickTimer <= 0;
    if (showPopup) {
      this.laserTickTimer = 0.15;
    }

    const cx = this.core.position.x;
    const cy = this.core.position.y;
    const bx = Math.cos(this.laserAngle);
    const by = Math.sin(this.laserAngle);
    const beamLen = Math.max(this.config.screenWidth, this.config.screenHeight) * 1.25;
    const dps = 80 * this.metaDamageMult;
    const frameDamage = dps * dt;
    const popupDamage = Math.max(1, Math.round(dps * 0.15));

    const enemies = entityPool.getActiveEnemies();
    for (let ei = enemies.length - 1; ei >= 0; ei--) {
      const enemy = enemies[ei];
      if (!enemy || !enemy.active) continue;
      if (enemy.kind === 'phantom' && enemy.glowIntensity < 0.5) continue;

      const ex = enemy.position.x - cx;
      const ey = enemy.position.y - cy;
      const proj = ex * bx + ey * by;
      if (proj < 0 || proj > beamLen) continue;

      const perpDist = Math.abs(ex * by - ey * bx);
      if (perpDist <= enemy.radius + 16) {
        enemy.hitFlashTimer = 0.07;
        this.damageBySource.skill += frameDamage;
        if (showPopup) {
          this.spawnFloatingText(enemy.position.x, enemy.position.y, `${popupDamage}`, '#00F0FF', false);
        }
        this.damageEnemy(enemy, frameDamage, false);
      }
    }
  }

  private updateCombatVisuals(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= dt;
      if (arc.life <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    isCrit: boolean
  ): void {
    if (this.floatingTexts.length >= 50) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y - 10,
      text,
      color,
      isCrit,
      life: 0.7,
      maxLife: 0.7,
    });
  }

  // === Collision Resolution ===

  private resolveCollisions(): void {
    const bullets = entityPool.getActiveBullets();
    const enemies = entityPool.getActiveEnemies();

    // Bullet vs Enemy (iterate backwards so swap-pop despawns don't skip elements)
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const bullet = bullets[bi];
      if (!bullet || !bullet.active || !bullet.isPlayerBullet) continue;

      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const enemy = enemies[ei];
        if (!enemy || !enemy.active) continue;

        // Phantom invulnerability check
        if (enemy.kind === 'phantom' && enemy.glowIntensity < 0.5) continue;

        const dx = bullet.position.x - enemy.position.x;
        const dy = bullet.position.y - enemy.position.y;
        const dist = Math.hypot(dx, dy);

        if (dist < bullet.radius + enemy.radius) {
          this.bulletHitEnemy(bullet, enemy, dx, dy, dist);
          if (!bullet.active) break; // Bullet despawned (no pierce left)
        }
      }
    }

    // Revive EMP vs Enemies
    if (this.empActive && this.empIsRevive && this.empRadius > 0) {
      const cx = this.core.position.x;
      const cy = this.core.position.y;
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const enemy = enemies[ei];
        if (!enemy || !enemy.active) continue;
        const dx = enemy.position.x - cx;
        const dy = enemy.position.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < this.empRadius) {
          // Revive EMP destroys normal enemies, damages bosses
          if (enemy.kind === 'boss') {
            this.damageEnemy(enemy, 50, false);
          } else {
            this.killEnemy(enemy, true);
          }
        }
      }
    }
  }

  private bulletHitEnemy(bullet: BulletEntity, enemy: EnemyEntity, dx: number, dy: number, dist: number): void {
    const hitX = enemy.position.x;
    const hitY = enemy.position.y;

    // Crit roll (Manual Overclock adds +15% crit chance)
    const effectiveCritChance = Math.min(
      1,
      this.critChance + this.inRunUpgrades.crit * 0.05 + (this.hasTouch ? 0.15 : 0)
    );
    const isCrit = Math.random() < effectiveCritChance;
    const finalDamage = isCrit ? Math.floor(bullet.damage * this.critMult) : bullet.damage;

    // Hit flash & knockback along bullet velocity
    enemy.hitFlashTimer = 0.07;
    const bSpeed = Math.hypot(bullet.velocity.x, bullet.velocity.y);
    if (bSpeed > 0) {
      const kb = enemy.kind === 'boss' ? 2 : 6;
      enemy.position.x += (bullet.velocity.x / bSpeed) * kb;
      enemy.position.y += (bullet.velocity.y / bSpeed) * kb;
    }

    // Track damage & spawn floating text
    this.damageBySource.turret += finalDamage;
    this.spawnFloatingText(
      hitX,
      hitY,
      isCrit ? `CRIT! ${finalDamage}` : `${finalDamage}`,
      isCrit ? '#FFB800' : '#FFFFFF',
      isCrit
    );

    if (isCrit) {
      playHaptic('light');
    }

    // Damage enemy
    this.damageEnemy(enemy, finalDamage, true);

    // Explosive rounds AoE
    if (this.explosiveRounds) {
      const expStacks = this.buffStacks['explosiveRounds'] ?? 1;
      const hasCluster = this.evolutions.has('clusterBarrage');
      const aoeRadius = 65 + expStacks * 15 + (hasCluster ? 40 : 0);
      const aoeDamage = Math.max(1, Math.floor(finalDamage * (hasCluster ? 0.75 : 0.6)));
      const enemies = entityPool.getActiveEnemies();
      for (let i = enemies.length - 1; i >= 0; i--) {
        const other = enemies[i];
        if (!other.active || other === enemy) continue;
        const edx = other.position.x - hitX;
        const edy = other.position.y - hitY;
        if (edx * edx + edy * edy <= aoeRadius * aoeRadius) {
          other.hitFlashTimer = 0.07;
          this.damageBySource.explosive += aoeDamage;
          this.damageEnemy(other, aoeDamage, false);
        }
      }
      entityPool.spawnParticle('explosion', hitX, hitY, {
        count: 10,
        speed: 140,
        size: 5,
        life: 260,
        color: '#FF4A8D',
      });
      entityPool.spawnParticle('emp', hitX, hitY, {
        count: 6,
        speed: 180,
        size: 4,
        life: 220,
        color: '#FFB800',
      });
    }

    // Chain lightning to nearby active enemies
    if (this.chainLightning) {
      const chainStacks = this.buffStacks['chainLightning'] ?? 1;
      const hasTesla = this.evolutions.has('teslaStorm');
      const maxChains = 2 + chainStacks + (hasTesla ? 1 : 0);
      const chainRange = hasTesla ? 280 : 140;
      const chainRangeSq = chainRange * chainRange;
      const chainDamage = Math.max(1, Math.floor(finalDamage * 0.55));
      const arcColor = hasTesla ? '#FFD600' : '#00F0FF';
      const enemies = entityPool.getActiveEnemies();

      const visited = new Set<EnemyEntity>([enemy]);
      let fromX = hitX;
      let fromY = hitY;

      for (let c = 0; c < maxChains; c++) {
        let chainTarget: EnemyEntity | null = null;
        let minDistSq = chainRangeSq;

        for (let i = 0; i < enemies.length; i++) {
          const other = enemies[i];
          if (!other.active || visited.has(other)) continue;
          const cdx = other.position.x - fromX;
          const cdy = other.position.y - fromY;
          const d2 = cdx * cdx + cdy * cdy;
          if (d2 < minDistSq) {
            minDistSq = d2;
            chainTarget = other;
          }
        }

        if (!chainTarget) break;

        visited.add(chainTarget);
        const targetX = chainTarget.position.x;
        const targetY = chainTarget.position.y;

        this.lightningArcs.push({
          x1: fromX,
          y1: fromY,
          x2: targetX,
          y2: targetY,
          color: arcColor,
          life: 0.16,
          maxLife: 0.16,
        });

        chainTarget.hitFlashTimer = 0.07;
        this.damageBySource.lightning += chainDamage;
        this.spawnFloatingText(targetX, targetY, `${chainDamage}`, arcColor, false);
        entityPool.spawnParticle('spark', targetX, targetY, {
          count: 4,
          speed: 90,
          size: 3,
          life: 180,
          color: arcColor,
        });
        this.damageEnemy(chainTarget, chainDamage, false);

        fromX = targetX;
        fromY = targetY;
      }
    }

    // Pierce logic
    bullet.pierce--;
    if (bullet.pierce <= 0) {
      entityPool.despawnBullet(bullet);
    } else {
      // Push bullet slightly forward to avoid re-hitting same enemy
      const pushDist = enemy.radius + bullet.radius - dist + 1;
      if (pushDist > 0 && dist > 0) {
        bullet.position.x += (dx / dist) * pushDist;
        bullet.position.y += (dy / dist) * pushDist;
      }
    }

    // Hit particles
    entityPool.spawnParticle('spark', hitX, hitY, {
      count: 5,
      speed: 100,
      size: 3,
      life: 200,
      color: bullet.color,
    });

    // Screen shake on hit
    this.callbacks.onScreenShake(2, 0.1);
  }

  private damageEnemy(enemy: EnemyEntity, damage: number, showNumbers: boolean): boolean {
    enemy.hp -= damage;

    if (enemy.hp <= 0) {
      this.killEnemy(enemy, showNumbers);
      return true;
    }

    return false;
  }

  private killEnemy(enemy: EnemyEntity, _showNumbers: boolean): void {
    // Score, shards & in-run energy
    const metaShardGainMult =
      this.metaShardMult * this.tierShardMult * this.coin2xMult * this.adShardMultiplier;
    this.shardsThisRun += Math.floor(enemy.scoreValue * this.scoreMult * metaShardGainMult);
    const shardValue = Math.max(1, Math.floor(enemy.scoreValue));
    const energyReward = enemy.kind === 'boss' ? 80 : 8 + Math.floor(this.currentWave * 1.5);
    this.energyThisRun += energyReward;

    this.killsThisRun += 1;
    this.pendingQuestKills += 1;
    if (enemy.kind === 'boss') {
      this.pendingQuestBossKills += 1;
    } else {
      this.waveManager.registerEnemyKilled();
    }
    this.callbacks.onEnemyKilled?.(enemy.kind === 'boss');

    // Drop shard
    if (Math.random() < enemy.shardDropChance) {
      entityPool.spawnShard(enemy.position.x, enemy.position.y, shardValue, true);
    }

    // Death particles
    entityPool.spawnParticle('explosion', enemy.position.x, enemy.position.y, {
      count: 12,
      speed: 150,
      size: 5,
      life: 400,
      color: enemy.color,
    });

    // Splitter logic
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const angle = enemy.rotation + (i === 0 ? -0.5 : 0.5);
        const x = enemy.position.x + Math.cos(angle) * 20;
        const y = enemy.position.y + Math.sin(angle) * 20;
        entityPool.spawnEnemy('drone', x, y, enemy.wave, {
          hp: Math.floor(enemy.maxHp * 0.4),
          speed: this.config.enemyBaseSpeed * 1.5,
          radius: 10,
          scoreValue: 5,
          shardDropChance: 0.1,
          color: '#FF8AA0',
        });
      }
    }

    // Boss death
    if (enemy.kind === 'boss') {
      entityPool.spawnParticle('explosion', enemy.position.x, enemy.position.y, {
        count: 50,
        speed: 300,
        size: 10,
        life: 1000,
        color: enemy.color,
      });
      this.callbacks.onScreenShake(40, 1.0);
      playHaptic('heavy');
      playAudio('explosion');
    }

    this.orbitalHitCooldowns.delete(enemy.id);
    entityPool.despawnEnemy(enemy);
  }

  private enemyHitCore(enemy: EnemyEntity, dx: number, dy: number, dist: number): void {
    // Push enemy away
    const pushForce = 50;
    if (dist > 0) {
      enemy.velocity.x += (dx / dist) * pushForce;
      enemy.velocity.y += (dy / dist) * pushForce;
    }

    // Damage core
    const damage = 5 + enemy.wave * 0.5;
    this.core.lastHitTime = this.simTime;

    if (this.core.shieldHp > 0) {
      this.core.shieldHp = Math.max(0, this.core.shieldHp - damage);
      this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);

      // Shield hit particles
      entityPool.spawnParticle('shield', this.core.position.x + dx * 0.5, this.core.position.y + dy * 0.5, {
        count: 8,
        speed: 80,
        size: 4,
        life: 300,
        color: '#00F0FF',
      });
    } else {
      this.core.hp = Math.max(0, this.core.hp - damage);
      this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);

      // Core hit particles
      entityPool.spawnParticle('spark', this.core.position.x + dx * 0.5, this.core.position.y + dy * 0.5, {
        count: 10,
        speed: 120,
        size: 4,
        life: 300,
        color: '#FF007F',
      });

      this.callbacks.onScreenShake(5, 0.2);
      playHaptic('medium');
    }

    // Aegis Bastion reflection: core reflects 25 AoE damage when hit
    if (this.evolutions.has('aegisBastion')) {
      const reflectRadiusSq = 120 * 120;
      const reflectDamage = 25;
      const cx = this.core.position.x;
      const cy = this.core.position.y;
      const enemies = entityPool.getActiveEnemies();
      for (let i = enemies.length - 1; i >= 0; i--) {
        const other = enemies[i];
        if (!other.active) continue;
        const rdx = other.position.x - cx;
        const rdy = other.position.y - cy;
        if (rdx * rdx + rdy * rdy <= reflectRadiusSq) {
          other.hitFlashTimer = 0.07;
          this.damageBySource.skill += reflectDamage;
          this.spawnFloatingText(other.position.x, other.position.y, `${reflectDamage}`, '#00E676', false);
          this.damageEnemy(other, reflectDamage, false);
        }
      }
      entityPool.spawnParticle('shield', cx, cy, {
        count: 10,
        speed: 140,
        size: 4,
        life: 240,
        color: '#00E676',
      });
    }

    // Overdrive grants invincibility
    if (this.core.overdriveActive) {
      this.core.hp = this.core.maxHp;
      this.core.shieldHp = this.core.maxShieldHp;
      this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
      this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    }
  }

  private collectShard(shard: ShardEntity): void {
    const metaShardGainMult =
      this.metaShardMult * this.tierShardMult * this.coin2xMult * this.adShardMultiplier;
    const value = Math.max(1, Math.floor(shard.value * this.shardValueMult * metaShardGainMult));
    this.shardsThisRun += value;
    this.totalShardsEarned += value;
    this.callbacks.onShardCollected(value);

    // Collection particles
    entityPool.spawnParticle('spark', shard.position.x, shard.position.y, {
      count: 6,
      speed: 60,
      size: 3,
      life: 200,
      color: '#FFB800',
    });

    entityPool.despawnShard(shard);
  }

  private handleWaveSpawns(): void {
    const spawns = this.waveManager.getPendingSpawns();
    for (const spawn of spawns) {
      if (spawn.kind === 'boss') {
        entityPool.spawnBoss(spawn.x, spawn.y, this.currentWave, {
          hp: spawn.hp,
          speed: spawn.speed,
          radius: spawn.radius,
          scoreValue: spawn.scoreValue,
          phases: 3,
          color: spawn.color,
        });
      } else {
        entityPool.spawnEnemy(spawn.kind, spawn.x, spawn.y, this.currentWave, {
          hp: spawn.hp,
          speed: spawn.speed,
          radius: spawn.radius,
          scoreValue: spawn.scoreValue,
          shardDropChance: spawn.shardDropChance,
          color: spawn.color,
        });
      }
    }
  }

  // === In-Run Economy ===

  getEnergyThisRun(): number {
    return this.energyThisRun;
  }

  getInRunUpgradeCost(key: InRunUpgradeKey): number {
    const level = this.inRunUpgrades[key];
    return Math.floor(15 * Math.pow(1.35, level));
  }

  getInRunUpgradeLevel(key: InRunUpgradeKey): number {
    return this.inRunUpgrades[key];
  }

  purchaseInRunUpgrade(key: InRunUpgradeKey): boolean {
    const cost = this.getInRunUpgradeCost(key);
    if (this.energyThisRun < cost) return false;

    this.energyThisRun -= cost;
    this.inRunUpgrades[key] += 1;

    if (key === 'shield') {
      this.core.maxShieldHp += 25;
      this.core.shieldHp = Math.min(this.core.maxShieldHp, this.core.shieldHp + 25);
      this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    }

    playHaptic('selection');
    playAudio('powerup');
    return true;
  }

  // === Getters ===

  getState(): GameState {
    return this.state;
  }

  getCore(): CoreEntity {
    return this.core;
  }

  getCurrentWave(): number {
    return this.currentWave;
  }

  getShardsThisRun(): number {
    return this.shardsThisRun;
  }

  getKillsThisRun(): number {
    return this.killsThisRun;
  }

  consumePendingQuestDelta(): { kills: number; skills: number; bossKills: number } {
    const delta = {
      kills: this.pendingQuestKills,
      skills: this.pendingQuestSkills,
      bossKills: this.pendingQuestBossKills,
    };
    this.pendingQuestKills = 0;
    this.pendingQuestSkills = 0;
    this.pendingQuestBossKills = 0;
    return delta;
  }

  getTurretAngle(): number {
    return this.turretAngle;
  }

  getScreenShake(): { intensity: number; time: number } {
    return { intensity: this.screenShakeIntensity, time: this.screenShakeTime };
  }

  getEMP(): { active: boolean; radius: number; maxRadius: number } {
    return { active: this.empActive, radius: this.empRadius, maxRadius: this.empMaxRadius };
  }

  getOverdriveCooldown(): number {
    return Math.max(0, this.core.overdriveCooldownEnd - this.simTime);
  }

  isOverdriveActive(): boolean {
    return this.core.overdriveActive;
  }

  isOverdriveReady(): boolean {
    return this.simTime >= this.core.overdriveCooldownEnd;
  }

  getEMPCooldown(): number {
    return Math.max(0, this.empCooldownEnd - this.simTime);
  }

  isEMPReady(): boolean {
    return this.simTime >= this.empCooldownEnd;
  }

  getLaserState(): { active: boolean; angle: number; cooldown: number; ready: boolean } {
    return {
      active: this.laserActive,
      angle: this.laserAngle,
      cooldown: Math.max(0, this.laserCooldownEnd - this.simTime),
      ready: !this.laserActive && this.simTime >= this.laserCooldownEnd,
    };
  }

  getSlowAuraRadius(): number {
    return (this.buffStacks['timeDilation'] ?? 0) > 0 ? 200 : 0;
  }

  getEvolutions(): WeaponEvolutionId[] {
    return Array.from(this.evolutions);
  }

  getLastEvolutionUnlocked(): string | null {
    return this.lastEvolutionUnlocked;
  }

  getOrbitalBlades(): { x: number; y: number; angle: number }[] {
    const count = this.evolutions.has('solarOrbitals')
      ? 3
      : this.currentWave >= 3 || (this.buffStacks['shieldCapacity'] ?? 0) > 0
        ? 1
        : 0;
    if (count === 0) return [];

    const orbitRadius = this.core.radius + 46;
    const cx = this.core.position.x;
    const cy = this.core.position.y;
    const blades: { x: number; y: number; angle: number }[] = [];

    for (let i = 0; i < count; i++) {
      const angle = this.orbitalAngle + (Math.PI * 2 * i) / count;
      blades.push({
        x: cx + Math.cos(angle) * orbitRadius,
        y: cy + Math.sin(angle) * orbitRadius,
        angle,
      });
    }
    return blades;
  }

  getFloatingTexts(): readonly FloatingText[] {
    return this.floatingTexts;
  }

  getLightningArcs(): readonly LightningArc[] {
    return this.lightningArcs;
  }

  getDamageBreakdown(): {
    turret: number;
    lightning: number;
    explosive: number;
    orbital: number;
    skill: number;
  } {
    return { ...this.damageBySource };
  }

  // For debugging
  getPoolStats() {
    return entityPool.getPoolStats();
  }

  // Cleanup
  destroy(): void {
    this.stop();
    this.clearAllEntities();
  }
}
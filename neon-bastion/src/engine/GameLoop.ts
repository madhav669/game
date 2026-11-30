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
  Vec2,
  GameConfig,
  DEFAULT_GAME_CONFIG,
  CollisionLayer,
} from './types';
import { WaveManager, WaveState } from './WaveManager';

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

  // State
  private state: GameState = 'idle';
  private isRunning = false;

  // Game data
  private core: CoreEntity;
  private currentWave = 0;
  private shardsThisRun = 0;
  private totalShardsEarned = 0;
  private turretAngle = -Math.PI / 2; // Point up initially
  private isFiring = false;
  private autoFire = false;
  private fireCooldown = 0;
  private touchX = 0;
  private touchY = 0;
  private hasTouch = false;

  // Upgrades (from meta)
  private turretDamageMult = 1;
  private fireRateMult = 1;
  private coreHealthMult = 1;
  private shardValueMult = 1;
  private shardMagnetMult = 1;

  // Overdrive
  private overdriveCooldown = 180; // 3 minutes in seconds
  private overdriveDuration = 60;  // 60 seconds

  // Screen shake
  private screenShakeIntensity = 0;
  private screenShakeTime = 0;

  // Wave transition
  private waveTransitionTimer = 0;
  private waveTransitionDuration = 3; // seconds

  // EMP (from revive)
  private empActive = false;
  private empRadius = 0;
  private empMaxRadius = 0;
  private empDuration = 0;

  // Input (from Reanimated shared values)
  private aimAngle: number | null = null;

  constructor(config: GameLoopConfig, callbacks: GameLoopCallbacks) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.callbacks = callbacks;
    this.waveManager = new WaveManager();

    // Initialize core
    this.core = entityPool.getCore();
    this.resetCore();
  }

  // === Public API ===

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

    // Accumulate for fixed-step physics if needed
    this.accumulator += effectiveDt;

    // Update screen shake
    if (this.screenShakeTime > 0) {
      this.screenShakeTime -= effectiveDt;
      if (this.screenShakeTime <= 0) {
        this.screenShakeIntensity = 0;
      }
    }

    // Update EMP
    if (this.empActive) {
      this.empDuration -= effectiveDt;
      this.empRadius = this.empMaxRadius * (1 - this.empDuration / 1.5); // Expand over 1.5s
      if (this.empDuration <= 0) {
        this.empActive = false;
        this.empRadius = 0;
      }
    }

    // State machine
    switch (this.state) {
      case 'playing':
        this.updatePlaying(effectiveDt);
        break;
      case 'waveTransition':
        this.updateWaveTransition(effectiveDt);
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

    // Collision detection
    this.resolveCollisions();

    // Check wave completion
    if (waveState === WaveState.COMPLETED) {
      this.enterWaveTransition();
    }

    // Check game over
    if (this.core.hp <= 0) {
      this.handleGameOver();
    }
  }

  private updateWaveTransition(dt: number): void {
    this.waveTransitionTimer -= dt;
    if (this.waveTransitionTimer <= 0) {
      this.currentWave++;
      this.waveManager.startWave(this.currentWave);
      this.state = 'buffSelect';
      this.callbacks.onBuffSelect(this.currentWave);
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

  applyUpgrades(upgrades: {
    turretDamageLvl: number;
    fireRateLvl: number;
    coreHealthLvl: number;
    offlineCapHours: number;
  }): void {
    // Formula: base * (1 + level * 0.15) ^ level roughly
    this.turretDamageMult = 1 + upgrades.turretDamageLvl * 0.2;
    this.fireRateMult = 1 + upgrades.fireRateLvl * 0.15;
    this.coreHealthMult = 1 + upgrades.coreHealthLvl * 0.25;
    // Offline cap handled in meta store
  }

  applyBuff(buff: { type: string; value: number }): void {
    switch (buff.type) {
      case 'damage':
        this.turretDamageMult *= (1 + buff.value);
        break;
      case 'fireRate':
        this.fireRateMult *= (1 + buff.value);
        break;
      case 'range':
        // Handled in bullet spawn
        break;
      case 'pierce':
        // Handled in bullet spawn
        break;
      case 'shardValue':
        this.shardValueMult *= (1 + buff.value);
        break;
      case 'shardMagnet':
        this.shardMagnetMult *= (1 + buff.value);
        break;
      case 'coreRegen':
        this.core.shieldRegenRate += buff.value;
        break;
      case 'maxHp':
        this.core.maxHp = Math.floor(this.core.maxHp * (1 + buff.value));
        this.core.hp = Math.min(this.core.hp + Math.floor(this.core.maxHp * buff.value), this.core.maxHp);
        this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
        break;
      case 'shield':
        this.core.maxShieldHp += buff.value;
        this.core.shieldHp = this.core.maxShieldHp;
        this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
        break;
    }
  }

  // === Overdrive ===

  activateOverdrive(): boolean {
    const now = Date.now() / 1000;
    if (this.core.overdriveCooldownEnd > now) return false;

    this.core.overdriveActive = true;
    this.core.overdriveEndTime = now + this.overdriveDuration;
    this.core.overdriveCooldownEnd = now + this.overdriveCooldown;
    this.core.shieldHp = this.core.maxShieldHp; // Full shield on activation

    this.callbacks.onOverdriveStateChanged(true, this.overdriveCooldown);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    return true;
  }

  // === Revive (Second Wind) ===

  revive(): void {
    this.core.hp = Math.floor(this.core.maxHp * 0.5);
    this.core.shieldHp = this.core.maxShieldHp;
    this.state = 'playing';
    this.isRunning = true;
    this.lastTimestamp = performance.now();

    // Trigger EMP
    this.empActive = true;
    this.empMaxRadius = Math.max(this.config.screenWidth, this.config.screenHeight) * 1.5;
    this.empRadius = 0;
    this.empDuration = 1.5;

    this.callbacks.onCoreDamaged(this.core.hp, this.core.maxHp);
    this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
    this.callbacks.onScreenShake(30, 1.0);
    this.callbacks.onSpawnParticles('emp', this.core.position.x, this.core.position.y, 50, '#9D4EDD');
  }

  // === Internal Updates ===

  private resetCore(): void {
    const cx = this.config.screenWidth / 2;
    const cy = this.config.screenHeight / 2;
    const maxHp = Math.floor(this.config.coreBaseHp * this.coreHealthMult);
    const maxShield = this.config.coreBaseShield;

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
    // Fire rate with upgrades and overdrive
    let fireRate = this.config.turretBaseFireRate * this.fireRateMult;
    if (this.core.overdriveActive) fireRate *= 3;

    const fireInterval = 1 / fireRate;
    this.fireCooldown -= dt;

    const shouldFire = this.isFiring || (this.autoFire && this.hasTouch);

    if (shouldFire && this.fireCooldown <= 0) {
      this.fireBullet();
      this.fireCooldown = fireInterval;
    }
  }

  private fireBullet(): void {
    const bulletSpeed = this.config.bulletBaseSpeed;
    const damage = Math.floor(this.config.turretBaseDamage * this.turretDamageMult);
    const pierce = this.config.bulletBasePierce;
    const color = this.core.overdriveActive ? '#FFB800' : '#00F0FF';

    // Spawn from core edge
    const spawnX = this.core.position.x + Math.cos(this.turretAngle) * (this.core.radius + 10);
    const spawnY = this.core.position.y + Math.sin(this.turretAngle) * (this.core.radius + 10);

    entityPool.spawnBullet(
      spawnX,
      spawnY,
      this.turretAngle,
      bulletSpeed,
      damage,
      pierce,
      color,
      true
    );
  }

  private updateEnemies(dt: number): void {
    const enemies = entityPool.getActiveEnemies();
    const cx = this.core.position.x;
    const cy = this.core.position.y;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.active) continue;

      // Update trail
      enemy.trailHead = (enemy.trailHead + 1) % enemy.trailPositions.length;
      enemy.trailPositions[enemy.trailHead].x = enemy.position.x;
      enemy.trailPositions[enemy.trailHead].y = enemy.position.y;

      // Behavior based on kind
      this.updateEnemyBehavior(enemy, dt, cx, cy);

      // Move
      enemy.position.x += enemy.velocity.x * dt;
      enemy.position.y += enemy.velocity.y * dt;

      // Check core collision
      const dx = enemy.position.x - cx;
      const dy = enemy.position.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < enemy.radius + this.core.radius) {
        this.enemyHitCore(enemy, dx, dy, dist);
      }

      // Screen bounds - despawn if far off screen
      const margin = 100;
      if (
        enemy.position.x < -margin ||
        enemy.position.x > this.config.screenWidth + margin ||
        enemy.position.y < -margin ||
        enemy.position.y > this.config.screenHeight + margin
      ) {
        // Enemy escaped - could damage core or just despawn
        entityPool.despawnEnemy(enemy);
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
      bullet.trailLength = Math.min(bullet.trailLength + dt * bulletSpeed, 30);

      // Bounds check
      if (
        bullet.position.x < -50 ||
        bullet.position.x > this.config.screenWidth + 50 ||
        bullet.position.y < -50 ||
        bullet.position.y > this.config.screenHeight + 50
      ) {
        entityPool.despawnBullet(bullet);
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
    // Shield regen
    if (this.core.shieldHp < this.core.maxShieldHp) {
      const now = Date.now() / 1000;
      if (now - this.core.lastHitTime > this.core.shieldRegenDelay) {
        this.core.shieldHp = Math.min(
          this.core.maxShieldHp,
          this.core.shieldHp + this.core.shieldRegenRate * dt
        );
        this.callbacks.onCoreShieldChanged(this.core.shieldHp, this.core.maxShieldHp);
      }
    }

    // Overdrive timer
    if (this.core.overdriveActive) {
      const now = Date.now() / 1000;
      if (now >= this.core.overdriveEndTime) {
        this.core.overdriveActive = false;
        const cooldownRemaining = this.core.overdriveCooldownEnd - now;
        this.callbacks.onOverdriveStateChanged(false, Math.max(0, cooldownRemaining));
      } else {
        const remaining = this.core.overdriveEndTime - now;
        this.callbacks.onOverdriveStateChanged(true, remaining);
      }
    } else if (this.core.overdriveCooldownEnd > Date.now() / 1000) {
      const remaining = this.core.overdriveCooldownEnd - Date.now() / 1000;
      this.callbacks.onOverdriveStateChanged(false, remaining);
    }
  }

  private updateBosses(dt: number): void {
    // Bosses are included in enemies, but we might need special handling
    // Already handled in updateEnemyBehavior
  }

  // === Collision Resolution ===

  private resolveCollisions(): void {
    const bullets = entityPool.getActiveBullets();
    const enemies = entityPool.getActiveEnemies();

    // Bullet vs Enemy (broad phase: spatial hash could be added for optimization)
    for (let bi = 0; bi < bullets.length; bi++) {
      const bullet = bullets[bi];
      if (!bullet.active || !bullet.isPlayerBullet) continue;

      for (let ei = 0; ei < enemies.length; ei++) {
        const enemy = enemies[ei];
        if (!enemy.active) continue;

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

    // EMP vs Enemies
    if (this.empActive && this.empRadius > 0) {
      const cx = this.core.position.x;
      const cy = this.core.position.y;
      for (let ei = 0; ei < enemies.length; ei++) {
        const enemy = enemies[ei];
        if (!enemy.active) continue;
        const dx = enemy.position.x - cx;
        const dy = enemy.position.y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < this.empRadius) {
          // EMP destroys normal enemies, damages bosses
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
    // Damage enemy
    const killed = this.damageEnemy(enemy, bullet.damage, true);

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
    entityPool.spawnParticle('spark', enemy.position.x, enemy.position.y, {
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

  private killEnemy(enemy: EnemyEntity, showNumbers: boolean): void {
    // Score & shards
    this.shardsThisRun += enemy.scoreValue;
    const shardValue = Math.floor(enemy.scoreValue * this.shardValueMult);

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
      // Drop crate - handled by meta store
    }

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
    this.core.lastHitTime = Date.now() / 1000;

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
    const value = Math.floor(shard.value * this.shardValueMult);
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
    const now = Date.now() / 1000;
    return Math.max(0, this.core.overdriveCooldownEnd - now);
  }

  isOverdriveActive(): boolean {
    return this.core.overdriveActive;
  }

  isOverdriveReady(): boolean {
    return Date.now() / 1000 >= this.core.overdriveCooldownEnd;
  }

  // For debugging
  getPoolStats() {
    return entityPool.getPoolStats();
  }

  // Cleanup
  destroy(): void {
    this.stop();
    entityPool.clearAll();
  }
}

// Need bulletSpeed for trail
const bulletSpeed = 600;
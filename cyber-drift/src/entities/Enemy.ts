import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import { ENEMY_CONFIGS, type EnemyKind } from '../config/enemies';

export type EnemyAIState = 'chase' | 'telegraph' | 'dash' | 'aim' | 'cooldown';

export type EnemyFireCallback = (x: number, y: number, angle: number) => void;

const CHARGER_TRIGGER_RANGE = 290;
const CHARGER_TELEGRAPH_MS = 450;
const CHARGER_DASH_MS = 450;
const CHARGER_DASH_SPEED = 430;
const CHARGER_COOLDOWN_MS = 500;

const SNIPER_MIN_RANGE = 320;
const SNIPER_MAX_RANGE = 440;
const SNIPER_AIM_MS = 1100;
const SNIPER_COOLDOWN_MS = 950;

const BOSS_BURST_INTERVAL_MS = 2400;

const KNOCKBACK_RESISTANCE: Record<EnemyKind, number> = {
  swarmer: 1,
  charger: 0.85,
  sniper: 1,
  splitter: 0.8,
  tank: 0.25,
  boss: 0.1,
};

/**
 * Poolable enemy entity with per-kind AI state machines, hit flash, knockback,
 * and sniper laser sightline rendering.
 */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = 'swarmer';
  hp = 0;
  maxHp = 0;
  speed = 0;
  damage = 0;
  xpValue = 1;
  shardChance = 0;
  hitFlashUntil = 0;
  aiState: EnemyAIState = 'chase';
  aiTimer = 0;
  dashDirX = 0;
  dashDirY = 0;
  laserLine?: Phaser.GameObjects.Graphics;

  private weavePhase = 0;
  private knockbackVx = 0;
  private knockbackVy = 0;
  private knockbackUntil = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    kind?: EnemyKind | null
  ) {
    const resolvedKind: EnemyKind =
      kind && kind in ENEMY_CONFIGS ? kind : 'swarmer';
    super(scene, x, y, ENEMY_CONFIGS[resolvedKind].textureKey);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(8);
    this.initEnemy(resolvedKind, 1, 1);
  }

  /**
   * Resets stats, texture, circular physics hitbox, and AI state for pooling.
   */
  initEnemy(kind: EnemyKind, wave: number, tierMult = 1): void {
    const cfg = ENEMY_CONFIGS[kind];
    const safeWave = Math.max(1, wave);
    const waveHpScale = 1 + (safeWave - 1) * 0.16;
    const waveSpeedScale = 1 + Math.min(0.45, (safeWave - 1) * 0.025);
    const waveDmgScale = 1 + (safeWave - 1) * 0.06;

    this.kind = kind;
    this.maxHp = Math.max(1, Math.round(cfg.hp * waveHpScale * tierMult));
    this.hp = this.maxHp;
    this.speed = cfg.speed * waveSpeedScale;
    this.damage = Math.max(1, Math.round(cfg.damage * waveDmgScale));
    this.xpValue = cfg.xpValue;
    this.shardChance = cfg.shardChance;

    this.hitFlashUntil = 0;
    this.aiState = 'chase';
    this.aiTimer = kind === 'boss' ? BOSS_BURST_INTERVAL_MS : 0;
    this.dashDirX = 0;
    this.dashDirY = 0;
    this.weavePhase = Math.random() * Math.PI * 2;
    this.knockbackVx = 0;
    this.knockbackVy = 0;
    this.knockbackUntil = 0;

    this.clearLaserLine();

    if (typeof this.setTexture === 'function') {
      this.setTexture(cfg.textureKey);
    }
    if (typeof this.clearTint === 'function') {
      this.clearTint();
    }
    if (typeof this.setAlpha === 'function') {
      this.setAlpha(1);
    }
    if (typeof this.setScale === 'function') {
      this.setScale(1);
    }
    if (typeof this.setActive === 'function') {
      this.setActive(true);
    }
    if (typeof this.setVisible === 'function') {
      this.setVisible(true);
    }

    if (this.body && 'enable' in this.body) {
      this.body.enable = true;
    }

    if (typeof this.setCircle === 'function') {
      const w = this.width || cfg.radius * 2;
      const h = this.height || cfg.radius * 2;
      this.setCircle(cfg.radius, w * 0.5 - cfg.radius, h * 0.5 - cfg.radius);
    }

    this.setVelocity(0, 0);
  }

  /**
   * Applies damage, white hit flash, and scaled knockback. Returns true if killed.
   */
  takeDamage(
    amount: number,
    time: number,
    knockbackX = 0,
    knockbackY = 0
  ): boolean {
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashUntil = time + 75;

    if (typeof this.setTintFill === 'function') {
      this.setTintFill(0xffffff);
    }

    const kbFactor = KNOCKBACK_RESISTANCE[this.kind];
    if (knockbackX !== 0 || knockbackY !== 0) {
      this.knockbackVx = knockbackX * kbFactor;
      this.knockbackVy = knockbackY * kbFactor;
      this.knockbackUntil = time + 85;
      this.setVelocity(this.knockbackVx, this.knockbackVy);
    }

    if (this.hp <= 0) {
      this.clearLaserLine();
      return true;
    }
    return false;
  }

  /**
   * Updates enemy movement, AI state transitions, sniper sightline, and firing.
   */
  updateAI(
    time: number,
    dt: number,
    playerX: number,
    playerY: number,
    onFireEnemyBullet?: EnemyFireCallback
  ): void {
    const dtMs = dt * 1000;
    const isHitFlashing = this.hitFlashUntil > 0 && time < this.hitFlashUntil;

    if (this.hitFlashUntil > 0 && time >= this.hitFlashUntil) {
      this.hitFlashUntil = 0;
      if (typeof this.clearTint === 'function') {
        this.clearTint();
      }
    }

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    const nx = dist > 1e-5 ? dx / dist : 1;
    const ny = dist > 1e-5 ? dy / dist : 0;
    const angleToPlayer = Math.atan2(dy, dx);

    const underKnockback = time < this.knockbackUntil;

    switch (this.kind) {
      case 'swarmer':
        this.updateSwarmerAI(time, nx, ny, underKnockback);
        break;
      case 'charger':
        this.updateChargerAI(
          time,
          dtMs,
          dist,
          nx,
          ny,
          isHitFlashing,
          underKnockback
        );
        break;
      case 'sniper':
        this.updateSniperAI(
          dtMs,
          dist,
          nx,
          ny,
          playerX,
          playerY,
          angleToPlayer,
          underKnockback,
          onFireEnemyBullet
        );
        break;
      case 'splitter':
      case 'tank':
        this.updatePursuitAI(nx, ny, angleToPlayer, underKnockback);
        break;
      case 'boss':
        this.updateBossAI(
          dtMs,
          nx,
          ny,
          angleToPlayer,
          underKnockback,
          onFireEnemyBullet
        );
        break;
    }
  }

  /**
   * Hides and clears the sniper sightline graphic without destroying the enemy.
   */
  clearLaserLine(): void {
    if (this.laserLine) {
      this.laserLine.clear();
      this.laserLine.setVisible(false);
    }
  }

  override destroy(fromScene?: boolean): void {
    if (this.laserLine) {
      this.laserLine.destroy();
      this.laserLine = undefined;
    }
    super.destroy(fromScene);
  }

  private updateSwarmerAI(
    time: number,
    nx: number,
    ny: number,
    underKnockback: boolean
  ): void {
    if (underKnockback) {
      this.setVelocity(this.knockbackVx, this.knockbackVy);
      return;
    }
    const perpX = -ny;
    const perpY = nx;
    const weave = Math.sin(time * 0.008 + this.weavePhase) * 0.42;
    const dirX = nx + perpX * weave;
    const dirY = ny + perpY * weave;
    const mag = Math.hypot(dirX, dirY) || 1;
    const vx = (dirX / mag) * this.speed;
    const vy = (dirY / mag) * this.speed;

    this.setVelocity(vx, vy);
    this.rotation = Math.atan2(vy, vx);
  }

  private updateChargerAI(
    time: number,
    dtMs: number,
    dist: number,
    nx: number,
    ny: number,
    isHitFlashing: boolean,
    underKnockback: boolean
  ): void {
    if (this.aiState === 'chase') {
      if (dist < CHARGER_TRIGGER_RANGE) {
        this.aiState = 'telegraph';
        this.aiTimer = CHARGER_TELEGRAPH_MS;
        this.dashDirX = nx;
        this.dashDirY = ny;
        this.rotation = Math.atan2(ny, nx);
        this.setVelocity(0, 0);
        return;
      }
      this.applyVelocityWithKnockback(
        nx * this.speed,
        ny * this.speed,
        underKnockback
      );
      this.rotation = Math.atan2(ny, nx);
      return;
    }

    if (this.aiState === 'telegraph') {
      this.aiTimer -= dtMs;
      this.setVelocity(0, 0);
      this.rotation = Math.atan2(this.dashDirY, this.dashDirX);

      if (!isHitFlashing && typeof this.setTint === 'function') {
        const pulse = Math.floor(time / 75) % 2 === 0;
        this.setTint(pulse ? 0xff6b00 : 0xffbe55);
      }

      if (this.aiTimer <= 0) {
        this.aiState = 'dash';
        this.aiTimer = CHARGER_DASH_MS;
        if (!isHitFlashing && typeof this.clearTint === 'function') {
          this.clearTint();
        }
        this.setVelocity(
          this.dashDirX * CHARGER_DASH_SPEED,
          this.dashDirY * CHARGER_DASH_SPEED
        );
      }
      return;
    }

    if (this.aiState === 'dash') {
      this.aiTimer -= dtMs;
      this.setVelocity(
        this.dashDirX * CHARGER_DASH_SPEED,
        this.dashDirY * CHARGER_DASH_SPEED
      );
      this.rotation = Math.atan2(this.dashDirY, this.dashDirX);

      if (this.aiTimer <= 0) {
        this.aiState = 'cooldown';
        this.aiTimer = CHARGER_COOLDOWN_MS;
      }
      return;
    }

    // Cooldown recovery before next charge
    this.aiTimer -= dtMs;
    this.applyVelocityWithKnockback(
      nx * this.speed * 0.45,
      ny * this.speed * 0.45,
      underKnockback
    );
    this.rotation = Math.atan2(ny, nx);
    if (this.aiTimer <= 0) {
      this.aiState = 'chase';
      this.aiTimer = 0;
    }
  }

  private updateSniperAI(
    dtMs: number,
    dist: number,
    nx: number,
    ny: number,
    playerX: number,
    playerY: number,
    angleToPlayer: number,
    underKnockback: boolean,
    onFireEnemyBullet?: EnemyFireCallback
  ): void {
    this.rotation = angleToPlayer;

    if (this.aiState === 'chase') {
      this.clearLaserLine();
      if (dist > SNIPER_MAX_RANGE) {
        this.applyVelocityWithKnockback(
          nx * this.speed,
          ny * this.speed,
          underKnockback
        );
        return;
      }
      if (dist < SNIPER_MIN_RANGE) {
        this.applyVelocityWithKnockback(
          -nx * this.speed * 0.75,
          -ny * this.speed * 0.75,
          underKnockback
        );
        return;
      }

      this.aiState = 'aim';
      this.aiTimer = SNIPER_AIM_MS;
      this.setVelocity(0, 0);
      synthAudio.playSniperWarn();
      this.drawLaserSight(playerX, playerY);
      return;
    }

    if (this.aiState === 'aim') {
      this.aiTimer -= dtMs;
      this.setVelocity(0, 0);
      this.drawLaserSight(playerX, playerY);

      if (this.aiTimer <= 0) {
        this.clearLaserLine();
        onFireEnemyBullet?.(this.x, this.y, angleToPlayer);
        this.aiState = 'cooldown';
        this.aiTimer = SNIPER_COOLDOWN_MS;
      }
      return;
    }

    // Cooldown: hold or kite if player closes in
    this.clearLaserLine();
    this.aiTimer -= dtMs;
    if (dist < SNIPER_MIN_RANGE) {
      this.applyVelocityWithKnockback(
        -nx * this.speed * 0.75,
        -ny * this.speed * 0.75,
        underKnockback
      );
    } else if (dist > SNIPER_MAX_RANGE) {
      this.applyVelocityWithKnockback(
        nx * this.speed * 0.65,
        ny * this.speed * 0.65,
        underKnockback
      );
    } else {
      this.applyVelocityWithKnockback(0, 0, underKnockback);
    }

    if (this.aiTimer <= 0) {
      this.aiState = 'chase';
      this.aiTimer = 0;
    }
  }

  private updatePursuitAI(
    nx: number,
    ny: number,
    angleToPlayer: number,
    underKnockback: boolean
  ): void {
    this.applyVelocityWithKnockback(
      nx * this.speed,
      ny * this.speed,
      underKnockback
    );
    this.rotation = angleToPlayer;
  }

  private updateBossAI(
    dtMs: number,
    nx: number,
    ny: number,
    angleToPlayer: number,
    underKnockback: boolean,
    onFireEnemyBullet?: EnemyFireCallback
  ): void {
    this.applyVelocityWithKnockback(
      nx * this.speed,
      ny * this.speed,
      underKnockback
    );
    this.rotation = angleToPlayer;

    this.aiTimer -= dtMs;
    if (this.aiTimer <= 0) {
      this.aiTimer = BOSS_BURST_INTERVAL_MS;
      if (onFireEnemyBullet) {
        const spread = 0.22;
        onFireEnemyBullet(this.x, this.y, angleToPlayer - spread);
        onFireEnemyBullet(this.x, this.y, angleToPlayer);
        onFireEnemyBullet(this.x, this.y, angleToPlayer + spread);
      }
    }
  }

  private applyVelocityWithKnockback(
    vx: number,
    vy: number,
    underKnockback: boolean
  ): void {
    if (underKnockback) {
      this.setVelocity(this.knockbackVx, this.knockbackVy);
    } else {
      this.setVelocity(vx, vy);
    }
  }

  private drawLaserSight(playerX: number, playerY: number): void {
    if (!this.scene?.add?.graphics) {
      return;
    }
    if (!this.laserLine) {
      this.laserLine = this.scene.add.graphics().setDepth(this.depth - 1);
    }

    const g = this.laserLine;
    g.setVisible(true);
    g.clear();

    const progress = 1 - Math.max(0, Math.min(1, this.aiTimer / SNIPER_AIM_MS));
    const outerAlpha = 0.25 + progress * 0.45;
    const coreAlpha = 0.6 + progress * 0.4;

    g.lineStyle(4, 0xff1744, outerAlpha);
    g.lineBetween(this.x, this.y, playerX, playerY);

    g.lineStyle(1.5, 0xff8a80, coreAlpha);
    g.lineBetween(this.x, this.y, playerX, playerY);
  }
}

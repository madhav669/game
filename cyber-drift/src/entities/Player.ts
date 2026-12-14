import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../scenes/BootScene';

export interface NormalizedVector {
  x: number;
  y: number;
}

/**
 * Normalizes a dash direction vector, falling back to `fallbackAngle` when zero.
 */
export function normalizeDashDirection(
  dirX: number,
  dirY: number,
  fallbackAngle: number
): NormalizedVector {
  const magSq = dirX * dirX + dirY * dirY;
  if (magSq > 1e-6) {
    const mag = Math.sqrt(magSq);
    return { x: dirX / mag, y: dirY / mag };
  }
  return {
    x: Math.cos(fallbackAngle),
    y: Math.sin(fallbackAngle),
  };
}

/**
 * Computes normalized dash cooldown progress in [0, 1], where 1 means ready.
 */
export function computeDashCooldownRatio(
  time: number,
  lastDashAt: number,
  dashCooldownMs: number
): number {
  if (dashCooldownMs <= 0) {
    return 1;
  }
  const ratio = (time - lastDashAt) / dashCooldownMs;
  return Math.max(0, Math.min(1, ratio));
}

/**
 * Wraps an angle delta in radians into [-PI, PI] for shortest-arc rotation.
 */
function wrapAngleDelta(delta: number): number {
  let d = (delta + Math.PI) % (Math.PI * 2);
  if (d < 0) {
    d += Math.PI * 2;
  }
  return d - Math.PI;
}

/**
 * Player ship entity with smooth neon thruster movement, rotation, and invulnerable dash.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  maxHp = 100;
  hp = 100;
  maxShield = 40;
  shield = 40;
  moveSpeed = 290;
  dashSpeed = 820;
  dashDurationMs = 160;
  dashCooldownMs = 1400;
  isDashing = false;
  invulnerableUntil = 0;
  lastDashAt = -9999;
  aimAngle = 0;

  private dashEndTime = 0;
  private lastTrailAt = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEXTURE_KEYS.player_ship);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(10);
    if (typeof this.setDisplaySize === 'function') {
      this.setDisplaySize(48, 48);
    }
    this.setCircle(16, (this.width - 32) * 0.5, (this.height - 32) * 0.5);
  }

  /**
   * Updates player velocity, smooth ship orientation, thruster trail, and dash expiration.
   */
  updateMovement(time: number, dt: number, moveX: number, moveY: number): void {
    if (this.isDashing && time >= this.dashEndTime) {
      this.isDashing = false;
    }

    const isMoving = moveX !== 0 || moveY !== 0;

    if (!this.isDashing) {
      this.setVelocity(moveX * this.moveSpeed, moveY * this.moveSpeed);
    }

    if (isMoving) {
      this.aimAngle = Math.atan2(moveY, moveX);
    }

    const angleDiff = wrapAngleDelta(this.aimAngle - this.rotation);
    const turnBlend = Math.min(1, dt * 16);
    this.rotation += angleDiff * turnBlend;

    if ((isMoving || this.isDashing) && time - this.lastTrailAt >= 36) {
      this.lastTrailAt = time;
      this.spawnThrusterGlow();
    }
  }

  /**
   * Attempts to initiate a dash in `(dirX, dirY)` or along current `rotation` if zero.
   */
  tryDash(time: number, dirX: number, dirY: number): boolean {
    if (this.isDashing || time - this.lastDashAt < this.dashCooldownMs) {
      return false;
    }

    const { x: nx, y: ny } = normalizeDashDirection(dirX, dirY, this.rotation);

    this.isDashing = true;
    this.dashEndTime = time + this.dashDurationMs;
    this.lastDashAt = time;
    this.invulnerableUntil = time + this.dashDurationMs + 80;

    this.aimAngle = Math.atan2(ny, nx);
    this.rotation = this.aimAngle;
    this.setVelocity(nx * this.dashSpeed, ny * this.dashSpeed);

    this.spawnDashAfterimages();
    return true;
  }

  /**
   * Returns dash readiness in [0, 1], where 1 means dash is off cooldown.
   */
  getDashCooldownRatio(time: number): number {
    return computeDashCooldownRatio(time, this.lastDashAt, this.dashCooldownMs);
  }

  /**
   * Returns true while the player has active dash or post-dash invulnerability frames.
   */
  isInvulnerable(time: number): boolean {
    return time < this.invulnerableUntil;
  }

  private spawnThrusterGlow(): void {
    if (!this.scene) {
      return;
    }
    const backOffset = 18;
    const tx = this.x - Math.cos(this.rotation) * backOffset;
    const ty = this.y - Math.sin(this.rotation) * backOffset;

    const glow = this.scene.add
      .image(tx, ty, TEXTURE_KEYS.particle_glow)
      .setDepth(this.depth - 1)
      .setTint(this.isDashing ? 0x7ceeff : 0x00f0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(this.isDashing ? 0.8 : 0.45)
      .setScale(this.isDashing ? 1.05 : 0.72);

    this.scene.tweens.add({
      targets: glow,
      alpha: 0,
      scale: 0.12,
      duration: 170,
      ease: 'Quad.easeOut',
      onComplete: () => glow.destroy(),
    });
  }

  private spawnDashAfterimages(): void {
    if (!this.scene) {
      return;
    }

    const stepDelayMs = Math.max(20, Math.floor(this.dashDurationMs / 4));
    this.scene.time.addEvent({
      delay: stepDelayMs,
      repeat: 3,
      callback: () => {
        if (!this.active || !this.scene) {
          return;
        }
        const ghost = this.scene.add
          .image(this.x, this.y, TEXTURE_KEYS.player_ship)
          .setRotation(this.rotation)
          .setDepth(this.depth - 1)
          .setTint(0x00f0ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.6);

        this.scene.tweens.add({
          targets: ghost,
          alpha: 0,
          scale: 0.85,
          duration: 210,
          ease: 'Quad.easeOut',
          onComplete: () => ghost.destroy(),
        });
      },
    });
  }
}

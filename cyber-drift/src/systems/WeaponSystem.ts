import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import { WEAPONS, type WeaponId } from '../config/weapons';
import { Player } from '../entities/Player';
import { TEXTURE_KEYS } from '../scenes/BootScene';

export interface DamageResult {
  damage: number;
  isCrit: boolean;
}

export type DamageEnemyCallback<
  T extends Phaser.Physics.Arcade.Sprite = Phaser.Physics.Arcade.Sprite,
> = (
  enemy: T,
  damage: number,
  isCrit: boolean,
  knockbackX: number,
  knockbackY: number
) => void;

type ProjectileWeaponKind = 'pulse' | 'saw' | 'missile';

interface BulletMeta {
  kind: ProjectileWeaponKind;
  baseDamage: number;
  speed: number;
  knockback: number;
  remainingHits: number;
  expiresAt: number;
  hitCooldowns: WeakMap<object, number> | null;
}

/**
 * Pure damage & critical-hit calculation helper.
 */
export function calculateDamage(
  base: number,
  dmgMult: number,
  critChance: number,
  roll: number = Math.random()
): DamageResult {
  const isCrit = roll < critChance;
  const critMult = isCrit ? 2 : 1;
  const damage = Math.max(1, Math.round(base * dmgMult * critMult));
  return { damage, isCrit };
}

/**
 * Squared distance from point (px, py) to segment (ax, ay)-(bx, by).
 */
function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Wraps angle difference into [-PI, PI].
 */
function wrapAngle(angle: number): number {
  let a = (angle + Math.PI) % (Math.PI * 2);
  if (a < 0) {
    a += Math.PI * 2;
  }
  return a - Math.PI;
}

/**
 * Manages auto-firing neon cyber-weapons, projectile pooling, chain lightning, beams, and orbitals.
 */
export class WeaponSystem {
  readonly scene: Phaser.Scene;
  readonly weapons: Map<WeaponId, number> = new Map([['pulse', 1]]);

  critChance = 0.12;
  damageMult = 1;
  fireRateMult = 1;

  readonly playerBullets: Phaser.Physics.Arcade.Group;
  readonly teslaGraphics: Phaser.GameObjects.Graphics;
  readonly orbitalSprites: Phaser.GameObjects.Sprite[] = [];

  private readonly railgunGraphics: Phaser.GameObjects.Graphics;
  private readonly nextFireAt: Map<WeaponId, number> = new Map();
  private readonly bulletMeta = new WeakMap<Phaser.Physics.Arcade.Sprite, BulletMeta>();
  private readonly orbitalHitAt = new WeakMap<object, number>();

  private orbitalAngle = 0;
  private teslaFlashUntil = 0;
  private railgunFlashUntil = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.playerBullets = scene.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 180,
      runChildUpdate: false,
    });

    this.teslaGraphics = scene.add.graphics().setDepth(14);
    this.railgunGraphics = scene.add.graphics().setDepth(14);
  }

  /**
   * Returns current level of a weapon (0 if not unlocked).
   */
  getWeaponLevel(id: WeaponId): number {
    return this.weapons.get(id) ?? 0;
  }

  /**
   * Unlocks or levels up a weapon up to its configured maxLevel.
   */
  upgradeWeapon(id: WeaponId): number {
    const current = this.getWeaponLevel(id);
    const next = Math.min(WEAPONS[id].maxLevel, current + 1);
    this.weapons.set(id, next);
    if (id === 'orbital') {
      this.syncOrbitalCount(next);
    }
    return next;
  }

  /**
   * Explicitly sets a weapon level (0 removes it).
   */
  setWeaponLevel(id: WeaponId, level: number): void {
    const clamped = Math.max(0, Math.min(WEAPONS[id].maxLevel, Math.floor(level)));
    if (clamped <= 0) {
      this.weapons.delete(id);
    } else {
      this.weapons.set(id, clamped);
    }
    if (id === 'orbital') {
      this.syncOrbitalCount(clamped);
    }
  }

  /**
   * Updates active projectile behavior, weapon cooldowns, chain lightning, beams, and orbitals.
   */
  update<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    dt: number,
    player: Player,
    enemies: readonly T[],
    onDamageEnemy: DamageEnemyCallback<T>
  ): void {
    this.updateActiveProjectiles(time, dt, enemies);
    this.updateTransientVfx(time);

    if (!player.active) {
      return;
    }

    const pulseLvl = this.getWeaponLevel('pulse');
    if (pulseLvl > 0) {
      this.tryFirePulse(time, player, enemies, pulseLvl);
    }

    const sawLvl = this.getWeaponLevel('saw');
    if (sawLvl > 0) {
      this.tryFireSaw(time, player, enemies, sawLvl);
    }

    const missileLvl = this.getWeaponLevel('missile');
    if (missileLvl > 0) {
      this.tryFireMissile(time, player, enemies, missileLvl);
    }

    const teslaLvl = this.getWeaponLevel('tesla');
    if (teslaLvl > 0) {
      this.tryFireTesla(time, player, enemies, teslaLvl, onDamageEnemy);
    }

    const orbitalLvl = this.getWeaponLevel('orbital');
    if (orbitalLvl > 0) {
      this.updateOrbitals(time, dt, player, enemies, orbitalLvl, onDamageEnemy);
    } else if (this.orbitalSprites.length > 0) {
      this.syncOrbitalCount(0);
    }

    const railgunLvl = this.getWeaponLevel('railgun');
    if (railgunLvl > 0) {
      this.tryFireRailgun(time, player, enemies, railgunLvl, onDamageEnemy);
    }
  }

  /**
   * Resolves collision between a pooled player projectile and an enemy.
   */
  handleBulletHitEnemy<T extends Phaser.Physics.Arcade.Sprite>(
    bullet: Phaser.Physics.Arcade.Sprite,
    enemy: T,
    time: number,
    onDamageEnemy: DamageEnemyCallback<T>
  ): boolean {
    if (!bullet.active || !enemy.active) {
      return false;
    }

    const meta = this.bulletMeta.get(bullet);
    if (!meta) {
      this.deactivateBullet(bullet);
      return false;
    }

    if (meta.hitCooldowns) {
      const nextAllowed = meta.hitCooldowns.get(enemy) ?? 0;
      if (time < nextAllowed) {
        return false;
      }
      meta.hitCooldowns.set(enemy, time + 220);
    }

    const { damage, isCrit } = calculateDamage(
      meta.baseDamage,
      this.damageMult,
      this.critChance
    );

    const vx = bullet.body?.velocity.x ?? 0;
    const vy = bullet.body?.velocity.y ?? 0;
    const mag = Math.hypot(vx, vy) || 1;
    const kbX = (vx / mag) * meta.knockback;
    const kbY = (vy / mag) * meta.knockback;

    onDamageEnemy(enemy, damage, isCrit, kbX, kbY);

    if (meta.remainingHits !== Infinity) {
      meta.remainingHits -= 1;
      if (meta.remainingHits <= 0) {
        this.deactivateBullet(bullet);
      }
    }

    return true;
  }

  /**
   * Cleans up owned graphics, sprites, and projectile group.
   */
  destroy(): void {
    this.teslaGraphics.destroy();
    this.railgunGraphics.destroy();
    for (const sprite of this.orbitalSprites) {
      sprite.destroy();
    }
    this.orbitalSprites.length = 0;
    if (this.playerBullets?.children) {
      this.playerBullets.clear(true, true);
    }
  }

  private getCooldownMs(id: WeaponId, level: number): number {
    const base = WEAPONS[id].cooldownMs;
    const levelSpeedBonus = 1 + (level - 1) * 0.08;
    return base / Math.max(0.25, this.fireRateMult * levelSpeedBonus);
  }

  private isCooldownReady(id: WeaponId, time: number): boolean {
    return time >= (this.nextFireAt.get(id) ?? 0);
  }

  private setCooldown(id: WeaponId, time: number, level: number): void {
    this.nextFireAt.set(id, time + this.getCooldownMs(id, level));
  }

  private findNearestEnemy<T extends Phaser.Physics.Arcade.Sprite>(
    x: number,
    y: number,
    enemies: readonly T[],
    maxRange: number,
    excluded?: Set<T>
  ): T | null {
    let best: T | null = null;
    let bestDistSq = maxRange * maxRange;

    for (const enemy of enemies) {
      if (!enemy.active || excluded?.has(enemy)) {
        continue;
      }
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = enemy;
      }
    }

    return best;
  }

  private tryFirePulse<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    player: Player,
    enemies: readonly T[],
    level: number
  ): void {
    if (!this.isCooldownReady('pulse', time)) {
      return;
    }

    const target = this.findNearestEnemy(player.x, player.y, enemies, 820);
    if (!target) {
      return;
    }

    const aimAngle = Math.atan2(target.y - player.y, target.x - player.x);
    player.aimAngle = aimAngle;

    const boltCount = 1 + level; // Lv1 = twin bolts (2), Lv5 = 6 bolts
    const spreadStep = 0.075;
    const lateralStep = 7;
    const perpX = -Math.sin(aimAngle);
    const perpY = Math.cos(aimAngle);
    const muzzleDist = 20;
    const dmg = WEAPONS.pulse.baseDamage * (1 + (level - 1) * 0.22);

    for (let i = 0; i < boltCount; i++) {
      const centered = i - (boltCount - 1) / 2;
      const angle = aimAngle + centered * spreadStep;
      const sx =
        player.x + Math.cos(aimAngle) * muzzleDist + perpX * centered * lateralStep;
      const sy =
        player.y + Math.sin(aimAngle) * muzzleDist + perpY * centered * lateralStep;

      this.spawnProjectile('pulse', sx, sy, angle, {
        kind: 'pulse',
        baseDamage: dmg,
        speed: 740,
        knockback: 110,
        remainingHits: 1,
        expiresAt: time + 1250,
        hitCooldowns: null,
      });
    }

    this.setCooldown('pulse', time, level);
    synthAudio.playLaser();
  }

  private tryFireSaw<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    player: Player,
    enemies: readonly T[],
    level: number
  ): void {
    if (!this.isCooldownReady('saw', time)) {
      return;
    }

    const target = this.findNearestEnemy(player.x, player.y, enemies, 920);
    if (!target) {
      return;
    }

    const baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
    const sawCount = 1 + Math.floor((level - 1) / 2);
    const dmg = WEAPONS.saw.baseDamage * (1 + (level - 1) * 0.24);
    const durationMs = 3200 + level * 400;

    for (let i = 0; i < sawCount; i++) {
      const centered = i - (sawCount - 1) / 2;
      const angle = baseAngle + centered * 0.35;
      this.spawnProjectile('saw', player.x, player.y, angle, {
        kind: 'saw',
        baseDamage: dmg,
        speed: 440,
        knockback: 145,
        remainingHits: Infinity,
        expiresAt: time + durationMs,
        hitCooldowns: new WeakMap(),
      });
    }

    this.setCooldown('saw', time, level);
    synthAudio.playSaw();
  }

  private tryFireMissile<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    player: Player,
    enemies: readonly T[],
    level: number
  ): void {
    if (!this.isCooldownReady('missile', time)) {
      return;
    }

    const target = this.findNearestEnemy(player.x, player.y, enemies, 920);
    if (!target) {
      return;
    }

    const baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
    const count = 1 + Math.floor(level / 2);
    const dmg = WEAPONS.missile.baseDamage * (1 + (level - 1) * 0.25);

    for (let i = 0; i < count; i++) {
      const centered = i - (count - 1) / 2;
      const angle = baseAngle + centered * 0.42;
      this.spawnProjectile('missile', player.x, player.y, angle, {
        kind: 'missile',
        baseDamage: dmg,
        speed: 450,
        knockback: 165,
        remainingHits: 1,
        expiresAt: time + 2600,
        hitCooldowns: null,
      });
    }

    this.setCooldown('missile', time, level);
    synthAudio.playLaser();
  }

  private tryFireTesla<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    player: Player,
    enemies: readonly T[],
    level: number,
    onDamageEnemy: DamageEnemyCallback<T>
  ): void {
    if (!this.isCooldownReady('tesla', time)) {
      return;
    }

    const first = this.findNearestEnemy(player.x, player.y, enemies, 560);
    if (!first) {
      return;
    }

    const maxChains = 2 + level;
    const hitSet = new Set<T>();
    const chain: T[] = [];
    let currentX = player.x;
    let currentY = player.y;
    let currentTarget: T | null = first;

    while (currentTarget && chain.length < maxChains) {
      chain.push(currentTarget);
      hitSet.add(currentTarget);
      currentX = currentTarget.x;
      currentY = currentTarget.y;
      currentTarget = this.findNearestEnemy(
        currentX,
        currentY,
        enemies,
        290,
        hitSet
      );
    }

    const baseDmg = WEAPONS.tesla.baseDamage * (1 + (level - 1) * 0.22);
    for (const enemy of chain) {
      const { damage, isCrit } = calculateDamage(
        baseDmg,
        this.damageMult,
        this.critChance
      );
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const mag = Math.hypot(dx, dy) || 1;
      onDamageEnemy(enemy, damage, isCrit, (dx / mag) * 70, (dy / mag) * 70);
    }

    this.drawTeslaChain(player.x, player.y, chain);
    this.teslaFlashUntil = time + 150;
    this.setCooldown('tesla', time, level);
    synthAudio.playLaser();
  }

  private drawTeslaChain<T extends Phaser.Physics.Arcade.Sprite>(
    startX: number,
    startY: number,
    chain: readonly T[]
  ): void {
    const g = this.teslaGraphics;
    g.clear();
    g.setAlpha(1);

    let prevX = startX;
    let prevY = startY;

    for (const target of chain) {
      const segments = 5;
      const dx = target.x - prevX;
      const dy = target.y - prevY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const points: Array<{ x: number; y: number }> = [{ x: prevX, y: prevY }];
      for (let s = 1; s < segments; s++) {
        const t = s / segments;
        const jitter = (Math.random() - 0.5) * 26;
        points.push({
          x: prevX + dx * t + nx * jitter,
          y: prevY + dy * t + ny * jitter,
        });
      }
      points.push({ x: target.x, y: target.y });

      // Outer electric purple glow
      g.lineStyle(6, 0xb537f2, 0.5);
      g.beginPath();
      g.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        g.lineTo(points[i].x, points[i].y);
      }
      g.strokePath();

      // Inner bright cyan arc
      g.lineStyle(2.5, 0x00f0ff, 1);
      g.beginPath();
      g.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        g.lineTo(points[i].x, points[i].y);
      }
      g.strokePath();

      // White hot core spark at node
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(target.x, target.y, 5);

      prevX = target.x;
      prevY = target.y;
    }
  }

  private updateOrbitals<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    dt: number,
    player: Player,
    enemies: readonly T[],
    level: number,
    onDamageEnemy: DamageEnemyCallback<T>
  ): void {
    const targetCount = 1 + level;
    if (this.orbitalSprites.length !== targetCount) {
      this.syncOrbitalCount(level);
    }

    const orbitRadius = 76 + level * 4;
    const angularSpeed = 3.2 + level * 0.28;
    this.orbitalAngle = (this.orbitalAngle + angularSpeed * dt) % (Math.PI * 2);

    const hitCooldownMs = this.getCooldownMs('orbital', level);
    const baseDmg = WEAPONS.orbital.baseDamage * (1 + (level - 1) * 0.22);
    const hitRadius = 34;
    const hitRadiusSq = hitRadius * hitRadius;

    for (let i = 0; i < this.orbitalSprites.length; i++) {
      const sprite = this.orbitalSprites[i];
      const theta = this.orbitalAngle + (i * Math.PI * 2) / targetCount;
      const ox = player.x + Math.cos(theta) * orbitRadius;
      const oy = player.y + Math.sin(theta) * orbitRadius;
      sprite.setPosition(ox, oy);
      sprite.rotation += 11 * dt;

      for (const enemy of enemies) {
        if (!enemy.active) {
          continue;
        }
        const dx = enemy.x - ox;
        const dy = enemy.y - oy;
        if (dx * dx + dy * dy <= hitRadiusSq) {
          const nextHit = this.orbitalHitAt.get(enemy) ?? 0;
          if (time >= nextHit) {
            this.orbitalHitAt.set(enemy, time + hitCooldownMs);
            const { damage, isCrit } = calculateDamage(
              baseDmg,
              this.damageMult,
              this.critChance
            );
            const kx = enemy.x - player.x;
            const ky = enemy.y - player.y;
            const km = Math.hypot(kx, ky) || 1;
            onDamageEnemy(enemy, damage, isCrit, (kx / km) * 140, (ky / km) * 140);
          }
        }
      }
    }
  }

  private syncOrbitalCount(level: number): void {
    const targetCount = level > 0 ? 1 + level : 0;

    while (this.orbitalSprites.length > targetCount) {
      const removed = this.orbitalSprites.pop();
      removed?.destroy();
    }

    while (this.orbitalSprites.length < targetCount) {
      const blade = this.scene.add
        .sprite(0, 0, TEXTURE_KEYS.bullet_saw)
        .setDepth(11)
        .setTint(WEAPONS.orbital.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.95);
      this.orbitalSprites.push(blade);
    }
  }

  private tryFireRailgun<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    player: Player,
    enemies: readonly T[],
    level: number,
    onDamageEnemy: DamageEnemyCallback<T>
  ): void {
    if (!this.isCooldownReady('railgun', time)) {
      return;
    }

    const target = this.findNearestEnemy(player.x, player.y, enemies, 820);
    if (!target) {
      return;
    }

    const angle = Math.atan2(target.y - player.y, target.x - player.x);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const beamLength = 940;
    const endX = player.x + dx * beamLength;
    const endY = player.y + dy * beamLength;
    const beamRadius = 22 + level * 4;
    const beamRadiusSq = beamRadius * beamRadius;
    const baseDmg = WEAPONS.railgun.baseDamage * (1 + (level - 1) * 0.28);

    for (const enemy of enemies) {
      if (!enemy.active) {
        continue;
      }
      const distSq = pointToSegmentDistSq(
        enemy.x,
        enemy.y,
        player.x,
        player.y,
        endX,
        endY
      );
      if (distSq <= beamRadiusSq) {
        const { damage, isCrit } = calculateDamage(
          baseDmg,
          this.damageMult,
          this.critChance
        );
        onDamageEnemy(enemy, damage, isCrit, dx * 210, dy * 210);
      }
    }

    const g = this.railgunGraphics;
    g.clear();
    g.setAlpha(1);
    g.lineStyle(14 + level * 2, WEAPONS.railgun.color, 0.45);
    g.lineBetween(player.x, player.y, endX, endY);
    g.lineStyle(5, WEAPONS.railgun.color, 0.95);
    g.lineBetween(player.x, player.y, endX, endY);
    g.lineStyle(2, 0xffffff, 1);
    g.lineBetween(player.x, player.y, endX, endY);

    this.railgunFlashUntil = time + 190;
    this.setCooldown('railgun', time, level);
    synthAudio.playLaser();
  }

  private spawnProjectile(
    kind: ProjectileWeaponKind,
    x: number,
    y: number,
    angle: number,
    meta: BulletMeta
  ): Phaser.Physics.Arcade.Sprite | null {
    const textureKey =
      kind === 'pulse'
        ? TEXTURE_KEYS.bullet_pulse
        : kind === 'saw'
          ? TEXTURE_KEYS.bullet_saw
          : TEXTURE_KEYS.bullet_missile;

    const bullet = this.playerBullets.get(
      x,
      y,
      textureKey
    ) as Phaser.Physics.Arcade.Sprite | null;

    if (!bullet) {
      return null;
    }

    bullet.enableBody(true, x, y, true, true);
    bullet.setTexture(textureKey);
    bullet.setActive(true);
    bullet.setVisible(true);
    bullet.setDepth(9);
    bullet.setRotation(angle);
    bullet.setScale(1);
    bullet.setBlendMode(Phaser.BlendModes.ADD);

    if (kind === 'saw') {
      bullet.setTint(WEAPONS.saw.color);
      bullet.setCircle(13, 1, 1);
      bullet.setCollideWorldBounds(true);
      bullet.setBounce(1, 1);
    } else if (kind === 'missile') {
      bullet.clearTint();
      bullet.setCircle(6, 6, 0);
      bullet.setCollideWorldBounds(false);
      bullet.setBounce(0, 0);
    } else {
      bullet.clearTint();
      bullet.setCircle(5, 5, 0);
      bullet.setCollideWorldBounds(false);
      bullet.setBounce(0, 0);
    }

    bullet.setVelocity(
      Math.cos(angle) * meta.speed,
      Math.sin(angle) * meta.speed
    );

    this.bulletMeta.set(bullet, meta);
    return bullet;
  }

  private updateActiveProjectiles<T extends Phaser.Physics.Arcade.Sprite>(
    time: number,
    dt: number,
    enemies: readonly T[]
  ): void {
    const bounds = this.scene.physics.world.bounds;
    const minX = (bounds?.x ?? 0) - 80;
    const minY = (bounds?.y ?? 0) - 80;
    const maxX = (bounds?.right ?? 1800) + 80;
    const maxY = (bounds?.bottom ?? 1800) + 80;

    const children = this.playerBullets.getChildren();
    for (const child of children) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (!bullet.active) {
        continue;
      }

      const meta = this.bulletMeta.get(bullet);
      if (!meta || time >= meta.expiresAt) {
        this.deactivateBullet(bullet);
        continue;
      }

      if (
        meta.kind !== 'saw' &&
        (bullet.x < minX || bullet.x > maxX || bullet.y < minY || bullet.y > maxY)
      ) {
        this.deactivateBullet(bullet);
        continue;
      }

      if (meta.kind === 'saw') {
        bullet.rotation += 14 * dt;
      } else if (meta.kind === 'missile') {
        const target = this.findNearestEnemy(bullet.x, bullet.y, enemies, 850);
        if (target) {
          const vx = bullet.body?.velocity.x ?? 0;
          const vy = bullet.body?.velocity.y ?? 0;
          const currentAngle = Math.atan2(vy, vx);
          const desiredAngle = Math.atan2(target.y - bullet.y, target.x - bullet.x);
          const delta = wrapAngle(desiredAngle - currentAngle);
          const maxTurn = 5.8 * dt;
          const nextAngle =
            currentAngle + Math.max(-maxTurn, Math.min(maxTurn, delta));
          bullet.setVelocity(
            Math.cos(nextAngle) * meta.speed,
            Math.sin(nextAngle) * meta.speed
          );
          bullet.setRotation(nextAngle);
        }
      }
    }
  }

  private updateTransientVfx(time: number): void {
    if (this.teslaFlashUntil > 0) {
      if (time >= this.teslaFlashUntil) {
        this.teslaGraphics.clear();
        this.teslaFlashUntil = 0;
      } else {
        this.teslaGraphics.setAlpha((this.teslaFlashUntil - time) / 150);
      }
    }

    if (this.railgunFlashUntil > 0) {
      if (time >= this.railgunFlashUntil) {
        this.railgunGraphics.clear();
        this.railgunFlashUntil = 0;
      } else {
        this.railgunGraphics.setAlpha((this.railgunFlashUntil - time) / 190);
      }
    }
  }

  private deactivateBullet(bullet: Phaser.Physics.Arcade.Sprite): void {
    bullet.disableBody(true, true);
    this.bulletMeta.delete(bullet);
  }
}

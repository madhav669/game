import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import { WEAPON_IDS, WEAPONS, type WeaponId } from '../config/weapons';
import { TEXTURE_KEYS } from '../scenes/BootScene';

export const BARREL_BASE_DAMAGE = 90;
export const BARREL_WAVE_DAMAGE = 15;
export const BARREL_BLAST_RADIUS = 165;
export const BARREL_RESPAWN_MS = 25000;
export const PICKUP_MAGNET_SPEED = 460;

export type PassiveKey = 'maxHp' | 'moveSpeed' | 'crit' | 'magnet' | 'damage';
export type PickupKind = 'xp' | 'shard';

export interface DraftOption {
  id: string;
  kind: 'weapon' | 'passive';
  weaponId?: WeaponId;
  passiveKey?: PassiveKey;
  title: string;
  subtitle: string;
  badge: string;
  color: string;
}

export interface PickupSprite extends Phaser.Physics.Arcade.Sprite {
  pickupKind: PickupKind;
  pickupValue: number;
}

export type BarrelDamageCallback<T extends Phaser.Physics.Arcade.Sprite> = (
  enemy: T,
  damage: number,
  isCrit: boolean,
  knockbackX: number,
  knockbackY: number
) => void;

interface PassiveConfig {
  key: PassiveKey;
  title: string;
  subtitle: string;
  color: string;
}

const PASSIVE_CONFIGS: readonly PassiveConfig[] = [
  {
    key: 'maxHp',
    title: 'Hull Plating',
    subtitle: '+25 Max HP & emergency hull repair',
    color: '#00e676',
  },
  {
    key: 'moveSpeed',
    title: 'Thruster Boost',
    subtitle: '+12% Move Speed & drift agility',
    color: '#00f0ff',
  },
  {
    key: 'crit',
    title: 'Targeting Core',
    subtitle: '+8% Critical Hit Chance',
    color: '#ffb800',
  },
  {
    key: 'magnet',
    title: 'Flux Magnet',
    subtitle: '+35% Pickup Magnet Radius',
    color: '#b537f2',
  },
  {
    key: 'damage',
    title: 'Overclock Matrix',
    subtitle: '+15% All Weapon Damage',
    color: '#ff2a6d',
  },
];

export const PILLAR_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 560, y: 560 },
  { x: 1240, y: 560 },
  { x: 560, y: 1240 },
  { x: 1240, y: 1240 },
  { x: 900, y: 260 },
  { x: 900, y: 1540 },
  { x: 260, y: 900 },
  { x: 1540, y: 900 },
];

export const BARREL_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 900, y: 580 },
  { x: 900, y: 1220 },
  { x: 580, y: 900 },
  { x: 1220, y: 900 },
  { x: 320, y: 320 },
  { x: 1480, y: 320 },
  { x: 320, y: 1480 },
  { x: 1480, y: 1480 },
];

export const BOOST_PAD_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 430, y: 430 },
  { x: 1370, y: 430 },
  { x: 430, y: 1370 },
  { x: 1370, y: 1370 },
];

/**
 * Computes XP required to advance from `level` to `level + 1`.
 */
export function xpForNextLevel(level: number): number {
  return Math.floor(25 * Math.pow(1.28, Math.max(0, level - 1)));
}

/**
 * Computes AoE damage dealt by an explosive barrel detonation on the given wave.
 */
export function computeBarrelDamage(wave: number): number {
  return BARREL_BASE_DAMAGE + Math.max(0, wave) * BARREL_WAVE_DAMAGE;
}

function toHexColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * Rolls up to `count` unique level-up draft choices, prioritizing weapons below
 * `maxLevel` alongside passive upgrades and surfacing weapon evolutions at `maxLevel - 1`.
 */
export function rollDraftChoices(
  weaponLevels: Partial<Record<WeaponId, number>>,
  passiveLevels: Record<string, number>,
  count = 3,
  rng: () => number = Math.random
): DraftOption[] {
  if (count <= 0) {
    return [];
  }

  const evolvingWeapons: DraftOption[] = [];
  const standardWeapons: DraftOption[] = [];

  for (const weaponId of WEAPON_IDS) {
    const cfg = WEAPONS[weaponId];
    const current = Math.max(0, Math.floor(weaponLevels[weaponId] ?? 0));
    if (current >= cfg.maxLevel) {
      continue;
    }

    const isEvolution = current === cfg.maxLevel - 1;
    const option: DraftOption = {
      id: `weapon:${weaponId}`,
      kind: 'weapon',
      weaponId,
      title: isEvolution ? cfg.evolutionName : cfg.name,
      subtitle: isEvolution ? `${cfg.name} MAX · ${cfg.description}` : cfg.description,
      badge: isEvolution ? 'EVOLVE' : current === 0 ? 'NEW' : `LV ${current + 1}`,
      color: toHexColor(cfg.color),
    };

    if (isEvolution) {
      evolvingWeapons.push(option);
    } else {
      standardWeapons.push(option);
    }
  }

  shuffleInPlace(evolvingWeapons, rng);
  shuffleInPlace(standardWeapons, rng);
  const weaponPool = [...evolvingWeapons, ...standardWeapons];

  const passivePool: DraftOption[] = PASSIVE_CONFIGS.map((passive) => {
    const current = Math.max(0, Math.floor(passiveLevels[passive.key] ?? 0));
    return {
      id: `passive:${passive.key}`,
      kind: 'passive',
      passiveKey: passive.key,
      title: passive.title,
      subtitle: passive.subtitle,
      badge: `LV ${current + 1}`,
      color: passive.color,
    };
  });
  shuffleInPlace(passivePool, rng);

  const selected: DraftOption[] = [];
  const usedIds = new Set<string>();
  const pushUnique = (opt: DraftOption | undefined) => {
    if (!opt || usedIds.has(opt.id) || selected.length >= count) {
      return;
    }
    usedIds.add(opt.id);
    selected.push(opt);
  };

  // Prioritize weapons below maxLevel while keeping a passive slot when available.
  const reservedPassiveSlots = passivePool.length > 0 && count >= 2 ? 1 : 0;
  const maxPriorityWeapons = Math.min(weaponPool.length, count - reservedPassiveSlots);

  let weaponIdx = 0;
  while (weaponIdx < maxPriorityWeapons) {
    pushUnique(weaponPool[weaponIdx++]);
  }

  let passiveIdx = 0;
  if (reservedPassiveSlots > 0) {
    pushUnique(passivePool[passiveIdx++]);
  }

  while (selected.length < count && weaponIdx < weaponPool.length) {
    pushUnique(weaponPool[weaponIdx++]);
  }
  while (selected.length < count && passiveIdx < passivePool.length) {
    pushUnique(passivePool[passiveIdx++]);
  }

  return shuffleInPlace(selected, rng);
}

/**
 * Manages static arena cover pillars, respawning explosive barrels, quadrant boost pads,
 * and pooled XP/shard pickups.
 */
export class ArenaPropsManager {
  readonly scene: Phaser.Scene;
  readonly pillars: Phaser.Physics.Arcade.StaticGroup;
  readonly barrels: Phaser.Physics.Arcade.StaticGroup;
  readonly boostPads: Phaser.Physics.Arcade.StaticGroup;
  readonly pickups: Phaser.Physics.Arcade.Group;

  private destroyed = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.pillars = scene.physics.add.staticGroup();
    this.barrels = scene.physics.add.staticGroup();
    this.boostPads = scene.physics.add.staticGroup();
    this.pickups = scene.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 240,
      runChildUpdate: false,
    });

    this.createPillars();
    this.createBarrels();
    this.createBoostPads();
  }

  /**
   * Spawns a pooled XP or shard pickup with slight radial scatter velocity and drag.
   */
  spawnPickup(x: number, y: number, kind: PickupKind, value: number): PickupSprite | null {
    const textureKey = kind === 'shard' ? TEXTURE_KEYS.shard_gem : TEXTURE_KEYS.xp_gem;
    const pickup = this.pickups.get(x, y, textureKey) as PickupSprite | null;
    if (!pickup) {
      return null;
    }

    if (typeof pickup.enableBody === 'function') {
      pickup.enableBody(true, x, y, true, true);
    } else {
      pickup.setPosition?.(x, y);
      pickup.setActive?.(true);
      pickup.setVisible?.(true);
      if (pickup.body && 'enable' in pickup.body) {
        pickup.body.enable = true;
      }
    }

    pickup.setTexture?.(textureKey);
    pickup.setDepth?.(6);
    pickup.setScale?.(1);
    pickup.setAlpha?.(1);
    pickup.setCircle?.(kind === 'shard' ? 10 : 8);
    pickup.setCollideWorldBounds?.(true);

    pickup.pickupKind = kind;
    pickup.pickupValue = value;

    const angle = Math.random() * Math.PI * 2;
    const scatterSpeed = 70 + Math.random() * 65;
    pickup.setVelocity?.(Math.cos(angle) * scatterSpeed, Math.sin(angle) * scatterSpeed);
    pickup.setDrag?.(280, 280);

    return pickup;
  }

  /**
   * Detonates an explosive barrel, dealing wave-scaled AoE damage, playing explosion
   * VFX/SFX, shaking the camera, and scheduling a 25s respawn.
   */
  detonateBarrel<T extends Phaser.Physics.Arcade.Sprite>(
    barrel: Phaser.Physics.Arcade.Sprite,
    wave: number,
    enemies: readonly T[],
    onDamageEnemy: BarrelDamageCallback<T>
  ): boolean {
    if (!barrel || !barrel.active) {
      return false;
    }

    const bx = barrel.x;
    const by = barrel.y;

    this.disableBarrel(barrel);
    this.spawnExplosionVfx(bx, by);
    synthAudio.playExplosion();
    this.scene.cameras?.main?.shake?.(220, 0.012);

    const damage = computeBarrelDamage(wave);
    const radiusSq = BARREL_BLAST_RADIUS * BARREL_BLAST_RADIUS;

    for (const enemy of enemies) {
      if (!enemy || !enemy.active) {
        continue;
      }
      const dx = enemy.x - bx;
      const dy = enemy.y - by;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) {
        continue;
      }
      const dist = Math.sqrt(distSq) || 1;
      const knockback = 280;
      onDamageEnemy(enemy, damage, false, (dx / dist) * knockback, (dy / dist) * knockback);
    }

    this.scene.time?.delayedCall?.(BARREL_RESPAWN_MS, () => {
      if (this.destroyed) {
        return;
      }
      this.respawnBarrel(barrel, bx, by);
    });

    return true;
  }

  /**
   * Smoothly pulls active pickups within `magnetRadius` toward the player at 460 px/s.
   */
  updatePickups(dt: number, playerX: number, playerY: number, magnetRadius: number): void {
    const children = this.pickups.getChildren();
    if (!children || children.length === 0 || magnetRadius <= 0 || dt <= 0) {
      return;
    }

    const radiusSq = magnetRadius * magnetRadius;
    const maxStep = PICKUP_MAGNET_SPEED * dt;

    for (const child of children) {
      const pickup = child as PickupSprite;
      if (!pickup.active) {
        continue;
      }

      const dx = playerX - pickup.x;
      const dy = playerY - pickup.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) {
        continue;
      }

      const dist = Math.sqrt(distSq);
      if (dist > 1e-4) {
        const step = Math.min(dist, maxStep);
        pickup.x += (dx / dist) * step;
        pickup.y += (dy / dist) * step;
      }
      pickup.setVelocity?.(0, 0);
    }
  }

  /**
   * Marks manager as destroyed to cancel pending barrel respawn callbacks.
   */
  destroy(): void {
    this.destroyed = true;
  }

  private createPillars(): void {
    for (const pos of PILLAR_POSITIONS) {
      const pillar = this.pillars.create(pos.x, pos.y, TEXTURE_KEYS.prop_pillar) as
        | Phaser.Physics.Arcade.Sprite
        | undefined;
      if (!pillar) {
        continue;
      }
      pillar.setDepth?.(5);
      pillar.setSize?.(56, 56);
      pillar.refreshBody?.();
    }
  }

  private createBarrels(): void {
    for (const pos of BARREL_POSITIONS) {
      const barrel = this.barrels.create(pos.x, pos.y, TEXTURE_KEYS.prop_barrel) as
        | Phaser.Physics.Arcade.Sprite
        | undefined;
      if (!barrel) {
        continue;
      }
      barrel.setDepth?.(5);
      barrel.setCircle?.(18, 4, 4);
      barrel.refreshBody?.();
    }
  }

  private createBoostPads(): void {
    for (const pos of BOOST_PAD_POSITIONS) {
      const pad = this.boostPads.create(pos.x, pos.y, TEXTURE_KEYS.prop_boostpad) as
        | Phaser.Physics.Arcade.Sprite
        | undefined;
      if (!pad) {
        continue;
      }
      pad.setDepth?.(2);
      pad.setAlpha?.(0.9);
      pad.setSize?.(52, 52);
      pad.refreshBody?.();

      this.scene.tweens?.add?.({
        targets: pad,
        alpha: 0.5,
        scale: 1.07,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private disableBarrel(barrel: Phaser.Physics.Arcade.Sprite): void {
    if (typeof barrel.disableBody === 'function') {
      barrel.disableBody(true, true);
      return;
    }
    barrel.setActive?.(false);
    barrel.setVisible?.(false);
    if (barrel.body && 'enable' in barrel.body) {
      barrel.body.enable = false;
    }
  }

  private respawnBarrel(barrel: Phaser.Physics.Arcade.Sprite, x: number, y: number): void {
    if (typeof barrel.enableBody === 'function') {
      barrel.enableBody(true, x, y, true, true);
    } else {
      barrel.setPosition?.(x, y);
      barrel.setActive?.(true);
      barrel.setVisible?.(true);
      if (barrel.body && 'enable' in barrel.body) {
        barrel.body.enable = true;
      }
    }
    barrel.refreshBody?.();
    barrel.setAlpha?.(0);
    barrel.setScale?.(0.4);
    this.scene.tweens?.add?.({
      targets: barrel,
      alpha: 1,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
  }

  private spawnExplosionVfx(x: number, y: number): void {
    const ring = this.scene.add?.circle?.(x, y, 18, 0xff6b00, 0.24);
    if (ring) {
      ring.setStrokeStyle?.(4, 0xff6b00, 1);
      ring.setDepth?.(15);
      ring.setBlendMode?.(Phaser.BlendModes.ADD);
      this.scene.tweens?.add?.({
        targets: ring,
        scale: BARREL_BLAST_RADIUS / 18,
        alpha: 0,
        duration: 320,
        ease: 'Quad.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    for (let i = 0; i < 12; i++) {
      const spark = this.scene.add?.image?.(x, y, TEXTURE_KEYS.particle_glow);
      if (!spark) {
        continue;
      }
      const angle = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 75 + Math.random() * 85;
      spark
        .setDepth?.(15)
        .setTint?.(i % 2 === 0 ? 0xff6b00 : 0xffb800)
        .setBlendMode?.(Phaser.BlendModes.ADD)
        .setScale?.(0.8 + Math.random() * 0.5);

      this.scene.tweens?.add?.({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.1,
        duration: 340,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }
}

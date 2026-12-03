import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class MockSprite {
    x: number;
    y: number;
    active = true;
    visible = true;
    depth = 0;
    alpha = 1;
    scale = 1;
    textureKey = '';
    body = { velocity: { x: 0, y: 0 }, drag: { x: 0, y: 0 }, enable: true };

    constructor(public scene: unknown, x: number, y: number, texture = '') {
      this.x = x;
      this.y = y;
      this.textureKey = texture;
    }

    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
      return this;
    }

    setTexture(key: string) {
      this.textureKey = key;
      return this;
    }

    setActive(active: boolean) {
      this.active = active;
      return this;
    }

    setVisible(visible: boolean) {
      this.visible = visible;
      return this;
    }

    setDepth(depth: number) {
      this.depth = depth;
      return this;
    }

    setAlpha(alpha: number) {
      this.alpha = alpha;
      return this;
    }

    setScale(scale: number) {
      this.scale = scale;
      return this;
    }

    setSize() {
      return this;
    }

    setCircle() {
      return this;
    }

    setCollideWorldBounds() {
      return this;
    }

    setVelocity(vx: number, vy: number) {
      this.body.velocity.x = vx;
      this.body.velocity.y = vy;
      return this;
    }

    setDrag(dx: number, dy: number) {
      this.body.drag.x = dx;
      this.body.drag.y = dy;
      return this;
    }

    refreshBody() {
      return this;
    }

    enableBody(_reset: boolean, x: number, y: number, active: boolean, visible: boolean) {
      this.x = x;
      this.y = y;
      this.active = active;
      this.visible = visible;
      this.body.enable = true;
      return this;
    }

    disableBody(disableGameObject: boolean, hideGameObject: boolean) {
      this.body.enable = false;
      if (disableGameObject) this.active = false;
      if (hideGameObject) this.visible = false;
      return this;
    }
  }

  return {
    default: {
      Scene: class {},
      BlendModes: { ADD: 1 },
      Physics: {
        Arcade: {
          Sprite: MockSprite,
        },
      },
    },
  };
});

import Phaser from 'phaser';
import { synthAudio } from '../src/audio/SynthAudio';
import { WEAPON_IDS, WEAPONS, type WeaponId } from '../src/config/weapons';
import {
  ArenaPropsManager,
  BARREL_BLAST_RADIUS,
  BARREL_RESPAWN_MS,
  computeBarrelDamage,
  rollDraftChoices,
  xpForNextLevel,
} from '../src/entities/ArenaProps';

function createMockScene() {
  const scheduledCalls: Array<{ delay: number; callback: () => void }> = [];

  const createStaticGroup = () => {
    const children: Phaser.Physics.Arcade.Sprite[] = [];
    return {
      create: vi.fn((x: number, y: number, key: string) => {
        const s = new Phaser.Physics.Arcade.Sprite(null as unknown as Phaser.Scene, x, y, key);
        children.push(s);
        return s;
      }),
      getChildren: () => children,
    };
  };

  const pickupPool: Phaser.Physics.Arcade.Sprite[] = [];
  const pickupGroup = {
    get: vi.fn((x: number, y: number, key: string) => {
      const existing = pickupPool.find((p) => !p.active);
      if (existing) {
        existing.setPosition(x, y);
        existing.setTexture(key);
        return existing;
      }
      const created = new Phaser.Physics.Arcade.Sprite(null as unknown as Phaser.Scene, x, y, key);
      pickupPool.push(created);
      return created;
    }),
    getChildren: () => pickupPool,
  };

  const makeDisplayObj = () => ({
    setStrokeStyle: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  });

  const scene = {
    add: {
      circle: vi.fn(makeDisplayObj),
      image: vi.fn(makeDisplayObj),
    },
    tweens: {
      add: vi.fn(),
    },
    cameras: {
      main: {
        shake: vi.fn(),
      },
    },
    time: {
      delayedCall: vi.fn((delay: number, callback: () => void) => {
        scheduledCalls.push({ delay, callback });
        return {};
      }),
    },
    physics: {
      add: {
        staticGroup: vi.fn(createStaticGroup),
        group: vi.fn(() => pickupGroup),
      },
    },
  };

  return {
    scene: scene as unknown as Phaser.Scene,
    mocks: scene,
    scheduledCalls,
  };
}

describe('xpForNextLevel', () => {
  it('computes expected level thresholds and increases monotonically', () => {
    expect(xpForNextLevel(1)).toBe(25);
    expect(xpForNextLevel(2)).toBe(32);

    let prev = xpForNextLevel(1);
    for (let level = 2; level <= 30; level++) {
      const next = xpForNextLevel(level);
      expect(next).toBeGreaterThan(prev);
      prev = next;
    }
  });
});

describe('rollDraftChoices', () => {
  it('returns 3 distinct choices with unique ids', () => {
    const choices = rollDraftChoices({ pulse: 1 }, { maxHp: 1 });
    expect(choices).toHaveLength(3);
    const ids = new Set(choices.map((c) => c.id));
    expect(ids.size).toBe(3);
  });

  it('respects maxLevel and never offers already maxed weapons', () => {
    const allMaxedExceptRailgun: Partial<Record<WeaponId, number>> = {
      pulse: WEAPONS.pulse.maxLevel,
      saw: WEAPONS.saw.maxLevel,
      missile: WEAPONS.missile.maxLevel,
      tesla: WEAPONS.tesla.maxLevel,
      orbital: WEAPONS.orbital.maxLevel,
      railgun: 2,
    };

    for (let i = 0; i < 10; i++) {
      const choices = rollDraftChoices(allMaxedExceptRailgun, {});
      expect(choices).toHaveLength(3);
      const weaponChoices = choices.filter((c) => c.kind === 'weapon');
      expect(weaponChoices).toHaveLength(1);
      expect(weaponChoices[0].weaponId).toBe('railgun');
    }

    const allMaxed: Partial<Record<WeaponId, number>> = {};
    for (const id of WEAPON_IDS) {
      allMaxed[id] = WEAPONS[id].maxLevel;
    }
    const passiveOnly = rollDraftChoices(allMaxed, {});
    expect(passiveOnly).toHaveLength(3);
    expect(passiveOnly.every((c) => c.kind === 'passive')).toBe(true);
    expect(new Set(passiveOnly.map((c) => c.id)).size).toBe(3);
  });

  it('shows evolutionName and evolution badge when a weapon is at maxLevel - 1', () => {
    const levels: Partial<Record<WeaponId, number>> = {
      pulse: WEAPONS.pulse.maxLevel - 1,
      saw: WEAPONS.saw.maxLevel,
      missile: WEAPONS.missile.maxLevel,
      tesla: WEAPONS.tesla.maxLevel,
      orbital: WEAPONS.orbital.maxLevel,
      railgun: WEAPONS.railgun.maxLevel,
    };

    const choices = rollDraftChoices(levels, {});
    const pulseChoice = choices.find((c) => c.weaponId === 'pulse');
    expect(pulseChoice).toBeDefined();
    expect(pulseChoice?.title).toBe(WEAPONS.pulse.evolutionName);
    expect(pulseChoice?.badge).toBe('EVOLVE');
  });
});

describe('ArenaPropsManager', () => {
  it('creates 8 symmetrical pillars outside (900, 900), 8 barrels, and 4 boost pads', () => {
    const { scene } = createMockScene();
    const manager = new ArenaPropsManager(scene);

    const pillars = manager.pillars.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const barrels = manager.barrels.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const boostPads = manager.boostPads.getChildren() as Phaser.Physics.Arcade.Sprite[];

    expect(pillars).toHaveLength(8);
    expect(barrels).toHaveLength(8);
    expect(boostPads).toHaveLength(4);

    for (const pillar of pillars) {
      const distFromCenter = Math.hypot(pillar.x - 900, pillar.y - 900);
      expect(distFromCenter).toBeGreaterThan(200);
      expect(pillar.x).toBeGreaterThan(0);
      expect(pillar.x).toBeLessThan(1800);
      expect(pillar.y).toBeGreaterThan(0);
      expect(pillar.y).toBeLessThan(1800);
    }
  });

  it('applies wave-scaled barrel AoE damage within 165px, shakes camera, plays SFX, and respawns in 25s', () => {
    const { scene, mocks, scheduledCalls } = createMockScene();
    const explosionSpy = vi.spyOn(synthAudio, 'playExplosion').mockImplementation(() => {});
    const manager = new ArenaPropsManager(scene);

    const barrel = (manager.barrels.getChildren() as Phaser.Physics.Arcade.Sprite[])[0];
    const inRange = new Phaser.Physics.Arcade.Sprite(
      scene,
      barrel.x + 120,
      barrel.y,
      'enemy_swarmer'
    );
    const edgeInRange = new Phaser.Physics.Arcade.Sprite(
      scene,
      barrel.x + BARREL_BLAST_RADIUS,
      barrel.y,
      'enemy_swarmer'
    );
    const outOfRange = new Phaser.Physics.Arcade.Sprite(
      scene,
      barrel.x + BARREL_BLAST_RADIUS + 10,
      barrel.y,
      'enemy_swarmer'
    );

    const damaged: Array<{ enemy: Phaser.Physics.Arcade.Sprite; damage: number }> = [];
    const wave = 4;
    expect(computeBarrelDamage(wave)).toBe(90 + wave * 15);

    const triggered = manager.detonateBarrel(
      barrel,
      wave,
      [inRange, edgeInRange, outOfRange],
      (enemy, damage) => {
        damaged.push({ enemy, damage });
      }
    );

    expect(triggered).toBe(true);
    expect(barrel.active).toBe(false);
    expect(barrel.visible).toBe(false);
    expect(damaged).toEqual([
      { enemy: inRange, damage: 150 },
      { enemy: edgeInRange, damage: 150 },
    ]);
    expect(explosionSpy).toHaveBeenCalledTimes(1);
    expect(mocks.cameras.main.shake).toHaveBeenCalledTimes(1);

    expect(scheduledCalls).toHaveLength(1);
    expect(scheduledCalls[0].delay).toBe(BARREL_RESPAWN_MS);

    // Second detonation while inactive should no-op
    expect(manager.detonateBarrel(barrel, wave, [inRange], () => {})).toBe(false);

    // Respawn after 25s
    scheduledCalls[0].callback();
    expect(barrel.active).toBe(true);
    expect(barrel.visible).toBe(true);

    explosionSpy.mockRestore();
  });

  it('spawns pickups with scatter velocity and pulls nearby pickups at 460 px/s', () => {
    const { scene } = createMockScene();
    const manager = new ArenaPropsManager(scene);

    const nearGem = manager.spawnPickup(200, 100, 'xp', 5);
    const farGem = manager.spawnPickup(600, 100, 'shard', 1);

    expect(nearGem).not.toBeNull();
    expect(farGem).not.toBeNull();
    expect(nearGem?.pickupKind).toBe('xp');
    expect(farGem?.pickupKind).toBe('shard');
    expect(Math.hypot(nearGem!.body!.velocity.x, nearGem!.body!.velocity.y)).toBeGreaterThan(0);

    manager.updatePickups(0.1, 100, 100, 150);

    // 100px away at 460 px/s for 0.1s moves 46px closer -> x = 154
    expect(nearGem!.x).toBeCloseTo(154, 4);
    expect(nearGem!.y).toBeCloseTo(100, 4);
    // Out of magnetRadius (500px away > 150px) remains untouched
    expect(farGem!.x).toBe(600);
    expect(farGem!.y).toBe(100);
  });
});

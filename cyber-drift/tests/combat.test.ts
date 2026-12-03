import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class MockSprite {
    x: number;
    y: number;
    rotation = 0;
    depth = 0;
    active = true;
    visible = true;
    scene: unknown;
    body = { velocity: { x: 0, y: 0 }, enable: true };

    constructor(scene: unknown, x: number, y: number) {
      this.scene = scene;
      this.x = x;
      this.y = y;
    }

    setDepth(depth: number) {
      this.depth = depth;
      return this;
    }

    setTint() {
      return this;
    }

    setBlendMode() {
      return this;
    }

    setScale() {
      return this;
    }

    destroy() {}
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

import { WEAPON_IDS, WEAPONS, type WeaponId } from '../src/config/weapons';
import { ENEMY_CONFIGS } from '../src/config/enemies';
import {
  WaveDirector,
  computeRingSpawnPosition,
  getUnlockedEnemyKinds,
} from '../src/systems/WaveDirector';
import { WeaponSystem, calculateDamage } from '../src/systems/WeaponSystem';

function createMockWeaponScene() {
  const graphicsStub = () => ({
    setDepth: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    clear: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  });

  const spriteStub = () => ({
    setDepth: vi.fn().mockReturnThis(),
    setTint: vi.fn().mockReturnThis(),
    setBlendMode: vi.fn().mockReturnThis(),
    setScale: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  });

  return {
    add: {
      graphics: vi.fn(graphicsStub),
      sprite: vi.fn(spriteStub),
    },
    physics: {
      world: { bounds: { x: 0, y: 0, right: 1800, bottom: 1800 } },
      add: {
        group: vi.fn(() => ({
          get: vi.fn(),
          getChildren: vi.fn(() => []),
          clear: vi.fn(),
        })),
      },
    },
  };
}

describe('calculateDamage', () => {
  it('computes non-critical damage scaled by damage multiplier', () => {
    expect(calculateDamage(18, 1, 0.2, 0.5)).toEqual({
      damage: 18,
      isCrit: false,
    });
    expect(calculateDamage(16, 1.5, 0.1, 0.1)).toEqual({
      damage: 24,
      isCrit: false,
    });
    expect(calculateDamage(10, 1, 0, 0)).toEqual({
      damage: 10,
      isCrit: false,
    });
  });

  it('doubles damage and flags isCrit when roll < critChance', () => {
    expect(calculateDamage(20, 1.25, 0.25, 0.1)).toEqual({
      damage: 50,
      isCrit: true,
    });
  });

  it('clamps minimum damage to 1', () => {
    expect(calculateDamage(0, 1, 0, 0.9)).toEqual({
      damage: 1,
      isCrit: false,
    });
  });
});

describe('WEAPONS config', () => {
  const expectedIds: WeaponId[] = [
    'pulse',
    'saw',
    'missile',
    'tesla',
    'orbital',
    'railgun',
  ];

  it('defines all six expected weapons with valid stats and evolution names', () => {
    expect(WEAPON_IDS).toEqual(expectedIds);
    expect(Object.keys(WEAPONS)).toHaveLength(6);

    for (const id of expectedIds) {
      const cfg = WEAPONS[id];
      expect(cfg.id).toBe(id);
      expect(cfg.name.length).toBeGreaterThan(0);
      expect(cfg.description.length).toBeGreaterThan(0);
      expect(cfg.evolutionName.length).toBeGreaterThan(0);
      expect(typeof cfg.color).toBe('number');
      expect(cfg.baseDamage).toBeGreaterThan(0);
      expect(cfg.cooldownMs).toBeGreaterThan(0);
      expect(cfg.maxLevel).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('WeaponSystem state', () => {
  it('starts with pulse level 1 and syncs orbital sprites on upgrade', () => {
    const scene = createMockWeaponScene();
    const ws = new WeaponSystem(scene as never);

    expect(ws.getWeaponLevel('pulse')).toBe(1);
    expect(ws.getWeaponLevel('orbital')).toBe(0);
    expect(ws.orbitalSprites).toHaveLength(0);

    expect(ws.upgradeWeapon('orbital')).toBe(1);
    expect(ws.orbitalSprites).toHaveLength(2); // 1 + level

    expect(ws.upgradeWeapon('orbital')).toBe(2);
    expect(ws.orbitalSprites).toHaveLength(3);

    ws.destroy();
    expect(ws.orbitalSprites).toHaveLength(0);
  });
});

describe('WaveDirector progression & enemy unlocking', () => {
  it('unlocks enemy types progressively from wave 1 to wave 5', () => {
    expect(getUnlockedEnemyKinds(1)).toEqual(['swarmer']);
    expect(getUnlockedEnemyKinds(2)).toEqual(['swarmer', 'charger']);
    expect(getUnlockedEnemyKinds(3)).toEqual(['swarmer', 'charger', 'sniper']);
    expect(getUnlockedEnemyKinds(4)).toEqual([
      'swarmer',
      'charger',
      'sniper',
      'splitter',
    ]);
    expect(getUnlockedEnemyKinds(5)).toEqual([
      'swarmer',
      'charger',
      'sniper',
      'splitter',
      'tank',
    ]);
  });

  it('clamps ring spawn positions within [40, worldSize - 40]', () => {
    const clamped = computeRingSpawnPosition(20, 20, 1800, Math.PI, 500);
    expect(clamped.x).toBe(40);
    expect(clamped.y).toBe(40);

    const clampedMax = computeRingSpawnPosition(1790, 1790, 1800, 0, 500);
    expect(clampedMax.x).toBe(1760);
    expect(clampedMax.y).toBe(1760);
  });

  it('tracks wave enemy counts, boss spawns on multiples of 5, and wave advancement', () => {
    const director = new WaveDirector(() => 0.1);

    expect(director.wave).toBe(1);
    expect(director.isBossWave).toBe(false);
    expect(director.totalEnemiesInWave).toBe(12);

    // Drain wave 1 spawns
    let spawned = 0;
    for (let i = 0; i < 30 && director.enemiesRemainingToSpawn > 0; i++) {
      const batch = director.getSpawnBatch(2, 900, 900, 1800, spawned);
      for (const req of batch) {
        expect(req.kind).toBe('swarmer');
        expect(ENEMY_CONFIGS[req.kind]).toBeDefined();
      }
      spawned += batch.length;
    }

    expect(spawned).toBe(12);
    expect(director.enemiesRemainingToSpawn).toBe(0);
    expect(director.isWaveComplete(1)).toBe(false);
    expect(director.isWaveComplete(0)).toBe(true);

    // Calling getSpawnBatch with 0 active enemies advances to wave 2
    const wave2Batch = director.getSpawnBatch(0.016, 900, 900, 1800, 0);
    expect(director.wave).toBe(2);
    expect(wave2Batch.length).toBeGreaterThan(0);

    // Wave 5 triggers boss wave and spawns boss first
    director.startWave(5);
    expect(director.isBossWave).toBe(true);
    const wave5FirstBatch = director.getSpawnBatch(0.016, 900, 900, 1800, 0);
    expect(wave5FirstBatch[0]?.kind).toBe('boss');
    expect(wave5FirstBatch[0]?.tierMult).toBe(1);
  });
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class MockSprite {
    x: number;
    y: number;
    rotation = 0;
    depth = 0;
    active = true;
    scene: unknown;
    body = { velocity: { x: 0, y: 0 } };

    constructor(scene: unknown, x: number, y: number) {
      this.scene = scene;
      this.x = x;
      this.y = y;
    }

    setDepth(depth: number) {
      this.depth = depth;
      return this;
    }

    setCircle() {
      return this;
    }

    setVelocity(vx: number, vy: number) {
      this.body.velocity.x = vx;
      this.body.velocity.y = vy;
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

import {
  Player,
  computeDashCooldownRatio,
  normalizeDashDirection,
} from '../src/entities/Player';
import { WORLD_SIZE } from '../src/scenes/ArenaScene';
import { clampMoveVector } from '../src/systems/VirtualControls';

function createMockScene() {
  const imageStub = () => ({
    setRotation: () => imageStub(),
    setDepth: () => imageStub(),
    setTint: () => imageStub(),
    setBlendMode: () => imageStub(),
    setAlpha: () => imageStub(),
    setScale: () => imageStub(),
    destroy: () => {},
  });

  return {
    add: {
      existing: vi.fn(),
      image: vi.fn(imageStub),
    },
    physics: {
      add: {
        existing: vi.fn(),
      },
    },
    tweens: {
      add: vi.fn(),
    },
    time: {
      addEvent: vi.fn(),
    },
  };
}

describe('ArenaScene constants', () => {
  it('sets WORLD_SIZE to 1800', () => {
    expect(WORLD_SIZE).toBe(1800);
  });
});

describe('Player dash & movement math', () => {
  it('normalizes non-zero dash directions and falls back to rotation when zero', () => {
    const diagonal = normalizeDashDirection(3, 4, 0);
    expect(diagonal.x).toBeCloseTo(0.6, 5);
    expect(diagonal.y).toBeCloseTo(0.8, 5);

    const fallback = normalizeDashDirection(0, 0, Math.PI / 2);
    expect(fallback.x).toBeCloseTo(0, 5);
    expect(fallback.y).toBeCloseTo(1, 5);
  });

  it('computes clamped dash cooldown ratios between 0 and 1', () => {
    expect(computeDashCooldownRatio(1000, -9999, 1400)).toBe(1);
    expect(computeDashCooldownRatio(1000, 1000, 1400)).toBe(0);
    expect(computeDashCooldownRatio(1700, 1000, 1400)).toBeCloseTo(0.5, 5);
    expect(computeDashCooldownRatio(2400, 1000, 1400)).toBe(1);
    expect(computeDashCooldownRatio(500, 1000, 1400)).toBe(0);
  });

  it('clamps combined movement vectors to magnitude <= 1', () => {
    const subUnit = clampMoveVector(0.5, 0);
    expect(subUnit).toEqual({ x: 0.5, y: 0 });

    const diag = clampMoveVector(1, 1);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 5);
  });

  it('enforces dash cooldown, invulnerability window, and dash expiration on Player', () => {
    const scene = createMockScene();
    const player = new Player(scene as never, 900, 900);

    expect(player.getDashCooldownRatio(0)).toBe(1);
    expect(player.isInvulnerable(0)).toBe(false);

    // Initiate dash at t = 1000 along (1, 1)
    expect(player.tryDash(1000, 1, 1)).toBe(true);
    expect(player.isDashing).toBe(true);
    expect(player.getDashCooldownRatio(1000)).toBe(0);
    expect(player.isInvulnerable(1150)).toBe(true);
    expect(player.isInvulnerable(1239)).toBe(true);
    expect(player.isInvulnerable(1240)).toBe(false);
    expect(
      Math.hypot(player.body!.velocity.x, player.body!.velocity.y)
    ).toBeCloseTo(player.dashSpeed, 4);

    // Reject dash while active or on cooldown
    expect(player.tryDash(1050, 1, 0)).toBe(false);

    // End dash when time >= dashEndTime (1000 + 160 = 1160)
    player.updateMovement(1160, 0.016, 0, 1);
    expect(player.isDashing).toBe(false);
    expect(player.body!.velocity.x).toBeCloseTo(0, 5);
    expect(player.body!.velocity.y).toBeCloseTo(player.moveSpeed, 5);

    // Still on cooldown before 1000 + 1400 = 2400
    expect(player.tryDash(2399, 1, 0)).toBe(false);
    expect(player.getDashCooldownRatio(1700)).toBeCloseTo(0.5, 5);

    // Ready at 2400
    expect(player.getDashCooldownRatio(2400)).toBe(1);
    expect(player.tryDash(2400, 0, 0)).toBe(true);
  });
});

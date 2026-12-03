import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
  },
}));

import { TEXTURE_KEYS } from '../src/scenes/BootScene';

const EXPECTED_KEYS = [
  'player_ship',
  'enemy_swarmer',
  'enemy_charger',
  'enemy_sniper',
  'enemy_splitter',
  'enemy_tank',
  'enemy_boss',
  'bullet_pulse',
  'bullet_saw',
  'bullet_missile',
  'bullet_enemy',
  'prop_barrel',
  'prop_pillar',
  'prop_boostpad',
  'xp_gem',
  'shard_gem',
  'particle_glow',
] as const;

describe('BootScene TEXTURE_KEYS', () => {
  it('defines all 17 expected unique texture keys', () => {
    const keys = Object.keys(TEXTURE_KEYS);
    const values = Object.values(TEXTURE_KEYS);

    expect(keys).toHaveLength(17);
    expect(new Set(values).size).toBe(17);

    for (const expected of EXPECTED_KEYS) {
      expect(TEXTURE_KEYS[expected]).toBe(expected);
    }
  });
});

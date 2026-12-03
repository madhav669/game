export type EnemyKind =
  | 'swarmer'
  | 'charger'
  | 'sniper'
  | 'splitter'
  | 'tank'
  | 'boss';

export type EnemyTextureKey = `enemy_${EnemyKind}`;

export interface EnemyConfig {
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  shardChance: number;
  textureKey: EnemyTextureKey;
  color: number;
}

export const ENEMY_CONFIGS: Record<EnemyKind, EnemyConfig> = {
  swarmer: {
    hp: 18,
    speed: 165,
    damage: 10,
    radius: 12,
    xpValue: 1,
    shardChance: 0.15,
    textureKey: 'enemy_swarmer',
    color: 0xff2a6d,
  },
  charger: {
    hp: 38,
    speed: 120,
    damage: 18,
    radius: 15,
    xpValue: 2,
    shardChance: 0.25,
    textureKey: 'enemy_charger',
    color: 0xff6b00,
  },
  sniper: {
    hp: 28,
    speed: 105,
    damage: 16,
    radius: 14,
    xpValue: 3,
    shardChance: 0.3,
    textureKey: 'enemy_sniper',
    color: 0xb537f2,
  },
  splitter: {
    hp: 46,
    speed: 112,
    damage: 14,
    radius: 16,
    xpValue: 3,
    shardChance: 0.35,
    textureKey: 'enemy_splitter',
    color: 0x00e676,
  },
  tank: {
    hp: 125,
    speed: 74,
    damage: 24,
    radius: 21,
    xpValue: 5,
    shardChance: 0.55,
    textureKey: 'enemy_tank',
    color: 0xffb800,
  },
  boss: {
    hp: 780,
    speed: 92,
    damage: 32,
    radius: 36,
    xpValue: 30,
    shardChance: 1.0,
    textureKey: 'enemy_boss',
    color: 0xff0055,
  },
};

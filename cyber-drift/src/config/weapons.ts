export type WeaponId = 'pulse' | 'saw' | 'missile' | 'tesla' | 'orbital' | 'railgun';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  description: string;
  color: number;
  baseDamage: number;
  cooldownMs: number;
  maxLevel: number;
  evolutionName: string;
}

export const WEAPON_IDS: readonly WeaponId[] = [
  'pulse',
  'saw',
  'missile',
  'tesla',
  'orbital',
  'railgun',
] as const;

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  pulse: {
    id: 'pulse',
    name: 'Pulse Blaster',
    description: 'Fires rapid twin neon plasma bolts toward the nearest threat.',
    color: 0x00f0ff,
    baseDamage: 16,
    cooldownMs: 380,
    maxLevel: 5,
    evolutionName: 'Overdrive Barrage',
  },
  saw: {
    id: 'saw',
    name: 'Ricochet Saw',
    description: 'Launches piercing cyber-sawblades that bounce off arena walls.',
    color: 0x00e676,
    baseDamage: 24,
    cooldownMs: 1450,
    maxLevel: 5,
    evolutionName: 'Phantom Shredder',
  },
  missile: {
    id: 'missile',
    name: 'Homing Missiles',
    description: 'Releases agile heat-seeking micro-missiles that lock onto hostiles.',
    color: 0xff6b00,
    baseDamage: 30,
    cooldownMs: 1150,
    maxLevel: 5,
    evolutionName: 'Swarm Hydra',
  },
  tesla: {
    id: 'tesla',
    name: 'Tesla Arc',
    description: 'Discharges instant high-voltage lightning chaining across enemies.',
    color: 0xb537f2,
    baseDamage: 22,
    cooldownMs: 920,
    maxLevel: 5,
    evolutionName: 'Storm Sovereign',
  },
  orbital: {
    id: 'orbital',
    name: 'Orbital Blades',
    description: 'Surrounds your ship with spinning plasma rotors that slice on contact.',
    color: 0xffb800,
    baseDamage: 18,
    cooldownMs: 320,
    maxLevel: 5,
    evolutionName: 'Solar Vortex',
  },
  railgun: {
    id: 'railgun',
    name: 'Railgun Lance',
    description: 'Fires a devastating hyper-velocity beam piercing entire enemy lines.',
    color: 0xff2a6d,
    baseDamage: 68,
    cooldownMs: 2200,
    maxLevel: 5,
    evolutionName: 'Singularity Lance',
  },
};

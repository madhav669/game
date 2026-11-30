/**
 * RemoteConfigService - Handles Firebase Remote Config
 * Centralized configuration management for ad IDs, feature flags, and game balances
 * Safe __DEV__ fallbacks when Firebase isn't linked via prebuild
 */

// Feature flags - defaults for development
export const FeatureFlags = {
  // Monetization
  showAds: __DEV__, // true in dev, will be overridden by RemoteConfig in production
  enableRewardedAds: __DEV__,
  enableInterstitialAds: __DEV__,

  // Gameplay balance
  enableOverdrive: true,
  enableEMP: true,
  enableShardMagnet: true,

  // UI/tuning
  fpsMode: 'adaptive' as const, // 'adaptive' | '60fps'
} as const;

// Game balance config - defaults for development
export const GameBalances = {
  // Enemy scaling
  enemyHpBase: 30,
  enemySpeedBase: 80,
  enemyHpPerWave: 0.08,
  enemySpeedPerWave: 0.015,

  // Player turrets
  turretDamage: 10,
  turretFireRate: 3, // shots per second
  turretRange: 9999,

  // Shards
  shardValue: 1,
  shardMagnetRadius: 120,
  shardLifeMs: 8000,

  // Core
  coreBaseHp: 100,
  coreBaseShield: 0,
  coreRegenRate: 1,

  // Overdrive
  overdriveDuration: 10, // seconds
  overdriveCooldown: 30, // seconds
  overdriveMultiplier: 2,

  // EMP
  empRadius: 200,
  empCooldown: 45, // seconds
} as const;

type RemoteConfigModule = typeof import('@react-native-firebase/remote-config');

interface RemoteConfigClient {
  mod: RemoteConfigModule;
  instance: ReturnType<RemoteConfigModule['getRemoteConfig']>;
}

function getRemoteConfigClient(): RemoteConfigClient | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-firebase/remote-config') as RemoteConfigModule;
    if (!mod || typeof mod.getRemoteConfig !== 'function') {
      return null;
    }
    return { mod, instance: mod.getRemoteConfig() };
  } catch {
    return null;
  }
}

/**
 * Initialize RemoteConfig - applies defaults and fetches remote params in production.
 */
export function initializeRemoteConfig(): void {
  if (__DEV__) {
    console.log('[RemoteConfig] Using development defaults (Firebase not linked)');
    return;
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return;
    client.instance.defaultConfig = {
      ...FeatureFlags,
      ...GameBalances,
    };
    client.mod.fetchAndActivate(client.instance).catch(() => {});
  } catch {
    // Safe no-op when Firebase Remote Config isn't linked
  }
}

/**
 * Check if a feature flag is enabled.
 */
export function isFeatureEnabled(flag: keyof typeof FeatureFlags): boolean {
  const fallback = Boolean(FeatureFlags[flag]);
  if (__DEV__) {
    return fallback;
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return fallback;
    const val = client.mod.getValue(client.instance, flag);
    return val.getSource() === 'static' ? fallback : val.asBoolean();
  } catch {
    return fallback;
  }
}

/**
 * Get a game balance value.
 */
export function getBalance(key: keyof typeof GameBalances): number {
  const fallback = GameBalances[key];
  if (__DEV__) {
    return fallback;
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return fallback;
    const val = client.mod.getValue(client.instance, key);
    return val.getSource() === 'static' ? fallback : val.asNumber();
  } catch {
    return fallback;
  }
}

/**
 * Get a string config value from Remote Config.
 */
export function getString(key: string): string {
  if (__DEV__) {
    return '';
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return '';
    const val = client.mod.getValue(client.instance, key);
    return val.getSource() === 'static' ? '' : val.asString();
  } catch {
    return '';
  }
}

/**
 * Fetch and activate Remote Config.
 */
export async function fetchAndActivate(): Promise<boolean> {
  if (__DEV__) {
    return true;
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return false;
    return await client.mod.fetchAndActivate(client.instance);
  } catch {
    return false;
  }
}

/**
 * Force reload of Remote Config parameters.
 */
export function reload(): void {
  if (__DEV__) {
    return;
  }

  try {
    const client = getRemoteConfigClient();
    if (!client) return;
    client.mod.fetchAndActivate(client.instance).catch(() => {});
  } catch {
    // Safe no-op
  }
}
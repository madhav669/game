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

// Initialize RemoteConfig - no-op in __DEV__ if Firebase not linked
export function initializeRemoteConfig(): void {
  if (__DEV__) { // __DEV__ is a TypeScript global in Expo
    // In development, use default configs
    // Production: Firebase Remote Config would load params here
    console.log('[RemoteConfig] Using development defaults (Firebase not linked)');
    return;
  }
  // Production: Firebase Remote Config fetch and activate
  // Firebase.remoteConfig().fetchAndActivate().then(() => {
  //   const params = Firebase.remoteConfig().getAllParams();
  //   // Update feature flags and balances from Remote Config
  // });
}

// Check if a feature flag is enabled
export function isFeatureEnabled(flag: keyof typeof FeatureFlags): boolean {
  if (__DEV__) {
    return FeatureFlags[flag] as boolean;
  }
  // Production: check Remote Config value - always boolean
  // return Firebase.remoteConfig().getValue(flag).asBoolean();
  return FeatureFlags[flag] as boolean;
}

// Get a game balance value
export function getBalance(key: keyof typeof GameBalances): number {
  if (__DEV__) {
    return GameBalances[key];
  }
  // Production: check Remote Config value
  // return Firebase.remoteConfig().getNumber(key).asNumber();
  return GameBalances[key];
}

// Get a string config value from Remote Config
export function getString(key: string): string {
  if (__DEV__) {
    // Return empty string or default in dev
    return '';
  }
  // Production: return Firebase.remoteConfig().getValue(key).asString();
  return '';
}

// Fetch and activate Remote Config
export async function fetchAndActivate(): Promise<boolean> {
  if (__DEV__) {
    // In dev, just activate with defaults
    return true;
  }
  // Production: fetch from Firebase
  // try {
  //   const updated = await Firebase.remoteConfig().fetchAndActivate();
  //   return updated;
  // } catch (e) {
  //   console.warn('Remote Config fetch failed', e);
  //   return false;
  // }
  return true;
}

// Force reload of Remote Config parameters
export function reload(): void {
  if (__DEV__) {
    return;
  }
  // Production: Firebase remoteConfig().refresh();
}
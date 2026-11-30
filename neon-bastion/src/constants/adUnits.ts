/**
 * Ad Units - Centralized ad unit configuration
 * Defaults to Google's official Android test IDs for development
 * Production IDs should be set via RemoteConfig or environment variables
 */

export const AdUnits = {
  // Rewarded ad unit IDs - test IDs default, production via RemoteConfig
  rewarded: {
    android: 'ca-app-pub-3940256099942544/5224354917', // Google test ID
    ios: 'ca-app-pub-3940256099942544/1712989789',     // Google test ID
  },
  // Interstitial ad unit IDs - test IDs default, production via RemoteConfig
  interstitial: {
    android: 'ca-app-pub-3940256099942544/1033173712', // Google test ID
    ios: 'ca-app-pub-3940256099942544/4411468110',     // Google test ID
  },
  // Banner ad unit IDs - test IDs default, production via RemoteConfig
  banner: {
    android: 'ca-app-pub-3940256099942544/6300978111', // Google test ID
    ios: 'ca-app-pub-3940256099942544/2934491711',     // Google test ID
  },
} as const;

// Type-safe ad unit keys
export type AdUnitKey = 'rewarded' | 'interstitial' | 'banner';
export type AdUnitPlatform = 'android' | 'ios';

// Static env lookups so Expo Metro inlines EXPO_PUBLIC_* variables at build time
const ENV_AD_UNITS: Record<AdUnitKey, Record<AdUnitPlatform, string | undefined>> = {
  rewarded: {
    android: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID,
    ios: process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS,
  },
  interstitial: {
    android: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID,
    ios: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_IOS,
  },
  banner: {
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID,
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS,
  },
};

/**
 * Returns the Google test ID in __DEV__, or production EXPO_PUBLIC_ADMOB_* override when set.
 */
export function getAdUnit(key: AdUnitKey, platform: AdUnitPlatform): string {
  const defaultUnit = AdUnits[key][platform];
  if (__DEV__) {
    return defaultUnit;
  }
  const prodUnit = ENV_AD_UNITS[key][platform];
  return prodUnit && prodUnit.trim().length > 0 ? prodUnit.trim() : defaultUnit;
}
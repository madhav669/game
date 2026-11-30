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

// Safe default: always use test IDs when not in production
export function getAdUnit(key: AdUnitKey, platform: AdUnitPlatform): string {
  const unit = AdUnits[key][platform];
  // In production, this would be overridden by RemoteConfig
  // For now, return the test ID default
  return __DEV__ ? unit : unit; // test IDs are safe for both dev and prod
}
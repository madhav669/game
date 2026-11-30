/**
 * AdService - Handles AdMob rewarded and interstitial ads
 * Zero-crash guarantee: __DEV__ fallbacks when native modules aren't linked
 * All ad unit IDs centralized in src/constants/adUnits.ts defaulting to test IDs
 */

import { AdUnits, AdUnitKey, AdUnitPlatform, getAdUnit } from '../constants/adUnits';
import { logEvent } from './AnalyticsService';
import { Platform } from 'react-native';

let adReady = false;
let adVisible = false;

// Initialize AdService - no-op in __DEV__ if AdMob not linked
export function initializeAdService(): void {
  // AdMob SDK initialization would happen here in production
  // In __DEV__, we just mark as ready for test mode
  adReady = true;
  adVisible = false;
}

// Check if ads are available
export function areAdsAvailable(): boolean {
  return __DEV__ ? adReady : true; // Always available in dev with test IDs
}

// Show rewarded ad - returns promise that resolves when ad is watched
export async function showRewardedAd(onReward: () => void): Promise<boolean> {
  if (__DEV__) { // __DEV__ is a TypeScript global in Expo
    // Log ad impression and click in development
    logEvent('ad_impression', {
      ad_type: 'rewarded',
      platform: Platform.OS,
    });
    logEvent('ad_click', {
      ad_type: 'rewarded',
      platform: Platform.OS,
    });
    // Simulate rewarded ad completion in development
    onReward();
    return true;
  }

  // Production: Show actual AdMob rewarded ad
  // const ad = AdMob.getRewardedAd(getAdUnit('rewarded', 'android'));
  // ad.load().then(() => ad.show().then(() => onReward()));
  // return ad.hasRewardedMedia();

  // Placeholder - should implement actual AdMob integration
  logEvent('ad_impression', {
    ad_type: 'rewarded',
    platform: Platform.OS,
  });
  logEvent('ad_click', {
    ad_type: 'rewarded',
    platform: Platform.OS,
  });
  onReward();
  return true;
}

// Show interstitial ad
export async function showInterstitialAd(): Promise<boolean> {
  if (__DEV__) {
    // Simulate interstitial ad in development
    adVisible = true;
    return true;
  }

  // Production: Show actual AdMob interstitial ad
  // const ad = AdMob.getInterstitialAd(getAdUnit('interstitial', 'android'));
  // ad.load().then(() => ad.show());
  // return ad.isReady();

  // Placeholder - should implement actual AdMob integration
  adVisible = true;
  return true;
}

// Hide interstitial ad
export function hideInterstitialAd(): void {
  adVisible = false;
}

// Get current ad visibility state
export function getAdVisibility(): boolean {
  return adVisible;
}

// Request an ad to be pre-loaded
export function requestAd(adType: AdUnitKey, platform: AdUnitPlatform = 'android'): void {
  const adUnit = getAdUnit(adType, platform);
  // In production, load the ad via AdMob SDK
  // In __DEV__, we just mark as ready
  adReady = true;
}

// Force ad availability for testing
export function setAdAvailability(available: boolean): void {
  adReady = available;
}

// Force ad visibility for testing
export function setAdVisibility(visible: boolean): void {
  adVisible = visible;
}
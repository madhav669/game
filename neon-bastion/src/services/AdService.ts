/**
 * AdService - Handles AdMob rewarded and interstitial ads + UMP consent
 * Zero-crash guarantee: dynamic require + try/catch fallbacks when native modules aren't linked
 * All ad unit IDs centralized in src/constants/adUnits.ts defaulting to Google test IDs
 */

import { Platform } from 'react-native';
import type * as GoogleMobileAds from 'react-native-google-mobile-ads';
import { AdUnitKey, AdUnitPlatform, getAdUnit } from '../constants/adUnits';
import { logEvent } from './AnalyticsService';
import { useMetaStore } from '../store/useMetaStore';

type GoogleMobileAdsModule = typeof GoogleMobileAds;

const INTERSTITIAL_COOLDOWN_MS = 180_000;

let adReady = false;
let adVisible = false;
let lastInterstitialShownAt = 0;
let consentInitPromise: Promise<void> | null = null;
let rewardedAdInstance: GoogleMobileAds.RewardedAd | null = null;
let interstitialAdInstance: GoogleMobileAds.InterstitialAd | null = null;
let rewardedLoadUnsub: (() => void) | null = null;
let interstitialLoadUnsub: (() => void) | null = null;

function getPlatform(): AdUnitPlatform {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

function getMobileAdsSdk(): GoogleMobileAdsModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-google-mobile-ads') as GoogleMobileAdsModule;
    if (!mod || typeof mod.MobileAds !== 'function') {
      return null;
    }
    return mod;
  } catch {
    return null;
  }
}

function preloadRewardedAd(): void {
  const sdk = getMobileAdsSdk();
  if (!sdk) return;

  try {
    rewardedLoadUnsub?.();
    rewardedLoadUnsub = null;

    const adUnitId = getAdUnit('rewarded', getPlatform());
    const ad = sdk.RewardedAd.createForAdRequest(adUnitId);
    const unsubError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => {
      // Keep instance null-safe; next show/request will retry preload
    });
    rewardedLoadUnsub = () => {
      unsubError();
    };
    rewardedAdInstance = ad;
    ad.load();
  } catch {
    rewardedAdInstance = null;
  }
}

function preloadInterstitialAd(): void {
  const sdk = getMobileAdsSdk();
  if (!sdk) return;

  try {
    interstitialLoadUnsub?.();
    interstitialLoadUnsub = null;

    const adUnitId = getAdUnit('interstitial', getPlatform());
    const ad = sdk.InterstitialAd.createForAdRequest(adUnitId);
    const unsubError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => {
      // Keep instance null-safe; next show/request will retry preload
    });
    interstitialLoadUnsub = () => {
      unsubError();
    };
    interstitialAdInstance = ad;
    ad.load();
  } catch {
    interstitialAdInstance = null;
  }
}

/**
 * Runs UMP consent flow, initializes Google Mobile Ads SDK, and preloads ads.
 * Safe no-op when native modules are unavailable.
 */
export async function requestConsentAndInitialize(): Promise<void> {
  if (consentInitPromise) {
    return consentInitPromise;
  }

  consentInitPromise = (async () => {
    const sdk = getMobileAdsSdk();
    if (!sdk) {
      adReady = __DEV__;
      return;
    }

    try {
      const consentInfo = await sdk.AdsConsent.requestInfoUpdate();
      logEvent('consent_updated', {
        phase: 'info_update',
        status: consentInfo.status,
      });
    } catch {
      // UMP may be unavailable in dev/unlinked builds
    }

    try {
      const formInfo = await sdk.AdsConsent.loadAndShowConsentFormIfRequired();
      logEvent('consent_updated', {
        phase: 'form_if_required',
        status: formInfo.status,
      });
    } catch {
      // Safe fallback when consent form is unavailable
    }

    try {
      await sdk.MobileAds().initialize();
    } catch {
      // MobileAds init can fail on unlinked/Expo Go builds
    }

    adReady = true;
    preloadRewardedAd();
    preloadInterstitialAd();
  })();

  try {
    await consentInitPromise;
  } finally {
    consentInitPromise = null;
  }
}

/**
 * Presents the UMP privacy options form from Settings when required.
 */
export async function showPrivacyOptionsForm(): Promise<boolean> {
  const sdk = getMobileAdsSdk();
  if (!sdk) return false;

  try {
    const info = await sdk.AdsConsent.showPrivacyOptionsForm();
    logEvent('consent_updated', {
      phase: 'privacy_options',
      status: info.status,
      privacy_options: info.privacyOptionsRequirementStatus,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Initialize AdService non-blockingly at app startup.
 */
export function initializeAdService(): void {
  adVisible = false;
  if (__DEV__) {
    adReady = true;
  }
  void requestConsentAndInitialize();
}

/**
 * Check if ads are available.
 */
export function areAdsAvailable(): boolean {
  return __DEV__ ? adReady : Boolean(rewardedAdInstance?.loaded || interstitialAdInstance?.loaded || adReady);
}

/**
 * Show rewarded ad - bypasses immediately if player owns No Ads entitlement.
 * Resolves true if reward was earned (or bypassed), false otherwise.
 */
export async function showRewardedAd(onReward: () => void): Promise<boolean> {
  const { entitlements } = useMetaStore.getState();
  if (entitlements.noAds) {
    logEvent('ad_watched', {
      ad_type: 'rewarded',
      reason: 'bypassed_no_ads',
      platform: Platform.OS,
    });
    onReward();
    return true;
  }

  const sdk = getMobileAdsSdk();
  const ad = rewardedAdInstance;

  if (sdk && ad && ad.loaded) {
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let earned = false;
      const unsubs: (() => void)[] = [];

      const cleanup = () => {
        for (const unsub of unsubs) {
          try {
            unsub();
          } catch {
            // ignore
          }
        }
        adVisible = false;
      };

      const finish = (result: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        preloadRewardedAd();
        resolve(result);
      };

      try {
        unsubs.push(
          ad.addAdEventListener(sdk.RewardedAdEventType.EARNED_REWARD, () => {
            earned = true;
            logEvent('ad_watched', { ad_type: 'rewarded', platform: Platform.OS });
            onReward();
          }),
          ad.addAdEventListener(sdk.AdEventType.IMPRESSION, () => {
            logEvent('ad_impression', { ad_type: 'rewarded', platform: Platform.OS });
          }),
          ad.addAdEventListener(sdk.AdEventType.CLICKED, () => {
            logEvent('ad_click', { ad_type: 'rewarded', platform: Platform.OS });
          }),
          ad.addAdEventListener(sdk.AdEventType.CLOSED, () => finish(earned)),
          ad.addAdEventListener(sdk.AdEventType.ERROR, () => finish(earned))
        );

        adVisible = true;
        ad.show().catch(() => finish(false));
      } catch {
        finish(false);
      }
    });
  }

  preloadRewardedAd();

  if (__DEV__) {
    logEvent('ad_impression', { ad_type: 'rewarded', mode: 'dev_fallback', platform: Platform.OS });
    logEvent('ad_click', { ad_type: 'rewarded', mode: 'dev_fallback', platform: Platform.OS });
    logEvent('ad_watched', { ad_type: 'rewarded', mode: 'dev_fallback', platform: Platform.OS });
    onReward();
    return true;
  }

  return false;
}

/**
 * Show interstitial ad - skipped for No Ads / 2x Shards owners or within 180s cooldown.
 */
export async function showInterstitialAd(): Promise<boolean> {
  const { entitlements } = useMetaStore.getState();
  if (entitlements.noAds || entitlements.coin2x) {
    logEvent('ad_skipped', {
      ad_type: 'interstitial',
      reason: entitlements.noAds ? 'no_ads' : 'coin_2x',
      platform: Platform.OS,
    });
    return false;
  }

  if (lastInterstitialShownAt > 0 && Date.now() - lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS) {
    logEvent('ad_skipped', {
      ad_type: 'interstitial',
      reason: 'cooldown',
      platform: Platform.OS,
    });
    return false;
  }

  const sdk = getMobileAdsSdk();
  const ad = interstitialAdInstance;

  if (sdk && ad && ad.loaded) {
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const unsubs: (() => void)[] = [];

      const cleanup = () => {
        for (const unsub of unsubs) {
          try {
            unsub();
          } catch {
            // ignore
          }
        }
        adVisible = false;
      };

      const finish = (result: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        preloadInterstitialAd();
        resolve(result);
      };

      try {
        unsubs.push(
          ad.addAdEventListener(sdk.AdEventType.IMPRESSION, () => {
            logEvent('ad_impression', { ad_type: 'interstitial', platform: Platform.OS });
          }),
          ad.addAdEventListener(sdk.AdEventType.CLICKED, () => {
            logEvent('ad_click', { ad_type: 'interstitial', platform: Platform.OS });
          }),
          ad.addAdEventListener(sdk.AdEventType.CLOSED, () => finish(true)),
          ad.addAdEventListener(sdk.AdEventType.ERROR, () => finish(false))
        );

        lastInterstitialShownAt = Date.now();
        adVisible = true;
        ad.show().catch(() => finish(false));
      } catch {
        finish(false);
      }
    });
  }

  preloadInterstitialAd();

  if (__DEV__) {
    lastInterstitialShownAt = Date.now();
    logEvent('ad_impression', { ad_type: 'interstitial', mode: 'dev_fallback', platform: Platform.OS });
    return true;
  }

  return false;
}

/**
 * Hide interstitial ad visibility flag.
 */
export function hideInterstitialAd(): void {
  adVisible = false;
}

/**
 * Get current ad visibility state.
 */
export function getAdVisibility(): boolean {
  return adVisible;
}

/**
 * Request an ad to be pre-loaded.
 */
export function requestAd(adType: AdUnitKey, _platform: AdUnitPlatform = getPlatform()): void {
  if (adType === 'rewarded') {
    preloadRewardedAd();
  } else if (adType === 'interstitial') {
    preloadInterstitialAd();
  }
  if (__DEV__) {
    adReady = true;
  }
}

/**
 * Force ad availability for testing.
 */
export function setAdAvailability(available: boolean): void {
  adReady = available;
}

/**
 * Force ad visibility for testing.
 */
export function setAdVisibility(visible: boolean): void {
  adVisible = visible;
}
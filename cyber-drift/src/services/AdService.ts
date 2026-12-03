/// <reference types="vite/client" />
import { saveStore } from '../state/SaveStore';

export const DEFAULT_ADMOB_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';
export const DEFAULT_ADMOB_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';

export interface AdMobPlugin {
  initialize?: (options?: Record<string, unknown>) => Promise<void>;
  prepareRewardVideoAd?: (options: { adId: string }) => Promise<unknown>;
  showRewardVideoAd?: () => Promise<unknown>;
  prepareInterstitial?: (options: { adId: string }) => Promise<unknown>;
  showInterstitial?: () => Promise<unknown>;
}

interface CapacitorWindow {
  Capacitor?: {
    Plugins?: {
      AdMob?: AdMobPlugin;
    };
  };
}

function getAdMobPlugin(): AdMobPlugin | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as CapacitorWindow).Capacitor?.Plugins?.AdMob;
}

/**
 * Unified rewarded & interstitial ad service backed by Capacitor AdMob on Android
 * with a clean web/dev fallback and instant 1-tap rewards when `noAds` is owned.
 */
export class AdService {
  readonly rewardedAdId: string;
  readonly interstitialAdId: string;
  private initialized = false;
  private isShowingAd = false;

  constructor(
    rewardedAdId =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMOB_REWARDED_ID) ||
      DEFAULT_ADMOB_REWARDED_ID,
    interstitialAdId =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ADMOB_INTERSTITIAL_ID) ||
      DEFAULT_ADMOB_INTERSTITIAL_ID
  ) {
    this.rewardedAdId = rewardedAdId;
    this.interstitialAdId = interstitialAdId;
  }

  private async ensureInitialized(plugin: AdMobPlugin): Promise<void> {
    if (this.initialized) {
      return;
    }
    if (typeof plugin.initialize === 'function') {
      await plugin.initialize({
        initializeForTesting:
          this.rewardedAdId === DEFAULT_ADMOB_REWARDED_ID ||
          this.interstitialAdId === DEFAULT_ADMOB_INTERSTITIAL_ID,
      });
    }
    this.initialized = true;
  }

  /**
   * Shows a rewarded ad and invokes `onReward` when earned.
   * If `noAds` entitlement is active, `onReward` is granted immediately in 1 tap.
   */
  async showRewardedAd(onReward: () => void): Promise<boolean> {
    if (saveStore.getState().entitlements.noAds) {
      onReward();
      return true;
    }

    if (this.isShowingAd) {
      return false;
    }

    const plugin = getAdMobPlugin();
    if (!plugin || typeof plugin.prepareRewardVideoAd !== 'function' || typeof plugin.showRewardVideoAd !== 'function') {
      // Web / dev fallback grants the reward directly for rapid playtesting.
      onReward();
      return true;
    }

    this.isShowingAd = true;
    try {
      await this.ensureInitialized(plugin);
      await plugin.prepareRewardVideoAd({ adId: this.rewardedAdId });
      const result = await plugin.showRewardVideoAd();
      if (
        result &&
        typeof result === 'object' &&
        'rewarded' in result &&
        (result as { rewarded?: boolean }).rewarded === false
      ) {
        return false;
      }
      onReward();
      return true;
    } catch {
      return false;
    } finally {
      this.isShowingAd = false;
    }
  }

  /**
   * Displays an interstitial ad if native AdMob is present and `noAds` is not owned.
   */
  async showInterstitial(): Promise<boolean> {
    if (saveStore.getState().entitlements.noAds) {
      return false;
    }

    if (this.isShowingAd) {
      return false;
    }

    const plugin = getAdMobPlugin();
    if (!plugin || typeof plugin.prepareInterstitial !== 'function' || typeof plugin.showInterstitial !== 'function') {
      return false;
    }

    this.isShowingAd = true;
    try {
      await this.ensureInitialized(plugin);
      await plugin.prepareInterstitial({ adId: this.interstitialAdId });
      await plugin.showInterstitial();
      return true;
    } catch {
      return false;
    } finally {
      this.isShowingAd = false;
    }
  }
}

export const adService = new AdService();

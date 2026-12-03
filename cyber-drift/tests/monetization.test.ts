import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AdService,
  DEFAULT_ADMOB_INTERSTITIAL_ID,
  DEFAULT_ADMOB_REWARDED_ID,
  adService,
} from '../src/services/AdService';
import { BillingService, billingService } from '../src/services/BillingService';
import { saveStore } from '../src/state/SaveStore';

function setMockCapacitorPlugins(plugins: Record<string, unknown> | undefined): void {
  if (!plugins) {
    delete (globalThis as Record<string, unknown>).window;
    return;
  }
  (globalThis as Record<string, unknown>).window = {
    Capacitor: {
      Plugins: plugins,
    },
  };
}

describe('AdService', () => {
  beforeEach(() => {
    saveStore.resetSave();
    setMockCapacitorPlugins(undefined);
  });

  afterEach(() => {
    setMockCapacitorPlugins(undefined);
    vi.restoreAllMocks();
  });

  it('uses Google official test AdMob unit IDs by default', () => {
    const service = new AdService();
    expect(service.rewardedAdId).toBe(DEFAULT_ADMOB_REWARDED_ID);
    expect(service.interstitialAdId).toBe(DEFAULT_ADMOB_INTERSTITIAL_ID);
    expect(DEFAULT_ADMOB_REWARDED_ID).toBe('ca-app-pub-3940256099942544/5224354917');
    expect(DEFAULT_ADMOB_INTERSTITIAL_ID).toBe('ca-app-pub-3940256099942544/1033173712');
  });

  it('shows native rewarded ad when noAds is false and grants reward after completion', async () => {
    const initialize = vi.fn().mockResolvedValue(undefined);
    const prepareRewardVideoAd = vi.fn().mockResolvedValue(undefined);
    const showRewardVideoAd = vi.fn().mockResolvedValue({ type: 'gems', amount: 1 });
    setMockCapacitorPlugins({
      AdMob: {
        initialize,
        prepareRewardVideoAd,
        showRewardVideoAd,
      },
    });

    const onReward = vi.fn();
    const result = await adService.showRewardedAd(onReward);

    expect(result).toBe(true);
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(prepareRewardVideoAd).toHaveBeenCalledWith({
      adId: DEFAULT_ADMOB_REWARDED_ID,
    });
    expect(showRewardVideoAd).toHaveBeenCalledTimes(1);
    expect(onReward).toHaveBeenCalledTimes(1);
  });

  it('bypasses rewarded ad and grants onReward immediately in 1 tap when noAds is true', async () => {
    const prepareRewardVideoAd = vi.fn().mockResolvedValue(undefined);
    const showRewardVideoAd = vi.fn().mockResolvedValue(undefined);
    setMockCapacitorPlugins({
      AdMob: {
        prepareRewardVideoAd,
        showRewardVideoAd,
      },
    });

    saveStore.setEntitlement('noAds', true);
    const onReward = vi.fn();
    const promise = adService.showRewardedAd(onReward);

    // Granted immediately before any async ad call
    expect(onReward).toHaveBeenCalledTimes(1);
    expect(await promise).toBe(true);
    expect(prepareRewardVideoAd).not.toHaveBeenCalled();
    expect(showRewardVideoAd).not.toHaveBeenCalled();
  });

  it('skips interstitial ads when noAds is true and displays them when noAds is false', async () => {
    const prepareInterstitial = vi.fn().mockResolvedValue(undefined);
    const showInterstitial = vi.fn().mockResolvedValue(undefined);
    setMockCapacitorPlugins({
      AdMob: {
        prepareInterstitial,
        showInterstitial,
      },
    });

    const service = new AdService();
    expect(await service.showInterstitial()).toBe(true);
    expect(prepareInterstitial).toHaveBeenCalledWith({
      adId: DEFAULT_ADMOB_INTERSTITIAL_ID,
    });
    expect(showInterstitial).toHaveBeenCalledTimes(1);

    saveStore.setEntitlement('noAds', true);
    expect(await service.showInterstitial()).toBe(false);
    expect(prepareInterstitial).toHaveBeenCalledTimes(1);
    expect(showInterstitial).toHaveBeenCalledTimes(1);
  });
});

describe('BillingService', () => {
  beforeEach(() => {
    saveStore.resetSave();
    setMockCapacitorPlugins(undefined);
  });

  afterEach(() => {
    setMockCapacitorPlugins(undefined);
    vi.restoreAllMocks();
  });

  it('exposes the 5 expected catalog SKUs with titles and prices', () => {
    const catalog = BillingService.getCatalog();
    expect(catalog).toHaveLength(5);
    expect(catalog.map((p) => [p.sku, p.title, p.price])).toEqual([
      ['cyber_no_ads', 'NO ADS LIFETIME', '$4.99'],
      ['cyber_starter_pack', 'STARTER INTERCEPTOR', '$2.99'],
      ['cyber_coin_2x', '2× PERMANENT SHARDS', '$9.99'],
      ['cyber_gems_100', '100 GEMS', '$0.99'],
      ['cyber_gems_600', '600 GEMS', '$4.99'],
    ]);
  });

  it('grants noAds, coin2x, gems, and shards in saveStore on purchaseProduct', async () => {
    const startState = saveStore.getState();
    expect(startState.entitlements).toEqual({ noAds: false, coin2x: false });
    expect(startState.gems).toBe(50);
    expect(startState.shards).toBe(100);

    expect(await billingService.purchaseProduct('cyber_no_ads')).toBe(true);
    expect(saveStore.getState().entitlements.noAds).toBe(true);
    expect(billingService.isOwned('cyber_no_ads')).toBe(true);

    expect(await billingService.purchaseProduct('cyber_coin_2x')).toBe(true);
    expect(saveStore.getState().entitlements.coin2x).toBe(true);
    expect(billingService.isOwned('cyber_coin_2x')).toBe(true);

    expect(await billingService.purchaseProduct('cyber_starter_pack')).toBe(true);
    expect(saveStore.getState().gems).toBe(350);
    expect(saveStore.getState().shards).toBe(1600);

    expect(await billingService.purchaseProduct('cyber_gems_100')).toBe(true);
    expect(saveStore.getState().gems).toBe(450);

    expect(await billingService.purchaseProduct('cyber_gems_600')).toBe(true);
    expect(saveStore.getState().gems).toBe(1050);

    expect(await billingService.purchaseProduct('unknown_sku')).toBe(false);
  });

  it('integrates with native PlayBilling bridge for purchaseProduct and restorePurchases', async () => {
    const purchaseProduct = vi
      .fn()
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true });
    const restorePurchases = vi
      .fn()
      .mockResolvedValue({ purchases: [{ sku: 'cyber_no_ads' }, { sku: 'cyber_coin_2x' }] });

    setMockCapacitorPlugins({
      PlayBilling: {
        purchaseProduct,
        restorePurchases,
      },
    });

    // Cancelled / failed native purchase does not grant rewards
    expect(await billingService.purchaseProduct('cyber_gems_100')).toBe(false);
    expect(saveStore.getState().gems).toBe(50);

    // Approved native purchase grants rewards
    expect(await billingService.purchaseProduct('cyber_gems_100')).toBe(true);
    expect(saveStore.getState().gems).toBe(150);

    // Restore purchases restores non-consumable entitlements
    const restored = await billingService.restorePurchases();
    expect(restored).toEqual(['cyber_no_ads', 'cyber_coin_2x']);
    expect(saveStore.getState().entitlements).toEqual({
      noAds: true,
      coin2x: true,
    });
  });

  it('exchanges 50 gems for 800 shards when affordable', () => {
    // Default save starts with 50 gems and 100 shards
    expect(billingService.exchangeGemsForShards(50, 800)).toBe(true);
    expect(saveStore.getState().gems).toBe(0);
    expect(saveStore.getState().shards).toBe(900);

    // Insufficient gems rejects cleanly
    expect(billingService.exchangeGemsForShards(50, 800)).toBe(false);
    expect(saveStore.getState().gems).toBe(0);
    expect(saveStore.getState().shards).toBe(900);
  });
});

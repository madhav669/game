/**
 * BillingService - Google Play Billing / App Store IAP via react-native-iap
 * Zero-crash guarantee: safely loads react-native-iap via try/catch require
 * so dev/Expo Go/unlinked builds never crash while production supports real IAP.
 */

import { ModuleItem, useMetaStore } from '../store/useMetaStore';
import { logEvent, logPurchase } from './AnalyticsService';

export type IAPProductSku =
  | 'neon_no_ads'
  | 'neon_starter_pack'
  | 'neon_coin_2x'
  | 'neon_vip_pass'
  | 'neon_gems_100'
  | 'neon_gems_600'
  | 'neon_gems_1500';

export type IAPProductType = 'consumable' | 'non_consumable';

export interface IAPProduct {
  sku: IAPProductSku;
  title: string;
  description: string;
  localizedPrice: string;
  priceAmount: number;
  type: IAPProductType;
}

interface StoreProduct {
  productId?: string;
  sku?: string;
  title?: string;
  localizedPrice?: string;
  price?: string;
}

interface StorePurchase {
  productId?: string;
  transactionReceipt?: string;
  purchaseToken?: string;
}

interface ReactNativeIapModule {
  initConnection: () => Promise<boolean>;
  endConnection?: () => Promise<void>;
  getProducts: (opts: { skus: string[] }) => Promise<StoreProduct[]>;
  requestPurchase: (opts: { sku?: string; skus?: string[] }) => Promise<StorePurchase | StorePurchase[] | void>;
  finishTransaction: (opts: { purchase: StorePurchase; isConsumable?: boolean }) => Promise<unknown>;
  getAvailablePurchases: () => Promise<StorePurchase[]>;
}

export const PRODUCT_CATALOG: IAPProduct[] = [
  {
    sku: 'neon_no_ads',
    title: 'NO ADS LIFETIME',
    description: 'Removes all forced ads and grants instant ad-reward bypasses forever.',
    localizedPrice: '$4.99',
    priceAmount: 4.99,
    type: 'non_consumable',
  },
  {
    sku: 'neon_starter_pack',
    title: 'BASTION STARTER BUNDLE',
    description: '300 Gems, 1,500 Shards, and 1 guaranteed Epic Module.',
    localizedPrice: '$2.99',
    priceAmount: 2.99,
    type: 'non_consumable',
  },
  {
    sku: 'neon_coin_2x',
    title: '2× PERMANENT SHARDS',
    description: 'Permanently doubles all Shards earned and removes interstitial ads.',
    localizedPrice: '$9.99',
    priceAmount: 9.99,
    type: 'non_consumable',
  },
  {
    sku: 'neon_vip_pass',
    title: 'OVERCLOCK VIP (30D)',
    description: '30-day VIP overdrive perks + 150 Bonus Gems.',
    localizedPrice: '$4.99',
    priceAmount: 4.99,
    type: 'consumable',
  },
  {
    sku: 'neon_gems_100',
    title: '100 GEMS',
    description: 'Handful of Bastion Gems for modules and research rushes.',
    localizedPrice: '$0.99',
    priceAmount: 0.99,
    type: 'consumable',
  },
  {
    sku: 'neon_gems_600',
    title: '600 GEMS',
    description: 'Value crate of 600 Bastion Gems (+20% bonus).',
    localizedPrice: '$4.99',
    priceAmount: 4.99,
    type: 'consumable',
  },
  {
    sku: 'neon_gems_1500',
    title: '1,500 GEMS',
    description: 'Mega vault of 1,500 Bastion Gems (+50% bonus).',
    localizedPrice: '$9.99',
    priceAmount: 9.99,
    type: 'consumable',
  },
];

let billingConnected = false;
let resolvedCatalog: IAPProduct[] = PRODUCT_CATALOG.map((p) => ({ ...p }));

function loadIapModule(): ReactNativeIapModule | null {
  try {
    // @ts-ignore react-native-iap may not be installed/linked in dev or Expo Go
    const mod = require('react-native-iap') as ReactNativeIapModule;
    if (!mod || typeof mod.initConnection !== 'function') {
      return null;
    }
    return mod;
  } catch {
    return null;
  }
}

function createStarterEpicModule(): ModuleItem {
  return {
    id: `mod_starter_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: 'Plasma Barrel',
    slot: 'cannon',
    rarity: 'epic',
    level: 1,
    statKey: 'damageMult',
    statValue: 0.3,
  };
}

const REWARD_HANDLERS: Record<IAPProductSku, (isRestore: boolean) => string> = {
  neon_no_ads: () => {
    useMetaStore.getState().grantEntitlement('noAds');
    return 'No Ads Lifetime activated!';
  },
  neon_coin_2x: () => {
    useMetaStore.getState().grantEntitlement('coin2x');
    return '2× Permanent Shards activated!';
  },
  neon_starter_pack: (isRestore) => {
    const store = useMetaStore.getState();
    const alreadyHasStarter = store.modulesInventory.some((m) => m.id.startsWith('mod_starter_'));
    if (isRestore && alreadyHasStarter) {
      return 'Starter Bundle already unlocked.';
    }
    store.addGems(300);
    store.addShards(1500);
    const starterModule = createStarterEpicModule();
    useMetaStore.setState((state) => ({
      modulesInventory: [...state.modulesInventory, starterModule],
    }));
    return 'Starter Bundle unlocked: +300 Gems, +1,500 Shards, and Epic Plasma Barrel!';
  },
  neon_vip_pass: () => {
    const store = useMetaStore.getState();
    store.grantEntitlement('vip30d');
    store.addGems(150);
    return 'Overclock VIP (30D) activated + 150 Gems!';
  },
  neon_gems_100: () => {
    useMetaStore.getState().addGems(100);
    return '100 Gems added!';
  },
  neon_gems_600: () => {
    useMetaStore.getState().addGems(600);
    return '600 Gems added!';
  },
  neon_gems_1500: () => {
    useMetaStore.getState().addGems(1500);
    return '1,500 Gems added!';
  },
};

function findCatalogProduct(sku: string): IAPProduct | undefined {
  return resolvedCatalog.find((p) => p.sku === sku);
}

/**
 * Initializes store billing connection and fetches localized product pricing if available.
 */
export async function initializeBilling(): Promise<boolean> {
  const iap = loadIapModule();
  if (!iap) {
    billingConnected = false;
    return false;
  }

  try {
    const connected = await iap.initConnection();
    billingConnected = Boolean(connected);

    if (billingConnected && typeof iap.getProducts === 'function') {
      const skus = PRODUCT_CATALOG.map((p) => p.sku);
      const storeProducts = await iap.getProducts({ skus });
      if (Array.isArray(storeProducts) && storeProducts.length > 0) {
        resolvedCatalog = PRODUCT_CATALOG.map((base) => {
          const match = storeProducts.find((sp) => (sp.productId ?? sp.sku) === base.sku);
          if (!match) return { ...base };
          const parsedPrice = match.price ? Number.parseFloat(match.price) : NaN;
          return {
            ...base,
            localizedPrice: match.localizedPrice || base.localizedPrice,
            priceAmount: Number.isFinite(parsedPrice) ? parsedPrice : base.priceAmount,
          };
        });
      }
    }
    return billingConnected;
  } catch {
    billingConnected = false;
    return false;
  }
}

/**
 * Returns the product catalog with localized store prices when fetched.
 */
export function getCatalog(): IAPProduct[] {
  return resolvedCatalog.map((p) => ({ ...p }));
}

/**
 * Executes an IAP purchase (Play Billing / StoreKit when linked, or __DEV__ test fallback).
 */
export async function purchaseProduct(
  sku: IAPProductSku | string
): Promise<{ success: boolean; message: string }> {
  const product = findCatalogProduct(sku);
  if (!product) {
    return { success: false, message: `Unknown product: ${sku}` };
  }

  logEvent('iap_initiated', {
    sku: product.sku,
    price: product.priceAmount,
    type: product.type,
  });

  const iap = loadIapModule();
  if (iap && !billingConnected) {
    await initializeBilling();
  }

  if (iap && billingConnected) {
    try {
      const result = await iap.requestPurchase({
        sku: product.sku,
        skus: [product.sku],
      });
      const purchase = Array.isArray(result) ? result[0] : result;
      if (purchase) {
        await iap.finishTransaction({
          purchase,
          isConsumable: product.type === 'consumable',
        });
      }

      const message = REWARD_HANDLERS[product.sku](false);
      logPurchase(product.priceAmount, 'USD', [product.sku]);
      logEvent('iap_completed', {
        sku: product.sku,
        price: product.priceAmount,
        mode: 'store',
      });
      return { success: true, message };
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'E_USER_CANCELLED') {
        return { success: false, message: 'Purchase cancelled.' };
      }
      return { success: false, message: 'Purchase failed. Please try again.' };
    }
  }

  if (__DEV__) {
    const message = REWARD_HANDLERS[product.sku](false);
    logPurchase(product.priceAmount, 'USD', [product.sku]);
    logEvent('iap_completed', {
      sku: product.sku,
      price: product.priceAmount,
      mode: 'dev_fallback',
    });
    return { success: true, message };
  }

  return { success: false, message: 'Store billing is currently unavailable.' };
}

/**
 * Restores previously purchased non-consumable entitlements from the store.
 */
export async function restorePurchases(): Promise<{ restored: number; message: string }> {
  const iap = loadIapModule();
  if (iap && !billingConnected) {
    await initializeBilling();
  }

  if (!iap || !billingConnected) {
    return {
      restored: 0,
      message: __DEV__
        ? 'Dev mode: local entitlements are already active.'
        : 'Store billing unavailable for restore.',
    };
  }

  try {
    const purchases = await iap.getAvailablePurchases();
    let restored = 0;

    for (const purchase of purchases) {
      const sku = purchase.productId;
      if (!sku) continue;
      const product = findCatalogProduct(sku);
      if (!product || product.type !== 'non_consumable') continue;

      REWARD_HANDLERS[product.sku](true);
      restored += 1;
    }

    return {
      restored,
      message:
        restored > 0
          ? `Restored ${restored} purchase${restored > 1 ? 's' : ''}.`
          : 'No previous non-consumable purchases found.',
    };
  } catch {
    return { restored: 0, message: 'Failed to restore purchases.' };
  }
}

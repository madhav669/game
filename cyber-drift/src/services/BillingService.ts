import { saveStore, type SaveData } from '../state/SaveStore';

export type BillingSku =
  | 'cyber_no_ads'
  | 'cyber_starter_pack'
  | 'cyber_coin_2x'
  | 'cyber_gems_100'
  | 'cyber_gems_600';

export interface BillingProduct {
  sku: BillingSku;
  title: string;
  price: string;
  description: string;
  type: 'non_consumable' | 'consumable';
  accentColor: number;
  grants: {
    noAds?: boolean;
    coin2x?: boolean;
    gems?: number;
    shards?: number;
  };
}

export interface PlayBillingPlugin {
  purchaseProduct?: (options: { sku: string }) => Promise<{ success?: boolean } | boolean | void>;
  purchase?: (options: { sku: string }) => Promise<{ success?: boolean } | boolean | void>;
  restorePurchases?: () => Promise<
    | Array<string | { sku?: string; productId?: string }>
    | { purchases?: Array<string | { sku?: string; productId?: string }> }
    | void
  >;
}

interface CapacitorWindow {
  Capacitor?: {
    Plugins?: {
      PlayBilling?: PlayBillingPlugin;
    };
  };
}

const BILLING_CATALOG: readonly BillingProduct[] = [
  {
    sku: 'cyber_no_ads',
    title: 'NO ADS LIFETIME',
    price: '$4.99',
    description: 'Removes forced ads + 1-tap ad rewards',
    type: 'non_consumable',
    accentColor: 0x00f0ff,
    grants: { noAds: true },
  },
  {
    sku: 'cyber_starter_pack',
    title: 'STARTER INTERCEPTOR',
    price: '$2.99',
    description: '+300 Gems, +1,500 Shards',
    type: 'consumable',
    accentColor: 0x00e676,
    grants: { gems: 300, shards: 1500 },
  },
  {
    sku: 'cyber_coin_2x',
    title: '2× PERMANENT SHARDS',
    price: '$9.99',
    description: 'Permanently doubles Shards earned',
    type: 'non_consumable',
    accentColor: 0xffb800,
    grants: { coin2x: true },
  },
  {
    sku: 'cyber_gems_100',
    title: '100 GEMS',
    price: '$0.99',
    description: 'Instant +100 Gems pack',
    type: 'consumable',
    accentColor: 0xb537f2,
    grants: { gems: 100 },
  },
  {
    sku: 'cyber_gems_600',
    title: '600 GEMS',
    price: '$4.99',
    description: 'Best value +600 Gems pack',
    type: 'consumable',
    accentColor: 0xff2a6d,
    grants: { gems: 600 },
  },
] as const;

function getPlayBillingPlugin(): PlayBillingPlugin | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return (window as unknown as CapacitorWindow).Capacitor?.Plugins?.PlayBilling;
}

function findCatalogProduct(sku: string): BillingProduct | undefined {
  return BILLING_CATALOG.find((item) => item.sku === sku);
}

function isPurchaseApproved(
  result: { success?: boolean } | boolean | void
): boolean {
  if (result === false) {
    return false;
  }
  if (result && typeof result === 'object' && result.success === false) {
    return false;
  }
  return true;
}

/**
 * Store catalog and in-app purchase service backed by Capacitor PlayBilling
 * on Android with a clean web/sandbox fallback into `saveStore`.
 */
export class BillingService {
  static getCatalog(): readonly BillingProduct[] {
    return BILLING_CATALOG;
  }

  getCatalog(): readonly BillingProduct[] {
    return BILLING_CATALOG;
  }

  /**
   * Returns true if a non-consumable SKU is already owned in `saveStore`.
   */
  isOwned(sku: BillingSku, state: SaveData = saveStore.getState()): boolean {
    if (sku === 'cyber_no_ads') {
      return state.entitlements.noAds;
    }
    if (sku === 'cyber_coin_2x') {
      return state.entitlements.coin2x;
    }
    return false;
  }

  private applyProductRewards(product: BillingProduct): void {
    const { grants } = product;
    if (grants.noAds) {
      saveStore.setEntitlement('noAds', true);
    }
    if (grants.coin2x) {
      saveStore.setEntitlement('coin2x', true);
    }
    if (grants.gems && grants.gems > 0) {
      saveStore.addGems(grants.gems);
    }
    if (grants.shards && grants.shards > 0) {
      saveStore.addShards(grants.shards);
    }
  }

  /**
   * Purchases a catalog SKU via native Play Billing or sandbox fallback.
   */
  async purchaseProduct(sku: string): Promise<boolean> {
    const product = findCatalogProduct(sku);
    if (!product) {
      return false;
    }

    if (product.type === 'non_consumable' && this.isOwned(product.sku)) {
      return false;
    }

    const plugin = getPlayBillingPlugin();
    const purchaseFn = plugin?.purchaseProduct ?? plugin?.purchase;
    if (typeof purchaseFn === 'function') {
      try {
        const result = await purchaseFn.call(plugin, { sku: product.sku });
        if (!isPurchaseApproved(result)) {
          return false;
        }
      } catch {
        return false;
      }
    }

    this.applyProductRewards(product);
    return true;
  }

  /**
   * Restores non-consumable entitlements from Play Billing or current save state.
   */
  async restorePurchases(): Promise<BillingSku[]> {
    const restored: BillingSku[] = [];
    const plugin = getPlayBillingPlugin();

    if (plugin && typeof plugin.restorePurchases === 'function') {
      try {
        const response = await plugin.restorePurchases();
        const entries = Array.isArray(response)
          ? response
          : response && Array.isArray(response.purchases)
            ? response.purchases
            : [];

        for (const entry of entries) {
          const sku = typeof entry === 'string' ? entry : entry.sku ?? entry.productId;
          const product = sku ? findCatalogProduct(sku) : undefined;
          if (!product || product.type !== 'non_consumable') {
            continue;
          }
          if (product.grants.noAds) {
            saveStore.setEntitlement('noAds', true);
          }
          if (product.grants.coin2x) {
            saveStore.setEntitlement('coin2x', true);
          }
          if (!restored.includes(product.sku)) {
            restored.push(product.sku);
          }
        }
        return restored;
      } catch {
        return [];
      }
    }

    const state = saveStore.getState();
    if (state.entitlements.noAds) {
      restored.push('cyber_no_ads');
    }
    if (state.entitlements.coin2x) {
      restored.push('cyber_coin_2x');
    }
    return restored;
  }

  /**
   * Exchanges `gemCost` gems for `shardGain` shards in `saveStore`.
   */
  exchangeGemsForShards(gemCost = 50, shardGain = 800): boolean {
    if (gemCost <= 0 || shardGain <= 0) {
      return false;
    }
    const state = saveStore.getState();
    if (state.gems < gemCost) {
      return false;
    }

    const storeInternal = saveStore as unknown as {
      spendGems?: (n: number) => boolean;
      commit?: (next: SaveData) => void;
    };

    if (typeof storeInternal.spendGems === 'function') {
      if (!storeInternal.spendGems(gemCost)) {
        return false;
      }
      saveStore.addShards(shardGain);
      return true;
    }

    if (typeof storeInternal.commit === 'function') {
      storeInternal.commit({
        ...state,
        gems: state.gems - gemCost,
        shards: state.shards + shardGain,
      });
      return true;
    }

    return false;
  }
}

export const billingService = new BillingService();

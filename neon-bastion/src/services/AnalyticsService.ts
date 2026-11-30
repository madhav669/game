/**
 * AnalyticsService - Handles Firebase Analytics and Crashlytics
 * Zero-crash guarantee: __DEV__ console-log fallbacks when Firebase isn't linked
 * Safe no-op when native modules aren't available
 */

export type AnalyticsEvent =
  | 'ad_impression'
  | 'ad_click'
  | 'force_update_shown'
  | 'force_update_clicked'
  | 'shop_purchase'
  | 'shop_view'
  | 'revive_shown'
  | 'revive_watched'
  | 'core_hp_damage'
  | 'wave_clear'
  | 'game_start'
  | 'wave_complete'
  | 'game_over'
  | 'ad_watched'
  | 'ad_skipped'
  | 'overdrive_activate'
  | 'emp_used'
  | 'buff_picked_up'
  | 'level_up'
  | 'daily_quest_claimed'
  | 'module_pulled'
  | 'tier_unlocked'
  | 'iap_initiated'
  | 'iap_completed'
  | 'consent_updated';

export type AnalyticsProperty = string | number;

type FirebaseAnalyticsModule = typeof import('@react-native-firebase/analytics');

interface AnalyticsClient {
  mod: FirebaseAnalyticsModule;
  instance: ReturnType<FirebaseAnalyticsModule['getAnalytics']>;
}

function getAnalyticsClient(): AnalyticsClient | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('@react-native-firebase/analytics') as FirebaseAnalyticsModule;
    if (!mod || typeof mod.getAnalytics !== 'function') {
      return null;
    }
    return { mod, instance: mod.getAnalytics() };
  } catch {
    return null;
  }
}

function runSafely(fn: (client: AnalyticsClient) => unknown): void {
  try {
    const client = getAnalyticsClient();
    if (!client) return;
    Promise.resolve(fn(client)).catch(() => {});
  } catch {
    // Safe no-op when Firebase native module isn't linked or configured
  }
}

/**
 * Send an analytics event.
 */
export function logEvent(name: AnalyticsEvent, properties?: Record<string, AnalyticsProperty>): void {
  if (__DEV__) {
    const props = properties ? Object.entries(properties).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Analytics] ${name}${props ? ` [${props}]` : ''}`);
    return;
  }

  runSafely(({ mod, instance }) => {
    mod.logEvent(instance, name as string, properties);
  });
}

/**
 * Log a screen view.
 */
export function logScreenView(screenName: string, properties?: Record<string, AnalyticsProperty>): void {
  if (__DEV__) {
    const props = properties ? Object.entries(properties).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Analytics Screen] ${screenName}${props ? ` [${props}]` : ''}`);
    return;
  }

  runSafely(({ mod, instance }) =>
    mod.logScreenView(instance, {
      screen_name: screenName,
      ...(properties ?? {}),
    })
  );
}

/**
 * Log error to Crashlytics (safe console fallback when unlinked).
 */
export function logError(error: Error, customMessage?: string): void {
  if (__DEV__) {
    console.error(`[Crashlytics] ${customMessage || error.message}`, error);
    return;
  }

  runSafely(({ mod, instance }) => {
    mod.logEvent(instance, 'exception', {
      description: customMessage ? `${customMessage}: ${error.message}` : error.message,
      fatal: false,
    });
  });
}

/**
 * Set user property (e.g., player level, difficulty).
 */
export function setUserProperty(key: string, value: AnalyticsProperty): void {
  if (__DEV__) {
    console.log(`[Analytics User Property] ${key}: ${value}`);
    return;
  }

  runSafely(({ mod, instance }) => mod.setUserProperty(instance, key, String(value)));
}

/**
 * Set user ID (for identifying returning players).
 */
export function setUserId(id: string): void {
  if (__DEV__) {
    console.log(`[Analytics User ID] ${id}`);
    return;
  }

  runSafely(({ mod, instance }) => mod.setUserId(instance, id));
}

/**
 * Log purchase/transaction.
 */
export function logPurchase(amount: number, currency: string = 'USD', items?: string[]): void {
  if (__DEV__) {
    console.log(`[Analytics Purchase] ${amount}${currency}${items ? `, items: ${items.join(', ')}` : ''}`);
    return;
  }

  runSafely(({ mod, instance }) =>
    mod.logPurchase(instance, {
      value: amount,
      currency,
      items: items?.map((id) => ({ item_id: id, item_name: id })),
    })
  );
}
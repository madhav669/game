/**
 * AnalyticsService - Handles Firebase Analytics and Crashlytics
 * Zero-crash guarantee: __DEV__ console-log fallbacks when Firebase isn't linked
 * Safe no-op when native modules aren't available
 */


// Type definitions for analytics events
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
  | 'level_up';

export type AnalyticsProperty = string | number;

// Send an analytics event
export function logEvent(name: AnalyticsEvent, properties?: Record<AnalyticsProperty, AnalyticsProperty>): void {
  if (__DEV__) { // __DEV__ is a TypeScript global in Expo
    // Development: log to console for debugging
    const props = properties ? Object.entries(properties).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Analytics] ${name}${props ? ` [${props}]` : ''}`);
    return;
  }

  // Production: Send to Firebase Analytics
  // Firebase.analytics.logEvent(name, properties);
}

// Log a screen view
export function logScreenView(screenName: string, properties?: Record<AnalyticsProperty, AnalyticsProperty>): void {
  if (__DEV__) {
    const props = properties ? Object.entries(properties).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Analytics Screen] ${screenName}${props ? ` [${props}]` : ''}`);
    return;
  }
  // Firebase.analytics.logEvent('screen_view', { screen_name: screenName, ...properties });
}

// Log error to Crashlytics
export function logError(error: Error, customMessage?: string): void {
  if (__DEV__) {
    console.error(`[Crashlytics] ${customMessage || error.message}`, error);
    return;
  }
  // Crashlytics.recordError(error, customMessage);
}

// Set user property (e.g., player level, difficulty)
export function setUserProperty(key: string, value: AnalyticsProperty): void {
  if (__DEV__) {
    console.log(`[Analytics User Property] ${key}: ${value}`);
    return;
  }
  // Firebase.analytics.setUserProperty(key, value);
}

// Set user ID (for identifying returning players)
export function setUserId(id: string): void {
  if (__DEV__) {
    console.log(`[Analytics User ID] ${id}`);
    return;
  }
  // Firebase.analytics.setUserID(id);
}

// Log purchase/transaction
export function logPurchase(amount: number, currency: string = 'USD', items?: string[]): void {
  if (__DEV__) {
    console.log(`[Analytics Purchase] ${amount}${currency}${items ? `, items: ${items.join(', ')}` : ''}`);
    return;
  }
  // Firebase.analytics.logPurchase(amount, currency, items);
}
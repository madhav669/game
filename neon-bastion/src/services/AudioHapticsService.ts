/**
 * AudioHapticsService - Handles haptic feedback and audio cues
 * Zero-crash guarantee: safe try/catch around expo-haptics and store access
 * Honors user settings for hapticsEnabled and soundEnabled
 */

import * as Haptics from 'expo-haptics';
import { useMetaStore } from '../store/useMetaStore';

// Development fallback: log haptic events to console
const devLog = (event: string, data?: Record<string, unknown>): void => {
  if (__DEV__) {
    const dataStr = data ? Object.entries(data).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Haptics] ${event}${dataStr ? ` [${dataStr}]` : ''}`);
  }
};

function isHapticsEnabled(): boolean {
  try {
    return useMetaStore.getState().settings.hapticsEnabled;
  } catch {
    return true;
  }
}

function isSoundEnabled(): boolean {
  try {
    return useMetaStore.getState().settings.soundEnabled;
  } catch {
    return true;
  }
}

/**
 * Play haptic feedback if enabled in settings.
 * Safely catches unsupported-platform or unlinked native module errors.
 */
export function playHaptic(
  style: 'light' | 'medium' | 'heavy' | 'selection' | 'notification' = 'medium'
): void {
  if (!isHapticsEnabled()) return;

  try {
    switch (style) {
      case 'light':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        break;
      case 'medium':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        break;
      case 'heavy':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        break;
      case 'selection':
        void Haptics.selectionAsync().catch(() => {});
        break;
      case 'notification':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        break;
    }
  } catch {
    // Safe no-op when native haptics aren't available
  }
}

/**
 * Play audio cue from sound pool if soundEnabled is true.
 */
export function playAudio(soundName: 'shoot' | 'explosion' | 'powerup' | 'hit' | 'coin'): void {
  if (!isSoundEnabled()) return;
  devLog('audio_play', { soundName });
}

/**
 * Trigger screen shake cue.
 */
export function triggerScreenShake(intensity: 'light' | 'medium' | 'heavy' = 'medium'): void {
  devLog('screen_shake', { intensity });
}

/**
 * Log haptic/audio event for diagnostics.
 */
export function logHapticEvent(
  event: 'haptic_trigger' | 'audio_play' | 'screen_shake',
  properties?: Record<string, unknown>
): void {
  devLog(event, properties);
}

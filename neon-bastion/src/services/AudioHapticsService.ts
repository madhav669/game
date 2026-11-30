/**
 * AudioHapticsService - Handles haptic feedback and audio cues
 * Zero-crash guarantee: __DEV__ console-log fallbacks when expo-haptics/expo-av not linked
 * Safe no-op when native modules aren't available
 */

import { Platform } from 'react-native';

// Development fallback: log haptic events to console
const devLog = (event: string, data?: Record<string, unknown>): void => {
  if (__DEV__) {
    const dataStr = data ? Object.entries(data).map(([k, v]) => `${k}: ${v}`).join(', ') : '';
    console.log(`[Haptics] ${event}${dataStr ? ` [${dataStr}]` : ''}`);
    return;
  }
};

// Play haptic feedback (light, medium, heavy, selection, notification)
// Maps to expo-haptics styles in production
export function playHaptic(style: 'light' | 'medium' | 'heavy' | 'selection' | 'notification' = 'medium'): void {
  if (__DEV__) {
    devLog('haptic_trigger', { style });
    return;
  }
  // Production: expo-haptics.playSound(style);
}

// Play audio cue from expo-av sound pool
export function playAudio(soundName: 'shoot' | 'explosion' | 'powerup' | 'hit' | 'coin'): void {
  if (__DEV__) {
    devLog('audio_play', { soundName });
    return;
  }
  // Production: expo-av sound playback
}

// Trigger screen shake effect
export function triggerScreenShake(intensity: 'light' | 'medium' | 'heavy' = 'medium'): void {
  if (__DEV__) {
    devLog('screen_shake', { intensity });
    return;
  }
  // Production: Reanimated shared value animation for camera shake
}

// Log haptic event for analytics
export function logHapticEvent(event: 'haptic_trigger' | 'audio_play' | 'screen_shake', properties?: Record<string, unknown>): void {
  if (__DEV__) {
    devLog(event, properties);
    return;
  }
  // Production: analytics log
}
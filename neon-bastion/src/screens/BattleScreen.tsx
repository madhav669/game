/**
 * BattleScreen - Main gameplay screen
 * Fullscreen Skia canvas + HUD overlay + Skill buttons + Ad Boost
 */

import React, { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, TouchableOpacity, AppState } from 'react-native';
import { useSharedValue, useAnimatedStyle, withTiming, runOnJS, withSpring } from 'react-native-reanimated';
import { Canvas } from '@shopify/react-native-skia';
import { PanGestureHandler, GestureHandlerRootView } from 'react-native-gesture-handler';
import type { PanGestureHandlerGestureEvent } from 'react-native-gesture-handler';
import { GameLoop, GameState } from '../engine/GameLoop';
import { entityPool } from '../engine/EntityPool';
import { Renderer } from '../engine/Renderer';
import { useCoreHitScreenShake, useParticleExplosion } from '../components/Particles';
import { Colors, Typography, Spacing, BorderRadius, Shadow, Layout, ZIndex } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { OfflineModal } from './OfflineModal';
import { logEvent } from '../services/AnalyticsService';
import { playHaptic, logHapticEvent } from '../services/AudioHapticsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// HUD Component
const HUD = React.memo(function HUD({
  wave,
  maxWave,
  shards,
  coreHp,
  coreMaxHp,
  shieldHp,
  shieldMaxHp,
  overdriveActive,
  overdriveCooldown,
  overdriveReady,
  onOverdrivePress,
  onPausePress,
  testID = 'hud',
}: {
  wave: number;
  maxWave: number;
  shards: number;
  coreHp: number;
  coreMaxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  overdriveActive: boolean;
  overdriveCooldown: number;
  overdriveReady: boolean;
  onOverdrivePress: () => void;
  onPausePress: () => void;
  testID?: string;
}) {
  const hpRatio = coreMaxHp > 0 ? coreHp / coreMaxHp : 0;
  const shieldRatio = shieldMaxHp > 0 ? shieldHp / shieldMaxHp : 0;
  const overdriveRatio = overdriveReady ? 1 : 1 - overdriveCooldown / 180;

  return (
    <View style={styles.hudContainer} testID={testID} pointerEvents="box-none">
      {/* Top HUD Zone */}
      <View style={styles.topHUD} pointerEvents="box-none">
        {/* Wave Progress */}
        <View style={styles.waveContainer} testID="hud-wave">
          <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant }]} testID="hud-wave-label">
            WAVE
          </Text>
          <Text style={[Typography.hudCounterLg, { color: Colors.primary }]} testID="hud-wave-number">
            {wave}
          </Text>
          {/* Progress bar */}
          <View style={styles.progressTrack} testID="hud-wave-progress-track">
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(wave / Math.max(maxWave, 1), 1) * 100}%` },
                { backgroundColor: Colors.primary },
              ]}
              testID="hud-wave-progress-fill"
            />
          </View>
        </View>

        {/* Shards */}
        <View style={styles.shardsContainer} testID="hud-shards">
          <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant }]} testID="hud-shards-label">
            SHARDS
          </Text>
          <View style={styles.shardsValueRow}>
            <Text style={[Typography.hudCounterMd, { color: Colors.tertiary }]} testID="hud-shards-value">
              {shards.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Pause Button */}
        <TouchableOpacity
          style={styles.pauseButton}
          onPress={onPausePress}
          activeOpacity={0.7}
          testID="hud-pause-button"
          accessibilityLabel="Pause game"
        >
          <Text style={{ ...Typography.hudCounterMd, color: Colors.onSurface }}>⏸</Text>
        </TouchableOpacity>
      </View>

      {/* Core HP/Shield indicators (side) */}
      <View style={styles.sideIndicators} pointerEvents="box-none">
        {/* Shield indicator */}
        {shieldMaxHp > 0 && (
          <View style={styles.indicatorContainer} testID="hud-shield-indicator">
            <View style={styles.indicatorTrack}>
              <View
                style={[
                  styles.indicatorFill,
                  { height: `${shieldRatio * 100}%` },
                  { backgroundColor: Colors.primary },
                ]}
                testID="hud-shield-fill"
              />
            </View>
            <Text style={[Typography.labelSm, { color: Colors.primary }]} testID="hud-shield-icon">🛡</Text>
          </View>
        )}

        {/* HP indicator */}
        <View style={styles.indicatorContainer} testID="hud-hp-indicator">
          <View style={styles.indicatorTrack}>
            <View
              style={[
                styles.indicatorFill,
                { height: `${hpRatio * 100}%` },
                { backgroundColor: hpRatio > 0.3 ? Colors.emeraldGreen : Colors.secondary },
              ]}
              testID="hud-hp-fill"
            />
          </View>
          <Text style={[Typography.labelSm, { color: hpRatio > 0.3 ? Colors.emeraldGreen : Colors.secondary }]} testID="hud-hp-icon">❤</Text>
        </View>

        {/* Overdrive indicator */}
        <TouchableOpacity
          style={[
            styles.overdriveButton,
            overdriveActive && styles.overdriveActive,
            overdriveReady && !overdriveActive && styles.overdriveReady,
          ]}
          onPress={onOverdrivePress}
          disabled={!overdriveReady && !overdriveActive}
          activeOpacity={0.8}
          testID="hud-overdrive-button"
          accessibilityLabel={overdriveActive ? "Overdrive active" : overdriveReady ? "Activate Overdrive" : `Overdrive cooldown: ${Math.ceil(overdriveCooldown)}s`}
        >
          <View style={styles.overdriveRing}>
            <View
              style={[
                styles.overdriveProgress,
                { transform: [{ rotate: `${overdriveRatio * 360 - 90}deg` }] },
              ]}
              testID="hud-overdrive-progress"
            />
          </View>
          <Text
            style={[
              Typography.labelSm,
              { color: overdriveActive ? Colors.tertiary : overdriveReady ? Colors.primary : Colors.outline },
            ]}
            testID="hud-overdrive-text"
          >
            {overdriveActive ? '⚡' : overdriveReady ? '⚡' : ''}
          </Text>
          {!overdriveActive && !overdriveReady && (
            <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant, position: 'absolute' }]} testID="hud-overdrive-cd">
              {Math.ceil(overdriveCooldown)}s
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
});

// Bottom Action Dock
const ActionDock = React.memo(function ActionDock({
  onAdBoostPress,
  adBoostAvailable,
  testID = 'action-dock',
}: {
  onAdBoostPress: () => void;
  adBoostAvailable: boolean;
  testID?: string;
}) {
  return (
    <View style={styles.actionDock} testID={testID} pointerEvents="box-none">
      {/* Ad Boost Button */}
      <TouchableOpacity
        style={[
          styles.adBoostButton,
          adBoostAvailable ? styles.adBoostAvailable : styles.adBoostUnavailable,
        ]}
        onPress={onAdBoostPress}
        disabled={!adBoostAvailable}
        activeOpacity={0.8}
        testID="action-ad-boost"
        accessibilityLabel={adBoostAvailable ? "Watch ad for rewards" : "Ad boost unavailable"}
      >
        <View style={styles.adBoostIcon}>
          <Text style={{ fontSize: 24 }}>🎬</Text>
        </View>
        <View style={styles.adBoostTextContainer}>
          <Text style={[Typography.labelSm, { color: adBoostAvailable ? Colors.tertiary : Colors.outline }]} testID="action-ad-boost-label">
            AD BOOST
          </Text>
          <Text style={[Typography.bodySm, { color: adBoostAvailable ? Colors.tertiaryContainer : Colors.outlineVariant }]} testID="action-ad-boost-reward">
            +50% Shards ×3 Waves
          </Text>
        </View>
        {adBoostAvailable && (
          <View style={styles.adBoostGlow} testID="action-ad-boost-glow" />
        )}
      </TouchableOpacity>
    </View>
  );
});

// Touch Controller for aim
const TouchController = React.memo(function TouchController({
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  testID = 'touch-controller',
}: {
  onTouchStart: (x: number, y: number) => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchEnd: () => void;
  testID?: string;
}) {
  const isTracking = useRef(false);

  const handleGesture = (event: { nativeEvent: { x: number; y: number } }) => {
    const { x, y } = event.nativeEvent;

    if (!isTracking.current) {
      isTracking.current = true;
      runOnJS(onTouchStart)(x, y);
    } else {
      runOnJS(onTouchMove)(x, y);
    }
  };

  const handleGestureEnd = () => {
    if (isTracking.current) {
      isTracking.current = false;
      runOnJS(onTouchEnd)();
    }
  };

  return (
    <PanGestureHandler
      onGestureEvent={handleGesture}
      onHandlerStateChange={handleGestureEnd}
      testID={testID}
    >
      <View style={styles.touchArea} accessible={false} />
    </PanGestureHandler>
  );
});

// Main BattleScreen
export const BattleScreen = React.memo(function BattleScreen({
  gameLoop,
  onPause,
  onGameOver,
  onBuffSelect,
  onAdBoost,
  adBoostAvailable,
  testID = 'battle-screen',
}: {
  gameLoop: GameLoop;
  onPause: () => void;
  onGameOver: (wave: number, shards: number) => void;
  onBuffSelect: (wave: number) => void;
  onAdBoost: () => void;
  adBoostAvailable: boolean;
  testID?: string;
}) {
  const canvasRef = useRef<ReturnType<typeof Canvas>>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimestampRef = useRef<number>(0);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [isFirstMount, setIsFirstMount] = useState(true);

  // Meta store actions for persistence
  const { addShards, setHighestWave, updateLastActiveAt, addCrate, crates } = useMetaStore();

  // Shared values for UI
  const waveRef = useSharedValue(1);
  const shardsRef = useSharedValue(0);
  const coreHpRef = useSharedValue(100);
  const coreMaxHpRef = useSharedValue(100);
  const shieldHpRef = useSharedValue(0);
  const shieldMaxHpRef = useSharedValue(0);
  const overdriveActiveRef = useSharedValue(false);
  const overdriveCooldownRef = useSharedValue(0);
  const overdriveReadyRef = useSharedValue(true);

  // Game loop callbacks
  const callbacks = useMemo(() => ({
    onWaveComplete: (wave: number, shardsEarned: number) => {
      waveRef.value = wave;
      shardsRef.value = shardsEarned;
      runOnJS(onBuffSelect)(wave);

      // Persist highest wave
      setHighestWave(wave);

      // Log wave clear event
      logEvent('wave_clear', {
        wave,
        shardsEarned,
        platform: Platform.OS,
      });

      // Chance to drop a crate on boss waves (every 10 waves)
      if (wave % 10 === 0) {
        addCrate('rare');
      }
    },
    onGameOver: (finalWave: number, totalShards: number) => {
      // Persist shards earned this run
      addShards(totalShards);
      runOnJS(onGameOver)(finalWave, totalShards);
    },
    onShardCollected: (value: number) => {
      shardsRef.value += value;
    },
    onCoreDamaged: (hp: number, maxHp: number) => {
      coreHpRef.value = hp;
      coreMaxHpRef.value = maxHp;
      // Log core HP damage event
      logEvent('core_hp_damage', {
        currentHp: hp,
        maxHp: maxHp,
        platform: Platform.OS,
      });
      // Play haptic feedback
      playHaptic('heavy');
      logHapticEvent('haptic_trigger', { style: 'heavy' });
      // Trigger screen shake via game loop (intensity: 30=heavy, 20=medium, 2=light)
      gameLoop.triggerScreenShake(30, 200);
      // Spawn particles at core position
      const core = entityPool.getCore();
      entityPool.spawnParticle('explosion', core.position.x, core.position.y, {
        count: 16,
        speed: 80,
        size: 6,
        life: 500,
        color: '#FF33AA',
      });
    },
    onCoreShieldChanged: (shield: number, maxShield: number) => {
      shieldHpRef.value = shield;
      shieldMaxHpRef.value = maxShield;
    },
    onOverdriveStateChanged: (active: boolean, cooldownRemaining: number) => {
      overdriveActiveRef.value = active;
      overdriveCooldownRef.value = cooldownRemaining;
      overdriveReadyRef.value = !active && cooldownRemaining <= 0;
    },
    onBuffSelect: (wave: number) => {
      runOnJS(onBuffSelect)(wave);
    },
    onScreenShake: (intensity: number, duration: number) => {
      // Handled by GameLoop internally
    },
    onSpawnParticles: (kind: string, x: number, y: number, count: number, color: string) => {
      entityPool.spawnParticle(kind as any, x, y, { count, color });
    },
  }), [onGameOver, onBuffSelect, setHighestWave, addShards, addCrate]);

  // Check for offline earnings on first mount
  useEffect(() => {
    if (isFirstMount) {
      const { getOfflineEarnings } = useMetaStore.getState();
      const offline = getOfflineEarnings();
      if (offline) {
        setShowOfflineModal(true);
      }
      setIsFirstMount(false);
    }
  }, [isFirstMount]);

  // Update last active time when app backgrounds/foregrounds
  useEffect(() => {
    const subscription = AppState.addEventListener('change' as any, (event) => {
      if (event === 'active') {
        updateLastActiveAt();
      }
    });
    return () => subscription?.remove?.();
  }, [updateLastActiveAt]);

  // Touch handlers
  const handleTouchStart = useCallback((x: number, y: number) => {
    gameLoop.setTouchPosition(x, y);
    gameLoop.setFiring(true);
  }, [gameLoop]);

  const handleTouchMove = useCallback((x: number, y: number) => {
    gameLoop.setTouchPosition(x, y);
  }, [gameLoop]);

  const handleTouchEnd = useCallback(() => {
    gameLoop.clearTouch();
    gameLoop.setFiring(false);
  }, [gameLoop]);

  const handleOverdrivePress = useCallback(() => {
    if (overdriveReadyRef.value) {
      gameLoop.activateOverdrive();
    }
  }, [gameLoop]);

  // Game loop
  useEffect(() => {
    gameLoop.start();
    lastTimestampRef.current = performance.now();

    const loop = (timestamp: number) => {
      const dt = (timestamp - lastTimestampRef.current) / 1000;
      lastTimestampRef.current = timestamp;
      gameLoop.update(timestamp);
      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
      gameLoop.stop();
    };
  }, [gameLoop]);

  // Get render data from entity pool
  const enemies = entityPool.getActiveEnemies();
  const bullets = entityPool.getActiveBullets();
  const shards = entityPool.getActiveShards();
  const particles = entityPool.getActiveParticles();
  const core = entityPool.getCore();
  const screenShake = gameLoop.getScreenShake();
  const emp = gameLoop.getEMP();

  const renderData = useMemo(() => ({
    enemies,
    bullets,
    shards,
    particles,
    core,
    screenShake,
    emp,
    overdriveActive: gameLoop.isOverdriveActive(),
    overdriveCooldown: gameLoop.getOverdriveCooldown(),
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  }), [enemies, bullets, shards, particles, core, screenShake, emp, gameLoop]);

  const state = gameLoop.getState();

  if (state === 'idle') {
    return null;
  }

  return (
    <View style={styles.container} testID={testID}>
      {/* Game Canvas */}
      <View style={styles.canvasContainer} pointerEvents="box-none">
        <Renderer
          {...renderData}
          testID="game-renderer"
        />

        {/* Touch Controller - full screen overlay */}
        <TouchController
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          testID="touch-controller"
        />
      </View>

      {/* HUD Overlay */}
      <HUD
        wave={gameLoop.getCurrentWave()}
        maxWave={999}
        shards={gameLoop.getShardsThisRun()}
        coreHp={core.hp}
        coreMaxHp={core.maxHp}
        shieldHp={core.shieldHp}
        shieldMaxHp={core.maxShieldHp}
        overdriveActive={gameLoop.isOverdriveActive()}
        overdriveCooldown={gameLoop.getOverdriveCooldown()}
        overdriveReady={gameLoop.isOverdriveReady()}
        onOverdrivePress={handleOverdrivePress}
        onPausePress={onPause}
        testID="hud-overlay"
      />

      {/* Action Dock */}
      <ActionDock
        onAdBoostPress={onAdBoost}
        adBoostAvailable={adBoostAvailable}
        testID="action-dock"
      />

      {/* Game Over Overlay */}
      {state === 'gameOver' && (
        <View style={styles.gameOverOverlay} testID="game-over-overlay" pointerEvents="box-none">
          <View style={styles.gameOverCard}>
            <Text style={[Typography.headlineMd, { color: Colors.secondary, textAlign: 'center', marginBottom: Spacing.md }]} testID="game-over-title">
              CORE DESTROYED
            </Text>
            <Text style={[Typography.bodyMd, { color: Colors.onSurface, textAlign: 'center', marginBottom: Spacing.lg }]} testID="game-over-stats">
              Wave {gameLoop.getCurrentWave()} • {gameLoop.getShardsThisRun().toLocaleString()} Shards
            </Text>
            <Text style={[Typography.bodySm, { color: Colors.onSurfaceVariant, textAlign: 'center' }]} testID="game-over-hint">
              Tap to revive or return to hub
            </Text>
          </View>
        </View>
      )}

      {/* Wave Transition Overlay */}
      {state === 'waveTransition' && (
        <View style={styles.waveTransitionOverlay} testID="wave-transition-overlay" pointerEvents="box-none">
          <View style={styles.waveTransitionCard}>
            <Text style={[Typography.headlineLg, { color: Colors.primary, textAlign: 'center' }]} testID="wave-complete-title">
              WAVE {gameLoop.getCurrentWave()} CLEAR
            </Text>
            <Text style={[Typography.bodyMd, { color: Colors.tertiary, textAlign: 'center', marginTop: Spacing.sm }]} testID="wave-complete-shards">
              +{gameLoop.getShardsThisRun()} Shards
            </Text>
            <Text style={[Typography.bodySm, { color: Colors.onSurfaceVariant, textAlign: 'center', marginTop: Spacing.md }]} testID="wave-complete-next">
              Preparing next wave...
            </Text>
          </View>
        </View>
      )}

      {/* Offline Earnings Modal */}
      <OfflineModal
        visible={showOfflineModal}
        onClose={(doubled) => setShowOfflineModal(false)}
        testID="offline-modal"
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  canvasContainer: {
    flex: 1,
    position: 'relative',
  },
  touchArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: ZIndex.hudOverlay - 1,
  },
  hudContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: ZIndex.hudOverlay,
    pointerEvents: 'box-none',
  },
  topHUD: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.margin,
    paddingBottom: Spacing.md,
  },
  waveContainer: {
    alignItems: 'center',
    minWidth: 80,
  },
  progressTrack: {
    width: 80,
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  shardsContainer: {
    alignItems: 'center',
    flex: 1,
  },
  shardsValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  pauseButton: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.glass,
  },
  sideIndicators: {
    position: 'absolute',
    right: Spacing.margin,
    top: SCREEN_HEIGHT * Layout.topHUDZone + Spacing.margin,
    bottom: SCREEN_HEIGHT * Layout.bottomActionDock + Spacing.margin,
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.md,
    pointerEvents: 'box-none',
  },
  indicatorContainer: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  indicatorTrack: {
    width: 6,
    height: 120,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  indicatorFill: {
    width: '100%',
    borderRadius: BorderRadius.full,
  },
  overdriveButton: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.glass,
  },
  overdriveActive: {
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.15)',
  },
  overdriveReady: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.15)',
  },
  overdriveRing: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.full,
    borderWidth: 3,
    borderColor: Colors.outlineVariant,
    position: 'absolute',
  },
  overdriveProgress: {
    position: 'absolute',
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderRadius: BorderRadius.full,
    borderWidth: 3,
    borderColor: Colors.primary,
    borderTopColor: Colors.primary,
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  actionDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * Layout.bottomActionDock,
    justifyContent: 'flex-end',
    paddingBottom: Spacing.margin + (Platform.OS === 'ios' ? 20 : 0),
    paddingHorizontal: Spacing.margin,
    zIndex: ZIndex.hudOverlay,
    pointerEvents: 'box-none',
  },
  adBoostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    ...Shadow.glass,
    overflow: 'hidden',
  },
  adBoostAvailable: {
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.1)',
  },
  adBoostUnavailable: {
    borderColor: Colors.outlineVariant,
    opacity: 0.6,
  },
  adBoostIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adBoostTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  adBoostGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 184, 0, 0.05)',
  },
  gameOverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 20, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: ZIndex.modals,
    padding: Spacing.margin,
  },
  gameOverCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.secondary,
    width: '100%',
    maxWidth: 320,
    ...Shadow.neonGlow(Colors.secondary, 0.4),
  },
  waveTransitionOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 20, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: ZIndex.modals - 1,
    pointerEvents: 'box-none',
  },
  waveTransitionCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.primary,
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
});
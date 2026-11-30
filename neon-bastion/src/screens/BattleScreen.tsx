/**
 * BattleScreen - Main gameplay screen
 * Fullscreen Skia canvas + HUD overlay + Skill buttons + Ad Boost
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, TouchableOpacity, AppState, StatusBar, LayoutChangeEvent, GestureResponderEvent } from 'react-native';
import { GameLoop } from '../engine/GameLoop';
import { BuffKind } from '../engine/types';
import { entityPool } from '../engine/EntityPool';
import { Renderer } from '../engine/Renderer';
import { Colors, Typography, Spacing, BorderRadius, Shadow, Layout, ZIndex } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { OfflineModal } from './OfflineModal';
import { BuffPickerModal } from './BuffPickerModal';
import { PauseMenu } from '../components/organisms/PauseMenu';
import { GameOverScreen } from '../components/organisms/GameOverScreen';
import { ReviveModal } from '../components/molecules/ReviveModal';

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
  const handleResponderGrant = useCallback(
    (e: GestureResponderEvent) => {
      const { locationX, locationY } = e.nativeEvent;
      onTouchStart(locationX, locationY);
    },
    [onTouchStart]
  );

  const handleResponderMove = useCallback(
    (e: GestureResponderEvent) => {
      const { locationX, locationY } = e.nativeEvent;
      onTouchMove(locationX, locationY);
    },
    [onTouchMove]
  );

  return (
    <View
      style={styles.touchArea}
      testID={testID}
      accessible={false}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={handleResponderGrant}
      onResponderMove={handleResponderMove}
      onResponderRelease={onTouchEnd}
      onResponderTerminate={onTouchEnd}
    />
  );
});

const FALLBACK_BUFFS: BuffKind[] = ['fireRate', 'bulletDamage', 'coreHP', 'shardValue'];

// Main BattleScreen
export const BattleScreen = React.memo(function BattleScreen({
  gameLoop,
  onPause,
  onGameOver,
  onBuffSelect,
  onQuitToHub,
  onAdBoost,
  adBoostAvailable,
  testID = 'battle-screen',
}: {
  gameLoop: GameLoop;
  onPause?: () => void;
  onGameOver?: (wave: number, shards: number) => void;
  onBuffSelect?: (wave: number) => void;
  onQuitToHub?: () => void;
  onAdBoost: () => void;
  adBoostAvailable: boolean;
  testID?: string;
}) {
  const animationFrameRef = useRef<number>(0);
  const lastSavedShardsRef = useRef<number>(gameLoop.getShardsThisRun());
  const gameOverNotifiedRef = useRef(false);
  const [renderTick, setRenderTick] = useState(0);
  const [viewport, setViewport] = useState({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT });
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const showOfflineModalRef = useRef(showOfflineModal);
  showOfflineModalRef.current = showOfflineModal;
  const [showReviveModal, setShowReviveModal] = useState(false);
  const [reviveUsed, setReviveUsed] = useState(false);
  const [isFirstMount, setIsFirstMount] = useState(true);

  // Meta store state & actions for persistence
  const totalShards = useMetaStore((s) => s.shards);
  const highestWave = useMetaStore((s) => s.highestWave);
  const addShards = useMetaStore((s) => s.addShards);
  const setHighestWave = useMetaStore((s) => s.setHighestWave);
  const updateLastActiveAt = useMetaStore((s) => s.updateLastActiveAt);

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

  // Measure canvas viewport and update GameLoop
  const handleCanvasLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 0 && height > 0) {
        setViewport((prev) =>
          prev.width === width && prev.height === height ? prev : { width, height }
        );
        gameLoop.setViewport(width, height);
      }
    },
    [gameLoop]
  );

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
    if (gameLoop.isOverdriveReady()) {
      gameLoop.activateOverdrive();
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    }
  }, [gameLoop]);

  const resetRunAndGoToHub = useCallback(() => {
    lastSavedShardsRef.current = 0;
    gameOverNotifiedRef.current = false;
    setReviveUsed(false);
    setShowReviveModal(false);

    gameLoop.restartRun();
    gameLoop.applyUpgrades(useMetaStore.getState().upgrades);
    setRenderTick((t) => (t + 1) & 0x7fffffff);
    onQuitToHub?.();
  }, [gameLoop, onQuitToHub]);

  const handlePausePress = useCallback(() => {
    gameLoop.pause();
    setRenderTick((t) => (t + 1) & 0x7fffffff);
    onPause?.();
  }, [gameLoop, onPause]);

  const handleResume = useCallback(() => {
    gameLoop.resume();
    setRenderTick((t) => (t + 1) & 0x7fffffff);
  }, [gameLoop]);

  const handleRestartWave = useCallback(() => {
    gameLoop.restartCurrentWave();
    setRenderTick((t) => (t + 1) & 0x7fffffff);
  }, [gameLoop]);

  const handleBuffSelect = useCallback(
    (buff: BuffKind) => {
      gameLoop.selectBuff(buff);
      onBuffSelect?.(gameLoop.getCurrentWave());
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    },
    [gameLoop, onBuffSelect]
  );

  const handleBuffClose = useCallback(() => {
    const randomBuff = FALLBACK_BUFFS[Math.floor(Math.random() * FALLBACK_BUFFS.length)];
    handleBuffSelect(randomBuff);
  }, [handleBuffSelect]);

  const handleReviveAdWatched = useCallback(() => {
    setShowReviveModal(false);
    setReviveUsed(true);
    gameOverNotifiedRef.current = false;
    gameLoop.revive();
    setRenderTick((t) => (t + 1) & 0x7fffffff);
  }, [gameLoop]);

  // Game loop
  useEffect(() => {
    gameLoop.applyUpgrades(useMetaStore.getState().upgrades);
    if (gameLoop.getState() === 'idle') {
      gameLoop.start();
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    }

    const loop = (timestamp: number) => {
      if (!showOfflineModalRef.current) {
        gameLoop.update(timestamp);
        setRenderTick((t) => (t + 1) & 0x7fffffff);
      }
      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animationFrameRef.current);
    };
  }, [gameLoop]);

  // Read live state from GameLoop & EntityPool
  const state = gameLoop.getState();
  const currentWave = gameLoop.getCurrentWave();
  const shardsThisRun = gameLoop.getShardsThisRun();

  // Persist newly earned shards incrementally without double-counting
  useEffect(() => {
    if (shardsThisRun < lastSavedShardsRef.current) {
      lastSavedShardsRef.current = shardsThisRun;
    } else if (shardsThisRun > lastSavedShardsRef.current) {
      const delta = shardsThisRun - lastSavedShardsRef.current;
      addShards(delta);
      lastSavedShardsRef.current = shardsThisRun;
    }
  }, [shardsThisRun, addShards]);

  // Persist highest wave reached
  useEffect(() => {
    if (currentWave > 0 && currentWave > highestWave) {
      setHighestWave(currentWave);
    }
  }, [currentWave, highestWave, setHighestWave]);

  // Notify external onGameOver callback once per gameOver transition
  useEffect(() => {
    if (state === 'gameOver' && !gameOverNotifiedRef.current) {
      gameOverNotifiedRef.current = true;
      onGameOver?.(currentWave, shardsThisRun);
    } else if (state !== 'gameOver') {
      gameOverNotifiedRef.current = false;
    }
  }, [state, currentWave, shardsThisRun, onGameOver]);

  const enemies = entityPool.getActiveEnemies();
  const bullets = entityPool.getActiveBullets();
  const shards = entityPool.getActiveShards();
  const particles = entityPool.getActiveParticles();
  const core = entityPool.getCore();
  const screenShake = gameLoop.getScreenShake();
  const emp = gameLoop.getEMP();

  if (state === 'idle') {
    return null;
  }

  return (
    <View style={styles.container} testID={testID}>
      {/* Game Canvas */}
      <View
        style={styles.canvasContainer}
        pointerEvents="box-none"
        onLayout={handleCanvasLayout}
      >
        <Renderer
          enemies={enemies}
          bullets={bullets}
          shards={shards}
          particles={particles}
          core={core}
          screenShake={screenShake}
          emp={emp}
          overdriveActive={gameLoop.isOverdriveActive()}
          overdriveCooldown={gameLoop.getOverdriveCooldown()}
          width={viewport.width}
          height={viewport.height}
          frameTick={renderTick}
          turretAngle={gameLoop.getTurretAngle()}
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
        wave={currentWave}
        maxWave={999}
        shards={shardsThisRun}
        coreHp={core.hp}
        coreMaxHp={core.maxHp}
        shieldHp={core.shieldHp}
        shieldMaxHp={core.maxShieldHp}
        overdriveActive={gameLoop.isOverdriveActive()}
        overdriveCooldown={gameLoop.getOverdriveCooldown()}
        overdriveReady={gameLoop.isOverdriveReady()}
        onOverdrivePress={handleOverdrivePress}
        onPausePress={handlePausePress}
        testID="hud-overlay"
      />

      {/* Action Dock */}
      <ActionDock
        onAdBoostPress={onAdBoost}
        adBoostAvailable={adBoostAvailable}
        testID="action-dock"
      />

      {/* Pause Menu */}
      <PauseMenu
        visible={state === 'paused'}
        onResume={handleResume}
        onRestart={handleRestartWave}
        onQuit={resetRunAndGoToHub}
        wave={currentWave}
        shards={shardsThisRun}
        testID="pause-menu"
      />

      {/* Buff Picker Modal (mounted only while visible to keep hooks consistent) */}
      {state === 'buffSelect' && (
        <BuffPickerModal
          visible={true}
          wave={Math.max(1, currentWave - 1)}
          onSelect={handleBuffSelect}
          onClose={handleBuffClose}
          testID="buff-picker-modal"
        />
      )}

      {/* Game Over Screen */}
      <GameOverScreen
        visible={state === 'gameOver'}
        wave={currentWave}
        shards={shardsThisRun}
        highScore={highestWave}
        totalShards={totalShards}
        reviveAvailable={!reviveUsed}
        onRevive={() => setShowReviveModal(true)}
        onHub={resetRunAndGoToHub}
        testID="game-over-screen"
      />

      {/* Revive Ad Modal */}
      <ReviveModal
        visible={showReviveModal}
        onClose={() => setShowReviveModal(false)}
        onAdWatched={handleReviveAdWatched}
        testID="revive-modal"
      />

      {/* Wave Transition Overlay */}
      {state === 'waveTransition' && (
        <View style={styles.waveTransitionOverlay} testID="wave-transition-overlay" pointerEvents="box-none">
          <View style={styles.waveTransitionCard}>
            <Text style={[Typography.headlineLg, { color: Colors.primary, textAlign: 'center' }]} testID="wave-complete-title">
              WAVE {currentWave} CLEAR
            </Text>
            <Text style={[Typography.bodyMd, { color: Colors.tertiary, textAlign: 'center', marginTop: Spacing.sm }]} testID="wave-complete-shards">
              +{shardsThisRun} Shards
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
        onClose={() => setShowOfflineModal(false)}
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
    paddingTop: Spacing.margin + (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0),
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
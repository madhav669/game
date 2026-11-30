/**
 * BattleScreen - Main gameplay screen
 * Fullscreen Skia canvas + HUD overlay + Skill buttons + Ad Boost
 */

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform, TouchableOpacity, AppState, StatusBar, LayoutChangeEvent, GestureResponderEvent } from 'react-native';
import { GameLoop } from '../engine/GameLoop';
import { BuffKind, InRunUpgradeKey, WeaponEvolutionId } from '../engine/types';
import { entityPool } from '../engine/EntityPool';
import { Renderer } from '../engine/Renderer';
import { Colors, Typography, Spacing, BorderRadius, Shadow, Layout, ZIndex } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { playHaptic } from '../services/AudioHapticsService';
import { showRewardedAd } from '../services/AdService';
import { OfflineModal } from './OfflineModal';
import { BuffPickerModal } from './BuffPickerModal';
import { PauseMenu } from '../components/organisms/PauseMenu';
import { GameOverScreen } from '../components/organisms/GameOverScreen';
import { ReviveModal } from '../components/molecules/ReviveModal';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const IN_RUN_UPGRADES: readonly {
  key: InRunUpgradeKey;
  label: string;
  icon: string;
}[] = [
  { key: 'damage', label: 'DMG', icon: '⚔' },
  { key: 'fireRate', label: 'SPD', icon: '⚡' },
  { key: 'crit', label: 'CRIT', icon: '🎯' },
  { key: 'shield', label: 'SHD', icon: '🛡' },
];

const EVOLUTION_LABELS: Record<WeaponEvolutionId, string> = {
  teslaStorm: 'TESLA STORM',
  clusterBarrage: 'CLUSTER BARRAGE',
  railgunLance: 'RAILGUN LANCE',
  solarOrbitals: 'SOLAR ORBITALS',
  aegisBastion: 'AEGIS BASTION',
};

const SkillButton = React.memo(function SkillButton({
  icon,
  label,
  active,
  ready,
  cooldown,
  maxCooldown,
  accentColor,
  onPress,
  testID,
  progressTestID,
  textTestID,
  cdTestID,
  accessibilityLabel,
}: {
  icon: string;
  label: string;
  active: boolean;
  ready: boolean;
  cooldown: number;
  maxCooldown: number;
  accentColor: string;
  onPress: () => void;
  testID: string;
  progressTestID?: string;
  textTestID?: string;
  cdTestID?: string;
  accessibilityLabel: string;
}) {
  const ratio = ready ? 1 : Math.max(0, Math.min(1, 1 - cooldown / Math.max(maxCooldown, 1)));

  return (
    <TouchableOpacity
      style={[
        styles.skillButton,
        active && { borderColor: Colors.tertiary, backgroundColor: 'rgba(255, 184, 0, 0.18)' },
        ready && !active && { borderColor: accentColor, backgroundColor: `${accentColor}22` },
      ]}
      onPress={onPress}
      disabled={!ready && !active}
      activeOpacity={0.8}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      <View style={styles.skillRing}>
        <View
          style={[
            styles.skillProgress,
            {
              borderColor: active ? Colors.tertiary : accentColor,
              borderTopColor: active ? Colors.tertiary : accentColor,
              transform: [{ rotate: `${ratio * 360 - 90}deg` }],
            },
          ]}
          testID={progressTestID}
        />
      </View>
      <Text
        style={[
          Typography.labelSm,
          { color: active ? Colors.tertiary : ready ? accentColor : Colors.outline },
        ]}
        testID={textTestID}
      >
        {active || ready ? icon : ''}
      </Text>
      {(active || ready) && (
        <Text style={[styles.skillMicroLabel, { color: active ? Colors.tertiary : accentColor }]}>
          {label}
        </Text>
      )}
      {!active && !ready && (
        <Text
          style={[Typography.labelSm, { color: Colors.onSurfaceVariant, position: 'absolute' }]}
          testID={cdTestID}
        >
          {Math.ceil(cooldown)}s
        </Text>
      )}
    </TouchableOpacity>
  );
});

// HUD Component
const HUD = React.memo(function HUD({
  wave,
  maxWave,
  shards,
  energy,
  gameSpeed,
  coreHp,
  coreMaxHp,
  shieldHp,
  shieldMaxHp,
  overdriveActive,
  overdriveCooldown,
  overdriveReady,
  empReady,
  empCooldown,
  laserActive,
  laserReady,
  laserCooldown,
  lastEvolution,
  onOverdrivePress,
  onEMPPress,
  onLaserPress,
  onCycleSpeed,
  onPausePress,
  testID = 'hud',
}: {
  wave: number;
  maxWave: number;
  shards: number;
  energy: number;
  gameSpeed: number;
  coreHp: number;
  coreMaxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  overdriveActive: boolean;
  overdriveCooldown: number;
  overdriveReady: boolean;
  empReady: boolean;
  empCooldown: number;
  laserActive: boolean;
  laserReady: boolean;
  laserCooldown: number;
  lastEvolution: string | null;
  onOverdrivePress: () => void;
  onEMPPress: () => void;
  onLaserPress: () => void;
  onCycleSpeed: () => void;
  onPausePress: () => void;
  testID?: string;
}) {
  const hpRatio = coreMaxHp > 0 ? coreHp / coreMaxHp : 0;
  const shieldRatio = shieldMaxHp > 0 ? shieldHp / shieldMaxHp : 0;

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
        <View style={styles.currencyMetric} testID="hud-shards">
          <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant }]} testID="hud-shards-label">
            SHARDS
          </Text>
          <Text style={[Typography.hudCounterMd, { color: Colors.tertiary }]} testID="hud-shards-value">
            {shards.toLocaleString()}
          </Text>
        </View>

        {/* Energy */}
        <View style={styles.currencyMetric} testID="hud-energy">
          <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant }]} testID="hud-energy-label">
            ENERGY
          </Text>
          <Text style={[Typography.hudCounterMd, { color: Colors.primary }]} testID="hud-energy-value">
            ⚡ {energy}
          </Text>
        </View>

        {/* Speed Toggle + Pause */}
        <View style={styles.topControlsRow}>
          <TouchableOpacity
            style={[styles.speedButton, gameSpeed > 1 && styles.speedButtonBoosted]}
            onPress={onCycleSpeed}
            activeOpacity={0.75}
            testID="hud-speed-button"
            accessibilityLabel={`Game speed ${gameSpeed}x, tap to cycle`}
          >
            <Text
              style={[
                Typography.labelMd,
                { color: gameSpeed > 1 ? Colors.primary : Colors.onSurface },
              ]}
              testID="hud-speed-text"
            >
              {gameSpeed}×
            </Text>
          </TouchableOpacity>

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
      </View>

      {/* Evolution Banner Toast */}
      {lastEvolution && (
        <View style={styles.evolutionBanner} testID="hud-evolution-banner" pointerEvents="none">
          <Text style={[Typography.labelMd, { color: Colors.tertiary }]}>
            ★ WEAPON EVOLVED: {EVOLUTION_LABELS[lastEvolution as WeaponEvolutionId] ?? lastEvolution.toUpperCase()}
          </Text>
        </View>
      )}

      {/* Core HP/Shield indicators + 3 Active Skills (right edge) */}
      <View style={styles.sideIndicators} pointerEvents="box-none">
        <View style={styles.vitalBarsRow} pointerEvents="box-none">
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
            <Text
              style={[
                Typography.labelSm,
                { color: hpRatio > 0.3 ? Colors.emeraldGreen : Colors.secondary },
              ]}
              testID="hud-hp-icon"
            >
              ❤
            </Text>
          </View>
        </View>

        <View style={styles.skillsStack} pointerEvents="box-none">
          <SkillButton
            icon="⚡"
            label="OVR"
            active={overdriveActive}
            ready={overdriveReady}
            cooldown={overdriveCooldown}
            maxCooldown={30}
            accentColor={Colors.primary}
            onPress={onOverdrivePress}
            testID="hud-overdrive-button"
            progressTestID="hud-overdrive-progress"
            textTestID="hud-overdrive-text"
            cdTestID="hud-overdrive-cd"
            accessibilityLabel={
              overdriveActive
                ? 'Overdrive active'
                : overdriveReady
                ? 'Activate Overdrive'
                : `Overdrive cooldown: ${Math.ceil(overdriveCooldown)}s`
            }
          />

          <SkillButton
            icon="📡"
            label="EMP"
            active={false}
            ready={empReady}
            cooldown={empCooldown}
            maxCooldown={25}
            accentColor={Colors.neonPurple}
            onPress={onEMPPress}
            testID="hud-emp-button"
            cdTestID="hud-emp-cd"
            accessibilityLabel={
              empReady ? 'Activate EMP Nova' : `EMP Nova cooldown: ${Math.ceil(empCooldown)}s`
            }
          />

          <SkillButton
            icon="🔫"
            label="LSR"
            active={laserActive}
            ready={laserReady}
            cooldown={laserCooldown}
            maxCooldown={35}
            accentColor={Colors.secondary}
            onPress={onLaserPress}
            testID="hud-laser-button"
            cdTestID="hud-laser-cd"
            accessibilityLabel={
              laserActive
                ? 'Orbital Laser active'
                : laserReady
                ? 'Activate Orbital Laser'
                : `Orbital Laser cooldown: ${Math.ceil(laserCooldown)}s`
            }
          />
        </View>
      </View>
    </View>
  );
});

// Bottom Action Dock: In-Run Energy Quick-Upgrades + Compact Ad Boost Pill
const ActionDock = React.memo(function ActionDock({
  energy,
  upgradeLevels,
  upgradeCosts,
  onPurchaseUpgrade,
  onAdBoostPress,
  adBoostAvailable,
  testID = 'action-dock',
}: {
  energy: number;
  upgradeLevels: Record<InRunUpgradeKey, number>;
  upgradeCosts: Record<InRunUpgradeKey, number>;
  onPurchaseUpgrade: (key: InRunUpgradeKey) => void;
  onAdBoostPress: () => void;
  adBoostAvailable: boolean;
  testID?: string;
}) {
  return (
    <View style={styles.actionDock} testID={testID} pointerEvents="box-none">
      {/* In-Run Energy Quick-Upgrade Strip */}
      <View style={styles.quickUpgradeStrip} testID="quick-upgrade-strip" pointerEvents="box-none">
        {IN_RUN_UPGRADES.map(({ key, label, icon }) => {
          const level = upgradeLevels[key];
          const cost = upgradeCosts[key];
          const affordable = energy >= cost;
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.quickUpgradeBtn,
                affordable ? styles.quickUpgradeAffordable : styles.quickUpgradeDisabled,
              ]}
              onPress={() => onPurchaseUpgrade(key)}
              disabled={!affordable}
              activeOpacity={0.75}
              testID={`quick-upgrade-${key}`}
              accessibilityLabel={`Upgrade ${label} level ${level} for ${cost} energy`}
            >
              <Text
                style={[
                  styles.quickUpgradeTitle,
                  { color: affordable ? Colors.onSurface : Colors.outline },
                ]}
              >
                {icon} {label} <Text style={{ color: Colors.onSurfaceVariant }}>L{level}</Text>
              </Text>
              <Text
                style={[
                  styles.quickUpgradeCost,
                  { color: affordable ? Colors.primary : Colors.outlineVariant },
                ]}
              >
                ⚡ {cost}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Compact Ad Boost Bar */}
      <TouchableOpacity
        style={[
          styles.adBoostButton,
          adBoostAvailable ? styles.adBoostAvailable : styles.adBoostUnavailable,
        ]}
        onPress={onAdBoostPress}
        disabled={!adBoostAvailable}
        activeOpacity={0.8}
        testID="action-ad-boost"
        accessibilityLabel={adBoostAvailable ? 'Watch ad for rewards' : 'Ad boost unavailable'}
      >
        <Text style={{ fontSize: 15 }}>🎬</Text>
        <Text
          style={[
            Typography.labelSm,
            { color: adBoostAvailable ? Colors.tertiary : Colors.outline },
          ]}
          testID="action-ad-boost-label"
        >
          AD BOOST
        </Text>
        <Text
          style={[
            Typography.bodySm,
            {
              color: adBoostAvailable ? Colors.tertiaryContainer : Colors.outlineVariant,
              flex: 1,
              textAlign: 'right',
            },
          ]}
          testID="action-ad-boost-reward"
        >
          +50% Shards ×3 Waves
        </Text>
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
  const [rerollsRemaining, setRerollsRemaining] = useState(2);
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
    if (gameLoop.isOverdriveReady() && gameLoop.activateOverdrive()) {
      playHaptic('medium');
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    }
  }, [gameLoop]);

  const handleEMPPress = useCallback(() => {
    if (gameLoop.isEMPReady() && gameLoop.activateEMP()) {
      playHaptic('medium');
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    }
  }, [gameLoop]);

  const handleLaserPress = useCallback(() => {
    if (gameLoop.activateLaser()) {
      playHaptic('medium');
      setRenderTick((t) => (t + 1) & 0x7fffffff);
    }
  }, [gameLoop]);

  const handleCycleSpeed = useCallback(() => {
    gameLoop.cycleGameSpeed();
    playHaptic('light');
    setRenderTick((t) => (t + 1) & 0x7fffffff);
  }, [gameLoop]);

  const handlePurchaseInRunUpgrade = useCallback(
    (key: InRunUpgradeKey) => {
      if (gameLoop.purchaseInRunUpgrade(key)) {
        playHaptic('light');
        setRenderTick((t) => (t + 1) & 0x7fffffff);
      }
    },
    [gameLoop]
  );

  const handleBuffReroll = useCallback(() => {
    if (rerollsRemaining <= 0) return;
    showRewardedAd(() => {
      setRerollsRemaining((prev) => Math.max(0, prev - 1));
    });
  }, [rerollsRemaining]);

  const resetRunAndGoToHub = useCallback(() => {
    lastSavedShardsRef.current = 0;
    gameOverNotifiedRef.current = false;
    setReviveUsed(false);
    setRerollsRemaining(2);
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
      playHaptic('heavy');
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
  const floatingTexts = gameLoop.getFloatingTexts();
  const lightningArcs = gameLoop.getLightningArcs();
  const orbitalBlades = gameLoop.getOrbitalBlades();
  const slowAuraRadius = gameLoop.getSlowAuraRadius();
  const laserState = gameLoop.getLaserState();
  const energyThisRun = gameLoop.getEnergyThisRun();
  const gameSpeed = gameLoop.getGameSpeed();
  const lastEvolution = gameLoop.getLastEvolutionUnlocked();

  const upgradeLevels: Record<InRunUpgradeKey, number> = {
    damage: gameLoop.getInRunUpgradeLevel('damage'),
    fireRate: gameLoop.getInRunUpgradeLevel('fireRate'),
    crit: gameLoop.getInRunUpgradeLevel('crit'),
    shield: gameLoop.getInRunUpgradeLevel('shield'),
  };

  const upgradeCosts: Record<InRunUpgradeKey, number> = {
    damage: gameLoop.getInRunUpgradeCost('damage'),
    fireRate: gameLoop.getInRunUpgradeCost('fireRate'),
    crit: gameLoop.getInRunUpgradeCost('crit'),
    shield: gameLoop.getInRunUpgradeCost('shield'),
  };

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
          floatingTexts={floatingTexts}
          lightningArcs={lightningArcs}
          orbitalBlades={orbitalBlades}
          slowAuraRadius={slowAuraRadius}
          laserState={laserState}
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
        energy={energyThisRun}
        gameSpeed={gameSpeed}
        coreHp={core.hp}
        coreMaxHp={core.maxHp}
        shieldHp={core.shieldHp}
        shieldMaxHp={core.maxShieldHp}
        overdriveActive={gameLoop.isOverdriveActive()}
        overdriveCooldown={gameLoop.getOverdriveCooldown()}
        overdriveReady={gameLoop.isOverdriveReady()}
        empReady={gameLoop.isEMPReady()}
        empCooldown={gameLoop.getEMPCooldown()}
        laserActive={laserState.active}
        laserReady={laserState.ready}
        laserCooldown={laserState.cooldown}
        lastEvolution={lastEvolution}
        onOverdrivePress={handleOverdrivePress}
        onEMPPress={handleEMPPress}
        onLaserPress={handleLaserPress}
        onCycleSpeed={handleCycleSpeed}
        onPausePress={handlePausePress}
        testID="hud-overlay"
      />

      {/* Action Dock: In-Run Upgrades + Compact Ad Boost */}
      <ActionDock
        energy={energyThisRun}
        upgradeLevels={upgradeLevels}
        upgradeCosts={upgradeCosts}
        onPurchaseUpgrade={handlePurchaseInRunUpgrade}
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
          onReroll={handleBuffReroll}
          rerollsRemaining={rerollsRemaining}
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
    alignItems: 'center',
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.sm + (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0),
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  waveContainer: {
    alignItems: 'center',
    minWidth: 68,
  },
  progressTrack: {
    width: 68,
    height: 4,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: BorderRadius.full,
    marginTop: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  currencyMetric: {
    alignItems: 'center',
    flex: 1,
  },
  topControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  speedButton: {
    height: 36,
    minWidth: 44,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.glass,
  },
  speedButtonBoosted: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
  },
  pauseButton: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.glass,
  },
  evolutionBanner: {
    alignSelf: 'center',
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(20, 25, 35, 0.92)',
    borderWidth: 1.5,
    borderColor: Colors.tertiary,
    ...Shadow.neonGlow(Colors.tertiary, 0.55),
  },
  sideIndicators: {
    position: 'absolute',
    right: Spacing.sm,
    top: SCREEN_HEIGHT * Layout.topHUDZone + Spacing.md,
    bottom: 112,
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    pointerEvents: 'box-none',
  },
  vitalBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  indicatorContainer: {
    alignItems: 'center',
    gap: 2,
  },
  indicatorTrack: {
    width: 6,
    height: 68,
    backgroundColor: Colors.surfaceContainerHighest,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  indicatorFill: {
    width: '100%',
    borderRadius: BorderRadius.full,
  },
  skillsStack: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  skillButton: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.glass,
  },
  skillRing: {
    width: 42,
    height: 42,
    borderRadius: BorderRadius.full,
    borderWidth: 2.5,
    borderColor: Colors.outlineVariant,
    position: 'absolute',
  },
  skillProgress: {
    position: 'absolute',
    top: -2.5,
    left: -2.5,
    right: -2.5,
    bottom: -2.5,
    borderRadius: BorderRadius.full,
    borderWidth: 2.5,
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  skillMicroLabel: {
    fontSize: 8,
    fontFamily: 'JetBrainsMono_700Bold',
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: -1,
  },
  actionDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'flex-end',
    gap: Spacing.xs,
    paddingBottom: Spacing.sm + (Platform.OS === 'ios' ? 6 : 0),
    paddingHorizontal: Spacing.sm,
    zIndex: ZIndex.hudOverlay,
    pointerEvents: 'box-none',
  },
  quickUpgradeStrip: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  quickUpgradeBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(20, 25, 35, 0.9)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  quickUpgradeAffordable: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
  },
  quickUpgradeDisabled: {
    borderColor: Colors.outlineVariant,
    opacity: 0.65,
  },
  quickUpgradeTitle: {
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 10,
    fontWeight: '600',
  },
  quickUpgradeCost: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  adBoostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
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
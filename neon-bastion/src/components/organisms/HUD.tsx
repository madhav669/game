/**
 * HUD - Complete Heads-Up Display organism
 * Combines WaveIndicator, ShardCounter, HP/Shield bars, OverdriveButton
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle, Dimensions, Platform } from 'react-native';
import { WaveIndicator } from '../molecules/WaveIndicator';
import { ShardCounter } from '../molecules/ShardCounter';
import { OverdriveButton } from '../molecules/OverdriveButton';
import { ProgressBar } from '../atoms/ProgressBar';
import { NeonText, NeonCard } from '../atoms';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius, Shadow, Layout, ZIndex } from '../../constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface HUDProps {
  wave: number;
  maxWave: number;
  waveProgress: number;
  isBossWave: boolean;
  shards: number;
  coreHp: number;
  coreMaxHp: number;
  shieldHp: number;
  shieldMaxHp: number;
  overdriveActive: boolean;
  overdriveReady: boolean;
  overdriveCooldown: number;
  onOverdrivePress: () => void;
  onPausePress: () => void;
  testID?: string;
}

export const HUD = React.memo(function HUD({
  wave,
  maxWave,
  waveProgress,
  isBossWave,
  shards,
  coreHp,
  coreMaxHp,
  shieldHp,
  shieldMaxHp,
  overdriveActive,
  overdriveReady,
  overdriveCooldown,
  onOverdrivePress,
  onPausePress,
  testID = 'hud',
}: HUDProps) {
  const hpRatio = coreMaxHp > 0 ? coreHp / coreMaxHp : 0;
  const shieldRatio = shieldMaxHp > 0 ? shieldHp / shieldMaxHp : 0;
  const hpColor = hpRatio > 0.3 ? Colors.emeraldGreen : Colors.secondary;

  return (
    <View style={[styles.container, { zIndex: ZIndex.hudOverlay }]} testID={testID} pointerEvents="box-none">
      {/* Top HUD Zone */}
      <View style={styles.topHUD} pointerEvents="box-none">
        {/* Left: Wave */}
        <WaveIndicator
          wave={wave}
          maxWave={maxWave}
          progress={waveProgress}
          isBossWave={isBossWave}
          testID="hud-wave"
        />

        {/* Center: Shards */}
        <ShardCounter value={shards} size="md" showLabel={true} testID="hud-shards" />

        {/* Right: Pause */}
        <TouchableOpacity
          style={styles.pauseButton}
          onPress={onPausePress}
          activeOpacity={0.7}
          testID="hud-pause"
          accessibilityLabel="Pause Game"
        >
          <Icon name="⏸" size="md" color={Colors.onSurface} testID="hud-pause-icon" />
        </TouchableOpacity>
      </View>

      {/* Side Indicators (Right side) */}
      <View style={[
        styles.sideIndicators,
        { top: SCREEN_HEIGHT * Layout.topHUDZone + Spacing.margin },
      ]} pointerEvents="box-none">
        {/* Shield Indicator */}
        {shieldMaxHp > 0 && (
          <View style={styles.indicatorColumn} testID="hud-shield-column">
            <View style={styles.indicatorTrackContainer}>
              <ProgressBar
                progress={shieldRatio}
                color={Colors.primary}
                backgroundColor={Colors.surfaceContainerHighest}
                height={120}
                borderRadius={BorderRadius.full}
                showGlow={true}
                testID="hud-shield-bar"
              />
            </View>
            <Icon name="🛡" size="sm" color={Colors.primary} testID="hud-shield-icon" />
          </View>
        )}

        {/* HP Indicator */}
        <View style={styles.indicatorColumn} testID="hud-hp-column">
          <View style={styles.indicatorTrackContainer}>
            <ProgressBar
              progress={hpRatio}
              color={hpColor}
              backgroundColor={Colors.surfaceContainerHighest}
              height={120}
              borderRadius={BorderRadius.full}
              showGlow={true}
              testID="hud-hp-bar"
            />
          </View>
          <Icon name="❤" size="sm" color={hpColor} testID="hud-hp-icon" />
        </View>

        {/* Overdrive Button */}
        <OverdriveButton
          active={overdriveActive}
          ready={overdriveReady}
          cooldown={overdriveCooldown}
          onPress={onOverdrivePress}
          size={60}
          testID="hud-overdrive"
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.margin,
  },
  topHUD: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: Spacing.md,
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
    right: 0,
    flexDirection: 'column',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.md,
    height: SCREEN_HEIGHT * (1 - Layout.topHUDZone - Layout.bottomActionDock) - Spacing.margin * 2,
  },
  indicatorColumn: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  indicatorTrackContainer: {
    width: 6,
  },
});

export default HUD;
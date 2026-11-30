/**
 * GameOverScreen - Full-screen game over overlay with stats and revive option
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { NeonCard } from '../atoms/NeonCard';
import { NeonButton } from '../atoms/NeonButton';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { ShardCounter } from '../molecules/ShardCounter';
import { Colors, Typography, Spacing, BorderRadius, Shadow, ZIndex } from '../../constants/theme';

interface GameOverScreenProps {
  visible: boolean;
  wave: number;
  shards: number;
  highScore: number;
  totalShards: number;
  onRevive: () => void;
  onHub: () => void;
  reviveAvailable: boolean;
  testID?: string;
}

export const GameOverScreen = React.memo(function GameOverScreen({
  visible,
  wave,
  shards,
  highScore,
  totalShards,
  onRevive,
  onHub,
  reviveAvailable,
  testID = 'game-over-screen',
}: GameOverScreenProps) {
  if (!visible) return null;

  const isNewRecord = wave > highScore;

  return (
    <View style={styles.overlay} testID={testID} pointerEvents="box-none">
      {/* Backdrop */}
      <TouchableOpacity
        style={styles.backdrop}
        onPress={() => {}}
        activeOpacity={1}
        testID="gameover-backdrop"
      >
        <View style={styles.backdropContent} pointerEvents="box-none" />
      </TouchableOpacity>

      {/* Menu Card */}
      <View style={styles.menuContainer} testID="gameover-menu-container" pointerEvents="box-none">
        <NeonCard variant="elevated" padding="xl" style={{ ...styles.menuCard, borderColor: Colors.secondary }} testID="gameover-menu-card">
          {/* Header */}
          <View style={styles.header} testID="gameover-header">
            <NeonText variant="headlineMd" style={{ ...styles.title, color: Colors.secondary }} testID="gameover-title">
              CORE DESTROYED
            </NeonText>
            <NeonText variant="bodyMd" style={styles.subtitle} testID="gameover-wave">
              Reached Wave {wave}
            </NeonText>
          </View>

          {/* Stats */}
          <View style={styles.statsContainer} testID="gameover-stats">
            <View style={styles.statCard} testID="gameover-stat-wave">
              <NeonText variant="labelSm" style={styles.statLabel} testID="gameover-stat-wave-label">
                FINAL WAVE
              </NeonText>
              <NeonText variant="hudCounterLg" style={styles.statValue} testID="gameover-stat-wave-value">
                {wave}
              </NeonText>
            </View>
            <View style={styles.statCard} testID="gameover-stat-shards">
              <NeonText variant="labelSm" style={styles.statLabel} testID="gameover-stat-shards-label">
                SHARDS EARNED
              </NeonText>
              <ShardCounter value={shards} size="md" showLabel={false} testID="gameover-stat-shards-value" />
            </View>
            <View style={styles.statCard} testID="gameover-stat-highscore">
              <NeonText variant="labelSm" style={styles.statLabel} testID="gameover-stat-hs-label">
                BEST WAVE
              </NeonText>
              <NeonText variant="hudCounterLg" style={{ ...styles.statValue, color: isNewRecord ? Colors.tertiary : Colors.onSurface }} testID="gameover-stat-hs-value">
                {highScore}
              </NeonText>
              {isNewRecord && (
                <NeonText variant="labelSm" style={{ ...styles.newRecord, color: Colors.tertiary }} testID="gameover-new-record">
                  NEW RECORD!
                </NeonText>
              )}
            </View>
          </View>

          {/* Total Shards */}
          <View style={styles.totalShards} testID="gameover-total">
            <NeonText variant="bodySm" style={styles.totalLabel} testID="gameover-total-label">
              TOTAL SHARDS
            </NeonText>
            <ShardCounter value={totalShards} size="lg" showLabel={false} testID="gameover-total-value" />
          </View>

          {/* Buttons */}
          <View style={styles.buttonGroup} testID="gameover-buttons">
            {reviveAvailable && (
              <NeonButton
                title="REVIVE (WATCH AD)"
                onPress={onRevive}
                variant="primary"
                size="lg"
                fullWidth={true}
                leftIcon={<Icon name="❤️" size="md" color={Colors.secondary} />}
                testID="gameover-revive"
                accessibilityLabel="Revive by watching an ad"
              />
            )}

            <NeonButton
              title="RETURN TO HUB"
              onPress={onHub}
              variant={reviveAvailable ? 'secondary' : 'primary'}
              size="lg"
              fullWidth={true}
              leftIcon={<Icon name="🏠" size="md" color={Colors.primary} />}
              testID="gameover-hub"
              accessibilityLabel="Return to hub"
            />
          </View>
        </NeonCard>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: ZIndex.modals,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.margin,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 20, 0.95)',
  },
  backdropContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  menuContainer: {
    width: '100%',
    maxWidth: 340,
    zIndex: 1,
  },
  menuCard: {
    ...Shadow.neonGlow(Colors.secondary, 0.4),
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.DEFAULT,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
  },
  statLabel: {
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  statValue: {
    textAlign: 'center',
  },
  newRecord: {
    marginTop: Spacing.xs,
  },
  totalShards: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginBottom: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.borderNeon,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderNeon,
  },
  totalLabel: {
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  buttonGroup: {
    gap: Spacing.md,
  },
});

export default GameOverScreen;
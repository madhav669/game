/**
 * WaveTransitionScreen - Overlay shown between waves
 * Displays wave clear message and shards earned
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { NeonCard } from '../atoms/NeonCard';
import { NeonText } from '../atoms/NeonText';
import { ShardCounter } from '../molecules/ShardCounter';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius, Shadow, ZIndex } from '../../constants/theme';

interface WaveTransitionScreenProps {
  visible: boolean;
  wave: number;
  shardsEarned: number;
  isBossWave: boolean;
  nextWave: number;
  testID?: string;
}

export const WaveTransitionScreen = React.memo(function WaveTransitionScreen({
  visible,
  wave,
  shardsEarned,
  isBossWave,
  nextWave,
  testID = 'wave-transition-screen',
}: WaveTransitionScreenProps) {
  if (!visible) return null;

  return (
    <View style={styles.overlay} testID={testID} pointerEvents="box-none">
      {/* Backdrop */}
      <View style={styles.backdrop} testID="wavetrans-backdrop" pointerEvents="box-none" />

      {/* Card */}
      <View style={styles.cardContainer} testID="wavetrans-card-container" pointerEvents="box-none">
        <NeonCard
          variant="elevated"
          padding="xl"
          style={{ ...styles.card, borderColor: isBossWave ? Colors.tertiary : Colors.primary }}
          testID="wavetrans-card"
        >
          {/* Icon */}
          <View style={styles.iconContainer} testID="wavetrans-icon">
            <Icon
              name={isBossWave ? '👑' : '✨'}
              size="xl"
              color={isBossWave ? Colors.tertiary : Colors.primary}
              testID="wavetrans-icon-emoji"
            />
          </View>

          {/* Title */}
          <NeonText
            variant={isBossWave ? 'headlineLg' : 'headlineMd'}
            style={{ ...styles.title, color: isBossWave ? Colors.tertiary : Colors.primary }}
            testID="wavetrans-title"
          >
            {isBossWave ? `BOSS DEFEATED!` : `WAVE ${wave} CLEAR`}
          </NeonText>

          {/* Subtitle */}
          <NeonText variant="bodyMd" style={styles.subtitle} testID="wavetrans-subtitle">
            {isBossWave
              ? `Wave ${nextWave} unlocked`
              : `Preparing Wave ${nextWave}...`}
          </NeonText>

          {/* Shards earned */}
          <View style={styles.shardsContainer} testID="wavetrans-shards">
            <NeonText variant="labelLg" style={styles.shardsLabel} testID="wavetrans-shards-label">
              SHARDS EARNED
            </NeonText>
            <ShardCounter value={shardsEarned} size="lg" showLabel={false} testID="wavetrans-shards-value" />
          </View>

          {/* Next wave preview */}
          {!isBossWave && (
            <View style={styles.nextWave} testID="wavetrans-next">
              <NeonText variant="bodySm" style={styles.nextWaveLabel} testID="wavetrans-next-label">
                NEXT WAVE
              </NeonText>
              <NeonText variant="hudCounterMd" style={styles.nextWaveNumber} testID="wavetrans-next-number">
                {nextWave}
              </NeonText>
            </View>
          )}

          {/* Tap to continue hint */}
          <NeonText variant="bodySm" style={styles.hint} testID="wavetrans-hint">
            Tap to continue
          </NeonText>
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
    zIndex: ZIndex.modals - 1,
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
    backgroundColor: 'rgba(11, 14, 20, 0.85)',
  },
  cardContainer: {
    width: '100%',
    maxWidth: 320,
    zIndex: 1,
  },
  card: {
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
  iconContainer: {
    marginBottom: Spacing.md,
  },
  title: {
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  subtitle: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  shardsContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderNeon,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderNeon,
  },
  shardsLabel: {
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.sm,
  },
  nextWave: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  nextWaveLabel: {
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  nextWaveNumber: {
    color: Colors.primary,
  },
  hint: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
});

export default WaveTransitionScreen;
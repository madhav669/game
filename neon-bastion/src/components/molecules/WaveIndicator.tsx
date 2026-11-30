/**
 * WaveIndicator - Shows current wave and progress
 * Used in HUD top section
 */

import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { ProgressBar } from '../atoms/ProgressBar';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius } from '../../constants/theme';

interface WaveIndicatorProps {
  wave: number;
  maxWave?: number;
  progress?: number; // 0-1
  isBossWave?: boolean;
  testID?: string;
}

export const WaveIndicator = React.memo(function WaveIndicator({
  wave,
  maxWave = 999,
  progress = 0,
  isBossWave = false,
  testID = 'wave-indicator',
}: WaveIndicatorProps) {
  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.headerRow}>
        <View style={styles.waveLabel}>
          <NeonText variant="labelSm" style={styles.label} testID={`${testID}-label`}>
            {isBossWave ? 'BOSS WAVE' : 'WAVE'}
          </NeonText>
        </View>
        <View style={styles.waveNumber}>
          <NeonText variant="hudCounterLg" style={{ ...styles.number, color: isBossWave ? Colors.tertiary : Colors.primary }} testID={`${testID}-number`}>
            {wave}
          </NeonText>
          {maxWave > 0 && !isBossWave && (
            <NeonText variant="bodySm" style={styles.maxWave} testID={`${testID}-max`}>
              / {maxWave}
            </NeonText>
          )}
        </View>
      </View>

      {progress > 0 && !isBossWave && (
        <View style={styles.progressContainer} testID={`${testID}-progress-container`}>
          <ProgressBar
            progress={progress}
            color={isBossWave ? Colors.tertiary : Colors.primary}
            height={4}
            showGlow={true}
            testID={`${testID}-progress`}
          />
        </View>
      )}

      {isBossWave && (
        <View style={styles.bossBadge} testID={`${testID}-boss-badge`}>
          <Icon name="👑" size="xs" color={Colors.tertiary} testID={`${testID}-crown`} />
          <NeonText variant="labelSm" style={{ ...styles.bossText, color: Colors.tertiary }} testID={`${testID}-boss-text`}>
            BOSS INCOMING
          </NeonText>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    minWidth: 80,
    gap: Spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  waveLabel: {},
  label: {
    color: Colors.onSurfaceVariant,
  },
  waveNumber: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  number: {},
  maxWave: {
    color: Colors.onSurfaceVariant,
    marginLeft: 2,
  },
  progressContainer: {
    width: 80,
    marginTop: Spacing.xs,
  },
  bossBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: 'rgba(255, 184, 0, 0.15)',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.tertiary,
  },
  bossText: {},
});

export default WaveIndicator;
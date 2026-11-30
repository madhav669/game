/**
 * GameOverScreen - Full-screen game over overlay with stats and revive option
 */

import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { NeonCard } from '../atoms/NeonCard';
import { NeonButton } from '../atoms/NeonButton';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { ShardCounter } from '../molecules/ShardCounter';
import { Colors, Typography, Spacing, BorderRadius, Shadow, ZIndex } from '../../constants/theme';

export interface DamageBreakdown {
  turret: number;
  lightning: number;
  explosive: number;
  orbital: number;
  skill: number;
}

const DAMAGE_SOURCES: readonly {
  key: keyof DamageBreakdown;
  label: string;
  color: string;
}[] = [
  { key: 'turret', label: 'TURRET', color: Colors.primary },
  { key: 'lightning', label: 'LIGHTNING', color: '#7DF9FF' },
  { key: 'explosive', label: 'EXPLOSIVE', color: Colors.tertiary },
  { key: 'orbital', label: 'ORBITALS', color: Colors.neonPurple },
  { key: 'skill', label: 'SKILLS', color: Colors.secondary },
];

interface GameOverScreenProps {
  visible: boolean;
  wave: number;
  shards: number;
  highScore: number;
  totalShards: number;
  onRevive: () => void;
  onHub: () => void;
  reviveAvailable: boolean;
  damageBreakdown?: DamageBreakdown;
  onDoubleShards?: () => void;
  doubledShards?: boolean;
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
  damageBreakdown,
  onDoubleShards,
  doubledShards = false,
  testID = 'game-over-screen',
}: GameOverScreenProps) {
  if (!visible) return null;

  const isNewRecord = wave > highScore;
  const displayedShards = doubledShards ? shards * 2 : shards;
  const activeDamageSources = damageBreakdown
    ? DAMAGE_SOURCES.map((source) => ({
        ...source,
        amount: damageBreakdown[source.key] ?? 0,
      })).filter((item) => item.amount > 0)
    : [];
  const totalDamage = activeDamageSources.reduce((sum, item) => sum + item.amount, 0);
  const canDoubleShards = !doubledShards && shards > 0 && Boolean(onDoubleShards);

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
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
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
                <ShardCounter value={displayedShards} size="md" showLabel={false} testID="gameover-stat-shards-value" />
                {doubledShards && (
                  <NeonText variant="labelSm" style={styles.doubledBadge} testID="gameover-doubled-badge">
                    2× BONUS
                  </NeonText>
                )}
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

            {/* Damage Breakdown */}
            {totalDamage > 0 && (
              <View style={styles.breakdownCard} testID="gameover-damage-breakdown">
                <Text style={styles.breakdownTitle}>DAMAGE BREAKDOWN</Text>
                <View style={styles.breakdownList}>
                  {activeDamageSources.map((source) => {
                    const pct = Math.round((source.amount / totalDamage) * 100);
                    return (
                      <View key={source.key} style={styles.breakdownRow} testID={`gameover-dps-${source.key}`}>
                        <View style={styles.breakdownRowHeader}>
                          <Text style={[styles.breakdownLabel, { color: source.color }]}>
                            {source.label}
                          </Text>
                          <Text style={styles.breakdownPct}>{pct}%</Text>
                        </View>
                        <View style={styles.breakdownTrack}>
                          <View
                            style={[
                              styles.breakdownFill,
                              {
                                width: `${Math.max(4, pct)}%`,
                                backgroundColor: source.color,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Buttons */}
            <View style={styles.buttonGroup} testID="gameover-buttons">
              {canDoubleShards && onDoubleShards && (
                <NeonButton
                  onPress={onDoubleShards}
                  variant="primary"
                  size="lg"
                  fullWidth={true}
                  leftIcon={<Icon name="💎" size="md" color={Colors.tertiary} />}
                  style={styles.doubleShardsButton}
                  testID="gameover-double-shards"
                  accessibilityLabel="Watch ad for 2x run shards"
                >
                  <Text style={styles.doubleShardsText} numberOfLines={1}>
                    2× RUN SHARDS (AD)
                  </Text>
                </NeonButton>
              )}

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
        </ScrollView>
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
    maxWidth: 360,
    maxHeight: '90%',
    zIndex: 1,
  },
  scrollContent: {
    paddingVertical: Spacing.xs,
  },
  menuCard: {
    ...Shadow.neonGlow(Colors.secondary, 0.4),
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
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
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: Spacing.sm,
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
  doubledBadge: {
    color: Colors.tertiary,
    marginTop: Spacing.xs,
  },
  totalShards: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderNeon,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderNeon,
  },
  totalLabel: {
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.xs,
  },
  breakdownCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.DEFAULT,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  breakdownTitle: {
    ...Typography.labelSm,
    color: Colors.onSurfaceVariant,
    marginBottom: Spacing.sm,
  },
  breakdownList: {
    gap: Spacing.xs,
  },
  breakdownRow: {
    gap: 3,
  },
  breakdownRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    ...Typography.labelSm,
    fontSize: 10,
  },
  breakdownPct: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.onSurface,
  },
  breakdownTrack: {
    height: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHighest,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    borderRadius: BorderRadius.full,
  },
  buttonGroup: {
    gap: Spacing.sm,
  },
  doubleShardsButton: {
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.14)',
    ...Shadow.neonGlow(Colors.tertiary, 0.3),
  },
  doubleShardsText: {
    ...Typography.labelLg,
    color: Colors.tertiary,
    letterSpacing: 0.5,
  },
});

export default GameOverScreen;
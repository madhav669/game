import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView, Platform, StatusBar } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { getUpgradeCost, getResearchTime, formatCountdown, formatDuration } from '../services/TimeService';
import { NeonCard } from '../components/atoms/NeonCard';
import { NeonButton } from '../components/atoms/NeonButton';
import { ProgressBar } from '../components/atoms/ProgressBar';
import { StatDisplay } from '../components/molecules/StatDisplay';

const UPGRADE_DEFS: Array<{
  key: keyof MetaState['upgrades'];
  title: string;
  description: string;
  icon: (color: string) => React.ReactNode;
  statKey: string;
  formatValue: (level: number) => string;
}> = [
  {
    key: 'turretDamageLvl',
    title: 'TURRET DAMAGE',
    description: 'Increases bullet damage',
    icon: (color) => (
      <Canvas style={{ width: 32, height: 32 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 4);
            builder.lineTo(26, 20);
            builder.lineTo(6, 20);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 12);
            builder.lineTo(16, 24);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    statKey: 'DAMAGE',
    formatValue: (lvl) => `+${(lvl - 1) * 25}%`,
  },
  {
    key: 'fireRateLvl',
    title: 'FIRE RATE',
    description: 'Increases turret fire speed',
    icon: (color) => (
      <Canvas style={{ width: 32, height: 32 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 4);
            builder.lineTo(16, 20);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(8, 12);
            builder.lineTo(24, 12);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(12, 8);
            builder.lineTo(20, 16);
            builder.lineTo(12, 24);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    statKey: 'FIRE RATE',
    formatValue: (lvl) => `+${(lvl - 1) * 15}%`,
  },
  {
    key: 'coreHealthLvl',
    title: 'CORE HEALTH',
    description: 'Increases maximum core HP',
    icon: (color) => (
      <Canvas style={{ width: 32, height: 32 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 6);
            builder.lineTo(24, 14);
            builder.lineTo(16, 26);
            builder.lineTo(8, 14);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(12, 14);
            builder.lineTo(20, 14);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 10);
            builder.lineTo(16, 18);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    statKey: 'CORE HP',
    formatValue: (lvl) => `+${(lvl - 1) * 50}`,
  },
  {
    key: 'offlineCapHours',
    title: 'OFFLINE CAP',
    description: 'Extends offline earnings time limit',
    icon: (color) => (
      <Canvas style={{ width: 32, height: 32 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 4);
            builder.lineTo(20, 20);
            builder.lineTo(12, 20);
            builder.lineTo(12, 28);
            builder.lineTo(4, 20);
            builder.lineTo(4, 20);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 6);
            builder.lineTo(16, 16);
            builder.lineTo(24, 16);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 16);
            builder.lineTo(20, 20);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    statKey: 'MAX TIME',
    formatValue: (lvl) => `${lvl * 4}h`,
  },
];

interface MetaState {
  upgrades: {
    turretDamageLvl: number;
    fireRateLvl: number;
    coreHealthLvl: number;
    offlineCapHours: number;
  };
  shards: number;
  activeResearch: {
    upgradeKey: keyof MetaState['upgrades'];
    targetLevel: number;
    unlocksAt: number;
  } | null;
  startResearch: (upgradeKey: keyof MetaState['upgrades']) => boolean;
  completeResearchIfReady: () => boolean;
  canAffordUpgrade: (upgradeKey: keyof MetaState['upgrades']) => boolean;
}

export const LabScreen = React.memo(function LabScreen({ testID }: { testID?: string }) {
  const {
    upgrades,
    shards,
    activeResearch,
    startResearch,
    completeResearchIfReady,
    canAffordUpgrade,
  } = useMetaStore();

  const researchProgress = useSharedValue(0);

  useEffect(() => {
    if (activeResearch) {
      const total = activeResearch.unlocksAt - (Date.now() - getResearchTime(upgrades[activeResearch.upgradeKey] - 1));
      const elapsed = Date.now() - (activeResearch.unlocksAt - getResearchTime(upgrades[activeResearch.upgradeKey] - 1));
      researchProgress.value = Math.max(0, Math.min(1, elapsed / getResearchTime(upgrades[activeResearch.upgradeKey] - 1)));
    } else {
      researchProgress.value = 0;
    }
  }, [activeResearch, upgrades]);

  const checkResearch = () => {
    completeResearchIfReady();
  };

  useEffect(() => {
    const interval = setInterval(checkResearch, 1000);
    return () => clearInterval(interval);
  }, [activeResearch]);

  const handleUpgradePress = (key: keyof MetaState['upgrades']) => {
    if (activeResearch) return;
    if (!canAffordUpgrade(key)) return;
    startResearch(key);
  };

  return (
    <SafeAreaView style={styles.container} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.title}>RESEARCH LAB</Text>
        <View style={styles.shardDisplay}>
          <Canvas style={{ width: 20, height: 20 }}>
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                builder.moveTo(10, 2);
                builder.lineTo(17, 10);
                builder.lineTo(10, 18);
                builder.lineTo(3, 10);
                builder.close();
                return builder.detach();
              })()}
              color={Colors.shard}
              style="fill"
            />
          </Canvas>
          <Text style={[styles.shardText, { fontVariant: ['tabular-nums'] }]}>{shards.toLocaleString()}</Text>
        </View>
      </View>

      {activeResearch && (
        <NeonCard style={styles.activeResearchCard} variant="elevated">
          <View style={styles.activeResearchHeader}>
            <Text style={styles.activeResearchLabel}>RESEARCH IN PROGRESS</Text>
            <Text style={styles.activeResearchTimer}>{formatCountdown(activeResearch.unlocksAt - Date.now())}</Text>
          </View>
          <View style={styles.activeResearchInfo}>
            <Text style={styles.activeResearchTitle}>
              {UPGRADE_DEFS.find((d) => d.key === activeResearch.upgradeKey)?.title}
            </Text>
            <Text style={styles.activeResearchLevel}>
              Level {upgrades[activeResearch.upgradeKey]} → {activeResearch.targetLevel}
            </Text>
          </View>
          <ProgressBar
            progress={researchProgress.value}
            height={8}
            backgroundColor={Colors.bg}
            color={Colors.primary}
            showGlow
          />
          <View style={styles.skipButtonRow}>
            <NeonButton
              variant="ghost"
              size="sm"
              onPress={() => {}}
              testID="lab-skip-research"
              disabled
            >
              SKIP (Ad)
            </NeonButton>
          </View>
        </NeonCard>
      )}

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        testID={`${testID || 'lab'}-list`}
      >
        {UPGRADE_DEFS.map((def) => {
          const currentLevel = upgrades[def.key];
          const cost = getUpgradeCost(def.key, currentLevel);
          const canAfford = canAffordUpgrade(def.key);
          const isResearching = activeResearch?.upgradeKey === def.key;
          const isMaxLevel = currentLevel >= 10;

          return (
            <NeonCard
              key={def.key}
              style={styles.upgradeCard}
              variant={isResearching ? 'glow' : 'default'}
              testID={`lab-upgrade-${def.key}`}
            >
              <View style={styles.upgradeHeader}>
                <View style={styles.upgradeIcon}>{def.icon(Colors.primary)}</View>
                <View style={styles.upgradeInfo}>
                  <Text style={styles.upgradeTitle}>{def.title}</Text>
                  <Text style={styles.upgradeDesc}>{def.description}</Text>
                </View>
                <View style={styles.upgradeLevel}>
                  <Text style={styles.levelLabel}>LVL</Text>
                  <Text style={[styles.levelValue, { fontVariant: ['tabular-nums'] }]}>
                    {isMaxLevel ? 'MAX' : currentLevel}
                  </Text>
                </View>
              </View>

              <View style={styles.upgradeStatRow}>
                <StatDisplay
                  label={def.statKey}
                  value={def.formatValue(currentLevel)}
                  valueColor={Colors.primary}
                  testID={`lab-stat-${def.key}`}
                />
                {isMaxLevel ? (
                  <Text style={styles.maxLevelText}>MAX LEVEL REACHED</Text>
                ) : (
                  <>
                    <StatDisplay
                      label="NEXT"
                      value={def.formatValue(currentLevel + 1)}
                      valueColor={Colors.textMuted}
                      testID={`lab-stat-next-${def.key}`}
                    />
                    <TouchableOpacity
                      style={[
                        styles.upgradeButton,
                        !canAfford && styles.upgradeButtonDisabled,
                        isResearching && styles.upgradeButtonResearching,
                      ]}
                      onPress={() => handleUpgradePress(def.key)}
                      disabled={!canAfford || isResearching || isMaxLevel}
                      testID={`lab-btn-${def.key}`}
                      accessibilityLabel={`Upgrade ${def.title} to level ${currentLevel + 1}`}
                    >
                      <Text
                        style={[
                          styles.upgradeButtonText,
                          !canAfford && styles.upgradeButtonTextDisabled,
                        ]}
                      >
                        {isResearching ? 'RESEARCHING...' : cost.toLocaleString()}
                      </Text>
                      {!isResearching && (
                        <View style={styles.costIcon}>
                          <Canvas style={{ width: 16, height: 16 }}>
                            <Path
                              path={(() => {
                                const builder = Skia.PathBuilder.Make();
                                builder.moveTo(8, 2);
                                builder.lineTo(15, 10);
                                builder.lineTo(8, 18);
                                builder.lineTo(1, 10);
                                builder.close();
                                return builder.detach();
                              })()}
                              color={canAfford ? Colors.shard : Colors.textMuted}
                              style="fill"
                            />
                          </Canvas>
                        </View>
                      )}
                    </TouchableOpacity>
                  </>
                )}
              </View>

              {!isMaxLevel && !isResearching && (
                <View style={styles.upgradeTime}>
                  <Text style={styles.timeLabel}>RESEARCH TIME</Text>
                  <Text style={[styles.timeValue, { fontVariant: ['tabular-nums'] }]}>
                    {formatDuration(getResearchTime(currentLevel) / 1000)}
                  </Text>
                </View>
              )}
            </NeonCard>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md + (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.xs,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  shardDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  shardText: {
    ...Typography.hudCounterMd,
    color: Colors.shard,
  },
  activeResearchCard: {
    marginBottom: Spacing.lg,
  },
  activeResearchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  activeResearchLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  activeResearchTimer: {
    ...Typography.hudCounterMd,
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  activeResearchInfo: {
    marginBottom: Spacing.md,
  },
  activeResearchTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  activeResearchLevel: {
    ...Typography.bodyMd,
    color: Colors.textMuted,
  },
  skipButtonRow: {
    alignItems: 'flex-end',
  },
  listContent: {
    paddingBottom: 100,
  },
  upgradeCard: {
    marginBottom: Spacing.md,
  },
  upgradeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  upgradeIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeInfo: {
    flex: 1,
  },
  upgradeTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  upgradeDesc: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  upgradeLevel: {
    alignItems: 'flex-end',
  },
  levelLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  levelValue: {
    ...Typography.h2,
    color: Colors.primary,
  },
  upgradeStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    minWidth: 120,
    justifyContent: 'center',
  },
  upgradeButtonDisabled: {
    borderColor: Colors.border,
    backgroundColor: Colors.bg,
    opacity: 0.5,
  },
  upgradeButtonResearching: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
  },
  upgradeButtonText: {
    ...Typography.labelMd,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  upgradeButtonTextDisabled: {
    color: Colors.textMuted,
  },
  costIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  maxLevelText: {
    ...Typography.labelMd,
    color: Colors.success,
    textTransform: 'uppercase',
  },
  upgradeTime: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  timeValue: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
});
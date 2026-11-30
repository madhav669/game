import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  Platform,
  StatusBar,
} from 'react-native';
import { Canvas, Path, Skia, SkPath } from '@shopify/react-native-skia';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import {
  UpgradeKey,
  getUpgradeCost,
  getResearchTime,
  formatCountdown,
  formatDuration,
} from '../services/TimeService';
import { showRewardedAd } from '../services/AdService';
import { playHaptic } from '../services/AudioHapticsService';
import { NeonCard } from '../components/atoms/NeonCard';
import { NeonButton } from '../components/atoms/NeonButton';
import { ProgressBar } from '../components/atoms/ProgressBar';
import { StatDisplay } from '../components/molecules/StatDisplay';

type LabTab = 'workshop' | 'research';

function makePath(draw: (b: ReturnType<typeof Skia.PathBuilder.Make>) => void): SkPath {
  const b = Skia.PathBuilder.Make();
  draw(b);
  return b.detach();
}

const SHARD_ICON_PATH = makePath((b) => {
  b.moveTo(10, 2);
  b.lineTo(17, 10);
  b.lineTo(10, 18);
  b.lineTo(3, 10);
  b.close();
});

const GEM_ICON_PATH = makePath((b) => {
  b.moveTo(10, 2);
  b.lineTo(18, 9);
  b.lineTo(10, 17);
  b.lineTo(2, 9);
  b.close();
});

const ICON_PATHS: Record<UpgradeKey, SkPath[]> = {
  turretDamageLvl: [
    makePath((b) => {
      b.moveTo(16, 4);
      b.lineTo(26, 22);
      b.lineTo(6, 22);
      b.close();
    }),
    makePath((b) => {
      b.moveTo(16, 12);
      b.lineTo(16, 26);
    }),
  ],
  fireRateLvl: [
    makePath((b) => {
      b.moveTo(18, 4);
      b.lineTo(10, 17);
      b.lineTo(17, 17);
      b.lineTo(14, 28);
      b.lineTo(23, 14);
      b.lineTo(16, 14);
      b.close();
    }),
  ],
  coreHealthLvl: [
    makePath((b) => {
      b.moveTo(16, 5);
      b.lineTo(25, 14);
      b.lineTo(16, 27);
      b.lineTo(7, 14);
      b.close();
    }),
    makePath((b) => {
      b.moveTo(12, 15);
      b.lineTo(20, 15);
      b.moveTo(16, 11);
      b.lineTo(16, 19);
    }),
  ],
  critChanceLvl: [
    makePath((b) => {
      b.addCircle(16, 16, 10);
    }),
    makePath((b) => {
      b.moveTo(16, 3);
      b.lineTo(16, 9);
      b.moveTo(16, 23);
      b.lineTo(16, 29);
      b.moveTo(3, 16);
      b.lineTo(9, 16);
      b.moveTo(23, 16);
      b.lineTo(29, 16);
    }),
  ],
  shieldCapacityLvl: [
    makePath((b) => {
      b.moveTo(16, 4);
      b.lineTo(26, 9);
      b.lineTo(24, 20);
      b.lineTo(16, 28);
      b.lineTo(8, 20);
      b.lineTo(6, 9);
      b.close();
    }),
  ],
  shardBonusLvl: [
    makePath((b) => {
      b.moveTo(16, 3);
      b.lineTo(26, 16);
      b.lineTo(16, 29);
      b.lineTo(6, 16);
      b.close();
    }),
    makePath((b) => {
      b.moveTo(16, 9);
      b.lineTo(21, 16);
      b.lineTo(16, 23);
      b.lineTo(11, 16);
      b.close();
    }),
  ],
  offlineCapHours: [
    makePath((b) => {
      b.addCircle(16, 16, 11);
    }),
    makePath((b) => {
      b.moveTo(16, 9);
      b.lineTo(16, 16);
      b.lineTo(22, 19);
    }),
  ],
};

interface UpgradeDef {
  key: UpgradeKey;
  title: string;
  description: string;
  statKey: string;
  maxLevel: number;
  accentColor: string;
  formatValue: (level: number) => string;
}

const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'turretDamageLvl',
    title: 'TURRET DAMAGE',
    description: 'Increases base bullet damage',
    statKey: 'DAMAGE',
    maxLevel: 50,
    accentColor: Colors.primary,
    formatValue: (lvl) => `+${(lvl - 1) * 20}%`,
  },
  {
    key: 'fireRateLvl',
    title: 'FIRE RATE',
    description: 'Increases turret firing speed',
    statKey: 'FIRE RATE',
    maxLevel: 50,
    accentColor: Colors.primary,
    formatValue: (lvl) => `+${(lvl - 1) * 15}%`,
  },
  {
    key: 'coreHealthLvl',
    title: 'CORE HEALTH',
    description: 'Increases maximum core HP',
    statKey: 'CORE HP',
    maxLevel: 50,
    accentColor: Colors.emeraldGreen,
    formatValue: (lvl) => `+${(lvl - 1) * 25}%`,
  },
  {
    key: 'critChanceLvl',
    title: 'CRIT CHANCE',
    description: 'Increases critical hit probability',
    statKey: 'CRIT',
    maxLevel: 30,
    accentColor: Colors.secondary,
    formatValue: (lvl) => `+${(lvl - 1) * 2}%`,
  },
  {
    key: 'shieldCapacityLvl',
    title: 'SHIELD CAPACITY',
    description: 'Boosts regenerating energy shield',
    statKey: 'SHIELD',
    maxLevel: 50,
    accentColor: Colors.primary,
    formatValue: (lvl) => `+${(lvl - 1) * 30}`,
  },
  {
    key: 'shardBonusLvl',
    title: 'SHARD BONUS',
    description: 'Increases shard drops from enemies',
    statKey: 'SHARDS',
    maxLevel: 40,
    accentColor: Colors.shard,
    formatValue: (lvl) => `+${(lvl - 1) * 15}%`,
  },
  {
    key: 'offlineCapHours',
    title: 'OFFLINE CAP',
    description: 'Extends offline earnings duration',
    statKey: 'MAX TIME',
    maxLevel: 24,
    accentColor: Colors.neonPurple,
    formatValue: (lvl) => `${lvl}h`,
  },
];

function getBulkUpgradeCost(
  key: UpgradeKey,
  currentLevel: number,
  count: 1 | 5,
  maxLevel: number
): { totalCost: number; steps: number } {
  let totalCost = 0;
  let steps = 0;
  for (let i = 0; i < count; i++) {
    if (currentLevel + i >= maxLevel) break;
    totalCost += getUpgradeCost(key, currentLevel + i);
    steps++;
  }
  return { totalCost, steps };
}

function renderUpgradeIcon(key: UpgradeKey, color: string) {
  const paths = ICON_PATHS[key];
  return (
    <Canvas style={{ width: 32, height: 32 }}>
      {paths.map((p, idx) => (
        <Path key={idx} path={p} color={color} style="stroke" strokeWidth={2} />
      ))}
    </Canvas>
  );
}

export const LabScreen = React.memo(function LabScreen({ testID }: { testID?: string }) {
  const {
    upgrades,
    shards,
    gems,
    activeResearch,
    startResearch,
    completeResearchIfReady,
    buyWorkshopUpgrade,
    rushResearchWithGems,
    skipResearchWithAd,
  } = useMetaStore();

  const [activeTab, setActiveTab] = useState<LabTab>('workshop');
  const [bulkCount, setBulkCount] = useState<1 | 5>(1);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
      completeResearchIfReady();
    }, 1000);
    return () => clearInterval(interval);
  }, [completeResearchIfReady]);

  const researchProgress = useMemo(() => {
    if (!activeResearch) return 0;
    const baseLevel = Math.max(1, activeResearch.targetLevel - 1);
    const totalMs = Math.max(1000, getResearchTime(baseLevel));
    const startedAt = activeResearch.unlocksAt - totalMs;
    return Math.max(0, Math.min(1, (now - startedAt) / totalMs));
  }, [activeResearch, now]);

  const rushGemCost = useMemo(() => {
    if (!activeResearch) return 0;
    const remainingMin = Math.max(0, activeResearch.unlocksAt - now) / 60000;
    return Math.max(5, Math.ceil(remainingMin * 2));
  }, [activeResearch, now]);

  const handleWorkshopBuy = (key: UpgradeKey) => {
    const purchased = buyWorkshopUpgrade(key, bulkCount);
    if (purchased) {
      playHaptic('light');
    }
  };

  const handleStartResearch = (key: UpgradeKey) => {
    if (activeResearch) return;
    if (startResearch(key)) {
      playHaptic('medium');
    }
  };

  const handleRushGems = () => {
    if (!activeResearch) return;
    if (rushResearchWithGems()) {
      playHaptic('notification');
    }
  };

  const handleSkipAd = () => {
    if (!activeResearch) return;
    showRewardedAd(() => {
      skipResearchWithAd();
      playHaptic('light');
    });
  };

  const activeResearchDef = activeResearch
    ? UPGRADE_DEFS.find((d) => d.key === activeResearch.upgradeKey)
    : null;

  return (
    <SafeAreaView style={styles.container} testID={testID}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>WORKSHOP & LAB</Text>
        <View style={styles.currencyRow}>
          <View style={styles.currencyPill}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={SHARD_ICON_PATH} color={Colors.shard} style="fill" />
            </Canvas>
            <Text style={[styles.shardText, { fontVariant: ['tabular-nums'] }]}>
              {shards.toLocaleString()}
            </Text>
          </View>
          <View style={styles.currencyPill}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={GEM_ICON_PATH} color={Colors.gem} style="fill" />
            </Canvas>
            <Text style={[styles.gemText, { fontVariant: ['tabular-nums'] }]}>
              {gems.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>

      {/* Segmented Top Tabs */}
      <View style={styles.segmentContainer} testID="lab-segmented-tabs">
        {(['workshop', 'research'] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.segmentTab, isActive && styles.segmentTabActive]}
              onPress={() => {
                setActiveTab(tab);
                playHaptic('selection');
              }}
              activeOpacity={0.8}
              testID={`lab-tab-${tab}`}
            >
              <Text style={[styles.segmentTabText, isActive && styles.segmentTabTextActive]}>
                {tab === 'workshop' ? 'WORKSHOP' : 'RESEARCH'}
              </Text>
              {tab === 'research' && activeResearch && (
                <View style={styles.activeDot} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'workshop' ? (
        <>
          {/* Bulk Buy Bar */}
          <View style={styles.workshopToolbar}>
            <Text style={styles.toolbarLabel}>INSTANT UPGRADES</Text>
            <View style={styles.bulkToggle}>
              {([1, 5] as const).map((count) => {
                const selected = bulkCount === count;
                return (
                  <TouchableOpacity
                    key={count}
                    style={[styles.bulkChip, selected && styles.bulkChipActive]}
                    onPress={() => {
                      setBulkCount(count);
                      playHaptic('selection');
                    }}
                    testID={`lab-bulk-${count}`}
                  >
                    <Text style={[styles.bulkChipText, selected && styles.bulkChipTextActive]}>
                      ×{count}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            testID={`${testID || 'lab'}-workshop-list`}
          >
            {UPGRADE_DEFS.map((def) => {
              const currentLevel = upgrades[def.key] ?? 1;
              const isMaxLevel = currentLevel >= def.maxLevel;
              const { totalCost, steps } = getBulkUpgradeCost(
                def.key,
                currentLevel,
                bulkCount,
                def.maxLevel
              );
              const canAfford = !isMaxLevel && steps > 0 && shards >= totalCost;
              const nextLevel = Math.min(def.maxLevel, currentLevel + Math.max(1, steps));

              return (
                <NeonCard
                  key={def.key}
                  style={styles.upgradeCard}
                  variant="default"
                  testID={`lab-workshop-${def.key}`}
                >
                  <View style={styles.upgradeHeader}>
                    <View style={[styles.upgradeIcon, { borderColor: `${def.accentColor}44` }]}>
                      {renderUpgradeIcon(def.key, def.accentColor)}
                    </View>
                    <View style={styles.upgradeInfo}>
                      <Text style={styles.upgradeTitle}>{def.title}</Text>
                      <Text style={styles.upgradeDesc}>{def.description}</Text>
                    </View>
                    <View style={styles.upgradeLevel}>
                      <Text style={styles.levelLabel}>LVL</Text>
                      <Text
                        style={[
                          styles.levelValue,
                          { color: def.accentColor, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {isMaxLevel ? 'MAX' : currentLevel}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.upgradeStatRow}>
                    <StatDisplay
                      label={def.statKey}
                      value={def.formatValue(currentLevel)}
                      valueColor={def.accentColor}
                      testID={`lab-stat-${def.key}`}
                    />
                    {isMaxLevel ? (
                      <Text style={styles.maxLevelText}>MAX LEVEL REACHED</Text>
                    ) : (
                      <>
                        <StatDisplay
                          label={steps > 1 ? `NEXT (+${steps})` : 'NEXT'}
                          value={def.formatValue(nextLevel)}
                          valueColor={Colors.textMuted}
                          testID={`lab-stat-next-${def.key}`}
                        />
                        <NeonButton
                          title={`${totalCost.toLocaleString()} SHARDS`}
                          variant="primary"
                          size="sm"
                          disabled={!canAfford}
                          onPress={() => handleWorkshopBuy(def.key)}
                          testID={`lab-buy-${def.key}`}
                          accessibilityLabel={`Buy ${steps} ${def.title} upgrade for ${totalCost} shards`}
                        />
                      </>
                    )}
                  </View>
                </NeonCard>
              );
            })}
          </ScrollView>
        </>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          testID={`${testID || 'lab'}-research-list`}
        >
          {activeResearch ? (
            <NeonCard
              style={styles.activeResearchCard}
              variant="elevated"
              testID="lab-active-research"
            >
              <View style={styles.activeResearchHeader}>
                <Text style={styles.activeResearchLabel}>RESEARCH IN PROGRESS</Text>
                <Text style={styles.activeResearchTimer} testID="lab-research-timer">
                  {formatCountdown(Math.max(0, activeResearch.unlocksAt - now))}
                </Text>
              </View>
              <View style={styles.activeResearchInfo}>
                <Text style={styles.activeResearchTitle}>
                  {activeResearchDef?.title ?? activeResearch.upgradeKey}
                </Text>
                <Text style={styles.activeResearchLevel}>
                  Level {upgrades[activeResearch.upgradeKey]} → {activeResearch.targetLevel}
                </Text>
              </View>
              <ProgressBar
                progress={researchProgress}
                height={8}
                backgroundColor={Colors.bg}
                color={Colors.primary}
                showGlow
              />
              <View style={styles.researchActionsRow}>
                <NeonButton
                  title={`⚡ RUSH (${rushGemCost}💎)`}
                  variant="secondary"
                  size="sm"
                  onPress={handleRushGems}
                  disabled={gems < rushGemCost}
                  style={styles.researchActionBtn}
                  testID="lab-rush-research"
                />
                <NeonButton
                  title="🎬 -30M (AD)"
                  variant="primary"
                  size="sm"
                  onPress={handleSkipAd}
                  style={styles.researchActionBtn}
                  testID="lab-skip-research"
                />
              </View>
            </NeonCard>
          ) : (
            <NeonCard style={styles.emptyResearchCard} variant="default">
              <Text style={styles.emptyResearchTitle}>LAB IDLE</Text>
              <Text style={styles.emptyResearchSubtitle}>
                Start timed research below for bonus permanent levels without spending Workshop budget.
              </Text>
            </NeonCard>
          )}

          {UPGRADE_DEFS.map((def) => {
            const currentLevel = upgrades[def.key] ?? 1;
            const cost = getUpgradeCost(def.key, currentLevel);
            const canAfford = shards >= cost && !activeResearch;
            const isResearching = activeResearch?.upgradeKey === def.key;
            const isMaxLevel = currentLevel >= def.maxLevel;

            return (
              <NeonCard
                key={def.key}
                style={styles.upgradeCard}
                variant={isResearching ? 'glow' : 'default'}
                testID={`lab-research-${def.key}`}
              >
                <View style={styles.upgradeHeader}>
                  <View style={styles.upgradeIcon}>{renderUpgradeIcon(def.key, def.accentColor)}</View>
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
                    valueColor={def.accentColor}
                  />
                  {isMaxLevel ? (
                    <Text style={styles.maxLevelText}>MAX LEVEL REACHED</Text>
                  ) : (
                    <NeonButton
                      title={
                        isResearching
                          ? 'RESEARCHING...'
                          : `${cost.toLocaleString()} SHARDS`
                      }
                      variant={isResearching ? 'ghost' : 'primary'}
                      size="sm"
                      disabled={!canAfford || isResearching}
                      onPress={() => handleStartResearch(def.key)}
                      testID={`lab-research-btn-${def.key}`}
                    />
                  )}
                </View>

                {!isMaxLevel && !isResearching && (
                  <View style={styles.upgradeTime}>
                    <Text style={styles.timeLabel}>RESEARCH TIME</Text>
                    <Text style={[styles.timeValue, { fontVariant: ['tabular-nums'] }]}>
                      {formatDuration(Math.floor(getResearchTime(currentLevel) / 1000))}
                    </Text>
                  </View>
                )}
              </NeonCard>
            );
          })}
        </ScrollView>
      )}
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
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  currencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
  },
  shardText: {
    ...Typography.hudCounterMd,
    color: Colors.shard,
  },
  gemText: {
    ...Typography.hudCounterMd,
    color: Colors.gem,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: 4,
    gap: 4,
    marginBottom: Spacing.md,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  segmentTabActive: {
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
    borderWidth: 1,
    borderColor: Colors.primary,
    ...Shadow.neonGlow(Colors.primary, 0.2),
  },
  segmentTabText: {
    ...Typography.labelMd,
    color: Colors.textMuted,
  },
  segmentTabTextActive: {
    color: Colors.primary,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.tertiary,
  },
  workshopToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  toolbarLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  bulkToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: 2,
    gap: 2,
  },
  bulkChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  bulkChipActive: {
    backgroundColor: Colors.primary,
  },
  bulkChipText: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  bulkChipTextActive: {
    color: Colors.bg,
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
  researchActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  researchActionBtn: {
    flex: 1,
  },
  emptyResearchCard: {
    marginBottom: Spacing.md,
    alignItems: 'center',
  },
  emptyResearchTitle: {
    ...Typography.labelMd,
    color: Colors.primary,
    marginBottom: Spacing.xs,
  },
  emptyResearchSubtitle: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    textAlign: 'center',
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
    borderColor: Colors.borderNeon,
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
  maxLevelText: {
    ...Typography.labelMd,
    color: Colors.success,
  },
  upgradeTime: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  timeValue: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
});

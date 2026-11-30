import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Animated,
  Platform,
  StatusBar,
} from 'react-native';
import { Canvas, Path, Skia, SkPath } from '@shopify/react-native-skia';
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../constants/theme';
import {
  useMetaStore,
  CrateSlot,
  ModuleItem,
  ModuleRarity,
  ModuleSlot,
  ModuleStatKey,
} from '../store/useMetaStore';
import { getCrateRewards, formatCountdown } from '../services/TimeService';
import { showRewardedAd } from '../services/AdService';
import { playHaptic } from '../services/AudioHapticsService';
import { NeonCard } from '../components/atoms/NeonCard';
import { NeonButton } from '../components/atoms/NeonButton';
import { ProgressBar } from '../components/atoms/ProgressBar';

type VaultTab = 'modules' | 'crates';

const MODULE_SLOT_DEFS: { slot: ModuleSlot; label: string }[] = [
  { slot: 'core', label: 'CORE' },
  { slot: 'cannon', label: 'CANNON' },
  { slot: 'generator', label: 'GEN' },
  { slot: 'aux', label: 'AUX' },
];

const MODULE_RARITY_COLORS: Record<ModuleRarity, string> = {
  common: Colors.textMuted,
  rare: Colors.primary,
  epic: Colors.tertiary,
  legendary: Colors.secondary,
};

const CRATE_RARITY_COLORS: Record<'common' | 'rare' | 'epic', string> = {
  common: Colors.textMuted,
  rare: Colors.primary,
  epic: Colors.tertiary,
};

function makePath(draw: (b: ReturnType<typeof Skia.PathBuilder.Make>) => void): SkPath {
  const b = Skia.PathBuilder.Make();
  draw(b);
  return b.detach();
}

const SHARD_PATH = makePath((b) => {
  b.moveTo(9, 2);
  b.lineTo(16, 10);
  b.lineTo(9, 18);
  b.lineTo(2, 10);
  b.close();
});

const GEM_PATH = makePath((b) => {
  b.moveTo(9, 2);
  b.lineTo(16, 8);
  b.lineTo(9, 16);
  b.lineTo(2, 8);
  b.close();
});

const HEX_CRATE_PATH = makePath((b) => {
  b.moveTo(24, 6);
  b.lineTo(40, 15);
  b.lineTo(40, 33);
  b.lineTo(24, 42);
  b.lineTo(8, 33);
  b.lineTo(8, 15);
  b.close();
});

const CRATE_LID_PATH = makePath((b) => {
  b.moveTo(8, 15);
  b.lineTo(24, 24);
  b.lineTo(40, 15);
  b.moveTo(24, 24);
  b.lineTo(24, 42);
});

const REWARD_SHARD_PATH = makePath((b) => {
  b.moveTo(7, 2);
  b.lineTo(13, 8);
  b.lineTo(7, 14);
  b.lineTo(1, 8);
  b.close();
});

const REWARD_GEM_PATH = makePath((b) => {
  b.moveTo(7, 2);
  b.lineTo(13, 7);
  b.lineTo(7, 13);
  b.lineTo(1, 7);
  b.close();
});

const PARTICLE_DOT_PATH = makePath((b) => {
  b.addCircle(4, 4, 4);
});

function formatModuleStat(statKey: ModuleStatKey, value: number): string {
  switch (statKey) {
    case 'damageMult':
      return `+${Math.round(value * 100)}% DMG`;
    case 'fireRateMult':
      return `+${Math.round(value * 100)}% SPD`;
    case 'hpBonus':
      return `+${Math.round(value)} HP`;
    case 'shieldBonus':
      return `+${Math.round(value)} SHD`;
    case 'shardMult':
      return `+${Math.round(value * 100)}% SHARDS`;
    case 'critBonus':
      return `+${Math.round(value * 100)}% CRIT`;
  }
}

function getSlotLabel(slot: ModuleSlot): string {
  return MODULE_SLOT_DEFS.find((d) => d.slot === slot)?.label ?? slot.toUpperCase();
}

export const VaultScreen = React.memo(function VaultScreen({ testID }: { testID?: string }) {
  const {
    crates,
    startCrateUnlock,
    skipCrateTimerWithAd,
    claimCrate,
    shards,
    gems,
    modulesInventory,
    equippedModules,
    pityCounter,
    pullModules,
    equipModule,
    unequipModule,
    upgradeModule,
  } = useMetaStore();

  const [activeTab, setActiveTab] = useState<VaultTab>('modules');
  const [latestPulls, setLatestPulls] = useState<ModuleItem[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [claimAnimations, setClaimAnimations] = useState<Record<number, Animated.Value>>({});
  const [particleAnimations, setParticleAnimations] = useState<Record<number, Animated.Value>>({});

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const handlePull = (count: 1 | 10) => {
    const pulled = pullModules(count);
    if (pulled && pulled.length > 0) {
      setLatestPulls(pulled);
      const hasEpicPlus = pulled.some((m) => m.rarity === 'epic' || m.rarity === 'legendary');
      playHaptic(hasEpicPlus ? 'notification' : 'medium');
    }
  };

  const handleEquip = (modId: string) => {
    equipModule(modId);
    playHaptic('selection');
  };

  const handleUpgradeModule = (modId: string) => {
    if (upgradeModule(modId)) {
      playHaptic('light');
    }
  };

  const handleStartUnlock = (index: number) => {
    if (startCrateUnlock(index)) {
      playHaptic('light');
    }
  };

  const handleSkipTimer = (index: number) => {
    showRewardedAd(() => {
      skipCrateTimerWithAd(index);
      playHaptic('light');
    });
  };

  const handleClaim = (index: number) => {
    const reward = claimCrate(index);
    if (reward) {
      playHaptic('notification');
      const anim = new Animated.Value(0);
      setClaimAnimations((prev) => ({ ...prev, [index]: anim }));
      Animated.timing(anim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start(() => {
        setClaimAnimations((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      });

      const particleAnim = new Animated.Value(0);
      setParticleAnimations((prev) => ({ ...prev, [index]: particleAnim }));
      Animated.timing(particleAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }).start(() => {
        setParticleAnimations((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      });
    }
  };

  const emptyCrateCount = crates.filter((c) => c === null).length;
  const pullsUntilEpic = Math.max(1, 10 - pityCounter);
  const equippedIdSet = new Set(
    Object.values(equippedModules).filter((id): id is string => Boolean(id))
  );

  return (
    <SafeAreaView style={styles.container} testID={testID}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>VAULT</Text>
        <View style={styles.currencyRow}>
          <View style={styles.currencyItem}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={SHARD_PATH} color={Colors.shard} style="fill" />
            </Canvas>
            <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>
              {shards.toLocaleString()}
            </Text>
          </View>
          <View style={styles.currencyItem}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={GEM_PATH} color={Colors.gem} style="fill" />
            </Canvas>
            <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>
              {gems.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>

      {/* Segmented Top Tabs */}
      <View style={styles.segmentContainer} testID="vault-segmented-tabs">
        {(['modules', 'crates'] as const).map((tab) => {
          const isActive = activeTab === tab;
          const readyCrates = crates.filter((c) => c?.status === 'ready').length;
          return (
            <TouchableOpacity
              key={tab}
              style={[styles.segmentTab, isActive && styles.segmentTabActive]}
              onPress={() => {
                setActiveTab(tab);
                playHaptic('selection');
              }}
              activeOpacity={0.8}
              testID={`vault-tab-${tab}`}
            >
              <Text style={[styles.segmentTabText, isActive && styles.segmentTabTextActive]}>
                {tab === 'modules' ? 'MODULES' : 'CRATES'}
              </Text>
              {tab === 'crates' && readyCrates > 0 && <View style={styles.readyBadgeDot} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {activeTab === 'modules' ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          testID="vault-modules-scroll"
        >
          {/* Equipped Module Slots */}
          <Text style={styles.sectionLabel}>EQUIPPED LOADOUT</Text>
          <View style={styles.equippedGrid} testID="vault-equipped-slots">
            {MODULE_SLOT_DEFS.map(({ slot, label }) => {
              const equippedId = equippedModules[slot];
              const equippedMod = equippedId
                ? modulesInventory.find((m) => m.id === equippedId) ?? null
                : null;
              const borderColor = equippedMod
                ? MODULE_RARITY_COLORS[equippedMod.rarity]
                : Colors.outlineVariant;

              return (
                <TouchableOpacity
                  key={slot}
                  style={[
                    styles.equippedSlotCard,
                    { borderColor },
                    equippedMod && Shadow.neonGlow(borderColor, 0.2),
                  ]}
                  onPress={() => {
                    if (equippedMod) {
                      unequipModule(slot);
                      playHaptic('selection');
                    }
                  }}
                  disabled={!equippedMod}
                  activeOpacity={0.8}
                  testID={`vault-equipped-slot-${slot}`}
                >
                  <View style={styles.equippedSlotTop}>
                    <Text style={styles.equippedSlotLabel}>{label}</Text>
                    {equippedMod && (
                      <Text style={[styles.equippedRarityTag, { color: borderColor }]}>
                        {equippedMod.rarity.toUpperCase()}
                      </Text>
                    )}
                  </View>
                  {equippedMod ? (
                    <>
                      <Text style={styles.equippedModName} numberOfLines={1}>
                        {equippedMod.name}
                      </Text>
                      <Text style={[styles.equippedModBonus, { color: borderColor }]}>
                        {formatModuleStat(equippedMod.statKey, equippedMod.statValue)}
                      </Text>
                      <Text style={styles.equippedTapHint}>LVL {equippedMod.level} • TAP TO REMOVE</Text>
                    </>
                  ) : (
                    <Text style={styles.emptyEquippedText}>EMPTY SLOT</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Supply Drop Banner */}
          <NeonCard style={styles.supplyDropCard} variant="elevated" testID="vault-supply-drop">
            <View style={styles.supplyDropHeader}>
              <View>
                <Text style={styles.supplyDropTitle}>SUPPLY DROP</Text>
                <Text style={styles.supplyDropSubtitle} testID="vault-pity-counter">
                  Epic guaranteed in {pullsUntilEpic} {pullsUntilEpic === 1 ? 'pull' : 'pulls'}
                </Text>
              </View>
              <View style={styles.pityPill}>
                <Text style={styles.pityPillText}>{pityCounter}/10 PITY</Text>
              </View>
            </View>

            <View style={styles.pullButtonsRow}>
              <NeonButton
                title="PULL ×1 (50💎)"
                variant="primary"
                size="sm"
                disabled={gems < 50}
                onPress={() => handlePull(1)}
                style={styles.pullBtn}
                testID="vault-pull-1"
              />
              <NeonButton
                title="PULL ×10 (450💎)"
                variant="secondary"
                size="sm"
                disabled={gems < 450}
                onPress={() => handlePull(10)}
                style={styles.pullBtn}
                testID="vault-pull-10"
              />
            </View>

            {latestPulls.length > 0 && (
              <View style={styles.latestPullsContainer} testID="vault-latest-pulls">
                <Text style={styles.latestPullsTitle}>LATEST DROP</Text>
                <View style={styles.latestPullsGrid}>
                  {latestPulls.map((mod) => {
                    const color = MODULE_RARITY_COLORS[mod.rarity];
                    return (
                      <View
                        key={mod.id}
                        style={[styles.pullChip, { borderColor: color }]}
                        testID={`vault-pulled-${mod.id}`}
                      >
                        <Text style={[styles.pullChipRarity, { color }]}>
                          {mod.rarity.toUpperCase()} • {getSlotLabel(mod.slot)}
                        </Text>
                        <Text style={styles.pullChipName} numberOfLines={1}>
                          {mod.name}
                        </Text>
                        <Text style={[styles.pullChipStat, { color }]}>
                          {formatModuleStat(mod.statKey, mod.statValue)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </NeonCard>

          {/* Module Inventory */}
          <Text style={styles.sectionLabel}>
            INVENTORY ({modulesInventory.length})
          </Text>

          {modulesInventory.length === 0 ? (
            <NeonCard style={styles.emptyInventoryCard} variant="default">
              <Text style={styles.emptyHintText}>
                No modules yet. Pull a Supply Drop above to equip core, cannon, generator, and aux tech!
              </Text>
            </NeonCard>
          ) : (
            <View style={styles.inventoryList} testID="vault-module-inventory">
              {modulesInventory.map((mod) => {
                const rarityColor = MODULE_RARITY_COLORS[mod.rarity];
                const isEquipped = equippedIdSet.has(mod.id);
                const upgradeCost = 100 * mod.level;
                const canUpgrade = shards >= upgradeCost;

                return (
                  <View
                    key={mod.id}
                    style={[
                      styles.moduleCard,
                      { borderColor: rarityColor },
                      isEquipped && Shadow.neonGlow(rarityColor, 0.25),
                    ]}
                    testID={`vault-module-${mod.id}`}
                  >
                    <View style={styles.moduleCardHeader}>
                      <View style={styles.moduleTitleGroup}>
                        <View style={styles.moduleBadgesRow}>
                          <View
                            style={[
                              styles.rarityBadge,
                              { backgroundColor: `${rarityColor}22`, borderColor: rarityColor },
                            ]}
                          >
                            <Text style={[styles.rarityText, { color: rarityColor }]}>
                              {mod.rarity.toUpperCase()}
                            </Text>
                          </View>
                          <View style={styles.slotBadge}>
                            <Text style={styles.slotBadgeText}>{getSlotLabel(mod.slot)}</Text>
                          </View>
                          <Text style={styles.moduleLevelText}>LVL {mod.level}</Text>
                        </View>
                        <Text style={styles.moduleName}>{mod.name}</Text>
                      </View>

                      <Text style={[styles.moduleStatValue, { color: rarityColor }]}>
                        {formatModuleStat(mod.statKey, mod.statValue)}
                      </Text>
                    </View>

                    <View style={styles.moduleActionsRow}>
                      {isEquipped ? (
                        <View style={styles.equippedBadge} testID={`vault-equipped-badge-${mod.id}`}>
                          <Text style={styles.equippedBadgeText}>EQUIPPED</Text>
                        </View>
                      ) : (
                        <NeonButton
                          title="EQUIP"
                          variant="primary"
                          size="sm"
                          onPress={() => handleEquip(mod.id)}
                          style={styles.moduleActionBtn}
                          testID={`vault-equip-${mod.id}`}
                        />
                      )}

                      <NeonButton
                        title={`UPGRADE (${upgradeCost.toLocaleString()})`}
                        variant="ghost"
                        size="sm"
                        disabled={!canUpgrade}
                        onPress={() => handleUpgradeModule(mod.id)}
                        style={styles.moduleActionBtn}
                        testID={`vault-upgrade-${mod.id}`}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          testID="vault-crates-scroll"
        >
          <View style={styles.slotsContainer}>
            {crates.map((crate, index) => (
              <VaultSlot
                key={crate?.id || `empty-${index}`}
                index={index}
                crate={crate}
                now={now}
                onStartUnlock={handleStartUnlock}
                onSkipTimer={handleSkipTimer}
                onClaim={handleClaim}
                claimAnimation={claimAnimations[index]}
                particleAnimation={particleAnimations[index]}
                testID={`${testID || 'vault'}-slot-${index}`}
              />
            ))}
          </View>

          {emptyCrateCount > 0 && (
            <NeonCard style={styles.emptyHint} variant="default">
              <Text style={styles.emptyHintText}>
                {emptyCrateCount} empty slot{emptyCrateCount > 1 ? 's' : ''} available
                {'\n'}
                Defeat bosses to earn crates
              </Text>
            </NeonCard>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
});

interface VaultSlotProps {
  index: number;
  crate: CrateSlot | null;
  now: number;
  onStartUnlock: (index: number) => void;
  onSkipTimer: (index: number) => void;
  onClaim: (index: number) => void;
  claimAnimation?: Animated.Value;
  particleAnimation?: Animated.Value;
  testID?: string;
}

const VaultSlot = React.memo(function VaultSlot({
  index,
  crate,
  now,
  onStartUnlock,
  onSkipTimer,
  onClaim,
  claimAnimation,
  particleAnimation,
  testID,
}: VaultSlotProps) {
  const isEmpty = !crate;
  const isLocked = crate?.status === 'locked';
  const isUnlocking = crate?.status === 'unlocking';
  const isReady = crate?.status === 'ready';

  const rarity = crate?.rarity || 'common';
  const crateColor = CRATE_RARITY_COLORS[rarity];

  let progress = 0;
  let timeRemainingMs = 0;
  if (crate && isUnlocking && crate.unlocksAt) {
    const totalMs = crate.durationSec * 1000;
    timeRemainingMs = Math.max(0, crate.unlocksAt - now);
    progress = Math.max(0, Math.min(1, (totalMs - timeRemainingMs) / Math.max(1, totalMs)));
  }

  if (isEmpty) {
    return (
      <View
        style={[styles.slot, styles.slotEmpty]}
        testID={testID}
        accessibilityLabel="Empty crate slot"
      >
        <View style={styles.emptySlotContent}>
          <Canvas style={styles.emptyCrateOutline}>
            <Path path={HEX_CRATE_PATH} color={Colors.outlineVariant} style="stroke" strokeWidth={2} />
            <Path path={CRATE_LID_PATH} color={Colors.outlineVariant} style="stroke" strokeWidth={1.5} />
          </Canvas>
          <Text style={styles.emptySlotText}>EMPTY SLOT</Text>
          <Text style={styles.emptySlotSubtext}>Defeat a boss to unlock</Text>
        </View>
      </View>
    );
  }

  const rewards = getCrateRewards(crate.rarity);

  return (
    <View
      style={[styles.slot, { borderColor: isReady ? crateColor : Colors.borderNeon }]}
      testID={testID}
      accessibilityLabel={`${crate.rarity} crate, ${
        isLocked
          ? 'locked'
          : isUnlocking
          ? `unlocking, ${formatCountdown(timeRemainingMs)}`
          : 'ready to claim'
      }`}
    >
      <View style={styles.slotContent}>
        <View style={[styles.crateVisual, { borderColor: crateColor }]}>
          <Canvas style={{ width: 48, height: 48 }}>
            <Path
              path={HEX_CRATE_PATH}
              color={crateColor}
              style="stroke"
              strokeWidth={rarity === 'epic' ? 3 : 2.5}
            />
            <Path path={CRATE_LID_PATH} color={crateColor} style="stroke" strokeWidth={2} />
          </Canvas>

          {isUnlocking && (
            <View style={styles.lockOverlay}>
              <Text style={[styles.lockTimer, { fontVariant: ['tabular-nums'] }]}>
                {formatCountdown(timeRemainingMs)}
              </Text>
            </View>
          )}

          {claimAnimation && (
            <Animated.View
              style={[
                styles.claimEffect,
                {
                  opacity: claimAnimation.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    {
                      translateY: claimAnimation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -40],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Text style={styles.claimText}>+{rewards.shards.toLocaleString()} SHARDS</Text>
              <Text style={styles.claimGems}>+{rewards.gems} GEMS</Text>
            </Animated.View>
          )}

          {particleAnimation && (
            <View style={styles.particleContainer} testID={`${testID}-particles`}>
              {Array.from({ length: 12 }).map((_, i) => (
                <Particle key={i} index={i} color={crateColor} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.crateInfo}>
          <View style={styles.rarityRow}>
            <View
              style={[
                styles.rarityBadge,
                { backgroundColor: `${crateColor}22`, borderColor: crateColor },
              ]}
            >
              <Text style={[styles.rarityText, { color: crateColor }]}>
                {crate.rarity.toUpperCase()}
              </Text>
            </View>
            {isLocked && (
              <NeonButton
                title="UNLOCK"
                variant="primary"
                size="sm"
                onPress={() => onStartUnlock(index)}
                testID={`${testID}-unlock`}
              />
            )}
          </View>

          <View style={styles.rewardsPreview}>
            <View style={styles.rewardItem}>
              <Canvas style={{ width: 14, height: 14 }}>
                <Path path={REWARD_SHARD_PATH} color={Colors.shard} style="fill" />
              </Canvas>
              <Text style={[styles.rewardValue, { fontVariant: ['tabular-nums'] }]}>
                {rewards.shards.toLocaleString()}
              </Text>
            </View>
            <View style={styles.rewardItem}>
              <Canvas style={{ width: 14, height: 14 }}>
                <Path path={REWARD_GEM_PATH} color={Colors.gem} style="fill" />
              </Canvas>
              <Text style={[styles.rewardValue, { fontVariant: ['tabular-nums'] }]}>
                {rewards.gems}
              </Text>
            </View>
          </View>

          {isUnlocking && (
            <View style={styles.progressSection}>
              <ProgressBar progress={progress} height={6} color={crateColor} showGlow />
              <View style={styles.progressLabels}>
                <Text style={styles.progressLabel}>UNLOCKING</Text>
                <Text style={[styles.progressLabel, { color: crateColor }]}>
                  {formatCountdown(timeRemainingMs)}
                </Text>
              </View>
              <NeonButton
                title="🎬 SKIP 30m (AD)"
                variant="ghost"
                size="sm"
                onPress={() => onSkipTimer(index)}
                testID={`${testID}-skip`}
              />
            </View>
          )}

          {isReady && (
            <NeonButton
              title="CLAIM REWARDS"
              variant="primary"
              size="sm"
              fullWidth
              onPress={() => onClaim(index)}
              testID={`${testID}-claim`}
            />
          )}
        </View>
      </View>
    </View>
  );
});

const Particle = React.memo(function Particle({ index, color }: { index: number; color: string }) {
  const angle = (index / 12) * Math.PI * 2;
  const distance = 50;

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const scale = useSharedValue(0.5);

  useEffect(() => {
    translateX.value = withTiming(Math.cos(angle) * distance, {
      duration: 800,
      easing: Easing.out(Easing.cubic),
    });
    translateY.value = withTiming(Math.sin(angle) * distance, {
      duration: 800,
      easing: Easing.out(Easing.cubic),
    });
    opacity.value = withTiming(0, { duration: 800 });
    scale.value = withSpring(1);
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Reanimated.View style={[styles.particle, animatedStyle as any]}>
      <Canvas style={{ width: 8, height: 8 }}>
        <Path path={PARTICLE_DOT_PATH} color={color} style="fill" />
      </Canvas>
    </Reanimated.View>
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
  currencyItem: {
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
  currencyText: {
    ...Typography.hudCounterMd,
    color: Colors.text,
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
  readyBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  sectionLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  equippedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  equippedSlotCard: {
    width: '48.5%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.sm,
    minHeight: 86,
    justifyContent: 'space-between',
  },
  equippedSlotTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  equippedSlotLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  equippedRarityTag: {
    ...Typography.labelSm,
    fontSize: 9,
  },
  equippedModName: {
    ...Typography.bodyMd,
    color: Colors.text,
    fontWeight: '600',
    marginTop: 2,
  },
  equippedModBonus: {
    ...Typography.labelMd,
  },
  equippedTapHint: {
    ...Typography.bodySm,
    fontSize: 10,
    color: Colors.textMuted,
  },
  emptyEquippedText: {
    ...Typography.labelSm,
    color: Colors.outline,
    marginTop: Spacing.sm,
  },
  supplyDropCard: {
    marginBottom: Spacing.lg,
  },
  supplyDropHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  supplyDropTitle: {
    ...Typography.h3,
    color: Colors.primary,
  },
  supplyDropSubtitle: {
    ...Typography.bodySm,
    color: Colors.tertiary,
    marginTop: 2,
  },
  pityPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.tertiary,
  },
  pityPillText: {
    ...Typography.labelSm,
    color: Colors.tertiary,
  },
  pullButtonsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  pullBtn: {
    flex: 1,
  },
  latestPullsContainer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
  },
  latestPullsTitle: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    marginBottom: Spacing.xs,
  },
  latestPullsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  pullChip: {
    width: '48.5%',
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
  },
  pullChipRarity: {
    ...Typography.labelSm,
    fontSize: 9,
  },
  pullChipName: {
    ...Typography.bodySm,
    color: Colors.text,
    fontWeight: '600',
  },
  pullChipStat: {
    ...Typography.labelSm,
    fontSize: 10,
  },
  emptyInventoryCard: {
    alignItems: 'center',
    padding: Spacing.lg,
  },
  inventoryList: {
    gap: Spacing.sm,
  },
  moduleCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  moduleCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  moduleTitleGroup: {
    flex: 1,
    gap: 4,
  },
  moduleBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  slotBadge: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  slotBadgeText: {
    ...Typography.labelSm,
    fontSize: 9,
    color: Colors.textMuted,
  },
  moduleLevelText: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  moduleName: {
    ...Typography.h3,
    fontSize: 16,
    color: Colors.text,
  },
  moduleStatValue: {
    ...Typography.hudCounterMd,
  },
  moduleActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  moduleActionBtn: {
    flex: 1,
  },
  equippedBadge: {
    flex: 1,
    minHeight: 36,
    borderRadius: BorderRadius.DEFAULT,
    borderWidth: 1,
    borderColor: Colors.success,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  equippedBadgeText: {
    ...Typography.labelSm,
    color: Colors.success,
  },
  slotsContainer: {
    gap: Spacing.md,
  },
  slot: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
  },
  slotEmpty: {
    minHeight: 130,
  },
  slotContent: {
    flexDirection: 'row',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  crateVisual: {
    position: 'relative',
    width: 80,
    height: 80,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.bg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptySlotContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  emptyCrateOutline: {
    width: 48,
    height: 48,
  },
  emptySlotText: {
    ...Typography.labelMd,
    color: Colors.textMuted,
  },
  emptySlotSubtext: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: BorderRadius.lg,
    backgroundColor: 'rgba(11, 14, 20, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockTimer: {
    ...Typography.hudCounterMd,
    fontSize: 13,
    color: Colors.text,
  },
  claimEffect: {
    position: 'absolute',
    top: -20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  claimText: {
    ...Typography.labelMd,
    color: Colors.shard,
  },
  claimGems: {
    ...Typography.bodySm,
    color: Colors.gem,
    marginTop: -2,
  },
  particleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  particle: {
    position: 'absolute',
  },
  crateInfo: {
    flex: 1,
    justifyContent: 'space-between',
    minWidth: 0,
    gap: Spacing.xs,
  },
  rarityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rarityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  rarityText: {
    ...Typography.labelSm,
    fontSize: 10,
  },
  rewardsPreview: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  rewardValue: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
  progressSection: {
    gap: Spacing.xs,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  emptyHint: {
    marginTop: Spacing.lg,
    alignItems: 'center',
    padding: Spacing.lg,
  },
  emptyHintText: {
    ...Typography.bodyMd,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
});

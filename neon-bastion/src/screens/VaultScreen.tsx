import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView, Animated, Platform, StatusBar } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import Reanimated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, useDerivedValue, interpolate, Easing } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { getCrateDuration, getCrateRewards, formatCountdown, formatDuration } from '../services/TimeService';
import { NeonCard } from '../components/atoms/NeonCard';
import { NeonButton } from '../components/atoms/NeonButton';
import { ProgressBar } from '../components/atoms/ProgressBar';

const CRATE_RARITY_COLORS: Record<'common' | 'rare' | 'epic', string> = {
  common: Colors.textMuted,
  rare: Colors.primary,
  epic: '#FFB800',
};

const CRATE_RARITY_GLOW: Record<'common' | 'rare' | 'epic', string> = {
  common: 'rgba(160, 170, 185, 0.4)',
  rare: 'rgba(0, 240, 255, 0.5)',
  epic: 'rgba(255, 184, 0, 0.6)',
};

const createShardPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(9, 2);
  builder.lineTo(16, 10);
  builder.lineTo(9, 18);
  builder.lineTo(2, 10);
  builder.close();
  return builder.detach();
};

const createGemPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(13, 2);
  builder.lineTo(23, 11);
  builder.lineTo(13, 20);
  builder.lineTo(3, 11);
  builder.close();
  return builder.detach();
};

const createEmptyCratePath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(24, 8);
  builder.lineTo(40, 16);
  builder.lineTo(40, 32);
  builder.lineTo(24, 40);
  builder.lineTo(8, 32);
  builder.lineTo(8, 16);
  builder.close();
  return builder.detach();
};

const createLockIconPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(16, 10);
  builder.lineTo(16, 6);
  builder.rArcTo(8, 8, 0, true, true, 8, 8);
  builder.lineTo(24, 18);
  builder.lineTo(16, 18);
  builder.close();
  return builder.detach();
};

const createProgressBarPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(24, 8);
  builder.lineTo(40, 16);
  builder.lineTo(40, 32);
  builder.lineTo(24, 40);
  builder.lineTo(8, 32);
  builder.lineTo(8, 16);
  builder.close();
  return builder.detach();
};

const createReadyPulsePath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(24, 8);
  builder.lineTo(40, 16);
  builder.lineTo(40, 32);
  builder.lineTo(24, 40);
  builder.lineTo(8, 32);
  builder.lineTo(8, 16);
  builder.close();
  return builder.detach();
};

const createRewardShardPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(7, 2);
  builder.lineTo(13, 8);
  builder.lineTo(7, 14);
  builder.lineTo(1, 8);
  builder.close();
  return builder.detach();
};

const createRewardGemPath = () => {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(10, 2);
  builder.lineTo(18, 9);
  builder.lineTo(10, 16);
  builder.lineTo(2, 9);
  builder.close();
  return builder.detach();
};

const createParticlePath = (index: number, size: number) => {
  const builder = Skia.PathBuilder.Make();
  const angle = (index / 12) * Math.PI * 2;
  const radius = size / 2;
  const cx = size / 2;
  const cy = size / 2;
  builder.moveTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
  builder.lineTo(cx + (radius - 4) * Math.cos(angle + Math.PI / 4), cy + (radius - 4) * Math.sin(angle + Math.PI / 4));
  builder.lineTo(cx + (radius - 4) * Math.cos(angle + Math.PI / 2), cy + (radius - 4) * Math.sin(angle + Math.PI / 2));
  builder.lineTo(cx + (radius - 4) * Math.cos(angle + 3 * Math.PI / 4), cy + (radius - 4) * Math.sin(angle + 3 * Math.PI / 4));
  builder.close();
  return builder.detach();
};

const CRATE_ICONS: Record<'common' | 'rare' | 'epic', (color: string) => React.ReactNode> = {
  common: (color) => (
    <Canvas style={{ width: 48, height: 48 }}>
      <Path
        path={createShardPath()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
      <Path
        path={createShardPath()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
      <Path
        path={createShardPath()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
    </Canvas>
  ),
  rare: (color) => (
    <Canvas style={{ width: 48, height: 48 }}>
      <Path
        path={createShardPath()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(24, 14);
          builder.lineTo(24, 24);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(16, 20);
          builder.lineTo(32, 20);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2.5}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(24, 10);
          builder.lineTo(24, 38);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={1.5}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(10, 24);
          builder.lineTo(38, 24);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={1.5}
      />
    </Canvas>
  ),
  epic: (color) => (
    <Canvas style={{ width: 48, height: 48 }}>
      <Path
        path={createShardPath()}
        color={color}
        style="stroke"
        strokeWidth={3}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(24, 14);
          builder.lineTo(24, 24);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={3}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(16, 20);
          builder.lineTo(32, 20);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={3}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(24, 10);
          builder.lineTo(24, 38);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={1.5}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(10, 24);
          builder.lineTo(38, 24);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={1.5}
      />
    </Canvas>
  ),
};

interface CrateSlot {
  id: string;
  rarity: 'common' | 'rare' | 'epic';
  status: 'locked' | 'unlocking' | 'ready';
  durationSec: number;
  unlocksAt: number | null;
}

interface MetaState {
  crates: (CrateSlot | null)[];
  addCrate: (rarity?: 'common' | 'rare' | 'epic') => boolean;
  startCrateUnlock: (slotIndex: number) => boolean;
  skipCrateTimerWithAd: (slotIndex: number) => boolean;
  claimCrate: (slotIndex: number) => { shards: number; gems: number } | null;
  shards: number;
  gems: number;
}

export const VaultScreen = React.memo(function VaultScreen({ testID }: { testID?: string }) {
  const {
    crates,
    addCrate,
    startCrateUnlock,
    skipCrateTimerWithAd,
    claimCrate,
    shards,
    gems,
  } = useMetaStore();

  const [claimAnimations, setClaimAnimations] = useState<Record<number, Animated.Value>>({});
  const [particleAnimations, setParticleAnimations] = useState<Record<number, Animated.Value>>({});

  const checkCrates = (crates: (CrateSlot | null)[]) => {
    const now = Date.now();
    const updated = crates.map((crate: CrateSlot | null): CrateSlot | null => {
      if (crate && crate.status === 'unlocking' && crate.unlocksAt && now >= crate.unlocksAt) {
        return { ...crate, status: 'ready' as const };
      }
      return crate;
    });
  };

  useEffect(() => {
    const interval = setInterval(() => checkCrates(crates as (CrateSlot | null)[]), 1000);
    return () => clearInterval(interval);
  }, [crates]);

  const handleStartUnlock = (index: number) => {
    startCrateUnlock(index);
  };

  const handleSkipTimer = (index: number) => {
    skipCrateTimerWithAd(index);
  };

  const handleClaim = (index: number) => {
    const reward = claimCrate(index);
    if (reward) {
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

  const getEmptySlots = (): number => {
  let count = 0;
  for (const c of crates) {
    if (c === null) count++;
  }
  return count;
};

  return (
    <SafeAreaView style={styles.container} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.title}>VAULT</Text>
        <View style={styles.currencyRow}>
          <View style={styles.currencyItem}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path
                path={createShardPath()}
                color={Colors.shard}
                style="fill"
              />
            </Canvas>
            <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>{shards.toLocaleString()}</Text>
          </View>
          <View style={styles.currencyItem}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path
                path={createGemPath()}
                color={Colors.gem}
                style="fill"
              />
            </Canvas>
            <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>{gems}</Text>
          </View>
        </View>
      </View>

      <View style={styles.slotsContainer}>
        {crates.map((crate, index) => (
          <VaultSlot
            key={crate?.id || `empty-${index}`}
            index={index}
            crate={crate}
            onStartUnlock={handleStartUnlock}
            onSkipTimer={handleSkipTimer}
            onClaim={handleClaim}
            claimAnimation={claimAnimations[index]}
            particleAnimation={particleAnimations[index]}
            testID={`${testID || 'vault'}-slot-${index}`}
          />
        ))}
      </View>

      {getEmptySlots() > 0 && (
        <NeonCard style={styles.emptyHint} variant="default">
          <Text style={styles.emptyHintText}>
            {getEmptySlots()} empty slot{getEmptySlots() > 1 ? 's' : ''} available
            {'\n'}
            Defeat bosses to earn crates
          </Text>
        </NeonCard>
      )}
    </SafeAreaView>
  );
});

interface VaultSlotProps {
  index: number;
  crate: CrateSlot | null;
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
  onStartUnlock,
  onSkipTimer,
  onClaim,
  claimAnimation,
  particleAnimation,
  testID,
}: VaultSlotProps) {
  const scaleAnim = useSharedValue(1);
  const pressAnim = useSharedValue(0);

  const isEmpty = !crate;
  const isLocked = crate?.status === 'locked';
  const isUnlocking = crate?.status === 'unlocking';
  const isReady = crate?.status === 'ready';

  const rarity = crate?.rarity || 'common';
  const crateColor = CRATE_RARITY_COLORS[rarity];
  const crateGlow = CRATE_RARITY_GLOW[rarity];
  const crateIcon = CRATE_ICONS[rarity];

  const progress = useDerivedValue(() => {
    if (!crate || !isUnlocking || !crate.unlocksAt) return 0;
    const total = crate.durationSec * 1000;
    const elapsed = Date.now() - (crate.unlocksAt - total);
    return Math.max(0, Math.min(1, elapsed / total));
  });

  const timeRemaining = useDerivedValue(() => {
    if (!crate || !isUnlocking || !crate.unlocksAt) return 0;
    return Math.max(0, crate.unlocksAt - Date.now());
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: withSpring(scaleAnim.value, { damping: 15, stiffness: 150 }) },
    ],
  }));

  const claimAnimatedStyle = claimAnimation
    ? useAnimatedStyle(() => ({
        opacity: Number(claimAnimation.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0]})),
        transform: [
          { translateY: Number(claimAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, -40] })) },
          { scale: Number(claimAnimation.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] })) },
        ],
      }))
    : null;

  const particleAnimatedStyle = particleAnimation
    ? useAnimatedStyle(() => ({
        opacity: Number(particleAnimation.interpolate({ inputRange: [0, 1], outputRange: [1, 0]})),
        transform: [
          { translateY: Number(particleAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, -60] })) },
          { scale: Number(particleAnimation.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] })) },
        ],
      }))
    : null;

  if (isEmpty) {
    return (
      <TouchableOpacity
        style={[styles.slot, styles.slotEmpty, animatedStyle as any]}
        onPress={() => {}}
        testID={testID}
        activeOpacity={0.7}
        accessibilityLabel="Empty crate slot"
        accessibilityHint="Defeat bosses to earn crates"
      >
        <View style={styles.emptySlotContent}>
          <Canvas style={styles.emptyCrateOutline}>
            <Path
              path={createEmptyCratePath()}
              color={Colors.border}
              style="stroke"
              strokeWidth={2}
            />
            <Path
              path={createEmptyCratePath()}
              color={Colors.border}
              style="stroke"
              strokeWidth={2}
            />
            <Path
              path={createEmptyCratePath()}
              color={Colors.border}
              style="stroke"
              strokeWidth={2}
            />
          </Canvas>
          <Text style={styles.emptySlotText}>EMPTY SLOT</Text>
          <Text style={styles.emptySlotSubtext}>Defeat a boss to unlock</Text>
        </View>
      </TouchableOpacity>
    );
  }

  const rewards = getCrateRewards(crate.rarity);

  return (
    <TouchableOpacity
      style={[styles.slot, animatedStyle as any]}
      onPress={() => {}}
      activeOpacity={0.85}
      testID={testID}
      accessibilityLabel={`${crate.rarity} crate, ${isLocked ? 'locked' : isUnlocking ? `unlocking, ${formatCountdown(timeRemaining.value)}` : 'ready to claim'}`}
    >
      <View style={styles.slotContent}>
        <View style={{ ...styles.crateVisual, borderColor: crateColor }}>
          {crateIcon(crateColor)}

          {isUnlocking && (
            <View style={styles.lockOverlay}>
              <Canvas style={styles.lockIcon}>
                <Path
                  path={createLockIconPath()}
                  color={Colors.text}
                  style="fill"
                />
                <Path
                  path={(() => {
                    const builder = Skia.PathBuilder.Make();
                    builder.moveTo(20, 10);
                    builder.lineTo(20, 14);
                    return builder.detach();
                  })()}
                  color={Colors.primary}
                  style="stroke"
                  strokeWidth={2}
                />
              </Canvas>
              <Text style={[styles.lockTimer, { fontVariant: ['tabular-nums'] }]}>
                {formatCountdown(timeRemaining.value)}
              </Text>
            </View>
          )}

          {isReady && (
            <View style={styles.readyGlow}>
              <Canvas style={styles.readyPulse}>
                <Path
                  path={createReadyPulsePath()}
                  color={crateColor}
                  style="stroke"
                  strokeWidth={3}
                />
              </Canvas>
            </View>
          )}

          {claimAnimatedStyle && (
            <Animated.View style={[styles.claimEffect, claimAnimatedStyle as any]}>
              <Text style={styles.claimText}>+{rewards.shards.toLocaleString()} SHARDS</Text>
              <Text style={styles.claimGems}>+{rewards.gems} GEMS</Text>
            </Animated.View>
          )}

          {particleAnimatedStyle && (
            <Animated.View style={[styles.particleContainer, particleAnimatedStyle as any]} testID={`${testID}-particles`}>
              {Array.from({ length: 12 }).map((_, i) => (
                <Particle key={i} index={i} color={crateColor} />
              ))}
            </Animated.View>
          )}
        </View>

        <View style={styles.crateInfo}>
          <View style={styles.rarityRow}>
            <View
              style={[
                styles.rarityBadge,
                { backgroundColor: `${crateColor}33`, borderColor: crateColor },
              ]}
            >
              <Text style={[styles.rarityText, { color: crateColor }]}>{crate.rarity.toUpperCase()}</Text>
            </View>
            {isLocked && (
              <TouchableOpacity
                style={styles.unlockButton}
                onPress={() => onStartUnlock(index)}
                testID={`${testID}-unlock`}
                accessibilityLabel={`Start unlocking ${crate.rarity} crate`}
              >
                <Text style={styles.unlockButtonText}>UNLOCK</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.rewardsPreview}>
            <View style={styles.rewardItem}>
              <Canvas style={{ width: 14, height: 14 }}>
                <Path
                  path={createRewardShardPath()}
                  color={Colors.shard}
                  style="fill"
                />
              </Canvas>
              <Text style={[styles.rewardValue, { fontVariant: ['tabular-nums'] }]}>{rewards.shards.toLocaleString()}</Text>
            </View>
            <View style={styles.rewardItem}>
              <Canvas style={{ width: 14, height: 14 }}>
                <Path
                  path={createRewardGemPath()}
                  color={Colors.gem}
                  style="fill"
                />
              </Canvas>
              <Text style={[styles.rewardValue, { fontVariant: ['tabular-nums'] }]}>{rewards.gems}</Text>
            </View>
          </View>

          {isUnlocking && (
            <View style={styles.progressSection}>
              <ProgressBar
                progress={progress.value}
                height={6}
                showGlow={__DEV__}
              />
              <View style={styles.progressLabels}>
                <Text style={styles.progressLabel}>UNLOCKING</Text>
                <Text style={[styles.progressLabel, { color: crateColor }]}>{formatCountdown(timeRemaining.value)}</Text>
              </View>
              <TouchableOpacity
                style={styles.skipButton}
                onPress={() => onSkipTimer(index)}
                testID={`${testID}-skip`}
                accessibilityLabel="Skip 30 minutes with ad"
              >
                <Text style={styles.skipButtonText}>SKIP 30m (Ad)</Text>
              </TouchableOpacity>
            </View>
          )}

          {isReady && (
            <TouchableOpacity
              style={styles.claimButton}
              onPress={() => onClaim(index)}
              testID={`${testID}-claim`}
              accessibilityLabel="Claim crate rewards"
            >
              <Text style={styles.claimButtonText}>CLAIM REWARDS</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
});

const Particle = React.memo(function Particle({ index, color }: { index: number; color: string }) {
  const angle = (index / 12) * Math.PI * 2;
  const distance = 50;

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const scale = useSharedValue(0.5);

  React.useEffect(() => {
    translateX.value = withTiming(Math.cos(angle) * distance, { duration: 800, easing: Easing.out(Easing.cubic) });
    translateY.value = withTiming(Math.sin(angle) * distance, { duration: 800, easing: Easing.out(Easing.cubic) });
    opacity.value = withTiming(0, { duration: 800, delay: 200 } as any);
    scale.value = withTiming(1, { duration: 400 });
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
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(4, 4);
            builder.addCircle(4, 4, 4);
            return builder.detach();
          })()}
          color={color}
          style="fill"
        />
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
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.xs,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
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
    borderColor: Colors.border,
  },
  currencyText: {
    ...Typography.hudCounterMd,
    color: Colors.text,
  },
  slotsContainer: {
    gap: Spacing.md,
  },
  slot: {
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  slotEmpty: {
    minHeight: 140,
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
    gap: Spacing.sm,
  },
  emptyCrateOutline: {
    width: 64,
    height: 64,
  },
  emptySlotText: {
    ...Typography.labelMd,
    color: Colors.textMuted,
    textTransform: 'uppercase',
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
    backgroundColor: 'rgba(11, 14, 20, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  lockIcon: {
    width: 32,
    height: 32,
  },
  lockTimer: {
    ...Typography.hudCounterMd,
    color: Colors.text,
  },
  readyGlow: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readyPulse: {
    width: 88,
    height: 88,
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
    textTransform: 'uppercase',
    textShadowColor: Colors.shard,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  claimGems: {
    ...Typography.bodySm,
    color: Colors.gem,
    marginTop: -4,
  },
  particleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: BorderRadius.lg,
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
  },
  rarityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  rarityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  rarityText: {
    ...Typography.labelSm,
    textTransform: 'uppercase',
  },
  unlockButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.full,
  },
  unlockButtonText: {
    ...Typography.labelSm,
    color: Colors.bg,
    textTransform: 'uppercase',
  },
  rewardsPreview: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.md,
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
    borderColor: Colors.border,
  },
  rewardValue: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
  progressSection: {
    gap: Spacing.sm,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    textTransform: 'uppercase',
  },
  skipButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: 'transparent',
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  skipButtonText: {
    ...Typography.labelSm,
    color: Colors.warning,
    textTransform: 'uppercase',
  },
  claimButton: {
    paddingVertical: Spacing.md,
    backgroundColor: Colors.success,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  claimButtonText: {
    ...Typography.labelMd,
    color: Colors.bg,
    textTransform: 'uppercase',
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
    lineHeight: 24,
  },
});
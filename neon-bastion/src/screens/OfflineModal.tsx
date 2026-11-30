import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, interpolate, Easing } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../constants/theme';
import { NeonButton } from '../components/atoms/NeonButton';
import { formatDuration } from '../services/TimeService';
import { useMetaStore } from '../store/useMetaStore';

export const OfflineModal = React.memo(function OfflineModal({
  visible,
  onClose,
  testID = 'offline-modal',
}: {
  visible: boolean;
  onClose: (doubled: boolean) => void;
  testID?: string;
}) {
  const { getOfflineEarnings, claimOfflineEarnings } = useMetaStore();
  const [earnings, setEarnings] = useState<{ shards: number; minutes: number } | null>(null);

  const [isClaiming, setIsClaiming] = useState(false);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  const modalAnim = useSharedValue(0);
  const claimAnim = useSharedValue(0);
  const particleAnim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setIsClaiming(false);
      claimAnim.value = 0;
      const offline = getOfflineEarnings();
      if (offline) {
        setEarnings(offline);
        modalAnim.value = withSpring(1, { damping: 20, stiffness: 300 });
      } else {
        onCloseRef.current(false);
      }
    } else {
      modalAnim.value = withTiming(0, { duration: 200 });
      setEarnings(null);
    }
  }, [visible, getOfflineEarnings]);

  const handleClaim = (doubled: boolean) => {
    if (isClaiming) return;
    setIsClaiming(true);
    claimAnim.value = withTiming(1, { duration: 400 });
    particleAnim.value = withTiming(1, { duration: 600 });

    setTimeout(() => {
      claimOfflineEarnings(doubled);
      onClose(doubled);
    }, 300);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: modalAnim.value,
    transform: [{ scale: modalAnim.value }],
  })) as any;

  const claimAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(claimAnim.value, [0, 1], [1, 0]),
    transform: [{ translateY: interpolate(claimAnim.value, [0, 1], [0, -30]) }],
  })) as any;

  const particleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(particleAnim.value, [0, 1], [1, 0]),
    transform: [{ translateY: interpolate(particleAnim.value, [0, 1], [0, -80]) }],
  })) as any;

  if (!earnings || !visible) {
    return null;
  }

  const createShardPath = () => {
    const builder = Skia.PathBuilder.Make();
    builder.moveTo(24, 4);
    builder.lineTo(42, 20);
    builder.lineTo(24, 36);
    builder.lineTo(6, 20);
    builder.close();
    return builder.detach();
  };

  const createParticlePath = (index: number) => {
    const builder = Skia.PathBuilder.Make();
    const angle = (index / 16) * Math.PI * 2;
    const radius = 8;
    const x = 5 + radius * Math.cos(angle);
    const y = 5 + radius * Math.sin(angle);
    builder.moveTo(x, y);
    builder.lineTo(x + 4 * Math.cos(angle + Math.PI / 2), y + 4 * Math.sin(angle + Math.PI / 2));
    builder.lineTo(x + 4 * Math.cos(angle + Math.PI), y + 4 * Math.sin(angle + Math.PI));
    builder.lineTo(x + 4 * Math.cos(angle + Math.PI * 3 / 2), y + 4 * Math.sin(angle + Math.PI * 3 / 2));
    builder.close();
    return builder.detach();
  };

  return (
    <SafeAreaView style={styles.overlay} testID={testID} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.modal, animatedStyle]} pointerEvents="box-none">
        {/* Header with shard icon */}
        <View style={styles.header}>
          <Animated.View style={[styles.shardBurst, particleAnimatedStyle]}>
            {Array.from({ length: 16 }).map((_, i) => (
              <Particle key={i} index={i} delay={i * 20} />
            ))}
          </Animated.View>
          <Canvas style={styles.shardIcon}>
            <Path
              path={createShardPath()}
              color={Colors.shard}
              style="fill"
            />
          </Canvas>
        </View>

        <Text style={styles.title}>WELCOME BACK</Text>
        <Text style={styles.subtitle}>Your turrets kept firing while you were away</Text>

        {/* Earnings Display */}
        <View style={styles.earningsCard}>
          <View style={styles.earningsRow}>
            <View style={styles.earningsItem}>
              <Text style={styles.earningsLabel}>SHARDS EARNED</Text>
              <Animated.View style={[styles.earningsValue, claimAnimatedStyle]}>
                <Text style={[Typography.hudCounterLg, { color: Colors.shard, fontVariant: ['tabular-nums'] }]}>
                  {earnings.shards.toLocaleString()}
                </Text>
              </Animated.View>
            </View>
            <View style={styles.earningsItem}>
              <Text style={styles.earningsLabel}>TIME AWAY</Text>
              <Text style={[styles.earningsValue, { color: Colors.text }]}>
                {formatDuration(earnings.minutes * 60)}
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonRow} testID="offline-buttons">
          <NeonButton
            variant="ghost"
            size="lg"
            title={`CLAIM ${earnings.shards.toLocaleString()}`}
            onPress={() => handleClaim(false)}
            testID="offline-claim-1x"
            disabled={isClaiming}
            accessibilityLabel="Claim normal rewards"
          />

          <NeonButton
            variant="primary"
            size="lg"
            onPress={() => handleClaim(true)}
            testID="offline-claim-2x"
            disabled={isClaiming}
            accessibilityLabel="Watch ad to claim double rewards"
          >
            <View style={styles.doubleButtonContent}>
              <Text style={styles.doubleButtonText}>2× CLAIM</Text>
              <View style={styles.adBadge}>
                <Text style={styles.adBadgeText}>AD</Text>
              </View>
            </View>
          </NeonButton>
        </View>

        <Text style={styles.hint} testID="offline-hint">
          Ad rewards support ongoing development
        </Text>
      </Animated.View>
    </SafeAreaView>
  );
});

const Particle = React.memo(function Particle({ index, delay }: { index: number; delay: number }) {
  const angle = (index / 16) * Math.PI * 2;
  const distance = 80;

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.3);

  const anim = React.useRef(false);
  React.useEffect(() => {
    if (!anim.current) {
      anim.current = true;
      setTimeout(() => {
        translateX.value = withTiming(Math.cos(angle) * distance, {
          duration: 800,
          easing: Easing.out(Easing.cubic),
        });
        translateY.value = withTiming(Math.sin(angle) * distance, {
          duration: 800,
          easing: Easing.out(Easing.cubic),
        });
        opacity.value = withTiming(1, { duration: 200 });
        scale.value = withTiming(1, { duration: 300 });
        setTimeout(() => {
          opacity.value = withTiming(0, { duration: 400 });
        }, 500);
      }, delay);
    }
  }, [angle, distance, delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.particle, animatedStyle as any]}>
      <Canvas style={{ width: 10, height: 10 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(5, 1);
            builder.lineTo(9, 7);
            builder.lineTo(5, 13);
            builder.lineTo(1, 7);
            builder.close();
            return builder.detach();
          })()}
          color={Colors.shard}
          style="fill"
        />
      </Canvas>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 20, 0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    padding: Spacing.margin,
  },
  modal: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    ...Shadow.neonGlow(Colors.shard, 0.3),
  },
  header: {
    position: 'relative',
    marginBottom: Spacing.md,
  },
  shardBurst: {
    position: 'absolute',
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shardIcon: {
    width: 48,
    height: 48,
  },
  title: {
    ...Typography.headlineLg,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.bodyMd,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  earningsCard: {
    width: '100%',
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  earningsItem: {
    alignItems: 'center',
  },
  earningsLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: Spacing.xs,
  },
  earningsValue: {
    ...Typography.bodyMd,
    color: Colors.text,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  doubleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  doubleButtonText: {
    ...Typography.labelLg,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
  adBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.tertiary,
    borderRadius: BorderRadius.full,
  },
  adBadgeText: {
    ...Typography.labelSm,
    color: Colors.bg,
    textTransform: 'uppercase',
  },
  hint: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  particle: {
    position: 'absolute',
  },
});
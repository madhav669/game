/**
 * BuffPickerModal - Rogue-lite 1-of-3 buff selection between waves
 * Dark glassmorphism with neon edge lighting
 */

import React, { useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { Colors, Typography, Spacing, BorderRadius, Shadow, ZIndex } from '../constants/theme';
import { BuffKind } from '../engine/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Buff definitions
const BUFFS: Record<BuffKind, {
  name: string;
  description: string;
  icon: string;
  color: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
}> = {
  fireRate: { name: 'RAPID FIRE', description: '+25% Fire Rate', icon: '⚡', color: '#00F0FF', rarity: 'common' },
  bulletDamage: { name: 'HEAVY ROUNDS', description: '+30% Bullet Damage', icon: '💥', color: '#FF4A8D', rarity: 'common' },
  bulletPierce: { name: 'PIERCING SHOTS', description: 'Bullets Pierce +1 Enemy', icon: '🎯', color: '#FFB800', rarity: 'uncommon' },
  bulletSpeed: { name: 'VELOCITY', description: '+40% Bullet Speed', icon: '🏎', color: '#00E676', rarity: 'common' },
  spreadShot: { name: 'SPREAD SHOT', description: 'Fire 3 Bullets in Arc', icon: '🌊', color: '#9D4EDD', rarity: 'rare' },
  multiShot: { name: 'MULTI SHOT', description: '+1 Projectile per Shot', icon: '🎪', color: '#FF8AA0', rarity: 'rare' },
  coreHP: { name: 'REINFORCED CORE', description: '+50 Max Core HP', icon: '❤️', color: '#FF4A8D', rarity: 'common' },
  coreRegen: { name: 'AUTO REPAIR', description: 'Core Regens 3 HP/s', icon: '🔧', color: '#00E676', rarity: 'uncommon' },
  shieldCapacity: { name: 'ENERGY BARRIER', description: '+100 Shield Capacity', icon: '🛡️', color: '#00F0FF', rarity: 'uncommon' },
  shieldRegen: { name: 'FAST RECHARGE', description: 'Shield Regen +50% Speed', icon: '⚡', color: '#9D4EDD', rarity: 'common' },
  shardMagnet: { name: 'MAGNETIC FIELD', description: 'Shard Pickup Radius 2x', icon: '🧲', color: '#FFB800', rarity: 'uncommon' },
  shardValue: { name: 'WEALTH', description: 'Shards Worth +50%', icon: '💰', color: '#FFB800', rarity: 'rare' },
  overdriveDuration: { name: 'EXTENDED OVERDRIVE', description: 'Overdrive Lasts +3s', icon: '⏱', color: '#FF4A8D', rarity: 'uncommon' },
  overdriveCooldown: { name: 'RAPID CHARGE', description: 'Overdrive Cooldown -30%', icon: '🔋', color: '#00E676', rarity: 'uncommon' },
  empRadius: { name: 'EMP AMPLIFIER', description: 'EMP Radius +50%', icon: '📡', color: '#9D4EDD', rarity: 'rare' },
  empCooldown: { name: 'QUICK EMP', description: 'EMP Cooldown -25%', icon: '⚡', color: '#00F0FF', rarity: 'uncommon' },
  xpMultiplier: { name: 'VETERAN', description: 'Score +25%', icon: '⭐', color: '#FFB800', rarity: 'rare' },
  explosiveRounds: { name: 'EXPLOSIVE ROUNDS', description: 'Bullets Explode on Hit', icon: '💣', color: '#FF4A8D', rarity: 'legendary' },
  chainLightning: { name: 'CHAIN LIGHTNING', description: 'Hits Chain to Nearby', icon: '⚡', color: '#00F0FF', rarity: 'legendary' },
  timeDilation: { name: 'TIME DILATION', description: 'Enemies 20% Slower', icon: '⏳', color: '#9D4EDD', rarity: 'legendary' },
};

const RARITY_COLORS: Record<typeof BUFFS[keyof typeof BUFFS]['rarity'], string> = {
  common: '#6B7A8D',
  uncommon: '#00F0FF',
  rare: '#9D4EDD',
  legendary: '#FFB800',
};

interface BuffPickerModalProps {
  visible: boolean;
  wave: number;
  onSelect: (buff: BuffKind) => void;
  onClose: () => void;
  onReroll?: () => void;
  rerollsRemaining?: number;
  testID?: string;
}

export const BuffPickerModal = React.memo(function BuffPickerModal({
  visible,
  wave,
  onSelect,
  onClose,
  onReroll,
  rerollsRemaining,
  testID = 'buff-picker-modal',
}: BuffPickerModalProps) {
  // Generate 3 random buffs (regenerates when wave changes or a reroll succeeds)
  const buffOptions = useMemo(() => {
    const allBuffs = Object.keys(BUFFS) as BuffKind[];
    const shuffled = [...allBuffs].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }, [wave, rerollsRemaining]);

  // Animation shared values
  const anim0 = useSharedValue(0);
  const anim1 = useSharedValue(0);
  const anim2 = useSharedValue(0);
  const cardAnimations = useMemo(() => [anim0, anim1, anim2], [anim0, anim1, anim2]);

  const overlayOpacity = useSharedValue(0);
  const titleAnim = useSharedValue(0);

  // Trigger animations on mount
  useEffect(() => {
    if (visible) {
      overlayOpacity.value = withTiming(1, { duration: 200 });
      titleAnim.value = withSpring(1, { damping: 15, stiffness: 120 });

      cardAnimations.forEach((anim) => {
        anim.value = withTiming(1, { duration: 300 });
      });
    } else {
      overlayOpacity.value = 0;
      titleAnim.value = 0;
      cardAnimations.forEach((anim) => {
        anim.value = 0;
      });
    }
  }, [visible]);

  const handlePress = (buff: BuffKind, index: number) => {
    // Animate out
    overlayOpacity.value = withTiming(0, { duration: 150 });
    titleAnim.value = withTiming(0, { duration: 150 });
    cardAnimations.forEach((anim, i) => {
      setTimeout(() => {
        anim.value = withTiming(0, { duration: 150 });
      }, i * 30);
    });

    setTimeout(() => {
      onSelect(buff);
    }, 180);
  };

  const cardStyle0 = useAnimatedStyle(() => ({
    transform: [{ scale: anim0.value }, { translateY: (1 - anim0.value) * 50 }],
    opacity: anim0.value,
  })) as any;
  const cardStyle1 = useAnimatedStyle(() => ({
    transform: [{ scale: anim1.value }, { translateY: (1 - anim1.value) * 50 }],
    opacity: anim1.value,
  })) as any;
  const cardStyle2 = useAnimatedStyle(() => ({
    transform: [{ scale: anim2.value }, { translateY: (1 - anim2.value) * 50 }],
    opacity: anim2.value,
  })) as any;
  const cardAnimatedStyle = (index: number) => [cardStyle0, cardStyle1, cardStyle2][index];

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleAnim.value,
    transform: [{ translateY: (1 - titleAnim.value) * -30 }],
  })) as any;

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  })) as any;

  if (!visible) return null;

  const getRarityGlow = (rarity: string) => {
    const color = RARITY_COLORS[rarity as keyof typeof RARITY_COLORS];
    return Shadow.neonGlow(color, 0.4);
  };

  return (
    <View style={styles.overlay} testID={testID} pointerEvents="box-none">
      {/* Background overlay */}
      <TouchableOpacity
        style={styles.backdrop}
        onPress={onClose}
        activeOpacity={1}
        testID="buff-modal-backdrop"
      >
        <View
          style={[styles.overlayContent, overlayAnimatedStyle]}
          pointerEvents="box-none"
        />
      </TouchableOpacity>

      {/* Modal Content */}
      <View style={styles.modalContainer} testID="buff-modal-container" pointerEvents="box-none">
        {/* Title */}
        <View style={styles.titleContainer}>
          <Text style={[Typography.headlineMd, { color: Colors.primary }, titleAnimatedStyle]} testID="buff-modal-title">
            WAVE {wave} CLEAR
          </Text>
          <Text style={[Typography.bodyMd, { color: Colors.onSurfaceVariant, marginTop: Spacing.xs }, titleAnimatedStyle]} testID="buff-modal-subtitle">
            Choose an Upgrade
          </Text>
        </View>

        {/* Buff Cards */}
        <View style={styles.cardsContainer} testID="buff-cards-container" pointerEvents="box-none">
          {buffOptions.map((buffKind, index) => {
            const buff = BUFFS[buffKind];
            const rarityColor = RARITY_COLORS[buff.rarity];

            return (
              <Animated.View key={buffKind} style={[styles.cardWrapper, cardAnimatedStyle(index)]} pointerEvents="box-none">
                <TouchableOpacity
                  style={styles.buffCard}
                  onPress={() => handlePress(buffKind, index)}
                  activeOpacity={0.9}
                  testID={`buff-card-${index}`}
                  accessibilityLabel={`${buff.name}, ${buff.description}`}
                >
                  {/* Rarity glow border */}
                  <View style={[
                    styles.rarityBorder,
                    { borderColor: rarityColor },
                    getRarityGlow(buff.rarity),
                  ]} testID={`buff-rarity-border-${index}`} pointerEvents="box-none" />

                  {/* Card content */}
                  <View style={styles.cardContent} pointerEvents="box-none">
                    <Text style={styles.buffIcon} testID={`buff-icon-${index}`}>
                      {buff.icon}
                    </Text>

                    <View style={styles.cardTextCol}>
                      <Text style={[Typography.headlineSm, { color: Colors.onSurface }, styles.buffName]} testID={`buff-name-${index}`}>
                        {buff.name}
                      </Text>
                      <Text style={[Typography.bodySm, { color: Colors.onSurfaceVariant }, styles.buffDesc]} testID={`buff-desc-${index}`}>
                        {buff.description}
                      </Text>
                    </View>

                    <View style={[styles.rarityBadge, { backgroundColor: rarityColor }]} testID={`buff-rarity-${index}`}>
                      <Text style={[Typography.labelSm, { color: Colors.background, fontWeight: '700' }]} testID={`buff-rarity-text-${index}`}>
                        {buff.rarity.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  {/* Neon accent line */}
                  <View style={[styles.accentLine, { backgroundColor: rarityColor }]} testID={`buff-accent-${index}`} pointerEvents="box-none" />
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>

        {/* Footer Actions: Reroll (Ad) + Skip */}
        <View style={styles.footerActions}>
          {onReroll && (
            <TouchableOpacity
              style={[
                styles.rerollButton,
                rerollsRemaining !== undefined && rerollsRemaining <= 0 && styles.rerollButtonDisabled,
              ]}
              onPress={onReroll}
              disabled={rerollsRemaining !== undefined && rerollsRemaining <= 0}
              activeOpacity={0.8}
              testID="buff-reroll-button"
              accessibilityLabel={`Reroll buff options by watching an ad${rerollsRemaining !== undefined ? `, ${rerollsRemaining} remaining` : ''}`}
            >
              <Text
                style={[
                  Typography.labelSm,
                  {
                    color:
                      rerollsRemaining !== undefined && rerollsRemaining <= 0
                        ? Colors.outline
                        : Colors.tertiary,
                  },
                ]}
                testID="buff-reroll-text"
              >
                🎲 REROLL (AD){rerollsRemaining !== undefined ? ` (${rerollsRemaining})` : ''}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.skipButton}
            onPress={onClose}
            activeOpacity={0.7}
            testID="buff-skip-button"
            accessibilityLabel="Skip upgrade"
          >
            <Text style={[Typography.labelLg, { color: Colors.onSurfaceVariant }]} testID="buff-skip-text">
              {onReroll ? 'Skip' : 'Skip (Tap Outside)'}
            </Text>
          </TouchableOpacity>
        </View>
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
    backgroundColor: 'rgba(11, 14, 20, 0.92)',
  },
  overlayContent: {
    ...StyleSheet.absoluteFill,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: Spacing.xl,
    ...Shadow.glass,
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  cardsContainer: {
    flexDirection: 'column',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  cardWrapper: {
    width: '100%',
  },
  buffCard: {
    width: '100%',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: Spacing.md,
    ...Shadow.glass,
    position: 'relative',
    overflow: 'hidden',
  },
  rarityBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    pointerEvents: 'none',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    zIndex: 1,
  },
  cardTextCol: {
    flex: 1,
  },
  buffIcon: {
    fontSize: 30,
    textAlign: 'center',
    width: 40,
  },
  buffName: {
    textAlign: 'left',
  },
  buffDesc: {
    textAlign: 'left',
    marginTop: 2,
  },
  rarityBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  accentLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    borderBottomLeftRadius: BorderRadius.lg,
    borderBottomRightRadius: BorderRadius.lg,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  rerollButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.12)',
    ...Shadow.neonGlow(Colors.tertiary, 0.25),
  },
  rerollButtonDisabled: {
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainer,
    opacity: 0.5,
  },
  skipButton: {
    alignSelf: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});

export default BuffPickerModal;
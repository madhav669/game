/**
 * BuffPickerModal - Rogue-lite 1-of-3 buff selection between waves
 * Dark glassmorphism with neon edge lighting
 */

import React, { useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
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
  testID?: string;
}

export const BuffPickerModal = React.memo(function BuffPickerModal({
  visible,
  wave,
  onSelect,
  onClose,
  testID = 'buff-picker-modal',
}: BuffPickerModalProps) {
  if (!visible) return null;

  // Generate 3 random buffs
  const buffOptions = useMemo(() => {
    const allBuffs = Object.keys(BUFFS) as BuffKind[];
    const shuffled = [...allBuffs].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }, [wave]);

  // Animation shared values
  const cardAnimations = useMemo(() => [
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
  ], []);

  const overlayOpacity = useSharedValue(0);
  const titleAnim = useSharedValue(0);

  // Trigger animations on mount
  useEffect(() => {
    if (visible) {
      overlayOpacity.value = withTiming(1, { duration: 200 });
      titleAnim.value = withSpring(1, { damping: 15, stiffness: 120 });

      cardAnimations.forEach((anim, index) => {
        anim.value = withTiming(1, { duration: 300, easing: (t) => t * (2 - t) }, () => {}); // spring-like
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

  const cardAnimatedStyle = (index: number) => {
    const style = useAnimatedStyle(() => {
      const scale = cardAnimations[index].value;
      return {
        transform: [{ scale: scale }, { translateY: (1 - scale) * 50 }],
        opacity: scale,
      };
    });
    return style as any;
  };

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleAnim.value,
    transform: [{ translateY: (1 - titleAnim.value) * -30 }],
  })) as any;

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  })) as any;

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
              <View key={buffKind} style={cardAnimatedStyle(index)} pointerEvents="box-none">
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
                    {/* Icon */}
                    <Text style={styles.buffIcon} testID={`buff-icon-${index}`}>
                      {buff.icon}
                    </Text>

                    {/* Name */}
                    <Text style={[Typography.headlineSm, { color: Colors.onSurface }, styles.buffName]} testID={`buff-name-${index}`}>
                      {buff.name}
                    </Text>

                    {/* Description */}
                    <Text style={[Typography.bodySm, { color: Colors.onSurfaceVariant }, styles.buffDesc]} testID={`buff-desc-${index}`}>
                      {buff.description}
                    </Text>

                    {/* Rarity badge */}
                    <View style={[styles.rarityBadge, { backgroundColor: rarityColor }]} testID={`buff-rarity-${index}`}>
                      <Text style={[Typography.labelSm, { color: Colors.background }]} testID={`buff-rarity-text-${index}`}>
                        {buff.rarity.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  {/* Neon accent line */}
                  <View style={[styles.accentLine, { backgroundColor: rarityColor }]} testID={`buff-accent-${index}`} pointerEvents="box-none" />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* Skip button */}
        <TouchableOpacity
          style={styles.skipButton}
          onPress={onClose}
          activeOpacity={0.7}
          testID="buff-skip-button"
          accessibilityLabel="Skip upgrade"
        >
          <Text style={[Typography.labelLg, { color: Colors.onSurfaceVariant }]} testID="buff-skip-text">
            Skip (Tap Outside)
          </Text>
        </TouchableOpacity>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  buffCard: {
    flex: 1,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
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
    alignItems: 'center',
    gap: Spacing.md,
    zIndex: 1,
  },
  buffIcon: {
    fontSize: 40,
    textAlign: 'center',
  },
  buffName: {
    textAlign: 'center',
    width: '100%',
  },
  buffDesc: {
    textAlign: 'center',
    width: '100%',
  },
  rarityBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.sm,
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
  skipButton: {
    alignSelf: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
});

export default BuffPickerModal;
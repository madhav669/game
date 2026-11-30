/**
 * NeonCard - Dark glassmorphism card with neon edge lighting
 * Base container atom for all card-like UI elements
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Spacing, BorderRadius, Shadow } from '../../constants/theme';

interface NeonCardProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'outlined' | 'glow';
  glowColor?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  style?: ViewStyle;
  testID?: string;
  pointerEvents?: 'box-none' | 'none' | 'auto';
}

const PADDING_MAP = {
  none: 0,
  sm: Spacing.sm,
  md: Spacing.md,
  lg: Spacing.lg,
  xl: Spacing.xl,
};

const VARIANT_STYLES = {
  default: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    ...Shadow.glass,
  },
  elevated: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeonActive,
    ...Shadow.glass,
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: Colors.borderNeon,
  },
  glow: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    ...Shadow.glass,
  },
};

export const NeonCard = React.memo(function NeonCard({
  children,
  variant = 'default',
  glowColor = Colors.primary,
  padding = 'md',
  style,
  testID = 'neon-card',
  pointerEvents = 'auto',
}: NeonCardProps) {
  const variantStyle = VARIANT_STYLES[variant];
  const glowStyle = variant === 'glow' && glowColor ? Shadow.neonGlow(glowColor, 0.3) : {};

  const containerStyle: ViewStyle = {
    borderRadius: BorderRadius.lg,
    padding: PADDING_MAP[padding],
    ...variantStyle,
    ...glowStyle,
    ...style,
  };

  return (
    <View
      style={containerStyle}
      testID={testID}
      pointerEvents={pointerEvents}
    >
      {children}
    </View>
  );
});

export default NeonCard;
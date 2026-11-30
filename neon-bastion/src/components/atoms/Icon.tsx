/**
 * Icon - Consistent icon atom with neon glow option
 */

import React from 'react';
import { Text, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { Colors, Typography, Spacing, Shadow } from '../../constants/theme';

interface IconProps {
  name: string; // emoji or symbol
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  color?: string;
  glow?: boolean;
  glowColor?: string;
  style?: TextStyle | ViewStyle;
  testID?: string;
}

const SIZE_MAP = {
  xs: 12,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 40,
};

export const Icon = React.memo(function Icon({
  name,
  size = 'md',
  color = Colors.onSurface,
  glow = false,
  glowColor = Colors.primary,
  style,
  testID = 'icon',
}: IconProps) {
  const fontSize = typeof size === 'number' ? size : SIZE_MAP[size];

  const textStyle: TextStyle = {
    fontSize,
    color,
    lineHeight: fontSize,
    ...(glow && {
      textShadowColor: glowColor,
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 8,
    }),
    ...(style as TextStyle),
  };

  return <Text style={textStyle} testID={testID} accessibilityRole="image" accessibilityLabel={name}>{name}</Text>;
});

export default Icon;
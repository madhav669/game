/**
 * NeonText - Glowing text atom component
 * Uses React Native Text with textShadow for neon glow effect
 * (Skia version available but not needed for current use cases)
 */

import React from 'react';
import { Text, StyleSheet, TextStyle } from 'react-native';
import { Colors, Typography } from '../../constants/theme';

interface NeonTextProps {
  children: React.ReactNode;
  style?: TextStyle;
  glowColor?: string;
  glowIntensity?: number;
  variant?: keyof typeof Typography;
  testID?: string;
}

export const NeonText = React.memo(function NeonText({
  children,
  style,
  glowColor = Colors.primary,
  glowIntensity = 1,
  variant = 'bodyMd',
  testID = 'neon-text',
}: NeonTextProps) {
  const textContent = React.Children.toArray(children).join('');

  // For simple cases, use React Native Text with textShadow
  const baseStyle: TextStyle = Typography[variant] as TextStyle;
  const combinedStyle: TextStyle = {
    ...baseStyle,
    color: Colors.onSurface,
    textShadowColor: glowColor,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8 * glowIntensity,
    ...style,
  };

  return (
    <Text style={combinedStyle} testID={testID} accessibilityRole="text">
      {textContent}
    </Text>
  );
});

export default NeonText;
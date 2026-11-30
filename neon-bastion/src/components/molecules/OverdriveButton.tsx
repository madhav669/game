/**
 * OverdriveButton - Circular overdrive activation button
 * Shows cooldown progress ring
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { NeonText } from '../atoms/NeonText';
import { CircularProgress } from '../atoms/ProgressBar';
import { Colors, Typography, Spacing, BorderRadius, Shadow } from '../../constants/theme';

interface OverdriveButtonProps {
  active: boolean;
  ready: boolean;
  cooldown: number; // seconds remaining
  onPress: () => void;
  size?: number;
  testID?: string;
  accessibilityLabel?: string;
}

export const OverdriveButton = React.memo(function OverdriveButton({
  active,
  ready,
  cooldown,
  onPress,
  size = 60,
  testID = 'overdrive-button',
  accessibilityLabel,
}: OverdriveButtonProps) {
  const progress = ready ? 1 : Math.max(0, 1 - cooldown / 180); // 180s max cooldown
  const ringColor = active ? Colors.tertiary : ready ? Colors.primary : Colors.outlineVariant;
  const bgColor = active
    ? 'rgba(255, 184, 0, 0.2)'
    : ready
      ? 'rgba(0, 240, 255, 0.15)'
      : 'rgba(255, 255, 255, 0.02)';
  const borderColor = active ? Colors.tertiary : ready ? Colors.primary : Colors.outlineVariant;

  const containerStyle: ViewStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: bgColor,
    borderWidth: 2,
    borderColor,
    justifyContent: 'center',
    alignItems: 'center',
    ...(ready && Shadow.neonGlow(ringColor, 0.5)),
    ...Shadow.glass,
  };

  return (
    <TouchableOpacity
      style={containerStyle}
      onPress={onPress}
      disabled={!ready && !active}
      activeOpacity={0.8}
      testID={testID}
      accessibilityLabel={accessibilityLabel || (active ? 'Overdrive Active' : ready ? 'Activate Overdrive' : `Overdrive Cooldown ${Math.ceil(cooldown)}s`)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !ready && !active, selected: active }}
    >
      <CircularProgress
        progress={progress}
        size={size - 8}
        strokeWidth={3}
        color={ringColor}
        backgroundColor="transparent"
        showGlow={ready && !active}
        startAngle={-90}
        testID={`${testID}-progress`}
      >
        <NeonText
          variant="labelSm"
          style={{
            color: active ? Colors.tertiary : ready ? Colors.primary : Colors.onSurfaceVariant,
            fontSize: size * 0.35,
          }}
          testID={`${testID}-icon`}
        >
          {active ? '⚡' : ready ? '⚡' : ''}
        </NeonText>
      </CircularProgress>

      {!active && !ready && (
        <NeonText
          variant="labelSm"
          style={{ color: Colors.onSurfaceVariant, position: 'absolute', fontSize: 10 }}
          testID={`${testID}-cooldown-text`}
        >
          {Math.ceil(cooldown)}s
        </NeonText>
      )}
    </TouchableOpacity>
  );
});

export default OverdriveButton;
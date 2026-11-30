/**
 * SkillButton - Ability button with cooldown overlay
 * Used in the action dock for turret abilities
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle, TextStyle } from 'react-native';
import { NeonButton } from '../atoms/NeonButton';
import { Icon } from '../atoms/Icon';
import { ProgressBar } from '../atoms/ProgressBar';
import { Colors, Typography, Spacing, BorderRadius, Shadow } from '../../constants/theme';

interface SkillButtonProps {
  icon: string;
  label: string;
  cooldown?: number; // 0-1 (1 = ready)
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ultimate';
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}

const VARIANT_STYLES = {
  primary: { bg: 'rgba(0, 240, 255, 0.1)', border: Colors.primary, glow: Colors.primary },
  secondary: { bg: 'rgba(157, 78, 221, 0.1)', border: '#9D4EDD', glow: '#9D4EDD' },
  danger: { bg: 'rgba(255, 74, 141, 0.1)', border: Colors.secondary, glow: Colors.secondary },
  ultimate: { bg: 'rgba(255, 184, 0, 0.1)', border: Colors.tertiary, glow: Colors.tertiary },
};

const SIZE_STYLES = {
  sm: { size: 48, iconSize: 20, fontSize: 10, labelSize: 10 },
  md: { size: 64, iconSize: 28, fontSize: 12, labelSize: 11 },
  lg: { size: 80, iconSize: 36, fontSize: 14, labelSize: 12 },
};

export const SkillButton = React.memo(function SkillButton({
  icon,
  label,
  cooldown = 1,
  onPress,
  disabled = false,
  variant = 'primary',
  size = 'md',
  showLabel = true,
  testID = 'skill-button',
  accessibilityLabel,
}: SkillButtonProps) {
  const vStyles = VARIANT_STYLES[variant];
  const sStyles = SIZE_STYLES[size];
  const isReady = cooldown >= 1 && !disabled;
  const isCoolingDown = cooldown < 1;

  const containerStyle: ViewStyle = {
    width: sStyles.size,
    height: sStyles.size,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: isReady ? vStyles.bg : Colors.surfaceContainerHighest,
    borderWidth: 2,
    borderColor: isReady ? vStyles.border : Colors.outlineVariant,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    ...(isReady && Shadow.neonGlow(vStyles.glow, 0.4)),
    ...Shadow.glass,
  };

  const cooldownOverlayStyle: ViewStyle = {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: 'rgba(11, 14, 20, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  };

  return (
    <TouchableOpacity
      style={containerStyle}
      onPress={onPress}
      disabled={disabled || isCoolingDown}
      activeOpacity={0.8}
      testID={testID}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || isCoolingDown }}
    >
      <Icon name={icon} size={sStyles.iconSize} color={isReady ? vStyles.border : Colors.outline} testID={`${testID}-icon`} />

      {isCoolingDown && (
        <View style={cooldownOverlayStyle} testID={`${testID}-cooldown`} pointerEvents="box-none">
          <Text style={[Typography.labelSm, { color: Colors.onSurfaceVariant, fontSize: sStyles.fontSize }]} testID={`${testID}-cooldown-text`}>
            {Math.ceil((1 - cooldown) * 100)}%
          </Text>
        </View>
      )}

      {showLabel && !isCoolingDown && (
        <View style={styles.labelContainer} testID={`${testID}-label-container`} pointerEvents="box-none">
          <Text style={[Typography.labelSm, { color: isReady ? vStyles.border : Colors.outline, fontSize: sStyles.labelSize }]} testID={`${testID}-label`}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  labelContainer: {
    position: 'absolute',
    bottom: -18,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});

export default SkillButton;
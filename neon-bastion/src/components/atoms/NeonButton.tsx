/**
 * NeonButton - Glowing button atom with press states
 * Dark glassmorphism with neon edge lighting
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle, TextStyle } from 'react-native';
import { Colors, Typography, Spacing, BorderRadius, Shadow } from '../../constants/theme';

interface NeonButtonProps {
  title?: string;
  children?: React.ReactNode;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
  testID?: string;
  accessibilityLabel?: string;
}

const VARIANT_COLORS = {
  primary: { bg: 'rgba(0, 240, 255, 0.1)', border: Colors.primary, text: Colors.primary, glow: Colors.primary },
  secondary: { bg: 'rgba(157, 78, 221, 0.1)', border: '#9D4EDD', text: '#9D4EDD', glow: '#9D4EDD' },
  danger: { bg: 'rgba(255, 74, 141, 0.1)', border: Colors.secondary, text: Colors.secondary, glow: Colors.secondary },
  ghost: { bg: 'transparent', border: Colors.outlineVariant, text: Colors.onSurfaceVariant, glow: 'transparent' },
};

const SIZE_STYLES = {
  sm: { paddingV: Spacing.xs, paddingH: Spacing.md, fontSize: Typography.labelSm.fontSize, height: 36 },
  md: { paddingV: Spacing.sm, paddingH: Spacing.lg, fontSize: Typography.labelLg.fontSize, height: 44 },
  lg: { paddingV: Spacing.md, paddingH: Spacing.xl, fontSize: Typography.labelLg.fontSize, height: 52 },
};

export const NeonButton = React.memo(function NeonButton({
  title,
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  testID = 'neon-button',
  accessibilityLabel,
}: NeonButtonProps) {
  const [pressed, setPressed] = useState(false);
  const colors = VARIANT_COLORS[variant];
  const sizeStyle = SIZE_STYLES[size];

  const isActive = pressed && !disabled && !loading;
  const opacity = disabled || loading ? 0.5 : 1;

  const handlePressIn = () => {
    if (!disabled && !loading) setPressed(true);
  };

  const handlePressOut = () => {
    setPressed(false);
  };

  const containerStyle: ViewStyle = {
    backgroundColor: isActive ? colors.border : colors.bg,
    borderWidth: 1,
    borderColor: isActive ? colors.border : colors.border,
    borderRadius: BorderRadius.DEFAULT,
    paddingVertical: sizeStyle.paddingV,
    paddingHorizontal: sizeStyle.paddingH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: sizeStyle.height,
    opacity,
    width: fullWidth ? '100%' : 'auto',
    ...(isActive && colors.glow !== 'transparent' && Shadow.neonGlow(colors.glow, 0.4)),
    ...(variant !== 'ghost' && Shadow.glass),
    ...style,
  };

  const textStyle: TextStyle = {
    fontSize: sizeStyle.fontSize,
    fontWeight: '600',
    color: isActive ? Colors.background : colors.text,
    letterSpacing: 0.5,
  };

  return (
    <TouchableOpacity
      style={containerStyle}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      activeOpacity={1}
      testID={testID}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      {loading && (
        <View style={styles.spinner} testID={`${testID}-spinner`} pointerEvents="box-none">
          <Text style={{ ...textStyle, fontSize: sizeStyle.fontSize * 1.2 }}>⟳</Text>
        </View>
      )}
      {!loading && leftIcon && <View testID={`${testID}-left-icon`}>{leftIcon}</View>}
      {children ? (
        <>{children}</>
      ) : (
        <Text style={textStyle} testID={`${testID}-text`} numberOfLines={1}>
          {title}
        </Text>
      )}
      {!loading && rightIcon && <View testID={`${testID}-right-icon`}>{rightIcon}</View>}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  spinner: {
    position: 'absolute',
  },
});

export default NeonButton;
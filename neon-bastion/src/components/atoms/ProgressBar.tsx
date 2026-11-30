/**
 * ProgressBar - Animated progress bar with neon glow
 * Used for HP, Shield, Wave Progress, Overdrive cooldown
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Spacing, BorderRadius, Shadow } from '../../constants/theme';

interface ProgressBarProps {
  progress: number; // 0-1
  color?: string;
  backgroundColor?: string;
  height?: number;
  borderRadius?: number;
  showGlow?: boolean;
  animated?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export const ProgressBar = React.memo(function ProgressBar({
  progress,
  color = Colors.primary,
  backgroundColor = Colors.surfaceContainerHighest,
  height = 4,
  borderRadius = BorderRadius.full,
  showGlow = true,
  animated = true,
  style,
  testID = 'progress-bar',
}: ProgressBarProps) {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const widthPercent = `${clampedProgress * 100}%`;

  const trackStyle: ViewStyle = {
    height,
    backgroundColor,
    borderRadius,
    overflow: 'hidden',
    ...Shadow.glass,
  };

  const fillStyle: ViewStyle = {
    height: '100%',
    width: widthPercent,
    backgroundColor: color,
    borderRadius,
    ...(showGlow && Shadow.neonGlow(color, 0.4)),
  };

  return (
    <View style={trackStyle} testID={testID}>
      <View style={fillStyle} testID={`${testID}-fill`} />
    </View>
  );
});

// Circular progress for radial indicators (Overdrive, etc.)
interface CircularProgressProps {
  progress: number; // 0-1
  size?: number;
  strokeWidth?: number;
  color?: string;
  backgroundColor?: string;
  showGlow?: boolean;
  startAngle?: number; // degrees
  style?: ViewStyle;
  testID?: string;
  children?: React.ReactNode;
}

export const CircularProgress = React.memo(function CircularProgress({
  progress,
  size = 60,
  strokeWidth = 4,
  color = Colors.primary,
  backgroundColor = Colors.outlineVariant,
  showGlow = true,
  startAngle = -90,
  style,
  testID = 'circular-progress',
  children,
}: CircularProgressProps) {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const circumference = Math.PI * (size - strokeWidth);
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <View style={{ width: size, height: size, ...style }} testID={testID}>
      <View style={styles.circularContainer}>
        {/* Background circle */}
        <View
          style={[
            styles.circleTrack,
            {
              width: size,
              height: size,
              borderWidth: strokeWidth,
              borderColor: backgroundColor,
            },
          ]}
          testID={`${testID}-track`}
        />
        {/* Progress circle */}
        <View
          style={[
            styles.circleTrack,
            {
              width: size,
              height: size,
              borderWidth: strokeWidth,
              borderColor: color,
              borderTopColor: color,
              borderRightColor: 'transparent',
              borderBottomColor: 'transparent',
              borderLeftColor: 'transparent',
              transform: [{ rotate: `${startAngle}deg` }],
            },
            showGlow && Shadow.neonGlow(color, 0.4),
          ]}
          testID={`${testID}-progress`}
        />
        {/* Center content */}
        {children && (
          <View style={styles.centerContent} testID={`${testID}-content`} pointerEvents="box-none">
            {children}
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  circularContainer: {
    position: 'relative',
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: 9999,
    borderStyle: 'solid',
  },
  centerContent: {
    position: 'absolute',
    zIndex: 1,
  },
});

export default ProgressBar;
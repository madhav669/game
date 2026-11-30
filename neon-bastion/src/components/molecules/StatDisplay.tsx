/**
 * StatDisplay - Label + Value molecule for HUD stats
 */

import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius } from '../../constants/theme';

interface StatDisplayProps {
  label: string;
  value: string | number;
  icon?: string;
  iconColor?: string;
  valueColor?: string;
  labelStyle?: TextStyle;
  valueStyle?: TextStyle;
  layout?: 'vertical' | 'horizontal';
  gap?: number;
  testID?: string;
}

export const StatDisplay = React.memo(function StatDisplay({
  label,
  value,
  icon,
  iconColor = Colors.primary,
  valueColor = Colors.onSurface,
  labelStyle,
  valueStyle,
  layout = 'vertical',
  gap = Spacing.xs,
  testID = 'stat-display',
}: StatDisplayProps) {
  const isHorizontal = layout === 'horizontal';

  return (
    <View style={[styles.container, isHorizontal && styles.horizontal]} testID={testID}>
      {icon && <Icon name={icon} size="sm" color={iconColor} testID={`${testID}-icon`} />}
      <View style={isHorizontal ? styles.horizontalContent : styles.verticalContent}>
        <NeonText variant="labelSm" style={{ ...styles.label, ...labelStyle }} testID={`${testID}-label`}>
          {label}
        </NeonText>
        <NeonText variant="hudCounterMd" style={{ color: valueColor, ...valueStyle }} testID={`${testID}-value`}>
          {typeof value === 'number' ? value.toLocaleString() : value}
        </NeonText>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  horizontal: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  horizontalContent: {
    flexDirection: 'column',
  },
  verticalContent: {
    alignItems: 'center',
  },
  label: {
    color: Colors.onSurfaceVariant,
  },
});

export default StatDisplay;
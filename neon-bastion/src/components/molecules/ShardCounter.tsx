/**
 * ShardCounter - Animated shard currency display
 * Used in HUD and buff picker
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, Shadow } from '../../constants/theme';

interface ShardCounterProps {
  value: number;
  animate?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  testID?: string;
}

const SIZE_STYLES = {
  sm: { iconSize: 16, fontSize: Typography.bodySm.fontSize, labelSize: Typography.labelSm.fontSize, variant: 'bodySm' as const },
  md: { iconSize: 20, fontSize: Typography.hudCounterMd.fontSize, labelSize: Typography.labelSm.fontSize, variant: 'hudCounterMd' as const },
  lg: { iconSize: 28, fontSize: Typography.hudCounterLg.fontSize, labelSize: Typography.labelLg.fontSize, variant: 'hudCounterLg' as const },
};

export const ShardCounter = React.memo(function ShardCounter({
  value,
  animate = false,
  size = 'md',
  showLabel = true,
  testID = 'shard-counter',
}: ShardCounterProps) {
  const sStyles = SIZE_STYLES[size];

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.valueRow}>
        <Icon name="◆" size={sStyles.iconSize} color={Colors.tertiary} testID={`${testID}-icon`} />
        <NeonText
          variant={sStyles.variant}
          style={{ color: Colors.tertiary, fontSize: sStyles.fontSize }}
          testID={`${testID}-value`}
        >
          {value.toLocaleString()}
        </NeonText>
      </View>

      {showLabel && (
        <NeonText variant="labelSm" style={{ color: Colors.onSurfaceVariant, fontSize: sStyles.labelSize }} testID={`${testID}-label`}>
          SHARDS
        </NeonText>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.xs,
  },
  label: {
    color: Colors.onSurfaceVariant,
  },
  animatedValue: {
    // Animation would be handled by Reanimated if needed
  },
});

export default ShardCounter;
/**
 * ActionDock - Bottom action bar with turret skills and ad boost
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle, Dimensions, Platform } from 'react-native';
import { SkillButton } from '../molecules/SkillButton';
import { NeonCard } from '../atoms/NeonCard';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius, Shadow, Layout, ZIndex } from '../../constants/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface SkillConfig {
  id: string;
  icon: string;
  label: string;
  cooldown: number; // 0-1
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ultimate';
}

interface ActionDockProps {
  skills: SkillConfig[];
  adBoostAvailable: boolean;
  onAdBoostPress: () => void;
  testID?: string;
}

export const ActionDock = React.memo(function ActionDock({
  skills,
  adBoostAvailable,
  onAdBoostPress,
  testID = 'action-dock',
}: ActionDockProps) {
  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Spacing.margin + (Platform.OS === 'ios' ? 20 : 0) },
      ]}
      testID={testID}
      pointerEvents="box-none"
    >
      {/* Skills Row */}
      <View style={styles.skillsRow} pointerEvents="box-none">
        {skills.map((skill, index) => (
          <SkillButton
            key={skill.id}
            icon={skill.icon}
            label={skill.label}
            cooldown={skill.cooldown}
            onPress={skill.onPress}
            disabled={skill.disabled}
            variant={skill.variant || 'primary'}
            size="md"
            showLabel={true}
            testID={`action-skill-${index}`}
          />
        ))}
      </View>

      {/* Ad Boost Button */}
      <TouchableOpacity
        style={[
          styles.adBoostButton,
          adBoostAvailable ? styles.adBoostAvailable : styles.adBoostUnavailable,
        ]}
        onPress={onAdBoostPress}
        disabled={!adBoostAvailable}
        activeOpacity={0.8}
        testID="action-ad-boost"
        accessibilityLabel={adBoostAvailable ? "Watch ad for rewards" : "Ad boost unavailable"}
      >
        <View style={styles.adBoostIcon}>
          <Icon name="🎬" size="lg" color={adBoostAvailable ? Colors.tertiary : Colors.outline} testID="action-ad-boost-icon" />
        </View>
        <View style={styles.adBoostTextContainer} pointerEvents="box-none">
          <NeonText variant="labelSm" style={{ color: adBoostAvailable ? Colors.tertiary : Colors.outline }} testID="action-ad-boost-label">
            AD BOOST
          </NeonText>
          <NeonText variant="bodySm" style={{ color: adBoostAvailable ? Colors.tertiaryContainer : Colors.outlineVariant }} testID="action-ad-boost-reward">
            +50% Shards ×3 Waves
          </NeonText>
        </View>
        {adBoostAvailable && (
          <View style={[
            styles.adBoostGlow,
            Shadow.neonGlow(Colors.tertiary, 0.3),
          ]} testID="action-ad-boost-glow" pointerEvents="box-none" />
        )}
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * Layout.bottomActionDock,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.margin,
    zIndex: ZIndex.hudOverlay,
    pointerEvents: 'box-none',
  },
  skillsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
    pointerEvents: 'box-none',
  },
  adBoostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    alignSelf: 'center',
    minWidth: 280,
    ...Shadow.glass,
    overflow: 'hidden',
    position: 'relative',
  },
  adBoostAvailable: {
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.1)',
  },
  adBoostUnavailable: {
    borderColor: Colors.outlineVariant,
    opacity: 0.6,
  },
  adBoostIcon: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: Colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adBoostTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  adBoostGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: BorderRadius.lg,
  },
});

export default ActionDock;
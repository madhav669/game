/**
 * PauseMenu - Full-screen pause overlay with resume/restart/quit
 */

import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { NeonCard } from '../atoms/NeonCard';
import { NeonButton } from '../atoms/NeonButton';
import { NeonText } from '../atoms/NeonText';
import { Icon } from '../atoms/Icon';
import { Colors, Typography, Spacing, BorderRadius, Shadow, ZIndex } from '../../constants/theme';

interface PauseMenuProps {
  visible: boolean;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onSettings?: () => void;
  wave: number;
  shards: number;
  testID?: string;
}

export const PauseMenu = React.memo(function PauseMenu({
  visible,
  onResume,
  onRestart,
  onQuit,
  onSettings,
  wave,
  shards,
  testID = 'pause-menu',
}: PauseMenuProps) {
  if (!visible) return null;

  return (
    <View style={styles.overlay} testID={testID} pointerEvents="box-none">
      {/* Backdrop */}
      <TouchableOpacity
        style={styles.backdrop}
        onPress={onResume}
        activeOpacity={1}
        testID="pause-backdrop"
        accessibilityLabel="Tap to resume"
      >
        <View style={styles.backdropContent} pointerEvents="box-none" />
      </TouchableOpacity>

      {/* Menu Card */}
      <View style={styles.menuContainer} testID="pause-menu-container" pointerEvents="box-none">
        <NeonCard variant="elevated" padding="xl" style={styles.menuCard} testID="pause-menu-card">
          {/* Header */}
          <View style={styles.header} testID="pause-header">
            <NeonText variant="headlineMd" style={styles.title} testID="pause-title">
              PAUSED
            </NeonText>
            <NeonText variant="bodyMd" style={styles.subtitle} testID="pause-stats">
              Wave {wave} • {shards.toLocaleString()} Shards
            </NeonText>
          </View>

          {/* Buttons */}
          <View style={styles.buttonGroup} testID="pause-buttons">
            <NeonButton
              title="RESUME"
              onPress={onResume}
              variant="primary"
              size="lg"
              fullWidth={true}
              leftIcon={<Icon name="▶" size="md" color={Colors.primary} />}
              testID="pause-resume"
              accessibilityLabel="Resume game"
            />

            <NeonButton
              title="RESTART WAVE"
              onPress={onRestart}
              variant="secondary"
              size="md"
              fullWidth={true}
              leftIcon={<Icon name="⟳" size="md" color="#9D4EDD" />}
              testID="pause-restart"
              accessibilityLabel="Restart current wave"
            />

            {onSettings && (
              <NeonButton
                title="⚙ SETTINGS"
                onPress={onSettings}
                variant="ghost"
                size="md"
                fullWidth={true}
                style={styles.settingsButton}
                testID="pause-settings"
                accessibilityLabel="Open settings"
              />
            )}

            <NeonButton
              title="QUIT TO HUB"
              onPress={onQuit}
              variant="danger"
              size="md"
              fullWidth={true}
              leftIcon={<Icon name="🏠" size="md" color={Colors.secondary} />}
              testID="pause-quit"
              accessibilityLabel="Quit to hub"
            />
          </View>

          {/* Hint */}
          <NeonText variant="bodySm" style={styles.hint} testID="pause-hint">
            Tap outside or press RESUME to continue
          </NeonText>
        </NeonCard>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: ZIndex.modals,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.margin,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 14, 20, 0.9)',
  },
  backdropContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  menuContainer: {
    width: '100%',
    maxWidth: 320,
    zIndex: 1,
  },
  menuCard: {
    borderColor: Colors.primary,
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    color: Colors.primary,
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  buttonGroup: {
    gap: Spacing.md,
  },
  settingsButton: {
    borderColor: Colors.borderNeon,
    backgroundColor: 'rgba(0, 240, 255, 0.06)',
  },
  hint: {
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});

export default PauseMenu;
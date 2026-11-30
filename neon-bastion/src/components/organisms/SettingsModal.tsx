/**
 * SettingsModal - Audio, Haptics, FPS, Core Skin, Privacy, Restore & Save Reset
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BorderRadius, Colors, Shadow, Spacing, Typography } from '../../constants/theme';
import { showPrivacyOptionsForm } from '../../services/AdService';
import { playHaptic } from '../../services/AudioHapticsService';
import { restorePurchases } from '../../services/BillingService';
import { CoreSkin, useMetaStore } from '../../store/useMetaStore';
import { NeonButton } from '../atoms/NeonButton';

export interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenPrivacy?: () => void;
  onRestorePurchases?: () => void;
  testID?: string;
}

const SKIN_OPTIONS: readonly {
  id: CoreSkin;
  label: string;
  color: string;
}[] = [
  { id: 'cyan', label: 'CYAN', color: Colors.primary },
  { id: 'crimson', label: 'CRIMSON', color: '#FF2A6D' },
  { id: 'gold', label: 'GOLD', color: Colors.tertiary },
  { id: 'void', label: 'VOID', color: Colors.neonPurple },
];

interface ToggleItemProps {
  label: string;
  description: string;
  valueLabel: string;
  active: boolean;
  onPress: () => void;
  testID: string;
}

function SettingToggleRow({
  label,
  description,
  valueLabel,
  active,
  onPress,
  testID,
}: ToggleItemProps) {
  return (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      activeOpacity={0.78}
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={`${label}: ${valueLabel}`}
    >
      <View style={styles.settingCopy}>
        <Text style={styles.settingLabel}>{label}</Text>
        <Text style={styles.settingDesc}>{description}</Text>
      </View>
      <View
        style={[
          styles.togglePill,
          active ? styles.togglePillActive : styles.togglePillInactive,
        ]}
      >
        <Text
          style={[
            styles.togglePillText,
            { color: active ? Colors.primary : Colors.onSurfaceVariant },
          ]}
        >
          {valueLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export const SettingsModal = React.memo(function SettingsModal({
  visible,
  onClose,
  onOpenPrivacy,
  onRestorePurchases,
  testID = 'settings-modal',
}: SettingsModalProps) {
  const settings = useMetaStore((s) => s.settings);
  const toggleSetting = useMetaStore((s) => s.toggleSetting);
  const selectedSkin = useMetaStore((s) => s.selectedSkin);
  const selectSkin = useMetaStore((s) => s.selectSkin);
  const unlockSkin = useMetaStore((s) => s.unlockSkin);
  const highestWave = useMetaStore((s) => s.highestWave);
  const resetMeta = useMetaStore((s) => s.resetMeta);

  const [confirmReset, setConfirmReset] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      setConfirmReset(false);
      setRestoring(false);
      setStatusMessage(null);
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    }
    return () => {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, [visible]);

  if (!visible) return null;

  const showStatus = (message: string) => {
    setStatusMessage(message);
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 2500);
  };

  const handleToggleSound = () => {
    toggleSetting('soundEnabled', !settings.soundEnabled);
    playHaptic('selection');
  };

  const handleToggleHaptics = () => {
    const next = !settings.hapticsEnabled;
    toggleSetting('hapticsEnabled', next);
    if (next) {
      playHaptic('selection');
    }
  };

  const handleToggleFps = () => {
    const nextMode = settings.fpsMode === 'adaptive' ? '60fps' : 'adaptive';
    toggleSetting('fpsMode', nextMode);
    playHaptic('selection');
  };

  const handleSelectSkin = (skin: CoreSkin) => {
    unlockSkin(skin);
    selectSkin(skin);
    playHaptic('selection');
  };

  const handlePrivacyPress = async () => {
    playHaptic('light');
    try {
      const shown = await showPrivacyOptionsForm();
      if (!shown) {
        if (onOpenPrivacy) {
          onOpenPrivacy();
        } else {
          showStatus('Privacy options unavailable');
        }
        return;
      }
      showStatus('Consent preferences updated');
    } catch {
      if (onOpenPrivacy) {
        onOpenPrivacy();
      } else {
        showStatus('Privacy options unavailable');
      }
    }
  };

  const handleRestorePress = async () => {
    if (restoring) return;
    playHaptic('light');
    setRestoring(true);
    try {
      const result = await restorePurchases();
      onRestorePurchases?.();
      showStatus(result.message || 'Purchases synced');
    } catch {
      showStatus('Unable to restore purchases right now');
    } finally {
      setRestoring(false);
    }
  };

  const handleResetPress = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      playHaptic('light');
      return;
    }
    resetMeta();
    setConfirmReset(false);
    playHaptic('heavy');
    showStatus('Save progress reset');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      testID={testID}
    >
      <SafeAreaView style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>SYSTEM SETTINGS</Text>
              <Text style={styles.subtitle}>Best Wave: {highestWave}</Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              testID="settings-close"
              accessibilityLabel="Close settings"
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Performance & Audio */}
            <Text style={styles.sectionHeader}>AUDIO & PERFORMANCE</Text>
            <View style={styles.sectionCard}>
              <SettingToggleRow
                label="Sound FX"
                description="Weapon, hit & reward audio cues"
                valueLabel={settings.soundEnabled ? 'ON' : 'OFF'}
                active={settings.soundEnabled}
                onPress={handleToggleSound}
                testID="settings-toggle-sound"
              />
              <View style={styles.divider} />
              <SettingToggleRow
                label="Haptic Feedback"
                description="Tactile vibration on hits & skills"
                valueLabel={settings.hapticsEnabled ? 'ON' : 'OFF'}
                active={settings.hapticsEnabled}
                onPress={handleToggleHaptics}
                testID="settings-toggle-haptics"
              />
              <View style={styles.divider} />
              <SettingToggleRow
                label="Frame Rate"
                description="Adaptive refresh or locked 60 FPS"
                valueLabel={settings.fpsMode === 'adaptive' ? 'ADAPTIVE' : '60 FPS'}
                active={settings.fpsMode === 'adaptive'}
                onPress={handleToggleFps}
                testID="settings-toggle-fps"
              />
            </View>

            {/* Core Skin Selector */}
            <Text style={styles.sectionHeader}>CORE SKIN</Text>
            <View style={styles.skinGrid} testID="settings-skin-selector">
              {SKIN_OPTIONS.map((skin) => {
                const isSelected = selectedSkin === skin.id;
                return (
                  <TouchableOpacity
                    key={skin.id}
                    style={[
                      styles.skinChip,
                      isSelected && {
                        borderColor: skin.color,
                        backgroundColor: `${skin.color}1F`,
                      },
                    ]}
                    onPress={() => handleSelectSkin(skin.id)}
                    activeOpacity={0.8}
                    testID={`settings-skin-${skin.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${skin.label} core skin`}
                  >
                    <View
                      style={[
                        styles.skinSwatch,
                        { backgroundColor: skin.color },
                        isSelected && Shadow.neonGlow(skin.color, 0.7),
                      ]}
                    />
                    <Text
                      style={[
                        styles.skinLabel,
                        { color: isSelected ? skin.color : Colors.onSurfaceVariant },
                      ]}
                    >
                      {skin.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Privacy & Store */}
            <Text style={styles.sectionHeader}>ACCOUNT & DATA</Text>
            <View style={styles.actionsColumn}>
              <NeonButton
                title="PRIVACY PREFERENCES"
                onPress={handlePrivacyPress}
                variant="ghost"
                size="md"
                fullWidth
                style={styles.utilityBtn}
                testID="settings-privacy"
              />

              <NeonButton
                title="RESTORE PURCHASES"
                onPress={handleRestorePress}
                loading={restoring}
                variant="ghost"
                size="md"
                fullWidth
                style={styles.utilityBtn}
                testID="settings-restore"
              />

              <NeonButton
                title={confirmReset ? 'TAP AGAIN TO CONFIRM' : 'RESET PROGRESS'}
                onPress={handleResetPress}
                variant="danger"
                size="md"
                fullWidth
                style={confirmReset ? styles.resetConfirmBtn : undefined}
                testID="settings-reset-save"
              />
            </View>

            {statusMessage && (
              <View style={styles.statusBanner} testID="settings-status-banner">
                <Text style={styles.statusText}>{statusMessage}</Text>
              </View>
            )}

            <Text style={styles.versionFooter} testID="settings-version">
              NEON BASTION v1.0.0
            </Text>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 14, 20, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '88%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.primary,
    padding: Spacing.lg,
    ...Shadow.neonGlow(Colors.primary, 0.35),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.h3,
    color: Colors.primary,
    letterSpacing: 0.8,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    ...Typography.labelMd,
    color: Colors.onSurface,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: Spacing.xs,
  },
  sectionHeader: {
    ...Typography.labelSm,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sectionCard: {
    backgroundColor: Colors.surfaceContainer,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  settingCopy: {
    flex: 1,
  },
  settingLabel: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    fontWeight: '600',
  },
  settingDesc: {
    ...Typography.bodySm,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  togglePill: {
    minWidth: 82,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  togglePillActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
  },
  togglePillInactive: {
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  togglePillText: {
    ...Typography.labelSm,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.outlineVariant,
    opacity: 0.45,
  },
  skinGrid: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  skinChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xs,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  skinSwatch: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
  },
  skinLabel: {
    ...Typography.labelSm,
    fontSize: 10,
  },
  actionsColumn: {
    gap: Spacing.sm,
  },
  utilityBtn: {
    borderColor: Colors.borderNeon,
    backgroundColor: Colors.surfaceContainer,
  },
  resetConfirmBtn: {
    backgroundColor: 'rgba(255, 0, 127, 0.24)',
    borderColor: Colors.secondary,
  },
  statusBanner: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderWidth: 1,
    borderColor: Colors.emeraldGreen,
    alignItems: 'center',
  },
  statusText: {
    ...Typography.bodySm,
    color: Colors.emeraldGreen,
    fontWeight: '600',
  },
  versionFooter: {
    ...Typography.labelSm,
    color: Colors.outline,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});

export default SettingsModal;

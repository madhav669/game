import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Platform } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../../constants/theme';
import { logEvent } from '../../services/AnalyticsService';

type ForceUpdateModalProps = {
  visible: boolean;
  onClose: () => void;
  testID?: string;
};

export const ForceUpdateModal = React.memo(function ForceUpdateModal({
  visible,
  onClose,
  testID = 'force-update-modal',
}: ForceUpdateModalProps) {
  const modalAnim = useSharedValue(0);
  const scaleAnim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      modalAnim.value = withSpring(1, { damping: 20, stiffness: 300 });
      scaleAnim.value = withSpring(1, { damping: 15, stiffness: 300 });
      // Log modal shown event
      logEvent('force_update_shown', {
        platform: Platform.OS,
      });
    } else {
      modalAnim.value = withTiming(0, { duration: 200 });
      scaleAnim.value = withTiming(0, { duration: 200 });
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: modalAnim.value,
    transform: [{ scale: scaleAnim.value }],
  }));

  const handleClose = () => {
    modalAnim.value = withTiming(0, { duration: 200 });
    setTimeout(onClose, 200);
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal
      testID={testID}
      visible={visible}
      transparent
      animationType="fade"
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.headerText}>UPDATE AVAILABLE</Text>
            <Text style={styles.subtitle}>Please update to the latest version</Text>
          </View>

          <View style={styles.content}>
            <Text style={styles.updateText}>
              Version {Platform.Version} is available. Tap "Update" to continue.
            </Text>
          </View>

          <View style={styles.buttons}>
            <TouchableOpacity
              style={styles.updateButton}
              onPress={() => {
                logEvent('force_update_clicked', {
                  platform: Platform.OS,
                  action: 'update_tapped',
                });
                // In a real app, this would trigger the update flow
                onClose();
              }}
              testID="force-update-btn"
            >
              <Text style={styles.updateButtonText}>Update</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.ignoreButton}
              onPress={() => {
                logEvent('force_update_clicked', {
                  platform: Platform.OS,
                  action: 'ignore_tapped',
                });
                handleClose();
              }}
              testID="force-update-ignore"
            >
              <Text style={styles.ignoreButtonText}>Ignore</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    width: '80%',
    maxWidth: 360,
    alignItems: 'center',
    ...Shadow.neonGlow(Colors.shard, 0.5),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    width: '100%',
  },
  headerText: {
    ...Typography.headlineMd,
    color: Colors.text,
  },
  subtitle: {
    ...Typography.bodyMd,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  content: {
    marginBottom: Spacing.lg,
  },
  updateText: {
    ...Typography.bodyLg,
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
    justifyContent: 'center',
  },
  updateButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  updateButtonText: {
    ...Typography.labelMd,
    color: Colors.bg,
    textTransform: 'uppercase',
  },
  ignoreButton: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  ignoreButtonText: {
    ...Typography.labelMd,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
});
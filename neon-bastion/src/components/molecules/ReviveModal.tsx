import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Animated, Platform } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Shadow, Typography } from '../../constants/theme';
import { AdUnits, getAdUnit } from '../../constants/adUnits';
import { showRewardedAd } from '../../services/AdService';
import { logEvent } from '../../services/AnalyticsService';

type ReviveModalProps = {
  visible: boolean;
  onClose: () => void;
  onAdWatched: () => void;
  testID?: string;
};

export const ReviveModal = React.memo(function ReviveModal({
  visible,
  onClose,
  onAdWatched,
  testID = 'revive-modal',
}: ReviveModalProps) {
  const [countdown, setCountdown] = useState(30);
  const modalAnim = useSharedValue(0);
  const scaleAnim = useSharedValue(0);

  // Request ad when modal opens
  React.useEffect(() => {
    if (visible) {
      logEvent('revive_shown', {
        platform: Platform.OS,
        countdown: 30,
      });
      const adTimeout = setTimeout(() => {
        setCountdown(30);
      }, 30000);
      showRewardedAd(onAdWatched);
      return () => clearTimeout(adTimeout);
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      modalAnim.value = withSpring(1, { damping: 20, stiffness: 300 });
      scaleAnim.value = withSpring(1, { damping: 15, stiffness: 300 });
    } else {
      modalAnim.value = withTiming(0, { duration: 200 });
      scaleAnim.value = withTiming(0, { duration: 200 });
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: modalAnim.value,
    transform: [{ scale: scaleAnim.value }],
  }));

  const handleWatchAd = () => {
    // Ad watching handled by onAdWatched callback
    logEvent('revive_watched', {
      platform: Platform.OS,
    });
    onClose();
  };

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
            <Text style={styles.headerText}>REVIVE</Text>
            <Text style={styles.subtitle}>Watch an ad to double your rewards</Text>
          </View>

          <View style={styles.adCard}>
            <Canvas style={styles.adIcon}>
              <Path
                path={(() => {
                  const builder = Skia.PathBuilder.Make();
                  builder.moveTo(12, 4);
                  builder.lineTo(20, 16);
                  builder.lineTo(4, 16);
                  builder.close();
                  return builder.detach();
                })()}
                color={Colors.shard}
                style="stroke"
                strokeWidth={2}
              />
            </Canvas>

            <Text style={styles.adText}>WATCH AD</Text>

            <View style={styles.adCountdown}>
              <Text style={styles.countdownText}>SKIP IN {countdown}S</Text>
            </View>
          </View>

          <View style={styles.buttons}>
            <TouchableOpacity
              style={styles.adButton}
              onPress={() => handleWatchAd()}
              testID="revive-watch-ad"
            >
              <Text style={styles.adButtonText}>Watch Ad</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => handleClose()}
              testID="revive-close"
            >
              <Text style={styles.closeButtonText}>Close</Text>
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
    maxWidth: 340,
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
  adCard: {
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  adIcon: {
    width: 32,
    height: 32,
    marginBottom: Spacing.sm,
  },
  adText: {
    ...Typography.labelLg,
    color: Colors.shard,
    marginBottom: Spacing.xs,
  },
  adCountdown: {
    marginTop: Spacing.sm,
  },
  countdownText: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
    justifyContent: 'center',
  },
  adButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  adButtonText: {
    ...Typography.labelMd,
    color: Colors.bg,
    textTransform: 'uppercase',
  },
  closeButton: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  closeButtonText: {
    ...Typography.labelMd,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
});
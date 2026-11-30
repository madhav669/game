import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { Colors, Spacing, BorderRadius, Typography, Shadow } from '../../constants/theme';
import { useMetaStore, ModuleItem } from '../../store/useMetaStore';
import { playHaptic } from '../../services/AudioHapticsService';
import { NeonCard } from '../atoms/NeonCard';
import { NeonButton } from '../atoms/NeonButton';
import { ProgressBar } from '../atoms/ProgressBar';

type HubTab = 'missions' | 'login' | 'tiers';

export interface DailyHubModalProps {
  visible: boolean;
  onClose: () => void;
  onTierSelect?: (tier: number) => void;
  testID?: string;
}

const LOGIN_REWARDS: { day: number; shards: number; gems: number; bonus?: string }[] = [
  { day: 1, shards: 250, gems: 15 },
  { day: 2, shards: 500, gems: 25 },
  { day: 3, shards: 800, gems: 40 },
  { day: 4, shards: 1200, gems: 60 },
  { day: 5, shards: 1800, gems: 80 },
  { day: 6, shards: 2500, gems: 100 },
  { day: 7, shards: 4000, gems: 150, bonus: 'EPIC MODULE' },
];

const TIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const DailyHubModal = React.memo(function DailyHubModal({
  visible,
  onClose,
  onTierSelect,
  testID = 'daily-hub-modal',
}: DailyHubModalProps) {
  const {
    dailyQuests,
    refreshDailyQuestsIfNeeded,
    claimDailyQuest,
    loginStreak,
    canClaimDailyLogin,
    claimDailyLogin,
    selectedTier,
    unlockedTier,
    selectTier,
  } = useMetaStore();

  const [activeTab, setActiveTab] = useState<HubTab>('missions');
  const [claimedModule, setClaimedModule] = useState<ModuleItem | null>(null);

  useEffect(() => {
    if (visible) {
      refreshDailyQuestsIfNeeded();
    } else {
      setClaimedModule(null);
    }
  }, [visible, refreshDailyQuestsIfNeeded]);

  if (!visible) return null;

  const hasQuestClaimable = dailyQuests.some((q) => !q.claimed && q.progress >= q.target);
  const loginClaimable = canClaimDailyLogin();
  const nextLoginDay = (loginStreak.day % 7) + 1;

  const handleClaimQuest = (questId: string) => {
    if (claimDailyQuest(questId)) {
      playHaptic('notification');
    }
  };

  const handleClaimLogin = () => {
    const result = claimDailyLogin();
    if (result) {
      playHaptic('notification');
      if (result.module) {
        setClaimedModule(result.module);
      }
    }
  };

  const handleSelectTier = (tier: number) => {
    if (tier > unlockedTier) return;
    selectTier(tier);
    playHaptic('medium');
    onTierSelect?.(tier);
    onClose();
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
          {/* Modal Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>COMMAND HUB</Text>
              <Text style={styles.subtitle}>
                Tier {selectedTier} Active • Streak {loginStreak.day}/7
              </Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              testID="daily-hub-close"
              accessibilityLabel="Close Daily Hub"
            >
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* 3 Inner Tabs */}
          <View style={styles.tabsRow} testID="daily-hub-tabs">
            {(
              [
                { key: 'missions', label: 'MISSIONS', dot: hasQuestClaimable },
                { key: 'login', label: '7-DAY', dot: loginClaimable },
                { key: 'tiers', label: 'TIERS', dot: false },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                  onPress={() => {
                    setActiveTab(tab.key);
                    playHaptic('selection');
                  }}
                  testID={`daily-hub-tab-${tab.key}`}
                >
                  <Text style={[styles.tabBtnText, isActive && styles.tabBtnTextActive]}>
                    {tab.label}
                  </Text>
                  {tab.dot && <View style={styles.tabBadgeDot} />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Tab Content */}
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'missions' && (
              <View style={styles.sectionStack} testID="daily-hub-missions">
                {dailyQuests.map((quest) => {
                  const pct = quest.target > 0 ? Math.min(1, quest.progress / quest.target) : 0;
                  const isComplete = quest.progress >= quest.target;

                  return (
                    <NeonCard
                      key={quest.id}
                      style={styles.questCard}
                      variant={isComplete && !quest.claimed ? 'elevated' : 'default'}
                      testID={`daily-quest-${quest.id}`}
                    >
                      <View style={styles.questHeader}>
                        <Text style={styles.questTitle}>{quest.title}</Text>
                        <Text style={styles.questCount}>
                          {Math.min(quest.progress, quest.target)}/{quest.target}
                        </Text>
                      </View>

                      <ProgressBar
                        progress={pct}
                        height={6}
                        color={isComplete ? Colors.success : Colors.primary}
                        showGlow={isComplete}
                      />

                      <View style={styles.questFooter}>
                        <View style={styles.rewardsRow}>
                          <Text style={styles.rewardShardText}>
                            +{quest.rewardShards.toLocaleString()} SHARDS
                          </Text>
                          <Text style={styles.rewardGemText}>+{quest.rewardGems}💎</Text>
                        </View>

                        {quest.claimed ? (
                          <View style={styles.claimedPill}>
                            <Text style={styles.claimedPillText}>CLAIMED</Text>
                          </View>
                        ) : (
                          <NeonButton
                            title="CLAIM"
                            variant="primary"
                            size="sm"
                            disabled={!isComplete}
                            onPress={() => handleClaimQuest(quest.id)}
                            testID={`daily-quest-claim-${quest.id}`}
                          />
                        )}
                      </View>
                    </NeonCard>
                  );
                })}
              </View>
            )}

            {activeTab === 'login' && (
              <View style={styles.sectionStack} testID="daily-hub-login">
                <View style={styles.streakGrid}>
                  {LOGIN_REWARDS.map((reward) => {
                    const isCompletedInCycle = loginClaimable
                      ? loginStreak.day < 7 && reward.day <= loginStreak.day
                      : reward.day <= loginStreak.day;
                    const isCurrentTarget = loginClaimable && reward.day === nextLoginDay;

                    return (
                      <View
                        key={reward.day}
                        style={[
                          styles.dayCard,
                          reward.day === 7 && styles.dayCardWide,
                          isCompletedInCycle && styles.dayCardClaimed,
                          isCurrentTarget && styles.dayCardReady,
                        ]}
                        testID={`daily-login-day-${reward.day}`}
                      >
                        <Text
                          style={[
                            styles.dayLabel,
                            isCurrentTarget && { color: Colors.tertiary },
                            isCompletedInCycle && { color: Colors.success },
                          ]}
                        >
                          DAY {reward.day}
                        </Text>
                        <Text style={styles.dayShards}>+{reward.shards.toLocaleString()} SHD</Text>
                        <Text style={styles.dayGems}>+{reward.gems}💎</Text>
                        {reward.bonus && <Text style={styles.dayBonus}>★ {reward.bonus}</Text>}
                        {isCompletedInCycle && <Text style={styles.dayCheck}>✓ CLAIMED</Text>}
                        {isCurrentTarget && <Text style={styles.dayReadyTag}>READY</Text>}
                      </View>
                    );
                  })}
                </View>

                {claimedModule && (
                  <NeonCard variant="glow" glowColor={Colors.tertiary} style={styles.bonusBanner}>
                    <Text style={styles.bonusBannerTitle}>
                      ★ DAY 7 BONUS: {claimedModule.rarity.toUpperCase()} {claimedModule.name}!
                    </Text>
                  </NeonCard>
                )}

                <NeonButton
                  title={loginClaimable ? `CLAIM DAY ${nextLoginDay}` : 'CLAIMED TODAY'}
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={!loginClaimable}
                  onPress={handleClaimLogin}
                  testID="daily-login-claim-btn"
                />
              </View>
            )}

            {activeTab === 'tiers' && (
              <View style={styles.sectionStack} testID="daily-hub-tiers">
                {TIERS.map((tier) => {
                  const isUnlocked = tier <= unlockedTier;
                  const isSelected = tier === selectedTier;
                  const enemyHpMult = (1 + (tier - 1) * 0.65).toFixed(2);
                  const enemySpdMult = (1 + (tier - 1) * 0.08).toFixed(2);
                  const shardMult = (1 + (tier - 1) * 0.75).toFixed(2);
                  const unlockWave = (tier - 1) * 10;

                  return (
                    <View
                      key={tier}
                      style={[
                        styles.tierCard,
                        isSelected && styles.tierCardSelected,
                        !isUnlocked && styles.tierCardLocked,
                      ]}
                      testID={`daily-tier-${tier}`}
                    >
                      <View style={styles.tierInfo}>
                        <View style={styles.tierTitleRow}>
                          <Text style={[styles.tierName, isSelected && { color: Colors.primary }]}>
                            TIER {tier}
                          </Text>
                          {isSelected && (
                            <View style={styles.activeTierPill}>
                              <Text style={styles.activeTierPillText}>ACTIVE</Text>
                            </View>
                          )}
                          {!isUnlocked && (
                            <Text style={styles.lockedText}>
                              🔒 WAVE {unlockWave} ON T{tier - 1}
                            </Text>
                          )}
                        </View>
                        <View style={styles.tierStatsRow}>
                          <Text style={styles.tierStat}>
                            Enemy {enemyHpMult}× HP • {enemySpdMult}× SPD
                          </Text>
                          <Text style={styles.tierShardMult}>{shardMult}× SHARDS</Text>
                        </View>
                      </View>

                      {isUnlocked && !isSelected && (
                        <NeonButton
                          title="SELECT"
                          variant="primary"
                          size="sm"
                          onPress={() => handleSelectTier(tier)}
                          testID={`daily-tier-select-${tier}`}
                        />
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
});

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 14, 20, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.primary,
    padding: Spacing.lg,
    ...Shadow.neonGlow(Colors.primary, 0.3),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    ...Typography.h2,
    color: Colors.primary,
  },
  subtitle: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    ...Typography.labelLg,
    color: Colors.text,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    padding: 4,
    gap: 4,
    marginBottom: Spacing.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  tabBtnActive: {
    backgroundColor: 'rgba(0, 240, 255, 0.14)',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  tabBtnText: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  tabBtnTextActive: {
    color: Colors.primary,
  },
  tabBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.tertiary,
  },
  scrollArea: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: Spacing.sm,
  },
  sectionStack: {
    gap: Spacing.sm,
  },
  questCard: {
    gap: Spacing.sm,
  },
  questHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  questTitle: {
    ...Typography.bodyMd,
    color: Colors.text,
    fontWeight: '600',
    flex: 1,
  },
  questCount: {
    ...Typography.hudCounterMd,
    fontSize: 13,
    color: Colors.primary,
  },
  questFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  rewardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rewardShardText: {
    ...Typography.labelSm,
    color: Colors.shard,
  },
  rewardGemText: {
    ...Typography.labelSm,
    color: Colors.gem,
  },
  claimedPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.DEFAULT,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    borderWidth: 1,
    borderColor: Colors.success,
  },
  claimedPillText: {
    ...Typography.labelSm,
    color: Colors.success,
  },
  streakGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  dayCard: {
    width: '31%',
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    padding: Spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  dayCardWide: {
    width: '100%',
    borderColor: Colors.neonPurple,
  },
  dayCardClaimed: {
    borderColor: Colors.success,
    opacity: 0.72,
  },
  dayCardReady: {
    borderColor: Colors.tertiary,
    backgroundColor: 'rgba(255, 184, 0, 0.1)',
    ...Shadow.neonGlow(Colors.tertiary, 0.25),
  },
  dayLabel: {
    ...Typography.labelSm,
    color: Colors.textMuted,
  },
  dayShards: {
    ...Typography.labelSm,
    color: Colors.shard,
  },
  dayGems: {
    ...Typography.labelSm,
    color: Colors.gem,
  },
  dayBonus: {
    ...Typography.labelSm,
    color: Colors.neonPurple,
    marginTop: 2,
  },
  dayCheck: {
    ...Typography.labelSm,
    fontSize: 9,
    color: Colors.success,
    marginTop: 2,
  },
  dayReadyTag: {
    ...Typography.labelSm,
    fontSize: 9,
    color: Colors.tertiary,
    marginTop: 2,
  },
  bonusBanner: {
    alignItems: 'center',
  },
  bonusBannerTitle: {
    ...Typography.labelMd,
    color: Colors.tertiary,
    textAlign: 'center',
  },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Colors.bg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    padding: Spacing.md,
  },
  tierCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
  },
  tierCardLocked: {
    opacity: 0.55,
  },
  tierInfo: {
    flex: 1,
    gap: 4,
  },
  tierTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tierName: {
    ...Typography.h3,
    fontSize: 16,
    color: Colors.text,
  },
  activeTierPill: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(0, 240, 255, 0.16)',
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  activeTierPillText: {
    ...Typography.labelSm,
    fontSize: 9,
    color: Colors.primary,
  },
  lockedText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.textMuted,
  },
  tierStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  tierStat: {
    ...Typography.bodySm,
    color: Colors.textMuted,
  },
  tierShardMult: {
    ...Typography.labelSm,
    color: Colors.shard,
  },
});

export default DailyHubModal;

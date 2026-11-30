import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Canvas, Path, Skia, SkPath } from '@shopify/react-native-skia';
import { BorderRadius, Colors, Shadow, Spacing, Typography } from '../constants/theme';
import { useMetaStore } from '../store/useMetaStore';
import { showRewardedAd } from '../services/AdService';
import { logEvent } from '../services/AnalyticsService';
import { playHaptic } from '../services/AudioHapticsService';
import { getCatalog, IAPProduct, purchaseProduct } from '../services/BillingService';
import { formatDuration } from '../services/TimeService';
import { NeonButton } from '../components/atoms/NeonButton';
import { NeonCard } from '../components/atoms/NeonCard';

function makePath(draw: (b: ReturnType<typeof Skia.PathBuilder.Make>) => void): SkPath {
  const b = Skia.PathBuilder.Make();
  draw(b);
  return b.detach();
}

const SHARD_ICON_PATH = makePath((b) => {
  b.moveTo(9, 2);
  b.lineTo(16, 9);
  b.lineTo(9, 16);
  b.lineTo(2, 9);
  b.close();
});

const GEM_ICON_PATH = makePath((b) => {
  b.moveTo(9, 2);
  b.lineTo(16, 7);
  b.lineTo(13, 16);
  b.lineTo(5, 16);
  b.lineTo(2, 7);
  b.close();
});

const SHIELD_ICON_PATH = makePath((b) => {
  b.moveTo(14, 3);
  b.lineTo(24, 7);
  b.lineTo(22, 18);
  b.lineTo(14, 25);
  b.lineTo(6, 18);
  b.lineTo(4, 7);
  b.close();
});

const BOLT_ICON_PATH = makePath((b) => {
  b.moveTo(16, 3);
  b.lineTo(8, 15);
  b.lineTo(14, 15);
  b.lineTo(12, 25);
  b.lineTo(20, 13);
  b.lineTo(14, 13);
  b.close();
});

const CROWN_ICON_PATH = makePath((b) => {
  b.moveTo(4, 21);
  b.lineTo(5, 9);
  b.lineTo(10, 14);
  b.lineTo(14, 6);
  b.lineTo(18, 14);
  b.lineTo(23, 9);
  b.lineTo(24, 21);
  b.close();
});

const BUNDLE_ICON_PATH = makePath((b) => {
  b.moveTo(14, 4);
  b.lineTo(24, 10);
  b.lineTo(24, 20);
  b.lineTo(14, 25);
  b.lineTo(4, 20);
  b.lineTo(4, 10);
  b.close();
});

const GIFT_ICON_PATH = makePath((b) => {
  b.moveTo(5, 11);
  b.lineTo(23, 11);
  b.lineTo(23, 24);
  b.lineTo(5, 24);
  b.close();
  b.moveTo(14, 11);
  b.lineTo(14, 24);
  b.moveTo(5, 15);
  b.lineTo(23, 15);
  b.moveTo(14, 11);
  b.lineTo(10, 6);
  b.lineTo(14, 8);
  b.lineTo(18, 6);
  b.close();
});

const PLAY_ICON_PATH = makePath((b) => {
  b.addCircle(14, 14, 10);
  b.moveTo(12, 9);
  b.lineTo(19, 14);
  b.lineTo(12, 19);
  b.close();
});

const FEATURED_SKUS = [
  'neon_starter_pack',
  'neon_no_ads',
  'neon_coin_2x',
  'neon_vip_pass',
] as const;

const GEM_PACK_SKUS = [
  'neon_gems_100',
  'neon_gems_600',
  'neon_gems_1500',
] as const;

const FEATURED_SKU_SET = new Set<string>(FEATURED_SKUS);
const GEM_PACK_SKU_SET = new Set<string>(GEM_PACK_SKUS);

interface ShardExchangeOption {
  id: string;
  gemCost: number;
  shardAmount: number;
  label: string;
  badge?: string;
}

const SHARD_EXCHANGE_OPTIONS: readonly ShardExchangeOption[] = [
  {
    id: 'exchange_1k',
    gemCost: 50,
    shardAmount: 1000,
    label: '1,000 Shards',
  },
  {
    id: 'exchange_5k',
    gemCost: 200,
    shardAmount: 5000,
    label: '5,000 Shards',
    badge: '+25% VALUE',
  },
];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

type StatusTone = 'success' | 'warning';

interface StatusBannerState {
  message: string;
  tone: StatusTone;
}

interface ShopItemRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  buttonTitle: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  glowColor?: string;
  badge?: string;
  badgeTone?: 'highlight' | 'owned' | 'amber';
  cardTestID: string;
  buttonTestID: string;
}

const BADGE_TONE_STYLES = {
  highlight: { pill: 'badgeHighlight' as const, color: Colors.primary },
  owned: { pill: 'badgeOwned' as const, color: Colors.emeraldGreen },
  amber: { pill: 'badgeAmber' as const, color: Colors.tertiary },
};

function ShopItemRow({
  icon,
  title,
  description,
  buttonTitle,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  glowColor,
  badge,
  badgeTone = 'highlight',
  cardTestID,
  buttonTestID,
}: ShopItemRowProps) {
  const tone = BADGE_TONE_STYLES[badgeTone];
  return (
    <NeonCard
      variant={glowColor ? 'glow' : 'default'}
      glowColor={glowColor}
      padding="md"
      style={styles.itemCard}
      testID={cardTestID}
    >
      <View style={styles.cardRow}>
        <View style={styles.iconBox}>{icon}</View>
        <View style={styles.cardCopy}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle}>{title}</Text>
            {badge && (
              <View style={[styles.badgePill, styles[tone.pill]]}>
                <Text style={[styles.badgeText, { color: tone.color }]}>{badge}</Text>
              </View>
            )}
          </View>
          <Text style={styles.cardDesc}>{description}</Text>
        </View>
        <NeonButton
          title={buttonTitle}
          onPress={onPress}
          disabled={disabled}
          loading={loading}
          variant={variant}
          size="sm"
          testID={buttonTestID}
        />
      </View>
    </NeonCard>
  );
}

function renderProductIcon(sku: string): React.ReactNode {
  let path = GEM_ICON_PATH;
  let color: string = Colors.gem;
  let size = 28;

  if (sku === 'neon_starter_pack') {
    path = BUNDLE_ICON_PATH;
    color = Colors.primary;
  } else if (sku === 'neon_no_ads') {
    path = SHIELD_ICON_PATH;
    color = Colors.emeraldGreen;
  } else if (sku === 'neon_coin_2x') {
    path = BOLT_ICON_PATH;
    color = Colors.shard;
  } else if (sku === 'neon_vip_pass') {
    path = CROWN_ICON_PATH;
    color = Colors.neonPurple;
  } else {
    size = 18;
  }

  return (
    <Canvas style={{ width: size, height: size }}>
      <Path path={path} color={color} style="stroke" strokeWidth={2} />
    </Canvas>
  );
}

export const ShopScreen = React.memo(function ShopScreen({ testID }: { testID?: string }) {
  const shards = useMetaStore((s) => s.shards);
  const gems = useMetaStore((s) => s.gems);
  const entitlements = useMetaStore((s) => s.entitlements);
  const lastFreeGiftAt = useMetaStore((s) => s.lastFreeGiftAt);
  const addShards = useMetaStore((s) => s.addShards);
  const addGems = useMetaStore((s) => s.addGems);
  const canClaimDailyFreeGift = useMetaStore((s) => s.canClaimDailyFreeGift);
  const claimDailyFreeGift = useMetaStore((s) => s.claimDailyFreeGift);

  const [now, setNow] = useState(() => Date.now());
  const [purchasingSku, setPurchasingSku] = useState<string | null>(null);
  const [adLoading, setAdLoading] = useState(false);
  const [statusBanner, setStatusBanner] = useState<StatusBannerState | null>(null);

  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    logEvent('shop_view', {
      shards,
      gems,
    });
    return () => {
      mountedRef.current = false;
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, []);

  const giftAvailable = canClaimDailyFreeGift();

  useEffect(() => {
    if (giftAvailable) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [giftAvailable]);

  const showStatus = useCallback((message: string, tone: StatusTone = 'success') => {
    if (!mountedRef.current) return;
    setStatusBanner({ message, tone });
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setStatusBanner(null);
      }
      statusTimerRef.current = null;
    }, 3000);
  }, []);

  const catalog = getCatalog();

  const featuredProducts = useMemo(() => {
    const bySku = new Map(catalog.map((p) => [p.sku, p]));
    const ordered: IAPProduct[] = [];
    for (const sku of FEATURED_SKUS) {
      const found = bySku.get(sku);
      if (found) ordered.push(found);
    }
    for (const product of catalog) {
      if (!FEATURED_SKU_SET.has(product.sku) && !GEM_PACK_SKU_SET.has(product.sku)) {
        ordered.push(product);
      }
    }
    return ordered;
  }, [catalog]);

  const gemProducts = useMemo(() => {
    const bySku = new Map(catalog.map((p) => [p.sku, p]));
    const ordered: IAPProduct[] = [];
    for (const sku of GEM_PACK_SKUS) {
      const found = bySku.get(sku);
      if (found) ordered.push(found);
    }
    return ordered;
  }, [catalog]);

  const vipActive = entitlements.vipExpiresAt !== null && entitlements.vipExpiresAt > now;
  const vipDaysLeft = vipActive
    ? Math.max(1, Math.ceil(((entitlements.vipExpiresAt ?? now) - now) / ONE_DAY_MS))
    : 0;
  const nextGiftSeconds = Math.max(
    0,
    Math.ceil(((lastFreeGiftAt ?? now) + ONE_DAY_MS - now) / 1000)
  );

  const handleClaimDailyGift = () => {
    const gift = claimDailyFreeGift();
    if (!gift) {
      showStatus('Daily supply already claimed today.', 'warning');
      return;
    }
    playHaptic('notification');
    logEvent('shop_purchase', {
      item: 'daily_free_gift',
      shards: gift.shards,
      gems: gift.gems,
    });
    showStatus(`Claimed +${gift.shards} Shards & +${gift.gems} Gems!`);
  };

  const handleWatchAdForGems = async () => {
    if (adLoading) return;
    setAdLoading(true);
    playHaptic('light');
    try {
      const watched = await showRewardedAd(() => {
        addGems(20);
        playHaptic('notification');
        logEvent('ad_watched', {
          placement: 'shop_free_gems',
          reward_gems: 20,
        });
        showStatus('Reward claimed: +20 Gems!');
      });
      if (!watched) {
        showStatus('Rewarded ad unavailable right now. Try again shortly.', 'warning');
      }
    } catch {
      showStatus('Unable to load rewarded ad right now.', 'warning');
    } finally {
      if (mountedRef.current) {
        setAdLoading(false);
      }
    }
  };

  const handlePurchaseProduct = async (product: IAPProduct) => {
    if (purchasingSku) return;
    setPurchasingSku(product.sku);
    playHaptic('light');

    try {
      const result = await purchaseProduct(product.sku);
      if (!result.success) {
        showStatus(
          result.message || 'Purchase was cancelled or could not be completed.',
          'warning'
        );
        return;
      }

      playHaptic('notification');
      logEvent('shop_purchase', {
        item: product.sku,
        title: product.title,
        price: product.localizedPrice,
      });
      showStatus(result.message || `Purchased ${product.title}!`);
    } catch {
      showStatus('Purchase failed. Please try again.', 'warning');
    } finally {
      if (mountedRef.current) {
        setPurchasingSku(null);
      }
    }
  };

  const handleShardExchange = (option: ShardExchangeOption) => {
    if (gems < option.gemCost) {
      showStatus(`Need ${option.gemCost} Gems for ${option.label}.`, 'warning');
      return;
    }
    addGems(-option.gemCost);
    addShards(option.shardAmount);
    playHaptic('notification');
    logEvent('shop_purchase', {
      item: option.id,
      gem_cost: option.gemCost,
      shards: option.shardAmount,
    });
    showStatus(`Exchanged ${option.gemCost} Gems for +${option.shardAmount.toLocaleString()} Shards!`);
  };

  const getProductEntitlementState = (sku: string): { badge?: string; locked: boolean } => {
    if (sku === 'neon_no_ads' && entitlements.noAds) {
      return { badge: 'OWNED', locked: true };
    }
    if (sku === 'neon_coin_2x' && entitlements.coin2x) {
      return { badge: 'ACTIVE', locked: true };
    }
    if (sku === 'neon_vip_pass' && vipActive) {
      return { badge: `ACTIVE • ${vipDaysLeft}D`, locked: false };
    }
    if (sku === 'neon_starter_pack') {
      return { badge: 'BEST VALUE', locked: false };
    }
    return { locked: false };
  };

  const renderCatalogProduct = (product: IAPProduct) => {
    const { badge, locked } = getProductEntitlementState(product.sku);
    const priceLabel = product.localizedPrice;
    const isVip = product.sku === 'neon_vip_pass';
    const buttonTitle = locked
      ? badge || 'OWNED'
      : isVip && vipActive
        ? `EXTEND (${priceLabel})`
        : priceLabel;

    return (
      <ShopItemRow
        key={product.sku}
        icon={renderProductIcon(product.sku)}
        title={product.title}
        description={product.description}
        buttonTitle={buttonTitle}
        onPress={() => handlePurchaseProduct(product)}
        disabled={locked || (purchasingSku !== null && purchasingSku !== product.sku)}
        loading={purchasingSku === product.sku}
        variant={locked ? 'ghost' : isVip ? 'secondary' : 'primary'}
        glowColor={badge && !locked ? (isVip ? Colors.neonPurple : Colors.primary) : undefined}
        badge={badge}
        badgeTone={locked ? 'owned' : 'highlight'}
        cardTestID={`shop-item-${product.sku}`}
        buttonTestID={`shop-buy-${product.sku}`}
      />
    );
  };

  return (
    <SafeAreaView style={styles.container} testID={testID || 'shop-screen'}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>SHOP</Text>
        <View style={styles.currencyRow}>
          <View style={styles.currencyPill}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={SHARD_ICON_PATH} color={Colors.shard} style="fill" />
            </Canvas>
            <Text
              style={[styles.shardText, { fontVariant: ['tabular-nums'] }]}
              testID="shop-shards-balance"
            >
              {shards.toLocaleString()}
            </Text>
          </View>
          <View style={styles.currencyPill}>
            <Canvas style={{ width: 18, height: 18 }}>
              <Path path={GEM_ICON_PATH} color={Colors.gem} style="fill" />
            </Canvas>
            <Text
              style={[styles.gemText, { fontVariant: ['tabular-nums'] }]}
              testID="shop-gems-balance"
            >
              {gems.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>

      {/* Inline Neon Status Banner */}
      {statusBanner && (
        <View
          style={[
            styles.statusBanner,
            statusBanner.tone === 'warning' ? styles.statusBannerWarning : styles.statusBannerSuccess,
          ]}
          testID="shop-status-banner"
        >
          <Text
            style={[
              styles.statusBannerText,
              {
                color:
                  statusBanner.tone === 'warning' ? Colors.tertiary : Colors.emeraldGreen,
              },
            ]}
          >
            {statusBanner.message}
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        testID={`${testID || 'shop'}-list`}
      >
        {/* Daily Free Supply */}
        <Text style={styles.sectionHeader}>DAILY FREE SUPPLY</Text>
        <View style={styles.sectionStack}>
          <ShopItemRow
            icon={
              <Canvas style={{ width: 28, height: 28 }}>
                <Path path={GIFT_ICON_PATH} color={Colors.emeraldGreen} style="stroke" strokeWidth={2} />
              </Canvas>
            }
            title="🎁 DAILY SUPPLY GIFT"
            description={
              giftAvailable
                ? '+200 Shards & +15 Gems supply drop ready'
                : `Next supply in ${formatDuration(nextGiftSeconds)}`
            }
            buttonTitle={giftAvailable ? 'CLAIM' : 'CLAIMED'}
            onPress={handleClaimDailyGift}
            disabled={!giftAvailable}
            glowColor={giftAvailable ? Colors.emeraldGreen : undefined}
            cardTestID="shop-daily-gift-card"
            buttonTestID="shop-claim-daily-gift"
          />

          <ShopItemRow
            icon={
              <Canvas style={{ width: 28, height: 28 }}>
                <Path path={PLAY_ICON_PATH} color={Colors.primary} style="stroke" strokeWidth={2} />
              </Canvas>
            }
            title="🎬 WATCH AD FOR 20 GEMS"
            description="Watch a short sponsored transmission for +20 Gems"
            buttonTitle="WATCH"
            onPress={handleWatchAdForGems}
            loading={adLoading}
            cardTestID="shop-watch-ad-card"
            buttonTestID="shop-watch-ad-gems"
          />
        </View>

        {/* Featured Bundles & Permanent Boosts */}
        <Text style={styles.sectionHeader}>FEATURED BUNDLES & PERMANENT BOOSTS</Text>
        <View style={styles.sectionStack}>
          {featuredProducts.map(renderCatalogProduct)}
        </View>

        {/* Gem Packs */}
        <Text style={styles.sectionHeader}>GEM PACKS</Text>
        <View style={styles.sectionStack}>
          {gemProducts.map(renderCatalogProduct)}
        </View>

        {/* Shard Exchange */}
        <Text style={styles.sectionHeader}>SHARD EXCHANGE</Text>
        <View style={styles.sectionStack}>
          {SHARD_EXCHANGE_OPTIONS.map((option) => {
            const canAfford = gems >= option.gemCost;
            return (
              <ShopItemRow
                key={option.id}
                icon={
                  <Canvas style={{ width: 18, height: 18 }}>
                    <Path path={SHARD_ICON_PATH} color={Colors.shard} style="fill" />
                  </Canvas>
                }
                title={option.label}
                description={`${option.gemCost} 💎 → ${option.shardAmount.toLocaleString()} Shards`}
                buttonTitle={`${option.gemCost} 💎`}
                onPress={() => handleShardExchange(option)}
                disabled={!canAfford}
                variant={canAfford ? 'primary' : 'ghost'}
                badge={option.badge}
                badgeTone="amber"
                cardTestID={`shop-item-${option.id}`}
                buttonTestID={`shop-buy-${option.id}`}
              />
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md + (Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0),
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderNeon,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  currencyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  shardText: {
    ...Typography.hudCounterMd,
    color: Colors.shard,
  },
  gemText: {
    ...Typography.hudCounterMd,
    color: Colors.gem,
  },
  statusBanner: {
    borderRadius: BorderRadius.DEFAULT,
    borderWidth: 1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
    alignItems: 'center',
  },
  statusBannerSuccess: {
    backgroundColor: 'rgba(0, 230, 118, 0.14)',
    borderColor: Colors.emeraldGreen,
    ...Shadow.neonGlow(Colors.emeraldGreen, 0.25),
  },
  statusBannerWarning: {
    backgroundColor: 'rgba(255, 184, 0, 0.14)',
    borderColor: Colors.tertiary,
    ...Shadow.neonGlow(Colors.tertiary, 0.25),
  },
  statusBannerText: {
    ...Typography.labelMd,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: 100,
  },
  sectionHeader: {
    ...Typography.labelSm,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionStack: {
    gap: Spacing.sm,
  },
  itemCard: {
    backgroundColor: Colors.surface,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceContainer,
    borderWidth: 1,
    borderColor: Colors.borderNeon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCopy: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  cardTitle: {
    ...Typography.labelLg,
    color: Colors.text,
  },
  cardDesc: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    marginTop: 2,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  badgeHighlight: {
    backgroundColor: 'rgba(0, 240, 255, 0.12)',
    borderColor: Colors.primary,
  },
  badgeOwned: {
    backgroundColor: 'rgba(0, 230, 118, 0.14)',
    borderColor: Colors.emeraldGreen,
  },
  badgeAmber: {
    backgroundColor: 'rgba(255, 184, 0, 0.14)',
    borderColor: Colors.tertiary,
  },
  badgeText: {
    ...Typography.labelSm,
    fontSize: 9,
  },
});

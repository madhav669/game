import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView, Modal, Platform, StatusBar } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { useMetaStore } from '../store/useMetaStore';
import { Colors, Spacing, BorderRadius, Typography } from '../constants/theme';
import { AdUnits, getAdUnit } from '../constants/adUnits';
import { showRewardedAd } from '../services/AdService';
import { logEvent } from '../services/AnalyticsService';
import { ReviveModal } from '../components/molecules/ReviveModal';

type ShopItem = {
  key: string;
  title: string;
  description: string;
  price: number;
  icon: (color: string) => React.ReactNode;
  onPurchase: () => void;
};

const SHOP_ITEMS: ShopItem[] = [
  {
    key: 'extra_life',
    title: 'EXTRA LIFE',
    description: 'Adds 1 max HP to your core',
    price: 50,
    icon: (color) => (
      <Canvas style={{ width: 24, height: 24 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(12, 4);
            builder.lineTo(20, 8);
            builder.lineTo(20, 16);
            builder.lineTo(12, 20);
            builder.lineTo(4, 16);
            builder.lineTo(4, 8);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    onPurchase: () => {},
  },
  {
    key: 'rapid_fire',
    title: 'RAPID FIRE',
    description: 'Increases fire rate by 20%',
    price: 75,
    icon: (color) => (
      <Canvas style={{ width: 24, height: 24 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 4);
            builder.lineTo(16, 20);
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    onPurchase: () => {},
  },
  {
    key: 'core_upgrade',
    title: 'CORE UPGRADE',
    description: 'Increases maximum core HP by 50',
    price: 100,
    icon: (color) => (
      <Canvas style={{ width: 24, height: 24 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(16, 6);
            builder.lineTo(24, 14);
            builder.lineTo(16, 26);
            builder.lineTo(8, 14);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    onPurchase: () => {},
  },
  {
    key: 'shard_pack',
    title: 'SHARD PACK',
    description: '250 shards',
    price: 200,
    icon: (color) => (
      <Canvas style={{ width: 24, height: 24 }}>
        <Path
          path={(() => {
            const builder = Skia.PathBuilder.Make();
            builder.moveTo(4, 6);
            builder.lineTo(24, 6);
            builder.lineTo(24, 22);
            builder.lineTo(4, 22);
            builder.close();
            return builder.detach();
          })()}
          color={color}
          style="stroke"
          strokeWidth={2}
        />
      </Canvas>
    ),
    onPurchase: () => {},
  },
];

export const ShopScreen = React.memo(function ShopScreen({ testID }: { testID?: string }) {
  const { shards, gems } = useMetaStore();

  const handlePurchase = async (item: ShopItem) => {
    // Log shop view event when item is displayed
    logEvent('shop_view', {
      item: item.key,
      title: item.title,
      price: item.price,
      shards: shards,
    });

    // Try to watch ad for reward, fall back to direct purchase
    const adWatched = await showRewardedAd(() => {
      // Ad reward - give the item
      logEvent('shop_purchase', {
        item: item.key,
        title: item.title,
        price: item.price,
        success: true as any,
      });
      item.onPurchase();
    });

    if (!adWatched) {
      // No ad available, could show purchase prompt instead
      // For now, just treat as if ad was watched for demo
      logEvent('shop_purchase', {
        item: item.key,
        title: item.title,
        price: item.price,
        success: false as any,
        reason: 'no_ad_available',
      });
      item.onPurchase();
    }
  };

  return (
    <SafeAreaView style={styles.container} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.title}>SHOP</Text>
        <Text style={styles.subtitle}>Enhance your defenses</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        testID={`${testID || 'shop'}-list`}
      >
        {SHOP_ITEMS.map((item) => (
          <View
            key={item.key}
            style={styles.shopCard}
            testID={`shop-item-${item.key}`}
          >
            <View style={styles.shopHeader}>
              {item.icon(Colors.primary)}
              <View style={styles.shopInfo}>
                <Text style={styles.shopTitle}>{item.title}</Text>
                <Text style={styles.shopDescription}>{item.description}</Text>
              </View>
              <Text style={styles.shopPrice}>{item.price}</Text>
            </View>

            <View style={styles.shopActions}>
              <TouchableOpacity
                style={styles.shardButton}
                onPress={() => handlePurchase(item)}
                testID={`shop-buy-${item.key}`}
                accessibilityLabel={`Purchase ${item.title} for ${item.price} shards`}
              >
                <Text style={styles.shardButtonText}>
                  {item.price} SHARDS
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Revive modal trigger at bottom */}
      <View style={styles.revealContainer}>
        <TouchableOpacity
          style={styles.revealButton}
          onPress={() => {}}
          testID="shop-reveal-revoke"
        >
          <Text style={styles.revealText}>
            {'&nbsp; Revive on death &nbsp;'}
          </Text>
        </TouchableOpacity>
      </View>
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
    marginBottom: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  subtitle: {
    ...Typography.bodyMd,
    color: Colors.textMuted,
  },
  listContent: {
    paddingBottom: 100,
  },
  shopCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  shopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    width: '100%',
  },
  shopInfo: {
    flex: 1,
  },
  shopTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  shopDescription: {
    ...Typography.bodySm,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  shopPrice: {
    ...Typography.labelLg,
    color: Colors.shard,
    fontWeight: 'bold',
  },
  shopActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: Spacing.md,
  },
  shardButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minWidth: 120,
  },
  shardButtonText: {
    ...Typography.labelMd,
    color: Colors.bg,
    textTransform: 'uppercase',
  },
  revealContainer: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  revealButton: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  revealText: {
    ...Typography.labelMd,
    color: Colors.primary,
    textTransform: 'uppercase',
  },
});
import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Canvas, Path, Skia, Paint } from '@shopify/react-native-skia';
import { useSharedValue, useAnimatedStyle, withTiming, withSpring } from 'react-native-reanimated';
import { Colors, Spacing, BorderRadius, Typography } from '../../constants/theme';
import { useMetaStore } from '../../store/useMetaStore';

type TabKey = 'battle' | 'lab' | 'vault' | 'shop';

const TAB_ICONS: Record<TabKey, (color: string) => React.ReactNode> = {
  battle: (color) => (
    <Canvas style={{ width: 24, height: 24 }}>
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(12, 4);
          builder.lineTo(20, 16);
          builder.lineTo(4, 16);
          builder.close();
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(12, 10);
          builder.lineTo(12, 20);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
    </Canvas>
  ),
  lab: (color) => (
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
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(12, 12);
          builder.lineTo(12, 18);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(8, 15);
          builder.lineTo(16, 15);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
    </Canvas>
  ),
  vault: (color) => (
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
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(12, 8);
          builder.lineTo(12, 14);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(8, 11);
          builder.lineTo(16, 11);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
    </Canvas>
  ),
  shop: (color) => (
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
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(8, 10);
          builder.lineTo(16, 10);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(8, 14);
          builder.lineTo(16, 14);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          builder.moveTo(12, 10);
          builder.lineTo(12, 14);
          return builder.detach();
        })()}
        color={color}
        style="stroke"
        strokeWidth={2}
      />
    </Canvas>
  ),
};

const TAB_LABELS: Record<TabKey, string> = {
  battle: 'BATTLE',
  lab: 'LAB',
  vault: 'VAULT',
  shop: 'SHOP',
};

const TABS: TabKey[] = ['battle', 'lab', 'vault', 'shop'];

interface BottomNavProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  testID?: string;
}

export const BottomNav = React.memo(function BottomNav({
  activeTab,
  onTabChange,
  testID,
}: BottomNavProps) {
  const indicatorX = useSharedValue(0);
  const tabWidth = useSharedValue(0);

  const { shards, gems } = useMetaStore();

  const activeIndex = TABS.indexOf(activeTab);

  React.useEffect(() => {
    const width = 320 / 4;
    tabWidth.value = width;
    indicatorX.value = activeIndex * width;
  }, [activeIndex]);

  const tabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(indicatorX.value, { damping: 20, stiffness: 300 }) }],
  }));

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.currencyRow}>
        <View style={styles.currencyItem}>
          <Canvas style={{ width: 16, height: 16 }}>
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                builder.moveTo(8, 2);
                builder.lineTo(14, 8);
                builder.lineTo(8, 14);
                builder.lineTo(2, 8);
                builder.close();
                return builder.detach();
              })()}
              color={Colors.shard}
              style="fill"
            />
          </Canvas>
          <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>{shards.toLocaleString()}</Text>
        </View>
        <View style={styles.currencyItem}>
          <Canvas style={{ width: 16, height: 16 }}>
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                builder.moveTo(12, 2);
                builder.lineTo(22, 10);
                builder.lineTo(12, 18);
                builder.lineTo(2, 10);
                builder.close();
                return builder.detach();
              })()}
              color={Colors.gem}
              style="fill"
            />
          </Canvas>
          <Text style={[styles.currencyText, { fontVariant: ['tabular-nums'] }]}>{gems}</Text>
        </View>
      </View>

      <View style={styles.tabBar}>
        <View
          style={[
            styles.indicator,
            { width: tabWidth.value },
          ]}
        />

        {TABS.map((tab, index) => (
          <TouchableOpacity
            key={tab}
            style={styles.tab}
            onPress={() => onTabChange(tab)}
            testID={`${testID || 'bottom-nav'}-tab-${tab}`}
            accessibilityLabel={TAB_LABELS[tab]}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === tab }}
          >
            <View
              style={[
                styles.tabIcon,
                { opacity: activeTab === tab ? 1 : 0.6 },
              ]}
            >
              {TAB_ICONS[tab](activeTab === tab ? Colors.primary : Colors.textMuted)}
            </View>
            <Text
              style={[
                styles.tabLabel,
                { color: activeTab === tab ? Colors.primary : Colors.textMuted },
              ]}
            >
              {TAB_LABELS[tab]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  currencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  currencyText: {
    ...Typography.hudCounterMd,
    color: Colors.text,
  },
  tabBar: {
    flexDirection: 'row',
    position: 'relative',
    height: 56,
  },
  indicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    backgroundColor: Colors.primary,
    borderTopLeftRadius: BorderRadius.full,
    borderTopRightRadius: BorderRadius.full,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    zIndex: 1,
  },
  tabIcon: {
    width: 24,
    height: 24,
  },
  tabLabel: {
    ...Typography.labelSm,
    textTransform: 'uppercase',
  },
});
import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Platform } from 'react-native';
import { Canvas, Path, Skia, SkPath } from '@shopify/react-native-skia';
import { useMetaStore } from '../store/useMetaStore';

type TabKey = 'battle' | 'lab' | 'vault' | 'shop';

const TAB_ACCENTS: Record<TabKey, string> = {
  battle: '#00F0FF',
  lab: '#FF007F',
  vault: '#FFB800',
  shop: '#00E676',
};

function createBattleIcon(): SkPath {
  const b = Skia.PathBuilder.Make();
  b.addCircle(11, 11, 6.5);
  // 4 reticle ticks crossing the outer ring
  b.moveTo(11, 2);
  b.lineTo(11, 6);
  b.moveTo(11, 16);
  b.lineTo(11, 20);
  b.moveTo(2, 11);
  b.lineTo(6, 11);
  b.moveTo(16, 11);
  b.lineTo(20, 11);
  return b.detach();
}

function createLabIcon(): SkPath {
  const b = Skia.PathBuilder.Make();
  // Flask lip
  b.moveTo(7.5, 2.5);
  b.lineTo(14.5, 2.5);
  // Flask neck and conical body
  b.moveTo(13, 2.5);
  b.lineTo(13, 8.5);
  b.lineTo(18.5, 17.5);
  b.quadTo(19, 19.5, 17, 19.5);
  b.lineTo(5, 19.5);
  b.quadTo(3, 19.5, 3.5, 17.5);
  b.lineTo(9, 8.5);
  b.lineTo(9, 2.5);
  // Liquid level line
  b.moveTo(6, 14.5);
  b.lineTo(16, 14.5);
  return b.detach();
}

function createVaultIcon(): SkPath {
  const b = Skia.PathBuilder.Make();
  // Outer hexagon
  const cx = 11;
  const cy = 11;
  const r = 8.5;
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) b.moveTo(x, y);
    else b.lineTo(x, y);
  }
  b.close();
  // Inner diamond core
  b.moveTo(11, 7);
  b.lineTo(15, 11);
  b.lineTo(11, 15);
  b.lineTo(7, 11);
  b.close();
  return b.detach();
}

function createShopIcon(): SkPath {
  const b = Skia.PathBuilder.Make();
  // Outer faceted diamond prism
  b.moveTo(6.5, 4);
  b.lineTo(15.5, 4);
  b.lineTo(19.5, 9);
  b.lineTo(11, 19);
  b.lineTo(2.5, 9);
  b.close();
  // Girdle & inner facets
  b.moveTo(2.5, 9);
  b.lineTo(19.5, 9);
  b.moveTo(6.5, 4);
  b.lineTo(8.5, 9);
  b.lineTo(11, 19);
  b.moveTo(15.5, 4);
  b.lineTo(13.5, 9);
  b.lineTo(11, 19);
  return b.detach();
}

const TAB_ICON_PATHS: Record<TabKey, SkPath> = {
  battle: createBattleIcon(),
  lab: createLabIcon(),
  vault: createVaultIcon(),
  shop: createShopIcon(),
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
  const { shards, gems } = useMetaStore();

  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.currencyRow}>
        <View style={styles.currencyItem}>
          <View style={{ width: 16, height: 16, backgroundColor: '#FFB800' }} />
          <Text style={styles.currencyText}>{shards.toLocaleString()}</Text>
        </View>
        <View style={styles.currencyItem}>
          <View style={{ width: 16, height: 16, backgroundColor: '#00F0FF' }} />
          <Text style={styles.currencyText}>{gems}</Text>
        </View>
      </View>

      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab;
          const accentColor = TAB_ACCENTS[tab];
          return (
            <TouchableOpacity
              key={tab}
              style={styles.tab}
              onPress={() => onTabChange(tab)}
              testID={`${testID || 'bottom-nav'}-tab-${tab}`}
              accessibilityLabel={TAB_LABELS[tab]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              {isActive && (
                <View
                  style={[
                    styles.activeIndicator,
                    { backgroundColor: accentColor, shadowColor: accentColor },
                  ]}
                />
              )}
              <Canvas style={{ width: 22, height: 22 }}>
                <Path
                  path={TAB_ICON_PATHS[tab]}
                  color={isActive ? accentColor : '#849495'}
                  style="stroke"
                  strokeWidth={1.8}
                  strokeCap="round"
                  strokeJoin="round"
                />
              </Canvas>
              <Text
                style={[
                  styles.tabLabel,
                  isActive && [styles.tabLabelActive, { color: accentColor }],
                ]}
              >
                {TAB_LABELS[tab]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#141923',
    paddingTop: 8,
    paddingBottom: Platform.OS === 'android' ? 48 : 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 240, 255, 0.15)',
  },
  currencyRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  currencyText: {
    color: '#E1E2EB',
    fontSize: 14,
    fontWeight: 'bold',
  },
  tabBar: {
    flexDirection: 'row',
    position: 'relative',
    height: 56,
    backgroundColor: '#000000AA',
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    width: 36,
    height: 3,
    borderRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    zIndex: 1,
  },
  tabLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    color: '#849495',
  },
  tabLabelActive: {
    fontWeight: 'bold',
  },
});
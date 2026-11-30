import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Platform } from 'react-native';
import { useMetaStore } from '../store/useMetaStore';

type TabKey = 'battle' | 'lab' | 'vault' | 'shop';

const TAB_ICONS: Record<TabKey, React.ReactNode> = {
  battle: (
    <View style={{ width: 24, height: 24, backgroundColor: '#00F0FF', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#00363A', fontSize: 12, fontWeight: 'bold' }}>B</Text>
    </View>
  ),
  lab: (
    <View style={{ width: 24, height: 24, backgroundColor: '#FF007F', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#65002E', fontSize: 12, fontWeight: 'bold' }}>L</Text>
    </View>
  ),
  vault: (
    <View style={{ width: 24, height: 24, backgroundColor: '#FFB800', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#412D00', fontSize: 12, fontWeight: 'bold' }}>V</Text>
    </View>
  ),
  shop: (
    <View style={{ width: 24, height: 24, backgroundColor: '#00E676', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#690005', fontSize: 12, fontWeight: 'bold' }}>S</Text>
    </View>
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
  const { shards, gems } = useMetaStore();

  const activeIndex = TABS.indexOf(activeTab);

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
            {TAB_ICONS[tab]}
            <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>{TAB_LABELS[tab]}</Text>
          </TouchableOpacity>
        ))}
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
  indicator: {
    position: 'absolute',
    bottom: 0,
    height: 3,
    backgroundColor: '#00F0FF',
    width: 80,
    borderTopLeftRadius: 9999,
    borderTopRightRadius: 9999,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },
  tabIcon: {
    width: 24,
    height: 24,
  },
  tabLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    color: '#849495',
  },
  tabLabelActive: {
    color: '#00F0FF',
    fontWeight: 'bold',
  },
});
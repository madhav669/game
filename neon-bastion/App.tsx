import React, { useState, useRef, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { BottomNav } from './src/components/BottomNav';
import { BattleScreen } from './src/screens/BattleScreen';
import { LabScreen } from './src/screens/LabScreen';
import { VaultScreen } from './src/screens/VaultScreen';
import { ShopScreen } from './src/screens/ShopScreen';
import { GameLoop, GameLoopConfig } from './src/engine/GameLoop';
import { entityPool } from './src/engine/EntityPool';

export default function App() {
  const [activeTab, setActiveTab] = useState<'battle' | 'lab' | 'vault' | 'shop'>('battle');
  const gameLoopRef = useRef<GameLoop | null>(null);

  // Initialize game loop once
  useEffect(() => {
    gameLoopRef.current = new GameLoop({ fpsMode: 'adaptive' } as GameLoopConfig, {
      onWaveComplete: (wave, shardsEarned) => {
        // Handle wave complete
      },
      onGameOver: (finalWave, totalShards) => {
        setActiveTab('battle');
      },
      onShardCollected: (value) => {},
      onCoreDamaged: (hp, maxHp) => {},
      onCoreShieldChanged: (shield, maxShield) => {},
      onOverdriveStateChanged: (active, cooldownRemaining) => {},
      onBuffSelect: (wave) => {},
      onScreenShake: (intensity, duration) => {},
      onSpawnParticles: (kind, x, y, count, color) => {},
    });
    return () => {
      gameLoopRef.current?.destroy();
    };
  }, []);

  const screens = {
    battle: gameLoopRef.current ? (
      <BattleScreen
        gameLoop={gameLoopRef.current}
        onPause={() => setActiveTab('battle')}
        onGameOver={(wave, shards) => {
          setActiveTab('battle');
        }}
        onBuffSelect={(wave) => {}}
        onAdBoost={() => {}}
        adBoostAvailable={false}
      />
    ) : null,
    lab: <LabScreen />,
    vault: <VaultScreen />,
    shop: <ShopScreen />,
  };

  const onTabChange = (tab: 'battle' | 'lab' | 'vault' | 'shop') => setActiveTab(tab);

  return (
    <View style={styles.container}>
      {screens[activeTab]}
      {activeTab === 'battle' && <BottomNav activeTab={activeTab} onTabChange={onTabChange} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
});
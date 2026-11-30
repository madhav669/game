import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomNav } from './src/components/BottomNav';
import { BattleScreen } from './src/screens/BattleScreen';
import { LabScreen } from './src/screens/LabScreen';
import { VaultScreen } from './src/screens/VaultScreen';
import { ShopScreen } from './src/screens/ShopScreen';
import { GameLoop, GameLoopConfig } from './src/engine/GameLoop';
import { requestConsentAndInitialize, showRewardedAd } from './src/services/AdService';
import { initializeBilling } from './src/services/BillingService';
import { initializeRemoteConfig } from './src/services/RemoteConfigService';
import { useMetaStore } from './src/store/useMetaStore';
import { logEvent } from './src/services/AnalyticsService';

type TabKey = 'battle' | 'lab' | 'vault' | 'shop';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('battle');
  const [gameLoop, setGameLoop] = useState<GameLoop | null>(null);
  const [adBoostAvailable, setAdBoostAvailable] = useState(true);
  const pausedByTabRef = useRef(false);
  const adBoostWavesLeftRef = useRef(0);

  // Initialize services and game loop once
  useEffect(() => {
    const initializeServices = async () => {
      try {
        await initializeRemoteConfig();
      } catch (err) {
        if (__DEV__) console.warn('[App] RemoteConfig init error:', err);
      }
      try {
        await requestConsentAndInitialize();
      } catch (err) {
        if (__DEV__) console.warn('[App] AdService consent/init error:', err);
      }
      try {
        await initializeBilling();
      } catch (err) {
        if (__DEV__) console.warn('[App] BillingService init error:', err);
      }
    };
    void initializeServices();

    const loop = new GameLoop(
      { fpsMode: useMetaStore.getState().settings.fpsMode } as GameLoopConfig,
      {
        onWaveComplete: (wave, shardsEarned) => {
          const currentState = loop.getState();
          if (currentState === 'playing' && wave === 1 && shardsEarned === 0) {
            adBoostWavesLeftRef.current = 0;
            loop.setShardMultiplier(1);
            setAdBoostAvailable(true);
            return;
          }

          if (currentState === 'waveTransition') {
            logEvent('wave_clear', {
              wave,
              shardsEarned,
              platform: Platform.OS,
            });
            if (wave > 0 && wave % 10 === 0) {
              useMetaStore.getState().addCrate('rare');
            }
            if (adBoostWavesLeftRef.current > 0) {
              adBoostWavesLeftRef.current -= 1;
              if (adBoostWavesLeftRef.current <= 0) {
                loop.setShardMultiplier(1);
                setAdBoostAvailable(true);
              }
            }
          }
        },
        onGameOver: (finalWave, totalShards) => {
          adBoostWavesLeftRef.current = 0;
          loop.setShardMultiplier(1);
          setAdBoostAvailable(true);
          logEvent('game_over', {
            wave: finalWave,
            shards: totalShards,
            platform: Platform.OS,
          });
        },
        onShardCollected: () => {},
        onCoreDamaged: () => {},
        onCoreShieldChanged: () => {},
        onOverdriveStateChanged: () => {},
        onBuffSelect: () => {},
        onScreenShake: () => {},
        onSpawnParticles: () => {},
      }
    );
    setGameLoop(loop);
    return () => {
      loop.destroy();
    };
  }, []);

  const handleTabChange = useCallback(
    (tab: TabKey) => {
      if (tab === activeTab) return;

      if (gameLoop) {
        if (activeTab === 'battle' && tab !== 'battle') {
          if (gameLoop.getState() === 'playing') {
            gameLoop.pause();
            pausedByTabRef.current = true;
          }
        } else if (tab === 'battle') {
          gameLoop.applyUpgrades(useMetaStore.getState().upgrades);
          if (pausedByTabRef.current) {
            pausedByTabRef.current = false;
            gameLoop.resume();
          }
        }
      }

      setActiveTab(tab);
    },
    [activeTab, gameLoop]
  );

  const handleAdBoost = useCallback(() => {
    if (!adBoostAvailable || !gameLoop) return;
    showRewardedAd(() => {
      gameLoop.setShardMultiplier(1.5);
      adBoostWavesLeftRef.current = 3;
      setAdBoostAvailable(false);
    });
  }, [adBoostAvailable, gameLoop]);

  const handleQuitToHub = useCallback(() => {
    adBoostWavesLeftRef.current = 0;
    gameLoop?.setShardMultiplier(1);
    setAdBoostAvailable(true);
    handleTabChange('lab');
  }, [gameLoop, handleTabChange]);

  const screens = {
    battle: gameLoop ? (
      <BattleScreen
        gameLoop={gameLoop}
        onQuitToHub={handleQuitToHub}
        onAdBoost={handleAdBoost}
        adBoostAvailable={adBoostAvailable}
      />
    ) : null,
    lab: <LabScreen />,
    vault: <VaultScreen />,
    shop: <ShopScreen />,
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.container}>
        <View style={styles.screenContainer}>{screens[activeTab]}</View>
        <BottomNav activeTab={activeTab} onTabChange={handleTabChange} />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  screenContainer: {
    flex: 1,
  },
});
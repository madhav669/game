import React, { useRef, useEffect, useState } from 'react';
import { Canvas, Circle, BlendMode, Group as G } from '@shopify/react-native-skia';
import { useSharedValue, useDerivedValue, withTiming, withSpring } from 'react-native-reanimated';
import { Colors } from '../constants/theme';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
};

const presets: Record<string, { color: string; particleCount: number; gravity: number }> = {
  shard: { color: Colors.shard, particleCount: 8, gravity: 200 },
  neon: { color: Colors.primary, particleCount: 12, gravity: 150 },
  core: { color: Colors.secondary, particleCount: 16, gravity: 250 },
};

export const ParticleExplosion = ({
  x,
  y,
  preset = 'shard',
  onComplete,
}: {
  x: number;
  y: number;
  preset?: 'shard' | 'neon' | 'core';
  onComplete?: () => void;
}) => {
  const particles = useRef<Particle[]>([]);
  const animationProgress = useSharedValue(0);
  const startTime = useSharedValue(Date.now());

  const presetInfo = presets[preset];

  useEffect(() => {
    const particleList: Particle[] = [];

    for (let i = 0; i < presetInfo.particleCount; i++) {
      const angle = (i / presetInfo.particleCount) * Math.PI * 2;
      const velocity = 5 + Math.random() * 3;
      const vx = Math.cos(angle) * velocity;
      const vy = Math.sin(angle) * velocity - 2 + Math.random() * 4;

      particleList.push({
        x,
        y,
        vx,
        vy,
        life: 1,
        color: presetInfo.color,
        size: 2 + Math.random() * 3,
      });
    }

    particles.current = particleList;
    startTime.value = Date.now();
    animationProgress.value = 0;
  }, [x, y, preset]);

  useDerivedValue(() => {
    if (particles.current.length === 0 || animationProgress.value >= 1) {
      if (onComplete) {
        setTimeout(() => onComplete(), 10);
      }
      return;
    }

    const now = Date.now();
    const elapsed = now - startTime.value;
    const duration = 800;

    const t = Math.min(elapsed / duration, 1);

    particles.current = particles.current.map(p => {
      p.vy += presetInfo.gravity * (t / duration) * 0.016;
      p.x += p.vx * (1 - t);
      p.y += p.vy * (1 - t);
      p.life = 1 - t;
      return p;
    });

    const allDead = particles.current.every(p => p.life <= 0 || p.y > 1000);
    if (allDead && onComplete) {
      setTimeout(() => onComplete(), 50);
    }

    animationProgress.value = t;
  }, [animationProgress]);

  return (
    <Canvas style={{ width: 100, height: 100 }}>

      {particles.current.map((p, i) => (
        <G key={i}>
          <Circle
            cx={p.x}
            cy={p.y}
            r={p.size * p.life}
            color={p.color}
            blendMode={BlendMode.Plus as any}
          />
        </G>
      ))}
    </Canvas>
  );
};

export const useParticleExplosion = ({
  x,
  y,
  preset = 'shard',
}: {
  x: number;
  y: number;
  preset?: 'shard' | 'neon' | 'core';
}) => {
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    setCompleted(false);
    const timeout = setTimeout(() => {
      setCompleted(true);
    }, 800);

    return () => clearTimeout(timeout);
  }, [x, y, preset]);

  return completed;
};

export const CoreHitScreenShake = ({
  intensity = 'medium',
}: {
  intensity?: 'light' | 'medium' | 'heavy';
}) => {
  const shakeOffset = useSharedValue(0);

  useEffect(() => {
    const amplitude = { light: 5, medium: 15, heavy: 30 }[intensity];
    const duration = 200;

    shakeOffset.value = withTiming(
      amplitude,
      { duration },
      () => {
        shakeOffset.value = withSpring(0, { damping: 15, stiffness: 200 });
      }
    );
  }, [intensity]);

  // Return the shared value directly for reanimated use
  return shakeOffset;
};

export const useCoreHitScreenShake = (intensity = 'medium') => {
  const shakeOffset = useSharedValue(0);

  useEffect(() => {
    const amplitude = { light: 5, medium: 15, heavy: 30 }[intensity];
    const duration = 200;

    shakeOffset.value = withTiming(
      amplitude as any,
      { duration },
      () => {
        shakeOffset.value = withSpring(0, { damping: 15, stiffness: 200 } as any);
      }
    );
  }, [intensity]);

  // Return the shared value directly for reanimated use, not .value
  return shakeOffset;
};
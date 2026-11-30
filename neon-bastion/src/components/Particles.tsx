import React, { useRef, useEffect, useState } from 'react';
import { Canvas, Path, Skia, BlendMode, Paint, useCanvasRef, Circle, useValue } from '@shopify/react-native-skia';
import { useSharedValue, useDerivedValue, withTiming, withSpring } from 'react-native-reanimated';
import { logHapticEvent } from '../../services/AudioHapticsService';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number; // 0-1, decreasing
  color: string;
  size: number;
};

type ParticlePreset = {
  name: string;
  color: string;
  particleCount: number;
  gravity: number;
};

const presets: Record<string, ParticlePreset> = {
  shard: {
    name: 'shard',
    color: '#00FFAA',
    particleCount: 8,
    gravity: 200,
  },
  neon: {
    name: 'neon',
    color: '#FF00FF',
    particleCount: 12,
    gravity: 150,
  },
  core: {
    name: 'core',
    color: '#FF33AA',
    particleCount: 16,
    gravity: 250,
  },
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
  const canvasRef = useRef<Canvas | null>(null);
  const particles = useRef<Particle[]>([]);
  const animationProgress = useValue(0);
  const startTime = useValue(Date.now());

  const presetInfo = presets[preset];

  // Initialize particles on mount or when x/y changes
  useEffect(() => {
    const particleList: Particle[] = [];
    const particleColors = presetInfo.color.split('');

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
    startTime.current = Date.now();
  }, [x, y, preset]);

  // Animation loop - update particle positions
  useDerivedValue(() => {
    if (particles.current.length === 0 || animationProgress.current >= 1) {
      if (onComplete) {
        setTimeout(() => onComplete(), 10);
      }
      return;
    }

    const now = Date.now();
    const elapsed = now - startTime.current;
    const duration = 800; // 800ms total

    const t = Math.min(elapsed / duration, 1);

    particles.current = particles.current.map(p => {
      // Apply gravity
      p.vy += presetInfo.gravity * (t / duration) * 0.016;
      p.x += p.vx * (1 - t);
      p.y += p.vy * (1 - t);
      p.life = 1 - t;

      return p;
    });

    // Complete when all particles fade out
    const allDead = particles.current.every(p => p.life <= 0 || p.y > 1000);
    if (allDead && onComplete) {
      setTimeout(() => onComplete(), 50);
    }

    animationProgress.current = t;
  }, [animationProgress]);

  return (
    <Canvas ref={canvasRef} style={{ width: 100, height: 100 }}>

      {particles.current.map((p, i) => (
        <g key={i}>
          <Circle
            cx={p.x}
            cy={p.y}
            r={p.size * p.life}
            color={p.color}
            blendMode={BlendMode.Plus}
          />
        </g>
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
  const [completed, setCompleted] = React.useState(false);

  React.useEffect(() => {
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
    // Trigger shake based on intensity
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

  return shakeOffset;
};

export const useCoreHitScreenShake = (intensity = 'medium') => {
  const shakeOffset = useSharedValue(0);

  React.useEffect(() => {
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

  return shakeOffset;
};
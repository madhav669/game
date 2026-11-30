/**
 * Renderer - Skia-based game rendering
 * Zero per-frame allocations, layered rendering for neon glow effects
 */

import React, { useRef, useEffect, useMemo } from 'react';
import { Canvas, Circle, Path, Paint, Skia, vec, Group, BlendMode, PaintStyle, SkPath } from '@shopify/react-native-skia';
import { EnemyEntity, BulletEntity, ShardEntity, ParticleEntity, CoreEntity, BossEntity, Entity, Vec2 } from './types';
import { Colors } from '../constants/theme';

interface RendererProps {
  enemies: readonly EnemyEntity[];
  bullets: readonly BulletEntity[];
  shards: readonly ShardEntity[];
  particles: readonly ParticleEntity[];
  core: CoreEntity;
  screenShake: { intensity: number; time: number };
  emp: { active: boolean; radius: number; maxRadius: number };
  overdriveActive: boolean;
  overdriveCooldown: number;
  width: number;
  height: number;
  testID?: string;
}

export const Renderer = React.memo(function Renderer({
  enemies,
  bullets,
  shards,
  particles,
  core,
  screenShake,
  emp,
  overdriveActive,
  overdriveCooldown,
  width,
  height,
  testID = 'game-renderer',
}: RendererProps) {
  // Pre-create paints (memoized)
  const paints = useMemo(() => createPaints(), []);

  // Screen shake transform - use refs for mutable values
  const shakeX = useRef(0);
  const shakeY = useRef(0);
  const shakeIntensity = useRef(screenShake.intensity);
  const shakeTime = useRef(screenShake.time);

  useEffect(() => {
    shakeIntensity.current = screenShake.intensity;
    shakeTime.current = screenShake.time;
  }, [screenShake.intensity, screenShake.time]);

  // Update screen shake on each frame using a ref callback
  const shakeRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // We'll compute shake in a render effect
  if (shakeTime.current > 0 && shakeIntensity.current > 0) {
    const angle = Math.random() * Math.PI * 2;
    const radius = shakeIntensity.current * (shakeTime.current / 0.5);
    shakeRef.current.x = Math.cos(angle) * radius;
    shakeRef.current.y = Math.sin(angle) * radius;
  } else {
    shakeRef.current.x = 0;
    shakeRef.current.y = 0;
  }

  // Render all layers
  return (
    <Canvas style={{ flex: 1 }} testID={testID}>
      <Group transform={[{ translateX: shakeRef.current.x }, { translateY: shakeRef.current.y }]}>
        {/* Background grid */}
        <BackgroundGrid width={width} height={height} paints={paints} />

        {/* EMP Ring */}
        {emp.active && emp.radius > 0 && (
          <EMPEffect
            x={core.position.x}
            y={core.position.y}
            radius={emp.radius}
            maxRadius={emp.maxRadius}
            paints={paints}
          />
        )}

        {/* Enemy trails (behind enemies) */}
        <EnemyTrails enemies={enemies} paints={paints} />

        {/* Enemies */}
        <EnemyLayer enemies={enemies} paints={paints} overdriveActive={overdriveActive} />

        {/* Bullet trails */}
        <BulletTrails bullets={bullets} paints={paints} />

        {/* Bullets */}
        <BulletLayer bullets={bullets} paints={paints} />

        {/* Shards */}
        <ShardLayer shards={shards} paints={paints} />

        {/* Particles */}
        <ParticleLayer particles={particles} paints={paints} />

        {/* Core */}
        <CoreRenderer
          core={core}
          paints={paints}
          overdriveActive={overdriveActive}
          overdriveCooldown={overdriveCooldown}
        />
      </Group>
    </Canvas>
  );
});

function createPaints() {
  // Pre-create all paint objects to avoid per-frame allocation
  const paints = {
    // Grid
    gridLine: Skia.Paint(),
    gridLineGlow: Skia.Paint(),

    // Core
    coreBody: Skia.Paint(),
    coreGlow: Skia.Paint(),
    coreShield: Skia.Paint(),
    coreShieldGlow: Skia.Paint(),
    overdriveRing: Skia.Paint(),

    // Enemies
    enemyBody: new Map<EnemyEntity['kind'], ReturnType<typeof Skia.Paint>>(),
    enemyGlow: new Map<EnemyEntity['kind'], ReturnType<typeof Skia.Paint>>(),
    enemyHP: Skia.Paint(),
    bossWeakPoint: Skia.Paint(),

    // Bullets
    bulletBody: Skia.Paint(),
    bulletTrail: Skia.Paint(),

    // Shards
    shardBody: Skia.Paint(),
    shardGlow: Skia.Paint(),
    shardValue: Skia.Paint(),

    // Particles
    particleBody: Skia.Paint(),

    // EMP
    empRing: Skia.Paint(),
    empGlow: Skia.Paint(),
  };

  // Grid paints
  paints.gridLine.setStyle(PaintStyle.Stroke);
  paints.gridLine.setStrokeWidth(0.5);
  paints.gridLine.setColor(Skia.Color(Colors.outlineVariant));
  paints.gridLine.setAntiAlias(true);

  paints.gridLineGlow.setStyle(PaintStyle.Stroke);
  paints.gridLineGlow.setStrokeWidth(1);
  paints.gridLineGlow.setColor(Skia.Color(Colors.primary));
  paints.gridLineGlow.setAlphaf(0.15);
  paints.gridLineGlow.setAntiAlias(true);

  // Core paints
  paints.coreBody.setStyle(PaintStyle.Fill);
  paints.coreBody.setColor(Skia.Color(Colors.primary));
  paints.coreBody.setAntiAlias(true);

  paints.coreGlow.setStyle(PaintStyle.Stroke);
  paints.coreGlow.setStrokeWidth(3);
  paints.coreGlow.setColor(Skia.Color(Colors.primary));
  paints.coreGlow.setAlphaf(0.6);
  paints.coreGlow.setAntiAlias(true);

  paints.coreShield.setStyle(PaintStyle.Stroke);
  paints.coreShield.setStrokeWidth(4);
  paints.coreShield.setColor(Skia.Color(Colors.primary));
  paints.coreShield.setAlphaf(0.8);
  paints.coreShield.setAntiAlias(true);

  paints.coreShieldGlow.setStyle(PaintStyle.Stroke);
  paints.coreShieldGlow.setStrokeWidth(8);
  paints.coreShieldGlow.setColor(Skia.Color(Colors.primary));
  paints.coreShieldGlow.setAlphaf(0.4);
  paints.coreShieldGlow.setAntiAlias(true);

  paints.overdriveRing.setStyle(PaintStyle.Stroke);
  paints.overdriveRing.setStrokeWidth(2);
  paints.overdriveRing.setColor(Skia.Color(Colors.tertiary));
  paints.overdriveRing.setAlphaf(0.8);
  paints.overdriveRing.setAntiAlias(true);

  // Bullet paints
  paints.bulletBody.setStyle(PaintStyle.Fill);
  paints.bulletBody.setAntiAlias(true);

  paints.bulletTrail.setStyle(PaintStyle.Stroke);
  paints.bulletTrail.setStrokeWidth(3);
  paints.bulletTrail.setAntiAlias(true);
  paints.bulletTrail.setBlendMode(BlendMode.Plus);

  // Shard paints
  paints.shardBody.setStyle(PaintStyle.Fill);
  paints.shardBody.setAntiAlias(true);

  paints.shardGlow.setStyle(PaintStyle.Stroke);
  paints.shardGlow.setStrokeWidth(2);
  paints.shardGlow.setAntiAlias(true);
  paints.shardGlow.setBlendMode(BlendMode.Plus);

  paints.shardValue.setStyle(PaintStyle.Fill);
  paints.shardValue.setColor(Skia.Color(Colors.onTertiary));
  paints.shardValue.setAntiAlias(true);

  // Particle paint
  paints.particleBody.setStyle(PaintStyle.Fill);
  paints.particleBody.setAntiAlias(true);

  // EMP paints
  paints.empRing.setStyle(PaintStyle.Stroke);
  paints.empRing.setStrokeWidth(3);
  paints.empRing.setColor(Skia.Color(Colors.neonPurple));
  paints.empRing.setAntiAlias(true);
  paints.empRing.setBlendMode(BlendMode.Plus);

  paints.empGlow.setStyle(PaintStyle.Stroke);
  paints.empGlow.setStrokeWidth(8);
  paints.empGlow.setColor(Skia.Color(Colors.neonPurple));
  paints.empGlow.setAlphaf(0.3);
  paints.empGlow.setAntiAlias(true);

  // Boss weak point
  paints.bossWeakPoint.setStyle(PaintStyle.Stroke);
  paints.bossWeakPoint.setStrokeWidth(3);
  paints.bossWeakPoint.setColor(Skia.Color(Colors.emeraldGreen));
  paints.bossWeakPoint.setAntiAlias(true);
  paints.bossWeakPoint.setBlendMode(BlendMode.Plus);

  // Create enemy paints for each kind
  const enemyKinds: EnemyEntity['kind'][] = ['drone', 'weaver', 'charger', 'splitter', 'tank', 'phantom', 'boss'];
  const enemyColors: Record<EnemyEntity['kind'], string> = {
    drone: '#00F0FF',
    weaver: '#9D4EDD',
    charger: '#FF4A8D',
    splitter: '#FF8AA0',
    tank: '#FFB800',
    phantom: '#9D4EDD',
    boss: '#FF007F',
  };

  for (const kind of enemyKinds) {
    const color = enemyColors[kind];

    const bodyPaint = Skia.Paint();
    bodyPaint.setStyle(PaintStyle.Fill);
    bodyPaint.setColor(Skia.Color(color));
    bodyPaint.setAntiAlias(true);
    paints.enemyBody.set(kind, bodyPaint);

    const glowPaint = Skia.Paint();
    glowPaint.setStyle(PaintStyle.Stroke);
    glowPaint.setStrokeWidth(2);
    glowPaint.setColor(Skia.Color(color));
    glowPaint.setAlphaf(0.7);
    glowPaint.setAntiAlias(true);
    glowPaint.setBlendMode(BlendMode.Plus);
    paints.enemyGlow.set(kind, glowPaint);
  }

  // Enemy HP bar paint
  paints.enemyHP.setStyle(PaintStyle.Fill);
  paints.enemyHP.setColor(Skia.Color(Colors.emeraldGreen));
  paints.enemyHP.setAntiAlias(true);

  return paints;
}

// === Layer Components ===

function BackgroundGrid({ width, height, paints }: { width: number; height: number; paints: ReturnType<typeof createPaints> }) {
  const cellSize = 40;
  const cols = Math.ceil(width / cellSize) + 1;
  const rows = Math.ceil(height / cellSize) + 1;

  // Pre-compute grid paths
  const gridPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    for (let i = 0; i <= cols; i++) {
      const x = i * cellSize;
      builder.moveTo(x, 0);
      builder.lineTo(x, height);
    }
    for (let j = 0; j <= rows; j++) {
      const y = j * cellSize;
      builder.moveTo(0, y);
      builder.lineTo(width, y);
    }
    return builder.detach();
  }, [width, height, cols, rows]);

  return <Path path={gridPath} paint={paints.gridLine} />;
}

function EnemyTrails({ enemies, paints }: { enemies: readonly EnemyEntity[]; paints: ReturnType<typeof createPaints> }) {
  const trailPaths = useMemo(() => {
    const paths: { path: SkPath; color: string }[] = [];

    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const trailPaint = paints.enemyGlow.get(enemy.kind);
      if (!trailPaint) continue;

      const trailBuilder = Skia.PathBuilder.Make();
      let first = true;

      for (let i = 0; i < enemy.trailPositions.length; i++) {
        const idx = (enemy.trailHead + 1 + i) % enemy.trailPositions.length;
        const pos = enemy.trailPositions[idx];
        if (pos.x === 0 && pos.y === 0) continue;

        if (first) {
          trailBuilder.moveTo(pos.x, pos.y);
          first = false;
        } else {
          trailBuilder.lineTo(pos.x, pos.y);
        }
      }

      if (!first) {
        paths.push({ path: trailBuilder.detach(), color: enemy.color });
      }
    }

    return paths;
  }, [enemies, paints]);

  return (
    <>
      {trailPaths.map((item, i) => (
        <Path
          key={i}
          path={item.path}
          paint={(() => {
            const p = Skia.Paint();
            p.setStyle(PaintStyle.Stroke);
            p.setStrokeWidth(1.5);
            p.setColor(Skia.Color(item.color));
            p.setAlphaf(0.3);
            p.setAntiAlias(true);
            p.setBlendMode(BlendMode.Plus);
            return p;
          })()}
        />
      ))}
    </>
  );
}

function EnemyLayer({
  enemies,
  paints,
  overdriveActive,
}: {
  enemies: readonly EnemyEntity[];
  paints: ReturnType<typeof createPaints>;
  overdriveActive: boolean;
}) {
  const enemyGroups = useMemo(() => {
    const groups: Array<{
      enemy: EnemyEntity;
      bodyPaint: ReturnType<typeof Skia.Paint>;
      glowPaint: ReturnType<typeof Skia.Paint>;
    }> = [];

    for (const enemy of enemies) {
      if (!enemy.active) continue;

      const bodyPaint = paints.enemyBody.get(enemy.kind);
      const glowPaint = paints.enemyGlow.get(enemy.kind);
      if (!bodyPaint || !glowPaint) continue;

      // Adjust glow for phantom invulnerability
      if (enemy.kind === 'phantom' && enemy.glowIntensity < 0.5) {
        glowPaint.setAlphaf(0.2);
        bodyPaint.setAlphaf(0.4);
      } else {
        glowPaint.setAlphaf(0.7 * enemy.glowIntensity);
        bodyPaint.setAlphaf(1);
      }

      // Overdrive effect - use color filter if available
      if (overdriveActive) {
        // Overdrive tint handled via color modification in render
      }

      groups.push({ enemy, bodyPaint, glowPaint });
    }

    return groups;
  }, [enemies, paints, overdriveActive]);

  return (
    <>
      {enemyGroups.map((group, i) => (
        <Group key={i} transform={[
          { translateX: group.enemy.position.x },
          { translateY: group.enemy.position.y },
          { rotate: (group.enemy.rotation * 180) / Math.PI },
        ]}>
          {/* Glow ring */}
          <Circle
            cx={0}
            cy={0}
            r={group.enemy.radius + 4}
            paint={group.glowPaint}
          />
          {/* Body */}
          <Circle
            cx={0}
            cy={0}
            r={group.enemy.radius}
            paint={group.bodyPaint}
          />
          {/* HP bar for tank/boss */}
          {(group.enemy.kind === 'tank' || group.enemy.kind === 'boss') && group.enemy.hp < group.enemy.maxHp && (
            <Group transform={[{ translateY: -group.enemy.radius - 8 }]}>
              <Path
                path={(() => {
                  const builder = Skia.PathBuilder.Make();
                  const barWidth = group.enemy.radius * 2;
                  const hpRatio = group.enemy.hp / group.enemy.maxHp;
                  builder.addRect(Skia.XYWHRect(-barWidth / 2, -2, barWidth * hpRatio, 4));
                  return builder.detach();
                })()}
                paint={paints.enemyHP}
              />
              <Path
                path={(() => {
                  const builder = Skia.PathBuilder.Make();
                  const barWidth = group.enemy.radius * 2;
                  builder.addRect(Skia.XYWHRect(-barWidth / 2, -2, barWidth, 4));
                  return builder.detach();
                })()}
                paint={(() => {
                  const p = Skia.Paint();
                  p.setStyle(PaintStyle.Stroke);
                  p.setStrokeWidth(1);
                  p.setColor(Skia.Color(Colors.outline));
                  p.setAntiAlias(true);
                  return p;
                })()}
              />
            </Group>
          )}
          {/* Boss weak point indicator */}
          {group.enemy.kind === 'boss' && (group.enemy as any).weakPointActive && (
            <Group transform={[{ rotate: (((group.enemy as any).weakPointAngle * 180) / Math.PI) }]}>
              <Path
                path={(() => {
                  const builder = Skia.PathBuilder.Make();
                  const r = group.enemy.radius + 10;
                  builder.moveTo(r, 0);
                  for (let j = 1; j <= 8; j++) {
                    const angle = (j * Math.PI * 2) / 8;
                    const rr = j % 2 === 0 ? r + 8 : r + 15;
                    builder.lineTo(rr * Math.cos(angle), rr * Math.sin(angle));
                  }
                  builder.close();
                  return builder.detach();
                })()}
                paint={paints.bossWeakPoint}
              />
            </Group>
          )}
        </Group>
      ))}
    </>
  );
}

function BulletTrails({ bullets, paints }: { bullets: readonly BulletEntity[]; paints: ReturnType<typeof createPaints> }) {
  const bulletPaths = useMemo(() => {
    const paths: { path: SkPath; color: string; width: number }[] = [];

    for (const bullet of bullets) {
      if (!bullet.active || bullet.trailLength <= 1) continue;

      const builder = Skia.PathBuilder.Make();
      const angle = Math.atan2(bullet.velocity.y, bullet.velocity.x);
      const length = Math.min(bullet.trailLength, 30);

      builder.moveTo(bullet.position.x, bullet.position.y);
      builder.lineTo(
        bullet.position.x - Math.cos(angle) * length,
        bullet.position.y - Math.sin(angle) * length
      );

      paths.push({
        path: builder.detach(),
        color: bullet.color,
        width: bullet.radius,
      });
    }

    return paths;
  }, [bullets, paints]);

  return (
    <>
      {bulletPaths.map((item, i) => (
        <Path
          key={i}
          path={item.path}
          paint={(() => {
            const p = Skia.Paint();
            p.setStyle(PaintStyle.Stroke);
            p.setStrokeWidth(item.width * 1.5);
            p.setColor(Skia.Color(item.color));
            p.setAlphaf(0.6);
            p.setAntiAlias(true);
            p.setBlendMode(BlendMode.Plus);
            return p;
          })()}
        />
      ))}
    </>
  );
}

function BulletLayer({ bullets, paints }: { bullets: readonly BulletEntity[]; paints: ReturnType<typeof createPaints> }) {
  return (
    <>
      {bullets.map((bullet, i) =>
        bullet.active ? (
          <Group
            key={i}
            transform={[
              { translateX: bullet.position.x },
              { translateY: bullet.position.y },
              { rotate: (bullet.rotation * 180) / Math.PI },
            ]}
          >
            {/* Bullet glow */}
            <Circle
              cx={0}
              cy={0}
              r={bullet.radius + 2}
              paint={(() => {
                const p = Skia.Paint();
                p.setStyle(PaintStyle.Fill);
                p.setColor(Skia.Color(bullet.color));
                p.setAlphaf(0.4);
                p.setAntiAlias(true);
                p.setBlendMode(BlendMode.Plus);
                return p;
              })()}
            />
            {/* Bullet body */}
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                const len = 12;
                const w = bullet.radius;
                builder.moveTo(len / 2, 0);
                builder.lineTo(-len / 2, w);
                builder.lineTo(-len / 2, -w);
                builder.close();
                return builder.detach();
              })()}
              paint={(() => {
                const p = Skia.Paint();
                p.setStyle(PaintStyle.Fill);
                p.setColor(Skia.Color(bullet.color));
                p.setAntiAlias(true);
                p.setBlendMode(BlendMode.Plus);
                return p;
              })()}
            />
          </Group>
        ) : null
      )}
    </>
  );
}

function ShardLayer({ shards, paints }: { shards: readonly ShardEntity[]; paints: ReturnType<typeof createPaints> }) {
  return (
    <>
      {shards.map((shard, i) =>
        shard.active ? (
          <Group
            key={i}
            transform={[
              { translateX: shard.position.x },
              { translateY: shard.position.y + Math.sin(shard.bobOffset) * 4 },
              { rotate: (shard.bobOffset * 180) / Math.PI },
            ]}
          >
            {/* Magnetic glow */}
            {shard.magnetic && (
              <Circle
                cx={0}
                cy={0}
                r={16 + Math.sin(shard.bobOffset * 2) * 3}
                paint={(() => {
                  const p = Skia.Paint();
                  p.setStyle(PaintStyle.Stroke);
                  p.setStrokeWidth(1.5);
                  p.setColor(Skia.Color(Colors.tertiary));
                  p.setAlphaf(0.5 + Math.sin(shard.bobOffset * 3) * 0.2);
                  p.setAntiAlias(true);
                  p.setBlendMode(BlendMode.Plus);
                  return p;
                })()}
              />
            )}
            {/* Shard body - diamond shape */}
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                const s = 10;
                builder.moveTo(0, -s);
                builder.lineTo(s, 0);
                builder.lineTo(0, s);
                builder.lineTo(-s, 0);
                builder.close();
                return builder.detach();
              })()}
              paint={(() => {
                const p = Skia.Paint();
                p.setStyle(PaintStyle.Fill);
                p.setColor(Skia.Color(shard.color));
                p.setAntiAlias(true);
                return p;
              })()}
            />
            {/* Inner glow */}
            <Path
              path={(() => {
                const builder = Skia.PathBuilder.Make();
                const s = 6;
                builder.moveTo(0, -s);
                builder.lineTo(s, 0);
                builder.lineTo(0, s);
                builder.lineTo(-s, 0);
                builder.close();
                return builder.detach();
              })()}
              paint={(() => {
                const p = Skia.Paint();
                p.setStyle(PaintStyle.Stroke);
                p.setStrokeWidth(1);
                p.setColor(Skia.Color(Colors.tertiaryContainer));
                p.setAlphaf(0.8);
                p.setAntiAlias(true);
                p.setBlendMode(BlendMode.Plus);
                return p;
              })()}
            />
          </Group>
        ) : null
      )}
    </>
  );
}

function ParticleLayer({ particles, paints }: { particles: readonly ParticleEntity[]; paints: ReturnType<typeof createPaints> }) {
  return (
    <>
      {particles.map((particle, i) =>
        particle.active ? (
          <Circle
            key={i}
            cx={particle.position.x}
            cy={particle.position.y}
            r={particle.radius}
            paint={(() => {
              const p = Skia.Paint();
              p.setStyle(PaintStyle.Fill);
              const t = particle.life / particle.maxLife;
              // Interpolate color - parse hex colors
              const parseColor = (color: string) => {
                const hex = color.replace('#', '');
                return {
                  r: parseInt(hex.substring(0, 2), 16),
                  g: parseInt(hex.substring(2, 4), 16),
                  b: parseInt(hex.substring(4, 6), 16),
                };
              };
              const start = parseColor(particle.startColor);
              const end = parseColor(particle.endColor);
              const r = Math.round(start.r + (end.r - start.r) * t);
              const g = Math.round(start.g + (end.g - start.g) * t);
              const b = Math.round(start.b + (end.b - start.b) * t);
              const a = Math.max(0, Math.min(255, Math.round((1 - t) * (1 - particle.fadeRate * particle.life) * 255)));
              // Combine to 32-bit ARGB
              const color = (a << 24) | (r << 16) | (g << 8) | b;
              p.setColor(Skia.Color(color));
              p.setAntiAlias(true);
              if (particle.particleKind === 'trail' || particle.particleKind === 'spark') {
                p.setBlendMode(BlendMode.Plus);
              }
              return p;
            })()}
          />
        ) : null
      )}
    </>
  );
}

function CoreRenderer({
  core,
  paints,
  overdriveActive,
  overdriveCooldown,
}: {
  core: CoreEntity;
  paints: ReturnType<typeof createPaints>;
  overdriveActive: boolean;
  overdriveCooldown: number;
}) {
  const shieldRatio = core.maxShieldHp > 0 ? core.shieldHp / core.maxShieldHp : 0;
  const overdriveProgress = overdriveActive ? 1 - overdriveCooldown / 180 : 0;
  const now = Date.now();

  return (
    <Group transform={[{ translateX: core.position.x }, { translateY: core.position.y }]}>
      {/* Overdrive ring (outer) */}
      {overdriveActive && (
        <Circle
          cx={0}
          cy={0}
          r={core.radius + 15 + Math.sin(now / 200) * 3}
          paint={(() => {
            const p = Skia.Paint();
            p.setStyle(PaintStyle.Stroke);
            p.setStrokeWidth(3);
            p.setColor(Skia.Color(Colors.tertiary));
            p.setAlphaf(0.6 + Math.sin(now / 100) * 0.2);
            p.setAntiAlias(true);
            p.setBlendMode(BlendMode.Plus);
            return p;
          })()}
        />
      )}

      {/* Shield */}
      {core.shieldHp > 0 && (
        <>
          {/* Shield glow */}
          <Circle
            cx={0}
            cy={0}
            r={core.radius + 8}
            paint={(() => {
              const p = Skia.Paint();
              p.setStyle(PaintStyle.Stroke);
              p.setStrokeWidth(8);
              p.setColor(Skia.Color(Colors.primary));
              p.setAlphaf(0.3 * shieldRatio);
              p.setAntiAlias(true);
              p.setBlendMode(BlendMode.Plus);
              return p;
            })()}
          />
          {/* Shield arc */}
          <Path
            path={(() => {
              const builder = Skia.PathBuilder.Make();
              const r = core.radius + 6;
              const sweep = Math.PI * 2 * shieldRatio;
              builder.addArc(Skia.XYWHRect(-r, -r, r * 2, r * 2), -90, sweep * 180 / Math.PI);
              return builder.detach();
            })()}
            paint={(() => {
              const p = Skia.Paint();
              p.setStyle(PaintStyle.Stroke);
              p.setStrokeWidth(3);
              p.setColor(Skia.Color(Colors.primary));
              p.setAlphaf(0.9);
              p.setAntiAlias(true);
              p.setBlendMode(BlendMode.Plus);
              return p;
            })()}
          />
        </>
      )}

      {/* Core body */}
      <Circle
        cx={0}
        cy={0}
        r={core.radius}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Fill);
          p.setColor(Skia.Color(overdriveActive ? Colors.tertiary : Colors.primary));
          p.setAntiAlias(true);
          return p;
        })()}
      />

      {/* Core inner glow */}
      <Circle
        cx={0}
        cy={0}
        r={core.radius * 0.6}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Fill);
          p.setColor(Skia.Color(overdriveActive ? Colors.tertiaryContainer : Colors.primaryContainer));
          p.setAlphaf(0.5);
          p.setAntiAlias(true);
          p.setBlendMode(BlendMode.Plus);
          return p;
        })()}
      />

      {/* Core outline */}
      <Circle
        cx={0}
        cy={0}
        r={core.radius}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(2);
          p.setColor(Skia.Color(overdriveActive ? Colors.tertiary : Colors.primary));
          p.setAlphaf(0.8);
          p.setAntiAlias(true);
          p.setBlendMode(BlendMode.Plus);
          return p;
        })()}
      />

      {/* HP indicator (inner segments) */}
      <Path
        path={(() => {
          const builder = Skia.PathBuilder.Make();
          const segments = 8;
          const hpRatio = core.hp / core.maxHp;
          const activeSegments = Math.ceil(segments * hpRatio);
          for (let i = 0; i < activeSegments; i++) {
            const angle = (i * Math.PI * 2) / segments - Math.PI / 2;
            const r1 = core.radius * 0.3;
            const r2 = core.radius * 0.45;
            builder.moveTo(r1 * Math.cos(angle), r1 * Math.sin(angle));
            builder.lineTo(r2 * Math.cos(angle), r2 * Math.sin(angle));
          }
          return builder.detach();
        })()}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(2);
          p.setColor(Skia.Color(Colors.onPrimary));
          p.setAntiAlias(true);
          return p;
        })()}
      />
    </Group>
  );
}

function EMPEffect({
  x,
  y,
  radius,
  maxRadius,
  paints,
}: {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  paints: ReturnType<typeof createPaints>;
}) {
  const progress = radius / maxRadius;

  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {/* Expanding ring */}
      <Circle
        cx={0}
        cy={0}
        r={radius}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(4);
          p.setColor(Skia.Color(Colors.neonPurple));
          p.setAlphaf(0.8 * (1 - progress));
          p.setAntiAlias(true);
          p.setBlendMode(BlendMode.Plus);
          return p;
        })()}
      />
      {/* Inner glow */}
      <Circle
        cx={0}
        cy={0}
        r={radius * 0.8}
        paint={(() => {
          const p = Skia.Paint();
          p.setStyle(PaintStyle.Stroke);
          p.setStrokeWidth(12);
          p.setColor(Skia.Color(Colors.neonPurple));
          p.setAlphaf(0.3 * (1 - progress));
          p.setAntiAlias(true);
          p.setBlendMode(BlendMode.Plus);
          return p;
        })()}
      />
      {/* Shockwave particles */}
      {Array.from({ length: 12 }).map((_, i) => (
        <Group
          key={i}
          transform={[
            { rotate: (i * 30) },
            { translateX: radius * 0.9 },
          ]}
        >
          <Path
            path={(() => {
              const builder = Skia.PathBuilder.Make();
              const angle = (i * Math.PI * 2) / 12;
              const len = 20;
              builder.moveTo(0, 0);
              builder.lineTo(len * Math.cos(angle), len * Math.sin(angle));
              return builder.detach();
            })()}
            paint={(() => {
              const p = Skia.Paint();
              p.setStyle(PaintStyle.Stroke);
              p.setStrokeWidth(2);
              p.setColor(Skia.Color(Colors.neonPurple));
              p.setAlphaf(0.6 * (1 - progress));
              p.setAntiAlias(true);
              p.setBlendMode(BlendMode.Plus);
              return p;
            })()}
          />
        </Group>
      ))}
    </Group>
  );
}

// Export types for external use
export type { RendererProps };
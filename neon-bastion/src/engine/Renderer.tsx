/**
 * Renderer - Skia Picture-based game rendering
 * Zero per-frame SkPaint/SkPath allocations, single Picture pass per frame
 */

import React, { useMemo } from 'react';
import { Platform } from 'react-native';
import {
  Canvas,
  Picture,
  createPicture,
  Skia,
  BlendMode,
  PaintStyle,
  StrokeCap,
  SkPath,
  SkFont,
  matchFont,
} from '@shopify/react-native-skia';
import {
  EnemyEntity,
  BulletEntity,
  ShardEntity,
  ParticleEntity,
  CoreEntity,
  BossEntity,
  FloatingText,
  LightningArc,
} from './types';
import { Colors } from '../constants/theme';

type CoreSkin = 'cyan' | 'crimson' | 'gold' | 'void';

const CORE_SKINS: Record<CoreSkin, { primary: string; container: string }> = {
  cyan: { primary: Colors.primary, container: Colors.primaryContainer },
  crimson: { primary: '#FF2A6D', container: '#65002E' },
  gold: { primary: '#FFB800', container: '#5C3D00' },
  void: { primary: '#9D4EDD', container: '#3B1361' },
};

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
  frameTick?: number;
  turretAngle?: number;
  floatingTexts?: readonly FloatingText[];
  lightningArcs?: readonly LightningArc[];
  orbitalBlades?: readonly { x: number; y: number; angle: number }[];
  slowAuraRadius?: number;
  laserState?: { active: boolean; angle: number };
  coreSkin?: CoreSkin;
  testID?: string;
}

type SkCanvas = ReturnType<ReturnType<typeof Skia.PictureRecorder>['beginRecording']>;
type SkPaint = ReturnType<typeof Skia.Paint>;
type SkColor = ReturnType<typeof Skia.Color>;

interface Paints {
  gridLine: SkPaint;
  gridLineGlow: SkPaint;
  coreBody: SkPaint;
  coreInnerGlow: SkPaint;
  coreOutline: SkPaint;
  coreShieldGlow: SkPaint;
  coreShieldArc: SkPaint;
  coreHpSegment: SkPaint;
  overdriveRing: SkPaint;
  barrelGlow: SkPaint;
  barrelBody: SkPaint;
  barrelOutline: SkPaint;
  barrelCoreLine: SkPaint;
  barrelTip: SkPaint;
  enemyBody: Map<EnemyEntity['kind'], SkPaint>;
  enemyGlow: Map<EnemyEntity['kind'], SkPaint>;
  enemyHPFill: SkPaint;
  enemyHPStroke: SkPaint;
  enemyHitFlash: SkPaint;
  bossWeakPoint: SkPaint;
  shardInner: SkPaint;
  shardMagnet: SkPaint;
  empRing: SkPaint;
  empGlow: SkPaint;
  empRay: SkPaint;
  slowAuraFill: SkPaint;
  slowAuraGlow: SkPaint;
  slowAuraRing: SkPaint;
  laserOuter: SkPaint;
  laserMid: SkPaint;
  laserCore: SkPaint;
  bladeGlow: SkPaint;
  bladeFill: SkPaint;
  bladeEdge: SkPaint;
  lightningGlow: SkPaint;
  lightningCore: SkPaint;
  floatingText: SkPaint;
  dynamicFill: SkPaint;
  dynamicFillPlus: SkPaint;
  dynamicStroke: SkPaint;
  dynamicStrokePlus: SkPaint;
  dynamicGlow: SkPaint;
  colorCache: Map<string, SkColor>;
  scratchColor: Float32Array;
}

interface Shapes {
  enemyShapes: Record<EnemyEntity['kind'], SkPath>;
  bossWeakPoint: SkPath;
  bulletBolt: SkPath;
  shardOuter: SkPath;
  shardInner: SkPath;
  orbitalBlade: SkPath;
}

const ENEMY_COLORS: Record<EnemyEntity['kind'], string> = {
  drone: '#00F0FF',
  weaver: '#9D4EDD',
  charger: '#FF4A8D',
  splitter: '#FF8AA0',
  tank: '#FFB800',
  phantom: '#9D4EDD',
  boss: '#FF007F',
};

function getCachedColor(cache: Map<string, SkColor>, color: string): SkColor {
  let parsed = cache.get(color);
  if (!parsed) {
    parsed = Skia.Color(color);
    cache.set(color, parsed);
  }
  return parsed;
}

function makePaint(
  style: PaintStyle,
  color?: string,
  strokeWidth?: number,
  alphaf?: number,
  blendMode?: BlendMode
): SkPaint {
  const paint = Skia.Paint();
  paint.setStyle(style);
  paint.setAntiAlias(true);
  if (color !== undefined) paint.setColor(Skia.Color(color));
  if (strokeWidth !== undefined) paint.setStrokeWidth(strokeWidth);
  if (alphaf !== undefined) paint.setAlphaf(alphaf);
  if (blendMode !== undefined) paint.setBlendMode(blendMode);
  return paint;
}

function createPaints(): Paints {
  const enemyBody = new Map<EnemyEntity['kind'], SkPaint>();
  const enemyGlow = new Map<EnemyEntity['kind'], SkPaint>();

  (Object.keys(ENEMY_COLORS) as EnemyEntity['kind'][]).forEach((kind) => {
    const color = ENEMY_COLORS[kind];
    enemyBody.set(kind, makePaint(PaintStyle.Fill, color));
    enemyGlow.set(kind, makePaint(PaintStyle.Stroke, color, 2, 0.7, BlendMode.Plus));
  });

  const slowAuraRing = makePaint(PaintStyle.Stroke, Colors.neonPurple, 2, 0.32, BlendMode.Plus);
  try {
    const dashEffect = Skia.PathEffect?.MakeDash([10, 8], 0);
    if (dashEffect) {
      slowAuraRing.setPathEffect(dashEffect);
    }
  } catch {
    // Fallback to solid ring if PathEffect is unavailable
  }

  const laserOuter = makePaint(PaintStyle.Stroke, Colors.secondary, 26, 0.35, BlendMode.Plus);
  laserOuter.setStrokeCap(StrokeCap.Round);
  const laserMid = makePaint(PaintStyle.Stroke, Colors.secondaryContainer, 12, 0.78, BlendMode.Plus);
  laserMid.setStrokeCap(StrokeCap.Round);
  const laserCore = makePaint(PaintStyle.Stroke, '#FFFFFF', 4, 0.98, BlendMode.Plus);
  laserCore.setStrokeCap(StrokeCap.Round);

  const lightningGlow = makePaint(PaintStyle.Stroke, Colors.primary, 6, 0.65, BlendMode.Plus);
  lightningGlow.setStrokeCap(StrokeCap.Round);
  const lightningCore = makePaint(PaintStyle.Stroke, '#FFFFFF', 2, 0.95, BlendMode.Plus);
  lightningCore.setStrokeCap(StrokeCap.Round);

  return {
    gridLine: makePaint(PaintStyle.Stroke, Colors.outlineVariant, 0.5),
    gridLineGlow: makePaint(PaintStyle.Stroke, Colors.primary, 1, 0.15),

    coreBody: makePaint(PaintStyle.Fill, Colors.primary),
    coreInnerGlow: makePaint(PaintStyle.Fill, Colors.primaryContainer, undefined, 0.5, BlendMode.Plus),
    coreOutline: makePaint(PaintStyle.Stroke, Colors.primary, 2, 0.8, BlendMode.Plus),
    coreShieldGlow: makePaint(PaintStyle.Stroke, Colors.primary, 8, 0.3, BlendMode.Plus),
    coreShieldArc: makePaint(PaintStyle.Stroke, Colors.primary, 3, 0.9, BlendMode.Plus),
    coreHpSegment: makePaint(PaintStyle.Stroke, Colors.onPrimary, 2),
    overdriveRing: makePaint(PaintStyle.Stroke, Colors.tertiary, 3, 0.8, BlendMode.Plus),

    barrelGlow: makePaint(PaintStyle.Stroke, Colors.primary, 5, 0.45, BlendMode.Plus),
    barrelBody: makePaint(PaintStyle.Fill, Colors.background),
    barrelOutline: makePaint(PaintStyle.Stroke, Colors.primary, 2),
    barrelCoreLine: makePaint(PaintStyle.Stroke, Colors.primaryContainer, 2.5, 1, BlendMode.Plus),
    barrelTip: makePaint(PaintStyle.Fill, '#FFFFFF', undefined, 1, BlendMode.Plus),

    enemyBody,
    enemyGlow,
    enemyHPFill: makePaint(PaintStyle.Fill, Colors.emeraldGreen),
    enemyHPStroke: makePaint(PaintStyle.Stroke, Colors.outline, 1),
    enemyHitFlash: makePaint(PaintStyle.Fill, '#FFFFFF', undefined, 0.9, BlendMode.Plus),
    bossWeakPoint: makePaint(PaintStyle.Stroke, Colors.emeraldGreen, 3, 1, BlendMode.Plus),

    shardInner: makePaint(PaintStyle.Stroke, Colors.tertiaryContainer, 1, 0.8, BlendMode.Plus),
    shardMagnet: makePaint(PaintStyle.Stroke, Colors.tertiary, 1.5, 0.5, BlendMode.Plus),

    empRing: makePaint(PaintStyle.Stroke, Colors.neonPurple, 4, 0.8, BlendMode.Plus),
    empGlow: makePaint(PaintStyle.Stroke, Colors.neonPurple, 12, 0.3, BlendMode.Plus),
    empRay: makePaint(PaintStyle.Stroke, Colors.neonPurple, 2, 0.6, BlendMode.Plus),

    slowAuraFill: makePaint(PaintStyle.Fill, Colors.primary, undefined, 0.05, BlendMode.Plus),
    slowAuraGlow: makePaint(PaintStyle.Stroke, Colors.primary, 6, 0.14, BlendMode.Plus),
    slowAuraRing,

    laserOuter,
    laserMid,
    laserCore,

    bladeGlow: makePaint(PaintStyle.Stroke, Colors.primary, 5, 0.65, BlendMode.Plus),
    bladeFill: makePaint(PaintStyle.Fill, Colors.tertiary, undefined, 0.95),
    bladeEdge: makePaint(PaintStyle.Stroke, '#FFFFFF', 1.2, 0.9, BlendMode.Plus),

    lightningGlow,
    lightningCore,

    floatingText: makePaint(PaintStyle.Fill, '#FFFFFF'),

    dynamicFill: makePaint(PaintStyle.Fill),
    dynamicFillPlus: makePaint(PaintStyle.Fill, undefined, undefined, 1, BlendMode.Plus),
    dynamicStroke: makePaint(PaintStyle.Stroke, undefined, 1),
    dynamicStrokePlus: makePaint(PaintStyle.Stroke, undefined, 2, 1, BlendMode.Plus),
    dynamicGlow: makePaint(PaintStyle.Stroke, undefined, 4, 0.5, BlendMode.Plus),

    colorCache: new Map<string, SkColor>(),
    scratchColor: new Float32Array(4),
  };
}

function buildPolygonPath(sides: number, radius = 1, angleOffset = 0): SkPath {
  const builder = Skia.PathBuilder.Make();
  for (let i = 0; i < sides; i++) {
    const angle = angleOffset + (i * Math.PI * 2) / sides;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle);
    if (i === 0) builder.moveTo(x, y);
    else builder.lineTo(x, y);
  }
  builder.close();
  return builder.detach();
}

function buildStarPath(points: number, outerR: number, innerR: number): SkPath {
  const builder = Skia.PathBuilder.Make();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const angle = (i * Math.PI * 2) / total;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle);
    if (i === 0) builder.moveTo(x, y);
    else builder.lineTo(x, y);
  }
  builder.close();
  return builder.detach();
}

function buildDiamondPath(size: number): SkPath {
  const builder = Skia.PathBuilder.Make();
  builder.moveTo(0, -size);
  builder.lineTo(size, 0);
  builder.lineTo(0, size);
  builder.lineTo(-size, 0);
  builder.close();
  return builder.detach();
}

function createShapes(): Shapes {
  const drone = Skia.PathBuilder.Make();
  drone.moveTo(1, 0);
  drone.lineTo(-0.85, 0.78);
  drone.lineTo(-0.45, 0);
  drone.lineTo(-0.85, -0.78);
  drone.close();

  const weaver = Skia.PathBuilder.Make();
  weaver.moveTo(1, 0);
  weaver.lineTo(0, 0.75);
  weaver.lineTo(-1, 0);
  weaver.lineTo(0, -0.75);
  weaver.close();

  const charger = Skia.PathBuilder.Make();
  charger.moveTo(1.1, 0);
  charger.lineTo(-0.8, 0.85);
  charger.lineTo(-0.35, 0.25);
  charger.lineTo(-0.95, 0);
  charger.lineTo(-0.35, -0.25);
  charger.lineTo(-0.8, -0.85);
  charger.close();

  const bulletBolt = Skia.PathBuilder.Make();
  bulletBolt.moveTo(6, 0);
  bulletBolt.lineTo(-6, 1);
  bulletBolt.lineTo(-6, -1);
  bulletBolt.close();

  const orbitalBlade = Skia.PathBuilder.Make();
  orbitalBlade.moveTo(14, 0);
  orbitalBlade.lineTo(0, 5.5);
  orbitalBlade.lineTo(-14, 0);
  orbitalBlade.lineTo(0, -5.5);
  orbitalBlade.close();

  return {
    enemyShapes: {
      drone: drone.detach(),
      weaver: weaver.detach(),
      charger: charger.detach(),
      splitter: buildPolygonPath(6, 1),
      tank: buildPolygonPath(8, 1, Math.PI / 8),
      phantom: buildStarPath(4, 1, 0.55),
      boss: buildStarPath(8, 1, 0.72),
    },
    bossWeakPoint: buildStarPath(4, 1.35, 1.05),
    bulletBolt: bulletBolt.detach(),
    shardOuter: buildDiamondPath(10),
    shardInner: buildDiamondPath(6),
    orbitalBlade: orbitalBlade.detach(),
  };
}

function drawSlowAura(
  canvas: SkCanvas,
  cx: number,
  cy: number,
  slowAuraRadius: number,
  paints: Paints
): void {
  if (slowAuraRadius <= 0) return;
  canvas.drawCircle(cx, cy, slowAuraRadius, paints.slowAuraFill);
  canvas.drawCircle(cx, cy, slowAuraRadius, paints.slowAuraGlow);
  canvas.drawCircle(cx, cy, slowAuraRadius, paints.slowAuraRing);
}

function drawOrbitalLaser(
  canvas: SkCanvas,
  cx: number,
  cy: number,
  laserState: { active: boolean; angle: number } | undefined,
  width: number,
  height: number,
  paints: Paints
): void {
  if (!laserState?.active) return;

  const length = Math.max(width, height);
  const ex = cx + Math.cos(laserState.angle) * length;
  const ey = cy + Math.sin(laserState.angle) * length;

  canvas.drawLine(cx, cy, ex, ey, paints.laserOuter);
  canvas.drawLine(cx, cy, ex, ey, paints.laserMid);
  canvas.drawLine(cx, cy, ex, ey, paints.laserCore);
  canvas.drawCircle(cx, cy, 10, paints.barrelTip);
}

function drawOrbitalBlades(
  canvas: SkCanvas,
  orbitalBlades: readonly { x: number; y: number; angle: number }[] | undefined,
  paints: Paints,
  shapes: Shapes
): void {
  if (!orbitalBlades || orbitalBlades.length === 0) return;

  for (let i = 0; i < orbitalBlades.length; i++) {
    const blade = orbitalBlades[i];
    canvas.save();
    canvas.translate(blade.x, blade.y);
    canvas.rotate((blade.angle * 180) / Math.PI, 0, 0);
    canvas.drawPath(shapes.orbitalBlade, paints.bladeGlow);
    canvas.drawPath(shapes.orbitalBlade, paints.bladeFill);
    canvas.drawPath(shapes.orbitalBlade, paints.bladeEdge);
    canvas.restore();
  }
}

function drawLightningArcs(
  canvas: SkCanvas,
  lightningArcs: readonly LightningArc[] | undefined,
  paints: Paints
): void {
  if (!lightningArcs || lightningArcs.length === 0) return;

  const segments = 5;
  for (let i = 0; i < lightningArcs.length; i++) {
    const arc = lightningArcs[i];
    const ratio = arc.maxLife > 0 ? Math.max(0, Math.min(1, arc.life / arc.maxLife)) : 1;
    if (ratio <= 0.01) continue;

    const dx = arc.x2 - arc.x1;
    const dy = arc.y2 - arc.y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;

    // Unit perpendicular vector for jagged bolt offsets
    const nx = -dy / dist;
    const ny = dx / dist;
    const maxJitter = Math.min(18, dist * 0.16);

    paints.lightningGlow.setColor(getCachedColor(paints.colorCache, arc.color || Colors.primary));
    paints.lightningGlow.setAlphaf(0.75 * ratio);
    paints.lightningCore.setAlphaf(0.95 * ratio);

    let prevX = arc.x1;
    let prevY = arc.y1;

    for (let s = 1; s <= segments; s++) {
      const t = s / segments;
      let nextX = arc.x1 + dx * t;
      let nextY = arc.y1 + dy * t;
      if (s < segments) {
        // Deterministic pseudo-random jitter per segment so each frame crackles cleanly
        const seed = Math.sin((arc.x1 + s * 37.3) * 12.9898 + (arc.y2 + arc.life * 60) * 78.233);
        const offset = seed * maxJitter;
        nextX += nx * offset;
        nextY += ny * offset;
      }
      canvas.drawLine(prevX, prevY, nextX, nextY, paints.lightningGlow);
      canvas.drawLine(prevX, prevY, nextX, nextY, paints.lightningCore);
      prevX = nextX;
      prevY = nextY;
    }
  }
}

function drawFloatingTexts(
  canvas: SkCanvas,
  floatingTexts: readonly FloatingText[] | undefined,
  paints: Paints,
  fonts: { normal: SkFont | null; crit: SkFont | null }
): void {
  if (!floatingTexts || floatingTexts.length === 0) return;
  if (!fonts.normal && !fonts.crit) return;

  for (let i = 0; i < floatingTexts.length; i++) {
    const ft = floatingTexts[i];
    const ratio = ft.maxLife > 0 ? Math.max(0, Math.min(1, ft.life / ft.maxLife)) : Math.max(0, Math.min(1, ft.life));
    if (ratio <= 0.01) continue;

    const font = ft.isCrit ? (fonts.crit ?? fonts.normal) : (fonts.normal ?? fonts.crit);
    if (!font) continue;

    const color = ft.isCrit ? '#FFB800' : (ft.color || '#FFFFFF');
    paints.floatingText.setColor(getCachedColor(paints.colorCache, color));
    paints.floatingText.setAlphaf(ratio);
    canvas.drawText(ft.text, ft.x, ft.y, paints.floatingText, font);
  }
}

function drawEMP(
  canvas: SkCanvas,
  cx: number,
  cy: number,
  emp: { active: boolean; radius: number; maxRadius: number },
  paints: Paints
): void {
  if (!emp.active || emp.radius <= 0) return;

  const progress = emp.maxRadius > 0 ? Math.min(1, emp.radius / emp.maxRadius) : 1;
  const fade = Math.max(0, 1 - progress);

  paints.empRing.setAlphaf(0.8 * fade);
  canvas.drawCircle(cx, cy, emp.radius, paints.empRing);

  paints.empGlow.setAlphaf(0.3 * fade);
  canvas.drawCircle(cx, cy, emp.radius * 0.8, paints.empGlow);

  paints.empRay.setAlphaf(0.6 * fade);
  const rayR0 = emp.radius * 0.9;
  const rayR1 = rayR0 + 20;
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    canvas.drawLine(
      cx + cosA * rayR0,
      cy + sinA * rayR0,
      cx + cosA * rayR1,
      cy + sinA * rayR1,
      paints.empRay
    );
  }
}

function drawEnemyTrails(
  canvas: SkCanvas,
  enemies: readonly EnemyEntity[],
  paints: Paints
): void {
  paints.dynamicStrokePlus.setStrokeWidth(1.5);

  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.active) continue;
    const trailLen = enemy.trailPositions.length;
    if (trailLen === 0) continue;

    paints.dynamicStrokePlus.setColor(getCachedColor(paints.colorCache, enemy.color));
    paints.dynamicStrokePlus.setAlphaf(0.3);

    let hasPrev = false;
    let prevX = 0;
    let prevY = 0;

    for (let j = 0; j < trailLen; j++) {
      const idx = (enemy.trailHead + 1 + j) % trailLen;
      const pos = enemy.trailPositions[idx];
      if (pos.x === 0 && pos.y === 0) continue;
      if (hasPrev) {
        canvas.drawLine(prevX, prevY, pos.x, pos.y, paints.dynamicStrokePlus);
      }
      prevX = pos.x;
      prevY = pos.y;
      hasPrev = true;
    }
  }
}

function drawEnemies(
  canvas: SkCanvas,
  enemies: readonly EnemyEntity[],
  paints: Paints,
  shapes: Shapes,
  overdriveActive: boolean
): void {
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.active) continue;

    const bodyPaint = paints.enemyBody.get(enemy.kind) ?? paints.dynamicFill;
    const glowPaint = paints.enemyGlow.get(enemy.kind) ?? paints.dynamicGlow;

    if (enemy.kind === 'phantom' && enemy.glowIntensity < 0.5) {
      glowPaint.setAlphaf(0.2);
      bodyPaint.setAlphaf(0.4);
    } else {
      const boost = overdriveActive ? 1.15 : 1;
      glowPaint.setAlphaf(Math.min(1, 0.7 * enemy.glowIntensity * boost));
      bodyPaint.setAlphaf(1);
    }

    canvas.save();
    canvas.translate(enemy.position.x, enemy.position.y);

    // Outer glow aura
    canvas.drawCircle(0, 0, enemy.radius + 4, glowPaint);

    // Distinct geometric body
    if (enemy.radius > 0) {
      canvas.save();
      canvas.rotate((enemy.rotation * 180) / Math.PI, 0, 0);
      canvas.scale(enemy.radius, enemy.radius);
      canvas.drawPath(shapes.enemyShapes[enemy.kind], bodyPaint);
      if ((enemy.hitFlashTimer ?? 0) > 0) {
        paints.enemyHitFlash.setAlphaf(Math.min(0.95, (enemy.hitFlashTimer ?? 0) * 8));
        canvas.drawPath(shapes.enemyShapes[enemy.kind], paints.enemyHitFlash);
      }
      canvas.restore();
    }

    // HP bar for tank / boss
    if ((enemy.kind === 'tank' || enemy.kind === 'boss') && enemy.hp < enemy.maxHp && enemy.maxHp > 0) {
      const barWidth = enemy.radius * 2;
      const hpRatio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
      const barX = -barWidth / 2;
      const barY = -enemy.radius - 10;
      canvas.drawRect(Skia.XYWHRect(barX, barY, barWidth * hpRatio, 4), paints.enemyHPFill);
      canvas.drawRect(Skia.XYWHRect(barX, barY, barWidth, 4), paints.enemyHPStroke);
    }

    // Boss weak point indicator
    if (enemy.kind === 'boss') {
      const boss = enemy as BossEntity;
      if (boss.weakPointActive) {
        const wpScale = Math.max(1, enemy.radius + 10);
        canvas.save();
        canvas.rotate((boss.weakPointAngle * 180) / Math.PI, 0, 0);
        canvas.scale(wpScale, wpScale);
        paints.bossWeakPoint.setStrokeWidth(3 / wpScale);
        canvas.drawPath(shapes.bossWeakPoint, paints.bossWeakPoint);
        canvas.restore();
      }
    }

    canvas.restore();
  }
}

function drawBulletTrails(
  canvas: SkCanvas,
  bullets: readonly BulletEntity[],
  paints: Paints
): void {
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i];
    if (!bullet.active || bullet.trailLength <= 1) continue;

    const angle = Math.atan2(bullet.velocity.y, bullet.velocity.x);
    const length = Math.min(bullet.trailLength, 30);

    paints.dynamicStrokePlus.setStrokeWidth(bullet.radius * 1.5);
    paints.dynamicStrokePlus.setColor(getCachedColor(paints.colorCache, bullet.color));
    paints.dynamicStrokePlus.setAlphaf(0.6);

    canvas.drawLine(
      bullet.position.x,
      bullet.position.y,
      bullet.position.x - Math.cos(angle) * length,
      bullet.position.y - Math.sin(angle) * length,
      paints.dynamicStrokePlus
    );
  }
}

function drawBullets(
  canvas: SkCanvas,
  bullets: readonly BulletEntity[],
  paints: Paints,
  shapes: Shapes
): void {
  for (let i = 0; i < bullets.length; i++) {
    const bullet = bullets[i];
    if (!bullet.active) continue;

    const color = getCachedColor(paints.colorCache, bullet.color);

    canvas.save();
    canvas.translate(bullet.position.x, bullet.position.y);
    canvas.rotate((bullet.rotation * 180) / Math.PI, 0, 0);

    paints.dynamicFillPlus.setColor(color);
    paints.dynamicFillPlus.setAlphaf(0.4);
    canvas.drawCircle(0, 0, bullet.radius + 2, paints.dynamicFillPlus);

    paints.dynamicFillPlus.setAlphaf(1);
    if (bullet.radius > 0) {
      canvas.scale(1, bullet.radius);
      canvas.drawPath(shapes.bulletBolt, paints.dynamicFillPlus);
    } else {
      canvas.drawCircle(0, 0, 2, paints.dynamicFillPlus);
    }

    canvas.restore();
  }
}

function drawShards(
  canvas: SkCanvas,
  shards: readonly ShardEntity[],
  paints: Paints,
  shapes: Shapes
): void {
  for (let i = 0; i < shards.length; i++) {
    const shard = shards[i];
    if (!shard.active) continue;

    const bobY = Math.sin(shard.bobOffset) * 4;

    canvas.save();
    canvas.translate(shard.position.x, shard.position.y + bobY);
    canvas.rotate((shard.bobOffset * 180) / Math.PI, 0, 0);

    if (shard.magnetic) {
      paints.shardMagnet.setAlphaf(0.5 + Math.sin(shard.bobOffset * 3) * 0.2);
      canvas.drawCircle(0, 0, 16 + Math.sin(shard.bobOffset * 2) * 3, paints.shardMagnet);
    }

    paints.dynamicFill.setColor(getCachedColor(paints.colorCache, shard.color));
    paints.dynamicFill.setAlphaf(1);
    canvas.drawPath(shapes.shardOuter, paints.dynamicFill);
    canvas.drawPath(shapes.shardInner, paints.shardInner);

    canvas.restore();
  }
}

function drawParticles(
  canvas: SkCanvas,
  particles: readonly ParticleEntity[],
  paints: Paints
): void {
  const scratch = paints.scratchColor;

  for (let i = 0; i < particles.length; i++) {
    const particle = particles[i];
    if (!particle.active || particle.maxLife <= 0) continue;

    const t = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    const alpha = Math.max(0, Math.min(1, (1 - t) * (1 - particle.fadeRate * particle.life)));
    if (alpha <= 0.005) continue;

    const start = getCachedColor(paints.colorCache, particle.startColor);
    const end = getCachedColor(paints.colorCache, particle.endColor);

    scratch[0] = start[0] + (end[0] - start[0]) * t;
    scratch[1] = start[1] + (end[1] - start[1]) * t;
    scratch[2] = start[2] + (end[2] - start[2]) * t;
    scratch[3] = alpha;

    const paint =
      particle.particleKind === 'trail' || particle.particleKind === 'spark'
        ? paints.dynamicFillPlus
        : paints.dynamicFill;
    paint.setColor(scratch);
    canvas.drawCircle(particle.position.x, particle.position.y, Math.max(0.5, particle.radius), paint);
  }
}

function drawCore(
  canvas: SkCanvas,
  core: CoreEntity,
  paints: Paints,
  barrelPath: SkPath,
  overdriveActive: boolean,
  _overdriveCooldown: number,
  turretAngle: number,
  coreSkin: CoreSkin
): void {
  const now = Date.now();
  const skinColors = CORE_SKINS[coreSkin];
  const accentColor = getCachedColor(
    paints.colorCache,
    overdriveActive ? Colors.tertiary : skinColors.primary
  );
  const innerColor = getCachedColor(
    paints.colorCache,
    overdriveActive ? Colors.tertiaryContainer : skinColors.container
  );

  canvas.save();
  canvas.translate(core.position.x, core.position.y);

  // Overdrive outer ring
  if (overdriveActive) {
    paints.overdriveRing.setAlphaf(0.6 + Math.sin(now / 100) * 0.2);
    canvas.drawCircle(0, 0, core.radius + 15 + Math.sin(now / 200) * 3, paints.overdriveRing);
  }

  // Shield glow + arc
  const shieldRatio =
    core.maxShieldHp > 0 ? Math.max(0, Math.min(1, core.shieldHp / core.maxShieldHp)) : 0;
  if (core.shieldHp > 0 && shieldRatio > 0) {
    paints.coreShieldGlow.setColor(accentColor);
    paints.coreShieldGlow.setAlphaf(0.3 * shieldRatio);
    canvas.drawCircle(0, 0, core.radius + 8, paints.coreShieldGlow);

    const r = core.radius + 6;
    paints.coreShieldArc.setColor(accentColor);
    paints.coreShieldArc.setAlphaf(0.9);
    canvas.drawArc(Skia.XYWHRect(-r, -r, r * 2, r * 2), -90, 360 * shieldRatio, false, paints.coreShieldArc);
  }

  // Core body
  paints.coreBody.setColor(accentColor);
  canvas.drawCircle(0, 0, core.radius, paints.coreBody);

  // Core inner glow
  paints.coreInnerGlow.setColor(innerColor);
  paints.coreInnerGlow.setAlphaf(0.5);
  canvas.drawCircle(0, 0, core.radius * 0.6, paints.coreInnerGlow);

  // Core outline
  paints.coreOutline.setColor(accentColor);
  paints.coreOutline.setAlphaf(0.8);
  canvas.drawCircle(0, 0, core.radius, paints.coreOutline);

  // 8-segment HP indicator
  const segments = 8;
  const hpRatio = core.maxHp > 0 ? Math.max(0, Math.min(1, core.hp / core.maxHp)) : 0;
  const activeSegments = Math.ceil(segments * hpRatio);
  const r1 = core.radius * 0.3;
  const r2 = core.radius * 0.45;
  for (let i = 0; i < activeSegments; i++) {
    const angle = (i * Math.PI * 2) / segments - Math.PI / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    canvas.drawLine(r1 * cosA, r1 * sinA, r2 * cosA, r2 * sinA, paints.coreHpSegment);
  }

  // Glowing neon turret barrel rotated to turretAngle
  const baseR = core.radius * 0.35;
  const tipR = core.radius + 16;

  canvas.save();
  canvas.rotate((turretAngle * 180) / Math.PI, 0, 0);

  paints.barrelGlow.setColor(accentColor);
  paints.barrelGlow.setAlphaf(0.45);
  canvas.drawPath(barrelPath, paints.barrelGlow);

  canvas.drawPath(barrelPath, paints.barrelBody);

  paints.barrelOutline.setColor(accentColor);
  canvas.drawPath(barrelPath, paints.barrelOutline);

  paints.barrelCoreLine.setColor(innerColor);
  canvas.drawLine(baseR + 2, 0, tipR + 2, 0, paints.barrelCoreLine);

  canvas.drawCircle(tipR + 2, 0, 3.5, paints.barrelTip);

  canvas.restore();
  canvas.restore();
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
  frameTick,
  turretAngle = -Math.PI / 2,
  floatingTexts,
  lightningArcs,
  orbitalBlades,
  slowAuraRadius = 0,
  laserState,
  coreSkin = 'cyan',
  testID = 'game-renderer',
}: RendererProps) {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);

  const paints = useMemo(() => createPaints(), []);
  const shapes = useMemo(() => createShapes(), []);
  const fonts = useMemo(() => {
    try {
      const fontFamily = Platform.select({
        ios: 'Menlo',
        android: 'monospace',
        default: 'sans-serif',
      });
      return {
        normal: matchFont({ fontFamily, fontSize: 13, fontWeight: 'bold' }),
        crit: matchFont({ fontFamily, fontSize: 17, fontWeight: 'bold' }),
      };
    } catch {
      try {
        return {
          normal: matchFont({ fontSize: 13, fontWeight: 'bold' }),
          crit: matchFont({ fontSize: 17, fontWeight: 'bold' }),
        };
      } catch {
        return { normal: null, crit: null };
      }
    }
  }, []);

  const gridPath = useMemo(() => {
    const cellSize = 40;
    const cols = Math.ceil(safeWidth / cellSize) + 1;
    const rows = Math.ceil(safeHeight / cellSize) + 1;
    const builder = Skia.PathBuilder.Make();
    for (let i = 0; i <= cols; i++) {
      const x = i * cellSize;
      builder.moveTo(x, 0);
      builder.lineTo(x, safeHeight);
    }
    for (let j = 0; j <= rows; j++) {
      const y = j * cellSize;
      builder.moveTo(0, y);
      builder.lineTo(safeWidth, y);
    }
    return builder.detach();
  }, [safeWidth, safeHeight]);

  const barrelPath = useMemo(() => {
    const baseR = core.radius * 0.35;
    const tipR = core.radius + 16;
    const baseHalfW = 6;
    const tipHalfW = 3.5;
    const builder = Skia.PathBuilder.Make();
    builder.moveTo(baseR, baseHalfW);
    builder.lineTo(tipR, tipHalfW);
    builder.lineTo(tipR, -tipHalfW);
    builder.lineTo(baseR, -baseHalfW);
    builder.close();
    return builder.detach();
  }, [core.radius]);

  const picture = useMemo(
    () =>
      createPicture(
        (canvas: SkCanvas) => {
          let shakeX = 0;
          let shakeY = 0;
          if (screenShake.time > 0 && screenShake.intensity > 0) {
            const angle = Math.random() * Math.PI * 2;
            const radius = screenShake.intensity * Math.min(1, screenShake.time / 0.5);
            shakeX = Math.cos(angle) * radius;
            shakeY = Math.sin(angle) * radius;
          }

          canvas.save();
          if (shakeX !== 0 || shakeY !== 0) {
            canvas.translate(shakeX, shakeY);
          }

          canvas.drawPath(gridPath, paints.gridLine);
          drawSlowAura(canvas, core.position.x, core.position.y, slowAuraRadius, paints);
          drawEMP(canvas, core.position.x, core.position.y, emp, paints);
          drawEnemyTrails(canvas, enemies, paints);
          drawEnemies(canvas, enemies, paints, shapes, overdriveActive);
          drawOrbitalLaser(
            canvas,
            core.position.x,
            core.position.y,
            laserState,
            safeWidth,
            safeHeight,
            paints
          );
          drawLightningArcs(canvas, lightningArcs, paints);
          drawBulletTrails(canvas, bullets, paints);
          drawBullets(canvas, bullets, paints, shapes);
          drawShards(canvas, shards, paints, shapes);
          drawParticles(canvas, particles, paints);
          drawOrbitalBlades(canvas, orbitalBlades, paints, shapes);
          drawCore(
            canvas,
            core,
            paints,
            barrelPath,
            overdriveActive,
            overdriveCooldown,
            turretAngle,
            coreSkin
          );
          drawFloatingTexts(canvas, floatingTexts, paints, fonts);

          canvas.restore();
        },
        Skia.XYWHRect(0, 0, safeWidth, safeHeight)
      ),
    [
      frameTick,
      enemies,
      bullets,
      shards,
      particles,
      core,
      screenShake,
      emp,
      overdriveActive,
      overdriveCooldown,
      safeWidth,
      safeHeight,
      turretAngle,
      floatingTexts,
      lightningArcs,
      orbitalBlades,
      slowAuraRadius,
      laserState,
      coreSkin,
      paints,
      shapes,
      fonts,
      gridPath,
      barrelPath,
    ]
  );

  return (
    <Canvas style={{ width: safeWidth, height: safeHeight }} testID={testID}>
      <Picture picture={picture} />
    </Canvas>
  );
});

export type { RendererProps };

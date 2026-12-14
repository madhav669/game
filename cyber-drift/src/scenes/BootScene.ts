import Phaser from 'phaser';

export const TEXTURE_KEYS = {
  player_ship: 'player_ship',
  enemy_swarmer: 'enemy_swarmer',
  enemy_charger: 'enemy_charger',
  enemy_sniper: 'enemy_sniper',
  enemy_splitter: 'enemy_splitter',
  enemy_tank: 'enemy_tank',
  enemy_boss: 'enemy_boss',
  bullet_pulse: 'bullet_pulse',
  bullet_saw: 'bullet_saw',
  bullet_missile: 'bullet_missile',
  bullet_enemy: 'bullet_enemy',
  prop_barrel: 'prop_barrel',
  prop_pillar: 'prop_pillar',
  prop_boostpad: 'prop_boostpad',
  xp_gem: 'xp_gem',
  shard_gem: 'shard_gem',
  particle_glow: 'particle_glow',
} as const;

export type TextureKey = (typeof TEXTURE_KEYS)[keyof typeof TEXTURE_KEYS];

/**
 * Generates all procedural neon textures and transitions into TitleScene.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  create(): void {
    this.generateAllTextures();
    this.scene.start('TitleScene');
  }

  private createTexture(
    key: TextureKey,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
    scaleMultiplier = 1
  ): void {
    if (this.textures.exists(key)) {
      return;
    }

    if (typeof document === 'undefined') {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, width, height);
      g.destroy();
      return;
    }

    // Render on a 2x-supersampled Canvas2D surface for crisp anti-aliased edges
    const ss = 2;
    const drawW = width * scaleMultiplier;
    const drawH = height * scaleMultiplier;
    const hiCanvas = document.createElement('canvas');
    hiCanvas.width = drawW * ss;
    hiCanvas.height = drawH * ss;
    const hiCtx = hiCanvas.getContext('2d');
    if (!hiCtx) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      draw(g);
      g.generateTexture(key, width, height);
      g.destroy();
      return;
    }

    hiCtx.scale(ss * scaleMultiplier, ss * scaleMultiplier);
    hiCtx.lineJoin = 'round';
    hiCtx.lineCap = 'round';
    const proxy = this.createCanvasGraphicsProxy(hiCtx);
    draw(proxy as unknown as Phaser.GameObjects.Graphics);

    const tex = this.textures.createCanvas(key, drawW, drawH);
    if (tex) {
      const outCtx = tex.getContext();
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.clearRect(0, 0, drawW, drawH);
      outCtx.drawImage(hiCanvas, 0, 0, drawW, drawH);
      tex.refresh();
    }
  }

  private createCanvasGraphicsProxy(ctx: CanvasRenderingContext2D) {
    let fillCss = '#ffffff';
    let strokeCss = '#ffffff';
    let lineW = 1;

    const toRgba = (color: number, alpha = 1): string => {
      const r = (color >> 16) & 0xff;
      const gr = (color >> 8) & 0xff;
      const b = color & 0xff;
      return `rgba(${r}, ${gr}, ${b}, ${alpha})`;
    };

    const tracePoints = (pts: Phaser.Types.Math.Vector2Like[], close = false) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x ?? 0, pts[0].y ?? 0);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x ?? 0, pts[i].y ?? 0);
      }
      if (close) ctx.closePath();
    };

    return {
      fillStyle: (color: number, alpha = 1) => {
        fillCss = toRgba(color, alpha);
      },
      lineStyle: (width: number, color: number, alpha = 1) => {
        lineW = width;
        strokeCss = toRgba(color, alpha);
      },
      fillPoints: (pts: Phaser.Types.Math.Vector2Like[], close = false) => {
        tracePoints(pts, close);
        ctx.fillStyle = fillCss;
        ctx.fill();
      },
      strokePoints: (pts: Phaser.Types.Math.Vector2Like[], close = false) => {
        tracePoints(pts, close);
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.stroke();
      },
      fillTriangle: (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.closePath();
        ctx.fillStyle = fillCss;
        ctx.fill();
      },
      fillRect: (x: number, y: number, w: number, h: number) => {
        ctx.fillStyle = fillCss;
        ctx.fillRect(x, y, w, h);
      },
      strokeRect: (x: number, y: number, w: number, h: number) => {
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.strokeRect(x, y, w, h);
      },
      fillRoundedRect: (x: number, y: number, w: number, h: number, r = 0) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = fillCss;
        ctx.fill();
      },
      strokeRoundedRect: (x: number, y: number, w: number, h: number, r = 0) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.stroke();
      },
      fillCircle: (x: number, y: number, r: number) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = fillCss;
        ctx.fill();
      },
      strokeCircle: (x: number, y: number, r: number) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.stroke();
      },
      lineBetween: (x1: number, y1: number, x2: number, y2: number) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.stroke();
      },
      beginPath: () => ctx.beginPath(),
      moveTo: (x: number, y: number) => ctx.moveTo(x, y),
      lineTo: (x: number, y: number) => ctx.lineTo(x, y),
      strokePath: () => {
        ctx.lineWidth = lineW;
        ctx.strokeStyle = strokeCss;
        ctx.stroke();
      },
    };
  }

  private regularPolygonPoints(
    cx: number,
    cy: number,
    radius: number,
    sides: number,
    rotation = 0
  ): Phaser.Types.Math.Vector2Like[] {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
    }
    return pts;
  }

  private generateAllTextures(): void {
    this.generateShipAndEnemies();
    this.generateBullets();
    this.generatePropsAndPickups();
  }

  private generateShipAndEnemies(): void {
    this.createTexture(TEXTURE_KEYS.player_ship, 48, 48, (g) => {
      // Subtle cyan outer glow
      g.fillStyle(0x00f0ff, 0.16);
      g.fillPoints(
        [
          { x: 47, y: 24 },
          { x: 5, y: 4 },
          { x: 12, y: 24 },
          { x: 5, y: 44 },
        ],
        true
      );

      // Wing trim
      g.fillStyle(0x004e56, 1);
      g.fillPoints(
        [
          { x: 42, y: 24 },
          { x: 7, y: 7 },
          { x: 14, y: 24 },
          { x: 7, y: 41 },
        ],
        true
      );

      // Main cyan delta hull
      g.fillStyle(0x00f0ff, 1);
      g.fillPoints(
        [
          { x: 44, y: 24 },
          { x: 13, y: 12 },
          { x: 17, y: 24 },
          { x: 13, y: 36 },
        ],
        true
      );

      // Crisp hull stroke
      g.lineStyle(2, 0x00f0ff, 1);
      g.strokePoints(
        [
          { x: 44, y: 24 },
          { x: 8, y: 8 },
          { x: 14, y: 24 },
          { x: 8, y: 40 },
        ],
        true
      );

      // Cockpit core
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          { x: 35, y: 24 },
          { x: 22, y: 19 },
          { x: 20, y: 24 },
          { x: 22, y: 29 },
        ],
        true
      );
    }, 3);

    this.createTexture(TEXTURE_KEYS.enemy_swarmer, 32, 32, (g) => {
      g.fillStyle(0xff2a6d, 0.22);
      g.fillPoints(
        [
          { x: 31, y: 16 },
          { x: 3, y: 3 },
          { x: 10, y: 16 },
          { x: 3, y: 29 },
        ],
        true
      );

      g.fillStyle(0xff2a6d, 1);
      g.fillPoints(
        [
          { x: 29, y: 16 },
          { x: 5, y: 5 },
          { x: 12, y: 16 },
          { x: 5, y: 27 },
        ],
        true
      );

      g.fillStyle(0xffc2d6, 1);
      g.fillTriangle(24, 16, 12, 12, 12, 20);
    });

    this.createTexture(TEXTURE_KEYS.enemy_charger, 40, 40, (g) => {
      g.fillStyle(0xff6b00, 0.2);
      g.fillTriangle(39, 20, 4, 2, 4, 38);

      g.fillStyle(0x6e2400, 1);
      g.fillPoints(
        [
          { x: 37, y: 20 },
          { x: 7, y: 5 },
          { x: 12, y: 20 },
          { x: 7, y: 35 },
        ],
        true
      );

      g.lineStyle(2.5, 0xff6b00, 1);
      g.strokePoints(
        [
          { x: 37, y: 20 },
          { x: 7, y: 5 },
          { x: 12, y: 20 },
          { x: 7, y: 35 },
        ],
        true
      );

      g.fillStyle(0xff6b00, 1);
      g.fillTriangle(32, 20, 14, 12, 14, 28);

      g.fillStyle(0xffe0b2, 1);
      g.fillRect(15, 18, 9, 4);
    });

    this.createTexture(TEXTURE_KEYS.enemy_sniper, 36, 36, (g) => {
      const diamond = [
        { x: 34, y: 18 },
        { x: 18, y: 6 },
        { x: 2, y: 18 },
        { x: 18, y: 30 },
      ];
      g.fillStyle(0x2d0b44, 1);
      g.fillPoints(diamond, true);
      g.lineStyle(2, 0xb537f2, 1);
      g.strokePoints(diamond, true);

      g.lineStyle(1.5, 0xe5a8ff, 0.9);
      g.lineBetween(7, 18, 29, 18);
      g.lineBetween(18, 9, 18, 27);

      g.fillStyle(0xffffff, 1);
      g.fillCircle(18, 18, 3.5);
    });

    this.createTexture(TEXTURE_KEYS.enemy_splitter, 42, 42, (g) => {
      const outer = this.regularPolygonPoints(21, 21, 18, 6);
      const inner = this.regularPolygonPoints(21, 21, 8, 6);

      g.fillStyle(0x09331c, 1);
      g.fillPoints(outer, true);
      g.lineStyle(2.5, 0x00e676, 1);
      g.strokePoints(outer, true);

      g.fillStyle(0x00e676, 1);
      g.fillPoints(inner, true);
      g.fillStyle(0xd8ffeb, 1);
      g.fillCircle(21, 21, 3.5);
    });

    this.createTexture(TEXTURE_KEYS.enemy_tank, 52, 52, (g) => {
      const outer = this.regularPolygonPoints(26, 26, 23, 8, Math.PI / 8);
      const inner = this.regularPolygonPoints(26, 26, 14, 8, Math.PI / 8);

      g.fillStyle(0x3a2400, 1);
      g.fillPoints(outer, true);
      g.lineStyle(3, 0xffb800, 1);
      g.strokePoints(outer, true);

      g.fillStyle(0xffb800, 0.35);
      g.fillPoints(inner, true);
      g.lineStyle(1.5, 0xffe082, 0.9);
      g.strokePoints(inner, true);

      g.fillStyle(0xffb800, 1);
      g.fillCircle(26, 26, 6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(26, 26, 2.5);
    });

    this.createTexture(TEXTURE_KEYS.enemy_boss, 96, 96, (g) => {
      const prongOffsets = [
        { dx: -1, dy: -1 },
        { dx: 1, dy: -1 },
        { dx: 1, dy: 1 },
        { dx: -1, dy: 1 },
      ];

      // 4 armored crimson/gold wing prongs
      for (const { dx, dy } of prongOffsets) {
        const prong = [
          { x: 48 + dx * 12, y: 48 + dy * 12 },
          { x: 48 + dx * 43, y: 48 + dy * 18 },
          { x: 48 + dx * 36, y: 48 + dy * 36 },
          { x: 48 + dx * 18, y: 48 + dy * 43 },
        ];
        g.fillStyle(0x4a001c, 1);
        g.fillPoints(prong, true);
        g.lineStyle(2.5, 0xff0055, 1);
        g.strokePoints(prong, true);
      }

      // Central dreadnought hull
      const hull = this.regularPolygonPoints(48, 48, 28, 8, Math.PI / 8);
      g.fillStyle(0x2c0011, 1);
      g.fillPoints(hull, true);
      g.lineStyle(3, 0xff0055, 1);
      g.strokePoints(hull, true);

      // Gold command ring & core
      const goldRing = this.regularPolygonPoints(48, 48, 17, 4, 0);
      g.fillStyle(0xffb800, 0.25);
      g.fillPoints(goldRing, true);
      g.lineStyle(2.5, 0xffb800, 1);
      g.strokePoints(goldRing, true);

      g.fillStyle(0xff0055, 1);
      g.fillCircle(48, 48, 9);
      g.fillStyle(0xffb800, 1);
      g.fillCircle(48, 48, 5.5);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(48, 48, 2.5);
    });
  }

  private generateBullets(): void {
    this.createTexture(TEXTURE_KEYS.bullet_pulse, 20, 10, (g) => {
      g.fillStyle(0x00f0ff, 0.45);
      g.fillRoundedRect(0, 1, 20, 8, 4);
      g.fillStyle(0x00f0ff, 1);
      g.fillRoundedRect(2, 2.5, 16, 5, 2.5);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(5, 3.5, 11, 3, 1.5);
    });

    this.createTexture(TEXTURE_KEYS.bullet_saw, 28, 28, (g) => {
      const cx = 14;
      const cy = 14;
      // 4 curved-look saw blades
      g.fillStyle(0x00f0ff, 1);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const p1 = { x: cx + Math.cos(a) * 13, y: cy + Math.sin(a) * 13 };
        const p2 = { x: cx + Math.cos(a + 0.55) * 9, y: cy + Math.sin(a + 0.55) * 9 };
        const p3 = { x: cx + Math.cos(a - 0.15) * 5, y: cy + Math.sin(a - 0.15) * 5 };
        g.fillPoints([p1, p2, p3], true);
      }

      g.lineStyle(2, 0xffffff, 0.95);
      g.strokeCircle(cx, cy, 7);
      g.fillStyle(0x07090f, 1);
      g.fillCircle(cx, cy, 4);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx, cy, 2);
    });

    this.createTexture(TEXTURE_KEYS.bullet_missile, 24, 12, (g) => {
      // Rear tail fins
      g.fillStyle(0xff6b00, 1);
      g.fillTriangle(8, 6, 1, 1, 3, 6);
      g.fillTriangle(8, 6, 1, 11, 3, 6);

      // Missile body
      g.fillStyle(0xff6b00, 1);
      g.fillRoundedRect(4, 3, 15, 6, 2);

      // Warhead nose
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(23, 6, 16, 3, 16, 9);
      g.fillStyle(0xffe0b2, 1);
      g.fillRect(6, 5, 8, 2);
    });

    this.createTexture(TEXTURE_KEYS.bullet_enemy, 18, 18, (g) => {
      g.fillStyle(0xff2a6d, 0.35);
      g.fillCircle(9, 9, 8.5);
      g.fillStyle(0xff2a6d, 1);
      g.fillCircle(9, 9, 6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(9, 9, 3);
    });
  }

  private generatePropsAndPickups(): void {
    this.createTexture(TEXTURE_KEYS.prop_barrel, 44, 44, (g) => {
      g.fillStyle(0x3a0f08, 1);
      g.fillCircle(22, 22, 19);
      g.lineStyle(2.5, 0xff3b30, 1);
      g.strokeCircle(22, 22, 19);

      // Hazard ring
      g.lineStyle(3, 0xffb800, 0.95);
      g.strokeCircle(22, 22, 13);

      // Volatile plasma core
      g.fillStyle(0xff6b00, 1);
      g.fillCircle(22, 22, 7.5);
      g.fillStyle(0xfff0c2, 1);
      g.fillCircle(22, 22, 3.5);
    });

    this.createTexture(TEXTURE_KEYS.prop_pillar, 64, 64, (g) => {
      g.fillStyle(0x111a2b, 1);
      g.fillRoundedRect(3, 3, 58, 58, 6);
      g.lineStyle(2.5, 0x00f0ff, 1);
      g.strokeRoundedRect(3, 3, 58, 58, 6);

      g.lineStyle(1.5, 0x004e56, 1);
      g.strokeRect(12, 12, 40, 40);
      g.lineBetween(12, 12, 52, 52);
      g.lineBetween(52, 12, 12, 52);

      g.fillStyle(0x00f0ff, 0.7);
      g.fillRect(28, 28, 8, 8);
    });

    this.createTexture(TEXTURE_KEYS.prop_boostpad, 64, 64, (g) => {
      g.fillStyle(0x072621, 0.85);
      g.fillRoundedRect(4, 4, 56, 56, 8);
      g.lineStyle(2, 0x00e676, 0.85);
      g.strokeRoundedRect(4, 4, 56, 56, 8);

      // Dual neon chevrons pointing right
      const drawChevron = (offsetX: number, color: number) => {
        g.lineStyle(4, color, 1);
        g.beginPath();
        g.moveTo(offsetX, 16);
        g.lineTo(offsetX + 14, 32);
        g.lineTo(offsetX, 48);
        g.strokePath();
      };
      drawChevron(16, 0x00e676);
      drawChevron(32, 0x00f0ff);
    });

    this.createTexture(TEXTURE_KEYS.xp_gem, 16, 16, (g) => {
      g.fillStyle(0x00e676, 0.35);
      g.fillPoints(
        [
          { x: 8, y: 0 },
          { x: 16, y: 8 },
          { x: 8, y: 16 },
          { x: 0, y: 8 },
        ],
        true
      );
      g.fillStyle(0x00f0ff, 1);
      g.fillPoints(
        [
          { x: 8, y: 2 },
          { x: 14, y: 8 },
          { x: 8, y: 14 },
          { x: 2, y: 8 },
        ],
        true
      );
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          { x: 8, y: 5 },
          { x: 11, y: 8 },
          { x: 8, y: 11 },
          { x: 5, y: 8 },
        ],
        true
      );
    });

    this.createTexture(TEXTURE_KEYS.shard_gem, 20, 20, (g) => {
      g.fillStyle(0xffb800, 0.3);
      g.fillPoints(
        [
          { x: 10, y: 0 },
          { x: 18, y: 7 },
          { x: 13, y: 19 },
          { x: 7, y: 19 },
          { x: 2, y: 7 },
        ],
        true
      );
      g.fillStyle(0xffb800, 1);
      g.fillPoints(
        [
          { x: 10, y: 2 },
          { x: 16, y: 8 },
          { x: 12, y: 18 },
          { x: 8, y: 18 },
          { x: 4, y: 8 },
        ],
        true
      );
      g.fillStyle(0xfff4c2, 1);
      g.fillTriangle(10, 4, 13, 9, 8, 12);
    });

    this.createTexture(TEXTURE_KEYS.particle_glow, 16, 16, (g) => {
      const rings: Array<[number, number]> = [
        [8, 0.12],
        [6, 0.25],
        [4, 0.55],
        [2, 1],
      ];
      for (const [radius, alpha] of rings) {
        g.fillStyle(0xffffff, alpha);
        g.fillCircle(8, 8, radius);
      }
    });
  }
}

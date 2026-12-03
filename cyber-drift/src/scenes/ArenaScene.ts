import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { VirtualControls } from '../systems/VirtualControls';

export const WORLD_SIZE = 1800;

const STARFIELD_TEXTURE_KEY = 'arena_starfield';

/**
 * Main cyber-arena gameplay scene managing world bounds, parallax backdrop, player, and controls.
 */
export class ArenaScene extends Phaser.Scene {
  player!: Player;
  controls!: VirtualControls;

  constructor() {
    super({ key: 'ArenaScene' });
  }

  create(): void {
    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.input.addPointer(2);

    this.createParallaxStarfield();
    this.createArenaGridAndFrame();

    const center = WORLD_SIZE * 0.5;
    this.player = new Player(this, center, center);
    this.player.setCollideWorldBounds(true);

    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    this.controls = new VirtualControls(this, () => this.handleDashInput());
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const move = this.controls.getMoveVector();

    this.player.updateMovement(time, dt, move.x, move.y);
    this.controls.updateDashButton(this.player.getDashCooldownRatio(time));
  }

  private handleDashInput(): void {
    const move = this.controls.getMoveVector();
    const dashed = this.player.tryDash(this.time.now, move.x, move.y);
    if (dashed) {
      this.cameras.main.shake(90, 0.005);
    }
  }

  private createParallaxStarfield(): void {
    if (!this.textures.exists(STARFIELD_TEXTURE_KEY)) {
      const size = 512;
      const g = this.make.graphics({ x: 0, y: 0 }, false);

      // Deterministic pseudo-random stars so the tile looks crisp without runtime Math.random drift
      let seed = 1337;
      const nextRand = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const starColors = [0xffffff, 0x7ceeff, 0x45b6fe, 0xb537f2];
      for (let i = 0; i < 95; i++) {
        const sx = nextRand() * size;
        const sy = nextRand() * size;
        const radius = nextRand() < 0.18 ? 1.8 : 1.0;
        const alpha = 0.22 + nextRand() * 0.55;
        const color = starColors[i % starColors.length];
        g.fillStyle(color, alpha);
        g.fillCircle(sx, sy, radius);
      }

      g.generateTexture(STARFIELD_TEXTURE_KEY, size, size);
      g.destroy();
    }

    this.add
      .tileSprite(-200, -200, WORLD_SIZE + 800, WORLD_SIZE + 800, STARFIELD_TEXTURE_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0.25)
      .setDepth(0);
  }

  private createArenaGridAndFrame(): void {
    const g = this.add.graphics().setDepth(1);

    const minorStep = 60;
    const majorStep = 300;

    // Minor neon cyber-grid
    g.lineStyle(1, 0x0d2137, 0.65);
    for (let pos = 0; pos <= WORLD_SIZE; pos += minorStep) {
      if (pos % majorStep !== 0) {
        g.lineBetween(pos, 0, pos, WORLD_SIZE);
        g.lineBetween(0, pos, WORLD_SIZE, pos);
      }
    }

    // Major sector lines
    g.lineStyle(1.5, 0x163d61, 0.9);
    for (let pos = 0; pos <= WORLD_SIZE; pos += majorStep) {
      g.lineBetween(pos, 0, pos, WORLD_SIZE);
      g.lineBetween(0, pos, WORLD_SIZE, pos);
    }

    // Center hub marker
    const center = WORLD_SIZE * 0.5;
    g.lineStyle(1.5, 0x00f0ff, 0.22);
    g.strokeCircle(center, center, 90);
    g.strokeCircle(center, center, 180);

    // Glowing arena boundary frame
    g.lineStyle(14, 0x00f0ff, 0.12);
    g.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    g.lineStyle(6, 0x00f0ff, 0.35);
    g.strokeRect(1, 1, WORLD_SIZE - 2, WORLD_SIZE - 2);

    g.lineStyle(2.5, 0x00f0ff, 1);
    g.strokeRect(1, 1, WORLD_SIZE - 2, WORLD_SIZE - 2);

    // Corner magenta accents
    const bracket = 48;
    const inset = 10;
    g.lineStyle(3, 0xff2a6d, 0.9);
    const corners: Array<[number, number, number, number]> = [
      [inset, inset, 1, 1],
      [WORLD_SIZE - inset, inset, -1, 1],
      [inset, WORLD_SIZE - inset, 1, -1],
      [WORLD_SIZE - inset, WORLD_SIZE - inset, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      g.beginPath();
      g.moveTo(cx + dx * bracket, cy);
      g.lineTo(cx, cy);
      g.lineTo(cx, cy + dy * bracket);
      g.strokePath();
    }
  }
}

import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import { ENEMY_CONFIGS, type EnemyKind } from '../config/enemies';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { TEXTURE_KEYS } from './BootScene';
import { VirtualControls } from '../systems/VirtualControls';
import { WaveDirector } from '../systems/WaveDirector';
import { WeaponSystem } from '../systems/WeaponSystem';

export const WORLD_SIZE = 1800;

const STARFIELD_TEXTURE_KEY = 'arena_starfield';

/**
 * Main cyber-arena gameplay scene managing world bounds, wave combat, weapons, and juice.
 */
export class ArenaScene extends Phaser.Scene {
  player!: Player;
  controls!: VirtualControls;
  enemies!: Phaser.Physics.Arcade.Group;
  enemyBullets!: Phaser.Physics.Arcade.Group;
  waveDirector!: WaveDirector;
  weaponSystem!: WeaponSystem;

  private hudText!: Phaser.GameObjects.Text;
  private lastHudKey = '';
  private lastWave = 0;
  private hitStopUntil = 0;
  private isGameOver = false;

  constructor() {
    super({ key: 'ArenaScene' });
  }

  create(): void {
    this.isGameOver = false;
    this.hitStopUntil = 0;
    this.lastWave = 0;
    this.lastHudKey = '';

    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.input.addPointer(2);

    this.createParallaxStarfield();
    this.createArenaGridAndFrame();

    const center = WORLD_SIZE * 0.5;
    this.player = new Player(this, center, center);
    this.player.setCollideWorldBounds(true);

    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    this.enemies = this.physics.add.group({
      classType: Enemy,
      maxSize: 120,
      runChildUpdate: false,
    });

    this.enemyBullets = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 80,
      runChildUpdate: false,
    });

    this.waveDirector = new WaveDirector();
    this.weaponSystem = new WeaponSystem(this);
    this.controls = new VirtualControls(this, () => this.handleDashInput());

    this.setupAudioUnlock();
    this.setupCollisions();
    this.createTempHud();
    this.updateTempHud();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.weaponSystem.destroy();
    });
  }

  update(time: number, delta: number): void {
    if (this.hitStopUntil > 0) {
      if (time < this.hitStopUntil) {
        return;
      }
      this.hitStopUntil = 0;
      if (this.physics.world.isPaused) {
        this.physics.world.resume();
      }
    }

    if (this.isGameOver) {
      return;
    }

    const dt = Math.min(delta, 50) / 1000;
    const move = this.controls.getMoveVector();

    this.player.updateMovement(time, dt, move.x, move.y);
    this.controls.updateDashButton(this.player.getDashCooldownRatio(time));

    this.updateWaveSpawning(dt);

    const activeEnemies = this.getActiveEnemies();
    for (const enemy of activeEnemies) {
      enemy.updateAI(time, dt, this.player.x, this.player.y, (x, y, angle) =>
        this.spawnEnemyBullet(x, y, angle)
      );
    }

    this.updateEnemyBullets(time);

    this.weaponSystem.update(
      time,
      dt,
      this.player,
      activeEnemies,
      (enemy, damage, isCrit, kbX, kbY) =>
        this.damageEnemy(enemy, damage, isCrit, kbX, kbY)
    );

    this.updateTempHud();
  }

  private setupAudioUnlock(): void {
    const unlockAudio = (): void => {
      synthAudio.unlock();
    };
    this.input.once(Phaser.Input.Events.POINTER_DOWN, unlockAudio);
    this.input.keyboard?.once('keydown', unlockAudio);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.enemies, this.enemies);

    this.physics.add.overlap(
      this.weaponSystem.playerBullets,
      this.enemies,
      (bulletObj, enemyObj) => {
        this.weaponSystem.handleBulletHitEnemy(
          bulletObj as Phaser.Physics.Arcade.Sprite,
          enemyObj as Enemy,
          this.time.now,
          (enemy, damage, isCrit, kbX, kbY) =>
            this.damageEnemy(enemy, damage, isCrit, kbX, kbY)
        );
      }
    );

    this.physics.add.overlap(this.player, this.enemies, (_playerObj, enemyObj) => {
      const enemy = enemyObj as Enemy;
      if (!enemy.active || !this.player.active) {
        return;
      }
      this.damagePlayer(enemy.damage, this.time.now);
    });

    this.physics.add.overlap(
      this.player,
      this.enemyBullets,
      (_playerObj, bulletObj) => {
        const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
        if (!bullet.active || !this.player.active) {
          return;
        }
        const dmg = (bullet.getData('damage') as number | undefined) ?? 16;
        bullet.disableBody(true, true);
        this.damagePlayer(dmg, this.time.now);
      }
    );
  }

  private handleDashInput(): void {
    if (this.isGameOver) {
      return;
    }
    synthAudio.unlock();
    const move = this.controls.getMoveVector();
    const dashed = this.player.tryDash(this.time.now, move.x, move.y);
    if (dashed) {
      synthAudio.playDash();
      this.cameras.main.shake(90, 0.005);
    }
  }

  private updateWaveSpawning(dt: number): void {
    const activeCount = this.enemies.countActive(true);
    const batch = this.waveDirector.getSpawnBatch(
      dt,
      this.player.x,
      this.player.y,
      WORLD_SIZE,
      activeCount
    );

    if (this.waveDirector.wave !== this.lastWave) {
      this.lastWave = this.waveDirector.wave;
      if (this.waveDirector.isBossWave) {
        synthAudio.playBossAlarm();
      }
    }

    for (const req of batch) {
      this.spawnEnemy(req.kind, req.x, req.y, req.wave, req.tierMult);
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    wave: number,
    tierMult: number
  ): Enemy | null {
    const enemy = this.enemies.get(x, y) as Enemy | null;
    if (!enemy) {
      return null;
    }
    enemy.enableBody(true, x, y, true, true);
    enemy.initEnemy(kind, wave, tierMult);
    enemy.setCollideWorldBounds(true);
    return enemy;
  }

  private spawnEnemyBullet(x: number, y: number, angle: number): void {
    const bullet = this.enemyBullets.get(
      x,
      y,
      TEXTURE_KEYS.bullet_enemy
    ) as Phaser.Physics.Arcade.Sprite | null;
    if (!bullet) {
      return;
    }

    const speed = 350;
    bullet.enableBody(true, x, y, true, true);
    bullet.setTexture(TEXTURE_KEYS.bullet_enemy);
    bullet.setDepth(9);
    bullet.setCircle(6, 3, 3);
    bullet.setBlendMode(Phaser.BlendModes.ADD);
    bullet.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    bullet.setData('damage', ENEMY_CONFIGS.sniper.damage);
    bullet.setData('expiresAt', this.time.now + 3200);
  }

  private updateEnemyBullets(time: number): void {
    const margin = 60;
    for (const child of this.enemyBullets.getChildren()) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (!bullet.active) {
        continue;
      }
      const expiresAt = (bullet.getData('expiresAt') as number | undefined) ?? 0;
      if (
        time >= expiresAt ||
        bullet.x < -margin ||
        bullet.x > WORLD_SIZE + margin ||
        bullet.y < -margin ||
        bullet.y > WORLD_SIZE + margin
      ) {
        bullet.disableBody(true, true);
      }
    }
  }

  private getActiveEnemies(): Enemy[] {
    const active: Enemy[] = [];
    for (const child of this.enemies.getChildren()) {
      const enemy = child as Enemy;
      if (enemy.active) {
        active.push(enemy);
      }
    }
    return active;
  }

  private damageEnemy(
    enemy: Enemy,
    damage: number,
    isCrit: boolean,
    knockbackX: number,
    knockbackY: number
  ): void {
    if (!enemy.active) {
      return;
    }

    const now = this.time.now;
    const hitX = enemy.x;
    const hitY = enemy.y;
    const kind = enemy.kind;
    const color = ENEMY_CONFIGS[kind].color;

    const killed = enemy.takeDamage(damage, now, knockbackX, knockbackY);

    this.spawnHitSparks(hitX, hitY, isCrit ? 0xffb800 : color, isCrit ? 6 : 3);
    this.spawnDamageText(hitX, hitY - 12, damage, isCrit);

    if (isCrit || killed) {
      this.triggerHitStop(30);
    }

    if (killed) {
      enemy.clearLaserLine();
      enemy.disableBody(true, true);
      this.waveDirector.recordKill();
      synthAudio.playExplosion();
      this.spawnHitSparks(hitX, hitY, color, 10);

      if (kind === 'splitter') {
        this.spawnSplitterMinis(hitX, hitY);
      }
    } else {
      synthAudio.playHit(isCrit);
    }
  }

  private spawnSplitterMinis(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const angle = (i * Math.PI * 2) / 3 + 0.35;
      const sx = Phaser.Math.Clamp(x + Math.cos(angle) * 22, 24, WORLD_SIZE - 24);
      const sy = Phaser.Math.Clamp(y + Math.sin(angle) * 22, 24, WORLD_SIZE - 24);
      const mini = this.spawnEnemy('swarmer', sx, sy, this.waveDirector.wave, 0.75);
      if (mini) {
        mini.setScale(0.82);
      }
    }
  }

  private damagePlayer(amount: number, time: number): void {
    if (this.isGameOver || !this.player.active || this.player.isInvulnerable(time)) {
      return;
    }

    this.player.invulnerableUntil = time + 550;

    let remaining = amount;
    if (this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, remaining);
      this.player.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.player.hp = Math.max(0, this.player.hp - remaining);
    }

    synthAudio.playPlayerHit();
    this.cameras.main.flash(160, 255, 36, 78, true);
    this.cameras.main.shake(170, 0.011);

    this.player.setTintFill(0xff2a6d);
    this.time.delayedCall(110, () => {
      if (this.player.active) {
        this.player.clearTint();
      }
    });

    this.updateTempHud();

    if (this.player.hp <= 0) {
      this.handlePlayerDeath();
    }
  }

  private handlePlayerDeath(): void {
    this.isGameOver = true;
    this.spawnHitSparks(this.player.x, this.player.y, 0x00f0ff, 14);
    this.player.disableBody(true, true);
    synthAudio.playExplosion();

    const cx = this.scale.width * 0.5;
    const cy = this.scale.height * 0.5;
    this.add
      .text(
        cx,
        cy,
        `SYSTEM DESTROYED — WAVE ${this.waveDirector.wave}\nTAP OR PRESS R TO REBOOT`,
        {
          fontFamily: '"Courier New", monospace',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#FF2A6D',
          align: 'center',
          stroke: '#07090F',
          strokeThickness: 6,
        }
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(120);

    const restart = (): void => {
      this.scene.restart();
    };
    this.time.delayedCall(450, () => {
      this.input.once(Phaser.Input.Events.POINTER_DOWN, restart);
      this.input.keyboard?.once('keydown-R', restart);
    });
  }

  private triggerHitStop(durationMs: number): void {
    const target = this.time.now + durationMs;
    if (target > this.hitStopUntil) {
      this.hitStopUntil = target;
    }
    if (!this.physics.world.isPaused) {
      this.physics.world.pause();
    }
  }

  private spawnHitSparks(
    x: number,
    y: number,
    tint: number,
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 16 + Math.random() * 28;
      const spark = this.add
        .image(x, y, TEXTURE_KEYS.particle_glow)
        .setDepth(15)
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.55 + Math.random() * 0.55)
        .setAlpha(0.95);

      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.1,
        duration: 180 + Math.random() * 90,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private spawnDamageText(
    x: number,
    y: number,
    damage: number,
    isCrit: boolean
  ): void {
    const label = isCrit ? `CRIT! ${damage}` : `${damage}`;
    const text = this.add
      .text(x + (Math.random() - 0.5) * 14, y, label, {
        fontFamily: '"Courier New", monospace',
        fontSize: isCrit ? '16px' : '13px',
        fontStyle: 'bold',
        color: isCrit ? '#FFB800' : '#FFFFFF',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);

    if (isCrit) {
      text.setScale(1.18);
    }

    this.tweens.add({
      targets: text,
      y: y - (isCrit ? 34 : 24),
      alpha: 0,
      scale: isCrit ? 1 : 0.9,
      duration: isCrit ? 600 : 480,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  private createTempHud(): void {
    this.hudText = this.add
      .text(16, 14, '', {
        fontFamily: '"Courier New", monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#E8FCFF',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setScrollFactor(0)
      .setDepth(110);
  }

  private updateTempHud(): void {
    const wave = this.waveDirector.wave;
    const bossTag = this.waveDirector.isBossWave ? ' [BOSS]' : '';
    const hp = Math.ceil(this.player.hp);
    const maxHp = Math.ceil(this.player.maxHp);
    const shield = Math.ceil(this.player.shield);
    const maxShield = Math.ceil(this.player.maxShield);
    const key = `${wave}|${bossTag}|${hp}|${maxHp}|${shield}|${maxShield}`;
    if (key === this.lastHudKey) {
      return;
    }
    this.lastHudKey = key;
    this.hudText.setText(
      `WAVE ${wave}${bossTag}  |  HP ${hp}/${maxHp}  |  SHIELD ${shield}/${maxShield}`
    );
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

import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import { ENEMY_CONFIGS, type EnemyKind } from '../config/enemies';
import { getShipSkin } from '../config/upgrades';
import type { WeaponId } from '../config/weapons';
import {
  ArenaPropsManager,
  rollDraftChoices,
  xpForNextLevel,
  type DraftOption,
  type PassiveKey,
  type PickupSprite,
} from '../entities/ArenaProps';
import { Enemy } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { getMetaCombatBonuses, saveStore } from '../state/SaveStore';
import { TEXTURE_KEYS } from './BootScene';
import type { HudUpdatePayload } from './HUDScene';
import { VirtualControls } from '../systems/VirtualControls';
import { WaveDirector } from '../systems/WaveDirector';
import { WeaponSystem } from '../systems/WeaponSystem';

export const WORLD_SIZE = 1800;

const STARFIELD_TEXTURE_KEY = 'arena_starfield';
const NOVA_COOLDOWN_MS = 20000;
const NOVA_HYPER_FIRE_MS = 5000;
const NOVA_RADIUS = 320;
const BOOST_DURATION_MS = 2500;
const BOOST_SPEED_MULT = 1.45;
const BASE_MAGNET_RADIUS = 115;
const HUD_EMIT_INTERVAL_MS = 50;

/**
 * Main cyber-arena gameplay scene managing world bounds, wave combat, weapons, props, and juice.
 */
export class ArenaScene extends Phaser.Scene {
  player!: Player;
  controls!: VirtualControls;
  enemies!: Phaser.Physics.Arcade.Group;
  enemyBullets!: Phaser.Physics.Arcade.Group;
  waveDirector!: WaveDirector;
  weaponSystem!: WeaponSystem;
  props!: ArenaPropsManager;

  private lastWave = 0;
  private hitStopUntil = 0;
  private isGameOver = false;

  private level = 1;
  private xp = 0;
  private shards = 0;
  private pickupCombo = 0;
  private lastPickupAt = -9999;

  private baseMoveSpeed = 290;
  private baseFireRateMult = 1;
  private magnetRadius = BASE_MAGNET_RADIUS;
  private passiveLevels: Record<PassiveKey, number> = {
    maxHp: 0,
    moveSpeed: 0,
    crit: 0,
    magnet: 0,
    damage: 0,
  };

  private boostUntil = 0;
  private lastBoostPadSfxAt = -9999;
  private boostAuraGraphics?: Phaser.GameObjects.Graphics;

  private lastNovaAt = -NOVA_COOLDOWN_MS;
  private novaHyperUntil = 0;

  private isLevelUpPending = false;
  private rerollUsedThisDraft = false;
  private nextHudEmitAt = 0;

  private playerSkinTint = 0x00f0ff;
  private kills = 0;
  private bossKills = 0;
  private barrelsDetonated = 0;
  private wavesClearedThisRun = 0;
  private reviveAvailable = true;
  private doubleShardsUsed = false;

  private flushedKills = 0;
  private flushedBossKills = 0;
  private flushedBarrels = 0;
  private flushedWaves = 0;
  private flushedShards = 0;

  constructor() {
    super({ key: 'ArenaScene' });
  }

  create(): void {
    const saveState = saveStore.getState();
    synthAudio.setMuted(saveState.muted);
    const meta = getMetaCombatBonuses(saveState);
    const skin = getShipSkin(saveState.selectedSkin);

    this.isGameOver = false;
    this.hitStopUntil = 0;
    this.lastWave = 0;

    this.level = 1;
    this.xp = 0;
    this.shards = 0;
    this.pickupCombo = 0;
    this.lastPickupAt = -9999;

    this.kills = 0;
    this.bossKills = 0;
    this.barrelsDetonated = 0;
    this.wavesClearedThisRun = 0;
    this.reviveAvailable = true;
    this.doubleShardsUsed = false;
    this.flushedKills = 0;
    this.flushedBossKills = 0;
    this.flushedBarrels = 0;
    this.flushedWaves = 0;
    this.flushedShards = 0;

    this.playerSkinTint = skin.tint;
    this.baseMoveSpeed = Math.round(290 * meta.moveSpeedMult);
    this.baseFireRateMult = 1;
    this.magnetRadius = Math.round(BASE_MAGNET_RADIUS * meta.magnetMult);
    this.passiveLevels = {
      maxHp: 0,
      moveSpeed: 0,
      crit: 0,
      magnet: 0,
      damage: 0,
    };

    this.boostUntil = 0;
    this.lastBoostPadSfxAt = -9999;
    this.lastNovaAt = -NOVA_COOLDOWN_MS;
    this.novaHyperUntil = 0;
    this.isLevelUpPending = false;
    this.rerollUsedThisDraft = false;
    this.nextHudEmitAt = 0;

    this.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.input.addPointer(2);

    this.createParallaxStarfield();
    this.createArenaGridAndFrame();
    this.cameras.main.fadeIn(220, 7, 9, 15);

    const center = WORLD_SIZE * 0.5;
    this.player = new Player(this, center, center);
    this.player.maxHp += meta.bonusHp;
    this.player.hp = this.player.maxHp;
    this.player.moveSpeed = this.baseMoveSpeed;
    this.player.setTint(this.playerSkinTint);
    this.player.setCollideWorldBounds(true);

    this.boostAuraGraphics = this.add.graphics().setDepth(9);

    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    const applyCameraZoom = (w: number): void => {
      this.cameras.main.setZoom(w >= 900 ? 1.22 : 1);
    };
    applyCameraZoom(this.scale.width);
    const onResize = (size: Phaser.Structs.Size): void => applyCameraZoom(size.width);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);

    this.enemies = this.physics.add.group({
      classType: Enemy,
      maxSize: 120,
      runChildUpdate: false,
    });

    this.enemyBullets = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 160,
      runChildUpdate: false,
    });

    this.waveDirector = new WaveDirector();
    this.weaponSystem = new WeaponSystem(this);
    this.weaponSystem.damageMult = meta.damageMult;
    this.weaponSystem.critChance = Math.min(0.85, 0.12 + meta.critBonus);

    this.props = new ArenaPropsManager(this);
    this.controls = new VirtualControls(this, () => this.handleDashInput());

    this.setupAudioUnlock();
    this.setupCollisions();
    this.setupHudEvents();

    this.scene.launch('HUDScene');
    this.emitHudUpdate(this.time.now, true);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.events.off('arena:pickDraft', this.handlePickDraft, this);
      this.events.off('arena:rerollDraft', this.handleRerollDraft, this);
      this.events.off('arena:revive', this.handleRevive, this);
      this.events.off('arena:doubleShards', this.handleDoubleShards, this);
      this.events.off('hud:nova', this.handleNova, this);
      this.props.destroy();
      this.weaponSystem.destroy();
      this.boostAuraGraphics?.destroy();
      this.boostAuraGraphics = undefined;
      if (this.scene.isActive('HUDScene') || this.scene.isPaused('HUDScene')) {
        this.scene.stop('HUDScene');
      }
    });
  }

  update(time: number, delta: number): void {
    if (this.hitStopUntil > 0) {
      if (time < this.hitStopUntil) {
        return;
      }
      this.hitStopUntil = 0;
      if (this.physics.world.isPaused && !this.isGameOver) {
        this.physics.world.resume();
      }
    }

    if (this.isGameOver) {
      return;
    }

    const dt = Math.min(delta, 50) / 1000;
    const move = this.controls.getMoveVector();

    const isBoosted = time < this.boostUntil;
    this.player.moveSpeed = isBoosted
      ? this.baseMoveSpeed * BOOST_SPEED_MULT
      : this.baseMoveSpeed;
    this.updateBoostAura(time, isBoosted);

    const isHyperFire = time < this.novaHyperUntil;
    this.weaponSystem.fireRateMult = isHyperFire
      ? this.baseFireRateMult * 2
      : this.baseFireRateMult;

    this.player.updateMovement(time, dt, move.x, move.y);
    this.controls.updateDashButton(this.player.getDashCooldownRatio(time));

    this.updateWaveSpawning(dt);

    const activeEnemies = this.getActiveEnemies();
    for (const enemy of activeEnemies) {
      enemy.updateAI(time, dt, this.player.x, this.player.y, (x, y, angle) =>
        this.spawnEnemyBullet(x, y, angle)
      );
      if (enemy.kind === 'boss') {
        this.updateBossBulletHell(enemy, time);
      }
    }

    this.updateEnemyBullets(time);
    this.props.updatePickups(dt, this.player.x, this.player.y, this.magnetRadius);

    this.weaponSystem.update(
      time,
      dt,
      this.player,
      activeEnemies,
      (enemy, damage, isCrit, kbX, kbY) =>
        this.damageEnemy(enemy, damage, isCrit, kbX, kbY)
    );

    this.checkPendingLevelUp();
    this.emitHudUpdate(time);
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
    this.physics.add.collider(this.player, this.props.pillars);
    this.physics.add.collider(this.enemies, this.props.pillars);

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

    this.physics.add.overlap(
      this.weaponSystem.playerBullets,
      this.props.barrels,
      (bulletObj, barrelObj) => {
        const bullet = bulletObj as Phaser.Physics.Arcade.Sprite;
        const barrel = barrelObj as Phaser.Physics.Arcade.Sprite;
        if (!bullet.active || !barrel.active) {
          return;
        }
        const detonated = this.props.detonateBarrel(
          barrel,
          this.waveDirector.wave,
          this.getActiveEnemies(),
          (enemy, damage, isCrit, kbX, kbY) =>
            this.damageEnemy(enemy, damage, isCrit, kbX, kbY)
        );
        if (detonated) {
          this.barrelsDetonated += 1;
          if (bullet.texture?.key !== TEXTURE_KEYS.bullet_saw) {
            bullet.disableBody(true, true);
          }
        }
      }
    );

    this.physics.add.overlap(this.player, this.props.boostPads, () => {
      if (!this.player.active || this.isGameOver) {
        return;
      }
      const now = this.time.now;
      this.boostUntil = now + BOOST_DURATION_MS;
      if (now - this.lastBoostPadSfxAt >= 450) {
        this.lastBoostPadSfxAt = now;
        synthAudio.playDash();
        this.spawnHitSparks(this.player.x, this.player.y, 0x00f0ff, 6);
      }
    });

    this.physics.add.overlap(this.player, this.props.pickups, (_playerObj, pickupObj) => {
      this.handleCollectPickup(pickupObj as PickupSprite, this.time.now);
    });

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

  private setupHudEvents(): void {
    this.events.on('arena:pickDraft', this.handlePickDraft, this);
    this.events.on('arena:rerollDraft', this.handleRerollDraft, this);
    this.events.on('arena:revive', this.handleRevive, this);
    this.events.on('arena:doubleShards', this.handleDoubleShards, this);
    this.events.on('hud:nova', this.handleNova, this);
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
      const prevWave = this.lastWave;
      this.lastWave = this.waveDirector.wave;
      if (prevWave > 0) {
        this.wavesClearedThisRun += 1;
      }
      if (this.waveDirector.wave % 5 === 0) {
        synthAudio.playBossAlarm();
        this.events.emit('hud:bossAlert', { wave: this.waveDirector.wave });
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
    if (kind === 'boss') {
      enemy.setData('nextRingAt', this.time.now + 1500);
      enemy.setData('ringAngle', 0);
    }
    return enemy;
  }

  private updateBossBulletHell(boss: Enemy, time: number): void {
    const nextRingAt = (boss.getData('nextRingAt') as number | undefined) ?? 0;
    if (time < nextRingAt) {
      return;
    }

    const baseAngle = (boss.getData('ringAngle') as number | undefined) ?? 0;
    const bulletCount = 8;
    const step = (Math.PI * 2) / bulletCount;
    for (let i = 0; i < bulletCount; i++) {
      this.spawnEnemyBullet(boss.x, boss.y, baseAngle + i * step, 255, 22);
    }

    boss.setData('ringAngle', baseAngle + Math.PI / 10);
    boss.setData('nextRingAt', time + 1850);
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed = 350,
    damage = ENEMY_CONFIGS.sniper.damage
  ): void {
    const bullet = this.enemyBullets.get(
      x,
      y,
      TEXTURE_KEYS.bullet_enemy
    ) as Phaser.Physics.Arcade.Sprite | null;
    if (!bullet) {
      return;
    }

    bullet.enableBody(true, x, y, true, true);
    bullet.setTexture(TEXTURE_KEYS.bullet_enemy);
    bullet.setDepth(9);
    bullet.setCircle(6, 3, 3);
    bullet.setBlendMode(Phaser.BlendModes.ADD);
    bullet.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    bullet.setData('damage', damage);
    bullet.setData('expiresAt', this.time.now + 3400);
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
      this.kills += 1;
      synthAudio.playExplosion();
      this.spawnHitSparks(hitX, hitY, color, 10);

      this.props.spawnPickup(hitX, hitY, 'xp', enemy.xpValue);
      if (Math.random() < enemy.shardChance) {
        this.props.spawnPickup(hitX, hitY, 'shard', 1);
      }

      if (kind === 'boss') {
        this.bossKills += 1;
        this.spawnBossBonusShards(hitX, hitY);
      } else if (kind === 'splitter') {
        this.spawnSplitterMinis(hitX, hitY);
      }
    } else {
      synthAudio.playHit(isCrit);
    }
  }

  private spawnBossBonusShards(x: number, y: number): void {
    const dropCount = 5;
    const perPickup = 3;
    for (let i = 0; i < dropCount; i++) {
      const angle = (i * Math.PI * 2) / dropCount;
      const sx = Phaser.Math.Clamp(x + Math.cos(angle) * 24, 24, WORLD_SIZE - 24);
      const sy = Phaser.Math.Clamp(y + Math.sin(angle) * 24, 24, WORLD_SIZE - 24);
      this.props.spawnPickup(sx, sy, 'shard', perPickup);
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
        this.player.setTint(this.playerSkinTint);
      }
    });

    this.emitHudUpdate(time, true);

    if (this.player.hp <= 0) {
      this.handlePlayerDeath();
    }
  }

  private handlePlayerDeath(): void {
    this.isGameOver = true;
    this.hitStopUntil = 0;
    this.physics.world.pause();
    this.spawnHitSparks(this.player.x, this.player.y, this.playerSkinTint, 16);
    this.player.disableBody(true, true);
    synthAudio.playExplosion();

    this.flushRunProgress();

    this.events.emit('hud:gameover', {
      wave: this.waveDirector.wave,
      kills: this.kills,
      shards: this.shards,
      reviveAvailable: this.reviveAvailable,
      doubleShardsUsed: this.doubleShardsUsed,
    });
  }

  private flushRunProgress(): void {
    const deltaKills = Math.max(0, this.kills - this.flushedKills);
    const deltaBosses = Math.max(0, this.bossKills - this.flushedBossKills);
    const deltaBarrels = Math.max(0, this.barrelsDetonated - this.flushedBarrels);
    const deltaWaves = Math.max(0, this.wavesClearedThisRun - this.flushedWaves);
    const deltaShards = Math.max(0, this.shards - this.flushedShards);

    this.flushedKills = this.kills;
    this.flushedBossKills = this.bossKills;
    this.flushedBarrels = this.barrelsDetonated;
    this.flushedWaves = this.wavesClearedThisRun;
    this.flushedShards = this.shards;

    if (deltaKills > 0) {
      saveStore.incrementMission('kills', deltaKills);
    }
    if (deltaWaves > 0) {
      saveStore.incrementMission('waves', deltaWaves);
    }
    if (deltaBarrels > 0) {
      saveStore.incrementMission('barrels', deltaBarrels);
    }
    if (deltaBosses > 0) {
      saveStore.incrementMission('bosses', deltaBosses);
    }

    saveStore.recordRunEnd(this.waveDirector.wave, deltaKills, deltaShards);
  }

  private handleRevive(): void {
    if (!this.isGameOver || !this.reviveAvailable) {
      return;
    }

    const now = this.time.now;
    this.reviveAvailable = false;
    this.isGameOver = false;
    this.hitStopUntil = 0;
    this.physics.world.resume();

    this.player.enableBody(true, this.player.x, this.player.y, true, true);
    this.player.clearTint();
    this.player.setTint(this.playerSkinTint);
    this.player.hp = Math.max(1, Math.round(this.player.maxHp * 0.65));
    this.player.shield = this.player.maxShield;
    this.player.invulnerableUntil = now + 2200;

    // Radial EMP blast clears enemy bullets and blasts nearby enemies back
    for (const child of this.enemyBullets.getChildren()) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (bullet.active) {
        bullet.disableBody(true, true);
      }
    }

    synthAudio.playExplosion();
    this.cameras.main.shake(260, 0.015);
    this.spawnNovaVfx(this.player.x, this.player.y);

    const empDamage = 90 + this.waveDirector.wave * 15;
    const radiusSq = NOVA_RADIUS * NOVA_RADIUS;
    for (const enemy of this.getActiveEnemies()) {
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) {
        continue;
      }
      const dist = Math.sqrt(distSq) || 1;
      const push = 520;
      this.damageEnemy(
        enemy,
        empDamage,
        false,
        (dx / dist) * push,
        (dy / dist) * push
      );
    }

    this.emitHudUpdate(now, true);
  }

  private handleDoubleShards(): void {
    if (!this.isGameOver || this.doubleShardsUsed || this.shards <= 0) {
      return;
    }
    this.doubleShardsUsed = true;
    const bonus = this.shards;
    const mult = saveStore.getState().entitlements.coin2x ? 2 : 1;
    saveStore.addShards(bonus * mult);
    this.shards += bonus;
    this.flushedShards = this.shards;
    this.emitHudUpdate(this.time.now, true);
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

  private handleCollectPickup(pickup: PickupSprite, time: number): void {
    if (!pickup.active || !this.player.active || this.isGameOver) {
      return;
    }

    const kind = pickup.pickupKind;
    const value = pickup.pickupValue || 1;
    pickup.disableBody(true, true);

    if (time - this.lastPickupAt <= 900) {
      this.pickupCombo = Math.min(14, this.pickupCombo + 1);
    } else {
      this.pickupCombo = 0;
    }
    this.lastPickupAt = time;
    synthAudio.playPickup(this.pickupCombo);

    if (kind === 'shard') {
      this.shards += value;
    } else {
      this.xp += value;
      this.checkPendingLevelUp();
    }

    this.emitHudUpdate(time, true);
  }

  private checkPendingLevelUp(): void {
    if (this.isLevelUpPending || this.isGameOver) {
      return;
    }
    const needed = xpForNextLevel(this.level);
    if (this.xp < needed) {
      return;
    }
    this.xp -= needed;
    this.level += 1;
    this.isLevelUpPending = true;
    this.rerollUsedThisDraft = false;
    this.emitLevelUp();
  }

  private getWeaponLevelsRecord(): Partial<Record<WeaponId, number>> {
    const record: Partial<Record<WeaponId, number>> = {};
    for (const [id, lvl] of this.weaponSystem.weapons.entries()) {
      record[id] = lvl;
    }
    return record;
  }

  private emitLevelUp(): void {
    const choices = rollDraftChoices(
      this.getWeaponLevelsRecord(),
      this.passiveLevels,
      3
    );
    const rerollCost = this.rerollUsedThisDraft ? 3 : 0;
    this.events.emit('hud:levelup', {
      level: this.level,
      choices,
      rerollCost,
      shards: this.shards,
    });
  }

  private handleRerollDraft(): void {
    if (!this.isLevelUpPending || this.isGameOver) {
      return;
    }
    const cost = this.rerollUsedThisDraft ? 3 : 0;
    if (this.shards < cost) {
      return;
    }
    this.shards -= cost;
    this.rerollUsedThisDraft = true;
    this.emitHudUpdate(this.time.now, true);
    this.emitLevelUp();
  }

  private handlePickDraft(option: DraftOption): void {
    if (option.kind === 'weapon' && option.weaponId) {
      this.weaponSystem.upgradeWeapon(option.weaponId);
    } else if (option.kind === 'passive' && option.passiveKey) {
      const key = option.passiveKey;
      this.passiveLevels[key] = (this.passiveLevels[key] ?? 0) + 1;
      switch (key) {
        case 'maxHp':
          this.player.maxHp += 25;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
          break;
        case 'moveSpeed':
          this.baseMoveSpeed = Math.round(this.baseMoveSpeed * 1.12);
          break;
        case 'crit':
          this.weaponSystem.critChance = Math.min(
            0.85,
            this.weaponSystem.critChance + 0.08
          );
          break;
        case 'magnet':
          this.magnetRadius = Math.round(this.magnetRadius * 1.35);
          break;
        case 'damage':
          this.weaponSystem.damageMult *= 1.15;
          break;
      }
    }

    this.isLevelUpPending = false;
    this.emitHudUpdate(this.time.now, true);
  }

  private handleNova(): void {
    if (this.isGameOver || !this.player.active || this.isLevelUpPending) {
      return;
    }
    const now = this.time.now;
    if (now - this.lastNovaAt < NOVA_COOLDOWN_MS) {
      return;
    }

    this.lastNovaAt = now;
    this.novaHyperUntil = now + NOVA_HYPER_FIRE_MS;

    synthAudio.playExplosion();
    this.cameras.main.shake(220, 0.012);
    this.spawnNovaVfx(this.player.x, this.player.y);

    const empDamage = 60 + this.waveDirector.wave * 12;
    const radiusSq = NOVA_RADIUS * NOVA_RADIUS;

    for (const enemy of this.getActiveEnemies()) {
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > radiusSq) {
        continue;
      }
      const dist = Math.sqrt(distSq) || 1;
      const push = 420;
      this.damageEnemy(
        enemy,
        empDamage,
        false,
        (dx / dist) * push,
        (dy / dist) * push
      );
    }

    this.emitHudUpdate(now, true);
  }

  private spawnNovaVfx(x: number, y: number): void {
    const outerRing = this.add
      .circle(x, y, 22, 0xb537f2, 0.22)
      .setStrokeStyle(4, 0x00f0ff, 1)
      .setDepth(16)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.tweens.add({
      targets: outerRing,
      scale: NOVA_RADIUS / 22,
      alpha: 0,
      duration: 380,
      ease: 'Quad.easeOut',
      onComplete: () => outerRing.destroy(),
    });

    this.spawnHitSparks(x, y, 0x00f0ff, 14);
  }

  private updateBoostAura(time: number, isBoosted: boolean): void {
    const g = this.boostAuraGraphics;
    if (!g) {
      return;
    }
    g.clear();
    if (!isBoosted || !this.player.active) {
      return;
    }
    const pulse = 0.55 + Math.sin(time * 0.02) * 0.25;
    g.lineStyle(3, 0x00f0ff, pulse);
    g.strokeCircle(this.player.x, this.player.y, 26);
    g.lineStyle(1.5, 0x00e676, pulse * 0.85);
    g.strokeCircle(this.player.x, this.player.y, 32);
  }

  private emitHudUpdate(time: number, force = false): void {
    if (!force && time < this.nextHudEmitAt) {
      return;
    }
    this.nextHudEmitAt = time + HUD_EMIT_INTERVAL_MS;

    const neededXp = xpForNextLevel(this.level);
    const novaCooldownRatio = Phaser.Math.Clamp(
      (time - this.lastNovaAt) / NOVA_COOLDOWN_MS,
      0,
      1
    );

    const payload: HudUpdatePayload = {
      wave: this.waveDirector.wave,
      isBossWave: this.waveDirector.isBossWave,
      level: this.level,
      xpRatio: neededXp > 0 ? Phaser.Math.Clamp(this.xp / neededXp, 0, 1) : 0,
      shards: this.shards,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      shield: this.player.shield,
      maxShield: this.player.maxShield,
      novaCooldownRatio,
      novaActive: time < this.novaHyperUntil,
    };

    this.events.emit('hud:update', payload);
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

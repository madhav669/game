import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import type { DraftOption } from '../entities/ArenaProps';
import { adService } from '../services/AdService';
import { saveStore } from '../state/SaveStore';

export interface HudUpdatePayload {
  wave: number;
  isBossWave: boolean;
  level: number;
  xpRatio: number;
  shards: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  novaCooldownRatio: number;
  novaActive?: boolean;
}

export interface HudLevelUpPayload {
  level: number;
  choices: DraftOption[];
  rerollCost?: number;
  shards?: number;
}

export interface HudGameOverPayload {
  wave: number;
  kills: number;
  shards: number;
  reviveAvailable: boolean;
  doubleShardsUsed?: boolean;
}

interface ActionButton {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  width: number;
  height: number;
  color: number;
}

const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const XP_BAR_HEIGHT = 6;
const NOVA_RADIUS = 32;

/**
 * Overlay HUD scene providing responsive status bars, NOVA skill trigger,
 * mute/pause controls, Pause modal, and 1-of-3 Level-Up Draft modal.
 */
export class HUDScene extends Phaser.Scene {
  private arenaScene?: Phaser.Scene;

  private xpBarGraphics!: Phaser.GameObjects.Graphics;
  private topLeftGraphics!: Phaser.GameObjects.Graphics;
  private waveText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private shardsText!: Phaser.GameObjects.Text;
  private hpValueText!: Phaser.GameObjects.Text;
  private shieldValueText!: Phaser.GameObjects.Text;

  private muteBtn!: ActionButton;
  private pauseBtn!: ActionButton;

  private novaGraphics!: Phaser.GameObjects.Graphics;
  private novaIconText!: Phaser.GameObjects.Text;
  private novaLabelText!: Phaser.GameObjects.Text;
  private novaHitZone!: Phaser.GameObjects.Zone;
  private novaCenterX = 0;
  private novaCenterY = 0;

  private modalBackdrop!: Phaser.GameObjects.Rectangle;
  private draftContainer?: Phaser.GameObjects.Container;
  private pauseContainer?: Phaser.GameObjects.Container;
  private pauseMuteBtn?: ActionButton;
  private gameOverContainer?: Phaser.GameObjects.Container;
  private bossBannerContainer?: Phaser.GameObjects.Container;

  private latestState: HudUpdatePayload = {
    wave: 1,
    isBossWave: false,
    level: 1,
    xpRatio: 0,
    shards: 0,
    hp: 100,
    maxHp: 100,
    shield: 40,
    maxShield: 40,
    novaCooldownRatio: 1,
    novaActive: false,
  };

  private activeDraft: HudLevelUpPayload | null = null;
  private activeGameOver: HudGameOverPayload | null = null;
  private isPausedModalOpen = false;
  private isAdPending = false;
  private escKeyHandler?: (event: KeyboardEvent) => void;
  private novaKeyHandler?: (event: KeyboardEvent) => void;
  private shortcutKeyHandler?: (event: KeyboardEvent) => void;

  constructor() {
    super({ key: 'HUDScene' });
  }

  create(): void {
    this.activeDraft = null;
    this.activeGameOver = null;
    this.isPausedModalOpen = false;
    this.isAdPending = false;
    this.arenaScene = this.scene.get('ArenaScene');

    this.createXpBar();
    this.createTopLeftStats();
    this.createTopRightControls();
    this.createNovaButton();
    this.createModalBackdrop();

    this.layoutAll(this.scale.width, this.scale.height);
    this.renderHudState();
    this.showControlsOnboardingHint();

    this.bindEvents();
  }

  private bindEvents(): void {
    const arenaEvents = this.arenaScene?.events;
    arenaEvents?.on('hud:update', this.handleHudUpdate, this);
    arenaEvents?.on('hud:levelup', this.handleHudLevelUp, this);
    arenaEvents?.on('hud:pause', this.handleHudPause, this);
    arenaEvents?.on('hud:bossAlert', this.handleBossAlert, this);
    arenaEvents?.on('hud:gameover', this.handleHudGameOver, this);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.escKeyHandler = (event: KeyboardEvent) => {
        if (event.repeat || this.activeDraft || this.activeGameOver) {
          return;
        }
        if (this.isPausedModalOpen) {
          this.closePauseModal();
        } else {
          this.openPauseModal();
        }
      };
      this.novaKeyHandler = (event: KeyboardEvent) => {
        if (
          event.repeat ||
          this.activeDraft ||
          this.activeGameOver ||
          this.isPausedModalOpen
        ) {
          return;
        }
        this.triggerNova();
      };
      keyboard.on('keydown-ESC', this.escKeyHandler);
      keyboard.on('keydown-P', this.escKeyHandler);
      keyboard.on('keydown-Q', this.novaKeyHandler);
      keyboard.on('keydown-E', this.novaKeyHandler);

      this.shortcutKeyHandler = (event: KeyboardEvent) => {
        if (event.repeat) {
          return;
        }
        const key = event.key.toLowerCase();
        if (key === 'm') {
          this.toggleMute();
          return;
        }
        if (this.activeDraft) {
          if (key === '1' || key === '2' || key === '3') {
            const idx = Number(key) - 1;
            const choice = this.activeDraft.choices[idx];
            if (choice) {
              this.selectDraftOption(choice);
            }
          } else if (key === 'r') {
            const cost = this.activeDraft.rerollCost ?? 0;
            const shards = this.activeDraft.shards ?? this.latestState.shards;
            if (shards >= cost) {
              this.arenaScene?.events.emit('arena:rerollDraft');
            }
          }
          return;
        }
        if (this.activeGameOver) {
          if (key === 'enter' || key === 'r') {
            this.restartRunFromModal();
          } else if (key === 'h' || key === 'escape') {
            this.returnToHangarFromModal();
          }
        }
      };
      keyboard.on('keydown', this.shortcutKeyHandler);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  private cleanup(): void {
    const arenaEvents = this.arenaScene?.events;
    arenaEvents?.off('hud:update', this.handleHudUpdate, this);
    arenaEvents?.off('hud:levelup', this.handleHudLevelUp, this);
    arenaEvents?.off('hud:pause', this.handleHudPause, this);
    arenaEvents?.off('hud:bossAlert', this.handleBossAlert, this);
    arenaEvents?.off('hud:gameover', this.handleHudGameOver, this);

    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);

    if (this.escKeyHandler) {
      this.input.keyboard?.off('keydown-ESC', this.escKeyHandler);
      this.input.keyboard?.off('keydown-P', this.escKeyHandler);
      this.escKeyHandler = undefined;
    }
    if (this.novaKeyHandler) {
      this.input.keyboard?.off('keydown-Q', this.novaKeyHandler);
      this.input.keyboard?.off('keydown-E', this.novaKeyHandler);
      this.novaKeyHandler = undefined;
    }
    if (this.shortcutKeyHandler) {
      this.input.keyboard?.off('keydown', this.shortcutKeyHandler);
      this.shortcutKeyHandler = undefined;
    }

    this.destroyDraftModal();
    this.destroyPauseModal();
    this.destroyGameOverModal();
    this.destroyBossBanner();
  }

  private createXpBar(): void {
    this.xpBarGraphics = this.add.graphics().setDepth(200);
  }

  private createTopLeftStats(): void {
    this.topLeftGraphics = this.add.graphics().setDepth(190);

    this.waveText = this.add
      .text(14, 14, 'WAVE 1', {
        fontFamily: FONT_MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#E8FCFF',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setDepth(195);

    this.levelText = this.add
      .text(110, 14, 'LVL 1', {
        fontFamily: FONT_MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#00F0FF',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setDepth(195);

    this.shardsText = this.add
      .text(184, 14, '◆ 0', {
        fontFamily: FONT_MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#FFB800',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setDepth(195);

    this.hpValueText = this.add
      .text(14, 38, 'HP 100/100', {
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#FFFFFF',
        stroke: '#07090F',
        strokeThickness: 3,
      })
      .setDepth(195);

    this.shieldValueText = this.add
      .text(14, 57, 'SHD 40/40', {
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#BCEEFF',
        stroke: '#07090F',
        strokeThickness: 3,
      })
      .setDepth(195);
  }

  private createTopRightControls(): void {
    this.muteBtn = this.createActionButton(
      0,
      0,
      40,
      36,
      this.getMuteIcon(),
      0x00f0ff,
      () => this.toggleMute(),
      195,
      '18px'
    );

    this.pauseBtn = this.createActionButton(
      0,
      0,
      40,
      36,
      '⏸',
      0xff2a6d,
      () => {
        if (this.activeDraft || this.activeGameOver) {
          return;
        }
        if (this.isPausedModalOpen) {
          this.closePauseModal();
        } else {
          this.openPauseModal();
        }
      },
      195,
      '18px'
    );
  }

  private createNovaButton(): void {
    this.novaGraphics = this.add.graphics().setDepth(195);

    this.novaIconText = this.add
      .text(0, 0, '⚡', {
        fontFamily: FONT_MONO,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#FFFFFF',
      })
      .setOrigin(0.5)
      .setDepth(196);

    this.novaLabelText = this.add
      .text(0, 0, 'NOVA', {
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#E8FCFF',
      })
      .setOrigin(0.5)
      .setDepth(196);

    this.novaHitZone = this.add
      .zone(0, 0, NOVA_RADIUS * 2 + 12, NOVA_RADIUS * 2 + 12)
      .setDepth(197)
      .setInteractive({ useHandCursor: true });

    this.novaHitZone.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.triggerNova();
    });
  }

  private createModalBackdrop(): void {
    this.modalBackdrop = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x04060c, 0.78)
      .setOrigin(0, 0)
      .setDepth(240)
      .setVisible(false)
      .setInteractive();
  }

  private createActionButton(
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    color: number,
    onClick: () => void,
    depth = 250,
    fontSize = '14px'
  ): ActionButton {
    const container = this.add.container(x, y).setDepth(depth);
    const bg = this.add.graphics();
    const label = this.add
      .text(0, 0, text, {
        fontFamily: FONT_MONO,
        fontSize,
        fontStyle: 'bold',
        color: '#E8FCFF',
      })
      .setOrigin(0.5);

    container.add([bg, label]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const btn: ActionButton = { container, bg, label, width, height, color };
    this.drawActionButton(btn, false);

    container.on(Phaser.Input.Events.POINTER_OVER, () => {
      this.drawActionButton(btn, true);
    });
    container.on(Phaser.Input.Events.POINTER_OUT, () => {
      this.drawActionButton(btn, false);
    });
    container.on(Phaser.Input.Events.POINTER_DOWN, () => {
      synthAudio.unlock();
      onClick();
    });

    return btn;
  }

  private drawActionButton(btn: ActionButton, hovered: boolean): void {
    const hw = btn.width * 0.5;
    const hh = btn.height * 0.5;
    btn.bg.clear();
    btn.bg.fillStyle(hovered ? 0x132742 : 0x091322, 0.92);
    btn.bg.fillRoundedRect(-hw, -hh, btn.width, btn.height, 8);
    btn.bg.lineStyle(hovered ? 2.5 : 1.5, btn.color, hovered ? 1 : 0.8);
    btn.bg.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 8);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layoutAll(gameSize.width, gameSize.height);
    this.renderHudState();

    if (this.activeGameOver) {
      this.rebuildGameOverModal();
    } else if (this.activeDraft) {
      this.rebuildDraftModal();
    } else if (this.isPausedModalOpen) {
      this.rebuildPauseModal();
    }
    if (this.bossBannerContainer) {
      this.bossBannerContainer.setPosition(gameSize.width * 0.5, 92);
    }
  }

  private layoutAll(width: number, height: number): void {
    const padding = 14;
    this.pauseBtn.container.setPosition(width - padding - 20, 32);
    this.muteBtn.container.setPosition(width - padding - 20 - 48, 32);

    // Position NOVA cleanly above VirtualControls bottom-right DASH button
    const dashPadding = Math.max(24, Math.min(width, height) * 0.05);
    const dashRadius = 38;
    const dashCenterX = width - dashRadius - dashPadding;
    const dashCenterY = height - dashRadius - dashPadding;

    this.novaCenterX = dashCenterX;
    this.novaCenterY = dashCenterY - dashRadius - 20 - NOVA_RADIUS;

    this.novaIconText.setPosition(this.novaCenterX, this.novaCenterY - 8);
    this.novaLabelText.setPosition(this.novaCenterX, this.novaCenterY + 11);
    this.novaHitZone.setPosition(this.novaCenterX, this.novaCenterY);

    this.modalBackdrop.setSize(width, height);
  }

  private handleHudUpdate(payload: HudUpdatePayload): void {
    this.latestState = payload;
    this.renderHudState();
  }

  private handleHudLevelUp(payload: HudLevelUpPayload): void {
    if (this.isPausedModalOpen) {
      this.destroyPauseModal();
      this.isPausedModalOpen = false;
    }

    const isFreshLevelUp = !this.activeDraft || this.activeDraft.level !== payload.level;
    this.activeDraft = payload;

    if (isFreshLevelUp) {
      synthAudio.playLevelUp();
    }

    this.pauseArena();
    this.rebuildDraftModal();
  }

  private handleHudPause(): void {
    if (this.activeDraft || this.activeGameOver || this.isPausedModalOpen) {
      return;
    }
    this.openPauseModal();
  }

  private handleBossAlert(): void {
    this.destroyBossBanner();

    const w = this.scale.width;
    const bannerW = Math.min(380, w - 32);
    const container = this.add.container(w * 0.5, 92).setDepth(230);
    this.bossBannerContainer = container;

    const bg = this.add.graphics();
    bg.fillStyle(0x280412, 0.92);
    bg.fillRoundedRect(-bannerW * 0.5, -20, bannerW, 40, 8);
    bg.lineStyle(2, 0xff2a6d, 1);
    bg.strokeRoundedRect(-bannerW * 0.5, -20, bannerW, 40, 8);

    const text = this.add
      .text(0, 0, '⚠ SECTOR BOSS INCOMING', {
        fontFamily: FONT_MONO,
        fontSize: w < 440 ? '14px' : '17px',
        fontStyle: 'bold',
        color: '#FFB800',
        stroke: '#07090F',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    container.add([bg, text]);

    this.tweens.add({
      targets: container,
      alpha: 0.25,
      duration: 210,
      yoyo: true,
      repeat: 6,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!container.scene) {
          return;
        }
        this.tweens.add({
          targets: container,
          alpha: 0,
          duration: 300,
          onComplete: () => this.destroyBossBanner(),
        });
      },
    });
  }

  private destroyBossBanner(): void {
    if (this.bossBannerContainer) {
      this.bossBannerContainer.destroy(true);
      this.bossBannerContainer = undefined;
    }
  }

  private handleHudGameOver(payload: HudGameOverPayload): void {
    if (this.activeDraft) {
      this.activeDraft = null;
      this.destroyDraftModal();
    }
    if (this.isPausedModalOpen) {
      this.isPausedModalOpen = false;
      this.destroyPauseModal();
    }

    this.activeGameOver = {
      wave: payload.wave,
      kills: payload.kills,
      shards: payload.shards,
      reviveAvailable: payload.reviveAvailable,
      doubleShardsUsed: Boolean(payload.doubleShardsUsed),
    };
    this.rebuildGameOverModal();
  }

  private renderHudState(): void {
    const w = this.scale.width;
    const s = this.latestState;

    // 1. Full-width glowing cyan XP Bar at top
    const xpRatio = Phaser.Math.Clamp(s.xpRatio, 0, 1);
    this.xpBarGraphics.clear();
    this.xpBarGraphics.fillStyle(0x091624, 0.95);
    this.xpBarGraphics.fillRect(0, 0, w, XP_BAR_HEIGHT);
    if (xpRatio > 0) {
      const fillW = Math.max(4, w * xpRatio);
      this.xpBarGraphics.fillStyle(0x00f0ff, 0.3);
      this.xpBarGraphics.fillRect(0, 0, fillW, XP_BAR_HEIGHT + 3);
      this.xpBarGraphics.fillStyle(0x00f0ff, 1);
      this.xpBarGraphics.fillRect(0, 0, fillW, XP_BAR_HEIGHT);
      this.xpBarGraphics.fillStyle(0xffffff, 0.9);
      this.xpBarGraphics.fillRect(Math.max(0, fillW - 4), 0, 4, XP_BAR_HEIGHT);
    }

    // 2. Top-left counters & HP/Shield bars
    const bossTag = s.isBossWave ? ' [BOSS]' : '';
    this.waveText.setText(`WAVE ${s.wave}${bossTag}`);
    this.waveText.setColor(s.isBossWave ? '#FF2A6D' : '#E8FCFF');

    const waveRight = this.waveText.x + this.waveText.width + 14;
    this.levelText.setPosition(waveRight, 14);
    this.levelText.setText(`LVL ${s.level}`);

    const levelRight = this.levelText.x + this.levelText.width + 14;
    this.shardsText.setPosition(levelRight, 14);
    this.shardsText.setText(`◆ ${s.shards}`);

    const barX = 14;
    const barW = Math.min(200, Math.max(136, w * 0.24));
    const hpRatio = s.maxHp > 0 ? Phaser.Math.Clamp(s.hp / s.maxHp, 0, 1) : 0;
    const shieldRatio =
      s.maxShield > 0 ? Phaser.Math.Clamp(s.shield / s.maxShield, 0, 1) : 0;

    this.topLeftGraphics.clear();

    // HP Bar
    this.topLeftGraphics.fillStyle(0x09111d, 0.88);
    this.topLeftGraphics.fillRoundedRect(barX, 37, barW, 14, 4);
    if (hpRatio > 0) {
      this.topLeftGraphics.fillStyle(0xff2a6d, 0.95);
      this.topLeftGraphics.fillRoundedRect(
        barX + 1,
        38,
        Math.max(4, (barW - 2) * hpRatio),
        12,
        3
      );
    }
    this.topLeftGraphics.lineStyle(1, 0xff2a6d, 0.65);
    this.topLeftGraphics.strokeRoundedRect(barX, 37, barW, 14, 4);

    // Shield Bar
    this.topLeftGraphics.fillStyle(0x09111d, 0.88);
    this.topLeftGraphics.fillRoundedRect(barX, 55, barW, 11, 3);
    if (shieldRatio > 0) {
      this.topLeftGraphics.fillStyle(0x00f0ff, 0.95);
      this.topLeftGraphics.fillRoundedRect(
        barX + 1,
        56,
        Math.max(4, (barW - 2) * shieldRatio),
        9,
        2
      );
    }
    this.topLeftGraphics.lineStyle(1, 0x00f0ff, 0.6);
    this.topLeftGraphics.strokeRoundedRect(barX, 55, barW, 11, 3);

    this.hpValueText.setPosition(barX + 6, 37);
    this.hpValueText.setText(`HP ${Math.ceil(s.hp)}/${Math.ceil(s.maxHp)}`);

    this.shieldValueText.setPosition(barX + 6, 54);
    this.shieldValueText.setText(
      `SHD ${Math.ceil(s.shield)}/${Math.ceil(s.maxShield)}`
    );

    // 3. NOVA button radial / alpha cooldown indicator
    this.drawNovaButton(s.novaCooldownRatio, Boolean(s.novaActive));
  }

  private drawNovaButton(cooldownRatio: number, isActive: boolean): void {
    const g = this.novaGraphics;
    const x = this.novaCenterX;
    const y = this.novaCenterY;
    const r = NOVA_RADIUS;
    const ratio = Phaser.Math.Clamp(cooldownRatio, 0, 1);
    const ready = ratio >= 1;

    g.clear();

    const fillColor = isActive ? 0x3b124d : ready ? 0x1e0f38 : 0x0b121e;
    const fillAlpha = isActive || ready ? 0.9 : 0.72;
    g.fillStyle(fillColor, fillAlpha);
    g.fillCircle(x, y, r);

    g.lineStyle(2.5, 0x2a1d47, 0.9);
    g.strokeCircle(x, y, r);

    if (ratio > 0) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * ratio;
      const arcColor = isActive ? 0xffb800 : ready ? 0xb537f2 : 0x6b4ca8;
      g.lineStyle(ready ? 3.5 : 3, arcColor, ready ? 1 : 0.85);
      g.beginPath();
      g.arc(x, y, r, startAngle, endAngle, false);
      g.strokePath();
    }

    if (ready || isActive) {
      g.lineStyle(1.5, isActive ? 0xffb800 : 0x00f0ff, 0.7);
      g.strokeCircle(x, y, r - 5);
    }

    const alpha = isActive || ready ? 1 : 0.55;
    this.novaIconText.setAlpha(alpha);
    this.novaLabelText.setAlpha(alpha);
    this.novaLabelText.setText(isActive ? 'HYPER' : 'NOVA');
    this.novaLabelText.setColor(isActive ? '#FFB800' : ready ? '#FFFFFF' : '#9B8FB8');
  }

  private triggerNova(): void {
    if (this.activeDraft || this.activeGameOver || this.isPausedModalOpen) {
      return;
    }
    synthAudio.unlock();
    this.arenaScene?.events.emit('hud:nova');
  }

  private toggleMute(): void {
    const nextMuted = !synthAudio.isMuted();
    synthAudio.setMuted(nextMuted);
    saveStore.setMuted(nextMuted);
    this.muteBtn.label.setText(this.getMuteIcon());
    if (this.pauseMuteBtn) {
      this.pauseMuteBtn.label.setText(this.getPauseMuteLabel());
    }
  }

  private getMuteIcon(): string {
    return synthAudio.isMuted() ? '🔇' : '🔊';
  }

  private getPauseMuteLabel(): string {
    return synthAudio.isMuted() ? '🔇  UNMUTE AUDIO' : '🔊  MUTE AUDIO';
  }

  private pauseArena(): void {
    if (this.arenaScene && !this.scene.isPaused('ArenaScene')) {
      this.scene.pause('ArenaScene');
    }
  }

  private resumeArena(): void {
    if (this.arenaScene && this.scene.isPaused('ArenaScene')) {
      this.scene.resume('ArenaScene');
    }
  }

  private rebuildDraftModal(): void {
    this.destroyDraftModal();
    if (!this.activeDraft) {
      return;
    }

    const w = this.scale.width;
    const h = this.scale.height;
    const draft = this.activeDraft;

    this.modalBackdrop.setVisible(true);
    const root = this.add.container(0, 0).setDepth(260);
    this.draftContainer = root;

    const compact = w < 680;
    const headerY = compact ? 38 : Math.max(52, h * 0.14);

    const header = this.add
      .text(w * 0.5, headerY, `LEVEL ${draft.level} // SYSTEM UPGRADE`, {
        fontFamily: FONT_MONO,
        fontSize: compact ? '18px' : '24px',
        fontStyle: 'bold',
        color: '#00F0FF',
        stroke: '#07090F',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const subHeader = this.add
      .text(w * 0.5, headerY + (compact ? 22 : 28), 'SELECT 1 MODULE TO INSTALL', {
        fontFamily: FONT_MONO,
        fontSize: '12px',
        color: '#9CC7D8',
      })
      .setOrigin(0.5);

    root.add([header, subHeader]);

    const cards = draft.choices.slice(0, 3);
    const gap = compact ? 12 : 18;
    const cardW = compact
      ? Math.min(350, w - 36)
      : Math.min(220, (w - 84 - gap * 2) / 3);
    const cardH = compact ? Math.min(112, (h - 210) / 3) : 228;

    cards.forEach((choice, idx) => {
      const cx = compact
        ? w * 0.5
        : w * 0.5 + (idx - (cards.length - 1) * 0.5) * (cardW + gap);
      const cy = compact
        ? headerY + 56 + cardH * 0.5 + idx * (cardH + gap)
        : h * 0.5 + 8;

      const card = this.createDraftCard(cx, cy, cardW, cardH, choice, compact, idx);
      root.add(card);
    });

    const rerollCost = draft.rerollCost ?? 0;
    const currentShards = draft.shards ?? this.latestState.shards;
    const canAfford = currentShards >= rerollCost;
    const rerollBase = rerollCost > 0 ? `🎲 REROLL (${rerollCost}◆)` : '🎲 REROLL (FREE)';
    const rerollLabel = compact ? rerollBase : `${rerollBase}  [R]`;
    const rerollY = compact
      ? Math.min(h - 36, headerY + 56 + cards.length * (cardH + gap) + 18)
      : Math.min(h - 48, h * 0.5 + cardH * 0.5 + 48);

    const rerollBtn = this.createActionButton(
      w * 0.5,
      rerollY,
      240,
      40,
      rerollLabel,
      canAfford ? 0xffb800 : 0x455a64,
      () => {
        if (!canAfford) {
          return;
        }
        this.arenaScene?.events.emit('arena:rerollDraft');
      },
      265,
      '14px'
    );
    if (!canAfford) {
      rerollBtn.container.setAlpha(0.55);
    }
    root.add(rerollBtn.container);
  }

  private createDraftCard(
    x: number,
    y: number,
    width: number,
    height: number,
    option: DraftOption,
    compact: boolean,
    index = 0
  ): Phaser.GameObjects.Container {
    const parsedColor = Number.parseInt(option.color.replace('#', ''), 16);
    const accent = Number.isNaN(parsedColor) ? 0x00f0ff : parsedColor;
    const card = this.add.container(x, y);
    const bg = this.add.graphics();
    const hw = width * 0.5;
    const hh = height * 0.5;

    const drawCard = (hovered: boolean): void => {
      bg.clear();
      bg.fillStyle(hovered ? 0x102138 : 0x091322, 0.96);
      bg.fillRoundedRect(-hw, -hh, width, height, 10);
      bg.lineStyle(hovered ? 3 : 2, accent, hovered ? 1 : 0.85);
      bg.strokeRoundedRect(-hw, -hh, width, height, 10);
      bg.fillStyle(accent, 0.16);
      bg.fillRoundedRect(-hw + 2, -hh + 2, width - 4, compact ? 24 : 32, {
        tl: 8,
        tr: 8,
        bl: 0,
        br: 0,
      });
    };
    drawCard(false);

    const badgeLabel = compact
      ? option.badge.toUpperCase()
      : `[${index + 1}]  ${option.badge.toUpperCase()}`;
    const badge = this.add
      .text(0, -hh + (compact ? 13 : 17), badgeLabel, {
        fontFamily: FONT_MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: option.color,
      })
      .setOrigin(0.5);

    const iconG = this.drawDraftOptionIcon(
      option.id,
      accent,
      compact ? -hw + 28 : 0,
      compact ? 6 : -hh + 60
    );

    const title = this.add
      .text(compact ? 14 : 0, compact ? -14 : -hh + 94, option.title, {
        fontFamily: FONT_MONO,
        fontSize: compact ? '14px' : '16px',
        fontStyle: 'bold',
        color: '#FFFFFF',
        align: 'center',
        wordWrap: { width: compact ? width - 72 : width - 22 },
      })
      .setOrigin(0.5);

    const desc = this.add
      .text(compact ? 14 : 0, compact ? 18 : 34, option.subtitle, {
        fontFamily: FONT_MONO,
        fontSize: compact ? '11px' : '12px',
        color: '#B8D8E6',
        align: 'center',
        wordWrap: { width: compact ? width - 72 : width - 24 },
      })
      .setOrigin(0.5);

    card.add([bg, badge, iconG, title, desc]);
    card.setSize(width, height);
    card.setInteractive({ useHandCursor: true });

    card.on(Phaser.Input.Events.POINTER_OVER, () => drawCard(true));
    card.on(Phaser.Input.Events.POINTER_OUT, () => drawCard(false));
    card.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.selectDraftOption(option);
    });

    return card;
  }

  private selectDraftOption(option: DraftOption): void {
    this.activeDraft = null;
    this.destroyDraftModal();
    this.modalBackdrop.setVisible(false);
    this.arenaScene?.events.emit('arena:pickDraft', option);
    this.resumeArena();
  }

  private destroyDraftModal(): void {
    if (this.draftContainer) {
      this.draftContainer.destroy(true);
      this.draftContainer = undefined;
    }
  }

  private openPauseModal(): void {
    this.isPausedModalOpen = true;
    this.pauseArena();
    this.rebuildPauseModal();
  }

  private closePauseModal(): void {
    this.isPausedModalOpen = false;
    this.destroyPauseModal();
    this.modalBackdrop.setVisible(false);
    this.resumeArena();
  }

  private rebuildPauseModal(): void {
    this.destroyPauseModal();
    const w = this.scale.width;
    const h = this.scale.height;

    this.modalBackdrop.setVisible(true);
    const root = this.add.container(w * 0.5, h * 0.5).setDepth(260);
    this.pauseContainer = root;

    const panelW = Math.min(320, w - 40);
    const panelH = 264;
    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x091322, 0.96);
    panelBg.fillRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);
    panelBg.lineStyle(2, 0x00f0ff, 0.9);
    panelBg.strokeRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);

    const title = this.add
      .text(0, -96, 'SYSTEM PAUSED', {
        fontFamily: FONT_MONO,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#00F0FF',
      })
      .setOrigin(0.5);

    const btnW = panelW - 48;
    const resumeBtn = this.createActionButton(
      0,
      -34,
      btnW,
      44,
      '▶  RESUME',
      0x00e676,
      () => this.closePauseModal(),
      265,
      '15px'
    );

    const muteBtn = this.createActionButton(
      0,
      24,
      btnW,
      44,
      this.getPauseMuteLabel(),
      0x00f0ff,
      () => this.toggleMute(),
      265,
      '14px'
    );
    this.pauseMuteBtn = muteBtn;

    const restartBtn = this.createActionButton(
      0,
      82,
      btnW,
      44,
      '↻  RESTART RUN',
      0xff2a6d,
      () => {
        this.isPausedModalOpen = false;
        this.destroyPauseModal();
        this.modalBackdrop.setVisible(false);
        this.scene.stop('HUDScene');
        this.scene.start('ArenaScene');
      },
      265,
      '15px'
    );

    root.add([
      panelBg,
      title,
      resumeBtn.container,
      muteBtn.container,
      restartBtn.container,
    ]);
  }

  private destroyPauseModal(): void {
    this.pauseMuteBtn = undefined;
    if (this.pauseContainer) {
      this.pauseContainer.destroy(true);
      this.pauseContainer = undefined;
    }
  }

  private rebuildGameOverModal(): void {
    this.destroyGameOverModal();
    if (!this.activeGameOver) {
      return;
    }

    const data = this.activeGameOver;
    const w = this.scale.width;
    const h = this.scale.height;

    this.modalBackdrop.setVisible(true);
    const root = this.add.container(w * 0.5, h * 0.5).setDepth(270);
    this.gameOverContainer = root;

    const panelW = Math.min(360, w - 32);
    const panelH = data.reviveAvailable ? 380 : 326;

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x09111d, 0.97);
    panelBg.fillRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);
    panelBg.lineStyle(2.5, 0xff2a6d, 0.95);
    panelBg.strokeRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);

    const title = this.add
      .text(0, -panelH * 0.5 + 32, 'GAME OVER', {
        fontFamily: FONT_MONO,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#FF2A6D',
        stroke: '#04060C',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const stats: Array<[string, string, string]> = [
      ['FINAL WAVE', `${data.wave}`, '#00F0FF'],
      ['KILLS', `${data.kills}`, '#E8FCFF'],
      ['SHARDS EARNED', `◆ ${data.shards}`, '#FFB800'],
    ];

    root.add([panelBg, title]);

    const statsTopY = -panelH * 0.5 + 78;
    stats.forEach(([label, val, color], idx) => {
      const sy = statsTopY + idx * 30;
      const left = this.add
        .text(-panelW * 0.5 + 28, sy, label, {
          fontFamily: FONT_MONO,
          fontSize: '13px',
          color: '#9CC7D8',
        })
        .setOrigin(0, 0.5);
      const right = this.add
        .text(panelW * 0.5 - 28, sy, val, {
          fontFamily: FONT_MONO,
          fontSize: '15px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(1, 0.5);
      root.add([left, right]);
    });

    const btnW = panelW - 48;
    let btnY = statsTopY + stats.length * 30 + 26;

    if (data.reviveAvailable) {
      const reviveBtn = this.createActionButton(
        0,
        btnY,
        btnW,
        44,
        '⚡ SECOND WIND',
        0x00e676,
        () => {
          if (!this.activeGameOver?.reviveAvailable) {
            return;
          }
          this.activeGameOver = null;
          this.destroyGameOverModal();
          this.modalBackdrop.setVisible(false);
          this.arenaScene?.events.emit('arena:revive');
        },
        275,
        '15px'
      );
      root.add(reviveBtn.container);
      btnY += 54;
    }

    const playAgainBtn = this.createActionButton(
      0,
      btnY,
      btnW,
      44,
      '▶ PLAY AGAIN  [ENTER]',
      0x00e676,
      () => this.restartRunFromModal(),
      275,
      '14px'
    );
    root.add(playAgainBtn.container);
    btnY += 54;

    const hangarBtn = this.createActionButton(
      0,
      btnY,
      btnW,
      44,
      '⚙ HANGAR  [H]',
      0x00f0ff,
      () => this.returnToHangarFromModal(),
      275,
      '15px'
    );
    root.add(hangarBtn.container);
  }

  private restartRunFromModal(): void {
    this.activeGameOver = null;
    this.destroyGameOverModal();
    this.modalBackdrop.setVisible(false);
    this.scene.stop('ArenaScene');
    this.scene.stop('HUDScene');
    this.scene.start('ArenaScene');
  }

  private returnToHangarFromModal(): void {
    this.activeGameOver = null;
    this.destroyGameOverModal();
    this.modalBackdrop.setVisible(false);
    this.scene.stop('ArenaScene');
    this.scene.stop('HUDScene');
    this.scene.start('TitleScene');
  }

  private destroyGameOverModal(): void {
    if (this.gameOverContainer) {
      this.gameOverContainer.destroy(true);
      this.gameOverContainer = undefined;
    }
  }

  private showControlsOnboardingHint(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const compact = w < 520;
    const hint = this.add
      .text(
        w * 0.5,
        h - (compact ? 24 : 28),
        compact
          ? 'DRAG LEFT TO STEER  •  TAP DASH / NOVA'
          : 'MOVE: WASD / ARROWS  •  DASH: SPACE  •  NOVA: Q  •  PAUSE: ESC',
        {
          fontFamily: FONT_MONO,
          fontSize: compact ? '10px' : '12px',
          fontStyle: 'bold',
          color: '#7CEEFF',
          backgroundColor: '#07111fcc',
          padding: { x: 10, y: 5 },
        }
      )
      .setOrigin(0.5)
      .setDepth(195)
      .setAlpha(0.95);

    this.tweens.add({
      targets: hint,
      alpha: 0,
      delay: 3800,
      duration: 900,
      onComplete: () => hint.destroy(),
    });
  }

  private drawDraftOptionIcon(
    id: string,
    accent: number,
    x: number,
    y: number
  ): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    g.fillStyle(accent, 0.14);
    g.fillCircle(0, 0, 15);
    g.lineStyle(1.8, accent, 0.95);
    g.strokeCircle(0, 0, 15);
    g.lineStyle(2, accent, 1);

    switch (id) {
      case 'pulse':
        g.lineBetween(-4, 6, -4, -6);
        g.lineBetween(4, 6, 4, -6);
        break;
      case 'tesla':
        g.beginPath();
        g.moveTo(2, -8);
        g.lineTo(-4, 0);
        g.lineTo(1, 0);
        g.lineTo(-2, 8);
        g.strokePath();
        break;
      case 'missile':
        g.fillStyle(accent, 0.95);
        g.fillTriangle(0, -8, -5, 6, 5, 6);
        break;
      case 'orbital':
        g.strokeCircle(0, 0, 8);
        g.fillStyle(accent, 1);
        g.fillCircle(8, 0, 2.5);
        g.fillCircle(-8, 0, 2.5);
        break;
      case 'railgun':
        g.lineBetween(-9, 0, 9, 0);
        g.lineBetween(3, -5, 9, 0);
        g.lineBetween(3, 5, 9, 0);
        break;
      case 'saw':
        g.strokeCircle(0, 0, 7);
        g.lineBetween(-9, 0, 9, 0);
        g.lineBetween(0, -9, 0, 9);
        break;
      case 'maxHp':
        g.lineBetween(-6, 0, 6, 0);
        g.lineBetween(0, -6, 0, 6);
        break;
      case 'moveSpeed':
        g.lineBetween(-7, 4, 0, -5);
        g.lineBetween(0, -5, 7, 4);
        g.lineBetween(-5, 8, 0, 2);
        g.lineBetween(0, 2, 5, 8);
        break;
      case 'crit':
        g.strokeCircle(0, 0, 6);
        g.lineBetween(-9, 0, -4, 0);
        g.lineBetween(4, 0, 9, 0);
        g.lineBetween(0, -9, 0, -4);
        g.lineBetween(0, 4, 0, 9);
        break;
      case 'magnet':
        g.beginPath();
        g.moveTo(-6, -6);
        g.lineTo(-6, 3);
        g.lineTo(0, 7);
        g.lineTo(6, 3);
        g.lineTo(6, -6);
        g.strokePath();
        break;
      default:
        g.fillStyle(accent, 0.95);
        g.fillCircle(0, 0, 5);
        break;
    }

    return g;
  }
}

import Phaser from 'phaser';
import { synthAudio } from '../audio/SynthAudio';
import {
  HANGAR_UPGRADES,
  SHIP_SKINS,
  getHangarUpgradeCost,
  getShipSkin,
} from '../config/upgrades';
import { adService } from '../services/AdService';
import { BillingService, billingService } from '../services/BillingService';
import { saveStore, type SaveData } from '../state/SaveStore';
import { TEXTURE_KEYS } from './BootScene';

type OverlayTab = 'hangar' | 'missions' | 'shop' | null;

interface NeonButton {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  width: number;
  height: number;
  color: number;
  disabled?: boolean;
}

interface OrbitDrone {
  sprite: Phaser.GameObjects.Image;
  angleOffset: number;
  radius: number;
  speed: number;
}

const FONT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const GRID_CELL_SIZE = 48;

/**
 * Title and Hangar meta-progression scene featuring an animated neon cyber-grid,
 * ship preview, Deploy launch action, and Hangar / Missions / Shop overlays.
 */
export class TitleScene extends Phaser.Scene {
  private gridGraphics!: Phaser.GameObjects.Graphics;
  private glowRingGraphics!: Phaser.GameObjects.Graphics;
  private shipPreview!: Phaser.GameObjects.Image;
  private orbitDrones: OrbitDrone[] = [];
  private gridScrollOffset = 0;

  private mainContainer!: Phaser.GameObjects.Container;
  private headerBestWaveText!: Phaser.GameObjects.Text;
  private headerShardsText!: Phaser.GameObjects.Text;
  private headerGemsText!: Phaser.GameObjects.Text;
  private muteBtn!: NeonButton;

  private overlayBackdrop!: Phaser.GameObjects.Rectangle;
  private overlayContainer?: Phaser.GameObjects.Container;
  private activeOverlay: OverlayTab = null;

  private unsubscribeSave?: () => void;

  constructor() {
    super({ key: 'TitleScene' });
  }

  create(): void {
    const state = saveStore.getState();
    synthAudio.setMuted(state.muted);
    this.activeOverlay = null;
    this.orbitDrones = [];
    this.gridScrollOffset = 0;

    this.createBackground();
    this.createShipShowcase(state);
    this.createMainUI(state);
    this.createOverlayBackdrop();

    this.layoutScene(this.scale.width, this.scale.height);
    this.syncStateUI(state);
    this.cameras.main.fadeIn(220, 7, 9, 15);

    this.unsubscribeSave = saveStore.subscribe((nextState) => {
      this.syncStateUI(nextState);
      if (this.activeOverlay) {
        this.rebuildOverlay();
      }
    });

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    this.bindKeyboardShortcuts();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.gridScrollOffset = (this.gridScrollOffset + dt * 42) % GRID_CELL_SIZE;
    this.drawScrollingGrid(this.scale.width, this.scale.height);

    if (this.shipPreview) {
      this.shipPreview.rotation += dt * 0.65;
      const cx = this.shipPreview.x;
      const cy = this.shipPreview.y;

      for (const drone of this.orbitDrones) {
        const angle = time * 0.001 * drone.speed + drone.angleOffset;
        drone.sprite.setPosition(
          cx + Math.cos(angle) * drone.radius,
          cy + Math.sin(angle) * drone.radius
        );
        drone.sprite.rotation = angle + Math.PI * 0.5;
      }
    }
  }

  private cleanup(): void {
    this.unsubscribeSave?.();
    this.unsubscribeSave = undefined;
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    if (this.keyHandler) {
      this.input.keyboard?.off('keydown', this.keyHandler);
      this.keyHandler = undefined;
    }
    this.destroyOverlay();
  }

  private keyHandler?: (event: KeyboardEvent) => void;

  private bindKeyboardShortcuts(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }
    this.keyHandler = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        if (this.activeOverlay) {
          this.closeOverlay();
        }
        return;
      }
      if (key === 'v') {
        const nextMuted = !saveStore.getState().muted;
        saveStore.setMuted(nextMuted);
        synthAudio.setMuted(nextMuted);
        return;
      }
      if (this.activeOverlay) {
        return;
      }
      if (key === 'enter' || key === ' ') {
        synthAudio.unlock();
        synthAudio.playLevelUp();
        this.scene.start('ArenaScene');
      } else if (key === 'h') {
        this.openOverlay('hangar');
      } else if (key === 'm') {
        this.openOverlay('missions');
      } else if (key === 's' || key === 'a') {
        this.openOverlay('shop');
      }
    };
    keyboard.on('keydown', this.keyHandler);
  }

  private createBackground(): void {
    this.cameras.main.setBackgroundColor('#07090F');
    this.gridGraphics = this.add.graphics().setDepth(0);
    this.glowRingGraphics = this.add.graphics().setDepth(1);
  }

  private createShipShowcase(state: SaveData): void {
    const skin = getShipSkin(state.selectedSkin);

    this.shipPreview = this.add
      .image(0, 0, TEXTURE_KEYS.player_ship)
      .setDepth(3)
      .setDisplaySize(90, 90)
      .setTint(skin.tint);

    const droneConfigs = [
      { angleOffset: 0, radius: 66, speed: 1.5, tint: 0x00f0ff },
      { angleOffset: (Math.PI * 2) / 3, radius: 66, speed: 1.5, tint: 0xb537f2 },
      { angleOffset: (Math.PI * 4) / 3, radius: 66, speed: 1.5, tint: 0x00e676 },
    ];

    for (const cfg of droneConfigs) {
      const sprite = this.add
        .image(0, 0, TEXTURE_KEYS.particle_glow)
        .setDepth(3)
        .setScale(1.25)
        .setTint(cfg.tint)
        .setBlendMode(Phaser.BlendModes.ADD);

      this.orbitDrones.push({
        sprite,
        angleOffset: cfg.angleOffset,
        radius: cfg.radius,
        speed: cfg.speed,
      });
    }
  }

  private createMainUI(state: SaveData): void {
    this.mainContainer = this.add.container(0, 0).setDepth(10);

    const titleText = this.add
      .text(0, 0, 'VECTOR DRIFT', {
        fontFamily: FONT_MONO,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#00F0FF',
        stroke: '#040812',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setName('titleText');

    const subtitleText = this.add
      .text(0, 0, 'NEON ARENA SURVIVORS', {
        fontFamily: FONT_MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#FF2A6D',
        letterSpacing: 4,
      })
      .setOrigin(0.5)
      .setName('subtitleText');

    this.headerBestWaveText = this.add
      .text(0, 0, `BEST WAVE ${state.highestWave}`, {
        fontFamily: FONT_MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#E8FCFF',
      })
      .setOrigin(0.5);

    this.headerShardsText = this.add
      .text(0, 0, `◆ ${state.shards}`, {
        fontFamily: FONT_MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#FFB800',
      })
      .setOrigin(0.5);

    this.headerGemsText = this.add
      .text(0, 0, `💎 ${state.gems}`, {
        fontFamily: FONT_MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#B537F2',
      })
      .setOrigin(0.5);

    this.muteBtn = this.createNeonButton(
      0,
      0,
      44,
      36,
      state.muted ? '🔇' : '🔊',
      0x00f0ff,
      () => {
        const nextMuted = !saveStore.getState().muted;
        saveStore.setMuted(nextMuted);
        synthAudio.setMuted(nextMuted);
      },
      '18px'
    );
    this.muteBtn.container.setName('muteBtn');

    const deployBtn = this.createNeonButton(
      0,
      0,
      240,
      58,
      '▶  DEPLOY',
      0x00e676,
      () => {
        synthAudio.unlock();
        synthAudio.playLevelUp();
        this.scene.start('ArenaScene');
      },
      '22px'
    );
    deployBtn.container.setName('deployBtn');

    this.tweens.add({
      targets: deployBtn.container,
      scale: 1.04,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const hangarBtn = this.createNeonButton(
      0,
      0,
      118,
      44,
      '⚙ HANGAR',
      0x00f0ff,
      () => this.openOverlay('hangar'),
      '13px'
    );
    hangarBtn.container.setName('hangarBtn');

    const missionsBtn = this.createNeonButton(
      0,
      0,
      126,
      44,
      '★ MISSIONS',
      0xffb800,
      () => this.openOverlay('missions'),
      '13px'
    );
    missionsBtn.container.setName('missionsBtn');

    const shopBtn = this.createNeonButton(
      0,
      0,
      106,
      44,
      '◈ SUPPLY',
      0xb537f2,
      () => this.openOverlay('shop'),
      '13px'
    );
    shopBtn.container.setName('shopBtn');

    const controlsHintText = this.add
      .text(0, 0, 'WASD + SPACE: PLAY  •  ENTER: DEPLOY  •  [H] HANGAR  [M] MISSIONS  [S] SUPPLY  [V] MUTE', {
        fontFamily: FONT_MONO,
        fontSize: '12px',
        color: '#9CC7D8',
      })
      .setOrigin(0.5)
      .setName('controlsHintText');

    this.mainContainer.add([
      titleText,
      subtitleText,
      this.headerBestWaveText,
      this.headerShardsText,
      this.headerGemsText,
      this.muteBtn.container,
      deployBtn.container,
      hangarBtn.container,
      missionsBtn.container,
      shopBtn.container,
      controlsHintText,
    ]);
  }

  private createOverlayBackdrop(): void {
    this.overlayBackdrop = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x04060c, 0.84)
      .setOrigin(0, 0)
      .setDepth(40)
      .setVisible(false)
      .setInteractive();
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layoutScene(gameSize.width, gameSize.height);
    if (this.activeOverlay) {
      this.rebuildOverlay();
    }
  }

  private layoutScene(width: number, height: number): void {
    const compact = width < 520;
    const cx = width * 0.5;

    this.overlayBackdrop.setSize(width, height);

    const titleText = this.mainContainer.getByName('titleText') as Phaser.GameObjects.Text;
    const subtitleText = this.mainContainer.getByName('subtitleText') as Phaser.GameObjects.Text;
    const deployBtn = this.mainContainer.getByName('deployBtn') as Phaser.GameObjects.Container;
    const hangarBtn = this.mainContainer.getByName('hangarBtn') as Phaser.GameObjects.Container;
    const missionsBtn = this.mainContainer.getByName('missionsBtn') as Phaser.GameObjects.Container;
    const shopBtn = this.mainContainer.getByName('shopBtn') as Phaser.GameObjects.Container;
    const controlsHintText = this.mainContainer.getByName('controlsHintText') as Phaser.GameObjects.Text;

    const topY = Math.max(46, height * 0.11);
    titleText.setFontSize(compact ? '30px' : '40px');
    titleText.setPosition(cx, topY);
    subtitleText.setPosition(cx, topY + (compact ? 28 : 34));

    const statsY = topY + (compact ? 58 : 66);
    const statSpread = compact ? Math.min(115, width * 0.28) : 145;
    this.headerBestWaveText.setPosition(cx - statSpread, statsY);
    this.headerShardsText.setPosition(cx, statsY);
    this.headerGemsText.setPosition(cx + statSpread, statsY);

    this.muteBtn.container.setPosition(width - 34, 30);

    const shipY = height * 0.44;
    this.shipPreview.setPosition(cx, shipY);
    this.drawShowcaseGlow(cx, shipY);

    const deployY = Math.min(height - 134, Math.max(shipY + 115, height * 0.67));
    deployBtn.setPosition(cx, deployY);

    const navY = Math.min(height - 58, deployY + 66);
    const gap = compact ? 8 : 14;
    const totalW = 118 + 126 + 106 + gap * 2;
    const scaleNav = totalW > width - 20 ? (width - 20) / totalW : 1;

    hangarBtn.setScale(scaleNav);
    missionsBtn.setScale(scaleNav);
    shopBtn.setScale(scaleNav);

    hangarBtn.setPosition(cx - (122 + gap) * scaleNav, navY);
    missionsBtn.setPosition(cx, navY);
    shopBtn.setPosition(cx + (116 + gap) * scaleNav, navY);

    controlsHintText.setText(
      compact
        ? 'DRAG LEFT TO STEER  •  TAP DASH / NOVA'
        : 'WASD + SPACE: PLAY  •  ENTER: DEPLOY  •  [H] HANGAR  [M] MISSIONS  [S] SUPPLY  [V] MUTE'
    );
    controlsHintText.setFontSize(compact ? '9px' : '12px');
    controlsHintText.setPosition(cx, Math.min(height - 16, navY + 36));

    this.drawScrollingGrid(width, height);
  }

  private drawScrollingGrid(width: number, height: number): void {
    const g = this.gridGraphics;
    g.clear();

    g.lineStyle(1, 0x0d243b, 0.7);
    for (let x = this.gridScrollOffset; x <= width; x += GRID_CELL_SIZE) {
      g.lineBetween(x, 0, x, height);
    }
    for (let y = this.gridScrollOffset; y <= height; y += GRID_CELL_SIZE) {
      g.lineBetween(0, y, width, y);
    }

    g.lineStyle(1.5, 0x164166, 0.45);
    const majorStep = GRID_CELL_SIZE * 4;
    const majorOffset = (this.gridScrollOffset * 0.5) % majorStep;
    for (let x = majorOffset; x <= width; x += majorStep) {
      g.lineBetween(x, 0, x, height);
    }
  }

  private drawShowcaseGlow(cx: number, cy: number): void {
    const g = this.glowRingGraphics;
    g.clear();
    g.lineStyle(1.5, 0x00f0ff, 0.25);
    g.strokeCircle(cx, cy, 66);
    g.lineStyle(1, 0xb537f2, 0.22);
    g.strokeCircle(cx, cy, 94);
    g.fillStyle(0x00f0ff, 0.06);
    g.fillCircle(cx, cy, 52);
  }

  private syncStateUI(state: SaveData): void {
    const skin = getShipSkin(state.selectedSkin);
    this.shipPreview.setTint(skin.tint);
    this.headerBestWaveText.setText(`BEST WAVE ${state.highestWave}`);
    this.headerShardsText.setText(`◆ ${state.shards}`);
    this.headerGemsText.setText(`💎 ${state.gems}`);
    this.muteBtn.label.setText(state.muted ? '🔇' : '🔊');
  }

  private openOverlay(tab: Exclude<OverlayTab, null>): void {
    this.activeOverlay = tab;
    this.overlayBackdrop.setVisible(true);
    this.rebuildOverlay();
  }

  private closeOverlay(): void {
    this.activeOverlay = null;
    this.overlayBackdrop.setVisible(false);
    this.destroyOverlay();
  }

  private destroyOverlay(): void {
    if (this.overlayContainer) {
      this.overlayContainer.destroy(true);
      this.overlayContainer = undefined;
    }
  }

  private rebuildOverlay(): void {
    this.destroyOverlay();
    if (!this.activeOverlay) {
      return;
    }

    const w = this.scale.width;
    const h = this.scale.height;
    const panelW = Math.min(640, w - 24);
    const panelH = Math.min(540, h - 32);

    const root = this.add.container(w * 0.5, h * 0.5).setDepth(60);
    this.overlayContainer = root;

    const accentColor =
      this.activeOverlay === 'hangar'
        ? 0x00f0ff
        : this.activeOverlay === 'missions'
          ? 0xffb800
          : 0xb537f2;

    const bg = this.add.graphics();
    bg.fillStyle(0x08111e, 0.97);
    bg.fillRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);
    bg.lineStyle(2, accentColor, 0.9);
    bg.strokeRoundedRect(-panelW * 0.5, -panelH * 0.5, panelW, panelH, 12);
    root.add(bg);

    const titleMap: Record<Exclude<OverlayTab, null>, string> = {
      hangar: 'HANGAR',
      missions: 'MISSIONS',
      shop: 'SUPPLY CACHE',
    };

    const state = saveStore.getState();
    const title = this.add
      .text(-panelW * 0.5 + 18, -panelH * 0.5 + 18, titleMap[this.activeOverlay], {
        fontFamily: FONT_MONO,
        fontSize: panelW < 420 ? '14px' : '17px',
        fontStyle: 'bold',
        color: '#E8FCFF',
      })
      .setOrigin(0, 0);

    const wallet = this.add
      .text(panelW * 0.5 - 64, -panelH * 0.5 + 19, `◆ ${state.shards}  💎 ${state.gems}`, {
        fontFamily: FONT_MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#FFB800',
      })
      .setOrigin(1, 0);

    const closeBtn = this.createNeonButton(
      panelW * 0.5 - 26,
      -panelH * 0.5 + 26,
      34,
      30,
      '✕',
      0xff2a6d,
      () => this.closeOverlay(),
      '14px'
    );

    root.add([title, wallet, closeBtn.container]);

    if (this.activeOverlay === 'hangar') {
      this.buildHangarPanel(root, state, panelW, panelH);
    } else if (this.activeOverlay === 'missions') {
      this.buildMissionsPanel(root, state, panelW, panelH);
    } else {
      this.buildShopPanel(root, state, panelW, panelH);
    }
  }

  private buildHangarPanel(
    root: Phaser.GameObjects.Container,
    state: SaveData,
    panelW: number,
    panelH: number
  ): void {
    const topStart = -panelH * 0.5 + 56;
    const rowH = Math.min(54, (panelH - 180) / HANGAR_UPGRADES.length);
    const rowW = panelW - 32;

    HANGAR_UPGRADES.forEach((upg, idx) => {
      const level = state.upgrades[upg.key];
      const isMax = level >= upg.maxLevel;
      const cost = getHangarUpgradeCost(upg.key, level);
      const canAfford = !isMax && state.shards >= cost;
      const ry = topStart + idx * rowH + rowH * 0.5;

      const rowBg = this.add.graphics();
      rowBg.fillStyle(0x0d1b2e, 0.9);
      rowBg.fillRoundedRect(-rowW * 0.5, ry - rowH * 0.44, rowW, rowH * 0.88, 7);
      rowBg.lineStyle(1, 0x1a3b5c, 0.8);
      rowBg.strokeRoundedRect(-rowW * 0.5, ry - rowH * 0.44, rowW, rowH * 0.88, 7);

      const label = this.add
        .text(-rowW * 0.5 + 12, ry - 8, `${upg.name}  LV ${level}/${upg.maxLevel}`, {
          fontFamily: FONT_MONO,
          fontSize: panelW < 440 ? '11px' : '13px',
          fontStyle: 'bold',
          color: '#E8FCFF',
        })
        .setOrigin(0, 0.5);

      const bonusLabel =
        panelW < 460 ? upg.bonusPerLevel : `${upg.bonusPerLevel} · ${upg.description}`;
      const bonus = this.add
        .text(-rowW * 0.5 + 12, ry + 10, bonusLabel, {
          fontFamily: FONT_MONO,
          fontSize: '10px',
          color: '#7FB3C8',
        })
        .setOrigin(0, 0.5);

      const btnText = isMax ? 'MAX' : `▲ ${cost}◆`;
      const btn = this.createNeonButton(
        rowW * 0.5 - 56,
        ry,
        96,
        rowH * 0.68,
        btnText,
        canAfford ? 0x00e676 : 0x3b4d5e,
        () => {
          if (saveStore.buyUpgrade(upg.key)) {
            synthAudio.playPickup(4);
          }
        },
        '12px',
        !canAfford
      );

      root.add([rowBg, label, bonus, btn.container]);
    });

    // Ship skins row at bottom of Hangar
    const skinSectionY = topStart + HANGAR_UPGRADES.length * rowH + 16;
    const skinHeader = this.add
      .text(-rowW * 0.5, skinSectionY, 'SHIP SKINS', {
        fontFamily: FONT_MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#00F0FF',
      })
      .setOrigin(0, 0.5);
    root.add(skinHeader);

    const cardGap = 8;
    const cardW = (rowW - cardGap * (SHIP_SKINS.length - 1)) / SHIP_SKINS.length;
    const cardH = Math.min(82, panelH * 0.5 - (skinSectionY + 26));
    const cardY = skinSectionY + 18 + cardH * 0.5;

    SHIP_SKINS.forEach((skin, idx) => {
      const cx = -rowW * 0.5 + cardW * 0.5 + idx * (cardW + cardGap);
      const isUnlocked = state.unlockedSkins.includes(skin.id);
      const isSelected = state.selectedSkin === skin.id;
      const canUnlock = !isUnlocked && state.gems >= skin.unlockCostGems;

      const cardBg = this.add.graphics();
      cardBg.fillStyle(isSelected ? 0x132b47 : 0x0b1728, 0.95);
      cardBg.fillRoundedRect(cx - cardW * 0.5, cardY - cardH * 0.5, cardW, cardH, 8);
      cardBg.lineStyle(isSelected ? 2 : 1, skin.tint, isSelected ? 1 : 0.65);
      cardBg.strokeRoundedRect(cx - cardW * 0.5, cardY - cardH * 0.5, cardW, cardH, 8);

      const icon = this.add
        .image(cx, cardY - cardH * 0.2, TEXTURE_KEYS.player_ship)
        .setDisplaySize(28, 28)
        .setTint(skin.tint);

      const name = this.add
        .text(cx, cardY + 6, skin.name, {
          fontFamily: FONT_MONO,
          fontSize: panelW < 450 ? '8px' : '10px',
          fontStyle: 'bold',
          color: skin.accent,
        })
        .setOrigin(0.5);

      const statusText = isSelected
        ? 'EQUIPPED'
        : isUnlocked
          ? 'EQUIP'
          : `${skin.unlockCostGems}💎`;

      const statusBtn = this.createNeonButton(
        cx,
        cardY + cardH * 0.3,
        cardW - 10,
        22,
        statusText,
        isSelected ? 0x00e676 : isUnlocked || canUnlock ? skin.tint : 0x3b4d5e,
        () => {
          if (saveStore.selectOrUnlockSkin(skin.id)) {
            synthAudio.playPickup(6);
          }
        },
        '10px',
        !isUnlocked && !canUnlock
      );

      root.add([cardBg, icon, name, statusBtn.container]);
    });
  }

  private buildMissionsPanel(
    root: Phaser.GameObjects.Container,
    state: SaveData,
    panelW: number,
    panelH: number
  ): void {
    const compact = panelW < 450;
    const startY = -panelH * 0.5 + 66;
    const rowW = panelW - 32;
    const rowH = Math.min(92, (panelH - 94) / Math.max(1, state.dailyMissions.length));
    const btnW = compact ? 84 : 96;
    const contentW = rowW - btnW - 34;

    state.dailyMissions.forEach((mission, idx) => {
      const ry = startY + idx * rowH + rowH * 0.5;
      const complete = mission.progress >= mission.target;
      const canClaim = complete && !mission.claimed;

      const card = this.add.graphics();
      card.fillStyle(0x0d1b2e, 0.92);
      card.fillRoundedRect(-rowW * 0.5, ry - rowH * 0.44, rowW, rowH * 0.88, 8);
      card.lineStyle(
        1.5,
        mission.claimed ? 0x263849 : canClaim ? 0x00e676 : 0xffb800,
        0.75
      );
      card.strokeRoundedRect(-rowW * 0.5, ry - rowH * 0.44, rowW, rowH * 0.88, 8);

      const title = this.add
        .text(-rowW * 0.5 + 14, ry - 18, mission.title, {
          fontFamily: FONT_MONO,
          fontSize: compact ? '11px' : '14px',
          fontStyle: 'bold',
          color: '#FFFFFF',
          wordWrap: { width: contentW },
        })
        .setOrigin(0, 0.5);

      const progress = this.add
        .text(
          -rowW * 0.5 + 14,
          ry + 4,
          `${mission.progress}/${mission.target}  •  +${mission.rewardShards}◆  +${mission.rewardGems}💎`,
          {
            fontFamily: FONT_MONO,
            fontSize: compact ? '10px' : '11px',
            color: '#9CC7D8',
          }
        )
        .setOrigin(0, 0.5);

      // Progress bar
      const barW = Math.max(100, contentW);
      const ratio = mission.target > 0 ? Math.min(1, mission.progress / mission.target) : 0;
      card.fillStyle(0x060d17, 1);
      card.fillRoundedRect(-rowW * 0.5 + 14, ry + 18, barW, 8, 3);
      if (ratio > 0) {
        card.fillStyle(mission.claimed ? 0x546e7a : 0x00e676, 1);
        card.fillRoundedRect(-rowW * 0.5 + 14, ry + 18, Math.max(6, barW * ratio), 8, 3);
      }

      const btnLabel = mission.claimed ? 'CLAIMED' : canClaim ? 'CLAIM' : 'ACTIVE';
      const btn = this.createNeonButton(
        rowW * 0.5 - btnW * 0.5 - 10,
        ry,
        btnW,
        36,
        btnLabel,
        canClaim ? 0x00e676 : 0x3b4d5e,
        () => {
          if (saveStore.claimMission(mission.id)) {
            synthAudio.playLevelUp();
          }
        },
        compact ? '11px' : '12px',
        !canClaim
      );

      root.add([card, title, progress, btn.container]);
    });
  }

  private buildShopPanel(
    root: Phaser.GameObjects.Container,
    state: SaveData,
    panelW: number,
    panelH: number
  ): void {
    const compact = panelW < 450;
    const rowW = panelW - 28;
    const topY = -panelH * 0.5 + 52;
    const footerY = panelH * 0.5 - 28;

    const utilH = 38;
    const utilGap = 10;
    const utilBtnW = (rowW - utilGap) * 0.5;
    const utilY = topY + utilH * 0.5;

    const watchAdBtn = this.createNeonButton(
      -(utilBtnW + utilGap) * 0.5,
      utilY,
      utilBtnW,
      utilH,
      '🎁 SUPPLY DROP (+20 💎)',
      0x00f0ff,
      () => {
        saveStore.addGems(20);
        synthAudio.playPickup(6);
      },
      compact ? '10px' : '11px'
    );

    const canExchange = state.gems >= 50;
    const exchangeBtn = this.createNeonButton(
      (utilBtnW + utilGap) * 0.5,
      utilY,
      utilBtnW,
      utilH,
      '50 💎 → 800 ◆ SHARDS',
      canExchange ? 0xffb800 : 0x3b4d5e,
      () => {
        if (billingService.exchangeGemsForShards(50, 800)) {
          synthAudio.playPickup(5);
        }
      },
      compact ? '10px' : '11px',
      !canExchange
    );
    root.add([watchAdBtn.container, exchangeBtn.container]);

    const catalog = BillingService.getCatalog();
    const listTop = topY + utilH + 10;
    const listBottom = footerY - 26;
    const cardGap = 6;
    const cardH = Math.max(
      46,
      Math.min(68, (listBottom - listTop - cardGap * (catalog.length - 1)) / catalog.length)
    );
    const btnW = compact ? 86 : 104;

    catalog.forEach((product, idx) => {
      const owned = billingService.isOwned(product.sku, state);
      const ry = listTop + idx * (cardH + cardGap) + cardH * 0.5;

      const box = this.add.graphics();
      box.fillStyle(owned ? 0x102438 : 0x0d1b2e, 0.94);
      box.fillRoundedRect(-rowW * 0.5, ry - cardH * 0.5, rowW, cardH, 8);
      box.lineStyle(owned ? 2 : 1.5, owned ? 0x00e676 : product.accentColor, owned ? 0.95 : 0.75);
      box.strokeRoundedRect(-rowW * 0.5, ry - cardH * 0.5, rowW, cardH, 8);

      const titleLabel = owned ? `${product.title}  [ACTIVE]` : product.title;
      const titleText = this.add
        .text(-rowW * 0.5 + 12, ry - cardH * 0.18, titleLabel, {
          fontFamily: FONT_MONO,
          fontSize: compact ? '11px' : '13px',
          fontStyle: 'bold',
          color: owned ? '#00E676' : '#FFFFFF',
        })
        .setOrigin(0, 0.5);

      const descText = this.add
        .text(-rowW * 0.5 + 12, ry + cardH * 0.2, product.description, {
          fontFamily: FONT_MONO,
          fontSize: compact ? '9px' : '11px',
          color: '#9CC7D8',
          wordWrap: { width: rowW - btnW - 28 },
        })
        .setOrigin(0, 0.5);

      const buyBtn = this.createNeonButton(
        rowW * 0.5 - btnW * 0.5 - 8,
        ry,
        btnW,
        Math.min(34, cardH - 12),
        owned ? 'ACTIVE' : 'CLAIM',
        owned ? 0x00e676 : product.accentColor,
        () => {
          void billingService.purchaseProduct(product.sku).then((ok) => {
            if (ok) {
              synthAudio.playLevelUp();
            }
          });
        },
        compact ? '11px' : '12px',
        owned
      );

      root.add([box, titleText, descText, buyBtn.container]);
    });

    const backBtn = this.createNeonButton(
      0,
      footerY,
      Math.min(220, rowW),
      36,
      'BACK TO HANGAR  [ESC]',
      0x00f0ff,
      () => this.closeOverlay(),
      compact ? '10px' : '12px'
    );
    root.add([backBtn.container]);
  }

  private createNeonButton(
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    color: number,
    onClick: () => void,
    fontSize = '14px',
    disabled = false
  ): NeonButton {
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    const label = this.add
      .text(0, 0, text, {
        fontFamily: FONT_MONO,
        fontSize,
        fontStyle: 'bold',
        color: disabled ? '#7B8FA1' : '#E8FCFF',
      })
      .setOrigin(0.5);

    const hitZone = this.add.zone(0, 0, width, height);
    container.add([bg, label, hitZone]);
    container.setSize(width, height);

    const btn: NeonButton = { container, bg, label, width, height, color, disabled };
    this.drawNeonButton(btn, false);

    if (!disabled) {
      hitZone.setInteractive({ useHandCursor: true });
      hitZone.on(Phaser.Input.Events.POINTER_OVER, () => this.drawNeonButton(btn, true));
      hitZone.on(Phaser.Input.Events.POINTER_OUT, () => this.drawNeonButton(btn, false));
      hitZone.on(Phaser.Input.Events.POINTER_DOWN, () => {
        synthAudio.unlock();
        onClick();
      });
    } else {
      container.setAlpha(0.65);
    }

    return btn;
  }

  private drawNeonButton(btn: NeonButton, hovered: boolean): void {
    const hw = btn.width * 0.5;
    const hh = btn.height * 0.5;
    btn.bg.clear();
    btn.bg.fillStyle(hovered ? 0x132b4a : 0x091322, 0.94);
    btn.bg.fillRoundedRect(-hw, -hh, btn.width, btn.height, 8);
    btn.bg.lineStyle(hovered ? 2.5 : 1.5, btn.color, hovered ? 1 : 0.85);
    btn.bg.strokeRoundedRect(-hw, -hh, btn.width, btn.height, 8);
  }
}

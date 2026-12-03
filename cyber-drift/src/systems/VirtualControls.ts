import Phaser from 'phaser';

export interface MoveVector {
  x: number;
  y: number;
}

interface WasdKeys {
  W: Phaser.Input.Keyboard.Key;
  A: Phaser.Input.Keyboard.Key;
  S: Phaser.Input.Keyboard.Key;
  D: Phaser.Input.Keyboard.Key;
}

/**
 * Clamps a 2D movement vector so its magnitude never exceeds 1.
 */
export function clampMoveVector(x: number, y: number): MoveVector {
  const magSq = x * x + y * y;
  if (magSq > 1) {
    const mag = Math.sqrt(magSq);
    return { x: x / mag, y: y / mag };
  }
  return { x, y };
}

/**
 * Unified keyboard + multi-touch floating thumbstick & fixed bottom-right DASH button.
 */
export class VirtualControls {
  private readonly scene: Phaser.Scene;
  private readonly onDash: () => void;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WasdKeys;
  private spaceKeyHandler?: (event: KeyboardEvent) => void;

  private readonly stickMaxRadius = 52;
  private readonly stickDeadzone = 6;
  private thumbPointerId: number | null = null;
  private thumbOriginX = 0;
  private thumbOriginY = 0;
  private thumbKnobX = 0;
  private thumbKnobY = 0;
  private thumbVector: MoveVector = { x: 0, y: 0 };

  private readonly stickGraphics: Phaser.GameObjects.Graphics;
  private readonly dashGraphics: Phaser.GameObjects.Graphics;
  private readonly dashLabel: Phaser.GameObjects.Text;

  private readonly dashRadius = 38;
  private dashCenterX = 0;
  private dashCenterY = 0;
  private lastCooldownRatio = -1;

  constructor(scene: Phaser.Scene, onDash: () => void) {
    this.scene = scene;
    this.onDash = onDash;

    this.stickGraphics = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(100)
      .setVisible(false);

    this.dashGraphics = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(100);

    this.dashLabel = scene.add
      .text(0, 0, 'DASH', {
        fontFamily: '"Courier New", monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#E8FCFF',
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(100);

    this.setupKeyboard();
    this.setupPointers();
    this.layoutDashButton(scene.scale.width, scene.scale.height);
    this.updateDashButton(1);

    scene.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  /**
   * Combines keyboard directional keys and touch thumbstick into a clamped unit vector.
   */
  getMoveVector(): MoveVector {
    let x = this.thumbVector.x;
    let y = this.thumbVector.y;

    if (this.cursors) {
      if (this.cursors.left.isDown) x -= 1;
      if (this.cursors.right.isDown) x += 1;
      if (this.cursors.up.isDown) y -= 1;
      if (this.cursors.down.isDown) y += 1;
    }

    if (this.wasd) {
      if (this.wasd.A.isDown) x -= 1;
      if (this.wasd.D.isDown) x += 1;
      if (this.wasd.W.isDown) y -= 1;
      if (this.wasd.S.isDown) y += 1;
    }

    return clampMoveVector(x, y);
  }

  /**
   * Redraws the bottom-right DASH button and its circular cooldown progress arc.
   */
  updateDashButton(cooldownRatio: number): void {
    const clamped = Math.max(0, Math.min(1, cooldownRatio));
    if (Math.abs(clamped - this.lastCooldownRatio) < 0.002) {
      return;
    }
    this.lastCooldownRatio = clamped;
    this.drawDashButton(clamped);
  }

  /**
   * Releases input and scale listeners when the owning scene shuts down.
   */
  destroy(): void {
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove, this);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.handlePointerUp, this);
    this.scene.input.off(
      Phaser.Input.Events.POINTER_UP_OUTSIDE,
      this.handlePointerUp,
      this
    );

    if (this.spaceKeyHandler) {
      this.scene.input.keyboard?.off('keydown-SPACE', this.spaceKeyHandler);
      this.spaceKeyHandler = undefined;
    }
  }

  private setupKeyboard(): void {
    const keyboard = this.scene.input.keyboard;
    if (!keyboard) {
      return;
    }
    this.cursors = keyboard.createCursorKeys();
    this.wasd = keyboard.addKeys('W,A,S,D') as WasdKeys;
    this.spaceKeyHandler = (event: KeyboardEvent) => {
      if (!event.repeat) {
        this.onDash();
      }
    };
    keyboard.on('keydown-SPACE', this.spaceKeyHandler);
  }

  private setupPointers(): void {
    this.scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.handlePointerDown, this);
    this.scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.handlePointerMove, this);
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, this.handlePointerUp, this);
    this.scene.input.on(
      Phaser.Input.Events.POINTER_UP_OUTSIDE,
      this.handlePointerUp,
      this
    );
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    const distToDash = Phaser.Math.Distance.Between(
      pointer.x,
      pointer.y,
      this.dashCenterX,
      this.dashCenterY
    );
    if (distToDash <= this.dashRadius + 14) {
      this.onDash();
      return;
    }

    if (this.thumbPointerId !== null) {
      return;
    }

    if (pointer.x <= this.scene.scale.width * 0.65) {
      this.thumbPointerId = pointer.id;
      this.thumbOriginX = pointer.x;
      this.thumbOriginY = pointer.y;
      this.thumbKnobX = pointer.x;
      this.thumbKnobY = pointer.y;
      this.thumbVector = { x: 0, y: 0 };
      this.drawThumbstick();
    }
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.thumbPointerId) {
      return;
    }

    const dx = pointer.x - this.thumbOriginX;
    const dy = pointer.y - this.thumbOriginY;
    const dist = Math.hypot(dx, dy);

    if (dist <= this.stickDeadzone) {
      this.thumbKnobX = pointer.x;
      this.thumbKnobY = pointer.y;
      this.thumbVector = { x: 0, y: 0 };
    } else {
      const clampedDist = Math.min(dist, this.stickMaxRadius);
      const nx = dx / dist;
      const ny = dy / dist;
      const strength = clampedDist / this.stickMaxRadius;

      this.thumbKnobX = this.thumbOriginX + nx * clampedDist;
      this.thumbKnobY = this.thumbOriginY + ny * clampedDist;
      this.thumbVector = { x: nx * strength, y: ny * strength };
    }

    this.drawThumbstick();
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (pointer.id !== this.thumbPointerId) {
      return;
    }
    this.thumbPointerId = null;
    this.thumbVector = { x: 0, y: 0 };
    this.stickGraphics.clear();
    this.stickGraphics.setVisible(false);
  }

  private drawThumbstick(): void {
    const g = this.stickGraphics;
    g.clear();
    g.setVisible(true);

    g.fillStyle(0x00f0ff, 0.08);
    g.fillCircle(this.thumbOriginX, this.thumbOriginY, this.stickMaxRadius);

    g.lineStyle(2, 0x00f0ff, 0.65);
    g.strokeCircle(this.thumbOriginX, this.thumbOriginY, this.stickMaxRadius);

    g.fillStyle(0x00f0ff, 0.45);
    g.fillCircle(this.thumbKnobX, this.thumbKnobY, 20);
    g.lineStyle(2, 0xffffff, 0.85);
    g.strokeCircle(this.thumbKnobX, this.thumbKnobY, 20);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layoutDashButton(gameSize.width, gameSize.height);
    this.drawDashButton(Math.max(0, this.lastCooldownRatio));
  }

  private layoutDashButton(width: number, height: number): void {
    const padding = Math.max(24, Math.min(width, height) * 0.05);
    this.dashCenterX = width - this.dashRadius - padding;
    this.dashCenterY = height - this.dashRadius - padding;
    this.dashLabel.setPosition(this.dashCenterX, this.dashCenterY);
  }

  private drawDashButton(cooldownRatio: number): void {
    const g = this.dashGraphics;
    const x = this.dashCenterX;
    const y = this.dashCenterY;
    const r = this.dashRadius;
    const ready = cooldownRatio >= 1;

    g.clear();

    // Base button fill
    g.fillStyle(ready ? 0x052836 : 0x0b121e, 0.82);
    g.fillCircle(x, y, r);

    // Subtle track ring
    g.lineStyle(3, 0x1a384d, 0.9);
    g.strokeCircle(x, y, r);

    // Cooldown progress arc starting from 12 o'clock
    if (cooldownRatio > 0) {
      const startAngle = -Math.PI * 0.5;
      const endAngle = startAngle + Math.PI * 2 * cooldownRatio;
      g.lineStyle(ready ? 4 : 3.5, ready ? 0x00f0ff : 0x45b6fe, ready ? 1 : 0.85);
      g.beginPath();
      g.arc(x, y, r, startAngle, endAngle, false);
      g.strokePath();
    }

    // Inner glow ring when ready
    if (ready) {
      g.lineStyle(1.5, 0xffffff, 0.55);
      g.strokeCircle(x, y, r - 6);
    }

    this.dashLabel.setColor(ready ? '#FFFFFF' : '#7BA2B8');
    this.dashLabel.setAlpha(ready ? 1 : 0.78);
  }
}

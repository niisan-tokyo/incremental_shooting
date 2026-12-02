import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';

// ショップ画面。戻るボタン (または Escape) のみでタイトル画面へ戻る
export class ShopScene extends Phaser.Scene {
  private backButton!: Phaser.GameObjects.Rectangle;
  private backText!: Phaser.GameObjects.Text;
  private escapeKey: Phaser.Input.Keyboard.Key | null = null;

  constructor() {
    super('ShopScene');
  }

  create(): void {
    this.backButton = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 160, 48, 0x333355, 0.9);
    this.backButton.setOrigin(0.5, 0.5);

    this.backText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'BACK', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffffff',
    });
    this.backText.setOrigin(0.5, 0.5);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.escapeKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.escapeKey.on('down', () => this.back());
    }
  }

  update(): void {
    const pointer = this.input.mousePointer;
    if (!pointer || !pointer.leftButtonDown()) {
      return;
    }
    if (
      this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, GAME_HEIGHT / 2, 160, 48)
    ) {
      this.back();
    }
  }

  private back(): void {
    if (!this.scene.isActive('ShopScene')) return; // シーン終了後のキー残存による誤操作を防ぐ
    this.scene.start('TitleScene');
  }

  private isPointInRect(x: number, y: number, cx: number, cy: number, w: number, h: number): boolean {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }
}

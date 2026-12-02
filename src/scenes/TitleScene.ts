import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { CoinStore } from '../utils/CoinStore';

// タイトル画面。start / shop を選択するとそれぞれ MainScene / ShopScene へ遷移する
// メニューはマウスクリック (pointer の位置判定) とキー操作 (上/下 + Enter、1/2) で選択する
const START_Y = GAME_HEIGHT / 2 - 40;
const SHOP_Y = GAME_HEIGHT / 2 + 40;
const RECT_WIDTH = 160;
const RECT_HEIGHT = 44;

export class TitleScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private startText!: Phaser.GameObjects.Text;
  private shopText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private startRect!: Phaser.GameObjects.Rectangle;
  private shopRect!: Phaser.GameObjects.Rectangle;
  private selected = 0; // 0 = start, 1 = shop
  private keys!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
    one: Phaser.Input.Keyboard.Key;
    two: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.titleText = this.add.text(GAME_WIDTH / 2, 140, 'SHOOTING GAME', {
      fontFamily: 'monospace',
      fontSize: '40px',
      color: '#ffffff',
    });
    this.titleText.setOrigin(0.5, 0.5);

    this.startText = this.add.text(GAME_WIDTH / 2, START_Y, 'start', {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#ffffff',
    });
    this.startText.setOrigin(0.5, 0.5);

    this.shopText = this.add.text(GAME_WIDTH / 2, SHOP_Y, 'shop', {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#ffffff',
    });
    this.shopText.setOrigin(0.5, 0.5);

    this.startRect = this.add.rectangle(GAME_WIDTH / 2, START_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.shopRect = this.add.rectangle(GAME_WIDTH / 2, SHOP_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.startRect.setOrigin(0.5, 0.5);
    this.shopRect.setOrigin(0.5, 0.5);

    this.coinsText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 60, `Coins: ${CoinStore.load()}`, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffff44',
    });
    this.coinsText.setOrigin(0.5, 0.5);

    this.setupInput();
    this.updateSelection();
  }

  update(): void {
    const pointer = this.input.mousePointer;
    if (!pointer || !pointer.leftButtonDown()) {
      return;
    }
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, START_Y, RECT_WIDTH, RECT_HEIGHT)) {
      this.startGame();
      return;
    }
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, SHOP_Y, RECT_WIDTH, RECT_HEIGHT)) {
      this.openShop();
      return;
    }
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }

    const KeyCodes = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: keyboard.addKey(KeyCodes.UP),
      down: keyboard.addKey(KeyCodes.DOWN),
      enter: keyboard.addKey(KeyCodes.ENTER),
      one: keyboard.addKey(KeyCodes.ONE),
      two: keyboard.addKey(KeyCodes.TWO),
    };
    this.keys.up.on('down', () => this.moveSelection(0));
    this.keys.down.on('down', () => this.moveSelection(1));
    this.keys.enter.on('down', () => this.confirm());
    this.keys.one.on('down', () => this.startGame());
    this.keys.two.on('down', () => this.openShop());
  }

  private confirm(): void {
    if (this.selected === 0) {
      this.startGame();
    } else {
      this.openShop();
    }
  }

  private startGame(): void {
    if (!this.scene.isActive('TitleScene')) return; // シーン終了後のキー残存による誤操作を防ぐ
    this.scene.start('MainScene');
  }

  private openShop(): void {
    if (!this.scene.isActive('TitleScene')) return;
    this.scene.start('ShopScene');
  }

  private moveSelection(index: number): void {
    if (!this.scene.isActive('TitleScene')) return;
    this.selected = index;
    this.updateSelection();
  }

  private updateSelection(): void {
    const selectedRect = this.selected === 0 ? this.startRect : this.shopRect;
    const unselectedRect = this.selected === 0 ? this.shopRect : this.startRect;
    selectedRect.setAlpha(0.9);
    unselectedRect.setAlpha(0.3);
    this.startText.setColor(this.selected === 0 ? '#ffff44' : '#ffffff');
    this.shopText.setColor(this.selected === 1 ? '#ffff44' : '#ffffff');
  }

  private isPointInRect(x: number, y: number, cx: number, cy: number, w: number, h: number): boolean {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }
}

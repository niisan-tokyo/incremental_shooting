import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, ITEM, UPGRADE } from '../config';
import { CoinStore } from '../utils/CoinStore';
import { UpgradeStore, UpgradeKey, UpgradeState } from '../utils/UpgradeStore';

// ショップ画面。永続アップグレードを正三角形の頂点にアイコン配置し、
// マウスオーバーで説明・購入回数・必要コイン数・購入ボタンを表示する
export class ShopScene extends Phaser.Scene {
  private backButton!: Phaser.GameObjects.Rectangle;
  private backText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private escapeKey: Phaser.Input.Keyboard.Key | null = null;

  // 各アップグレードのアイコン位置 (正三角形の頂点)
  private icons!: Record<UpgradeKey, { x: number; y: number }>;

  // ホバー情報パネル (1セットで再利用)
  private panelBg!: Phaser.GameObjects.Rectangle;
  private panelDescText!: Phaser.GameObjects.Text;
  private panelCountText!: Phaser.GameObjects.Text;
  private panelCostText!: Phaser.GameObjects.Text;
  private buyButton!: Phaser.GameObjects.Rectangle;
  private buyButtonText!: Phaser.GameObjects.Text;

  private upgrades!: UpgradeState;
  private coins!: number;
  private currentPanel: UpgradeKey | null = null;
  private backWasDown = false;
  private buyWasDown = false;

  constructor() {
    super('ShopScene');
  }

  create(): void {
    this.titleText = this.add.text(GAME_WIDTH / 2, 30, 'Shop', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#ffffff',
    });
    this.titleText.setOrigin(0.5, 0.5);

    this.backButton = this.add.rectangle(GAME_WIDTH / 2, 70, 160, 48, 0x333355, 0.9);
    this.backButton.setOrigin(0.5, 0.5);

    this.backText = this.add.text(GAME_WIDTH / 2, 70, 'BACK', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffffff',
    });
    this.backText.setOrigin(0.5, 0.5);

    this.coinsText = this.add.text(GAME_WIDTH / 2, 118, 'Coins: 0', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffff44',
    });
    this.coinsText.setOrigin(0.5, 0.5);

    this.upgrades = UpgradeStore.load();
    this.coins = CoinStore.load();
    this.updateCoinsText();

    this.setupIcons();
    this.setupPanel();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.escapeKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.escapeKey.on('down', () => this.back());
    }
  }

  private setupIcons(): void {
    // 正三角形の頂点 (中心 (240, 300)、外接円半径 110)
    const cx = GAME_WIDTH / 2;
    const cy = 300;
    const r = 110;
    const icons: Record<UpgradeKey, { x: number; y: number }> = {
      attackPower: { x: cx, y: cy - r },
      hp: { x: cx - r * Math.sin(Math.PI / 3), y: cy + r * Math.cos(Math.PI / 3) },
      attackInterval: { x: cx + r * Math.sin(Math.PI / 3), y: cy + r * Math.cos(Math.PI / 3) },
    };
    this.icons = icons;

    const labels: Record<UpgradeKey, string> = {
      attackPower: '攻撃',
      hp: 'HP',
      attackInterval: '間隔',
    };
    const colors: Record<UpgradeKey, number> = {
      attackPower: ITEM.colors.attack,
      hp: ITEM.colors.hp,
      attackInterval: ITEM.colors.attackInterval,
    };

    for (const key of Object.keys(this.icons) as UpgradeKey[]) {
      const { x, y } = this.icons[key];
      const g = this.add.graphics();
      g.fillStyle(colors[key]);
      g.fillCircle(x, y, ICON_RADIUS);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(x, y, ICON_RADIUS);

      const label = this.add.text(x, y, labels[key], {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#000000',
      });
      label.setOrigin(0.5, 0.5);
    }
  }

  private setupPanel(): void {
    this.panelBg = this.add.rectangle(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 0x222233, 0.9);
    this.panelBg.setOrigin(0.5, 0.5);
    this.panelBg.setVisible(false);

    this.panelDescText = this.add.text(PANEL_X, PANEL_Y - PANEL_H / 2 + 22, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffffff',
    });
    this.panelDescText.setOrigin(0.5, 0.5);
    this.panelDescText.setVisible(false);

    this.panelCountText = this.add.text(PANEL_X, PANEL_Y - PANEL_H / 2 + 50, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffffff',
    });
    this.panelCountText.setOrigin(0.5, 0.5);
    this.panelCountText.setVisible(false);

    this.panelCostText = this.add.text(PANEL_X, PANEL_Y - PANEL_H / 2 + 76, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffff44',
    });
    this.panelCostText.setOrigin(0.5, 0.5);
    this.panelCostText.setVisible(false);

    this.buyButton = this.add.rectangle(PANEL_X, PANEL_Y + PANEL_H / 2 - 30, BUTTON_W, BUTTON_H, 0x333355, 0.9);
    this.buyButton.setOrigin(0.5, 0.5);
    this.buyButton.setVisible(false);

    this.buyButtonText = this.add.text(PANEL_X, PANEL_Y + PANEL_H / 2 - 30, '購入', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });
    this.buyButtonText.setOrigin(0.5, 0.5);
    this.buyButtonText.setVisible(false);
  }

  update(): void {
    const pointer = this.input.mousePointer;
    if (!pointer) {
      return;
    }

    // BACK ボタン (up -> down エッジ)
    if (pointer.leftButtonDown() && !this.backWasDown) {
      if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, 70, 160, 48)) {
        this.back();
      }
    }
    this.backWasDown = pointer.leftButtonDown();

    // ホバー判定: アイコン円または現在のパネル内にあれば表示を維持
    const hovered = this.getHoveredIcon(pointer.x, pointer.y);
    let showKey: UpgradeKey | null = hovered;
    if (!showKey && this.currentPanel !== null) {
      if (this.isPointInRect(pointer.x, pointer.y, PANEL_X, PANEL_Y, PANEL_W, PANEL_H)) {
        showKey = this.currentPanel;
      }
    }
    if (showKey !== null) {
      this.showPanel(showKey);
    } else {
      this.hidePanel();
    }

    // 購入ボタン (up -> down エッジ)
    if (pointer.leftButtonDown() && !this.buyWasDown && this.currentPanel !== null) {
      if (this.isPointInRect(pointer.x, pointer.y, PANEL_X, PANEL_Y + PANEL_H / 2 - 30, BUTTON_W, BUTTON_H)) {
        this.purchase(this.currentPanel);
      }
    }
    this.buyWasDown = pointer.leftButtonDown();
  }

  private getHoveredIcon(x: number, y: number): UpgradeKey | null {
    for (const key of Object.keys(this.icons) as UpgradeKey[]) {
      const { x: ix, y: iy } = this.icons[key];
      const dx = x - ix;
      const dy = y - iy;
      if (dx * dx + dy * dy <= ICON_RADIUS * ICON_RADIUS) {
        return key;
      }
    }
    return null;
  }

  private showPanel(key: UpgradeKey): void {
    this.currentPanel = key;
    const upgrades = this.upgrades;
    const config = UPGRADE[key];
    const purchases = upgrades[key];
    const maxed = purchases >= config.maxPurchases;
    const cost = config.coinCost(purchases);
    const canBuy = !maxed && this.coins >= cost;

    const desc = DESCRIPTIONS[key];
    this.panelDescText.setText(desc);
    this.panelCountText.setText(
      maxed ? `購入回数: ${purchases}/${config.maxPurchases} (MAX)` : `購入回数: ${purchases}`,
    );
    this.panelCostText.setText(maxed ? '必要コイン: MAX' : `必要コイン: ${cost}`);

    this.panelBg.setVisible(true);
    this.panelDescText.setVisible(true);
    this.panelCountText.setVisible(true);
    this.panelCostText.setVisible(true);
    this.buyButton.setVisible(true);
    this.buyButtonText.setVisible(true);

    // 購入ボタンは購入可能時のみアクティブ
    this.buyButton.setFillStyle(canBuy ? 0x44aa44 : 0x333355);
    this.buyButtonText.setColor(canBuy ? '#ffffff' : '#888888');
    this.buyButtonText.setText(canBuy ? '購入' : '購入不可');
  }

  private hidePanel(): void {
    this.currentPanel = null;
    this.panelBg.setVisible(false);
    this.panelDescText.setVisible(false);
    this.panelCountText.setVisible(false);
    this.panelCostText.setVisible(false);
    this.buyButton.setVisible(false);
    this.buyButtonText.setVisible(false);
  }

  private purchase(key: UpgradeKey): void {
    const upgrades = this.upgrades;
    const config = UPGRADE[key];
    if (upgrades[key] >= config.maxPurchases) return;
    const cost = config.coinCost(upgrades[key]);
    if (this.coins < cost) return;

    upgrades[key] += 1;
    this.coins -= cost;
    CoinStore.save(this.coins);
    UpgradeStore.save(upgrades);
    this.updateCoinsText();
    this.showPanel(key);
  }

  private updateCoinsText(): void {
    this.coinsText.setText(`Coins: ${this.coins}`);
  }

  private back(): void {
    if (!this.scene.isActive('ShopScene')) return; // シーン終了後のキー残存による誤操作を防ぐ
    this.scene.start('TitleScene');
  }

  private isPointInRect(x: number, y: number, cx: number, cy: number, w: number, h: number): boolean {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }
}

// ホバー情報パネルの位置・サイズ
const PANEL_X = GAME_WIDTH / 2;
const PANEL_Y = 470;
const PANEL_W = 300;
const PANEL_H = 160;
// 購入ボタンのサイズ
const BUTTON_W = 140;
const BUTTON_H = 40;
// アイコンの半径
const ICON_RADIUS = 30;

// アップグレードの説明
const DESCRIPTIONS: Record<UpgradeKey, string> = {
  attackPower: '攻撃力上昇: 攻撃力の計算値を上昇',
  hp: 'HP上昇量: アイテム取得時のHP増加量を上昇',
  attackInterval: '攻撃間隔: 攻撃間隔レベルの初期値・最大値を上昇',
};

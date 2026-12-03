import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, ITEM, UPGRADE } from '../config';
import { CoinStore } from '../utils/CoinStore';
import { UpgradeStore, UpgradeKey, UpgradeState } from '../utils/UpgradeStore';

// ショップ画面。永続アップグレードを画面中央を対角線の中心とするひし形の頂点にアイコン配置し、
// アイコンに購入回数バッジ・コスト表示を示す。
// 表示モードは「アイコン表示」(hover情報パネル) と「一覧表示」(全アップグレードを一覧) の2種
export class ShopScene extends Phaser.Scene {
  private backButton!: Phaser.GameObjects.Rectangle;
  private backText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private toggleButton!: Phaser.GameObjects.Rectangle;
  private toggleButtonText!: Phaser.GameObjects.Text;
  private escapeKey: Phaser.Input.Keyboard.Key | null = null;

  // 各アップグレードのアイコン位置 (ひし形の頂点)
  private icons!: Record<UpgradeKey, { x: number; y: number }>;
  // アイコン関連オブジェクト (表示モードに応じて表示・非表示)
  private iconContainer!: Phaser.GameObjects.Container;
  private badgeText!: Record<UpgradeKey, Phaser.GameObjects.Text>;
  private iconCostText!: Record<UpgradeKey, Phaser.GameObjects.Text>;

  // ホバー情報パネル (1セットで再利用)
  private panelBg!: Phaser.GameObjects.Rectangle;
  private panelDescText!: Phaser.GameObjects.Text;
  private panelCountText!: Phaser.GameObjects.Text;
  private panelCostText!: Phaser.GameObjects.Text;
  private buyButton!: Phaser.GameObjects.Rectangle;
  private buyButtonText!: Phaser.GameObjects.Text;

  // 一覧表示モードの行 (1アップグレード1行)
  private rowContainer!: Phaser.GameObjects.Container;
  private rows!: Record<
    UpgradeKey,
    {
      bg: Phaser.GameObjects.Rectangle;
      circle: Phaser.GameObjects.Graphics;
      label: Phaser.GameObjects.Text;
      desc: Phaser.GameObjects.Text;
      count: Phaser.GameObjects.Text;
      cost: Phaser.GameObjects.Text;
      buyButton: Phaser.GameObjects.Rectangle;
      buyButtonText: Phaser.GameObjects.Text;
    }
  >;

  private upgrades!: UpgradeState;
  private coins!: number;
  private currentPanel: UpgradeKey | null = null;
  private panelX = GAME_WIDTH / 2;
  private panelY = GAME_HEIGHT / 2;
  private listMode = false;
  private backWasDown = false;
  private buyWasDown = false;
  private toggleWasDown = false;
  private rowBuyWasDown: Record<UpgradeKey, boolean> = {
    attackPower: false,
    hp: false,
    attackInterval: false,
    speed: false,
  };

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

    this.setupToggle();
    this.setupIcons();
    this.setupPanel();
    this.setupRows();
    this.updateUpgradeDisplay();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.escapeKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.escapeKey.on('down', () => this.back());
    }
  }

  private setupToggle(): void {
    this.toggleButton = this.add.rectangle(GAME_WIDTH / 2, TOGGLE_Y, TOGGLE_W, TOGGLE_H, 0x333355, 0.9);
    this.toggleButton.setOrigin(0.5, 0.5);

    this.toggleButtonText = this.add.text(GAME_WIDTH / 2, TOGGLE_Y, '一覧表示', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ffffff',
    });
    this.toggleButtonText.setOrigin(0.5, 0.5);
  }

  private setupIcons(): void {
    // ひし形の頂点 (中心 (240, 320) = 画面中央、外接円半径 95)
    const cx = GAME_WIDTH / 2;
    const cy = 320;
    const r = 95;
    const icons: Record<UpgradeKey, { x: number; y: number }> = {
      attackPower: { x: cx, y: cy - r },
      hp: { x: cx - r, y: cy },
      attackInterval: { x: cx + r, y: cy },
      speed: { x: cx, y: cy + r },
    };
    this.icons = icons;

    const labels: Record<UpgradeKey, string> = {
      attackPower: '攻撃',
      hp: 'HP',
      attackInterval: '間隔',
      speed: '速度',
    };
    const colors: Record<UpgradeKey, number> = {
      attackPower: ITEM.colors.attack,
      hp: ITEM.colors.hp,
      attackInterval: ITEM.colors.attackInterval,
      speed: ITEM.colors.speed,
    };

    this.iconContainer = this.add.container();
    this.badgeText = {} as Record<UpgradeKey, Phaser.GameObjects.Text>;
    this.iconCostText = {} as Record<UpgradeKey, Phaser.GameObjects.Text>;

    for (const key of UPGRADE_ORDER) {
      const { x, y } = this.icons[key];

      const g = this.add.graphics();
      g.fillStyle(colors[key]);
      g.fillCircle(x, y, ICON_RADIUS);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(x, y, ICON_RADIUS);
      this.iconContainer.add(g);

      const label = this.add.text(x, y, labels[key], {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#000000',
      });
      label.setOrigin(0.5, 0.5);
      this.iconContainer.add(label);

      // 購入回数バッジ (アイコン右上)
      const badge = this.add.graphics();
      badge.fillStyle(0x222233);
      badge.fillCircle(x + BADGE_OFFSET, y - BADGE_OFFSET, BADGE_RADIUS);
      badge.lineStyle(1, 0xffffff, 1);
      badge.strokeCircle(x + BADGE_OFFSET, y - BADGE_OFFSET, BADGE_RADIUS);
      this.iconContainer.add(badge);

      this.badgeText[key] = this.add.text(x + BADGE_OFFSET, y - BADGE_OFFSET, '0', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
      });
      this.badgeText[key].setOrigin(0.5, 0.5);
      this.iconContainer.add(this.badgeText[key]);

      // コスト表示 (アイコン下)
      this.iconCostText[key] = this.add.text(x, y + ICON_RADIUS + 16, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffff44',
      });
      this.iconCostText[key].setOrigin(0.5, 0.5);
      this.iconContainer.add(this.iconCostText[key]);
    }
  }

  private setupPanel(): void {
    this.panelBg = this.add.rectangle(this.panelX, this.panelY, PANEL_W, PANEL_H, 0x222233, 0.9);
    this.panelBg.setOrigin(0.5, 0.5);
    this.panelBg.setVisible(false);

    this.panelDescText = this.add.text(this.panelX, this.panelY - PANEL_H / 2 + 22, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffffff',
    });
    this.panelDescText.setOrigin(0.5, 0.5);
    this.panelDescText.setVisible(false);

    this.panelCountText = this.add.text(this.panelX, this.panelY - PANEL_H / 2 + 50, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffffff',
    });
    this.panelCountText.setOrigin(0.5, 0.5);
    this.panelCountText.setVisible(false);

    this.panelCostText = this.add.text(this.panelX, this.panelY - PANEL_H / 2 + 76, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffff44',
    });
    this.panelCostText.setOrigin(0.5, 0.5);
    this.panelCostText.setVisible(false);

    this.buyButton = this.add.rectangle(this.panelX, this.panelY + PANEL_H / 2 - 30, BUTTON_W, BUTTON_H, 0x333355, 0.9);
    this.buyButton.setOrigin(0.5, 0.5);
    this.buyButton.setVisible(false);

    this.buyButtonText = this.add.text(this.panelX, this.panelY + PANEL_H / 2 - 30, '購入', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });
    this.buyButtonText.setOrigin(0.5, 0.5);
    this.buyButtonText.setVisible(false);
  }

  private setupRows(): void {
    const labels: Record<UpgradeKey, string> = {
      attackPower: '攻撃力上昇',
      hp: 'HP上昇量',
      attackInterval: '攻撃間隔',
      speed: '移動速度上昇',
    };
    const descs: Record<UpgradeKey, string> = {
      attackPower: '攻撃力の計算値を上昇',
      hp: 'アイテム取得時のHP増加量を上昇',
      attackInterval: '攻撃間隔レベルの初期値・最大値を上昇',
      speed: '移動速度レベルの初期値・最大値を上昇',
    };
    const colors: Record<UpgradeKey, number> = {
      attackPower: ITEM.colors.attack,
      hp: ITEM.colors.hp,
      attackInterval: ITEM.colors.attackInterval,
      speed: ITEM.colors.speed,
    };

    this.rowContainer = this.add.container();
    this.rowContainer.setVisible(false);
    this.rows = {} as Record<UpgradeKey, { bg: Phaser.GameObjects.Rectangle; circle: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; desc: Phaser.GameObjects.Text; count: Phaser.GameObjects.Text; cost: Phaser.GameObjects.Text; buyButton: Phaser.GameObjects.Rectangle; buyButtonText: Phaser.GameObjects.Text }>;

    for (const key of UPGRADE_ORDER) {
      const y = ROW_Y[key];

      const bg = this.add.rectangle(GAME_WIDTH / 2, y, ROW_W, ROW_H, 0x222233, 0.9);
      bg.setOrigin(0.5, 0.5);
      this.rowContainer.add(bg);

      const circle = this.add.graphics();
      circle.fillStyle(colors[key]);
      circle.fillCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
      circle.lineStyle(1, 0xffffff, 1);
      circle.strokeCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
      this.rowContainer.add(circle);

      const label = this.add.text(ROW_LABEL_X, y - 18, labels[key], {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ffffff',
      });
      label.setOrigin(0, 0.5);
      this.rowContainer.add(label);

      const desc = this.add.text(ROW_LABEL_X, y + 8, descs[key], {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#aaaaaa',
      });
      desc.setOrigin(0, 0.5);
      this.rowContainer.add(desc);

      const count = this.add.text(ROW_LABEL_X, y + 30, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#ffffff',
      });
      count.setOrigin(0, 0.5);
      this.rowContainer.add(count);

      const cost = this.add.text(ROW_COST_X, y - 18, '', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffff44',
      });
      cost.setOrigin(0, 0.5);
      this.rowContainer.add(cost);

      const buyButton = this.add.rectangle(ROW_BUTTON_X, y, ROW_BUTTON_W, ROW_BUTTON_H, 0x333355, 0.9);
      buyButton.setOrigin(0.5, 0.5);
      this.rowContainer.add(buyButton);

      const buyButtonText = this.add.text(ROW_BUTTON_X, y, '購入', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
      });
      buyButtonText.setOrigin(0.5, 0.5);
      this.rowContainer.add(buyButtonText);

      this.rows[key] = { bg, circle, label, desc, count, cost, buyButton, buyButtonText };
    }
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

    // 表示モード切り替えボタン (up -> down エッジ)
    if (pointer.leftButtonDown() && !this.toggleWasDown) {
      if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, TOGGLE_Y, TOGGLE_W, TOGGLE_H)) {
        this.toggleListMode();
      }
    }
    this.toggleWasDown = pointer.leftButtonDown();

    if (this.listMode) {
      // 一覧表示モード: 各行的購入ボタン (up -> down エッジ)
      for (const key of UPGRADE_ORDER) {
        if (pointer.leftButtonDown() && !this.rowBuyWasDown[key]) {
          if (this.isPointInRect(pointer.x, pointer.y, ROW_BUTTON_X, ROW_Y[key], ROW_BUTTON_W, ROW_BUTTON_H)) {
            this.purchase(key);
          }
        }
        this.rowBuyWasDown[key] = pointer.leftButtonDown();
      }
    } else {
      // ホバー判定: パネル内にあれば現在のパネルを維持 (アイコン円に重なる場合はパネル優先で、
      // 他アイコンの hover に奪われず購入ボタンが使えるようにする)
      let showKey: UpgradeKey | null;
      if (this.currentPanel !== null && this.isPointInRect(pointer.x, pointer.y, this.panelX, this.panelY, PANEL_W, PANEL_H)) {
        showKey = this.currentPanel;
      } else {
        showKey = this.getHoveredIcon(pointer.x, pointer.y);
      }
      if (showKey !== null) {
        this.showPanel(showKey);
      } else {
        this.hidePanel();
      }

      // 購入ボタン (up -> down エッジ)
      if (pointer.leftButtonDown() && !this.buyWasDown && this.currentPanel !== null) {
        if (this.isPointInRect(pointer.x, pointer.y, this.panelX, this.panelY + PANEL_H / 2 - 30, BUTTON_W, BUTTON_H)) {
          this.purchase(this.currentPanel);
        }
      }
      this.buyWasDown = pointer.leftButtonDown();
    }
  }

  private getHoveredIcon(x: number, y: number): UpgradeKey | null {
    for (const key of UPGRADE_ORDER) {
      const { x: ix, y: iy } = this.icons[key];
      const dx = x - ix;
      const dy = y - iy;
      if (dx * dx + dy * dy <= ICON_RADIUS * ICON_RADIUS) {
        return key;
      }
    }
    return null;
  }

  private toggleListMode(): void {
    this.listMode = !this.listMode;
    this.hidePanel();
    this.iconContainer.setVisible(!this.listMode);
    this.rowContainer.setVisible(this.listMode);
    this.toggleButtonText.setText(this.listMode ? 'アイコン表示' : '一覧表示');
  }

  // ホバー中のアイコンの直下のパネル位置 (x は画面内に収まるよう clamped)
  private getPanelPosition(key: UpgradeKey): { x: number; y: number } {
    const { x, y } = this.icons[key];
    const panelTopY = y + ICON_RADIUS + PANEL_GAP;
    const panelCY = panelTopY + PANEL_H / 2;
    const panelCX = Math.max(PANEL_W / 2, Math.min(GAME_WIDTH - PANEL_W / 2, x));
    return { x: panelCX, y: panelCY };
  }

  // パネルと子オブジェクトを (cx, cy) に配置する
  private setPanelPosition(cx: number, cy: number): void {
    this.panelBg.setPosition(cx, cy);
    this.panelDescText.setPosition(cx, cy - PANEL_H / 2 + 22);
    this.panelCountText.setPosition(cx, cy - PANEL_H / 2 + 50);
    this.panelCostText.setPosition(cx, cy - PANEL_H / 2 + 76);
    this.buyButton.setPosition(cx, cy + PANEL_H / 2 - 30);
    this.buyButtonText.setPosition(cx, cy + PANEL_H / 2 - 30);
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

    // パネルをホバー中のアイコンの直下に配置
    const pos = this.getPanelPosition(key);
    this.panelX = pos.x;
    this.panelY = pos.y;
    this.setPanelPosition(pos.x, pos.y);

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

  // 購入回数バッジ・コスト表示・一覧行を現在の状態に再表示
  private updateUpgradeDisplay(): void {
    for (const key of UPGRADE_ORDER) {
      const config = UPGRADE[key];
      const purchases = this.upgrades[key];
      const maxed = purchases >= config.maxPurchases;
      const cost = config.coinCost(purchases);
      const canBuy = !maxed && this.coins >= cost;

      this.badgeText[key].setText(String(purchases));
      this.iconCostText[key].setText(maxed ? 'MAX' : `コイン: ${cost}`);

      const row = this.rows[key];
      row.count.setText(
        maxed ? `購入回数: ${purchases}/${config.maxPurchases} (MAX)` : `購入回数: ${purchases}`,
      );
      row.cost.setText(maxed ? 'MAX' : `コイン: ${cost}`);
      row.buyButton.setFillStyle(canBuy ? 0x44aa44 : 0x333355);
      row.buyButtonText.setColor(canBuy ? '#ffffff' : '#888888');
      row.buyButtonText.setText(canBuy ? '購入' : '購入不可');
    }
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
    this.updateUpgradeDisplay();
    if (this.currentPanel === key) {
      this.showPanel(key);
    }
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

// アップグレードの表示順
const UPGRADE_ORDER: UpgradeKey[] = ['attackPower', 'hp', 'attackInterval', 'speed'];

// 表示モード切り替えボタンの位置・サイズ
const TOGGLE_Y = 148;
const TOGGLE_W = 130;
const TOGGLE_H = 30;
// ホバー情報パネルのサイズ (位置はホバー中のアイコンの直下に動的に設定)
const PANEL_W = 300;
const PANEL_H = 160;
// アイコンの底辺からパネルの頂辺までの間隔
const PANEL_GAP = 10;
// 購入ボタンのサイズ
const BUTTON_W = 140;
const BUTTON_H = 40;
// アイコンの半径
const ICON_RADIUS = 30;
// 購入回数バッジの位置オフセット・半径
const BADGE_OFFSET = 18;
const BADGE_RADIUS = 11;
// 一覧表示モードの行
const ROW_W = 440;
const ROW_H = 92;
const ROW_Y: Record<UpgradeKey, number> = {
  attackPower: 215,
  hp: 310,
  attackInterval: 405,
  speed: 500,
};
const ROW_ICON_X = 55;
const ROW_ICON_RADIUS = 16;
const ROW_LABEL_X = 90;
const ROW_COST_X = 255;
const ROW_BUTTON_X = 395;
const ROW_BUTTON_W = 80;
const ROW_BUTTON_H = 36;

// アップグレードの説明
const DESCRIPTIONS: Record<UpgradeKey, string> = {
  attackPower: '攻撃力上昇: 攻撃力の計算値を上昇',
  hp: 'HP上昇量: アイテム取得時のHP増加量を上昇',
  attackInterval: '攻撃間隔: 攻撃間隔レベルの初期値・最大値を上昇',
  speed: '移動速度上昇: 移動速度レベルの初期値・最大値を上昇',
};

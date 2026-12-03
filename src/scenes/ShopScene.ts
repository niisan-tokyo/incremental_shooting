import Phaser from 'phaser';
import { BULLET, DRONE, GAME_WIDTH, GAME_HEIGHT, ITEM, UPGRADE } from '../config';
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

  // 各アップグレードのアイコン位置 (既存のひし形の頂点、貫通弾は攻撃力の右側・攻撃間隔の上側)
  private icons!: Record<UpgradeKey, { x: number; y: number }>;
  // アイコンをクリックして固定されたパネル (ホバーが離れても表示を維持)
  private pinnedPanel: UpgradeKey | null = null;
  private iconWasDown = false;
  // 各アップグレードのアイコン graphics (ロック状態の変化に伴う再描画に使う)
  private iconGraphics!: Record<UpgradeKey, Phaser.GameObjects.Graphics>;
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
    penetrate: false,
    itemRange: false,
    spread: false,
    drone: false,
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

    // シーン開始時にポインタがすでに down 状態のとき (例: shop ボタンクリック中にシーン遷移)、
    // その継続中の down をアイコンクリック (パネル固定) として誤認しないよう、
    // 現在の down 状態初期化する。また固定パネルは新しいシーンではなしにする。
    this.iconWasDown = this.input.mousePointer ? this.input.mousePointer.leftButtonDown() : false;
    this.pinnedPanel = null;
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
    // アップグレードのアイコン位置:
    // 従来の4つはひし形の頂点 (攻撃力・HP・攻撃間隔・速度) をそのまま維持。
    // 貫通弾は攻撃力の右側・攻撃間隔の上側に配置 (攻撃力(240,225)と攻撃間隔(335,320)の
    // 外側に外向く三角形を作る)。
    // アイテム回収範囲は攻撃力の左側・HPの上側に配置 (貫通弾と左右対称)。
    // 同時発射は速力の左側・HPの下側に配置 (下左)、ドローンは攻撃間隔の左側・HPの下側に配置 (下右)。
    const icons: Record<UpgradeKey, { x: number; y: number }> = {
      attackPower: { x: 240, y: 225 },
      hp: { x: 145, y: 320 },
      attackInterval: { x: 335, y: 320 },
      speed: { x: 240, y: 415 },
      penetrate: { x: 335, y: 225 },
      itemRange: { x: 145, y: 225 },
      spread: { x: 145, y: 415 },
      drone: { x: 335, y: 415 },
    };
    this.icons = icons;

    this.iconContainer = this.add.container();
    this.iconGraphics = {} as Record<UpgradeKey, Phaser.GameObjects.Graphics>;
    this.badgeText = {} as Record<UpgradeKey, Phaser.GameObjects.Text>;
    this.iconCostText = {} as Record<UpgradeKey, Phaser.GameObjects.Text>;

    for (const key of UPGRADE_ORDER) {
      const { x, y } = this.icons[key];

      const g = this.add.graphics();
      g.fillStyle(UPGRADE_COLORS[key]);
      g.fillCircle(x, y, ICON_RADIUS);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(x, y, ICON_RADIUS);
      this.iconContainer.add(g);
      this.iconGraphics[key] = g;

      const label = this.add.text(x, y, UPGRADE_LABELS[key], {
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
    this.rowContainer = this.add.container();
    this.rowContainer.setVisible(false);
    this.rows = {} as Record<UpgradeKey, { bg: Phaser.GameObjects.Rectangle; circle: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text; desc: Phaser.GameObjects.Text; count: Phaser.GameObjects.Text; cost: Phaser.GameObjects.Text; buyButton: Phaser.GameObjects.Rectangle; buyButtonText: Phaser.GameObjects.Text }>;

    for (const key of UPGRADE_ORDER) {
      const y = ROW_Y[key];

      const bg = this.add.rectangle(GAME_WIDTH / 2, y, ROW_W, ROW_H, 0x222233, 0.9);
      bg.setOrigin(0.5, 0.5);
      this.rowContainer.add(bg);

      const circle = this.add.graphics();
      circle.fillStyle(UPGRADE_COLORS[key]);
      circle.fillCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
      circle.lineStyle(1, 0xffffff, 1);
      circle.strokeCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
      this.rowContainer.add(circle);

      const label = this.add.text(ROW_LABEL_X, y - 16, UPGRADE_ROW_LABELS[key], {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ffffff',
      });
      label.setOrigin(0, 0.5);
      this.rowContainer.add(label);

      const desc = this.add.text(ROW_LABEL_X, y + 4, UPGRADE_ROW_DESCS[key], {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#aaaaaa',
      });
      desc.setOrigin(0, 0.5);
      this.rowContainer.add(desc);

      const count = this.add.text(ROW_LABEL_X, y + 20, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#ffffff',
      });
      count.setOrigin(0, 0.5);
      this.rowContainer.add(count);

      const cost = this.add.text(ROW_COST_X, y - 16, '', {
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
      // 他アイコンの hover に奪われず購入ボタンが使えるようにする)。
      // パネル外・ホバーなしの場合はクリックで固定したパネル (pinnedPanel) を維持表示。
      let showKey: UpgradeKey | null;
      if (this.currentPanel !== null && this.isPointInRect(pointer.x, pointer.y, this.panelX, this.panelY, PANEL_W, PANEL_H)) {
        showKey = this.currentPanel;
      } else {
        const hovered = this.getHoveredIcon(pointer.x, pointer.y);
        showKey = hovered ?? this.pinnedPanel;
      }
      if (showKey !== null) {
        this.showPanel(showKey);
      } else {
        this.hidePanel();
      }

      // アイコンクリック (up -> down エッジ): アイコンをクリックするとパネルを固定し、
      // ホバーが離れても表示を維持する。パネル外 (空白) をクリックすると固定を解除。
      // パネル内 (購入ボタンなど) のクリックでは固定状態を変えない。
      if (pointer.leftButtonDown() && !this.iconWasDown) {
        const inPanel =
          this.currentPanel !== null &&
          this.isPointInRect(pointer.x, pointer.y, this.panelX, this.panelY, PANEL_W, PANEL_H);
        if (!inPanel) {
          const hovered = this.getHoveredIcon(pointer.x, pointer.y);
          if (hovered !== null) {
            this.pinnedPanel = hovered;
          } else if (this.pinnedPanel !== null) {
            this.pinnedPanel = null;
          }
        }
      }
      this.iconWasDown = pointer.leftButtonDown();

      // 購入ボタン (up -> down エッジ)
      if (pointer.leftButtonDown() && !this.buyWasDown && this.currentPanel !== null) {
        if (this.isPointInRect(pointer.x, pointer.y, this.panelX, this.panelY + PANEL_H / 2 - 30, BUTTON_W, BUTTON_H)) {
          this.purchase(this.currentPanel);
        }
      }
      this.buyWasDown = pointer.leftButtonDown();
    }
  }

  // 貫通弾は攻撃力 3 回の購入が条件までロック (グレー表示でホバー不可)
  private isLocked(key: UpgradeKey): boolean {
    return key === 'penetrate' && this.upgrades.attackPower < 3;
  }

  private getHoveredIcon(x: number, y: number): UpgradeKey | null {
    for (const key of UPGRADE_ORDER) {
      if (this.isLocked(key)) continue;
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
    const locked = this.isLocked(key);
    const canBuy = !maxed && !locked && this.coins >= cost;

    const desc = locked
      ? `貫通弾: 攻撃力 3 回の購入が必要 (現在 ${this.upgrades.attackPower} 回)`
      : DESCRIPTIONS[key];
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
    this.pinnedPanel = null;
    this.panelBg.setVisible(false);
    this.panelDescText.setVisible(false);
    this.panelCountText.setVisible(false);
    this.panelCostText.setVisible(false);
    this.buyButton.setVisible(false);
    this.buyButtonText.setVisible(false);
  }

  // 購入回数バッジ・コスト表示・アイコン色・一覧行を現在の状態に再表示
  private updateUpgradeDisplay(): void {
    for (const key of UPGRADE_ORDER) {
      const config = UPGRADE[key];
      const purchases = this.upgrades[key];
      const maxed = purchases >= config.maxPurchases;
      const cost = config.coinCost(purchases);
      const locked = this.isLocked(key);
      const canBuy = !maxed && !locked && this.coins >= cost;

      this.badgeText[key].setText(String(purchases));
      this.iconCostText[key].setText(maxed ? 'MAX' : `コイン: ${cost}`);
      this.drawIcon(key, locked ? LOCKED_COLOR : UPGRADE_COLORS[key]);

      const row = this.rows[key];
      row.count.setText(
        maxed ? `購入回数: ${purchases}/${config.maxPurchases} (MAX)` : `購入回数: ${purchases}`,
      );
      row.cost.setText(maxed ? 'MAX' : `コイン: ${cost}`);
      row.buyButton.setFillStyle(canBuy ? 0x44aa44 : 0x333355);
      row.buyButtonText.setColor(canBuy ? '#ffffff' : '#888888');
      row.buyButtonText.setText(canBuy ? '購入' : '購入不可');
      this.drawRowCircle(key, locked ? LOCKED_COLOR : UPGRADE_COLORS[key]);
    }
  }

  // アップグレードアイコンを指定色で描画 (ロック時はグレー)
  private drawIcon(key: UpgradeKey, color: number): void {
    const { x, y } = this.icons[key];
    const g = this.iconGraphics[key];
    g.clear();
    g.fillStyle(color);
    g.fillCircle(x, y, ICON_RADIUS);
    g.lineStyle(2, 0xffffff, 1);
    g.strokeCircle(x, y, ICON_RADIUS);
  }

  // 一覧表示モードの行アイコンを指定色で描画 (ロック時はグレー)
  private drawRowCircle(key: UpgradeKey, color: number): void {
    const y = ROW_Y[key];
    const g = this.rows[key].circle;
    g.clear();
    g.fillStyle(color);
    g.fillCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
    g.lineStyle(1, 0xffffff, 1);
    g.strokeCircle(ROW_ICON_X, y, ROW_ICON_RADIUS);
  }

  private purchase(key: UpgradeKey): void {
    const upgrades = this.upgrades;
    const config = UPGRADE[key];
    if (upgrades[key] >= config.maxPurchases) return;
    if (this.isLocked(key)) return;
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
const UPGRADE_ORDER: UpgradeKey[] = ['attackPower', 'hp', 'attackInterval', 'speed', 'penetrate', 'itemRange', 'spread', 'drone'];

// アップグレードのアイコンラベル (短縮)
const UPGRADE_LABELS: Record<UpgradeKey, string> = {
  attackPower: '攻撃',
  hp: 'HP',
  attackInterval: '間隔',
  speed: '速度',
  penetrate: '貫通',
  itemRange: '回収',
  spread: '同時',
  drone: 'ドローン',
};

// アップグレードのアイコン色
const UPGRADE_COLORS: Record<UpgradeKey, number> = {
  attackPower: ITEM.colors.attack,
  hp: ITEM.colors.hp,
  attackInterval: ITEM.colors.attackInterval,
  speed: ITEM.colors.speed,
  penetrate: BULLET.penetrateColor,
  itemRange: ITEM.pickupColor,
  spread: BULLET.color,
  drone: DRONE.color,
};

// 一覧表示モードの行ラベル・説明
const UPGRADE_ROW_LABELS: Record<UpgradeKey, string> = {
  attackPower: '攻撃力上昇',
  hp: 'HP上昇量',
  attackInterval: '攻撃間隔',
  speed: '移動速度上昇',
  penetrate: '貫通弾',
  itemRange: 'アイテム回収範囲',
  spread: '同時発射',
  drone: 'ドローン',
};

const UPGRADE_ROW_DESCS: Record<UpgradeKey, string> = {
  attackPower: '攻撃力の計算値を上昇',
  hp: 'アイテム取得時のHP増加量を上昇',
  attackInterval: '攻撃間隔レベルの初期値・最大値を上昇',
  speed: '移動速度レベルの初期値・最大値を上昇',
  penetrate: '弾は敵を貫通し、残りの攻撃力で直進',
  itemRange: 'アイテムの回収範囲を(1+購入回数)倍にする',
  spread: '前方60度に2*回数+1発を等間隔で発射',
  drone: '自機に追従し、自機と同数の弾を発射',
};

// ロック状態 (購入条件未達の貫通弾) のアイコン色
const LOCKED_COLOR = 0x555555;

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
// 一覧表示モードの行 (アップグレード 8 種類を 640px の画面に収めるため行高は 50)
const ROW_W = 440;
const ROW_H = 50;
const ROW_Y: Record<UpgradeKey, number> = {
  attackPower: 190,
  hp: 245,
  attackInterval: 300,
  speed: 355,
  penetrate: 410,
  itemRange: 465,
  spread: 520,
  drone: 575,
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
  penetrate: '貫通弾: 弾は敵を貫通し、残りの攻撃力で直進',
  itemRange: 'アイテム回収範囲: 回収範囲を(1+購入回数)倍にする',
  spread: '同時発射: 前方60度に2*回数+1発を等間隔で発射',
  drone: 'ドローン: 自機に追従し、自機と同数の弾を発射',
};

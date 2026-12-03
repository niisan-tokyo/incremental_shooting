import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, STAGES, StageId } from '../config';
import { CoinStore } from '../utils/CoinStore';
import { StageStore } from '../utils/StageStore';

// タイトル画面。ステージ (stage1 / stage2) を選択して START でゲームを開始する。
// menu は [stage1, stage2, start, shop] の順。stage2 は stage1 クリアまで locked。
// メニューはマウスクリック (pointer の位置判定) とキー操作 (上/下 + Enter、1/2) で選択する
const TITLE_Y = 90;
const STAGE1_Y = 190;
const STAGE2_Y = 260;
const SELECTED_Y = 305;
const START_Y = 350;
const SHOP_Y = 420;
const COINS_Y = GAME_HEIGHT - 60;
const RECT_WIDTH = 160;
const RECT_HEIGHT = 44;

type MenuId = 'stage1' | 'stage2' | 'start' | 'shop';

export class TitleScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private stage1Text!: Phaser.GameObjects.Text;
  private stage2Text!: Phaser.GameObjects.Text;
  private startText!: Phaser.GameObjects.Text;
  private shopText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private selectedStageText!: Phaser.GameObjects.Text;
  private lockText!: Phaser.GameObjects.Text;
  private stage1Rect!: Phaser.GameObjects.Rectangle;
  private stage2Rect!: Phaser.GameObjects.Rectangle;
  private startRect!: Phaser.GameObjects.Rectangle;
  private shopRect!: Phaser.GameObjects.Rectangle;
  private menu: Array<{ id: MenuId; y: number }> = [
    { id: 'stage1', y: STAGE1_Y },
    { id: 'stage2', y: STAGE2_Y },
    { id: 'start', y: START_Y },
    { id: 'shop', y: SHOP_Y },
  ];
  private selected = 0; // menu 中の選択インデックス
  private selectedStage: StageId = 'stage1'; // START で開始するステージ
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
    this.titleText = this.add.text(GAME_WIDTH / 2, TITLE_Y, 'SHOOTING GAME', {
      fontFamily: 'monospace',
      fontSize: '40px',
      color: '#ffffff',
    });
    this.titleText.setOrigin(0.5, 0.5);

    this.stage1Text = this.add.text(GAME_WIDTH / 2, STAGE1_Y, STAGES.stage1.name, {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#ffffff',
    });
    this.stage1Text.setOrigin(0.5, 0.5);

    this.stage2Text = this.add.text(GAME_WIDTH / 2, STAGE2_Y, STAGES.stage2.name, {
      fontFamily: 'monospace',
      fontSize: '28px',
      color: '#ffffff',
    });
    this.stage2Text.setOrigin(0.5, 0.5);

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

    this.stage1Rect = this.add.rectangle(GAME_WIDTH / 2, STAGE1_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.stage2Rect = this.add.rectangle(GAME_WIDTH / 2, STAGE2_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.startRect = this.add.rectangle(GAME_WIDTH / 2, START_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.shopRect = this.add.rectangle(GAME_WIDTH / 2, SHOP_Y, RECT_WIDTH, RECT_HEIGHT, 0x333355, 0.3);
    this.stage1Rect.setOrigin(0.5, 0.5);
    this.stage2Rect.setOrigin(0.5, 0.5);
    this.startRect.setOrigin(0.5, 0.5);
    this.shopRect.setOrigin(0.5, 0.5);

    this.lockText = this.add.text(GAME_WIDTH / 2 + RECT_WIDTH / 2 + 20, STAGE2_Y, 'LOCKED', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ff4444',
    });
    this.lockText.setOrigin(0, 0.5);

    this.selectedStageText = this.add.text(GAME_WIDTH / 2, SELECTED_Y, '', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ffff44',
    });
    this.selectedStageText.setOrigin(0.5, 0.5);

    this.coinsText = this.add.text(GAME_WIDTH / 2, COINS_Y, `Coins: ${CoinStore.load()}`, {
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
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, this.menu[0].y, RECT_WIDTH, RECT_HEIGHT)) {
      this.selectStage('stage1');
      return;
    }
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, this.menu[1].y, RECT_WIDTH, RECT_HEIGHT)) {
      this.selectStage('stage2');
      return;
    }
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, this.menu[2].y, RECT_WIDTH, RECT_HEIGHT)) {
      this.startGame(this.selectedStage);
      return;
    }
    if (this.isPointInRect(pointer.x, pointer.y, GAME_WIDTH / 2, this.menu[3].y, RECT_WIDTH, RECT_HEIGHT)) {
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
    this.keys.up.on('down', () => this.moveSelection(-1));
    this.keys.down.on('down', () => this.moveSelection(1));
    this.keys.enter.on('down', () => this.confirm());
    this.keys.one.on('down', () => this.selectStage('stage1'));
    this.keys.two.on('down', () => this.selectStage('stage2'));
  }

  // 選択 (stage1/stage2) はステージの選択、start/shop はそのまま実行
  private confirm(): void {
    if (!this.scene.isActive('TitleScene')) return;
    const id = this.menu[this.selected].id;
    if (id === 'stage1' || id === 'stage2') {
      if (id === 'stage2' && !this.isRowEnabled('stage2')) return;
      this.selectStage(id);
    } else if (id === 'start') {
      this.startGame(this.selectedStage);
    } else if (id === 'shop') {
      this.openShop();
    }
  }

  // 指定のステージを選択 (locked の stage2 は無視)
  private selectStage(stageId: StageId): void {
    if (!this.scene.isActive('TitleScene')) return;
    if (stageId === 'stage2' && !this.isRowEnabled('stage2')) return;
    const index = this.menu.findIndex((m) => m.id === stageId);
    if (index === -1) return;
    this.setSelection(index);
  }

  private startGame(stageId: StageId): void {
    if (!this.scene.isActive('TitleScene')) return; // シーン終了後のキー残存による誤操作を防ぐ
    this.scene.start('MainScene', { stage: stageId });
  }

  private openShop(): void {
    if (!this.scene.isActive('TitleScene')) return;
    this.scene.start('ShopScene');
  }

  // 選択位置を移動 (locked の行を飛ばして移動)
  private moveSelection(dir: number): void {
    if (!this.scene.isActive('TitleScene')) return;
    const n = this.menu.length;
    let next = this.selected;
    for (let i = 0; i < n; i++) {
      next = ((next + dir) % n + n) % n;
      if (this.isRowEnabled(this.menu[next].id)) break;
    }
    this.setSelection(next);
  }

  private setSelection(index: number): void {
    this.selected = index;
    const id = this.menu[index].id;
    if (id === 'stage1') {
      this.selectedStage = 'stage1';
    } else if (id === 'stage2') {
      this.selectedStage = 'stage2';
    }
    this.updateSelection();
  }

  // 行が選択可能か (stage1 / start / shop は常に可能、stage2 は stage1 クリア後に可能)
  private isRowEnabled(id: MenuId): boolean {
    if (id === 'stage1' || id === 'start' || id === 'shop') {
      return true;
    }
    if (id === 'stage2') {
      return StageStore.isUnlocked('stage2');
    }
    return false;
  }

  private updateSelection(): void {
    const selectedId = this.menu[this.selected].id;

    this.stage1Rect.setAlpha(selectedId === 'stage1' ? 0.9 : 0.3);
    this.stage1Text.setColor(selectedId === 'stage1' ? '#ffff44' : '#ffffff');

    if (!this.isRowEnabled('stage2')) {
      this.stage2Rect.setAlpha(0.15);
      this.stage2Text.setColor('#666666');
      this.lockText.setVisible(true);
    } else {
      this.stage2Rect.setAlpha(selectedId === 'stage2' ? 0.9 : 0.3);
      this.stage2Text.setColor(selectedId === 'stage2' ? '#ffff44' : '#ffffff');
      this.lockText.setVisible(false);
    }

    this.startRect.setAlpha(selectedId === 'start' ? 0.9 : 0.3);
    this.startText.setColor(selectedId === 'start' ? '#ffff44' : '#ffffff');

    this.shopRect.setAlpha(selectedId === 'shop' ? 0.9 : 0.3);
    this.shopText.setColor(selectedId === 'shop' ? '#ffff44' : '#ffffff');

    this.selectedStageText.setText(`Stage: ${STAGES[this.selectedStage].name}`);
  }

  private isPointInRect(x: number, y: number, cx: number, cy: number, w: number, h: number): boolean {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }
}

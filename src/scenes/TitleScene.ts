import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, STAGES, STAGE_ORDER, StageId } from '../config';
import { CoinStore } from '../utils/CoinStore';
import { StageStore } from '../utils/StageStore';
import { resetAll } from '../utils/DebugTools';

// タイトル画面。ステージ (stage1 / stage2 / stage3 / stage4) を横アイコンで選択して START でゲームを開始する。
// menu は [stage1, stage2, stage3, stage4, start, shop] の順。stage2 は stage1 クリアまで locked、stage3 は stage2 クリアまで、stage4 は stage3 クリアまで locked。
// メニューはマウスクリック (pointer の位置判定) とキー操作 (左右 + Enter、1/2/3/4) で選択する。
// ステージは STAGE_ORDER をもとに横に並ぶため、ステージを増やしても縦方向の幅は増えず、追加するだけで対応できる。
const TITLE_Y = 90;
const STAGE_Y = 200;
const SELECTED_Y = 300;
const START_Y = 340;
const SHOP_Y = 400;
const COINS_Y = GAME_HEIGHT - 60;
const RECT_WIDTH = 160;
const RECT_HEIGHT = 44;
const STAGE_BOX_WIDTH = 100;
const STAGE_BOX_HEIGHT = 80;
const STAGE_BOX_GAP = 20;
const STAGE_COUNT = STAGE_ORDER.length;
const STAGE_TOTAL_WIDTH = STAGE_COUNT * STAGE_BOX_WIDTH + (STAGE_COUNT - 1) * STAGE_BOX_GAP;
const STAGE_START_X = (GAME_WIDTH - STAGE_TOTAL_WIDTH) / 2;

function stageBoxX(index: number): number {
  return STAGE_START_X + STAGE_BOX_WIDTH / 2 + index * (STAGE_BOX_WIDTH + STAGE_BOX_GAP);
}

type MenuId = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'start' | 'shop';

export class TitleScene extends Phaser.Scene {
  private titleText!: Phaser.GameObjects.Text;
  private startText!: Phaser.GameObjects.Text;
  private shopText!: Phaser.GameObjects.Text;
  private coinsText!: Phaser.GameObjects.Text;
  private debugText!: Phaser.GameObjects.Text;
  private selectedStageText!: Phaser.GameObjects.Text;
  private stageRects: Phaser.GameObjects.Rectangle[] = [];
  private stageTexts: Phaser.GameObjects.Text[] = [];
  private stageLockTexts: Phaser.GameObjects.Text[] = [];
  private startRect!: Phaser.GameObjects.Rectangle;
  private shopRect!: Phaser.GameObjects.Rectangle;
  private menu: Array<{ id: MenuId; x: number; y: number; w: number; h: number }> = [
    ...STAGE_ORDER.map((id, i) => ({
      id,
      x: stageBoxX(i),
      y: STAGE_Y,
      w: STAGE_BOX_WIDTH,
      h: STAGE_BOX_HEIGHT,
    })),
    { id: 'start', x: GAME_WIDTH / 2, y: START_Y, w: RECT_WIDTH, h: RECT_HEIGHT },
    { id: 'shop', x: GAME_WIDTH / 2, y: SHOP_Y, w: RECT_WIDTH, h: RECT_HEIGHT },
  ];
  private selected = 0; // menu 中の選択インデックス
  private selectedStage: StageId = 'stage1'; // START で開始するステージ
  private keys!: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
    one: Phaser.Input.Keyboard.Key;
    two: Phaser.Input.Keyboard.Key;
    three: Phaser.Input.Keyboard.Key;
    four: Phaser.Input.Keyboard.Key;
    reset: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super('TitleScene');
  }

  create(): void {
    // create() が再スタート (scene.start) でも再度呼ばれるため、前回-boot で作った
    // オブジェクトを破棄し配列をリセットする。否则古いオブジェクトのテクスチャは
    // 消えているのに配列から参照され、updateSelection() でクラッシュする。
    this.destroyObjects();
    this.titleText = this.add.text(GAME_WIDTH / 2, TITLE_Y, 'SHOOTING GAME', {
      fontFamily: 'monospace',
      fontSize: '40px',
      color: '#ffffff',
    });
    this.titleText.setOrigin(0.5, 0.5);

    // ステージアイコン (横に並ぶ)。番号 = ステージ番号 (STAGE_ORDER のインデックス + 1)
    STAGE_ORDER.forEach((id, i) => {
      const x = stageBoxX(i);
      const rect = this.add.rectangle(x, STAGE_Y, STAGE_BOX_WIDTH, STAGE_BOX_HEIGHT, 0x333355, 0.3);
      rect.setOrigin(0.5, 0.5);
      this.stageRects.push(rect);

      const text = this.add.text(x, STAGE_Y, String(i + 1), {
        fontFamily: 'monospace',
        fontSize: '36px',
        color: '#ffffff',
      });
      text.setOrigin(0.5, 0.5);
      this.stageTexts.push(text);

      const lockText = this.add.text(x, STAGE_Y + 24, 'LOCKED', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ff4444',
      });
      lockText.setOrigin(0.5, 0.5);
      lockText.setVisible(false);
      this.stageLockTexts.push(lockText);
    });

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

    this.debugText = this.add.text(16, 16, this.buildDebugCommands().join('\n'), {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#888888',
    });
    this.debugText.setOrigin(0, 0);

    this.setupInput();
    this.updateSelection();
  }

  // 前回-boot で作成したオブジェクトをすべて破棄し、配列を空にする (シーン再スタート対策)
  private destroyObjects(): void {
    for (const rect of this.stageRects) {
      rect.destroy();
    }
    for (const text of this.stageTexts) {
      text.destroy();
    }
    for (const text of this.stageLockTexts) {
      text.destroy();
    }
    if (this.startRect) this.startRect.destroy();
    if (this.shopRect) this.shopRect.destroy();
    if (this.titleText) this.titleText.destroy();
    if (this.startText) this.startText.destroy();
    if (this.shopText) this.shopText.destroy();
    if (this.selectedStageText) this.selectedStageText.destroy();
    if (this.coinsText) this.coinsText.destroy();
    if (this.debugText) this.debugText.destroy();
    this.stageRects = [];
    this.stageTexts = [];
    this.stageLockTexts = [];
  }

  // タイトル画面左上に表示するデバッグコマンド一覧。
  // 現在のビルドで実行可能なものだけを表示 (開発環境限定のコイン追加は prod では省略)。
  private buildDebugCommands(): string[] {
    const lines = ['[Debug]', 'X: 全リセット', 'F: 自動発射'];
    if (import.meta.env.DEV) {
      lines.push('C: デバッグコイン');
    }
    return lines;
  }

  update(): void {
    const pointer = this.input.mousePointer;
    if (!pointer || !pointer.leftButtonDown()) {
      return;
    }
    for (const item of this.menu) {
      if (!this.isPointInRect(pointer.x, pointer.y, item.x, item.y, item.w, item.h)) {
        continue;
      }
      if (item.id === 'stage1' || item.id === 'stage2' || item.id === 'stage3' || item.id === 'stage4') {
        this.selectStage(item.id);
      } else if (item.id === 'start') {
        this.startGame(this.selectedStage);
      } else if (item.id === 'shop') {
        this.openShop();
      }
      return;
    }
  }

  // create() がシーン再スタートでも再度呼ばれる。キーはシーン停止時にリセットされるため、
  // 毎回新しくキーを追加して listener を設定する (重複しない)。
  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }

    const KeyCodes = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: keyboard.addKey(KeyCodes.LEFT),
      right: keyboard.addKey(KeyCodes.RIGHT),
      enter: keyboard.addKey(KeyCodes.ENTER),
      one: keyboard.addKey(KeyCodes.ONE),
      two: keyboard.addKey(KeyCodes.TWO),
      three: keyboard.addKey(KeyCodes.THREE),
      four: keyboard.addKey(KeyCodes.FOUR),
      reset: keyboard.addKey(KeyCodes.X),
    };
    this.keys.left.on('down', () => this.moveSelection(-1));
    this.keys.right.on('down', () => this.moveSelection(1));
    this.keys.enter.on('down', () => this.confirm());
    this.keys.one.on('down', () => this.selectStage('stage1'));
    this.keys.two.on('down', () => this.selectStage('stage2'));
    this.keys.three.on('down', () => this.selectStage('stage3'));
    this.keys.four.on('down', () => this.selectStage('stage4'));
    this.keys.reset.on('down', () => this.resetGame());
  }

  // 選択 (stage1/stage2/stage3/stage4) はステージの選択、start/shop はそのまま実行
  private confirm(): void {
    if (!this.scene.isActive('TitleScene')) return;
    const id = this.menu[this.selected].id;
    if (id === 'stage1' || id === 'stage2' || id === 'stage3' || id === 'stage4') {
      if (!this.isRowEnabled(id)) return;
      this.selectStage(id);
    } else if (id === 'start') {
      this.startGame(this.selectedStage);
    } else if (id === 'shop') {
      this.openShop();
    }
  }

  // 指定のステージを選択 (locked なステージは無視)
  private selectStage(stageId: StageId): void {
    if (!this.scene.isActive('TitleScene')) return;
    if (!this.isRowEnabled(stageId)) return;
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

  // 全リセット (Xキー)。ステージクリア状況・コイン・アップグレードをすべて削除し初期状態にする
  private resetGame(): void {
    if (!this.scene.isActive('TitleScene')) return;
    resetAll();
    this.coinsText.setText(`Coins: ${CoinStore.load()}`);
    this.updateSelection();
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
    if (id === 'stage1' || id === 'stage2' || id === 'stage3' || id === 'stage4') {
      this.selectedStage = id;
    }
    this.updateSelection();
  }

  // 行が選択可能か (stage1 / start / shop は常に可能、stage2 は stage1 クリア後に可能、stage3 は stage2 クリア後に可能)
  private isRowEnabled(id: MenuId): boolean {
    if (id === 'stage1' || id === 'start' || id === 'shop') {
      return true;
    }
    return StageStore.isUnlocked(id);
  }

  private updateSelection(): void {
    const selectedId = this.menu[this.selected].id;

    STAGE_ORDER.forEach((id, i) => {
      const rect = this.stageRects[i];
      const text = this.stageTexts[i];
      const lockText = this.stageLockTexts[i];
      if (!this.isRowEnabled(id)) {
        rect.setAlpha(0.15);
        text.setColor('#666666');
        lockText.setVisible(true);
      } else {
        rect.setAlpha(selectedId === id ? 0.9 : 0.3);
        text.setColor(selectedId === id ? '#ffff44' : '#ffffff');
        lockText.setVisible(false);
      }
    });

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

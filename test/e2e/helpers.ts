// E2E テスト用 page ヘルパー。
// 注: page.mouse.click は down/up が 1 フレーム内で終わるため Phaser の leftButtonDown() が
// 一度も true にならずボタン操作がトリガーされない。必ず slowClick (down -> 80ms -> up) を使う。

import type { Page } from 'puppeteer';
import { StageId } from '../../src/config';

// タイトル画面のボタン位置 (TitleScene)。
// ステージは横に並ぶ (STAGE_BOX_WIDTH=100, STAGE_BOX_GAP=20, 全幅 460px 中心配置):
// stage1=(60,200) / stage2=(180,200) / stage3=(300,200) / stage4=(420,200)。
// start / shop は中央 (x=240) に縦に並ぶ。
export const STAGE1_BTN = { x: 60, y: 200 };
export const STAGE2_BTN = { x: 180, y: 200 };
export const STAGE3_BTN = { x: 300, y: 200 };
export const STAGE4_BTN = { x: 420, y: 200 };
export const START_BTN = { x: 240, y: 340 };
export const SHOP_BTN = { x: 240, y: 400 };

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export async function slowClick(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await sleep(80);
  await page.mouse.up();
}

export async function waitForGameReady(page: Page, timeout = 15000): Promise<void> {
  await page.waitForFunction(
    () => window.__game !== undefined && window.__game.isBooted,
    { timeout },
  );
}

export async function waitForScene(page: Page, name: string, timeout = 10000): Promise<void> {
  await page.waitForFunction(
    (sceneName: string) => window.__game.scene.isActive(sceneName),
    { timeout },
    name,
  );
}

// localStorage を初期化 (テスト間で状態が漏れないようにする)
export async function clearStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.clear();
  });
}

// localStorage に初期値を設定 (シーン遷移前に呼ぶ。store はシーン create で読む)
export async function setStorage(
  page: Page,
  values: Record<string, unknown>,
): Promise<void> {
  await page.evaluate((vals: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(vals)) {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
  }, values);
}

// シーンインスタンスから値を取り出す (TS の private は実行時に存在するため直接参照可)。
// puppeteer v26 では evaluate の引数として関数を渡せないため、関数の source を文字列化して
// page 側で再構築する。
export async function getSceneState<T>(page: Page, sceneName: string, selector: (scene: unknown) => T): Promise<T> {
  return page.evaluate(
    (name: string, selectorSource: string) => {
      const scene = window.__game.scene.getScene(name);
      if (scene === null) {
        throw new Error(`scene ${name} not found`);
      }
      const selector = new Function('scene', `return (${selectorSource})`);
      return selector()(scene);
    },
    sceneName,
    selector.toString(),
  );
}

// シーン内の Text オブジェクトのテキストを取得 (パス: 'badgeText.speed' / 'rows.attackPower.count' 等)
export async function getSceneText(page: Page, sceneName: string, path: string): Promise<string> {
  return page.evaluate(
    (name: string, path: string) => {
      const scene = window.__game.scene.getScene(name);
      if (scene === null) {
        throw new Error(`scene ${name} not found`);
      }
      let cur: unknown = scene;
      for (const part of path.split('.')) {
        cur = (cur as Record<string, unknown>)[part];
      }
      return (cur as { text: string }).text;
    },
    sceneName,
    path,
  );
}

// アップグレードアイコンの塗り込み色を取得 (Phaser Graphics の commandBuffer から最後の fillStyle を読む)
export async function getIconColor(page: Page, key: string): Promise<number> {
  return page.evaluate(
    (name: string, key: string) => {
      const scene = window.__game.scene.getScene(name);
      if (scene === null) {
        throw new Error(`scene ${name} not found`);
      }
      const g = (scene as unknown as { iconGraphics: Record<string, { commandBuffer: number[] }> }).iconGraphics[key];
      // FILL_STYLE コマンド (コード 7) を探し、その次の要素が色
      const buf = g.commandBuffer;
      for (let i = 0; i < buf.length; i++) {
        if (buf[i] === 7 && buf[i + 1] > 0x100000) {
          return buf[i + 1];
        }
      }
      throw new Error(`no fill style in icon ${key}`);
    },
    'ShopScene',
    key,
  );
}

// タイトル画面からショップへ
export async function openShop(page: Page): Promise<void> {
  await slowClick(page, SHOP_BTN.x, SHOP_BTN.y);
  await waitForScene(page, 'ShopScene');
}

// タイトル画面からゲームへ (選択済みステージで開始)
export async function startGame(page: Page): Promise<void> {
  await slowClick(page, START_BTN.x, START_BTN.y);
  await waitForScene(page, 'MainScene');
}

// タイトル画面のステージボタンをクリックしてステージを選択
export async function selectStage(page: Page, stageId: StageId): Promise<void> {
  const btn =
    stageId === 'stage1' ? STAGE1_BTN :
    stageId === 'stage2' ? STAGE2_BTN :
    stageId === 'stage3' ? STAGE3_BTN :
    STAGE4_BTN;
  await slowClick(page, btn.x, btn.y);
  await sleep(100);
}

// タイトル画面から指定ステージでゲームへ (ステージ選択 → start クリック)
export async function startGameWithStage(page: Page, stageId: StageId): Promise<void> {
  await selectStage(page, stageId);
  await slowClick(page, START_BTN.x, START_BTN.y);
  await waitForScene(page, 'MainScene');
}

// ショップ画面のアイコンに hover する (パネル表示)
// アイコン位置: 従来の4つはひし形の頂点 (攻撃力・HP・攻撃間隔・速度)、
// 貫通弾は攻撃力の右側・攻撃間隔の上側 (外向き三角形の第3頂点)、
// アイテム回収範囲は攻撃力の左側・HPの上側 (貫通弾と左右対称)
export const ICONS = {
  attackPower: { x: 240, y: 225 },
  hp: { x: 145, y: 320 },
  attackInterval: { x: 335, y: 320 },
  speed: { x: 240, y: 415 },
  penetrate: { x: 335, y: 225 },
  itemRange: { x: 145, y: 225 },
  spread: { x: 145, y: 415 },
  drone: { x: 335, y: 415 },
} as const;

export async function hoverIcon(page: Page, key: keyof typeof ICONS): Promise<void> {
  // 先に中立的な位置 (240, 100) へ移動する。
  // パネル優先の hover 判定により、前回のパネルが次のアイコンを覆っている場合、
  // パネルが引き継がれ、そのままアイコンへ移動してもパネルが切り替わらないため。
  await page.mouse.move(240, 100);
  await sleep(100);
  const { x, y } = ICONS[key];
  await page.mouse.move(x, y);
  await sleep(100);
}

// ホバー中のパネルの購入ボタンをクリック (panel の buyButton: (panelX, panelY + PANEL_H/2 - 30))
// PANEL_H = 160, BUTTON_Y_OFFSET = 30 なので panelY + 80 - 30
export async function clickPanelBuyButton(page: Page): Promise<void> {
  const pos = await getSceneState(page, 'ShopScene', (s) => {
    const scene = s as { panelX: number; panelY: number };
    return { x: scene.panelX, y: scene.panelY + 80 - 30 };
  });
  await slowClick(page, pos.x, pos.y);
}

// 一覧表示モードの行的購入ボタン (ROW_BUTTON_X = 395, ROW_Y により各アップグレードの y)
export const ROW_BUTTONS = {
  attackPower: { x: 395, y: 190 },
  hp: { x: 395, y: 245 },
  attackInterval: { x: 395, y: 300 },
  speed: { x: 395, y: 355 },
  penetrate: { x: 395, y: 410 },
  itemRange: { x: 395, y: 465 },
  spread: { x: 395, y: 520 },
  drone: { x: 395, y: 575 },
} as const;

export async function clickRowBuyButton(page: Page, key: keyof typeof ROW_BUTTONS): Promise<void> {
  const { x, y } = ROW_BUTTONS[key];
  await slowClick(page, x, y);
}

// 表示モード切り替えボタン (240, 148)
export async function toggleListMode(page: Page): Promise<void> {
  await slowClick(page, 240, 148);
  await sleep(100);
}

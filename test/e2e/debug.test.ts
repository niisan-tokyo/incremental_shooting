import { describe, it, expect } from './framework';
import { COIN, STAGE, UPGRADE } from '../../src/config';
import {
  clearStorage,
  getSceneState,
  setStorage,
  sleep,
  startGameWithStage,
  waitForGameReady,
  waitForScene,
} from './helpers';

// デバッグ機能 (自動発射・全リセット) の検証。
// 注: e2e は production ビルドで動くため、開発環境限定のデバッグコインフォームは対象外。
describe('Debug features', () => {
  it('自動発射 (F): off で弾が出ず、on で手動入力なしでも弾が出る', async ({ page }) => {
    await clearStorage(page);
    await startGameWithStage(page, 'stage1');
    await sleep(1500);
    const off = await getSceneState(page, 'MainScene', (s) =>
      (s as { bullets: { getChildren: () => unknown[] } }).bullets.getChildren().length,
    );
    expect(off).toBe(0);

    await page.keyboard.press('f');
    await sleep(2000);
    const on = await getSceneState(page, 'MainScene', (s) =>
      (s as { bullets: { getChildren: () => unknown[] } }).bullets.getChildren().length,
    );
    expect(on).toBeGreaterThan(0);

    const visible = await getSceneState(page, 'MainScene', (s) =>
      (s as { autoFireText: { visible: boolean } }).autoFireText.visible,
    );
    expect(visible).toBe(true);
  });

  it('全リセット (X) タイトル画面: コイン・ステージ・アップグレードをすべて削除する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [STAGE.localStorageKey]: 'stage2',
      [COIN.localStorageKey]: '100',
      [UPGRADE.localStorageKey]: JSON.stringify({
        attackPower: 3,
        hp: 2,
        attackInterval: 1,
        speed: 1,
        penetrate: 1,
        itemRange: 1,
        spread: 1,
        drone: 1,
      }),
    });
    await waitForGameReady(page);
    await page.keyboard.press('x');
    await sleep(100);

    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { coinsText: { text: string }; stageLockTexts: { visible: boolean }[] };
      return { coins: scene.coinsText.text, stage3Locked: scene.stageLockTexts[2].visible };
    });
    expect(state.coins).toBe('Coins: 0');
    expect(state.stage3Locked).toBe(true);

    const storage = await page.evaluate(
      (coinKey: string, stageKey: string, upgradeKey: string) => ({
        coins: localStorage.getItem(coinKey),
        stages: localStorage.getItem(stageKey),
        upgrades: localStorage.getItem(upgradeKey),
      }),
      COIN.localStorageKey,
      STAGE.localStorageKey,
      UPGRADE.localStorageKey,
    );
    expect(storage.coins).toBe(null);
    expect(storage.stages).toBe(null);
    expect(storage.upgrades).toBe(null);
  });

  it('全リセット (X) メイン画面: すべて削除してタイトル画面に戻る', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '50' });
    await startGameWithStage(page, 'stage1');
    await page.keyboard.press('x');
    await waitForScene(page, 'TitleScene');
    const coins = await page.evaluate(
      (coinKey: string) => localStorage.getItem(coinKey),
      COIN.localStorageKey,
    );
    expect(coins).toBe(null);
  });

  it('タイトル画面左上にデバッグコマンド一覧を表示する (実行可能なもののみ)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    const debugText = await getSceneState(page, 'TitleScene', (s) =>
      (s as { debugText: { text: string; visible: boolean } }).debugText.text,
    );
    // 常に実行可能なもの (全リセット・自動発射) は表示される
    expect(debugText).toContain('X: 全リセット');
    expect(debugText).toContain('F: 自動発射');
    // e2e は production ビルドで実行されるため、開発環境限定のコイン追加は表示されない
    expect(debugText).not.toContain('C: デバッグコイン');
  });
});

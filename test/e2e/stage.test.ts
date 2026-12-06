import { describe, it, expect } from './framework';
import { STAGES, STAGE, StageConfig, StageId } from '../../src/config';
import {
  clearStorage,
  getSceneState,
  setStorage,
  selectStage,
  startGameWithStage,
  waitForGameReady,
} from './helpers';

// ステージ選択 / stage2 のロック解除 / ステージ設定の反映を検証する。
// stage2 は stage1 クリア後 (StageStore) に選択可能になる。
// ステージは横アイコン (stageRects / stageLockTexts アレイ) で表示される。
describe('Stage selection', () => {
  it('stage1 未クリア時は title 画面で stage2 が locked (LOCKED 表示・暗視)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[1].visible, alpha: scene.stageRects[1].alpha };
    });
    expect(state.locked).toBe(true);
    expect(state.alpha).toBe(0.15);
  });

  it('stage1 クリア済みの storage では stage2 が unlocked (LOCKED 非表示、リロード後に反映)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage1' });
    // タイトル画面は create() で StageStore を読むため、リロード後に再評価する
    await page.reload();
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[1].visible, alpha: scene.stageRects[1].alpha };
    });
    expect(state.locked).toBe(false);
    expect(state.alpha).toBe(0.3); // デフォルト選択は stage1 なので stage2 は非選択
  });

  it('locked な stage2 をクリックしても無効 (selectedStage は stage1 のまま)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    await selectStage(page, 'stage2');
    const selected = await getSceneState(page, 'TitleScene', (s) => (s as { selectedStage: StageId }).selectedStage);
    expect(selected).toBe('stage1');
  });

  it('stage1 を選択して START → MainScene は stage1 の設定で開始する', async ({ page }) => {
    await clearStorage(page);
    await startGameWithStage(page, 'stage1');
    const stage = await getSceneState(page, 'MainScene', (s) => (s as { stage: StageConfig }).stage);
    expect(stage).toEqual(STAGES.stage1);
    // ランタイム状態は stage の設定から初期化される
    const fields = await getSceneState(page, 'MainScene', (s) => ({
      enemyHp: (s as { enemyHp: number }).enemyHp,
      spawnInterval: (s as { spawner: { spawnInterval: number } }).spawner.spawnInterval,
    }));
    expect(fields.enemyHp).toBe(STAGES.stage1.enemyBaseHp);
    expect(fields.spawnInterval).toBe(STAGES.stage1.spawnInterval);
  });

  it('stage2 を選択して START → MainScene は stage2 の設定で開始する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage1' }); // stage2 をアンロック
    await startGameWithStage(page, 'stage2');
    const stage = await getSceneState(page, 'MainScene', (s) => (s as { stage: StageConfig }).stage);
    expect(stage).toEqual(STAGES.stage2);
    // ランタイム状態は stage の設定から初期化される
    const fields = await getSceneState(page, 'MainScene', (s) => ({
      enemyHp: (s as { enemyHp: number }).enemyHp,
      spawnInterval: (s as { spawner: { spawnInterval: number } }).spawner.spawnInterval,
    }));
    expect(fields.enemyHp).toBe(STAGES.stage2.enemyBaseHp);
    expect(fields.spawnInterval).toBe(STAGES.stage2.spawnInterval);
  });

  it('stage2 未クリア時は title 画面で stage3 が locked (LOCKED 表示・暗視)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[2].visible, alpha: scene.stageRects[2].alpha };
    });
    expect(state.locked).toBe(true);
    expect(state.alpha).toBe(0.15);
  });

  it('stage2 クリア済みの storage では stage3 が unlocked (LOCKED 非表示、リロード後に反映)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage2' });
    // タイトル画面は create() で StageStore を読むため、リロード後に再評価する
    await page.reload();
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[2].visible, alpha: scene.stageRects[2].alpha };
    });
    expect(state.locked).toBe(false);
    expect(state.alpha).toBe(0.3); // デフォルト選択は stage1 なので stage3 は非選択
  });

  it('locked な stage3 をクリックしても無効 (selectedStage は stage1 のまま)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    await selectStage(page, 'stage3');
    const selected = await getSceneState(page, 'TitleScene', (s) => (s as { selectedStage: StageId }).selectedStage);
    expect(selected).toBe('stage1');
  });

  it('stage3 を選択して START → MainScene は stage3 の設定で開始する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage2' }); // stage3 をアンロック
    await startGameWithStage(page, 'stage3');
    const stage = await getSceneState(page, 'MainScene', (s) => (s as { stage: StageConfig }).stage);
    expect(stage).toEqual(STAGES.stage3);
    // ランタイム状態は stage の設定から初期化される
    const fields = await getSceneState(page, 'MainScene', (s) => ({
      enemyHp: (s as { enemyHp: number }).enemyHp,
      spawnInterval: (s as { spawner: { spawnInterval: number } }).spawner.spawnInterval,
    }));
    expect(fields.enemyHp).toBe(STAGES.stage3.enemyBaseHp);
    expect(fields.spawnInterval).toBe(STAGES.stage3.spawnInterval);
  });

  it('stage3 未クリア時は title 画面で stage4 が locked (LOCKED 表示・暗視)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[3].visible, alpha: scene.stageRects[3].alpha };
    });
    expect(state.locked).toBe(true);
    expect(state.alpha).toBe(0.15);
  });

  it('stage3 クリア済みの storage では stage4 が unlocked (LOCKED 非表示、リロード後に反映)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage3' });
    // タイトル画面は create() で StageStore を読むため、リロード後に再評価する
    await page.reload();
    await waitForGameReady(page);
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageLockTexts: { visible: boolean }[]; stageRects: { alpha: number }[] };
      return { locked: scene.stageLockTexts[3].visible, alpha: scene.stageRects[3].alpha };
    });
    expect(state.locked).toBe(false);
    expect(state.alpha).toBe(0.3); // デフォルト選択は stage1 なので stage4 は非選択
  });

  it('locked な stage4 をクリックしても無効 (selectedStage は stage1 のまま)', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    await selectStage(page, 'stage4');
    const selected = await getSceneState(page, 'TitleScene', (s) => (s as { selectedStage: StageId }).selectedStage);
    expect(selected).toBe('stage1');
  });

  it('stage4 を選択して START → MainScene は stage4 の設定で開始する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [STAGE.localStorageKey]: 'stage3' }); // stage4 をアンロック
    await startGameWithStage(page, 'stage4');
    const stage = await getSceneState(page, 'MainScene', (s) => (s as { stage: StageConfig }).stage);
    expect(stage).toEqual(STAGES.stage4);
    // ランタイム状態は stage の設定から初期化される
    const fields = await getSceneState(page, 'MainScene', (s) => ({
      enemyHp: (s as { enemyHp: number }).enemyHp,
      spawnInterval: (s as { spawner: { spawnInterval: number } }).spawner.spawnInterval,
    }));
    expect(fields.enemyHp).toBe(STAGES.stage4.enemyBaseHp);
    expect(fields.spawnInterval).toBe(STAGES.stage4.spawnInterval);
  });

  it('キー操作で選択を移動し、locked な stage2 / stage3 / stage4 をスキップする', async ({ page }) => {
    await clearStorage(page);
    await waitForGameReady(page);
    await page.keyboard.press('ArrowRight');
    const state = await getSceneState(page, 'TitleScene', (s) => {
      const scene = s as { stageRects: { alpha: number }[]; startRect: { alpha: number } };
      return {
        stage1: scene.stageRects[0].alpha,
        stage2: scene.stageRects[1].alpha,
        stage3: scene.stageRects[2].alpha,
        stage4: scene.stageRects[3].alpha,
        start: scene.startRect.alpha,
      };
    });
    // stage2 / stage3 / stage4 は locked なのでスキップし、選択は start に移動
    expect(state.start).toBe(0.9);
    expect(state.stage1).toBe(0.3);
    expect(state.stage2).toBe(0.15); // locked なため暗視
    expect(state.stage3).toBe(0.15); // locked なため暗視
    expect(state.stage4).toBe(0.15); // locked なため暗視
  });
});

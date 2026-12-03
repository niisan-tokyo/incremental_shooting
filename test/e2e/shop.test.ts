import { describe, it, expect } from './framework';
import { COIN, UPGRADE } from '../../src/config';
import {
  clickPanelBuyButton,
  clickRowBuyButton,
  clearStorage,
  getSceneState,
  getSceneText,
  hoverIcon,
  openShop,
  setStorage,
  toggleListMode,
  waitForGameReady,
} from './helpers';

// report013 の検証内容を恒久な E2E テストとして移行した。
// テストごとにページはリロードされ、localStorage は clear される (runner 側)。
describe('ShopScene', () => {
  it('shop をクリックすると ShopScene に遷移する', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    const active = await page.evaluate(() => window.__game.scene.isActive('ShopScene'));
    expect(active).toBe(true);
  });

  it('4 アイコンがひし形の頂点 (中心 (240,320)、外接円半径 95) に配置される', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    const icons = await getSceneState(page, 'ShopScene', (s) =>
      (s as { icons: Record<string, { x: number; y: number }> }).icons,
    );
    expect(icons.attackPower).toEqual({ x: 240, y: 225 });
    expect(icons.hp).toEqual({ x: 145, y: 320 });
    expect(icons.attackInterval).toEqual({ x: 335, y: 320 });
    expect(icons.speed).toEqual({ x: 240, y: 415 });
    for (const pos of Object.values(icons)) {
      expect(Math.hypot(pos.x - 240, pos.y - 320)).toBeCloseTo(95, 10);
    }
  });

  it('初期バッジはすべて 0、コスト表示は コイン: 10 (攻撃/HP/速度) / コイン: 50 (間隔)', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    for (const key of ['attackPower', 'hp', 'attackInterval', 'speed'] as const) {
      expect(await getSceneText(page, 'ShopScene', `badgeText.${key}`)).toBe('0');
    }
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.attackPower')).toBe('コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.hp')).toBe('コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.attackInterval')).toBe('コイン: 50');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.speed')).toBe('コイン: 10');
  });

  it('パネルはホバー中のアイコンの直下に配置される (x は画面内に clamped)', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    const panelPos = () =>
      getSceneState(page, 'ShopScene', (s) => {
        const scene = s as { panelX: number; panelY: number };
        return { x: scene.panelX, y: scene.panelY };
      });
    await hoverIcon(page, 'attackPower');
    expect(await panelPos()).toEqual({ x: 240, y: 345 });
    await hoverIcon(page, 'speed');
    expect(await panelPos()).toEqual({ x: 240, y: 535 });
    await hoverIcon(page, 'hp');
    expect(await panelPos()).toEqual({ x: 150, y: 440 });
  });

  it('速度 hover パネルの説明・コスト表示・購入ボタンはアクティブ', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    await hoverIcon(page, 'speed');
    expect(await getSceneText(page, 'ShopScene', 'panelDescText')).toBe(
      '移動速度上昇: 移動速度レベルの初期値・最大値を上昇',
    );
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入');
  });

  it('速度を 1 回購入 → コイン 90→80、バッジ 1、コスト 10→40 (10 * 4^1)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    // 攻撃力 1 回購入 (100→90)
    await hoverIcon(page, 'attackPower');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 90');
    // 速度 1 回購入 (90→80)
    await hoverIcon(page, 'speed');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 80');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.speed')).toBe('1');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.speed')).toBe('コイン: 40');
  });

  it('トグルで一覧表示モードに切り替え、アイコン非表示・行表示、トグル文字が「アイコン表示」へ', async ({
    page,
  }) => {
    await clearStorage(page);
    await openShop(page);
    await toggleListMode(page);
    const state = await getSceneState(page, 'ShopScene', (s) => {
      const scene = s as {
        iconContainer: { visible: boolean };
        rowContainer: { visible: boolean };
        toggleButtonText: { text: string };
      };
      return { icons: scene.iconContainer.visible, rows: scene.rowContainer.visible, toggle: scene.toggleButtonText.text };
    });
    expect(state).toEqual({ icons: false, rows: true, toggle: 'アイコン表示' });
  });

  it('一覧モードで攻撃力を購入 → コイン 80→60、購入回数 2、コスト コイン: 40、バッジも 2', async ({
    page,
  }) => {
    await clearStorage(page);
    await setStorage(page, {
      [COIN.localStorageKey]: '80',
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 1, hp: 0, attackInterval: 0, speed: 1 }),
    });
    await openShop(page);
    await toggleListMode(page);
    await clickRowBuyButton(page, 'attackPower');
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 60');
    expect(await getSceneText(page, 'ShopScene', 'rows.attackPower.count')).toBe('購入回数: 2');
    expect(await getSceneText(page, 'ShopScene', 'rows.attackPower.cost')).toBe('コイン: 40');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.attackPower')).toBe('2');
    const saved = await page.evaluate(
      (key: string) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      UPGRADE.localStorageKey,
    );
    expect(saved.attackPower).toBe(2);
  });

  it('トグルでアイコン表示モードに戻せる', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    await toggleListMode(page);
    await toggleListMode(page);
    const state = await getSceneState(page, 'ShopScene', (s) => {
      const scene = s as {
        iconContainer: { visible: boolean };
        rowContainer: { visible: boolean };
        toggleButtonText: { text: string };
      };
      return { icons: scene.iconContainer.visible, rows: scene.rowContainer.visible, toggle: scene.toggleButtonText.text };
    });
    expect(state).toEqual({ icons: true, rows: false, toggle: '一覧表示' });
  });

  it('速度を 10 回購入すると MAX 表示・購入不可 (11 目の購入は不可)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '10000000' });
    await openShop(page);
    for (let i = 0; i < 10; i++) {
      await hoverIcon(page, 'speed');
      await clickPanelBuyButton(page);
    }
    expect(await getSceneText(page, 'ShopScene', 'badgeText.speed')).toBe('10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.speed')).toBe('MAX');
    expect(await getSceneText(page, 'ShopScene', 'panelCountText')).toBe('購入回数: 10/10 (MAX)');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: MAX');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入不可');
    const coinsBefore = await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins);
    await hoverIcon(page, 'speed');
    await clickPanelBuyButton(page);
    expect(await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins)).toBe(
      coinsBefore,
    );
  });

  it('リロード後にコインが永続する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '123' });
    await openShop(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 123');
    await page.reload();
    await waitForGameReady(page);
    expect(await page.evaluate((key: string) => localStorage.getItem(key), COIN.localStorageKey)).toBe('123');
  });
});

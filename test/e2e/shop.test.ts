import { describe, it, expect } from './framework';
import { COIN, UPGRADE } from '../../src/config';
import {
  ICONS,
  clickPanelBuyButton,
  clickRowBuyButton,
  clearStorage,
  getIconColor,
  getSceneState,
  getSceneText,
  hoverIcon,
  openShop,
  setStorage,
  slowClick,
  sleep,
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

  it('8 アイコンが配置される (従来の4つはひし形の頂点を維持、貫通弾は攻撃力の右側・攻撃間隔の上側、回収範囲は攻撃力の左側・HPの上側、同時発射は速度の左側、ドローンは攻撃間隔の左側)', async ({
    page,
  }) => {
    await clearStorage(page);
    await openShop(page);
    const icons = await getSceneState(page, 'ShopScene', (s) =>
      (s as { icons: Record<string, { x: number; y: number }> }).icons,
    );
    // 従来のアップグレードの位置は以前のまま (ひし形の頂点)
    expect(icons.attackPower).toEqual({ x: 240, y: 225 });
    expect(icons.hp).toEqual({ x: 145, y: 320 });
    expect(icons.attackInterval).toEqual({ x: 335, y: 320 });
    expect(icons.speed).toEqual({ x: 240, y: 415 });
    // 貫通弾は攻撃力の右側 (同じ y で x が大きい) と攻撃間隔の上側 (同じ x で y が小さい)
    expect(icons.penetrate).toEqual({ x: 335, y: 225 });
    expect(icons.penetrate.x).toBe(icons.attackInterval.x);
    expect(icons.penetrate.y).toBe(icons.attackPower.y);
    expect(icons.penetrate.x).toBeGreaterThan(icons.attackPower.x);
    expect(icons.penetrate.y).toBeLessThan(icons.attackInterval.y);
    // アイテム回収範囲は攻撃力の左側 (同じ y で x が小さい) と HP の上側 (同じ x で y が小さい)
    expect(icons.itemRange).toEqual({ x: 145, y: 225 });
    expect(icons.itemRange.x).toBe(icons.hp.x);
    expect(icons.itemRange.y).toBe(icons.attackPower.y);
    expect(icons.itemRange.x).toBeLessThan(icons.attackPower.x);
    expect(icons.itemRange.y).toBeLessThan(icons.hp.y);
    // 同時発射は速度の左側 (同じ y で x が小さい)
    expect(icons.spread).toEqual({ x: 145, y: 415 });
    expect(icons.spread.x).toBe(icons.hp.x);
    expect(icons.spread.y).toBe(icons.speed.y);
    expect(icons.spread.x).toBeLessThan(icons.speed.x);
    // ドローンは速度の右側 (同じ y で x が大きい) と攻撃間隔の下側 (同じ x で y が大きい)
    expect(icons.drone).toEqual({ x: 335, y: 415 });
    expect(icons.drone.x).toBe(icons.attackInterval.x);
    expect(icons.drone.y).toBe(icons.speed.y);
    expect(icons.drone.x).toBeGreaterThan(icons.speed.x);
  });

  it('初期バッジはすべて 0、コスト表示は コイン: 10 (攻撃/HP/速度) / コイン: 50 (間隔) / コイン: 100 (貫通) / コイン: 100 (回収) / コイン: 500 (同時発射/ドローン)', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    for (const key of ['attackPower', 'hp', 'attackInterval', 'speed', 'penetrate', 'itemRange', 'spread', 'drone'] as const) {
      expect(await getSceneText(page, 'ShopScene', `badgeText.${key}`)).toBe('0');
    }
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.attackPower')).toBe('コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.hp')).toBe('コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.attackInterval')).toBe('コイン: 50');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.speed')).toBe('コイン: 10');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.penetrate')).toBe('コイン: 100');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.itemRange')).toBe('コイン: 100');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.spread')).toBe('コイン: 500');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.drone')).toBe('コイン: 500');
  });

  it('パネルはホバー中のアイコンの直下に配置される (x は画面内に clamped)', async ({ page }) => {
    await clearStorage(page);
    // 貫通弾のホバーを検証するため攻撃力 3 回 (_unlock に必要) を事前設定
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 3, hp: 0, attackInterval: 0, speed: 0 }),
    });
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
    await hoverIcon(page, 'penetrate');
    expect(await panelPos()).toEqual({ x: 330, y: 345 });
    await hoverIcon(page, 'itemRange');
    expect(await panelPos()).toEqual({ x: 150, y: 345 });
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

  it('攻撃力 3 回未満のときは貫通弾はグレーで選択不可', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    // アイコンがグレー (0x555555) に表示される
    expect(await getIconColor(page, 'penetrate')).toBe(0x555555);
    // ホバーしてもパネルが表示されない (選択不可)
    await hoverIcon(page, 'penetrate');
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { panelBg: { visible: boolean } }).panelBg.visible),
    ).toBe(false);
    // 一覧モードでも購入不可で、クリックしても何も起きない (100 コインがあれば買えたはず)
    await toggleListMode(page);
    expect(await getSceneText(page, 'ShopScene', 'rows.penetrate.buyButtonText')).toBe('購入不可');
    await clickRowBuyButton(page, 'penetrate');
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 100');
  });

  it('攻撃力 3 回購入後に貫通弾が選択可能になり、100 コインで購入できる', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '1000' });
    await openShop(page);
    // 攻撃力 3 回購入 (10 + 20 + 40 = 70)
    for (let i = 0; i < 3; i++) {
      await hoverIcon(page, 'attackPower');
      await clickPanelBuyButton(page);
    }
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 930');
    // 貫通弾のアイコンが色付き (0x44ffff) に変わって選択可能になる
    expect(await getIconColor(page, 'penetrate')).toBe(0x44ffff);
    await hoverIcon(page, 'penetrate');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 100');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 830');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.penetrate')).toBe('1');
    const saved = await page.evaluate(
      (key: string) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      UPGRADE.localStorageKey,
    );
    expect(saved.penetrate).toBe(1);
  });

  it('貫通弾は 1 回だけ購入可能 (MAX 表示・再購入不可)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [COIN.localStorageKey]: '1000',
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 3, hp: 0, attackInterval: 0, speed: 0, penetrate: 0 }),
    });
    await openShop(page);
    await hoverIcon(page, 'penetrate');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'badgeText.penetrate')).toBe('1');
    expect(await getSceneText(page, 'ShopScene', 'panelCountText')).toBe('購入回数: 1/1 (MAX)');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: MAX');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入不可');
    const coinsBefore = await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins);
    await clickPanelBuyButton(page);
    expect(await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins)).toBe(coinsBefore);
  });

  it('アイテム回収範囲を 1 回購入 → コイン 100→0、バッジ 1、コスト 100→1000 (10^(2+1))', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    await hoverIcon(page, 'itemRange');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 0');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.itemRange')).toBe('1');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.itemRange')).toBe('コイン: 1000');
    const saved = await page.evaluate(
      (key: string) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      UPGRADE.localStorageKey,
    );
    expect(saved.itemRange).toBe(1);
  });

  it('アイテム回収範囲を 5 回購入すると MAX 表示・購入不可 (6 目の購入は不可)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '10000000' });
    await openShop(page);
    for (let i = 0; i < 5; i++) {
      await hoverIcon(page, 'itemRange');
      await clickPanelBuyButton(page);
    }
    expect(await getSceneText(page, 'ShopScene', 'badgeText.itemRange')).toBe('5');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.itemRange')).toBe('MAX');
    expect(await getSceneText(page, 'ShopScene', 'panelCountText')).toBe('購入回数: 5/5 (MAX)');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: MAX');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入不可');
    const coinsBefore = await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins);
    await hoverIcon(page, 'itemRange');
    await clickPanelBuyButton(page);
    expect(await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins)).toBe(coinsBefore);
  });

  it('同時発射を 1 回購入 → コイン 500→0、バッジ 1、コスト 500→50000 (5*10^(2+2))', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '500' });
    await openShop(page);
    await hoverIcon(page, 'spread');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 500');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 0');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.spread')).toBe('1');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.spread')).toBe('コイン: 50000');
    const saved = await page.evaluate(
      (key: string) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      UPGRADE.localStorageKey,
    );
    expect(saved.spread).toBe(1);
  });

  it('同時発射を 2 回購入すると MAX 表示・購入不可 (3 目の購入は不可)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '10000000' });
    await openShop(page);
    for (let i = 0; i < 2; i++) {
      await hoverIcon(page, 'spread');
      await clickPanelBuyButton(page);
    }
    expect(await getSceneText(page, 'ShopScene', 'badgeText.spread')).toBe('2');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.spread')).toBe('MAX');
    expect(await getSceneText(page, 'ShopScene', 'panelCountText')).toBe('購入回数: 2/2 (MAX)');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: MAX');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入不可');
    const coinsBefore = await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins);
    await clickPanelBuyButton(page);
    expect(await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins)).toBe(coinsBefore);
  });

  it('ドローンを 1 回購入 → コイン 500→0、バッジ 1、コスト 500→50000 (5*10^(2+2))', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '500' });
    await openShop(page);
    await hoverIcon(page, 'drone');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 500');
    await clickPanelBuyButton(page);
    expect(await getSceneText(page, 'ShopScene', 'coinsText')).toBe('Coins: 0');
    expect(await getSceneText(page, 'ShopScene', 'badgeText.drone')).toBe('1');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.drone')).toBe('コイン: 50000');
    const saved = await page.evaluate(
      (key: string) => JSON.parse(localStorage.getItem(key) ?? '{}'),
      UPGRADE.localStorageKey,
    );
    expect(saved.drone).toBe(1);
  });

  it('ドローンを 5 回購入すると MAX 表示・購入不可 (6 目の購入は不可)', async ({ page }) => {
    await clearStorage(page);
    // ドローンのコストは 5*10^(2+2p) と急激に増える (5回分の合計 ~505 億)なので十分なコインを用意
    await setStorage(page, { [COIN.localStorageKey]: '100000000000' });
    await openShop(page);
    for (let i = 0; i < 5; i++) {
      await hoverIcon(page, 'drone');
      await clickPanelBuyButton(page);
    }
    expect(await getSceneText(page, 'ShopScene', 'badgeText.drone')).toBe('5');
    expect(await getSceneText(page, 'ShopScene', 'iconCostText.drone')).toBe('MAX');
    expect(await getSceneText(page, 'ShopScene', 'panelCountText')).toBe('購入回数: 5/5 (MAX)');
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: MAX');
    expect(await getSceneText(page, 'ShopScene', 'buyButtonText')).toBe('購入不可');
    const coinsBefore = await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins);
    await clickPanelBuyButton(page);
    expect(await getSceneState(page, 'ShopScene', (s) => (s as { coins: number }).coins)).toBe(coinsBefore);
  });

  it('同時発射・ドローンのホバーパネルは正しく配置される (x は画面内に clamped)', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    const panelPos = () =>
      getSceneState(page, 'ShopScene', (s) => {
        const scene = s as { panelX: number; panelY: number };
        return { x: scene.panelX, y: scene.panelY };
      });
    await hoverIcon(page, 'spread');
    // spread アイコン (145,415) → panel x = clamp(145,150,330) = 150, y = 415+120 = 535
    expect(await panelPos()).toEqual({ x: 150, y: 535 });
    await hoverIcon(page, 'drone');
    // drone アイコン (335,415) → panel x = clamp(335,150,330) = 330, y = 415+120 = 535
    expect(await panelPos()).toEqual({ x: 330, y: 535 });
  });

  it('同時発射・ドローンのホバーパネル説明・コスト表示は正しく出る', async ({ page }) => {
    await clearStorage(page);
    await openShop(page);
    await hoverIcon(page, 'spread');
    expect(await getSceneText(page, 'ShopScene', 'panelDescText')).toBe(
      '同時発射: 前方60度に2*回数+1発を等間隔で発射',
    );
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 500');
    await hoverIcon(page, 'drone');
    expect(await getSceneText(page, 'ShopScene', 'panelDescText')).toBe(
      'ドローン: 自機に追従し、自機と同数の弾を発射',
    );
    expect(await getSceneText(page, 'ShopScene', 'panelCostText')).toBe('必要コイン: 500');
  });

  it('アップグレードアイコンをクリックするとポップアップが継続表示される (ホバー離れでも維持)', async ({
    page,
  }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    // speed アイコンに hover (パネル表示)
    await hoverIcon(page, 'speed');
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { panelBg: { visible: boolean } }).panelBg.visible),
    ).toBe(true);
    // speed アイコンをクリック (購入ボタンではなくアイコン本体) → パネル固定
    await slowClick(page, ICONS.speed.x, ICONS.speed.y);
    // ホバーを離れる (中立的な位置)
    await page.mouse.move(240, 100);
    await sleep(100);
    // パネルは継続表示され、対象も維持される
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { panelBg: { visible: boolean } }).panelBg.visible),
    ).toBe(true);
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { currentPanel: string | null }).currentPanel),
    ).toBe('speed');
  });

  it('固定したポップアップはパネル外 (空白) のクリックで消える', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, { [COIN.localStorageKey]: '100' });
    await openShop(page);
    await hoverIcon(page, 'speed');
    await slowClick(page, ICONS.speed.x, ICONS.speed.y);
    await page.mouse.move(240, 100);
    await sleep(100);
    // パネルが表示されている状態
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { panelBg: { visible: boolean } }).panelBg.visible),
    ).toBe(true);
    // パネル外 (空白) をクリック → 固定解除・パネル非表示
    await slowClick(page, 240, 100);
    await sleep(100);
    expect(
      await getSceneState(page, 'ShopScene', (s) => (s as { panelBg: { visible: boolean } }).panelBg.visible),
    ).toBe(false);
  });
});

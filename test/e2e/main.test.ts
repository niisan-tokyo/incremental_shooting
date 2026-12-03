import { describe, it, expect } from './framework';
import { UPGRADE } from '../../src/config';
import { clearStorage, getSceneState, getSceneText, setStorage, sleep, startGame, waitForGameReady } from './helpers';

// report013 の MainScene 検証内容を恒久な E2E テストとして移行した。
// applyItemEffect は private メソッドだが、window.__game フック経由で実行時参照が可能。
describe('MainScene', () => {
  it('速度レベルの初期値は 1 + 購入回数 (10 のときは 11)、HUD に SPD: 11', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 10 }),
    });
    await startGame(page);
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerSpeedLevel: number }).playerSpeedLevel)).toBe(
      11,
    );
    expect(await getSceneText(page, 'MainScene', 'attackText')).toContain('SPD: 11');
  });

  it('攻撃力による自機の色 (攻撃力 3 → 0x5997e9, 攻撃力 4 → 0x6691e1)', async ({ page }) => {
    // 攻撃力の計算値 = floor(p * 0.9 + 1 * (1 + 0.1 * p)) であり、p=2 → 3, p=3 → 4
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 2, hp: 0, attackInterval: 0, speed: 0 }),
    });
    await startGame(page);
    expect(
      await getSceneState(page, 'MainScene', (s) => (s as { getPlayerColor: () => number }).getPlayerColor()),
    ).toBe(0x5997e9);

    await page.reload();
    await waitForGameReady(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 3, hp: 0, attackInterval: 0, speed: 0 }),
    });
    await startGame(page);
    expect(
      await getSceneState(page, 'MainScene', (s) => (s as { getPlayerColor: () => number }).getPlayerColor()),
    ).toBe(0x6691e1);
  });

  it('速度レベル 11 で 600ms 間の移動距離は ~205px', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 10 }),
    });
    await startGame(page);
    const x0 = await getSceneState(page, 'MainScene', (s) => (s as { player: { x: number } }).player.x);
    await page.keyboard.down('d');
    await sleep(600);
    await page.keyboard.up('d');
    const x1 = await getSceneState(page, 'MainScene', (s) => (s as { player: { x: number } }).player.x);
    expect(x1 - x0).toBeBetween(195, 215);
  });

  it('速度レベルの最大値 (10 + 購入回数) を超過すると HP 上昇に代用', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 10 }),
    });
    await startGame(page);
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerSpeedLevel: number }).playerSpeedLevel)).toBe(
      11,
    );
    const applySpeed = () =>
      page.evaluate(() => {
        const scene = window.__game.scene.getScene('MainScene') as unknown as {
          applyItemEffect: (kind: string) => void;
        };
        scene.applyItemEffect('speed');
      });
    // レベル 11 から 20 まで上昇する (9 回)
    for (let i = 0; i < 9; i++) {
      await applySpeed();
    }
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerSpeedLevel: number }).playerSpeedLevel)).toBe(
      20,
    );
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerHp: number }).playerHp)).toBe(1);
    // 最大値超過分は HP 上昇に代用 (getHpGain = 1 + 購入回数 0 = 1)
    await applySpeed();
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerSpeedLevel: number }).playerSpeedLevel)).toBe(
      20,
    );
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerHp: number }).playerHp)).toBe(2);
    await applySpeed();
    expect(await getSceneState(page, 'MainScene', (s) => (s as { playerHp: number }).playerHp)).toBe(3);
  });
});

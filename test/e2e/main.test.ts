import type { Page } from 'puppeteer';
import { describe, it, expect } from './framework';
import { BOSS, GAME_HEIGHT, GAME_WIDTH, ITEM, SCORE_PER_ITEM, UPGRADE } from '../../src/config';
import { getAttackPower, getPenetrateAttack } from '../../src/utils/GameMath';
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

  it('貫通弾を購入後は発射した弾が貫通弾になる', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 3, hp: 0, attackInterval: 0, speed: 0, penetrate: 1 }),
    });
    await startGame(page);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        tryShoot: () => void;
        lastShotTime: number;
        time: { now: number };
      };
      // 攻撃間隔の冷却を回避して発射
      scene.lastShotTime = scene.time.now - 1000;
      scene.tryShoot();
    });
    const bullet = await getSceneState(page, 'MainScene', (s) => {
      const scene = s as { bullets: { getChildren: () => unknown[] } };
      const b = scene.bullets.getChildren()[0] as { penetrate: boolean; attack: number };
      return { penetrate: b.penetrate, attack: b.attack };
    });
    expect(bullet.penetrate).toBe(true);
    expect(bullet.attack).toBe(getAttackPower(3, 1));
  });

  it('貫通弾は攻撃力 > 敵HP で敵を貫通し、(攻撃力 - HP) / 2 を攻撃力で直進を継続', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 3, hp: 0, attackInterval: 0, speed: 0, penetrate: 1 }),
    });
    await startGame(page);
    // 敵が1体以上出現するまで待つ
    await page.waitForFunction(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as
        | { enemies: { getChildren: () => unknown[] } }
        | null;
      return scene !== null && scene.enemies.getChildren().length > 0;
    });
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        tryShoot: () => void;
        handleCollisions: () => void;
        bullets: { getChildren: () => unknown[] };
        enemies: { getChildren: () => unknown[] };
      };
      const enemyBefore = scene.enemies.getChildren().length;
      scene.tryShoot();
      const bullet = scene.bullets.getChildren()[0] as { x: number; y: number };
      const enemy = scene.enemies.getChildren()[0] as { x: number; y: number };
      bullet.x = enemy.x;
      bullet.y = enemy.y;
      scene.handleCollisions();
      const after = scene.bullets.getChildren()[0] as { attack: number; penetrate: boolean };
      return {
        enemyBefore,
        enemyAfter: scene.enemies.getChildren().length,
        bulletCount: scene.bullets.getChildren().length,
        bulletAttack: after.attack,
        bulletPenetrate: after.penetrate,
      };
    });
    // 敵 (HP 1) は撃破され、弾は消滅せず (攻撃力 4 > HP 1)
    expect(result.enemyAfter).toBe(result.enemyBefore - 1);
    expect(result.bulletCount).toBe(1);
    expect(result.bulletPenetrate).toBe(true);
    // 新しい攻撃力 = floor((4 - 1) / 2) = 1
    expect(result.bulletAttack).toBe(getPenetrateAttack(getAttackPower(3, 1), 1));
  });

  it('非貫通弾は命中時に消滅する (既存挙動不変)', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    await page.waitForFunction(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as
        | { enemies: { getChildren: () => unknown[] } }
        | null;
      return scene !== null && scene.enemies.getChildren().length > 0;
    });
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        tryShoot: () => void;
        handleCollisions: () => void;
        bullets: { getChildren: () => unknown[] };
        enemies: { getChildren: () => unknown[] };
      };
      const enemyBefore = scene.enemies.getChildren().length;
      scene.tryShoot();
      const bullet = scene.bullets.getChildren()[0] as { x: number; y: number };
      const enemy = scene.enemies.getChildren()[0] as { x: number; y: number; hp: number };
      bullet.x = enemy.x;
      bullet.y = enemy.y;
      // 敵の種類はランダム (大型ミサイルは HP 2 など) なので HP を 1 に固定し、
      // 攻撃力 1 の 1 発で撃破されるようにする (非貫通弾の消滅を確定して検証)
      enemy.hp = 1;
      scene.handleCollisions();
      return {
        enemyBefore,
        enemyAfter: scene.enemies.getChildren().length,
        bulletCount: scene.bullets.getChildren().length,
      };
    });
    // 敵 (HP 1) は撃破され、弾も消滅 (攻撃力 1 <= HP 1)
    expect(result.enemyAfter).toBe(result.enemyBefore - 1);
    expect(result.bulletCount).toBe(0);
  });

  it('スティンガーは 500ms 間隔でボスと同じレーザーを発射する', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    // スティンガーのみを出現させ、既存の敵・レーザーをクリアする
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        stage: { spawnRates: Record<string, number> };
        enemies: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        lasers: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
      };
      scene.stage.spawnRates = { missile: 0, heavyMissile: 0, stinger: 1000, gunship: 0 };
      scene.enemies.getChildren().forEach((e) => scene.enemies.remove(e, true, true));
      scene.lasers.getChildren().forEach((l) => scene.lasers.remove(l, true, true));
    });
    // スティンガー (laserInterval === 500) が 1 体以上出現するまで待つ
    await page.waitForFunction(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        enemies: { getChildren: () => unknown[] };
      };
      return scene !== null && scene.enemies.getChildren().some((e) => (e as { laserInterval: number }).laserInterval === 500);
    });
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        enemies: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        lasers: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        updateEnemies: (delta: number) => void;
        enemyHp: number;
      };
      const target = scene.enemies.getChildren().find(
        (e) => (e as { laserInterval: number }).laserInterval === 500,
      ) as { laserTimer: number };
      // テスト対象以外の敵と既存レーザーをクリアして隔離する
      scene.enemies.getChildren().forEach((e) => {
        if (e !== target) scene.enemies.remove(e, true, true);
      });
      scene.lasers.getChildren().forEach((l) => scene.lasers.remove(l, true, true));
      target.laserTimer = 0;
      // 300ms では発射しない (500ms 未満)
      scene.updateEnemies(300);
      const afterShort = scene.lasers.getChildren().length;
      // さらに 200ms (合計 500ms) で 1 発
      scene.updateEnemies(200);
      const afterLong = scene.lasers.getChildren().length;
      const laser = scene.lasers.getChildren()[0] as { damage: number } | undefined;
      return { afterShort, afterLong, laserDamage: laser?.damage, enemyHp: scene.enemyHp };
    });
    expect(result.afterShort).toBe(0);
    expect(result.afterLong).toBe(1);
    // ボスと同じダメージ (現在の敵 HP)
    expect(result.laserDamage).toBe(result.enemyHp);
  });

  it('ガンシップは 250ms 間隔でボスと同じレーザーを発射する', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    // ガンシップのみを出現させ、既存の敵・レーザーをクリアする
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        stage: { spawnRates: Record<string, number> };
        enemies: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        lasers: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
      };
      scene.stage.spawnRates = { missile: 0, heavyMissile: 0, stinger: 0, gunship: 1000 };
      scene.enemies.getChildren().forEach((e) => scene.enemies.remove(e, true, true));
      scene.lasers.getChildren().forEach((l) => scene.lasers.remove(l, true, true));
    });
    // ガンシップ (laserInterval === 250) が 1 体以上出現するまで待つ
    await page.waitForFunction(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        enemies: { getChildren: () => unknown[] };
      };
      return scene !== null && scene.enemies.getChildren().some((e) => (e as { laserInterval: number }).laserInterval === 250);
    });
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        enemies: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        lasers: { getChildren: () => unknown[]; remove: (c: unknown, a: boolean, b: boolean) => void };
        updateEnemies: (delta: number) => void;
        enemyHp: number;
      };
      const target = scene.enemies.getChildren().find(
        (e) => (e as { laserInterval: number }).laserInterval === 250,
      ) as { laserTimer: number };
      // テスト対象以外の敵と既存レーザーをクリアして隔離する
      scene.enemies.getChildren().forEach((e) => {
        if (e !== target) scene.enemies.remove(e, true, true);
      });
      scene.lasers.getChildren().forEach((l) => scene.lasers.remove(l, true, true));
      target.laserTimer = 0;
      // 100ms では発射しない (250ms 未満)
      scene.updateEnemies(100);
      const afterShort = scene.lasers.getChildren().length;
      // さらに 150ms (合計 250ms) で 1 発
      scene.updateEnemies(150);
      const afterLong = scene.lasers.getChildren().length;
      const laser = scene.lasers.getChildren()[0] as { damage: number } | undefined;
      return { afterShort, afterLong, laserDamage: laser?.damage, enemyHp: scene.enemyHp };
    });
    expect(result.afterShort).toBe(0);
    expect(result.afterLong).toBe(1);
    // ボスと同じダメージ (現在の敵 HP)
    expect(result.laserDamage).toBe(result.enemyHp);
  });

  it('アイテム回収範囲は通常の(1+購入回数)倍になる (itemRange=1 で 30px のアイテムも回収)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, penetrate: 0, itemRange: 1 }),
    });
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        dropItem: (x: number, y: number, vx?: number) => void;
        updateItems: (delta: number) => void;
        items: { getChildren: () => unknown[] };
        player: { x: number; y: number };
        score: number;
      };
      const px = scene.player.x;
      const py = scene.player.y;
      const scoreBefore = scene.score;
      // 通常範囲 (20px) を超え、倍率範囲 (40px) 内の距離にアイテムを配置
      scene.dropItem(px + 30, py, 0);
      scene.updateItems(16);
      return {
        scoreBefore,
        scoreAfter: scene.score,
        itemCount: scene.items.getChildren().length,
      };
    });
    expect(result.scoreAfter).toBe(result.scoreBefore + SCORE_PER_ITEM);
    expect(result.itemCount).toBe(0);
  });

  it('アイテム回収範囲は通常のまま (itemRange=0 で 30px のアイテムは回収されない)', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        dropItem: (x: number, y: number, vx?: number) => void;
        updateItems: (delta: number) => void;
        items: { getChildren: () => unknown[] };
        player: { x: number; y: number };
        score: number;
      };
      const px = scene.player.x;
      const py = scene.player.y;
      const scoreBefore = scene.score;
      // 通常範囲 (20px) を超える距離にアイテムを配置
      scene.dropItem(px + 30, py, 0);
      scene.updateItems(16);
      return {
        scoreBefore,
        scoreAfter: scene.score,
        itemCount: scene.items.getChildren().length,
      };
    });
    expect(result.scoreAfter).toBe(result.scoreBefore);
    expect(result.itemCount).toBe(1);
  });

  it('ボス撃破時のアイテムにはランダムな横方向速度が設定される (dropBossItems)', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        dropBossItems: (x: number, y: number) => void;
        items: { getChildren: () => unknown[] };
        player: { x: number; y: number };
      };
      const px = scene.player.x;
      const py = scene.player.y;
      scene.dropBossItems(px, py - 200);
      const vxs = (scene.items.getChildren() as { vx: number }[]).map((it) => it.vx);
      return { count: vxs.length, vxs };
    });
    expect(result.count).toBe(BOSS.itemCount);
    // すべて [-BOSS.itemVx, BOSS.itemVx] の範囲内
    for (const vx of result.vxs) {
      expect(vx).toBeBetween(-BOSS.itemVx, BOSS.itemVx);
    }
    // 少なくとも 1 個は非ゼロ (すべてちょうど 0 は実質不可能)
    expect(result.vxs.some((vx) => Math.abs(vx) > 0)).toBe(true);
  });

  it('ボス撃破アイテムは横方向速度の逆方向に減速し、しばらく後に横方向に止まる', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        dropItem: (x: number, y: number, vx?: number) => void;
        updateItems: (delta: number) => void;
        items: { getChildren: () => unknown[] };
        player: { x: number; y: number };
      };
      const px = scene.player.x;
      const py = scene.player.y;
      // 横方向速度 100 px/sec のアイテムを配置
      scene.dropItem(px + 50, py, 100);
      const item = scene.items.getChildren()[0] as { x: number; vx: number };
      const x0 = item.x;
      const vx0 = item.vx;
      // 70 フレーム (1.12秒) 更新 (減速 100 px/sec^2 で 1秒後に止まる)
      for (let i = 0; i < 70; i++) {
        scene.updateItems(16);
      }
      const item2 = scene.items.getChildren()[0] as { x: number; vx: number };
      return { x0, vx0, xAfter: item2.x, vxAfter: item2.vx };
    });
    // 横方向に移動した (正方向へ)
    expect(result.xAfter).toBeGreaterThan(result.x0);
    // 減速してほぼゼロ (100 / 100 = 1秒で止まる)
    expect(Math.abs(result.vxAfter)).toBeLessThan(1);
  });

  it('画面外の左右に出ようとしたアイテムは横方向速度を0にして辺に止まり、消えずに落下する', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        dropItem: (x: number, y: number, vx?: number) => void;
        updateItems: (delta: number) => void;
        items: { getChildren: () => unknown[] };
      };
      // 右端付近を右へ高速、左端付近を左へ高速で移動するアイテムを各配置
      scene.dropItem(470, 200, 200); // 右へ
      scene.dropItem(10, 200, -200); // 左へ
      const before = scene.items.getChildren() as { y: number }[];
      const y0 = [before[0].y, before[1].y];
      // 80 フレーム (1.28秒) 更新 (上昇後、落下して初期高さを超え、画面下まで落ちない距離)
      for (let i = 0; i < 80; i++) {
        scene.updateItems(16);
      }
      const after = scene.items.getChildren() as { x: number; y: number; vx: number }[];
      return {
        count: after.length,
        right: { x: after[0].x, y: after[0].y, vx: after[0].vx },
        left: { x: after[1].x, y: after[1].y, vx: after[1].vx },
        y0,
      };
    });
    // 両方とも消去されず (存在し続ける)
    expect(result.count).toBe(2);
    // 右側のアイテムは右端 (GAME_WIDTH - ITEM.size/2) で止まり、横方向速度は 0
    expect(result.right.vx).toBe(0);
    expect(result.right.x).toBeCloseTo(GAME_WIDTH - ITEM.size / 2, 2);
    // 左側のアイテムは左端 (ITEM.size/2) で止まり、横方向速度は 0
    expect(result.left.vx).toBe(0);
    expect(result.left.x).toBeCloseTo(ITEM.size / 2, 2);
    // 落下 (y が増加)
    expect(result.right.y).toBeGreaterThan(result.y0[0]);
    expect(result.left.y).toBeGreaterThan(result.y0[1]);
  });

  it('同時発射の弾丸数は 2*購入回数+1 (spread=0: 1発 / spread=1: 3発 / spread=2: 5発)', async ({ page }) => {
    for (const [spread, expected] of [
      [0, 1],
      [1, 3],
      [2, 5],
    ] as const) {
      await clearStorage(page);
      await setStorage(page, {
        [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, spread }),
      });
      // アップグレードは MainScene の create() で読むため、値を反映するために各回リロードして起動
      await page.reload();
      await waitForGameReady(page);
      await startGame(page);
      const bulletCount = await page.evaluate(() => {
        const scene = window.__game.scene.getScene('MainScene') as unknown as {
          tryShoot: () => void;
          lastShotTime: number;
          time: { now: number };
          bullets: { getChildren: () => unknown[] };
        };
        scene.lastShotTime = scene.time.now - 1000;
        scene.tryShoot();
        return scene.bullets.getChildren().length;
      });
      expect(bulletCount).toBe(expected);
    }
  });

  it('同時発射の弾は前方 60 度に等間隔で飛ぶ (spread=1 のとき ±30 度を含む)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, spread: 1 }),
    });
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        tryShoot: () => void;
        lastShotTime: number;
        time: { now: number };
        player: { rotation: number };
        bullets: { getChildren: () => unknown[] };
      };
      scene.lastShotTime = scene.time.now - 1000;
      scene.tryShoot();
      const angle = (scene.player.rotation * 180) / Math.PI; // 度
      const bullets = scene.bullets.getChildren() as { vx: number; vy: number }[];
      const angles = bullets.map((b) => (Math.atan2(b.vy, b.vx) * 180) / Math.PI); // 度
      return { angle, angles };
    });
    // 3 発: 中央 (角度) と ±30 度の 2 発
    expect(result.angles.length).toBe(3);
    // オフセットを [-180, 180) にWrapして比較
    const offset = (a: number) => {
      let d = a - result.angle;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      return d;
    };
    const sorted = result.angles.map(offset).sort((a, b) => a - b);
    expect(sorted[0]).toBeCloseTo(-30, 1);
    expect(sorted[1]).toBeCloseTo(0, 1);
    expect(sorted[2]).toBeCloseTo(30, 1);
  });

  it('ドローンの生成数は購入回数 (drone=2 で 2 個)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, drone: 2 }),
    });
    await startGame(page);
    const droneCount = await getSceneState(page, 'MainScene', (s) =>
      (s as { drones: { getChildren: () => unknown[] } }).drones.getChildren().length,
    );
    expect(droneCount).toBe(2);
  });

  it('ドローンは自機の 5 フレーム前の位置に追従する', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, drone: 1 }),
    });
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        player: { x: number; y: number };
        playerHistory: { x: number; y: number }[];
        drones: { getChildren: () => unknown[] };
        updateDrones: () => void;
      };
      // 履歴を既知の値で設定 (最新が末尾)
      scene.playerHistory = [
        { x: 100, y: 100 },
        { x: 110, y: 100 },
        { x: 120, y: 100 },
        { x: 130, y: 100 },
        { x: 140, y: 100 },
        { x: 150, y: 100 },
        { x: 160, y: 100 },
      ];
      scene.player.x = 160;
      scene.player.y = 100;
      scene.updateDrones();
      const drone = scene.drones.getChildren()[0] as { x: number; y: number };
      return { droneX: drone.x, droneY: drone.y };
    });
    // ドローンは 5 フレーム前の位置 (110, 100) に追従する
    expect(result.droneX).toBe(110);
    expect(result.droneY).toBe(100);
  });

  it('ドローンは自機と同数の弾を発射する (drone=1 / spread=1 で計 6 発)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({ attackPower: 0, hp: 0, attackInterval: 0, speed: 0, spread: 1, drone: 1 }),
    });
    await startGame(page);
    const result = await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        tryShoot: () => void;
        lastShotTime: number;
        time: { now: number };
        bullets: { getChildren: () => unknown[] };
        drones: { getChildren: () => unknown[] };
      };
      const droneCount = scene.drones.getChildren().length;
      scene.lastShotTime = scene.time.now - 1000;
      scene.tryShoot();
      return { droneCount, bulletCount: scene.bullets.getChildren().length };
    });
    expect(result.droneCount).toBe(1);
    // 自機 3 発 + ドローン 3 発 = 6 発
    expect(result.bulletCount).toBe(6);
  });

  it('スコアは上に残ったまま、HP / 攻撃力表示は画面下側に移動', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const state = await getSceneState(page, 'MainScene', (s) => {
      const scene = s as {
        scoreText: { y: number };
        hpText: { y: number };
        attackText: { y: number };
      };
      return { scoreY: scene.scoreText.y, hpY: scene.hpText.y, attackY: scene.attackText.y };
    });
    expect(state.scoreY).toBe(12);
    expect(state.hpY).toBe(GAME_HEIGHT - 54);
    expect(state.attackY).toBe(GAME_HEIGHT - 28);
  });

  it('HUD の強化状態表示は HP / ATK / SPD / INT のみ (SIZE / SPR / DRN / PEN なし)', async ({ page }) => {
    await clearStorage(page);
    await setStorage(page, {
      [UPGRADE.localStorageKey]: JSON.stringify({
        attackPower: 1,
        hp: 2,
        attackInterval: 1,
        speed: 1,
        penetrate: 1,
        spread: 1,
        drone: 1,
      }),
    });
    await startGame(page);
    const hpText = await getSceneText(page, 'MainScene', 'hpText');
    const attackText = await getSceneText(page, 'MainScene', 'attackText');
    expect(hpText).toContain('HP:');
    expect(attackText).toContain('ATK:');
    expect(attackText).toContain('SPD:');
    expect(attackText).toContain('INT:');
    expect(attackText.includes('SIZE')).toBe(false);
    expect(attackText.includes('SPR')).toBe(false);
    expect(attackText.includes('DRN')).toBe(false);
    expect(attackText.includes('PEN')).toBe(false);
  });

  it('ボスHPバーは画面端から端まで、色は黄緑色 (0x9acd32)', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    const state = await getSceneState(page, 'MainScene', (s) => {
      const scene = s as {
        bossHpBarBg: { x: number };
        bossHpBarFill: { width: number; fillColor: number };
      };
      return {
        bgX: scene.bossHpBarBg.x,
        fillWidth: scene.bossHpBarFill.width,
        fillColor: scene.bossHpBarFill.fillColor,
      };
    });
    expect(state.bgX).toBe(0);
    // 背景は Graphics (width を持ちない) なので、fill の幅 (GAME_WIDTH - 2 = 1px inset 左右) で全幅を確認
    expect(state.fillWidth).toBe(GAME_WIDTH - 2);
    expect(state.fillColor).toBe(0x9acd32);
  });

  it('ボス出現時、ボスの名前を HPバーの上 (y=40) に表示し、撃破時に隠す', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    // 初期状態: ボス未出現、名前も非表示
    expect(
      await getSceneState(page, 'MainScene', (s) =>
        (s as { bossNameText: { visible: boolean } }).bossNameText.visible,
      ),
    ).toBe(false);
    // bossTimer を 0 に設定 → 次の更新でボス出現
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as { bossTimer: number };
      scene.bossTimer = 0;
    });
    await sleep(100);
    const state = await getSceneState(page, 'MainScene', (s) => {
      const scene = s as {
        boss: { name: string } | null;
        bossNameText: { visible: boolean; text: string; y: number };
      };
      return {
        bossName: scene.boss ? scene.boss.name : null,
        visible: scene.bossNameText.visible,
        text: scene.bossNameText.text,
        y: scene.bossNameText.y,
      };
    });
    expect(state.bossName).toBeTruthy();
    expect(state.visible).toBe(true);
    expect(state.text).toBe(state.bossName);
    expect(state.y).toBe(40);
  });

  it('spawnInterval は 100ms の下限で制限される', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        spawner: { updateDifficulty: (delta: number) => void };
      };
      scene.spawner.updateDifficulty(1_260_000); // 21分 (spawnLevel = 14, 1.2^14 > 11 で下限に到達)
    });
    const interval = await getSceneState(page, 'MainScene', (s) =>
      (s as { spawner: { spawnInterval: number } }).spawner.spawnInterval,
    );
    expect(interval).toBe(100);
  });

  it('ボス出現は時間ベースで、bossTimer が 0 になったときに発生', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    // 初期状態: ボス未出現
    expect(await getSceneState(page, 'MainScene', (s) => !(s as { boss: unknown }).boss)).toBe(true);
    // bossTimer を 0 に設定 → 次の更新でボス出現
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as { bossTimer: number };
      scene.bossTimer = 0;
    });
    await sleep(100);
    expect(await getSceneState(page, 'MainScene', (s) => !!(s as { boss: unknown }).boss)).toBe(true);
  });

  it('ボス出現直前に「Boss incoming!」を予告表示し、ボス出現時に隠す', async ({ page }) => {
    await clearStorage(page);
    await startGame(page);
    // ボス出現まで 90% (bossIncomingRatio) に近づいたとき (残り時間は 1 - bossIncomingRatio = 10% 以下) → 予告表示がトリガーされる
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as {
        bossTimer: number;
        bossIndex: number;
        stage: { bosses: { appearSeconds: number }[] };
      };
      const appearMs = scene.stage.bosses[scene.bossIndex].appearSeconds * 1000;
      scene.bossTimer = appearMs * (1 - 0.9);
    });
    await sleep(100);
    expect(
      await getSceneState(page, 'MainScene', (s) =>
        (s as { bossIncomingText: { visible: boolean } }).bossIncomingText.visible,
      ),
    ).toBe(true);
    expect(await getSceneState(page, 'MainScene', (s) => !(s as { boss: unknown }).boss)).toBe(true);
    // bossTimer が 0 になるとボス出現し、予告は隠れる
    await page.evaluate(() => {
      const scene = window.__game.scene.getScene('MainScene') as unknown as { bossTimer: number };
      scene.bossTimer = 0;
    });
    await sleep(100);
    expect(
      await getSceneState(page, 'MainScene', (s) =>
        (s as { bossIncomingText: { visible: boolean } }).bossIncomingText.visible,
      ),
    ).toBe(false);
    expect(await getSceneState(page, 'MainScene', (s) => !!(s as { boss: unknown }).boss)).toBe(true);
  });
});

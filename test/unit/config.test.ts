import { describe, expect, it } from 'vitest';
import {
  DIFFICULTY,
  STAGES,
  STAGE_ORDER,
  ITEM,
  UPGRADE,
  BOSS_TYPES,
} from '../../src/config';

describe('UPGRADE コスト', () => {
  it('attackPower: 2^p', () => {
    expect(UPGRADE.attackPower.coinCost(0)).toBe(1);
    expect(UPGRADE.attackPower.coinCost(1)).toBe(2);
    expect(UPGRADE.attackPower.coinCost(2)).toBe(4);
  });

  it('hp: 2^p', () => {
    expect(UPGRADE.hp.coinCost(0)).toBe(1);
    expect(UPGRADE.hp.coinCost(3)).toBe(8);
  });

  it('attackInterval: 2^p', () => {
    expect(UPGRADE.attackInterval.coinCost(0)).toBe(1);
    expect(UPGRADE.attackInterval.coinCost(1)).toBe(2);
    expect(UPGRADE.attackInterval.coinCost(4)).toBe(16);
  });

  it('speed: 10 * 4^p (report013)', () => {
    expect(UPGRADE.speed.coinCost(0)).toBe(10);
    expect(UPGRADE.speed.coinCost(1)).toBe(40);
    expect(UPGRADE.speed.coinCost(2)).toBe(160);
    expect(UPGRADE.speed.coinCost(10)).toBe(10 * 4 ** 10);
  });

  it('penetrate: 固定 100 (report016)', () => {
    expect(UPGRADE.penetrate.coinCost(0)).toBe(100);
  });

  it('itemRange: 10^(2+p) (report017)', () => {
    expect(UPGRADE.itemRange.coinCost(0)).toBe(100);
    expect(UPGRADE.itemRange.coinCost(1)).toBe(1000);
    expect(UPGRADE.itemRange.coinCost(2)).toBe(10000);
    expect(UPGRADE.itemRange.coinCost(4)).toBe(10 ** 6);
  });

  it('spread: 5 * 10^(2+2p) (report018)', () => {
    expect(UPGRADE.spread.coinCost(0)).toBe(500);
    expect(UPGRADE.spread.coinCost(1)).toBe(50000);
    expect(UPGRADE.spread.coinCost(2)).toBe(5000000);
  });

  it('drone: 5000 * 10^p', () => {
    expect(UPGRADE.drone.coinCost(0)).toBe(5000);
    expect(UPGRADE.drone.coinCost(1)).toBe(50000);
    expect(UPGRADE.drone.coinCost(2)).toBe(500000);
    expect(UPGRADE.drone.coinCost(4)).toBe(5 * 10 ** 7);
    expect(UPGRADE.drone.coinCost(5)).toBe(5 * 10 ** 8);
  });

  it('購入回数上限', () => {
    expect(UPGRADE.attackPower.maxPurchases).toBe(Infinity);
    expect(UPGRADE.hp.maxPurchases).toBe(Infinity);
    expect(UPGRADE.attackInterval.maxPurchases).toBe(Infinity);
    expect(UPGRADE.speed.maxPurchases).toBe(10);
    expect(UPGRADE.penetrate.maxPurchases).toBe(1);
    expect(UPGRADE.itemRange.maxPurchases).toBe(5);
    expect(UPGRADE.spread.maxPurchases).toBe(2);
    expect(UPGRADE.drone.maxPurchases).toBe(5);
  });
});

describe('ITEM weights', () => {
  it('加重の合計は 100', () => {
    const total =
      ITEM.weights.hp + ITEM.weights.attack + ITEM.weights.size + ITEM.weights.attackInterval + ITEM.weights.speed;
    expect(total).toBe(100);
  });

  it('すべて正の値', () => {
    for (const weight of Object.values(ITEM.weights)) {
      expect(weight).toBeGreaterThan(0);
    }
  });
});

describe('STAGES', () => {
  it('STAGE_ORDER は [stage1, stage2, stage3, stage4] の順', () => {
    expect(STAGE_ORDER).toEqual(['stage1', 'stage2', 'stage3', 'stage4']);
  });

  it('stage1 の設定値 (生値)', () => {
    const s = STAGES.stage1;
    expect(s.id).toBe('stage1');
    expect(s.name).toBe('Stage 1');
    expect(s.enemyBaseHp).toBe(1);
    expect(s.enemyHpStep).toBe(1);
    expect(s.enemyHpStepSeconds).toBe(90);
    expect(s.spawnInterval).toBe(1100);
    expect(s.spawnStepSeconds).toBe(90);
    expect(s.spawnRateStep).toBe(0.2);
    expect(s.spawnCount).toBe(1);
    expect(s.bossLaserBaseInterval).toBe(2000);
    expect(s.bossLaserMinInterval).toBe(300);
  });

  it('DIFFICULTY: spawnInterval の下限とボス出現予定表示の比例は定数で管理される', () => {
    expect(DIFFICULTY.minSpawnInterval).toBe(100);
    expect(DIFFICULTY.bossIncomingRatio).toBe(0.9);
  });

  it('ボスの順序リストはステージ別 (順序・出現タイミング・HP補正)', () => {
    // stage1: スウォームネスト ×3 (最後の1体だけ HP×3)
    expect(STAGES.stage1.bosses).toEqual([
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 90 },
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 90 },
      { type: 'swarmNest', hpMultiplier: 3, appearSeconds: 90 },
    ]);
    // stage2: スウォームネスト ×2 + オービタルスナイパー ×1 (スナイパーは HP×4)
    expect(STAGES.stage2.bosses).toEqual([
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'orbitalSniper', hpMultiplier: 4, appearSeconds: 110 },
    ]);
    // stage3: スウォームネスト → オービタルスナイパー → スターセイバー (セイバーは HP×1.5)
    expect(STAGES.stage3.bosses).toEqual([
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'orbitalSniper', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'starSaber', hpMultiplier: 1.5, appearSeconds: 110 },
    ]);
    // stage4: スウォームネスト → オービタルスナイパー (HP×2) → スウォームネスト (HP×3) → スターセイバー (HP×2) → ドレッドノート
    expect(STAGES.stage4.bosses).toEqual([
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 60 },
      { type: 'orbitalSniper', hpMultiplier: 2, appearSeconds: 60 },
      { type: 'swarmNest', hpMultiplier: 3, appearSeconds: 60 },
      { type: 'starSaber', hpMultiplier: 2, appearSeconds: 100 },
      { type: 'dreadnought', hpMultiplier: 1, appearSeconds: 30 },
    ]);
  });

  it('stage2 は stage1 より難易度が高い (基本パラメータが厳しい)', () => {
    const s1 = STAGES.stage1;
    const s2 = STAGES.stage2;
    expect(s2.id).toBe('stage2');
    expect(s2.name).toBe('Stage 2');
    // 敵の初期体力・上昇量
    expect(s2.enemyBaseHp).toBeGreaterThan(s1.enemyBaseHp);
    expect(s2.enemyHpStep).toBeGreaterThan(s1.enemyHpStep);
    // 出現頻度 (短間隔・速い上昇・同時多数)
    expect(s2.spawnInterval).toBeLessThan(s1.spawnInterval);
    expect(s2.spawnStepSeconds).toBeLessThan(s1.spawnStepSeconds);
    expect(s2.spawnRateStep).toBeGreaterThan(s1.spawnRateStep);
    expect(s2.spawnCount).toBeGreaterThan(s1.spawnCount);
    // 大型ミサイルの出現率 (高いほど難しい)
    expect(s2.spawnRates.heavyMissile).toBeGreaterThan(s1.spawnRates.heavyMissile);
    // ボスの攻撃頻度 (短ければ難しい)
    expect(s2.bossLaserBaseInterval).toBeLessThan(s1.bossLaserBaseInterval);
    expect(s2.bossLaserMinInterval).toBeLessThan(s1.bossLaserMinInterval);
  });

  it('stage4 の設定値 (生値)', () => {
    const s = STAGES.stage4;
    expect(s.id).toBe('stage4');
    expect(s.name).toBe('Stage 4');
    expect(s.enemyBaseHp).toBe(10);
    expect(s.enemyHpStep).toBe(10);
    expect(s.enemyHpStepSeconds).toBe(40);
    expect(s.spawnInterval).toBe(600);
    expect(s.spawnStepSeconds).toBe(50);
    expect(s.spawnRateStep).toBe(0.35);
    expect(s.spawnCount).toBe(4);
    expect(s.bossLaserBaseInterval).toBe(800);
    expect(s.bossLaserMinInterval).toBe(80);
  });

  it('stage4 は stage3 より難易度が高い (基本パラメータが厳しい)', () => {
    const s3 = STAGES.stage3;
    const s4 = STAGES.stage4;
    expect(s4.id).toBe('stage4');
    expect(s4.name).toBe('Stage 4');
    // 敵の初期体力・上昇量
    expect(s4.enemyBaseHp).toBeGreaterThan(s3.enemyBaseHp);
    expect(s4.enemyHpStep).toBeGreaterThan(s3.enemyHpStep);
    expect(s4.enemyHpStepSeconds).toBeLessThan(s3.enemyHpStepSeconds);
    // 出現頻度 (短間隔・速い上昇)
    expect(s4.spawnInterval).toBeLessThan(s3.spawnInterval);
    expect(s4.spawnStepSeconds).toBeLessThan(s3.spawnStepSeconds);
    // ボスの攻撃頻度 (短ければ難しい)
    expect(s4.bossLaserBaseInterval).toBeLessThan(s3.bossLaserBaseInterval);
    expect(s4.bossLaserMinInterval).toBeLessThan(s3.bossLaserMinInterval);
  });

  // 出現率は将来のチューニングで値が変わる可能性があるため、不変条件のみを検証する
  describe('spawnRates (不変条件)', () => {
    it('各ステージの出現率は 1000 分率で合計 1000', () => {
      for (const s of Object.values(STAGES)) {
        const sum =
          s.spawnRates.missile +
          s.spawnRates.heavyMissile +
          s.spawnRates.stinger +
          s.spawnRates.gunship;
        expect(sum).toBe(1000);
      }
    });

    it('出現率はすべて 0 以上', () => {
      for (const s of Object.values(STAGES)) {
        for (const rate of Object.values(s.spawnRates)) {
          expect(rate).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('スティンガーとガンシップは stage3 / stage4 にのみ存在', () => {
      expect(STAGES.stage1.spawnRates.stinger).toBe(0);
      expect(STAGES.stage1.spawnRates.gunship).toBe(0);
      expect(STAGES.stage2.spawnRates.stinger).toBe(0);
      expect(STAGES.stage2.spawnRates.gunship).toBe(0);
      expect(STAGES.stage3.spawnRates.stinger).toBeGreaterThan(0);
      expect(STAGES.stage3.spawnRates.gunship).toBeGreaterThan(0);
      expect(STAGES.stage4.spawnRates.stinger).toBeGreaterThan(0);
      expect(STAGES.stage4.spawnRates.gunship).toBeGreaterThan(0);
    });
  });

  it('scorePerCoin は各ステージで正の値 (将来のチューニング前提)', () => {
    for (const s of Object.values(STAGES)) {
      expect(s.scorePerCoin.gameOver).toBeGreaterThan(0);
      expect(s.scorePerCoin.gameClear).toBeGreaterThan(0);
    }
  });
});

describe('BOSS_TYPES.scoreMultiplier', () => {
  it('各ボスのスコア係数は正の値 (将来のチューニング前提)', () => {
    for (const t of Object.values(BOSS_TYPES)) {
      expect(t.scoreMultiplier).toBeGreaterThan(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  BOSS,
  DIFFICULTY,
  ENEMY,
  KILL_TO_BOSS,
  KILL_TO_LEADER,
  STAGES,
  STAGE_ORDER,
  ITEM,
  UPGRADE,
} from '../../src/config';

describe('UPGRADE コスト', () => {
  it('attackPower: 10 * 2^p', () => {
    expect(UPGRADE.attackPower.coinCost(0)).toBe(10);
    expect(UPGRADE.attackPower.coinCost(1)).toBe(20);
    expect(UPGRADE.attackPower.coinCost(2)).toBe(40);
  });

  it('hp: 10 * 2^p', () => {
    expect(UPGRADE.hp.coinCost(0)).toBe(10);
    expect(UPGRADE.hp.coinCost(3)).toBe(80);
  });

  it('attackInterval: 5 * 10^(1+p)', () => {
    expect(UPGRADE.attackInterval.coinCost(0)).toBe(50);
    expect(UPGRADE.attackInterval.coinCost(1)).toBe(500);
    expect(UPGRADE.attackInterval.coinCost(4)).toBe(500000);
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

  it('drone: 5 * 10^(2+2p) (report018)', () => {
    expect(UPGRADE.drone.coinCost(0)).toBe(500);
    expect(UPGRADE.drone.coinCost(1)).toBe(50000);
    expect(UPGRADE.drone.coinCost(2)).toBe(5000000);
    expect(UPGRADE.drone.coinCost(4)).toBe(5 * 10 ** 10);
    expect(UPGRADE.drone.coinCost(5)).toBe(5 * 10 ** 12);
  });

  it('購入回数上限', () => {
    expect(UPGRADE.attackPower.maxPurchases).toBe(Infinity);
    expect(UPGRADE.hp.maxPurchases).toBe(Infinity);
    expect(UPGRADE.attackInterval.maxPurchases).toBe(5);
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
  it('STAGE_ORDER は [stage1, stage2] の順', () => {
    expect(STAGE_ORDER).toEqual(['stage1', 'stage2']);
  });

  it('stage1 は既存の定数 (ENEMY / DIFFICULTY / BOSS / KILL_TO_*) に準拠する', () => {
    const s = STAGES.stage1;
    expect(s.id).toBe('stage1');
    expect(s.name).toBe('Stage 1');
    expect(s.enemyBaseHp).toBe(ENEMY.baseHp);
    expect(s.enemyHpStep).toBe(1);
    expect(s.enemyHpStepSeconds).toBe(DIFFICULTY.hpStepSeconds);
    expect(s.spawnInterval).toBe(ENEMY.spawnInterval);
    expect(s.spawnStepSeconds).toBe(DIFFICULTY.spawnStepSeconds);
    expect(s.spawnRateStep).toBe(DIFFICULTY.spawnRateStep);
    expect(s.spawnCount).toBe(1);
    expect(s.killToLeader).toBe(KILL_TO_LEADER);
    expect(s.killToBoss).toBe(KILL_TO_BOSS);
    expect(s.bossHpMultiplier).toBe(BOSS.hpMultiplier);
    expect(s.bossLaserBaseInterval).toBe(BOSS.laserBaseInterval);
    expect(s.bossLaserMinInterval).toBe(BOSS.laserMinInterval);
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
    // リーダー出現の敵撃破数 (小さいほど出現頻度が高い = 難しい)
    expect(s2.killToLeader).toBeLessThan(s1.killToLeader);
    // ボス出現の敵撃破数 (stage2 はボスの出現までの距離を上げ、代わりにボスを強化)
    expect(s2.killToBoss).toBeGreaterThan(s1.killToBoss);
    // ボスの体力倍率・攻撃頻度
    expect(s2.bossHpMultiplier).toBeGreaterThan(s1.bossHpMultiplier);
    expect(s2.bossLaserBaseInterval).toBeLessThan(s1.bossLaserBaseInterval);
    expect(s2.bossLaserMinInterval).toBeLessThan(s1.bossLaserMinInterval);
  });
});

import { describe, expect, it } from 'vitest';
import { ITEM, UPGRADE } from '../../src/config';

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

  it('購入回数上限', () => {
    expect(UPGRADE.attackPower.maxPurchases).toBe(Infinity);
    expect(UPGRADE.hp.maxPurchases).toBe(Infinity);
    expect(UPGRADE.attackInterval.maxPurchases).toBe(5);
    expect(UPGRADE.speed.maxPurchases).toBe(10);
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

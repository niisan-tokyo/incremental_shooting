import { beforeEach, describe, expect, it } from 'vitest';
import { UPGRADE } from '../../src/config';
import { UpgradeStore } from '../../src/utils/UpgradeStore';
import { createLocalStorage, installLocalStorage } from './helpers/localStorage';

describe('UpgradeStore', () => {
  let localStorage: ReturnType<typeof createLocalStorage>;

  beforeEach(() => {
    localStorage = createLocalStorage();
    installLocalStorage(localStorage);
  });

  it('保存なしのとき全項目 0 で読み込まれる', () => {
    expect(UpgradeStore.load()).toEqual({
      attackPower: 0,
      hp: 0,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
    });
  });

  it('保存済みの値が読み込まれる', () => {
    UpgradeStore.save({ attackPower: 2, hp: 1, attackInterval: 3, speed: 4, penetrate: 1, itemRange: 2 });
    expect(UpgradeStore.load()).toEqual({
      attackPower: 2,
      hp: 1,
      attackInterval: 3,
      speed: 4,
      penetrate: 1,
      itemRange: 2,
    });
  });

  it('上限を超える保存値は上限まで落とされる (report012)', () => {
    localStorage.setItem(UPGRADE.localStorageKey, JSON.stringify({ attackInterval: 7, speed: 15, penetrate: 2, itemRange: 6 }));
    expect(UpgradeStore.load()).toEqual({
      attackPower: 0,
      hp: 0,
      attackInterval: 5, // maxPurchases: 5 で clamp
      speed: 10, // maxPurchases: 10 で clamp
      penetrate: 1, // maxPurchases: 1 で clamp
      itemRange: 5, // maxPurchases: 5 で clamp
    });
  });

  it('無制限のアップグレードは値のまま', () => {
    localStorage.setItem(UPGRADE.localStorageKey, JSON.stringify({ attackPower: 100, hp: 100 }));
    expect(UpgradeStore.load()).toEqual({
      attackPower: 100,
      hp: 100,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
    });
  });

  it('不正な JSON のときは初期値を返す (例外を投げない)', () => {
    localStorage.setItem(UPGRADE.localStorageKey, '{invalid');
    expect(UpgradeStore.load()).toEqual({
      attackPower: 0,
      hp: 0,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
    });
  });

  it('数値以外・負数・小数値は無視される', () => {
    localStorage.setItem(
      UPGRADE.localStorageKey,
      JSON.stringify({ attackPower: 'abc', hp: -1, attackInterval: 1.5, speed: 0, penetrate: 0.5 }),
    );
    expect(UpgradeStore.load()).toEqual({
      attackPower: 0,
      hp: 0,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
    });
  });

  it('localStorage が利用できない環境では初期値を返す・保存も無視する', () => {
    installLocalStorage(undefined);
    expect(UpgradeStore.load()).toEqual({
      attackPower: 0,
      hp: 0,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
    });
    expect(() => UpgradeStore.save({ attackPower: 1, hp: 0, attackInterval: 0, speed: 0, penetrate: 0, itemRange: 0 })).not
      .toThrow();
  });
});

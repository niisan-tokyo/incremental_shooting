import { beforeEach, describe, expect, it } from 'vitest';
import { COIN } from '../../src/config';
import { CoinStore } from '../../src/utils/CoinStore';
import { createLocalStorage, installLocalStorage } from './helpers/localStorage';

describe('CoinStore', () => {
  let localStorage: ReturnType<typeof createLocalStorage>;

  beforeEach(() => {
    localStorage = createLocalStorage();
    installLocalStorage(localStorage);
  });

  it('保存なしのとき 0 を読み込む', () => {
    expect(CoinStore.load()).toBe(0);
  });

  it('保存済みの値を読み込む', () => {
    CoinStore.save(90);
    expect(CoinStore.load()).toBe(90);
  });

  it('0 は 0 として扱われる', () => {
    localStorage.setItem(COIN.localStorageKey, '0');
    expect(CoinStore.load()).toBe(0);
  });

  it('負数・非数値・空文字は 0 として扱われる', () => {
    for (const raw of ['-5', 'abc', '']) {
      localStorage.setItem(COIN.localStorageKey, raw);
      expect(CoinStore.load()).toBe(0);
    }
  });

  it('小数値は parseInt で切り捨てられる (12.5 -> 12)', () => {
    localStorage.setItem(COIN.localStorageKey, '12.5');
    expect(CoinStore.load()).toBe(12);
  });

  it('clear() で保存済みの値を削除する', () => {
    CoinStore.save(90);
    expect(CoinStore.load()).toBe(90);
    CoinStore.clear();
    expect(CoinStore.load()).toBe(0);
  });

  it('localStorage が利用できない環境では 0 を返す・保存も無視する', () => {
    installLocalStorage(undefined);
    expect(CoinStore.load()).toBe(0);
    expect(() => CoinStore.save(10)).not.toThrow();
    expect(() => CoinStore.clear()).not.toThrow();
  });
});

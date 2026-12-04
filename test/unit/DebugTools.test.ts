import { beforeEach, describe, expect, it } from 'vitest';
import { COIN, STAGE, UPGRADE } from '../../src/config';
import { resetAll } from '../../src/utils/DebugTools';
import { createLocalStorage, installLocalStorage } from './helpers/localStorage';

describe('resetAll', () => {
  let localStorage: ReturnType<typeof createLocalStorage>;

  beforeEach(() => {
    localStorage = createLocalStorage();
    installLocalStorage(localStorage);
  });

  it('コイン・ステージ・アップグレードの保存値をすべて削除する', () => {
    localStorage.setItem(COIN.localStorageKey, '100');
    localStorage.setItem(STAGE.localStorageKey, 'stage2');
    localStorage.setItem(UPGRADE.localStorageKey, JSON.stringify({ attackPower: 3 }));

    resetAll();

    expect(localStorage.getItem(COIN.localStorageKey)).toBe(null);
    expect(localStorage.getItem(STAGE.localStorageKey)).toBe(null);
    expect(localStorage.getItem(UPGRADE.localStorageKey)).toBe(null);
  });

  it('localStorage が利用できない環境でも例外を投げない', () => {
    installLocalStorage(undefined);
    expect(() => resetAll()).not.toThrow();
  });
});

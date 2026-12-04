import { COIN } from '../config';

// localStorage へのコイン保持量の読み書き (保存不能な環境でも動作しないよう try/catch で回避)
export class CoinStore {
  static load(): number {
    try {
      const raw = localStorage.getItem(COIN.localStorageKey);
      const value = raw ? parseInt(raw, 10) : 0;
      return Number.isInteger(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  static save(coins: number): void {
    try {
      localStorage.setItem(COIN.localStorageKey, String(coins));
    } catch {
      // 保存不能な環境では無視する
    }
  }

  static clear(): void {
    try {
      localStorage.removeItem(COIN.localStorageKey);
    } catch {
      // 保存不能な環境では無視する
    }
  }
}

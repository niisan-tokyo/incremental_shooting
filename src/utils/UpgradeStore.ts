import { UPGRADE } from '../config';

export type UpgradeKey = 'attackPower' | 'hp' | 'attackInterval' | 'speed' | 'penetrate' | 'itemRange' | 'spread' | 'drone';

export interface UpgradeState {
  attackPower: number;
  hp: number;
  attackInterval: number;
  speed: number;
  penetrate: number;
  itemRange: number;
  spread: number;
  drone: number;
}

// localStorage への各永続アップグレードの購入回数読み書き (保存不能な環境でも動作しないよう try/catch で回避)
export class UpgradeStore {
  static load(): UpgradeState {
    const state: UpgradeState = {
      attackPower: 0,
      hp: 0,
      attackInterval: 0,
      speed: 0,
      penetrate: 0,
      itemRange: 0,
      spread: 0,
      drone: 0,
    };
    try {
      const raw = localStorage.getItem(UPGRADE.localStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UpgradeState>;
        for (const key of Object.keys(state) as UpgradeKey[]) {
          const value = parsed[key];
          if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
            // 上限を超えて保存された値は上限まで落とす
            state[key] = Math.min(value, UPGRADE[key].maxPurchases);
          }
        }
      }
    } catch {
      // 保存不能な環境では初期値を返す
    }
    return state;
  }

  static save(state: UpgradeState): void {
    try {
      localStorage.setItem(UPGRADE.localStorageKey, JSON.stringify(state));
    } catch {
      // 保存不能な環境では無視する
    }
  }

  static clear(): void {
    try {
      localStorage.removeItem(UPGRADE.localStorageKey);
    } catch {
      // 保存不能な環境では無視する
    }
  }
}

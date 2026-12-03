// node 環境 (vitest) 用の in-memory localStorage シーム。
// CoinStore / UpgradeStore は globalThis.localStorage に直接アクセスする。
export interface LocalStorageShim {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
}

export function createLocalStorage(): LocalStorageShim {
  const store = new Map<string, string>();
  return {
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

export function installLocalStorage(shim: LocalStorageShim | undefined): void {
  if (shim === undefined) {
    delete (globalThis as Record<string, unknown>).localStorage;
  } else {
    (globalThis as Record<string, unknown>).localStorage = shim;
  }
}

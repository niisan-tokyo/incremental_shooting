import { STAGE, STAGE_ORDER, StageId } from '../config';

// localStorage へのクリア済みステージの読み書き。
// 最もクリアしたステージのID ('stage1' / 'stage2') を保持し、より高いステージのみを更新する。
// 保存不能な環境でも動作しないよう try/catch で回避する。
export class StageStore {
  // 最もクリアしたステージID (未クリアなら '')
  static load(): StageId | '' {
    try {
      const raw = localStorage.getItem(STAGE.localStorageKey);
      if (raw && STAGE_ORDER.includes(raw as StageId)) {
        return raw as StageId;
      }
      return '';
    } catch {
      return '';
    }
  }

  // クリア済みステージを記録 (現在の記録より高いステージのみ更新)
  static save(stageId: StageId): void {
    const current = StageStore.load();
    const currentIdx = STAGE_ORDER.findIndex((s) => s === current);
    if (STAGE_ORDER.indexOf(stageId) <= currentIdx) {
      return;
    }
    try {
      localStorage.setItem(STAGE.localStorageKey, stageId);
    } catch {
      // 保存不能な環境では無視する
    }
  }

  // ステージが選択可能か (stage1 は常に可能、その後のステージは前のステージクリア後に可能)
  static isUnlocked(stageId: StageId): boolean {
    const index = STAGE_ORDER.indexOf(stageId);
    if (index === 0) {
      return true;
    }
    const current = StageStore.load();
    const currentIdx = STAGE_ORDER.findIndex((s) => s === current);
    return currentIdx >= index - 1;
  }

  static clear(): void {
    try {
      localStorage.removeItem(STAGE.localStorageKey);
    } catch {
      // 保存不能な環境では無視する
    }
  }
}

import { beforeEach, describe, expect, it } from 'vitest';
import { STAGE, STAGE_ORDER } from '../../src/config';
import { StageStore } from '../../src/utils/StageStore';
import { createLocalStorage, installLocalStorage } from './helpers/localStorage';

describe('StageStore', () => {
  let localStorage: ReturnType<typeof createLocalStorage>;

  beforeEach(() => {
    localStorage = createLocalStorage();
    installLocalStorage(localStorage);
  });

  it('保存なしのときは空文字を返す', () => {
    expect(StageStore.load()).toBe('');
  });

  it('保存済みのステージIDを読み込む', () => {
    StageStore.save('stage1');
    expect(StageStore.load()).toBe('stage1');
  });

  it('無効な値 (未登録のID・空文字・非数値) は空文字として扱われる', () => {
    for (const raw of ['stage5', '', 'abc', '123']) {
      localStorage.setItem(STAGE.localStorageKey, raw);
      expect(StageStore.load()).toBe('');
    }
  });

  it('保存はより高いステージのみ更新する (stage1 後に stage2, 逆は更新されない)', () => {
    StageStore.save('stage1');
    StageStore.save('stage2');
    expect(StageStore.load()).toBe('stage2');

    // stage2 後に stage1 を保存しても更新されない
    StageStore.save('stage1');
    expect(StageStore.load()).toBe('stage2');

    // 同じステージを再保存しても変化なし
    StageStore.save('stage2');
    expect(StageStore.load()).toBe('stage2');
  });

  it('stage1 は常に選択可能', () => {
    expect(StageStore.isUnlocked('stage1')).toBe(true);
  });

  it('stage2 は stage1 クリア前に選択不可、クリア後に選択可能', () => {
    expect(StageStore.isUnlocked('stage2')).toBe(false);
    StageStore.save('stage1');
    expect(StageStore.isUnlocked('stage2')).toBe(true);
    // stage2 もクリア済みなら引き続き選択可能
    StageStore.save('stage2');
    expect(StageStore.isUnlocked('stage2')).toBe(true);
  });

  it('clear() で保存済みのステージIDを削除する', () => {
    StageStore.save('stage2');
    expect(StageStore.load()).toBe('stage2');
    StageStore.clear();
    expect(StageStore.load()).toBe('');
  });

  it('localStorage が利用できない環境では空文字を返し・保存も無視する', () => {
    installLocalStorage(undefined);
    expect(StageStore.load()).toBe('');
    expect(StageStore.isUnlocked('stage1')).toBe(true);
    expect(StageStore.isUnlocked('stage2')).toBe(false);
    expect(() => StageStore.save('stage1')).not.toThrow();
    expect(() => StageStore.clear()).not.toThrow();
  });

  it('stage3 は stage2 クリア前に選択不可、クリア後に選択可能', () => {
    expect(StageStore.isUnlocked('stage3')).toBe(false);
    StageStore.save('stage1');
    expect(StageStore.isUnlocked('stage3')).toBe(false);
    StageStore.save('stage2');
    expect(StageStore.isUnlocked('stage3')).toBe(true);
  });

  it('stage4 は stage3 クリア前に選択不可、クリア後に選択可能', () => {
    expect(StageStore.isUnlocked('stage4')).toBe(false);
    StageStore.save('stage1');
    expect(StageStore.isUnlocked('stage4')).toBe(false);
    StageStore.save('stage3');
    expect(StageStore.isUnlocked('stage4')).toBe(true);
  });

  it('STAGE_ORDER は [stage1, stage2, stage3, stage4] の順', () => {
    expect(STAGE_ORDER).toEqual(['stage1', 'stage2', 'stage3', 'stage4']);
  });
});

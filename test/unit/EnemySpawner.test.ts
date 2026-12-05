import { describe, expect, it, vi } from 'vitest';

// Phaser は node では動かないためモックする (helpers/phaserMock)
vi.mock('phaser', async () => import('./helpers/phaserMock'));

import { EnemySpawner } from '../../src/utils/EnemySpawner';
import { STAGES, DIFFICULTY, type StageConfig } from '../../src/config';
import { Enemy } from '../../src/entities/Enemy';
import { Stinger } from '../../src/entities/Stinger';
import { Gunship } from '../../src/entities/Gunship';

// モックした敵グループ (add を呼ばれた敵を記録)
function makeSpawner(stage: StageConfig) {
  const added: unknown[] = [];
  const scene: any = {};
  const enemies: any = { add: (obj: unknown) => added.push(obj) };
  const spawner = new EnemySpawner(scene, enemies, stage);
  return { spawner, added };
}

describe('EnemySpawner', () => {
  describe('初期化 (reset)', () => {
    it('コンストラクタでステージの初期値を設定する', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      expect(spawner.enemyHp).toBe(STAGES.stage1.enemyBaseHp);
      expect(spawner.spawnInterval).toBe(STAGES.stage1.spawnInterval);
    });

    it('reset() で難易度をステージの初期値に戻す', () => {
      const { spawner } = makeSpawner(STAGES.stage3);
      spawner.updateDifficulty(100000); // 難易度を上昇させる
      expect(spawner.enemyHp).toBeGreaterThan(STAGES.stage3.enemyBaseHp);
      spawner.reset();
      expect(spawner.enemyHp).toBe(STAGES.stage3.enemyBaseHp);
      expect(spawner.spawnInterval).toBe(STAGES.stage3.spawnInterval);
    });
  });

  describe('updateDifficulty (難易度上昇)', () => {
    it('敵HPは enemyHpStepSeconds ごとに enemyHpStep だけ増加する', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      spawner.updateDifficulty(90000); // 90秒: level 1
      expect(spawner.enemyHp).toBe(STAGES.stage1.enemyBaseHp + 1 * STAGES.stage1.enemyHpStep);
      spawner.updateDifficulty(90000); // 180秒: level 2
      expect(spawner.enemyHp).toBe(STAGES.stage1.enemyBaseHp + 2 * STAGES.stage1.enemyHpStep);
    });

    it('生成間隔は spawnStepSeconds ごとに spawnRateStep 倍率で縮小する', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      spawner.updateDifficulty(90000); // spawnLevel 1
      expect(spawner.spawnInterval).toBeCloseTo(
        STAGES.stage1.spawnInterval / Math.pow(1 + STAGES.stage1.spawnRateStep, 1),
        6,
      );
    });

    it('生成間隔は DIFFICULTY.minSpawnInterval で下限が適用される', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      // spawnLevel 14 で 1100 / 1.2^14 ≒ 85.8 < 100 になる
      spawner.updateDifficulty(1_260_000); // 21分
      expect(spawner.spawnInterval).toBe(DIFFICULTY.minSpawnInterval);
    });
  });

  describe('update (生成)', () => {
    it('bossActive=true のときは難易度が上昇しない', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      spawner.update(90000, true); // ボス出現中
      expect(spawner.enemyHp).toBe(STAGES.stage1.enemyBaseHp);
    });

    it('bossActive=false のときは難易度が上昇する', () => {
      const { spawner } = makeSpawner(STAGES.stage1);
      spawner.update(90000, false);
      expect(spawner.enemyHp).toBe(STAGES.stage1.enemyBaseHp + 1 * STAGES.stage1.enemyHpStep);
    });

    it('spawnInterval に到達すると 1 生成分の敵が追加される', () => {
      const { spawner, added } = makeSpawner(STAGES.stage1);
      spawner.update(1100, false); // stage1: spawnInterval=1100, spawnCount=1
      expect(added.length).toBe(1);
      expect(added[0]).toBeInstanceOf(Enemy);
    });

    it('spawnCount だけ同時に出現する', () => {
      const { spawner, added } = makeSpawner(STAGES.stage3);
      spawner.update(700, false); // stage3: spawnInterval=700, spawnCount=4
      expect(added.length).toBe(4);
    });
  });

  describe('spawn (召喚)', () => {
    it('spawnStinger() は Stinger をグループに追加する', () => {
      const { spawner, added } = makeSpawner(STAGES.stage3);
      spawner.spawnStinger();
      expect(added.length).toBe(1);
      expect(added[0]).toBeInstanceOf(Stinger);
    });

    it('spawnSummonedGunship() は Gunship をグループに追加する', () => {
      const { spawner, added } = makeSpawner(STAGES.stage3);
      spawner.spawnSummonedGunship();
      expect(added.length).toBe(1);
      expect(added[0]).toBeInstanceOf(Gunship);
    });

    it('spawnSummonedGunship() は横移動の Gunship を移動方向へ回転する', () => {
      const { spawner, added } = makeSpawner(STAGES.stage3);
      spawner.spawnSummonedGunship();
      const gunship = added[0] as Gunship;
      // モックの Between(0,1) = 0.5 なので右端から左向き (vx < 0)
      expect(gunship.vx).toBeLessThan(0);
      expect(gunship.rotation).toBe(Math.PI / 2);
    });
  });
});

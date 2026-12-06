import { describe, expect, it, vi } from 'vitest';

// Phaser は node では動かないためモックする (helpers/phaserMock)
vi.mock('phaser', async () => import('./helpers/phaserMock'));

import { Boss, type BossCallbacks } from '../../src/entities/Boss';
import { SwarmNest } from '../../src/entities/SwarmNest';
import { OrbitalSniper } from '../../src/entities/OrbitalSniper';
import { StarSaber } from '../../src/entities/StarSaber';
import { Dreadnought } from '../../src/entities/Dreadnought';
import { STAGES, BOSS, BOSS_TYPES, type StageConfig } from '../../src/config';

// ボスを実際に生成し、callbacks をモックして返す
function createBoss(
  Ctor: new (scene: any, x: number, y: number, hp: number, stage: StageConfig, callbacks: BossCallbacks) => Boss,
  stage: StageConfig,
  hp = 100,
) {
  const fireLaser = vi.fn();
  const spawnStinger = vi.fn();
  const spawnGunship = vi.fn();
  const setSpawnCountMultiplier = vi.fn();
  const callbacks: BossCallbacks = { fireLaser, spawnStinger, spawnGunship, setSpawnCountMultiplier };
  const boss = new Ctor({} as any, 100, 100, hp, stage, callbacks);
  return { boss, fireLaser, spawnStinger, spawnGunship, setSpawnCountMultiplier };
}

describe('Boss', () => {
  describe('SwarmNest', () => {
    it('HP 満状態では base 間隔で両端 (左右) から 2 発射する', () => {
      const { boss, fireLaser } = createBoss(SwarmNest, STAGES.stage1, 100);
      boss.update(2000, 0, 0, 1); // stage1: bossLaserBaseInterval=2000
      expect(fireLaser).toHaveBeenCalledTimes(2);
      const [left, right] = fireLaser.mock.calls as Array<[number, number, number, number, number]>;
      expect(left[0]).toBeCloseTo(boss.x - boss.radius, 6);
      expect(right[0]).toBeCloseTo(boss.x + boss.radius, 6);
      expect(left[1]).toBeCloseTo(boss.y, 6);
      expect(right[1]).toBeCloseTo(boss.y, 6);
    });

    it('HP が下がると発射間隔が短縮される', () => {
      const { boss, fireLaser } = createBoss(SwarmNest, STAGES.stage1, 100);
      boss.hp = 50; // ratio=0.5 → interval=1000
      boss.update(999, 0, 0, 1);
      expect(fireLaser).not.toHaveBeenCalled();
      boss.update(1, 0, 0, 1);
      expect(fireLaser).toHaveBeenCalledTimes(2);
    });

    it('HP がほとんど残っても bossLaserMinInterval 以上になる', () => {
      const { boss, fireLaser } = createBoss(SwarmNest, STAGES.stage1, 100);
      boss.hp = 1; // ratio=0.01 → max(300, 2000*0.01=20) = 300
      boss.update(299, 0, 0, 1);
      expect(fireLaser).not.toHaveBeenCalled();
      boss.update(1, 0, 0, 1);
      expect(fireLaser).toHaveBeenCalledTimes(2);
    });

    it('scoreMultiplier は BOSS_TYPES から取得される', () => {
      const { boss } = createBoss(SwarmNest, STAGES.stage1, 100);
      expect(boss.scoreMultiplier).toBe(BOSS_TYPES.swarmNest.scoreMultiplier);
    });
  });

  describe('OrbitalSniper', () => {
    it('一定間隔で先端 1 か所からレーザーを 1 発射する', () => {
      const { boss, fireLaser } = createBoss(OrbitalSniper, STAGES.stage1, 100);
      boss.update(1000, 0, 0, 1); // laserInterval=1000
      expect(fireLaser).toHaveBeenCalledTimes(1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number]>;
      expect(args[0]).toBeCloseTo(boss.x, 6);
      expect(args[1]).toBeCloseTo(boss.y + boss.radius, 6);
    });

    it('レーザー速度は BOSS.laserSpeed * 1.5 (HP 非依存)', () => {
      const { boss, fireLaser } = createBoss(OrbitalSniper, STAGES.stage1, 100);
      boss.update(1000, 0, 0, 1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number]>;
      const speed = Math.hypot(args[2], args[3]);
      expect(speed).toBeCloseTo(BOSS.laserSpeed * BOSS_TYPES.orbitalSniper.laserSpeedMultiplier, 6);
    });

    it('一定間隔でスティンガーを召喚する (HP 満状態で min=1)', () => {
      const { boss, spawnStinger } = createBoss(OrbitalSniper, STAGES.stage1, 100);
      boss.update(3000, 0, 0, 1); // stingerSummonInterval=3000
      expect(spawnStinger).toHaveBeenCalledTimes(1);
    });

    it('HP が下がるとスティンガー召喚数が増える (0 状態で max=8)', () => {
      const { boss, spawnStinger } = createBoss(OrbitalSniper, STAGES.stage1, 100);
      boss.hp = 0; // ratio=0 → round(1 + 7*1) = 8
      boss.update(3000, 0, 0, 1);
      expect(spawnStinger).toHaveBeenCalledTimes(8);
    });
  });

  describe('StarSaber', () => {
    it('バースト中は両端から直下へ laserIntervalDuringBurst ごとに連射する', () => {
      const { boss, fireLaser } = createBoss(StarSaber, STAGES.stage1, 100);
      const t = BOSS_TYPES.starSaber;
      boss.update(t.laserIntervalDuringBurst, 0, 0, 1); // burst 中
      expect(fireLaser).toHaveBeenCalledTimes(2);
      boss.update(t.laserIntervalDuringBurst, 0, 0, 1); // burst 中 (2 回目)
      expect(fireLaser).toHaveBeenCalledTimes(4);
      boss.update(t.laserBurstDuration - 2 * t.laserIntervalDuringBurst, 0, 0, 1); // burst 終了
      expect(fireLaser).toHaveBeenCalledTimes(4); // 発射なし
    });

    it('レーザーは描画三角形の両端 (左上 / 右上頂点) から直下へ発射する', () => {
      const { boss, fireLaser } = createBoss(StarSaber, STAGES.stage1, 100);
      const t = BOSS_TYPES.starSaber;
      boss.update(t.laserIntervalDuringBurst, 0, 0, 1); // burst 中
      expect(fireLaser).toHaveBeenCalledTimes(2);
      const [left, right] = fireLaser.mock.calls as Array<[number, number, number, number, number]>;
      // 発射点は左右の頂点 (可視の両端) で、x 方向速度は 0 (直下)
      expect(left[0]).toBeCloseTo(boss.x + boss.leftVertex.x, 6);
      expect(left[1]).toBeCloseTo(boss.y + boss.leftVertex.y, 6);
      expect(right[0]).toBeCloseTo(boss.x + boss.rightVertex.x, 6);
      expect(right[1]).toBeCloseTo(boss.y + boss.rightVertex.y, 6);
      expect(left[2]).toBe(0);
      expect(right[2]).toBe(0);
    });

    it('バースト外では発射しない', () => {
      const { boss, fireLaser } = createBoss(StarSaber, STAGES.stage1, 100);
      const t = BOSS_TYPES.starSaber;
      boss.update(t.laserBurstInterval, 0, 0, 1); // burst の全期間を 1 回で飛ばす
      expect(fireLaser).not.toHaveBeenCalled();
    });

    it('一定間隔でガンシップを召喚する (HP 満状態で min=1)', () => {
      const { boss, spawnGunship } = createBoss(StarSaber, STAGES.stage1, 100);
      boss.update(15000, 0, 0, 1); // gunshipSummonInterval=15000
      expect(spawnGunship).toHaveBeenCalledTimes(1);
    });

    it('HP が下がるとガンシップ召喚数が増える (0 状態で max=4)', () => {
      const { boss, spawnGunship } = createBoss(StarSaber, STAGES.stage1, 100);
      boss.hp = 0; // ratio=0 → round(1 + 3*1) = 4
      boss.update(15000, 0, 0, 1);
      expect(spawnGunship).toHaveBeenCalledTimes(4);
    });

    it('move() は位置を変えない (固定)', () => {
      const { boss } = createBoss(StarSaber, STAGES.stage1, 100);
      const x0 = boss.x;
      const y0 = boss.y;
      boss.move(1000, 0, 0);
      expect(boss.x).toBe(x0);
      expect(boss.y).toBe(y0);
    });
  });

  describe('Dreadnought', () => {
    it('laserInterval ごとにランダム位置から laser を 1 発射する', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(499, 0, 0, 1);
      expect(fireLaser).not.toHaveBeenCalled();
      boss.update(1, 0, 0, 1);
      expect(fireLaser).toHaveBeenCalledTimes(1);
    });

    it('発射点はボスの半径以内にある', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(500, 0, 0, 1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number, number]>;
      expect(Math.hypot(args[0] - boss.x, args[1] - boss.y)).toBeLessThanOrEqual(boss.radius + 1e-6);
    });

    it('速度は BOSS.laserSpeed * laserSpeedMultiplier (半速)', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(500, 0, 0, 1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number, number]>;
      const speed = Math.hypot(args[2], args[3]);
      expect(speed).toBeCloseTo(BOSS.laserSpeed * BOSS_TYPES.dreadnought.laserSpeedMultiplier, 6);
    });

    it('半径は BOSS.laserRadius * laserRadiusMultiplier (5 倍)', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(500, 0, 0, 1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number, number]>;
      expect(args[5]).toBeCloseTo(BOSS.laserRadius * BOSS_TYPES.dreadnought.laserRadiusMultiplier, 6);
    });

    it('ダメージは敵HP * laserDamageMultiplier (4 倍)', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(500, 0, 0, 10); // enemyHp = 10
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number, number]>;
      expect(args[4]).toBeCloseTo(10 * BOSS_TYPES.dreadnought.laserDamageMultiplier, 6);
    });

    it('レーザーは自機 (playerX/playerY) に向かって発射する', () => {
      const { boss, fireLaser } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.update(500, 100, 100, 1);
      const [args] = fireLaser.mock.calls as Array<[number, number, number, number, number, number]>;
      // 発射点 (args[0], args[1]) からプレイヤー (100, 100) へ向かう方向と速度ベクトルの方向が一致
      const dirX = 100 - args[0];
      const dirY = 100 - args[1];
      expect(Math.sign(args[2])).toBe(Math.sign(dirX) || 0);
      expect(Math.sign(args[3])).toBe(Math.sign(dirY) || 0);
    });

    it('HP 半減時に一度だけ setSpawnCountMultiplier(2) を呼ぶ', () => {
      const { boss, setSpawnCountMultiplier } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.hp = 49; // ratio = 0.49 <= 0.5
      boss.update(1, 0, 0, 1);
      expect(setSpawnCountMultiplier).toHaveBeenCalledTimes(1);
      expect(setSpawnCountMultiplier).toHaveBeenCalledWith(2);
      boss.update(1, 0, 0, 1);
      expect(setSpawnCountMultiplier).toHaveBeenCalledTimes(1); // 2 回目は呼ばれない
    });

    it('HP 半減を超えていない限り setSpawnCountMultiplier を呼ばない', () => {
      const { boss, setSpawnCountMultiplier } = createBoss(Dreadnought, STAGES.stage4, 100);
      boss.hp = 51; // ratio = 0.51 > 0.5
      boss.update(1, 0, 0, 1);
      expect(setSpawnCountMultiplier).not.toHaveBeenCalled();
    });
  });
});

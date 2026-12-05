import Phaser from 'phaser';
import { BOSS, BOSS_TYPES, type BossType, type StageConfig } from '../config';
import { Boss, BossCallbacks } from './Boss';

/**
 * StarSaber (スターセイバー): 横長の形状。画面上半分の中央に固定。
 * 一定間隔で両端から直下へ 2 秒ほど隙間なく連射 (バースト)。
 * 一定間隔ごとに画面左右の端からガンシップを召喚 (HP 減少に応じて 1〜4 体)。
 */
export class StarSaber extends Boss {
  static readonly type: BossType = 'starSaber';
  private burstTimer = 0; // ms (スターセイバーのレーザーバーストのタイマー)

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    stage: StageConfig,
    callbacks: BossCallbacks,
  ) {
    super(scene, x, y, hp, StarSaber.type, stage, callbacks);
  }

  // starSaber は固定 (移動しない)
  move(_delta: number, _playerX: number, _playerY: number): void {}

  update(delta: number, _playerX: number, _playerY: number, enemyHp: number): void {
    const t = BOSS_TYPES.starSaber;
    this.burstTimer += delta;
    // バースト中は直下へ連射
    if (this.burstTimer < t.laserBurstDuration) {
      this.laserTimer += delta;
      if (this.laserTimer >= t.laserIntervalDuringBurst) {
        this.laserTimer = 0;
        // 両端 (描画三角形の左上 / 右上頂点) から直下へ発射
        this.callbacks.fireLaser(this.x + this.leftVertex.x, this.y + this.leftVertex.y, 0, BOSS.laserSpeed, enemyHp);
        this.callbacks.fireLaser(this.x + this.rightVertex.x, this.y + this.rightVertex.y, 0, BOSS.laserSpeed, enemyHp);
      }
    }
    // サイクル終了でリセット
    if (this.burstTimer >= t.laserBurstInterval) {
      this.burstTimer = 0;
      this.laserTimer = 0;
    }
    this.summonTimer += delta;
    if (this.summonTimer >= t.gunshipSummonInterval) {
      this.summonTimer = 0;
      for (let i = 0; i < this.getSummonCount(t.gunshipSummonMinCount, t.gunshipSummonMaxCount); i++) {
        this.callbacks.spawnGunship();
      }
    }
  }
}

import Phaser from 'phaser';
import { BOSS, BOSS_TYPES, type BossType, type StageConfig } from '../config';
import { Boss, BossCallbacks } from './Boss';

/**
 * OrbitalSniper (オービタルスナイパー): 細長い形状。
 * 上辺半分のランダム移動。先端 1 か所 (下端) から通常ボスの 1.5 倍速のレーザーを一定間隔で射撃 (HP非依存)。
 * 一定間隔ごとにスティンガーを召喚 (HP 減少に応じて 1〜8 体)。
 */
export class OrbitalSniper extends Boss {
  static readonly type: BossType = 'orbitalSniper';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    stage: StageConfig,
    callbacks: BossCallbacks,
  ) {
    super(scene, x, y, hp, OrbitalSniper.type, stage, callbacks);
  }

  update(delta: number, playerX: number, playerY: number, enemyHp: number): void {
    const t = BOSS_TYPES.orbitalSniper;
    this.laserTimer += delta;
    if (this.laserTimer >= t.laserInterval) {
      this.laserTimer = 0;
      // 先端 1 か所 (下端) から自機の位置に向けて 1.5 倍速のレーザー (一定間隔・HP非依存)
      const angle = Phaser.Math.Angle.Between(this.x, this.y + this.radius, playerX, playerY);
      const speed = BOSS.laserSpeed * t.laserSpeedMultiplier;
      this.callbacks.fireLaser(
        this.x,
        this.y + this.radius,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        enemyHp,
      );
    }
    this.summonTimer += delta;
    if (this.summonTimer >= t.stingerSummonInterval) {
      this.summonTimer = 0;
      for (let i = 0; i < this.getSummonCount(t.stingerSummonMinCount, t.stingerSummonMaxCount); i++) {
        this.callbacks.spawnStinger();
      }
    }
  }
}

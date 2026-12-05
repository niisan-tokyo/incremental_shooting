import Phaser from 'phaser';
import { BOSS, type BossType, type StageConfig } from '../config';
import { Boss, BossCallbacks } from './Boss';

/**
 * SwarmNest (スウォームネスト): 既存のボス。
 * 画面上半分でランダム移動し、両端 (左右) からプレイヤー方向へ発射。
 * レーザーの発射間隔は HP 減少とともに短縮する (stage の bossLaserBaseInterval / bossLaserMinInterval)。
 */
export class SwarmNest extends Boss {
  static readonly type: BossType = 'swarmNest';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    stage: StageConfig,
    callbacks: BossCallbacks,
  ) {
    super(scene, x, y, hp, SwarmNest.type, stage, callbacks);
  }

  update(delta: number, playerX: number, playerY: number, enemyHp: number): void {
    // 発射間隔は HP 減少とともに短縮: max(min, base * hpRatio)
    const ratio = this.hp / this.maxHp;
    const interval = Math.max(this.stage.bossLaserMinInterval, this.stage.bossLaserBaseInterval * ratio);
    this.laserTimer += delta;
    if (this.laserTimer >= interval) {
      this.laserTimer = 0;
      // 両端 (左右) から自機の位置に向けて発射
      const angle = Phaser.Math.Angle.Between(this.x, this.y, playerX, playerY);
      const speed = BOSS.laserSpeed;
      this.callbacks.fireLaser(
        this.x - this.radius,
        this.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        enemyHp,
      );
      this.callbacks.fireLaser(
        this.x + this.radius,
        this.y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        enemyHp,
      );
    }
  }
}

import Phaser from 'phaser';
import { BOSS, BOSS_TYPES, type BossType, type StageConfig } from '../config';
import { Boss, BossCallbacks } from './Boss';

/**
 * Dreadnought (ドレッドノート): 惑星殲滅戦艦。最終ボス。
 * 画面上半分で低速移動。
 * 通常ボスのレーザーの 10 倍の大きさ・半分の速度の弾を 500ms 間隔で、
 * ボスのランダムな位置から自機に向けて発射 (ダメージは通常の 4 倍)。
 * HP が半減すると一度だけ敵の同時出現数を 2 倍にする。
 */
export class Dreadnought extends Boss {
  static readonly type: BossType = 'dreadnought';
  private hasDoubledSpawn = false; // 同時出現数 2 倍を既に実行したか

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    stage: StageConfig,
    callbacks: BossCallbacks,
  ) {
    super(scene, x, y, hp, Dreadnought.type, stage, callbacks);
  }

  update(delta: number, playerX: number, playerY: number, enemyHp: number): void {
    const t = BOSS_TYPES.dreadnought;
    this.laserTimer += delta;
    if (this.laserTimer >= t.laserInterval) {
      this.laserTimer = 0;
      // ボスのランダムな位置 (半径以内の円) から自機に向けて発射
      const angle = Phaser.Math.Between(0, Math.PI * 2);
      const dist = Phaser.Math.Between(0, this.radius);
      const x = this.x + Math.cos(angle) * dist;
      const y = this.y + Math.sin(angle) * dist;
      const angleToPlayer = Phaser.Math.Angle.Between(x, y, playerX, playerY);
      const speed = BOSS.laserSpeed * t.laserSpeedMultiplier;
      const radius = BOSS.laserRadius * t.laserRadiusMultiplier;
      const damage = enemyHp * t.laserDamageMultiplier;
      this.callbacks.fireLaser(
        x,
        y,
        Math.cos(angleToPlayer) * speed,
        Math.sin(angleToPlayer) * speed,
        damage,
        radius,
      );
    }
    // HP が半減すると一度だけ敵の同時出現数を 2 倍にする
    if (!this.hasDoubledSpawn && this.hp / this.maxHp <= 0.5) {
      this.hasDoubledSpawn = true;
      this.callbacks.setSpawnCountMultiplier(2);
    }
  }
}

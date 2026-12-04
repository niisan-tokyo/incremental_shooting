import Phaser from 'phaser';
import { BOSS, GAME_WIDTH, GAME_HEIGHT } from '../config';
import { Enemy } from './Enemy';

/**
 * Boss. A very large enemy that appears after the kill count since the last boss
 * reaches the expected kills for DIFFICULTY.bossIntervalSeconds at the current spawn rate.
 * It has 5x the size and 100x the HP of a normal enemy, wanders randomly in the
 * upper half of the screen, and fires laser bullets from the left and right edges
 * toward the player.
 */
export class Boss extends Enemy {
  targetX!: number;
  targetY!: number;

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, hp, BOSS.sizeMultiplier, BOSS.color);
    this.pickTarget();
  }

  // 画面上部半分でランダム移動 (通常の追走ではなくターゲットをランダムに移動する)
  move(delta: number, _playerX: number, _playerY: number): void {
    const angle = Phaser.Math.Angle.Between(this.x, this.y, this.targetX, this.targetY);
    const speed = BOSS.speed * (delta / 1000);
    this.setPosition(
      this.x + Math.cos(angle) * speed,
      this.y + Math.sin(angle) * speed,
    );
    if (Phaser.Math.Distance.Between(this.x, this.y, this.targetX, this.targetY) < 8) {
      this.pickTarget();
    }
  }

  private pickTarget(): void {
    const r = this.radius;
    this.targetX = Phaser.Math.Between(r + 5, GAME_WIDTH - r - 5);
    this.targetY = Phaser.Math.Between(r + 5, GAME_HEIGHT / 2 - r - 5);
  }
}

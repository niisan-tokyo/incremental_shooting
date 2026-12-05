import Phaser from 'phaser';
import { ENEMY, GUNSHIP } from '../config';
import { Enemy } from './Enemy';

/**
 * Gunship. A large enemy that spawns from the top edge or the left/right edges
 * (upper half of the screen). It moves in a straight line toward the opposite edge
 * at half the speed of a normal enemy, and disappears once it reaches that edge.
 * Its shape is a heavy missile stretched 2x vertically (always tall). When moving
 * horizontally, the tall image is rotated sideways to face the direction of travel.
 * It has 5x the HP of a normal enemy and drops two items when defeated.
 *
 * The movement direction is given as a velocity (vx, vy). Only one axis is
 * non-zero, which determines the rotation.
 */
export class Gunship extends Enemy {
  vx: number; // px / sec (horizontal velocity)
  vy: number; // px / sec (vertical velocity)

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number, vx: number, vy: number) {
    // 基本形状は常に縦長 (scaleY だけを伸ばす)。横移動時は縦画像を横向きに回転する
    const size = GUNSHIP.sizeMultiplier;
    const scaleX = size;
    const scaleY = size * GUNSHIP.stretchMultiplier;
    super(scene, x, y, hp, 1, GUNSHIP.color, scaleX, scaleY, {
      speed: ENEMY.speed * GUNSHIP.speedMultiplier,
      minDownSpeed: ENEMY.minDownSpeed * GUNSHIP.speedMultiplier,
      itemCount: GUNSHIP.itemCount,
      laserInterval: GUNSHIP.laserInterval,
    });
    this.vx = vx;
    this.vy = vy;
    // 縦長画像を移動方向を向くように回転 (Phaser の回転は正 = 時計回りにする)
    if (Math.abs(vx) >= Math.abs(vy)) {
      // 横移動: 下端の尖りを横に向けさせる
      this.rotation = vx > 0 ? -Math.PI / 2 : Math.PI / 2;
    } else if (vy < 0) {
      // 上向き移動 (通常は出現しない)
      this.rotation = Math.PI;
    }
  }

  // 反対側の端に向かって直線移動する (プレイヤー追走しない)
  move(delta: number, _playerX: number, _playerY: number): void {
    const dt = delta / 1000;
    this.setPosition(this.x + this.vx * dt, this.y + this.vy * dt);
  }
}

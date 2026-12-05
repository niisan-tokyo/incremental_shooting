import Phaser from 'phaser';
import { ENEMY, GUNSHIP } from '../config';
import { Enemy } from './Enemy';

/**
 * Gunship. A large enemy that spawns from the top edge or the left/right edges
 * (upper half of the screen). It moves in a straight line toward the opposite edge
 * at half the speed of a normal enemy, and disappears once it reaches that edge.
 * Its shape is the heavy missile stretched 2x in the direction of movement.
 * It has 5x the HP of a normal enemy and drops two items when defeated.
 *
 * The movement direction is given as a velocity (vx, vy). Only one axis is
 * non-zero, which determines which axis the shape is stretched along.
 */
export class Gunship extends Enemy {
  vx: number; // px / sec (horizontal velocity)
  vy: number; // px / sec (vertical velocity)

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number, vx: number, vy: number) {
    // 進行方向の軸を 2 倍に伸ばす (他軸は大型ミサイルのサイズのまま)
    const size = GUNSHIP.sizeMultiplier;
    const isVertical = Math.abs(vy) >= Math.abs(vx);
    const scaleX = isVertical ? size : size * GUNSHIP.stretchMultiplier;
    const scaleY = isVertical ? size * GUNSHIP.stretchMultiplier : size;
    super(scene, x, y, hp, 1, GUNSHIP.color, scaleX, scaleY, {
      speed: ENEMY.speed * GUNSHIP.speedMultiplier,
      minDownSpeed: ENEMY.minDownSpeed * GUNSHIP.speedMultiplier,
      itemCount: GUNSHIP.itemCount,
      laserInterval: GUNSHIP.laserInterval,
    });
    this.vx = vx;
    this.vy = vy;
  }

  // 反対側の端に向かって直線移動する (プレイヤー追走しない)
  move(delta: number, _playerX: number, _playerY: number): void {
    const dt = delta / 1000;
    this.setPosition(this.x + this.vx * dt, this.y + this.vy * dt);
  }
}

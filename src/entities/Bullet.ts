import Phaser from 'phaser';
import { BULLET } from '../config';

/**
 * Player's bullet. A filled circle that travels in a straight line at a constant velocity.
 */
export class Bullet extends Phaser.GameObjects.Arc {
  vx: number;
  vy: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    vx: number,
    vy: number,
  ) {
    super(scene, x, y, BULLET.radius, 0, 360, false, BULLET.color, 1);
    this.vx = vx;
    this.vy = vy;
  }
}

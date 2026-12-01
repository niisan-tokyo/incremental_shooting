import Phaser from 'phaser';
import { BULLET } from '../config';

/**
 * Player's bullet. A filled circle that travels in a straight line at a constant velocity.
 * The hitbox is BULLET.radius * size (size N has N times the initial size).
 */
export class Bullet extends Phaser.GameObjects.Arc {
  vx: number;
  vy: number;
  radius: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size = BULLET.baseSize,
  ) {
    super(scene, x, y, BULLET.radius * size, 0, 360, false, BULLET.color, 1);
    this.vx = vx;
    this.vy = vy;
    this.radius = BULLET.radius * size;
  }
}

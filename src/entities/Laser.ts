import Phaser from 'phaser';
import { BOSS } from '../config';

/**
 * Laser. A bullet fired by the boss from the left and right screen edges toward
 * the player. Deals `damage` (the normal enemy's HP at the time of firing) to the
 * player when it is hit.
 */
export class Laser extends Phaser.GameObjects.Arc {
  vx: number;
  vy: number;
  radius: number;
  damage: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    radius = BOSS.laserRadius,
  ) {
    super(scene, x, y, radius, 0, 360, false, BOSS.laserColor, 1);
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.damage = damage;
  }
}

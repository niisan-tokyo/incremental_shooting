import Phaser from 'phaser';
import { BULLET } from '../config';

/**
 * Player's bullet. A filled circle that travels in a straight line at a constant velocity.
 * The hitbox is BULLET.radius * size (size N has N times the initial size).
 * attack is the damage dealt on hit. Penetrating bullets (penetrate = true) keep
 * flying when their attack exceeds the enemy's HP, with the attack reduced on the way.
 */
export class Bullet extends Phaser.GameObjects.Arc {
  vx: number;
  vy: number;
  radius: number;
  attack: number;
  penetrate: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size = BULLET.baseSize,
    attack = 0,
    penetrate = false,
  ) {
    super(scene, x, y, BULLET.radius * size, 0, 360, false, penetrate ? BULLET.penetrateColor : BULLET.color, 1);
    this.vx = vx;
    this.vy = vy;
    this.radius = BULLET.radius * size;
    this.attack = attack;
    this.penetrate = penetrate;
  }
}

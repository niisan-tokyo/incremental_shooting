import Phaser from 'phaser';
import { ENEMY } from '../config';

/**
 * Enemy. A red triangle that chases the player.
 * hp is the number of hits required to defeat the enemy.
 */
export class Enemy extends Phaser.GameObjects.Triangle {
  hp: number;
  maxHp: number;
  radius: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    size = 1,
    color = ENEMY.color,
  ) {
    super(
      scene,
      x,
      y,
      -12 * size,
      -10 * size,
      12 * size,
      -10 * size,
      0,
      14 * size,
      color,
    );
    this.hp = hp;
    this.maxHp = hp;
    this.radius = ENEMY.radius * size;
  }
}

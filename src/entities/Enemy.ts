import Phaser from 'phaser';
import { ENEMY } from '../config';

/**
 * Enemy. A red triangle that chases the player.
 * hp is the number of hits required to defeat the enemy.
 */
export class Enemy extends Phaser.GameObjects.Triangle {
  hp: number;

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, -12, -10, 12, -10, 0, 14, ENEMY.color);
    this.hp = hp;
  }
}

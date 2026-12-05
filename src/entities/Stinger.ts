import Phaser from 'phaser';
import { ENEMY, STINGER } from '../config';
import { Enemy } from './Enemy';

/**
 * Stinger. A fast enemy that chases the player at 3x the speed of a normal enemy.
 * It has half the HP of a normal enemy but scores the same as one, and drops
 * one item when defeated.
 */
export class Stinger extends Enemy {
  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, hp, 1, STINGER.color, 1, 1, {
      speed: ENEMY.speed * STINGER.speedMultiplier,
      minDownSpeed: ENEMY.minDownSpeed * STINGER.speedMultiplier,
      scoreMultiplier: STINGER.scoreMultiplier,
      itemCount: STINGER.itemCount,
      laserInterval: STINGER.laserInterval,
    });
  }
}

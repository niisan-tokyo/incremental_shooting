import Phaser from 'phaser';
import { ENEMY, LEADER } from '../config';
import { Enemy } from './Enemy';

/**
 * Leader. A large enemy that appears after KILL_TO_LEADER normal enemies are killed.
 * It has twice the HP of a normal enemy and drops an item when defeated.
 */
export class Leader extends Enemy {
  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, hp, LEADER.radius / ENEMY.radius, LEADER.color);
  }
}

import Phaser from 'phaser';
import { BOSS } from '../config';
import { Enemy } from './Enemy';

/**
 * Boss. A very large enemy that appears after KILL_TO_BOSS normal enemies are killed.
 * It has 5x the size and 100x the HP of a normal enemy, wanders randomly in the
 * upper half of the screen, and fires laser bullets from the left and right edges
 * toward the player.
 */
export class Boss extends Enemy {
  targetX: number;
  targetY: number;

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, hp, BOSS.sizeMultiplier, BOSS.color);
    this.targetX = x;
    this.targetY = y;
  }
}

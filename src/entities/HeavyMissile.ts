import Phaser from 'phaser';
import { HEAVY_MISSILE } from '../config';
import { Enemy } from './Enemy';

/**
 * HeavyMissile. A large enemy (the former leader) that has twice the HP of a normal
 * enemy and drops one item when defeated.
 */
export class HeavyMissile extends Enemy {
  constructor(scene: Phaser.Scene, x: number, y: number, hp: number) {
    super(scene, x, y, hp, HEAVY_MISSILE.sizeMultiplier, HEAVY_MISSILE.color, 1, 1, {
      itemCount: HEAVY_MISSILE.itemCount,
    });
  }
}

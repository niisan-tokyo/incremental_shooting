import Phaser from 'phaser';
import { DRONE } from '../config';

/**
 * Drone. A circle that follows the player (or the previous drone) with a
 * 5-frame delay. It has no hitbox. When the player fires, the drone fires the
 * same bullets (same size / attack / penetrate) from its own position.
 */
export class Drone extends Phaser.GameObjects.Arc {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, DRONE.radius, 0, 360, false, DRONE.color, 1);
    this.setDepth(50);
  }
}

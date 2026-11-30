import Phaser from 'phaser';
import { ITEM } from '../config';

/**
 * Item. A square dropped by a defeated leader.
 * Moves downward at a constant speed; it disappears when it leaves the screen,
 * and gives SCORE_PER_ITEM to the player when the player touches it.
 */
export class Item extends Phaser.GameObjects.Rectangle {
  speed: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ITEM.size, ITEM.size, ITEM.color);
    this.speed = ITEM.speed;
  }
}

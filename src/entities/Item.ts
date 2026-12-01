import Phaser from 'phaser';
import { ITEM } from '../config';

export type ItemKind = 'hp' | 'attack' | 'size' | 'attackInterval' | 'speed';

/**
 * Item. A square dropped by a defeated leader.
 * Moves downward at a constant speed; it disappears when it leaves the screen,
 * and gives SCORE_PER_ITEM plus the effect of its kind
 * (hp / attack / size / attackInterval / speed)
 * to the player when the player touches it.
 */
export class Item extends Phaser.GameObjects.Rectangle {
  kind: ItemKind;
  speed: number;

  constructor(scene: Phaser.Scene, x: number, y: number, kind: ItemKind) {
    super(scene, x, y, ITEM.size, ITEM.size, ITEM.colors[kind]);
    this.kind = kind;
    this.speed = ITEM.speed;
  }
}

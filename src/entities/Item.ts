import Phaser from 'phaser';
import { ITEM } from '../config';

export type ItemKind = 'hp' | 'attack' | 'size' | 'attackInterval' | 'speed';

/**
 * Item. A square dropped by a defeated enemy (heavy missile / stinger / gunship / boss).
 * On spawn it moves slightly upward, then falls downward while accelerating.
 * Boss-dropped items also have a random horizontal velocity that decays to zero,
 * making them scatter sideways. It disappears when it leaves the screen, and
 * gives SCORE_PER_ITEM plus the effect of its kind (hp / attack / size /
 * attackInterval / speed) to the player when the player touches it.
 */
export class Item extends Phaser.GameObjects.Rectangle {
  kind: ItemKind;
  vx: number; // 横方向速度 (px / sec) (敵ドロップアイテムは 0)
  vy: number; // 垂直速度 (px / sec)

  constructor(scene: Phaser.Scene, x: number, y: number, kind: ItemKind) {
    super(scene, x, y, ITEM.size, ITEM.size, ITEM.colors[kind]);
    this.kind = kind;
    this.vx = 0; // 初期は横方向に動かない
    this.vy = -ITEM.popUpSpeed; // 出現時にわずかに上方へ
    // 弾丸など後から生成される物体が前面で描画されるのを防ぎ、常に前面に表示する
    this.setDepth(100);
  }
}

import Phaser from 'phaser';
import { ENEMY } from '../config';

// 描画三角形の頂点 (size 1、中心からの相対座標)。描画形状と当たり判定はここから派生する。
const VERTICES: ReadonlyArray<{ x: number; y: number }> = [
  { x: -12, y: -10 },
  { x: 12, y: -10 },
  { x: 0, y: 14 },
];

// size 1 の敵の当たり判定半径 (最遠頂点までの距離)。リーダー/ボスのサイズ倍率の基準になる。
export const ENEMY_BASE_RADIUS = Math.max(...VERTICES.map((v) => Math.hypot(v.x, v.y)));

/**
 * Enemy. A red triangle that chases the player.
 * hp is the number of hits required to defeat the enemy.
 * The hitbox is a circle covering the whole drawn triangle, so it matches the visual.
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
      VERTICES[0].x * size,
      VERTICES[0].y * size,
      VERTICES[1].x * size,
      VERTICES[1].y * size,
      VERTICES[2].x * size,
      VERTICES[2].y * size,
      color,
    );
    this.hp = hp;
    this.maxHp = hp;
    // 当たり判定: 描画三角形を全て含む円 (最遠頂点までの距離) で合わせる
    this.radius = ENEMY_BASE_RADIUS * size;
  }

  // プレイヤーを追う (シーン側が update 内で呼ぶ。Phaser が自動で呼ぶ update とは名前を分けてある)
  // 下方向の速度は ENEMY.minDownSpeed 未満にならないように補正する (自機が回避できるように)
  move(delta: number, playerX: number, playerY: number): void {
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    let vx = (dx / dist) * ENEMY.speed;
    let vy = (dy / dist) * ENEMY.speed;
    if (vy < ENEMY.minDownSpeed) {
      vy = ENEMY.minDownSpeed;
    }
    const dt = delta / 1000;
    this.setPosition(this.x + vx * dt, this.y + vy * dt);
  }
}

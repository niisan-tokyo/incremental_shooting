import Phaser from 'phaser';
import { ENEMY } from '../config';

// 描画三角形の頂点 (size 1、左上 (0, 0) 原点の相対座標)。描画形状と当たり判定はここから派生する。
// 左上が (0, 0) に来るよう設定することで、Phaser の origin (0.5, 0.5) が描画三角形の中心に
// 一致し、敵の位置 (x, y) が描画の中心になる。
const VERTICES: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0, y: 0 },
  { x: 24, y: 0 },
  { x: 12, y: 24 },
];

// size / scaleX / scaleY で描画した三角形の外接円中心 (x, y が指す点)
function vertexCenter(size: number, scaleX: number, scaleY: number): { x: number; y: number } {
  const xs = VERTICES.map((v) => v.x * size * scaleX);
  const ys = VERTICES.map((v) => v.y * size * scaleY);
  return {
    x: (Math.max(...xs) - Math.min(...xs)) / 2,
    y: (Math.max(...ys) - Math.min(...ys)) / 2,
  };
}

// size / scaleX / scaleY で描画した三角形の最遠頂点までの距離 (当たり判定半径の基準)。
// 当たり判定は中心 (x, y) からの距離で計算する (描画三角形を全て含む円)。
export function enemyRadius(size: number, scaleX: number, scaleY: number): number {
  const c = vertexCenter(size, scaleX, scaleY);
  return Math.max(
    ...VERTICES.map((v) => Math.hypot(v.x * size * scaleX - c.x, v.y * size * scaleY - c.y)),
  );
}

// size 1 の敵の当たり判定半径 (中心からの最遠頂点までの距離)。リーダー/ボスのサイズ倍率の基準になる。
export const ENEMY_BASE_RADIUS = enemyRadius(1, 1, 1);

/**
 * Enemy. A red triangle that chases the player.
 * hp is the number of hits required to defeat the enemy.
 * The hitbox is a circle covering the whole drawn triangle, so it matches the visual.
 *
 * - speed / minDownSpeed: 移動速度と下方向速度の下限 (通常敵は ENEMY.* を基準)
 * - scaleX / scaleY: 描画形状の各軸倍率 (ガンシップは進行方向にだけ伸ばす)
 * - scoreMultiplier: スコア係数 (スコア = maxHp × scoreMultiplier × SCORE_PER_HIT)
 */
export class Enemy extends Phaser.GameObjects.Triangle {
  hp: number;
  maxHp: number;
  radius: number;
  speed: number; // px / sec
  minDownSpeed: number; // px / sec (下方向速度の下限)
  scoreMultiplier: number; // スコア係数 (通常敵は 1)
  itemCount: number; // 撃破時のアイテム数 (通常敵は 0)
  laserTimer = 0; // ms (ボスと同じレーザー発射のタイマー)
  laserInterval = 0; // ms (レーザー発射間隔。0 = 発射しない)
  // 描画三角形の左右の頂点 (中心 (x, y) からの相対座標)。レーザー発射ポイントなどに使用する
  leftVertex: { x: number; y: number };
  rightVertex: { x: number; y: number };

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    size = 1,
    color = ENEMY.color,
    scaleX = 1,
    scaleY = 1,
    options: {
      speed?: number; // px / sec (通常は ENEMY.speed)
      minDownSpeed?: number; // px / sec (通常は ENEMY.minDownSpeed)
      scoreMultiplier?: number; // スコア係数 (通常は 1)
      itemCount?: number; // 撃破時のアイテム数 (通常は 0)
      laserInterval?: number; // ms (ボスと同じレーザー発射間隔。0 = 発射しない)
    } = {},
  ) {
    super(
      scene,
      x,
      y,
      VERTICES[0].x * size * scaleX,
      VERTICES[0].y * size * scaleY,
      VERTICES[1].x * size * scaleX,
      VERTICES[1].y * size * scaleY,
      VERTICES[2].x * size * scaleX,
      VERTICES[2].y * size * scaleY,
      color,
    );
    this.hp = hp;
    this.maxHp = hp;
    // 当たり判定: 描画三角形を全て含む円 (中心 (x, y) からの最遠頂点までの距離) で合わせる
    this.radius = enemyRadius(size, scaleX, scaleY);
    // 描画三角形の左右の頂点 (中心 (x, y) からの相対座標)。レーザー発射ポイントなどに使用する
    const c = vertexCenter(size, scaleX, scaleY);
    this.leftVertex = {
      x: VERTICES[0].x * size * scaleX - c.x,
      y: VERTICES[0].y * size * scaleY - c.y,
    };
    this.rightVertex = {
      x: VERTICES[1].x * size * scaleX - c.x,
      y: VERTICES[1].y * size * scaleY - c.y,
    };
    this.speed = options.speed ?? ENEMY.speed;
    this.minDownSpeed = options.minDownSpeed ?? ENEMY.minDownSpeed;
    this.scoreMultiplier = options.scoreMultiplier ?? 1;
    this.itemCount = options.itemCount ?? 0;
    this.laserInterval = options.laserInterval ?? 0;
  }

  // プレイヤーを追う (シーン側が update 内で呼ぶ。Phaser が自動で呼ぶ update とは名前を分けてある)
  // 下方向の速度は minDownSpeed 未満にならないように補正する (自機が回避できるように)
  move(delta: number, playerX: number, playerY: number): void {
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.hypot(dx, dy);
    let vx = (dx / dist) * this.speed;
    let vy = (dy / dist) * this.speed;
    if (vy < this.minDownSpeed) {
      vy = this.minDownSpeed;
    }
    const dt = delta / 1000;
    this.setPosition(this.x + vx * dt, this.y + vy * dt);
  }
}

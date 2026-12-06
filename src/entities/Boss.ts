import Phaser from 'phaser';
import { BOSS, BOSS_TYPES, GAME_WIDTH, GAME_HEIGHT, type BossType, type StageConfig } from '../config';
import { Enemy } from './Enemy';

// シーン側への callbacks。ボスは laser / 敵の生成などの副作用を直接行わず、
// この callbacks 経由でシーンに委譲する。
export interface BossCallbacks {
  // (x, y) に速度 (vx, vy)・指定ダメージのレーザーを生成 (半径は BOSS.laserRadius がデフォルト)
  fireLaser: (x: number, y: number, vx: number, vy: number, damage: number, radius?: number) => void;
  spawnStinger: () => void;
  spawnGunship: () => void;
  // 敵の同時出現数を倍率倍にする (dreadnought が HP 半減時に一度だけ呼ぶ)
  setSpawnCountMultiplier: (multiplier: number) => void;
}

/**
 * Boss. A very large enemy that appears as part of the stage's boss list.
 * 画面上部半分でランダム移動 (starSaber は move() を空にオーバーライドして固定)。
 * 種別ごとの攻撃 / 召喚はサブクラスで実装する。
 *
 * - type: ボスの種別 (swarmNest / orbitalSniper / starSaber)。
 *   形状 (サイズ・伸長) と基本HP倍率は BOSS_TYPES[type] から取得される。
 * - stage: 所属ステージ (swarmNest のレーザー間隔はステージごとに異なる)。
 * - callbacks: 副作用 (レーザー生成・敵召喚) をシーンに委譲するための callbacks。
 */
export abstract class Boss extends Enemy {
  targetX = 0;
  targetY = 0;
  laserTimer = 0; // ms (レーザー発射のタイマー)
  summonTimer = 0; // ms (スティンガー / ガンシップ召喚のタイマー)
  name: string; // 表示名 (BOSS_TYPES[type].name)

  protected stage: StageConfig;
  protected callbacks: BossCallbacks;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    hp: number,
    type: BossType,
    stage: StageConfig,
    callbacks: BossCallbacks,
  ) {
    const t = BOSS_TYPES[type];
    super(scene, x, y, hp, t.sizeMultiplier, BOSS.color, t.scaleX, t.scaleY, {
      scoreMultiplier: t.scoreMultiplier,
    });
    this.name = t.name;
    this.stage = stage;
    this.callbacks = callbacks;
    this.pickTarget();
  }

  // 画面上部半分でランダム移動。固定したいサブクラスは move() を空にオーバーライドする。
  move(delta: number, _playerX: number, _playerY: number): void {
    const angle = Phaser.Math.Angle.Between(this.x, this.y, this.targetX, this.targetY);
    const speed = BOSS.speed * (delta / 1000);
    this.setPosition(
      this.x + Math.cos(angle) * speed,
      this.y + Math.sin(angle) * speed,
    );
    if (Phaser.Math.Distance.Between(this.x, this.y, this.targetX, this.targetY) < 8) {
      this.pickTarget();
    }
  }

  private pickTarget(): void {
    const r = this.radius;
    this.targetX = Phaser.Math.Between(r + 5, GAME_WIDTH - r - 5);
    this.targetY = Phaser.Math.Between(r + 5, GAME_HEIGHT / 2 - r - 5);
  }

  // 種別ごとの攻撃 / 召喚。レーザーのダメージは発射時の敵HP (enemyHp)。サブクラスで実装。
  abstract update(delta: number, playerX: number, playerY: number, enemyHp: number): void;

  // HP 減少分に応じて召喚数を計算する (min + (max-min) * (1 - hpRatio))
  protected getSummonCount(minCount: number, maxCount: number): number {
    const hpRatio = Math.max(0, this.hp / this.maxHp);
    return Math.round(minCount + (maxCount - minCount) * (1 - hpRatio));
  }
}

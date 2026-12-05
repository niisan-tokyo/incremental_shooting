import Phaser from 'phaser';
import { BOSS, BOSS_TYPES, GAME_WIDTH, GAME_HEIGHT, type BossType } from '../config';
import { Enemy } from './Enemy';

/**
 * Boss. A very large enemy that appears as part of the stage's boss list.
 * It wanders randomly in the upper half of the screen (starSaber is fixed),
 * and its attacks / summons are driven from the scene side based on `type`.
 *
 * - type: ボスの種別 (swarmNest / orbitalSniper / starSaber)。
 *   形状 (サイズ・伸長) と基本HP倍率は BOSS_TYPES[type] から取得される。
 */
export class Boss extends Enemy {
  type: BossType;
  targetX!: number;
  targetY!: number;
  laserTimer = 0; // ms (レーザー発射のタイマー)
  summonTimer = 0; // ms (スティンガー / ガンシップ召喚のタイマー)
  burstTimer = 0; // ms (スターセイバーのレーザーバーストのタイマー)

  constructor(scene: Phaser.Scene, x: number, y: number, hp: number, type: BossType) {
    const t = BOSS_TYPES[type];
    super(scene, x, y, hp, t.sizeMultiplier, BOSS.color, t.scaleX, t.scaleY);
    this.type = type;
    this.pickTarget();
  }

  // 画面上部半分でランダム移動。starSaber は固定 (移動しない)。
  move(delta: number, _playerX: number, _playerY: number): void {
    if (this.type === 'starSaber') return;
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
}

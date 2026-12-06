import Phaser from 'phaser';
import {
  DIFFICULTY,
  ENEMY,
  GAME_HEIGHT,
  GAME_WIDTH,
  GUNSHIP,
  HEAVY_MISSILE,
  STINGER,
  EnemyType,
  StageConfig,
} from '../config';
import { Enemy, ENEMY_BASE_RADIUS, enemyRadius } from '../entities/Enemy';
import { HeavyMissile } from '../entities/HeavyMissile';
import { Stinger } from '../entities/Stinger';
import { Gunship } from '../entities/Gunship';

/**
 * EnemySpawner. 敵の出現 (種類・位置) と難易度上昇 (敵HP・生成頻度) を一括管理。
 * シーンは毎フレーム update() を呼ぶ。ボスの召喚は spawnStinger / spawnSummonedGunship 経由。
 */
export class EnemySpawner {
  private currentEnemyHp = 0;
  private enemyHpLevel = 0;
  private currentSpawnInterval = 0;
  private spawnLevel = 0;
  private difficultyTime = 0; // 開始(再開始)からの経過時間 (ms)
  private spawnTimer = 0;
  private spawnCountMultiplier = 1; // 同時出現数の倍率 (dreadnought が HP 半減時に 2 にする)

  constructor(
    private scene: Phaser.Scene,
    private enemies: Phaser.GameObjects.Group,
    private stage: StageConfig,
  ) {
    this.reset();
  }

  // 新規生成敵のHP (ボスのHP計算・レーザーのダメージに使用)
  get enemyHp(): number {
    return this.currentEnemyHp;
  }

  // 現在の生成間隔 (ms)
  get spawnInterval(): number {
    return this.currentSpawnInterval;
  }

  // 難易度 / 生成状態をリセット (再開始時)
  reset(): void {
    this.currentEnemyHp = this.stage.enemyBaseHp;
    this.enemyHpLevel = 0;
    this.currentSpawnInterval = this.stage.spawnInterval;
    this.spawnLevel = 0;
    this.difficultyTime = 0;
    this.spawnTimer = 0;
    this.spawnCountMultiplier = 1;
  }

  // 同時出現数の倍率を設定 (dreadnought が HP 半減時に一度だけ呼ぶ)
  setSpawnCountMultiplier(multiplier: number): void {
    this.spawnCountMultiplier = multiplier;
  }

  // 難易度上昇 (ボス出現中は停止) と一定間隔での敵生成
  update(delta: number, bossActive: boolean): void {
    if (!bossActive) {
      this.updateDifficulty(delta);
    }
    this.spawnTimer += delta;
    if (this.spawnTimer >= this.currentSpawnInterval) {
      this.spawnTimer = 0;
      const count = this.stage.spawnCount * this.spawnCountMultiplier;
      for (let i = 0; i < count; i++) {
        this.spawnEnemy();
      }
    }
  }

  // ボス出現中は敵の強化 (HP・生成頻度) を停止。update() は bossActive が false のときだけ呼ぶ。
  updateDifficulty(delta: number): void {
    this.difficultyTime += delta;

    const hpLevel = Math.floor(this.difficultyTime / (this.stage.enemyHpStepSeconds * 1000));
    if (hpLevel > this.enemyHpLevel) {
      this.enemyHpLevel = hpLevel;
      this.currentEnemyHp = this.stage.enemyBaseHp + hpLevel * this.stage.enemyHpStep;
    }

    const spawnLevel = Math.floor(this.difficultyTime / (this.stage.spawnStepSeconds * 1000));
    if (spawnLevel > this.spawnLevel) {
      this.spawnLevel = spawnLevel;
      const interval = this.stage.spawnInterval / Math.pow(1 + this.stage.spawnRateStep, spawnLevel);
      this.currentSpawnInterval = Math.max(DIFFICULTY.minSpawnInterval, interval);
    }
  }

  // 各敵の出現率 (1000分率) から敵の種類をロール。ミサイル以外の敵が当たらミサイルを出現させる
  private rollEnemyType(): EnemyType {
    const rates = this.stage.spawnRates;
    const roll = Phaser.Math.Between(1, 1000);
    if (roll <= rates.heavyMissile) return 'heavyMissile';
    if (roll <= rates.heavyMissile + rates.stinger) return 'stinger';
    if (roll <= rates.heavyMissile + rates.stinger + rates.gunship) return 'gunship';
    return 'missile';
  }

  private spawnEnemy(): void {
    switch (this.rollEnemyType()) {
      case 'heavyMissile':
        this.spawnHeavyMissile();
        break;
      case 'stinger':
        this.spawnStinger();
        break;
      case 'gunship':
        this.spawnGunship();
        break;
      case 'missile':
        this.spawnMissile();
        break;
    }
  }

  private spawnMissile(): void {
    const r = ENEMY_BASE_RADIUS;
    const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const enemy = new Enemy(this.scene, x, -r, this.currentEnemyHp);
    this.enemies.add(enemy, true);
  }

  private spawnHeavyMissile(): void {
    const r = ENEMY_BASE_RADIUS * HEAVY_MISSILE.sizeMultiplier;
    const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const heavyMissile = new HeavyMissile(this.scene, x, -r, this.currentEnemyHp * HEAVY_MISSILE.hpMultiplier);
    this.enemies.add(heavyMissile, true);
  }

  // 上端からスティンガーを出現させる (orbitalSniper ボスの召喚もこれを使用)
  spawnStinger(): void {
    const r = ENEMY_BASE_RADIUS;
    const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const stinger = new Stinger(this.scene, x, -r, this.currentEnemyHp * STINGER.hpMultiplier);
    this.enemies.add(stinger, true);
  }

  private spawnGunship(): void {
    const size = GUNSHIP.sizeMultiplier;
    const hp = this.currentEnemyHp * GUNSHIP.hpMultiplier;
    const speed = ENEMY.speed * GUNSHIP.speedMultiplier;
    // 基本形状は常に縦長 (scaleX = size / scaleY = size * stretchMultiplier) で、
    // 回転は半径に影響しないため、移動方向に関わらず半径は一定
    const r = enemyRadius(1, size, size * GUNSHIP.stretchMultiplier);
    // 1: 上端 (下方向へ)、2: 左端 (右方向へ)、3: 右端 (左方向へ)
    const side = Phaser.Math.Between(1, 3);
    if (side === 1) {
      const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
      const gunship = new Gunship(this.scene, x, -r, hp, 0, speed);
      this.enemies.add(gunship, true);
    } else if (side === 2) {
      const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
      const gunship = new Gunship(this.scene, -r, y, hp, speed, 0);
      this.enemies.add(gunship, true);
    } else {
      const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
      const gunship = new Gunship(this.scene, GAME_WIDTH + r, y, hp, -speed, 0);
      this.enemies.add(gunship, true);
    }
  }

  // ボスからのガンシップ召喚は画面左右の端からのみ出現する (上端は使わない)
  spawnSummonedGunship(): void {
    const size = GUNSHIP.sizeMultiplier;
    const hp = this.currentEnemyHp * GUNSHIP.hpMultiplier;
    const speed = ENEMY.speed * GUNSHIP.speedMultiplier;
    // spawnGunship と同じ (常に縦長、移動方向に関わらず半径一定)
    const r = enemyRadius(1, size, size * GUNSHIP.stretchMultiplier);
    const side = Phaser.Math.Between(0, 1);
    const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
    const gunship =
      side === 0
        ? new Gunship(this.scene, -r, y, hp, speed, 0)
        : new Gunship(this.scene, GAME_WIDTH + r, y, hp, -speed, 0);
    this.enemies.add(gunship, true);
  }
}

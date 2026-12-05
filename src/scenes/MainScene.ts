import Phaser from 'phaser';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  PLAYER,
  BULLET,
  DRONE,
  ENEMY,
  HEAVY_MISSILE,
  STINGER,
  GUNSHIP,
  ITEM,
  BOSS,
  BOSS_TYPES,
  SCORE_PER_HIT,
  SCORE_PER_ITEM,
  FLASH,
  COIN,
  STAGES,
  DIFFICULTY,
  UPGRADE,
  StageConfig,
  StageId,
  EnemyType,
} from '../config';
import { CoinStore } from '../utils/CoinStore';
import { UpgradeStore, UpgradeState } from '../utils/UpgradeStore';
import { StageStore } from '../utils/StageStore';
import { resetAll } from '../utils/DebugTools';
import {
  getAttackInterval,
  getAttackPower,
  getHpGain,
  getItemPickupRange,
  getPlayerColor,
  getPlayerSpeed,
  getPenetrateAttack,
  getSpreadAngle,
  getSpreadCount,
  isColliding,
  rollItemKind,
} from '../utils/GameMath';
import { Bullet } from '../entities/Bullet';
import { Enemy, ENEMY_BASE_RADIUS, enemyRadius } from '../entities/Enemy';
import { HeavyMissile } from '../entities/HeavyMissile';
import { Stinger } from '../entities/Stinger';
import { Gunship } from '../entities/Gunship';
import { Boss } from '../entities/Boss';
import { Laser } from '../entities/Laser';
import { Item, ItemKind } from '../entities/Item';
import { Drone } from '../entities/Drone';

export class MainScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Graphics;
  private stars!: Phaser.GameObjects.Graphics;
  private bullets!: Phaser.GameObjects.Group;
  private enemies!: Phaser.GameObjects.Group;
  private items!: Phaser.GameObjects.Group;
  private lasers!: Phaser.GameObjects.Group;
  private drones!: Phaser.GameObjects.Group;
  private playerHistory: { x: number; y: number }[] = []; // 自機の位置履歴 (ドローンの追従用)
  private boss: Boss | null = null;
  private scoreText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private attackText!: Phaser.GameObjects.Text;
  private flash!: Phaser.GameObjects.Rectangle;
  private bossHpBarBg!: Phaser.GameObjects.Rectangle;
  private bossHpBarFill!: Phaser.GameObjects.Rectangle;
  private autoFireText!: Phaser.GameObjects.Text;
  private bossIncomingText!: Phaser.GameObjects.Text;
  private bossIncomingShown = false; // 「Boss incoming!」を表示済みのフラグ
  private gameOverText!: Phaser.GameObjects.Text;
  private gameOverHint!: Phaser.GameObjects.Text;
  private gameClearText!: Phaser.GameObjects.Text;
  private gameClearScoreText!: Phaser.GameObjects.Text;
  private gameOverCoinsText!: Phaser.GameObjects.Text;
  private gameClearCoinsText!: Phaser.GameObjects.Text;
  private titleButton!: Phaser.GameObjects.Rectangle;
  private titleButtonText!: Phaser.GameObjects.Text;
  private titleButtonWasDown = false;
  private keys!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    restart: Phaser.Input.Keyboard.Key;
    fire: Phaser.Input.Keyboard.Key;
    reset: Phaser.Input.Keyboard.Key;
  };
  private score = 0;
  private playerHp = PLAYER.baseHp;
  private playerAttack = PLAYER.baseAttack; // 攻撃力レベル (弾丸1回のHP減少量の基準値)
  private upgrades!: UpgradeState; // 永続アップグレードの購入回数
  private playerBulletSize = BULLET.baseSize; // 弾丸サイズ (BULLET.baseSize ~ BULLET.maxSize)
  private playerAttackIntervalLevel = 1; // 攻撃間隔レベル (1 ~ PLAYER.maxAttackIntervalLevel)
  private playerSpeedLevel = 1; // 移動速度レベル (1 ~ PLAYER.maxSpeedLevel)
  private gameOver = false;
  private lastShotTime = 0;
  private spawnTimer = 0;
  private difficultyTime = 0; // 開始(再開始)からの経過時間 (ms)
  private stage: StageConfig = STAGES.stage1; // 現在のステージ設定
  private enemyHp = STAGES.stage1.enemyBaseHp; // 新規生成敵のHP (命中数)
  private enemyHpLevel = 0;
  private spawnInterval = STAGES.stage1.spawnInterval; // 現在の生成間隔 (ms)
  private spawnLevel = 0;
  private bossIndex = 0; // 次に出るボスのインデックス (stage.bosses 配列)
  private bossTimer = 0; // 次に出るボスまでの時間 (ms)
  private autoFire = false; // 自動発射 (常に攻撃ボタンを押している状態。クリック/スペース中なら無効)

  constructor() {
    super('MainScene');
  }

  create(): void {
    this.stars = this.add.graphics();
    this.drawStars(this.stars);

    // シーン開始時は永続アップグレードを読み込み、ゲーム状態を初期値にリセットする
    this.upgrades = UpgradeStore.load();

    // タイトル画面から渡されたステージIDに基づいてステージ設定を設定する (未指定は stage1)
    const stageData = this.sys.getData() as { stage?: StageId } | undefined;
    const stageId = stageData?.stage;
    this.stage = stageId && STAGES[stageId] ? STAGES[stageId] : STAGES.stage1;

    this.player = this.add.graphics();
    this.player.setPosition(GAME_WIDTH / 2, PLAYER.spawnY);
    this.drawPlayer(this.player);

    this.bullets = this.add.group();
    this.enemies = this.add.group();
    this.items = this.add.group();
    this.lasers = this.add.group();
    this.drones = this.add.group();

    // ドローンは自機の生成位置から追加 (数量は購入回数)
    for (let i = 0; i < this.upgrades.drone; i++) {
      const drone = new Drone(this, GAME_WIDTH / 2, PLAYER.spawnY);
      this.drones.add(drone, true);
    }

    this.scoreText = this.add.text(12, 12, 'Score: 0', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });

    // 自動発射の表示 (オン時にのみ表示)
    this.autoFireText = this.add.text(GAME_WIDTH - 12, 12, '', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffff44',
    });
    this.autoFireText.setOrigin(1, 0.5);
    this.autoFireText.setVisible(false);

    // HP・強化状態の表示は画面下側に配置 (スコアのみ上に保持)
    this.hpText = this.add.text(12, GAME_HEIGHT - 38, `HP: ${this.playerHp}`, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });

    this.attackText = this.add.text(12, GAME_HEIGHT - 12, `ATK: ${this.playerAttack}`, {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });

    // ボスHPバー (ボス出現時に表示、ボス撃破時に非表示)
    this.bossHpBarBg = this.add.rectangle(0, 88, GAME_WIDTH, 10, 0x333333, 0.7);
    this.bossHpBarFill = this.add.rectangle(0, 88, GAME_WIDTH, 10, 0x9acd32);
    this.bossHpBarBg.setVisible(false);
    this.bossHpBarFill.setVisible(false);

    // ボス出現予定の予告テキスト (必要撃破数の9割に達したときに表示)
    this.bossIncomingText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Boss incoming!', {
      fontFamily: 'monospace',
      fontSize: '36px',
      color: '#ffcc00',
    });
    this.bossIncomingText.setOrigin(0.5, 0.5);
    this.bossIncomingText.setDepth(100); // ボスなど後から生成される物体より前面に表示
    this.bossIncomingText.setVisible(false);

    this.gameOverText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, 'GAME OVER', {
      fontFamily: 'monospace',
      fontSize: '48px',
      color: '#ff4444',
    });
    this.gameOverText.setOrigin(0.5, 0.5);

    this.gameOverHint = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 30, 'Rキーでリスタート', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ffffff',
    });
    this.gameOverHint.setOrigin(0.5, 0.5);
    this.gameOverText.setVisible(false);
    this.gameOverHint.setVisible(false);

    this.gameClearText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 35, 'GAME CLEAR', {
      fontFamily: 'monospace',
      fontSize: '48px',
      color: '#44ff44',
    });
    this.gameClearText.setOrigin(0.5, 0.5);

    this.gameClearScoreText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 15, 'Score: 0', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffffff',
    });
    this.gameClearScoreText.setOrigin(0.5, 0.5);

    this.gameOverCoinsText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 15, 'Coins: 0', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffff44',
    });
    this.gameOverCoinsText.setOrigin(0.5, 0.5);

    this.gameClearCoinsText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 40, 'Coins: 0', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffff44',
    });
    this.gameClearCoinsText.setOrigin(0.5, 0.5);

    this.gameClearText.setVisible(false);
    this.gameClearScoreText.setVisible(false);
    this.gameOverCoinsText.setVisible(false);
    this.gameClearCoinsText.setVisible(false);

    // ゲームオーバー / ゲームクリア時に表示されるタイトル画面戻りボタン
    this.titleButton = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 100, 160, 44, 0x333355, 0.9);
    this.titleButton.setOrigin(0.5, 0.5);
    this.titleButton.setVisible(false);

    this.titleButtonText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT - 100, 'Title', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#ffffff',
    });
    this.titleButtonText.setOrigin(0.5, 0.5);
    this.titleButtonText.setVisible(false);

    this.setupInput();

    this.restart();
  }

  update(_time: number, delta: number): void {
    if (this.gameOver) {
      if (this.keys.restart.isDown) {
        this.restart();
      } else if (this.isTitleButtonPressed()) {
        this.goTitle();
      }
      return;
    }

    this.updateDifficulty(delta);
    this.updatePlayer(delta);
    this.updateDrones();
    this.updateBullets(delta);
    this.updateEnemies(delta);
    this.updateBoss(delta);
    this.updateLasers(delta);
    this.updateItems(delta);
    this.updateFiring();
    this.handleCollisions();
    this.updateSpawning(delta);
    this.updateBossSpawn(delta);
    this.updateStars(delta);
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      return;
    }

    const KeyCodes = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      up: keyboard.addKey(KeyCodes.UP),
      down: keyboard.addKey(KeyCodes.DOWN),
      left: keyboard.addKey(KeyCodes.LEFT),
      right: keyboard.addKey(KeyCodes.RIGHT),
      w: keyboard.addKey(KeyCodes.W),
      a: keyboard.addKey(KeyCodes.A),
      s: keyboard.addKey(KeyCodes.S),
      d: keyboard.addKey(KeyCodes.D),
      space: keyboard.addKey(KeyCodes.SPACE),
      restart: keyboard.addKey(KeyCodes.R),
      fire: keyboard.addKey(KeyCodes.F),
      reset: keyboard.addKey(KeyCodes.X),
    };
    this.keys.fire.on('down', () => this.toggleAutoFire());
    this.keys.reset.on('down', () => this.resetGame());
  }

  private drawPlayer(graphics: Phaser.GameObjects.Graphics): void {
    graphics.clear();
    graphics
      .moveTo(0, -16)
      .lineTo(12, 12)
      .lineTo(-12, 12)
      .closePath()
      .fillStyle(this.getPlayerColor())
      .fill();
  }

  // 攻撃力による自機の色 (攻撃力が高いほど青から赤へ変化)
  private getPlayerColor(): number {
    return getPlayerColor(this.getAttackPower());
  }

  private drawStars(graphics: Phaser.GameObjects.Graphics): void {
    graphics.fillStyle(0x8888aa);
    for (let i = 0; i < 40; i++) {
      const x = Phaser.Math.Between(0, GAME_WIDTH);
      const y = Phaser.Math.Between(0, GAME_HEIGHT);
      const radius = Phaser.Math.Between(0.5, 1.5);
      graphics.fillCircle(x, y, radius);
      graphics.fillCircle(x, y - GAME_HEIGHT, radius);
    }
  }

  private updatePlayer(delta: number): void {
    let dx = 0;
    let dy = 0;
    if (this.keys.left.isDown || this.keys.a.isDown) dx -= 1;
    if (this.keys.right.isDown || this.keys.d.isDown) dx += 1;
    if (this.keys.up.isDown || this.keys.w.isDown) dy -= 1;
    if (this.keys.down.isDown || this.keys.s.isDown) dy += 1;

    const length = Math.hypot(dx, dy);
    if (length > 0) {
      dx /= length;
      dy /= length;
    }

    const speed = this.getPlayerSpeed() * (delta / 1000);
    const x = Phaser.Math.Clamp(this.player.x + dx * speed, PLAYER.radius, GAME_WIDTH - PLAYER.radius);
    const y = Phaser.Math.Clamp(this.player.y + dy * speed, PLAYER.radius, GAME_HEIGHT - PLAYER.radius);
    this.player.setPosition(x, y);
    this.pushPlayerHistory(x, y);

    const pointer = this.input.mousePointer;
    this.player.rotation = Phaser.Math.Angle.Between(this.player.x, this.player.y, pointer.x, pointer.y);
  }

  // 自機の位置履歴に現在の位置を追加 (ドローンの追従用)。最大長を保持
  private pushPlayerHistory(x: number, y: number): void {
    this.playerHistory.push({ x, y });
    // 最後のドローンの追従遅延 (ドローン数 × followDelayFrames) より長い履歴を保持
    const maxDelay = DRONE.followDelayFrames * (UPGRADE.drone.maxPurchases + 1);
    if (this.playerHistory.length > maxDelay + 1) {
      this.playerHistory.shift();
    }
  }

  private updateBullets(delta: number): void {
    const bullets = this.bullets.getChildren().slice();
    const dt = delta / 1000;
    for (let i = 0; i < bullets.length; i++) {
      const bullet = bullets[i] as Bullet;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (
        bullet.x < -bullet.radius ||
        bullet.x > GAME_WIDTH + bullet.radius ||
        bullet.y < -bullet.radius ||
        bullet.y > GAME_HEIGHT + bullet.radius
      ) {
        this.bullets.remove(bullet, true, true);
      }
    }
  }

  private updateEnemies(delta: number): void {
    const enemies = this.enemies.getChildren().slice();
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i] as Enemy;
      enemy.move(delta, this.player.x, this.player.y);
      // ボスと同じレーザー弾を敵ごとに指定間隔で発射 (スティンガー 500ms / ガンシップ 250ms)
      if (enemy.laserInterval > 0) {
        enemy.laserTimer += delta;
        if (enemy.laserTimer >= enemy.laserInterval) {
          enemy.laserTimer = 0;
          this.spawnLaser(enemy.x, enemy.y, this.enemyHp);
        }
      }
      // 画面外 (どの辺でも完全に抜けた場合) で消滅
      if (
        enemy.x < -enemy.radius ||
        enemy.x > GAME_WIDTH + enemy.radius ||
        enemy.y < -enemy.radius ||
        enemy.y > GAME_HEIGHT + enemy.radius
      ) {
        this.enemies.remove(enemy, true, true);
      }
    }
  }

  private updateFiring(): void {
    const manual = this.keys.space.isDown || this.input.mousePointer.leftButtonDown();
    // 自動発射はクリック/スペースを押していない間のみ有効 (手動攻撃中は手動のみ)
    if (manual || (this.autoFire && !manual)) {
      this.tryShoot();
    }
  }

  // 自動発射の切り替え (Fキー)
  private toggleAutoFire(): void {
    this.autoFire = !this.autoFire;
    this.autoFireText.setVisible(this.autoFire);
    this.autoFireText.setText('AUTO-FIRE ON');
  }

  // 全リセット (Xキー)。ステージクリア状況・コイン・アップグレードをすべて削除しタイトル画面へ
  private resetGame(): void {
    resetAll();
    this.scene.start('TitleScene');
  }

  private tryShoot(): void {
    const now = this.time.now;
    if (now - this.lastShotTime < this.getAttackInterval()) {
      return;
    }
    this.lastShotTime = now;

    const angle = this.player.rotation;
    const penetrate = this.upgrades.penetrate > 0;
    const spreadCount = getSpreadCount(this.upgrades.spread);

    // 自機発射 (同時発射: 前方 60 度の範囲に等間隔)
    for (let i = 0; i < spreadCount; i++) {
      this.spawnBullet(this.player.x, this.player.y, angle + getSpreadAngle(i, spreadCount), penetrate);
    }

    // ドローンは自機と同一の弾丸を自機の位置から発射
    const drones = this.drones.getChildren() as Drone[];
    for (const drone of drones) {
      for (let i = 0; i < spreadCount; i++) {
        this.spawnBullet(drone.x, drone.y, angle + getSpreadAngle(i, spreadCount), penetrate);
      }
    }
  }

  private spawnBullet(x: number, y: number, angle: number, penetrate: boolean): void {
    const bullet = new Bullet(
      this,
      x + Math.cos(angle) * 20,
      y + Math.sin(angle) * 20,
      Math.cos(angle) * BULLET.speed,
      Math.sin(angle) * BULLET.speed,
      this.playerBulletSize,
      this.getAttackPower(),
      penetrate,
    );
    this.bullets.add(bullet, true);
  }

  // ドローンは自機、もしくはひとつ前のドローンから 5 フレーム遅れて追従する。
  // ドローン i の位置 = 自機の (i+1) * 5 フレーム前の位置 (追従は純粋な遅延コピーのため等価)
  private updateDrones(): void {
    const drones = this.drones.getChildren() as Drone[];
    for (let i = 0; i < drones.length; i++) {
      const delay = DRONE.followDelayFrames * (i + 1);
      const target = this.getPlayerPositionDelay(delay);
      drones[i].x = target.x;
      drones[i].y = target.y;
    }
  }

  // 自機の N フレーム前の位置 (履歴が足りない場合は最も古い位置、履歴が空なら現在の位置)
  private getPlayerPositionDelay(frames: number): { x: number; y: number } {
    const history = this.playerHistory;
    const index = history.length - 1 - frames;
    if (index < 0) {
      return history.length > 0 ? history[0] : { x: this.player.x, y: this.player.y };
    }
    return history[index];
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
    const enemy = new Enemy(this, x, -r, this.enemyHp);
    this.enemies.add(enemy, true);
  }

  private spawnHeavyMissile(): void {
    const r = ENEMY_BASE_RADIUS * HEAVY_MISSILE.sizeMultiplier;
    const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const heavyMissile = new HeavyMissile(this, x, -r, this.enemyHp * HEAVY_MISSILE.hpMultiplier);
    this.enemies.add(heavyMissile, true);
  }

  private spawnStinger(): void {
    const r = ENEMY_BASE_RADIUS;
    const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const stinger = new Stinger(this, x, -r, this.enemyHp * STINGER.hpMultiplier);
    this.enemies.add(stinger, true);
  }

  private spawnGunship(): void {
    const size = GUNSHIP.sizeMultiplier;
    const hp = this.enemyHp * GUNSHIP.hpMultiplier;
    const speed = ENEMY.speed * GUNSHIP.speedMultiplier;
    // 1: 上端 (下方向へ)、2: 左端 (右方向へ)、3: 右端 (左方向へ)
    const side = Phaser.Math.Between(1, 3);
    const isVertical = side === 1;
    const scaleX = isVertical ? size : size * GUNSHIP.stretchMultiplier;
    const scaleY = isVertical ? size * GUNSHIP.stretchMultiplier : size;
    const r = enemyRadius(1, scaleX, scaleY);
    if (side === 1) {
      const x = Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
      const gunship = new Gunship(this, x, -r, hp, 0, speed);
      this.enemies.add(gunship, true);
    } else if (side === 2) {
      const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
      const gunship = new Gunship(this, -r, y, hp, speed, 0);
      this.enemies.add(gunship, true);
    } else {
      const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
      const gunship = new Gunship(this, GAME_WIDTH + r, y, hp, -speed, 0);
      this.enemies.add(gunship, true);
    }
  }

  private spawnBoss(): void {
    const bossConfig = this.stage.bosses[this.bossIndex];
    this.bossIndex += 1;
    this.bossTimer = 0;
    this.hideBossIncomingText();
    const t = BOSS_TYPES[bossConfig.type];
    const r = enemyRadius(t.sizeMultiplier, t.scaleX, t.scaleY);
    // starSaber は画面上半分の中央に固定。それ以外は画面上部半分の中央から出現
    const x =
      bossConfig.type === 'starSaber'
        ? GAME_WIDTH / 2
        : Phaser.Math.Between(r + 10, GAME_WIDTH - r - 10);
    const y = GAME_HEIGHT / 4;
    const hp = this.enemyHp * t.hpMultiplier * bossConfig.hpMultiplier;
    const boss = new Boss(this, x, y, hp, bossConfig.type);
    this.enemies.add(boss, true);
    this.boss = boss;
    this.bossHpBarBg.setVisible(true);
    this.bossHpBarFill.setVisible(true);
    this.updateBossHpBar();
    this.showBossAppearText();
  }

  private updateBoss(delta: number): void {
    if (!this.boss) return;
    const boss = this.boss;

    switch (boss.type) {
      case 'swarmNest': {
        boss.laserTimer += delta;
        if (boss.laserTimer >= this.getSwarmNestLaserInterval()) {
          boss.laserTimer = 0;
          this.fireSwarmNestLaser(boss);
        }
        break;
      }
      case 'orbitalSniper': {
        const t = BOSS_TYPES.orbitalSniper;
        boss.laserTimer += delta;
        if (boss.laserTimer >= t.laserInterval) {
          boss.laserTimer = 0;
          this.fireOrbitalSniperLaser(boss);
        }
        boss.summonTimer += delta;
        if (boss.summonTimer >= t.stingerSummonInterval) {
          boss.summonTimer = 0;
          for (let i = 0; i < this.getSummonCount(boss, t.stingerSummonMinCount, t.stingerSummonMaxCount); i++) {
            this.spawnStinger();
          }
        }
        break;
      }
      case 'starSaber': {
        const t = BOSS_TYPES.starSaber;
        boss.burstTimer += delta;
        // バースト中は直下へ連射
        if (boss.burstTimer < t.laserBurstDuration) {
          boss.laserTimer += delta;
          if (boss.laserTimer >= t.laserIntervalDuringBurst) {
            boss.laserTimer = 0;
            this.fireStarSaberLaser(boss);
          }
        }
        // サイクル終了でリセット
        if (boss.burstTimer >= t.laserBurstInterval) {
          boss.burstTimer = 0;
          boss.laserTimer = 0;
        }
        boss.summonTimer += delta;
        if (boss.summonTimer >= t.gunshipSummonInterval) {
          boss.summonTimer = 0;
          for (let i = 0; i < this.getSummonCount(boss, t.gunshipSummonMinCount, t.gunshipSummonMaxCount); i++) {
            this.spawnSummonedGunship();
          }
        }
        break;
      }
    }

    this.updateBossHpBar();
  }

  private updateBossHpBar(): void {
    if (!this.boss) return;
    const ratio = Math.max(0, this.boss.hp / this.boss.maxHp);
    this.bossHpBarFill.setSize(GAME_WIDTH * ratio, 10);
  }

  private showBossAppearText(): void {
    const text = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Boss appears!!', {
      fontFamily: 'monospace',
      fontSize: '36px',
      color: '#ff2288',
    });
    text.setOrigin(0.5, 0.5);
    text.setDepth(100); // ボスなど後から生成される物体より前面に表示
    this.tweens.add({
      targets: text,
      alpha: 0,
      duration: 1500,
      ease: 'QuadraticOut',
      onComplete: () => text.destroy(),
    });
  }

  private getSwarmNestLaserInterval(): number {
    if (!this.boss) return this.stage.bossLaserBaseInterval;
    const ratio = this.boss.hp / this.boss.maxHp;
    return Math.max(this.stage.bossLaserMinInterval, this.stage.bossLaserBaseInterval * ratio);
  }

  private fireSwarmNestLaser(boss: Boss): void {
    // ボスの描画範囲の端 (左右) から自機の位置に向けてレーザー弾を発射 (発射時の敵HPがダメージ)
    const damage = this.enemyHp;
    this.spawnLaser(boss.x - boss.radius, boss.y, damage);
    this.spawnLaser(boss.x + boss.radius, boss.y, damage);
  }

  private fireOrbitalSniperLaser(boss: Boss): void {
    // 先端 1 か所 (下端) から自機の位置に向けて 1.5 倍速のレーザーを発射 (一定間隔・HP非依存)
    const t = BOSS_TYPES.orbitalSniper;
    const damage = this.enemyHp;
    const angle = Phaser.Math.Angle.Between(boss.x, boss.y + boss.radius, this.player.x, this.player.y);
    const speed = BOSS.laserSpeed * t.laserSpeedMultiplier;
    const laser = new Laser(
      this,
      boss.x,
      boss.y + boss.radius,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      damage,
    );
    this.lasers.add(laser, true);
  }

  private fireStarSaberLaser(boss: Boss): void {
    // 両端から直下に向けてレーザーを発射 (バースト中の連射)
    const damage = this.enemyHp;
    this.spawnLaserDown(boss.x - boss.radius, boss.y, damage);
    this.spawnLaserDown(boss.x + boss.radius, boss.y, damage);
  }

  private spawnLaser(x: number, y: number, damage: number): void {
    const angle = Phaser.Math.Angle.Between(x, y, this.player.x, this.player.y);
    const laser = new Laser(
      this,
      x,
      y,
      Math.cos(angle) * BOSS.laserSpeed,
      Math.sin(angle) * BOSS.laserSpeed,
      damage,
    );
    this.lasers.add(laser, true);
  }

  private spawnLaserDown(x: number, y: number, damage: number): void {
    // 直下に向かってレーザーを発射
    const laser = new Laser(this, x, y, 0, BOSS.laserSpeed, damage);
    this.lasers.add(laser, true);
  }

  // HP 減少分に応じて召喚数を計算する (min + (max-min) * (1 - hpRatio))
  private getSummonCount(boss: Boss, minCount: number, maxCount: number): number {
    const hpRatio = Math.max(0, boss.hp / boss.maxHp);
    return Math.round(minCount + (maxCount - minCount) * (1 - hpRatio));
  }

  private spawnSummonedGunship(): void {
    // ガンシップ召喚は画面左右の端からのみ出現する (上端は使わない)
    const size = GUNSHIP.sizeMultiplier;
    const hp = this.enemyHp * GUNSHIP.hpMultiplier;
    const speed = ENEMY.speed * GUNSHIP.speedMultiplier;
    const scaleX = size * GUNSHIP.stretchMultiplier;
    const scaleY = size;
    const r = enemyRadius(1, scaleX, scaleY);
    const side = Phaser.Math.Between(0, 1);
    const y = Phaser.Math.Between(r, GAME_HEIGHT / 2 - r);
    const gunship =
      side === 0
        ? new Gunship(this, -r, y, hp, speed, 0)
        : new Gunship(this, GAME_WIDTH + r, y, hp, -speed, 0);
    this.enemies.add(gunship, true);
  }

  private updateLasers(delta: number): void {
    const lasers = this.lasers.getChildren().slice();
    const dt = delta / 1000;
    for (let i = 0; i < lasers.length; i++) {
      const laser = lasers[i] as Laser;
      laser.x += laser.vx * dt;
      laser.y += laser.vy * dt;
      if (
        laser.x < -laser.radius ||
        laser.x > GAME_WIDTH + laser.radius ||
        laser.y < -laser.radius ||
        laser.y > GAME_HEIGHT + laser.radius
      ) {
        this.lasers.remove(laser, true, true);
      }
    }
  }

  private dropBossItems(x: number, y: number): void {
    for (let i = 0; i < BOSS.itemCount; i++) {
      const ox = Phaser.Math.Between(-BOSS.itemSpread, BOSS.itemSpread);
      const oy = Phaser.Math.Between(-BOSS.itemSpread, BOSS.itemSpread);
      // 左右方向の速度をランダムに設定し、散らばらせる
      const vx = Phaser.Math.Between(-BOSS.itemVx, BOSS.itemVx);
      this.dropItem(x + ox, y + oy, vx);
    }
  }

  private dropItem(x: number, y: number, vx: number = 0): void {
    const item = new Item(this, x, y, this.rollItemKind());
    item.vx = vx;
    this.items.add(item, true);
  }

  private rollItemKind(): ItemKind {
    return rollItemKind(Phaser.Math.Between(1, 100));
  }

  private updateItems(delta: number): void {
    const items = this.items.getChildren().slice();
    const dt = delta / 1000;
    // 回収範囲は通常範囲 (アイテム半径 + 自機半径) の (1 + 購入回数) 倍
    const pickupRange = getItemPickupRange(this.upgrades.itemRange);
    for (let i = 0; i < items.length; i++) {
      const item = items[i] as Item;
      // 横方向: 速度の逆方向への減速で、しばらく後に横方向に止まる
      if (item.vx > 0) {
        item.vx = Math.max(0, item.vx - ITEM.vxDecel * dt);
      } else if (item.vx < 0) {
        item.vx = Math.min(0, item.vx + ITEM.vxDecel * dt);
      }
      item.x += item.vx * dt;
      // 画面外の左右に出ようとした場合は横方向速度を 0 にして辺に止める (そのまま消えずに落下)
      if (item.x < ITEM.size / 2) {
        item.x = ITEM.size / 2;
        item.vx = 0;
      } else if (item.x > GAME_WIDTH - ITEM.size / 2) {
        item.x = GAME_WIDTH - ITEM.size / 2;
        item.vx = 0;
      }
      item.vy += ITEM.acceleration * dt; // 下方へ加速
      item.y += item.vy * dt;
      if (item.y > GAME_HEIGHT + ITEM.size) {
        this.items.remove(item, true, true);
        continue;
      }
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) < pickupRange) {
        this.items.remove(item, true, true);
        this.score += SCORE_PER_ITEM;
        this.scoreText.setText(`Score: ${this.score}`);
        this.applyItemEffect(item.kind);
        this.updateHpText();
        this.updateAttackText();
      }
    }
  }

  private handleCollisions(): void {
    const bullets = this.bullets.getChildren().slice();
    const enemies = this.enemies.getChildren().slice();

    for (let b = 0; b < bullets.length; b++) {
      const bullet = bullets[b] as Bullet;
      if (!bullet.active) continue;
      for (let e = 0; e < enemies.length; e++) {
        const enemy = enemies[e] as Enemy;
        if (!enemy.active) continue;
        if (isColliding(bullet.x, bullet.y, bullet.radius, enemy.x, enemy.y, enemy.radius)) {
          const enemyHp = enemy.hp;
          enemy.hp -= bullet.attack;
          if (bullet.penetrate && bullet.attack > enemyHp) {
            // 貫通弾: 攻撃力が敵の HP を上回る場合は攻撃力を (攻撃力 - HP) / 2 にして直進を継続
            bullet.attack = getPenetrateAttack(bullet.attack, enemyHp);
          } else {
            this.bullets.remove(bullet, true, true);
          }
          if (enemy.hp <= 0) {
            this.enemies.remove(enemy, true, true);
            this.onEnemyDefeated(enemy);
          }
          break;
        }
      }
    }

    for (let e = 0; e < enemies.length; e++) {
      const enemy = enemies[e] as Enemy;
      if (!enemy.active) continue;
      if (isColliding(enemy.x, enemy.y, enemy.radius, this.player.x, this.player.y, PLAYER.radius)) {
        this.playerHp -= enemy.maxHp;
        this.showFlash();
        this.updateHpText();
        if (this.playerHp <= 0) {
          this.endGame();
          break;
        }
        this.enemies.remove(enemy, true, true);
        if (enemy instanceof Boss) {
          this.onBossDefeated(enemy);
        }
      }
    }

    const lasers = this.lasers.getChildren().slice();
    for (let i = 0; i < lasers.length; i++) {
      const laser = lasers[i] as Laser;
      if (!laser.active) continue;
      if (isColliding(laser.x, laser.y, laser.radius, this.player.x, this.player.y, PLAYER.radius)) {
        this.lasers.remove(laser, true, true);
        this.playerHp -= laser.damage;
        this.showFlash();
        this.updateHpText();
        if (this.playerHp <= 0) {
          this.endGame();
          break;
        }
      }
    }
  }

  // 弾丸で敵を撃破したときの処理 (得点・敵の種類ごとの後処理)
  private onEnemyDefeated(enemy: Enemy): void {
    this.score += enemy.maxHp * enemy.scoreMultiplier * SCORE_PER_HIT;
    this.scoreText.setText(`Score: ${this.score}`);
    if (enemy instanceof Boss) {
      this.onBossDefeated(enemy);
    } else {
      for (let i = 0; i < enemy.itemCount; i++) {
        this.dropItem(enemy.x, enemy.y);
      }
    }
  }

  private onBossDefeated(boss: Boss): void {
    this.boss = null;
    this.hideBossIncomingText();
    this.bossHpBarBg.setVisible(false);
    this.bossHpBarFill.setVisible(false);
    if (this.bossIndex >= this.stage.bosses.length) {
      // 最終ボス撃破 → ゲームクリア (ゲームオーバーと同じ扱いで終了)
      this.endGameClear();
      return;
    }
    // 次ボス: 出現まで appearSeconds の時間をリセットする
    this.bossTimer = this.stage.bosses[this.bossIndex].appearSeconds * 1000;
    this.dropBossItems(boss.x, boss.y);
  }

  private showFlash(): void {
    if (this.flash && this.flash.active) {
      this.flash.destroy();
    }
    const rect = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0xffffff);
    rect.setOrigin(0.5, 0.5).setAlpha(FLASH.alpha);
    this.tweens.add({
      targets: rect,
      alpha: 0,
      duration: FLASH.duration,
      ease: 'QuadraticOut',
      onComplete: () => rect.destroy(),
    });
    this.flash = rect;
  }

  // アイテムの効果適用。最大値に達しているアイテムは HP 増加に代用される
  private applyItemEffect(kind: ItemKind): void {
    if (kind === 'hp') {
      this.playerHp += this.getHpGain();
    } else if (kind === 'attack') {
      this.playerAttack += 1;
      this.drawPlayer(this.player); // 攻撃力による自機の色を反映
    } else if (kind === 'size') {
      if (this.playerBulletSize < BULLET.maxSize) {
        this.playerBulletSize += 1;
      } else {
        this.playerHp += this.getHpGain();
      }
    } else if (kind === 'attackInterval') {
      // 攻撃間隔レベルの最大値も購入回数分上昇
      const maxLevel = PLAYER.maxAttackIntervalLevel + this.upgrades.attackInterval;
      if (this.playerAttackIntervalLevel < maxLevel) {
        this.playerAttackIntervalLevel += 1;
      } else {
        this.playerHp += this.getHpGain();
      }
    } else if (kind === 'speed') {
      // 移動速度レベルの最大値も購入回数分上昇
      const maxLevel = PLAYER.maxSpeedLevel + this.upgrades.speed;
      if (this.playerSpeedLevel < maxLevel) {
        this.playerSpeedLevel += 1;
      } else {
        this.playerHp += this.getHpGain();
      }
    }
  }

  // HP上昇アイテム取得時のHP上昇量 (1 + 購入回数)
  private getHpGain(): number {
    return getHpGain(this.upgrades.hp);
  }

  // 攻撃力の計算値: floor(購入回数 * 0.9 + 攻撃力レベル * (1 + 0.1 * 購入回数))
  private getAttackPower(): number {
    const p = this.upgrades.attackPower;
    return getAttackPower(p, this.playerAttack);
  }

  // レベル N の攻撃間隔 (ms): レベル1の値を 1/N 倍
  private getAttackInterval(): number {
    return getAttackInterval(this.playerAttackIntervalLevel);
  }

  // レベル N の移動速度 (px / sec): 基本速度の (1 + log(N)) 倍
  private getPlayerSpeed(): number {
    return getPlayerSpeed(this.playerSpeedLevel);
  }

  private updateHpText(): void {
    this.hpText.setText(`HP: ${this.playerHp}`);
  }

  private updateAttackText(): void {
    this.attackText.setText(
      `ATK: ${this.getAttackPower()} | SPD: ${this.playerSpeedLevel} | INT: ${this.playerAttackIntervalLevel}`,
    );
  }

  private updateSpawning(delta: number): void {
    this.spawnTimer += delta;
    if (this.spawnTimer >= this.spawnInterval) {
      this.spawnTimer = 0;
      for (let i = 0; i < this.stage.spawnCount; i++) {
        this.spawnEnemy();
      }
    }
  }

  private updateDifficulty(delta: number): void {
    if (this.boss) return; // ボス出現中は敵の強化 (HP・生成頻度) を停止
    this.difficultyTime += delta;

    const hpLevel = Math.floor(this.difficultyTime / (this.stage.enemyHpStepSeconds * 1000));
    if (hpLevel > this.enemyHpLevel) {
      this.enemyHpLevel = hpLevel;
      this.enemyHp = this.stage.enemyBaseHp + hpLevel * this.stage.enemyHpStep;
    }

    const spawnLevel = Math.floor(this.difficultyTime / (this.stage.spawnStepSeconds * 1000));
    if (spawnLevel > this.spawnLevel) {
      this.spawnLevel = spawnLevel;
      const interval = this.stage.spawnInterval / Math.pow(1 + this.stage.spawnRateStep, spawnLevel);
      this.spawnInterval = Math.max(DIFFICULTY.minSpawnInterval, interval);
    }
  }

  private updateBossSpawn(delta: number): void {
    if (this.boss) return;
    if (this.bossIndex >= this.stage.bosses.length) return; // このステージのボスはすべて出現済み
    this.bossTimer -= delta;
    if (this.bossTimer <= 0) {
      this.spawnBoss();
    } else if (
      !this.bossIncomingShown &&
      // ボスが出現まで 90% (bossIncomingRatio) 近づいたとき (残り時間は 1 - bossIncomingRatio)
      this.bossTimer <= this.stage.bosses[this.bossIndex].appearSeconds * 1000 * (1 - DIFFICULTY.bossIncomingRatio)
    ) {
      this.bossIncomingShown = true;
      this.bossIncomingText.setVisible(true);
    }
  }

  private hideBossIncomingText(): void {
    this.bossIncomingText.setVisible(false);
    this.bossIncomingShown = false;
  }

  private updateStars(delta: number): void {
    const speed = 20 * (delta / 1000);
    this.stars.y += speed;
    if (this.stars.y >= GAME_HEIGHT) {
      this.stars.y = 0;
    }
  }

  private endGame(): void {
    this.gameOver = true;
    this.clearAllObjects();
    this.gameOverText.setVisible(true);
    this.gameOverCoinsText.setText(`Coins: ${this.earnCoins(false)}`);
    this.gameOverCoinsText.setVisible(true);
    this.gameOverHint.setY(GAME_HEIGHT / 2 + 45); // コイン表示の下にリスタートヒントを配置
    this.gameOverHint.setVisible(true);
    this.titleButton.setVisible(true);
    this.titleButtonText.setVisible(true);
    // 死亡時にマウスを長押ししていた場合の誤発射を防ぐ
    this.titleButtonWasDown = this.input.mousePointer.leftButtonDown();
  }

  // 最終ボス撃破時のゲームクリア終了 (ゲームオーバーと同じ扱い: Rキーでリスタート可能)
  private endGameClear(): void {
    this.gameOver = true;
    this.clearAllObjects();
    // クリアしたステージを記録 (次ステージのアンロックに使う)
    StageStore.save(this.stage.id);
    this.gameClearText.setVisible(true);
    this.gameClearScoreText.setText(`Score: ${this.score}`);
    this.gameClearScoreText.setVisible(true);
    this.gameClearCoinsText.setText(`Coins: ${this.earnCoins(true)}`);
    this.gameClearCoinsText.setVisible(true);
    this.gameOverHint.setY(GAME_HEIGHT / 2 + 65); // スコア表示の下にリスタートヒントを配置
    this.gameOverHint.setVisible(true);
    this.titleButton.setVisible(true);
    this.titleButtonText.setVisible(true);
    // 最終ボス撃破時にマウスを長押ししていた場合の誤発射を防ぐ
    this.titleButtonWasDown = this.input.mousePointer.leftButtonDown();
  }

  // タイトル画面へ戻る
  private goTitle(): void {
    this.scene.start('TitleScene');
  }

  // タイトル画面戻りボタンの押下判定。
  // 押下 (up -> down) のエッジで反応するため、死亡時にマウスを長押ししていた場合の誤発射を防ぐ
  private isTitleButtonPressed(): boolean {
    const pointer = this.input.mousePointer;
    if (!pointer || !pointer.leftButtonDown()) {
      this.titleButtonWasDown = false;
      return false;
    }
    if (this.titleButtonWasDown) {
      return false;
    }
    this.titleButtonWasDown = true;
    return this.isPointInRect(
      pointer.x,
      pointer.y,
      GAME_WIDTH / 2,
      GAME_HEIGHT - 100,
      160,
      44,
    );
  }

  // 終了時のコイン獲得 (game over: score / 20000、game clear: score / 10000、小数点以下切り下げ)。
  // 獲得コインを localStorage に保持済みコインと合計して保存し、獲得分を返す
  private earnCoins(gameClear: boolean): number {
    const divisor = gameClear ? COIN.gameClearDivisor : COIN.gameOverDivisor;
    const coins = Math.floor(this.score / divisor);
    CoinStore.save(CoinStore.load() + coins);
    return coins;
  }

  private clearAllObjects(): void {
    this.bullets.clear(true, true);
    this.enemies.clear(true, true);
    this.items.clear(true, true);
    this.lasers.clear(true, true);
    this.bossHpBarBg.setVisible(false);
    this.bossHpBarFill.setVisible(false);
  }

  private restart(): void {
    this.score = 0;
    this.scoreText.setText('Score: 0');
    this.playerHp = PLAYER.baseHp;
    this.playerAttack = PLAYER.baseAttack;
    this.playerBulletSize = BULLET.baseSize;
    // 攻撃間隔レベルの初期値は 1 + 購入回数
    this.playerAttackIntervalLevel = 1 + this.upgrades.attackInterval;
    // 移動速度レベルの初期値は 1 + 購入回数
    this.playerSpeedLevel = 1 + this.upgrades.speed;
    this.drawPlayer(this.player); // アップグレード反映後の色で自機を描画
    this.updateHpText();
    this.updateAttackText();
    this.bullets.clear(true, true);
    this.enemies.clear(true, true);
    this.items.clear(true, true);
    this.lasers.clear(true, true);
    this.playerHistory = [];
    for (const drone of this.drones.getChildren() as Drone[]) {
      drone.x = GAME_WIDTH / 2;
      drone.y = PLAYER.spawnY;
    }
    this.boss = null;
    this.bossHpBarBg.setVisible(false);
    this.bossHpBarFill.setVisible(false);
    this.player.setPosition(GAME_WIDTH / 2, PLAYER.spawnY);
    this.lastShotTime = 0;
    this.spawnTimer = 0;
    this.hideBossIncomingText();
    this.bossIndex = 0;
    this.bossTimer = this.stage.bosses[0].appearSeconds * 1000;
    this.difficultyTime = 0;
    this.enemyHp = this.stage.enemyBaseHp;
    this.enemyHpLevel = 0;
    this.spawnInterval = this.stage.spawnInterval;
    this.spawnLevel = 0;
    this.gameOver = false;
    this.gameOverText.setVisible(false);
    this.gameOverHint.setY(GAME_HEIGHT / 2 + 45); // ゲームオーバー表示の位置に戻す
    this.gameOverHint.setVisible(false);
    this.gameClearText.setVisible(false);
    this.gameClearScoreText.setVisible(false);
    this.gameOverCoinsText.setVisible(false);
    this.gameClearCoinsText.setVisible(false);
    this.titleButton.setVisible(false);
    this.titleButtonText.setVisible(false);
    this.titleButtonWasDown = false;
    if (this.flash && this.flash.active) {
      this.flash.destroy();
    }
  }

  private isPointInRect(x: number, y: number, cx: number, cy: number, w: number, h: number): boolean {
    return Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;
  }
}

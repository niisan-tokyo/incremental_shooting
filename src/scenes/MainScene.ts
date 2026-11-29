import Phaser from 'phaser';
import {
  GAME_WIDTH,
  GAME_HEIGHT,
  PLAYER,
  BULLET,
  ENEMY,
  SCORE_PER_KILL,
} from '../config';
import { Bullet } from '../entities/Bullet';

type Transformable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;

export class MainScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Graphics;
  private stars!: Phaser.GameObjects.Graphics;
  private bullets!: Phaser.GameObjects.Group;
  private enemies!: Phaser.GameObjects.Group;
  private scoreText!: Phaser.GameObjects.Text;
  private gameOverText!: Phaser.GameObjects.Text;
  private gameOverHint!: Phaser.GameObjects.Text;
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
  };
  private score = 0;
  private gameOver = false;
  private lastShotTime = 0;
  private spawnTimer = 0;

  constructor() {
    super('MainScene');
  }

  create(): void {
    this.stars = this.add.graphics();
    this.drawStars(this.stars);

    this.player = this.add.graphics();
    this.drawPlayer(this.player);
    this.player.setPosition(GAME_WIDTH / 2, PLAYER.spawnY);

    this.bullets = this.add.group();
    this.enemies = this.add.group();

    this.scoreText = this.add.text(12, 12, 'Score: 0', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    });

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

    this.setupInput();
  }

  update(_time: number, delta: number): void {
    if (this.gameOver) {
      if (this.keys.restart.isDown) {
        this.restart();
      }
      return;
    }

    this.updatePlayer(delta);
    this.updateBullets(delta);
    this.updateEnemies(delta);
    this.updateFiring();
    this.handleCollisions();
    this.updateSpawning(delta);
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
    };
  }

  private drawPlayer(graphics: Phaser.GameObjects.Graphics): void {
    graphics.clear();
    graphics
      .moveTo(0, -16)
      .lineTo(12, 12)
      .lineTo(-12, 12)
      .closePath()
      .fillStyle(PLAYER.color)
      .fill();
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

    const speed = PLAYER.speed * (delta / 1000);
    const x = Phaser.Math.Clamp(this.player.x + dx * speed, PLAYER.radius, GAME_WIDTH - PLAYER.radius);
    const y = Phaser.Math.Clamp(this.player.y + dy * speed, PLAYER.radius, GAME_HEIGHT - PLAYER.radius);
    this.player.setPosition(x, y);

    const pointer = this.input.mousePointer;
    this.player.rotation = Phaser.Math.Angle.Between(this.player.x, this.player.y, pointer.x, pointer.y);
  }

  private updateBullets(delta: number): void {
    const bullets = this.bullets.getChildren().slice();
    const dt = delta / 1000;
    for (let i = 0; i < bullets.length; i++) {
      const bullet = bullets[i] as Bullet;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (
        bullet.x < -BULLET.radius ||
        bullet.x > GAME_WIDTH + BULLET.radius ||
        bullet.y < -BULLET.radius ||
        bullet.y > GAME_HEIGHT + BULLET.radius
      ) {
        this.bullets.remove(bullet, true, true);
      }
    }
  }

  private updateEnemies(delta: number): void {
    const enemies = this.enemies.getChildren().slice();
    const dt = delta / 1000;
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i] as Transformable;
      const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
      const speed = ENEMY.speed * dt;
      enemy.setPosition(
        enemy.x + Math.cos(angle) * speed,
        enemy.y + Math.sin(angle) * speed,
      );
      if (enemy.y > GAME_HEIGHT + ENEMY.radius) {
        this.enemies.remove(enemy, true, true);
      }
    }
  }

  private updateFiring(): void {
    if (this.keys.space.isDown || this.input.mousePointer.leftButtonDown()) {
      this.tryShoot();
    }
  }

  private tryShoot(): void {
    const now = this.time.now;
    if (now - this.lastShotTime < BULLET.cooldown) {
      return;
    }
    this.lastShotTime = now;

    const angle = this.player.rotation;
    const bullet = new Bullet(
      this,
      this.player.x + Math.cos(angle) * 20,
      this.player.y + Math.sin(angle) * 20,
      Math.cos(angle) * BULLET.speed,
      Math.sin(angle) * BULLET.speed,
    );
    this.bullets.add(bullet, true);
  }

  private spawnEnemy(): void {
    const x = Phaser.Math.Between(ENEMY.radius + 10, GAME_WIDTH - ENEMY.radius - 10);
    const enemy = this.add.triangle(0, 0, -12, -10, 12, -10, 0, 14, ENEMY.color);
    enemy.setPosition(x, -ENEMY.radius);
    this.enemies.add(enemy);
  }

  private handleCollisions(): void {
    const bullets = this.bullets.getChildren().slice();
    const enemies = this.enemies.getChildren().slice();

    for (let b = 0; b < bullets.length; b++) {
      const bullet = bullets[b] as Bullet;
      if (!bullet.active) continue;
      for (let e = 0; e < enemies.length; e++) {
        const enemy = enemies[e] as Transformable;
        if (!enemy.active) continue;
        if (this.isColliding(bullet.x, bullet.y, BULLET.radius, enemy.x, enemy.y, ENEMY.radius)) {
          this.bullets.remove(bullet, true, true);
          this.enemies.remove(enemy, true, true);
          this.score += SCORE_PER_KILL;
          this.scoreText.setText(`Score: ${this.score}`);
          break;
        }
      }
    }

    for (let e = 0; e < enemies.length; e++) {
      const enemy = enemies[e] as Transformable;
      if (!enemy.active) continue;
      if (this.isColliding(enemy.x, enemy.y, ENEMY.radius, this.player.x, this.player.y, PLAYER.radius)) {
        this.endGame();
        break;
      }
    }
  }

  private updateSpawning(delta: number): void {
    this.spawnTimer += delta;
    if (this.spawnTimer >= ENEMY.spawnInterval) {
      this.spawnTimer = 0;
      this.spawnEnemy();
    }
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
    this.bullets.clear(true, true);
    this.enemies.clear(true, true);
    this.gameOverText.setVisible(true);
    this.gameOverHint.setVisible(true);
  }

  private restart(): void {
    this.score = 0;
    this.scoreText.setText('Score: 0');
    this.bullets.clear(true, true);
    this.enemies.clear(true, true);
    this.player.setPosition(GAME_WIDTH / 2, PLAYER.spawnY);
    this.lastShotTime = 0;
    this.spawnTimer = 0;
    this.gameOver = false;
    this.gameOverText.setVisible(false);
    this.gameOverHint.setVisible(false);
  }

  private isColliding(
    x1: number,
    y1: number,
    r1: number,
    x2: number,
    y2: number,
    r2: number,
  ): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const sum = r1 + r2;
    return dx * dx + dy * dy < sum * sum;
  }
}

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { MainScene } from './scenes/MainScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: 0x050510,
  parent: 'game',
  scene: [MainScene],
};

new Phaser.Game(config);

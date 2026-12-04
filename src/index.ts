import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';
import { TitleScene } from './scenes/TitleScene';
import { MainScene } from './scenes/MainScene';
import { ShopScene } from './scenes/ShopScene';
import { initDebugCoinForm } from './utils/DebugTools';

// ヘッドレス検証用のゲームインスタンス公開
declare global {
  interface Window {
    __game: Phaser.Game;
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: 0x050510,
  parent: 'game',
  scene: [TitleScene, MainScene, ShopScene],
};

const game = new Phaser.Game(config);
window.__game = game;

// デバッグコインフォーム (開発環境のみ)
initDebugCoinForm();

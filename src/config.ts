export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 640;

export const PLAYER = {
  speed: 240, // px / sec
  radius: 12,
  color: 0x33aaff,
  spawnY: GAME_HEIGHT - 80,
};

export const BULLET = {
  speed: 420, // px / sec
  radius: 4,
  color: 0xfff176,
  cooldown: 180, // ms
};

export const ENEMY = {
  speed: 90, // px / sec
  radius: 12,
  color: 0xff4444,
  spawnInterval: 1100, // ms
};

export const SCORE_PER_KILL = 100;

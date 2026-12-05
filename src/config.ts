export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 640;

export const PLAYER = {
  speed: 240, // px / sec (速度レベル4の移動速度)
  radius: 12,
  color: 0x33aaff,
  spawnY: GAME_HEIGHT - 80,
  baseHp: 1, // 初期HP
  baseAttack: 1, // 初期攻撃力
  baseSpeedLevel: 4, // 上記 speed が対応するレベル (速度 = 基本速度 × (1 + log(レベル)))
  maxSpeedLevel: 10, // 移動速度レベルの最大値
  maxAttackIntervalLevel: 10, // 攻撃間隔レベルの最大値
};

export const FLASH = {
  duration: 100, // ms (接触時の画面光りの持続時間)
  alpha: 0.5, // 画面光りの初期アルファ
};

export const BULLET = {
  speed: 420, // px / sec
  radius: 4,
  color: 0xfff176,
  penetrateColor: 0x44ffff, // 貫通弾の色
  spreadAngle: 60, // 度 (同時発射の前方範囲)
  cooldown: 150, // ms (攻撃間隔レベル5の攻撃間隔)
  baseCooldownLevel: 5, // 上記 cooldown が対応するレベル (攻撃間隔 = 基本攻撃間隔 / レベル)
  baseSize: 1, // 初期の弾丸サイズ (当たり判定は半径 × N)
  maxSize: 10, // 最大弾丸サイズ
};

export const DRONE = {
  followDelayFrames: 5, // フレーム (自機、もしくはひとつ前のドローンから遅れて追従)
  radius: 5, // px (描画サイズ。当たり判定はなし)
  color: 0x44ff99, // ドローンの色
};

export const ENEMY = {
  speed: 90, // px / sec
  minDownSpeed: 60, // px / sec (下方向速度の下限。敵は常にこれ以上下向きに移動し、回避可能)
  color: 0xff4444,
  spawnInterval: 1100, // ms
  baseHp: 1,
};

export const LEADER = {
  sizeMultiplier: 1.5, // 通常敵の1.5倍のサイズ (基数は Enemy の描画形状から派生する ENEMY_BASE_RADIUS)
  color: 0xffaa00, // リーダーの色 (通常敵との区別)
};

export const KILL_TO_LEADER = 5; // 通常敵をN体撃破ごとにリーダーが出現
export const FINAL_BOSS_NUMBER = 3; // 最終ボスの出現回数 (このボスを撃破するとゲームクリア)

export const BOSS = {
  sizeMultiplier: 5, // 通常敵の5倍のサイズ
  hpMultiplier: 100, // 通常敵の100倍のHP
  finalHpMultiplier: 2, // 最終ボスのHPは通常ボスのN倍
  speed: 80, // px / sec (画面上部半分でランダム移動)
  color: 0xff2288, // ボスの色 (通常敵・リーダーとの区別)
  laserSpeed: 300, // px / sec (レーザー弾の速度)
  laserRadius: 6, // px (レーザー弾の半径)
  laserColor: 0xff0066, // レーザー弾の色
  laserBaseInterval: 2000, // ms (HP最大時の発射間隔)
  laserMinInterval: 300, // ms (発射間隔の下限)
  itemCount: 20, // 撃破時に出現するアイテム数
  itemSpread: 25, // px (アイテム出現の散布半径)
  itemVx: 100, // px / sec (撃破時アイテムのランダム横方向速度の上限)
};

export const ITEM = {
  popUpSpeed: 50, // px / sec (出現時、わずかに上方へ移動する初期速度)
  acceleration: 100, // px / sec^2 (上方移動後の下方への加速)
  size: 16, // px
  vxDecel: 100, // px / sec^2 (ボス撃破アイテムの横方向減速 (一定時間後に横方向に止まる))
  pickupColor: 0x44ffcc, // アイテム回収範囲アップグレードの色
  colors: {
    hp: 0x44ff44, // HP 増加
    attack: 0xff4488, // 攻撃力増加
    size: 0x8888ff, // 弾丸サイズ増加
    attackInterval: 0x9944ff, // 攻撃間隔レベル上昇
    speed: 0xffff44, // 移動速度レベル上昇
  },
  weights: {
    hp: 40, // ドロップ確率 (%)
    attack: 20,
    size: 5,
    attackInterval: 5,
    speed: 30,
  },
};

export const SCORE_PER_HIT = 100; // 敵のHP 1あたり得点 (スコアはHPに比例)
export const SCORE_PER_ITEM = 1000; // 自機がアイテムに触れたときの得点

export const COIN = {
  gameOverDivisor: 20000, // game over時のコイン = floor(スコア / 20000)
  gameClearDivisor: 10000, // game clear時のコイン = floor(スコア / 10000)
  localStorageKey: 'incremental_shooting_coins', // 保有コインのlocalStorage保存キー
};

// ステージのlocalStorage保存キー (最もクリアしたステージのIDを保存)
export const STAGE = {
  localStorageKey: 'incremental_shooting_stages',
};

// 永続アップグレード。購入回数は localStorage に永続保存される
export const UPGRADE = {
  localStorageKey: 'incremental_shooting_upgrades', // 各アップグレードの購入回数保存キー
  attackPower: {
    maxPurchases: Infinity, // 購入制限なし
    // 攻撃力の計算値 = floor(購入回数 * 0.9 + 攻撃力レベル * (1 + 0.1 * 購入回数))
    coinCost: (purchases: number) => 2 ** purchases, // 購入に必要なコイン数
  },
  hp: {
    maxPurchases: Infinity, // 購入制限なし
    // HP上昇アイテム取得時のHP上昇量 = 1 + 購入回数
    coinCost: (purchases: number) => 2 ** purchases, // 購入に必要なコイン数
  },
  attackInterval: {
    maxPurchases: Infinity, // 購入制限なし
    // 攻撃間隔レベルの初期値 = 1 + 購入回数 (最大値も +購入回数)
    coinCost: (purchases: number) => 2 ** purchases, // 購入に必要なコイン数
  },
  speed: {
    maxPurchases: 10, // 購入回数上限
    // 移動速度レベルの初期値 = 1 + 購入回数 (最大値も +購入回数)
    coinCost: (purchases: number) => 10 * 4 ** purchases, // 購入に必要なコイン数
  },
  penetrate: {
    maxPurchases: 1, // 購入回数上限 (1 回: 購入後は攻撃が貫通弾になる)
    // 購入には攻撃力 3 回の購入が前提 (ShopScene でチェック)
    coinCost: (_purchases: number) => 100, // 購入に必要なコイン数 (固定)
  },
  itemRange: {
    maxPurchases: 5, // 購入回数上限
    // アイテム回収範囲 = 通常範囲 (アイテム半径 + 自機半径) × (1 + 購入回数)
    coinCost: (purchases: number) => 10 ** (2 + purchases), // 購入に必要なコイン数
  },
  spread: {
    maxPurchases: 2, // 購入回数上限 (弾丸 1 発 → 3 発 → 5 発)
    // 同時発射の弾丸数 = 2 * 購入回数 + 1 (前方 60 度の範囲に等間隔)
    coinCost: (purchases: number) => 5 * 10 ** (2 + 2 * purchases), // 購入に必要なコイン数
  },
  drone: {
    maxPurchases: 5, // 購入回数上限 (ドローンの数 = 購入回数)
    // 自機に追従するドローンを 1 つずつ追加 (当たり判定なし)
    coinCost: (purchases: number) => 5000 * 10 ** purchases, // 購入に必要なコイン数
  },
};

export const DIFFICULTY = {
  hpStepSeconds: 60, // N秒ごとに敵のHP (+1) が上昇
  spawnStepSeconds: 30, // M秒ごとに敵の生成頻度 (+20%) が上昇
  spawnRateStep: 0.2, // 1ステップあたりの生成頻度上昇率 (20%)
  minSpawnInterval: 100, // 敵の生成間隔の下限 (ms)
  bossIncomingRatio: 0.9, // ボス出現予定の表示開始時点 (必要撃破数の9割に達した時点で「Boss incoming!」を表示)
};

// ステージごとの難易度設定。stage1 は既存の定数 (ENEMY / DIFFICULTY / BOSS / KILL_TO_*) に準拠し、
// stage2 はそれ以上難易度を上げる。
export interface StageConfig {
  id: StageId; // ステージID ('stage1' / 'stage2' / 'stage3')
  name: string; // 表示名
  enemyBaseHp: number; // 敵の初期体力 (命中数)
  enemyHpStep: number; // 敵の体力上昇量 (1ステップあたり)
  enemyHpStepSeconds: number; // 敵体力上昇の周期 (秒)
  spawnInterval: number; // 敵の出現頻度 (ms)
  spawnStepSeconds: number; // 敵生成頻度上昇の周期 (秒)
  spawnRateStep: number; // 1ステップあたりの生成頻度上昇率
  spawnCount: number; // 敵出現時の同時出現数
  killToLeader: number; // リーダー出現までの敵撃破数
  bossIntervalSeconds: number; // ボス出現の間隔 (秒)。ボス出現に必要な撃破数は現在の生成レートに比例して算出される
  bossHpMultiplier: number; // ボスの体力倍率 (通常敵に対する)
  bossLaserBaseInterval: number; // ボスの攻撃頻度 (HP最大時の発射間隔, ms)
  bossLaserMinInterval: number; // ボスの攻撃頻度 (発射間隔の下限, ms)
}

export type StageId = 'stage1' | 'stage2' | 'stage3';

// ステージの定義 (順序が重要: stage2 は stage1 クリア後に選択可能)
export const STAGES: Record<StageId, StageConfig> = {
  stage1: {
    id: 'stage1',
    name: 'Stage 1',
    enemyBaseHp: 1,
    enemyHpStep: 1,
    enemyHpStepSeconds: 90, // 敵のHP上昇周期 (秒)
    spawnInterval: 1100,
    spawnStepSeconds: 90, // 敵の生成頻度上昇周期 (秒)
    spawnRateStep: 0.2, // 1ステップあたりの生成頻度上昇率
    spawnCount: 1,
    killToLeader: 5,
    bossIntervalSeconds: 90,
    bossHpMultiplier: 100,
    bossLaserBaseInterval: 2000,
    bossLaserMinInterval: 300,
  },
  stage2: {
    id: 'stage2',
    name: 'Stage 2',
    enemyBaseHp: 2,
    enemyHpStep: 2,
    enemyHpStepSeconds: 75,
    spawnInterval: 800,
    spawnStepSeconds: 50, // 生成頻度上昇の周期を 50s に緩和
    spawnRateStep: 0.25,
    spawnCount: 2,
    killToLeader: 3,
    bossIntervalSeconds: 110,
    bossHpMultiplier: 200,
    bossLaserBaseInterval: 1500,
    bossLaserMinInterval: 200,
  },
  stage3: {
    id: 'stage3',
    name: 'Stage 3',
    enemyBaseHp: 8,
    enemyHpStep: 8,
    enemyHpStepSeconds: 45,
    spawnInterval: 700,
    spawnStepSeconds: 60,
    spawnRateStep: 0.3,
    spawnCount: 4,
    killToLeader: 8,
    bossIntervalSeconds: 110,
    bossHpMultiplier: 400,
    bossLaserBaseInterval: 1000,
    bossLaserMinInterval: 100,
  },
};

// ステージの表示・選択順
export const STAGE_ORDER: StageId[] = ['stage1', 'stage2', 'stage3'];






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
  maxSize: 5, // 最大弾丸サイズ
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

// 大型ミサイル (従来のリーダー)。通常敵の2倍のHPを持ち、撃破時にアイテムを1つドロップする。
export const HEAVY_MISSILE = {
  sizeMultiplier: 1.5, // 通常敵の1.5倍のサイズ (基数は Enemy の描画形状から派生する ENEMY_BASE_RADIUS)
  color: 0xffaa00, // 大型ミサイルの色 (通常敵との区別)
  hpMultiplier: 2, // 通常敵の2倍のHP
  itemCount: 1, // 撃破時のアイテム数
};

// スティンガー。ミサイルの3倍の速度で移動する。HPはミサイルの半分だが、スコアはミサイルと同じ。
// ボスと同じレーザー弾を 500ms 間隔で発射する。
export const STINGER = {
  color: 0x44ff66, // スティンガーの色 (通常敵との区別)
  speedMultiplier: 3, // 通常敵の3倍の速度
  hpMultiplier: 0.5, // 通常敵の半分HP
  scoreMultiplier: 2, // スコアは通常敵と同じ (HP半分なので2倍して補償)
  itemCount: 1, // 撃破時のアイテム数
  laserInterval: 500, // ms (ボスと同じレーザー発射間隔)
};

// ガンシップ。上端と左右端(画面上半分)から出現し、反対側の端まで直線移動して消滅する。
// ボスと同じレーザー弾を 250ms 間隔で発射する。
export const GUNSHIP = {
  color: 0x8844ff, // ガンシップの色 (通常敵との区別)
  sizeMultiplier: 1.5, // 大型ミサイルのサイズ
  stretchMultiplier: 2, // 進行方向に2倍に伸ばす倍率
  speedMultiplier: 0.5, // 通常敵の半分速度
  hpMultiplier: 5, // 通常敵の5倍のHP
  itemCount: 2, // 撃破時のアイテム数
  laserInterval: 250, // ms (ボスと同じレーザー発射間隔)
};
// ボスの種別。各ステージで `bosses` 配列の順序に出現する。
export type BossType = 'swarmNest' | 'orbitalSniper' | 'starSaber' | 'dreadnought';

// ボスの共通設定 (種別ごとにない共通の値)
export const BOSS = {
  speed: 80, // px / sec (画面上部半分でランダム移動)
  color: 0xff2288, // ボスの色 (通常敵との区別)
  laserSpeed: 300, // px / sec (レーザー弾の速度)
  laserRadius: 6, // px (レーザー弾の半径)
  laserColor: 0xff0066, // レーザー弾の色
  itemCount: 20, // 撃破時に出現するアイテム数
  itemSpread: 25, // px (アイテム出現の散布半径)
  itemVx: 100, // px / sec (撃破時アイテムのランダム横方向速度の上限)
};

// ボスの種別ごとの設定。HP倍率・サイズ・形状は種別ごとに固定。
// オービタルスナイパー / スターセイバーは laser / 召喚のパラメータもここに集約する。
export interface BossTypeConfig {
  name: string; // 表示名 (ボスHPバーの上に表示)
  hpMultiplier: number; // 基本HP倍率 (通常敵に対する)
  sizeMultiplier: number; // 通常敵のサイズ倍率
  scaleX: number; // 描画形状の X 軸倍率
  scaleY: number; // 描画形状の Y 軸倍率
  scoreMultiplier: number; // スコア係数 (スコア = HP × scoreMultiplier × SCORE_PER_HIT)
}

export interface SwarmNestConfig extends BossTypeConfig {}

export interface OrbitalSniperConfig extends BossTypeConfig {
  laserInterval: number; // ms (レーザー発射間隔。一定。HP非依存)
  laserSpeedMultiplier: number; // レーザー速度倍率 (BOSS.laserSpeed に対する)
  stingerSummonInterval: number; // ms (スティンガー召喚間隔)
  stingerSummonMinCount: number; // スティンガー同時召喚数の下限
  stingerSummonMaxCount: number; // スティンガー同時召喚数の上限
}

export interface StarSaberConfig extends BossTypeConfig {
  laserBurstInterval: number; // ms (レーザーバーストサイクル間隔)
  laserBurstDuration: number; // ms (レーザーバーストの継続時間)
  laserIntervalDuringBurst: number; // ms (バースト中のレーザー発射間隔)
  gunshipSummonInterval: number; // ms (ガンシップ召喚間隔)
  gunshipSummonMinCount: number; // ガンシップ同時召喚数の下限
  gunshipSummonMaxCount: number; // ガンシップ同時召喚数の上限
}

export interface DreadnoughtConfig extends BossTypeConfig {
  laserInterval: number; // ms (レーザー発射間隔。一定。)
  laserSpeedMultiplier: number; // レーザー速度倍率 (BOSS.laserSpeed に対する)
  laserRadiusMultiplier: number; // レーザー半径倍率 (BOSS.laserRadius に対する)
  laserDamageMultiplier: number; // レーザーダメージ倍率 (発射時の敵HP に対する)
}

export const BOSS_TYPES: {
  swarmNest: SwarmNestConfig;
  orbitalSniper: OrbitalSniperConfig;
  starSaber: StarSaberConfig;
  dreadnought: DreadnoughtConfig;
} = {
  // ミサイル発射艦-スウォームネスト (既存ボス)。両端から弾を発射し、HP低下とともに間隔が短縮される。
  swarmNest: {
    name: 'ミサイル発射艦-スウォームネスト',
    hpMultiplier: 100,
    sizeMultiplier: 5,
    scaleX: 1,
    scaleY: 1,
    scoreMultiplier: 2,
  },
  // 強襲船団司令船-オービタルスナイパー。既存ボスの幅の 1/2 の細長い形状。
  // 先端 1 か所から通常ボスの 1.5 倍速の弾を一定間隔で射撃。
  orbitalSniper: {
    name: '強襲船団司令船-オービタルスナイパー',
    hpMultiplier: 75,
    sizeMultiplier: 5,
    scaleX: 0.5,
    scaleY: 1,
    laserInterval: 1000,
    laserSpeedMultiplier: 1.5,
    stingerSummonInterval: 3000,
    stingerSummonMinCount: 1,
    stingerSummonMaxCount: 8,
    scoreMultiplier: 4,
  },
  // 拠点防衛要塞-スターセイバー。既存ボスの幅の 2 倍の横長の形状。
  // 画面上半分の中央に固定。両端から直下に向けて 2 秒ほど連射 (バースト)。
  starSaber: {
    name: '拠点防衛要塞-スターセイバー',
    hpMultiplier: 250,
    sizeMultiplier: 5,
    scaleX: 2,
    scaleY: 1,
    laserBurstInterval: 10000,
    laserBurstDuration: 2000,
    laserIntervalDuringBurst: 100,
    gunshipSummonInterval: 15000,
    gunshipSummonMinCount: 1,
    gunshipSummonMaxCount: 4,
    scoreMultiplier: 3,
  },
  // 惑星殲滅戦艦-ドレッドノート。最終ボス。
  // 画面上半分で低速移動。通常ボスのレーザーの 5 倍の大きさ・半分の速度の弾を 500ms 間隔で
  // ボスのランダムな位置から自機に向けて発射 (ダメージは通常の 4 倍)。
  // HP が半減すると一度だけ敵の同時スポーン数を 2 倍にする。
  dreadnought: {
    name: '惑星殲滅戦艦-ドレッドノート',
    hpMultiplier: 500,
    sizeMultiplier: 5,
    scaleX: 1,
    scaleY: 1,
    laserInterval: 500,
    laserSpeedMultiplier: 0.5,
    laserRadiusMultiplier: 5,
    laserDamageMultiplier: 4,
    scoreMultiplier: 5,
  },
};

// ステージ内の 1 個のボスの設定 (順序リストの 1 要素)。
export interface BossConfig {
  type: BossType; // 出現するボスの種別
  hpMultiplier: number; // HP補正倍率 (ボス個体単位。1 = 補正なし)
  appearSeconds: number; // 出現までの時間 (秒)。前ボス撃破後、またはステージ開始からの遅延
}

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
    hp: 54, // ドロップ確率 (%)
    attack: 30,
    size: 1,
    attackInterval: 5,
    speed: 10,
  },
};

export const SCORE_PER_HIT = 100; // 敵のHP 1あたり得点 (スコアはHPに比例)
export const SCORE_PER_ITEM = 1000; // 自機がアイテムに触れたときの得点

export const COIN = {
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

// 敵の種類。ミサイル以外の種類は出現率で出現し、当てはまらなければミサイルに置換される。
export type EnemyType = 'missile' | 'heavyMissile' | 'stinger' | 'gunship';

// ステージごとの難易度設定。stage1 は既存の定数 (ENEMY / DIFFICULTY / BOSS) に準拠し、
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
  spawnRates: {
    missile: number; // ミサイルの出現率 (1000分率)
    heavyMissile: number; // 大型ミサイルの出現率 (1000分率)
    stinger: number; // スティンガーの出現率 (1000分率)
    gunship: number; // ガンシップの出現率 (1000分率)
  }; // 各敵の出現率 (1000分率)。合計は 1000。ミサイル以外の敵が出現しなかった場合はミサイルを出現させる
  bosses: BossConfig[]; // 出現するボスの順序リスト。ボスの数はこの長さと同じ。最後に撃破されたボスがゲームクリアのトリガー
  bossLaserBaseInterval: number; // スウォームネストの攻撃頻度 (HP最大時の発射間隔, ms)
  bossLaserMinInterval: number; // スウォームネストの攻撃頻度 (発射間隔の下限, ms)
  scorePerCoin: {
    gameOver: number; // game over時の1コインあたりのスコア数 (コイン = floor(スコア / scorePerCoin.gameOver))
    gameClear: number; // game clear時の1コインあたりのスコア数 (コイン = floor(スコア / scorePerCoin.gameClear))
  };
}

export type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4';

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
    // 従来のリーダー出現 (5体撃破ごと) に合わせた出現率: 大型ミサイル = 1000/5, ミサイル = 残り
    spawnRates: {
      missile: 800,
      heavyMissile: 200,
      stinger: 0,
      gunship: 0,
    },
    bosses: [
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 90 },
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 90 },
      { type: 'swarmNest', hpMultiplier: 3, appearSeconds: 90 },
    ],
    bossLaserBaseInterval: 2000,
    bossLaserMinInterval: 300,
    scorePerCoin: { gameOver: 20000, gameClear: 10000 },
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
    // 従来のリーダー出現 (3体撃破ごと) に合わせた出現率: 大型ミサイル = 1000/3 ≒ 333, ミサイル = 残り
    spawnRates: {
      missile: 667,
      heavyMissile: 333,
      stinger: 0,
      gunship: 0,
    },
    bosses: [
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'orbitalSniper', hpMultiplier: 4, appearSeconds: 110 },
    ],
    bossLaserBaseInterval: 1500,
    bossLaserMinInterval: 200,
    scorePerCoin: { gameOver: 20000, gameClear: 10000 },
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
    // 仮の出現率 (大型ミサイル / スティンガー / ガンシップ を設定し、ミサイルは残りで補完)
    spawnRates: {
      missile: 770,
      heavyMissile: 100,
      stinger: 100,
      gunship: 30,
    },
    bosses: [
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'orbitalSniper', hpMultiplier: 1, appearSeconds: 110 },
      { type: 'starSaber', hpMultiplier: 1.5, appearSeconds: 110 },
    ],
    bossLaserBaseInterval: 1000,
    bossLaserMinInterval: 100,
    scorePerCoin: { gameOver: 20000, gameClear: 10000 },
  },
  stage4: {
    id: 'stage4',
    name: 'Stage 4',
    enemyBaseHp: 10,
    enemyHpStep: 6,
    enemyHpStepSeconds: 15,
    spawnInterval: 800,
    spawnStepSeconds: 50,
    spawnRateStep: 0.35,
    spawnCount: 6,
    // 出現率は stage3 と同じ
    spawnRates: {
      missile: 770,
      heavyMissile: 100,
      stinger: 100,
      gunship: 30,
    },
    bosses: [
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 60 },
      { type: 'orbitalSniper', hpMultiplier: 2, appearSeconds: 60 },
      { type: 'swarmNest', hpMultiplier: 3, appearSeconds: 60 },
      { type: 'starSaber', hpMultiplier: 2, appearSeconds: 100 },
      { type: 'dreadnought', hpMultiplier: 1, appearSeconds: 30 },
    ],
    bossLaserBaseInterval: 800,
    bossLaserMinInterval: 80,
    scorePerCoin: { gameOver: 20000, gameClear: 10000 },
  },
};

// ステージの表示・選択順
export const STAGE_ORDER: StageId[] = ['stage1', 'stage2', 'stage3', 'stage4'];






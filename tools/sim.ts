// バランスシミュレーションツール
// src/config.ts のステージ設定 (単一情報源) を読み込み、ゲーム進行をシミュレートして結果を出力する。
//
// 使い方:
//   npm run sim          # npx tsx tools/sim.ts
//
// 注: 本シミュレーションはゲームの公式な計算式 (DPS / 敵 HP / 生成レート / ボス laser など) に基づくモデルであり、
// パラメータの影響を確認するための目安。変更後の影響を見る場合は src/config.ts の数値を変更して再実行する。
//
// モデルの前提 (config に含まれない・このファイル冒頭で調整可能):
//   HIT_FRAC                 通常敵接触時の命中確率 (プレイヤーの回避を 50% と仮定)
//   LASER_HIT_FRAC           ボスの laser の命中確率 (90% 回避, 10 回に 1 回命中)
//   MINION_LASER_HIT_FRAC    雑魚敵 (stinger/gunship) の laser の命中確率 (10% 命中)
//   STAR_SABER_LASER_HIT_FRAC スターセイバーの laser の命中確率 (100% 回避で 0%)
//   NO_PEN_GAP               貫通なしのとき、ボスに届く DPS の比率
//   MAX_LIVE_ENEMIES         生息敵数の上限 (雑魚敵 laser の計算で数値を安定させるため)
//   itemPickupMax/Min/LiveCap アイテム回収率: 生息敵数 (密度) に依存 (既定)。敵が少ないときは高、多いときは低
//   itemPickupFrac           指定すると固定回収率に切り替え (密度モデル無効化, 実測値への校正用)
//   DT / MAX_TIME / SEEDS    シミュレーションのステップ・上限・乱数シード

import {
  STAGES,
  DIFFICULTY,
  BOSS,
  BOSS_TYPES,
  HEAVY_MISSILE,
  STINGER,
  GUNSHIP,
  PLAYER,
  BULLET,
  SCORE_PER_HIT,
  SCORE_PER_ITEM,
  type StageId,
  type BossType,
} from '../src/config';
import {
  getAttackPower,
  getAttackInterval,
  getHpGain,
  getSpreadCount,
  rollItemKind,
} from '../src/utils/GameMath';
import type { ItemKind } from '../src/entities/Item';

// ---------- モデル前提 (調整可能) ----------
const HIT_FRAC = 0.5; // 通常敵がプレイヤーに接触したときの命中確率 (50% 回避)
const LASER_HIT_FRAC = 0.1; // ボスの laser の命中確率 (90% 回避, 10 回に 1 回命中)
const MINION_LASER_HIT_FRAC = 0.1; // 雑魚敵 (stinger/gunship) の laser の命中確率 (10% 命中)
const STAR_SABER_LASER_HIT_FRAC = 0; // スターセイバーの laser は命中しない (回避 100%)
const NO_PEN_GAP = 0.15; // 貫通なしのとき、ボスに届く DPS の比率
const MAX_LIVE_ENEMIES = 100; // 生息敵数の上限 (雑魚敵 laser の計算を安定させるため)
const DT = 0.1; // シミュレーションのステップ (秒)
const MAX_TIME = 1500; // シミュレーションの上限時間 (秒)
const SEEDS = [1, 2, 3, 4, 5];

// ---------- シーン (プレイヤーが持つ強化) ----------
export type Purchases = {
  attackPower?: number;
  hp?: number;
  attackInterval?: number;
  speed?: number;
  spread?: number;
  penetrate?: number;
  drone?: number;
  itemRange?: number;
};

// シミュレーションの被ダメージ率などを外部から上書きできるようにするオプション。
// 実測値でキャリブレーションする場合に使う。
export interface SimOptions {
  hitFrac?: number; // 通常敵接触時の命中確率
  laserHitFrac?: number; // ボス laser の命中確率 (dreadnought 以外)
  minionLaserHitFrac?: number; // 雑魚敵 (stinger/gunship) の laser の命中確率
  starSaberLaserHitFrac?: number; // スターセイバーの laser の命中確率
  dreadnoughtLaserHitFrac?: number; // ドレッドノート laser の命中確率 (別扱い)
  noPenGap?: number; // 貫通なしのとき、ボスに届く DPS の比率
  maxLiveEnemies?: number; // 生息敵数の上限
  debug?: boolean; // true なら時間ごとに HP・生息敵数・ボス状態を出力
  // --- アイテム回収率 ---
  // 既定は密度モデル: 生息敵数 (アイテム密度) に依存し、敵が少ないときはほぼ全回収、
  // 敵が多いとアイテムが散らばり拾えなくなる (実測で観察)
  itemPickupMax?: number; // 生息敵数が 0 のときの回収率 (高)
  itemPickupMin?: number; // 生息敵数が itemPickupLiveCap 以上のときの回収率 (低)
  itemPickupLiveCap?: number; // この生息敵数で回収率が itemPickupMin に到達する
  // itemPickupFrac を指定すると密度モデルを無効にし、この固定値を使う (実測値への校正用)
  itemPickupFrac?: number;
}

const SCENARIOS: Record<string, Purchases> = {
  'no upgrades': { attackPower: 0, hp: 0, attackInterval: 0, speed: 0 },
  'basic x1': { attackPower: 1, hp: 1, attackInterval: 1, speed: 1 },
  'basic + penetrate': { attackPower: 3, hp: 1, attackInterval: 1, speed: 1, penetrate: 1 },
  // stage3 クリア判定用 (ユーザーの実際の強化構成)
  'stage3 loadout': {
    attackPower: 10,
    hp: 10,
    attackInterval: 9, // lv10 (レベル = 1 + 購入回数)
    speed: 10,
    spread: 1,
    penetrate: 1,
    drone: 1,
    itemRange: 1,
  },
  // stage4 クリア判定用 (最終ステージの想定強化構成。必要に応じて調整)
  'stage4 loadout': {
    attackPower: 14,
    hp: 14,
    attackInterval: 12, // lv13 (レベル = 1 + 購入回数)
    speed: 10,
    spread: 2,
    penetrate: 1,
    drone: 2,
    itemRange: 1,
  },
};

// ---------- シード付き PRNG (mulberry32) ----------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- プレイヤー状態 ----------
interface PlayerState {
  attack: number; // 攻撃力レベル (アイテムで上昇)
  ai: number; // 攻撃間隔レベル
  speed: number; // 移動速度レベル
  hp: number; // HP
  size: number; // 弾丸サイズ
  maxAi: number;
  maxSpeed: number;
}

// アイテムの効果適用 (MainScene.applyItemEffect と一致)
function applyItem(kind: ItemKind, s: PlayerState, hpGain: number): void {
  if (kind === 'hp') {
    s.hp += hpGain;
  } else if (kind === 'attack') {
    s.attack += 1;
  } else if (kind === 'size') {
    if (s.size < BULLET.maxSize) s.size += 1;
    else s.hp += hpGain;
  } else if (kind === 'attackInterval') {
    if (s.ai < s.maxAi) s.ai += 1;
    else s.hp += hpGain;
  } else if (kind === 'speed') {
    if (s.speed < s.maxSpeed) s.speed += 1;
    else s.hp += hpGain;
  }
}

// ---------- シミュレーション ----------
export interface SimResult {
  cleared: boolean;
  score: number;
  coins: number;
  time: number;
  peakDps: number;
  totalKills: number;
  totalItems: number;
  minHp: number;
  endAttack: number;
  endAi: number;
}

export function simulate(
  stageId: StageId,
  purchases: Purchases,
  seed: number,
  opts: SimOptions = {},
): SimResult {
  const st = STAGES[stageId];
  const rng = mulberry32(seed);
  // モデル前提の値 (オプションで上書き可能)
  const hitFrac = opts.hitFrac ?? HIT_FRAC;
  const laserHitFrac = opts.laserHitFrac ?? LASER_HIT_FRAC;
  const minionLaserHitFrac = opts.minionLaserHitFrac ?? MINION_LASER_HIT_FRAC;
  const starSaberLaserHitFrac = opts.starSaberLaserHitFrac ?? STAR_SABER_LASER_HIT_FRAC;
  const dreadnoughtLaserHitFrac = opts.dreadnoughtLaserHitFrac ?? LASER_HIT_FRAC;
  const noPenGap = opts.noPenGap ?? NO_PEN_GAP;
  const maxLiveEnemies = opts.maxLiveEnemies ?? MAX_LIVE_ENEMIES;
  // アイテム回収率は生息敵数 (アイテム密度) に依存 (実測: 敵が少ないときはほぼ全回収、
  // 敵が多いと散り・拾えない)。生息敵数はループ内で liveCount として計算される。
  const itemPickupMax = opts.itemPickupMax ?? 0.9;
  const itemPickupMin = opts.itemPickupMin ?? 0.2;
  const itemPickupLiveCap = opts.itemPickupLiveCap ?? 50;
  const itemPickupFrac = opts.itemPickupFrac; // 指定すれば固定値で密度モデルを無効化
  const debug = opts.debug ?? false;
  let debugLastT = 0;
  // 生息敵数 (liveCount) にLinearに減少する回収率 (itemPickupFrac 指定時は固定値)
  const getPickupFrac = (liveCount: number): number => {
    if (itemPickupFrac !== undefined) return itemPickupFrac;
    const ratio = Math.min(1, liveCount / itemPickupLiveCap);
    return itemPickupMax - (itemPickupMax - itemPickupMin) * ratio;
  };

  const ap = purchases.attackPower ?? 0;
  const hpPurchases = purchases.hp ?? 0;
  const aiPurchases = purchases.attackInterval ?? 0;
  const speedPurchases = purchases.speed ?? 0;
  const spread = purchases.spread ?? 0;
  const penetrate = purchases.penetrate ?? 0;
  const drone = purchases.drone ?? 0;
  // itemRange は回収率のモデルに組み込んでいないため無効 (実測では取得範囲が広がるだけ)

  // 初期値は MainScene.restart() と一致 (攻撃間隔・速度レベルの初期値 = 1 + 購入回数)。
  // 初期 HP も MainScene と一致 (PLAYER.baseHp + hp 購入回数)
  const s: PlayerState = {
    attack: PLAYER.baseAttack,
    ai: 1 + aiPurchases,
    speed: 1 + speedPurchases,
    hp: PLAYER.baseHp + hpPurchases,
    size: BULLET.baseSize,
    maxAi: PLAYER.maxAttackIntervalLevel + aiPurchases,
    maxSpeed: PLAYER.maxSpeedLevel + speedPurchases,
  };
  const hpGain = getHpGain(hpPurchases);

  let itemAccumulator = 0; // 撃破敵から得られるアイテムの累積量 (1 個ごとに適用)
  let bossIndex = 0; // 次に出るボスのインデックス (st.bosses 配列)
  let bossTimer = st.bosses[0].appearSeconds * 1000; // 次に出るボスまでの時間 (ms)
  let boss:
    | {
        type: BossType;
        hp: number;
        maxHp: number;
        laserTimer: number; // ms
        burstTimer: number; // ms
        halfSpawned: boolean; // dreadnought の HP 半減で spawn を 2 倍したか (一度だけ)
      }
    | null = null;
  // 敵の同時出現数の倍率 (dreadnought が HP 半減時に一度だけ 2 にする)
  let spawnMultiplier = 1;
  let score = 0;
  let t = 0;
  let difficultyTime = 0; // 難易度上昇の経過時間 (秒)。ボス出現中は固定 (MainScene.updateDifficulty と一致)
  let cleared = false;
  let peakDps = 0;
  let totalKills = 0;
  let totalItems = 0;
  let minHp = s.hp;

  while (t < MAX_TIME && !cleared) {
    // 敵 HP と生成レート (難易度上昇)。ボス出現中は固定 (MainScene.updateDifficulty と一致)
    if (boss === null) difficultyTime += DT;
    const hpLevel = Math.floor(difficultyTime / st.enemyHpStepSeconds);
    const sl = Math.floor(difficultyTime / st.spawnStepSeconds);
    const eh = st.enemyBaseHp + st.enemyHpStep * hpLevel;
    const spawnInterval = Math.max(
      DIFFICULTY.minSpawnInterval,
      st.spawnInterval / Math.pow(1 + st.spawnRateStep, sl),
    );
    const spawnRate = (st.spawnCount * spawnMultiplier) / (spawnInterval / 1000);

    // プレイヤー DPS
    const apow = getAttackPower(ap, s.attack);
    const ai = getAttackInterval(s.ai) / 1000;
    const spreadCount = getSpreadCount(spread);
    // ドローンはプレイヤーと同時発射 (同種の弾) なので DPS は (1 + ドローン数) 倍
    const dps = apow * spreadCount * (1 + drone) / ai;
    peakDps = Math.max(peakDps, dps);

    // 出現率 (1000分率) からの各敵種の統計 (HP・スコア・アイテム)
    const rates = st.spawnRates;
    const fMissile = rates.missile / 1000;
    const fHeavy = rates.heavyMissile / 1000;
    const fStinger = rates.stinger / 1000;
    const fGunship = rates.gunship / 1000;
    const hpMissile = eh;
    const hpHeavy = eh * HEAVY_MISSILE.hpMultiplier;
    const hpStinger = eh * STINGER.hpMultiplier;
    const hpGunship = eh * GUNSHIP.hpMultiplier;
    // 加重平均 HP (対処すべき HP の合計)
    const avgHp =
      fMissile * hpMissile + fHeavy * hpHeavy + fStinger * hpStinger + fGunship * hpGunship;
    // スコア基準の加重平均 (スティンガーはミサイルと同スコアなので scoreMultiplier で補償)
    const avgScoreBase =
      fMissile * hpMissile +
      fHeavy * hpHeavy +
      fStinger * hpStinger * STINGER.scoreMultiplier +
      fGunship * hpGunship;
    // 撃破ごとの平均アイテム数
    const avgItemsPerKill =
      fHeavy * HEAVY_MISSILE.itemCount +
      fStinger * STINGER.itemCount +
      fGunship * GUNSHIP.itemCount;

    // 召喚敵 (ボスの召喚を安定レートに近似。数々はボスの HP 減少分に応じて 最小〜最大の間で変動)
    // 注: 召喚敵自身が発射する laser のダメージはシミュレーションに含めていない (将来拡張)。
    // 出現した雑魚敵 (stinger/gunship) の laser は後述の liveCount でモデル化している。
    let summonRate = 0; // 召喚敵/秒
    let summonHp = 0; // 召喚敵 1 体の HP
    let summonScoreBase = 0; // 召喚敵 1体のスコア基準値
    let summonItems = 0; // 召喚敵 1体のアイテム数
    if (boss !== null) {
      const hpRatio = boss.hp / boss.maxHp;
      if (boss.type === 'orbitalSniper') {
        const t = BOSS_TYPES.orbitalSniper;
        const count = Math.round(
          t.stingerSummonMinCount + (t.stingerSummonMaxCount - t.stingerSummonMinCount) * (1 - hpRatio),
        );
        summonRate = count / (t.stingerSummonInterval / 1000);
        summonHp = eh * STINGER.hpMultiplier;
        summonScoreBase = summonHp * STINGER.scoreMultiplier;
        summonItems = STINGER.itemCount;
      } else if (boss.type === 'starSaber') {
        const t = BOSS_TYPES.starSaber;
        const count = Math.round(
          t.gunshipSummonMinCount + (t.gunshipSummonMaxCount - t.gunshipSummonMinCount) * (1 - hpRatio),
        );
        summonRate = count / (t.gunshipSummonInterval / 1000);
        summonHp = eh * GUNSHIP.hpMultiplier;
        summonScoreBase = summonHp;
        summonItems = GUNSHIP.itemCount;
      }
    }

    // 敵の総数 (通常 + 召喚) と加重平均 HP
    const totalRate = spawnRate + summonRate;
    const totalHpLoad = spawnRate * avgHp + summonRate * summonHp;
    const effectiveAvgHp = totalRate > 0 ? totalHpLoad / totalRate : avgHp;

    // ボスへの DPS: 貫通ありは通常敵(召喚含む)処理後の残り、貫通なしは NO_PEN_GAP 倍
    let dpsBoss = 0;
    let dpsRegular: number;
    if (boss !== null) {
      if (penetrate) {
        dpsBoss = Math.max(0, dps - totalRate * effectiveAvgHp);
        dpsRegular = Math.max(0, dps - dpsBoss);
      } else {
        dpsBoss = dps * noPenGap;
        dpsRegular = Math.max(0, dps - dpsBoss);
      }
    } else {
      dpsRegular = dps;
    }

    // 通常敵 (召喚敵含む) の撃破
    const killRate = dpsRegular > 0 ? Math.min(dpsRegular / effectiveAvgHp, totalRate) : 0;
    const kills = killRate * DT;
    const combinedScoreBase =
      totalRate > 0 ? (spawnRate * avgScoreBase + summonRate * summonScoreBase) / totalRate : avgScoreBase;
    const combinedItemsPerKill =
      totalRate > 0 ? (spawnRate * avgItemsPerKill + summonRate * summonItems) / totalRate : avgItemsPerKill;
    score += kills * combinedScoreBase * SCORE_PER_HIT;
    totalKills += kills;

    // 撃破しきれない通常敵 (召喚敵含む) がプレイヤーに接触 (回避分を差し引く)
    // excess は「体/秒」なのでステップ分 (DT) を掛ける
    const excess = Math.max(0, totalRate - killRate);
    s.hp -= excess * hitFrac * effectiveAvgHp * DT;

    // 雑魚敵 (stinger/gunship) が発射する laser のダメージ。
    // 生息敵数は steady state (spawnRate / killRate) で近似し、上限でキャップ。
    // 各種の生息数は出現率の割合で分割する。
    const liveCount = killRate > 0 ? Math.min(totalRate / killRate, maxLiveEnemies) : 0;
    if (liveCount > 0) {
      const liveStinger = liveCount * fStinger;
      const liveGunship = liveCount * fGunship;
      const stingerLaserRate = liveStinger / (STINGER.laserInterval / 1000); // 発射数 / 秒
      const gunshipLaserRate = liveGunship / (GUNSHIP.laserInterval / 1000); // 発射数 / 秒
      const minionLaserDps =
        stingerLaserRate * minionLaserHitFrac * (eh * STINGER.hpMultiplier) +
        gunshipLaserRate * minionLaserHitFrac * (eh * GUNSHIP.hpMultiplier);
      s.hp -= minionLaserDps * DT;
    }

    // 撃破敵からのアイテムドロップ (出現構成比率で加重)
    // 生息敵数 (密度) に基づく回収率で調整 (取りこぼしは得点・効果ともなし)
    itemAccumulator += kills * combinedItemsPerKill * getPickupFrac(liveCount);
    while (itemAccumulator >= 1) {
      itemAccumulator -= 1;
      totalItems += 1;
      score += SCORE_PER_ITEM;
      applyItem(rollItemKind(rng() * 100), s, hpGain);
    }

    // ボス出現 (時間ベース: bossTimer が 0 以下になったとき)
    if (boss === null && bossIndex < st.bosses.length) {
      bossTimer -= DT * 1000;
      if (bossTimer <= 0) {
        const bossConfig = st.bosses[bossIndex];
        const t = BOSS_TYPES[bossConfig.type];
        const hp = eh * t.hpMultiplier * bossConfig.hpMultiplier;
        boss = { type: bossConfig.type, hp, maxHp: hp, laserTimer: 0, burstTimer: 0, halfSpawned: false };
        bossIndex += 1;
        bossTimer = 0;
        spawnMultiplier = 1;
      }
    }

    // ボスとの戦い
    if (boss !== null) {
      boss.hp -= dpsBoss * DT;
      if (boss.type === 'swarmNest') {
        boss.laserTimer += DT * 1000;
        const interval = Math.max(
          st.bossLaserMinInterval,
          st.bossLaserBaseInterval * (boss.hp / boss.maxHp),
        );
        if (boss.laserTimer >= interval) {
          boss.laserTimer = 0;
          s.hp -= laserHitFrac * eh;
        }
      } else if (boss.type === 'orbitalSniper') {
        boss.laserTimer += DT * 1000;
        if (boss.laserTimer >= BOSS_TYPES.orbitalSniper.laserInterval) {
          boss.laserTimer = 0;
          s.hp -= laserHitFrac * eh;
        }
      } else if (boss.type === 'starSaber') {
        const t = BOSS_TYPES.starSaber;
        boss.burstTimer += DT * 1000;
        if (boss.burstTimer < t.laserBurstDuration) {
          boss.laserTimer += DT * 1000;
          if (boss.laserTimer >= t.laserIntervalDuringBurst) {
            boss.laserTimer = 0;
            s.hp -= starSaberLaserHitFrac * eh;
          }
        }
        if (boss.burstTimer >= t.laserBurstInterval) {
          boss.burstTimer = 0;
          boss.laserTimer = 0;
        }
      } else if (boss.type === 'dreadnought') {
        const t = BOSS_TYPES.dreadnought;
        boss.laserTimer += DT * 1000;
        if (boss.laserTimer >= t.laserInterval) {
          boss.laserTimer = 0;
          s.hp -= dreadnoughtLaserHitFrac * eh * t.laserDamageMultiplier;
        }
        // HP 半減時に敵の同時スポーン数を 2 倍 (一度だけ)
        if (!boss.halfSpawned && boss.hp / boss.maxHp <= 0.5) {
          boss.halfSpawned = true;
          spawnMultiplier = 2;
        }
      }
      if (boss.hp <= 0) {
        const bossType = boss.type;
        const bossMaxHp = boss.maxHp;
        boss = null;
        // ボス撃破スコア (HP × scoreMultiplier × SCORE_PER_HIT)
        score += bossMaxHp * BOSS_TYPES[bossType].scoreMultiplier * SCORE_PER_HIT;
        // 次のボス: 出現までの時間を設定値の appearSeconds でリセット
          bossTimer = bossIndex < st.bosses.length ? st.bosses[bossIndex].appearSeconds * 1000 : 0;
          itemAccumulator += BOSS.itemCount * getPickupFrac(liveCount);
          while (itemAccumulator >= 1) {
            itemAccumulator -= 1;
            totalItems += 1;
            score += SCORE_PER_ITEM;
            applyItem(rollItemKind(rng() * 100), s, hpGain);
          }
        if (bossIndex >= st.bosses.length) {
          cleared = true;
          break;
        }
      }
    }

    minHp = Math.min(minHp, s.hp);
    if (debug && (t - debugLastT) >= 5) {
      debugLastT = t;
      console.log(
        `  t=${t.toFixed(1)}s hp=${s.hp.toFixed(0)} (max=${s.hp > 0 ? 'live' : 'dead'}) live=${liveCount.toFixed(1)} boss=${boss ? boss.type : '-'} bossHp=${boss ? (boss.hp / boss.maxHp).toFixed(2) : '-'}`,
      );
    }
    if (s.hp <= 0) break;
    t += DT;
  }

  const coins = Math.floor(score / (cleared ? st.scorePerCoin.gameClear : st.scorePerCoin.gameOver));
  return {
    cleared,
    score: Math.floor(score),
    coins,
    time: Math.round(t * 10) / 10,
    peakDps: Math.round(peakDps * 100) / 100,
    totalKills: Math.floor(totalKills),
    totalItems,
    minHp: Math.round(minHp * 100) / 100,
    endAttack: s.attack,
    endAi: s.ai,
  };
}

// ---------- 出力 ----------
const pad = (v: string, w: number) => v.padEnd(w, ' ');

function runScenario(stage: StageId, label: string, purchases: Purchases): void {
  const results = SEEDS.map((seed) => simulate(stage, purchases, seed));
  const clears = results.filter((r) => r.cleared).length;
  const avgCoins = results.reduce((sum, r) => sum + r.coins, 0) / results.length;
  const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
  const avgDps = results.reduce((sum, r) => sum + r.peakDps, 0) / results.length;
  console.log(
    `${pad(label, 20)} | ${pad(`${clears}/${results.length}`, 6)} | ${pad(avgCoins.toFixed(1), 10)} | ${pad(
      `${avgTime.toFixed(0)}s`,
      8,
    )} | ${avgDps.toFixed(1)}`,
  );
  for (const r of results) {
    console.log(
      `    t=${r.time.toFixed(1).padStart(6)}s clear=${r.cleared ? 'YES' : 'no '} score=${String(r.score).padStart(8)} coins=${String(r.coins).padStart(3)} kills=${String(r.totalKills).padStart(5)} items=${String(r.totalItems).padStart(4)} minHP=${r.minHp.toFixed(2).padStart(6)} endAtk=${r.endAttack} endAI=${r.endAi}`,
    );
  }
}

function main(): void {
  console.log('================ BALANCE SIMULATION ================');
  console.log('ステージ設定は src/config.ts (STAGES) から読み込み');
  console.log('');
  console.log(
    `header: ${pad('Scenario', 20)} | ${pad('Clears', 6)} | ${pad('Avg Coins', 10)} | ${pad(
      'Avg Time',
      8,
    )} | Peak DPS`,
  );
  for (const stageId of Object.keys(STAGES) as StageId[]) {
    console.log(`\n### ${STAGES[stageId].name} (${stageId})`);
    console.log(
      `     ${pad('Scenario', 20)} | ${pad('Clears', 6)} | ${pad('Avg Coins', 10)} | ${pad(
        'Avg Time',
        8,
      )} | Peak DPS`,
    );
    for (const [label, purchases] of Object.entries(SCENARIOS)) {
      runScenario(stageId, label, purchases);
    }
  }
  console.log('\n================ END ================');
}

// 直接実行時のみ main を実行 (ツールから import した場合は実行しない)
if (process.argv[1]?.endsWith('sim.ts')) {
  main();
}

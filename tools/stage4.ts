// stage4 のバランスシミュレーション (予算ベースの全予算 loadout)
// stage4 の enemyHpStep (4/6/8/10) を変え、予算 5000/10000/20000 コインで
// アップグレードを「均等に・全予算使う」形で購入した loadout で
// クリア率 / 獲得コイン / 時間 / minHP を出力する。
//
// 使い方:
//   npx tsx tools/stage4.ts
//
// 「全予算購入」の定義: 8 種のアップグレード (attackPower / hp / attackInterval /
// speed / penetrate / itemRange / spread / drone) を順番に周回し、各周回で
// 「次の購入が買える」種類を 1 回ずつ購入し続ける (ロウンドロビン)。
// 購入回数を各種で均等に保ちながら予算を最大限消費する。
// (maxPurchases を尊重。penetrate は attackPower 購入 >= 3 が前提)

import { STAGES, UPGRADE } from '../src/config';
import { simulate, type Purchases } from './sim';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const HP_STEPS = [4, 6, 8, 10]; // 時間ごとの敵HP上昇率 (4->10 まで 2 刻み)
const BUDGETS = [5000, 10000, 20000];

const UPGRADE_KEYS = [
  'attackPower',
  'hp',
  'attackInterval',
  'speed',
  'penetrate',
  'itemRange',
  'spread',
  'drone',
] as const;

// loadout の購入総コスト (shop と同一の coinCost を逐次加算)
function totalCost(purchases: Purchases): number {
  let total = 0;
  for (const key of UPGRADE_KEYS) {
    const count = purchases[key] ?? 0;
    for (let p = 0; p < count; p++) {
      total += UPGRADE[key].coinCost(p);
    }
  }
  return total;
}

// 全予算購入: ロウンドロビン方式で全予算を消費する。
// 8 種を順番に周回し、各周回で「次の購入が買える」種類を 1 回ずつ購入し続ける。
// これにより購入回数を各種で均等に保ちながら、予算を最大限消費する。
// (penetrate は attackPower 購入 >= 3 が前提、maxPurchases を尊重)
function fullBudgetPurchases(budget: number): { purchases: Purchases; cost: number } {
  const counts = {} as Record<(typeof UPGRADE_KEYS)[number], number>;
  for (const key of UPGRADE_KEYS) counts[key] = 0;
  let total = 0;
  while (true) {
    let boughtAny = false;
    for (const key of UPGRADE_KEYS) {
      const max = UPGRADE[key].maxPurchases;
      if (counts[key] >= max) continue;
      if (key === 'penetrate' && counts.attackPower < 3) continue; // 前提が満たせない場合
      const cost = UPGRADE[key].coinCost(counts[key]);
      if (total + cost <= budget) {
        counts[key] += 1;
        total += cost;
        boughtAny = true;
      }
    }
    if (!boughtAny) break;
  }
  const purchases: Purchases = {};
  for (const key of UPGRADE_KEYS) purchases[key] = counts[key];
  return { purchases, cost: total };
}

const KEY_SHORT: Record<(typeof UPGRADE_KEYS)[number], string> = {
  attackPower: 'ap',
  hp: 'hp',
  attackInterval: 'ai',
  speed: 'spd',
  penetrate: 'pen',
  itemRange: 'ir',
  spread: 'spr',
  drone: 'dr',
};

function describe(purchases: Purchases): string {
  return UPGRADE_KEYS.map((k) => `${KEY_SHORT[k]}${purchases[k] ?? 0}`).join('/');
}

function run(step: number, budget: number): void {
  const { purchases, cost } = fullBudgetPurchases(budget);
  const results = SEEDS.map((seed) => simulate('stage4', purchases, seed));
  const clears = results.filter((r) => r.cleared).length;
  const avgCoins = results.reduce((sum, r) => sum + r.coins, 0) / results.length;
  const avgMinHp = results.reduce((a, b) => a + b.minHp, 0) / results.length;
  const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
  const clearedCoins = results.filter((r) => r.cleared).map((r) => r.coins);
  const avgCoinsOnClear =
    clearedCoins.length > 0 ? clearedCoins.reduce((sum, c) => sum + c, 0) / clearedCoins.length : 0;
  const unspent = budget - cost;
  console.log(
    `${describe(purchases)} | cost ${String(cost).padStart(6)} (未使用 ${String(unspent).padStart(5)}) | clear ${clears}/${results.length} | coins ${avgCoins.toFixed(0).padStart(6)} (clear時 ${avgCoinsOnClear.toFixed(0)}) | time ${avgTime.toFixed(0).padStart(5)}s | minHP ${avgMinHp.toFixed(2).padStart(6)}`,
  );
  for (const r of results) {
    console.log(
      `    t=${r.time.toFixed(1).padStart(6)}s clear=${r.cleared ? 'YES' : 'no '} score=${String(r.score).padStart(8)} coins=${String(r.coins).padStart(4)} kills=${String(r.totalKills).padStart(5)} items=${String(r.totalItems).padStart(4)} minHP=${r.minHp.toFixed(2).padStart(6)} endAtk=${r.endAttack} endAI=${r.endAi}`,
    );
  }
}

function main(): void {
  console.log('================ STAGE4 BUDGET SIMULATION ================');
  console.log('stage4 の設定は src/config.ts (STAGES.stage4) から読み込み (仮決定値)');
  console.log('全予算購入 = 8 種のアップグレードを順番に周回し、予算を最大限消費 (ロウンドロビン)');
  console.log('');
  const originalStep = STAGES.stage4.enemyHpStep;
  try {
    for (const step of HP_STEPS) {
      STAGES.stage4.enemyHpStep = step;
      console.log(`\n### enemyHpStep=${step} (enemyHpStepSeconds=${STAGES.stage4.enemyHpStepSeconds}s) ====`);
      for (const budget of BUDGETS) {
        console.log(`\n--- budget ${budget} ---`);
        run(step, budget);
      }
    }
  } finally {
    STAGES.stage4.enemyHpStep = originalStep;
  }
  console.log('\n================ END ================');
}

// 直接実行時のみ main を実行 (ツールから import した場合は実行しない)
if (process.argv[1]?.endsWith('stage4.ts')) {
  main();
}

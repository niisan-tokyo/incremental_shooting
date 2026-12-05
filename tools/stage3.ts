// stage3 のバランスシミュレーション (予算ベースのloadout)
// stage3開始時点のコイン予算で買えるloadoutで stage3 をシミュレートし、
// 予測獲得コイン数 / クリア率 / 時間 / minHP を出力する。
//
// 使い方:
//   npx tsx tools/stage3.ts
//
// loadout は「stage3 の想定 build (貫通弾・同時発射 + 攻撃力上昇)」に基づく。
// ドローンは価格が 5000 なので、ドローン購入まで届く (budget6000) 別シナリオを併記。
// 各 loadout の購入総コストは shop と同一の coinCost で算出し、予算超過を確認する。

import { UPGRADE } from '../src/config';
import { simulate, type Purchases } from './sim';

const SEEDS = [1, 2, 3, 4, 5];

// loadout の購入総コスト (shop と同一の coinCost を逐次加算)
function totalCost(purchases: Purchases): number {
  let total = 0;
  for (const key of [
    'attackPower',
    'hp',
    'attackInterval',
    'speed',
    'penetrate',
    'itemRange',
    'spread',
    'drone',
  ] as const) {
    const count = purchases[key] ?? 0;
    for (let p = 0; p < count; p++) {
      total += UPGRADE[key].coinCost(p);
    }
  }
  return total;
}

// シナリオ (budget は予算超過の確認用。 Infinity の場合は予算チェックなし)
const scenarios: { label: string; budget: number; purchases: Purchases }[] = [
  // 総獲得コイン数 300 程度: 同時発射 (500) / ドローン (5000) は買えない
  {
    label: 'budget300 (no spread)',
    budget: 300,
    purchases: { attackPower: 7, hp: 4, attackInterval: 3, speed: 2, penetrate: 1 },
  },
  // 総獲得コイン数 1000 程度: 同時発射 + 貫通 + 攻撃力上昇 (ドローンは買えない)
  {
    label: 'budget1000 (spread+pen)',
    budget: 1000,
    purchases: {
      attackPower: 7,
      hp: 5,
      attackInterval: 5,
      speed: 2,
      spread: 1,
      penetrate: 1,
      itemRange: 1,
    },
  },
  // 1000 build + ドローン 1 (5000): ドローン購入まで届いた想定
  {
    label: 'budget6000 (+drone1)',
    budget: 6000,
    purchases: {
      attackPower: 7,
      hp: 5,
      attackInterval: 5,
      speed: 2,
      spread: 1,
      penetrate: 1,
      itemRange: 1,
      drone: 1,
    },
  },
  // 参考: 同時発射・貫通ありだが攻撃力が弱い (後半に物量をさばききれないことを確認)
  {
    label: 'weak attack (sp1)',
    budget: Infinity,
    purchases: { attackPower: 3, hp: 4, attackInterval: 3, speed: 2, spread: 1, penetrate: 1 },
  },
  // 参考: 同時発射・貫通あり・攻撃力強い
  {
    label: 'strong attack (sp1)',
    budget: Infinity,
    purchases: { attackPower: 10, hp: 8, attackInterval: 8, speed: 3, spread: 1, penetrate: 1 },
  },
  // ドローンなし・各アップグレード9回購入 (同時発射あり): ドローン代替としてクリアできるか確認
  {
    label: 'high level no drone',
    budget: Infinity,
    purchases: {
      attackPower: 9,
      hp: 9,
      attackInterval: 9,
      speed: 9,
      spread: 1,
      penetrate: 1,
      itemRange: 1,
    },
  },
  // 実プレイで試した構成: ドローンなし・各10回 (速度のみ4)・上限は最大 (物量に押し切られた構成)
  {
    label: 'player build (10e, spd4, no drone)',
    budget: Infinity,
    purchases: {
      attackPower: 10,
      hp: 10,
      attackInterval: 10,
      speed: 4,
      spread: 2,
      penetrate: 1,
      itemRange: 5,
    },
  },
  // 実プレイでクリアした構成 (ユーザー報告): 攻撃/HP 11回, 攻撃間隔 10回, 速度 5回, 貫通・同時発射あり
  {
    label: 'user build (atk11 hp11 int10 spd5)',
    budget: Infinity,
    purchases: {
      attackPower: 11,
      hp: 11,
      attackInterval: 10,
      speed: 5,
      spread: 2,
      penetrate: 1,
      itemRange: 5,
    },
  },
];

function run(sc: { label: string; budget: number; purchases: Purchases }): void {
  const cost = totalCost(sc.purchases);
  const results = SEEDS.map((seed) => simulate('stage3', sc.purchases, seed));
  const clears = results.filter((r) => r.cleared).length;
  const avgCoins = results.reduce((sum, r) => sum + r.coins, 0) / results.length;
  const avgMinHp = results.reduce((a, b) => a + b.minHp, 0) / results.length;
  const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
  const budgetNote = Number.isFinite(sc.budget) ? (cost > sc.budget ? ' [OVER BUDGET]' : '') : '';
  console.log(
    `${sc.label.padEnd(20)} | cost ${String(cost).padStart(7)} | clear ${clears}/${results.length} | coins ${avgCoins.toFixed(0).padStart(6)} | time ${avgTime.toFixed(0).padStart(5)}s | minHP ${avgMinHp.toFixed(2).padStart(6)}${budgetNote}`,
  );
  for (const r of results) {
    console.log(
      `    t=${r.time.toFixed(1).padStart(6)}s clear=${r.cleared ? 'YES' : 'no '} score=${String(r.score).padStart(8)} coins=${String(r.coins).padStart(3)} kills=${String(r.totalKills).padStart(5)} items=${String(r.totalItems).padStart(4)} minHP=${r.minHp.toFixed(2).padStart(6)} endAtk=${r.endAttack} endAi=${r.endAi}`,
    );
  }
}

function main(): void {
  console.log('================ STAGE3 BUDGET SIMULATION ================');
  console.log('stage3 の設定は src/config.ts (STAGES.stage3) から読み込み');
  console.log('');
  console.log(
    `header: ${'Label'.padEnd(20)} | ${'Cost'.padEnd(7)} | ${'Clears'.padEnd(6)} | ${'Avg Coins'.padEnd(10)} | ${'Avg Time'.padEnd(8)} | MinHP`,
  );
  for (const sc of scenarios) {
    console.log('');
    run(sc);
  }
  console.log('');
  console.log('================ END ================');
}

// 直接実行時のみ main を実行 (ツールから import した場合は実行しない)
if (process.argv[1]?.endsWith('stage3.ts')) {
  main();
}

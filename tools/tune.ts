import { STAGES, type StageConfig } from '../src/config';
import { simulate, type Purchases } from './sim';

const SEEDS = [1, 2, 3, 4, 5];

// ドローン数 × lv の組み合わせ
const loadouts: Record<string, Purchases> = {
  'intended (d1,lv10)': { attackPower: 10, hp: 10, attackInterval: 9, speed: 10, spread: 1, penetrate: 1, drone: 1, itemRange: 1 },
  'drone0 (d0,lv10)': { attackPower: 10, hp: 10, attackInterval: 9, speed: 10, spread: 1, penetrate: 1, drone: 0, itemRange: 1 },
  'lv5 (d1,lv5)': { attackPower: 5, hp: 5, attackInterval: 4, speed: 5, spread: 1, penetrate: 1, drone: 1, itemRange: 1 },
  'drone2 (d2,lv10)': { attackPower: 10, hp: 10, attackInterval: 9, speed: 10, spread: 1, penetrate: 1, drone: 2, itemRange: 1 },
};

function run(step: number, label: string, lo: Purchases): void {
  const st = STAGES.stage3;
  Object.assign(st, {
    enemyBaseHp: 3,
    enemyHpStep: step,
    enemyHpStepSeconds: 75,
    spawnInterval: 700,
    spawnStepSeconds: 50,
    spawnRateStep: 0.3,
    spawnCount: 4,
    spawnRates: {
      missile: 770,
      heavyMissile: 100,
      stinger: 100,
      gunship: 30,
    },
    bosses: [
      { type: 'swarmNest', hpMultiplier: 1, appearSeconds: 150 },
      { type: 'orbitalSniper', hpMultiplier: 1, appearSeconds: 150 },
      { type: 'starSaber', hpMultiplier: 1.5, appearSeconds: 150 },
    ],
    bossLaserBaseInterval: 1200,
    bossLaserMinInterval: 150,
  });
  const results = SEEDS.map((seed) => simulate('stage3', lo, seed));
  const clears = results.filter((r) => r.cleared).length;
  const avgCoins = results.reduce((sum, r) => sum + r.coins, 0) / results.length;
  const avgMinHp = results.reduce((a, b) => a + b.minHp, 0) / results.length;
  const avgTime = results.reduce((sum, r) => sum + r.time, 0) / results.length;
  console.log(
    `${label.padEnd(20)} | clear ${clears}/5 | coins ${avgCoins.toFixed(0).padStart(6)} | time ${avgTime.toFixed(0).padStart(5)}s | minHP ${avgMinHp.toFixed(2).padStart(6)}`,
  );
}

for (const step of [12, 16, 20, 24, 28]) {
    console.log(`\n=== enemyHpStep=${step} (sc4, stage3 spawn rates) ===`);
  for (const [name, lo] of Object.entries(loadouts)) {
    run(step, name, lo);
  }
}

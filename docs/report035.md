# Report 035: ボスの撃破スコア補正とステージ別コイン換算率の可変化

- 日付: 2026-12-06
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report034.md (アイテムドロップ率とドレッドノートレーザーのバランス調整)

## 目的

ユーザー依頼のバランス調整の土台作り:

1. **ボスの撃破スコア補正**: ボス撃破時のスコアを通常敵 (HP × 100) と異なる倍率にする。
   - スウォームネスト: HP × 200 (scoreMultiplier 2)
   - オービタルスナイパー: HP × 400 (scoreMultiplier 4)
   - スターセイバー: HP × 300 (scoreMultiplier 3)
   - ドレッドノート: HP × 500 (scoreMultiplier 5)
2. **ステージごとのコイン換算率の可変化**: 1コインあたりの必要スコア数 (`scorePerCoin`) を `COIN` 定数から `STAGES[stage].scorePerCoin` に移動し、ステージごとに個別に制御できるようにする。

## 変更点 (spec 対比)

### ボスのスコア係数 (spec §5)

| ボス | 変更前 | 変更後 |
|---|---|---|
| swarmNest | HP × 100 | HP × 200 |
| orbitalSniper | HP × 100 | HP × 400 |
| starSaber | HP × 100 | HP × 300 |
| dreadnought | HP × 100 | HP × 500 |

### コイン換算率 (spec §8)

| | 変更前 | 変更後 |
|---|---|---|
| game over | `floor(score / COIN.gameOverDivisor)` (20000) | `floor(score / stage.scorePerCoin.gameOver)` (全ステージ 20000) |
| game clear | `floor(score / COIN.gameClearDivisor)` (10000) | `floor(score / stage.scorePerCoin.gameClear)` (全ステージ 10000) |

現行値は維持しつつ、ステージごとに調整可能に。

## ファイル構成 (変更)

```
src/
├── config.ts                # 変更: BossTypeConfig.scoreMultiplier (2/4/3/5) / StageConfig.scorePerCoin / COIN の定数削除
├── entities/
│   └── Boss.ts              # 変更: Enemy に scoreMultiplier を渡す
└── scenes/
    └── MainScene.ts         # 変更: earnCoins がステージの scorePerCoin を使用
tools/
└── sim.ts                   # 変更: ボス撃破スコアをモデル化 / ステージの scorePerCoin を使用
test/unit/
├── config.test.ts           # 変更: scorePerCoin / scoreMultiplier の不変条件テスト追加
└── Boss.test.ts             # 変更: scoreMultiplier の取得テスト追加
docs/
├── spec.md                  # 変更: ボススコア係数 / ステージ別コイン換算率 を反映
└── report035.md             # 新規: 本レポート
```

## 主な技術判断

- **scoreMultiplier を BossTypeConfig の共通インターフェースに追加**: 全ボスが持つ値であり、通常敵の `Enemy.scoreMultiplier` 機構 (スコア = maxHp × scoreMultiplier × SCORE_PER_HIT) に沿用。`Boss` のコンスクターが `BOSS_TYPES[type].scoreMultiplier` を `Enemy` の options として渡すことで、MainScene は変更不需要。
- **scorePerCoin をステージ設定に移動**: `COIN` から `gameOverDivisor` / `gameClearDivisor` を削除し、`STAGES[stage].scorePerCoin` に集約。将来「stage4 だけ 1 コインのスコアを下げたい」等のチューニングは config 1 行で可能。
- **シミュレーションの修正**: `tools/sim.ts` はボス撃破スコアをモデル化しておらず (report034 の推計に反映漏れがあった)、今回の変更で `boss.maxHp × scoreMultiplier × SCORE_PER_HIT` を加算し、コイン換算も `stage.scorePerCoin` に変更。

## 検証

- `tsc --noEmit`: 型チェック成功。
- `npm run test` (Vitest): 125 passed / 2 failed。失敗する 2 件 (`stage4 の設定値 (生値)`, `stage4 は stage3 より難易度が高い`) はこの変更と無関係な既存失敗 (クリーンな HEAD でも同じく失敗) です。追加した 3 件 (scorePerCoin / scoreMultiplier / Boss.scoreMultiplier) はすべて成功。
- `npm run build`: 成功。
- `npm run test:e2e`: 68 passed, 0 failed。
- `npm run sim`: ボスコイン反映後、各ステージのコインが上昇 (詳細は下記)。

## 補足: ボスコイン反映前後のコイン (npm run sim 実測値、stage3 loadout 基準)

シミュレーション (tools/sim.ts) を実行し、ボススコア係数を `1` (変更前) と `2/4/3/5` (変更後) の両方で各ステージのコイン平均を計測しました。

| ステージ | 変更前 (x1) | 変更後 | 増分 |
|---|---|---|---|
| stage1 | ~30 | ~42 | +12 |
| stage2 | ~227 | ~282 | +55 |
| stage3 | ~2,176 | ~2,847 | +671 |
| stage4 | ~8,321 | ~12,879 | +4,558 |

- stage4 は +4,558 コインが最大。ドレッドノートの HP×500 とオービタルスナイパーの HP×400 が主な寄与。
- 両 loadout (stage3 / stage4) とも全ステージクリア可能。
- 今後のチューニングには `STAGES[stage].scorePerCoin` と `BOSS_TYPES[...].scoreMultiplier` の 2 つのノブがある。

## 追加: stage2 オービタルスナイパーの HP 補正を 2 → 4 に上げる

- 理由: stage2 で貫通 (penetrate) を持ってるとオービタルスナイパーがすぐに撃破されてしまう。
- 変更: `STAGES.stage2.bosses` の orbitalSniper `hpMultiplier` を 2 → 4 に変更。
- 反映: `docs/spec.md` (stage2 行) と `test/unit/config.test.ts` (stage2 ボス順リスト) も更新済み。

## 今後の拡張候補 (参考)

- `scorePerCoin` を段階的に変えて、コイン収入の目標値 (例: stage1=50 / stage2=300 / stage3=3000 / stage4=10000) に収束するシミュレーション。
- 自機の強さ (購入回数) をCoins 獲得量に逆算し、アップグレードコストと整合させる自動チューニングのツール化。

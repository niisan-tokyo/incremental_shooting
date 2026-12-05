# Report 028: ボスを 3 種に分割 (スウォームネスト / オービタルスナイパー / スターセイバー) & ステージごとのボス順序リスト & 時間ベースの出現

- 日付: 2026-12-05
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report027.md (敵の種別を 4 種に / 出現率化 / スティンガー・ガンシップのレーザー発射)

## 目的

- **単一のボスを 3 種に分割**し、各ステージで出現するボスの**順序リスト** (種別・HP補正倍率・出現タイミング) を指定可能にする:
  - **スウォームネスト** (既存ボス): 画面上半分ランダム移動、基本 HP 倍率 100、両端から弾を発射し HP 低下とともに間隔が短縮 (ステージの `bossLaserBaseInterval` / `bossLaserMinInterval` を維持)
  - **オービタルスナイパー**: 既存ボスの幅の 1/2 の細長い形状。上辺半分のランダム移動。HP 倍率 75。先端 1 か所から通常ボスの 1.5 倍速の弾を**一定間隔**で射撃。10 秒ごとにスティンガーを召喚 (HP 減少に応じて 1〜8 体)
  - **スターセイバー**: 既存ボスの幅の 2 倍の横長の形状。画面上半分の中央に**固定**。HP 倍率 250。一定間隔で両端から直下へ 2 秒ほど隙間なく連射 (バースト)。15 秒ごとに画面左右の端からガンシップを召喚 (HP 減少に応じて 1〜4 体)
- **ボスの出現トリガーを撃破数ベースから時間ベースへ変更** (前回の `killCountSinceBoss` / `requiredKills` / `bossIntervalSeconds` を廃止)。各ボスの `appearSeconds` が到来したときに出る。
- **ゲームクリア**は、そのステージのボス順序リストの**最後のボスを撃破したとき**。
- ボスの HP は `enemyHp × BOSS_TYPES[type].hpMultiplier × bossConfig.hpMultiplier` で計算。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ボスの種別定数 | `config.ts`: `BossType` type (`'swarmNest'` / `'orbitalSniper'` / `'starSaber'`) を新設。`BOSS_TYPES` (各種の `hpMultiplier` / `sizeMultiplier` / `scaleX` / `scaleY`、種別固有の laser・召喚パラメータ) を新設。共通の `BOSS` 定数は `sizeMultiplier` / `hpMultiplier` / `finalHpMultiplier` / `laserBaseInterval` / `laserMinInterval` を削除 (種別固有へ移動) |
| 2 | ステージごとのボス順序リスト | `config.ts`: `StageConfig` に `bosses: BossConfig[]` を追加 (`bossIntervalSeconds` / `bossHpMultiplier` を削除)。`BossConfig` = `{ type, hpMultiplier, appearSeconds }`。stage1 / stage2 / stage3 の順序リストを設定 |
| 3 | FINAL_BOSS_NUMBER の廃止 | `config.ts`: `FINAL_BOSS_NUMBER` を削除。クリア判定は `bossIndex >= stage.bosses.length` に変更 |
| 4 | Boss の種別化 | `Boss.ts`: コンストラクタに `type: BossType` を追加。`BOSS_TYPES[type]` の幾何量 (`sizeMultiplier` / `scaleX` / `scaleY`) を使用。`move()` で `starSaber` は固定 (移動しない)。`laserTimer` / `summonTimer` / `burstTimer` をフィールド化 |
| 5 | 時間ベースの出現 | `MainScene.ts`: `bossIndex` / `bossTimer` を新設 (`killCountSinceBoss` / `bossCount` / `requiredKills` / `computeRequiredKills` を削除)。`updateBossSpawn(delta)` で `bossTimer` をカウントダウンし 0 になったら `spawnBoss()`。`restart()` / `onBossDefeated()` で `bossTimer` を `appearSeconds * 1000` にリセット |
| 6 | ボスの出現処理 | `MainScene.ts`: `spawnBoss()` を更新。`bosses[bossIndex]` を取り、`enemyHp × t.hpMultiplier × bossConfig.hpMultiplier` で HP を計算。`starSaber` は中央固定、それ以外はランダム位置から出現 |
| 7 | 種別ごとのレーザー発射 | `MainScene.ts`: `updateBoss()` を `boss.type` で分岐。`fireSwarmNestLaser` (両端、HP 比例間隔) / `fireOrbitalSniperLaser` (先端 1.5 倍速、一定間隔) / `fireStarSaberLaser` (両端直下、バースト)。新メソッド `spawnLaserDown()` |
| 8 | 召喚 (スティンガー / ガンシップ) | `MainScene.ts`: `getSummonCount()` (HP 減少に応じて min〜max) / `spawnSummonedGunship()` (左右端のみ)。オービタルスナイパー → `spawnStinger()`、スターセイバー → `spawnSummonedGunship()` |
| 9 | ボス撃破処理 | `MainScene.ts`: `onBossDefeated()` を更新。`bossIndex >= bosses.length` ならクリア (`endGameClear()`)、なければ次ボスの `bossTimer` をリセット。`onEnemyDefeated()` から `killCountSinceBoss` 増分を削除 |
| 10 | シミュレーションの更新 | `tools/sim.ts`: `FINAL_BOSS_NUMBER` / `bossHpMultiplier` / `bossIntervalSeconds` を削除。時間ベースの出現 (`bossTimer`)、種別別の HP / レーザー (swarmNest: HP 比例 / orbitalSniper: 一定 / starSaber: バースト)、召喚敵の安定レート近似 (summonRate / summonHp) をモデル化 |
| 11 | チューニングツールの更新 | `tools/tune.ts`: `bossIntervalSeconds` / `bossHpMultiplier` を `bosses` 配列 (appearSeconds=150) に更新 |
| 12 | ユニットテスト | `config.test.ts`: `bossIntervalSeconds` / `bossHpMultiplier` のアサーションを削除し、`bosses` 順序リスト (順序・出現タイミング・HP補正) のアサーションを新規追加 |
| 13 | E2E テスト | `test/e2e/main.test.ts`: `getRequiredBossKills` を削除。「ボス出現は時間ベースで、bossTimer が 0 になったときに発生」を新規追加。「Boss incoming!」テストを時間ベース (`bossTimer`) に書き換え |

## ファイル構成 (変更)

```
src/
├── config.ts              # 変更: BossType / BOSS_TYPES / BossConfig 新設 / StageConfig.bosses 追加 (bossIntervalSeconds・bossHpMultiplier・FINAL_BOSS_NUMBER を削除) / stage1-3 の bosses
├── entities/
│   └── Boss.ts            # 変更: type 引数 / BOSS_TYPES[type] の幾何量 / starSaber の固定移動 / laserTimer・summonTimer・burstTimer フィールド
└── scenes/
    └── MainScene.ts       # 変更: bossIndex・bossTimer / spawnBoss / updateBoss (種別分岐) / fire* / spawnLaserDown / getSummonCount / spawnSummonedGunship / onBossDefeated / restart / killCountSinceBoss 削除
tools/
├── sim.ts                 # 変更: 時間ベースの出現 / 種別別 HP・レーザー / 召喚敵の安定レート近似
└── tune.ts                # 変更: bossIntervalSeconds・bossHpMultiplier → bosses
test/
├── unit/
│   └── config.test.ts     # 変更: bossIntervalSeconds・bossHpMultiplier テスト削除 / bosses 順序リストテスト追加
└── e2e/
    └── main.test.ts       # 変更: getRequiredBossKills 削除 / ボス出現テストを時間ベースに書き換え
```

## 主な技術判断

- **時間ベースの出現 (ユーザー確認済み)**: 従来の「撃破数 × 生成レート」ベースでは、生成レートが難易度上昇で変化するためボスの出現タイミングが不安定だった。各ボスの `appearSeconds` を明示することで、出現タイミングを deterministically 管理できる。クリア判定も「最後のボス撃破」に単純化できた。
- **BOSS_TYPES は discriminant union (種別の具体的な型)**: `Record<BossType, BossTypeConfig>` に `BossTypeConfig` を持つ各種のフィールドを `?` (optional) にすると、種別固有のパラメータが `number | undefined` になり、比較・算術で TS エラーとなる。そのため `SwarmNestConfig` / `OrbitalSniperConfig` / `StarSaberConfig` を個別の interface に分離し、`BOSS_TYPES` は各キーが具体的な型を持つ形で宣言した。これにより `BOSS_TYPES.orbitalSniper.laserInterval` は必ず `number` になり、`BOSS_TYPES[type]` では共通フィールド (`hpMultiplier` / `sizeMultiplier` / `scaleX` / `scaleY`) のみアクセスできる。
- **starSaber の固定位置**: 画面上半分の中央 (`GAME_WIDTH / 2`, `GAME_HEIGHT / 4`) に固定。`Boss.move()` で `starSaber` は早期 return して移動しない。出現位置も `spawnBoss()` で中央に設定。
- **オービタルスナイパーの発射点**: 先端 1 か所 (下端: `boss.x, boss.y + boss.radius`) からプレイヤー方向へ 1.5 倍速 (`BOSS.laserSpeed * laserSpeedMultiplier`) で射撃。
- **スターセイバーのバースト**: `laserBurstInterval` (10s) ごとにサイクルし、そのうち `laserBurstDuration` (2s) だけ `laserIntervalDuringBurst` (100ms) 間隔で直下へ連射。バースト外は発射しない。
- **召喚数の HP 依存**: `min + (max - min) * (1 - hpRatio)`。ボス HP が残っているほど少ない (min)、HP が減るほど多い (max)。
- **ガンシップ召喚は左右端のみ**: `spawnSummonedGunship()` は上端を使わず、画面左右の端 (反対側へ直線移動) から出現。既存の `spawnGunship()` (上端・左右端の 3 択) と区別する。
- **シミュレーションの召喚敵は安定レート近似**: 召喚は周期ごとのバーストなので、シミュレーションでは「平均召喚数 / 召喚間隔」で安定した追加生成レートに近似し、通常敵の pool に重ね合わせ (`totalRate` / `effectiveAvgHp` で加重)。なお召喚敵自身が発射するレーザーのダメージは未モデル化 (将来拡張)。
- **「Boss incoming!」表示タイミング**: 従来の `killCountSinceBoss >= requiredKills * 0.9` (出現まで 90% 近づいたとき) と等価に、時間ベースでは「残り時間が 10% 以下」 (`bossTimer <= appearSeconds * 1000 * (1 - bossIncomingRatio)`) で表示する。
- **bossLaserBaseInterval / bossLaserMinInterval を維持**: 種別固有のレーザー間隔と異なるが、スウォームネスト (既存ボス) は引き続きステージ設定のこれらを使うため、`StageConfig` に保持。

## ボスの順序リスト (ステージ設定)

| ステージ | 出現順 (種別 / HP補正 / appearSeconds) |
|---|---|
| stage1 | スウォームネスト ×3 (最後の 1 体だけ HP ×3) — 90s |
| stage2 | スウォームネスト ×2 + オービタルスナイパー ×1 (スナイパー HP ×2) — 110s |
| stage3 | スウォームネスト → オービタルスナイパー → スターセイバー (セイバー HP ×1.5) — 110s |

## ボスの種別の設定 (BOSS_TYPES)

| 種別 | HP 倍率 | サイズ倍率 | scaleX | scaleY | レーザー | 召喚 |
|---|---|---|---|---|---|---|
| スウォームネスト | 100 | 5 | 1 | 1 | 両端、HP 比例間隔 (stage の base/min) | なし |
| オービタルスナイパー | 75 | 5 | 0.5 | 1 | 先端 1.5 倍速、一定 1000ms | スティンガー 10s (1〜8) |
| スターセイバー | 250 | 5 | 2 | 1 | 両端直下、バースト (10s / 2s / 100ms) | ガンシップ 15s (1〜4) |

## 検証

- `tsc --noEmit` で型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **6 ファイル / 88 テストすべて成功** (duration ~1s)
  - `config.test.ts`: `bosses` 順序リスト (stage1 / stage2 / stage3 の順序・出現タイミング・HP補正) すべて成功
- `npm run test:e2e`: **63 テストすべて成功**
  - 新規: 「ボス出現は時間ベースで、bossTimer が 0 になったときに発生」
  - 書き換え: 「ボス出現直前に『Boss incoming!』を予告表示し、ボス出現時に隠す」(時間ベース化)
- `npm run build`: 成功
- `npm run sim`: 実行可能。stage3 loadout は **5/5 クリア** (平均時間 ~334s)。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)

# シミュレーション
npm run sim        # tsx tools/sim.ts — 全ステージのシミュレーション
tsx tools/stage3.ts  # stage3 の予算ベース loadout シミュレーション
tsx tools/tune.ts    # stage3 の enemyHpStep 掃群 (loadout 別)
```

## 今後の拡張候補 (参考)

- **シミュレーションのレーザーダメージ反映**: 現状 `tools/sim.ts` は召喚敵の HP / スコア / アイテムは安定レートで反映するが、スティンガー・ガンシップ・各ボスが発射するレーザーのダメージをそのまま反映するのではなく、`LASER_HIT_FRAC` による近似 (90% 回避) としている。さらに精緻化 (特に召喚敵のレーザー) するには、生きている敵の数や位置のモデルが必要。
- **ボス種別の出現順序・HP のチューニング**: 現在の順序リストはユーザー指定の値だが、`tools/tune.ts` で `bosses` を掃群し、希望のクリア率に合わせる。
- **スターセイバーの固定位置の自由度**: 現在画面中央に固定だが、出現位置の揺らぎや移動を将来的に追加してもよい。

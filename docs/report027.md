# Report 027: 敵の種別を 4 種に (ミサイル / 大型ミサイル / スティンガー / ガンシップ) & 出現率化 / スティンガー・ガンシップのレーザー発射

- 日付: 2026-12-05
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report026.md (Shop調整 / stage3 シミュレーションツール / ボス出現タイミング修正 / stage2・stage3 パラメータ調整)

## 目的

- **敵の種別を 4 種に統括**し、従来の「リーダー」(一定撃破数ごとに出る大型敵) を廃止:
  - **ミサイル** (既存の通常敵)
  - **大型ミサイル** (旧リーダー): 通常敵の 2 倍 HP、撃破時にアイテム 1 個
  - **スティンガー**: 通常敵の 3 倍速度、HP は半分、スコアは通常敵と同じ、アイテム 1 個。さらに**ボスと同じレーザーを 500ms 間隔で発射**
  - **ガンシップ**: 上端・左右端(画面上半分)から出現し、反対側の端まで直線移動して消滅。通常敵の半分速度、大型ミサイルの形を進行方向に 2 倍に伸ばした形状、HP は 5 倍、アイテム 2 個。さらに**ボスと同じレーザーを 250ms 間隔で発射**
- **出現率は各ステージで 1000 分率** (合計 1000) で管理し、ミサイル以外の敵が当たらない場合はミサイルに置換。
- **スコア計算式**を `enemy.maxHp * enemy.scoreMultiplier * SCORE_PER_HIT` に統一。
- スティンガー・ガンシップの出現率 (stage3) は**仮値** (大型ミサイル 100 / スティンガー 100 / ガンシップ 30) で、将来のチューニング前提。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 敵定数の新設 | `config.ts`: `HEAVY_MISSILE` / `STINGER` / `GUNSHIP` を新設 (サイズ・色・HP 倍率・スコア係数・アイテム数・レーザー間隔)。`LEADER` / `KILL_TO_LEADER` を削除 |
| 2 | 出現率の管理 | `config.ts`: `StageConfig` に `spawnRates: { missile, heavyMissile, stinger, gunship }` (1000 分率) を追加、`killToLeader` を削除。`EnemyType` 型を新設 |
| 3 | ステージごとの出現率 | stage1: `{missile:800, heavyMissile:200, stinger:0, gunship:0}` / stage2: `{missile:667, heavyMissile:333, stinger:0, gunship:0}` / stage3: `{missile:770, heavyMissile:100, stinger:100, gunship:30}` (stage1/2 は従来のリーダー出現 (5体 / 3体ごと) に合わせる) |
| 4 | Enemy の汎化 | `Enemy.ts`: コンストラクタを「描画 shape 引数 + options オブジェクト (`speed` / `minDownSpeed` / `scoreMultiplier` / `itemCount` / `laserInterval`)」に refactor。`speed` / `minDownSpeed` / `scoreMultiplier` / `itemCount` / `laserTimer` / `laserInterval` フィールドを追加。`enemyRadius(size, scaleX, scaleY)` ヘルパーを public 化 (当たり判定半径と描画を一致) |
| 5 | 大型ミサイル (旧リーダー) | `src/entities/Leader.ts` → `HeavyMissile.ts` を改名 (git mv)。sizeMultiplier=1.5 / hpMultiplier=2 / itemCount=1 |
| 6 | スティンガー | `src/entities/Stinger.ts` (新規): speed ×3 / hp ×0.5 / scoreMultiplier=2 / itemCount=1 / laserInterval=500。プレイヤーを追う (Enemy.move を継承) |
| 7 | ガンシップ | `src/entities/Gunship.ts` (新規): 直線移動 (vx/vy) / 進行方向軸に 2 倍に伸ばす / speed ×0.5 / hp ×5 / itemCount=2 / laserInterval=250。反対側の端に達すると消滅 |
| 8 | 出現ロジック | `MainScene.ts`: `rollEnemyType()` (1000 分率ロール、ミサイルにフォールバック) + `spawnMissile` / `spawnHeavyMissile` / `spawnStinger` / `spawnGunship` を新設。従来の `spawnLeader` を削除 |
| 9 | 撃破処理 | `MainScene.ts`: `onEnemyDefeated()` をスコア係数・アイテム数ベースに更新 (`enemy.maxHp * enemy.scoreMultiplier * SCORE_PER_HIT`、`itemCount` 個ドロップ)。リーダー専用処理を削除 |
| 10 | 消滅判定 | `MainScene.ts`: `updateEnemies()` で**どの辺でも完全に抜けた場合に消滅** (従来の下辺のみから拡張) |
| 11 | レーザー発射 (スティンガー / ガンシップ) | `MainScene.ts`: `updateEnemies()` で各敵の `laserTimer` を蓄算し、`laserInterval` 到達時に既存の `spawnLaser()` を呼ぶ (ボスと同じレーザー弾: `BOSS.laserSpeed`、_damage = 現在の `enemyHp`)。スティンガー 500ms / ガンシップ 250ms |
| 12 | killCountSinceBoss の定義変更 | `MainScene.ts`: ボス出現トリガーの `killCountSinceBoss` を**通常敵 (ボス以外) の撃破回数**に拡張 (以前はミサイルのみ)。`requiredKills` が総生成レートに比例するため、全通常敵で溜めることでボスの出現間隔を安定させる |
| 13 | シミュレーションの更新 | `tools/sim.ts`: `killToLeader` を削除し `spawnRates` ベースの加重平均 (avgHp / avgScoreBase / avgItemsPerKill) で HP / スコア / アイテムをモデル化。ボスレーザーの DPS 分配にも avgHp を使用 |
| 14 | チューニングツールの更新 | `tools/tune.ts`: `killToLeader: 8` を `spawnRates` (stage3 値) に更新 |
| 15 | ユニットテスト | `config.test.ts`: `killToLeader` のアサーションを削除し、`spawnRates` の**不変条件** (合計 1000 / 非負 / スティンガー・ガンシップは stage3 のみ) を新規追加 |
| 16 | E2E テスト | `test/e2e/main.test.ts`: (a) 非貫通弾の消滅テストを敵 HP に依存しないように修正 (`enemy.hp = 1` に固定)、(b) スティンガー (500ms) / ガンシップ (250ms) のレーザー発射間隔と_damage を検証する 2 テストを新規追加 |

## ファイル構成 (変更)

```
src/
├── config.ts              # 変更: HEAVY_MISSILE / STINGER / GUNSHIP 新設 / EnemyType 新設 / StageConfig.spawnRates 追加 (killToLeader 削除) / stage1-3 の spawnRates
├── entities/
│   ├── Enemy.ts           # 変更: コンストラクタ options 化 / speed・minDownSpeed・scoreMultiplier・itemCount・laserTimer・laserInterval フィールド / enemyRadius() public 化
│   ├── HeavyMissile.ts    # 新規 (Leader.ts から改名)
│   ├── Stinger.ts         # 新規
│   ├── Gunship.ts         # 新規
│   ├── Leader.ts          # 削除 (HeavyMissile.ts に改名)
│   └── Item.ts            # 変更: コメントの修正 (リーダー → 敵)
└── scenes/
    └── MainScene.ts       # 変更: rollEnemyType / spawn* / onEnemyDefeated / updateEnemies (消滅 + レーザー発射) / killCount 削除
tools/
├── sim.ts                 # 変更: killToLeader → spawnRates ベースの加重平均モデル
└── tune.ts                # 変更: killToLeader → spawnRates
test/
├── unit/
│   └── config.test.ts     # 変更: killToLeader テスト削除 / spawnRates 不変条件テスト追加
└── e2e/
    └── main.test.ts       # 変更: 非貫通弾テスト修正 / スティンガー・ガンシップのレーザー発射テスト 2 件追加
```

## 主な技術判断

- **Enemy コンストラクタの options オブジェクト化**: 従来の 12 引数の位置引数では `itemCount` / `laserInterval` などの任意項目が末尾に追加分が残りやすく、サブクラス側が破りやすい。そのため「描画 shape (size / color / scaleX / scaleY)」は位置引数、動作パラメータ (`speed` / `minDownSpeed` / `scoreMultiplier` / `itemCount` / `laserInterval`) は options オブジェクトに分離した。`Boss` は既存の `super(scene, x, y, hp, BOSS.sizeMultiplier, BOSS.color)` のまま動作を維持。
- **出現ロジック (ロール + ミサイルのフォールバック)**: `Phaser.Math.Between(1, 1000)` でロールし、`heavyMissile` → `stinger` → `gunship` の順に累積区間を判定し、該当しなければ `missile` を出現させる。これで「ミサイル以外の敵が出ないときはミサイルを出す」要件を満たす。
- **ガンシップの spawn 位置と半径の一致 (重要な注意点)**: ガンシップは進行方向軸だけ 2 倍に伸びるため、当たり判定半径は `enemyRadius(1, scaleX, scaleY)` (実際に描画された三角形の最遠頂点までの距離) を使う必要がある。上限値の半径を使うと spawn 直後に画面外消滅判定で即消滅する。このため spawn 位置は `enemyRadius(1, scaleX, scaleY)` を用いて端に揃える。
- **レーザー発射の再活用**: ボスのレーザーと完全に同じ `spawnLaser(x, y, damage)` を使い、`damage = this.enemyHp` (現在の敵 HP) とした。これにより「ボスが発射するのと同じ弾丸」の要件をそのまま満たす。
- **killCountSinceBoss の全通常敵化**: 以前はミサイルのみを数えていたが、大型ミサイル・スティンガー・ガンシップも撃破トリガーに数えるように変更。`requiredKills` は現在の生成レート (spawnCount / spawnInterval) に比例するため、全通常敵で溜めることでボスの出現間隔を `bossIntervalSeconds` 付近に保てる。
- **テストの戦略 (spawnRates は不変条件のみ)**: stage3 の出現率は将来チューニングされるため、特定の値をアサーションするのではなく、**不変条件** (合計 1000 / 各率非負 / スティンガー・ガンシップは stage3 のみ / stage2 > stage1 の大型ミサイル) を検証する。
- **E2E の非貫通弾テスト修正**: 旧テストは「最初の敵は HP 1」を前提していたが、stage1 で大型ミサイル (HP 2) が 20% の確率で出るようになったため flaky 化。テスト内で `enemy.hp = 1` に固定し、攻撃力 1 の 1 発で撃破されることを確定させた (非貫通弾の消滅の検証目的を維持)。

## 出現率と敵の特性 (stage3 例)

| 敵 | 出現率 (1000分率) | HP 倍率 | 速度倍率 | スコア係数 | アイテム数 | レーザー間隔 |
|---|---|---|---|---|---|---|
| ミサイル | 770 | 1 | 1 | 1 | 0 | - |
| 大型ミサイル | 100 | 2 | 1 | 1 | 1 | - |
| スティンガー | 100 | 0.5 | 3 | 2 (同スコア) | 1 | 500ms |
| ガンシップ | 30 | 5 | 0.5 | 1 | 2 | 250ms |

## 検証

- `tsc --noEmit` で型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **6 ファイル / 88 テストすべて成功** (duration ~1s)
  - `config.test.ts`: spawnRates の不変条件 (合計 1000 / 非負 / stage3 限定) すべて成功
- `npm run test:e2e`: **63 テストすべて成功**
  - 新規: 「スティンガーは 500ms 間隔でボスと同じレーザーを発射する」/「ガンシップは 250ms 間隔でボスと同じレーザーを発射する」(間隔未満では発射しないこと、間隔で 1 発、ダメージ = 現在の敵 HP)
  - 修正: 「非貫通弾は命中時に消滅する (既存挙動不変)」(敵 HP 依存しないように修正)
- `npm run build`: 成功
- `npm run sim`: 実行可能。stage3 loadout は **5/5 クリア** (平均時間 ~297s)。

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

- **シミュレーションのレーザーダメージ反映**: 現状 `tools/sim.ts` は新しい敵の HP / スコア / アイテムは反映するが、スティンガー・ガンシップが player に発射するレーザーダメージは**未モデル化**している。そのため stage3 の生存力は実際のプレイより楽目に出る可能性が高い。反映するには「出現時に生きているスティンガー・ガンシップの数」をどうモデルするか (定常状態近似) の設計判断が必要。
- **stage3 出現率のチューニング**: 仮値 (100 / 100 / 30) を `tools/stage3.ts` / `tools/tune.ts` で掃群し、希望のクリア率に合う値を確定する。
- **ガンシップの出現位置・角度の多様化**: 現在の上端・左右端からの直線移動を、対角線などさらに多様化してもよい。

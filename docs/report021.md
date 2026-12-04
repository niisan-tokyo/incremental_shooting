# Report 021: ボス出現タイミングの安定化 (生成レート比例トリガー + spawnInterval 下限)

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report020.md (メインステージの HUD / ボスHPバーの修正)

## 目的

- 敵の生成レートは時間とともに指数増加 (`spawnInterval = base / (1 + spawnRateStep)^level`) していたため、
  ボス出現のトリガーが固定 kill 数 (`KILL_TO_BOSS`) だった状態で、後半になるほどボスの実質的な出現速度が早くなる現象が発生していた。
- これを解消するため、**ボス出現までの必要 kill 数を現在の生成レートに合わせて増大させる** (ボス間隔を約 120 秒に安定化) し、
  同時に **spawnInterval の下限 (100ms) を設ける**ことで生成レートの無制限上昇を防止する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ボス出現のトリガーを生成レート比例に | `MainScene.ts` に `killCountSinceBoss` を追加 (ボス出現・撃破・リスタートでリセット)。`onEnemyDefeated()` で通常敵撃破ごとに増分し、`updateBossSpawn()` で `ceil(120 * 1000 * spawnCount / spawnInterval)` に達したときに `spawnBoss()` を呼び出す。従来の `killCount % killToBoss` 方式を廃止 |
| 2 | spawnInterval の下限 | `updateDifficulty()` で計算した spawnInterval を `DIFFICULTY.minSpawnInterval` (100ms) で clamp。段階的に増加しても 100ms 未満にはならない |
| 3 | config 整理 | `KILL_TO_BOSS` 定数と `StageConfig.killToBoss` を削除。`DIFFICULTY` に `minSpawnInterval: 100` / `bossIntervalSeconds: 120` を追加 |
| 4 | E2E / ユニットテスト | `main.test.ts`: 新規テスト 2 つ (spawnInterval の 100ms 下限、ボス出現トリガーの生成レート比例性)。`config.test.ts`: `killToBoss` 関連アサーションの削除、DIFFICULTY 新定数のアサーション追加 |

## ファイル構成 (変更)

```
src/
├── config.ts             # 変更: KILL_TO_BOSS 削除 / DIFFICULTY に minSpawnInterval・bossIntervalSeconds 追加
├── scenes/
│   └── MainScene.ts      # 変更: killCountSinceBoss / updateBossSpawn / spawnInterval の下限
└── entities/
    └── Boss.ts           # 変更: doc コメントの更新 (トリガー方式の説明)
test/
├── unit/
│   └── config.test.ts    # 変更: killToBoss アサーション削除 / DIFFICULTY 新定数アサーション追加
└── e2e/
    └── main.test.ts      # 変更: 新規テスト 2 つ追加
```

## 主な技術判断

- **トリガー方式 (kill 数比例)**: `requiredKills = ceil(BOSS_INTERVAL_SECONDS * 1000 * spawnCount / spawnInterval)` は「現在の生成レートで 120 秒間に生成される敵の数」であり、通常はボス出現が約 120 秒間隔で保たれる。プレイヤーが spawn より速く撃破できればボスが早期に出現し、遅ければ出現が遅れる (実力で前倒し) となる。
- **spawnInterval の下限 (100ms)**: 指数増加では 15 分後に初期の 237 倍以上の生成レートになるため、エンティティ数そのものでゲームが破綻した。100ms で上限を置くことで生成レートに限界を付ける。
- **ボス出現中の kill 数カウント**: `onEnemyDefeated()` は `!this.boss` のときのみ killCount を増やす (既存挙動維持)。ボス撃破後にカウントがリセットされるため、間隔はボス撃破時点から計測される。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 78 テストすべて成功** (duration ~1.0s)
- `npm run test:e2e`: **52 テストすべて成功** (ShopScene 24 + MainScene 22 + Stage selection 6)
  - 新規: spawnInterval は 100ms の下限で制限される / ボス出現は killCountSinceBoss が 現在の生成レート × 120秒の想定撃破数に達したときに発生
  - 備考: `getSceneState` で Phaser オブジェクト (Boss インスタンス) を直接返すと circular reference により undefined になるため、テストでは boolean を返すようにしている

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)
```

## 今後の拡張候補 (参考)

- ボス出現間隔 (120s) をステージ別設定にできる (stage2 はより長い間隔など)
- ボス出現直前に预告テキスト (例: "Boss incoming!") を表示
- spawnInterval の下限を 100ms 以上、さらに緩やか (例: 150ms) に調整して難易度を微調整する

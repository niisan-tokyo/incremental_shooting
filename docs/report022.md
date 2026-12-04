# Report 022: ボス出現間隔のステージ別設定 & ボス出現予告テキスト

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report021.md (ボス出現タイミングの安定化 (生成レート比例トリガー + spawnInterval 下限))

## 目的

- report021 で実装したボス出現間隔 (120s) を **ステージ別設定** にし、stage1 は 90s / stage2 は 120s とする。
- ボス出現の直前に **「Boss incoming!」の予告テキスト**を表示し、プレイヤーにボス接近の予感を与える。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ボス出現間隔をステージ別 | `bossIntervalSeconds` を `DIFFICULTY` から `StageConfig` に移動。stage1 = 90s, stage2 = 120s。`updateBossSpawn()` は `this.stage.bossIntervalSeconds` を使用 |
| 2 | ボス出現予定の予告テキスト | `bossIncomingText` (「Boss incoming!」) を `create()` で生成 (初期は非表示)。`updateBossSpawn()` で必要撃破数の 90% (`DIFFICULTY.bossIncomingRatio`) に達したときに表示。ボス出現 (`spawnBoss`)・撃破 (`onBossDefeated`)・リスタートで非表示 |
| 3 | config 整理 | `DIFFICULTY.bossIntervalSeconds` を削除し `DIFFICULTY.bossIncomingRatio: 0.9` を追加。`StageConfig` に `bossIntervalSeconds` を追加 |
| 4 | E2E / ユニットテスト | `main.test.ts`: 既存のボス出現テストをシーン内から必要な撃破数を算出する形に修正 (定数に依存しない)、新規テスト 1 つ (予告表示・非表示)。`config.test.ts`: bossIntervalSeconds がステージ別 (90/120) であることのアサーション、DIFFICULTY の bossIncomingRatio アサーション |

## ファイル構成 (変更)

```
src/
├── config.ts             # 変更: bossIntervalSeconds をステージ別 / bossIncomingRatio 追加
├── scenes/
│   └── MainScene.ts      # 変更: bossIncomingText / updateBossSpawn のステージ別間隔 / 予告表示・非表示
└── entities/
    └── Boss.ts           # (report021 の doc コメント更新は今回維持)
test/
├── unit/
│   └── config.test.ts    # 変更: ボス間隔のステージ別アサーション / bossIncomingRatio アサーション
└── e2e/
    └── main.test.ts      # 変更: ボス出現テスト修正 / 予告表示テスト追加
```

## 主な技術判断

- **ステージ別間隔**: `bossIntervalSeconds` を `StageConfig` に配置することで、各ステージの難易度・パacing に合わせてボス出現間隔を独立して調整できる。stage1 = 90s (やや早い)、stage2 = 120s (維持)。
- **予告表示のトリガー (90%)**: 必要撃破数は生成レートに比例して変動するため、固定 kill 数ではなく **90% の相対値** (`bossIncomingRatio`) でトリガーする。これにより、どの段階でも「ボスが間もなく来る」という予告に一致する。`bossIncomingShown` フラグで一度だけ表示し、ボス出現時に確実に非表示にする。
- **予告表示の色**: 出現テキスト (赤 `#ff2288`) と区別するため、予告は黄色 `#ffcc00` に設定。
- **テストの頑健性**: ボス出現テストは必須撃破数を `getRequiredBossKills()` でシーン内の `stage.bossIntervalSeconds` / `spawnInterval` / `spawnCount` から算出するため、config の数値変更に追従し不需要で不要になる。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 79 テストすべて成功** (duration ~0.8s)
- `npm run test:e2e`: **53 テストすべて成功** (ShopScene 24 + MainScene 23 + Stage selection 6)
  - 新規: ボス出現直前に「Boss incoming!」を予告表示し、ボス出現時に隠す
  - 修正: ボス出現は killCountSinceBoss が 現在の生成レート × ボス間隔の想定撃破数に達したときに発生 (算出値ベースに修正)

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

- 予告表示の表示期間を固定 (例: 3 秒後にフェードアウト) にする
- 予告テキストに「残りの時間」や「次のボスまで」を表示する
- ボス出現間隔を 90s / 120s 以外の段階 (例: 各ボスごとの増分) で調整する

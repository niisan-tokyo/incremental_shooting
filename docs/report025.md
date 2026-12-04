# Report 025: stage3 追加 & デバッグ機能 (自動発射・全リセット・コイン) & タイトル画面のデバッグコマンド表示

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report024.md (stage2 生成頻度上昇周期を 50s に & バランスシミュレーションツールを tools/ に移行)

## 目的

- **stage3** を追加し、タイトル画面のステージ選択に反映する (report015 の「stage3 以降は `STAGES` / `STAGE_ORDER` に追加するだけで拡張される」という設計を実装).
- stage3 の難易度調整 (ユーザーが `tools/tune.ts` で `enemyHpStep` 等をいじりながら) を効率化する **デバッグ機能** を追加:
  - **自動発射** (`F`): 常に攻撃ボタンを押している状態にする。クリック / スペースを押している間は自動発射を無効化 (手動のみ)
  - **全リセット** (`X`): ステージクリア状況・コイン・アップグレード購入をすべて削除して初期状態に戻す
  - **デバッグコイン** (`C`): **開発環境限定** (`npm run dev`) で、DOM フォームから任意の枚数のコインを追加する
- タイトル画面の左上にデバッグコマンド一覧 (実行可能なものだけ) を表示する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | stage3 の追加 | `config.ts`: `StageId` に `'stage3'`、`STAGES` に `stage3` 定義 (enemyBaseHp=8, enemyHpStep=8, enemyHpStepSeconds=35, spawnInterval=700, spawnStepSeconds=30, spawnCount=4, killToLeader=8, bossIntervalSeconds=110, bossHpMultiplier=400, bossLaserBaseInterval=1000, bossLaserMinInterval=100)、`STAGE_ORDER` に `'stage3'` を追加 |
| 2 | stage3 のタイトル画面反映 | `TitleScene.ts`: stage3 の行 (text / rect / lockText3) を STAGE3_Y=330 に追加、キー `'3'` 対応、`menu` / `selectStage` / `isRowEnabled` / `updateSelection` / `moveSelection` / `confirm` を stage3 汎化。start / shop は y=420 / 490 に下移 |
| 3 | stage3 の e2e / ユニットテスト | `helpers.ts`: `STAGE3_BTN` (240,330) 追加、`START_BTN` y=420 / `SHOP_BTN` y=490 更新、`selectStage` を stage3 対応。`stage.test.ts`: stage3 のロック表示 /.unlock / クリック無効 / 開始時設定反映 / キー移動時 locked skip の 5 件。`config.test.ts`: `STAGE_ORDER` が `['stage1','stage2','stage3']`。`StageStore.test.ts`: stage3 のロックテスト / 無効値テスト |
| 4 | stage3 のバランス調整ツール | `tools/tune.ts` (新規): `STAGES.stage3` を `enemyHpStep` (12/16/20/24/28) で変え、4 種の loadout (intended / drone0 / lv5 / drone2) で `simulate()` を 5 シード実行し clear 率 / コイン / 時間 / minHP を出力。`sim.ts`: `Purchases` / `SimResult` / `simulate` を export、DPS にドローン数 (`1 + drone`) を反映、スコア計算に `SCORE_PER_ITEM` を加算、`main()` を「直接実行時のみ」実行するように変更 (import 時の副作用を回避) |
| 5 | デバッグ機能: 全リセット | `CoinStore` / `StageStore` / `UpgradeStore` に `clear()` を追加 (localStorage の該当キーを削除、保存不能環境でも例外なし)。`DebugTools.ts` (新規) に `resetAll()` (3 store の clear) を追加。`TitleScene` / `MainScene` に `X` キーで `resetGame()` (Title は再表示のみ、Main は TitleScene へ) |
| 6 | デバッグ機能: 自動発射 | `MainScene` に `autoFire` フラグ / `autoFireText` (右上) を追加、`F` キで `toggleAutoFire()`。`updateFiring()` は `if (manual \|\| (this.autoFire && !manual)) this.tryShoot()` に変更 (クリック/スペース中なら手動のみ) |
| 7 | デバッグ機能: デバッグコイン (dev only) | `DebugTools.ts` の `initDebugCoinForm()`: `import.meta.env.DEV` が false の場合は無効。`C` キで DOM フォーム (number 入力 + 追加ボタン + 現在コイン表示) をトグル。入力値を `CoinStore.load()` に加算。`index.ts` で `initDebugCoinForm()` を呼び出し。`src/vite-env.d.ts` (新規) で `import.meta.env` の型を宣言 |
| 8 | タイトル画面のデバッグコマンド表示 | `TitleScene.ts`: 左上 (16,16) に `debugText` (monospace 14px, #888888) を表示。`buildDebugCommands()` で実行可能なコマンドのみ組み立て: 常に `X: 全リセット` / `F: 自動発射`、開発環境のみ `C: デバッグコイン` |
| 9 | テストインフラ | `framework.ts` に `expect(...).not` (toBe / toEqual / toContain 等の否定形) を追加 (dev-only コマンドが prod で表示されないことをアサーションする) |

## ファイル構成 (変更)

```
src/
├── config.ts              # 変更: stage3 の StageId / STAGES / STAGE_ORDER
├── index.ts               # 変更: initDebugCoinForm() を呼び出し
├── vite-env.d.ts          # 新規: /// <reference types="vite/client" />
├── scenes/
│   ├── TitleScene.ts      # 変更: stage3 の行 / X リセット / 左上のデバッグコマンド表示
│   └── MainScene.ts       # 変更: 自動発射 (F) / 全リセット (X)
└── utils/
    ├── CoinStore.ts       # 変更: clear()
    ├── StageStore.ts      # 変更: clear()
    ├── UpgradeStore.ts    # 変更: clear()
    └── DebugTools.ts      # 新規: resetAll() / initDebugCoinForm()
tools/
├── sim.ts                 # 変更: export / ドローン DPS / SCORE_PER_ITEM / 条件分 main()
└── tune.ts                # 新規: stage3 のバランス調整ツール
test/
├── unit/
│   ├── CoinStore.test.ts  # 変更: clear() テスト
│   ├── StageStore.test.ts # 変更: clear() テスト / stage3
│   ├── UpgradeStore.test.ts # 変更: clear() テスト
│   ├── config.test.ts     # 変更: STAGE_ORDER のアサーション
│   └── DebugTools.test.ts # 新規: resetAll() テスト
└── e2e/
    ├── debug.test.ts      # 新規: 自動発射 / 全リセット (title/main) / タイトルコマンド表示
    ├── framework.ts       # 変更: expect().not 追加
    ├── helpers.ts         # 変更: STAGE3_BTN / 座標 / selectStage
    ├── run.ts             # 変更: debug.test の import
    └── stage.test.ts      # 変更: stage3 の e2e テスト 5 件
```

## 主な技術判断

- **stage3 の追加は config 中心**: report015 で「stage3 以降は `STAGES` / `STAGE_ORDER` に追加するだけでタイトル UI も自動で拡張 (locked 判定は順位ベース)」と述べていたが、実際には `TitleScene` の menu / 行 / キー / locked 判定を stage3 汎化 (stage1/2/3 のループ) する必要がある。locked 判定 (`isRowEnabled`) は `StageStore.isUnlocked(id)` の順位ベースのまま、stage3 は stage2 クリア後に unlocked になる。
- **デバッグ機能の dev gate 範囲**: ユーザー指定どおり、デバッグコイン (`C` フォーム) のみを `import.meta.env.DEV` で dev-only に。自動発射 (`F`) と全リセット (`X`) は常に有効 (ユーザーの指示: "Keep as-is (always on)")。
- **自動発射の「反転」の意味**: 「クリックやスペースを押しているときは逆に攻撃しない」を「自動発射は手動中 (クリック/スペース中) には無効化され、その間は手動攻撃のみ」と解釈。手動攻撃と自動発射の両方が `tryShoot()` を呼ぶが冷却時間 (`getAttackInterval()`) で二重発射は起こらない。
- **全リセットのシーン差**: Title では `resetAll()` の後にコイン表示と選択を再計算 (シーン再起動なし)。Main では `resetAll()` の後に `scene.start('TitleScene')` でタイトルへ (Phaser の `scene.start` は活性シーンでも `create()` を再実行するので状態は初期化される)。
- **デバッグコインフォーム**: `page.evaluate` / DOM は browser 側なので、`import.meta.env` は build 時に定数化される。フォームの `C` キはフォームがフォーカス中 (input) の場合は無視する (キー操作との競合防止)。
- **タイトル画面のコマンド表示 (実行可能なものだけ)**: 現在のビルドで実行可能なものだけを表示。e2e は production ビルドで実行されるため `C: デバッグコイン` は表示されない (dev のみ)。`F: 自動発射` は MainScene の機能だが、タイトルで参考表示する (実行可否ではなく「存在」の提示)。
- **sim.ts の import 対応**: `tune.ts` から `simulate` を import するため `main()` を「直接実行時のみ」実行 (`process.argv[1]?.endsWith('sim.ts')`) に変更。これにより `npm run sim` と `tune.ts` の両方で `simulate` を共有できる。
- **DPS のドローン反映**: ドローンはプレイヤーと同時発射 (同種の弾) なので DPS は `(1 + drone)` 倍。stage3 のクリア判定 (drone=1) に重要な修正。
- **SCORE_PER_ITEM の追加**: レーダー / ボスのアイテム取得時にスコアが加算されるため、シミュレーションも同様に `score += SCORE_PER_ITEM` を加算して実ゲームと一致。

## 検証

- `tsc --noEmit` で型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **6 ファイル / 85 テストすべて成功** (duration ~1s)
- `npm run test:e2e`: **61 テストすべて成功**
  - 新規 (debug.test.ts) 4 件: 自動発射 (F) / 全リセット (X) title / 全リセット (X) main / タイトル画面左上のデバッグコマンド表示
  - 新規 (stage.test.ts) 5 件: stage3 のロック表示 / unlocked / クリック無効 / 開始時設定反映 / キー移動時 locked skip
  - 修正: `expect(...).not` (framework) を使い dev-only コマンドが prod で表示されないことを確認

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)

# stage3 のバランス調整
npm run sim      # tsx tools/sim.ts — 全ステージのシミュレーション
tsx tools/tune.ts  # stage3 の enemyHpStep 掃群 (loadout 別)
```

## 今後の拡張候補 (参考)

- **stage3 の難易度**: `tools/tune.ts` で `enemyHpStep` を 12-28 まで掃群。実際にどの値が 5/5 クリア (貫通あり・drone=1) かで確定値を config に反映する。
- **デバッグ機能の dev-only 化**: 自動発射 (`F`) / 全リセット (`X`) も dev-only にしたいため (現在は常に有効) の場合、`import.meta.env.DEV` ガーデを追加する。
- **タイトル画面のコマンド表示の位置/色**: 現在左上 (16,16) / #888888。視認性を重視して位置や色を調整する。
- **デバッグコインフォームの改善**: 任意の枚数だけでなく、固定値 (例: +100 / +1000) のクイックボタンを追加する。

# Report 033: タイトル画面を縦リスト → 横アイコンに redesign

- 日付: 2026-12-06
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report032.md (stage4 追加 / 最終ボス「惑星殲滅戦艦-ドレッドノート」実装 / シミュレーションのレーザーダメージ反映)

## 目的

- タイトル画面のステージリストを、縦に並ぶメニューから**1 行の横アイコン**へ redesign する。
- ステージを増やしても縦方向の幅が増えず、新規ステージの追加が容易になるようにする (ユーザー: 「これ以上ステージが増えるとつらいことになりそう」)。

## 設計判断 (ユーザー確認済み)

- **選択 → START 形式**: ステージアイコンをクリックして選択・ハイライトし、その後 START (または Enter) で開始。
- **キー操作は維持**: 左/右矢印で選択を移動 (locked なステージをスキップ)、Enter で実行。1/2/3/4 でステージを直接選択。
- **番号付きボックス**: 各ステージは番号 (1-4) を表示するボックス。locked な場合は「LOCKED」表記と暗視。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 横アイコンレイアウト | `TitleScene.ts`: ステージは `STAGE_BOX_WIDTH=100` / `STAGE_BOX_GAP=20` で `STAGE_ORDER` に従い横に並ぶ (中心 x = 60/180/300/420, y=200)。`start` (y=340) / `shop` (y=400) は中央 (x=240) に縦に並ぶ。`SELECTED_Y=300` に選択済みステージ名を表示 |
| 2 | データ駆動メニュー | メニューは `STAGE_ORDER` から生成 (`STAGE_ORDER.map`)。ステージを追加するだけで対応でき、固定オブジェクトを 1 本ずつ追加しなくてもよい |
| 3 | 選択状態管理 | `stageRects[]` / `stageTexts[]` / `stageLockTexts[]` の配列で管理。locked: alpha 0.15 + 灰 + LOCKED 表示 / 選択: alpha 0.9 + 黄 / 未選択有効: alpha 0.3 + 白 |
| 4 | マウスクリック | `update()` で `pointer.leftButtonDown()` + `isPointInRect` による hit test (menu の各 item の x/y/w/h)。ステージ → `selectStage`、start → `startGame(selectedStage)`、shop → `openShop` |
| 5 | キー操作 | 左/右 (`moveSelection`, locked をスキップ) / Enter (`confirm`) / 1-4 (`selectStage`) / X (`resetGame`)。上/下キーは不要になったため削除 |
| 6 | e2e helpers / テスト | `helpers.ts`: ステージボタンを横配置に (`STAGE1_BTN`=(60,200) / `STAGE2_BTN`=(180,200) / `STAGE3_BTN`=(300,200) / `STAGE4_BTN`=(420,200)、`START_BTN`=(240,340) / `SHOP_BTN`=(240,400))。`stage.test.ts`: 配列 (`stageRects` / `stageLockTexts` / `startRect`) を参照するよう書き換え、キー操作テストは `ArrowRight` 変更。`debug.test.ts`: `lockText3` → `stageLockTexts[2]` に更新 |

## バッグ発見と修正 (シーンの再スタート時クラッシュ)

タイトル画面に横アイコン化した際、e2e の「全リセット (X) メイン画面: すべて削除してタイトル画面に戻る」が `Waiting failed: 10000ms exceeded` で失敗。調査の結果、根本原因を以下にまとめる。

- **原因**: Phaser の `scene.start('TitleScene')` (MainScene → タイトル画面へ戻る移行) は、すでに起動していたシーンに対して `sys.shutdown()` → `sys.start()` → `bootScene()` を呼び、**`create()` が再度実行される**。
- **症状**: `create()` が再び実行され、`stageTexts` / `stageRects` / `stageLockTexts` 配列に**新しい**オブジェクトが追加される (旧オブジェクトは配列に残る)。その際、シーン停止により**古いオブジェクトのテクスチャは破棄される** (`frame.source = null` になる)。`updateSelection()` が配列の先頭 (旧オブジェクト) を参照して `setColor()` を呼ぶと、`updateText()` 内で `frame.source.glTexture` の読み取りが `Cannot read properties of null (reading 'glTexture')` でクラッシュ。
- **なぜ旧レイアウトでは起きたなかったか**: 旧レイアウトは名前付きフィールド (`stage1Rect` 等) に**再代入**するため、`updateSelection()` は新しいオブジェクトを参照し、クラッシュしなかった。横アイコン化では配列に**追加**していたため、古い破棄済みオブジェクトを参照していた。
- **修正**: `create()` の冒頭に `destroyObjects()` を追加し、前回-boot で作成した全オブジェクトを破棄して配列をリセットする。これにより、毎回新しいオブジェクトを参照するようになりクラッシュが消えた。
- **キー操作の重複防止の検討**: `addKey` は幂等 (同じ keyCode であれば既存キーを返す) であるが、`create()` 再実行ごとに `.on('down', ...)` を再バインドすると listener が重複する懸念があった。実際に検証すると**キーはシーン停止時にリセットされる** (2 回目の `create()` では新しいキーオブジェクトが返される) ため、毎回再設定しても listener は 1 回のみで重複しない。したがって guard は不要 (検証: 再スタート後の `ArrowRight` で選択がちょうど 1 ステップ移動)。

## ファイル構成 (変更)

```
src/
└── scenes/
    └── TitleScene.ts      # 変更: 横アイコンレイアウト / データ駆動メニュー / destroyObjects()
test/e2e/
├── helpers.ts             # 変更: ボタン位置を横配置へ
├── stage.test.ts          # 変更: 配列参照へ書き換え、キー操作テスト (ArrowRight)
└── debug.test.ts          # 変更: lockText3 -> stageLockTexts[2]
docs/
├── spec.md                # 変更: タイトル画面を横アイコンレイアウトに反映
└── report033.md           # 新規: 本レポート
```

## 主な技術判断

- **データ駆動でメニューを生成**: `STAGE_ORDER` からメニューを生成することで、ステージ追加が `STAGE_ORDER` の追加だけで完結する (ボタン位置も `stageBoxX(i)` で自動計算)。
- **シーンの再スタート対策**: Phaser のシーン再実行時は `create()` が再度呼ばれ、古いオブジェクトのテクスチャは破棄される。そのため `create()` は毎回 `destroyObjects()` でクリーンスリープして、新しいオブジェクトを参照するようにした。
- **キーの guard は不要**: キーはシーン停止時にリセットされるため、毎回 `setupInput()` で再設定しても listener が重複しない (実測確認済み)。

## 検証

- `tsc --noEmit`: 型チェック成功。
- `npm run test` (Vitest): **124 テストすべて成功**
- `npm run build`: 成功
- `npm run test:e2e`: **68 件すべて成功** (以前は「全リセット (X) メイン画面」がタイムアウトで失敗していたが、修正で成功)
- `npm run sim`: 正常実行 (stage3 / stage4 loadout が 5/5 クリア — 本 change は sim 非依存)

## 今後の拡張候補 (参考)

- **ステージ追加時の e2e テスト自動化**: `STAGE_ORDER` にステージを足した際、横アイコンの配置とボタン位置の e2e テストを自動生成する仕組み。
- **横アイコンのホバー / クリックフィードバック**: 現在は選択で alpha が変わるのみ。ホバー時のハイライトやクリック時のアニメーションを追加すると操作性が上がる。

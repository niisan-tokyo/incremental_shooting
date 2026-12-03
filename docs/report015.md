# Report 015: ステージ機能の追加 (タイトル画面のステージ選択 + stage2 のロック解除)

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report014.md (テスト基盤の導入 (ユニットテスト + E2E ハーネス))

## 目的

- ユーザーの要望: **ステージを複数追加し、タイトル画面でステージを選択できる**
  - ステージごとに以下を変数で制御: 敵の初期 HP と増加量、出現頻度と同時出現数、リーダー出現までの撃破数、ボス出現までの撃破数、ボスの HP 倍率、ボスの攻撃頻度
  - ステージ 1 / ステージ 2 を表示し、**stage2 は stage1 クリア後に選択可能**
  - START で選択したステージを開始
- 主な目標:
  1. ステージパラメータを `StageConfig` インターフェイスで抽象化し、既存の定数から stage1 を導出 (stage1 の挙動は不変)
  2. ステージ選択 UI (locked な stage2 は選択不可) をタイトル画面に実装
  3. クリア記録を localStorage に永続化し、stage2 のロック解除がリロード後も保持される
  4. 新增分をユニットテスト / E2E テストで恒久化

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ステージ定義 | `config.ts` に `StageId` (`'stage1' \| 'stage2'`)、`StageConfig` インターフェイス (enemyBaseHp / enemyHpStep / enemyHpStepSeconds / spawnInterval / spawnStepSeconds / spawnRateStep / spawnCount / killToLeader / killToBoss / bossHpMultiplier / bossLaserBaseInterval / bossLaserMinInterval)、`STAGES` record、`STAGE_ORDER` を追加。stage1 は既存定数 (`ENEMY` / `DIFFICULTY` / `KILL_TO_LEADER` / `KILL_TO_BOSS` / `BOSS`) から導出し挙動不変 |
| 2 | stage2 のパラメータ | 敵 HP 2 / 上昇量 2 / 周期 45s、出現 800ms / 頻度上昇 20s / 倍率 0.3、同時出現 2、リーダー 3 撃破 / ボス 150 撃破で出現、ボス HP 150 倍 / レーザー 1500ms (下限 200ms) |
| 3 | ステージ保存 | `src/utils/StageStore.ts` 新規: `load()` (クリア済みステージID)、`save(stageId)` (上位ステージのみ更新)、`isUnlocked(stageId)` (stage1 は常に true)。localStorage key: `incremental_shooting_stages` |
| 4 | タイトル画面 | `TitleScene.ts` を書き直し: メニューは stage1 / stage2 / START / shop (y = 190 / 260 / 350 / 420、rect 160×44)。locked な stage2 は alpha 0.15 + `LOCKED` テキスト表示、クリック不可。↑/↓/Enter / 1 / 2 で選択移動 (locked はスキップ)、選択済みステージを表示。START は `scene.start('MainScene', { stage })` で開始 |
| 5 | メイン画面 | `MainScene.ts`: `create()` で `this.sys.getData()` から stage を読み取り (`stage` フィールド)。敵 HP / 出現間隔 / 同時出現数 / リーダー・ボス出現撃破数 / ボス HP 倍率 / ボスレーザー間隔に stage 設定を適用。クリア時に `StageStore.save(this.stage.id)` を実行 (stage2 クリアも記録) |
| 6 | E2E ヘルパー | `helpers.ts` に新規ボタン座標 (`STAGE1_BTN` (240,190) / `STAGE2_BTN` (240,260) / `START_BTN` (240,350) / `SHOP_BTN` (240,420)) と `selectStage(page, stageId)` / `startGameWithStage(page, stageId)` を追加 |
| 7 | ユニットテスト | `test/unit/StageStore.test.ts` 新規 (8 テスト: load/save/isUnlocked、上位のみ更新、無効 ID の拒否など)。`config.test.ts` に STAGES の describe を追加 (3 テスト) |
| 8 | E2E テスト | `test/e2e/stage.test.ts` 新規 (6 テスト) を `run.ts` に登録: stage2 locked / unlocked (リロード反映) / locked クリック無効 / stage1 開始時の設定 / stage2 開始時の設定 / キー操作で locked をスキップ |

## ファイル構成 (変更)

```
src/
├── config.ts           # 変更: StageId / StageConfig / STAGES / STAGE_ORDER を追加
├── scenes/
│   ├── TitleScene.ts   # 変更: ステージ選択 UI (stage1 / stage2 / START / shop) を実装
│   ├── ShopScene.ts    # (変更なし)
│   └── MainScene.ts    # 変更: stage 設定を読み取り、各パラメータに反映
└── utils/
    ├── CoinStore.ts    # (変更なし)
    ├── UpgradeStore.ts # (変更なし)
    ├── GameMath.ts     # (変更なし)
    └── StageStore.ts   # 新規: load / save / isUnlocked
test/
├── unit/
│   ├── StageStore.test.ts # 新規 (8 テスト)
│   ├── config.test.ts     # 変更: STAGES describe を追加 (3 テスト)
│   └── ...                # (変更なし)
└── e2e/
    ├── helpers.ts     # 変更: ステージボタン座標 / selectStage / startGameWithStage を追加
    ├── stage.test.ts  # 新規 (6 テスト)
    ├── shop.test.ts   # (変更なし)
    ├── main.test.ts   # (変更なし)
    └── run.ts         # 変更: stage.test の import を追加
```

## 主な技術判断

- **stage1 は既存定数から導出**: stage1 のパラメータは既存の `ENEMY` / `DIFFICULTY` / `KILL_TO_LEADER` / `KILL_TO_BOSS` / `BOSS` 定数から参照し、stage1 の挙動を変えず、stage2 のみ新たな値を与える。
- **"難しい" ステージの定義**: stage2 は敵 HP・出現頻度・同時出現数を上げ、リーダー / ボス出現の撃破数を **下げ** (エリート / ボスの出現を早め)、ボスの HP 倍率を上げ・レーザー間隔を縮める。
- **Phaser のシーン data 伝達**: `scene.start('MainScene', { stage: stageId })` の data は Phaser が `sys.start(data)` 経由で `settings.data` に毎回設定し、`create()` で `this.sys.getData()` で読む。`bootScene` は再開始時にも `init` / `create` を再実行するため、この方式は安全 (E2E で stage1 / stage2 の両方で `stage` フィールドを断言し検証済み)。
- **キーボードは window にバインド**: Phaser の `KeyboardManager` は `inputKeyboardEventTarget` が指定されていなければ `window` をターゲットに `keydown` / `keyup` を listen する。そのため canvas の focus が不要で、タイトル画面でも ↑/↓/Enter / 1 / 2 が有効 (E2E で確認済み)。
- **locked の判定时机**: `TitleScene.create()` で `StageStore.isUnlocked()` を読む。タイトルは初期シーンであり、ページロード時に storage を読むため、E2E では storage を設定後に `page.reload()` して再評価 (実際のゲーム内ではクリア後にタイトルへ遷移して create が再実行されるため同等)。
- **クリア記録の上位のみ更新**: `StageStore.save()` は `STAGE_ORDER` 上の順位で比較し、上位のステージ ID のみ保存する。stage1 クリア後に stage2 をクリアしても `stage2` が保持され、`stage1` に書き戻されません。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 60 テストすべて成功** (duration ~0.7s)
  - 新規: `StageStore.test.ts` (8) / `config.test.ts` STAGES (3)
- `npm run test:e2e`: **21 テストすべて成功** (ShopScene 11 + MainScene 4 + Stage selection 6)
  - Stage selection: stage1 未クリア時 stage2 の locked (LOCKED 表示・alpha 0.15) / stage1 クリア済み storage で stage2 が unlocked (LOCKED 非表示、リロード後に反映) / locked な stage2 をクリックしても無効 (selectedStage は stage1) / stage1 選択 + START → MainScene が stage1 の設定で開始 / stage2 選択 + START → MainScene が stage2 の設定で開始 / キー操作で選択を移動し locked な stage2 をスキップ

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

- stage3 以降の追加: `STAGES` record と `STAGE_ORDER` に追加するだけで、タイトル UI も自動で拡張 (locked 判定は順位ベースのため)
- ステージクリア時の reward (コイン / バッジ) を `StageStore` と連携
- ステージごとの背景 / 難易度の視覚表現 (例: stage2 の敵カラー)
- E2E で実際に stage1 をプレイしてクリア → stage2 がアンロックされるエンドツーエンド検証

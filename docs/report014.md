# Report 014: テスト基盤の導入 (ユニットテスト + E2E ハーネス) で検証コストを削減

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report013.md (ショップ画面のアップグレード改善)

## 目的

- 毎回使い捨て puppeteer スクリプト / 一時デバッグコードで検証するコストを減らすため、テストを導入する
- ユーザーの要望: **Vitest ユニットテスト + E2E ハーネスの恒久化の両方**
- 主な目標:
  1. 純ロジックを単体テスト可能な形で抽出し、Vitest で固める
  2. report013 の検証項目 (59 個の断言) を E2E テストに恒久化し、将来の機能追加ごとに「テストに書き足す」だけで検証できる

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 純ロジックの抽出 | `src/utils/GameMath.ts` に `BASE_COOLDOWN`, `BASE_SPEED`, `getPlayerSpeed(level)`, `getAttackPower(purchases, attackLevel)`, `getAttackInterval(level)`, `getHpGain(hpPurchases)`, `getPlayerColor(attackPower)`, `isColliding(x1, y1, r1, x2, y2, r2)`, `rollItemKind(roll)` を抽出。Phaser 依存を避けるため `ItemKind` は `import type` で参照 |
| 2 | MainScene のリファクタ | `MainScene.ts` の対応 private メソッド (`getPlayerSpeed` / `getAttackPower` / `getAttackInterval` / `getHpGain` / `getPlayerColor` / `rollItemKind` / `isColliding`) を削除し `GameMath` の呼び出しに変更、`BASE_COOLDOWN` / `BASE_SPEED` 定数も削除 |
| 3 | Vitest セットアップ | `vitest.config.ts` (node 環境、include は `test/unit/**/*.test.ts`、singlefile プラグインを回避するため独立ファイル)。`test/unit/helpers/localStorage.ts` で in-memory localStorage shim |
| 4 | ユニットテスト | `GameMath.test.ts` / `UpgradeStore.test.ts` / `CoinStore.test.ts` / `config.test.ts` の 4 ファイル (**49 テスト**)。コスト曲線 (`10 * 2^p`, `10 * 4^p`, `5 * 10^(1+p)`)、購入上限、コイン残高、ローカルストレージ永続、速度レベル計算、色補間、アイテムロールなどを覆盖 |
| 5 | E2E ハーネス (framework) | `test/e2e/framework.ts` で `describe` / `it` / `expect` (fail on first assertion) を最小実装。`test/e2e/run.ts` で dist を static server でサーブ、headless Chromium を起動し **テスト毎に page.goto + localStorage.clear** で隔離実行 |
| 6 | E2E ハーネス (helpers) | `test/e2e/helpers.ts`: `slowClick` (down → 80ms → up)、`getSceneState` / `getSceneText` (シーン状態取得)、`openShop` / `startGame` (タイトル操作)、`hoverIcon` / `clickPanelBuyButton` / `clickRowBuyButton` / `toggleListMode` (ショップ操作)、`setStorage` / `clearStorage`、座標定数 (ICONS / ROW_BUTTONS) |
| 7 | report013 断言の E2E 化 | `test/e2e/shop.test.ts` (11 テスト) / `test/e2e/main.test.ts` (4 テスト) の **15 テスト** で、report013 の検証項目 (アイコン配置 / バッジ / コスト / パネル位置 / 購入 / 一覧表示 / MAX / 永続 / 速度レベル / 色 / 移動距離 / HP 代用) を恒久化 |
| 8 | package.json | `"test": "vitest run"` / `"test:e2e": "npm run build && tsx test/e2e/run.ts"` を追加。devDependencies に `vitest` / `tsx` / `puppeteer` / `@types/node` を宣言 (puppeteer は従来は extraneous) |
| 9 | tsconfig.json | `include` を `["src", "test"]` に拡張 |
| 10 | README.md | 「テスト」セクションを追加 (`npm run test` / `npm run test:e2e` の説明) |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし) window.__game = game を公開
├── config.ts           # (変更なし)
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # (変更なし)
│   ├── Laser.ts        # (変更なし)
│   └── Item.ts         # (変更なし)
├── scenes/
│   ├── TitleScene.ts   # (変更なし)
│   ├── ShopScene.ts    # (変更なし)
│   └── MainScene.ts    # 変更: 計算ロジックを GameMath に委譲
└── utils/
    ├── CoinStore.ts    # (変更なし)
    ├── UpgradeStore.ts # (変更なし)
    └── GameMath.ts     # 新規: 純ロジック (速度 / 攻撃力 / 間隔 / HP / 色 / 衝突 / アイテムロール)
test/
├── unit/
│   ├── GameMath.test.ts   # 新規
│   ├── UpgradeStore.test.ts # 新規
│   ├── CoinStore.test.ts  # 新規
│   ├── config.test.ts     # 新規
│   └── helpers/
│       └── localStorage.ts # 新規 (in-memory shim)
└── e2e/
    ├── framework.ts   # 新規 (describe/it/expect)
    ├── helpers.ts     # 新規 (操作 / 取得ヘルパー)
    ├── shop.test.ts   # 新規 (ShopScene 11 テスト)
    ├── main.test.ts   # 新規 (MainScene 4 テスト)
    └── run.ts         # 新規 (static server + headless Chromium ランナー)
vitest.config.ts        # 新規
package.json            # 変更: test / test:e2e スクリプト、devDependencies 追加
tsconfig.json           # 変更: include に test を追加
README.md               # 変更: テストセクション追加
```

## 主な技術判断

- **純ロジックの境界**: Phaser 依存なしの計算 (コスト曲線 / レベル計算 / 色補間 / 衝突判定 / アイテムロール) は `GameMath.ts` に抽出しユニットテスト対象。Phaser 依存のコード (シーン / スプライト / ホバー操作) は E2E で検証する。
- **puppeteer v26 の関数引数制限**: `page.evaluate` に関数を引数として渡すと page 側で `undefined` になる (v26 の仕様)。そのため `getSceneState` は selector の `toString()` を文字列化し、page 側で `new Function('scene', 'return (' + source + ')')` で再構築する。また、閉包で外側の変数 (import した `UPGRADE` / `COIN` 等) を参照する selector は使えず、キーを文字列引数として渡す。
- **Headless mouse click のタイミング**: `page.mouse.click` は down+up が 1 フレーム内のため Phaser の `leftButtonDown()` が一度も true にならず purchase がトリガーされない。`slowClick` (down → 80ms → up) を必ず使う。
- **パネル優先 hover の回避**: パネルがホバー中のアイコンの直下に配置されるため、次のアイコンが前パネル内に覆われる場合 (例: 速度アイコン (240,415) が攻撃力パネル (265-425) に重なる) に、そのまま hover するとパネルが切り替わらない。`hoverIcon` は先に中立的な位置 (240, 100) に移動してから图标へ移動する。
- **Scene の isActive()**: Phaser 3.90 では Scene インスタンスに runtime の `isActive()` メソッドがないため、`window.__game.scene.isActive(name)` を使う。
- **E2E はビルド成果物 (dist/) に対して実行**: `npm run build` (tsc --noEmit + vite build) を先行実行し、単一ファイルの dist/index.html を static server でサーブ。テスト毎にページを再読み込み + localStorage をクリアして状態を隔離。
- **Vitest は node 環境**: jsdom ではなく node 環境 + in-memory localStorage shim で、Phaser への依存を回避しつつ `localStorage` をテスト可能に。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **4 ファイル / 49 テストすべて成功** (duration ~0.9s)
- `npm run test:e2e`: **15 テストすべて成功** (ShopScene 11 + MainScene 4)
  - ShopScene: shop クリック → 遷移 / 4 アイコンのひし形配置 / 初期バッジ・コスト / パネル位置 (攻撃力 (240,345) / 速度 (240,535) / HP (150,440)) / 速度 hover パネル / 速度購入 1 回 (90→80、コスト 10→40) / 一覧表示切替 / 一覧モードでの攻撃力購入 (80→60、コスト 40、バッジ 2) / アイコン表示への復帰 / 速度 10 回購入で MAX・11 回目購入不可 / リロード後のコイン永続
  - MainScene: 速度レベル 11 初期化・HUD `SPD: 11` / 攻撃力 3 → `0x5997E9`、攻撃力 4 → `0x6691E1` / 速度レベル 11 で 600ms の移動距離 ~205px / 最大値 (20) 超過分は HP 上昇に代用 (+1/回)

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

- 新機能を実装するたびに、その検証項目を `test/e2e/` に書き足す (本報告の主目的)
- エンティティ (Bullet / Enemy / Item) のロジックが純関数化するにつれてユニットテストに追加
- CI (GitHub Actions 等) での自動実行
- E2E 速度の改善 (並列実行 / ワークャー)

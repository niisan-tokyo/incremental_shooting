# Report 017: アップグレードの追加 (アイテム回収範囲) とボス撃破時のアイテム散らばり

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report016.md (アップグレードショップに貫通弾を追加)

## 目的

- ユーザーの要望:
  - **アップグレードの追加: アイテム回収範囲**
    - アイテムの回収範囲が通常の (1 + 購入回数) 倍になる
    - 必要なコイン数は `10 ** (2 + 購入回数)`。最大購入回数は 5
  - **ボス撃破時のアイテムの散らばり**
    - 現在はボスの描画範囲にランダムに出現し、それ以外はリーダー撃破時のアイテムと同じ挙動
    - 出現アイテムに左右方向の速度ベクトルをランダムに設定し、散らばるようにする
    - アイテムは左右方向の速度を打ち消す方向に加速度が発生し、しばらくしたら左右方向には動かなくなる

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | アップグレード定義 | `config.ts` に `UPGRADE.itemRange` (`maxPurchases: 5`、`coinCost: (_purchases) => 10 ** (2 + purchases)`) を追加。`ITEM.pickupColor` (0x44ffcc) を追加 |
| 2 | 回収範囲計算 | `GameMath.ts` に `getItemPickupRange(purchases)` を追加: `(ITEM.size / 2 + PLAYER.radius) * (1 + purchases)` (通常範囲 (アイテム半径 + 自機半径) の (1+購入回数) 倍) |
| 3 | 保存状態 | `UpgradeStore.ts` の `UpgradeKey` / `UpgradeState` に `itemRange` を追加 (初期値 0)。上限 5 超過の保存値は clamp |
| 4 | 回収判定 | `MainScene.ts` の `updateItems()`: 回収判定を通常範囲 (アイテム半径 + 自機半径) から `getItemPickupRange(upgrades.itemRange)` に変更 (購入回数 0 で既存挙動と同一) |
| 5 | Item エンティティ | `Item.ts` に `vx` (横方向速度, px / sec) を追加 (初期 0)。リーダーアイテムは横方向に動かないまま |
| 6 | ボスアイテムの散らばり | `MainScene.ts` の `dropBossItems()`: 各アイテムに `Phaser.Math.Between(-BOSS.itemVx, BOSS.itemVx)` の横方向速度をランダムに設定。`dropItem()` に任意の `vx` パラメータを追加 |
| 7 | 横方向減速 | `MainScene.ts` の `updateItems()`: `vx` が正のときは `vx - ITEM.vxDecel * dt`、負のときは `vx + ITEM.vxDecel * dt` で速度を打ち消す方向に減速 (0 に到達まで)。`item.x += item.vx * dt` で横方向移動 |
| 8 | 辺へのクランプ | `MainScene.ts` の `updateItems()`: アイテムが画面外の左右に出ようとしたときは横方向速度を 0 にして辺 (`ITEM.size/2` / `GAME_WIDTH - ITEM.size/2`) に止め、消えずに落下させる。下だけ離屏で除去 |
| 9 | 設定値 | `BOSS.itemVx: 100` (px / sec, 横方向速度の上限)、`ITEM.vxDecel: 100` (px / sec^2, 横方向減速) |
| 10 | ショップ UI | `ShopScene.ts` に `itemRange` アップグレードを新規追加。アイコンは攻撃力の左側・HPの上側 (145,225) に配置 (貫通弾 (335,225) と左右対称)。従来の 5 つの位置は変更しない |
| 11 | ショップの行 | 一覧表示モードに 6 行目を追加。従来の 5 行 (ROW_Y 215/310/405/500/590) を 6 種類に収めるため行高を 92→64 にし、行を 205/283/361/439/517/595 に再配置。行内のラベル・説明・回数・コスト位置も調整 |
| 12 | ユニットテスト | `config.test.ts` (itemRange コスト 10^2..10^6 / 上限 5)、`GameMath.test.ts` (`getItemPickupRange` 3 テスト)、`UpgradeStore.test.ts` (itemRange を全状態に反映 + clamp) |
| 13 | E2E テスト | `shop.test.ts` (6 アイコン配置 / 初期コスト / パネル位置 / 1 回購入 / 5 回で MAX)、`main.test.ts` (回収範囲倍率 / 通常は回収されない / ボスアイテムのランダム vx / 横方向減速で止まる / 画面外左右に出ようとした場合は辺に止まり落下) |

## ファイル構成 (変更)

```
src/
├── config.ts           # 変更: UPGRADE.itemRange / BOSS.itemVx / ITEM.vxDecel / ITEM.pickupColor を追加
├── scenes/
│   ├── ShopScene.ts    # 変更: itemRange アイコン (攻撃力左側・HP上側) / 6 行の再配置 / ラベル・説明
│   └── MainScene.ts    # 変更: 回収範囲の適用 / dropItem の vx / dropBossItems のランダム vx / updateItems の横方向減速
├── entities/
│   └── Item.ts         # 変更: vx フィールドを追加
└── utils/
    ├── GameMath.ts     # 変更: getItemPickupRange を追加
    └── UpgradeStore.ts # 変更: UpgradeKey / UpgradeState に itemRange を追加
test/
├── unit/
│   ├── config.test.ts     # 変更: itemRange コスト / 上限
│   ├── GameMath.test.ts   # 変更: getItemPickupRange (3 テスト)
│   └── UpgradeStore.test.ts # 変更: itemRange を全状態に反映 + clamp
└── e2e/
    ├── helpers.ts     # 変更: ICONS / ROW_BUTTONS に itemRange を追加 (ROW_Y 再配置反映)
    ├── shop.test.ts   # 変更: 6 アイコン / itemRange の購入・MAX (3 テスト追加・修正)
    ├── main.test.ts   # 変更: 回収範囲倍率 / ボスアイテムの散らばり (4 テスト追加)
    └── run.ts         # (変更なし)
```

## 主な技術判断

- **回収範囲の解釈**: 「通常の (1 + 購入回数) 倍」の通常範囲は、既存の回収判定 `isColliding(item.x, item.y, ITEM.size/2, player.x, player.y, PLAYER.radius)` が用いていた **アイテム半径 + 自機半径** (16/2 + 12 = 20px) を採用。それを `(1 + 購入回数)` 倍した距離を自機との中心間距離との比較に用いた (`Math.hypot(...) < pickupRange`)。購入回数 0 のときは既存の判定と完全同一 (20px) であり、既存挙動を破らない。
- **横方向減速の方式**: 「左右方向の速度を打ち消す方向に加速度が発生」を定数減速 (摩擦) で表現。`vx > 0` のときは `vx -= ITEM.vxDecel * dt`、`vx < 0` のときは `vx += ITEM.vxDecel * dt` で 0 まで減速 (0 を超過しないように `Math.max/min` でクランプ)。初期速度の最大値 100 px/sec と減速 100 px/sec^2 のため、約 1 秒後に横方向に止まり、移動距離は最大約 50px 程度になる (散らばりのバランス)。
- **リーダーアイテムは不変**: `dropItem(x, y)` は `vx` を省略 (デフォルト 0) するため、リーダー撃破時のアイテムは従来どおり横方向に動かず「リーダー撃破時のアイテムと同じ挙動」を維持。ボスアイテムのみランダム `vx` を付与する。
- **辺へのクランプ (離屏除去の置き換え)**: 横方向に散らばったアイテムが画面外の左右に出ようとしたときは、横方向速度を 0 にして辺 (アイテム全体が画面内になる位置 `ITEM.size/2` / `GAME_WIDTH - ITEM.size/2`) に止め、消えずに落下させる。下だけ離屏で除去する。これにより散らばったアイテムは画面端に残り可視・回収可能になり、画面外に飛んで失われるのを防げる。リーダーアイテム (vx = 0) は x が変わらないため影響なし。
- **Puppeteer v26 の `page.evaluate` の制約**: `page.evaluate` に渡す関数の中で、外側スコープの変数をクローズオーバーするネスト矢印関数はシリアライズできず、ブラウザ内で `ReferenceError: __name is not defined` が発生する。そのためテストコードでは `page.evaluate` 内でのそのようなネスト矢印関数を使わず、`getChildren()` を直接呼び、値の取得はインデックス参照で行う。
- **ショップの配置**: 従来の 5 アイコン (攻撃力 (240,225) / HP (145,320) / 攻撃間隔 (335,320) / 速度 (240,415) / 貫通 (335,225)) は位置を維持。新規の回収範囲は攻撃力の左側・HPの上側 (145,225) に配置し、貫通弾と左右対称な形にした。
- **一覧表示モードの行再配置**: アップグレード 6 種を 640px の画面の行表示に収めるため、行高を 92→64 に縮小し行を詰め (間隔 78px) に再配置した。行の y 座標は既存の E2E ヘルパー `ROW_BUTTONS` と同時に更新した (クリック位置の整合を保つ)。
- **E2E の検証方法**: 回収範囲と散らばりは、`page.evaluate` 内で `dropItem` / `dropBossItems` / `updateItems` を直接呼び、ゲームループを割り込ませずに決定論的に検証した (フレームは固定 delta = 16ms で繰り返し更新)。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 70 テストすべて成功** (duration ~0.8s)
  - 新規: `GameMath.test.ts` getItemPickupRange (3) / `config.test.ts` itemRange (1) / `UpgradeStore.test.ts` (itemRange 反映)
- `npm run test:e2e`: **36 テストすべて成功** (ShopScene 18 + MainScene 10 + Stage selection 7)
  - ShopScene: 6 アイコンが配置される (回収範囲は攻撃力の左側・HPの上側) / 初期コスト表示にコイン: 100 (回収) が含まれる / ホバー時にパネルが (150, 345) に配置される / アイテム回収範囲を 1 回購入するとコイン 100→0・バッジ 1・コスト 100→1000 / アイテム回収範囲を 5 回購入すると MAX 表示・6 目の購入は不可
  - MainScene: itemRange=1 で通常の 20px を超える 30px のアイテムも回収される (得点 +1000) / itemRange=0 で 30px のアイテムは回収されない (既存挙動) / ボス撃破時のアイテムにはランダムな横方向速度が設定される (すべて [-100, 100] 以内・少なくとも 1 個非ゼロ) / ボス撃破アイテムは横方向速度の逆方向に減速し、しばらく後に横方向に止まる / 画面外の左右に出ようとしたアイテムは横方向速度を 0 にして辺に止まり、消えずに落下する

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

- アイテム回収範囲の視覚表現 (回収範囲の円を自機周囲に描画)
- ボス撃破アイテムの散らばり速度の段階的調整 (ボスHP 依存など)
- アイテム回収範囲を他のアイテム種別にも適用する強化 (例: 特定アイテムの回収範囲拡大)

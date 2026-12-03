# Report 016: アップグレードショップに貫通弾を追加

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report015.md (ステージ機能の追加 (タイトル画面のステージ選択 + stage2 のロック解除))

## 目的

- ユーザーの要望: **アップグレードショップに貫通弾を追加**
  - 購入条件: 攻撃力の購入数 3 が前提。それまではグレーになっていて選べない
  - ショップ中の配置: 従来のアップグレードの位置関係は以前のままにしたい。貫通弾は攻撃力の右側・発射間隔の上側に配置 (攻撃力と攻撃間隔を頂点とする外向きの三角形の第 3 頂点)
  - コスト: コイン 100
  - 挙動: アップグレードをクリックしたらポップアップが出続けるようにしたい
- 貫通弾の仕様:
  - 購入後はユーザーの攻撃が貫通弾になる
  - 貫通弾が敵にヒットしたとき、攻撃力 - HP > 0 であれば弾は消滅せず、新たに (攻撃力 - HP) / 2 を攻撃力として再設定して直進を継続する

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | アップグレード定義 | `config.ts` に `UPGRADE.penetrate` (`maxPurchases: 1`、`coinCost: (_purchases) => 100`) を追加。`BULLET.penetrateColor` (0x44ffff) を追加 |
| 2 | 保存状態 | `UpgradeStore.ts` の `UpgradeKey` / `UpgradeState` に `penetrate` を追加 (初期値 0)。上限 1 超過の保存値は clamp |
| 3 | 弾丸エンティティ | `Bullet.ts` に `attack` (命中ダメージ) と `penetrate` (貫通弾フラグ) を追加。貫通弾は `penetrateColor` で描画 |
| 4 | 貫通ダメージ計算 | `GameMath.ts` に `getPenetrateAttack(attack, hp)` を追加: `Math.max(1, Math.floor((attack - hp) / 2))` (最低 1) |
| 5 | 発射 | `MainScene.ts` の `tryShoot()`: `upgrades.penetrate > 0` のとき `penetrate: true` で発射。攻撃力は `getAttackPower()` を弹に付与 |
| 6 | 貫通判定 | `MainScene.ts` の `handleCollisions()`: 弾の `attack` を敵に適用。`bullet.penetrate && bullet.attack > 敵のHP` (ヒット前の HP) のときは弾を保持し `getPenetrateAttack` で攻撃力を再設定。そうでない場合は弾を除去 (既存挙動) |
| 7 | HUD | `updateAttackText()`: 貫通弾購入時は `| PEN` を追加表示 |
| 8 | ショップ UI | `ShopScene.ts` に `penetrate` アップグレードを新規追加。従来の 4 つ (攻撃力 (240,225) / HP (145,320) / 攻撃間隔 (335,320) / 速度 (240,415)) は既存のひし形の頂点を維持。貫通弾は攻撃力の右側・攻撃間隔の上側に (335,225) に配置 |
| 9 | 購入ゲート | `isLocked()`: `penetrate` は `upgrades.attackPower < 3` のときロック。ロック時はアイコンがグレー (0x555555) に再描画されホバー不可、一覧行もグレーで「購入不可」。`purchase()` はロック時早期 return |
| 10 | E2E ヘルパー | `helpers.ts` に `getIconColor()` (Phaser Graphics の commandBuffer からアイコンの塗り込み色を読む) と貫通弾のアイコン / 行ボタン座標を追加 |
| 11 | ユニットテスト | `config.test.ts` (penetrate コスト 100 / 上限 1)、`GameMath.test.ts` (`getPenetrateAttack` 4 テスト)、`UpgradeStore.test.ts` (penetrate を全状態に反映) |
| 12 | E2E テスト | `shop.test.ts` (配置 / グレーアウト / 選択不可 / 3 回購入後の購入 / MAX / クリックでポップアップが継続表示)、`main.test.ts` (貫通弾の発射・貫通継続・非貫通弾の消滅) |
| 13 | ポップアップ継続表示 | `ShopScene.ts` に `pinnedPanel` を追加。アイコンクリックで固定 (ホバー離れても表示維持)、パネル外クリックで解除。購入ボタン (パネル内) のクリックでは変更しない。`create()` で `iconWasDown` を現在の down 状態で初期化し、シーン遷移時の継続 down を誤認しない |

## ファイル構成 (変更)

```
src/
├── config.ts           # 変更: UPGRADE.penetrate / BULLET.penetrateColor を追加
├── scenes/
│   ├── ShopScene.ts    # 変更: 貫通弾アイコン (攻撃力右側・攻撃間隔上側) / グレーアウト / 購入ゲート / クリックでパネル固定
│   └── MainScene.ts    # 変更: 貫通弾の発射・貫通判定・HUD (PEN)
├── entities/
│   └── Bullet.ts       # 変更: attack / penetrate フィールドを追加
└── utils/
    ├── GameMath.ts     # 変更: getPenetrateAttack を追加
    └── UpgradeStore.ts # 変更: UpgradeKey / UpgradeState に penetrate を追加
test/
├── unit/
│   ├── config.test.ts     # 変更: penetrate コスト / 上限
│   ├── GameMath.test.ts   # 変更: getPenetrateAttack (4 テスト)
│   └── UpgradeStore.test.ts # 変更: penetrate を全状態に反映
└── e2e/
    ├── helpers.ts     # 変更: getIconColor / 貫通弾の座標
    ├── shop.test.ts   # 変更: 配置 / グレーアウト / 購入ゲート (3 テスト追加) / ポップアップ継続表示 (2 テスト追加)
    ├── main.test.ts   # 変更: 貫通弾の挙動 (3 テスト追加)
    └── run.ts         # (変更なし)
```

## 主な技術判断

- **貫通の判定基準**: 「攻撃力 - HP > 0」の HP は**ヒット前の敵 HP** を採用する。弾はまず自分の攻撃力を敵に適用し、その攻撃力が敵の HP を上回った場合のみ、剰余の半分 (floor) を新しい攻撃力として直進を継続する。攻撃力が HP 以下なら既存の「弾消滅」挙動を維持。
- **新しい攻撃力の下限**: (攻撃力 - HP) / 2 が 0.5 になる場合 (攻撃力 - HP = 1) は floor で 0 になるが、攻撃力 0 の弾は無意味なため `Math.max(1, ...)` で最低 1 に丸める。
- **弾が攻撃力を持つ**: 従来は `handleCollisions()` が `getAttackPower()` を毎回参照していたが、貫通弾は命中ごとに攻撃力が減衰するため、発射時に弾に `attack` を付与し、その値を使う。
- **ショップの配置**: 従来の 4 アップグレード (攻撃力 (240,225) / HP (145,320) / 攻撃間隔 (335,320) / 速度 (240,415)) は既存のひし形の頂点をそのまま維持。貫通弾は攻撃力の右側・攻撃間隔の上側に (335,225) に配置 (攻撃力と攻撃間隔を頂点とする外向き三角形の第 3 頂点)。既存の E2E 断言 (hp / speed 座標) を壊さないようにした。
- **クリックでポップアップが継続表示**: アップグレードアイコンをクリックすると `pinnedPanel` に固定し、ホバーが離れてもパネルを表示し続ける。パネル外 (空白) をクリックすると固定を解除して隠す。購入ボタン (パネル内) のクリックでは固定状態を変えない。シーン開始時にポインタが既にかかっている down を誤認しないよう `iconWasDown` を現在の down 状態で初期化している。
- **ロック状態の表現**: `isLocked()` は `upgrades.attackPower < 3` で判定。ロック時は `drawIcon()` / `drawRowCircle()` でアイコンをグレー (0x555555) に再描画し、`getHoveredIcon()` ではロックキーをスキップしてホバー (パネル表示) を無効化する。これで「グレーになっていて選べない」を表現。
- **アイコンの塗り込み色の断言**: Phaser `Graphics` の塗り込み色はパブリック プロパティとして保持されないため、E2E では `commandBuffer` (FILL_STYLE コマンド) から色を読む `getIconColor()` を実装した。
- **貫通弾の購入は 1 回**: `maxPurchases: 1` で MAX 表示・再購入不可。購入後は永続 (UpgradeStore) で攻撃が貫通弾になる。
- **E2E の貫通検証**: `tryShoot()` を直接呼び、生成した弾を既存の敵の上に配置して `handleCollisions()` を一度だけ実行することで、実機状態を壊さずに貫通計算を正確に検証した (冷却時間回避のため `lastShotTime` を設定)。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 65 テストすべて成功** (duration ~1s)
  - 新規: `GameMath.test.ts` getPenetrateAttack (4) / `config.test.ts` penetrate (1)
- `npm run test:e2e`: **29 テストすべて成功** (ShopScene 16 + MainScene 6 + Stage selection 7)
  - ShopScene: 攻撃力 3 回未満のときは貫通弾はグレーで選択不可 (ホバー不可 / 一覧でクリックしてもコイン不変) / 攻撃力 3 回購入後に貫通弾が選択可能になり 100 コインで購入可能 / 貫通弾は 1 回だけ購入可能 (MAX) / アップグレードアイコンをクリックするとポップアップが継続表示される (ホバー離れでも維持) / 固定したポップアップはパネル外 (空白) のクリックで消える
  - MainScene: 貫通弾購入後は発射した弾が貫通弾になる (HUD に PEN) / 貫通弾は攻撃力 > 敵HP で敵を貫通し (攻撃力 - HP) / 2 を攻撃力で直進を継続 / 非貫通弾は命中時に消滅する (既存挙動不変)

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

- 貫通弾の攻撃力減衰を視覚的に表現する (弾の色 / サイズが減衰に応じて変化)
- 貫通弾の攻撃力減衰時の表示 (弾の上に現在の攻撃力を表示)
- 貫通弾の複数同時持有 (攻撃力レベルに依存する貫通回数など)

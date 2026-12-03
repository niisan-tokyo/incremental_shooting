# Report 018: アップグレードの追加 (同時発射 / ドローン)

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report017.md (アップグレードの追加 (アイテム回収範囲) とボス撃破時のアイテム散らばり)

## 目的

- ユーザーの要望:
  - **アップグレードの追加: 同時発射 (spread)**
    - 一度の発射で出す弾丸数が増え、`2 * 購入回数 + 1` 発 (1 発 → 3 発 → 5 発)
    - 弾は前方 60 度の範囲に等間隔で並ぶ (中央を向いている方向に置く)
    - 必要なコイン数は `5 * 10 ** (2 + 2 * 購入回数)`。最大購入回数は 2
  - **アップグレードの追加: ドローン**
    - 購入ごとに 1 つずつ、自機に追従するドローンを追加 (当たり判定なし)
    - ドローンは自機の 5 フレーム前の位置に追従する
    - 自機が発射したとき、ドローンは自機と同数の弾 (同じ角度・攻撃力・貫通) を自機の位置から発射する
    - 必要なコイン数は `5 * 10 ** (2 + 2 * 購入回数)`。最大購入回数は 5

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 同時発射のアップグレード定義 | `config.ts` に `UPGRADE.spread` (`maxPurchases: 2`、`coinCost: (_purchases) => 5 * 10 ** (2 + 2 * purchases)`) を追加。`BULLET.spreadAngle: 60` (度) を追加 |
| 2 | ドローン定義 | `config.ts` に `DRONE` (`followDelayFrames: 5`、`radius: 5`、`color: 0x44ff99`) を追加 |
| 3 | ドローンのアップグレード定義 | `config.ts` に `UPGRADE.drone` (`maxPurchases: 5`、`coinCost: (_purchases) => 5 * 10 ** (2 + 2 * purchases)`) を追加 |
| 4 | 弾丸数計算 | `GameMath.ts` に `getSpreadCount(purchases)` を追加: `2 * purchases + 1` |
| 5 | 角度オフセット計算 | `GameMath.ts` に `getSpreadAngle(index, count)` を追加: 前方 60 度の範囲に N 発を等間隔で並べる (ラジアン、中央を向いている方向に置く、count <= 1 で 0) |
| 6 | 保存状態 | `UpgradeStore.ts` の `UpgradeKey` / `UpgradeState` に `spread` / `drone` を追加 (初期値 0)。上限超過の保存値は clamp |
| 7 | Drone エンティティ | `entities/Drone.ts` を新規作成: `Phaser.GameObjects.Arc` を継承 (半径 5、色 0x44ff99、depth 50)。当たり判定なし |
| 8 | ドローンの生成 | `MainScene.ts` の `create()`: `upgrades.drone` 個分、自機の生成位置 (`GAME_WIDTH/2`, `PLAYER.spawnY`) に Drone を生成 |
| 9 | ドローンの追従 | `updateDrones()`: ドローン i は自機の `(i+1) * 5` フレーム前の位置を移動 (純粋な遅延コピー)。`pushPlayerHistory()` で各フレームの自機位置を記録し、履歴は `followDelayFrames * (maxPurchases + 1) + 1` で制限 |
| 10 | 同時発射 | `tryShoot()`: `getSpreadCount(spread)` 発を、`player.rotation + getSpreadAngle(i, count)` の方向に自機位置から発射 |
| 11 | ドローンの発射 | `tryShoot()`: 各ドローンは自機と同数の弾 (同一角度オフセット・同一 penetrate) をドローン位置から発射 |
| 12 | 弾発射ヘルパー | `spawnBullet(x, y, angle, penetrate)` を抽出 (弾は 20px 前方の位置に生成、速度 `BULLET.speed`) |
| 13 | HUD | `updateAttackText()` に `SPR: <弾丸数>` / `DRN: <ドローン数>` を追加 |
| 14 | リスタート | `restart()`: ドローンの位置を自機の生成位置にリセットし、`playerHistory` をクリア |
| 15 | ショップ UI | `ShopScene.ts` に `spread` / `drone` を追加。アイコンは spread (145,415) = 速度の左側・HPの下側、drone (335,415) = 速度の右側・攻撃間隔の下側。従来の 6 つの位置は変更しない |
| 16 | ショップの行 | 一覧表示モードに 8 行目まで追加。アップグレード 8 種類を収めるため行高を 64→50 にし、行を 190/245/300/355/410/465/520/575 に再配置 |
| 17 | ユニットテスト | `config.test.ts` (spread/drone コスト / 上限)、`GameMath.test.ts` (`getSpreadCount` / `getSpreadAngle`)、`UpgradeStore.test.ts` (spread/drone を全状態に反映 + clamp) |
| 18 | E2E テスト | `shop.test.ts` (8 アイコン / 初期コスト / 同時発射 1 回購入 / 同時発射 2 回で MAX / ドローン 1 回購入 / ドローン 5 回で MAX / ホバーパネル)、`main.test.ts` (同時発射の弾丸数 / 60 度角度 / ドローンの生成数 / ドローンの追従 / ドローンの発射 / HUD SPR / DRN) |

## ファイル構成 (変更)

```
src/
├── config.ts           # 変更: UPGRADE.spread / UPGRADE.drone / BULLET.spreadAngle / DRONE を追加
├── scenes/
│   ├── ShopScene.ts    # 変更: spread / drone アイコン / 8 行の再配置 / ラベル・説明
│   └── MainScene.ts    # 変更: ドローン生成 / updateDrones / pushPlayerHistory / tryShoot の同時発射・ドローン発射 / spawnBullet / HUD
├── entities/
│   └── Drone.ts        # 新規: ドローンエンティティ
└── utils/
    ├── GameMath.ts     # 変更: getSpreadCount / getSpreadAngle を追加
    └── UpgradeStore.ts # 変更: UpgradeKey / UpgradeState に spread / drone を追加
test/
├── unit/
│   ├── config.test.ts     # 変更: spread / drone コスト / 上限
│   ├── GameMath.test.ts   # 変更: getSpreadCount / getSpreadAngle
│   └── UpgradeStore.test.ts # 変更: spread / drone を全状態に反映 + clamp
└── e2e/
    ├── helpers.ts     # 変更: ICONS / ROW_BUTTONS に spread / drone を追加 (ROW_Y 再配置反映)
    ├── shop.test.ts   # 変更: 8 アイコン / 同時発射・ドローンの購入・MAX (複数テスト追加)
    ├── main.test.ts   # 変更: 同時発射 / ドローン (5 テスト追加)
    └── run.ts         # (変更なし)
```

## 主な技術判断

- **同時発射の角度**: N 発を前方 60 度の範囲に等間隔に並べる。i 番目 (0 始まり) のオフセットは `(index - (count-1)/2) * (60° / (count-1))`。中央の弾 (index = (count-1)/2) が向いている方向を向く。count = 1 のときはオフセット 0 (同時発射なし) であり、既存挙動と同一。
- **同時発射は 1 回の攻撃として扱う**: 同時発射でも `lastShotTime` は 1 回だけ更新するため、攻撃間隔の冷却は弾丸数で増えず、1 回の発射として扱われる。
- **ドローンは純粋な遅延コピー**: 各ドローンは自機の位置履歴から `(i+1) * 5` フレーム前の位置を参照する (前のドローンを経由する連鎖ではなく、単一の自機位置履歴から計算)。これにより、ドローン i は常にドローン i-1 より 5 フレーム遅れて追従し、連鎖的な追従になる。履歴が足りない場合は最も古い位置、履歴が空なら現在の位置を返す。
- **ドローンは自機と同一の弾**: ドローンは自機の spread 数・角度オフセット・攻撃力・貫通を再現し、唯一異なるのは発射位置 (ドローン位置) である。これにより「自機と同数の弾を発射」する要件を満たす。
- **履歴の長さ**: `followDelayFrames * (maxPurchases + 1) + 1` まで保持する。最後のドローンは `maxPurchases * 5` フレームの履歴が必要であり、これを保証する。
- **コスト曲線**: 同時発射・ドローンはともに `5 * 10 ** (2 + 2 * purchases)` と急激に上がる (500 / 50000 / 5,000,000 / ...)。これにより、ドローンの 5 回までの購入コストも合理的に抑えられる。
- **E2E の検証方法**: アップグレードは `MainScene` の `create()` で読むため、異なるアップグレード値をテストするには各回 `page.reload()` + `waitForGameReady` + `startGame` でリロードして起動する。これにより (1) localStorage の変更が実行中ゲームに反映されない問題、(2) 実行中は MainScene 上であり、startGame のクリック (タイトル画面の開始ボタン位置) が誤発射を誘発する問題を避ける。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 77 テストすべて成功** (duration ~0.9s)
  - 新規: `GameMath.test.ts` getSpreadCount / getSpreadAngle / `config.test.ts` spread / drone (コスト + 上限) / `UpgradeStore.test.ts` (spread / drone 反映 + clamp)
- `npm run test:e2e`: **48 テストすべて成功** (ShopScene 24 + MainScene 18 + Stage selection 6)
  - ShopScene: 8 アイコンが配置される (同時発射は速度の左側、ドローンは速度の右側) / 初期コスト表示にコイン: 500 (同時発射 / ドローン) が含まれる / 同時発射を 1 回購入するとコイン 500→0・バッジ 1・コスト 500→50000 / 同時発射を 2 回購入すると MAX 表示・3 目の購入は不可 / ドローンを 1 回購入 / ドローンを 5 回購入すると MAX 表示・6 目の購入は不可 / ホバーパネルは正しく配置・説明・コスト表示
  - MainScene: 同時発射の弾丸数は 2*購入回数+1 (spread=0: 1発 / spread=1: 3発 / spread=2: 5発) / 同時発射の弾は前方 60 度に等間隔 (±30 度) / ドローンの生成数は購入回数 (drone=2 で 2 個) / ドローンは自機の 5 フレーム前の位置に追従 / ドローンは自機と同数の弾を発射 (drone=1 / spread=1 で計 6 発) / 同時発射・ドローンを購入すると HUD に SPR / DRN が表示される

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

- 同時発射の視覚表現 (発射時の弾軌跡や音の表現)
- ドローンを独立した攻撃力 / 同時発射を持つ強化 (自機と同一でなくてよい場合)
- ドローンの攻撃間隔を独立して調整する強化

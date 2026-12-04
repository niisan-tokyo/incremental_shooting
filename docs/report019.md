# Report 019: バランス調整 (アップグレード購入価格)

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report018.md (アップグレードの追加 (同時発射 / ドローン))

## 目的

- ユーザーの要望:
  - **アップグレードの購入価格の変更**
    - 攻撃力、HP、攻撃間隔の各必要コイン数を `2 ** 購入回数` に変更
    - ドローンの購入価格を `5 * 10 ** (2 + 購入回数)` に変更

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 攻撃力の購入価格変更 | `config.ts` の `UPGRADE.attackPower.coinCost` を `10 * 2 ** purchases` → `2 ** purchases` に変更 |
| 2 | HP の購入価格変更 | `config.ts` の `UPGRADE.hp.coinCost` を `10 * 2 ** purchases` → `2 ** purchases` に変更 |
| 3 | 攻撃間隔の購入価格変更 | `config.ts` の `UPGRADE.attackInterval.coinCost` を `5 * 10 ** (1 + purchases)` → `2 ** purchases` に変更 |
| 4 | ドローンの購入価格変更 | `config.ts` の `UPGRADE.drone.coinCost` を `5 * 10 ** (2 + 2 * purchases)` → `5 * 10 ** (2 + purchases)` に変更 |
| 5 | ユニットテスト | `config.test.ts` (attackPower / hp / attackInterval / drone のコスト期待値を新曲線に更新) |
| 6 | E2E テスト | `shop.test.ts` (初期コスト表示 / 攻撃力・速度・貫通弾の購入コイン計算 / ドローン購入コスト表示を新曲線に更新) |

## ファイル構成 (変更)

```
src/
└── config.ts           # 変更: UPGRADE.attackPower / hp / attackInterval / drone の coinCost を更新
test/
├── unit/
│   └── config.test.ts  # 変更: コスト期待値の更新
└── e2e/
    └── shop.test.ts    # 変更: コスト表示・購入コイン計算の期待値を更新
```

## 主な技術判断

- **攻撃力 / HP / 攻撃間隔**: `2 ** purchases` で 1 / 2 / 4 / 8 / 16 / ... と購入回数ごとに倍増。以前は攻撃力・HP が `10 * 2 ** purchases` (10 倍)、攻撃間隔は `5 * 10 ** (1 + purchases)` (10 倍ずつ) で、今回はいずれも `2 ** purchases` に統一された。
- **ドローン**: `5 * 10 ** (2 + purchases)` で 500 / 5,000 / 50,000 / 500,000 / 5,000,000 / 50,000,000 になる。5 回全購入の合計は 5,555,550 コイン (以前は 5 * 10^(2+2p) で約 505 億)。
- **変更していないアップグレード**: speed (`10 * 4 ** purchases`)、penetrate (固定 100)、itemRange (`10 ** (2 + purchases)`)、spread (`5 * 10 ** (2 + 2 * purchases)`) はコスト曲線を維持。
- **ショップ UI の変更なし**: `ShopScene.ts` は購入時に `config.coinCost(purchases)` を動的に読むため、設定を更新するだけでコスト表示 (アイコン下・ホバーパネル・一覧行) が自動で追従する。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 77 テストすべて成功** (duration ~0.9s)
- `npm run test:e2e`: **48 テストすべて成功** (ShopScene 24 + MainScene 18 + Stage selection 6)
  - ShopScene: 初期コスト表示は コイン: 1 (攻撃/HP/間隔) / コイン: 10 (速度) / コイン: 100 (貫通) / コイン: 100 (回収) / コイン: 500 (同時発射/ドローン) / 攻撃力 1 回購入でコイン 100→99 / 一覧モードで攻撃力 1 回購入 (購入回数 1) で 80→78、次コスト コイン: 4 / 攻撃力 3 回購入 (1 + 2 + 4 = 7) で 1000→993、貫通弾購入で 993→893 / ドローンを 1 回購入でコスト 500→5000 / ドローンを 5 回購入すると MAX 表示・6 目の購入は不可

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

- 新しいコスト曲線とコイン獲得速度 (スコア割算) のバランスをさらに調整する
- 攻撃力 / HP / 攻撃間隔の無制限購入でコインがすぐには追いつかないよう、コイン蔏剐のバランスも見直す

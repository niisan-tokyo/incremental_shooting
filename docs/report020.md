# Report 020: メインステージの HUD / ボスHPバーの修正

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report019.md (バランス調整 (アップグレード購入価格))

## 目的

- ユーザーの要望:
  - **スコアのみ上に残したまま、HP などの表示を下に移動**
  - **表示するユーザーの強化状態は、HP, ATK, SPD, INT のみにする**
  - **ボス出現時の体力バーを画面端から端まで伸ばし、色を黄緑色にする**

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | HP / 強化状態表示を画面下側に移動 | `MainScene.ts` の `create()`: `hpText` を (12, 38) → (12, GAME_HEIGHT - 38)、`attackText` を (12, 64) → (12, GAME_HEIGHT - 12) に変更。`scoreText` は (12, 12) のままである |
| 2 | 強化状態表示を HP / ATK / SPD / INT のみに | `updateAttackText()`: `ATK / SIZE / INT / SPD / SPR / DRN / PEN` → `ATK / SPD / INT` の表示に変更。HP は `hpText` で表示されるため、画面には HP / ATK / SPD / INT のみが表示される |
| 3 | ボスHPバーを画面端から端まで | `create()`: `bossHpBarBg` / `bossHpBarFill` を (12, 88, GAME_WIDTH - 24, 10) → (0, 88, GAME_WIDTH, 10) に変更。`updateBossHpBar()` の_fill 幅を `(GAME_WIDTH - 24) * ratio` → `GAME_WIDTH * ratio` に変更 |
| 4 | ボスHPバーの色を黄緑色に | `bossHpBarFill` の塗り込み色を `BOSS.color` (0xff2288) → `0x9acd32` (黄緑色) に変更 |
| 5 | E2E テスト | `main.test.ts`: PEN の HUD 判定を削除 (貫通弾の検証は弾体の `penetrate` 保持に集約)、SPR / DRN の HUD テストを削除 (表示を削除)、新規テスト 3 つ追加 (スコア上 / HP 下への移動、HUD は HP / ATK / SPD / INT のみ、ボスHPバーは全幅・黄緑色) |

## ファイル構成 (変更)

```
src/
└── scenes/
    └── MainScene.ts    # 変更: HUD 配置 / 強化状態表示の縮小 / ボスHPバー (全幅・黄緑色)
test/
└── e2e/
    └── main.test.ts    # 変更: 旧 HUD テストの削除・新規テスト 3 つ追加
```

## 主な技術判断

- **HUD の配置**: スコアのみ (12, 12) に固定し、`hpText` / `attackText` は画面下側 (12, GAME_HEIGHT - 38) / (12, GAME_HEIGHT - 12) に配置。プレイヤーの移動範囲は `[PLAYER.radius, GAME_HEIGHT - PLAYER.radius]` に clamp されるため、テキストとの重なりは視覚的なもののみである。
- **強化状態表示**: 自機の状態表示は HP / ATK / SPD / INT の 4 項目に絞る。SIZE (弾丸サイズ)、SPR (同時発射)、DRN (ドローン)、PEN (貫通) の表示は削除 (これらの挙動自体は変更なく維持)。
- **ボスHPバー**: 全幅 (x = 0、幅 GAME_WIDTH) かつ塗り込み色を黄緑色 (0x9acd32) に変更。背景色は 0x333333 のまま。Phaser の Rectangle は塗り込み色を `fillColor` プロパティに保持するため、E2E では `bossHpBarFill.fillColor` を検証。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 77 テストすべて成功** (duration ~0.9s)
- `npm run test:e2e`: **50 テストすべて成功** (ShopScene 24 + MainScene 20 + Stage selection 6)
  - 新規: スコアは上に残ったまま・HP / 攻撃力表示は画面下側に移動 / HUD の強化状態表示は HP / ATK / SPD / INT のみ (SIZE / SPR / DRN / PEN なし) / ボスHPバーは画面端から端まで・色は黄緑色 (0x9acd32)
  - 削除: 同時発射・ドローンを購入すると HUD に SPR / DRN が表示される (表示を削除したため) / 貫通弾テストの HUD PEN 判定 (弾体の penetrate 判定のみで検証)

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

- HP / 強化状態表示のフォント色や配置 (例: 右下配置) の微調整
- ボスHPバーに HP 数やラベルを併せ表示する
- スコア表示の更新頻度 (スコアが増加するたびに setText) の調整

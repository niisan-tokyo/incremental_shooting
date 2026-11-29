# Report 001: 縦スクロールシューティング ゲーム実装

- 日付: 2026-11-29
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 画面: 480 x 640、背景は黒に近い宇宙空間 (#050510、星のスクロール背景)

## 目的

画像アセットを一切使わず、Phaser の Graphics API とプリミティブ図形だけで、
縦スクロールシューティングゲームの最小プロトタイプを実装し、
`npm run build` で TypeScript の型エラーがないことを確認する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 480x640、黒に近い宇宙空間の背景 | `src/config.ts` に画面サイズ定数、背景色 `0x050510`。Graphics で描画した星が下方向にスクロール |
| 2 | 自機を画面下部に配置。WASD/矢印キーで移動。向きはマウスカーソルに向く | 青い三角形 (Graphics) を (240, 560) に配置。移動は 4 方向キー + WASD、画面外への移動は Clamp で防止。毎フレーム `mousePointer` 方向へ回転 |
| 3 | 左クリックまたはスペースで向き方向に弾丸を発射 | `update` 内で `space.isDown` / `mousePointer.leftButtonDown()` をチェック。射撃冷却 180ms。弾は `Bullet` クラス (Arc 形状) が直線移動 |
| 4 | 画面上方から敵機 (赤い図形) がランダムに定期的に出現し、自機へ移動 | 1100ms 間隔で上方 (x ランダム) から赤い三角形 (add.triangle) を生成。毎フレーム自機方向へ追跡 (速度 90 px/s) |
| 5 | 自機の弾が敵に当たれば両消滅し、スコア +100 | 円碰撞検出 (半径: 弾 4px / 敵 12px) で命中判定。画面左上に "Score: N" を表示 |
| 6 | 敵と自機接触で "GAME OVER" を画面中央に表示。Rキーでリスタート | 接触時に弾・敵を破棄し "GAME OVER" と "Rキーでリスタート" を中央表示。R キーでスコア・位置・状態を初期化して再開 |

## ファイル構成

```
src/
├── index.ts            # Phaser.Game の起動 (480x640, 背景色, シーン登録)
├── config.ts           # 画面サイズ、速度、サイズ、カラー、冷却時間などの定数
├── entities/
│   └── Bullet.ts       # 弾丸 (Phaser.GameObjects.Arc のサブクラス, 速度保持)
└── scenes/
    └── MainScene.ts    # ゲーム本体 (入力・移動・発射・追跡・碰撞・生成・終了/リスタート)
```

## 技術方針

- 外部アセット不使用。すべて Graphics API (`fillStyle` / `moveTo` / `lineTo` / `fill` / `fillCircle` など) やプリミティブ図形 (`add.triangle`、`Arc`) で描画。
- Physics プラグインは使わず、円碰撞は手動で実装 (`isColliding`)。
- 速度・生成間隔などの調整は `src/config.ts` に集約。
- dev サーバーは `0.0.0.0` でバインド (`vite.config.ts` の `server.host`) で、コンテナ外からのアクセスに対応。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 主な技術判断

- インストールされた Phaser 3.90.0 の型定義は通常版と一部異なるため、以下に合わせて実装した。
  - `Graphics` は `setFillColor` ではなく `fillStyle(color, alpha)`
  - `add.circle()` は `Phaser.GameObjects.Arc` を返す
  - `input.keyboard` は nullable (`KeyboardPlugin | null`)
  - `getChildren()` は `GameObject[]` を返すため、`Transform` コンポーネントのキャストを使用
  - `Scene` に `clock` プロパティは無く、時計は `this.time.now`
- 弾の移動はグループの child update に頼らず、シーン側で delta ベースに手動更新 (更新の順序が明示的になるため)。

## 今後の拡張候補 (参考)

- 敵の速度や生成間隔の段階的な上昇 (難易度アップ)
- 接触効果音・発射音 (WebAudio)
- パワールアップやライフ表示
- ゲームオーバー時の最高スコア保存 (localStorage)

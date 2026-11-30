# Report 002: 時間経過による難易度上昇の実装

- 日付: 2026-11-30
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report001.md (縦スクロールシューティングの最小プロトタイプ)

## 目的

ゲームの進行中に時間経過に応じて難易度を上げる処理を実装する。
初回から以下のように調整したい:

- **N秒ごとに敵の体力 (必要な攻撃ヒット数) が上昇**
- **敵撃破時の取得スコアは敵の体力に比例する**
- **M秒ごとに敵の生成頻度が 10% 上昇**

最初は `N = 60`, `M = 30` で始め、必要に応じて調整する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | N秒ごとに敵の体力が上昇 | `DIFFICULTY.hpStepSeconds = 60`。`updateDifficulty()` で経過時間を累積し、`enemyHp = baseHp + hpLevel` を更新。適用は**新規生成敵**のみ (既存敵は保持) |
| 2 | スコアは敵の体力に比例 | `SCORE_PER_HIT = 100`、撃破時に `score += hp * SCORE_PER_HIT` (hp は撃破時の体力)。初期 HP=1 なので従来の +100 と同値 |
| 3 | M秒ごとに生成頻度 10% 上昇 | `DIFFICULTY.spawnStepSeconds = 30`, `spawnRateStep = 0.1`。生成間隔を `spawnInterval = 1100 / 1.1^level` に更新。`updateSpawning()` はインスタンス側の一時的な `this.spawnInterval` を使用 |
| 4 | 敵を HP を持つオブジェクト化 | 新規 `src/entities/Enemy.ts`。`Phaser.GameObjects.Triangle` を継承し `hp` を保持 (Bullet クラスと同様のパターン) |
| 5 | リスタート時の初期化 | `restart()` でスコア・生成タイマー・難易度状態 (経過時間・HP・生成間隔・各レベル) をすべて初期化 |

## ファイル構成 (変更・新規)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: baseHp / SCORE_PER_HIT / DIFFICULTY を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   └── Enemy.ts        # 新規: 敵 (Triangle を継承, hp を保持)
└── scenes/
    └── MainScene.ts    # 変更: 難易度更新・HP判定・生成・リスタート
```

## 設定 (src/config.ts)

```ts
export const ENEMY = {
  speed: 90, // px / sec
  radius: 12,
  color: 0xff4444,
  spawnInterval: 1100, // ms
  baseHp: 1,
};

export const SCORE_PER_HIT = 100; // 敵のHP 1あたり得点 (スコアはHPに比例)

export const DIFFICULTY = {
  hpStepSeconds: 60, // N秒ごとに敵のHP (+1) が上昇
  spawnStepSeconds: 30, // M秒ごとに敵の生成頻度 (+10%) が上昇
  spawnRateStep: 0.1, // 1ステップあたりの生成頻度上昇率 (10%)
};
```

難易度の調整はこれら定数のみ。

## 主な技術判断

- **HP上昇の範囲**: 新規生成敵にのみ適用。進行中敵の HP は保持する (設計判断として単純かつ予期しやすい)。
- **生成頻度の上昇の定義**: 「頻度 10% 上昇」を厳密に `rate * 1.1` とし、間隔は `1100 / 1.1^level` で計算 (間隔 ×0.9 とは微妙に異なるが、頻度ベースの定義を採用)。
- **敵のクラス化**: `add.triangle()` の代わりに `Enemy` クラスを継承して生成。`hp` の保持を型安全に行えるため。
- **難易度の状態管理**: `difficultyTime` (ms) を `update()` で `delta` を加算して累積。`Math.floor(difficultyTime / stepMs)` からレベルを導き、レベル増時のみ値を更新 (毎フレームの再計算を回避)。

## 発見したバグと修正

- **症状**: 敵が描画されず「透明」に見えた。
- **原因**: `Group.add(child, addToScene)` の第2引数 `addToScene` はデフォルト **false**。`new Enemy(...)` で手動生成した敵を `this.enemies.add(enemy)` (第2引数なし) としたため、グループの children には登録されたが**ディスプレイリストには追加されず、描画されなかった**。
  - 元のコードは `this.add.triangle()` (ファクトリ) を呼んでいた。ファクトリは内部で `displayList.add(...)` を先に行うため描画されていた。
- **修正**: `this.enemies.add(enemy, true)` に変更 (`this.bullets.add(bullet, true)` と同じパターン)。
- **検証**: ヘッドレス Chromium でゲームを起動し、敵がディスプレイリストに登録され、カンバス上に赤像素 (0xff4444) が実際に描画されることを確認。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- 敵の HP を画面に可視化 (バー表示)
- 難易度で敵の速度も上昇させる
- 生成頻度の下限 (間隔の下限値) を設ける
- 接触効果音・発射音 (WebAudio)
- パワールアップやライフ表示
- ゲームオーバー時の最高スコア保存 (localStorage)

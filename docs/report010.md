# Report 010: 最終ボスとゲームクリア、敵の回避性強化

- 日付: 2026-12-02
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report009.md (ボス出現演出とバランス調整)

## 目的

- 3回目のボス (最終ボス) の体力を通常ボスの 2 倍にする
- 3回目のボスを撃破すると **game clear** となり、ゲームを終了する (扱いは game over と同じ)
- game clear 時には中央に今回の取得スコアを表示する
- ボス以外の敵は自機に向かって来るが、下方向の速度が一定以下にならないようにして自機が回避できるようにする
- 敵が画面の下端に衝突すると消失する (この消失は撃破数・スコアに算入しない)

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 3回目のボスの体力を 2 倍 | `bossCount` (出現したボス数) をトラッキング。`spawnBoss()` で `bossCount` を増やし、`bossCount === FINAL_BOSS_NUMBER` のとき HP を `enemyHp * BOSS.hpMultiplier * BOSS.finalHpMultiplier` で算出 |
| 2 | 最終ボス撃破でゲームクリア (game over と同じ扱い) | `onBossDefeated()` で `bossCount === FINAL_BOSS_NUMBER` なら `endGameClear()` を呼び、ゲームを終了。Rキーでリスタート可能 (game over と同じ) |
| 3 | game clear 時に中央にスコア表示 | `gameClearText` ('GAME CLEAR') と `gameClearScoreText` ('Score: N') を画面中央付近に生成。クリア時に `Score: ${score}` を表示 |
| 4 | 敵の下方向速度の下限補正 | `Enemy.move()` で向こうする速度ベクトルを計算し、下方向成分 `vy` が `ENEMY.minDownSpeed` 未満なら `ENEMY.minDownSpeed` に補正。敵は常に一定以上下向きに移動し、自機が回避可能 |
| 5 | 下端衝突時に消失 (撃破数・スコア算入なし) | 既存の `updateEnemies()` の下端判定 (`enemy.y > GAME_HEIGHT + enemy.radius` で削除) がそのまま適用。削除時は `onEnemyDefeated()` を呼ばないため撃破数・スコアに算入しない (検証で確認) |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: FINAL_BOSS_NUMBER / BOSS.finalHpMultiplier / ENEMY.minDownSpeed を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # 変更: move() で下方向速度の下限補正
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # (変更なし)
│   ├── Laser.ts        # (変更なし)
│   └── Item.ts         # (変更なし)
└── scenes/
    └── MainScene.ts    # 変更: bossCount / ゲームクリア表示・処理 / clearAllObjects / restart 復元
```

## 設定 (src/config.ts)

```ts
export const ENEMY = {
  speed: 90, // px / sec
  minDownSpeed: 60, // px / sec (下方向速度の下限。敵は常にこれ以上下向きに移動し、回避可能)
  color: 0xff4444,
  spawnInterval: 1100, // ms
  baseHp: 1,
};

export const KILL_TO_BOSS = 200; // 通常敵をN体撃破ごとにボスが出現
export const FINAL_BOSS_NUMBER = 3; // 最終ボスの出現回数 (このボスを撃破するとゲームクリア)

export const BOSS = {
  sizeMultiplier: 5, // 通常敵の5倍のサイズ
  hpMultiplier: 100, // 通常敵の100倍のHP
  finalHpMultiplier: 2, // 最終ボスのHPは通常ボスのN倍
  // ... (省略)
};
```

## 主な技術判断

- **最終ボスの判定方法**: ボスの出現回数を `bossCount` で管理し、3回目に `FINAL_BOSS_NUMBER` と一致させる。HP 倍率は `BOSS.finalHpMultiplier` に設定して配置と分離。リスタート時に `bossCount = 0` でリセットする。
- **ゲームクリアとゲームオーバーの共通化**: 共通のオブジェクト削除処理を `clearAllObjects()` に抽出し、`endGame()` / `endGameClear()` の両方から呼び出す。ゲームクリア時は `gameClearText` / `gameClearScoreText` を表示し、リスタートヒント (`gameOverHint`) をスコア表示の下に移動して表示する。リスタート時はヒントの位置を元に戻し、クリア表示を非表示にする。
- **下方向速度の補正**: 従来の角度ベースの移動から、速度成分 (vx / vy) を明示的に計算する形に書き換えた。`vy` が下限 `ENEMY.minDownSpeed` 未満のとき (自機が敵より上にあるなど) 下限に引き上げ、敵は常に下向きに移動する。これにより、敵が自機に向かって下から迫るのを避けて回避できる。
- **下端の消失の扱い**: 既存の削除ロジックが既に「削除時に得点・撃破数を加えない」仕様であり、今回の変更 (下方向速度の下限) により敵が常に下端に達するようになり、この挙動が実際に効くようになった。そのためコード変更は不要で、検証で確認した。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (28 個の断言):
  - 1回目のボス: `bossCount = 1`、`maxHp = 100` (enemyHp=1)
  - 2回目のボス: `bossCount = 2`、`maxHp = 100`
  - 3回目のボス: `bossCount = 3`、`maxHp = 200` (通常ボスの 2 倍)
  - 最終ボス撃破: `gameOver = true`、GAME CLEAR テキスト表示、GAME OVER テキスト非表示
  - クリア時のスコア表示: `Score: 20000` (最終ボス maxHp 200 × 100)、x 座標は画面中央 (240)
  - クリア時の得点: 撃破前のスコアに 200 × 100 = 20000 増加分のみ
  - 通常ボス (1回目) 撃破: `gameOver = false`、クリア表示なし、アイテム 20 個ドロップ
  - ゲームオーバー (プレイヤー死亡) の確認: `gameOver = true`、GAME OVER テキスト表示、クリア表示なし
  - 敵の下方向速度: 自機が敵より上 (240, 50) で敵 (240, 200) を 1 秒動かすと `y = 260` (下限 60 px/s で下に移動)
  - 下端の消失: 敵を画面下端下 (y=700) に置くと消失 (`enemies = 0`)、スコア・撃破数は不変
  - リスタート: クリア表示非表示、`bossCount = 0`、`gameOver = false`
  - ランタイムエラーなし (favicon の 404 は無関係)
- 上記 28 個の断言すべて成功。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- 最終ボス出現時に「Final Boss appears!!」などの特別な表示を出す
- 最終ボスの攻撃パターン (レーザーの速度・頻度) を通常ボスより強化する
- ゲームクリア画面に「ベストスコア」の保存 (localStorage) を追加する

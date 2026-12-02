# Report 011: タイトル画面とコイン獲得

- 日付: 2026-12-02
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report010.md (最終ボスとゲームクリア、敵の回避性強化)

## 目的

- タイトル画面を新設し、**start** と **shop** を選択できるようにする
  - start → 従来のシューティングステージ (MainScene) へ遷移
  - shop → 戻るボタンしかないショップ画面 (ShopScene) へ遷移
- ゲームステージで game over / game clear が起きたとき、スコアからコインを獲得する
  - game over: `floor(スコア / 20000)` コイン
  - game clear: `floor(スコア / 10000)` コイン
- 獲得したコインを localStorage に保存する (次回以降は累積)

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | タイトル画面 (start / shop 選択) | 新しいシーン `TitleScene`。画面中央に 'SHOOTING GAME' タイトルと start / shop のオプション矩形。マウスクリック (pointer の位置判定) やキー (上/下で選択移動、Enter で確定、1/2 で直接選択) で MainScene / ShopScene へ遷移 |
| 2 | ショップ画面 (戻るボタンのみ) | 新しいシーン `ShopScene`。画面中央に BACK ボタン矩形 (クリックまたは Escape で TitleScene へ戻る) |
| 3 | game over 時のコイン獲得 | `MainScene.endGame()` で `earnCoins(false)` を呼び、`floor(score / COIN.gameOverDivisor)` (20000) を獲得。獲得コインを画面中央に `Coins: N` として表示 |
| 4 | game clear 時のコイン獲得 | `MainScene.endGameClear()` で `earnCoins(true)` を呼び、`floor(score / COIN.gameClearDivisor)` (10000) を獲得。獲得コインを画面中央に `Coins: N` として表示 |
| 5 | localStorage への保存 | `CoinStore` (src/utils/CoinStore.ts) で `incremental_shooting_coins` キーに保持済みコインを読み書き。獲得時は `CoinStore.save(CoinStore.load() + coins)` で累積保存。タイトル画面でも保有コインを表示 (`Coins: N`) |
| 6 | リスタート時のコイン表示のリセット | `MainScene.restart()` でコイン表示 (game over / clear) を非表示し、リスタートヒントの位置を元の位置に戻す |
| 7 | game over / game clear 画面からのタイトル画面戻り | `MainScene` に「Title」ボタン (画面下中央) を追加。`endGame()` / `endGameClear()` で表示、`restart()` で非表示。ボタン押下 (マウスの up -> down エッジ) で `scene.start('TitleScene')` へ遷移。死亡時にマウスを長押ししていた場合の誤発射を防ぐため、終了時に現在のボタン状態を記録している |

## ファイル構成 (変更)

```
src/
├── index.ts            # 変更: scene: [TitleScene, MainScene, ShopScene] に変更
├── config.ts           # 変更: COIN (gameOverDivisor / gameClearDivisor / localStorageKey) を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # (変更なし)
│   ├── Laser.ts        # (変更なし)
│   └── Item.ts         # (変更なし)
├── scenes/
│   ├── TitleScene.ts   # 新規: タイトル画面 (start / shop 選択)
│   ├── ShopScene.ts    # 新規: ショップ画面 (戻るボタンのみ)
│   └── MainScene.ts    # 変更: コイン獲得・保存・表示 / リスタート時の非表示 / タイトル画面戻りボタン
└── utils/
    └── CoinStore.ts    # 新規: localStorage へのコイン読み書き
```

## 設定 (src/config.ts)

```ts
export const COIN = {
  gameOverDivisor: 20000, // game over時のコイン = floor(スコア / 20000)
  gameClearDivisor: 10000, // game clear時のコイン = floor(スコア / 10000)
  localStorageKey: 'incremental_shooting_coins', // 保有コインのlocalStorage保存キー
};
```

## 主な技術判断

- **シーン遷移の入口**: ゲームの開始シーンとして `TitleScene` を指定 (`scene: [TitleScene, MainScene, ShopScene]` で `TitleScene` が最初)。`this.scene.start('MainScene')` / `this.scene.start('ShopScene')` で遷移。
- **ボタン操作の方式**: この Phaser のビルドではゲームオブジェクトの `pointerdown` イベント (入力プラグインのヒットテストリスト) が機能しないため、MainScene がすでに使っている方式 (update() 内で `input.mousePointer.leftButtonDown()` と指针の x/y がボタン範囲内かどうかの判定) を TitleScene / ShopScene でも共用した。これによりキー操作 (上/下 + Enter、1/2、Escape) とマウスクリックの両方が一様な挙動になる。
- **キーの残存による誤操作の防止**: シーン遷移後は旧シーンが非アクティブになるため、キーハンドラーで `this.scene.isActive(...)` をチェックし、遷移後のキー残存 (例: タイトル画面の Enter が MainScene まで残り MainScene を再起動させるような状態) を防ぐ。
- **コイン獲得のタイミング**: `endGame()` / `endGameClear()` の中身のみ (Rキーのリスタートは `gameOver` フラグでガード済み)。獲得・保存は終了時の一度だけ実行する。
- **localStorage の健壮性**: `CoinStore` は try/catch で囲み、保存不能な環境 (例: プライバシーモード) でも動作しないよう 0 を返す / 無視する。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (25 個の断言):
  - ロード時に TitleScene がアクティブ、'SHOOTING GAME' / start / shop / `Coins: N` の表示を確認
  - start をクリック → MainScene に遷移
  - shop をクリック → ShopScene に遷移、BACK ボタン表示
  - BACK ボタンをクリック → TitleScene に戻る
  - 上/下 + Enter → ShopScene、Escape → TitleScene、キー 1 → MainScene
  - game over (score 40000) → `floor(40000 / 20000)` = 2コイン、localStorage `incremental_shooting_coins` = '2'、画面に `Coins: 2` 表示
  - リスタート後に再度 game over (score 20000) → 1コイン獲得、localStorage = '3' (累積)
  - game clear (score 35000) → `floor(35000 / 10000)` = 3コイン、localStorage = '6'、`Coins: 3` と `Score: 35000` と GAME CLEAR 表示
  - リスタート時にコイン表示は非表示、スコアは 0 にリセット
  - リロード後のタイトル画面に `Coins: 6` (localStorage から読み込み) 表示
  - score 19999 の game over → `floor(19999 / 20000)` = 0コイン (切り下げ)、合計は 6 のまま
  - タイトル画面の古いキー残存で MainScene が再起動しない (score は不変)
  - game over / game clear 時に「Title」ボタンが表示され、ボタン (240, 540) をクリックすると TitleScene に戻る
  - リスタート時にタイトルボタンが非表示になる
  - ボタン外をクリックしてもゲームオーバー状態は維持される
- 上記 32 個の断言すべて成功 (既存 25 + タイトル画面戻りボタン 7)。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- ショップ画面にアイテム購入機能 (例: 攻撃力/HP/速度の強化) を追加する
- タイトル画面にゲーム説明・操作説明を追加する
- ゲームクリア時に「ベストスコア」の保存 (localStorage) を追加する

# Report 007: ボスの実装とアイテム挙動の修正

- 日付: 2026-12-01
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report006.md (攻撃間隔・移動速度レベルアイテムの実装)

## 目的

- ボスを以下仕様で実装する
  - 通常敵を 200 体撃破するごとに出現
  - ボス出現中は敵撃破数カウント停止、敵自身の強化も停止
  - ボスは通常敵の 5 倍のサイズを持ち、100 倍の HP を持つ
  - ボスは画面上部半分をランダムに動き回る
  - ボスは一定間隔で左右端から自機の位置に向けてレーザー弾を発射。HP が低下するごとに発射間隔が短縮される。ダメージはその時の敵の HP と同じ
  - ボス撃破時にボスの占めていた面のいたるところから合計 20 個のアイテムが出現
- アイテムの挙動を修正
  - 出現時少しだけ上方に移動したのち、下方に向けて加速しながら移動する

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ボス出現条件 (通常敵 200 体撃破ごと) | `KILL_TO_BOSS = 200`。撃破処理で `killCount % KILL_TO_BOSS === 0` のとき `spawnBoss()` |
| 2 | ボス出現中は敵撃破数カウント停止 | 通常敵撃破時に `if (!this.boss)` を条件にして `killCount += 1` (ボス生存中はカウントしない) |
| 3 | ボス出現中は敵の強化停止 | `updateDifficulty()` 先頭で `if (this.boss) return;` (敵 HP 上昇と生成頻度上昇をどちらも停止) |
| 4 | ボスは通常敵の 5 倍のサイズ | `BOSS.sizeMultiplier = 5`。`Boss` は `Enemy` を `size = 5` で継承 → 半径 60px (通常敵 12px の 5 倍) |
| 5 | ボスは 100 倍の HP | `BOSS.hpMultiplier = 100`。出現時に `new Boss(..., this.enemyHp * BOSS.hpMultiplier)` (出現時点の通常敵 HP の 100 倍) |
| 6 | 画面上部半分をランダムに動き回る | `updateBoss()` でランダムな目標地点 (`pickBossTarget`) に向かって移動。到達すると新規目標を採う。移動範囲は `y ∈ [60, 260]`, `x ∈ [60, 420]` (半径 60 を考慮した上部半分) |
| 7 | 一定間隔で左右端から自機に向けてレーザー発射 | `fireBossLaser()` で左端 `(0, boss.y)` と右端 `(GAME_WIDTH, boss.y)` から、自機の位置を目標に 2 発発射 |
| 8 | HP 低下で発射間隔短縮 | `getBossLaserInterval()` = `max(laserMinInterval, laserBaseInterval * hp/maxHp)` (HP 最大 2000ms → 低下で短縮、下限 300ms) |
| 9 | レーザーのダメージ = その時の敵の HP | 発射時に `damage = this.enemyHp` を `Laser` に格納し、自機に当たるとその分だけ減る |
| 10 | ボス撃破時に合計 20 個のアイテム出現 | `onBossDefeated()` → `dropBossItems(x, y)` で `BOSS.itemCount = 20` 個をボスの位置付近 (±25px 散布) に出現 |
| 11 | アイテム: 出現時わずかに上方移動のち下方加速 | `Item` に `vy` を持ち初期値 `-ITEM.popUpSpeed` (上方)。`updateItems()` で `vy += ITEM.acceleration * dt` (下方加速) を適用 |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: BOSS・KILL_TO_BOSS を追加 / ITEM に popUpSpeed・acceleration を追加 (speed は削除)
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # 新規: Enemy を継承し、ランダム移動用 targetX/targetY を持つ
│   ├── Laser.ts        # 新規: ボスのレーザー弾 (vx/vy/radius/damage)
│   └── Item.ts         # 変更: speed を vy (初期上方速度) に変更
└── scenes/
    └── MainScene.ts    # 変更: ボス状態管理、spawnBoss/updateBoss/fireBossLaser/spawnLaser/updateLasers/onBossDefeated/dropBossItems、レーザー衝突、アイテム加速、リスタート初期化
```

## 設定 (src/config.ts)

```ts
export const KILL_TO_BOSS = 200; // 通常敵をN体撃破ごとにボスが出現

export const BOSS = {
  sizeMultiplier: 5, // 通常敵の5倍のサイズ
  hpMultiplier: 100, // 通常敵の100倍のHP
  speed: 80, // px / sec (画面上部半分でランダム移動)
  color: 0xff2288, // ボスの色 (通常敵・リーダーとの区別)
  laserSpeed: 300, // px / sec (レーザー弾の速度)
  laserRadius: 6, // px (レーザー弾の半径)
  laserColor: 0xff0066, // レーザー弾の色
  laserBaseInterval: 2000, // ms (HP最大時の発射間隔)
  laserMinInterval: 300, // ms (発射間隔の下限)
  itemCount: 20, // 撃破時に出現するアイテム数
  itemSpread: 25, // px (アイテム出現の散布半径)
};

// ITEM を変更
export const ITEM = {
  popUpSpeed: 50, // px / sec (出現時、わずかに上方へ移動する初期速度)
  acceleration: 100, // px / sec^2 (上方移動後の下方への加速)
  size: 16, // px
  // colors / weights は report006 与えのままで変更なし
};
```

## 主な技術判断

- **ボスの出現位置**: 画面上部半分の中央 (`y = GAME_HEIGHT / 4 = 160`)、x は画面中央付近をランダムに。出現直後に上部半分のランダム目標を採り、そこから動き回る。
- **「敵自身の強化も停止」の解釈**: 難易度系 (敵 HP 上昇 `hpStepSeconds` と生成頻度上昇 `spawnStepSeconds`) を「敵の強化」として扱い、ボス出現中は `updateDifficulty()` をスキップして両方を停止した。ボス終了時は `difficultyTime` が凍結した位置から再開するため、HP・生成頻度の跳ね上がりは起きない。
  - 備考: 生成頻度の上昇だけだけ止めず HP だけ止める、といった異なる解釈も可能。必要に応じて `updateDifficulty()` 内での切り分けにできる。
- **レーザー発射位置**: 「左右端から」をそのまま実装し、左端 `(0, boss.y)` と右端 `(GAME_WIDTH, boss.y)` を発射起点として、自機の**現在の位置**を目標に方向を決める (発射時 Snap)。自機が動くほどレーザーの角度は異なる。
- **レーザーのダメージ**: 「その時の敵の HP」を通常敵の HP (`this.enemyHp`) と解釈。ボスの HP (100 倍) をダメージにすると自機に不実なほど強くなるため回避。ボス出現中は `enemyHp` が凍結するため、戦闘中一定のダメージになる。
- **アイテムの散布**: 20 個を完全に同一位置にすると重なって見えなくなるため、ボスの位置を中心に ±25px 範囲にランダムに散布している。
- **アイテムの「少しだけ上方」**: 初期速度 50px/s (上方) と下方加速度 100px/s² を組み合わせると、約 0.5 秒かけて約 12.5px だけ上昇してから下方に加速して落下する。
- **ボスの接触ダメージ**: 既存の敵と同様に `playerHp -= enemy.maxHp` を適用しているため、ボスに当たると 100 倍分のダメージを受ける (通常は即ゲームオーバーになる程度に強い)。ボスにも通常敵と同じ接触で撃破可能になる設計。
- **カラー**: ボスは通常敵 (赤 `0xff4444`) ・リーダー (オレンジ `0xffaa00`) と区別できるマゼンタ (`0xff2288`) を使用。レーザー弾は `0xff0066`。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (36 個の断言):
  - ボス出現: `killCount = 199` の状態で通常敵 1 体を撃破すると `killCount = 200` になり `boss` が `Boss` 実体として出現
  - ボスサイズ: `radius = 60` (通常敵 12px の 5 倍)
  - ボス HP: `maxHp = enemyHp * 100`、出現時に `hp === maxHp`
  - ボス移動: 120 フレーム実行で位置が変化する、かつ `y` が `[60, 260]`・`x` が `[60, 420]` の範囲内 (上部半分) に留まる
  - レーザー発射: 1 回の発射で 2 発 (左端 `x=0` / 右端 `x=480`)、自機へ向かって射撃 (`vx` の符号が左右で逆、`vy > 0`)、ダメージ = 発射時の `enemyHp`
  - 発射間隔: HP 最大時 2000ms、HP 10% 時に短縮し、下限 300ms 以下にならない
  - ボス撃破: `onBossDefeated()` でちょうど 20 個のアイテムが出現し、`boss` が null になる
  - ボス出現中の停止: ボス生存中に通常敵を撃破しても `killCount` は増えない、`enemyHp` も増えない。ボス撃破後は `killCount` が再開し、`enemyHp` の増加も再開する
  - レーザーの接触ダメージ: 自機に当たると `playerHp -= enemyHp` になり、レーザーは削除される
  - アイテム挙動: 初期 `vy` が負 (上方)、最初に y が減少 (上方移動)、その後 y が増加 (下方)、`vy` は増加 (加速)
  - リスタート: `boss` / `lasers` / `killCount` / `enemyHp` が初期値に戻る
  - 上記 36 個の断言すべて成功
- 実動作確認: ヘッドレス環境で 5 秒間リアルタイム実行し、ランタイムエラーなし (canvas 描画確認)

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- ボスのレーザーを自機弾で破壊可能にする
- ボス HP の表示 (バー) を画面に追加
- ボス撃破時のスコア倍率やアイテム種のバリエーション
- ボス出現時の警告表示 / 音效
- レーザー発射の配置パターン (斜め 4 方向など) の変更

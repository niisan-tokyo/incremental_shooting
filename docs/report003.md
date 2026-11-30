# Report 003: リーダー敵とアイテムドロップの実装

- 日付: 2026-11-30
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report002.md (時間経過による難易度上昇の実装)

## 目的

- 通常敵を **N = 5** 体撃破するごとに、通常の 2 倍の体力を持つ敵 (**リーダー**) が出現
- リーダーを撃破すると **アイテム** をドロップ
- アイテムは一定速度で画面下部へ移動し、枠外に出るか自機に触れることで消滅
- 自機がアイテムに触れた場合、スコアを **+1000** 上昇

(なお、アイテム取得時のパワーアップは将来の課題として今回は実装しない)

また、report002 の「敵撃破時の取得スコアは敵の体力に比例する」がコード上未実装だったことを発見し、**スコアを HP に比例させる修正**も今回は実施した。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | N体撃破ごとにリーダー出現 | `KILL_TO_LEADER = 5`。通常敵撃破時に `killCount` を増やし、`killCount % KILL_TO_LEADER === 0` で `spawnLeader()`。リーダー自体は killCount に数えない |
| 2 | リーダーは通常の2倍の体力 | `spawnLeader()` で `new Leader(this, x, -LEADER.radius, this.enemyHp * 2)`。リーダーの HP は現在の通常敵 HP の 2 倍 (難易度上昇に追従) |
| 3 | リーダー撃破でアイテムドロップ | `handleCollisions()` で敵消滅時に `enemy instanceof Leader` なら `dropItem(enemy.x, enemy.y)` |
| 4 | アイテムは一定速度で画面下部へ | `updateItems(delta)` で `item.y += ITEM.speed * dt` (ITEM.speed = 120 px/sec) |
| 5 | 枠外で消滅 | `item.y > GAME_HEIGHT + ITEM.size` でグループから削除 |
| 6 | 自機接触でスコア+1000 | 自機とアイテムの円衝突判定で `score += SCORE_PER_ITEM` (1000) 後、アイテム削除 |
| 7 | リスタート/ゲームオーバー時の初期化 | `restart()` / `endGame()` でアイテムグループをクリア、`killCount = 0` |
| 8 | スコアを敵の HP に比例させると同時に修正 | `Enemy` に `maxHp` (生成時の HP) を保持。撃破時に `score += maxHp * SCORE_PER_HIT` (従来は最後に打ち倒すヒット時の HP = 常に 1 で、HP に関係なく +100 になっていた) |

## ファイル構成 (変更・新規)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: LEADER / KILL_TO_LEADER / ITEM / SCORE_PER_ITEM を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # 変更: size / color パラメータと radius プロパータを追加
│   ├── Leader.ts       # 新規: リーダー (Enemy を継承, 大サイズ・別色)
│   └── Item.ts         # 新規: アイテム (Rectangle を継承, 一定速度で落下)
└── scenes/
    └── MainScene.ts    # 変更: リーダー生成・アイテムドロップ・アイテム更新・衝突・初期化
```

## 設定 (src/config.ts)

```ts
export const LEADER = {
  radius: 18, // px (リーダーのサイズ)
  color: 0xffaa00, // リーダーの色 (通常敵との区別)
};

export const KILL_TO_LEADER = 5; // 通常敵をN体撃破ごとにリーダーが出現

export const ITEM = {
  speed: 120, // px / sec (画面下部へ downward)
  size: 16, // px
  color: 0xffd700,
};

export const SCORE_PER_ITEM = 1000; // 自機がアイテムに触れたときの得点
```

リーダーの速度は通常敵と同様 `ENEMY.speed` を共用 (要件に指定なし)。
調整はこれらの定数のみ。

## 主な技術判断

- **N の値**: 指定がなかったため `KILL_TO_LEADER = 5` で開始。設定定数なのでいつでも変更可能。
- **リードの HP 定義**: 「通常の 2 倍の体力」を**現在の通常敵 HP** の 2 倍 (`enemyHp * 2`) と解釈。難易度上昇で通常敵 HP が上がるにはリーダーも比例して強い。
- **killCount の対象**: 通常敵の撃破回数のみカウント。リーダーの撃破はカウントしない (リーダー出現のトリガーには通常敵のみを適用) としてシンプルに。
- **Enemy クラスの拡張**: `Enemy` のコンストラクタに `size` / `color` を任意パラメータとして追加。デフォルト (size=1) では元の三角形座標 (-12,-10,12,-10,0,14) と完全に同一なので通常敵の外観・挙動は不変。`radius` プロパータを保持し、衝突判定・画面外判定でインスタンス単位の半径を使用 (リーダーは 18px で通常敵 12px と異なるサイズ).
- **Leader は Enemy を継承**: `instanceof Leader` でドロップ判定が可能になり、衝突・移動ロジックは通常敵と共通。
- **Item は Phaser.GameObjects.Rectangle**: Phaser 3.90 では Rectangle は Shape 系で、コンストラクタが `(scene, x, y, width, height, color)` 。落下的な単純な移動なので vx/vy ではなく速度 `speed` を保持。
- **アイテムの衝突半径**: 正方形 16px の中心を原点到、半径 `ITEM.size / 2 = 8` の円と近似して判定。
- **描画**: `this.items.add(item, true)` と既存の bullets / enemies と同じパターン (`addToScene = true`) でディスプレイリストに登録 (report002 で発見した描画漏れの教訓を踏まえた)。

## スコアの HP 比例修正

- **症状**: report002 の要件「敵撃破時の取得スコアは敵の体力に比例する」を満たしていなかった。
- **原因**: `handleCollisions()` の `const hp = enemy.hp; enemy.hp -= 1; if (enemy.hp <= 0) { this.score += hp * SCORE_PER_HIT; }` は**最後の打ち倒しヒット時の HP** (常に 1) を使用していたため、HP 1 の敵でも HP 2 のリーダーでも撃破時スコアは常に +100 になっていた。
- **対応**: `Enemy` に `maxHp` (生成時の HP) を追加し、撃破時に `score += enemy.maxHp * SCORE_PER_HIT` とした。これで HP 1 の敵は +100、HP 2 のリーダーは +200 など、HP に比例する。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer, `--no-save` で臨時インストール) で実行検証:
  - 通常敵 5 体撃破後、リーダーが出現し、その HP は 2、色は 0xffaa00 (通常敵 0xff4444 と区別)
  - リーダーを 2 ヒットで撃破するとアイテム 1 つがドロップされ、速度 120 px/sec、ディスプレイリストに登録されている (描画される)
  - スコアの HP 比例確認: 通常敵 5 体 (HP 1) で +500、リーダー (HP 2) で +200 (計 700)、アイテム触れで +1000 (計 1700)
  - アイテムが画面外 (y > 640+16) を超えると削除される
  - 自機がアイテムに触れたらスコア +1000 になり、アイテムが削除される
  - リスタートで killCount / アイテム / 敵 / スコア が初期化される
  - 上記 16 個の断言すべて成功
- 描画確認: スクリーンショットのピクセル集計で、リーダー (0xffaa00: 629px) / 通常敵 (0xff4444: 517px) / アイテム (0xffd700: 256px) / 自機 (0x33aaff: 313px) がすべてキャンバス上に描画されることを確認。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- アイテム取得時のパワーアップ (武器強化・弾速向上など)
- アイテムの種類を複数化 (例: 回復アイテム)
- リーダーに特殊攻撃 or 移動速度の変化
- アイテムの取得音效・ドロップ音效 (WebAudio)
- リーダーの HP を画面に可視化 (バー表示)

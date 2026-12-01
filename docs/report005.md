# Report 005: アイテム種類増加・弾丸サイズ・攻撃力の実装

- 日付: 2026-12-01
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report004.md (自機HPと接触ダメージの実装)

## 目的

- リーダーが落とすアイテムの種類を増やす
  - HP 1 増加: 50%
  - 攻撃力 1 増加: 30%
  - 弾丸サイズ 1 増加: 20%
- 弾丸サイズは初期値が 1 で最大値が 10。サイズ N で初期サイズの N 倍の当たり判定を持つ
- 弾丸当たった時の敵の HP 減少量は自機の攻撃力と同値。自機の攻撃力の初期値は 1

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | リーダードロップのアイテム種類を 3 種類化 | `Item` に `kind: ItemKind` (`'hp' \| 'attack' \| 'size'`) を追加。`config.ts` に `ITEM.colors` (種別の色) と `ITEM.weights` (50/30/20) を追加 |
| 2 | ドロップ確率 50/30/20 | `rollItemKind()` で `Phaser.Math.Between(1, 100)` をウェイトで割って決定。リーダー撃破時の `dropItem()` が呼ぶ |
| 3 | 弾丸サイズ (初期 1, 最大 10) | `BULLET.baseSize = 1`, `BULLET.maxSize = 10`。`Bullet` に `size` パラメータを追加し、半径 = `BULLET.radius * size` |
| 4 | サイズ N で初期サイズの N 倍の当たり判定 | `Bullet.radius` に `BULLET.radius * size` を保持し、衝突判定・画面外判定でインスタンス単位の半径を使用 |
| 5 | 敵の HP 減少量は攻撃力と同値 (初期 1) | `PLAYER.baseAttack = 1`。`MainScene.playerAttack` で保持。弾丸×敵衝突で `enemy.hp -= this.playerAttack` |
| 6 | アイテム取得時の効果 | `updateItems()` で `kind` ごとに分岐: `hp` → `playerHp += 1`、`attack` → `playerAttack += 1`、`size` → `playerBulletSize = min(playerBulletSize + 1, BULLET.maxSize)` |
| 7 | 弾丸発射時に現在のサイズを使う | `tryShoot()` で `new Bullet(..., this.playerBulletSize)` |
| 8 | 攻撃力・弾丸サイズの表示 | HP の下 (12, 64) に `ATK: N \| SIZE: N` のテキスト (`attackText`) を追加 |
| 9 | リスタート時の初期化 | `restart()` で `playerAttack = PLAYER.baseAttack`, `playerBulletSize = BULLET.baseSize` に初期化し、テキストも更新 |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: PLAYER.baseAttack / BULLET.baseSize・maxSize / ITEM.colors・weights を追加
├── entities/
│   ├── Bullet.ts       # 変更: size パラメータと radius プロパータを追加
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   └── Item.ts         # 変更: kind パラメータ (ItemKind) を追加、色は ITEM.colors[kind]
└── scenes/
    └── MainScene.ts    # 変更: playerAttack / playerBulletSize の状態管理、rollItemKind()、アイテム効果、表示、初期化
```

## 設定 (src/config.ts)

```ts
// PLAYER に追加
baseAttack: 1, // 初期攻撃力

// BULLET に追加
baseSize: 1, // 初期の弾丸サイズ (当たり判定は半径 × N)
maxSize: 10, // 最大弾丸サイズ

// ITEM を変更
export const ITEM = {
  speed: 120, // px / sec (画面下部へ downward)
  size: 16, // px
  colors: {
    hp: 0x44ff44, // HP 増加
    attack: 0xff4488, // 攻撃力増加
    size: 0x8888ff, // 弾丸サイズ増加
  },
  weights: {
    hp: 50, // ドロップ確率 (%)
    attack: 30,
    size: 20,
  },
};
```

アイテムの色は既存の敵 (0xff4444) / リーダー (0xffaa00) / 自機 (0x33aaff) と区別できるように選んでいる。

## 主な技術判断

- **アイテムの表現**: report003 のように `Item` は `Phaser.GameObjects.Rectangle` を継承したままに保ち、コンストラクタに `kind` を追加。色だけを変えることで外観が区別可能になるよう `ITEM.colors[kind]` を使用。形状の区別は今回はしない。
- **ドロップ確率の合計**: `weights` は百分率 (50/30/20 = 100) で管理。`rollItemKind()` は `Between(1, 100)` (両端込み) を使うため、各ウェイトの境界でちょうど 50/30/20 の分布になる。
- **弾丸半径の保持**: `Bullet` に `radius` プロパータを保持し、`updateBullets()` の画面外判定も `bullet.radius` を使うようになった (以前は固定 `BULLET.radius` で、大きい弾丸が画面外判定と合わなくなる問題を回避)。
- **攻撃力の適用範囲**: 攻撃力は弾丸の攻撃力にのみ適用 (接触ダメージには影響しない)。接触ダメージは report004 のまま敵の `maxHp` で削減。
- **表示**: 要件には表示は求められていないが、report004 の HP 表示と同様に、攻撃力・弾丸サイズも視覚化されなければ操作しにくいと考え、左上に `ATK: N | SIZE: N` を追加した。
- **弾丸サイズの上界**: `size` アイテム取得時に `Math.min(..., BULLET.maxSize)` で 10 を超えないようにキャップ。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer, `--no-save` で臨時インストール) で実行検証 (29 個の断言):
  - 初期値: `playerHp=1`, `playerAttack=1`, `playerBulletSize=1`、テキスト `HP: 1` / `ATK: 1 | SIZE: 1`
  - 弾丸半径: サイズ 1 で半径 4、サイズ 10 で半径 40
  - 当たり判定のサイズ依存: 距離 30 の敵に対してサイズ 1 の弾丸は外れ (4+12=16 < 30)、サイズ 10 の弾丸は命中 (40+12=52 > 30)
  - 攻撃力によるダメージ: 攻撃力 2 で HP 3 の敵が HP 1 に、攻撃力 1 で撃破。撃破スコアは `maxHp * 100 = 300`
  - アイテム効果: HP 取得で HP+1 (1→2)、攻撃力取得で攻撃力+1 (1→2)、サイズ取得でサイズ+1 (1→2)
  - サイズ取得後の発射弾の半径が 4×2=8 に更新されること
  - サイズ取得の最大値キャップ: サイズ 10 でサイズアイテムを取得しても 10 に保持
  - ドロップ確率の分布 (10000 回): hp ~50% / attack ~30% / size ~20% (実測 4912/3083/2005)
  - リーダー撃破でアイテム 1 つがドロップされ、その `kind` が有効な 3 種類のいずれか
  - リスタートで `playerHp/playerAttack/playerBulletSize` とテキストが初期値に戻る
  - 上記 29 個の断言すべて成功
- 描画確認: ヘッドレス環境では WebGL のスクリンショット取得が不安定なため、アイテムの描画色 (`fillColor`) が `ITEM.colors[kind]` (hp 0x44ff44 / attack 0xff4488 / size 0x8888ff) と一致することを検証した。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- 攻撃力の表示をバーで可視化
- 弾丸サイズの増加に伴う弾丸の見た目の変化 (描画サイズも大きくする)
- 攻撃力・サイズには上限がないことへの対策 (上限設定)
- アイテム取得時の音效・効果音 (WebAudio)
- アイテムの種類をさらに増加 (例: 速度向上・防弾力など)

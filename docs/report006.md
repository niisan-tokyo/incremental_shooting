# Report 006: 攻撃間隔・移動速度レベルアイテムの実装

- 日付: 2026-12-01
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report005.md (アイテム種類増加・弾丸サイズ・攻撃力の実装)

## 目的

- リーダーが落とすアイテムに以下を追加する
  - 自機の攻撃間隔レベル1上昇(最大値10)
  - 自機の移動速度レベル1上昇(最大値10)
- 攻撃間隔: 現在の実装状態のレベルを5とする。初期は1であり、レベルがNの時に攻撃間隔が1の時の1/Nになる
- 移動速度: 現在の実装状態のレベルを4とする。初期は1であり、レベルがNの時に移動速度が(1+log(N))倍にする
- アイテムのドロップ率は HP1up: 30% / Atk1up: 20% / 弾丸サイズ1up: 15% / 攻撃間隔lv1up: 15% / 速度lv1up: 20%
- アイテム取得時にすでに最大値になっていた場合は、HP1upになる

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 攻撃間隔レベル (初期1, 最大10) | `MainScene.playerAttackIntervalLevel` (初期1)。`getAttackInterval()` で `BASE_COOLDOWN / level` を返す。`BASE_COOLDOWN = BULLET.cooldown * BULLET.baseCooldownLevel = 180 * 5 = 900` ms (レベル1の値) |
| 2 | 攻撃間隔のベース値 | 現在の固定値 180ms をレベル5の値とみなし、レベル1 = 180 × 5 = 900ms とした。`BULLET.baseCooldownLevel = 5` を設定に記録 |
| 3 | 移動速度レベル (初期1, 最大10) | `MainScene.playerSpeedLevel` (初期1)。`getPlayerSpeed()` で `BASE_SPEED * (1 + log(level))` を返す。`BASE_SPEED = PLAYER.speed / (1 + Math.log(PLAYER.baseSpeedLevel)) = 240 / (1 + ln4) ≈ 100.57` px/s (レベル1の値) |
| 4 | 移動速度のベース値 | 現在の固定値 240px/s をレベル4の値とみなし、レベル1 = 240 / (1 + ln4) とした。`PLAYER.baseSpeedLevel = 4` を設定に記録 |
| 5 | 新しいアイテム2種類 | `ItemKind` に `'attackInterval' \| 'speed'` を追加。色: 攻撃間隔 0x9944ff (紫)、速度 0xffff44 (黄) |
| 6 | ドロップ確率 30/20/15/15/20 | `ITEM.weights` を更新し `rollItemKind()` に5区分の判定を追加 |
| 7 | アイテム効果 | `applyItemEffect(kind)` にまとめ。サイズ・攻撃間隔・速度は最大値以下で +1、最大値以上では HP +1 に代用 |
| 8 | 発射・移動への適用 | `tryShoot()` が `getAttackInterval()`、`updatePlayer()` が `getPlayerSpeed()` を使用 |
| 9 | 表示 | `attackText` に `ATK: N \| SIZE: N \| INT: N \| SPD: N` (INT = 攻撃間隔レベル、SPD = 移動速度レベル) |
| 10 | リスタート時の初期化 | `restart()` で `playerAttackIntervalLevel = 1`, `playerSpeedLevel = 1` に初期化し、テキストも更新 |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし)
├── config.ts           # 変更: PLAYER.baseSpeedLevel・maxSpeedLevel・maxAttackIntervalLevel / BULLET.baseCooldownLevel / ITEM.colors・weights を変更
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   └── Item.ts         # 変更: ItemKind を拡張
└── scenes/
    └── MainScene.ts    # 変更: レベル状態管理、getAttackInterval() / getPlayerSpeed() / applyItemEffect()、表示、初期化
```

## 設定 (src/config.ts)

```ts
// PLAYER に追加
baseSpeedLevel: 4, // speed が対応するレベル (速度 = 基本速度 × (1 + log(レベル)))
maxSpeedLevel: 10, // 移動速度レベルの最大値
maxAttackIntervalLevel: 10, // 攻撃間隔レベルの最大値
// (速度はレベル4の値)
speed: 240, // px / sec

// BULLET に追加
baseCooldownLevel: 5, // cooldown が対応するレベル (攻撃間隔 = 基本攻撃間隔 / レベル)
// (攻撃間隔はレベル5の値)
cooldown: 180, // ms

// ITEM を変更
colors: {
  hp: 0x44ff44, // HP 増加
  attack: 0xff4488, // 攻撃力増加
  size: 0x8888ff, // 弾丸サイズ増加
  attackInterval: 0x9944ff, // 攻撃間隔レベル上昇
  speed: 0xffff44, // 移動速度レベル上昇
},
weights: {
  hp: 30, // ドロップ確率 (%)
  attack: 20,
  size: 15,
  attackInterval: 15,
  speed: 20,
},
```

## 主な技術判断

- **レベル0からの値の導出**: 「現在の実装状態のレベルを5/4とする」を、現在の固定値 (攻撃間隔 180ms / 速度 240px/s) がそれぞれレベル5/レベル4の値と解釈した。これによりレベル1の基本値は攻撃間隔 900ms、速度 240/(1+ln4) ≈ 100.57 px/s になる。ゲーム開始時はレベル1であり、アイテム取得で徐々に現在の実装値以上に強くなる設計。
- **log の底**: JS 慣例として `Math.log` (自然対数) を使用。
- **最大値時の HP 代用**: `applyItemEffect()` で、サイズ・攻撃間隔・速度の3種は上限検出時に HP +1 として扱う。HP・攻撃力には上限がないため代用対象外。
- **アイテム効果の集約**: 以前は `updateItems()` 内の if/else チェインだったため、`applyItemEffect(kind)` メソッドに分離し、5種類に拡大しても `updateItems()` がシンプルに保てるようにした。
- **ドロップ確率の合計**: weights は百分率 (30+20+15+15+20 = 100) で管理。`rollItemKind()` は `Between(1, 100)` (両端込み) を使用し、各ウェイトの境界で正確に 30/20/15/15/20 の分布になる。
- **表示**: レベル数を表示 (例: `ATK: 1 | SIZE: 1 | INT: 1 | SPD: 1`)。実際の間隔(ms)/速度(px/s)は変動的で読みにくいため、レベルで表示する。
- **カラー**: 既存の hp (緑) / attack (ピンク) / size (青) / 敵 (赤) / リーダー (オレンジ) / 自機 (青) と区別できる紫色 (0x9944ff) と黄色 (0xffff44) を使用。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (48 個の断言):
  - 初期値: `playerHp=1`, `playerAttack=1`, `playerBulletSize=1`、`playerAttackIntervalLevel=1`、`playerSpeedLevel=1`、テキスト `HP: 1` / `ATK: 1 | SIZE: 1 | INT: 1 | SPD: 1`
  - 攻撃間隔: レベル1=900ms / レベル5=180ms (現在の実装値と一致) / レベル10=90ms
  - 移動速度: レベル1=100.57 px/s / レベル4=240 px/s (現在の実装値と一致) / レベル10=332.16 px/s
  - 実動作確認: `updatePlayer` がレベル1で 100.57 px/s、レベル4で 240 px/s の速度で移動
  - 射撃: レベル1で 900ms 以内の2度目の射撃は抑制、1000ms 経過後は発射。レベル10では 100ms 経過後の射撃が成立 (90ms の攻撃間隔)
  - アイテム効果: attackInterval 取得でレベル +1、speed 取得でレベル +1、テキストも更新される
  - 最大値時の HP 代用: サイズ10・攻撃間隔10・速度10 でそれぞれ取得しても値は維持され HP +1
  - ドロップ確率の分布 (10000 回): hp ~30% / attack ~20% / size ~15% / attackInterval ~15% / speed ~20% (実測 2990/2060/1465/1474/2011)
  - リーダー撃破でアイテム 1 つがドロップされ、`kind` が有効な 5 種類のいずれか
  - リスタートで `playerHp/playerAttack/playerBulletSize/playerAttackIntervalLevel/playerSpeedLevel` とテキストが初期値に戻る
  - 上記 48 個の断言すべて成功
- 描画確認: ヘッドレス環境では WebGL のスクリンショット取得が不安定なため、新しいアイテムの描画色 (`fillColor`) が `ITEM.colors[kind]` (attackInterval 0x9944ff / speed 0xffff44) と一致することを検証した。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- 攻撃間隔・移動速度の表示をバーで可視化
- レベル表示を「現在値 (例: 間隔 450ms / 速度 123 px/s)」で補足
- アイテム取得時の音效・効果音 (WebAudio)
- 攻撃力の上限設定
- レベル上昇時に弾丸の見た目変化 (弾丸サイズ同様)

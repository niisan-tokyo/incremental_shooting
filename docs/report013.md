# Report 013: ショップ画面のアップグレード改善 (バッジ/コスト表示・一覧表示・効果の視覚反映・移動速度アップ)

- 日付: 2026-12-03
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report012.md (ショップ画面の永続アップグレード)

## 目的

- ショップ画面 (ShopScene) の永続アップグレードを、ユーザーの 4 点の要望に従い強化する:
  1. **購入回数バッジとコスト表示** を各アップグレードアイコンに追加する
  2. ショップ画面に **「全 upgrades を一覧表示」モード** を追加する (アイコン表示 <-> 一覧表示の切替)
  3. アップグレード効果をゲーム内の表示に反映する (例: **攻撃力による自機の色変化**)
  4. **新規アップグレード「移動速度上昇」** を追加する
     - プレイヤーの移動速度レベルの初期値・最大値が**購入回数分だけ上昇**する
     - コスト = `10 * 4 ^ 購入回数`、購入回数上限 10

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | アイコン配置 (ひし形) | `ShopScene.setupIcons()` で、**画面中央 (240, 320) を対角線の中心とするひし形の 4 頂点** (外接円半径 95) にアイコンを配置。attackPower (240,225) 上 / hp (145,320) 左 / attackInterval (335,320) 右 / speed (240,415) 下。`UPGRADE_ORDER` で表示順を管理 |
| 2 | 購入回数バッジ | 各アイコンの右上 (オフセット (18,-18), 半径 11) に `fillCircle` (0x222233) + 白枠のバッジと、購入回数の `Text` (`badgeText`) を表示。`updateUpgradeDisplay()` で `setText(String(purchases))` |
| 3 | コスト表示 (アイコン下) | アイコン下 (`y + ICON_RADIUS + 16`) に `iconCostText` を表示。`コイン: N`、上限時は `MAX` |
| 4 | hover 情報パネル | ホバー中のアイコンの**直下**に動的に配置 (`getPanelPosition()`)。パネル上部はアイコンの底辺から `PANEL_GAP` (10) の間隔で、x は画面内に収まるよう clamped (例: 攻撃力 (240,225) → パネル (240,345)、速度 (240,415) → (240,535)、HP (145,320) → (150,440))。説明・購入回数・必要コイン数・購入ボタンを表示。更新() ではパネル内にポインターがある場合はそのパネルを維持する (パネル優先) ことで、パネルが他アイコンの上に重なっても購入ボタンが使えるようにする |
| 5 | 一覧表示モード | `setupToggle()` で切替ボタン (240,148, 130x30) を追加。`toggleListMode()` で `listMode` を切り替え、`iconContainer` / `rowContainer` の可視性を反転。ボタン文字は「一覧表示」<->「アイコン表示」へ切り替え |
| 6 | 一覧行 (setupRows) | `rowContainer` に 4 行 (ROW_Y: attackPower 215 / hp 310 / attackInterval 405 / speed 500, 各 440x92) を配置。各行にアイコン円・ラベル・説明・購入回数・コスト・購入ボタン。`rowBuyWasDown` で各行的購入ボタンの up->down エッジを判定 |
| 7 | 攻撃力による自機の色変化 | `MainScene.getPlayerColor()` で攻撃力 `atk` を `t = min(1, atk/16)` に正規化し、青 (0x33aaff) -> 赤 (0xff4488) を線形補間。`drawPlayer()` で `fillStyle(this.getPlayerColor())` を使用。`applyItemEffect('attack')` と `restart()` で `drawPlayer` を呼び再描画 |
| 8 | 移動速度上昇 (新規) | `config.ts` に `speed` を追加 (`maxPurchases: 10`, `coinCost: 10 * 4 ** purchases`)。`UpgradeStore` に `speed` を追加 (初期 0) |
| 9 | 速度レベルの反映 (MainScene) | `applyItemEffect('speed')` で最大値 `PLAYER.maxSpeedLevel + upgrades.speed` を計算し、未到達ならレベル +1、到達なら HP 上昇に代用。`restart()` で初期レベルを `1 + upgrades.speed` に設定 |
| 10 | 検証用フック (既存) | `window.__game` (report012 で追加) を利用。シーンインスタンス・アップグレード状態・コイン・移動距離・自機の塗り色を参照して検証 |

## ファイル構成 (変更)

```
src/
├── index.ts            # (変更なし) window.__game = game を公開
├── config.ts           # 変更: UPGRADE.speed (maxPurchases: 10, 10 * 4 ** purchases) を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # (変更なし)
│   ├── Laser.ts        # (変更なし)
│   └── Item.ts         # (変更なし)
├── scenes/
│   ├── TitleScene.ts   # (変更なし)
│   ├── ShopScene.ts    # 変更: ひし形アイコン / 購入回数バッジ / コスト表示 / hover パネル / 一覧表示モード (切替ボタン・行) / 速度アップ
│   └── MainScene.ts    # 変更: getPlayerColor() による自機の色変化 / applyItemEffect('speed') の最大値上昇 / restart() の初期速度レベル
└── utils/
    ├── CoinStore.ts    # (変更なし)
    └── UpgradeStore.ts # 変更: UpgradeKey / UpgradeState / load() に speed を追加
```

## 設定 (src/config.ts)

```ts
export const UPGRADE = {
  localStorageKey: 'incremental_shooting_upgrades',
  attackPower: {
    maxPurchases: Infinity,
    coinCost: (purchases: number) => 10 * 2 ** purchases,
  },
  hp: {
    maxPurchases: Infinity,
    coinCost: (purchases: number) => 10 * 2 ** purchases,
  },
  attackInterval: {
    maxPurchases: 5,
    coinCost: (purchases: number) => 5 * 10 ** (1 + purchases),
  },
  speed: {
    maxPurchases: 10, // 購入回数上限
    // 移動速度レベルの初期値 = 1 + 購入回数 (最大値も +購入回数)
    coinCost: (purchases: number) => 10 * 4 ** purchases, // 購入に必要なコイン数
  },
};
```

## 主な技術判断

- **ひし形配置**: ユーザーの「画面中央を対角線の中心にするひし形の頂点」の指示に従い、中心 (240,320) (= 画面中央)、半径 95 の 4 頂点に配置。正三角形 (report012) から変更。
- **パネルを各アイコンの直下に**: 固定位置 (report013 初期: (240,530)) では、他アイコンに hover してから底部パネルの購入ボタンまで移動する過程で速度アイコンを横切ってしまうため、速度以外が買えなかった。これを解決し、ホバー中のアイコンの直下にパネルを配置 (`getPanelPosition()` / `setPanelPosition()` で毎回位置を設定)。なお 160px 幅のパネルは上アイコンの下に置くと他アイコンと重なるが、更新() で「パネル内にポインターがあればそのパネルを維持」(パネル優先) とすることで、重なっても購入ボタンはクリック可能。
- **バッジ・コストの再描画**: `updateUpgradeDisplay()` を購入・切替時に一括で呼ぶ。バッジ (アイコン表示) と行 (一覧表示) が異なる表示モードでも同じ `upgrades` / `coins` state から再計算されるため、両モードで常に一致する。
- **切替ボタンと行的購入ボタンのエッジ判定**: update() 内で `leftButtonDown()` と `*WasDown` フラグによる up->down エッジを判定し、連打を防止。
- **攻撃力による色変化**: `getPlayerColor()` は攻撃力を 16 で正規化し、超過分は飽和 (min(1, t))。攻撃力レベル (アイテム取得) と購入回数の両方が `getAttackPower()` に反映されるため、色もそれに追従する。
- **速度レベルの最大値上昇**: `PLAYER.maxSpeedLevel + upgrades.speed` を動的に計算。初期レベルも `1 + upgrades.speed`。上限到達分は HP 上昇に代用 (size / speed / attackInterval と同一のルール)。
- **Phaser Text のテキスト取得**: ヘッドレス検証では Phaser 3.90 の `Text` は `getText()` メソッドを持たないため、`.text` プロパティを参照して検証 (実装自体に影響なし)。
- **Headless mouse click のタイミング**: `page.mouse.click` は down+up が 1 フレーム内のため Phaser の `leftButtonDown()` が一度も true にならず purchase がトリガーされない。検証では `mouse.down()` -> 80ms -> `mouse.up()` の遅い_press を用いた (実ユーザーのクリックはこれより長いため通常は動作する)。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (**59 個の断言**)。ビルド結果 (dist/) を static server でサーブし検証:
  - shop をクリック → ShopScene に遷移
  - 4 アイコンがひし形の頂点 (攻撃力 (240,225) / HP (145,320) / 間隔 (335,320) / 速度 (240,415))、すべて画面中央 (240,320) から等距離 95
  - 初期バッジはすべて `0`、コスト表示 `コイン: 10` (攻撃/HP/速度) / `コイン: 50` (間隔)
  - パネルがホバー中のアイコンの直下: 攻撃力 → (240,345)、速度 → (240,535)、HP → (150,440) (x は画面内に clamped)
  - 速度 hover パネルの説明・コスト表示 (`10 * 4^0 = 10`)、購入ボタンアクティブ
  - 速度購入 1 回 → コイン 90→80、バッジ 1、コスト `10 -> 40` (`10 * 4^1`)
  - トグルで一覧表示モードに切り替え、アイコン非表示・行表示、トグル文字「アイコン表示」へ
  - 一覧行の速度/攻撃力の購入回数・コスト表示、購入ボタンアクティブ
  - 一覧モードで攻撃力購入 → コイン 80→60、行の攻撃力購入回数 2、コスト `40` (`10 * 2^2`)、アイコンバッジも 2 に更新 (非表示だが状態は共有)
  - localStorage に attackPower=2 が保存
  - トグルでアイコン表示モードに戻す
  - 速度のバッジ 10、コスト表示 MAX、パネル購入回数表示、上限時は購入不可・ボタン非アクティブ色、6 目 (上限超過) の購入は不可能
  - リロード後にコインが永続
  - start をクリック → MainScene に遷移
  - 速度レベルが 11 に初期化 (`1 + 購入回数 10`)、HUD に `SPD: 11`
  - 攻撃力 3 の自機色は `0x5997E9`、攻撃力 4 の自機色は `0x6691E1` (青->赤の補間)
  - 速度レベル 11 で 600ms 間の移動距離 205.0px (期待 ~205px)
  - 速度レベルは最大値 20 に達 (`10 + 購入回数 10`)、最大値超過分は HP 上昇に代用 (+1)
- 上記 **59 個の断言すべて成功**。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- 一覧表示モードで各アップグレードの現在の効果値 (例: 速度レベル) を数値で表示する
- アイコンの hover パネルに、購入後の次のコスト/効果が変化することを事前に表示する
- アップグレードの視覚変化を、敵の接触音や粒子効果にも拡張する

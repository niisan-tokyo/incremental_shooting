# Report 012: ショップ画面の永続アップグレード

- 日付: 2026-12-02
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7
- 前回の作業: docs/report011.md (タイトル画面とコイン獲得)

## 目的

- ショップ画面 (ShopScene) に**永続アップグレード**機能を追加する (インクリメンタル要素)
  - 3 種類のアップグレードを、画面の**正三角形の頂点**にアイコンとして配置する
  - マウスオーバーで、説明・購入回数・必要コイン数・購入ボタンを表示する
  - 購入ボタンは**コインが足够なときのみアクティブ**。購入するとコインが消費され購入回数が +1 になる
  - 購入回数を localStorage に保存し、リロード後も永続する
- 各アップグレードの仕様 (ユーザー指定の計算式)
  - **攻撃力上昇**: 攻撃力の計算値 = `floor(購入回数 * 0.9 + 攻撃力レベル * (1 + 0.1 * 購入回数))`。コスト = `10 * 2^購入回数`。上限なし
  - **HP上昇量**: アイテム取得時の HP 増加量 = `1 + 購入回数`。コスト = `10 * 2^購入回数`。上限なし
  - **攻撃間隔**: 攻撃間隔レベルの初期値 = `1 + 購入回数`、最大値も `10 + 購入回数`。コスト = `5 * 10^(2 + 購入回数)`。上限 5
- 上記効果が MainScene のゲームプレイに反映される (攻撃力・HP 上昇量・攻撃間隔レベル)

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 正三角形アイコン配置 | `ShopScene.setupIcons()` で中心 (240, 300)、外接円半径 110 の正三角形の頂点に 3 つのアイコン (attackPower (240,190) / hp (左下) / attackInterval (右下)) を配置。各アイコンは `fillCircle` (アイテム色) + `lineStyle` + `strokeCircle` (白枠) で描画、中心にラベル表示 |
| 2 | hover 情報パネル | `update()` で `input.mousePointer` の位置がアイコン円内にあれば `showPanel(key)` を呼ぶ。パネル (PANEL_X=240, PANEL_Y=470, 300x160) に説明・購入回数・必要コイン数・購入ボタンを表示。マウスがパネル内にあれば表示を維持 (`currentPanel`)。パネル外に移動すれば隠す (`hidePanel()`) |
| 3 | 購入ボタンのアクティブ判定 | `showPanel()` で `canBuy = !maxed && this.coins >= cost`。購入可能時はボタン色 0x44aa44 / '購入'、不可能時は 0x333355 / '購入不可'。上限時は `必要コイン: MAX` と `購入回数: N/5 (MAX)` を表示 |
| 4 | 購入処理 | `purchase(key)` で上限・コイン不足をガードし、`upgrades[key] += 1`、`this.coins -= cost`。`CoinStore.save()` / `UpgradeStore.save()` で localStorage に保存し、パネルを再表示 |
| 5 | 攻撃力上昇の反映 | `MainScene.getAttackPower()` で `floor(p * 0.9 + playerAttack * (1 + 0.1 * p))` を計算。敵との衝突時に `enemy.hp -= this.getAttackPower()`。HUD (`updateAttackText()`) に計算値 ATK を表示 |
| 6 | HP上昇量の反映 | `MainScene.getHpGain()` で `1 + upgrades.hp` を返す。`applyItemEffect()` の hp / size / attackInterval / speed の上限超過分すべてがこの値で HP 増加に代用される |
| 7 | 攻撃間隔の反映 | `applyItemEffect('attackInterval')` で最大値 `PLAYER.maxAttackIntervalLevel + upgrades.attackInterval` を計算し、未到達ならレベル +1、到達なら HP 上昇に代用。`restart()` で初期レベルを `1 + upgrades.attackInterval` に設定 |
| 8 | localStorage 保存 | `UpgradeStore` (src/utils/UpgradeStore.ts) で `incremental_shooting_upgrades` キーに `{ attackPower, hp, attackInterval }` を JSON 保存。読込時に上限超過値は `maxPurchases` まで clamp する。try/catch で保存不能環境も回避 |
| 9 | リスタート時の状態リセット (修正) | `MainScene.create()` の末尾で `this.upgrades = UpgradeStore.load()` を呼び、既存の freeze クイック (game over / clear → タイトル → start で gameOver フラグが残り凍結する現象) を解消。create() ごとにアップグレードを読み込み、`restart()` でゲーム状態を初期値にリセットする |
| 10 | 検証用フック | `src/index.ts` に `window.__game = game` を公開 (declare global で型定義)。ヘッドレス検証用 |

## ファイル構成 (変更)

```
src/
├── index.ts            # 変更: window.__game = game を公開 (declare global)
├── config.ts           # 変更: UPGRADE (localStorageKey / attackPower / hp / attackInterval) を追加
├── entities/
│   ├── Bullet.ts       # (変更なし)
│   ├── Enemy.ts        # (変更なし)
│   ├── Leader.ts       # (変更なし)
│   ├── Boss.ts         # (変更なし)
│   ├── Laser.ts        # (変更なし)
│   └── Item.ts         # (変更なし)
├── scenes/
│   ├── TitleScene.ts   # (変更なし)
│   ├── ShopScene.ts    # 変更: 永続アップグレードのショップ UI (三角形アイコン / hover パネル / 購入ボタン) に書き換え
│   └── MainScene.ts    # 変更: アップグレード効果適用 (getAttackPower / getHpGain / applyItemEffect) / create() でのアップグレード読み込みと状態リセット
└── utils/
    ├── CoinStore.ts    # (変更なし)
    └── UpgradeStore.ts # 新規: localStorage へのアップグレード購入回数読み書き
```

## 設定 (src/config.ts)

```ts
export const UPGRADE = {
  localStorageKey: 'incremental_shooting_upgrades', // 各アップグレードの購入回数保存キー
  attackPower: {
    maxPurchases: Infinity, // 購入制限なし
    // 攻撃力の計算値 = floor(購入回数 * 0.9 + 攻撃力レベル * (1 + 0.1 * 購入回数))
    coinCost: (purchases: number) => 10 * 2 ** purchases, // 購入に必要なコイン数
  },
  hp: {
    maxPurchases: Infinity, // 購入制限なし
    // HP上昇アイテム取得時のHP上昇量 = 1 + 購入回数
    coinCost: (purchases: number) => 10 * 2 ** purchases, // 購入に必要なコイン数
  },
  attackInterval: {
    maxPurchases: 5, // 購入回数上限
    // 攻撃間隔レベルの初期値 = 1 + 購入回数 (最大値も +購入回数)
    coinCost: (purchases: number) => 5 * 10 ** (1 + purchases), // 購入に必要なコイン数
  },
};
```

## 主な技術判断

- **ボタン操作の方式**: report011 で TitleScene / ShopScene が採用した方式 (update() 内で `input.mousePointer.leftButtonDown()` と pointer の x/y がボタン範囲内かどうかの判定、up -> down エッジ判定) を ShopScene の購入ボタンにも共有している。
- **hover パネルの維持**: アイコン円内か、すでに表示中のパネル矩形内のいずれか whichever かで表示を維持する。これにより「アイコンに hover → パネル内に移動 → ボタンクリック」の操作でパネルが滅けずに保たれる。
- **攻撃力の計算値を毎回計算**: 攻撃力はレベル値を直接変更せず、`getAttackPower()` で `playerAttack` (攻撃力レベル) と購入回数 p から毎回計算する。これで攻撃力レベル (アイテム取得で +1) と購入回数の両方が反映される。
- **攻撃間隔の上限超過時の代用**: attackInterval アイテム取得でレベルが最大値に達している場合、HP 上昇 (`getHpGain()`) に代用する (size / speed と同一のルール)。
- **UpgradeStore の clamp**: リード時に上限超過値 (例: 上限 5 の attackInterval が 7 保存されている) は `maxPurchases` まで落とす。これにより古いデータでも安全に動作する。
- **window.__game フック**: ヘッドレス検証 (puppeteer) でシーンインスタンス・アップグレード状態・コインを直接参照するために `window.__game` を公開した。type 定義は `declare global { interface Window { __game: Phaser.Game } }` で追加。

## 検証

- `npm run build` (`tsc --noEmit && vite build`) で型チェック・ビルド成功。
- ヘッドレス Chromium (puppeteer) で実行検証 (**36 個の断言**)。ビルド結果 (dist/) を static server でサーブし検証:
  - shop をクリック → ShopScene に遷移
  - アイコン 3 つの位置が正三角形の頂点 (攻撃力 (240,190)、HP 左下、攻撃間隔 右下)、3 辺が等長
  - 攻撃力アイコンに hover → パネル表示、説明 `攻撃力上昇: 攻撃力の計算値を上昇`、`購入回数: 0`、`必要コイン: 10`、購入ボタン表示
  - コイン不足時は `購入不可` 表示
  - 攻撃力購入 1 回 → コイン 100→90、購入回数 0→1、localStorage `incremental_shooting_coins` = '90'、`incremental_shooting_upgrades` の attackPower = 1
  - 攻撃力購入 2 回 → コイン 90→70、購入回数 1→2
  - 攻撃間隔 5 回購入 → 購入回数 5 (上限)、コインが消費
  - 攻撃間隔上限時の表示 `必要コイン: MAX` / `購入回数: 5/5 (MAX)` / `購入不可`、6 目購入は不可
  - HP アップグレード 1 回購入 → 購入回数 1
  - リロード後: 攻撃力 2 / HP 1 / 攻撃間隔 5 / コインがすべて永続
  - MainScene: 攻撃力の計算値 = `floor(2*0.9 + 1*1.2)` = 3、初期 playerAttack = 1、HUD に `ATK: 3` 表示
  - HP 上昇量 = `1 + 購入回数` = 2 (applyItemEffect('hp') で playerHp +2)
  - 攻撃間隔の初期レベル = `1 + 5` = 6、アイテム取得で 6→7、最大値 (15) で HP 上昇に代用
  - リスタート時に攻撃間隔レベルが 6 に戻る
- 上記 **36 個の断言すべて成功**。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー
```

`npm run build` は `tsc --noEmit` (型チェック) を先行実行するため、TypeScript の型エラーがないことが確認できます。

## 今後の拡張候補 (参考)

- アップグレードのアイコンに購入回数バッジやコストの視覚化を追加する
- ショップ画面に「全 upgrades を一覧表示」モードを追加する
- アップグレード効果をゲーム内の表示 (例: 攻撃力の色変化) に反映する

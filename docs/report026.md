# Report 026: アップグレードShop調整 (攻撃間隔無制限・ドローン価格) / stage3 シミュレーションツール / ボス出現タイミング修正 / stage2・stage3 パラメータ調整

- 日付: 2026-12-05
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report025.md (stage3 追加 & デバッグ機能 & タイトル画面のデバッグコマンド表示)

## 目的

- **Shop パラメータ調整**:
  - `attackInterval` (攻撃間隔) の購入上限を撤廃 (無制限)
  - ドローンの価格を `5000 * 10 ** purchases` に変更 (価格を高くし、コインを貯めてドローンまで届くとクリアしやすくなる設計)
- **stage3 のシミュレーションツール** (`tools/stage3.ts`) を新設し、購入予算 (約 300 コイン / 約 1000 コイン / ドローン 1 体付き) ごとにクリア予測と獲得コインを調べる。
- **ボス出現タイミングの修正**: 「Boss incoming!」が表示されてもボスが出ない（長く遅延）問題を修正。
- **stage2 / stage3 パラメータ調整**: stage3 でドローンなしの強 build (各 10 回、速度 4) でも物量に押し切られなくな도록、
  - stage2: `bossIntervalSeconds` 120 → 110 (ユーザー手動で 110 に調整: ボス出現間隔の延長によりコイン獲得量を増大)
  - stage3: `spawnStepSeconds` 30 → 60, `enemyHpStepSeconds` 35 → 45

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | attackInterval 購入上限の撤廃 | `config.ts`: `UPGRADE.attackInterval.maxPurchases` を `5` → `Infinity` (コメント「購入制限なし」) |
| 2 | ドローン価格変更 | `config.ts`: `UPGRADE.drone.coinCost` を `5 * 10 ** (2 + purchases)` → `5000 * 10 ** purchases` (1体 5000 / 2体 50000 / 3体 500000 ...) |
| 3 | stage3 シミュレーションツール | `tools/stage3.ts` (新規): 購入予算ベースの loadout 群 (budget300 / budget1000 / +drone1 / 高レベル無ドローン / player build 等) を `simulate()` で 5 シード実行し clear 率 / コイン / 時間 / minHP / コストを出力 |
| 4 | ボス出現タイミングの修正 | `MainScene.ts`: ボス出現に必要な撃破数 (`requiredKills`) を、**ステージ開始時と各ボス撃破時**に現在の生成レートで**固定**する。以前は毎フレーム現在の (上昇する) 生成レートで再計算していたため、必要数が増え続け、ボスの出現が大幅に遅延していた |
| 5 | stage2 パラメータ | `config.ts`: `STAGES.stage2.bossIntervalSeconds` 120 → 110 (ユーザー手動: ボス間隔の延長でコイン獲得量増大) |
| 6 | stage3 パラメータ | `config.ts`: `STAGES.stage3.spawnStepSeconds` 30 → 60, `enemyHpStepSeconds` 35 → 45 |
| 7 | シミュレーションの正確化 | `tools/sim.ts`: (a) `requiredKills` を固定化 (ゲームの修正と一致)、(b) ボス出現中の難易度固定 (敵 HP / 生成頻度) をモデル化 (`difficultyTime` をボス出現中に非更新) |
| 8 | テスト更新 | `config.test.ts`: stage2 の `bossIntervalSeconds` を 120 → 110 に更新 (前回のShop調整分は report 対象だが本セッションで反映: drone コスト / attackInterval 上限) |

## ファイル構成 (変更)

```
src/
├── config.ts              # 変更: attackInterval.maxPurchases=Infinity / drone.coinCost=5000*10^p / stage2.bossIntervalSeconds=110 / stage3.spawnStepSeconds=60 / stage3.enemyHpStepSeconds=45
└── scenes/
    └── MainScene.ts       # 変更: requiredKills フィールド / computeRequiredKills() / updateBossSpawn() / onBossDefeated() / restart()
tools/
├── sim.ts                 # 変更: requiredKills 固定化 / ボス出現中の難易度固定 (difficultyTime)
└── stage3.ts              # 新規: stage3 の予算ベース loadout シミュレーションツール
test/
├── unit/
│   ├── config.test.ts     # 変更: stage2.bossIntervalSeconds=110 (＋Shop調整分の drone コスト / attackInterval 上限)
│   ├── UpgradeStore.test.ts # 変更: attackInterval の上限解除に伴うテスト調整
│   └── ...                # (Shop調整分の drone コスト)
└── e2e/
    └── shop.test.ts       # 変更: drone コスト (5000 / 50000 / 5回合計 55,555,000) のアサーション
```

## 主な技術判断

- **ボス出現タイミングの修正方式 (ボス撃破時に再固定)**: ユーザーが提示した 2 案 (① ステージ開始時に計算 / ② ボス撃破時に逆算して設定し直す) のうち、**②** を採用した。
  - 理由: ボスの間隔は `bossIntervalSeconds` に近いよう保てたい。生成レートは進行中に上昇するため、
    - 案① (開始時に固定): 必要撃破数が初期 (最低) レートで固定されるため、後に撃破速度が上がり、後のボスほど**早く**現れる (間隔が短縮される)。
    - 案② (撃破時に固定): 各ボス間隔をその時点の生成レートで基準にするため、**`bossIntervalSeconds` に近い間隔**を保てる。
  - 実装: `requiredKills` は `restart()` (ステージ開始) と `onBossDefeated()` (ボス撃破) で `computeRequiredKills()` を呼んで固定。`updateBossSpawn()` はこの固定値を参照する。
  - 注: 案① に変更したい場合は `onBossDefeated()` 側の `requiredKills` 固定を削除し、`restart()` 固定のみで済み。
- **シミュレーションのボス出現中難易度固定**: ゲームの `updateDifficulty()` は `if (this.boss) return;` でボス出現中に敵 HP / 生成頻度を固定する。既存シミュレーションは `t` から常に算出していたためボス戦中も難易度が上昇し、実際より厳しい傾向だった。`difficultyTime` をボス出現中に非更新にしてゲームと一致させた。
- **Player build の定義**: 「ドローンなしのアップグレード各 10 (速度のみ 4)」は、上限を超えない範囲で `attackPower:10, hp:10, attackInterval:10, speed:4, spread:2 (上限), penetrate:1 (上限), itemRange:5 (上限)` とした。
- **User build の定義**: ユーザー報告の「攻撃・HPlv11, 攻撃間隔lv10, spdlv5, 貫通・同時発射あり」は、購入回数ベースで `attackPower:11, hp:11, attackInterval:10, speed:5, spread:2, penetrate:1, itemRange:5` と解釈してシミュレーション。
- **攻撃間隔の無制限化の Shop 影響**: `ShopScene` は `purchases >= maxPurchases` で MAX 判定するため `Infinity` で自然に対応 (無制限表示・購入可)。`MainScene` のドローン用 `maxPurchases + 1` は影響なし。

## シミュレーション結果 (stage3: spawnInterval=700, spawnStepSeconds=60, enemyHpStepSeconds=45)

| loadout | 購入コスト | クリア | 平均コイン | 平均時間 | minHP |
|---|---|---|---|---|---|
| budget300 (同時発射なし) | 299 | 0/5 | 0 | 0s | -0.01 |
| budget1000 (同時発射+貫通+ATK7) | 939 | 2/5 | 642 | 234s | -0.44 |
| budget6000 (+ドローン 1) | 5939 | 5/5 | 1212 | 321s | 1.00 |
| weak attack (sp1, ATK3) | 679 | 0/5 | 0 | 0s | -0.13 |
| strong attack (sp1, ATK10) | 2343 | 5/5 | 1362 | 349s | 1.00 |
| high level no drone (各 9) | 876043 | 5/5 | 1383 | 354s | 1.00 |
| **player build (各 10, spd4, ドローンなし)** | **1165619** | **5/5** | **1193** | **317s** | **1.00** |
| **user build (atk11 hp11 int10 spd5, ドローンなし)** | **1170227** | **5/5** | **1184** | **315s** | **1.00** |

**ポイント**:
- 同時発射 (spread) なしでは最初から追いつかず即死 (0/5) —— 設計意図通り (spread は必須)。
- 同時発射+貫通でも攻撃力不足 (ATK7) では後半に物量が追いつかず 2/5 (不確実)。
- 攻撃力充足 (ATK10) かドローン 1 体であれば **5/5 クリア**。
- ユーザーが実際にプレイして物量に押し切られた build (各 10、速度 4、ドローンなし) は、上記パラメータ調整により **5/5 クリア** に。
- ユーザーが実プレイでクリアした build (攻撃/HP 11回, 攻撃間隔 10回, 速度 5回, 貫通・同時発射あり) もシミュレーションで **5/5 クリア** 確認 (購入コスト 1170227)。
- ドローン (5000) はコスト効率が高いクリア手段 (budget6000 で 5/5)。

## 検証

- `tsc --noEmit` で型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **6 ファイル / 85 テストすべて成功** (duration ~1s)
- `npm run test:e2e`: **61 テストすべて成功**
  - ボス関連: 「spawnInterval は 100ms の下限で制限される」/「ボス出現は killCountSinceBoss が ... に達したときに発生」/「ボス出現直前に『Boss incoming!』を予告表示し、ボス出現時に隠す」すべて成功

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)

# シミュレーション
npm run sim        # tsx tools/sim.ts — 全ステージのシミュレーション
tsx tools/stage3.ts  # stage3 の予算ベース loadout シミュレーション
tsx tools/tune.ts    # stage3 の enemyHpStep 掃群 (loadout 別)
```

## 今後の拡張候補 (参考)

- **ボス出現タイミングの方式**: 現状は「ボス撃破時に再固定」(案②)。もし「ステージ開始時に計算」(案①) にしたい場合は `onBossDefeated()` 側の `requiredKills` 固定を削除すればよい。
- **stage3 の難易度再調整**: `tools/tune.ts` / `tools/stage3.ts` で `enemyHpStep` / `spawnStepSeconds` を掃群し、希望のクリア率 (例: player build が 5/5 / 中間 build が 3/5) に合う値を確定する。
- **ボス出現間隔の可視化**: シミュレーションに「ボス出現時刻」を出力し、間隔が `bossIntervalSeconds` に近づくことを数値で確認する。

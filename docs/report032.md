# Report 032: stage4 追加 & 最終ボス「惑星殲滅戦艦-ドレッドノート」実装 / シミュレーションのレーザーダメージ反映

- 日付: 2026-12-06
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report031.md (ボス名日本語化 / スティンガー召喚間隔短縮 / 敵の描画・当たり判定を (x, y) 中心に揃える / ボス名前面表示 / 初期 HP のアップグレード反映)

## 目的

- **stage4** を最終ステージとして追加し、新ボス「惑星殲滅戦艦-ドレッドノート」を実装する。
- シミュレーション (`tools/sim.ts`) が雑魚敵 (スティンガー / ガンシップ) のレーザーダメージを反映するよう改善し、stage4 のバランスをシミュレーションベースで評価・調整する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 新ボス「dreadnought」 | `config.ts`: `BossType` に `'dreadnought'`、`DreadnoughtConfig` インターフェイス追加、`BOSS_TYPES.dreadnought` = `{ name: '惑星殲滅戦艦-ドレッドノート', hpMultiplier: 500, sizeMultiplier: 5, scaleX: 1, scaleY: 1, laserInterval: 500, laserSpeedMultiplier: 0.5, laserRadiusMultiplier: 10, laserDamageMultiplier: 4 }` |
| 2 | dreadnought エntity | `entities/Dreadnought.ts` (新規): 500ms 間隔でボスのランダムな位置から自機に向けて発射 (速度 = `BOSS.laserSpeed x 0.5`、半径 = `BOSS.laserRadius x 10`、ダメージ = 発射時の敵 HP x 4)。`hasDoubledSpawn` フラグで `hp / maxHp <= 0.5` 時に一度だけ `setSpawnCountMultiplier(2)` を呼ぶ |
| 3 | スポーン倍率機構 | `utils/EnemySpawner.ts`: `spawnCountMultiplier` フィールド (デフォルト 1) / `setSpawnCountMultiplier(multiplier)` / `reset()` で 1 にリセット / spawn loop で `stage.spawnCount x spawnCountMultiplier`。`entities/Boss.ts`: `BossCallbacks` に `fireLaser` の `radius?` / `setSpawnCountMultiplier` を追加 |
| 4 | laser の半径可変 | `entities/Laser.ts`: コンストクタに `radius` 任意パラメータ追加 (デフォルト `BOSS.laserRadius`) |
| 5 | MainScene の配線 | `MainScene.ts`: `Dreadnought` import / `createBoss` の `dreadnought` 分岐 / `bossCallbacks` に `setSpawnCountMultiplier` を配線 / `spawnLaserAt` に `radius?` を追加し Laser に渡す |
| 6 | stage4 ステージ設定 | `config.ts`: `StageId` に `'stage4'`、`STAGES.stage4` (enemyBaseHp=10, enemyHpStep=10, enemyHpStepSeconds=40, spawnInterval=600, spawnStepSeconds=50, spawnRateStep=0.35, spawnCount=4, spawnRates と stage3 同一、bosses: swarmNest x1 -> orbitalSniper x2 -> swarmNest x3 -> starSaber x2 -> dreadnought x1)、`STAGE_ORDER` に `'stage4'` を追加 |
| 7 | TitleScene の対応 | `TitleScene.ts`: stage4 の行 (text / rect / lockText4) を STAGE4_Y=400 に追加、キー `'4'` 対応、menu / selectStage / isRowEnabled / updateSelection / confirm を stage4 対応。SELECTED_Y / START_Y / SHOP_Y を 440 / 480 / 540 に移動 (stage1/2/3 は不変) |
| 8 | e2e helpers / テスト | `helpers.ts`: `STAGE4_BTN` (240,400) 追加、`START_BTN` y=480 / `SHOP_BTN` y=540 更新、`selectStage` を stage4 対応。`stage.test.ts`: stage4 のロック表示 / unlocked / クリック無効 / 開始時設定反映 / キー移動時 locked skip の 5 件を追加 |
| 9 | シミュレーション改善 | `tools/sim.ts`: `MINION_LASER_HIT_FRAC = 0.1` / `STAR_SABER_LASER_HIT_FRAC = 0` / `MAX_LIVE_ENEMIES = 100` を追加。生息数 `liveCount = min(totalRate / killRate, MAX_LIVE_ENEMIES)`、各レーザーの発射数 x 10% 命中 x (eh x hpMultiplier) を HP に反映。dreadnought 分岐 (500ms / 4x damage / HP半減で spawn 2倍) を追加。stage4 loadout シナリオを追加 |
| 10 | ユニットテスト | `Boss.test.ts`: `setSpawnCountMultiplier` モック追加、Dreadnought の describe ブロック (8 テスト) を新規追加。`config.test.ts`: `STAGE_ORDER` に stage4、stage4 のボスリスト / 生値 / stage4 > stage3 の難易度 / stinger・gunship は stage3・stage4 にのみ存在 を追加。`StageStore.test.ts`: 無効値テストで 'stage4' → 'stage5'、stage4 のロックテストを追加 |

## ファイル構成 (変更)

```
src/
├── config.ts              # 変更: dreadnought を BOSS_TYPES / StageId / STAGES / STAGE_ORDER に追加
├── entities/
│   ├── Laser.ts           # 変更: コンストクタに radius パラメータ追加
│   ├── Boss.ts            # 変更: BossCallbacks に radius? / setSpawnCountMultiplier を追加
│   └── Dreadnought.ts     # 新規: 最終ボス実装
├── utils/
│   └── EnemySpawner.ts    # 変更: spawnCountMultiplier / setSpawnCountMultiplier / reset
└── scenes/
    ├── MainScene.ts       # 変更: dreadnought の createBoss 分岐 / callbacks 配線 / spawnLaserAt の radius
    └── TitleScene.ts      # 変更: stage4 の行 / キー / locked 判定 / start・shop の下移
test/
├── unit/
│   ├── Boss.test.ts       # 変更: Dreadnought テスト追加
│   ├── config.test.ts     # 変更: stage4 のテスト追加
│   └── StageStore.test.ts # 変更: stage4 のテスト追加
└── e2e/
    ├── helpers.ts         # 変更: STAGE4_BTN / START_BTN / SHOP_BTN / selectStage
    └── stage.test.ts      # 変更: stage4 の e2e テスト 5 件
tools/
└── sim.ts                 # 変更: レーザーダメージ反映 / dreadnought / stage4 loadout
docs/
├── spec.md                # 変更: stage4 / dreadnought を反映
└── report032.md           # 新規: 本レポート
```

## 主な技術判断

- **dreadnought のレーザーの「10倍の大きさ」**: レーザーの半径が `BOSS.laserRadius` (6) の 10 倍 (60 px) と解釈。半径が 10 倍で速度が半分の大型弾は、回避を困難にすることを想定。
- **dreadnought の HP 半減時の spawn 2 倍**: 「敵の同時スポーン数を 2 倍」は `spawnCount` に対する倍率として実装。`EnemySpawner` に `spawnCountMultiplier` を追加し、dreadnought が `hp / maxHp <= 0.5` になった瞬間に一度だけ `2` を設定。ボスが倒壊すると次のボス出現時に `reset()` で 1 に戻る (once-only を `hasDoubledSpawn` フラグで保証)。
- **出現率は stage3 と同一**: ユーザー指定通り `spawnRates` は stage3 と同じ (missile 770 / heavyMissile 100 / stinger 100 / gunship 30)。
- **stage4 の「他のパラメータ」は stage3 より厳しく**: `enemyHpStep` / `spawnRateStep` / `bossLaserMinInterval` など、stage3 に対して全パラメータで難しい方向に設定 (例: `enemyHpStep` 8 → 10、`spawnRateStep` 0.3 → 0.35、`bossLaserMinInterval` 100 → 80)。
- **シミュレーションのレーザーダメージモデル**: スティンガー / ガンシップがプレイヤーに発射するレーザーを「出現時に生きている敵の総数」の定常状態近似でモデル化 (`liveCount = min(totalRate / killRate, 100)`)。命中率はスティンガー・ガンシップ 10%、starSaber は 0% (ユーザー指定)。このことで生存力のモデルが現実的になる。
- **初期 HP のモデル修正**: `tools/sim.ts` のプレイヤー初期 HP が `PLAYER.baseHp` (1) だったため、実ゲーム (MainScene の `PLAYER.baseHp + upgrades.hp`) と不一致だった。`PLAYER.baseHp + hpPurchases` に修正 (report031 で MainScene を修正したが、sim は未対応だった)。
- **minHP の初期値の修正**: `let minHp = 1` がプレイヤーの初期 HP (`s.hp`) でなかったため、minHP が常に 1.0 以上になるartifact が起きる。`let minHp = s.hp` に修正し、実際に到達した最小 HP が正しく記録されるようにした。

## 検証

- `tsc --noEmit`: 型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **124 テストすべて成功**
  - `Boss.test.ts`: Dreadnought テスト 8 件追加 (発射間隔 500ms / 発射点 / 速度 0.5x / 半径 10x / ダメージ 4x / 方向 / HP 半減で multiplier(2) が一度だけ等)
  - `config.test.ts`: stage4 のボスリスト / 生値 / 難易度 / stinger・gunship の出現率限定
  - `StageStore.test.ts`: stage4 のロック / 無効値
- `npm run build`: 成功
- `npm run sim`: 正常実行。stage4 の結果 (loadout は仮定):
  - no upgrades / basic x1 / basic + penetrate: **0/5** (クリア不能)
  - stage3 loadout: **5/5** クリア (平均時間 ~321s, minHP ~10.2 / 11)
  - stage4 loadout: **5/5** クリア (平均時間 ~313s, minHP ~14.2 / 15)
  - 強 loadout でクリア可能、弱 loadout でクリア不能、という難易度カーブが得られた。
- `npm run test:e2e`: (実行予定)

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
```

## 今後の拡張候補 (参考)

- **stage4 の難易度チューニング**: 現在 strong loadout では minHP が残り (10/11, 14/15) で比較的余裕がある。`tools/sim.ts` の loadout 仮定を調整して、希望の難易度 (例: strong loadout が minHP ~5 / 11 程度) に合う `enemyHpStep` / `spawnRateStep` / `bossLaserMinInterval` を確定する。
- **dreadnought のレーザーの回避性**: 半径 60 px / 速度 150 px/s の大型弾は回避が難しい。必要に応じて発射間隔 (500ms) や半径を調整する。
- **stage4 専用のシミュレーションツール**: `tools/stage3.ts` に相当する `tools/stage4.ts` を新設し、購入予算ベースの loadout 群でクリア率を確認する。
- **召喚敵のレーザーダメージ**: 現在の sim は「生息中の総数」の定常状態近似。orbitalSniper / starSaber が召喚するスティンガー・ガンシップのレーザーも同様に反映する拡張候補。

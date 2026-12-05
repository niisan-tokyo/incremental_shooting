# Report 029: メインシーンの分割 (ボスの攻撃/召喚 → Boss.ts / 敵の出現・難易度 → EnemySpawner.ts) & ボスのクラス分解

- 日付: 2026-12-05
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report028.md (ボスを 3 種に分割 / ステージごとのボス順序リスト / 時間ベースの出現)

## 目的

- `MainScene.ts` (1188 行) の god object を分解し、結合度を下げる:
  - ボスの種別ごとの**攻撃・召喚**ロジックを `src/entities/Boss.ts` に抽出 (シーンへの依存を `BossCallbacks` 経由で一方向にする)
  - **敵の出現** (種類・位置) と**難易度上昇** (敵 HP・生成頻度) を `src/utils/EnemySpawner.ts` に抽出
- ボスの 3 種 (swarmNest / orbitalSniper / starSaber) をそれぞれ独立的クラスに分解 (敵の Drone / Gunship / HeavyMissile / Stinger と同じパターン)
- 各モジュールが独立に管理・テスト可能になることで開発効率を上げる。
- **ゲーム動作は不変**保持。`tools/sim.ts` の出力が変更前と byte-identical であることを検証する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | ボスの callback インターフェース | `Boss.ts`: `BossCallbacks` (`fireLaser(x, y, vx, vy, damage)` / `spawnStinger()` / `spawnGunship()`) を新設。`Boss` コンストラクタに `callbacks` を追加 |
| 2 | Boss のクラス分解 | `Boss.ts` を abstract base class に変更 (移動・召喚計算・`BossCallbacks` を共有)。`SwarmNest.ts` / `OrbitalSniper.ts` / `StarSaber.ts` の新規クラスを `Boss` に継承させ、各の `update()` で種別の攻撃・召喚を実装。`StarSaber` は `move()` を空にオーバーライドして固定。MainScene の `createBoss()` で種別 → サブクラスを生成 |
| 3 | EnemySpawner の新設 | `src/utils/EnemySpawner.ts` (新規): 敵の出現 (種類・位置) と難易度上昇を一括管理。`update(delta, bossActive)` / `reset()` / `spawnStinger()` / `spawnSummonedGunship()`。getter `enemyHp` / `spawnInterval` |
| 4 | MainScene の分解 | `MainScene.ts`: `spawner` / `bossCallbacks` フィールドを新設、`enemyHp` を getter (spawner 経由) に変更。`update()` で `this.spawner.update(delta, !!this.boss)` (元の `updateSpawning` の位置)。`spawnBoss()` は `createBoss()` でサブクラスを生成。`restart()` は `this.spawner.reset()`。新メソッド `spawnLaserAt(x, y, vx, vy, damage)` |
| 5 | メソッドの削除 | `MainScene.ts`: `updateSpawning` / `updateDifficulty` / `rollEnemyType` / `spawnEnemy` / `spawnMissile` / `spawnHeavyMissile` / `spawnStinger` / `spawnGunship` / `fireSwarmNestLaser` / `fireOrbitalSniperLaser` / `fireStarSaberLaser` / `getSummonCount` / `spawnSummonedGunship` を削除 (Boss / EnemySpawner に移動) |
| 6 | テストの更新 | `test/e2e/stage.test.ts`: stage1/2/3 の初期テストを `spawner.spawnInterval` で参照するよう変更 (3 箇所)。`test/e2e/main.test.ts`: 「spawnInterval は 100ms の下限で制限される」を `scene.spawner.updateDifficulty(1_260_000)` で実行するよう変更 |
| 7 | AGENT.md の更新 | `AGENT.md`: ファイルマップと影響範囲マトリックスを新構造 (EnemySpawner / Boss サブクラス) に反映 |
| 8 | ユニテストの追加 (EnemySpawner / Boss) | `test/unit/EnemySpawner.test.ts` / `test/unit/Boss.test.ts` (新規): `Phaser` をモック (`test/unit/helpers/phaserMock.ts`) し、spawner の難易度上昇・生成、ボスの種別ごとの発射・召喚を直接テスト |

## ファイル構成 (変更)

```
src/
├── entities/
│   ├── Boss.ts            # 変更: abstract base class / BossCallbacks / 共有の移動・召喚計算
│   ├── SwarmNest.ts       # 新規: swarmNest の攻撃 (HP 比例間隔、両端発射)
│   ├── OrbitalSniper.ts   # 新規: orbitalSniper の攻撃 (1.5 倍速・一定間隔) + スティンガー召喚
│   └── StarSaber.ts       # 新規: starSaber の攻撃 (バースト) + ガンシップ召喚 / move() で固定
├── scenes/
│   └── MainScene.ts       # 変更: spawner / bossCallbacks / enemyHp getter / spawnBoss / createBoss / updateBoss / spawnLaserAt / spawn・難易度メソッド削除
└── utils/
    └── EnemySpawner.ts    # 新規: 敵の出現 + 難易度上昇
test/
├── unit/
│   ├── EnemySpawner.test.ts  # 新規: 難易度上昇 / 生成 (Phaser mock)
│   ├── Boss.test.ts          # 新規: 種別ごとの発射 / 召喚 (Phaser mock)
│   └── helpers/
│       └── phaserMock.ts     # 新規: unit test 用 Phaser mock (Triangle / Math)
└── e2e/
    ├── main.test.ts       # 変更: spawnInterval 下限テストを spawner に変更
    └── stage.test.ts      # 変更: spawnInterval を spawner 経由で参照
```

## 主な技術判断

- **callback インターフェース (BossCallbacks)**: ボスはレーザーを発射・敵を召喚する必要があるが、それらはシーン側のオブジェクトプール・グループを使用する。そのため `Boss` が `MainScene` の内部に直接依存しないよう、コンストラクタで callback を渡す (一方向依存: `Boss` → `BossCallbacks`)。
- **ボスのクラス分解**: ボスの 3 種は「同じ実体のバリエーション」だが、敵 (Drone / Gunship / HeavyMissile / Stinger) と同じパターンに合わせるため、`Boss` を abstract base class にし、種別ごとの `update()` を各サブクラスに実装した。`SwarmNest` / `OrbitalSniper` / `StarSaber` は `static readonly type` を持ち、ベースコンストラクタに自分の種別を渡す。`StarSaber` は `move()` を空にオーバーライドして固定。MainScene の `createBoss()` で種別 → サブクラスを生成する。
- **難易度計算は spawner に集約**: `enemyHp` / `spawnInterval` は `updateDifficulty()` が `difficultyTime` に基づいて計算する。シーン側はレーザーのダメージ・ボス HP でこれを使用するため、getter (`get enemyHp()` / `get spawnInterval()`) で露出する。
- **getter とフィールド名の衝突回避**: フィールド `enemyHp` / `spawnInterval` を `currentEnemyHp` / `currentSpawnInterval` に改名し、同名の public getter を定義できるようにした。
- **呼び出し位置を維持**: `spawner.update` は元の `updateSpawning` が呼ばれていた位置 (`handleCollisions()` の直後) で呼ぶため、フレーム内での処理順序は保たれる。
- **動作不変の検証方法**: `tools/sim.ts` は seeded RNG (mulberry32, 固定 SEEDS) なので決定論的。リファクタリング前後の出力が byte-identical であることを確認し、動作不変を証明した。
- **Phaser mock (unit test)**: `Phaser` は読み込み時に `window` を読むため node (vitest) ではロードできない。そのため `vi.mock('phaser')` でモックし、最小の `GameObjects.Triangle` (x / y / setPosition) と `Math.Angle.Between` / `Math.Distance.Between` (実装と同一) / `Math.Between` (中央値で決定論化) を提供している。

## 検証

- `tsc --noEmit`: 型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **8 ファイル / 111 テストすべて成功**
  - 新規: `test/unit/EnemySpawner.test.ts` (11) / `test/unit/Boss.test.ts` (12) — `Phaser` を mock して直接テスト
- `npm run test:e2e`: **63 テストすべて成功**
  - 書き換え: 「spawnInterval は 100ms の下限で制限される」(spawner 経由)
  - 書き換え: stage1 / stage2 / stage3 の初期テスト (spawnInterval を spawner 経由で参照)
- `npm run build`: 成功
- `npm run sim`: **baseline と byte-identical** (動作不変)

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)

# 検索ツール
npm run search "pattern" [dir]  # ファイル内容の全面検索 (regex)
npm run find "src/entities/*.ts" # グローブでファイル一覧

# シミュレーション
npm run sim        # tsx tools/sim.ts — 全ステージのシミュレーション
```

## 今後の拡張候補 (参考)

- **シミュレーションのレーザーダメージ反映**: 現状 `tools/sim.ts` は召喚敵の HP / スコア / アイテムは安定レートで反映するが、スティンガー・ガンシップ・各ボスが発射するレーザーのダメージをそのまま反映するのではなく、`LASER_HIT_FRAC` による近似 (90% 回避) としている。さらに精緻化 (特に召喚敵のレーザー) するには、生きている敵の数や位置のモデルが必要。

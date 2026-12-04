# Report 023: 敵 HP・生成頻度の上昇周期を 90 秒に統一 & stage1 設定値の生値化

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report022.md (ボス出現間隔のステージ別設定 & ボス出現予告テキスト)

## 目的

- 後半で敵の**物量**で押し切られないように、stage1 のみ `enemyHpStepSeconds` (敵 HP 上昇周期) と `spawnStepSeconds` (生成頻度上昇周期) を **90 秒** に上げる (stage2 は変更なし)。
- stage1 の設定値を `DIFFICULTY` / 定数に依存しない**生値**に置き換え、stage2 と同一の書き方に揃える。
- 上記変更による**難易度・コイン獲得**への影響をシミュレーションで評価する。

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | 上昇周期の 90 秒化 (stage1 のみ) | `STAGES.stage1.enemyHpStepSeconds` / `spawnStepSeconds` を 90 に。`STAGES.stage2` は変更なし (enemyHpStepSeconds = 75, spawnStepSeconds = 25 を維持) |
| 2 | stage1 の生値化 | stage1 の `enemyBaseHp` / `enemyHpStep` / `spawnInterval` / `spawnRateStep` / `spawnCount` / `killToLeader` / `bossHpMultiplier` / `bossLaserBaseInterval` / `bossLaserMinInterval` を定数参照から生値に書き換え (stage2 と同一スタイル) |
| 3 | E2E テスト修正 | `main.test.ts` の「spawnInterval は 100ms の下限で制限される」: `spawnStepSeconds` が 30→90 になったため、spawnLevel を上げるための `difficultyTime` を `900_000` (15分, level 30) から `1_260_000` (21分, level 14) に修正 (level 14 で `1100/1.2^14 ≈ 85.7 < 100` に達し下限に到達) |
| 4 | ユニットテスト調整 | `config.test.ts`: stage1 のテストを「生値」に書き換え、未使用の import (`BOSS` / `ENEMY` / `KILL_TO_LEADER`) を削除。stage2 難易度テストから `s2.spawnStepSeconds < s1.spawnStepSeconds` のアサーションを削除 (両方 90 で等価になったため) |

## ファイル構成 (変更)

```
src/
└── config.ts             # 変更: 両ステージの 90s ランプ / stage1 を生値化
test/
├── unit/
│   └── config.test.ts    # 変更: stage1 生値アサーション / import 整理 / spawnStepSeconds アサーション削除
└── e2e/
    └── main.test.ts      # 変更: spawnInterval 下限テストの difficultyTime 修正
```

## 主な技術判断

- **90s ランプの適用範囲**: stage1 のみ 2 パラメータ (`enemyHpStepSeconds` / `spawnStepSeconds`) を 90 秒に上げる。stage2 は元の値 (enemyHpStepSeconds = 75, spawnStepSeconds = 25) を維持し、変更しない。
- **E2E の robustness**: 下限テストは「spawnLevel を何段階か上げる」ことを目的とするため、`spawnStepSeconds` の変更に合わせ `difficultyTime` を再計算。閾値は `1.2^level > 11` (1100/100) であること、すなわち level ≥ 14 から、`1_260_000` ms (level 14) を選定。
- **定数の残存**: `ENEMY` / `BOSS` / `DIFFICULTY` はまだ `Enemy.ts` / `Boss.ts` / `Laser.ts` / `MainScene.ts` で使用されているため削除はしない。ただし `DIFFICULTY.hpStepSeconds` / `DIFFICULTY.spawnStepSeconds` は `STAGES` から参照されなくなった (今回は削除せず残置)。

## 難易度・コインシミュレーション (90s ランプ後)

モデルの前提: プレイヤーは全アイテムを回収・完美に射撃。ボス激光の回避率は 50% (hit_frac=0.5) を仮定。
(スクリプト: /tmp/opencode/sim.py — ゲーム内公式の DPS / 生成レート / ボス HP / 激光ダメージを再現)

| シーン | クリア率 | 平均時間 | 平均コイン |
|--------|----------|----------|------------|
| stage1 基本 x1 (貫通なし) | **0/5** | ~133s | 0-1 |
| stage1 貫通あり | **0/5** | ~125s | 0 |
| stage2 貫通なし | **5/5** | ~539s | ~781 |
| stage2 貫通あり | **5/5** | ~512s | ~698 |

### 主要所見

1. **90s ランプは「通常の敵の物量」の問題を解決した。** stage1 のみ生成頻度の上昇が遅くなったため、プレイヤーは通常の敵に追いつく (殺却レート ≒ 生成レート)。通常の敵由来の過剰ダメージはほぼ消えた。
2. **ただし stage1 は依然としてクリア不能 (0/5)。** 貫通があっても 0/5。原因は**ボスの激光**であって、通常の敵の物量ではない。プレイヤーは最初のボス (約 90s) の激光 (1 発ごとに敵 HP 分) に負けて、初期の低い HP で死亡する。
3. **stage2 は変更なしのまま 5/5 クリア (貫通あり・なしとも)。** コイン獲得も元の経済 (stage2 ~698-781 コイン) を維持。90s ランプは stage1 のみに適用したため、stage2 の生成量・コイン獲得に影響を与えていない。

## 検証

- `tsc --noEmit` で型チェック成功。
- `npm run test` (Vitest): **5 ファイル / 79 テストすべて成功**
- `npm run test:e2e`: **53 テストすべて成功**
  - 修正: spawnInterval は 100ms の下限で制限される (difficultyTime を 1_260_000 に修正)

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)
```

## 今後の拡張候補 (参考)

- stage1 をクリア可能にするため: **ボスの激光ダメージ** (早期に強すぎる) を下げる、またはプレイヤーの初期 HP を上げる、または `bossHpMultiplier` を下げる。90s ランプでは通常敵の物量を抑えられるが、stage1 クリアのボトルネックは laser なので、このあたりを調整する。
- ボス激光の回避率 50% は仮定値であるため、実際の操作スキルを反映した感度分析を行う。
- 残っている未参照の `DIFFICULTY.hpStepSeconds` / `DIFFICULTY.spawnStepSeconds` を削除して整理する。

# Report 024: stage2 生成頻度上昇周期を 50s に & バランスシミュレーションツールを tools/ に移行

- 日付: 2026-12-04
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report023.md (敵 HP・生成頻度の上昇周期を 90 秒に統一 & stage1 設定値の生値化)

## 目的

- stage2 の敵**生成頻度上昇周期** (`spawnStepSeconds`) を 25 秒から **50 秒** に緩和し、後半の物量圧力を下げたい。
- バランスシミュレーションスクリプトを一発使い Python (`/tmp/opencode/sim.py`) から **TypeScript ツール** (`tools/sim.ts`) に移行し:
  - 何度でも再利用できること
  - `src/config.ts` の `STAGES` を読み込み、パラメータ修正に自動追随すること
  - 出力を見やすくすること

## 実装内容

| # | 要件 | 実装 |
|---|------|------|
| 1 | stage2 生成周期の 50 秒化 | `STAGES.stage2.spawnStepSeconds` を 25 → 50 に。stage2 の他値 (enemyHpStepSeconds=75 など) は変更なし |
| 2 | シミュレーションツールを tools/ に | `tools/sim.ts` を新設。`src/config.ts` から `STAGES` / `DIFFICULTY` / `BOSS` / `PLAYER` / `BULLET` / `SCORE_PER_HIT` / `COIN` / `FINAL_BOSS_NUMBER` を読み込み、ゲーム公式の計算式 (`GameMath.getAttackPower` / `getAttackInterval` / `getHpGain` / `getSpreadCount` / `rollItemKind`) を使用 |
| 3 | モデル修正 (精度) | 通常敵の接触ダメージに `* DT` を追加 (従来は「体/秒」のレートがステップごとに加算されて 10 倍過大)。攻撃間隔レベルの初期値を `1 + 購入回数` に修正 (`MainScene.restart()` と一致) |
| 4 | ボス laser の命中確率の調整 | 単一の `HIT_FRAC` を分離: `HIT_FRAC = 0.5` (通常敵接触時) と `LASER_HIT_FRAC = 0.1` (ボスの laser, 90% 回避 = 10 回に 1 回命中) に。ユーザーの指摘で laser の命中確率は 50% が過激だったため 10% に |
| 5 | npm スクリプト | package.json に `"sim": "tsx tools/sim.ts"` を追加 |
| 6 | tsconfig | `include` に `"tools"` を追加し、`tsc --noEmit` でツールも型チェックの対象にする |

## ファイル構成 (変更)

```
src/
└── config.ts              # 変更: stage2.spawnStepSeconds 25 → 50
tools/
└── sim.ts                 # 新規: バランスシミュレーションツール (config.ts を読み込み)
package.json               # 変更: "sim" スクリプト追加
tsconfig.json              # 変更: include に "tools" を追加
```

## 主な技術判断

- **50s 変更の範囲**: stage2 の `spawnStepSeconds` (25 → 50) のみ。敵 HP 上昇周期 (75s) と他の stage2 値は変更しない。
- **なぜ TypeScript か**: /tmp の Python は一発で、モデルに不整合 (接触ダメージに `*DT` なし、攻撃間隔初期レベル=1) があった。ゲーム自身の関数 (`GameMath`) を import する TS にすると、シミュレーションがゲームの実計算と常に一致する。
- **モデルと実ゲームの一致**: ボス出現トリガー (`requiredKills = ceil(bossIntervalSeconds * 1000 * spawnCount / spawnInterval)`) は `MainScene.ts:821-822` と完全一致しているため、シミュレーションはゲームの実行動を忠実に反映している。
- **出力の可読性**: 「Scenario | Clears | Avg Coins | Avg Time | Peak DPS」の表 + 各 run の詳細行 (clear/no, score, coins, kills, items, minHP, 終了レベル)。

## 難易度・コインシミュレーション (tools/sim.ts)

モデルの前提: プレイヤーは全アイテムを回収・完美に射撃。通常敵接触の命中確率 50% (HIT_FRAC=0.5)、ボス laser の命中確率 10% (LASER_HIT_FRAC=0.1, 10 回に 1 回命中) を仮定。
シーンの定義: no upgrades = 全 0 / basic x1 = attackPower・hp・attackInterval・speed がそれぞれ 1 / basic + penetrate = attackPower=3, 他 1, penetrate=1。

### stage2 A/B 比較 (25s vs 50s, 同一モデル)

| シーン | 25s | 50s |
|--------|-----|-----|
| no upgrades | 0/5 | 0/5 |
| basic x1 (貫通なし) | **5/5** (~803 コイン, 546s) | **5/5** (~532 コイン, 540s) |
| basic + penetrate | **5/5** (~698 コイン, 512s) | **5/5** (~366 コイン, 481s) |

### stage1 (90s ランプ, 本タスクでは変更なし)

| シーン | クリア率 | 平均コイン |
|--------|----------|------------|
| no upgrades | 0/5 | ~1 |
| basic x1 (貫通なし) | 0/5 | ~1 |
| basic + penetrate | **5/5** | ~9 |

### 主要所見

1. **50s ランプは stage2 のコイン獲得を減らすが、クリア率に影響しない。** 貫通あり: ~698 → ~366 (ほぼ半減)。貫通なし: ~803 → ~532。クリア率はどちらも 5/5 で維持。これが意図した効果: 物量圧力は下がり、コインは減り、ステージはクリア可能。
2. **laser の命中確率を 10% に下げたことでステージが明確にクリア可能になった。** stage1 の「貫通あり」は 5/5 に改善し、stage2 の「基本 x1」は 25s・50s とも 5/5。旧モデル (laser 命中 50%) では 50s ランプが stage2 の貫通なしを 5/5 → 2/5 に悪化させていたが、現実的な 10% laser 命中ではその影響は消えた。
3. **貫通ありは 25s・50s とも 5/5** (stage2)。貫通の相対的優位性は維持され、コインは 50s で下がる。
4. **stage1 は本タスクで変更なし** (90s ランプは stage1 のみ)。現在のモデルでは stage1 は貫通あり (basic + penetrate = 5/5) でクリア可能であり、no upgrades / basic x1 (貫通なし) は 0/5。

## 検証

- `tsc --noEmit` で型チェック成功 (tools/ を含む)。
- `npm run test` (Vitest): **5 ファイル / 79 テストすべて成功**
- `npm run test:e2e`: **53 テストすべて成功**
- `npm run sim`: 実行成功、出力は表形式で可読。

## 構築・実行

```bash
npm install
npm run dev      # http://localhost:5173 (0.0.0.0 でホスト外からアクセス可能)
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # ビルド結果のプレビュー

# テスト
npm run test     # ユニットテスト (Vitest)
npm run test:e2e # E2E テスト (build 後、headless Chromium で実行)

# バランスシミュレーション (新)
npm run sim      # tsx tools/sim.ts — ステージ設定は src/config.ts から読み込み
```

## 今後の拡張候補 (参考)

- **stage2 のコイン収入を調整したい場合**: 50s ランプはコインを半減させるがクリア率は維持された。もう少し高いコイン収入にするなら中間値 (例: 30-40s) を検討できる。
- stage1 を貫通なしでもクリア可能にするため: **ボスの laser ダメージ** (早期に強すぎる) を下げる、またはプレイヤーの初期 HP を上げる、または `bossHpMultiplier` を下げる。
- ボス laser の命中確率 10% (LASER_HIT_FRAC) と通常敵接触の命中確率 50% (HIT_FRAC) は仮定値であるため、実際の操作スキルを反映した感度分析を行う。
- 残っている未参照の `DIFFICULTY.hpStepSeconds` / `DIFFICULTY.spawnStepSeconds` を削除して整理する。

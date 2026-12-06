# Report 034: アイテムドロップ率とドレッドノートレーザーのバランス調整

- 日付: 2026-12-06
- フレームワーク: TypeScript + Phaser 3.90.0 + Vite 7 + Vitest 5.1.2 + Puppeteer 26
- 前回の作業: docs/report033.md (タイトル画面を縦リスト → 横アイコンに redesign)

## 目的

ユーザー依頼のバランス調整:

1. **アイテムドロップ率の調整**
   - 「攻撃範囲の増加」(弾丸サイズ増加アイテム) の上限値を 5 に下げ、出現率を 1% にする。出現率の残り (4%) は HP アップの出現率に割当。
   - 自機速度アップの出現率を 10% にする。残りは HP と攻撃力アップに 10% ずつ割当。
2. **ドレッドノート**のレーザー弾の半径を半分にする (半径倍率 10 → 5)。

## 変更点 (spec 対比)

### アイテムドロップ率 (spec §7)

| 種別 | 変更前 | 変更後 | 備考 |
|---|---|---|---|
| hp | 40% | 54% | +4% (size の残り) +10% (speed の残り) |
| attack | 20% | 30% | +10% (speed の残り) |
| size | 5% | 1% | -4% (HP に割当) |
| attackInterval | 5% | 5% | 変更なし |
| speed | 30% | 10% | -20% (HP / attack に割当) |
| 合計 | 100% | 100% | |

### 弾丸サイズ上限 (spec §6)

- `BULLET.maxSize`: 10 → 5 (size アイテム取得時の HP 代用条件も「最大値 10」→「最大値 5」へ更新)

### ドレッドノートのレーザー (spec §5)

- `BOSS_TYPES.dreadnought.laserRadiusMultiplier`: 10 → 5 (半径 60 px → 30 px)

## ファイル構成 (変更)

```
src/
└── config.ts                # 変更: BULLET.maxSize (10→5) / ITEM.weights / dreadnought.laserRadiusMultiplier (10→5)
test/unit/
├── GameMath.test.ts         # 変更: rollItemKind の加重範囲を新 weights に更新
└── Boss.test.ts             # 変更: dreadnought 半径テストの記述 (10 倍 → 5 倍)
docs/
├── spec.md                  # 変更: アイテムドロップ率 / 弾丸サイズ上限 / dreadnought レーザー半径 を反映
└── report034.md             # 新規: 本レポート
```

## 主な技術判断

- 「攻撃範囲の増加」は弾丸サイズ増加アイテム (size) と解釈: 弾丸の当たり判定半径は `4 x size` で size 上昇により攻撃範囲が拡大するため。上限値は `BULLET.maxSize` に相当。
- 割当の順番: size の残り 4% → hp (40→44)、次に speed の残り 20% → hp +10 / attack +10 (hp 54 / attack 30)。合計 100% を維持。
- コード側は `BULLET.maxSize` / `ITEM.weights` / `laserRadiusMultiplier` を動的に参照しているため、設定値の変更だけで全挙動が追従する (MainScene.applyItemEffect / GameMath.rollItemKind / tools/sim.ts 等)。

## 検証

- `tsc --noEmit`: 型チェック成功。
- `npm run test` (Vitest): すべてのテスト成功。
- `npm run build`: 成功。
- `npm run test:e2e`: 全成功。

## 今後の拡張候補 (参考)

- ドレッドノートの半径を半分にしたことで、最終ボスの攻撃がやや弱くなった。必要に応じて `laserDamageMultiplier` (4) の再調整を検討。
- size アイテムの出現率 1% は非常に低いため、上限 5 で HP 代用が早くなることが期待される。

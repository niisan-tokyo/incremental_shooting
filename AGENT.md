# AGENT.md — Incremental Shooting 作業ガイド

このファイルは AI エージェント・開発者向け。ファイルやコードを素早く探して変更する方法を説明する。

## 返答について
指示に対し、こちらに判断を求める場合や報告を返す場合は日本語で返答してください。
それ以外の思考過程などは最も効率の良い言語(English?)で思考してください。

## 現在の仕様はどこに？
- `docs/spec.md` — 現在の仕様の**単一情報源**。変更をする前は**必ず最初に読む**。
- `docs/report*.md` — 変更履歴のみ。「何が変わったか」は最新のもの (report028) を読むが、**現在の仕様は常に spec.md で確認**する。

## ファイルマップ (何を見るために)
| 目的 | ファイル |
|---|---|
| すべての設定値 (敵 / ボス / ステージ / アップグレード定数) | `src/config.ts` |
| メインゲームループ (プレイヤー / 敵 / ボス update、 衝突、 spawn、UI) | `src/scenes/MainScene.ts` |
| シップ / アップグレード UI | `src/scenes/ShopScene.ts` |
| タイトル / ステージ選択 / ロック | `src/scenes/TitleScene.ts` |
| 敵のベースクラス (移動、当たり判定) | `src/entities/Enemy.ts` |
| ボス (移動 / 出現) | `src/entities/Boss.ts` |
| 弾丸 (プレイヤー) | `src/entities/Bullet.ts` |
| レーザー (ボス / 敵) | `src/entities/Laser.ts` |
| アイテム | `src/entities/Item.ts` |
| ドローン | `src/entities/Drone.ts` |
| ガンシップ | `src/entities/Gunship.ts` |
| 大型ミサイル | `src/entities/HeavyMissile.ts` |
| スティンガー | `src/entities/Stinger.ts` |
| 純計算 (攻撃力、攻撃間隔、スプレッド、衝突判定) | `src/utils/GameMath.ts` |
| コイン永続化 | `src/utils/CoinStore.ts` |
| ステージ永続化 | `src/utils/StageStore.ts` |
| アップグレード永続化 | `src/utils/UpgradeStore.ts` |
| デバッグツール (resetAll など) | `src/utils/DebugTools.ts` |
| ゲームエントリ | `src/index.ts` |
| シミュレーション / チューニングツール | `tools/sim.ts`, `tools/stage3.ts`, `tools/tune.ts` |
| ユニットテスト | `test/unit/` |
| E2E テスト | `test/e2e/` |

## 影響範囲マトリックス (X を変えたとき、どこを調べる / 変えるか)
| 変更内容 | 確認 / 変更ファイル |
|---|---|
| 敵 / ボス / ステージの数値 | `src/config.ts` + `test/unit/config.test.ts` |
| 敵の移動 | `src/entities/Enemy.ts` + `MainScene.ts` (updateEnemies) |
| ボスの攻撃 / 召喚 | `MainScene.ts` (updateBoss, fire*, spawnSummonedGunship) + `src/entities/Boss.ts` |
| ボスの出現タイミング | `MainScene.ts` (updateBossSpawn, spawnBoss, onBossDefeated) + `config.ts` (STAGES.*.bosses) |
| プレイヤーの発射 / レベル | `MainScene.ts` + `src/utils/GameMath.ts` + `test/unit/GameMath.test.ts` |
| アップグレードのルール | `src/config.ts` (UPGRADE) + `src/utils/UpgradeStore.ts` + `ShopScene.ts` + `test/unit/UpgradeStore.test.ts` |
| アイテムの効果 | `MainScene.ts` (applyItemEffect) + `src/entities/Item.ts` + `GameMath.ts` (rollItemKind) |
| スコア / コイン | `MainScene.ts` (onEnemyDefeated, earnCoins) + `src/utils/CoinStore.ts` |
| ステージフロー / ロック | `src/scenes/TitleScene.ts` + `src/utils/StageStore.ts` |
| 難易度上昇 | `MainScene.ts` (updateDifficulty) + `config.ts` (STAGES.*) |

## 検索チートシート
- `npm run search "pattern" [dir]` — ファイル内容の再帰検索 (regex)。例: `npm run search "bossTimer" src`
- `npm run find "src/entities/*.ts"` — グロブでファイル一覧
- 名前が**定義**されている場所: `npm run search "^export (const|function|class|interface|type) Name"`
- 名前が**使用**されている場所: `npm run search "Name"`
- すべての設定値: `src/config.ts` を直接読む (1 ファイル)
- ステージ設定: `npm run search "stage3"`

## 検証順
1. `tsc --noEmit` — 型チェック (tools/ を含む)
2. `npm run test` — ユニットテスト
3. `npm run test:e2e` — E2E テスト (build 後実行)
4. `npm run build`
5. `npm run sim` — 必要に応じて (全ステージシミュレーション)

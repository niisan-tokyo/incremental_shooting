# AGENT.md — Incremental Shooting Working Guide

This file is for AI agents and developers. It explains how to find and change things quickly.

## Responses
When asked to make a decision or to return a report, reply in Japanese.
For other thinking (analysis, drafts), use the most efficient language (e.g. English).

## Where is the current spec?
- `docs/spec.md` — the single source of truth for the current spec. **Always read it first before making changes.**
- `docs/report*.md` — change history only. For "what changed", read the latest (report028); for "what is the current spec", always check spec.md.

## File map (what to look for)
| Purpose | File |
|---|---|
| All configuration values (enemy / boss / stage / upgrade constants) | `src/config.ts` |
| Main game loop (player / enemy / boss update, collisions, UI) | `src/scenes/MainScene.ts` |
| Shop / upgrade UI | `src/scenes/ShopScene.ts` |
| Title / stage selection / locking | `src/scenes/TitleScene.ts` |
| Enemy base class (movement, hitbox) | `src/entities/Enemy.ts` |
| Boss base class (movement, callbacks) | `src/entities/Boss.ts` |
| Boss: swarmNest | `src/entities/SwarmNest.ts` |
| Boss: orbitalSniper | `src/entities/OrbitalSniper.ts` |
| Boss: starSaber | `src/entities/StarSaber.ts` |
| Bullet (player) | `src/entities/Bullet.ts` |
| Laser (boss / enemy) | `src/entities/Laser.ts` |
| Item | `src/entities/Item.ts` |
| Drone | `src/entities/Drone.ts` |
| Gunship | `src/entities/Gunship.ts` |
| Heavy missile | `src/entities/HeavyMissile.ts` |
| Stinger | `src/entities/Stinger.ts` |
| Enemy spawning + difficulty scaling | `src/utils/EnemySpawner.ts` |
| Pure math / level calculations (attack, interval, spread, collision) | `src/utils/GameMath.ts` |
| Coin persistence | `src/utils/CoinStore.ts` |
| Stage persistence | `src/utils/StageStore.ts` |
| Upgrade persistence | `src/utils/UpgradeStore.ts` |
| Debug tools (resetAll, etc.) | `src/utils/DebugTools.ts` |
| Game entry | `src/index.ts` |
| Simulation / tuning tools | `tools/sim.ts`, `tools/stage3.ts`, `tools/tune.ts` |
| Unit tests | `test/unit/` |
| E2E tests | `test/e2e/` |

## Impact matrix (when changing X, which files to check / change)
| Change | Files to check / change |
|---|---|
| Enemy / boss / stage numbers | `src/config.ts` + `test/unit/config.test.ts` |
| Enemy movement | `src/entities/Enemy.ts` + `MainScene.ts` (updateEnemies) |
| Enemy spawning / difficulty | `src/utils/EnemySpawner.ts` + `config.ts` (STAGES.*) + `test/e2e/main.test.ts` (spawnInterval floor) |
| Boss attacks / summons | `src/entities/SwarmNest.ts` / `OrbitalSniper.ts` / `StarSaber.ts` (update) + `src/utils/EnemySpawner.ts` (spawnStinger / spawnSummonedGunship) |
| Boss spawn timing | `MainScene.ts` (updateBossSpawn, spawnBoss, onBossDefeated) + `config.ts` (STAGES.*.bosses) |
| Player firing / levels | `MainScene.ts` + `src/utils/GameMath.ts` + `test/unit/GameMath.test.ts` |
| Upgrade rules | `src/config.ts` (UPGRADE) + `src/utils/UpgradeStore.ts` + `ShopScene.ts` + `test/unit/UpgradeStore.test.ts` |
| Item effects | `MainScene.ts` (applyItemEffect) + `src/entities/Item.ts` + `GameMath.ts` (rollItemKind) |
| Score / coins | `MainScene.ts` (onEnemyDefeated, earnCoins) + `src/utils/CoinStore.ts` |
| Stage flow / locking | `src/scenes/TitleScene.ts` + `src/utils/StageStore.ts` |

## Search cheat sheet
- `npm run search "pattern" [dir]` — search file contents recursively (regex). Example: `npm run search "bossTimer" src`
- `npm run find "src/entities/*.ts"` — list files by glob
- Find where a name is **defined**: `npm run search "^export (const|function|class|interface|type) Name"`
- Find where a name is **used**: `npm run search "Name"`
- All config values: read `src/config.ts` directly (single file)
- Stage settings: `npm run search "stage3"`

## Verification order
1. `tsc --noEmit` — type check (includes tools/)
2. `npm run test` — unit tests
3. `npm run test:e2e` — E2E tests (builds first)
4. `npm run build`
5. `npm run sim` — if needed (full stage simulation)

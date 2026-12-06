# Spec: Incremental Shooting (Current Game Specification)

> **This document is the single source of truth for the current game spec.**
> When the spec (game behavior) changes, update this document **in the same commit as the code** (see "Spec Change Rules" below).
> `docs/report001.md` through `docs/report032.md` are change history (diffs against the spec at the time) and are NOT the source of truth. Always check this document for the current spec.
>
> Last updated: 2026-12-06

## 1. Overview

- Framework: TypeScript + Phaser 3.90.0 + Vite 7 / Tests: Vitest 5 + Puppeteer 26
- Game: vertical-scroll shooter. The player ship sits in the lower part of the screen and fires bullets upward. Enemies descend from the top. You shoot enemies and upgrade yourself with items. Each stage has a boss order list, and **defeating the last boss clears the game**.
- Screen: 480 x 640 (GAME_WIDTH x GAME_HEIGHT)

## 2. Game Flow

```
TitleScene -> MainScene -> (GAME OVER / GAME CLEAR) -> (R to restart / title button to TitleScene)
                       ^
                       | ShopScene (purchase upgrades)
```

- **TitleScene**: stages are shown as numbered boxes (1–4) in a single horizontal row, followed by the `start` and `shop` items (centered). Select a stage by mouse click, or with Left/Right arrows (locked stages are skipped); Execute with Enter. Keys 1/2/3/4 select a stage directly. The selected stage is shown under the row. `start` launches the selected stage (stage1 if none selected); `shop` opens the shop. stage2 is locked until stage1 is cleared, stage3 until stage2 is cleared, stage4 until stage3 is cleared. (The menu is data-driven from `STAGE_ORDER`, so adding a stage only requires appending to the list.)
- **MainScene**: main gameplay.
  - `R` key: restart (reset the current stage and continue)
  - `X` key: full reset (delete coins, stage record, and upgrades) -> title screen
  - Title button (bottom of screen): back to title screen
- **ShopScene**: purchase upgrades.
- **GAME OVER**: player HP becomes 0 or below.
- **GAME CLEAR**: defeat the last boss in the stage's boss order list. The cleared stage ID is saved (used to unlock the next stage).

## 3. Stage Config (STAGES)

| Item | stage1 | stage2 | stage3 | stage4 |
|---|---|---|---|---|
| enemyBaseHp | 1 | 2 | 8 | 10 |
| enemyHpStep | 1 | 2 | 8 | 10 |
| enemyHpStepSeconds | 90 | 75 | 45 | 40 |
| spawnInterval (ms) | 1100 | 800 | 700 | 600 |
| spawnStepSeconds | 90 | 50 | 60 | 50 |
| spawnRateStep | 0.2 | 0.25 | 0.3 | 0.35 |
| spawnCount | 1 | 2 | 4 | 4 |
| spawnRates (missile / heavyMissile / stinger / gunship, per 1000) | 800 / 200 / 0 / 0 | 667 / 333 / 0 / 0 | 770 / 100 / 100 / 30 | 770 / 100 / 100 / 30 |
| bossLaserBaseInterval / MinInterval (ms) | 2000 / 300 | 1500 / 200 | 1000 / 100 | 800 / 80 |

**Boss order list (stage.bosses)** — `{ type, hpMultiplier, appearSeconds }`:

| Stage | Order |
|---|---|
| stage1 | swarmNest (HP x1) -> swarmNest (HP x1) -> swarmNest (HP x3) — each after 90s |
| stage2 | swarmNest (HP x1) -> swarmNest (HP x1) -> orbitalSniper (HP x4) — each after 110s |
| stage3 | swarmNest (HP x1) -> orbitalSniper (HP x1) -> starSaber (HP x1.5) — each after 110s |
| stage4 | swarmNest (HP x1) -> orbitalSniper (HP x2) -> swarmNest (HP x3) -> starSaber (HP x2) -> dreadnought (HP x1) — each after 60s (starSaber after 100s, dreadnought after 30s) |

- **Spawn timing**: time-based. A boss appears `appearSeconds` after stage start / the previous boss's defeat.
- **Clear condition**: `bossIndex >= stage.bosses.length` (when the last boss is defeated).

## 4. Enemies

The basic enemy (missile) is a red triangle. It chases the player, and its downward velocity is clamped so it never drops below `minDownSpeed` (so it can be dodged). The triangle is drawn centered on the enemy position (x, y). The hitbox is a circle centered on (x, y) covering the whole drawn triangle (distance to the farthest vertex).

| Type | HP | Speed | Shape | Laser | Items | Score multiplier |
|---|---|---|---|---|---|---|
| missile | enemyHp | 90 px/s | base | none | 0 | 1 |
| heavyMissile | enemyHp x 2 | 90 px/s | 1.5x | none | 1 | 1 |
| stinger | enemyHp x 0.5 | 270 px/s (minDownSpeed x3 too) | base | every 500ms | 1 | 2 |
| gunship | enemyHp x 5 | 45 px/s | 1.5x, always tall (stretched 2x vertically); when moving horizontally the tall image is rotated sideways to face the travel direction | every 250ms | 2 | 1 |

- **Spawning**: every `spawnInterval` (ms), `spawnCount` enemies appear. The type is rolled from `spawnRates` (per 1000). If no other type matches, a missile spawns.
- **gunship spawn position**: top edge / left edge / right edge (upper half of screen), 1/3 each. Moves in a straight line to the opposite edge and disappears (does not chase).
- **Spawn position**: missile / heavyMissile / stinger spawn from the top edge (x is random within the width).
- **Lasers**: same laser bullets as the boss. Damage is the enemy HP at the time of firing (`enemyHp`).

### Difficulty scaling (paused while a boss is active)

Depends on time `t` (since stage start / restart):

- `enemyHp = enemyBaseHp + floor(t / enemyHpStepSeconds) x enemyHpStep`
- `spawnInterval = stage.spawnInterval / (1 + spawnRateStep)^floor(t / spawnStepSeconds)` (minimum 100 ms)

## 5. Boss

- **HP**: `enemyHp x BOSS_TYPES[type].hpMultiplier x bossConfig.hpMultiplier` (enemy HP at spawn time)
- **Movement**: random movement in the upper half of the screen (80 px/s). starSaber is fixed at the center of the upper half (`W/2, H/4`).
- **Spawning**: after `appearSeconds` (time-based). When the remaining time is 10% or less (`bossIncomingRatio = 0.9`), show "Boss incoming!". Show "Boss appears!!" at spawn.
- **HP bar**: below the score, full width (x=0, width GAME_WIDTH, height 10 px, y=60), with a white frame (stroke 2 px). The fill (0x9acd32) is inset 1 px, width `(GAME_WIDTH - 2) x hpRatio`. Shown when a boss appears, hidden when the boss is defeated.
- **Boss name**: shown above the HP bar (y=40), drawn in front of enemies (depth 100). The name comes from `BOSS_TYPES[type].name` (ミサイル発射艦-スウォームネスト / 強襲船団司令船-オービタルスナイパー / 拠点防衛要塞-スターセイバー / 惑星殲滅戦艦-ドレッドノート).
- **Defeat**: drop 20 items (spread radius 25 px, horizontal velocity +/- 100 px/s). Last boss -> game clear. Otherwise -> reset the next boss's timer to `appearSeconds`.

### Boss types (BOSS_TYPES)

| Type | HP multiplier | Size multiplier | scaleX / scaleY | Score multiplier | Laser | Summon |
|---|---|---|---|---|---|---|
| swarmNest | 100 | 5 | 1 / 1 | 2 | From both ends toward the player. Interval = max(bossLaserMinInterval, bossLaserBaseInterval x hpRatio) | none |
| orbitalSniper | 75 | 5 | 0.5 / 1 | 4 | From one tip (bottom: `x, y + radius`) toward the player. Speed 1.5x (450 px/s). Fixed 1000 ms | stingers every 3s (1-8) |
| starSaber | 250 | 5 | 2 / 1 | 3 | From both ends (top-left / top-right vertices) straight down. Burst: 10s cycle, 2s duration, 100 ms interval | gunships every 15s (1-4, left/right edges only) |
| dreadnought | 500 | 5 | 1 / 1 | 5 | From the boss's random position toward the player. Fixed 500 ms interval. Laser radius 5x, speed 0.5x (150 px/s), damage 4x enemy HP at firing | none |

- **Summon count**: `round(min + (max - min) x (1 - hpRatio))` (fewer while HP remains).
- **Laser damage**: the enemy HP (`enemyHp`) at firing time.
- **dreadnought**: when HP drops to 50% or below, doubles the enemy simultaneous spawn count (`spawnCount x 2`) once (resets when a new boss spawns).
- **Common (BOSS)**: speed 80 px/s, laser speed 300 px/s, laser radius 6, color 0xff2288.

## 6. Player

- **Spawn**: (W/2, H-80) / radius 12 / initial HP `1 + hp purchases` / initial attack level 1.
- **Movement**: arrow keys / WASD. 4-directional, normalized. Speed = `BASE_SPEED x (1 + log(level))`, `BASE_SPEED = 240 / (1 + log(4))` (speed at level 4). Level = 1 + speed purchases (max 10 + purchases).
- **Firing**: manual with Space / mouse click. Toggle auto-fire with the `F` key (disabled while firing manually).
  - Attack interval = `BASE_COOLDOWN / (1 + log(level))`, `BASE_COOLDOWN = 150 x 5 = 750 ms` (value at level 5). Level = 1 + attackInterval purchases (max 10 + purchases).
- **Attack power**: `floor(purchases x 0.9 + attackLevel x (1 + 0.1 x purchases))`.
- **Bullets**: speed 420 px/s / radius 4 / size 1-5 (initial 1, +1 with size item). Hitbox radius = 4 x size.
- **Spread**: bullet count = `2 x purchases + 1`. Evenly spaced within the front 60 degree range.
- **Penetrate**: once purchased, bullets penetrate. On a hit where attack exceeds enemy HP, attack = `max(1, floor((attack - enemyHp) / 2))` and the bullet continues straight.
- **Drones**: one per purchase (max 5). Drone i follows the player's position `(i+1) x 5` frames behind. Fires the same bullets as the player (count, angles, penetrate).
- **Damage**: `enemy.maxHp` on enemy contact, `laser.damage` on laser hit; HP decreases. GAME OVER at 0 or below.
- **Color**: the ship color changes from blue (0x33aaff) to red as attack power rises (fully red at attack power 16).

## 7. Items

- **Kinds and drop rates**: hp 54% / attack 30% / size 1% / attackInterval 5% / speed 10%
- **Drop sources**: heavyMissile (1) / stinger (1) / gunship (2) / boss (20).
- **Effects**:

| Kind | Effect |
|---|---|
| hp | HP + `1 + hp purchases` |
| attack | attack level +1 |
| size | bullet size +1 (or HP gain if size is maxed at 5) |
| attackInterval | attack interval level +1 (max = 10 + purchases; or HP gain if maxed) |
| speed | movement speed level +1 (max = 10 + purchases; or HP gain if maxed) |

- **Pickup range**: `(ITEM.size / 2 + PLAYER.radius) x (1 + itemRange purchases)` = `20 x (1 + purchases)` px.
- **Movement**: pops up slightly on spawn (-50 px/s), then accelerates downward (100 px/s^2). Horizontal velocity decays at 100 px/s^2 and hits 0 at the left/right walls. Disappears below the screen.
- **On pickup**: +1000 score and apply the effect.

## 8. Score and Coins

- **Enemy defeat**: `enemy.maxHp x enemy.scoreMultiplier x 100` (bosses have per-type scoreMultiplier; see section 5)
- **Item pickup**: +1000
- **Coin gain**: GAME OVER = `floor(score / stage.scorePerCoin.gameOver)`, GAME CLEAR = `floor(score / stage.scorePerCoin.gameClear)` (currently 20000 / 10000 for all stages; tunable per stage). Gained coins are added to and saved with the coins in localStorage.

## 9. Upgrades (Shop)

Purchase counts are persisted in localStorage. Purchase conditions: enough coins + not maxed + special conditions.

| Upgrade | Max purchases | Cost (purchases n) | Effect |
|---|---|---|---|
| attackPower | unlimited | `2^n` | attack power = `floor(n x 0.9 + level x (1 + 0.1n))` |
| hp | unlimited | `2^n` | HP gain = `1 + n`; initial HP = `1 + n` |
| attackInterval | unlimited | `2^n` | initial level = `1 + n`, max level = `10 + n` |
| speed | 10 | `10 x 4^n` | initial level = `1 + n`, max level = `10 + n` |
| penetrate | 1 | 100 (fixed) | **requires attackPower purchases >= 3**. Bullets become penetrating |
| itemRange | 5 | `10^(2+n)` | pickup range = normal range x `(1 + n)` |
| spread | 2 | `5 x 10^(2+2n)` | bullet count = `2n + 1` |
| drone | 5 | `5000 x 10^n` | drone count = n |

## 10. Persistence (localStorage)

| Key | Content |
|---|---|
| `incremental_shooting_coins` | owned coins |
| `incremental_shooting_stages` | ID of the highest cleared stage |
| `incremental_shooting_upgrades` | purchase count for each upgrade |

- `X` key (full reset): deletes all three and goes to the title screen.

## 11. Controls

| Key / input | Action |
|---|---|
| Arrow keys / WASD | Move |
| Space / mouse click | Fire (manual) |
| F | Toggle auto-fire |
| R | Restart (restart the same stage) |
| X | Full reset (delete persistent data) -> title screen |

## 12. Tests and Verification

- **Unit tests**: `test/unit/` (config / stores (CoinStore / StageStore / UpgradeStore) / GameMath / DebugTools) — `npm run test`
- **E2E tests**: `test/e2e/` (headless Chromium, run after build) — `npm run test:e2e`
- **Simulation**: `tools/sim.ts` (clearability of all stages) / `tools/stage3.ts` / `tools/tune.ts` — `npm run sim`
- **Verification order**: `tsc --noEmit` -> `npm run test` -> `npm run test:e2e` -> `npm run build` (`npm run sim` if needed)

## 13. Spec Change Rules

1. When the spec (game behavior) changes, **update this spec.md in the same commit as the code**.
2. Add a new report to `docs/reportNNN.md` and describe it as a **diff against this spec** (reference the previous report).
3. For future work, proceed in the order: spec.md -> change points -> code -> tests -> update spec.md. The goal is to be able to do work without reading through all the reports, and to always check the current spec in this document.

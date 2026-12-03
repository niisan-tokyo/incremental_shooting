import { BULLET, PLAYER, ITEM } from '../config';
import type { ItemKind } from '../entities/Item';

// レベル1の基本攻撃間隔 (ms)。BULLET.cooldown はレベル BULLET.baseCooldownLevel の値
export const BASE_COOLDOWN = BULLET.cooldown * BULLET.baseCooldownLevel;
// レベル1の基本移動速度 (px / sec)。PLAYER.speed はレベル PLAYER.baseSpeedLevel の値
export const BASE_SPEED = PLAYER.speed / (1 + Math.log(PLAYER.baseSpeedLevel));

// レベル N の移動速度 (px / sec): 基本速度の (1 + log(N)) 倍
export function getPlayerSpeed(level: number): number {
  return BASE_SPEED * (1 + Math.log(level));
}

// 攻撃力の計算値: floor(購入回数 * 0.9 + 攻撃力レベル * (1 + 0.1 * 購入回数))
export function getAttackPower(purchases: number, attackLevel: number): number {
  return Math.floor(purchases * 0.9 + attackLevel * (1 + 0.1 * purchases));
}

// レベル N の攻撃間隔 (ms): レベル1の値を (1 + log(N)) 倍で割る。
// 速度と同じ対数カーブにより後半の成長を緩やかにする (連射+貫通での溶け込みを防ぐ)
export function getAttackInterval(level: number): number {
  return BASE_COOLDOWN / (1 + Math.log(level));
}

// HP上昇アイテム取得時のHP上昇量 (1 + 購入回数)
export function getHpGain(hpPurchases: number): number {
  return 1 + hpPurchases;
}

// アイテム回収範囲 (px): 通常範囲 (アイテム半径 + 自機半径) × (1 + 購入回数)
export function getItemPickupRange(purchases: number): number {
  return (ITEM.size / 2 + PLAYER.radius) * (1 + purchases);
}

// 貫通弾が敵に命中した際の新的攻撃力: (攻撃力 - 敵HP) / 2 (最低 1)
export function getPenetrateAttack(attack: number, hp: number): number {
  return Math.max(1, Math.floor((attack - hp) / 2));
}

// 同時発射の弾丸数: 2 * 購入回数 + 1
export function getSpreadCount(purchases: number): number {
  return 2 * purchases + 1;
}

// 同時発射の i 番目 (0 始まり) の弾丸の角度オフセット (ラジアン)。
// 前方 BULLET.spreadAngle 度 (60 度) の範囲に N 発を等間隔で並べる (中央を向いている方向に置く)
export function getSpreadAngle(index: number, count: number): number {
  if (count <= 1) return 0;
  const range = (BULLET.spreadAngle * Math.PI) / 180;
  return (index - (count - 1) / 2) * (range / (count - 1));
}

// 攻撃力による自機の色 (攻撃力が高いほど青から赤へ変化)
export function getPlayerColor(attackPower: number): number {
  const t = Math.min(1, attackPower / 16);
  const r = Math.round(0x33 + (0xff - 0x33) * t);
  const g = Math.round(0xaa + (0x44 - 0xaa) * t);
  const b = Math.round(0xff + (0x88 - 0xff) * t);
  return (r << 16) | (g << 8) | b;
}

// 円-円の衝突判定
export function isColliding(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const sum = r1 + r2;
  return dx * dx + dy * dy < sum * sum;
}

// アイテムのドロップ種別 (加重ランダム)。roll は 1..100
export function rollItemKind(roll: number): ItemKind {
  if (roll <= ITEM.weights.hp) return 'hp';
  if (roll <= ITEM.weights.hp + ITEM.weights.attack) return 'attack';
  if (roll <= ITEM.weights.hp + ITEM.weights.attack + ITEM.weights.size) return 'size';
  if (
    roll <=
      ITEM.weights.hp + ITEM.weights.attack + ITEM.weights.size + ITEM.weights.attackInterval
  ) {
    return 'attackInterval';
  }
  return 'speed';
}

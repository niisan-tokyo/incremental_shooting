import { describe, expect, it } from 'vitest';
import {
  BASE_COOLDOWN,
  BASE_SPEED,
  getAttackInterval,
  getAttackPower,
  getHpGain,
  getItemPickupRange,
  getPlayerColor,
  getPlayerSpeed,
  getPenetrateAttack,
  getSpreadAngle,
  getSpreadCount,
  isColliding,
  rollItemKind,
} from '../../src/utils/GameMath';

describe('GameMath', () => {
  describe('基本速度', () => {
    it('BASE_SPEED はレベル PLAYER.baseSpeedLevel (4) の基本速度', () => {
      // PLAYER.speed (240) はレベル4 の値: BASE_SPEED * (1 + log(4)) = 240
      expect(BASE_SPEED * (1 + Math.log(4))).toBeCloseTo(240, 10);
    });

    it('getPlayerSpeed(1) は BASE_SPEED (log(1) = 0)', () => {
      expect(getPlayerSpeed(1)).toBeCloseTo(BASE_SPEED, 10);
    });

    it('getPlayerSpeed(4) は PLAYER.speed (240)', () => {
      expect(getPlayerSpeed(4)).toBeCloseTo(240, 10);
    });

    it('レベルが上がるほど速度が増加する', () => {
      expect(getPlayerSpeed(2)).toBeGreaterThan(getPlayerSpeed(1));
      expect(getPlayerSpeed(11)).toBeGreaterThan(getPlayerSpeed(10));
    });

    it('速度レベル 11 で 600ms 間の移動距離は ~205px (report013)', () => {
      const speed = getPlayerSpeed(11);
      expect(speed * (600 / 1000)).toBeCloseTo(205, 1);
    });
  });

  describe('攻撃力', () => {
    it('購入回数 0 のとき攻撃力レベルそのまま', () => {
      expect(getAttackPower(0, 1)).toBe(1);
      expect(getAttackPower(0, 5)).toBe(5);
    });

    it('購入回数 2 / 攻撃力レベル 1 のとき floor(2*0.9 + 1*1.2) = 3 (report012)', () => {
      expect(getAttackPower(2, 1)).toBe(3);
    });

    it('攻撃力レベルの増加が反映される', () => {
      expect(getAttackPower(1, 2)).toBe(getAttackPower(1, 1) + 1);
    });

    it('購入回数が大きいほど攻撃力の計算値が大きくする', () => {
      expect(getAttackPower(10, 1)).toBeGreaterThan(getAttackPower(1, 1));
    });
  });

  describe('貫通弾の攻撃力 (getPenetrateAttack)', () => {
    it('攻撃力 4 / 敵HP 1 のとき floor((4-1)/2) = 1 (report016)', () => {
      expect(getPenetrateAttack(4, 1)).toBe(1);
    });

    it('攻撃力 5 / 敵HP 2 のとき floor((5-2)/2) = 1', () => {
      expect(getPenetrateAttack(5, 2)).toBe(1);
    });

    it('攻撃力 10 / 敵HP 2 のとき (10-2)/2 = 4', () => {
      expect(getPenetrateAttack(10, 2)).toBe(4);
    });

    it('最小値は 1 (攻撃力 2 / 敵HP 1 → floor(0.5) = 0 → 1)', () => {
      expect(getPenetrateAttack(2, 1)).toBe(1);
    });
  });

  describe('同時発射 (getSpreadCount / getSpreadAngle)', () => {
    it('getSpreadCount: 2 * 購入回数 + 1', () => {
      expect(getSpreadCount(0)).toBe(1);
      expect(getSpreadCount(1)).toBe(3);
      expect(getSpreadCount(2)).toBe(5);
    });

    it('getSpreadAngle: 1 発のときは 0', () => {
      expect(getSpreadAngle(0, 1)).toBe(0);
    });

    it('getSpreadAngle: 3 発のとき -30/0/+30 度 (report018)', () => {
      const deg = (r: number) => (r * 180) / Math.PI;
      expect(deg(getSpreadAngle(0, 3))).toBeCloseTo(-30);
      expect(deg(getSpreadAngle(1, 3))).toBeCloseTo(0);
      expect(deg(getSpreadAngle(2, 3))).toBeCloseTo(30);
    });

    it('getSpreadAngle: 5 発のとき -30/-15/0/+15/+30 度 (report018)', () => {
      const deg = (r: number) => (r * 180) / Math.PI;
      expect(deg(getSpreadAngle(0, 5))).toBeCloseTo(-30);
      expect(deg(getSpreadAngle(1, 5))).toBeCloseTo(-15);
      expect(deg(getSpreadAngle(2, 5))).toBeCloseTo(0);
      expect(deg(getSpreadAngle(3, 5))).toBeCloseTo(15);
      expect(deg(getSpreadAngle(4, 5))).toBeCloseTo(30);
    });

    it('getSpreadAngle: 端から端は 60 度 (report018)', () => {
      const range = getSpreadAngle(4, 5) - getSpreadAngle(0, 5);
      expect((range * 180) / Math.PI).toBeCloseTo(60);
    });
  });

  describe('攻撃間隔', () => {
    it('BASE_COOLDOWN はレベル1 の値 (150 * 5 = 750)', () => {
      expect(BASE_COOLDOWN).toBe(750);
    });

    it('レベル1 の攻撃間隔は 750ms', () => {
      expect(getAttackInterval(1)).toBe(750);
    });

    it('レベル5 の攻撃間隔は 750 / (1 + ln5) ms', () => {
      expect(getAttackInterval(5)).toBeCloseTo(750 / (1 + Math.log(5)));
    });

    it('レベルが上がると攻撃間隔が短縮する', () => {
      expect(getAttackInterval(10)).toBeLessThan(getAttackInterval(5));
    });

    it('後半ほど成長が緩やか (レベル10→15 の相対短縮 < レベル1→5 の相対短縮)', () => {
      const early = (getAttackInterval(1) - getAttackInterval(5)) / getAttackInterval(1);
      const late = (getAttackInterval(10) - getAttackInterval(15)) / getAttackInterval(10);
      expect(late).toBeLessThan(early);
    });
  });

  describe('HP上昇量', () => {
    it('購入回数 0 のとき 1', () => {
      expect(getHpGain(0)).toBe(1);
    });

    it('購入回数分だけ増加する (1 + 購入回数)', () => {
      expect(getHpGain(1)).toBe(2);
      expect(getHpGain(3)).toBe(4);
    });
  });

  describe('アイテム回収範囲 (getItemPickupRange)', () => {
    it('購入回数 0 のときは通常範囲 (アイテム半径 + 自機半径)', () => {
      // ITEM.size / 2 + PLAYER.radius = 16/2 + 12 = 20
      expect(getItemPickupRange(0)).toBe(20);
    });

    it('通常範囲の (1 + 購入回数) 倍', () => {
      expect(getItemPickupRange(1)).toBe(40);
      expect(getItemPickupRange(3)).toBe(80);
      expect(getItemPickupRange(5)).toBe(120);
    });

    it('購入回数が増えるほど範囲が広がる', () => {
      expect(getItemPickupRange(1)).toBeGreaterThan(getItemPickupRange(0));
      expect(getItemPickupRange(5)).toBeGreaterThan(getItemPickupRange(1));
    });
  });

  describe('自機の色', () => {
    it('攻撃力 0 で青 (0x33aaff)', () => {
      expect(getPlayerColor(0)).toBe(0x33aaff);
    });

    it('攻撃力 16 以上で赤 (0xff4488) に飽和', () => {
      expect(getPlayerColor(16)).toBe(0xff4488);
      expect(getPlayerColor(100)).toBe(0xff4488);
    });

    it('攻撃力 3 で 0x5997e9 (report013)', () => {
      expect(getPlayerColor(3)).toBe(0x5997e9);
    });

    it('攻撃力 4 で 0x6691e1 (report013)', () => {
      expect(getPlayerColor(4)).toBe(0x6691e1);
    });

    it('攻撃力が増すと色は変化する', () => {
      const c1 = getPlayerColor(1);
      const c2 = getPlayerColor(8);
      const c3 = getPlayerColor(16);
      expect(c1).not.toBe(c2);
      expect(c2).not.toBe(c3);
    });
  });

  describe('衝突判定', () => {
    it('距離が半径の和より小さいときは命中', () => {
      expect(isColliding(0, 0, 10, 15, 0, 10)).toBe(true); // 距離 15 < 20
    });

    it('距離が半径の和に等しいときは命中しない', () => {
      expect(isColliding(0, 0, 10, 20, 0, 10)).toBe(false); // 距離 20 = 20
    });

    it('距離が半径の和より大きいときは命中しない', () => {
      expect(isColliding(0, 0, 10, 25, 0, 10)).toBe(false); // 距離 25 > 20
    });

    it('y 方向の衝突も判定する', () => {
      expect(isColliding(0, 0, 4, 0, 7, 4)).toBe(true); // 距離 7 < 8
    });
  });

  describe('アイテムドロップ種別 (rollItemKind)', () => {
    it('加重が ITEM.weights に従う (hp: 1-40)', () => {
      expect(rollItemKind(1)).toBe('hp');
      expect(rollItemKind(40)).toBe('hp');
    });

    it('attack: 41-60', () => {
      expect(rollItemKind(41)).toBe('attack');
      expect(rollItemKind(60)).toBe('attack');
    });

    it('size: 61-65', () => {
      expect(rollItemKind(61)).toBe('size');
      expect(rollItemKind(65)).toBe('size');
    });

    it('attackInterval: 66-70', () => {
      expect(rollItemKind(66)).toBe('attackInterval');
      expect(rollItemKind(70)).toBe('attackInterval');
    });

    it('speed: 71-100', () => {
      expect(rollItemKind(71)).toBe('speed');
      expect(rollItemKind(100)).toBe('speed');
    });
  });
});

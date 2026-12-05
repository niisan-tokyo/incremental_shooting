// Phaser は node (vitest) では window を読むためインポートできない。
// unit test 用として 'phaser' をモックする。
// 実装:
//   - GameObjects.Triangle: Enemy / Boss の基盤クラス。x / y と setPosition() を保持する。
//   - Math.Angle.Between: atan2 で角度を返す (実装と同一)。
//   - Math.Distance.Between: 2点間の欧几里得距離 (実装と同一)。
//   - Math.Between: 実装はランダムだが、テストは決定論的にするため [min, max] の中央値を返す。
export const phaserMock = {
  GameObjects: {
    Triangle: class Triangle {
      x = 0;
      y = 0;
      constructor(_scene: unknown, x = 0, y = 0) {
        this.x = x;
        this.y = y;
      }
      setPosition(x: number, y: number): void {
        this.x = x;
        this.y = y;
      }
    },
  },
  Math: {
    Angle: {
      Between: (x1: number, y1: number, x2: number, y2: number): number => Math.atan2(y2 - y1, x2 - x1),
    },
    Distance: {
      Between: (x1: number, y1: number, x2: number, y2: number): number => Math.hypot(x2 - x1, y2 - y1),
    },
    Between: (min: number, max: number): number => (min + max) / 2,
  },
};

export default phaserMock;

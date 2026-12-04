// E2E テスト用ミニフレームワーク (vitest 相当の describe/it/expect の最小実装)。
// puppeteer によるブラウザ検証に特化している。

import type { Page } from 'puppeteer';

export interface TestContext {
  page: Page;
}

interface Test {
  title: string;
  fn: (ctx: TestContext) => Promise<void>;
}

interface Suite {
  title: string;
  tests: Test[];
}

const suites: Suite[] = [];
let currentSuite: Suite | null = null;

export function describe(title: string, fn: () => void): void {
  if (currentSuite) {
    throw new Error('describe() はネストできない');
  }
  currentSuite = { title, tests: [] };
  suites.push(currentSuite);
  fn();
  currentSuite = null;
}

export function it(title: string, fn: (ctx: TestContext) => Promise<void>): void {
  if (!currentSuite) {
    throw new Error('it() は describe() の中でしか呼べない');
  }
  currentSuite.tests.push({ title, fn });
}

export function getSuites(): Suite[] {
  return suites;
}

function show(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function fail(message: string): void {
  throw new Error(message);
}

function deepEqual(actual: unknown, expected: unknown): boolean {
  if (Object.is(actual, expected)) return true;
  if (typeof actual !== 'object' || typeof expected !== 'object') return false;
  if (actual === null || expected === null) return false;
  if (Array.isArray(actual) !== Array.isArray(expected)) return false;
  const a = actual as Record<string, unknown>;
  const b = expected as Record<string, unknown>;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }
  return true;
}

export interface NotExpectation {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toBeCloseTo(expected: number, precision?: number): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toBeGreaterThan(expected: number): void;
  toBeLessThan(expected: number): void;
  toBeBetween(min: number, max: number): void;
  toContain(item: unknown): void;
}

export interface Expectation {
  toBe(expected: unknown): void;
  toEqual(expected: unknown): void;
  toBeCloseTo(expected: number, precision?: number): void;
  toBeTruthy(): void;
  toBeFalsy(): void;
  toBeGreaterThan(expected: number): void;
  toBeLessThan(expected: number): void;
  toBeBetween(min: number, max: number): void;
  toContain(item: unknown): void;
  not: NotExpectation;
}

export function expect(actual: unknown): Expectation {
  return {
    toBe(expected) {
      if (!Object.is(actual, expected)) {
        fail(`expected ${show(actual)} to be ${show(expected)}`);
      }
    },
    toEqual(expected) {
      if (!deepEqual(actual, expected)) {
        fail(`expected deep equal\n  actual:   ${show(actual)}\n  expected: ${show(expected)}`);
      }
    },
    toBeCloseTo(expected, precision = 2) {
      const a = actual as number;
      const diff = Math.abs(a - expected);
      const tolerance = 10 ** -precision / 2;
      if (!Number.isFinite(a) || diff > tolerance) {
        fail(`expected ${show(actual)} to be close to ${show(expected)} (precision ${precision})`);
      }
    },
    toBeTruthy() {
      if (!actual) fail(`expected ${show(actual)} to be truthy`);
    },
    toBeFalsy() {
      if (actual) fail(`expected ${show(actual)} to be falsy`);
    },
    toBeGreaterThan(expected) {
      if (!((actual as number) > expected)) {
        fail(`expected ${show(actual)} to be greater than ${show(expected)}`);
      }
    },
    toBeLessThan(expected) {
      if (!((actual as number) < expected)) {
        fail(`expected ${show(actual)} to be less than ${show(expected)}`);
      }
    },
    toBeBetween(min, max) {
      if (!((actual as number) >= min) || !((actual as number) <= max)) {
        fail(`expected ${show(actual)} to be between ${show(min)} and ${show(max)}`);
      }
    },
    toContain(item) {
      if (typeof actual === 'string') {
        if (!actual.includes(String(item))) {
          fail(`expected ${show(actual)} to contain ${show(item)}`);
        }
      } else if (Array.isArray(actual)) {
        if (!actual.includes(item)) {
          fail(`expected ${show(actual)} to contain ${show(item)}`);
        }
      } else {
        fail(`toContain supports string or array only, got ${typeof actual}`);
      }
    },
    not: {
      toBe(expected) {
        if (Object.is(actual, expected)) {
          fail(`expected ${show(actual)} not to be ${show(expected)}`);
        }
      },
      toEqual(expected) {
        if (deepEqual(actual, expected)) {
          fail(`expected ${show(actual)} not to equal ${show(expected)}`);
        }
      },
      toBeCloseTo(expected, precision = 2) {
        const a = actual as number;
        const diff = Math.abs(a - expected);
        const tolerance = 10 ** -precision / 2;
        if (Number.isFinite(a) && diff <= tolerance) {
          fail(`expected ${show(actual)} not to be close to ${show(expected)} (precision ${precision})`);
        }
      },
      toBeTruthy() {
        if (!actual) fail(`expected ${show(actual)} not to be truthy`);
      },
      toBeFalsy() {
        if (actual) fail(`expected ${show(actual)} not to be falsy`);
      },
      toBeGreaterThan(expected) {
        if ((actual as number) > expected) {
          fail(`expected ${show(actual)} not to be greater than ${show(expected)}`);
        }
      },
      toBeLessThan(expected) {
        if ((actual as number) < expected) {
          fail(`expected ${show(actual)} not to be less than ${show(expected)}`);
        }
      },
      toBeBetween(min, max) {
        if (!((actual as number) >= min) || !((actual as number) <= max)) {
          fail(`expected ${show(actual)} not to be between ${show(min)} and ${show(max)}`);
        }
      },
      toContain(item) {
        if (typeof actual === 'string') {
          if (actual.includes(String(item))) {
            fail(`expected ${show(actual)} not to contain ${show(item)}`);
          }
        } else if (Array.isArray(actual)) {
          if (actual.includes(item)) {
            fail(`expected ${show(actual)} not to contain ${show(item)}`);
          }
        } else {
          fail(`toContain supports string or array only, got ${typeof actual}`);
        }
      },
    },
  };
}

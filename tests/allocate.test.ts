import { describe, expect, it } from "vitest";
import {
  allocate,
  MAX_STROOPS,
  StellarAmountError,
  type AllocationWeight,
} from "../src/index.js";

describe("allocate", () => {
  it("distributes exact divisible amounts across equal and unequal weights", () => {
    expect(allocate(300n, [1, 1, 1])).toEqual([100n, 100n, 100n]);
    expect(allocate(1_000n, [1n, 3n, 6n])).toEqual([100n, 300n, 600n]);
    expect(allocate(0n, [2, 5, 3])).toEqual([0n, 0n, 0n]);
    expect(allocate(MAX_STROOPS, [MAX_STROOPS])).toEqual([MAX_STROOPS]);
  });

  it("applies deterministic Largest Remainder (Hamilton) distribution and preserves input order", () => {
    // 100 across [1, 1, 1]: remainders all equal (1/3), earliest index gets extra stroop
    expect(allocate(100n, [1, 1, 1])).toEqual([34n, 33n, 33n]);
    expect(allocate(101n, [1, 1, 1])).toEqual([34n, 34n, 33n]);

    // 10 across [1, 2, 5] (sum = 8):
    // products = [10, 20, 50], quotients = [1, 2, 6] (sum = 9, leftover = 1),
    // remainders = [2, 4, 2] -> index 1 has largest remainder (4/8) -> [1, 3, 6]
    expect(allocate(10n, [1, 2, 5])).toEqual([1n, 3n, 6n]);

    // Permuting weights permutes the allocations identically when remainders are distinct
    expect(allocate(10n, [5, 1, 2])).toEqual([6n, 1n, 3n]);
  });

  it("handles zero weights and totals smaller than the recipient count", () => {
    expect(allocate(100n, [0, 1, 0, 1, 0])).toEqual([0n, 50n, 0n, 50n, 0n]);
    expect(allocate(1n, [0, 1, 1, 1])).toEqual([0n, 1n, 0n, 0n]);
    expect(allocate(2n, [1, 3, 1, 1])).toEqual([1n, 1n, 0n, 0n]);
    expect(allocate(2n, [0, 1, 3, 1, 1])).toEqual([0n, 1n, 1n, 0n, 0n]);
    expect(allocate(1n, [0n, 0n, 5n, 0n])).toEqual([0n, 0n, 1n, 0n]);
  });

  it("rejects empty, all-zero, negative, non-integer, and out-of-range inputs", () => {
    expect(() => allocate(100n, [])).toThrowError(StellarAmountError);
    expect(() => allocate(100n, [0, 0, 0n])).toThrowError(/greater than zero/);
    expect(() => allocate(-1n, [1, 1])).toThrowError(/Negative/);
    expect(() => allocate(MAX_STROOPS + 1n, [1, 1])).toThrowError(/int64/);
    expect(() => allocate(100n, [1, -1])).toThrowError(/non-negative/);
    expect(() => allocate(100n, [1n, -2n])).toThrowError(/non-negative/);
    expect(() => allocate(100n, [1, 1.5])).toThrowError(/safe integers/);
    expect(() => allocate(100n, [Number.NaN])).toThrowError(/safe integers/);
    expect(() => allocate(100n, [Number.POSITIVE_INFINITY])).toThrowError(
      /safe integers/,
    );
    expect(() => allocate(100n, [Number.MAX_SAFE_INTEGER + 1])).toThrowError(
      /safe integers/,
    );
    expect(() => allocate(100 as unknown as bigint, [1, 1])).toThrowError(
      /bigint/,
    );
    expect(() =>
      allocate(100n, "12" as unknown as readonly AllocationWeight[]),
    ).toThrowError(/at least one weight/);
    expect(() =>
      allocate(100n, ["1" as unknown as AllocationWeight]),
    ).toThrowError(/bigint or safe integer/);
  });
});

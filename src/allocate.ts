import { MAX_STROOPS } from "./constants.js";
import { StellarAmountError } from "./errors.js";

export type AllocationWeight = bigint | number;

function normalizeWeight(weight: AllocationWeight): bigint {
  if (typeof weight === "bigint") {
    if (weight < 0n) {
      throw new StellarAmountError(
        "NEGATIVE",
        "Weights must be non-negative integers.",
      );
    }
    return weight;
  }
  if (typeof weight === "number") {
    if (!Number.isSafeInteger(weight)) {
      throw new StellarAmountError(
        "INVALID_FORMAT",
        "Number weights must be safe integers.",
      );
    }
    if (weight < 0) {
      throw new StellarAmountError(
        "NEGATIVE",
        "Weights must be non-negative integers.",
      );
    }
    return BigInt(weight);
  }
  throw new StellarAmountError(
    "INVALID_FORMAT",
    "Weights must be bigint or safe integer values.",
  );
}

/**
 * Distributes `total` stroops proportionally across non-negative integer `weights`
 * using exact `BigInt` arithmetic and the Largest Remainder (Hamilton) method,
 * breaking remainder ties deterministically by earliest input index.
 */
export function allocate(
  total: bigint,
  weights: readonly AllocationWeight[],
): bigint[] {
  if (typeof total !== "bigint") {
    throw new StellarAmountError(
      "INVALID_FORMAT",
      "Total amount must be a bigint stroop value.",
    );
  }
  if (total < 0n) {
    throw new StellarAmountError(
      "NEGATIVE",
      "Negative values are not supported.",
    );
  }
  if (total > MAX_STROOPS) {
    throw new StellarAmountError(
      "OVERFLOW",
      "Amount exceeds the int64 stroops limit.",
    );
  }
  if (!Array.isArray(weights) || weights.length === 0) {
    throw new StellarAmountError(
      "INVALID_FORMAT",
      "allocate requires at least one weight.",
    );
  }

  const normalized = weights.map(normalizeWeight);
  let totalWeight = 0n;
  for (const w of normalized) {
    totalWeight += w;
  }
  if (totalWeight === 0n) {
    throw new StellarAmountError(
      "DIVIDE_BY_ZERO",
      "Total weight must be greater than zero.",
    );
  }

  const shares: bigint[] = new Array<bigint>(normalized.length);
  const remainders: { index: number; remainder: bigint }[] = [];
  let distributed = 0n;

  for (let index = 0; index < normalized.length; index++) {
    const weight = normalized[index] ?? 0n;
    const product = total * weight;
    const quotient = product / totalWeight;
    const remainder = product % totalWeight;
    shares[index] = quotient;
    distributed += quotient;
    remainders.push({ index, remainder });
  }

  const leftover = Number(total - distributed);
  if (leftover > 0) {
    remainders.sort((a, b) =>
      b.remainder > a.remainder
        ? 1
        : b.remainder < a.remainder
          ? -1
          : a.index - b.index,
    );
    for (let k = 0; k < leftover; k++) {
      const winner = remainders[k];
      if (winner !== undefined) {
        shares[winner.index] = (shares[winner.index] ?? 0n) + 1n;
      }
    }
  }

  return shares;
}

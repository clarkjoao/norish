import { describe, expect, it } from "vitest";

import { formatPackSize, formatShelfPrice, formatToBuy } from "@norish/shared/lib/format-price";

const words = {
  per: (unit: string) => `per ${unit}`,
  pieces: (count: number) => (count === 1 ? "piece" : "pieces"),
  packs: (count: number, size: string) => `${count} × ${size}`,
};

describe("formatShelfPrice", () => {
  it("writes the price in the shop's currency and the reader's locale", () => {
    expect(formatShelfPrice("en-US", 1.5, "EUR")).toBe("€1.50");
    expect(formatShelfPrice("nl-NL", 1.5, "EUR")).toBe("€\u00a01,50");
  });

  it("falls back to the code for a currency the runtime does not know", () => {
    expect(formatShelfPrice("en-US", 2, "not-a-code")).toBe("not-a-code 2.00");
  });
});

describe("formatPackSize", () => {
  it("says what a pack holds", () => {
    expect(formatPackSize({ quantity: 500, unit: "g", byWeight: false }, words)).toBe("500 g");
    expect(formatPackSize({ quantity: 6, unit: "piece", byWeight: false }, words)).toBe("6 pieces");
  });

  it("says per unit for what is sold loose", () => {
    expect(formatPackSize({ quantity: 1, unit: "kg", byWeight: true }, words)).toBe("per kg");
    expect(formatPackSize({ quantity: 100, unit: "g", byWeight: true }, words)).toBe("per 100 g");
  });
});

describe("formatToBuy", () => {
  it("counts the packs a shop sells, not the amount a recipe asks for", () => {
    // 160 g of pasta against a 200 g pack is one pack, which is what a shopper buys.
    expect(
      formatToBuy({ packs: 1 }, { quantity: 200, unit: "g", byWeight: false }, words)
    ).toBe("1 × 200 g");
    expect(
      formatToBuy({ packs: 3 }, { quantity: 200, unit: "g", byWeight: false }, words)
    ).toBe("3 × 200 g");
  });

  it("says a weight for what is sold loose, which is bought to the gram", () => {
    expect(
      formatToBuy({ packs: 1, quantity: { amount: 700, unit: "gram" } }, null, words)
    ).toBe("700 g");
  });

  it("says nothing where there is no Pack Size to count against", () => {
    // The row's own amount already says what to buy.
    expect(formatToBuy({ packs: 2 }, null, words)).toBeNull();
  });
});

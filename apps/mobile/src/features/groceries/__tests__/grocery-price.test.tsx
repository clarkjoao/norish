/**
 * What an app row says about a grocery's price: the Line Cost, and under it
 * what to put in the basket, which is the pack the shop sells and not the
 * amount a recipe asks for.
 */
// @vitest-environment jsdom
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { GroceryDto, ResolvedProductLink, StoreProductDto } from "@norish/shared/contracts";
import { lineOf } from "@norish/shared-react/groceries";

import { GroceryPrice } from "../components/grocery-price";

const links = new Map<string, ResolvedProductLink>();

vi.mock("react-native", async () => {
  const { createElement } = await import("react");
  const tag =
    (name: string) =>
    ({ children, testID }: { children?: React.ReactNode; testID?: string }) =>
      createElement(name, { "data-testid": testID }, children);

  return { View: tag("div"), Text: tag("span") };
});
vi.mock("heroui-native", () => ({ Skeleton: () => null }));
vi.mock("react-intl", () => ({
  useIntl: () => ({
    locale: "en",
    formatMessage: (
      { id }: { id: string },
      values?: Record<string, string | number>
    ) => (id === "groceries.price.packs" ? `${values?.count} × ${values?.size}` : id),
  }),
}));
vi.mock("@norish/shared-react/groceries", async (importActual) => {
  const actual = await importActual<typeof import("@norish/shared-react/groceries")>();

  return {
    ...actual,
    useGroceryPrice: (line: Parameters<typeof actual.useGroceryPrice>[0]) =>
      actual.priceOfLink(line, links.get(`${line.storeId}|${line.ingredientId}`) ?? null),
  };
});
vi.mock("../hooks/use-pack-size-words", () => ({
  usePackSizeWords: () => ({
    per: (unit: string) => `per ${unit}`,
    pieces: (count: number) => (count === 1 ? "piece" : "pieces"),
    packs: (count: number, size: string) => `${count} × ${size}`,
  }),
}));

const STORE = "store-a";

function grocery(name: string, amount: number | null = null, unit: string | null = null) {
  return {
    id: name,
    name,
    ingredientId: `i-${name}`,
    amount,
    unit,
    storeId: STORE,
    isDone: false,
  } as unknown as GroceryDto;
}

function product(overrides: Partial<StoreProductDto>): StoreProductDto {
  return {
    id: "p-macarrao",
    storeId: STORE,
    name: "Macarrão espaguete",
    pageUrl: "https://shop.example/p/macarrao",
    price: 2.19,
    currency: "EUR",
    size: "200 g",
    packQuantity: 200,
    packUnit: "gram",
    packByWeight: false,
    packByHand: false,
    regularPrice: null,
    dealWords: null,
    pricedAt: new Date(),
    isManual: false,
    version: 1,
    ...overrides,
  } as unknown as StoreProductDto;
}

/** What the Store knows about this grocery's Ingredient. */
function link(name: string, linked: StoreProductDto) {
  const ingredientId = `i-${name}`;

  links.set(`${STORE}|${ingredientId}`, {
    storeId: STORE,
    ingredientId,
    triedAt: new Date(),
    product: linked,
    suggestion: null,
  });
}

describe("GroceryPrice, in the app", () => {
  it("says what to buy, not what the recipe asks for: 160 g of pasta is one 200 g pack", () => {
    link("macarrão", product({}));
    render(<GroceryPrice line={lineOf(grocery("macarrão", 160, "gram"))} />);

    expect(screen.getByTestId("grocery-line-cost").textContent).toBe("€2.19");
    // A shopper cannot buy 160 g; the row answers with the pack the shop sells.
    expect(screen.getByTestId("grocery-to-buy").textContent).toBe("1 × 200 g");
  });

  it("counts the packs a recipe needs, and says so", () => {
    link("macarrão", product({}));
    render(<GroceryPrice line={lineOf(grocery("macarrão", 500, "gram"))} />);

    expect(screen.getByTestId("grocery-to-buy").textContent).toBe("3 × 200 g");
  });

  it("says a weight for what is sold loose, which is bought to the gram", () => {
    link("bananas", product({ price: 1.99, size: "per kg", packUnit: "kilogram", packByWeight: true }));
    render(<GroceryPrice line={lineOf(grocery("bananas", 700, "gram"))} />);

    expect(screen.getByTestId("grocery-to-buy").textContent).toBe("700 g");
  });

  it("says nothing extra where the product has no Pack Size to count against", () => {
    link("sal", product({ packQuantity: null, packUnit: null }));
    render(<GroceryPrice line={lineOf(grocery("sal", 2, "piece"))} />);

    // The row's own amount already says what to buy.
    expect(screen.queryByTestId("grocery-to-buy")).toBeNull();
  });
});

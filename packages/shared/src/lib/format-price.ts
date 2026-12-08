import type { LineCost } from "@norish/shared/lib/line-cost";
import type { PackSize } from "@norish/shared/lib/pack-size";
import { formatAmountAsDecimal } from "@norish/shared/lib/format-amount";
import { unitLabel } from "@norish/shared/lib/units";

/** A Shelf Price in the shop's currency and the reader's locale; never a price per kilo, which
 * Norish does not show. */
export function formatShelfPrice(locale: string, price: number, currency: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(price);
  } catch {
    // An unknown currency code is the shop's business, not a reason to show
    // the reader nothing.
    return `${currency} ${price.toFixed(2)}`;
  }
}

/** The translated words a Pack Size needs that the unit table does not carry. */
export interface PackSizeWords {
  /** "per {unit}": the unit of sale of what is sold loose. */
  per: (unit: string) => string;
  /** "piece" or "pieces", for the count given. */
  pieces: (count: number) => string;
}

/** Norish's own words for a Pack Size ("500 g", "6 pieces", "per kg"), for a product with no shop
 * words or a Pack Size set by hand; the shop's words are shown where they exist. */
export function formatPackSize(pack: PackSize, words: PackSizeWords): string {
  const unit = pack.unit === "piece" ? words.pieces(pack.quantity) : unitLabel(pack.unit);
  const quantity = formatAmountAsDecimal(pack.quantity);

  if (pack.byWeight) return words.per(pack.quantity === 1 ? unit : `${quantity} ${unit}`);

  return `${quantity} ${unit}`;
}

/** What a Pack Size needs to say what to buy: its own words, plus the template for several packs. */
export interface ToBuyWords extends PackSizeWords {
  /** "{count} × {size}", as a row says two packs of 500 g. */
  packs: (count: number, size: string) => string;
}

/**
 * What to put in the basket, which is not what the recipe asks for: a recipe's
 * 160 g of pasta is bought as the one 200 g pack the shop sells. A product
 * sold loose is bought to the gram, so its weight is the answer; a product
 * with no Pack Size has nothing to count against, and its row's own amount
 * already says what to buy.
 */
export function formatToBuy(
  cost: Pick<LineCost, "packs" | "quantity">,
  pack: PackSize | null,
  words: ToBuyWords
): string | null {
  if (cost.quantity) {
    const { amount, unit } = cost.quantity;

    return `${formatAmountAsDecimal(amount, unit)} ${unitLabel(unit)}`;
  }

  return pack ? words.packs(cost.packs, formatPackSize(pack, words)) : null;
}

import React from "react";
import { Text, View } from "react-native";
import { Skeleton } from "heroui-native";
import { useIntl } from "react-intl";

import type { PricedLine } from "@norish/shared-react/groceries";
import { useGroceryPrice } from "@norish/shared-react/groceries";
import { formatShelfPrice, formatToBuy } from "@norish/shared/lib/format-price";
import { packSizeOf } from "@norish/shared/lib/pack-size";

import { usePackSizeWords } from "../hooks/use-pack-size-words";

/** What a row costs at its Store: the Line Cost, the regular one struck through beside it on a
 * Sale, a skeleton while the Store is still being asked, nothing for a Miss.
 *
 * Under the money, what to put in the basket: a recipe asking 160 g of pasta is bought as
 * `1 × 200 g`, the pack the shop sells. That is the question a shopper is holding the phone to
 * answer, so a phone's row says it as a desktop's does. */
export function GroceryPrice({
  line,
  size = "base",
  muted = false,
}: {
  line: PricedLine;
  size?: "base" | "small";
  muted?: boolean;
}) {
  const intl = useIntl();
  const packWords = usePackSizeWords();
  const price = useGroceryPrice(line);

  if (price.status === "none") return null;
  if (price.status === "pending") {
    return (
      <View
        accessibilityLabel={intl.formatMessage({ id: "groceries.price.pending" })}
        testID="grocery-price-pending"
      >
        <Skeleton className="h-5 w-12 rounded-md" />
      </View>
    );
  }

  const { product, cost, regularCost } = price;
  const format = (amount: number) => formatShelfPrice(intl.locale, amount, product.currency);
  const sizeClass = size === "base" ? "text-base" : "text-[15px]";
  const toBuy = formatToBuy(cost, packSizeOf(product), packWords);

  return (
    <View className="items-end" testID="grocery-price">
      <View className="flex-row items-baseline gap-1.5">
        {regularCost === null ? null : (
          <Text
            accessibilityLabel={intl.formatMessage(
              { id: "groceries.price.regularPrice" },
              { price: format(regularCost) }
            )}
            className="text-muted text-sm line-through"
          >
            {format(regularCost)}
          </Text>
        )}
        <Text
          className={`${sizeClass} tabular-nums ${muted ? "text-muted" : "text-foreground"}`}
          testID="grocery-line-cost"
        >
          {format(cost.cost)}
        </Text>
      </View>
      {toBuy ? (
        <Text className="text-muted text-xs" numberOfLines={1} testID="grocery-to-buy">
          {toBuy}
        </Text>
      ) : null}
    </View>
  );
}

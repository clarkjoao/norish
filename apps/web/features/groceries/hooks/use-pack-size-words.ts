"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";

import type { ToBuyWords } from "@norish/shared/lib/format-price";

/** The translated words a Pack Size and a row's "what to buy" need that the unit table does not carry. */
export function usePackSizeWords(): ToBuyWords {
  const t = useTranslations("groceries.price");

  return useMemo(
    () => ({
      per: (unit: string) => t("perUnit", { unit }),
      pieces: (count: number) => t("pieces", { count }),
      packs: (count: number, size: string) => t("packs", { count, size }),
    }),
    [t]
  );
}

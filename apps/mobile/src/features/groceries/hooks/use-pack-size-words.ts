import { useIntl } from "react-intl";

import type { ToBuyWords } from "@norish/shared/lib/format-price";

/** The translated words a Pack Size and a row's "what to buy" need that the unit table does not carry. */
export function usePackSizeWords(): ToBuyWords {
  const intl = useIntl();

  return {
    per: (unit) => intl.formatMessage({ id: "groceries.price.perUnit" }, { unit }),
    pieces: (count) => intl.formatMessage({ id: "groceries.price.pieces" }, { count }),
    packs: (count, size) => intl.formatMessage({ id: "groceries.price.packs" }, { count, size }),
  };
}

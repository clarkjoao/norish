import { describe, expect, it } from "vitest";

import { normalizeLocaleConfig } from "@norish/shared-react/config";
import { DEFAULT_LOCALE } from "@norish/i18n/config";

describe("normalizeLocaleConfig", () => {
  it("falls back to default locale when response is invalid", () => {
    // The fallback is the instance's shipped default, whatever language that is.
    expect(
      normalizeLocaleConfig({
        defaultLocale: "???",
        enabledLocales: [],
      })
    ).toEqual({
      defaultLocale: DEFAULT_LOCALE,
      enabledLocales: [],
    });
  });

  it("filters out invalid enabled locale entries", () => {
    expect(
      normalizeLocaleConfig({
        defaultLocale: "en",
        enabledLocales: [
          { code: "en", name: "English" },
          { code: "invalid@@", name: "Invalid" },
        ],
      })
    ).toEqual({
      defaultLocale: "en",
      enabledLocales: [{ code: "en", name: "English" }],
    });
  });
});

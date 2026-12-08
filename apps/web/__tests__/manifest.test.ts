// @vitest-environment node
/**
 * The manifest an installed Norish is given: one identity and one language,
 * and the three screens a shopper opens from the home screen as shortcuts.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({
  getLocale: async () => "pt-BR",
  getTranslations: async () => (key: string) =>
    ({ home: "Receitas", groceries: "Compras", calendar: "Calendário" })[key] ?? key,
}));

const { default: manifest } = await import("@/app/manifest");

describe("the web app manifest", () => {
  it("names the reader's language and one stable identity", async () => {
    const built = await manifest();

    expect(built.lang).toBe("pt-BR");
    // An `id` that does not move as start_url does, so an update replaces the install.
    expect(built.id).toBe("/");
    expect(built.display).toBe("standalone");
  });

  it("offers shortcuts to the screens a shopper opens, in the reader's language", async () => {
    const built = await manifest();

    expect(built.shortcuts).toEqual([
      { name: "Receitas", url: "/" },
      { name: "Compras", url: "/groceries" },
      { name: "Calendário", url: "/calendar" },
    ]);
  });
});

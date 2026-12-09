// @vitest-environment node

import { isOpaqueRedirect, rebuildRedirect, redirectTarget } from "@/lib/offline/rebuild-redirect";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://norish.example";

/**
 * A response of the type a navigation's fetch produces for a redirect:
 * status 0, no readable headers.
 */
function opaqueRedirect() {
  return { type: "opaqueredirect", status: 0 } as Response;
}

/** A response of the type a followed request produces for a redirect. */
function followed(target: string) {
  return { type: "basic", status: 200, redirected: true, url: target } as Response;
}

describe("the worker's document redirect", () => {
  it("recognises the opaque redirect a navigation's fetch produces", () => {
    expect(isOpaqueRedirect(opaqueRedirect())).toBe(true);
    expect(isOpaqueRedirect({ type: "basic", status: 200 } as Response)).toBe(false);
  });

  it("rebuilds the redirect the server sent", async () => {
    const target = `${ORIGIN}/login?callbackUrl=%2F`;

    const redirect = await rebuildRedirect(
      opaqueRedirect(),
      `${ORIGIN}/`,
      ORIGIN,
      async () => followed(target)
    );

    expect(redirect).toBeDefined();
    expect(redirect?.status).toBe(307);
    expect(redirect?.headers.get("location")).toBe(target);
  });

  it("leaves a response that is not a redirect alone", async () => {
    const calls: string[] = [];

    const redirect = await rebuildRedirect(
      { type: "basic", status: 200 } as Response,
      `${ORIGIN}/`,
      ORIGIN,
      async (url) => {
        calls.push(url);

        return followed(`${ORIGIN}/login`);
      }
    );

    expect(redirect).toBeUndefined();
    // The server is not asked again: there was no redirect to rebuild.
    expect(calls).toEqual([]);
  });

  it("leaves the response alone when the second request fails", async () => {
    const redirect = await rebuildRedirect(opaqueRedirect(), `${ORIGIN}/`, ORIGIN, async () => {
      throw new Error("network down");
    });

    expect(redirect).toBeUndefined();
  });

  it("does not rebuild a redirect off the origin", async () => {
    const redirect = await rebuildRedirect(
      opaqueRedirect(),
      `${ORIGIN}/`,
      ORIGIN,
      async () => followed("https://elsewhere.example/login")
    );

    expect(redirect).toBeUndefined();
  });

  it("does not rebuild a redirect back to where it started", async () => {
    const redirect = await rebuildRedirect(
      opaqueRedirect(),
      `${ORIGIN}/`,
      ORIGIN,
      async () => followed(`${ORIGIN}/`)
    );

    expect(redirect).toBeUndefined();
  });

  it("does not rebuild a redirect the second request did not follow", async () => {
    const redirect = await rebuildRedirect(
      opaqueRedirect(),
      `${ORIGIN}/`,
      ORIGIN,
      async () => ({ type: "basic", status: 200, redirected: false, url: `${ORIGIN}/` }) as Response
    );

    expect(redirect).toBeUndefined();
  });

  describe("the target a followed response names", () => {
    it("is the response's own URL", () => {
      expect(
        redirectTarget(followed(`${ORIGIN}/login`), `${ORIGIN}/`, ORIGIN)
      ).toBe(`${ORIGIN}/login`);
    });

    it("is absent when the response did not come from a redirect", () => {
      expect(
        redirectTarget(
          { type: "basic", status: 200, redirected: false, url: `${ORIGIN}/login` } as Response,
          `${ORIGIN}/`,
          ORIGIN
        )
      ).toBeUndefined();
    });

    it("is absent when the URL is not one", () => {
      expect(
        redirectTarget(
          { type: "basic", status: 200, redirected: true, url: "not a url" } as Response,
          `${ORIGIN}/`,
          ORIGIN
        )
      ).toBeUndefined();
    });
  });
});

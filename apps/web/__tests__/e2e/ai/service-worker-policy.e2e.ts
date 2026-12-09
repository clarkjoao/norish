/**
 * The worker's own content-security policy.
 *
 * The browser applies the policy on the worker's script response to the
 * worker's *global scope*, so it decides what the worker may fetch — not
 * what the page may fetch. Serwist's `cross-origin` route re-fetches every
 * cross-origin GET inside the worker, so the version check the user menu
 * asks for is fetched twice: once by the page, once by the worker.
 *
 * A policy without `connect-src` forbids the worker's own fetch of the
 * version check, and the page's fetch fails with a bare "Failed to fetch" —
 * no reason, no error the reader can act on. The worker also logs an
 * unhandled rejection, because Serwist's fallback plugin only answers a
 * handler that is a `Strategy`.
 *
 * The policy is read from the worker's own script response, so the
 * assertion is about what the browser gave the worker, not about what the
 * server believes it served.
 */
import type { Page, Worker } from "@playwright/test";

import { expect, test } from "./fixture";

const GITHUB_TAGS = "https://api.github.com/repos/norish-recipes/norish/tags";

/** The worker under the page's control, once it has claimed the page. */
async function controllingWorker(page: Page): Promise<Worker> {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;

    while (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    return registration;
  });

  const worker = page.context().serviceWorkers()[0];

  if (!worker) throw new Error("the service worker is not registered");

  return worker;
}

/** The policy the browser gave the worker's global scope. */
async function policyOf(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const script = registration?.active?.scriptURL ?? registration?.installing?.scriptURL;

    if (!script) return null;

    const response = await fetch(script, { cache: "no-store" });

    return response.headers.get("content-security-policy");
  });
}

/** What the worker itself saw when it fetched a URL. */
async function fetchInsideWorker(worker: Worker, url: string): Promise<string> {
  return worker.evaluate(async (target) => {
    try {
      const response = await fetch(target, {
        headers: { Accept: "application/vnd.github+json" },
      });

      return `OK ${response.status}`;
    } catch (error) {
      const reason = error as { message?: string };

      return `FAIL ${reason?.message ?? String(error)}`;
    }
  }, url);
}

test("the worker's policy lets the worker fetch the version check", async ({
  browser,
  aiStack,
}) => {
  const context = await browser.newContext({
    baseURL: aiStack.baseURL,
    storageState: { cookies: aiStack.ownerCookies, origins: [] },
    serviceWorkers: "allow",
  });

  try {
    const page = await context.newPage();

    await page.goto("/");
    await page.reload();
    const worker = await controllingWorker(page);

    // The policy the browser applied to the worker's global scope.
    const policy = await policyOf(page);

    expect(policy).toContain("connect-src");
    expect(policy).toContain("https://api.github.com");

    // And the fetch it decides, made from inside the worker.
    expect(await fetchInsideWorker(worker, GITHUB_TAGS)).toMatch(/^OK /);
  } finally {
    await context.close();
  }
});

test("the version check reaches the network from the page and from the worker", async ({
  browser,
  aiStack,
}) => {
  // The page's own fetch and the worker's re-fetch of it: both must reach
  // the network, or the reader's version check is silently broken.
  const context = await browser.newContext({
    baseURL: aiStack.baseURL,
    storageState: { cookies: aiStack.ownerCookies, origins: [] },
    serviceWorkers: "allow",
  });

  try {
    const page = await context.newPage();

    await page.goto("/");
    await page.reload();
    const worker = await controllingWorker(page);

    expect(await fetchInsideWorker(worker, GITHUB_TAGS)).toMatch(/^OK /);

    // The page's own fetch, with the worker's cross-origin route in front of
    // it: the worker re-fetches it, and the answer must survive the round
    // trip through the worker.
    const outcome = await page.evaluate(async (url) => {
      try {
        const response = await fetch(url, {
          headers: { Accept: "application/vnd.github+json" },
        });

        return `OK ${response.status}`;
      } catch (error) {
        const reason = error as { message?: string };

        return `FAIL ${reason?.message ?? String(error)}`;
      }
    }, GITHUB_TAGS);

    // The GitHub API rate-limits anonymous reads, so a 403 is an answer; what
    // must not happen is a failure with no reason.
    expect(outcome).toMatch(/^OK \d+$/);
  } finally {
    await context.close();
  }
});

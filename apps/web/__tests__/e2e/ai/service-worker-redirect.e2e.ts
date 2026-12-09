/**
 * The worker's answer to a document navigation.
 *
 * The document strategy hands the browser the response of its own fetch of
 * the navigation request. A navigation request's redirect mode is "manual"
 * (the Fetch spec), so a redirecting server answers with an opaque redirect:
 * status 0, type "opaqueredirect", no readable headers. Handing that to the
 * browser as the answer to a navigation is what Chrome reports as
 * "The FetchEvent for … resulted in a network error response" — the reader
 * sees the browser's error page instead of the login the server redirected to.
 *
 * The worker rebuilds the redirect from a second, non-navigating request, so
 * the browser gets a redirect it can follow itself.
 *
 * The server's own redirect is the proxy's: a request without a credential
 * goes to the login page.
 */
import type { Page, Worker } from "@playwright/test";

import { expect, test } from "./fixture";

/**
 * The worker's fetch event, as the browser's `FetchEvent`.
 *
 * The app's type program is the DOM one; `FetchEvent` lives in the WebWorker
 * library, which the service worker's own entry carries (tsconfig.sw.json).
 */
interface WorkerFetchEvent {
  request: Request;
  respondWith(promise: Promise<Response>): void;
}

interface WorkerFetchEventPrototype {
  respondWith(promise: Promise<Response>): void;
}

/** The worker under the page's control, once it has claimed the page. */
async function controllingWorker(page: Page): Promise<Worker> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;

    while (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });

  const worker = page.context().serviceWorkers()[0];

  if (!worker) throw new Error("the service worker is not registered");

  return worker;
}

/**
 * What the worker answered the navigation with.
 *
 * The answer is read from inside the worker, because the browser's own
 * report of it ("a network error response") is not available to a test.
 */
async function documentAnswer(page: Page): Promise<{ status: number; type: string; location: string | null }> {
  const worker = await controllingWorker(page);

  await worker.evaluate(() => {
    const scope = globalThis as unknown as { __answers: string[] };

    scope.__answers = [];

    const prototype = (globalThis as unknown as { FetchEvent: { prototype: WorkerFetchEventPrototype } })
      .FetchEvent.prototype;
    const originalRespondWith = prototype.respondWith;

    prototype.respondWith = function (promise) {
      const request = (this as unknown as WorkerFetchEvent).request;

      if (request.destination === "document") {
        void Promise.resolve(promise).then(
          (response) => {
            scope.__answers.push(
              JSON.stringify({
                status: response.status,
                type: response.type,
                location: response.headers.get("location"),
              })
            );
          },
          () => {
            scope.__answers.push(JSON.stringify({ rejected: true }));
          }
        );
      }

      return originalRespondWith.call(this, promise);
    };
  });

  await page.goto("/", { waitUntil: "commit", timeout: 60_000 });
  await page.waitForTimeout(3000);

  const answers = await worker.evaluate(() => (globalThis as unknown as { __answers: string[] }).__answers);

  // Every answer the worker gave a document navigation, so a failure names
  // the one that was wrong.
  const documents = answers.map((answer) => JSON.parse(answer) as Record<string, unknown>);

  const answer = documents.find(
    (document) => document.status !== 200 || document.type === "opaqueredirect"
  );

  if (!answer) {
    throw new Error(`the worker answered no redirect: ${answers.join(", ")}`);
  }

  return answer as { status: number; type: string; location: string | null };
}

test("a signed-out reader is sent to the login page, not to an error page", async ({
  browser,
  aiStack,
}) => {
  const context = await browser.newContext({
    baseURL: aiStack.baseURL,
    serviceWorkers: "allow",
  });

  try {
    const page = await context.newPage();

    await page.goto("/login");
    await page.reload();
    const answer = await documentAnswer(page);

    // A redirect the browser can follow: a real status, and the target the
    // server named.
    expect(answer.status).toBe(307);
    expect(answer.type).not.toBe("opaqueredirect");
    expect(answer.location).toContain("/login?callbackUrl=");

    // And the browser followed it, to the login page.
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

/**
 * Rebuilding a redirect the browser can follow.
 *
 * A navigation request's redirect mode is "manual" (the Fetch spec), so the
 * service worker's fetch of a navigation comes back as an opaque redirect:
 * status 0, type "opaqueredirect", no readable headers. Handing that to the
 * browser as the answer to a navigation is what Chrome reports as
 * "The FetchEvent for … resulted in a network error response" — the reader
 * sees the browser's error page instead of the login the server redirected to.
 *
 * The opaque response hides where the redirect pointed, so the worker asks the
 * server again, this time without the navigate mode: the redirect is then
 * followed and its target is readable, and the worker rebuilds a redirect the
 * browser can follow itself.
 *
 * The second request is a HEAD: it asks the same question as the GET without
 * the body, and the answer is the redirect's target alone. A GET would render
 * the target page twice — once for the worker's own copy, which it throws
 * away, and once for the browser's.
 */

/** The status the rebuilt redirect carries: the server's own temporary redirect. */
const REDIRECT_STATUS = 307;

/**
 * Whether a response is the opaque redirect a navigation's fetch produces.
 */
export function isOpaqueRedirect(response: Response): boolean {
  return response.type === "opaqueredirect";
}

/**
 * The target of a redirect, read from a followed response.
 *
 * `undefined` when the response did not come from a redirect, when it points
 * back where it started, or when it points off-origin: a cross-origin target
 * would be handed to the browser as a redirect the worker never read, which is
 * not what the server said.
 */
export function redirectTarget(
  followed: Response,
  requestUrl: string,
  origin: string
): string | undefined {
  if (!followed.redirected) return undefined;

  if (followed.url === requestUrl) return undefined;

  let target: URL;

  try {
    target = new URL(followed.url);
  } catch {
    return undefined;
  }

  if (target.origin !== origin) return undefined;

  return target.toString();
}

/**
 * The redirect the browser can follow, or `undefined` when there is none to
 * rebuild — the response is not a redirect, the second request failed, or its
 * target is not one the worker will vouch for.
 */
export function rebuildRedirect(
  response: Response,
  requestUrl: string,
  origin: string,
  follow: (url: string) => Promise<Response>
): Promise<Response | undefined> {
  if (!isOpaqueRedirect(response)) return Promise.resolve(undefined);

  return follow(requestUrl).then(
    (followed) => {
      const target = redirectTarget(followed, requestUrl, origin);

      if (target === undefined) return undefined;

      return Response.redirect(target, REDIRECT_STATUS);
    },
    () => undefined
  );
}

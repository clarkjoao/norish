# The worker fetches under its own policy, and answers navigations with a redirect the browser can follow

Two faults shared one shape: the service worker's answer was not what the browser could use.

**The policy on the worker's script response governs the worker's global scope.** The browser applies the response's `Content-Security-Policy` to the worker itself, so it decides what the *worker* may fetch — not what the page may fetch. Serwist's `cross-origin` route re-fetches every cross-origin GET inside the worker, so the version check the user menu asks for is fetched twice: once by the page, once by the worker. A policy of `default-src 'self'; script-src 'self'` has no `connect-src`, so the worker's own fetch of `api.github.com` was forbidden — and it failed with a bare "Failed to fetch", with no reason the reader or the developer could act on. The policy now names the one cross-origin host the app reads.

**A navigation's redirect mode is "manual", so the worker's fetch of a navigation comes back opaque.** The Fetch spec forces the redirect mode of a navigation request to "manual", so a redirecting server answers the worker's fetch with an opaque redirect: status 0, type `opaqueredirect`, no readable headers. The document strategy handed that to the browser as the answer to the navigation, and Chrome reports it as "The FetchEvent for … resulted in a network error response" — the reader sees the browser's error page instead of the login the server redirected to. The worker now asks the server again without the navigate mode, follows that redirect, and rebuilds a redirect the browser can follow itself.

## Consequences

- The policy lives in `next.config.js` on `/serwist/:path*` and names `https://api.github.com` under `connect-src`. A new cross-origin host the browser reads needs to be added there; a host only the *server* reads does not (the ingredient catalogue's `raw.githubusercontent.com` is server-side, and stays out).
- The rebuild asks with a `HEAD`, not a `GET`: the answer is the redirect's target alone, and a `GET` would render the target page twice — once for the worker's copy, which it throws away, and once for the browser's.
- A redirect the worker will not vouch for is not rebuilt: a target off the origin is left alone, and a failed second request leaves the original response. The worker vouches only for a target it has read.
- The rebuild covers the navigation preload response too, which is opaque for the same reason.
- Both behaviours are covered by browser tests: the policy by reading it from the worker's own script response, the redirect by reading the worker's answer to a navigation from inside the worker.

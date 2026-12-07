import { setPageThreadLinkOrigin } from "@t3tools/shared/threadLinks";

import { configuredHostedAppUrl } from "../hostedPairing";

// The desktop app serves its page on its own scheme, which no other device can open.
const pageOrigin = () => {
  const location = globalThis.location as Location | undefined; // undefined off the page, as in unit tests
  return location?.protocol === "http:" || location?.protocol === "https:" ? location.origin : null;
};

/**
 * Where a copied thread or prompt link points: the server this page came from, which opens the
 * thread, or else the hosted app, which cannot reach Loom's server.
 */
export const shareOrigin = () => pageOrigin() ?? configuredHostedAppUrl();

/** Before the first render, so links copied on this page paste and render back as thread links. */
export const startPageThreadLinkOrigin = () => setPageThreadLinkOrigin(pageOrigin());

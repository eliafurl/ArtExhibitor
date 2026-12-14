/**
 * Downloads and decodes images in the background, once per URL for the whole
 * page: every slide (and react-slick's copies of it) asking for the same URL
 * shares one download. Settled results are remembered, so asking again is free.
 */
const cache = new Map(); // url -> { status: "loading" | "loaded" | "failed", promise }

/** "loaded", "failed", "loading", or undefined if never requested. */
export function preloadStatus(url) {
  return cache.get(url)?.status;
}

/** Starts downloading `url` (unless already started). Resolves on success, rejects on failure. */
export function preloadImage(url) {
  const known = cache.get(url);
  if (known) return known.promise;

  const entry = { status: "loading" };
  const image = new Image();
  entry.promise = new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = url;
  })
    // Decode before reporting success, so swapping the image in doesn't stutter.
    .then(() => (typeof image.decode === "function" ? image.decode().catch(() => {}) : undefined))
    .then(
      () => {
        entry.status = "loaded";
      },
      (error) => {
        entry.status = "failed";
        throw error;
      }
    );
  entry.promise.catch(() => {}); // callers handle failures; avoid "unhandled rejection" noise
  cache.set(url, entry);
  return entry.promise;
}

/** Records that `url` failed after all (e.g. the displayed copy errored). */
export function markImageFailed(url) {
  const promise = Promise.reject(new Error(`Image failed: ${url}`));
  promise.catch(() => {});
  cache.set(url, { status: "failed", promise });
}

/** For tests. */
export function clearPreloadCache() {
  cache.clear();
}

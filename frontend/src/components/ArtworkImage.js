import React, { useEffect, useMemo, useState } from "react";
import { artworkImage } from "../utils/artworkImage";
import { markImageFailed, preloadImage, preloadStatus } from "../utils/preloadImage";

/**
 * Where to load an NFT's artwork from, in order: OpenSea's copy (fast, resized
 * on request), then the creator's original file (often slow or very large, and
 * missing for many NFTs). Empty and repeated URLs are skipped.
 */
export function artworkSources(nft) {
  const urls = [nft?.image_url, nft?.original_image_url].filter(Boolean);
  return [...new Set(urls)];
}

/**
 * An NFT's artwork. When an image fails to load, the next source is tried; when
 * none is left (or there was none), a placeholder takes the image's place.
 *
 * With `upgrade`, the creator's original file (full quality, often large) is
 * downloaded in the background while OpenSea's copy is on screen, and replaces it
 * once fully loaded. If the original fails or never finishes, OpenSea's copy stays.
 * The slideshow sets `upgrade` only for the slide on screen and the next one, so
 * only those originals are downloaded and kept decoded.
 *
 * `sizing` is passed to artworkImage (e.g. smaller widths for thumbnails).
 * `className` styles the image, and the placeholder unless `placeholderClassName`
 * is given.
 */
function ArtworkImage({
  nft,
  alt,
  sizing,
  className = "",
  placeholderClassName = className,
  dark = false,
  compact = false,
  upgrade = false,
  ...imgProps
}) {
  const sources = artworkSources(nft);
  const sourcesKey = sources.join(" ");
  // How many sources failed, for this set of sources. Another NFT (or new URLs
  // for this one) starts again from the first source.
  const [failed, setFailed] = useState({ key: sourcesKey, count: 0 });
  const index = failed.key === sourcesKey ? failed.count : 0;

  const url = sources[index];
  const image = useMemo(() => (url ? artworkImage(url, sizing) : null), [url, sizing]);

  // Upgrade only from OpenSea's copy to a different original file.
  const original = nft?.original_image_url;
  const canUpgrade = upgrade && index === 0 && Boolean(url) && Boolean(original) && url !== original;
  // Download progress lives in preloadImage's shared cache; this only re-renders when it settles.
  const [, setSettled] = useState(0);
  useEffect(() => {
    if (!canUpgrade || preloadStatus(original) === "loaded" || preloadStatus(original) === "failed") return undefined;
    let active = true;
    const rerender = () => active && setSettled((n) => n + 1);
    preloadImage(original).then(rerender, rerender);
    return () => {
      active = false;
    };
  }, [canUpgrade, original]);
  const upgraded = canUpgrade && preloadStatus(original) === "loaded";

  if (!image) {
    return <ArtworkPlaceholder label={alt} className={placeholderClassName} dark={dark} compact={compact} />;
  }
  return (
    <img
      // A fresh element per source, so a stale error can't skip one. The upgrade
      // keeps the element: the browser shows the old image until the new one paints.
      key={url}
      {...imgProps}
      {...(upgraded ? { src: original, srcSet: undefined, sizes: undefined } : image)}
      alt={alt}
      className={className}
      data-quality={upgraded ? "original" : undefined}
      onError={() => {
        if (upgraded) {
          markImageFailed(original); // back to OpenSea's copy, for good
          setSettled((n) => n + 1);
        } else {
          setFailed({ key: sourcesKey, count: index + 1 });
        }
      }}
    />
  );
}

/** Shown when an artwork can't be loaded: a quiet frame, not a broken-image icon. */
export function ArtworkPlaceholder({ label, className = "", dark = false, compact = false }) {
  const tone = dark ? "bg-white/5 text-white/40" : "bg-black/5 text-black/35";
  return (
    <div
      role="img"
      aria-label={label ? `${label} (image unavailable)` : "Image unavailable"}
      className={`flex flex-col items-center justify-center gap-3 rounded-xl ${tone} ${className}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" className={compact ? "h-8 w-8" : "h-16 w-16"}>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="1.75" />
        <path d="M21 16l-5-5-9 9" />
      </svg>
      {!compact && <span className="text-sm">Image unavailable</span>}
    </div>
  );
}

export default ArtworkImage;

// OpenSea's image CDN (i2c.seadn.io) serves a 500x500 *square crop* when the URL
// has no size parameter. With `?w=<width>` it returns the whole artwork at its
// real aspect ratio, scaled to that width (never upscaled past the original).
const OPENSEA_CDN_HOST = "i2c.seadn.io";
// 2000 px is the most OpenSea's CDN reliably serves: for many artworks, larger
// widths get no answer at all (the request hangs). Sharper than that comes from
// the creator's original file, loaded in the background (see ArtworkImage).
const WIDTHS = [640, 1000, 1500, 2000];
const DEFAULT_WIDTH = 1000;
// On a portrait screen the artwork can be as wide as the screen; on a landscape
// one, the details panel takes about a third of the width.
const DEFAULT_SIZES = "(orientation: portrait) 100vw, 70vw";

const withWidth = (url, width) => {
  const sized = new URL(url.href);
  sized.searchParams.set("w", String(width));
  return sized.href;
};

/**
 * Returns <img> attributes that show the full, uncropped artwork.
 * URLs from other hosts are returned unchanged.
 *
 * Options let smaller renditions (e.g. thumbnails) request smaller files:
 *   { widths: [256, 512], defaultWidth: 256, sizes: "160px" }
 */
export function artworkImage(
  imageUrl,
  { widths = WIDTHS, defaultWidth = DEFAULT_WIDTH, sizes = DEFAULT_SIZES } = {}
) {
  let url;
  try {
    url = new URL(imageUrl);
  } catch {
    return { src: imageUrl };
  }
  if (url.hostname !== OPENSEA_CDN_HOST) {
    return { src: imageUrl };
  }
  return {
    src: withWidth(url, defaultWidth),
    srcSet: widths.map((w) => `${withWidth(url, w)} ${w}w`).join(", "),
    sizes,
  };
}

/**
 * Where to load an NFT's artwork from, in order: OpenSea's copy (fast, resized
 * on request), then the creator's original file (often slow or very large, and
 * missing for many NFTs). Empty and repeated URLs are skipped.
 */
export function artworkSources(nft) {
  const urls = [nft?.image_url, nft?.original_image_url].filter(Boolean);
  return [...new Set(urls)];
}

// OpenSea's image CDN (i2c.seadn.io) serves a 500x500 *square crop* when the URL
// has no size parameter. With `?w=<width>` it returns the whole artwork at its
// real aspect ratio, scaled to that width (never upscaled past the original).
const OPENSEA_CDN_HOST = "i2c.seadn.io";
const WIDTHS = [640, 1000, 1500, 2000];
const DEFAULT_WIDTH = 1000;

const withWidth = (url, width) => {
  const sized = new URL(url.href);
  sized.searchParams.set("w", String(width));
  return sized.href;
};

/**
 * Returns <img> attributes that show the full, uncropped artwork.
 * URLs from other hosts are returned unchanged.
 */
export function artworkImage(imageUrl) {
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
    src: withWidth(url, DEFAULT_WIDTH),
    srcSet: WIDTHS.map((w) => `${withWidth(url, w)} ${w}w`).join(", "),
    // The slideshow is at most 64rem (1024px) wide.
    sizes: "(max-width: 1024px) 100vw, 1024px",
  };
}

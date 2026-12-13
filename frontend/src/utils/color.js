// Helpers for picking readable text on a user-chosen background color.

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Parse "#rgb" or "#rrggbb" into [r, g, b] (0-255), or null if invalid. */
export function parseHex(color) {
  const match = HEX.exec(String(color).trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function relativeLuminance([r, g, b]) {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * True when light text reads better than dark text on `background`,
 * i.e. white has a higher WCAG contrast ratio than black against it.
 */
export function isDarkColor(background) {
  const rgb = parseHex(background);
  if (!rgb) return false;
  const l = relativeLuminance(rgb);
  const contrastWithWhite = 1.05 / (l + 0.05);
  const contrastWithBlack = (l + 0.05) / 0.05;
  return contrastWithWhite > contrastWithBlack;
}

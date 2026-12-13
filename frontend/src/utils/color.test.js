import { isDarkColor, parseHex } from "./color";

describe("parseHex", () => {
  test("parses 6- and 3-digit hex colors", () => {
    expect(parseHex("#ff8000")).toEqual([255, 128, 0]);
    expect(parseHex("#FFF")).toEqual([255, 255, 255]);
    expect(parseHex("000000")).toEqual([0, 0, 0]);
  });

  test("returns null for invalid input", () => {
    expect(parseHex("red")).toBeNull();
    expect(parseHex("#12345")).toBeNull();
    expect(parseHex(undefined)).toBeNull();
  });
});

describe("isDarkColor", () => {
  test.each([
    ["#ffffff", false],
    ["#e5e5e5", false],
    ["#ffff00", false], // bright yellow needs dark text
    ["#000000", true],
    ["#333333", true],
    ["#1e3a8a", true], // navy
    ["#808080", false], // mid gray: black text has more contrast
  ])("%s -> %s", (color, dark) => {
    expect(isDarkColor(color)).toBe(dark);
  });

  test("treats invalid colors as light", () => {
    expect(isDarkColor("nope")).toBe(false);
  });
});

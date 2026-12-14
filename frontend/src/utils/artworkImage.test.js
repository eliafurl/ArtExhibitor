import { artworkImage } from "./artworkImage";

const CDN = "https://i2c.seadn.io/ethereum/0xabc/123.jpeg";

describe("artworkImage", () => {
  test("requests a width-scaled (uncropped) image from the OpenSea CDN", () => {
    const { src, srcSet, sizes } = artworkImage(CDN);

    expect(src).toBe(`${CDN}?w=1000`);
    expect(srcSet).toBe(
      `${CDN}?w=640 640w, ${CDN}?w=1000 1000w, ${CDN}?w=1500 1500w, ${CDN}?w=2000 2000w, ${CDN}?w=3000 3000w`
    );
    expect(sizes).toBeTruthy();
  });

  test("replaces an existing width and keeps other parameters", () => {
    const { src } = artworkImage(`${CDN}?w=500&auto=format`);
    expect(src).toBe(`${CDN}?w=1000&auto=format`);
  });

  test("leaves other hosts untouched", () => {
    const raw = "https://raw2.seadn.io/ethereum/0xabc/file.svg";
    expect(artworkImage(raw)).toEqual({ src: raw });
    expect(artworkImage("http://example.com/nft.png")).toEqual({ src: "http://example.com/nft.png" });
  });

  test("passes through values that aren't absolute URLs", () => {
    expect(artworkImage("not a url")).toEqual({ src: "not a url" });
  });

  test("supports smaller renditions for thumbnails", () => {
    const { src, srcSet, sizes } = artworkImage(CDN, { widths: [256, 512], defaultWidth: 256, sizes: "160px" });
    expect(src).toBe(`${CDN}?w=256`);
    expect(srcSet).toBe(`${CDN}?w=256 256w, ${CDN}?w=512 512w`);
    expect(sizes).toBe("160px");
  });
});
